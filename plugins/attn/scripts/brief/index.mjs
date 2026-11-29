// attn brief: report.json as one self-contained HTML page. No external requests, and no scripts except the
// two fixed ones that remember the light / dark choice (components/mode.mjs), pinned by the page's CSP.
//
// How it is put together:
//   themes/       colours, fonts and radii as plain data, one file per theme; density.mjs holds sizes and spacing
//   model.mjs     the view model, worked out once from the report
//   components/   one file per piece of the page; each exports a render function and its own `css`
//   this file     the page shell: base styles, layout, and the order the components appear in
// Components style themselves only through theme tokens (var(--token)), so a new theme never touches them.
import { esc, plural } from './html.mjs';
import { buildView } from './model.mjs';
import { resolveTheme, themeCss } from './themes/index.mjs';
import { resolveDensity } from './themes/density.mjs';
import * as logo from './components/logo.mjs';
import * as tier from './components/tier.mjs';
import * as note from './components/note.mjs';
import * as header from './components/header.mjs';
import * as overview from './components/overview.mjs';
import * as sidebar from './components/sidebar.mjs';
import * as mode from './components/mode.mjs';
import * as intro from './components/intro.mjs';
import * as diff from './components/diff.mjs';
import * as change from './components/change.mjs';

const base = `
* { box-sizing:border-box; }
body { margin:0; padding:36px 16px 72px; background:var(--bg); color:var(--ink); font:var(--text)/1.5 var(--font-sans); }
a { color:var(--link); text-decoration:none; } a:hover { text-decoration:underline; }
code, .mono { font-family:var(--font-mono); font-size:var(--code); }
h2 { font-size:var(--title); margin:0; } h2 span { color:var(--muted); font-weight:400; }
.layout { max-width:1320px; margin:0 auto; display:grid; grid-template-columns:var(--sidebar) minmax(0,1fr); gap:32px; align-items:start; }
main { min-width:0; display:flex; flex-direction:column; gap:var(--main-gap); }
.card { background:var(--surface); border:1px solid var(--line); border-radius:var(--radius-card); overflow:hidden; }
.stack { display:flex; flex-direction:column; gap:var(--stack-gap); }
.scroll { overflow-x:auto; }
.group, #top { scroll-margin-top:16px; }
.group > summary { cursor:pointer; font-size:var(--title); font-weight:700; margin-bottom:12px; } .group > summary span { color:var(--muted); font-weight:400; }
@media (max-width:900px) { .layout { grid-template-columns:1fr; gap:20px; } }
`;

// All component styles, without the theme. Exported so tests can check they use tokens only.
export const componentCss = [base, logo, intro, mode, tier, note, header, overview, sidebar, diff, change].map((part) => part.css ?? part).join('');

export function briefHtml(report, diffs, { theme = 'attn', density = 'compact', mode: startMode = 'auto', intro: showIntro = true } = {}) {
  const view = buildView(report, diffs);
  const { changes, careful, low, lines } = view;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${mode.contentSecurityPolicy}">
<script>${mode.headScript}</script>
<title>attn · ${esc(view.label)}</title><style>${themeCss(resolveTheme(theme), resolveDensity(density))}${componentCss}</style></head><body>${showIntro ? intro.intro() : ''}<div class="layout">
${sidebar.sidebar(view, { mode: startMode })}
<main id="top">
${header.header(view)}
${header.problems(report.problems)}
${overview.overview(view)}
<h2>Files changed <span>· ${plural(changes.length, 'change')}, riskiest first</span></h2>
<div class="stack">${careful.map((c) => change.changeCard(view, c)).join('')}</div>
${low.length ? `<details class="group" id="low"><summary>Low <span>· ${plural(low.length, 'change')}, ${plural(lines(low), 'line')}, collapsed</span></summary><div class="stack">${low.map((c) => change.changeCard(view, c)).join('')}</div></details>` : ''}
</main></div><script>${mode.bodyScript}</script></body></html>
`;
}
