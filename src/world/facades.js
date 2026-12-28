import { BufferAttribute, Vector3 } from 'three';
import { rooms } from '../config/destruction.js';
import { windows as rules } from '../config/scene.js';

const steepest = 0.3;
const slack = 0.4;
const { storey } = rooms;
const leastFilled = 0.3;
const corners = [0, 1, 2].map(() => new Vector3());
const edge = new Vector3();
const normal = new Vector3();

const wallOf = (walls, [a, b, c]) => {
  const area = normal.subVectors(b, a).cross(edge.subVectors(c, a)).length() / 2;
  if (!area || Math.abs(normal.normalize().y) > steepest) return null;
  const { x, z } = normal.setY(0).normalize();
  const key = [x * 8, z * 8, normal.dot(a) * 4].map(Math.round).join();
  if (!walls.has(key)) walls.set(key, { id: walls.size, x: -z, z: x, area: 0, left: Infinity, right: -Infinity, base: Infinity, top: -Infinity });
  const wall = walls.get(key);
  wall.area += area;
  for (const corner of [a, b, c]) {
    const across = corner.x * wall.x + corner.z * wall.z;
    Object.assign(wall, { left: Math.min(wall.left, across), right: Math.max(wall.right, across), base: Math.min(wall.base, corner.y), top: Math.max(wall.top, corner.y) });
  }
  return wall;
};

const bayOf = (wall, { x, y, z }) => {
  if (!wall || wall.area < (wall.right - wall.left) * (wall.top - wall.base) * leastFilled) return [0, 0, 0, 0];
  const { id, left, right, base, top } = wall;
  const columns = Math.max(Math.floor((right - left - slack) / rules.gap), 0);
  const across = (x * wall.x + z * wall.z - (left + right) / 2) / rules.gap + columns / 2;
  return [across, (y - base) / storey, id * rules.widest + columns, Math.floor((top - base + slack) / storey)];
};

export const withFacades = geometry => {
  const { index, attributes } = geometry;
  const walls = new Map();
  const owners = Array.from({ length: index.count / 3 }, (_, i) => wallOf(walls, corners.map((corner, k) => corner.fromBufferAttribute(attributes.position, index.getX(i * 3 + k)))));
  const places = new Map();
  const picked = [];
  const bays = [];
  geometry.setIndex(Array.from({ length: index.count }, (_, i) => {
    const wall = owners[Math.floor(i / 3)];
    const vertex = index.getX(i);
    const key = `${vertex} ${wall?.id}`;
    if (!places.has(key)) {
      places.set(key, picked.push(vertex) - 1);
      bays.push(...bayOf(wall, corners[0].fromBufferAttribute(attributes.position, vertex)));
    }
    return places.get(key);
  }));
  for (const [name, values] of Object.entries(attributes)) {
    const { itemSize } = values;
    geometry.setAttribute(name, new BufferAttribute(new Float32Array(picked.length * itemSize).map((_, i) => values.getComponent(picked[Math.floor(i / itemSize)], i % itemSize)), itemSize));
  }
  return geometry.setAttribute('bay', new BufferAttribute(new Float32Array(bays), 4));
};
