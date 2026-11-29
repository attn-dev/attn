// One change as a "Files changed" card: file header, the reason, then the diff.
// The reason sits above the code, so a long hunk never pushes it off screen.
import { esc, TIERS } from '../html.mjs';
import { cite } from '../model.mjs';
import { pill, dot } from './tier.mjs';
import { note } from './note.mjs';
import { diffTable } from './diff.mjs';

// Critical and high: the full account of why, where to look and the evidence, tinted with the tier's colour.
function why(view, c) {
  const p = (html) => (html ? `<p>${html}</p>` : '');
  return note(`Why the blast radius is ${c.tier}`, [
    p(c.title && `<strong>${esc(c.title)}</strong>`) + p(esc(c.behaviour)) + p(esc(c.reason) + (c.uncited ? ' <span class="dim">The model gave no valid citation for this.</span>' : '')),
    p(esc(c.floor)) + p(c.look_at?.length && `<span class="dim">Look at</span> ${c.look_at.map((place) => cite(view, place)).join(', ')}`),
    (c.evidence || []).map((e) => p(`<span class="dim">${esc(e.kind)}</span> ${esc(e.text)} ${/:\d/.test(e.cite) ? cite(view, e.cite) : `<code>${esc(e.cite)}</code>`}`)).join(''),
    p(c.reviewers?.length && `<span class="dim">Suggested reviewer</span> ${c.reviewers.map(esc).join(', ')}`),
  ].join('\n'), c.tier);
}

// Medium and low: one line.
const brief = (view, c) => `<p class="plain">${c.title ? `<strong>${esc(c.title)}.</strong> ` : ''}${esc(c.reason)}${c.floor ? ` ${esc(c.floor)}` : ''}${c.look_at?.length ? ` Look at ${c.look_at.map((place) => cite(view, place)).join(', ')}.` : ''}</p>`;

export function changeCard(view, c) {
  const loud = c.tier === 'critical' || c.tier === 'high';
  const diff = view.diffs.get(c.id);
  const url = view.href(c.file);
  return `<details class="card change ${c.tier}" id="${esc(c.id)}"${c.tier === 'low' ? '' : ' open'}>
<summary>${dot(c.tier)}<span class="mono path">${esc(c.file)}</span><span class="mono sub">${view.range(c) ? `L${view.range(c)}` : ''}</span>${
  c.tier === 'low' ? `<span class="sub">${esc(view.basis[c.source] || '')} · ${esc(c.reason)}</span>` : ''}${pill(c.tier)}</summary>
${loud ? `<div class="under">${why(view, c)}</div>` : brief(view, c)}${
  diff ? `<div class="hunks">${diffTable(diff)}</div>` : `<p class="empty">Diff not shown here. ${url ? `<a href="${esc(url)}">Open the file</a>` : ''}</p>`}</details>`;
}

export const css = `
.change { scroll-margin-top:16px; }
.change:target { outline:2px solid var(--ink); outline-offset:1px; }
.change > summary { list-style:none; display:flex; flex-wrap:wrap; gap:6px 12px; align-items:center; padding:var(--pad-y) var(--pad-x); background:var(--head); cursor:pointer; }
.change > summary::-webkit-details-marker { display:none; }
.change[open] > summary { border-bottom:1px solid var(--line); }
.change > summary .path { font-weight:600; overflow-wrap:anywhere; } .change > summary .sub { color:var(--muted); }
.change > summary .pill { margin-left:auto; }
.change > summary:focus-visible { outline:2px solid var(--link); outline-offset:-2px; }
${TIERS.map((t) => `.change.${t} .hunks { border-left:6px solid var(--${t}); }`).join('\n')}
.under { padding:0 var(--pad-x) var(--pad-y); border-bottom:1px solid var(--line); } .under .note { margin-top:var(--pad-y); }
.plain { padding:var(--pad-y) var(--pad-x); color:var(--muted); margin:0; border-bottom:1px solid var(--line); } .plain a, .plain strong { color:var(--ink); }
.empty { padding:var(--pad-y) var(--pad-x); color:var(--muted); margin:0; }
`;
