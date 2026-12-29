import { MathUtils } from 'three';
import { bank, boundsOf, depthInside } from './polygon.js';

const { clamp } = MathUtils;
const still = { base: 0, gain: 0, age: 0, delay: 0, fill: 1, originX: 0, originZ: 0 };

export const createLakes = (lakes = {}) => Object.entries(lakes).map(([id, { level, depth = 0, points }]) => {
  const [x, z] = boundsOf(points).map(([low, high]) => (low + high) / 2);
  const radius = Math.max(...points.map(point => Math.hypot(point[0] - x, point[1] - z))) + bank;
  return { id, level, depth, points, x, z, radius, swell: Object.fromEntries(Object.entries(still).map(([name, value]) => [name, { value }])) };
});

export const insideLake = (lake, x, z) => Math.hypot(x - lake.x, z - lake.z) < lake.radius ? depthInside(lake.points, x, z) : -Infinity;

export const topOf = ({ level, swell: { base, gain } }) => level + base.value + gain.value;

export const levelOf = ({ level, swell: { base, gain, age, delay, fill, originX, originZ } }, x, z) => level + base.value + gain.value * clamp((age.value - Math.hypot(x - originX.value, z - originZ.value) * delay.value) / fill.value, 0, 1);

export const swellShader = 'base + gain * clamp((age - distance(position.xz, vec2(originX, originZ)) * delay) / fill, 0.0, 1.0)';
