import { state } from './state.js';

export const createTriggers = objective => {
  const conditions = {
    time: seconds => state.time >= seconds,
    route: meters => objective.anchor >= meters,
  };
  return when => Object.entries(when).every(([name, value]) => conditions[name](value));
};
