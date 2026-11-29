// A callout that explains something beside the code: "Start here" and "why this is high".
// It is tinted with its tone's soft colour (a tier, or the brand), never a dark slab. `body` is already-escaped HTML.
import { esc, TIERS } from '../html.mjs';

const TONES = [...TIERS, 'brand'];

export const note = (title, body, tone = 'brand') => `<div class="note ${TONES.includes(tone) ? tone : 'brand'}"><h3>${esc(title)}</h3>${body}</div>`;

export const css = `
.note { color:var(--ink); font-size:var(--text-note); border-radius:var(--radius-control); padding:12px var(--pad-x); margin:14px 0 4px; }
.note h3 { margin:0 0 6px; font-size:var(--text-micro); letter-spacing:0.08em; text-transform:uppercase; font-weight:700; }
.note p { margin:0 0 6px; } .note p:last-child { margin:0; }
.note .dim { color:var(--muted); }
${TONES.map((t) => `.note.${t} { background:var(--${t}-soft); } .note.${t} h3 { color:var(--${t}-ink); }`).join('\n')}
`;
