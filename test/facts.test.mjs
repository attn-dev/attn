// facts.mjs reads everything from the PR's head commit, so these tests leave the fixture checked out on main.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { makeRepo } from './helpers.mjs';

const TOKENS = (body) => `export function issueToken(user) {\n  return ${body};\n}\n`;
const repo = makeRepo();
repo.commit({
  '.github/CODEOWNERS': '# who reviews what\n* @everyone\n/src/auth/ @auth-team @alice\n*.sql @dba\ndocs/* @writers\n',
  'src/auth/tokens.js': TOKENS('sign(user)'),
  'src/api/login.js': "import { issueToken } from '../auth/tokens.js';\nexport const login = (u) => issueToken(u);\n",
  'apps/mobile/session.js': 'const t = issueToken(me);\nconst later = issueTokenLater(me);\n',
  'many/uses.js': 'issueToken();\n'.repeat(30),
  'db/schema.sql': 'create table t (id int);\n', 'docs/a.md': 'A\n', 'docs/deep/b.md': 'B\n',
});
repo.commit({ 'src/auth/tokens.js': TOKENS('fastSign(user)') }, 'Speed up tokens');
repo.commit({ 'src/auth/tokens.js': TOKENS('sign(user)') }, 'Revert "Speed up tokens"');
repo.git('checkout', '-qb', 'feature');
repo.commit({ 'src/auth/tokens.js': TOKENS('sign(user, { rotate: true })') }, 'Rotate tokens');
repo.run('collect.mjs', '--base', 'main', '--head', 'feature');
repo.git('checkout', '-q', 'main');
after(repo.cleanup);

const facts = (...args) => repo.run('facts.mjs', ...args);

test('refs: whole-word matches at the head commit, grouped by top folder, citable', () => {
  const out = facts('refs', 'issueToken');
  assert.match(out, /^34 references to issueToken in 4 files/);
  assert.match(out, /src\/api\/login\.js:1: import \{ issueToken \}/);
  assert.match(out, /apps\/mobile\/session\.js:1: /);
  assert.doesNotMatch(out, /issueTokenLater/);
});

test('refs: long lists are capped per folder and say how many were left out', () => {
  assert.match(facts('refs', 'issueToken'), /… 22 more in many\//);
});

test('refs: no hits is reported without claiming the symbol is unused', () => {
  assert.match(facts('refs', 'nothingCallsThis'), /^No references .* not proof/);
});

test('history: counts commits and reverts on the path', () => {
  const out = facts('history', 'src/auth/tokens.js');
  assert.match(out, /^src\/auth\/tokens\.js: 4 commits by 1 authors in the last 6 months, \+\d+ -\d+ lines, 1 reverts/);
  assert.match(out, /revert [0-9a-f]+ \d{4}-\d\d-\d\d Revert "Speed up tokens"/);
});

test('owners: last matching CODEOWNERS rule wins and cites its line', () => {
  assert.match(facts('owners', 'src/auth/tokens.js'), /@auth-team @alice \(\.github\/CODEOWNERS:3, pattern \/src\/auth\/\)/);
  assert.match(facts('owners', 'db/schema.sql'), /@dba/);
  assert.match(facts('owners', 'docs/a.md'), /@writers/);
  assert.match(facts('owners', 'docs/deep/b.md'), /@everyone/); // docs/* does not reach nested files
  assert.match(facts('owners', 'src/api/login.js'), /@everyone \(\.github\/CODEOWNERS:2/);
});

test('show: numbered lines from the head commit, not the checkout', () => {
  const out = facts('show', 'src/auth/tokens.js', '1', '2');
  assert.match(out, /^src\/auth\/tokens\.js:1-2 at [0-9a-f]{8}\n1\texport function issueToken\(user\) \{\n2\t  return sign\(user, \{ rotate: true \}\);\n$/);
});

test('show: a missing file or a bad range fails loudly', () => {
  assert.throws(() => facts('show', 'src/nope.js', '1', '2'), /does not exist/);
  assert.throws(() => facts('show', 'src/auth/tokens.js', '5', '2'), /Usage/);
  assert.throws(() => facts('explode'), /Usage/);
});

test('refs, history and owners take several arguments in one call', () => {
  const out = facts('refs', 'issueToken', 'nothingCallsThis');
  assert.match(out, /^34 references to issueToken[\s\S]*\n\nNo references to nothingCallsThis/);
  assert.match(facts('owners', 'db/schema.sql', 'docs/a.md'), /@dba[\s\S]*\n\ndocs\/a\.md: @writers/);
  assert.match(facts('history', 'src/auth/tokens.js', 'docs/a.md'), /tokens\.js: 4 commits[\s\S]*\n\ndocs\/a\.md: 1 commits/);
});

test('runs are written under .attn/runs, outside .git, and leave the working tree clean', () => {
  assert.match(repo.latest('changes.json').target.head, /^[0-9a-f]{40}$/);
  assert.equal(repo.git('status', '--porcelain').trim(), '');
  assert.equal(repo.git('ls-files', '--others', '--exclude-standard').trim(), '');
});
