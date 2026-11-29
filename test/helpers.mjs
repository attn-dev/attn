// Fixture git repos in temp dirs, shared by all tests.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPTS = join(dirname(fileURLToPath(import.meta.url)), '../plugins/attn/scripts');

export function makeRepo() {
  const dir = mkdtempSync(join(tmpdir(), 'attn-'));
  const git = (...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...args], { cwd: dir, encoding: 'utf8', stdio: 'pipe' });
  // Write files (null deletes one) and commit them.
  const commit = (files, message = 'x') => {
    for (const [p, content] of Object.entries(files)) {
      const f = join(dir, p);
      if (content === null) { rmSync(f); continue; }
      mkdirSync(dirname(f), { recursive: true });
      writeFileSync(f, content);
    }
    git('add', '-A'); git('commit', '-qm', message);
  };
  const run = (script, ...args) => execFileSync('node', [join(SCRIPTS, script), ...args], { cwd: dir, encoding: 'utf8', stdio: 'pipe' });
  const latest = (file) => JSON.parse(readFileSync(join(readFileSync(join(dir, '.attn/runs/latest'), 'utf8').trim(), file), 'utf8'));
  git('init', '-q', '-b', 'main');
  return { dir, git, commit, run, latest, cleanup: () => rmSync(dir, { recursive: true, force: true }) };
}
