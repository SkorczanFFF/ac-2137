import { DataTexture, MathUtils } from 'three';
import { createRandom } from '../core/random.js';
import { layered, tiling } from '../render/noise.js';

const size = 256;
const wrap = (value, count) => (value + count) % count;

const cracked = (random, cells) => {
  const points = new Float32Array(cells * cells * 2).map(random);
  return new Float32Array(size * size).map((_, i) => {
    const [u, v] = [i % size / size * cells, Math.floor(i / size) / size * cells];
    let [first, second] = [9, 9];
    for (let k = 0; k < 9; k++) {
      const [column, row] = [Math.floor(u) + k % 3 - 1, Math.floor(v) + Math.floor(k / 3) - 1];
      const spot = (wrap(row, cells) * cells + wrap(column, cells)) * 2;
      const gap = Math.hypot(column + points[spot] - u, row + points[spot + 1] - v);
      if (gap < first) [first, second] = [gap, first];
      else if (gap < second) second = gap;
    }
    return Math.exp((first - second) * 9);
  });
};

const shapes = {
  soil: random => layered(random, [[5, 5, 1], [11, 11, 0.7], [23, 23, 0.55], [47, 47, 0.4], [97, 97, 0.25]], size),
  sand: random => {
    const crust = cracked(random, 9);
    return layered(random, [[4, 4, 1], [9, 9, 0.6], [37, 37, 0.35], [89, 89, 0.3]], size).map((height, i) => height + crust[i] * 0.7);
  },
  snow: random => layered(random, [[4, 9, 1], [9, 21, 0.7], [19, 41, 0.45], [47, 71, 0.25], [97, 97, 0.12]], size),
};

const spread = values => {
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  const deviation = Math.sqrt(values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length);
  return values.map(value => (value - mean) / deviation);
};

const paint = kind => {
  const random = createRandom(1);
  const heights = spread(shapes[kind](random));
  const patches = spread(layered(random, [[5, 5, 1], [11, 11, 0.7], [23, 23, 0.5], [47, 47, 0.35], [89, 89, 0.25]], size));
  const slope = step => spread(heights.map((_, i) => heights[i + step & size * size - 1] - heights[i - step & size * size - 1]));
  const channels = [heights, slope(1), slope(size), patches];
  const pixels = new Uint8Array(size * size * 4).map((_, i) => MathUtils.clamp(channels[i & 3][i >> 2] * 40 + 128, 0, 255));
  return Object.assign(new DataTexture(pixels, size, size), { ...tiling, anisotropy: 4 });
};

const painted = {};

export const soilTexture = kind => painted[kind] ??= paint(kind);
