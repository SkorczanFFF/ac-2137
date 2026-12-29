import { models } from './assets.js';

export const armor = 9;

export const buildings = Object.fromEntries(Object.entries(models).filter(([, { strength }]) => strength).map(([id, { strength }]) => [id, strength]));

export const lifts = { reach: 40, patience: 30, gravity: 9.8, slack: 0.3 };

export const floods = { ford: 0.6, deep: 1.1, upstairs: 4, light: 60, spread: 0.6, every: 0.25, dry: 1, escape: { step: 10, furthest: 640, bearings: 16, together: 12, crowd: 5 }, roof: { near: 100, doorstep: 1, climb: 1, watch: 0.25, slip: 2 }, spray: { every: 0.4, size: 7 }, burst: { blast: 12, push: 12, damage: 2600 } };

export const leaks = { every: 0.3, size: 5, height: 0.35, dust: 9 };

export const blasts = {
  walls: 3, speed: 5, reach: 1.5, lift: 0.6, stray: 0.25, luck: [0.6, 1.3], weight: 90, smoke: 250, body: 110, still: 0.7,
  fragments: { count: 0.5, most: 70, load: [5, 300], size: [0.2, 0.55], gravity: 9.8, drag: 0.35, bounce: 0.4, grip: 0.6, bounces: 2, life: [1.5, 4], trails: 0.12, puff: { every: 0.12, size: [0.5, 1.8], life: 1.6 } },
};

export const materials = {
  brick: { density: 1700, friction: 0.7, bounce: 0.05, albedo: 0.38, thickness: 0.5, standing: 0.3, pieces: { lump: 5, slab: 2, beam: 1 }, roof: 'wood' },
  concrete: { density: 2300, friction: 0.7, bounce: 0.02, albedo: 0.42, thickness: 0.4, standing: 0.25, pieces: { slab: 5, lump: 1 } },
  stone: { density: 2400, friction: 0.7, bounce: 0.05, albedo: 0.36, thickness: 0.7, standing: 0.3, pieces: { lump: 5, slab: 1 }, roof: 'wood' },
  steel: { density: 250, friction: 0.35, bounce: 0.25, albedo: 0.5, thickness: 0.3, standing: 0.35, pieces: { sheet: 4, beam: 1 }, lid: true },
  wood: { density: 500, friction: 0.5, bounce: 0.15, albedo: 0.32, thickness: 0.15, standing: 0.15, pieces: { board: 3, beam: 1 } },
  ice: { density: 900, friction: 0.2, bounce: 0.05, albedo: 0.8, thickness: 0.5, standing: 0.2, pieces: { lump: 3, slab: 3 } },
  cloth: { density: 40, friction: 0.6, bounce: 0, albedo: 0.45, thickness: 0.2, standing: 0, pieces: { sheet: 3, beam: 1 } },
};

export const rubble = {
  smallest: 1.5, largest: 6, share: 12, thin: 1.5, around: 1.6, fewest: 5, bent: 0.12, broken: [0.55, 1], thicker: [0.7, 1.3], standing: [0.8, 3.4], askew: 0.3, reach: 2, crumb: [1.8, 1.5],
  spread: { speed: [0.5, 2.5], up: 1, over: 2.7, crushed: [0.45, 0.85], grit: [0.3, 1.1], inside: 0.35 }, worn: 0.9, sinks: 1.2,
  pieces: {
    slab: { form: 'block', size: [1, 1, 1], bends: true },
    sheet: { form: 'sheet', size: [1, 1, 1], bends: true },
    lump: { form: 'lump', size: [0.8, 0.7, 2] },
    board: { form: 'block', size: [1.3, 0.25, 1] },
    beam: { form: 'block', size: [1.6, 0.16, 1.3] },
  },
  air: 12, tumble: 1.5, slender: 2.4, topple: { gravity: 14, kick: 0.25, spread: 0.2 },
  cover: 0.6, burst: 0.07, fall: 1.6, lean: 0.22, tip: 0.42, albedo: 0.4, warmth: [0, 9], glow: 45, cooling: 14, fire: 50, smoke: 0.16, charred: 0.3,
};

export const frames = {
  brick: { reserve: 3, rest: 0.5, core: 3, burns: 0.2 },
  vault: { reserve: 3, rest: 0.5, core: 3 },
  panel: { reserve: 2.6, rest: 0.5, core: 3 },
  hall: { reserve: 2.1, rest: 0.5, core: 3 },
  core: { reserve: 2.15, rest: 0.35, core: 7, hangs: 1 },
};

export const loads = { taper: 0.4, edge: 0.5, open: 0.6, near: 2, fire: { weakens: 0.12, time: 90 } };

export const falls = {
  high: 25, piece: 16, warning: [6, 10], cracks: [0.35, 0.9], strain: [0.6, 1.4], lean: 0.07, settling: 0.6, gravity: 9.8, haste: 1.6, lag: 0.16, bends: [0.3, 1], slips: 0.8, slides: 4, furthest: 1.9, lies: 1.2,
  lying: 4.5, top: 4, slope: 0.75, skirt: { count: 12, reach: 3.5, piece: [4.5, 3.5], tilt: 0.35 }, shoal: 2, flattens: 0.35, breaks: 0.35, stride: 5, sweep: 0.1, push: 8, spray: 4, margin: 2, wind: { blast: 12, push: 8 }, dust: 0.7, lingers: 3, billow: { every: 0.1, size: 3.5 }, slam: { puffs: 18, size: 7, grit: 0.8, reach: 28, flies: [0.7, 2.3] },
  heap: { spacing: 8, radius: 5 }, veil: { size: 0.7, lasts: 15 },
};

export const rooms = {
  width: 6.5, storey: 3, solid: 0.25, luck: [0.85, 1.15], armor: 15, roof: 1.5, direct: 0.6, full: 75, cracked: 1.5, reach: 0.1, panes: 0.45, torn: 0.7, dust: 3, bore: 100, fallen: 0.5, heap: 0.15, parts: 5,
  attic: { taper: 0.75, storeys: 3 },
  scorch: 0.1, soot: [[0, 1, 0, 0.55], [1, 0, 0, 0.3], [-1, 0, 0, 0.3], [0, 0, 1, 0.3], [0, 0, -1, 0.3], [0, -1, 0, 0.15]],
  leaps: [[0, 1, 0, 12], [1, 0, 0, 20], [-1, 0, 0, 20], [0, 0, 1, 20], [0, 0, -1, 20], [0, -1, 0, 40]], ablaze: 90,
  marks: { size: 0.11, glow: 60, albedo: 0.04 },
  scars: { from: 1, to: 3, health: 0.4, soot: 0.3 },
  inside: { wall: 0.25, slab: 0.35, warmth: 8, glow: 40, albedo: 0.26, thing: 0.34, share: 0.6, raised: 0.5, margin: 0.4, floor: 1.2, shade: 0.45 },
};

export const heavyBlast = 5;

export const craters = { count: 300, size: 0.5, reach: 0.15, heat: 90, cooling: 6 };

export const trees = { reach: 0.05, gravity: 14, bounce: 0.25, shock: 40, sway: { reach: 3, lean: 0.009, stiffness: 250, damping: 0.3, still: 0.002 } };
