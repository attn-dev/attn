// Theme registry. To add a theme: create a file next to this one, export the same shape as attn.mjs
// (start by spreading it), and add it here. test/brief.test.mjs checks every theme defines every token.
import attn from './attn.mjs';
import contrast from './contrast.mjs';
import { densities } from './density.mjs';

export const themes = { attn, contrast };
export const TOKENS = Object.keys(attn.light);

export function resolveTheme(name = 'attn') {
  if (!Object.hasOwn(themes, name)) throw new Error(`Unknown theme "${name}". Available themes: ${Object.keys(themes).join(', ')}.`);
  return themes[name];
}

// Tokens become CSS custom properties, once for light and once for dark. Components read them with var(--token) and never name a colour.
export function themeCss(theme, density = densities.compact) {
  const vars = (tokens) => Object.entries(tokens).map(([key, value]) => `--${key}:${value};`).join(' ');
  const shape = `--font-sans:${theme.fonts.sans}; --font-mono:${theme.fonts.mono}; --radius-card:${theme.radius.card}; --radius-control:${theme.radius.control}; ${vars(density)}`;
  // Dark applies when the system asks for it, unless the choice is Light; a choice of Dark always wins.
  // The choice is read two ways: the switch's radio buttons through :has() (components/mode.mjs), and
  // data-mode on <html>, which the page's script sets from the saved choice before anything is drawn.
  const dark = `${vars(theme.dark)} color-scheme:dark;`;
  return `:root { ${vars(theme.light)} ${shape} color-scheme:light; }
@media (prefers-color-scheme: dark) { :root:not([data-mode="light"]):not(:has(#mode-light:checked)) { ${dark} } }
:root:has(#mode-dark:checked) { ${dark} }
:root[data-mode="dark"] { ${dark} }
:root[data-mode="light"] { ${vars(theme.light)} color-scheme:light; }
/* end theme */`;
}
