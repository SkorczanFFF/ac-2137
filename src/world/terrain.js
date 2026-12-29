import { MathUtils, Vector3 } from 'three';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
import { falls, floods as flooding } from '../config/destruction.js';
import { slopes } from '../config/ground.js';
import { ice as frost } from '../config/ice.js';
import { intoHull, outOfHull } from './hull.js';
import { createIce } from './ice.js';
import { createLakes, insideLake, levelOf, topOf } from './lakes.js';
import { createPath } from './paths.js';
import { bank, createArea, depthInside, lazily, waterDepth } from './polygon.js';
import { shapeSlopes } from './slopes.js';

const { clamp, lerp, smoothstep } = MathUtils;
const valley = [30, 480];
const cells = 512;
const smallest = 4;
const quarters = [[0, 0], [1, 0], [0, 1], [1, 1]];
const noise = new ImprovedNoise();
let terrain;

const layer = (x, z, scale, seed) => noise.noise(x / scale, seed, z / scale);

export const forestAt = (x, z) => layer(x, z, 420, terrain.seed + 31) * 0.7 + layer(x, z, 110, terrain.seed + 21) * 0.8 + layer(x, z, 36, terrain.seed + 13) * 0.4;

const measureWays = (ways, line, cell, half) => {
  const gaps = new Float32Array(line * line).fill(valley[1] ** 2);
  const measure = (spots, left, top, size) => {
    if (left >= line || top >= line) return;
    if (size > smallest) {
      const [midX, midZ] = [left, top].map(start => (start + size / 2) * cell - half);
      const far = spots.map(({ x, z }) => Math.sqrt((x - midX) ** 2 + (z - midZ) ** 2));
      const reach = far.reduce((least, gap) => Math.min(least, gap), Infinity) + size * cell * Math.SQRT2;
      const near = spots.filter((_, i) => far[i] <= reach);
      for (const [right, down] of quarters) measure(near, left + right * size / 2, top + down * size / 2, size / 2);
      return;
    }
    for (let r = top; r < Math.min(top + size, line); r++) {
      for (let c = left; c < Math.min(left + size, line); c++) {
        for (const { x, z } of spots) {
          const gap = (c * cell - half - x) ** 2 + (r * cell - half - z) ** 2;
          if (gap < gaps[r * line + c]) gaps[r * line + c] = gap;
        }
      }
    }
  };
  measure(ways.flatMap(({ samples }) => samples.filter((_, i) => i % 3 === 0)), 0, 0, cells * 2);
  return gaps.map(Math.sqrt);
};

const sculpt = ({ seed, relief, stamps, sea }, x, z, gap, depthAt) => {
  const hills = layer(x, z, 1100, seed + 41) * 120 + layer(x, z, 420, seed + 1) * 80 + layer(x, z, 130, seed + 7) * 22 + 90;
  let height = (sea?.shore ?? 0) + hills * relief * smoothstep(gap, ...valley) + layer(x, z, 28, seed + 3) * smoothstep(gap, 8, 30);
  for (const stamp of stamps) {
    if (Math.max(Math.abs(x - stamp.x), Math.abs(z - stamp.z)) > stamp.radius) continue;
    height = lerp(stamp.height, height, smoothstep(Math.hypot(x - stamp.x, z - stamp.z), stamp.radius * 0.5, stamp.radius));
  }
  return sea ? lerp(height, -sea.depth, smoothstep(depthAt(x, z), -bank, bank)) : height;
};

export const buildTerrain = map => {
  const line = cells + 1;
  const cell = map.size / cells;
  const half = map.size / 2;
  const roads = Object.fromEntries(Object.entries(map.roads).map(([id, { width, heights, hidden, points }]) => [id, { width, heights, hidden, ...createPath(points) }]));
  const rails = Object.fromEntries(Object.entries(map.rails ?? {}).map(([id, points]) => [id, createPath(points)]));
  const waterways = Object.fromEntries(Object.entries(map.waterways ?? {}).map(([id, points]) => [id, createPath(points)]));
  const ways = [...Object.values(roads), ...Object.values(rails), ...(map.yards ?? []).map(({ points }) => createArea(points))];
  const gaps = measureWays(ways, line, cell, half);
  const depthAt = lazily((x, z) => waterDepth(map.sea, x, z), bank);
  const heights = gaps.map((gap, i) => sculpt(map, i % line * cell - half, Math.floor(i / line) * cell - half, gap, depthAt));
  const slabs = (map.yards ?? []).filter(({ height }) => height !== undefined).map(({ points, height }) => ({ points, level: height }));
  const lakes = createLakes(map.lakes);
  terrain = { heights, gaps, cells, cell, half, size: map.size, seed: map.seed, sea: map.sea, ice: createIce(map), roads, rails, waterways, ways, spans: [], rubble: [], slabs, lakes };
  shapeSlopes(terrain, { roads: Object.values(roads), slabs, lakes });
  return terrain;
};

export const landAt = (x, z) => {
  const { heights, cells, cell, half } = terrain;
  const u = (x + half) / cell;
  const v = (z + half) / cell;
  const column = clamp(Math.floor(u), 0, cells - 1);
  const row = clamp(Math.floor(v), 0, cells - 1);
  const fx = u - column;
  const fz = v - row;
  const start = row * (cells + 1) + column;
  const [a, d, b, c] = [heights[start], heights[start + 1], heights[start + cells + 1], heights[start + cells + 2]];
  return fx + fz <= 1 ? a + (d - a) * fx + (b - a) * fz : c + (b - c) * (1 - fx) + (d - c) * (1 - fz);
};

export const isOnSpan = (span, point) => {
  const [across, along] = intoHull(span, point);
  return Math.abs(across) < span.hull.x && Math.abs(along) < span.hull.z + bank;
};

export const spanAt = (x, z) => terrain.spans.find(span => span.isDown && span.alive && Math.abs(span.x - x) < span.radius + bank && isOnSpan(span, { x, z }));

export const laySpans = spans => {
  for (const span of spans) {
    span.base = Math.max(...[-1, 1].map(end => outOfHull(span, [0, end * (span.hull.z + bank)])).map(({ x, z }) => landAt(x, z)));
    Object.assign(span, { level: span.base, isDown: true });
  }
  terrain.spans = spans;
};

const slabAt = (x, z) => terrain.slabs.find(({ points }) => depthInside(points, x, z) > 0);

export const isOnSlab = ({ x, z }) => Boolean(slabAt(x, z));

export const isIce = (x, z) => Boolean(terrain.ice) && landAt(x, z) < frost.level && terrain.ice.solidAt(x, z) > 0 && terrain.ice.waterAt(x, z) > -bank;

// The ground without the rubble on it, for wheels: they never climb over a fallen building.
export const clearedAt = (x, z) => spanAt(x, z)?.level ?? slabAt(x, z)?.level ?? (isIce(x, z) ? frost.level : landAt(x, z));

export const layRubble = pile => terrain.rubble.push(pile);

const steps = ({ radius, swell: { base, age, delay, fill } }) => `${base.value}+${Math.floor(Math.min(age.value, delay.value * radius * 2 + fill.value) / 3)}`;

// Changes with every pile and span, and every few seconds while water rises: whoever keeps a map of dry ground makes it anew then.
export const lieOfLand = () => [terrain.rubble.length, terrain.spans.filter(({ isDown, alive }) => isDown && alive).length, ...terrain.lakes.map(steps)].join();

// A fallen building is ground like any other: flat on top of its hull, and sliding off around it.
export const heightAt = (x, z) => terrain.rubble.reduce((most, pile) => {
  const { hull, radius, top } = pile;
  if (top - (Math.hypot(pile.x - x, pile.z - z) - radius) * falls.slope <= most) return most;
  const [across, along] = intoHull(pile, { x, z });
  return Math.max(most, top - Math.hypot(Math.max(Math.abs(across) - hull.x, 0), Math.max(Math.abs(along) - hull.z, 0)) * falls.slope);
}, clearedAt(x, z));

export const normalAt = (x, z, level = heightAt) => new Vector3(level(x - 1, z) - level(x + 1, z), 2, level(x, z - 1) - level(x, z + 1)).normalize();

export const grounded = (x, z) => new Vector3(x, heightAt(x, z), z);

export const sunken = 0.15;

// How high the foot of a model stands. A building keeps the level it was built at, whatever piles up over it later.
export const footing = ({ x, z, level = heightAt(x, z), settled = 0 }) => level - sunken - settled;

export const roadGap = (x, z) => {
  const { gaps, cells, cell, half, ways } = terrain;
  const rough = gaps[clamp(Math.round((z + half) / cell), 0, cells) * (cells + 1) + clamp(Math.round((x + half) / cell), 0, cells)];
  return rough > cell * 3 ? rough : ways.reduce((least, way) => Math.min(least, way.nearest({ x, z }).gap), Infinity);
};

export const levelAt = (x, z) => terrain.lakes.reduce((most, lake) => insideLake(lake, x, z) > -bank ? Math.max(most, levelOf(lake, x, z)) : most, terrain.sea ? 0 : -Infinity);

export const surfaceAt = (x, z, depth = 0) => Math.max(heightAt(x, z), levelAt(x, z) - depth);

export const onWater = ({ x, y, z }) => y === levelAt(x, z) && heightAt(x, z) < y - 0.3;

export const floodAt = (x, z) => terrain.lakes.reduce((most, lake) => !lake.depth && insideLake(lake, x, z) > 0 ? Math.max(most, levelOf(lake, x, z) - heightAt(x, z)) : most, -Infinity);

export const isDoomed = ({ x, z }) => Boolean(terrain.wildfire?.isDoomed({ x, z })) || terrain.lakes.some(lake => !lake.depth && lake.swell.gain.value > 0 && insideLake(lake, x, z) > 0 && topOf(lake) - heightAt(x, z) > flooding.ford);

export const isFlooded = ({ x, z }) => floodAt(x, z) > flooding.ford;

const lakeDepth = (x, z) => terrain.lakes.reduce((most, lake) => lake.depth ? Math.max(most, insideLake(lake, x, z)) : most, isFlooded({ x, z }) ? 0 : -Infinity);

const openDepth = (x, z) => {
  const depth = terrain.sea ? waterDepth(terrain.sea, x, z) : -Infinity;
  return terrain.ice ? Math.min(depth, terrain.ice.openDepth(x, z)) : depth;
};

export const isHeaped = (x, z) => terrain.rubble.length > 0 && heightAt(x, z) > Math.max(clearedAt(x, z), levelAt(x, z) - flooding.ford);

const isBridged = (x, z) => Boolean(spanAt(x, z) || slabAt(x, z)) || isHeaped(x, z);

export const seaDepth = (x, z) => isBridged(x, z) ? -Infinity : Math.max(openDepth(x, z), lakeDepth(x, z));

export const isSea = (x, z) => !isBridged(x, z) && Math.max(terrain.sea ? waterDepth(terrain.sea, x, z) : -Infinity, lakeDepth(x, z)) > -bank;

export const isWater = (x, z) => terrain.ice ? !isBridged(x, z) && (terrain.ice.solidAt(x, z) <= 0 || lakeDepth(x, z) > -bank) : isSea(x, z);

export const isBroken = (x, z) => Boolean(terrain.ice?.isBroken(x, z));

export const isCliff = (from, to) => {
  if (!terrain.slabs.length) return false;
  const kerb = isOnSlab(from) === isOnSlab(to) ? 0 : slopes.kerb;
  return Math.abs(heightAt(from.x, from.z) - heightAt(to.x, to.z)) > Math.max(slopes.climb * Math.hypot(from.x - to.x, from.z - to.z), kerb);
};

// Off a dam or a quay, down to ground from which there may be no way back up.
export const isDrop = (from, to) => isOnSlab(from) && !isOnSlab(to) && heightAt(from.x, from.z) - heightAt(to.x, to.z) > slopes.ledge;

export const isAfloat = ({ x, z }) => Boolean(terrain.ice) && heightAt(x, z) < -frost.underfoot;
// What lies in the water between the floes goes down until nobody can see it.
export const isSinking = place => place.y > -4 && isAfloat(place);
