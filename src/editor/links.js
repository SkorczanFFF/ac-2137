import { conditionTypes } from '../config/conditions.js';
import { placesOf, triggersOf } from '../missions/validate.js';

const linksOf = mission => [
  ...triggersOf(mission).flatMap(({ when, path }) => Object.keys(when).map(key => ({ group: `${conditionTypes[key]?.takes}s`, holder: when, key, path }))),
  ...placesOf(mission).filter(({ stage }) => stage.quench).map(({ stage, path }) => ({ group: 'marks', holder: stage, key: 'quench', path })),
  ...(mission.haven ? [{ group: 'marks', holder: mission, key: 'haven', path: 'haven' }] : []),
  ...(mission.lifts ?? []).map((lift, i) => ({ group: 'marks', holder: lift, key: 'span', path: `lifts[${i}]` })),
  ...(mission.floods ?? []).map((flood, i) => ({ group: 'lakes', holder: flood, key: 'lake', path: `floods[${i}]` })),
  ...(mission.floods ?? []).flatMap((flood, i) => flood.bursts ? [{ group: 'marks', holder: flood, key: 'bursts', path: `floods[${i}]` }] : []),
  ...(mission.goal.spares ?? []).map((_, i, spares) => ({ group: 'marks', holder: spares, key: i, path: 'goal.spares' })),
];

export const usesOf = (mission, group, name) => [...new Set(linksOf(mission).filter(link => link.group === group && link.holder[link.key] === name).map(({ path }) => path))];

export const relink = (mission, group, name, next) => {
  for (const link of linksOf(mission)) if (link.group === group && link.holder[link.key] === name) link.holder[link.key] = next;
};

export const nextName = (stem, taken, number = 1) => {
  while (taken.includes(`${stem}${number}`)) number += 1;
  return `${stem}${number}`;
};
