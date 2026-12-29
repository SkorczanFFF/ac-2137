import { limits } from '../config/limits.js';
import { depthInside } from '../world/polygon.js';
import { heightAt } from '../world/terrain.js';
import { doc } from './document.js';
import { bound } from './items.js';

const step = 10;

export const groundAt = at => {
  const half = doc.data.map.size / 2;
  const [x, z] = at.map(value => bound(value, [-half, half]));
  return Number(bound(heightAt(x, z), limits.wayHeight).toFixed(1));
};

export const lowestIn = points => {
  const [left, right, top, bottom] = [0, 1].flatMap(axis => [Math.min, Math.max].map(pick => pick(...points.map(point => point[axis]))));
  let lowest = Math.min(...points.map(groundAt));
  for (let x = left; x < right; x += step) for (let z = top; z < bottom; z += step) if (depthInside(points, x, z) > 0) lowest = Math.min(lowest, groundAt([x, z]));
  return lowest;
};
