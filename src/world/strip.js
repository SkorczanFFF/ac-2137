import { geometryOf } from './surface.js';
import { heightAt } from './terrain.js';

const lift = 0.05;

export const createStrip = ({ samples, length, at }, edge, strips, marks = {}) => {
  const positions = [];
  const sides = [];
  const alongs = [];
  const indices = [];
  const row = strips * 2 + 1;
  samples.forEach((_, i) => {
    const along = i / (samples.length - 1) * length;
    for (let k = 0; k < row; k++) {
      const side = (k / strips - 1) * edge;
      const { x, z } = at(along, side);
      positions.push(x, heightAt(x, z) + lift, z);
      sides.push(side);
      alongs.push(along);
    }
    if (!i) return;
    const start = i * row;
    for (let k = 0; k < row - 1; k++) indices.push(start + k - row, start + k, start + k - row + 1, start + k, start + k + 1, start + k - row + 1);
  });
  const marked = Object.entries(marks).map(([name, rows]) => [`vertex_${name}`, [sides.map((_, i) => rows[Math.floor(i / row)]), 1]]);
  const geometry = geometryOf({ position: [positions, 3], vertex_side: [sides, 1], vertex_along: [alongs, 1], ...Object.fromEntries(marked) }, indices);
  geometry.computeVertexNormals();
  return geometry;
};
