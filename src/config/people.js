export const body = [
  { name: 'pelvis', at: [0, 0.95, 0], offset: [0, 0, 0], size: [0.34, 0.24, 0.24], celsius: 15 },
  { name: 'chest', parent: 'pelvis', at: [0, 0.08, 0], offset: [0, 0.26, 0], size: [0.44, 0.56, 0.28], celsius: 18 },
  { name: 'head', parent: 'chest', at: [0, 0.54, 0], offset: [0, 0.14, 0.01], size: [0.21, 0.28, 0.23], celsius: 32 },
  { name: 'upperArmL', parent: 'chest', at: [0.27, 0.46, 0], offset: [0, -0.15, 0], size: [0.13, 0.34, 0.13], celsius: 16 },
  { name: 'lowerArmL', parent: 'upperArmL', at: [0, -0.3, 0], offset: [0, -0.15, 0], size: [0.11, 0.34, 0.11], celsius: 24, hinge: [-2.4, 0] },
  { name: 'upperArmR', parent: 'chest', at: [-0.27, 0.46, 0], offset: [0, -0.15, 0], size: [0.13, 0.34, 0.13], celsius: 16 },
  { name: 'lowerArmR', parent: 'upperArmR', at: [0, -0.3, 0], offset: [0, -0.15, 0], size: [0.11, 0.34, 0.11], celsius: 24, hinge: [-2.4, 0] },
  { name: 'thighL', parent: 'pelvis', at: [0.1, -0.08, 0], offset: [0, -0.21, 0], size: [0.17, 0.46, 0.18], celsius: 15 },
  { name: 'shinL', parent: 'thighL', at: [0, -0.43, 0], offset: [0, -0.21, 0], size: [0.14, 0.44, 0.15], celsius: 12, hinge: [0, 2.4] },
  { name: 'thighR', parent: 'pelvis', at: [-0.1, -0.08, 0], offset: [0, -0.21, 0], size: [0.17, 0.46, 0.18], celsius: 15 },
  { name: 'shinR', parent: 'thighR', at: [0, -0.43, 0], offset: [0, -0.21, 0], size: [0.14, 0.44, 0.15], celsius: 12, hinge: [0, 2.4] },
  { name: 'rifle', parent: 'chest', at: [0, 0.26, 0.3], offset: [0, 0, 0.12], size: [0.07, 0.12, 0.85], celsius: 2, loose: true },
];

export const people = {
  hostile: { armed: true, walk: 1.4, run: 4.2 },
  friendly: { armed: true, walk: 1.5, run: 4.4, strobe: 1.2 },
  civilian: { armed: false, walk: 1.2, run: 4 },
};

export const panicRadius = 70;

export const corpseCooling = 90;
