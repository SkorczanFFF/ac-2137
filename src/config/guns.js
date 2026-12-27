export const startGun = 'g40';

export const guns = {
  g25: { name: '25 MM', fov: 3, rpm: 1800, velocity: 1040, magazine: 75, reload: 2.5, spread: 1.4, blast: 1.7, kick: 0.0016, push: 3.5, tracer: [0.16, 5], shake: 0.12, damage: 12 },
  g40: { name: '40 MM', fov: 6, rpm: 120, velocity: 880, magazine: 6, reload: 3, spread: 1.4, blast: 6, kick: 0.02, push: 6, tracer: [0.3, 5], shake: 0.35, damage: 75 },
  g105: { name: '105 MM', fov: 14, rpm: 10, velocity: 494, magazine: 1, reload: 5, spread: 2, blast: 16, kick: 0.06, push: 9, tracer: [0.7, 7], shake: 1, damage: 400 },
};
