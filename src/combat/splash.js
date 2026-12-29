import { Vector3 } from 'three';
import { splash } from '../config/scene.js';

export const between = (low, high) => low + Math.random() * (high - low);

export const outward = () => new Vector3().setFromCylindricalCoords(1, Math.random() * Math.PI * 2, 0);

export const churn = (at, width, add) => add({ position: new Vector3(at.x, at.y + 0.2, at.z), velocity: new Vector3(between(-0.5, 0.5), 0, between(-0.5, 0.5)), drag: 1, from: width * 0.35, to: width * 1.3, heat: 0.025, life: 4 });

export const throwWater = (at, radius, add) => {
  const rise = Math.sqrt(2 * splash.gravity * splash.height * radius);
  const toss = (position, out, up, size) => add({ position, velocity: outward().multiplyScalar(out).setY(up), heat: splash.heat, fall: splash.gravity, from: size * 0.3, to: size, life: 2 * up / splash.gravity });
  for (let i = 0; i < 5 + radius * 2.5; i++) {
    const lean = Math.random() ** 1.5;
    toss(at, rise * 0.35 * lean, rise * (1 - 0.65 * lean) * between(0.5, 1), radius * 0.17);
  }
  for (let i = 0; i < 2 + radius * 1.2; i++) toss(at.clone().addScaledVector(outward(), radius * between(0.5, 1.7)), 0, between(2, 6), 0.3 + radius * 0.03);
};
