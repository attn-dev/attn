// render.mjs is the last line of defence: whatever the model wrote, tiers only move up and uncited claims go.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { makeRepo } from './helpers.mjs';

const names = ['auth', 'cited', 'uncited', 'badcite', 'unjudged', 'loud', 'badtier'];
const repo = makeRepo();
repo.commit({ 'README.md': '# app\n', ...Object.fromEntries(names.map((n) => [`src/${n}.js`, `export const ${n} = 1;\n`])) });
repo.git('checkout', '-qb', 'feature');
repo.commit({ 'README.md': '# app\nMore.\n', ...Object.fromEntries(names.map((n) => [`src/${n}.js`, `export const ${n} = 2;\n`])) }, 'Change things');
repo.run('collect.mjs', '--base', 'main', '--head', 'feature');
after(repo.cleanup);

const runFolder = readFileSync(join(repo.dir, '.attn/runs/latest'), 'utf8').trim();
const idOf = (file) => repo.latest('changes.json').changes.find((c) => c.file === file).id;
const headCommit = repo.git('rev-parse', 'feature').trim();
const judge = (file, fields) => ({ id: idOf(file), reason: 'Because.', look_at: [], ...fields });

function render(judgments) {
  if (judgments) writeFileSync(join(runFolder, 'judgments.json'), JSON.stringify(judgments));
  const summary = repo.run('render.mjs');
  const report = repo.latest('report.json');
  const tier = (file) => report.changes.find((c) => c.file === file).tier;
  return { summary, report, tier, brief: readFileSync(join(runFolder, 'brief.md'), 'utf8'), html: readFileSync(join(runFolder, 'review.html'), 'utf8') };
}

const bare = render(null); // rendered before any judgments.json exists
test('with no judgments at all, every unproven change is medium and proofs stand', () => {
  const { tier, report } = bare;
  assert.equal(tier('README.md'), 'low');
  for (const n of names) assert.equal(tier(`src/${n}.js`), 'medium');
  assert.match(report.problems.join(' '), /missing or invalid/);
});

const out = render({
  rubric_version: 'v1', pr_summary: 'Changes things.',
  judgments: [
    judge('src/auth.js', {
      tier: 'critical', title: 'Auth constant', behaviour: 'Auth now returns 2.', look_at: ['src/auth.js:1'],
      evidence: [{ kind: 'history', text: 'Changed here.', cite: headCommit }, { kind: 'refs', text: 'Made up.', cite: 'src/ghost.js:9' }],
    }),
    judge('src/cited.js', { tier: 'low', look_at: ['src/cited.js:1'] }),
    judge('src/uncited.js', { tier: 'low' }),
    judge('src/badcite.js', { tier: 'low', look_at: ['src/badcite.js:99', 'src/ghost.js:1', 'not a citation'] }),
    judge('src/loud.js', { tier: 'high', title: 'Loud <script>alert(1)</script>', reason: '<img src=x onerror=alert(1)> "quoted"' }),
    judge('src/badtier.js', { tier: 'verified', look_at: ['src/badtier.js:1'] }),
    judge('README.md', { tier: 'critical', look_at: ['README.md:1'] }),
    { id: 'c-00000000', tier: 'low', reason: 'x', look_at: [] },
  ],
});

test('a cited judgment is kept as the model gave it', () => {
  assert.equal(out.tier('src/auth.js'), 'critical');
  assert.equal(out.tier('src/cited.js'), 'low');
});

test('low without a valid citation becomes medium', () => {
  assert.equal(out.tier('src/uncited.js'), 'medium');
  assert.equal(out.tier('src/badcite.js'), 'medium'); // line out of range, missing file, not a citation
});

test('a missing citation never lowers a tier', () => {
  assert.equal(out.tier('src/loud.js'), 'high');
  assert.match(out.brief, /HIGH: Loud [\s\S]*no valid citation/);
});

test('unjudged changes and invalid tiers fall back to medium', () => {
  assert.equal(out.tier('src/unjudged.js'), 'medium');
  assert.equal(out.tier('src/badtier.js'), 'medium');
});

test('the model cannot change a proven change, in either direction', () => {
  assert.equal(out.tier('README.md'), 'low');
  assert.match(out.report.problems.join(' '), /settled by a rule/);
});

test('evidence without a real citation is dropped; a real commit is kept', () => {
  const auth = out.report.changes.find((c) => c.file === 'src/auth.js');
  assert.deepEqual(auth.evidence.map((e) => e.kind), ['history']);
  assert.match(out.report.problems.join(' '), /unknown change, c-00000000/);
});

test('the brief leads with the count and ends with a file map', () => {
  assert.match(out.brief, /^# 2 of 8 changes need you\n/);
  assert.match(out.brief, /CRITICAL: Auth constant/);
  assert.match(out.brief, /\| src\/auth\.js \| critical \| 1 \|/);
  assert.match(out.brief, /\| README\.md \| low \| nothing \|/);
});

test('the terminal summary is five lines', () => {
  const lines = out.summary.trim().split('\n');
  assert.equal(lines.length, 5);
  assert.match(lines[1], /^2 need you \(1 critical, 1 high\): Auth constant · Loud /);
  assert.match(lines[2], /^4 medium · 2 low \(1 proven, 0 not read, 1 judged\)/);
});

test('review.html leads with lines to read and one place to start', () => {
  assert.match(out.html, /<h1>Read 12 lines, not 15\.<\/h1><span class="radius">Blast radius <span class="pill critical">Critical<\/span>/);
  assert.equal(out.report.blast_radius, 'critical');
  assert.equal(bare.report.blast_radius, 'medium'); // nothing judged: the riskiest change is a medium fallback
  assert.match(out.brief, /\*\*Blast radius: critical\.\*\*/);
  assert.match(out.summary, /^attn · main\.\.\.feature · blast radius critical · /);
  assert.match(out.html, /<div class="note brand"><h3>Start here<\/h3><p><code>src\/auth\.js:1<\/code>: Because\. <a href="#c-[0-9a-f]{8}">Go to the change<\/a>/);
  assert.doesNotMatch(out.html, /<th>Risk<\/th>/); // the per-change list is the sidebar's job
});

test('review.html shows each change as a diff hunk with line numbers and the reason above it', () => {
  assert.match(out.html, /<details class="card change critical" id="c-[0-9a-f]{8}" open>/);
  assert.match(out.html, /<tr class="del"><td class="n">1<\/td><td class="n"><\/td><td class="s">-<\/td><td>export const auth = 1;<\/td><\/tr>/);
  assert.match(out.html, /<tr class="add"><td class="n"><\/td><td class="n">1<\/td><td class="s">\+<\/td><td>export const auth = 2;<\/td><\/tr>/);
  assert.match(out.html, /<div class="note critical"><h3>Why the blast radius is critical<\/h3>\s*<p><strong>Auth constant<\/strong><\/p><p>Auth now returns 2\.<\/p>/);
  assert.match(out.html, /<span class="dim">Look at<\/span> <code>src\/auth\.js:1<\/code>/);
});

test('review.html keeps low changes collapsed and says why each is low', () => {
  assert.match(out.html, /<details class="group" id="low"><summary>Low <span>· 2 changes, 3 lines, collapsed/);
  assert.match(out.html, /<details class="card change low" id="c-[0-9a-f]{8}">/);
  assert.match(out.html, /Proven · Documentation/);
});

test('review.html escapes everything the PR or the model wrote, and loads nothing', () => {
  assert.doesNotMatch(out.html, /<img|onerror=alert\(1\)>|<script>alert/);
  assert.equal(out.html.match(/<script/g).length, 2); // only the two fixed mode scripts, which the CSP pins by hash
  assert.match(out.html, /script-src 'sha256-[A-Za-z0-9+\/=]+' 'sha256-[A-Za-z0-9+\/=]+';/);
  assert.match(out.html, /Loud &lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.doesNotMatch(out.html, /(src|href)="(?!https:\/\/github\.com\/|#c-|#low|#top)/);
  assert.doesNotMatch(out.html, /@import|url\(/);
});

test('review.html has a sidebar that links to every change worth reading, grouped by tier', () => {
  const nav = out.html.slice(out.html.indexOf('<nav'), out.html.indexOf('</nav>'));
  assert.match(nav, /<h3><a href="#c-[0-9a-f]{8}">Critical · 1<\/a><span>2 lines<\/span><\/h3><a class="item" href="#c-[0-9a-f]{8}" title="src\/auth\.js"><i class="dot critical"><\/i><b>Auth constant<\/b><span class="mono">auth\.js:1<\/span>/);
  assert.match(nav, /High · 1<\/a>/);
  assert.match(nav, /Medium · 4<\/a><span>8 lines/);
  assert.equal(nav.match(/class="item" href="#c-/g).length, 6);
  assert.match(nav, /<a href="#low">Low · 2<\/a>/);
  for (const [, id] of nav.matchAll(/href="#(c-[0-9a-f]{8})"/g)) assert.ok(out.html.includes(`id="${id}"`), `${id} has no card`);
});

test('render --theme applies a theme by name and rejects an unknown one', () => {
  repo.run('render.mjs', '--theme', 'contrast');
  assert.match(readFileSync(join(runFolder, 'review.html'), 'utf8'), /--ink:#000000;/);
  assert.throws(() => repo.run('render.mjs', '--theme', 'neon'), /Unknown theme "neon"/);
});

test('render --intro off leaves the brand intro out', () => {
  repo.run('render.mjs');
  assert.match(readFileSync(join(runFolder, 'review.html'), 'utf8'), /class="intro"/);
  repo.run('render.mjs', '--intro', 'off');
  assert.doesNotMatch(readFileSync(join(runFolder, 'review.html'), 'utf8'), /class="intro"/);
});

test('render --density switches between compact and comfortable', () => {
  repo.run('render.mjs');
  assert.match(readFileSync(join(runFolder, 'review.html'), 'utf8'), /--text:14px;/);
  repo.run('render.mjs', '--density', 'comfortable');
  assert.match(readFileSync(join(runFolder, 'review.html'), 'utf8'), /--text:15px;/);
  assert.throws(() => repo.run('render.mjs', '--density', 'huge'), /Unknown density/);
});
