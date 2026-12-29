export const armor = 9;

export const buildings = {
  house: { health: 330, frame: 'brick', walls: 0.6, shelter: true },
  depot: { health: 330, frame: 'brick', walls: 0.7, shelter: true },
  workshop: { health: 330, frame: 'brick', walls: 0.9, shelter: true },
  warehouse: { health: 330, frame: 'hall', walls: 0.6, shelter: true },
  container: { health: 260, walls: 0.3 },
  block: { health: 330, frame: 'hall', walls: 0.7, shelter: true },
  factory: { health: 330, frame: 'hall', reserve: 1.8, walls: 0.5, shelter: true },
  foundry: { health: 330, frame: 'hall', reserve: 1.5, walls: 0.6, shelter: true },
  plant: { health: 330, frame: 'hall', reserve: 1.8, walls: 0.5, shelter: true },
  hangar: { health: 330, frame: 'hall', walls: 0.6, shelter: true },
  cooler: { health: 1200, walls: 0.5 },
  chimney: { health: 420, walls: 0.4 },
  wellhead: { health: Infinity, walls: 1, fire: Infinity, blaze: 5 },
  tank: { health: 200, walls: 0.4, charge: { blast: 26, push: 11, damage: 420 } },
  waterTower: { health: 260, walls: 0.5 },
  pumpjack: { health: 160, walls: 0.4 },
  bridge: { health: 420, walls: 1, deck: true, cover: 2 },
  tent: { health: 30, walls: 0.4, shelter: true },
  station: { health: 160, walls: 0.4, charge: { blast: 18, push: 10, damage: 300 } },
  ...Object.fromEntries(['car', 'hatchback', 'jeep', 'taxi', 'tractor', 'garbageTruck'].map(model => [model, { health: 60, walls: 0.7, low: true }])),
  ...Object.fromEntries(Object.entries({ locomotive: 600, parkedLocomotive: 600, boxcar: 220, containerWagon: 260 }).map(([model, health]) => [model, { health, walls: 0.72, cover: 1, long: true }])),
  tankWagon: { health: 140, walls: 0.72, cover: 1, long: true, charge: { blast: 20, push: 10, damage: 300 } },
  flats: { health: 440, frame: 'panel', walls: 0.7, shelter: true },
  tower: { health: 520, frame: 'core', reserve: 1.95, walls: 0.7, shelter: true },
  tenement: { health: 330, frame: 'brick', walls: 0.7, shelter: true },
  townhouse: { health: 330, frame: 'brick', walls: 0.7, shelter: true },
  villa: { health: 330, frame: 'brick', walls: 0.6, shelter: true },
  shop: { health: 330, frame: 'brick', walls: 0.7, shelter: true },
  hospital: { health: 440, frame: 'panel', walls: 0.7, shelter: true },
  cathedral: { health: 330, frame: 'brick', reserve: 1.7, walls: 0.6 },
  highrise: { health: 600, frame: 'core', walls: 0.5 },
  roundTower: { health: 330, frame: 'brick', walls: 0.8 },
  gate: { health: 500, walls: 0.4, deck: true, cover: 1 },
  gateTower: { health: 330, frame: 'brick', walls: 0.7 },
  theatre: { health: 550, frame: 'brick', reserve: 3, walls: 0.7, shelter: true },
  church: { health: 330, frame: 'brick', reserve: 2.2, walls: 0.4 },
  monument: { health: 200, walls: 0.8, low: true, cold: true },
  rowhouse: { health: 330, frame: 'brick', walls: 0.7, shelter: true },
  gablehouse: { health: 330, frame: 'brick', walls: 0.7, shelter: true },
  cornerhouse: { health: 330, frame: 'brick', walls: 0.7, shelter: true },
  casemate: { health: 330, frame: 'brick', reserve: 2.6, roof: 250, walls: 0.6, shelter: true },
  fortGate: { health: 500, walls: 0.4, deck: true, cover: 1 },
  caponier: { health: 330, frame: 'brick', reserve: 1.5, roof: 150, walls: 0.6 },
  garage: { health: 330, frame: 'brick', walls: 0.6, shelter: true },
  gardenHut: { health: 200, frame: 'brick', walls: 0.4, shelter: true },
  helicopter: { health: 90, walls: 1, low: true },
  tram: { health: 160, walls: 0.7 },
  lamp: { health: 20, walls: 1, low: true },
  barricade: { health: 60, walls: 1, low: true },
  stationHall: { health: 330, frame: 'brick', reserve: 2.2, walls: 0.6, shelter: true },
  stationWing: { health: 330, frame: 'brick', walls: 0.6, shelter: true },
  trainShed: { health: 420, walls: 0.4, shelter: true },
  roundhouse: { health: 330, frame: 'hall', walls: 0.7, shelter: true },
  turntable: { health: 300, walls: 1, low: true },
  signalBox: { health: 330, frame: 'brick', walls: 0.6, shelter: true },
  viaduct: { health: 1100, walls: 0.4, deck: true, cover: 0.4 },
  wideBridge: { health: 1000, walls: 1, deck: true, cover: 1 },
  roadViaduct: { health: 2100, walls: 0.4, deck: true, cover: 0.8 },
  abutment: { health: Infinity, walls: 1, long: true },
  barrier: { health: 320, walls: 1, low: true, cold: true },
  brazier: { health: 20, walls: 1, low: true },
  liftTower: { health: 700, walls: 0.4, hoist: true },
  liftSpan: { health: Infinity, walls: 1, deck: true, rises: 24 },
  crane: { health: 260, walls: 0.5 },
  lighthouse: { health: 330, walls: 0.5 },
  elevator: { health: 600, frame: 'core', walls: 0.5 },
  damWall: { health: 1100, armor: 100, walls: 0.3, deck: true, cover: 0.4, cold: true, sloped: true },
  cutter: { health: 220, walls: 0.7, shelter: true, cover: 1, long: true },
  ferry: { health: 600, walls: 0.7, shelter: true, cover: 1, long: true },
  iceRidge: { health: 320, walls: 1, low: true, cold: true },
  spillway: { health: 2400, armor: 100, walls: 0.3, deck: true, cover: 0.2, cold: true, sloped: true },
  logjam: { health: 450, armor: 100, walls: 0.2 },
  lockhouse: { health: 330, frame: 'brick', walls: 0.6, shelter: true },
  powerhouse: { health: 330, frame: 'hall', reserve: 1.8, walls: 0.6, shelter: true },
  mill: { health: 330, frame: 'brick', walls: 0.6, shelter: true },
  crates: { health: 40, walls: 0.4, low: true, charge: { blast: 6, push: 6, damage: 60 } },
  drums: { health: 40, walls: 0.4, low: true, charge: { blast: 12, push: 8, damage: 150 } },
};

export const lifts = { reach: 40, patience: 30, gravity: 9.8, slack: 0.3 };

export const floods = { ford: 0.6, deep: 1.1, upstairs: 4, light: 60, spread: 0.6, every: 0.25, dry: 1, escape: { step: 10, furthest: 640, bearings: 16, together: 12, crowd: 5 }, roof: { near: 100, doorstep: 1, climb: 1, watch: 0.25, slip: 2 }, spray: { every: 0.4, size: 7 } };

export const leaks = { every: 0.3, size: 5, height: 0.35, dust: 9 };

export const blasts = {
  speed: 5, reach: 1.5, lift: 0.6, stray: 0.25, luck: [0.6, 1.3], weight: 90, smoke: 250, body: 110, still: 0.7,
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
  cover: 0.6, burst: 0.07, fall: 1.6, lean: 0.22, tip: 0.42, albedo: 0.4, warmth: [0, 9], glow: 45, cooling: 14, fire: 50, smoke: 0.16,
};

export const frames = {
  brick: { reserve: 3, rest: 0.5, core: 3 },
  panel: { reserve: 2.6, rest: 0.5, core: 3 },
  hall: { reserve: 2.1, rest: 0.5, core: 3 },
  core: { reserve: 2.15, rest: 0.35, core: 7, hangs: 1 },
};

export const loads = { taper: 0.4, edge: 0.5, open: 0.6, near: 2, fire: { weakens: 0.12, time: 90 } };

export const falls = {
  high: 25, piece: 16, warning: [6, 10], cracks: [0.35, 0.9], strain: [0.6, 1.4], lean: 0.07, settling: 0.6, gravity: 9.8, haste: 1.6, lag: 0.16, bends: [0.3, 1], slips: 0.8, slides: 4, furthest: 1.9,
  lying: 4.5, shoal: 2, flattens: 0.35, breaks: 0.35, stride: 5, sweep: 0.1, push: 8, spray: 4, margin: 2, wind: { blast: 12, push: 8 }, dust: 0.7, lingers: 3, billow: { every: 0.1, size: 3.5 },
  heap: { spacing: 8, radius: 5 }, veil: { size: 0.7, lasts: 15 },
};

export const rooms = {
  width: 6.5, storey: 3, solid: 0.25, luck: [0.85, 1.15], armor: 15, roof: 1.5, direct: 0.6, full: 75, cracked: 1.5, reach: 0.1, panes: 0.45, torn: 0.7, fires: 4, dust: 3, bore: 100, fallen: 0.5, heap: 0.15, parts: 5,
  attic: { taper: 0.75, storeys: 3 },
  scorch: 0.1, soot: [[0, 1, 0, 0.55], [1, 0, 0, 0.3], [-1, 0, 0, 0.3], [0, 0, 1, 0.3], [0, 0, -1, 0.3], [0, -1, 0, 0.15]],
  marks: { size: 0.11, glow: 60, albedo: 0.04 },
  scars: { from: 1, to: 3, health: 0.4, soot: 0.3 },
  inside: { wall: 0.25, slab: 0.35, warmth: 8, glow: 40, albedo: 0.26, thing: 0.34, share: 0.6, raised: 0.5, margin: 0.4, floor: 1.2, shade: 0.45 },
};

export const heavyBlast = 5;

export const craters = { count: 300, size: 0.5, reach: 0.15, heat: 90, cooling: 6 };

export const trees = { models: ['pine', 'pineRound', 'palm', 'oak'], reach: 0.05, gravity: 14, bounce: 0.25, shock: 40, sway: { reach: 3, lean: 0.009, stiffness: 250, damping: 0.3, still: 0.002 } };
