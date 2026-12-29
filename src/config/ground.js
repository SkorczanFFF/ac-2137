export const grounds = {
  soil: { tile: 11, bumps: 0.12, swells: 0.05, patches: 0.24, warmth: 0.9, stones: 0.35, plants: 0.35 },
  sand: { tile: 14, bumps: 0.11, swells: 0.02, patches: 0.07, warmth: 0.35, stones: 0.1, plants: 0.06 },
  snow: { tile: 17, bumps: 0.1, swells: 0.05, patches: 0.1, warmth: 0.8, stones: 0, plants: 0 },
};

export const crops = {
  stubble: { shade: 1.4, warmth: 0.8, pass: 6, streaks: 0.35, tracks: 0 },
  plough: { shade: 0.65, warmth: 1.2, pass: 3, streaks: 0.5, tracks: 0 },
  grain: { shade: 0.8, warmth: -1, pass: 3, streaks: 0.15, tracks: 18 },
  ripe: { shade: 1.7, warmth: -0.8, pass: 3, streaks: 0.15, tracks: 18, burns: true },
  meadow: { shade: 1.15, warmth: -0.6, pass: 8, streaks: 0.3, tracks: 0 },
};

export const groundOf = ({ ground, albedo }) => albedo.land < 0.5 ? 'soil' : ground < 0 ? 'snow' : 'sand';

export const slopes = { road: 1.2, wall: 8, shore: 1, climb: 1.4, kerb: 0.6, ledge: 3 };
