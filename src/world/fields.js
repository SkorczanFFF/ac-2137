import { Mesh } from 'three';
import { crops } from '../config/ground.js';
import { groundOrder } from '../config/scene.js';
import { quality } from '../core/profile.js';
import { fieldDetail } from './detail.js';
import { depthInside } from './polygon.js';
import { drape, geometryOf, surfaceMaterial } from './surface.js';
import { scorch } from './wildfire.js';

const headland = 12;

const fieldGeometry = ({ position, normal }, terrain, points) => {
  const [positions, normals, depths] = [[], [], []];
  const indices = drape(terrain, points, 0, i => {
    positions.push(position.getX(i), position.getY(i), position.getZ(i));
    normals.push(normal.getX(i), normal.getY(i), normal.getZ(i));
    depths.push(depthInside(points, position.getX(i), position.getZ(i)));
    return depths.at(-1) > 0;
  });
  return geometryOf({ position: [positions, 3], normal: [normals, 3], vertex_depth: [depths, 1] }, indices);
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
  return Object.assign(new Mesh(fieldGeometry(land, terrain, points), surfaceMaterial(streets ? streets.trim(shown) : shown)), { renderOrder: groundOrder.field, ...burns && { dispose: wildfire.dispose } });
};
