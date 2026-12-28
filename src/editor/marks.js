import { escortsOf } from '../missions/stages.js';
import { triggersOf } from '../missions/validate.js';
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
  const { escort, stages = [] } = mission;
  const [before, during] = [{}, {}];
  let last = escort?.road;
  for (const step of stages) {
    const road = last;
    for (const { id, escort: next } of [step].flat()) {
      before[id] = road;
      last = during[id] = next?.road ?? road;
    }
  }
  return [
    ...escortsOf(mission).flatMap(holder => ['from', 'to'].map(key => ({ road: holder.road, holder, key }))),
    ...triggersOf(mission).filter(({ when }) => when.route !== undefined).map(({ when, begins }) => ({ road: begins ? before[begins] : during[when.stage] ?? escort?.road, holder: when, key: 'route' })),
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
