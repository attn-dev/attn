#!/usr/bin/env node
// Builds assets/demo.svg, the animated demo in the README: the brief building up tier by tier, then
// switching to dark mode and back. Colours come from the attn theme, so the demo cannot drift from the product.
// The example PR is illustrative. Run `node tools/build-demo.mjs` after changing the theme; a test checks the file is current.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import attn from '../plugins/attn/scripts/brief/themes/attn.mjs';
import { mark } from '../plugins/attn/scripts/brief/components/logo.mjs';

const W = 880, H = 500, LOOP = 14; // seconds
const SANS = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";
const MONO = "ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, monospace";
const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
const cap = (s) => s[0].toUpperCase() + s.slice(1);

const text = (x, y, str, { size = 11.5, weight = 400, fill, mono = false, anchor, cls, spacing } = {}) =>
  `<text x="${x}" y="${y}" xml:space="preserve" font-family="${mono ? MONO : SANS}" font-size="${size}" font-weight="${weight}" fill="${fill}"${anchor ? ` text-anchor="${anchor}"` : ''}${spacing ? ` letter-spacing="${spacing}"` : ''}${cls ? ` class="${cls}"` : ''}>${esc(str)}</text>`;
// The wordmark: "attn" with the brand-coloured full stop, as one run of text so the dot always sits against the n.
const wordmark = (t, x, y, size) => `<text x="${x}" y="${y}" font-family="${SANS}" font-size="${size}" font-weight="700" letter-spacing="${(-size * 0.04).toFixed(1)}" fill="${t.ink}">attn<tspan fill="${t.brand}">.</tspan></text>`;
const rect = (x, y, w, h, fill, { rx = 0, stroke, cls } = {}) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"${stroke ? ` stroke="${stroke}"` : ''}${cls ? ` class="${cls}"` : ''}/>`;
const logo = (t, x, y, size) => mark(size).replace('<svg class="mark"', `<svg x="${x}" y="${y}"`).replace(' class="halo"', '').replace(/ role="img" aria-label="attn"/, '').replace(/var\(--([a-z-]+)\)/g, (_, key) => t[key]);

const SIDEBAR = [
  ['critical', 18, [['TokenResponse rename', 'tokens.ts:41-58']]],
  ['high', 29, [['Session expiry clock', 'session.ts:88-97'], ['Login response shape', 'login.ts:12-30']]],
  ['medium', 41, [['Sign-in page copy', 'SignIn.tsx:20-64'], ['Retry backoff cap', 'retry.ts:8-31']]],
];
const LOW = { changes: 23, lines: 524 };
const DIFF = [
  ['ctx', 41, 41, '', 'export interface TokenResponse {'],
  ['ctx', 42, 42, '', '  accessToken: string;'],
  ['del', 43, '', '-', '  refresh: string;'],
  ['add', '', 43, '+', '  refreshToken: string;'],
  ['add', '', 44, '+', '  expiresAt: string;'],
  ['ctx', 44, 45, '', '}'],
];

// One full frame of the product in one mode. Drawn twice (light, dark); the dark copy fades in over the light one.
function scene(t) {
  const out = [rect(0, 0, W, H, t.bg, { rx: 16 })];
  const pill = (x, y, tier, w = 54) => rect(x, y, w, 18, t[`${tier}-soft`], { rx: 9 }) + text(x + w / 2, y + 12.5, cap(tier), { size: 10.5, weight: 600, fill: t[`${tier}-ink`], anchor: 'middle' });

  // Sidebar: logo, the Auto / Light / Dark switch, then changes grouped by tier.
  out.push(`<g class="b1">${logo(t, 24, 20, 26)}${wordmark(t, 58, 40, 19)}</g>`);
  out.push(`<g class="b1">${rect(24, 58, 200, 26, t.surface, { rx: 13, stroke: t.line })}${rect(92.7, 60, 62.6, 22, t.ink, { rx: 11, cls: 'knob' })}`
    + text(57.3, 75, 'Auto', { size: 10.5, fill: t.muted, anchor: 'middle' })
    + text(124, 75, 'Light', { size: 10.5, fill: t.muted, anchor: 'middle', cls: 'when-dark' }) + text(124, 75, 'Light', { size: 10.5, weight: 600, fill: t.bg, anchor: 'middle', cls: 'when-light' })
    + text(190.7, 75, 'Dark', { size: 10.5, fill: t.muted, anchor: 'middle', cls: 'when-light' }) + text(190.7, 75, 'Dark', { size: 10.5, weight: 600, fill: t.bg, anchor: 'middle', cls: 'when-dark' }) + '</g>');
  let y = 106, step = 4;
  for (const [tier, lines, items] of SIDEBAR) {
    const g = [text(24, y, `${tier.toUpperCase()} · ${items.length}`, { size: 9.5, weight: 600, fill: t.muted, spacing: '0.7' }), text(224, y, `${lines} LINES`, { size: 9.5, weight: 600, fill: t.muted, anchor: 'end', spacing: '0.7' })];
    y += 6;
    for (const [title, where] of items) {
      g.push(rect(24, y, 200, 38, t.surface, { rx: 10, stroke: t.line }), `<circle cx="38" cy="${y + 15}" r="4.5" fill="${t[tier]}"/>`, text(50, y + 18, title, { weight: 600, fill: t.ink }), text(50, y + 31, where, { size: 10, fill: t.muted, mono: true }));
      y += 42;
    }
    out.push(`<g class="b${step++}">${g.join('')}</g>`);
    y += 14;
  }
  out.push(`<g class="b${step}">${text(24, y, `LOW · ${LOW.changes}`, { size: 9.5, weight: 600, fill: t.muted, spacing: '0.7' })}${text(224, y, `${LOW.lines} LINES`, { size: 9.5, weight: 600, fill: t.muted, anchor: 'end', spacing: '0.7' })}`
    + rect(24, y + 6, 200, 38, t.bg, { rx: 10, stroke: t.line }) + `<circle cx="38" cy="${y + 21}" r="4.5" fill="${t.low}"/>` + text(50, y + 24, 'Collapsed', { weight: 600, fill: t.ink }) + text(50, y + 37, '19 proven · 4 judged low', { size: 10, fill: t.muted }) + '</g>');

  // Header: what was reviewed, lines to read, blast radius, the tier bar.
  const X = 252, R = 856, total = 612;
  out.push(`<g class="b1">${text(X, 34, '#482 Rotate refresh tokens · head 9f3c1a2e · rubric v1', { size: 11, fill: t.muted })}${text(X, 68, 'Read 88 lines, not 612.', { size: 27, weight: 700, fill: t.ink, spacing: '-0.8' })}`
    + text(R - 70, 62, 'Blast radius', { size: 11.5, fill: t.muted, anchor: 'end' }) + pill(R - 62, 49, 'critical', 62) + '</g>');
  let bx = X;
  const segments = [['critical', 18], ['high', 29], ['medium', 41], ['low', LOW.lines]].map(([tier, n]) => {
    const w = Math.max(6, (n / total) * (R - X - 9)); const seg = rect(bx.toFixed(1), 84, w.toFixed(1), 10, t[tier], { rx: 2.5, cls: 'grow' }); bx += w + 3; return seg;
  });
  out.push(`<g class="b2">${segments.join('')}`
    + [['critical', 18, X], ['high', 29, X + 76], ['medium', 41, X + 136], ['low', LOW.lines, X + 212]].map(([tier, n, lx]) => text(lx, 113, String(n), { weight: 700, fill: t[`${tier}-ink`] }) + text(lx + String(n).length * 7 + 4, 113, tier, { fill: t.muted })).join('')
    + text(X + 286, 113, 'lines changed, in 28 changes', { fill: t.muted }) + '</g>');
  out.push(`<g class="b3">${rect(X, 128, R - X, 50, t['brand-soft'], { rx: 10 })}${text(X + 14, 146, 'START HERE', { size: 9.5, weight: 700, fill: t['brand-ink'], spacing: '0.8' })}`
    + `<text x="${X + 14}" y="165" font-size="11.5" fill="${t.ink}" font-family="${SANS}"><tspan font-family="${MONO}" font-size="10.5" fill="${t.link}">src/auth/tokens.ts:44</tspan>: two readers of the old field are not updated in this PR.</text></g>`);

  // The riskiest change as a "Files changed" card: reason first, then the diff.
  const top = 216, card = [text(X, 202, 'Files changed', { size: 12.5, weight: 700, fill: t.ink }), text(X + 90, 202, '· 28 changes, riskiest first', { size: 12.5, fill: t.muted })];
  card.push(rect(X, top, R - X, 262, t.surface, { rx: 12, stroke: t.line }), `<path d="M${X} ${top + 30}v-18a12 12 0 0 1 12-12h${R - X - 24}a12 12 0 0 1 12 12v18z" fill="${t.head}" stroke="${t.line}"/>`,
    `<circle cx="${X + 18}" cy="${top + 15}" r="4.5" fill="${t.critical}"/>`, text(X + 30, top + 19, 'src/auth/tokens.ts', { size: 11, weight: 600, fill: t.ink, mono: true }), text(X + 158, top + 19, 'L41-58', { size: 10.5, fill: t.muted, mono: true }), pill(R - 70, top + 6, 'critical', 56));
  card.push(rect(X + 12, top + 40, R - X - 24, 82, t['critical-soft'], { rx: 10 }), text(X + 26, top + 58, 'WHY THE BLAST RADIUS IS CRITICAL', { size: 9.5, weight: 700, fill: t['critical-ink'], spacing: '0.8' }),
    text(X + 26, top + 76, 'TokenResponse field rename', { weight: 700, fill: t.ink }), text(X + 26, top + 93, 'The login response returns refreshToken where it returned refresh; two readers still use the old field.', { size: 11, fill: t.ink }),
    text(X + 26, top + 110, 'Look at', { size: 11, fill: t.muted }), text(X + 70, top + 110, 'src/auth/tokens.ts:44, apps/mobile/session.ts:112', { size: 10.5, fill: t.link, mono: true }));
  DIFF.forEach(([kind, o, n, sign, code], i) => {
    const ry = top + 134 + i * 18, ink = kind === 'add' ? t['add-ink'] : kind === 'del' ? t['del-ink'] : t.ink;
    if (kind !== 'ctx') card.push(rect(X + 1, ry, R - X - 2, 18, t[kind]));
    card.push(text(X + 40, ry + 12.5, o, { size: 10.5, fill: t.muted, mono: true, anchor: 'end' }), text(X + 70, ry + 12.5, n, { size: 10.5, fill: t.muted, mono: true, anchor: 'end' }), text(X + 82, ry + 12.5, sign, { size: 10.5, fill: ink, mono: true }), text(X + 98, ry + 12.5, code, { size: 10.5, fill: ink, mono: true }));
  });
  card.push(rect(X + 1, top + 134, 5, DIFF.length * 18, t.critical));
  out.push(`<g class="b8">${card.join('')}</g>`);
  return out.join('\n');
}

// Each part fades in at its own moment of the loop, stays, and fades out just before the loop restarts.
const build = Array.from({ length: 8 }, (_, i) => { const at = 9 + i * 2.6; return `@keyframes b${i + 1} { 0%, ${at}% { opacity:0; transform:translateY(6px); } ${(at + 3).toFixed(1)}%, 95% { opacity:1; transform:none; } 100% { opacity:0; } }\n.b${i + 1} { animation:b${i + 1} ${LOOP}s ease infinite; }`; }).join('\n');
const light = attn.light;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="attn reviewing a pull request: it reads 88 lines, not 612, lists changes by critical, high, medium and low blast radius, shows why the riskiest one matters above its diff, and switches between light and dark mode.">
<style>
/* Everything is visible by default, in light mode, so the still image is complete if animations are off. */
.dark, .intro { opacity:0; }
.when-dark { opacity:0; }
.grow { transform-box:fill-box; transform-origin:left center; }
@media (prefers-reduced-motion: no-preference) {
${build}
.grow { animation:grow ${LOOP}s ease infinite; }
.intro { animation:intro ${LOOP}s ease infinite; }
.dark { animation:dark ${LOOP}s ease infinite; }
.knob { animation:knob ${LOOP}s ease infinite; }
.when-dark { animation:dark ${LOOP}s ease infinite; }
.when-light { animation:light ${LOOP}s ease infinite; }
}
@keyframes grow { 0%, 11.6% { transform:scaleX(0); } 17%, 100% { transform:scaleX(1); } }
@keyframes intro { 0% { opacity:0; } 2%, 7% { opacity:1; } 10%, 100% { opacity:0; } }
@keyframes dark { 0%, 46% { opacity:0; } 50%, 80% { opacity:1; } 84%, 100% { opacity:0; } }
@keyframes light { 0%, 46% { opacity:1; } 50%, 80% { opacity:0; } 84%, 100% { opacity:1; } }
@keyframes knob { 0%, 46% { transform:translateX(0); } 50%, 80% { transform:translateX(66.6px); } 84%, 100% { transform:translateX(0); } }
</style>
<g class="light">
${scene(attn.light)}
</g>
<g class="dark">
${scene(attn.dark)}
</g>
<g class="intro">${rect(0, 0, W, H, light.bg, { rx: 16 })}${logo(light, 314, 206, 72)}${wordmark(light, 404, 250, 52)}${text(405, 276, "Attention for what's at stake.", { size: 14, fill: light.muted })}</g>
</svg>
`;

export const demoSvg = svg;
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(new URL('../assets/demo.svg', import.meta.url), svg);
  console.log(`assets/demo.svg written (${(svg.length / 1024).toFixed(1)} KB)`);
}
