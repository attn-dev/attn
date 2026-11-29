// The top of the page under the headline: what the PR does in a sentence, and the first place to read.
// The per-change list lives in the sidebar, so it is not repeated here.
import { esc } from '../html.mjs';
import { cite } from '../model.mjs';
import { note } from './note.mjs';

export function overview(view) {
  const first = view.needYou[0];
  const summary = view.report.summary ? `<p class="summary">${esc(view.report.summary)}</p>` : '';
  const start = first ? note('Start here', `<p>${first.look_at?.length ? `${cite(view, first.look_at[0])}: ` : ''}${esc(first.reason)}${
    first.reviewers?.length ? ` <span class="dim">Suggested reviewer:</span> ${first.reviewers.map(esc).join(', ')}.` : ''} <a href="#${esc(first.id)}">Go to the change</a></p>`) : '';
  return summary || start ? `<section class="overview">${summary}${start}</section>` : '';
}

export const css = `
.overview .summary { margin:0; color:var(--muted); }
.overview .note { margin:10px 0 0; }
`;
