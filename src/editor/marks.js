import { escortsOf } from '../missions/stages.js';
import { createPath } from '../world/paths.js';

const kept = 80;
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

export const isOnRoute = ({ when }) => when?.route !== undefined && !when.stage;

export const marksOf = mission => {
  const { escort, radio, groups, vehicles, trains = [], stages = [] } = mission;
  const roads = {};
  let last = escort?.road;
  const starts = stages.flatMap(step => {
    const road = last;
    return [step].flat().map(({ id, when, escort: next }) => {
      last = roads[id] = next?.road ?? road;
      return { road, when };
    });
  });
  const triggers = [...radio, ...groups, ...vehicles, ...trains, ...[...vehicles, ...trains].map(({ voyage }) => ({ when: voyage?.departs }))];
  return [
    ...escortsOf(mission).flatMap(holder => ['from', 'to'].map(key => ({ road: holder.road, holder, key }))),
    ...[...starts, ...triggers.map(({ when }) => ({ road: roads[when?.stage] ?? escort?.road, when }))]
      .filter(({ when }) => when?.route !== undefined)
      .map(({ road, when }) => ({ road, holder: when, key: 'route' })),
  ];
};

const metreOf = (path, { x, z }) => {
  const { along } = path.nearest({ x, z });
  const spot = path.at(along);
  const ahead = (x - spot.x) * Math.sin(spot.heading) + (z - spot.z) * Math.cos(spot.heading);
  return Math.min(Math.max(Math.round(along + ahead), 0), Math.floor(path.length));
};

export const keepMarks = (before, after) => {
  for (const { road, holder, key } of marksOf(after.mission)) {
    const [old, fresh] = [before, after].map(({ map: { roads } }) => Object.hasOwn(roads, road) && pathOf(roads[road].points));
    if (old && fresh && old !== fresh) holder[key] = metreOf(fresh, old.at(holder[key]));
  }
};
