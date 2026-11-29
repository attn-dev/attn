// The view model: everything the components need, worked out once from report.json.
// Components take this object and return HTML; they do no arithmetic of their own.
import { esc } from './html.mjs';

export function buildView(report, diffs) {
  const { repo, target, pr, changes } = report;
  const of = (tier) => changes.filter((c) => c.tier === tier);
  const lines = (list) => list.reduce((sum, c) => sum + c.added + c.removed, 0);
  const needYou = [...of('critical'), ...of('high')];
  const basis = { proof: 'Proven', rule: 'Not read', model: 'Judged low' };
  const low = of('low');
  return {
    report, diffs, changes, of, lines, needYou, low, basis,
    careful: [...needYou, ...of('medium')],
    label: pr ? `#${pr.number} ${pr.title}` : target.label,
    range: (c) => (!c.lines ? '' : c.lines.end > c.lines.start ? `${c.lines.start}-${c.lines.end}` : `${c.lines.start}`),
    lowWhy: ['proof', 'rule', 'model'].map((s) => [low.filter((c) => c.source === s).length, basis[s].toLowerCase()]).filter(([n]) => n).map(([n, w]) => `${n} ${w}`).join(' · '),
    // A GitHub link to a file (and lines) at the PR's head commit, or null when the repo is not on GitHub.
    href(file, range) {
      if (!repo) return null;
      const [from, to] = String(range || '').split('-');
      return `https://github.com/${repo}/blob/${target.head}/${file.split('/').map(encodeURIComponent).join('/')}${from ? `#L${from}${to ? `-L${to}` : ''}` : ''}`;
    },
  };
}

// A citation such as "src/a.js:12-20", linked to GitHub when possible.
export function cite(view, text, shown = text) {
  const [file, range] = text.split(':');
  const url = view.href(file, range);
  const label = `<code>${esc(shown)}</code>`;
  return url ? `<a href="${esc(url)}">${label}</a>` : label;
}
