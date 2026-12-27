import { MathUtils, Vector3 } from 'three';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
import { quality } from '../config/quality.js';
import { climate } from '../config/scene.js';

export const size = 2800;
export const cells = quality.terrain;
const cell = size / cells;
const noise = new ImprovedNoise();
const heights = new Float32Array((cells + 1) ** 2);
const layer = (x, z, scale, seed) => noise.noise(x / scale, seed, z / scale);
const { smoothstep } = MathUtils;

export const roadX = z => Math.sin(z / 260) * 90 + Math.sin(z / 90) * 14;
export const forestAt = (x, z) => layer(x, z, 110, 21);

const shape = (x, z) => {
  const side = Math.abs(x - roadX(z));
  const hills = layer(x, z, 420, 1) * 90 + layer(x, z, 130, 7) * 22 + 60;
  return hills * smoothstep(side, 25, 420) + layer(x, z, 28, 3) * smoothstep(side, 8, 30);
};

export const buildTerrain = () => {
  heights.forEach((_, i) => { heights[i] = shape(i % (cells + 1) * cell - size / 2, Math.floor(i / (cells + 1)) * cell - size / 2); });
  return heights;
};

export const heightAt = (x, z) => {
  const u = (x + size / 2) / cell;
  const v = (z + size / 2) / cell;
  const column = Math.min(Math.max(Math.floor(u), 0), cells - 1);
  const row = Math.min(Math.max(Math.floor(v), 0), cells - 1);
  const fx = u - column;
  const fz = v - row;
  const start = row * (cells + 1) + column;
  const [a, d, b, c] = [heights[start], heights[start + 1], heights[start + cells + 1], heights[start + cells + 2]];
  return fx + fz <= 1 ? a + (d - a) * fx + (b - a) * fz : c + (b - c) * (1 - fx) + (d - c) * (1 - fz);
};

export const normalAt = (x, z) => new Vector3(heightAt(x - 1, z) - heightAt(x + 1, z), 2, heightAt(x, z - 1) - heightAt(x, z + 1)).normalize();

export const groundCelsius = (x, z) => {
  const side = Math.abs(x - roadX(z));
  const patches = layer(x, z, 60, 11) * 3 + layer(x, z, 12, 5) * 1.6;
  return climate.ground + patches + (climate.road - climate.ground) * (1 - smoothstep(side, 4, 9));
};
