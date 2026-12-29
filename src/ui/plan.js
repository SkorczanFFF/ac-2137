import { conditionTypes } from '../config/conditions.js';
import { housesAt } from '../core/marks.js';

const margin = 16;
const sights = [40, 76];

export const planOf = ({ goal, marks = {} }, things) => {
  const read = ids => ids.filter(id => marks[id]).map(id => ({ mark: marks[id], houses: housesAt(marks[id], things) }));
  const wrecked = Object.entries(goal?.wins ?? {}).filter(([name]) => conditionTypes[name].wrecks);
  return { target: read(wrecked.map(([, id]) => id)), spared: read(goal?.spares ?? []) };
};

export const reachOf = ({ objective: [x, z], marks }) => {
  const farthest = Math.max(...Object.values(marks).map(({ at }) => Math.hypot(at[0] - x, at[1] - z)));
  return Math.min(Math.max(farthest + margin, sights[0]), sights[1]);
};
