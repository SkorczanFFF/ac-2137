import { BufferAttribute, BufferGeometry, Mesh } from 'three';
import { crops } from '../config/ground.js';
import { groundOrder } from '../config/scene.js';
import { quality } from '../core/profile.js';
import { fieldDetail } from './detail.js';
import { depthInside } from './polygon.js';
import { surfaceMaterial } from './surface.js';
import { scorch } from './wildfire.js';

const headland = 12;

const drape = ({ position, normal }, { cells, cell, half }, points) => {
  const [left, top] = [0, 1].map(k => Math.floor((Math.min(...points.map(point => point[k])) + half) / cell));
  const [right, bottom] = [0, 1].map(k => Math.min(Math.ceil((Math.max(...points.map(point => point[k])) + half) / cell), cells));
  const wide = right - left + 1;
  const [positions, normals, depths, indices] = [[], [], [], []];
  for (let row = top; row <= bottom; row++) {
    for (let column = left; column <= right; column++) {
      const i = row * (cells + 1) + column;
      positions.push(position.getX(i), position.getY(i), position.getZ(i));
      normals.push(normal.getX(i), normal.getY(i), normal.getZ(i));
      depths.push(depthInside(points, position.getX(i), position.getZ(i)));
      if (row === top || column === left) continue;
      const c = depths.length - 1;
      const [a, b, d] = [c - wide - 1, c - 1, c - wide];
      for (const corners of [[a, b, d], [b, c, d]]) if (corners.some(corner => depths[corner] > 0)) indices.push(...corners);
    }
  }
  const geometry = new BufferGeometry().setIndex(indices);
  for (const [name, list, size] of [['position', positions, 3], ['normal', normals, 3], ['vertex_depth', depths, 1]]) geometry.setAttribute(name, new BufferAttribute(new Float32Array(list), size));
  return geometry;
};

const plainField = ({ ground, contrast, albedo }) => ({
  prepare: 'float broad = grain(at / 61.0);',
  celsius: `${ground.toFixed(1)} + ${contrast.toFixed(2)} * (warmth + broad * 2.0 + streak * 3.0 + track + fine * 0.5)`,
  albedo: `${albedo.land.toFixed(3)} * shade * (1.0 + broad * 0.3 + streak - track * 0.25 + fine * 0.1)`,
});

export const createField = (land, terrain, { crop, turn, points }, climate, streets, wildfire) => {
  const { prepare, uniforms, ...paint } = (quality.detail ? fieldDetail : plainField)(climate);
  const { burns, ...look } = crops[crop];
  const field = {
    ...paint,
    uniforms: { ...uniforms, turn: { value: turn }, ...Object.fromEntries(Object.entries(look).map(([name, value]) => [name, { value }])) },
    inputs: { depth: 'float' },
    prepare: `
      vec2 rows = vec2(at.x * cos(turn) - at.y * sin(turn), at.x * sin(turn) + at.y * cos(turn));
      if (depth < ${headland.toFixed(1)}) rows = vec2(depth, rows.x + rows.y);
      float blur = fwidth(rows.x);
      float streak = streaks * grain(rows / vec2(pass, 90.0)) * smoothstep(0.7, 0.3, blur / pass);
      float track = tracks > 0.0 ? cover(abs((fract(rows.x / tracks) - 0.5) * tracks) - 0.9, 0.25, blur) : 0.0;
      ${prepare}
    `,
    alpha: 'smoothstep(0.0, 1.5, depth + grain(at / 5.0))',
  };
  const shown = burns ? scorch(field, wildfire, climate) : field;
  return Object.assign(new Mesh(drape(land, terrain, points), surfaceMaterial(streets ? streets.trim(shown) : shown)), { renderOrder: groundOrder.field, ...burns && { dispose: wildfire.dispose } });
};
