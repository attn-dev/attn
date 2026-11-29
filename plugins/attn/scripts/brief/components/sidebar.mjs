// The sidebar: every change worth reading, grouped by tier, as plain links to the cards.
import { esc, plural, cap } from '../html.mjs';
import { dot } from './tier.mjs';
import { mark, wordmark } from './logo.mjs';
import { modeSwitch } from './mode.mjs';

export function sidebar(view, { mode } = {}) {
  const { of, lines, range, low, lowWhy } = view;
  // Short labels that survive truncation: the file name and lines first, the folder only when there is no title.
  const item = (c) => {
    const spot = `${c.file.split('/').pop()}${range(c) ? `:${range(c)}` : ''}`;
    const folder = c.file.includes('/') ? c.file.slice(0, c.file.lastIndexOf('/')) : 'top folder';
    return `<a class="item" href="#${esc(c.id)}" title="${esc(c.file)}">${dot(c.tier)}<b>${esc(c.title || spot)}</b><span class="mono">${esc(c.title ? spot : folder)}</span></a>`;
  };
  const group = (tier) => (of(tier).length ? `<h3><a href="#${esc(of(tier)[0].id)}">${cap(tier)} · ${of(tier).length}</a><span>${plural(lines(of(tier)), 'line')}</span></h3>${of(tier).map(item).join('')}` : '');
  return `<nav aria-label="Changes, riskiest first">
<a class="brand" href="#top">${mark(30)}${wordmark()}</a>
${modeSwitch(mode)}
${['critical', 'high', 'medium'].map(group).join('')}
${low.length ? `<h3><a href="#low">Low · ${low.length}</a><span>${plural(lines(low), 'line')}</span></h3><a class="item quiet" href="#low">${dot('low')}<b>Collapsed</b><span>${esc(lowWhy)}</span></a>` : ''}
</nav>`;
}

export const css = `
nav { position:sticky; top:16px; max-height:calc(100vh - 32px); overflow-y:auto; display:flex; flex-direction:column; gap:var(--item-gap); padding-bottom:8px; }
nav .brand { display:flex; align-items:center; gap:10px; margin-bottom:6px; }
nav .brand:hover { text-decoration:none; }
nav h3 { margin:12px 0 2px; font-size:var(--text-micro); letter-spacing:0.07em; text-transform:uppercase; color:var(--muted); font-weight:600; display:flex; justify-content:space-between; }
nav h3 a { color:inherit; }
nav a.item { display:grid; grid-template-columns:11px minmax(0,1fr); gap:0 10px; align-items:center; padding:var(--item-pad); background:var(--surface); border:1px solid var(--line); border-radius:var(--radius-control); color:var(--ink); }
nav a.item:hover { text-decoration:none; border-color:var(--muted); }
nav a.item b { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-weight:600; }
nav a.item span { grid-column:2; color:var(--muted); font-size:var(--text-small); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
nav a.item.quiet { background:transparent; }
nav a.item:focus-visible { outline:2px solid var(--link); outline-offset:1px; }
@media (max-width:900px) { nav { position:static; max-height:none; } }
`;
