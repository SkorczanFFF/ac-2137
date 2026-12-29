import { crops } from '../config/ground.js';
import { limits } from '../config/limits.js';
import { outlinesOf } from '../world/polygon.js';
import { view } from './view.js';

const shoreGrip = 10;

const firstSide = ([[ax, az], [bx, bz]]) => Number(Math.atan2(bx - ax, bz - az).toFixed(2));

export const outlines = {
  fields: { count: limits.fields, points: limits.fieldPoints, tint: '#e3d28a', start: points => ({ crop: Object.keys(crops)[0], turn: firstSide(points) }) },
  yards: { count: limits.yards, points: limits.fieldPoints, tint: '#d3d9de', start: points => ({ turn: firstSide(points) }) },
};

export const toShore = ({ sea }, x, z) => {
  const gap = ([a, b]) => Math.hypot(a - x, b - z);
  const [corner] = sea ? outlinesOf(sea).flat().sort((a, b) => gap(a) - gap(b)) : [];
  return corner && gap(corner) < shoreGrip * view.scale ? [...corner] : [x, z];
};
export const middleOf = points => [0, 1].map(axis => points.reduce((sum, point) => sum + point[axis], 0) / points.length);
