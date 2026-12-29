import { DataTexture, LinearFilter, MathUtils, RGFormat } from 'three';
import { ice as rules } from '../config/ice.js';
import { bank, depthInside, frozenDepth, lazily, waterDepth } from './polygon.js';

const { clamp, smoothstep } = MathUtils;
const cellSize = 2.5;
const mostCells = 1535;
const rim = 5;
const coarse = 2;
const detour = 150;

export const reach = 8;
// How weak ice can get, from 0 to 1. Water weaker than `broken` was ice before a hole opened, and ice that only cracks stops at `cracked`.
export const broken = 200 / 255;
const cracked = 0.75;

const encode = metres => (metres / reach + 1) * 127.5;
const thinness = ({ holds = rules.holds }) => Math.max(1 - holds / rules.holds, 0) * rules.look.thin;

// The map of the ice: how far the nearest edge of something to stand on is, and how weak the ice is. The rules and the picture read the same one.
export const createIce = ({ size, sea, ice: sheets = [] }) => {
  if (!sea || !sheets.length) return null;
  const cells = Math.min(Math.round(size / cellSize), mostCells) | 1;
  const data = new Uint8ClampedArray(cells * cells * 2);
  const texture = Object.assign(new DataTexture(data, cells, cells, RGFormat), { magFilter: LinearFilter, minFilter: LinearFilter, needsUpdate: true });
  const place = i => (i + 0.5) / cells * size - size / 2;
  const margin = reach + bank * 2;
  const waterAt = (x, z) => waterDepth(sea, x, z);
  const measured = sheets.map(sheet => ({ ...sheet, thin: thinness(sheet), depthAt: lazily((x, z) => depthInside(sheet.points, x, z), margin) }));
  const nearWater = lazily(waterAt, reach + bank);

  for (let row = 0; row < cells; row += coarse) {
    for (let column = 0; column < cells; column += coarse) {
      const [x, z, i] = [place(column), place(row), (row * cells + column) * 2];
      const water = nearWater(x, z);
      let solid = -bank - water;
      let weak = 0;
      if (solid < reach) for (const { thin, depthAt } of measured) {
        const depth = frozenDepth(depthAt(x, z), water);
        solid = Math.max(solid, depth);
        weak = Math.max(weak, thin * smoothstep(depth, 0, rim));
      }
      data[i] = encode(solid);
      data[i + 1] = weak * 255;
    }
  }
  // Every second cell is measured and the rest lie halfway between them, so the number of cells is odd.
  const fill = (row, column, step) => {
    const i = (row * cells + column) * 2;
    for (const channel of [0, 1]) data[i + channel] = (data[i - step * 2 + channel] + data[i + step * 2 + channel]) / 2;
  };
  for (let row = 0; row < cells; row += coarse) for (let column = 1; column < cells; column += coarse) fill(row, column, 1);
  for (let row = 1; row < cells; row += coarse) for (let column = 0; column < cells; column++) fill(row, column, cells);

  const sample = (x, z, channel) => {
    const u = clamp((x / size + 0.5) * cells - 0.5, 0, cells - 1.001);
    const v = clamp((z / size + 0.5) * cells - 0.5, 0, cells - 1.001);
    const [column, row] = [Math.floor(u), Math.floor(v)];
    const [fx, fz] = [u - column, v - row];
    const start = (row * cells + column) * 2 + channel;
    const below = start + cells * 2;
    return (data[start] * (1 - fx) + data[start + 2] * fx) * (1 - fz) + (data[below] * (1 - fx) + data[below + 2] * fx) * fz;
  };

  const sweep = (at, radius, visit) => {
    const [[left, right], [top, bottom]] = [at.x, at.z].map(value => [-radius, radius].map(shift => clamp(Math.round(((value + shift) / size + 0.5) * cells - 0.5), 0, cells - 1)));
    for (let row = top; row <= bottom; row++) {
      for (let column = left; column <= right; column++) {
        const [x, z] = [place(column), place(row)];
        const gap = Math.hypot(x - at.x, z - at.z);
        if (gap <= radius && waterAt(x, z) > -bank) visit(row * cells + column, gap);
      }
    }
  };

  const touch = (at, radius, change) => {
    sweep(at, radius, change);
    texture.needsUpdate = true;
  };

  const isFirm = cell => data[cell * 2] > 127;
  const wasIce = cell => data[cell * 2 + 1] > broken * 255;
  const weaken = (cell, share) => { data[cell * 2 + 1] = Math.max(data[cell * 2 + 1], share * 255); };
  const solidAt = (x, z) => (sample(x, z, 0) / 127.5 - 1) * reach;

  // Which of these places have lost their dry way to a goal. People look for a way round only so far, so a longer one does not count.
  const cutOff = (places, to, way, isSpan) => {
    const line = Math.floor(cells / coarse);
    const cellOf = value => clamp(Math.round(((value / size + 0.5) * cells - 0.5) / coarse), 1, line - 2);
    const points = [...places, to, ...way];
    const [[left, right], [top, bottom]] = ['x', 'z'].map(axis => {
      const values = points.map(point => point[axis]);
      return [cellOf(Math.min(...values) - detour), cellOf(Math.max(...values) + detour)];
    });
    const width = right - left + 1;
    const isDry = (column, row) => isFirm((row * cells + column) * coarse) || isSpan(place(column * coarse), place(row * coarse));
    const wasDry = (column, row) => isDry(column, row) || wasIce((row * cells + column) * coarse);
    const isLost = isOpen => {
      const seen = new Uint8Array(width * (bottom - top + 1));
      const queue = [];
      const visit = (column, row) => {
        const i = (row - top) * width + column - left;
        if (column < left || column > right || row < top || row > bottom || seen[i] || !isOpen(column, row)) return;
        seen[i] = 1;
        queue.push(column, row);
      };
      const around = ({ x, z }, look) => [-1, 0, 1].some(down => [-1, 0, 1].some(aside => look(cellOf(x) + aside, cellOf(z) + down)));
      around(to, visit);
      for (let i = 0; i < queue.length; i += 2) {
        const [column, row] = [queue[i], queue[i + 1]];
        visit(column - 1, row);
        visit(column + 1, row);
        visit(column, row - 1);
        visit(column, row + 1);
      }
      return at => !around(at, (column, row) => seen[(row - top) * width + column - left]);
    };
    const lost = places.filter(isLost(isDry));
    if (!lost.length) return lost;
    const neverJoined = isLost(wasDry);
    return lost.filter(at => !neverJoined(at));
  };

  return {
    texture, cells, place, isFirm, waterAt, solidAt, cutOff,
    openDepth(x, z) {
      const solid = solidAt(x, z);
      if (solid > 0) return -Infinity;
      return solid < 0.1 - reach ? Infinity : -solid;
    },
    isBroken: (x, z) => solidAt(x, z) <= 0 && sample(x, z, 1) > broken * 255,
    holdsAt: (x, z) => Math.min(...sheets.filter(({ points }) => depthInside(points, x, z) > 0).map(({ holds = rules.holds }) => holds), rules.holds),
    open: (at, radius) => touch(at, radius + reach, (cell, gap) => {
      data[cell * 2] = Math.min(data[cell * 2], encode(gap - radius));
      weaken(cell, 1 - (gap - radius) / rim);
    }),
    hasHole: ({ at: [x, z], radius }) => {
      let found = false;
      sweep({ x, z }, radius, cell => { found ||= !isFirm(cell) && wasIce(cell); });
      return found;
    },
    strain: (at, radius, share) => touch(at, radius, (cell, gap) => weaken(cell, Math.min(share * 1.4 * (1 - gap / radius), cracked))),
    melt(cell, share) {
      if (share === 1) data[cell * 2] = 0;
      weaken(cell, share < 1 ? share * cracked : 1);
    },
  };
};
