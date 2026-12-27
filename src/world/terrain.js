import { MathUtils, Vector3 } from 'three';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
import { quality } from '../core/profile.js';
import { createPath } from './paths.js';

const { clamp, lerp, smoothstep } = MathUtils;
const valley = [30, 480];
const noise = new ImprovedNoise();
let terrain;

const layer = (x, z, scale, seed) => noise.noise(x / scale, seed, z / scale);

export const forestAt = (x, z) => layer(x, z, 420, terrain.seed + 31) * 0.7 + layer(x, z, 110, terrain.seed + 21) * 0.8 + layer(x, z, 36, terrain.seed + 13) * 0.4;

const measureRoads = (roads, line, cell, half) => {
  const gaps = new Float32Array(line * line).fill(valley[1] ** 2);
  const reach = Math.ceil(valley[1] / cell);
  for (const { samples } of Object.values(roads)) {
    for (let i = 0; i < samples.length; i += 3) {
      const { x, z } = samples[i];
      const [column, row] = [Math.round((x + half) / cell), Math.round((z + half) / cell)];
      for (let r = Math.max(row - reach, 0); r <= Math.min(row + reach, line - 1); r++) {
        for (let c = Math.max(column - reach, 0); c <= Math.min(column + reach, line - 1); c++) {
          const gap = (c * cell - half - x) ** 2 + (r * cell - half - z) ** 2;
          if (gap < gaps[r * line + c]) gaps[r * line + c] = gap;
        }
      }
    }
  }
  return gaps.map(Math.sqrt);
};

const depthInside = (polygon, x, z) => {
  let inside = false;
  let gap = Infinity;
  polygon.forEach(([ax, az], i) => {
    const [bx, bz] = polygon[(i + 1) % polygon.length];
    if (az > z !== bz > z && x < (bx - ax) * (z - az) / (bz - az) + ax) inside = !inside;
    const k = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2), 0, 1);
    gap = Math.min(gap, Math.hypot(ax + (bx - ax) * k - x, az + (bz - az) * k - z));
  });
  return inside ? gap : -gap;
};

const sculpt = ({ seed, relief, stamps, sea }, x, z, gap) => {
  const hills = layer(x, z, 1100, seed + 41) * 120 + layer(x, z, 420, seed + 1) * 80 + layer(x, z, 130, seed + 7) * 22 + 90;
  let height = hills * relief * smoothstep(gap, ...valley) + layer(x, z, 28, seed + 3) * smoothstep(gap, 8, 30);
  for (const stamp of stamps) height = lerp(stamp.height, height, smoothstep(Math.hypot(x - stamp.x, z - stamp.z), stamp.radius * 0.5, stamp.radius));
  return sea ? lerp(height, -sea.depth, smoothstep(depthInside(sea.points, x, z), -6, 6)) : height;
};

export const buildTerrain = map => {
  const cells = quality.terrain;
  const line = cells + 1;
  const cell = map.size / cells;
  const half = map.size / 2;
  const roads = Object.fromEntries(Object.entries(map.roads).map(([id, { points }]) => [id, createPath(points)]));
  const gaps = measureRoads(roads, line, cell, half);
  const heights = gaps.map((gap, i) => sculpt(map, i % line * cell - half, Math.floor(i / line) * cell - half, gap));
  terrain = { heights, gaps, cells, cell, half, size: map.size, seed: map.seed, sea: map.sea, roads };
  return terrain;
};

export const heightAt = (x, z) => {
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

export const normalAt = (x, z) => new Vector3(heightAt(x - 1, z) - heightAt(x + 1, z), 2, heightAt(x, z - 1) - heightAt(x, z + 1)).normalize();

export const grounded = (x, z) => new Vector3(x, heightAt(x, z), z);

export const roadGap = (x, z) => {
  const { gaps, cells, cell, half, roads } = terrain;
  const rough = gaps[clamp(Math.round((z + half) / cell), 0, cells) * (cells + 1) + clamp(Math.round((x + half) / cell), 0, cells)];
  return rough > cell * 3 ? rough : Object.values(roads).reduce((least, road) => Math.min(least, road.nearest({ x, z }).gap), Infinity);
};

export const isWater = (x, z) => Boolean(terrain.sea) && depthInside(terrain.sea.points, x, z) > -4;
