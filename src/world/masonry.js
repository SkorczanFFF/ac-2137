import { Matrix4, Quaternion, Vector3 } from 'three';
import { rooms as rules } from '../config/destruction.js';
import { createRandom } from '../core/random.js';
import { quality } from '../core/profile.js';

const { wall, slab } = rules.inside;
const touch = 1;
const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const up = new Vector3(0, 1, 0);

const block = (at, extent, look, turn = new Quaternion()) => ({ matrix: new Matrix4().compose(new Vector3(...at), turn, new Vector3(...extent)), ...look });

const close = ({ box: { min, max } }, { box }, [x, z], look) => {
  const [from, to] = x ? [Math.max(min.z, box.min.z), Math.min(max.z, box.max.z)] : [Math.max(min.x, box.min.x), Math.min(max.x, box.max.x)];
  const edge = x ? (x > 0 ? max.x : min.x) : z > 0 ? max.z : min.z;
  const [y, height] = [(min.y + box.max.y) / 2, box.max.y - min.y];
  if (to <= from) return [];
  return [x ? block([edge, y, (from + to) / 2], [wall, height, to - from], look) : block([(from + to) / 2, y, edge], [to - from, height, wall], look)];
};

const furnish = ({ plan, gone, born, bodies }, room, i) => {
  const { albedo = rules.inside.albedo } = plan.look;
  const random = createRandom(i * 7919);
  const roomBeside = (x, y, z) => {
    const j = plan.beside(room, x, y, z);
    return j >= 0 && plan.rooms[j].weight && !gone[j] ? plan.rooms[j] : null;
  };
  const { box, storey, part } = room;
  const middle = box.getCenter(new Vector3());
  const size = box.getSize(new Vector3());
  const look = { born: born[i], warmth: rules.inside.warmth * (0.7 + random() * 0.3), glow: rules.inside.glow * (0.3 + random() * 0.7), albedo: albedo * (roomBeside(0, 1, 0) ? rules.inside.shade : 1) };
  const blocks = sides.flatMap(([x, z]) => {
    const other = roomBeside(x, 0, z);
    const isClose = other?.box.distanceToPoint(new Vector3(x > 0 ? box.max.x : x ? box.min.x : middle.x, middle.y, z > 0 ? box.max.z : z ? box.min.z : middle.z)) < touch;
    return isClose && !other.isAttic ? close(room, other, [x, z], look) : [];
  });
  if (storey ? !roomBeside(0, -1, 0) : !bodies[part].storeys) return blocks;

  blocks.push(block([middle.x, box.min.y, middle.z], [size.x, slab, size.z], { ...look, albedo: look.albedo * rules.inside.floor }));
  for (let k = 0; k < quality.crumbs; k++) {
    const extent = [0.5 + random() * 1.6, 0.3 + random() * 0.7, 0.5 + random() * 1.2];
    blocks.push(block([middle.x + (random() - 0.5) * size.x * 0.8, box.min.y + 0.4, middle.z + (random() - 0.5) * size.z * 0.8], extent, look, new Quaternion().setFromAxisAngle(up, random() * 3)));
  }
  return blocks;
};

const cover = ({ min, max }, y, look) => block([(min.x + max.x) / 2, y, (min.z + max.z) / 2], [max.x - min.x, slab, max.z - min.z], look);

export const bare = { warmth: rules.inside.warmth / 2, glow: 0, albedo: rules.inside.albedo };

export const cap = ({ rooms }, { index }, storey, look) => rooms.filter(room => room.part === index && room.storey === storey && room.weight).map(({ box, part }) => ({ ...cover(box, box.min.y, look), storey, part }));

export const lay = ruin => {
  const { plan, gone, bodies } = ruin;
  const isAtticOpen = plan.rooms.some(({ isAttic }, i) => isAttic && gone[i]);
  return plan.rooms.flatMap((room, i) => {
    const { box, storey, weight, part } = room;
    const { storeys } = bodies[part];
    if (gone[i] && weight) return furnish(ruin, room, i).map(piece => ({ ...piece, storey, part }));
    if (room.isAttic && weight) return isAtticOpen && storey === plan.rooms[room.together[0]].storey ? [{ ...cover(box, box.min.y, { ...bare, born: -Infinity }), storey, part }] : [];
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
