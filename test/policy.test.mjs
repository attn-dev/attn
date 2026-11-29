// Team floors: read from the base commit, applied after the model, and only ever upward.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { makeRepo } from './helpers.mjs';

const POLICY = 'floors:\n  "src/auth/**": high   # sessions and tokens\n  \'*.md\': medium\n  src/pay.js: low\n';
const FILES = (n) => ({ 'src/auth/login.js': `export const a = ${n};\n`, 'src/pay.js': `export const p = ${n};\n`, 'src/other.js': `export const o = ${n};\n`, 'README.md': `# v${n}\n` });

// Every unproven change is judged `tier` with a valid citation, so only the floors can move it.
function review(basePolicy, headPolicy, tier = 'low') {
  const repo = makeRepo();
  repo.commit({ ...FILES(1), ...(basePolicy ? { '.attn/policy.yml': basePolicy } : {}) });
  repo.git('checkout', '-qb', 'feature');
  repo.commit({ ...FILES(2), ...(headPolicy === undefined ? {} : { '.attn/policy.yml': headPolicy }) });
  repo.run('collect.mjs', '--base', 'main', '--head', 'feature');
  const runFolder = readFileSync(join(repo.dir, '.attn/runs/latest'), 'utf8').trim();
  const judgments = repo.latest('changes.json').changes.filter((c) => !c.proven && c.status !== 'deleted')
    .map((c) => ({ id: c.id, tier, reason: 'Because.', look_at: [`${c.file}:1`] }));
  writeFileSync(join(runFolder, 'judgments.json'), JSON.stringify({ rubric_version: 'v1', judgments }));
  repo.run('render.mjs');
  const report = repo.latest('report.json');
  const brief = readFileSync(join(runFolder, 'brief.md'), 'utf8');
  repo.cleanup();
  return { report, brief, change: (file) => report.changes.find((c) => c.file === file) };
}

test('a floor raises a cited low from the model, and says which rule did it', () => {
  const { change, brief } = review(POLICY);
  assert.equal(change('src/auth/login.js').tier, 'high');
  assert.equal(change('src/auth/login.js').source, 'floor');
  assert.match(brief, /Team policy: src\/auth\/\*\* is at least high/);
  assert.equal(change('src/other.js').tier, 'low');
});

test('a floor raises a proven change too', () => {
  assert.equal(review(POLICY).change('README.md').tier, 'medium');
});

test('a floor never lowers a tier', () => {
  const { change } = review(POLICY, undefined, 'critical');
  assert.equal(change('src/pay.js').tier, 'critical');
  assert.equal(change('src/auth/login.js').tier, 'critical');
});

test('a PR cannot weaken the policy it is judged by, and editing the policy is at least high', () => {
  const { change } = review(POLICY, 'floors:\n  "src/auth/**": low\n');
  assert.equal(change('src/auth/login.js').tier, 'high');
  assert.equal(change('.attn/policy.yml').tier, 'high');
});

test('adding a policy in the PR does not apply its floors yet, but is itself at least high', () => {
  const { change } = review(null, POLICY);
  assert.equal(change('src/auth/login.js').tier, 'low');
  assert.equal(change('.attn/policy.yml').tier, 'high');
});

test('a policy attn cannot read makes every change at least high', () => {
  const { report } = review('floors:\n  - path: src/auth\n    tier: high\n');
  assert.ok(report.changes.every((c) => c.tier === 'high'));
  assert.equal(report.problems.filter((p) => /cannot read/.test(p)).length, 1);
});
