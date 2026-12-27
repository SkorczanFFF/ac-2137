import { MathUtils, Vector3 } from 'three';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
import { quality } from '../config/quality.js';

export const size = 5600;
export const cells = quality.terrain;
const cell = size / cells;
const noise = new ImprovedNoise();
const heights = new Float32Array((cells + 1) ** 2);
const layer = (x, z, scale, seed) => noise.noise(x / scale, seed, z / scale);
const { smoothstep } = MathUtils;

export const roadX = z => Math.sin(z / 900) * 240 + Math.sin(z / 260) * 90 + Math.sin(z / 90) * 14;
export const forestAt = (x, z) => layer(x, z, 420, 31) * 0.7 + layer(x, z, 110, 21) * 0.8 + layer(x, z, 36, 13) * 0.4;

const shape = (x, z) => {
  const side = Math.abs(x - roadX(z));
  const hills = layer(x, z, 1100, 41) * 120 + layer(x, z, 420, 1) * 80 + layer(x, z, 130, 7) * 22 + 90;
  return hills * smoothstep(side, 30, 480) + layer(x, z, 28, 3) * smoothstep(side, 8, 30);
};

export const buildTerrain = () => {
  heights.forEach((_, i) => { heights[i] = shape(i % (cells + 1) * cell - size / 2, Math.floor(i / (cells + 1)) * cell - size / 2); });
  return { heights, cells, size };
};

export const heightAt = (x, z) => {
  const u = (x + size / 2) / cell;
  const v = (z + size / 2) / cell;
  const column = MathUtils.clamp(Math.floor(u), 0, cells - 1);
  const row = MathUtils.clamp(Math.floor(v), 0, cells - 1);
  const fx = u - column;
  const fz = v - row;
  const start = row * (cells + 1) + column;
  const [a, d, b, c] = [heights[start], heights[start + 1], heights[start + cells + 1], heights[start + cells + 2]];
  return fx + fz <= 1 ? a + (d - a) * fx + (b - a) * fz : c + (b - c) * (1 - fx) + (d - c) * (1 - fz);
};

export const normalAt = (x, z) => new Vector3(heightAt(x - 1, z) - heightAt(x + 1, z), 2, heightAt(x, z - 1) - heightAt(x, z + 1)).normalize();
