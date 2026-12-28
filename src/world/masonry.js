import { Matrix4, Quaternion, Vector3 } from 'three';
import { frames, rooms as rules } from '../config/destruction.js';
import { createRandom } from '../core/random.js';
import { quality } from '../core/profile.js';

const { wall, slab, post, shaft } = rules.inside;
const touch = 1;
const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const up = new Vector3(0, 1, 0);

const block = (at, extent, look, turn = new Quaternion()) => ({ matrix: new Matrix4().compose(new Vector3(...at), turn, new Vector3(...extent)), ...look });

const furnish = ({ plan, gone, born, bodies, building: { frame } }, room, i) => {
  const { posts = frames[frame].posts, walls = '', albedo = rules.inside.albedo } = plan.look;
  const hasShaft = plan.hasCore ? room.isCore : frames[frame].shaft;
  const random = createRandom(i * 7919);
  const stands = j => plan.rooms[j]?.weight > 0 && !gone[j];
  const { box: { min, max }, storey, part } = room;
  const hasFallen = storey >= bodies[part].storeys;
  const middle = room.box.getCenter(new Vector3());
  const size = room.box.getSize(new Vector3());
  const look = { born: born[i], warmth: rules.inside.warmth * (0.7 + random() * 0.3), glow: rules.inside.glow * (0.3 + random() * 0.7), albedo: albedo * (stands(plan.beside(room, 0, 1, 0)) ? rules.inside.shade : 1) };
  const near = sides.filter(([x, z]) => {
    const j = plan.beside(room, x, 0, z);
    return stands(j) && plan.rooms[j].box.distanceToPoint(new Vector3(x > 0 ? max.x : x ? min.x : middle.x, middle.y, z > 0 ? max.z : z ? min.z : middle.z)) < touch;
  });
  const blocks = near.map(([x, z]) => {
    const other = plan.rooms[plan.beside(room, x, 0, z)].box;
    const height = Math.min(size.y, other.max.y - other.min.y);
    const [from, to] = x ? [Math.max(min.z, other.min.z), Math.min(max.z, other.max.z)] : [Math.max(min.x, other.min.x), Math.min(max.x, other.max.x)];
    const along = (from + to) / 2;
    const breadth = Math.max(to - from, 0);
    return x
      ? block([x > 0 ? max.x : min.x, min.y + height / 2, along], [wall, height, breadth], look)
      : block([along, min.y + height / 2, z > 0 ? max.z : min.z], [breadth, height, wall], look);
  });

  const isHeld = !storey || stands(plan.beside(room, 0, -1, 0));
  if (!isHeld && (hasFallen || !near.length)) return blocks;
  if (!hasFallen) for (const [x, z] of sides) {
    if (!(x ? walls === 'x' : walls === 'z') || near.some(side => side[0] === x && side[1] === z)) continue;
    blocks.push(block([middle.x + x * size.x / 2, middle.y, middle.z + z * size.z / 2], [x ? wall : size.x, size.y, z ? wall : size.z], look));
  }

  if (isHeld) blocks.push(block([middle.x, min.y, middle.z], [size.x, slab, size.z], { ...look, albedo: look.albedo * rules.inside.floor }));
  else {
    const [x, z] = near[Math.floor(random() * near.length)];
    const share = 0.35 + random() * 0.35;
    const sag = new Quaternion().setFromAxisAngle(new Vector3(z, 0, -x), random() * rules.inside.sag);
    blocks.push(block([middle.x + x * size.x * (1 - share) / 2, min.y - 0.2, middle.z + z * size.z * (1 - share) / 2], [size.x * (x ? share : 1), slab, size.z * (z ? share : 1)], { ...look, albedo: look.albedo * rules.inside.floor }, sag));
  }

  const heart = plan.parts[part].middle;
  const outward = [middle.x - heart.x, middle.z - heart.z].map(value => Math.sign(value) || 1);
  if (posts) blocks.push(block([middle.x + outward[0] * (size.x / 2 - post), middle.y, middle.z + outward[1] * (size.z / 2 - post)], [post, size.y, post], look));
  if (hasShaft) blocks.push(block(plan.hasCore ? middle.toArray() : [middle.x - outward[0] * (size.x - shaft) / 2, middle.y, middle.z - outward[1] * (size.z - shaft) / 2], [shaft, size.y, shaft], look));
  if (isHeld) {
    for (let k = 0; k < quality.crumbs; k++) {
      const extent = [0.5 + random() * 1.6, 0.3 + random() * 0.7, 0.5 + random() * 1.2];
      blocks.push(block([middle.x + (random() - 0.5) * size.x * 0.8, min.y + 0.4, middle.z + (random() - 0.5) * size.z * 0.8], extent, look, new Quaternion().setFromAxisAngle(up, random() * 3)));
    }
  }
  return blocks;
};

const cover = ({ min, max }, y, look) => block([(min.x + max.x) / 2, y, (min.z + max.z) / 2], [max.x - min.x, slab, max.z - min.z], look);

export const bare = { warmth: rules.inside.warmth / 2, glow: 0, albedo: rules.inside.albedo };

export const cap = ({ rooms }, { index }, storey, look) => rooms.filter(room => room.part === index && room.storey === storey && room.weight).map(({ box, part }) => ({ ...cover(box, box.min.y, look), storey, part }));

export const lay = ruin => {
  const { plan, gone, bodies } = ruin;
  return plan.rooms.flatMap((room, i) => {
    const { box, storey, weight, part } = room;
    const { storeys } = bodies[part];
    if (storey >= storeys) return [];
    if (gone[i] && weight) return furnish(ruin, room, i).map(piece => ({ ...piece, storey, part }));
    const isRoofless = storey === storeys - 1 && storeys < plan.parts[part].storeys && weight && !gone[i] && !plan.rooms[plan.beside(room, 0, 1, 0)].weight;
    return isRoofless ? [{ ...cover(box, box.max.y, { ...bare, born: -Infinity }), storey, part }] : [];
  });
};

export const pile = ({ min, max }, count, size, lookOf) => Array.from({ length: count }, (_, k) => {
  const angle = k * 2.4;
  const distance = Math.sqrt(k / count);
  const at = [
    (min.x + max.x + Math.cos(angle) * distance * (max.x - min.x)) / 2,
    min.y + (1 - distance) * (max.y - min.y),
    (min.z + max.z + Math.sin(angle) * distance * (max.z - min.z)) / 2,
  ];
  const extent = [1.5 + Math.random() * 3, 0.3 + Math.random() * 0.9, 1 + Math.random() * 2.5].map(length => length * size);
  return block(at, extent, lookOf(), new Quaternion().setFromAxisAngle(new Vector3().randomDirection(), 0.5 + Math.random() * 0.6));
});
