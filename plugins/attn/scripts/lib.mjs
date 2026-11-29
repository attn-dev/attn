// Shared helpers for attn scripts. No dependencies beyond Node 20+ and git.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

export function git(args, opts = {}) {
  return execFileSync('git', args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'], ...opts });
}

export function gitOk(args) {
  return spawnSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).status === 0;
}

export function gh(args) {
  return execFileSync('gh', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
}

export function repoRoot() {
  return git(['rev-parse', '--show-toplevel']).trim();
}

// Runs live in <repo>/.attn/runs/. Not inside .git: Claude Code treats .git as sensitive and refuses to
// write there, which would stop the skill saving judgments.json. The folder ignores itself, so the
// working tree stays clean and nothing in it can be committed by accident.
export function attnDir() {
  const dir = path.join(repoRoot(), '.attn', 'runs');
  mkdirSync(dir, { recursive: true });
  const ignore = path.join(dir, '.gitignore');
  if (!existsSync(ignore)) writeFileSync(ignore, '*\n');
  return dir;
}

// The run folder holds changes.json, judgments.json and the rendered page.
export function runDir(explicit) {
  if (explicit) return path.resolve(explicit);
  const latest = path.join(attnDir(), 'latest');
  if (!existsSync(latest)) throw new Error('No attn run yet. Run collect.mjs first.');
  return readFileSync(latest, 'utf8').trim();
}

export function setLatest(dir) {
  writeFileSync(path.join(attnDir(), 'latest'), dir + '\n');
}

export function readJson(file) {
  return JSON.parse(readFileSync(file, 'utf8'));
}

export function writeJson(file, data) {
  writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
}

export function arg(argv, name, fallback = undefined) {
  const i = argv.indexOf(name);
  if (i === -1) return fallback;
  return argv[i + 1];
}

export function positional(argv) {
  const out = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--')) { i++; continue; }
    out.push(argv[i]);
  }
  return out;
}

// owner/repo from the origin remote, if it's GitHub.
export function originSlug() {
  try {
    const url = git(['remote', 'get-url', 'origin']).trim();
    const m = url.match(/github\.com[/:]([^/]+)\/([^/.]+?)(\.git)?$/);
    return m ? `${m[1]}/${m[2]}` : null;
  } catch { return null; }
}

// Path patterns for CODEOWNERS and policy floors: gitignore rules, with the GitHub exception that "dir/*" does not match nested files.
export function pathPattern(pattern) {
  const anchored = pattern.startsWith('/') || pattern.replace(/\/$/, '').includes('/');
  const body = pattern.replace(/^\//, '').replace(/\/$/, '');
  const re = body.split(/(\*\*\/|\*\*|\*|\?)/).map((t) => (
    t === '**/' ? '(?:.*/)?' : t === '**' ? '.*' : t === '*' ? '[^/]*' : t === '?' ? '[^/]' : t.replace(/[.+^${}()|[\]\\]/g, '\\$&')
  )).join('');
  const end = pattern.endsWith('/') ? '/' : /(^|[^*])\*$/.test(body) ? '$' : '(?:/|$)';
  return new RegExp((anchored ? '^' : '(?:^|/)') + re + end);
}
