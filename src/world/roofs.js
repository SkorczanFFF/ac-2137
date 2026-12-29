import { Vector3 } from 'three';
import { outOfHull } from './hull.js';

const step = 1.5;
const margin = 0.8;
const above = 5;
const inset = 0.12;
const around = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export const createRoofs = intercept => {
  const known = new Map();

  const heightAt = ({ level, box }, { x, z }) => intercept(new Vector3(x, level + box.max.y + above, z), new Vector3(x, level, z)).y + inset;

  // The highest and flattest places first, so people stand on a flat roof or along the ridge.
  const measure = house => {
    const [halfX, halfZ] = [house.hull.x, house.hull.z].map(half => Math.floor((half - margin) / step));
    const heights = Array.from({ length: halfX * 2 + 3 }, (_, i) => Array.from({ length: halfZ * 2 + 3 }, (_, k) => heightAt(house, outOfHull(house, [(i - halfX - 1) * step, (k - halfZ - 1) * step])) - house.level));
    const steepness = (i, k) => around.reduce((sum, [dx, dz]) => sum + Math.abs(heights[i + dx][k + dz] - heights[i][k]), 0);
    return heights.slice(1, -1).flatMap((row, i) => row.slice(1, -1).map((height, k) => ({ place: [(i - halfX) * step, (k - halfZ) * step], height, worth: height - steepness(i + 1, k + 1) })))
      .sort((a, b) => b.worth - a.worth);
  };

  return {
    heightAt,
    spotsOf(house, water) {
      const { left, level, model } = house;
      const key = left === 1 ? model : house;
      if (known.get(key)?.left !== left) known.set(key, { left, spots: measure(house) });
      return known.get(key).spots.filter(({ height }) => level + height > water + 1).map(({ place, height }) => {
        const { x, z } = outOfHull(house, place);
        return new Vector3(x, level + height, z);
      });
    },
  };
};
