export const armor = 9;

export const buildings = {
  house: { health: 380, walls: 0.6, shelter: true },
  depot: { health: 480, walls: 0.7, shelter: true },
  workshop: { health: 640, walls: 0.9, shelter: true },
  warehouse: { health: 700, walls: 0.6, shelter: true },
  container: { health: 260, walls: 0.3 },
};

export const rubble = { thickness: [0.3, 0.7], smallest: 1.5, share: 12, stubs: 6, bricks: 10, cover: 0.6, albedo: 0.4, warmth: [0, 9], glow: 45, cooling: 14, fire: 50, smoke: 0.16 };

export const heavyBlast = 5;

export const craters = { size: 0.5, reach: 0.15, heat: 90, cooling: 6 };

export const trees = { models: ['pine', 'pineRound', 'palm', 'oak'], reach: 0.05, gravity: 14, bounce: 0.25, shock: 40 };
