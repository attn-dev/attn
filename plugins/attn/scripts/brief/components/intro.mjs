// The brand intro: the mark, the wordmark and the tagline cover the page for a moment, then fade away as the
// results fade in. CSS animation only, no script. If animations do not run, the intro is simply never shown,
// and people who ask for reduced motion skip it.
import { mark, wordmark } from './logo.mjs';

export const TAGLINE = "Attention for what's at stake.";

export const intro = () => `<div class="intro" aria-hidden="true">${mark(88)}<div>${wordmark()}<p>${TAGLINE}</p></div></div>`;

const HOLD = '1.3s'; // how long the intro stays before the results take over

export const css = `
.intro { position:fixed; inset:0; z-index:10; display:none; align-items:center; justify-content:center; gap:22px; background:var(--bg); pointer-events:none; }
.intro .wordmark { font-size:64px; display:block; }
.intro p { margin:8px 0 0; font-size:17px; color:var(--muted); }
@media (prefers-reduced-motion: no-preference) {
  .intro { display:flex; animation:intro-out .45s ease ${HOLD} both; }
  .intro .mark, .intro .wordmark, .intro p { animation:intro-in .5s ease both; }
  .intro .wordmark { animation-delay:.12s; } .intro p { animation-delay:.28s; }
  .intro .halo { transform-origin:70px 30px; animation:intro-pulse .9s ease .35s both; }
  .intro ~ .layout { animation:intro-in .5s ease ${HOLD} both; } /* only when the intro is on the page */
}
@keyframes intro-in { from { opacity:0; transform:translateY(6px); } }
@keyframes intro-out { to { opacity:0; visibility:hidden; } }
@keyframes intro-pulse { 0% { transform:scale(.4); opacity:0; } 60% { transform:scale(1.5); opacity:.5; } }
@media print { .intro { display:none; } }
`;
