export const weathers = {
  rain: {
    veil: { base: 0.3, gusts: 1, most: 0.6, infrared: 1 },
    air: { bright: 0.3, celsius: 0.5 },
    drift: { height: 0.15, scale: 700, stretch: 1.6, pace: 1.6 },
    falls: { bright: 2, speed: 9, drive: 0.6, stretch: 16, count: [5, 9], pace: [2.4, 1.5], opacity: { television: 0.45, infrared: 0.09 } },
    moon: 0.5, gain: 0.7, grain: 1.25, halo: 1.8,
    sound: { rain: 0.15, gale: 0.2 },
  },
  blizzard: {
    veil: { base: 0.6, gusts: 1.8, most: 0.88, infrared: 1.35 },
    air: { bright: 0.6, celsius: -2 },
    drift: { height: 0.02, scale: 420, stretch: 3.5, pace: 5 },
    falls: { bright: 2.6, speed: 1.6, drive: 0.6, stretch: 6, count: [1.2, 2.7], pace: [1.7, 1.1], follow: 0.3, opacity: { television: 0.7, infrared: 0.2 } },
    moon: 0.5, gain: 0.65, grain: 1.5, halo: 2,
    sound: { gale: 0.8 },
    blinds: true,
  },
  storm: {
    veil: { base: 0.36, gusts: 1.2, most: 0.66, infrared: 1 },
    air: { bright: 0.26, celsius: 0.5 },
    drift: { height: 0.15, scale: 600, stretch: 2, pace: 2.5 },
    falls: { bright: 2, speed: 9, drive: 0.6, stretch: 18, count: [5, 9], pace: [2.8, 1.8], opacity: { television: 0.55, infrared: 0.1 } },
    moon: 0.35, gain: 0.65, grain: 1.35, halo: 2,
    sound: { rain: 0.2, gale: 0.4 },
  },
  fog: {
    veil: { base: 0.32, gusts: 2.6, most: 0.72, infrared: 0.95 },
    air: { bright: 0.34, celsius: -2.5 },
    drift: { height: 0.3, scale: 1100, stretch: 1.3, pace: 1 },
    moon: 0.9, gain: 0.85, grain: 1.1, halo: 2.4,
    sound: {},
  },
};

export const change = { seconds: 8, settle: 1 };

export const squall = { edge: 70 };

export const blindness = 0.5;

export const lightning = {
  spread: [0.6, 1.4], distance: [700, 3000], height: 0.8,
  light: 2.6, sky: 0.6, gain: 2,
  pulses: [[0, 1, 0.07], [0.13, 0.45, 0.06], [0.31, 0.85, 0.2]],
  soft: { strength: 0.35, rise: 0.5 },
};

export const roofSnow = { albedo: 0.7, share: 0.85, slope: [0.4, 0.68] };
