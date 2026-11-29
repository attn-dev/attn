// The attn mark (a grid of nine dots, one lit) and wordmark. Colours come from theme tokens.
const GRID = [30, 50, 70];

export const mark = (size = 28) => `<svg class="mark" width="${size}" height="${size}" viewBox="0 0 100 100" role="img" aria-label="attn"><rect width="100" height="100" rx="24" fill="var(--mark-bg)"/>${
  GRID.flatMap((y) => GRID.map((x) => (x === 70 && y === 30
    ? `<circle class="halo" cx="70" cy="30" r="7.6" fill="var(--brand)" opacity=".35"/><circle cx="70" cy="30" r="5.3" fill="var(--brand)"/>`
    : `<circle cx="${x}" cy="${y}" r="4.4" fill="var(--mark-dot)"/>`))).join('')}</svg>`;

export const wordmark = () => `<span class="wordmark">attn<i>.</i></span>`;

export const css = `
.mark { flex:none; display:block; }
.wordmark { font-size:24px; font-weight:700; letter-spacing:-0.04em; line-height:1; color:var(--ink); }
.wordmark i { font-style:normal; color:var(--brand); }
`;

// The mark as a standalone SVG file with a theme's colours baked in, for places CSS variables cannot reach
// (the README, the plugin listing). assets/brand/*.svg are generated from this; a test keeps them in sync.
export const markFile = (tokens) => mark(100).replace(' class="mark"', ' xmlns="http://www.w3.org/2000/svg"').replace(' class="halo"', '').replace(/var\(--([a-z-]+)\)/g, (_, key) => tokens[key]) + '\n';
