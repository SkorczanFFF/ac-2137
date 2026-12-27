export const heatRange = { min: -30, max: 120 };

export const lights = { strobe: 7, flash: 6, fire: 1.6, spark: 3, tracer: 4 };

export const smokeAlbedo = 0.5;

export const plume = { drift: [9, 5, 5], spread: 8, density: 2, life: 12 };

export const groundOrder = { road: -2, crater: -1 };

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
  slack: 160,
  drift: 75,
};

export const radar = 400;

export const zoom = { min: 1.5, max: 16, touch: 0.6 };
