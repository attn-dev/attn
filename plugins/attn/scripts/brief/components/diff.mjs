// A stored diff as a table of hunks with real old and new line numbers.
import { esc } from '../html.mjs';

export function diffTable(text) {
  const rows = [];
  let o = 0, n = 0;
  for (const l of text.split('\n')) {
    const m = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@ ?(.*)$/.exec(l);
    if (m) { o = +m[1]; n = +m[2]; rows.push(['hunk', '', '', '', `@@ -${m[1]} +${m[2]} @@ ${m[3]}`]); }
    else if (l.startsWith('+')) rows.push(['add', '', n++, '+', l.slice(1)]);
    else if (l.startsWith('-')) rows.push(['del', o++, '', '-', l.slice(1)]);
    else if (l.startsWith('…')) rows.push(['hunk', '', '', '', l]);
    else if (!l.startsWith('\\')) rows.push(['ctx', o++, n++, '', l.slice(1)]);
  }
  return `<div class="scroll"><table class="diff">${rows.map(([kind, a, b, sign, code]) => `<tr class="${kind}"><td class="n">${a}</td><td class="n">${b}</td><td class="s">${sign}</td><td>${esc(code) || ' '}</td></tr>`).join('')}</table></div>`;
}

export const css = `
table.diff { width:100%; border-collapse:collapse; line-height:var(--code-leading); font-family:var(--font-mono); font-size:var(--code); }
table.diff td { padding:0 10px; white-space:pre; vertical-align:top; }
table.diff td.n { width:1%; min-width:44px; text-align:right; color:var(--muted); user-select:none; padding-left:16px; }
table.diff td.s { width:1%; user-select:none; padding:0 4px; }
table.diff tr.add td { background:var(--add); color:var(--add-ink); }
table.diff tr.del td { background:var(--del); color:var(--del-ink); }
table.diff tr.hunk td { background:var(--head); color:var(--muted); padding-top:3px; padding-bottom:3px; }
`;
