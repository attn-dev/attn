#!/usr/bin/env node
// attn render: merge changes.json with the model's judgments.json, enforce the rules, and write
// report.json, brief.md and review.html in the run folder. The model's output is data: anything invalid, unknown
// or uncited is dropped here, and a tier can only move up from what the model said.
//
//   node render.mjs [--run <dir>] [--theme attn|contrast] [--density compact|comfortable] [--mode auto|light|dark] [--intro off]
import path from 'node:path';
import { writeFileSync } from 'node:fs';
import { briefHtml } from './brief/index.mjs';
import { git, gitOk, runDir, readJson, writeJson, arg, pathPattern } from './lib.mjs';

const TIERS = ['low', 'medium', 'high', 'critical'];
const atLeast = (tier, floor) => TIERS[Math.max(TIERS.indexOf(tier), TIERS.indexOf(floor))];
const oneLine = (s, max = 400) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

const dir = runDir(arg(process.argv.slice(2), '--run'));
const data = readJson(path.join(dir, 'changes.json'));
const { base, head } = data.target;
const problems = [];

let judged = { judgments: [] };
try {
  judged = readJson(path.join(dir, 'judgments.json'));
  if (!Array.isArray(judged.judgments)) throw new Error('no judgments array');
} catch {
  judged = { judgments: [] };
  problems.push('judgments.json is missing or invalid, so every unproven change is medium.');
}
const byId = new Map(judged.judgments.filter((j) => j && typeof j.id === 'string').map((j) => [j.id, j]));

// A citation is valid only if the file exists in this PR's head (or base, for deleted code) and the lines are in range.
const lineCounts = new Map();
function lineCount(file) {
  if (!lineCounts.has(file)) {
    const rev = [head, base].find((r) => gitOk(['cat-file', '-e', `${r}:${file}`]));
    lineCounts.set(file, rev ? git(['show', `${rev}:${file}`]).split('\n').length : null);
  }
  return lineCounts.get(file);
}
function validCite(cite) {
  const m = /^([^\s:]+):(\d+)(?:-(\d+))?$/.exec(typeof cite === 'string' ? cite : '');
  if (!m) return false;
  const [from, to, max] = [+m[2], +(m[3] ?? m[2]), lineCount(m[1])];
  return max !== null && from >= 1 && to >= from && to <= max;
}
const validCommit = (cite) => /^[0-9a-f]{7,40}$/.test(cite || '') && gitOk(['cat-file', '-e', `${cite}^{commit}`]);

function decide(change) {
  if (change.proven) {
    if (byId.has(change.id)) problems.push(`${change.id} is settled by a rule; the model's judgment for it was ignored.`);
    const source = ['generated', 'lockfile'].includes(change.proven.kind) ? 'rule' : 'proof';
    return { tier: 'low', source, reason: change.proven.reason };
  }
  const j = byId.get(change.id);
  if (!j) return { tier: 'medium', source: 'fallback', reason: 'Not judged. Needs human review.' };
  if (!TIERS.includes(j.tier) || !oneLine(j.reason)) {
    problems.push(`${change.id} had an invalid judgment and is medium.`);
    return { tier: 'medium', source: 'fallback', reason: 'The judgment for this change was invalid. Needs human review.' };
  }
  const given = Array.isArray(j.look_at) ? j.look_at : [];
  const look_at = given.filter(validCite);
  const evidenceGiven = Array.isArray(j.evidence) ? j.evidence : [];
  const evidence = evidenceGiven.filter((e) => e && oneLine(e.text) && (validCite(e.cite) || validCommit(e.cite)))
    .map((e) => ({ kind: oneLine(e.kind, 20), text: oneLine(e.text), cite: e.cite }));
  const dropped = given.length - look_at.length + evidenceGiven.length - evidence.length;
  if (dropped) problems.push(`${change.id}: dropped ${dropped} claims without a valid citation.`);
  const out = {
    tier: j.tier, source: 'model', title: oneLine(j.title, 80), behaviour: oneLine(j.behaviour), reason: oneLine(j.reason),
    look_at, evidence, reviewers: (Array.isArray(j.reviewers) ? j.reviewers : []).map((r) => oneLine(r, 60)),
  };
  if (!look_at.length) {
    out.tier = atLeast(j.tier, 'medium');
    out.uncited = true;
    if (j.tier === 'low') problems.push(`${change.id} was called low without a valid citation and is medium.`);
  }
  return out;
}

// Team floors come from the BASE commit, so a PR cannot lower the floors it is judged by.
// .attn/policy.yml is a flat map under "floors:", for example:   "src/auth/**": high
const POLICY = '.attn/policy.yml';
const floors = [{ pattern: POLICY, tier: 'high', builtIn: true }];
if (gitOk(['cat-file', '-e', `${base}:${POLICY}`])) {
  let inFloors = false;
  for (const raw of git(['show', `${base}:${POLICY}`]).split('\n')) {
    const line = raw.replace(/\s+#.*$/, '').trimEnd();
    if (!line.trim() || line.trim().startsWith('#')) continue;
    if (/^\S/.test(line)) { inFloors = /^floors:$/.test(line); continue; }
    const m = /^\s+(?:"([^"]+)"|'([^']+)'|([^\s:"']+))\s*:\s*(critical|high|medium|low)$/.exec(line);
    if (inFloors && m) floors.push({ pattern: m[1] ?? m[2] ?? m[3], tier: m[4] });
    else if (inFloors) {
      // An unreadable policy means the team's floors are unknown: the whole PR needs a human.
      problems.push(`${POLICY} has a line attn cannot read ("${oneLine(raw, 60)}"), so every change is at least high.`);
      floors.push({ pattern: '**', tier: 'high' });
      break;
    }
  }
}
function applyFloor(change) {
  const hit = floors.filter((f) => pathPattern(f.pattern).test(change.file)).sort((a, b) => TIERS.indexOf(b.tier) - TIERS.indexOf(a.tier))[0];
  if (!hit || TIERS.indexOf(hit.tier) <= TIERS.indexOf(change.tier)) return change;
  const why = hit.builtIn ? 'This change edits the review policy itself.' : `Team policy: ${hit.pattern} is at least ${hit.tier}.`;
  return { ...change, tier: hit.tier, source: 'floor', floor: why, look_at: change.look_at ?? [], evidence: change.evidence ?? [], reviewers: change.reviewers ?? [] };
}

for (const id of byId.keys()) if (!data.changes.some((c) => c.id === id)) problems.push(`judgments.json names an unknown change, ${id}; ignored.`);

const changes = data.changes.map(({ diff, proven, tier, ...c }) => applyFloor({ ...c, ...decide({ ...c, proven }) }))
  .sort((a, b) => TIERS.indexOf(b.tier) - TIERS.indexOf(a.tier));
const count = (tier) => changes.filter((c) => c.tier === tier).length;
const counts = Object.fromEntries([...TIERS].reverse().map((t) => [t, count(t)]));
const needYou = changes.filter((c) => c.tier === 'critical' || c.tier === 'high');
// The PR's blast radius is that of its riskiest change.
const blastRadius = changes.reduce((t, c) => atLeast(t, c.tier), 'low');

// The file map: each file takes its highest change, and lists the line ranges that are medium or above.
const files = [...new Set(changes.map((c) => c.file))].map((file) => {
  const own = changes.filter((c) => c.file === file);
  const tier = own.reduce((t, c) => atLeast(t, c.tier), 'low');
  const read = own.filter((c) => c.tier !== 'low').map((c) => (!c.lines ? 'whole file' : c.lines.end > c.lines.start ? `${c.lines.start}-${c.lines.end}` : `${c.lines.start}`));
  return { file, tier, read };
}).sort((a, b) => TIERS.indexOf(b.tier) - TIERS.indexOf(a.tier));

const report = {
  version: 1, rubric_version: oneLine(judged.rubric_version, 20) || null, repo: data.repo, target: data.target, pr: data.pr,
  summary: oneLine(judged.pr_summary), blast_radius: blastRadius, counts, problems, files, changes,
};
writeJson(path.join(dir, 'report.json'), report);
writeFileSync(path.join(dir, 'review.html'), briefHtml(report, new Map(data.changes.map((c) => [c.id, c.diff])), { theme: arg(process.argv.slice(2), '--theme'), density: arg(process.argv.slice(2), '--density'), mode: arg(process.argv.slice(2), '--mode'), intro: arg(process.argv.slice(2), '--intro') !== 'off' }));

// ---------- brief.md ----------

const link = (cite) => {
  const [file, range = ''] = cite.split(':');
  const [from, to] = range.split('-');
  const anchor = from ? `#L${from}${to ? `-L${to}` : ''}` : '';
  return data.repo ? `[\`${cite}\`](https://github.com/${data.repo}/blob/${head}/${file}${anchor})` : `\`${cite}\``;
};
const where = (c) => link(c.lines ? `${c.file}:${c.lines.start}${c.lines.end > c.lines.start ? `-${c.lines.end}` : ''}` : c.file);
const cell = (s) => s.replace(/\|/g, '\\|');
const label = data.pr ? `#${data.pr.number} ${oneLine(data.pr.title, 120)}` : data.target.label;
const md = [`# ${needYou.length} of ${changes.length} changes need you`, '', `**Blast radius: ${blastRadius}.** ${label} · head \`${head.slice(0, 8)}\` · ${TIERS.slice().reverse().map((t) => `${counts[t]} ${t}`).join(' · ')}`, ''];
if (judged.pr_summary) md.push(oneLine(judged.pr_summary), '');
if (problems.length) md.push('> **attn could not fully trust the judgments:**', ...problems.map((p) => `> - ${p}`), '');

if (needYou.length) md.push('## Needs you', '');
for (const c of needYou) {
  md.push(`### ${c.tier.toUpperCase()}: ${c.title || c.symbol} · ${where(c)}`, '');
  if (c.behaviour) md.push(`**Behaviour:** ${c.behaviour}`, '');
  md.push(`**Why it matters:** ${c.reason}${c.uncited ? ' _(The model gave no valid citation for this.)_' : ''}`, '');
  if (c.floor) md.push(`**Raised by policy:** ${c.floor}`, '');
  if (c.look_at.length) md.push(`**Look at:** ${c.look_at.map(link).join(' · ')}`, '');
  if (c.evidence.length) md.push('**Evidence:**', ...c.evidence.map((e) => `- ${e.kind}: ${e.text} (${validCite(e.cite) ? link(e.cite) : `\`${e.cite}\``})`), '');
  if (c.reviewers.length) md.push(`**Reviewers:** ${c.reviewers.join(', ')}`, '');
}
const medium = changes.filter((c) => c.tier === 'medium');
if (medium.length) md.push(`## Worth a look (${medium.length})`, '', ...medium.map((c) => `- ${where(c)} ${c.title ? `**${c.title}**: ` : ''}${c.reason}${c.floor ? ` _${c.floor}_` : ''}${c.look_at?.length ? ` Look at ${c.look_at.map(link).join(', ')}.` : ''}`), '');
const low = changes.filter((c) => c.tier === 'low');
if (low.length) {
  md.push(`## Low (${low.length})`, '', '<details><summary>Why each one is low</summary>', '');
  md.push(...low.map((c) => `- ${where(c)} ${c.source === 'model' ? 'judged low' : c.source === 'rule' ? 'low by rule' : 'proven low'}: ${c.reason}`), '', '</details>', '');
}
md.push('## File map', '', '| File | Tier | Read |', '|---|---|---|', ...files.map((f) => `| ${cell(f.file)} | ${f.tier} | ${f.read.join(', ') || 'nothing'} |`), '');
writeFileSync(path.join(dir, 'brief.md'), md.join('\n'));

// ---------- terminal summary (5 lines) ----------

const bySource = (s) => low.filter((c) => c.source === s).length;
console.log(`attn · ${label} · blast radius ${blastRadius} · ${changes.length} changes · ${data.totals.lines} lines`);
console.log(`${needYou.length} need you (${counts.critical} critical, ${counts.high} high)${needYou.length ? ': ' + needYou.slice(0, 4).map((c) => c.title || c.file).join(' · ') : ''}`);
console.log(`${counts.medium} medium · ${counts.low} low (${bySource('proof')} proven, ${bySource('rule')} not read, ${bySource('model')} judged)`);
console.log(problems.length ? `${problems.length} problems with the judgments; see the top of the brief` : 'every judgment kept has a valid citation');
console.log(`brief: ${path.join(dir, 'review.html')}`);
