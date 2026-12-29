export const heatRange = { min: -30, max: 120 };

export const lights = { strobe: 7, flash: 6, fire: 1.6, spark: 3, tracer: 4 };

export const cityLights = { window: 1.6, lamp: { level: 1.5, most: 1.6, height: 7, reach: 24, arm: 4, step: 17, narrow: 14, apart: 3 } };

export const windows = { gap: 3, sill: 0.9, size: [1.3, 1.5], arch: 0, lean: 0.3, glass: 0.45, warmth: [-1.5, 0.8], widest: 64 };

export const smokeAlbedo = 0.5;

export const shadows = { strength: 0.75, depth: 200, bias: 1.5, steps: 4 };

export const plume = { drift: [9, 5, 5], spread: 8, density: 2, life: 12 };

export const glare = { lamps: 3, reach: 8, blast: 15, fire: 25 };

export const fuelFire = { radius: 17, linger: 4 };

export const splash = { height: 1.6, gravity: 9.8, heat: 0.01, albedo: 0.9, foam: { size: 0.65, life: 4, warmth: 1.5, albedo: 0.5 } };

export const soot = { density: 0.11, albedo: 0.06 };

export const groundOrder = { ice: -7, crack: -6, field: -5, road: -4, yard: -3.75, rails: -3.5, crater: -3, sea: -2, foam: -1 };

export const surfaces = ['asphalt'];

export const widestDirt = 14;

export const slab = { size: 6, joint: 0.1 };

export const yard = { rim: 1.2, wall: 5, lift: 0.03 };

export const street = { reach: 8, corner: 9, pavement: 3, edge: 0.35, lane: 3.5, dash: 3, zebra: [2.5, 3.5], crossing: 0.6, tram: { gauge: 1.52, apart: 3.5, bed: 3.7 } };

export const flight = {
  radius: 1200,
  oval: 0.1,
  altitude: 1000,
  speed: 90,
  steer: 0.16,
  hold: 0.8,
  tightest: 0.14,
  response: 1.2,
  gust: { time: 3, size: 0.005 },
  wind: [3, 8],
  swings: [{ time: 2, size: 0.015 }, { time: 0.5, size: 0.006 }, { time: 0.05, size: 0.0008 }],
  touch: 0.5,
  reach: 600,
  site: 150,
  slack: 160,
  drift: 75,
};

export const radar = 400;

export const zoom = { min: 1.5, max: 16, touch: 0.6 };
