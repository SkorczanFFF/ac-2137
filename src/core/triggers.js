import { state } from './state.js';

export const conditions = {
  time: seconds => state.time + state.rush >= seconds,
  route: (meters, objective) => objective.anchor >= meters,
};

export const createTriggers = objective => when => Object.entries(when).every(([name, value]) => conditions[name](value, objective));
