export const body = [
  { name: 'pelvis', at: [0, 0.95, 0], offset: [0, 0, 0], size: [0.34, 0.24, 0.24], warmth: 0.55 },
  { name: 'chest', parent: 'pelvis', at: [0, 0.08, 0], offset: [0, 0.26, 0], size: [0.44, 0.56, 0.28], warmth: 0.62, tears: 0.4 },
  { name: 'head', parent: 'chest', at: [0, 0.54, 0], offset: [0, 0.14, 0.01], size: [0.21, 0.28, 0.23], warmth: 0.95, albedo: 0.5 },
  { name: 'upperArmL', parent: 'chest', at: [0.27, 0.46, 0], offset: [0, -0.15, 0], size: [0.13, 0.34, 0.13], warmth: 0.57, tears: 0.2 },
  { name: 'lowerArmL', parent: 'upperArmL', at: [0, -0.3, 0], offset: [0, -0.15, 0], size: [0.11, 0.34, 0.11], warmth: 0.76, hinge: [-2.4, 0], tears: 0.2 },
  { name: 'upperArmR', parent: 'chest', at: [-0.27, 0.46, 0], offset: [0, -0.15, 0], size: [0.13, 0.34, 0.13], warmth: 0.57, tears: 0.2 },
  { name: 'lowerArmR', parent: 'upperArmR', at: [0, -0.3, 0], offset: [0, -0.15, 0], size: [0.11, 0.34, 0.11], warmth: 0.76, hinge: [-2.4, 0], tears: 0.2 },
  { name: 'thighL', parent: 'pelvis', at: [0.1, -0.08, 0], offset: [0, -0.21, 0], size: [0.17, 0.46, 0.18], warmth: 0.55, tears: 0.25 },
  { name: 'shinL', parent: 'thighL', at: [0, -0.43, 0], offset: [0, -0.21, 0], size: [0.14, 0.44, 0.15], warmth: 0.48, hinge: [0, 2.4], tears: 0.3 },
  { name: 'thighR', parent: 'pelvis', at: [-0.1, -0.08, 0], offset: [0, -0.21, 0], size: [0.17, 0.46, 0.18], warmth: 0.55, tears: 0.25 },
  { name: 'shinR', parent: 'thighR', at: [0, -0.43, 0], offset: [0, -0.21, 0], size: [0.14, 0.44, 0.15], warmth: 0.48, hinge: [0, 2.4], tears: 0.3 },
  { name: 'rifle', parent: 'chest', at: [0, 0.26, 0.3], offset: [0, 0, 0.12], size: [0.07, 0.12, 0.85], warmth: 0.24, albedo: 0.08, loose: true, proneAt: [0.1, 0.72, 0.06] },
];

export const gait = {
  stride: { base: 1.15, growth: 0.6 },
  running: [2.2, 2.7],
  walk: { contact: 0.5, bob: 0.6, knee: 0.04, bend: 0.95, lift: 0.35, lean: 0.04, elbow: 0.3 },
  run: { contact: 0.35, bob: 0, knee: 0.35, bend: 1.4, lift: 0.4, lean: 0.2, elbow: 1.5 },
};

const rifle = { range: 126, interval: 0.13, burst: 4, pause: 2.2, damage: 0.8, muzzle: 1.1 };

export const people = {
  hostile: { side: 'hostile', albedo: 0.2, walk: 1.4, run: 4.2, arms: { ...rifle, accuracy: { person: 0.013, vehicle: 0.35 } } },
  friendly: { side: 'friendly', albedo: 0.2, walk: 1.5, run: 4.4, strobe: 1.2, arms: { ...rifle, accuracy: { person: 0.014, vehicle: 0.3 } } },
  civilian: { side: 'neutral', albedo: 0.42, walk: 1.2, brisk: 1.7, run: 4 },
};

export const bodyHeat = 34;

export const bullet = { velocity: 420, size: [0.1, 4], push: 3, scatter: 2.5 };

export const panicRadius = 70;

export const fright = { reach: 35, chance: 0.3, time: [1, 3], run: 22, spread: 10 };

export const corpseCooling = 90;

export const mostRagdolls = 24;

export const ragdollReach = 11;

export const tearing = 0.7;
