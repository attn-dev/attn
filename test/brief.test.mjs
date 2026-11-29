// The HTML brief's structure: themes are data, components use tokens only, and each piece works on its own.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { themes, TOKENS, resolveTheme, themeCss } from '../plugins/attn/scripts/brief/themes/index.mjs';
import { densities, DENSITY_TOKENS, resolveDensity } from '../plugins/attn/scripts/brief/themes/density.mjs';
import { componentCss, briefHtml } from '../plugins/attn/scripts/brief/index.mjs';
import { pill, dot } from '../plugins/attn/scripts/brief/components/tier.mjs';
import { mark, markFile } from '../plugins/attn/scripts/brief/components/logo.mjs';
import { diffTable } from '../plugins/attn/scripts/brief/components/diff.mjs';
import { headScript, bodyScript, contentSecurityPolicy } from '../plugins/attn/scripts/brief/components/mode.mjs';
import { createHash } from 'node:crypto';

// Every <script> in a page, so tests can check only the two fixed ones are there.
const scriptsIn = (html) => [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);

for (const [name, theme] of Object.entries(themes)) {
  test(`theme ${name} defines every token in light and dark`, () => {
    assert.deepEqual(Object.keys(theme.light).sort(), [...TOKENS].sort());
    assert.deepEqual(Object.keys(theme.dark).sort(), [...TOKENS].sort());
    assert.ok(theme.fonts.sans && theme.fonts.mono && theme.radius.card && theme.radius.control);
  });
}

test('components never name a colour: they style themselves through theme tokens only', () => {
  assert.doesNotMatch(componentCss, /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
  const allowed = new Set([...TOKENS, ...DENSITY_TOKENS, 'font-sans', 'font-mono', 'radius-card', 'radius-control']);
  const used = new Set([...componentCss.matchAll(/var\(--([a-z-]+)\)/g)].map((m) => m[1]));
  assert.deepEqual([...used].filter((token) => !allowed.has(token)), []);
});

test('a theme is applied by name, and an unknown name fails with the list of themes', () => {
  assert.match(themeCss(resolveTheme('contrast')), /--ink:#000000;/);
  assert.match(themeCss(resolveTheme()), /--brand:#ee774f;[\s\S]*prefers-color-scheme: dark/);
  assert.throws(() => resolveTheme('neon'), /Unknown theme "neon"\. Available themes: attn, contrast\./);
  assert.throws(() => resolveTheme('constructor'), /Unknown theme/);
});

const report = {
  blast_radius: 'high', repo: null, target: { head: 'a'.repeat(40), label: 'main...feature' }, pr: null, problems: [], summary: '', rubric_version: 'v1',
  changes: [{ id: 'c-11111111', file: 'src/a.js', lines: { start: 3, end: 4 }, added: 1, removed: 1, tier: 'high', source: 'model', reason: 'Why.', look_at: [], evidence: [], reviewers: [] }],
};

test('the same page renders in each theme, with the logo and only the theme block differing', () => {
  const strip = (html) => html.replace(/<style>[\s\S]*?\/\* end theme \*\//, '<style>');
  const [brand, contrast] = ['attn', 'contrast'].map((theme) => briefHtml(report, new Map(), { theme }));
  assert.notEqual(brand, contrast);
  assert.equal(strip(brand), strip(contrast));
  assert.match(brand, /<a class="brand" href="#top"><svg class="mark"[\s\S]*?<\/svg><span class="wordmark">attn<i>\.<\/i><\/span><\/a>/);
});

test('tier components', () => {
  assert.equal(pill('high'), '<span class="pill high">High</span>');
  assert.equal(pill('medium', ' · 4'), '<span class="pill medium">Medium · 4</span>');
  assert.equal(dot('low'), '<i class="dot low"></i>');
});

test('the mark is nine dots with the top-right one lit, and the brand SVG files match it', () => {
  assert.equal(mark().match(/fill="var\(--mark-dot\)"/g).length, 8);
  assert.match(mark(), /<circle cx="70" cy="30" r="5.3" fill="var\(--brand\)"\/>/);
  assert.equal(readFileSync(new URL('../assets/brand/mark.svg', import.meta.url), 'utf8'), markFile(themes.attn.light));
  assert.equal(readFileSync(new URL('../assets/brand/mark-on-dark.svg', import.meta.url), 'utf8'), markFile(themes.attn.dark));
});

test('the diff table numbers old and new lines from the hunk header and escapes code', () => {
  const html = diffTable('@@ -10,2 +10,2 @@ function f()\n keep\n-old <b>\n+new');
  assert.match(html, /<tr class="ctx"><td class="n">10<\/td><td class="n">10<\/td>/);
  assert.match(html, /<tr class="del"><td class="n">11<\/td><td class="n"><\/td><td class="s">-<\/td><td>old &lt;b&gt;<\/td>/);
  assert.match(html, /<tr class="add"><td class="n"><\/td><td class="n">11<\/td>/);
});

test('light and dark: Auto follows the system, and the switch overrides it either way', () => {
  const css = themeCss(themes.attn);
  assert.match(css, /^:root \{ --bg:#f5f6f8;[^}]*color-scheme:light; \}/);
  assert.match(css, /@media \(prefers-color-scheme: dark\) \{ :root:not\(\[data-mode="light"\]\):not\(:has\(#mode-light:checked\)\) \{ --bg:#0a0a0a;/);
  assert.match(css, /\n:root:has\(#mode-dark:checked\) \{ --bg:#0a0a0a;[^}]*color-scheme:dark; \}/);
  const page = (mode) => briefHtml(report, new Map(), { mode });
  assert.match(page(), /<input type="radio" name="mode" id="mode-auto" checked><label for="mode-auto">Auto<\/label>/);
  assert.match(page('dark'), /id="mode-dark" checked>/);
  assert.doesNotMatch(page('dark'), /id="mode-auto" checked/);
  assert.throws(() => page('sepia'), /Unknown mode "sepia"\. Use one of: auto, light, dark\./);
  assert.deepEqual(scriptsIn(page('dark')), [headScript, bodyScript]);
});

test('in dark mode the mark flips to a light tile, as in the brand lockup', () => {
  assert.equal(themes.attn.light['mark-bg'], '#14161a');
  assert.equal(themes.attn.dark['mark-bg'], '#f2f2f2');
  assert.equal(themes.attn.dark.brand, themes.attn.light.brand);
});

test('notes are tinted with their tier or the brand, never a dark slab in light mode', () => {
  assert.match(componentCss, /\.note\.critical \{ background:var\(--critical-soft\); \}/);
  assert.match(componentCss, /\.note\.brand \{ background:var\(--brand-soft\); \}/);
  assert.ok(!TOKENS.some((token) => token.startsWith('note')));
  for (const theme of Object.values(themes)) assert.notEqual(theme.light['brand-soft'], theme.light.ink);
});

test('the brand intro covers the page briefly, then the results fade in', () => {
  const page = briefHtml(report, new Map());
  assert.match(page, /<body><div class="intro" aria-hidden="true"><svg class="mark" width="88"[\s\S]*?<span class="wordmark">attn<i>\.<\/i><\/span><p>Attention for what's at stake\.<\/p><\/div><\/div><div class="layout">/);
  assert.match(componentCss, /\.intro \{[^}]*display:none;/); // hidden unless motion is welcome
  assert.match(componentCss, /prefers-reduced-motion: no-preference\) \{\s*\.intro \{ display:flex; animation:intro-out/);
  assert.match(componentCss, /\.intro ~ \.layout \{ animation:intro-in [^}]*both; \}/); // no wait when the intro is off
  assert.match(componentCss, /@keyframes intro-out \{ to \{ opacity:0; visibility:hidden; \} \}/);
  assert.deepEqual(scriptsIn(page), [headScript, bodyScript]);
  assert.doesNotMatch(briefHtml(report, new Map(), { intro: false }), /class="intro"/);
});

test('the saved mode is applied before anything is drawn, so the intro uses it too', () => {
  const page = briefHtml(report, new Map());
  assert.ok(page.indexOf(`<script>${headScript}</script>`) < page.indexOf('<style>'));
  assert.ok(page.indexOf('<style>') < page.indexOf('class="intro"'));
  const css = themeCss(themes.attn);
  assert.match(css, /\n:root\[data-mode="dark"\] \{ --bg:#0a0a0a;/);
  assert.match(css, /\n:root\[data-mode="light"\] \{ --bg:#f5f6f8;/);
  assert.match(headScript, /localStorage\.getItem\('attn-mode'\)/);
  assert.match(bodyScript, /localStorage\.setItem\('attn-mode',m\)/);
});

test('the page allows only its two fixed scripts, by hash, and no network at all', () => {
  const page = briefHtml(report, new Map());
  const hash = (script) => `'sha256-${createHash('sha256').update(script).digest('base64')}'`;
  assert.equal(contentSecurityPolicy, `default-src 'none'; style-src 'unsafe-inline'; script-src ${hash(headScript)} ${hash(bodyScript)}; base-uri 'none'; form-action 'none'`);
  assert.ok(page.includes(`<meta http-equiv="Content-Security-Policy" content="${contentSecurityPolicy}">`));
  assert.ok(page.indexOf('Content-Security-Policy') < page.indexOf('<script>'));
  assert.doesNotMatch(headScript + bodyScript, /\$\{|<|>/); // fixed text: nothing is ever interpolated into the scripts
});

test('density is data too: both define the same tokens, and compact is the default', () => {
  assert.deepEqual(Object.keys(densities.comfortable).sort(), [...DENSITY_TOKENS].sort());
  assert.match(themeCss(themes.attn), /--text:14px; [\s\S]*--code:12px;/);
  assert.match(themeCss(themes.attn, resolveDensity('comfortable')), /--text:15px; [\s\S]*--code:13px;/);
  assert.match(briefHtml(report, new Map()), /--display:30px;/);
  assert.match(briefHtml(report, new Map(), { density: 'comfortable' }), /--display:40px;/);
  assert.throws(() => resolveDensity('huge'), /Unknown density "huge"\. Available densities: compact, comfortable\./);
});

test('text sizes come from density tokens; only the brand lockup sets its own', () => {
  const literal = [...componentCss.matchAll(/font-size:(\d[^;]*);/g)].map((m) => m[1]).sort();
  assert.deepEqual(literal, ['17px', '24px', '64px']); // intro tagline, wordmark, intro wordmark
  assert.doesNotMatch(componentCss, /font:\d/);
});

test('dark mode surfaces are shades of black: neutral greys with no colour cast', () => {
  const neutral = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)); return r === g && g === b; };
  for (const theme of Object.values(themes)) {
    for (const token of ['bg', 'surface', 'head', 'line', 'muted', 'ink']) assert.ok(neutral(theme.dark[token]), `${theme.name} dark ${token} ${theme.dark[token]}`);
    assert.ok(parseInt(theme.dark.bg.slice(1, 3), 16) < parseInt(theme.dark.surface.slice(1, 3), 16)); // cards sit above the page
  }
});

test('the README demo is current with the theme, self-contained, and still without animation', async () => {
  const { demoSvg } = await import('../tools/build-demo.mjs');
  const file = readFileSync(new URL('../assets/demo.svg', import.meta.url), 'utf8');
  assert.equal(file, demoSvg, 'run: node tools/build-demo.mjs');
  assert.doesNotMatch(file, /<script|<image|href=|url\(|@import/);
  assert.match(file, /prefers-reduced-motion: no-preference/);
  assert.match(file, /\.dark, \.intro \{ opacity:0; \}/); // the still image is the finished light page
  for (const tier of ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']) assert.match(file, new RegExp(`>${tier} · \\d+<`));
  assert.match(readFileSync(new URL('../README.md', import.meta.url), 'utf8'), /hero\.png[\s\S]*?<img src="assets\/demo\.svg"[\s\S]*?\n# attn\n/);
});
