import { BufferAttribute, BufferGeometry, MathUtils } from 'three';
import { bank, depthInside } from './polygon.js';

const { clamp } = MathUtils;
const middle = values => (Math.min(...values) + Math.max(...values)) / 2;
const still = { base: 0, gain: 0, age: 0, delay: 0, fill: 1, originX: 0, originZ: 0 };

export const createLakes = (lakes = {}) => Object.entries(lakes).map(([id, { level, depth = 0, points }]) => {
  const [x, z] = [0, 1].map(axis => middle(points.map(point => point[axis])));
  const radius = Math.max(...points.map(point => Math.hypot(point[0] - x, point[1] - z))) + bank;
  return { id, level, depth, points, x, z, radius, swell: Object.fromEntries(Object.entries(still).map(([name, value]) => [name, { value }])) };
});

export const insideLake = (lake, x, z) => Math.hypot(x - lake.x, z - lake.z) < lake.radius ? depthInside(lake.points, x, z) : -Infinity;

export const topOf = ({ level, swell: { base, gain } }) => level + base.value + gain.value;

export const levelOf = ({ level, swell: { base, gain, age, delay, fill, originX, originZ } }, x, z) => level + base.value + gain.value * clamp((age.value - Math.hypot(x - originX.value, z - originZ.value) * delay.value) / fill.value, 0, 1);

export const drapeLake = (land, { cells, cell, half }, { points, level, depth }) => {
  const [left, top] = [0, 1].map(k => Math.max(Math.floor((Math.min(...points.map(point => point[k])) - bank + half) / cell), 0));
  const [right, bottom] = [0, 1].map(k => Math.min(Math.ceil((Math.max(...points.map(point => point[k])) + bank + half) / cell), cells));
  const wide = right - left + 1;
  const [positions, depths, wet, indices] = [[], [], [], []];
  for (let row = top; row <= bottom; row++) {
    for (let column = left; column <= right; column++) {
      const i = row * (cells + 1) + column;
      const [x, z] = [land.getX(i), land.getZ(i)];
      positions.push(x, level, z);
      depths.push(level - land.getY(i));
      wet.push(depthInside(points, x, z) > (depth ? -bank : 0) && (!depth || depths.at(-1) > 0));
      if (row === top || column === left) continue;
      const c = depths.length - 1;
      const [a, b, d] = [c - wide - 1, c - 1, c - wide];
      for (const corners of [[a, b, d], [b, c, d]]) if (corners.some(corner => wet[corner])) indices.push(...corners);
    }
  }
  const geometry = new BufferGeometry().setIndex(indices);
  for (const [name, list, size] of [['position', positions, 3], ['normal', depths.flatMap(() => [0, 1, 0]), 3], ['vertex_depth', depths, 1]]) geometry.setAttribute(name, new BufferAttribute(new Float32Array(list), size));
  return geometry;
};

export const swellShader = 'base + gain * clamp((age - distance(position.xz, vec2(originX, originZ)) * delay) / fill, 0.0, 1.0)';
