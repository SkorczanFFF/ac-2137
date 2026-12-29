import { tactics } from '../config/tactics.js';
import { isNear } from '../world/hull.js';
import { grounded, isCliff, isDoomed, isHeaped, isOnSlab, isWater, lieOfLand } from '../world/terrain.js';
import { flatDistance } from './targets.js';

const { cell, leap, furthest, look, share } = tactics.detour;
const [straight, diagonal] = [5, 7];
const sides = [-1, 0, 1].flatMap(right => [-1, 0, 1].filter(down => right || down).map(down => ({ right, down, price: right && down ? diagonal : straight })));
const stride = 0.25;
const [open, high, rough, shut] = [1, 2, 3, 4];

const isShut = place => isWater(place.x, place.z) || isDoomed(place);

const between = (from, to, step) => {
  const steps = Math.ceil(flatDistance(from, to) / step);
  return Array.from({ length: steps }, (_, i) => (i + 1) / steps).map(part => ({ x: from.x + (to.x - from.x) * part, z: from.z + (to.z - from.z) * part }));
};

const isCut = (from, to) => between(from, to, cell).some(isShut);

// People whose straight way to a common goal is cut by water go round it, also over rubble. All follow one map of costs that grows from the goal.
// With no dry way they wait, so they set out by themselves as soon as one opens. The map grows a share of cells a frame, while somebody needs it.
export const createWayfinder = ({ cover, ice }, half) => {
  const line = Math.ceil(half * 2 / cell);
  const placeOf = i => ({ x: (i % line + 0.5) * cell - half, z: (Math.floor(i / line) + 0.5) * cell - half });
  const indexOf = ({ x, z }) => Math.floor((z + half) / cell) * line + Math.floor((x + half) / cell);
  const inside = (i, { right, down }) => i % line + right >= 0 && i % line + right < line && i + down * line >= 0 && i + down * line < line * line;
  const map = { goal: null, costs: null, land: null };
  const walls = new Map();
  let wanted = null;
  let growth = null;

  const isWall = (i, place) => {
    if (!walls.has(i)) walls.set(i, [...cover.nearby(place)].filter(thing => thing.solid && !thing.heap && !thing.isRolling && isNear(thing, place, 1)));
    return walls.get(i).some(({ solid }) => solid);
  };

  const kindOf = i => {
    const place = placeOf(i);
    if (isWall(i, place) || isShut(place)) return shut;
    return isHeaped(place.x, place.z) ? rough : isOnSlab(place) ? high : open;
  };

  // Rubble and the edge of a quay or a dam are looked at step by step, as people meet them.
  const isRough = (from, to) => between(from, to, stride).some((place, i, places) => isShut(place) || isCliff(places[i - 1] ?? from, place));
  const isBroken = (from, to, [kind, next]) => kind === next && kind !== rough ? isCliff(from, to) : isRough(from, to);

  const grow = function* (goal) {
    const costs = new Uint16Array(line * line);
    const kinds = new Uint8Array(line * line);
    const land = lieOfLand();
    const start = indexOf(goal);
    const rings = [[], [start]];
    let done = 0;
    costs[start] = 1;
    kinds[start] = kindOf(start);
    for (let cost = 1; cost < Math.min(rings.length, furthest * straight / cell); cost++) {
      for (const i of rings[cost] ?? []) {
        if (costs[i] < cost) continue;
        if (++done % share === 0) yield;
        for (const side of sides) {
          const next = i + side.down * line + side.right;
          const total = cost + side.price;
          if (!inside(i, side) || costs[next] && costs[next] <= total) continue;
          kinds[next] ||= kindOf(next);
          if (kinds[next] === shut || isBroken(placeOf(next), placeOf(i), [kinds[next], kinds[i]])) continue;
          costs[next] = total;
          (rings[total] ??= []).push(next);
        }
      }
    }
    Object.assign(map, { goal, costs, land });
  };

  const nextTo = i => sides.filter(side => inside(i, side)).map(({ right, down }) => i + down * line + right).filter(next => map.costs[next]).reduce((best, next) => map.costs[next] < map.costs[best] || !map.costs[best] ? next : best, i);

  const follow = (position, goal) => {
    if (flatDistance(position, goal) > furthest) return goal;
    wanted = goal;
    if (map.goal !== goal) return null;
    const own = indexOf(position);
    const ahead = Array.from({ length: leap }).reduce(cells => [...cells, nextTo(cells.at(-1))], [own]).slice(1);
    // Nobody cuts a corner over water: who cannot walk straight to a cell ahead first goes to the middle of their own.
    const next = ahead.findLast(i => !isRough(position, placeOf(i))) ?? (map.costs[own] ? own : ahead[0]);
    return map.costs[next] ? Object.assign(grounded(...Object.values(placeOf(next))), { left: map.costs[ahead[0]] * cell / straight }) : null;
  };

  return {
    lead(person, goal, dt) {
      person.look = (person.look ?? Math.random() * look) - dt;
      if (person.look > 0 && person.turnoff !== undefined) return person.turnoff;
      person.look = look;
      person.turnoff = ice || isShut(goal) || !isCut(person.position, goal) ? goal : follow(person.position, goal);
      return person.turnoff;
    },
    reaches(place, goal) {
      wanted = goal;
      return map.goal === goal && map.costs[nextTo(indexOf(place))] > 0;
    },
    update() {
      if (!growth && wanted && (map.goal !== wanted || map.land !== lieOfLand())) growth = grow(wanted);
      if (!growth?.next().done) return;
      growth = null;
      wanted = null;
    },
  };
};
