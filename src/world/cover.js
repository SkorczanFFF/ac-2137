import { Vector3 } from 'three';
import { tactics } from '../config/tactics.js';
import { heightAt } from './terrain.js';

const cellSize = 16;
const cellKey = (column, row) => column + ':' + row;
const cellOf = value => Math.floor(value / cellSize);

export const createCover = covers => {
  const grid = Map.groupBy(covers, ({ x, z }) => cellKey(cellOf(x), cellOf(z)));

  const nearby = function* ({ x, z }, reach) {
    for (let column = cellOf(x - reach); column <= cellOf(x + reach); column++) {
      for (let row = cellOf(z - reach); row <= cellOf(z + reach); row++) yield* grid.get(cellKey(column, row)) ?? [];
    }
  };

  return {
    nearby,
    find(seeker, threat, around) {
      let best = null;
      let lowest = Infinity;
      for (const cover of nearby(around, tactics.coverSearch)) {
        if (!cover.radius) continue;
        if (cover.user && cover.user !== seeker && cover.user.alive && cover.user.cover === cover) continue;
        const gap = Math.hypot(cover.x - around.x, cover.z - around.z);
        if (gap > tactics.coverSearch) continue;
        const dx = cover.x - threat.x;
        const dz = cover.z - threat.z;
        const distance = Math.hypot(dx, dz) || 1;
        const x = cover.x + dx / distance * (cover.radius + 0.6);
        const z = cover.z + dz / distance * (cover.radius + 0.6);
        const score = gap + Math.hypot(x - seeker.position.x, z - seeker.position.z) * 0.5 - Math.min(cover.radius, 2) * 3;
        if (score >= lowest) continue;
        lowest = score;
        best = { cover, x, z };
      }
      if (!best) return null;
      best.cover.user = seeker;
      return { cover: best.cover, position: new Vector3(best.x, heightAt(best.x, best.z), best.z) };
    },
  };
};
