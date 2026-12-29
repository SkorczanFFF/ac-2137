import { BufferAttribute, BufferGeometry, Mesh } from 'three';
import { ice as rules } from '../config/ice.js';
import { groundOrder } from '../config/scene.js';
import { createRandom } from '../core/random.js';
import { cutByHoles } from './frozen.js';
import { surfaceMaterial } from './surface.js';
import { isIce } from './terrain.js';

const { plates, bend, turn, widths, faint, dying } = rules.look.cracks;
const lift = 0.03;
const edge = 1.6;

const areaOf = plate => Math.abs(plate.reduce((sum, [x, z], i) => {
  const [nextX, nextZ] = plate[(i + 1) % plate.length];
  return sum + x * nextZ - nextX * z;
}, 0)) / 2;

const longestSide = plate => plate.reduce((best, [x, z], i) => {
  const [nextX, nextZ] = plate[(i + 1) % plate.length];
  const [alongX, alongZ] = [nextX - x, nextZ - z];
  return Math.hypot(alongX, alongZ) > Math.hypot(...best) ? [alongX, alongZ] : best;
}, [0, 0]);

const crossings = (plate, [x, z], [dirX, dirZ]) => plate.flatMap(([ax, az], i) => {
  const [bx, bz] = plate[(i + 1) % plate.length];
  const [before, after] = [(ax - x) * dirZ - (az - z) * dirX, (bx - x) * dirZ - (bz - z) * dirX];
  if (before > 0 === after > 0) return [];
  const k = before / (before - after);
  const at = [ax + (bx - ax) * k, az + (bz - az) * k];
  return [{ i, at, along: (at[0] - x) * dirX + (at[1] - z) * dirZ }];
});

const bent = ([ax, az], [bx, bz], random) => {
  const parts = Math.max(Math.round(Math.hypot(bx - ax, bz - az) / bend), 1);
  return Array.from({ length: parts + 1 }, (_, i) => {
    const aside = i % parts ? (random() - 0.5) * 2 * turn / parts : 0;
    return [ax + (bx - ax) * i / parts - (bz - az) * aside, az + (bz - az) * i / parts + (bx - ax) * aside];
  });
};

// Each crack runs across a plate from one older crack to another, so none of them close into a loop.
const split = (plate, random, level = 0) => {
  const area = areaOf(plate);
  if (area < plates[0] + (plates[1] - plates[0]) * random() ** 3) return [];
  const [sideX, sideZ] = longestSide(plate);
  const heading = Math.atan2(sideZ, sideX) + Math.PI / 2 + (random() - 0.5) * 1.3;
  const middle = [0, 1].map(axis => plate.reduce((sum, point) => sum + point[axis], 0) / plate.length + (random() - 0.5) * Math.sqrt(area) * 0.3);
  const found = crossings(plate, middle, [Math.cos(heading), Math.sin(heading)]);
  const behind = found.filter(({ along }) => along <= 0).sort((a, b) => b.along - a.along)[0];
  const before = found.filter(({ along }) => along > 0).sort((a, b) => a.along - b.along)[0];
  if (!behind || !before) return [];
  const [first, last] = [behind, before].sort((a, b) => a.i - b.i);
  const line = bent(first.at, last.at, random);
  const halves = [
    [...plate.slice(first.i + 1, last.i + 1), ...line.toReversed()],
    [...plate.slice(last.i + 1), ...plate.slice(0, first.i + 1), ...line],
  ];
  const younger = halves.flatMap(half => split(half, random, level + 1));
  return [{ line, level, isLast: !younger.length }, ...younger];
};

const ribbonsOf = (cracks, random) => {
  const [positions, sides, halves, indices] = [[], [], [], []];
  for (const { line, level, isLast } of cracks) {
    if (isLast && random() < faint) continue;
    const half = widths[0] + (widths[1] - widths[0]) * random() ** (0.5 + level / 3);
    const isDying = isLast && random() < dying;
    line.forEach(([x, z], i) => {
      const [[ax, az], [bx, bz]] = [line[Math.max(i - 1, 0)], line[Math.min(i + 1, line.length - 1)]];
      const length = Math.hypot(bx - ax, bz - az) || 1;
      const row = positions.length / 3;
      for (const side of [-edge, edge]) {
        positions.push(x - (bz - az) / length * side, rules.level + lift, z + (bx - ax) / length * side);
        sides.push(side);
        halves.push(half * (isDying ? 1 - i / (line.length - 1) : 1));
      }
      if (!i || !isIce(x, z) && !isIce(...line[i - 1])) return;
      indices.push(row - 2, row - 1, row, row - 1, row + 1, row);
    });
  }
  const geometry = new BufferGeometry().setIndex(indices);
  for (const [name, list, size] of [['position', positions, 3], ['normal', positions.map((_, i) => Number(i % 3 === 1)), 3], ['vertex_side', sides, 1], ['vertex_wide', halves, 1]]) geometry.setAttribute(name, new BufferAttribute(new Float32Array(list), size));
  return geometry;
};

export const createCracks = (terrain, { ground, water, albedo }) => {
  const { half, seed } = terrain;
  const random = createRandom(seed + 271);
  const cracks = split([[-half, -half], [half, -half], [half, half], [-half, half]], random);
  const paint = {
    inputs: { side: 'float', wide: 'float' },
    celsius: `${(ground + (water - ground) * 0.55).toFixed(2)} + fine * 0.2`,
    albedo: `${(Math.max(albedo.land, rules.look.least) * 0.3).toFixed(3)} + fine * 0.01`,
    alpha: 'cover(side + grain(at / 2.7) * 0.5, wide, length(fwidth(at)) * 0.7 + 0.03) * clamp(under.x, 0.0, 1.0)',
  };
  return Object.assign(new Mesh(ribbonsOf(cracks, random), surfaceMaterial(cutByHoles(paint, terrain))), { renderOrder: groundOrder.crack });
};
