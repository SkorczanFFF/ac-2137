import { crops } from '../config/ground.js';
import { limits } from '../config/limits.js';
import { outlinesOf } from '../world/polygon.js';
import { lowestIn } from './ground.js';
import { bound } from './items.js';
import { nextName } from './links.js';
import { defaults } from './tools.js';
import { view } from './view.js';

const shoreGrip = 10;

const firstSide = ([[ax, az], [bx, bz]]) => Number(Math.atan2(bx - ax, bz - az).toFixed(2));

export const outlines = {
  fields: { count: limits.fields, points: limits.fieldPoints, values: ['crop', 'turn'], tint: '#e3d28a', start: points => ({ crop: Object.keys(crops)[0], turn: firstSide(points) }) },
  ice: { count: limits.ice, points: limits.seaPoints, values: ['holds'], tint: '#cfeefa', start: () => ({}), onWater: true },
  yards: { count: limits.yards, points: limits.fieldPoints, values: ['turn', 'height'], tint: '#d3d9de', start: points => ({ turn: firstSide(points) }) },
  lakes: { name: 'lake', count: limits.lakes, points: limits.seaPoints, values: ['level', 'depth'], tint: '#79b8d8', start: points => ({ level: bound(Math.floor(lowestIn(points)) - 1, limits.lakeLevel), depth: defaults.sea.depth }) },
};

export const addOutline = (map, kind, item) => {
  const { name } = outlines[kind];
  if (!name) {
    map[kind] ??= [];
    return `${kind}.${map[kind].push(item) - 1}`;
  }
  map[kind] ??= {};
  const key = nextName(name, Object.keys(map[kind]));
  map[kind][key] = item;
  return `${kind}.${key}`;
};

const cornersOf = ({ sea, yards = [], lakes = {} }, kind) => [
  ...sea ? outlinesOf(sea) : [],
  ...kind === 'yards' ? [] : yards.map(({ points }) => points),
  ...kind === 'lakes' ? [] : Object.values(lakes).map(({ points }) => points),
].flat();

export const toShore = (map, kind, x, z) => {
  const gap = ([a, b]) => Math.hypot(a - x, b - z);
  const [corner] = cornersOf(map, kind).sort((a, b) => gap(a) - gap(b));
  return corner && gap(corner) < shoreGrip * view.scale ? [...corner] : [x, z];
};

export const middleOf = points => [0, 1].map(axis => points.reduce((sum, point) => sum + point[axis], 0) / points.length);
