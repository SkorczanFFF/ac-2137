import { frames, loads as rules, rubble } from '../config/destruction.js';

export const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]];

const sum = (items, value) => items.reduce((total, item) => total + value(item), 0);
const middleOf = ({ min, max }) => [(min.x + max.x) / 2, (min.z + max.z) / 2];

const burdens = ({ rooms, across, deep }, shareOf) => {
  const list = [];
  let [load, x, z] = [0, 0, 0];
  for (let i = rooms.length - 1; i >= 0; i--) {
    const { weight, box, storey } = rooms[i];
    const burden = weight * shareOf(rooms[i], i);
    const [roomX, roomZ] = middleOf(box);
    load += burden;
    x += burden * roomX;
    z += burden * roomZ;
    if (i % (across * deep) === 0) list[storey] = { load, x: x / load, z: z / load };
  }
  return list;
};

const supportsOf = ({ rooms, across, deep }, core, storey, shareOf) => {
  const start = storey * across * deep;
  return rooms.slice(start, start + across * deep).flatMap(({ weight, isCore, box }, k) => {
    const share = weight && shareOf(start + k);
    if (!share) return [];
    const [x, z] = middleOf(box);
    const [halfX, halfZ] = [(box.max.x - box.min.x) / 2, (box.max.z - box.min.z) / 2];
    return [{ i: start + k, x, z, halfX, halfZ, area: halfX * halfZ * 4 * share * (isCore ? core : 1) }];
  });
};

const press = (supports, { load, x, z }) => {
  const area = sum(supports, support => support.area);
  const [midX, midZ] = [sum(supports, support => support.area * support.x) / area, sum(supports, support => support.area * support.z) / area];
  const [xx, zz, xz] = [
    sum(supports, support => support.area * ((support.x - midX) ** 2 + support.halfX ** 2 / 3)),
    sum(supports, support => support.area * ((support.z - midZ) ** 2 + support.halfZ ** 2 / 3)),
    sum(supports, support => support.area * (support.x - midX) * (support.z - midZ)),
  ];
  const [offX, offZ] = [x - midX, z - midZ];
  const share = xx * zz - xz * xz;
  const [leanX, leanZ] = [(zz * offX - xz * offZ) / share, (xx * offZ - xz * offX) / share];
  return supports.map(support => load * (1 / area + leanX * (support.x - midX) + leanZ * (support.z - midZ)));
};

export const measureStrengths = (plan, frame) => {
  const strengths = new Float32Array(plan.rooms.length);
  for (const { index, storeys } of plan.parts) {
    const isOwn = ({ part }) => Number(part === index);
    const levels = burdens(plan, isOwn).slice(0, storeys).map((burden, storey) => {
      const supports = supportsOf(plan, frames[frame].core, storey, i => isOwn(plan.rooms[i]));
      return { supports, stresses: press(supports, burden), mean: burden.load / sum(supports, ({ area }) => area) };
    });
    const peak = Math.max(...levels.map(({ mean }) => mean));
    for (const { supports, stresses, mean } of levels) supports.forEach(({ i }, k) => { strengths[i] = (1 - rules.taper) * Math.max(stresses[k], mean / 2) + rules.taper * peak; });
  }
  return strengths;
};

const reachOf = (supports, [x, z]) => Math.max(...supports.map(support => support.x * x + support.z * z + support.halfX * Math.abs(x) + support.halfZ * Math.abs(z)));

const woundOf = ({ rooms }, { index, middle }, gone, storey) => rooms.reduce(([x, z], room, i) => {
  if (!gone[i] || room.part !== index || room.storey < storey || room.storey > storey + rules.near) return [x, z];
  const [roomX, roomZ] = middleOf(room.box);
  return [x + room.weight * (roomX - middle.x), z + room.weight * (roomZ - middle.z)];
}, [0, 0]);

const judge = (supports, burden, [woundX, woundZ], isWeak) => {
  const crushed = [];
  let standing = supports;
  while (standing.length) {
    const [tilt] = sides.map(side => ({ side, edge: reachOf(standing, side) }))
      .filter(({ side: [x, z], edge }) => edge - burden.x * x - burden.z * z < rules.edge)
      .sort(({ side: a }, { side: b }) => (b[0] - a[0]) * woundX + (b[1] - a[1]) * woundZ);
    if (tilt) return { falls: true, ...tilt, crushed };
    const stresses = press(standing, burden);
    const weak = standing.filter(({ i }, k) => isWeak(i, stresses[k]));
    if (!weak.length) return { crushed };
    crushed.push(...weak.map(({ i }) => i));
    standing = weak.length < standing.length ? standing.filter(support => !weak.includes(support)) : [];
  }
  return { falls: true, crushed };
};

export const adriftIn = ({ plan, gone, bodies, building: { frame } }) => {
  const { rooms, storeys, across, deep } = plan;
  const { hangs = 0 } = frames[frame];
  const held = new Uint8Array(rooms.length);
  const isThere = ({ weight, part, storey }, i) => weight && !gone[i] && storey < bodies[part].storeys;
  const isHeldBy = i => ([x, z]) => held[plan.beside(rooms[i], x, 0, z)];
  const isBridge = i => [0, 2].some(k => sides.slice(k, k + 2).every(isHeldBy(i)));
  const hold = (list, isHeld) => list.filter(isHeld).forEach(i => { held[i] = 1; });
  for (let storey = 0; storey < storeys; storey++) {
    const level = Array.from({ length: across * deep }, (_, k) => storey * across * deep + k).filter(i => isThere(rooms[i], i));
    const under = i => i - across * deep;
    hold(level, i => !storey || held[under(i)]);
    for (let turn = 0; turn < across; turn++) hold(level, i => storey && !rooms[under(i)].weight && sides.some(isHeldBy(i)));
    hold(level, isBridge);
    for (let turn = 0; turn < hangs; turn++) hold(level, i => sides.some(isHeldBy(i)));
  }
  const isAdrift = i => isThere(rooms[i], i) && !held[i];
  return rooms.flatMap(({ together }, i) => isThere(rooms[i], i) && together.some(isAdrift) ? [i] : []);
};

export const assess = ({ plan, strengths, gone, crushed, building: { frame, reserve = frames[frame].reserve }, tired, burnt }, { part, storeys }) => {
  const { rest, core, burns = 0 } = frames[frame];
  const isOwn = room => room.part === part.index;
  const walls = plan.rooms.flatMap((room, i) => isOwn(room) && !room.isAttic ? [{ weight: room.weight, isWhole: !gone[i] }] : []);
  const whole = sum(walls, ({ weight, isWhole }) => weight * isWhole) / sum(walls, ({ weight }) => weight);
  const most = reserve * whole * (1 - tired * rules.fire.weakens);
  const strengthOf = i => strengths[i] * most * (burnt[i] < rubble.fire ? 1 : 1 - burns);
  const layer = plan.across * plan.deep;
  const isFallen = i => gone[i] && !plan.rooms.some(({ weight, storey }, j) => j > i && (j - i) % layer === 0 && weight && !gone[j] && storey < storeys);
  const carried = burdens(plan, (room, i) => !isOwn(room) || room.storey >= storeys || isFallen(i) ? 0 : gone[i] ? rules.open : 1);
  for (let storey = 0; storey < storeys; storey++) {
    if (!carried[storey].load) return null;
    const supports = supportsOf(plan, core, storey, i => !isOwn(plan.rooms[i]) || crushed[i] || isFallen(i) ? 0 : gone[i] ? rest : 1);
    const verdict = judge(supports, carried[storey], woundOf(plan, part, gone, storey), (i, stress) => !plan.rooms[i].isAttic && stress > strengthOf(i));
    if (verdict.falls || verdict.crushed.length) return { storey, ...verdict };
  }
  return null;
};
