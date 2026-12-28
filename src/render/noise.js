import { LinearFilter, LinearMipmapLinearFilter, MathUtils, RepeatWrapping } from 'three';

const { lerp } = MathUtils;
const soften = value => value * value * (3 - 2 * value);

export const tiling = { wrapS: RepeatWrapping, wrapT: RepeatWrapping, magFilter: LinearFilter, minFilter: LinearMipmapLinearFilter, generateMipmaps: true, needsUpdate: true };

export const layered = (random, octaves, size) => {
  const heights = new Float32Array(size * size);
  for (const [across, along, weight] of octaves) {
    const values = new Float32Array(across * along).map(random);
    for (let y = 0; y < size; y++) {
      const v = y / size * along;
      const row = Math.floor(v);
      const fy = soften(v - row);
      const [low, high] = [row * across, (row + 1) % along * across];
      for (let x = 0; x < size; x++) {
        const u = x / size * across;
        const column = Math.floor(u);
        const next = (column + 1) % across;
        const fx = soften(u - column);
        heights[y * size + x] += weight * lerp(lerp(values[low + column], values[low + next], fx), lerp(values[high + column], values[high + next], fx), fy);
      }
    }
  }
  return heights;
};
