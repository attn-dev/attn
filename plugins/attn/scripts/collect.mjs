#!/usr/bin/env node
// attn collect: resolve a PR, split its diff into changes, and prove which ones are low.
//
// Usage (run inside the repo):
//   node collect.mjs                         current branch vs the default branch
//   node collect.mjs 482                     PR #482 of this repo (needs gh)
//   node collect.mjs https://github.com/o/r/pull/482
//   node collect.mjs --base main --head feature/x
//
// Writes <repo>/.attn/runs/<run>/changes.json and prints a short summary.
import path from 'node:path';
import { mkdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { git, gitOk, gh, attnDir, setLatest, writeJson, arg, positional, originSlug } from './lib.mjs';

const argv = process.argv.slice(2);
const target = positional(argv)[0];

function defaultBranch() {
  try {
    return git(['symbolic-ref', '--short', 'refs/remotes/origin/HEAD']).trim().replace(/^origin\//, '');
  } catch {
    for (const b of ['main', 'master']) {
      if (gitOk(['rev-parse', '--verify', '--quiet', `origin/${b}`]) || gitOk(['rev-parse', '--verify', '--quiet', b])) return b;
    }
    throw new Error('Could not find the default branch. Pass --base <ref>.');
  }
}

function resolveRef(ref) {
  for (const cand of [ref, `origin/${ref}`]) {
    if (gitOk(['rev-parse', '--verify', '--quiet', `${cand}^{commit}`])) return git(['rev-parse', `${cand}^{commit}`]).trim();
  }
  throw new Error(`Unknown ref: ${ref}`);
}

function resolveTarget() {
  const explicitBase = arg(argv, '--base');
  const explicitHead = arg(argv, '--head');
  if (explicitBase || explicitHead) {
    const head = resolveRef(explicitHead || 'HEAD');
    const baseTip = resolveRef(explicitBase || defaultBranch());
    const base = git(['merge-base', baseTip, head]).trim();
    return { kind: 'range', label: `${explicitBase || 'default'}...${explicitHead || 'HEAD'}`, base, head };
  }

  let number = null;
  if (target && /^\d+$/.test(target)) number = target;
  if (target && /github\.com\/[^/]+\/[^/]+\/pull\/\d+/.test(target)) {
    const m = target.match(/github\.com\/([^/]+)\/([^/]+)\/pull\/(\d+)/);
    const slug = originSlug();
    if (!slug || slug.toLowerCase() !== `${m[1]}/${m[2]}`.toLowerCase()) {
      throw new Error(`That PR is in ${m[1]}/${m[2]}, but this folder is ${slug || 'not a GitHub repo'}. Clone ${m[1]}/${m[2]} and run attn there, so it can read the code around each change.`);
    }
    number = m[3];
  }

  if (number) {
    const info = JSON.parse(gh(['pr', 'view', number, '--json', 'number,title,url,author,baseRefName,headRefName']));
    git(['fetch', '--quiet', 'origin', `+refs/pull/${number}/head:refs/attn/pr-${number}`]);
    git(['fetch', '--quiet', 'origin', info.baseRefName]);
    const head = git(['rev-parse', `refs/attn/pr-${number}`]).trim();
    const base = git(['merge-base', `origin/${info.baseRefName}`, head]).trim();
    return { kind: 'pr', label: `#${number}`, base, head, pr: { number: info.number, title: info.title, url: info.url, author: info.author?.login, baseRef: info.baseRefName, headRef: info.headRefName } };
  }

  if (target) throw new Error(`Don't know how to review "${target}". Use a PR number, a PR URL, or --base/--head.`);
  const head = resolveRef('HEAD');
  const baseBranch = defaultBranch();
  const base = git(['merge-base', resolveRef(baseBranch), head]).trim();
  const branch = git(['rev-parse', '--abbrev-ref', 'HEAD']).trim();
  return { kind: 'branch', label: branch, base, head, branch, baseRef: baseBranch };
}

// ---------- classification and proofs ----------

const LOCKFILES = {
  'package-lock.json': ['package.json'], 'npm-shrinkwrap.json': ['package.json'], 'yarn.lock': ['package.json'],
  'pnpm-lock.yaml': ['package.json'], 'bun.lockb': ['package.json'], 'bun.lock': ['package.json'],
  'Cargo.lock': ['Cargo.toml'], 'poetry.lock': ['pyproject.toml'], 'uv.lock': ['pyproject.toml'],
  'Pipfile.lock': ['Pipfile'], 'Gemfile.lock': ['Gemfile'], 'composer.lock': ['composer.json'],
  'go.sum': ['go.mod'], 'mix.lock': ['mix.exs'], 'pubspec.lock': ['pubspec.yaml'],
};
const CODE = /\.(js|jsx|mjs|cjs|ts|tsx|mts|cts|py|go|rb|java|kt|kts|rs|cs|php|swift|scala|exs?|c|cc|cpp|h|hpp|m|dart|vue|svelte)$/i;
const PROSE = /\.(md|markdown|rst|adoc)$/i;
// Prose that an agent or a tool executes is behaviour, not documentation.
const INSTRUCTIONS = /(^|\/)(SKILL|CLAUDE|AGENTS|GEMINI)\.md$|(^|\/)\.(claude|cursor|github|agents)\/|(^|\/)(prompts?|skills|commands|agents|rules)\/|prompt/i;
const WELL_KNOWN_PROSE = /^(README|CHANGELOG|CONTRIBUTING|LICENSE|CODE_OF_CONDUCT|SECURITY)\b/i;
// Files that list or link docs without reading them.
const REF_IGNORED = /(^|\/)(mkdocs\.ya?ml|_toc\.ya?ml|sidebars?\.[cm]?[jt]s|package\.json|pyproject\.toml|Cargo\.toml|CODEOWNERS|\.gitattributes)$/;
const SKIP_MARKER = /skip|pending|\.(only|todo)\b|\b[xf](it|describe|test)\s*\(|@(Disabled|Ignore)\b/i;

const GENERATED_PATH = /(^|\/)(dist|public\/assets|\.next|node_modules)\/|\.min\.(js|css)$|\.(js|css)\.map$/i;
// A content hash in the filename: 8+ hex characters with both letters and digits, so dates don't match.
const HASHED_NAME = /[.-](?=[0-9a-f]*[a-f])(?=[0-9a-f]*[0-9])[0-9a-f]{8,}\.(m?js|css)$/i;
const GENERATED_HEADER = /@generated|do not edit|code generated|auto-?generated/i;

// Build output is low by rule, not by proof: nobody can review it line by line. The reason says so.
function generatedReason(file, base, head) {
  const p = file.path;
  if (GENERATED_PATH.test(p)) return 'its path is a build output location';
  if (HASHED_NAME.test(p)) return 'its filename carries a content hash';
  const rev = file.status === 'deleted' ? base : head;
  try {
    if (/: (set|true)$/.test(git(['check-attr', '--source', rev, 'linguist-generated', '--', p]).trim())) return '.gitattributes marks it linguist-generated';
    // Headers count only in code files: a compiled requirements.txt is a dependency change, not build output.
    const firstLines = CODE.test(p) ? git(['show', `${rev}:${p}`]).split('\n', 3).join('\n') : '';
    if (GENERATED_HEADER.test(firstLines)) return 'its header says it is generated';
  } catch { /* unreadable: not generated as far as we can tell */ }
  return null;
}

function isTestPath(p) {
  if (/(^|\/)(tests?|__tests__|__snapshots__)\//i.test(p)) return true;
  return CODE.test(p) && (/[._](test|spec)\.[a-z0-9]+$/i.test(p) || /(^|\/)test_[^/]+\.py$/i.test(p));
}

// Tests are proven only when nothing is taken away: a removed or skipped test hides risk.
function testProof(file) {
  if (file.status === 'added') return 'New test file: only the test suite runs it.';
  if (file.status !== 'modified') return null;
  const lines = file.hunks.flatMap((h) => h.lines);
  if (lines.some((l) => l.startsWith('-'))) return null;
  if (lines.some((l) => l.startsWith('+') && SKIP_MARKER.test(l))) return null;
  return 'Test code: lines added, none removed or skipped.';
}

// Files at `rev` that mention `text`, or null if git grep failed (callers must then not prove).
function filesMentioning(text, rev) {
  const r = spawnSync('git', ['grep', '-l', '-I', '-F', '-e', text, rev, '--'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0 && r.status !== 1) return null;
  return r.stdout.split('\n').filter(Boolean).map((l) => l.slice(rev.length + 1));
}

function docsProof(p, head) {
  if (!PROSE.test(p) || INSTRUCTIONS.test(p)) return null;
  const name = path.posix.basename(p);
  if (!WELL_KNOWN_PROSE.test(name)) {
    const mentions = filesMentioning(name, head);
    if (!mentions) return null;
    const readers = mentions.filter((f) => f !== p && !REF_IGNORED.test(f) && !(PROSE.test(f) && !INSTRUCTIONS.test(f)));
    if (readers.length) return null;
  }
  return 'Documentation: prose that no code or agent instruction file refers to.';
}

const squeezeJson = (s) => s.replace(/"(?:[^"\\]|\\.)*"|\s+/g, (m) => (m[0] === '"' ? m : ''));

function jsonFormatProof(p, base, head) {
  try {
    const [a, b] = [base, head].map((rev) => git(['show', `${rev}:${p}`]));
    JSON.parse(a); JSON.parse(b); // strict JSON only: comments would confuse squeezeJson
    return squeezeJson(a) === squeezeJson(b) ? 'Formatting only: the JSON is identical once whitespace outside strings is removed.' : null;
  } catch { return null; }
}

// Returns { kind, reason } when the change is proven low, else null. Anything unsure is null.
function proofFor(file, allPaths, base, head) {
  const p = file.path;
  const name = path.posix.basename(p);
  if (file.binary) return null;
  const proven = (kind, reason) => (reason ? { kind, reason } : null);
  const generated = generatedReason(file, base, head);
  if (generated) return proven('generated', `Build output: ${generated}. Not read line by line.`);
  if (isTestPath(p)) return proven('test', testProof(file));
  if (LOCKFILES[name]) {
    const dir = path.posix.dirname(p);
    const manifest = LOCKFILES[name].map((m) => (dir === '.' ? m : `${dir}/${m}`)).find((m) => allPaths.has(m));
    return proven('lockfile', manifest && `Lockfile regenerated alongside ${manifest} in this PR. Not read line by line.`);
  }
  if (PROSE.test(p)) return proven('docs', docsProof(p, head));
  if (file.status === 'modified' && /\.json$/i.test(p)) return proven('json-format', jsonFormatProof(p, base, head));
  return null;
}

// ---------- diff parsing ----------

function parseDiff(text) {
  const files = [];
  let f = null, h = null;
  for (const line of text.split('\n')) {
    // Inside a hunk, count lines against the header so content like "--- x" or "diff --git" is never read as structure.
    if (h && (h.oldLeft > 0 || h.newLeft > 0)) {
      if (line.startsWith('+')) h.newLeft--;
      else if (line.startsWith('-')) h.oldLeft--;
      else if (!line.startsWith('\\')) { h.oldLeft--; h.newLeft--; }
      h.lines.push(line === '' ? ' ' : line);
      continue;
    }
    if (h && line.startsWith('\\')) { h.lines.push(line); continue; }
    if (line.startsWith('diff --git ')) {
      const m = line.match(/^diff --git a\/(.+) b\/(.+)$/);
      f = { path: m ? m[2] : line, oldPath: m ? m[1] : null, status: 'modified', binary: false, blobs: '', hunks: [] };
      files.push(f); h = null; continue;
    }
    if (!f) continue;
    if (line.startsWith('new file mode')) { f.status = 'added'; continue; }
    if (line.startsWith('deleted file mode')) { f.status = 'deleted'; continue; }
    if (line.startsWith('rename from ')) { f.status = 'renamed'; f.oldPath = line.slice(12); continue; }
    if (line.startsWith('rename to ')) { f.path = line.slice(10); continue; }
    if (line.startsWith('Binary files ')) { f.binary = true; continue; }
    if (line.startsWith('index ')) { f.blobs = line.split(' ')[1]; continue; }
    const hm = line.match(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@ ?(.*)$/);
    if (hm) {
      h = { oldStart: +hm[1], oldLen: hm[2] === undefined ? 1 : +hm[2], newStart: +hm[3], newLen: hm[4] === undefined ? 1 : +hm[4], context: hm[5].trim(), lines: [] };
      h.oldLeft = h.oldLen; h.newLeft = h.newLen;
      f.hunks.push(h);
    }
  }
  return files;
}

function countLines(hunks) {
  let added = 0, removed = 0;
  for (const h of hunks) for (const l of h.lines) {
    if (l.startsWith('+')) added++; else if (l.startsWith('-')) removed++;
  }
  return { added, removed };
}

function changedRange(h) {
  // First and last changed line in the new file (or old file if only deletions).
  let n = h.newStart, first = null, last = null, anyAdded = false;
  for (const l of h.lines) {
    if (l.startsWith('+')) { first ??= n; last = n; anyAdded = true; n++; }
    else if (l.startsWith('-')) { first ??= n; last = Math.max(last ?? n, n); }
    else if (l.startsWith(' ')) n++;
  }
  if (first === null) first = last = h.newStart;
  return { start: first, end: Math.max(first, last), side: anyAdded ? 'new' : 'new-after-deletion' };
}

function symbolOf(h) {
  const c = h.context.replace(/\s*\{\s*$/, '').trim();
  return c ? c.slice(0, 120) : '(top level)';
}

const MAX_SNIPPET = 160;

// ---------- main ----------

const t = resolveTarget();
const diffText = git(['diff', '--no-color', '--find-renames', '-U3', t.base, t.head]);
const files = parseDiff(diffText);
const allPaths = new Set(files.map((f) => f.path));
const changes = [];
// An id is a hash of what changed, not where: it survives new pushes that leave the change alone.
const idFor = (f, symbol, hunks) => 'c-' + createHash('sha1')
  .update([f.path, f.status, symbol, f.blobs, ...hunks.flatMap((h) => h.lines.filter((l) => !l.startsWith(' ')))].join('\n')).digest('hex').slice(0, 8);

for (const f of files) {
  const { added, removed } = countLines(f.hunks);
  const proof = proofFor(f, allPaths, t.base, t.head);
  if (proof || f.binary || f.hunks.length === 0) {
    changes.push({
      id: idFor(f, '(whole file)', f.hunks), file: f.path, old_file: f.status === 'renamed' ? f.oldPath : undefined, status: f.status,
      symbol: '(whole file)', lines: null, added, removed,
      tier: proof ? 'low' : null, proven: proof,
      note: f.binary ? 'Binary file' : (f.hunks.length === 0 && !proof ? 'Rename or mode change with no content change' : undefined),
      diff: proof ? undefined : '',
    });
    continue;
  }
  // Group hunks in the same enclosing declaration into one change.
  const groups = new Map();
  for (const h of f.hunks) {
    const key = symbolOf(h);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(h);
  }
  for (const [symbol, hunks] of groups) {
    const c = countLines(hunks);
    const ranges = hunks.map(changedRange);
    const body = hunks.map((h) => `@@ -${h.oldStart},${h.oldLen} +${h.newStart},${h.newLen} @@ ${h.context}\n${h.lines.join('\n')}`).join('\n');
    const bodyLines = body.split('\n');
    changes.push({
      id: idFor({ ...f, blobs: '' }, symbol, hunks), file: f.path, old_file: f.status === 'renamed' ? f.oldPath : undefined, status: f.status,
      symbol, lines: { start: Math.min(...ranges.map((r) => r.start)), end: Math.max(...ranges.map((r) => r.end)) },
      added: c.added, removed: c.removed, tier: null, proven: null,
      diff: bodyLines.length > MAX_SNIPPET ? bodyLines.slice(0, MAX_SNIPPET).join('\n') + `\n… ${bodyLines.length - MAX_SNIPPET} more lines` : body,
    });
  }
}

const runName = (t.kind === 'pr' ? `pr-${t.pr.number}` : t.kind === 'branch' ? `branch-${t.branch.replace(/[^\w.-]+/g, '_')}` : 'range') + `-${t.head.slice(0, 8)}`;
const dir = path.join(attnDir(), runName);
mkdirSync(dir, { recursive: true });

// Every changed line must belong to exactly one change, or nothing downstream can say "ignore this".
const numstat = git(['diff', '--numstat', '--find-renames', t.base, t.head]).split('\n').filter(Boolean)
  .reduce((sum, l) => { const [a, r] = l.split('\t'); return sum + (a === '-' ? 0 : +a + +r); }, 0);
const covered = changes.reduce((sum, c) => sum + c.added + c.removed, 0);
if (covered !== numstat) throw new Error(`attn lost track of lines: git reports ${numstat} changed, changes cover ${covered}. Review this PR by hand.`);
if (new Set(changes.map((c) => c.id)).size !== changes.length) throw new Error('attn produced duplicate change ids. Review this PR by hand.');

const totals = changes.reduce((a, c) => ({ added: a.added + c.added, removed: a.removed + c.removed }), { added: 0, removed: 0 });
const proven = changes.filter((c) => c.proven);
const toJudge = changes.filter((c) => !c.proven);

writeJson(path.join(dir, 'changes.json'), {
  version: 3,
  generated_at: new Date().toISOString(),
  repo: originSlug(),
  target: { kind: t.kind, label: t.label, base: t.base, head: t.head, branch: t.branch, base_ref: t.baseRef || t.pr?.baseRef },
  pr: t.pr || null,
  totals: { files: files.length, changes: changes.length, lines: totals.added + totals.removed, ...totals },
  changes,
});
setLatest(dir);

console.log(`attn: ${t.label} · ${files.length} files · ${totals.added + totals.removed} changed lines`);
console.log(`  ${proven.length} changes proven low (${proven.reduce((s, c) => s + c.added + c.removed, 0)} lines)`);
console.log(`  ${toJudge.length} changes to judge: ${toJudge.map((c) => c.id).join(', ') || 'none'}`);
console.log(`  run folder: ${dir}`);
