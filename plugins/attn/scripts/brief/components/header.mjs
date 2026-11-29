// Page header: what was reviewed, the headline in lines, and the tier bar.
import { esc, plural, TIERS } from '../html.mjs';
import { pill } from './tier.mjs';

export function header(view) {
  const { report, of, lines, careful, changes, label } = view;
  const headline = careful.length ? `Read ${plural(lines(careful), 'line')}, not ${lines(changes)}.` : 'Nothing here needs a careful read.';
  return `<header>
<p class="meta">${esc(label)} · head <code>${esc(report.target.head.slice(0, 8))}</code>${report.rubric_version ? ` · rubric ${esc(report.rubric_version)}` : ''}</p>
<div class="title"><h1>${headline}</h1><span class="radius">Blast radius ${pill(report.blast_radius)}</span></div>
<div class="bar" role="img" aria-label="${TIERS.map((t) => `${lines(of(t))} ${t} lines`).join(', ')}">${TIERS.filter((t) => lines(of(t))).map((t) => `<i class="${t}" style="flex:${lines(of(t))}"></i>`).join('')}</div>
<div class="legend">${TIERS.map((t) => `<span class="${t}"><b>${lines(of(t))}</b> ${t}</span>`).join('')}<span>lines changed, in ${plural(changes.length, 'change')}</span></div>
</header>`;
}

export const problems = (list) => (list.length
  ? `<div class="problems"><strong>attn could not fully trust the judgments.</strong><ul>${list.map((p) => `<li>${esc(p)}</li>`).join('')}</ul></div>` : '');

export const css = `
.meta { color:var(--muted); margin:0 0 4px; }
h1 { font-size:var(--display); line-height:1.1; letter-spacing:-0.03em; margin:0; }
.title { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px 20px; }
.radius { display:flex; align-items:center; gap:8px; color:var(--muted); white-space:nowrap; }
.radius .pill { font-size:var(--text); padding:3px 14px; }
.bar { display:flex; gap:3px; height:12px; margin:14px 0 8px; } .bar i { border-radius:3px; min-width:4px; }
.legend { display:flex; flex-wrap:wrap; gap:4px 22px; color:var(--muted); }
${TIERS.map((t) => `.bar .${t} { background:var(--${t}); } .legend .${t} b { color:var(--${t}-ink); }`).join('\n')}
.problems { border:1px solid var(--critical); background:var(--critical-soft); color:var(--critical-ink); border-radius:var(--radius-control); padding:12px 18px; }
.problems ul { margin:6px 0 0; padding-left:20px; }
`;
