import { Vector3 } from 'three';
import { tactics } from '../config/tactics.js';
import { groupBy } from '../core/group.js';
import { intoHull, isNear, outOfHull } from './hull.js';
import { heightAt, isCliff, isDrop, isWater } from './terrain.js';

const cellSize = 16;
const cornerRadius = 3;
const standoff = 0.6;
const farSide = 0.2;
const cellKey = (column, row) => column + ':' + row;
const cellOf = value => Math.floor(value / cellSize);

const behindHull = (cover, dx, dz, side) => {
  const { x, z, hull } = cover;
  const [away, aside] = [[dx, dz], [-dz * side, dx * side]].map(([u, v]) => intoHull(cover, { x: x + u, z: z + v }));
  return outOfHull(cover, [hull.x, hull.z].map((edge, k) => Math.sign(aside[k] + away[k] * farSide / edge) * edge + aside[k] * standoff));
};

const standBehind = (cover, dx, dz, position) => {
  const { x, z, radius, hull, low } = cover;
  const side = Math.sign((position.x - x) * -dz + (position.z - z) * dx) || 1;
  if (hull) return behindHull(cover, dx, dz, side);
  const reach = radius + standoff;
  if (low || radius < cornerRadius) return { x: x + dx * reach, z: z + dz * reach };
  return { x: x - dz * side * reach, z: z + dx * side * reach };
};

export const createCover = covers => {
  const grid = groupBy(covers, ({ x, z }) => cellKey(cellOf(x), cellOf(z)));
  const movers = [];
  let widest = covers.reduce((most, { radius, hull, cover = 1 }) => Math.max(most, hull ? Math.hypot(hull.x, hull.z) : 0, radius * Math.max(cover, 1)), 0);

  const nearby = function* ({ x, z }, reach = widest) {
    for (let column = cellOf(x - reach); column <= cellOf(x + reach); column++) {
      for (let row = cellOf(z - reach); row <= cellOf(z + reach); row++) yield* grid.get(cellKey(column, row)) ?? [];
    }
    for (const mover of movers) if (Math.hypot(mover.x - x, mover.z - z) < reach + mover.radius) yield mover;
  };

  const isFree = (x, z, cover) => {
    for (const other of nearby({ x, z })) {
      if (other === cover) continue;
      if (other.solid && isNear(other, { x, z })) return false;
      const { user } = other;
      if (user?.alive && user.cover === other && Math.hypot(user.goal.x - x, user.goal.z - z) < tactics.personalSpace) return false;
    }
    return true;
  };

  return {
    nearby,
    around: (place, reach) => [...nearby(place, widest + reach)].filter(thing => isNear(thing, place, reach)),
    join(things) { movers.push(...things); },
    add(cover) {
      const key = cellKey(cellOf(cover.x), cellOf(cover.z));
      grid.set(key, [...grid.get(key) ?? [], cover]);
      widest = Math.max(widest, cover.radius);
    },
    find(seeker, threat, around) {
      let best = null;
      let lowest = Infinity;
      for (const cover of nearby(around, tactics.coverSearch)) {
        if (!cover.radius || cover.isRolling) continue;
        if (cover.user && cover.user !== seeker && cover.user.alive && cover.user.cover === cover) continue;
        const gap = Math.hypot(cover.x - around.x, cover.z - around.z);
        if (gap > tactics.coverSearch) continue;
        const dx = cover.x - threat.x;
        const dz = cover.z - threat.z;
        const distance = Math.hypot(dx, dz) || 1;
        const { x, z } = standBehind(cover, dx / distance, dz / distance, seeker.position);
        const score = gap + Math.hypot(x - seeker.position.x, z - seeker.position.z) * 0.5 - Math.min(cover.radius, 2) * 3;
        if (score >= lowest || isWater(x, z) || isCliff(seeker.position, { x, z }) || isDrop(seeker.position, { x, z }) || !isFree(x, z, cover)) continue;
        lowest = score;
        best = { cover, x, z };
      }
      if (!best) return null;
      best.cover.user = seeker;
      return { cover: best.cover, position: new Vector3(best.x, heightAt(best.x, best.z), best.z) };
    },
  };
};
