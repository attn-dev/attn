#!/usr/bin/env node
// attn facts: read-only lookups the judge uses instead of guessing.
// Everything is read from the PR's head commit (no checkout needed), and every output line can be cited.
//
//   node facts.mjs refs <symbol>...          who mentions each name, grouped by top folder
//   node facts.mjs history <path>...         6 months of commits, reverts and churn
//   node facts.mjs owners <path>...          CODEOWNERS, last match wins
//   node facts.mjs show <path> <start> <end> numbered lines at the head commit
//
// The head commit comes from the latest collect run; override with --run <dir> or --rev <commit>.
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { git, gitOk, runDir, readJson, arg, positional, pathPattern } from './lib.mjs';

const MAX_REFS = 40, MAX_REFS_PER_FOLDER = 8, MAX_COMMITS = 8, MAX_SHOW = 200;

function fail(message) {
  console.error(`attn facts: ${message}`);
  process.exit(1);
}

function refs(head, symbol) {
  if (!symbol) fail('Usage: facts.mjs refs <symbol>');
  const r = spawnSync('git', ['grep', '-n', '-w', '-I', '-F', '-e', symbol, head, '--'], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  if (r.status !== 0 && r.status !== 1) fail(r.stderr.trim() || 'git grep failed');
  const hits = r.stdout.split('\n').filter(Boolean).map((l) => l.slice(head.length + 1).match(/^([^:]+):(\d+):(.*)$/)).filter(Boolean)
    .map(([, file, line, text]) => ({ file, line, text: text.trim().slice(0, 160) }));
  if (!hits.length) return [`No references to ${symbol}. It may be reached dynamically; absence here is not proof.`];
  const folders = new Map();
  for (const h of hits) {
    const top = h.file.includes('/') ? h.file.split('/')[0] + '/' : '(root)';
    if (!folders.has(top)) folders.set(top, []);
    folders.get(top).push(h);
  }
  const out = [`${hits.length} references to ${symbol} in ${new Set(hits.map((h) => h.file)).size} files`];
  let shown = 0;
  for (const [top, list] of [...folders].sort((a, b) => b[1].length - a[1].length)) {
    out.push(`${top} (${list.length})`);
    const take = list.slice(0, Math.max(0, Math.min(MAX_REFS_PER_FOLDER, MAX_REFS - shown)));
    for (const h of take) out.push(`  ${h.file}:${h.line}: ${h.text}`);
    shown += take.length;
    if (take.length < list.length) out.push(`  … ${list.length - take.length} more in ${top}`);
  }
  return out;
}

function history(head, file) {
  if (!file) fail('Usage: facts.mjs history <path>');
  const log = git(['log', '--since=6 months ago', '--date=short', '--numstat', '--format=%x00%h%x09%ad%x09%an%x09%s', head, '--', file]);
  const commits = log.split('\0').filter((r) => r.trim()).map((record) => {
    const [first, ...stat] = record.trim().split('\n');
    const [hash, date, author, ...subject] = first.split('\t');
    const [added, removed] = (stat.find((l) => /^\d+\t\d+\t/.test(l)) || '0\t0').split('\t').map(Number);
    return { hash, date, author, subject: subject.join('\t'), added, removed };
  });
  if (!commits.length) return [`${file}: no commits in the last 6 months.`];
  const reverts = commits.filter((c) => /^revert\b/i.test(c.subject));
  const sum = (key) => commits.reduce((n, c) => n + c[key], 0);
  const out = [`${file}: ${commits.length} commits by ${new Set(commits.map((c) => c.author)).size} authors in the last 6 months, +${sum('added')} -${sum('removed')} lines, ${reverts.length} reverts`];
  if (gitOk(['rev-parse', '--is-shallow-repository']) && git(['rev-parse', '--is-shallow-repository']).trim() === 'true') out.push('Note: this is a shallow clone, so older history is missing.');
  for (const c of reverts) out.push(`  revert ${c.hash} ${c.date} ${c.subject}`);
  for (const c of commits.slice(0, MAX_COMMITS)) out.push(`  ${c.hash} ${c.date} ${c.author}: ${c.subject}`);
  if (commits.length > MAX_COMMITS) out.push(`  … ${commits.length - MAX_COMMITS} older commits`);
  return out;
}

function owners(head, file) {
  if (!file) fail('Usage: facts.mjs owners <path>');
  const source = ['.github/CODEOWNERS', 'CODEOWNERS', 'docs/CODEOWNERS'].find((f) => gitOk(['cat-file', '-e', `${head}:${f}`]));
  if (!source) return [`${file}: this repo has no CODEOWNERS file.`];
  let match = null;
  git(['show', `${head}:${source}`]).split('\n').forEach((raw, i) => {
    const [pattern, ...names] = raw.replace(/#.*/, '').trim().split(/\s+/);
    if (pattern && pathPattern(pattern).test(file)) match = { pattern, names, line: i + 1 };
  });
  if (!match) return [`${file}: no CODEOWNERS rule matches.`];
  return [`${file}: ${match.names.join(' ') || 'explicitly unowned'} (${source}:${match.line}, pattern ${match.pattern})`];
}

function show(head, file, start, end) {
  const [from, to] = [Number(start), Number(end ?? start)];
  if (!file || !Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to < from) fail('Usage: facts.mjs show <path> <start> <end>');
  if (!gitOk(['cat-file', '-e', `${head}:${file}`])) fail(`${file} does not exist at ${head.slice(0, 8)}. For a deleted file, read the diff in changes.json.`);
  const lines = git(['show', `${head}:${file}`]).split('\n');
  const last = Math.min(to, from + MAX_SHOW - 1, lines.length);
  const out = [`${file}:${from}-${last} at ${head.slice(0, 8)}`];
  for (let n = from; n <= last; n++) out.push(`${n}\t${lines[n - 1]}`);
  if (last < to && last < lines.length) out.push(`… stopped after ${MAX_SHOW} lines; ask for the next range.`);
  return out;
}

const argv = process.argv.slice(2);
const [command, ...rest] = positional(argv);
const commands = { refs, history, owners, show };
if (!commands[command]) fail('Usage: facts.mjs refs <symbol> | history <path> | owners <path> | show <path> <start> <end>');
let head;
try {
  head = arg(argv, '--rev') ? git(['rev-parse', '--verify', `${arg(argv, '--rev')}^{commit}`]).trim()
    : readJson(path.join(runDir(arg(argv, '--run')), 'changes.json')).target.head;
} catch (e) { fail(e.message.split('\n')[0]); }
// refs, history and owners take several names or paths in one call, so the judge never needs a shell loop.
const lookups = command === 'show' || rest.length < 2 ? [rest] : rest.map((one) => [one]);
console.log(lookups.map((args) => commands[command](head, ...args).join('\n')).join('\n\n'));
