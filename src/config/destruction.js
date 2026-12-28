export const armor = 9;

export const buildings = {
  house: { health: 380, walls: 0.6, shelter: true },
  depot: { health: 480, walls: 0.7, shelter: true },
  workshop: { health: 640, walls: 0.9, shelter: true },
  warehouse: { health: 700, walls: 0.6, shelter: true },
  container: { health: 260, walls: 0.3 },
  block: { health: 1100, walls: 0.7, shelter: true },
  factory: { health: 900, walls: 0.5, shelter: true },
  foundry: { health: 900, walls: 0.6, shelter: true },
  plant: { health: 1000, walls: 0.5, shelter: true },
  hangar: { health: 480, walls: 0.6, shelter: true },
  cooler: { health: 1200, walls: 0.5 },
  chimney: { health: 420, walls: 0.4 },
  wellhead: { health: Infinity, walls: 1, fire: Infinity, blaze: 5 },
  tank: { health: 200, walls: 0.4, charge: { blast: 26, push: 11, damage: 420 } },
  waterTower: { health: 260, walls: 0.5 },
  bridge: { health: 420, walls: 1, deck: true, cover: 2 },
  tent: { health: 30, walls: 0.4, shelter: true },
  station: { health: 160, walls: 0.4, charge: { blast: 18, push: 10, damage: 300 } },
  ...Object.fromEntries(['car', 'hatchback', 'jeep', 'taxi', 'tractor', 'garbageTruck'].map(model => [model, { health: 60, walls: 0.7, low: true }])),
  flats: { health: 700, walls: 0.7, shelter: true },
  tower: { health: 1100, walls: 0.7, shelter: true },
  tenement: { health: 420, walls: 0.7, shelter: true },
  townhouse: { health: 480, walls: 0.7, shelter: true },
  villa: { health: 340, walls: 0.6, shelter: true },
  shop: { health: 520, walls: 0.7, shelter: true },
  hospital: { health: 1400, walls: 0.7, shelter: true },
  cathedral: { health: 900, walls: 0.6 },
  highrise: { health: 3000, walls: 0.5 },
  roundTower: { health: 1600, walls: 0.8 },
  gate: { health: 500, walls: 0.4, deck: true, cover: 1 },
  gateTower: { health: 700, walls: 0.7 },
  theatre: { health: 1500, walls: 0.7, shelter: true },
  church: { health: 1200, walls: 0.4 },
  monument: { health: 200, walls: 0.8, low: true },
  rowhouse: { health: 500, walls: 0.7, shelter: true },
  gablehouse: { health: 500, walls: 0.7, shelter: true },
  cornerhouse: { health: 500, walls: 0.7, shelter: true },
  helicopter: { health: 90, walls: 1, low: true },
  tram: { health: 160, walls: 0.7 },
  lamp: { health: 20, walls: 1, low: true },
  barricade: { health: 60, walls: 1, low: true },
  wideBridge: { health: 1000, walls: 1, deck: true, cover: 1 },
  barrier: { health: 320, walls: 1, low: true },
  brazier: { health: 20, walls: 1, low: true },
};

export const rubble = { thickness: [0.3, 0.7], smallest: 1.5, share: 12, stubs: 6, bricks: 10, cover: 0.6, fall: 1.6, lean: 0.22, albedo: 0.4, warmth: [0, 9], glow: 45, cooling: 14, fire: 50, smoke: 0.16 };

export const heavyBlast = 5;

export const craters = { count: 300, size: 0.5, reach: 0.15, heat: 90, cooling: 6 };

export const trees = { models: ['pine', 'pineRound', 'palm', 'oak'], reach: 0.05, gravity: 14, bounce: 0.25, shock: 40, sway: { reach: 3, lean: 0.009, stiffness: 250, damping: 0.3, still: 0.002 } };
