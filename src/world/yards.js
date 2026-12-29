import { BufferAttribute, BufferGeometry, Mesh, ShapeUtils, Vector2 } from 'three';
import { groundOrder, yard as rules } from '../config/scene.js';
import { concrete } from './detail.js';
import { createArea } from './polygon.js';
import { surfaceMaterial } from './surface.js';
import { landAt } from './terrain.js';

const parts = { slab: 0, rim: 1, wall: 2 };
const sharpest = 0.05;

const shrink = (points, by) => points.map(([x, z], i) => {
  const [[ax, az], [bx, bz]] = [[points.at(i - 1), [x, z]], [[x, z], points[(i + 1) % points.length]]].map(([[fromX, fromZ], [toX, toZ]]) => {
    const length = Math.hypot(toX - fromX, toZ - fromZ) || 1;
    return [(fromZ - toZ) / length, (toX - fromX) / length];
  });
  const share = by / Math.max(1 + ax * bx + az * bz, sharpest);
  return [x + (ax + bx) * share, z + (az + bz) * share];
});

const build = (points, level) => {
  const outline = ShapeUtils.area(points.map(([x, y]) => ({ x, y }))) > 0 ? points : points.toReversed();
  const inner = shrink(outline, rules.rim);
  const [positions, normals, kinds] = [[], [], []];
  const add = (part, normal, corners) => corners.forEach(corner => { positions.push(...corner); normals.push(...normal); kinds.push(part); });
  const up = [0, 1, 0];
  const top = ([x, z]) => [x, level, z];
  const bottom = ([x, z]) => [x, level - rules.wall, z];
  for (const [a, b, c] of ShapeUtils.triangulateShape(inner.map(([x, z]) => new Vector2(x, z)), [])) add(parts.slab, up, [a, c, b].map(i => top(inner[i])));
  outline.forEach((a, i) => {
    const next = (i + 1) % outline.length;
    const b = outline[next];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    add(parts.rim, up, [a, inner[next], b, a, inner[i], inner[next]].map(top));
    add(parts.wall, [(b[1] - a[1]) / length, 0, (a[0] - b[0]) / length], [top(a), top(b), bottom(b), top(a), bottom(b), bottom(a)]);
  });
  const geometry = new BufferGeometry();
  for (const [name, list, size] of [['position', positions, 3], ['normal', normals, 3], ['vertex_part', kinds, 1]]) geometry.setAttribute(name, new BufferAttribute(new Float32Array(list), size));
  return geometry;
};

export const createYard = ({ turn, height, points }, climate, streets) => {
  const level = height ?? Math.max(...points.map(([x, z]) => landAt(x, z)), ...createArea(points).samples.map(({ x, z }) => landAt(x, z)));
  const { prepare, celsius, albedo } = concrete(climate, 'vec2(at.x * cos(turn) - at.y * sin(turn), at.x * sin(turn) + at.y * cos(turn))');
  const surface = {
    prepare,
    uniforms: { turn: { value: turn } },
    inputs: { part: 'float' },
    celsius: `${celsius} - ${climate.contrast.toFixed(2)} * 1.5 * min(part, 1.0)`,
    albedo: `mix(${albedo}, ${climate.albedo.road.toFixed(3)} * mix(1.8, 0.7, step(1.5, part)) * (1.0 + fine * 0.05), step(0.5, part))`,
    alpha: '1.0',
  };
  const mesh = new Mesh(build(points, level + rules.lift), surfaceMaterial(streets ? streets.trim(surface) : surface));
  mesh.material.depthWrite = true;
  mesh.renderOrder = groundOrder.yard;
  return mesh;
};
