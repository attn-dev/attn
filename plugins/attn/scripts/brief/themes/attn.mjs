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
    // Dark mode is built from neutral blacks: no blue or brown cast in the surfaces. Colour is kept for meaning only.
    bg: '#0a0a0a', surface: '#141414', head: '#1b1b1b', ink: '#f2f2f2', muted: '#a3a3a3', line: '#2a2a2a', link: '#a79fff',
    brand: '#ee774f', 'mark-bg': '#f2f2f2', 'mark-dot': '#c4c4c4',
    ...tiers,
    'critical-soft': '#2e1412', 'critical-ink': '#ffb4ab', 'high-soft': '#2c1a11', 'high-ink': '#ffc2a6',
    'medium-soft': '#2a230c', 'medium-ink': '#f6d778', 'low-soft': '#161d33', 'low-ink': '#bccbff',
    add: '#10261a', 'add-ink': '#a6e3b8', del: '#2e1613', 'del-ink': '#ffb9a5',
    'brand-soft': '#261b15', 'brand-ink': '#ffc2a6',
  },
};
