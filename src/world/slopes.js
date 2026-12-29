import { MathUtils } from 'three';
import { slopes } from '../config/ground.js';
import { bank, depthInside } from './polygon.js';

const { clamp, lerp, smoothstep } = MathUtils;

export const heightAlong = (heights, along) => {
  const next = heights.findIndex(([metre]) => metre > along);
  if (next < 0) return heights.at(-1)[1];
  if (!next) return heights[0][1];
  const [[from, low], [to, high]] = [heights[next - 1], heights[next]];
  return lerp(low, high, (along - from) / (to - from));
};

const reachOf = points => [0, 1].flatMap(axis => [Math.min, Math.max].map(pick => pick(...points.map(point => point[axis]))));

export const shapeSlopes = ({ heights, cells, cell, half }, { roads, slabs, lakes }) => {
  const line = cells + 1;
  const visit = ([left, right, top, bottom], margin, draw) => {
    const [from, to, first, last] = [left - margin, right + margin, top - margin, bottom + margin].map((edge, i) => clamp((i % 2 ? Math.floor : Math.ceil)((edge + half) / cell), 0, cells));
    for (let row = first; row <= last; row++) for (let column = from; column <= to; column++) draw(row * line + column, column * cell - half, row * cell - half);
  };

  const lowest = () => heights.reduce((a, b) => Math.min(a, b));
  const highest = () => heights.reduce((a, b) => Math.max(a, b));

  for (const { points, level, depth } of lakes) {
    if (!depth) continue;
    visit(reachOf(points), Math.max((level - lowest()) / slopes.wall, (highest() - level) / slopes.road, bank), (i, x, z) => {
      const inside = depthInside(points, x, z);
      const gap = Math.max(-inside, 0);
      const shore = clamp(heights[i], level + slopes.shore - gap * slopes.wall, level + slopes.shore + gap * slopes.road);
      heights[i] = lerp(shore, level - depth, smoothstep(inside, -bank, Math.max(depth, bank)));
    });
  }

  const tall = roads.filter(road => road.heights);
  if (!tall.length && !slabs.length) return;
  const [low, high] = [lowest(), highest()];
  const [least, most, near, own] = [-Infinity, Infinity, Infinity, 0].map(value => new Float32Array(line * line).fill(value));
  const lean = (i, level, gap, steep) => {
    least[i] = Math.max(least[i], level - gap * steep);
    most[i] = Math.min(most[i], level + gap * steep);
  };
  const marginAt = (level, steep) => Math.max(level - low, high - level) / steep;

  for (const { width, samples, length, heights: climb } of tall) {
    samples.forEach((sample, k) => {
      if (slabs.some(({ points }) => depthInside(points, sample.x, sample.z) > 0)) return;
      const level = heightAlong(climb, k / (samples.length - 1) * length);
      const verge = width / 2 + cell;
      visit([sample.x, sample.x, sample.z, sample.z], verge + marginAt(level, slopes.road), (i, x, z) => {
        const distance = Math.hypot(x - sample.x, z - sample.z);
        lean(i, level, Math.max(distance - verge, 0), slopes.road);
        if (distance < verge && distance < near[i]) [near[i], own[i]] = [distance, level];
      });
    });
  }
  for (const { points, level } of slabs) {
    visit(reachOf(points), marginAt(level, slopes.wall), (i, x, z) => {
      const gap = -depthInside(points, x, z);
      if (gap <= 0) [near[i], own[i]] = [-1, level];
      else lean(i, level, gap, slopes.wall);
    });
  }
  heights.forEach((height, i) => {
    if (near[i] < Infinity) heights[i] = own[i];
    else heights[i] = least[i] > most[i] ? (least[i] + most[i]) / 2 : clamp(height, least[i], most[i]);
  });
};
