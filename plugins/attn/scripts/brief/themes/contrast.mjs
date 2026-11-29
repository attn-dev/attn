// A higher-contrast variant of the brand theme: pure backgrounds, darker secondary text, stronger borders.
// It overrides a few tokens and inherits the rest, which is how any new theme should start.
import attn from './attn.mjs';

export default {
  ...attn,
  name: 'contrast',
  light: { ...attn.light, bg: '#ffffff', head: '#eef0f3', ink: '#000000', muted: '#3a3f4a', line: '#8a8f9a', link: '#2a1fb0', critical: '#b3170c', high: '#c2410c', medium: '#a16207', low: '#3b5bdb' },
  dark: { ...attn.dark, bg: '#000000', surface: '#0c0d10', head: '#16181d', ink: '#ffffff', muted: '#c5cad4', line: '#6b7280', link: '#c4beff' },
};
