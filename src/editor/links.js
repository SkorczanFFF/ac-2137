import { conditionTypes } from '../core/triggers.js';
import { triggersOf } from '../missions/validate.js';

const stagesIn = ({ stages = [] }) => stages.flatMap((step, i) => [step].flat().map((stage, n) => ({ stage, path: `stages[${i}]${Array.isArray(step) ? `[${n}]` : ''}` })));

const linksOf = mission => [
  ...triggersOf(mission).flatMap(({ when, path }) => Object.keys(when).map(key => ({ group: `${conditionTypes[key]?.takes}s`, holder: when, key, path }))),
  ...stagesIn(mission).filter(({ stage }) => stage.quench).map(({ stage, path }) => ({ group: 'marks', holder: stage, key: 'quench', path })),
  ...(mission.lifts ?? []).map((lift, i) => ({ group: 'marks', holder: lift, key: 'span', path: `lifts[${i}]` })),
  ...(mission.goal.spares ?? []).map((_, i, spares) => ({ group: 'marks', holder: spares, key: i, path: 'goal.spares' })),
];

export const usesOf = (mission, group, name) => [...new Set(linksOf(mission).filter(link => link.group === group && link.holder[link.key] === name).map(({ path }) => path))];

export const relink = (mission, group, name, next) => {
  for (const link of linksOf(mission)) if (link.group === group && link.holder[link.key] === name) link.holder[link.key] = next;
};

export const nextName = (stem, taken) => {
  let number = 1;
  while (taken.includes(`${stem}${number}`)) number += 1;
  return `${stem}${number}`;
};
