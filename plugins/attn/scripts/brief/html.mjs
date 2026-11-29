// Small helpers every component uses. Everything from the PR or the model is untrusted and goes through esc().
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
export const cap = (s) => s[0].toUpperCase() + s.slice(1);
export const TIERS = ['critical', 'high', 'medium', 'low'];
