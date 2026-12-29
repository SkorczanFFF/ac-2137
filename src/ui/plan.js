import { buildings } from '../config/destruction.js';

const margin = 16;
const sights = [40, 76];

const isIn = ({ at: [x, z], radius }, place) => Math.hypot(place.x - x, place.z - z) < radius;
export const isHouse = ({ model }) => Boolean(buildings[model]?.frame);

export const planOf = ({ goal, marks = {} }, things) => {
  const read = ids => ids.filter(id => marks[id]).map(id => ({ mark: marks[id], houses: things.filter(thing => isHouse(thing) && isIn(marks[id], thing)) }));
  return { target: read(Object.values(goal?.wins ?? {})), spared: read(goal?.spares ?? []) };
};

export const reachOf = ({ objective: [x, z], marks }) => {
  const farthest = Math.max(...Object.values(marks).map(({ at }) => Math.hypot(at[0] - x, at[1] - z)));
  return Math.min(Math.max(farthest + margin, sights[0]), sights[1]);
};
