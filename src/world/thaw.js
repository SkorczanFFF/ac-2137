import { Matrix4 } from 'three';
import { ice as rules } from '../config/ice.js';
import { moveInstance } from '../render/visibility.js';
import { bank, lazily } from './polygon.js';
import { isBroken, spanAt } from './terrain.js';

const step = 0.25;
const stride = 1;
const settled = -20;
const matrix = new Matrix4();

const luckOf = (column, row) => {
  const value = Math.sin(column * 127.1 + row * 311.7) * 43758.5453;
  return value - Math.floor(value);
};

const lineOf = points => {
  let length = 0;
  const legs = points.slice(1).map(([x, z], i) => {
    const [fromX, fromZ] = points[i];
    const size = Math.hypot(x - fromX, z - fromZ) || 1;
    const leg = { fromX, fromZ, alongX: (x - fromX) / size, alongZ: (z - fromZ) / size, size, start: length };
    length += size;
    return leg;
  });
  return (x, z) => {
    let best = null;
    let least = Infinity;
    for (const leg of legs) {
      const along = (x - leg.fromX) * leg.alongX + (z - leg.fromZ) * leg.alongZ;
      if (along < 0 && leg === legs[0] || along > leg.size && leg === legs.at(-1)) continue;
      const near = Math.min(Math.max(along, 0), leg.size);
      const gap = Math.hypot(x - leg.fromX - leg.alongX * near, z - leg.fromZ - leg.alongZ * near);
      if (gap >= least) continue;
      least = gap;
      best = { leg, gap, along: leg.start + near };
    }
    return best;
  };
};

const createFloes = size => (x, z) => {
  const [column, row] = [Math.floor(x / size), Math.floor(z / size)];
  let least = Infinity;
  let floe = null;
  for (let i = 0; i < 9; i++) {
    const [u, v] = [column + i % 3 - 1, row + Math.floor(i / 3) - 1];
    const [seedX, seedZ] = [(u + luckOf(u, v)) * size, (v + luckOf(v, u + 57)) * size];
    const gap = (seedX - x) ** 2 + (seedZ - z) ** 2;
    if (gap >= least) continue;
    least = gap;
    floe = { x: seedX, z: seedZ, luck: luckOf(u + 91, v) };
  }
  return floe;
};

const createBreak = ({ when, points, width, speed }, ice) => {
  const placeOn = lineOf(points);
  const floeAt = createFloes(Math.min(rules.floe, width / 2));
  const late = Math.min(rules.late, width / 2);
  const waterAt = lazily(ice.waterAt, bank);
  const dues = new Float32Array(ice.cells ** 2).fill(Infinity);
  let last = 0;
  for (let i = 0; i < dues.length; i++) {
    if (ice.data[i * 2] < 128) continue;
    const [x, z] = [ice.place(i % ice.cells), ice.place(Math.floor(i / ice.cells))];
    const place = placeOn(x, z);
    if (!place || place.gap > width / 2 || waterAt(x, z) <= -bank) continue;
    const { leg, along } = place;
    const floe = floeAt(x, z);
    dues[i] = Math.max(along + (floe.x - x) * leg.alongX + (floe.z - z) * leg.alongZ, 0) + floe.luck ** 2 * late;
    last = Math.max(last, dues[i]);
  }
  return { when, speed, width, placeOn, dues, last, front: 0, isRunning: false };
};

export const createThaw = (ice, { breaks = [] }, { obstacles, units, isDue }) => {
  const lines = breaks.map(item => createBreak(item, ice));
  const cuts = new Map();
  const sinking = new Set();
  let isWhole = true;
  let left = 0;

  const open = (at, radius) => {
    ice.open(at, radius);
    isWhole = false;
  };

  const advance = line => {
    line.front += line.speed * step;
    const { front, dues } = line;
    for (let i = 0; i < dues.length; i++) {
      const rest = dues[i] - front;
      if (rest > rules.cracks || rest < settled) continue;
      const k = i * 2;
      ice.data[k] = Math.min(ice.data[k], rest > 0 ? 255 : 0);
      ice.data[k + 1] = Math.max(ice.data[k + 1], rest > 0 ? (1 - rest / rules.cracks) * 190 : 255);
    }
    ice.texture.needsUpdate = true;
    isWhole = false;
    line.isRunning = front < line.last;
  };

  const plough = ship => {
    const { position: { x, z }, heading, size, cuts: width } = ship;
    const last = cuts.get(ship);
    if (last && Math.hypot(x - last.x, z - last.z) < stride) return;
    const isMoving = Boolean(last);
    cuts.set(ship, { x, z });
    if (!isMoving) return;
    const bow = size.z / 2;
    open({ x: x + Math.sin(heading) * bow, z: z + Math.cos(heading) * bow }, width / 2);
  };

  const isLost = ({ x, z, deck, hoist, rises, sunk, draft }) => !sunk && !deck && !hoist && !rises && !draft && isBroken(x, z);

  const lose = thing => {
    Object.assign(thing, { sunk: true, solid: false, fire: 0 });
    if (!thing.alive || !thing.sector) return [];
    Object.assign(thing, { alive: false, depth: 0 });
    sinking.add(thing);
    return [thing];
  };

  const lower = (thing, dt) => {
    const { sector, slot, box, depth } = thing;
    const drop = rules.sinking.speed * dt;
    thing.depth = depth + drop;
    matrix.fromArray(sector.matrices, slot * 16);
    matrix.elements[13] -= drop;
    moveInstance(thing, matrix);
    if (thing.depth > box.max.y + 1) sinking.delete(thing);
  };

  return {
    open,
    isDoomed: ({ x, z }) => lines.some(({ isRunning, placeOn, width, front }) => {
      if (!isRunning || ice.solidAt(x, z) <= 0 || ice.waterAt(x, z) <= 0) return false;
      const place = placeOn(x, z);
      return Boolean(place) && place.gap < width / 2 && place.along > front - rules.late;
    }),
    cutOff: (places, to, way = []) => isWhole ? [] : ice.cutOff(places, to, way, (x, z) => Boolean(spanAt(x, z))),
    update(dt) {
      for (const ship of units) if (ship.cuts && ship.alive) plough(ship);
      sinking.forEach(thing => lower(thing, dt));
      left -= dt;
      if (left > 0) return [];
      left += step;
      for (const line of lines) {
        line.isRunning ||= !line.front && isDue(line.when);
        if (line.isRunning) advance(line);
      }
      return obstacles.filter(isLost).flatMap(lose);
    },
  };
};
