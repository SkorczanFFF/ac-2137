import { Box3, Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { rooms as rules, rubble } from '../config/destruction.js';
import { createRandom } from '../core/random.js';
import { quality } from '../core/profile.js';
import { blacken } from './debris.js';
import { sides } from './loads.js';

const { wall, slab } = rules.inside;
const touch = 1;
const up = new Vector3(0, 1, 0);

const lying = new Matrix4().makeRotationZ(Math.PI / 2);

const block = (at, extent, look, turn = new Quaternion()) => ({ matrix: new Matrix4().compose(new Vector3(...at), turn, new Vector3(...extent)), ...look });

const put = (at, extent, look, turns) => {
  const piece = block(at, extent, look, new Quaternion().setFromEuler(new Euler(...turns, 'YZX')));
  if (look.round === 'along') piece.matrix.multiply(lying);
  return piece;
};

const close = ({ box: { min, max } }, { box }, [x, z], look) => {
  const [from, to] = x ? [Math.max(min.z, box.min.z), Math.min(max.z, box.max.z)] : [Math.max(min.x, box.min.x), Math.min(max.x, box.max.x)];
  const edge = x ? (x > 0 ? max.x : min.x) : z > 0 ? max.z : min.z;
  const [y, height] = [(min.y + box.max.y) / 2, box.max.y - min.y];
  if (to <= from) return [];
  return [x ? block([edge, y, (from + to) / 2], [wall, height, to - from], look) : block([(from + to) / 2, y, edge], [to - from, height, wall], look)];
};

const cover = ({ min, max }, y, look) => block([(min.x + max.x) / 2, y, (min.z + max.z) / 2], [max.x - min.x, slab, max.z - min.z], look);

const standingBeside = ({ plan, gone }, room) => (x, y, z) => {
  const j = plan.beside(room, x, y, z);
  return j >= 0 && plan.rooms[j].weight && !gone[j] ? plan.rooms[j] : null;
};

const divide = (ruin, room, look, isJoined = () => false) => {
  const { box } = room;
  const middle = box.getCenter(new Vector3());
  return sides.flatMap(([x, z]) => {
    const other = standingBeside(ruin, room)(x, 0, z);
    const isClose = other?.box.distanceToPoint(new Vector3(x > 0 ? box.max.x : x ? box.min.x : middle.x, middle.y, z > 0 ? box.max.z : z ? box.min.z : middle.z)) < touch;
    return isClose && !other.isAttic && !isJoined(other) ? close(room, other, [x, z], look) : [];
  });
};

const litter = ({ box }, floor, look, random) => {
  const middle = box.getCenter(new Vector3());
  const size = box.getSize(new Vector3());
  return Array.from({ length: quality.crumbs }, () => {
    const extent = [0.5 + random() * 1.6, 0.3 + random() * 0.7, 0.5 + random() * 1.2];
    return block([middle.x + (random() - 0.5) * size.x * 0.8, floor, middle.z + (random() - 0.5) * size.z * 0.8], extent, look, new Quaternion().setFromAxisAngle(up, random() * 3));
  });
};

const furnish = (ruin, room, i) => {
  const { plan, born, bodies } = ruin;
  const { box, storey, part } = room;
  const { albedo = rules.inside.albedo } = plan.look;
  const random = createRandom(i * 7919);
  const roomBeside = standingBeside(ruin, room);
  const look = { born: born[i], warmth: rules.inside.warmth * (0.7 + random() * 0.3), glow: rules.inside.glow * (0.3 + random() * 0.7), albedo: albedo * (roomBeside(0, 1, 0) ? rules.inside.shade : 1) };
  const walls = divide(ruin, room, look);
  if (storey ? !roomBeside(0, -1, 0) : !bodies[part].storeys) return walls;
  return [...walls, cover(box, box.min.y, { ...look, albedo: look.albedo * rules.inside.floor }), ...litter(room, box.min.y + 0.4, look, random)];
};

const burntIn = ({ burnt }, i) => Math.min(burnt[i] / rubble.fire, 1);

const shadeOver = ({ plan, gone }, i) => {
  const isRoofed = plan.rooms.some(({ column, row, weight }, j) => j >= i && weight && !gone[j] && column === plan.rooms[i].column && row === plan.rooms[i].row);
  return isRoofed ? rules.inside.shade : 1;
};

const floorOf = ({ box, storey }) => box.min.y + (storey ? slab / 2 : rules.inside.raised);

const floorBox = (plan, room) => {
  const box = room.box.clone();
  for (const [x, z] of sides) {
    if (plan.rooms[plan.beside(room, x, 0, z)]?.weight) continue;
    const [axis, side] = x ? ['x', x] : ['z', z];
    box[side > 0 ? 'max' : 'min'][axis] -= side * rules.inside.margin;
  }
  return box;
};

const openUp = (ruin, room, i, isBroken) => {
  const { plan, gone, born } = ruin;
  const { storey, space, foot } = room;
  const { albedo = rules.inside.albedo } = plan.look;
  const random = createRandom(i * 7919);
  const fallen = foot === i ? plan.rooms.flatMap((other, j) => other.foot === i && gone[j] ? [born[j]] : []) : [];
  const look = { born: Math.max(...fallen, -Infinity), warmth: rules.inside.warmth * 0.7, glow: rules.inside.glow * (0.3 + random() * 0.7), albedo: albedo * shadeOver(ruin, i) };
  const walls = divide(ruin, room, look, other => other.space === space || isBroken[other.space] && other.space < space);
  if (foot !== i || storey && !standingBeside(ruin, room)(0, -1, 0)) return walls;
  const floor = floorOf(room);
  return [...walls, ...plan.spaces[space].floor ? [cover(floorBox(plan, room), floor - slab / 2, { ...look, albedo: look.albedo * rules.inside.floor })] : [], ...fallen.length ? litter(room, floor + 0.2, look, random) : []];
};

const copiesOf = ({ at: [x, y, z], times: [columns, rows] = [1, 1], step: [aside, along] = [0, 0] }) => Array.from({ length: columns * rows }, (_, k) => [
  x + (k % columns - (columns - 1) / 2) * aside, y, z + (Math.floor(k / columns) - (rows - 1) / 2) * along,
]);

const bearerOf = ({ rooms, across, deep }, i) => {
  const { foot } = rooms[i];
  if (i === foot) return i;
  const under = i - across * deep;
  return rooms[under].isAttic ? bearerOf({ rooms, across, deep }, under) : under;
};

const equip = (ruin, { things }, space) => {
  const { plan, gone, born, bodies } = ruin;
  return things.filter(({ fine }) => !fine || quality.detail).flatMap((thing, n) => copiesOf(thing).flatMap(([x, y, z], k) => {
    const { size: [width, height, depth], turn = 0, tilt = 0, round, warmth = bare.warmth, albedo = rules.inside.thing } = thing;
    const i = plan.cellAt(x, y, z);
    const { storey, part, foot, space: own } = plan.rooms[i];
    if (own !== space || storey >= bodies[part].storeys || !plan.rooms[foot].weight) return [];
    const bearer = bearerOf(plan, i);
    const floor = floorOf(plan.rooms[foot]);
    const look = { storey, part, round, isThing: true, born: born[bearer], warmth, glow: 0, albedo: blacken(albedo * shadeOver(ruin, i), burntIn(ruin, bearer)) };
    if (!gone[bearer]) return put([x, Math.max(y, floor) + height / 2, z], [width, height, depth], look, [0, turn, tilt]);
    const random = createRandom((n * 97 + k) * 7919);
    const tall = i === foot ? height * (0.2 + random() * 0.3) : height;
    const askew = [random() - 0.5, random() - 0.5, random() - 0.5].map(share => share * 0.5);
    return put([x, floor + tall / 2 + random() * 0.3, z], [width, tall, depth], { ...look, glow: rules.inside.glow * random() }, [askew[0], turn + askew[1], askew[2]]);
  }));
};

export const bare = { warmth: rules.inside.warmth / 2, glow: 0, albedo: rules.inside.albedo };

export const cap = ({ rooms }, { index }, storey, look) => rooms.filter(room => room.part === index && room.storey === storey && room.weight).map(({ box, part }) => ({ ...cover(box, box.min.y, look), storey, part }));

export const shear = ({ plan }, loose, look) => loose.flatMap(i => {
  const room = plan.rooms[i];
  const { box: { min, max }, storey, part, space, foot } = room;
  const walls = sides.flatMap(([x, z]) => {
    const j = plan.beside(room, x, 0, z);
    if (!plan.rooms[j]?.weight || loose.includes(j) || space !== undefined && plan.rooms[j].space === space) return [];
    return close(room, { box: new Box3(min, max) }, [x, z], look);
  });
  return [...walls, ...space === undefined || foot === i ? [cover(room.box, min.y, look)] : []].map(piece => ({ ...piece, storey, part }));
});

export const lay = ruin => {
  const { plan, gone, bodies } = ruin;
  const isBroken = plan.spaces.map((_, space) => plan.rooms.some((room, i) => room.space === space && gone[i]));
  const isAtticOpen = plan.rooms.some(({ isAttic }, i) => isAttic && gone[i]);
  const things = plan.spaces.flatMap((inside, space) => isBroken[space] ? equip(ruin, inside, space) : []);
  const masonry = plan.rooms.flatMap((room, i) => {
    const { box, storey, weight, part, space } = room;
    const { storeys } = bodies[part];
    const own = pieces => pieces.map(piece => ({ ...piece, albedo: blacken(piece.albedo, burntIn(ruin, i)), storey, part }));
    if (space !== undefined) return isBroken[space] && weight && storey < storeys ? own(openUp(ruin, room, i, isBroken)) : [];
    if (gone[i] && weight) return own(furnish(ruin, room, i));
    if (room.isAttic && weight) return isAtticOpen && storey === plan.rooms[room.together[0]].storey ? own([cover(box, box.min.y, { ...bare, born: -Infinity })]) : [];
    const isRoofless = storey === storeys - 1 && storeys < plan.parts[part].storeys && weight && !gone[i] && !plan.rooms[plan.beside(room, 0, 1, 0)].weight;
    return isRoofless ? own([cover(box, box.max.y, { ...bare, born: -Infinity })]) : [];
  });
  return masonry.concat(things);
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
