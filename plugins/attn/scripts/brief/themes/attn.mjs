// The attn brand theme. The palette comes from the logo: near-black ink and the orange attention dot.
// A theme is plain data. `light` and `dark` must define the same tokens; components may use nothing else.
const tiers = {
  critical: '#d92d20', high: '#ee774f', medium: '#e9b93e', low: '#9bb3f3',
};

export default {
  name: 'attn',
  fonts: {
    sans: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
    mono: 'ui-monospace, "SF Mono", "JetBrains Mono", Menlo, Consolas, monospace',
  },
  radius: { card: '14px', control: '12px' },
  light: {
    bg: '#f5f6f8', surface: '#ffffff', head: '#f6f7f9', ink: '#14161a', muted: '#5d6472', line: '#dfe1e7', link: '#4a3fd0',
    brand: '#ee774f', 'mark-bg': '#14161a', 'mark-dot': '#3b3d48',
    ...tiers,
    'critical-soft': '#fde4e1', 'critical-ink': '#8f1a12', 'high-soft': '#fbe6dc', 'high-ink': '#8a3413',
    'medium-soft': '#fbf0c9', 'medium-ink': '#5f4700', 'low-soft': '#e3eafc', 'low-ink': '#1d3275',
    add: '#e6f3ea', 'add-ink': '#17522b', del: '#fdebe5', 'del-ink': '#8a2a13',
    'brand-soft': '#fdeee7', 'brand-ink': '#8a3413',
  },
  dark: {
    bg: '#14161a', surface: '#1b1e24', head: '#20242b', ink: '#f3f4f6', muted: '#9aa1b0', line: '#2e333d', link: '#a79fff',
    brand: '#ee774f', 'mark-bg': '#f3f4f6', 'mark-dot': '#c8cbd3',
    ...tiers,
    'critical-soft': '#3d1a17', 'critical-ink': '#ffb4ab', 'high-soft': '#3b2317', 'high-ink': '#ffc2a6',
    'medium-soft': '#3a300f', 'medium-ink': '#f6d778', 'low-soft': '#1c2747', 'low-ink': '#bccbff',
    add: '#14301f', 'add-ink': '#a6e3b8', del: '#3a1d17', 'del-ink': '#ffb9a5',
    'brand-soft': '#33241d', 'brand-ink': '#ffc2a6',
  },
};
