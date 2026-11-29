// Density: type sizes and spacing as plain data, separate from colour so any theme works at any density.
// `compact` is the default and sits close to GitHub's diff view (14px text, 12px code).
// `comfortable` is the original, roomier layout. Both must define the same tokens; components use nothing else.
export const densities = {
  compact: {
    text: '14px', 'text-small': '12.5px', 'text-micro': '11px', 'text-note': '14.5px', title: '15px', display: '30px',
    code: '12px', 'code-leading': '1.55',
    'pad-y': '9px', 'pad-x': '16px', 'item-pad': '6px 10px', 'item-gap': '4px', 'stack-gap': '10px', 'main-gap': '18px', sidebar: '260px',
  },
  comfortable: {
    text: '15px', 'text-small': '13px', 'text-micro': '12px', 'text-note': '15px', title: '17px', display: '40px',
    code: '13px', 'code-leading': '1.65',
    'pad-y': '13px', 'pad-x': '20px', 'item-pad': '10px 14px', 'item-gap': '8px', 'stack-gap': '12px', 'main-gap': '22px', sidebar: '290px',
  },
};

export const DENSITY_TOKENS = Object.keys(densities.compact);

export function resolveDensity(name = 'compact') {
  if (!Object.hasOwn(densities, name)) throw new Error(`Unknown density "${name}". Available densities: ${Object.keys(densities).join(', ')}.`);
  return densities[name];
}
