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

const transportOf = ({ vehicles = [] }) => vehicles.find(({ at, voyage }) => at && voyage);
export const berthOf = ({ waterways = {} }, { at, waterway }) => Object.hasOwn(waterways, waterway) ? waterways[waterway].at(-1) : at;
export const voyageOf = (map, car) => pathOf([berthOf(map, car), ...car.voyage.course]);
export const courseOf = ({ map, mission }) => {
  const transport = transportOf(mission);
  return transport && [berthOf(map, transport), ...transport.voyage.course];
};

export const marksOf = mission => {
  const { escort, stages = [], trains = [], groups = [] } = mission;
  const [before, during] = [{}, {}];
  let last = escort?.road;
  for (const step of stages) {
    const road = last;
    for (const { id, escort: next } of [step].flat()) {
      before[id] = road;
      last = during[id] = next?.road ?? road;
    }
  }
  const onRoad = (road, holder, key) => ({ road, holder, key, line: ({ map: { roads } }) => Object.hasOwn(roads, road) && roads[road].points });
  const onRail = (train, holder, key) => ({ holder, key, line: ({ map: { rails = {} } }) => rails[train.rail] });
  const onCourse = (holder, key) => ({ holder, key, line: courseOf });
  const triggers = triggersOf(mission);
  const detour = transportOf(mission)?.voyage.detour;
  return [
    ...escortsOf(mission).flatMap(holder => ['from', 'to'].map(key => onRoad(holder.road, holder, key))),
    ...triggers.filter(({ when }) => when.route !== undefined).map(({ when, begins }) => onRoad(begins ? before[begins] : during[when.stage] ?? escort?.road, when, 'route')),
    ...triggers.filter(({ when }) => when.voyage !== undefined).map(({ when }) => onCourse(when, 'voyage')),
    ...detour ? ['from', 'until'].map(key => onCourse(detour, key)) : [],
    ...groups.flatMap(group => ['until', 'stop'].filter(key => group[key] !== undefined).map(key => onRoad(group.road, group, key))),
    ...trains.flatMap(train => [...['at', 'stop', 'to'].map(key => onRail(train, train, key)), ...train.voyage ? [onRail(train, train.voyage, 'to')] : []].filter(({ holder, key }) => holder[key] !== undefined)),
  ];
};

const heightsOf = ({ roads }) => Object.entries(roads).flatMap(([name, { heights = [] }]) => heights.map(pair => ({ holder: pair, key: 0, line: ({ map }) => map.roads[name]?.points })));

const metreOf = (path, { x, z }) => {
  const { along } = path.nearest({ x, z });
  const spot = path.at(along);
  const ahead = (x - spot.x) * Math.sin(spot.heading) + (z - spot.z) * Math.cos(spot.heading);
  return Math.min(Math.max(Math.round(along + ahead), 0), Math.floor(path.length));
};

export const keepMarks = (before, after) => {
  for (const { line, holder, key } of [...marksOf(after.mission), ...heightsOf(after.map)]) {
    const [old, fresh] = [before, after].map(line).map(points => points && pathOf(points));
    if (old && fresh && old !== fresh) holder[key] = metreOf(fresh, old.at(holder[key]));
  }
};
