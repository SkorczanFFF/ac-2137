export const grounds = {
  soil: { tile: 11, bumps: 0.12, swells: 0.05, patches: 0.24, warmth: 0.9, stones: 0.35, plants: 0.35 },
  sand: { tile: 14, bumps: 0.11, swells: 0.02, patches: 0.07, warmth: 0.35, stones: 0.1, plants: 0.06 },
  snow: { tile: 17, bumps: 0.1, swells: 0.05, patches: 0.1, warmth: 0.8, stones: 0, plants: 0 },
};

export const groundOf = ({ ground, albedo }) => albedo.land < 0.5 ? 'soil' : ground < 0 ? 'snow' : 'sand';
