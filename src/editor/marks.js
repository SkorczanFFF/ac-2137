import { createPath } from '../world/paths.js';

const kept = 40;
const paths = new Map();

export const pathOf = points => {
  const key = JSON.stringify(points);
  if (!paths.has(key)) {
    if (paths.size > kept) paths.clear();
    paths.set(key, createPath(points));
  }
  return paths.get(key);
};

export const routeOf = ({ map, mission }) => {
  const road = mission.escort && Object.hasOwn(map.roads, mission.escort.road) && map.roads[mission.escort.road];
  return road ? pathOf(road.points) : null;
};

const marksOf = ({ escort, radio, groups, vehicles }) => [
  { holder: escort, key: 'from' },
  { holder: escort, key: 'to' },
  ...[...radio, ...groups, ...vehicles].filter(({ when }) => when?.route !== undefined).map(({ when }) => ({ holder: when, key: 'route' })),
];

export const keepMarks = (before, after) => {
  const [old, fresh] = [routeOf(before), routeOf(after)];
  if (!old || !fresh || old === fresh || before.mission.escort.road !== after.mission.escort.road) return;
  for (const { holder, key } of marksOf(after.mission)) holder[key] = Math.round(fresh.nearest(old.at(holder[key])).along);
};
