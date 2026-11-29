// Tier pill and dot: the one place a tier is turned into colour.
import { cap, TIERS } from '../html.mjs';

export const pill = (tier, extra = '') => `<span class="pill ${tier}">${cap(tier)}${extra}</span>`;
export const dot = (tier) => `<i class="dot ${tier}"></i>`;

export const css = `
.pill { display:inline-block; padding:1px 10px; border-radius:999px; font-size:var(--text-small); font-weight:600; white-space:nowrap; }
.dot { width:11px; height:11px; border-radius:50%; flex:none; }
${TIERS.map((t) => `.pill.${t} { background:var(--${t}-soft); color:var(--${t}-ink); } .dot.${t} { background:var(--${t}); }`).join('\n')}
`;
