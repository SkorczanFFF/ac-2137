import { limits } from '../config/limits.js';
import { people } from '../config/people.js';
import { vehicles } from '../config/vehicles.js';
import { isContract } from '../missions/order.js';
import { breakHandles } from './breaks.js';
import { floodHandles } from './floods.js';
import { heightHandles } from './heights.js';
import { isOnRoute, pathOf, routeOf } from './marks.js';
import { moonHeight, moonOf } from './moon.js';
import { addOutline, middleOf, outlines, toShore } from './outlines.js';
import { startHandles, storyHandles } from './story.js';
import { t } from './texts.js';
import { detourHandles, groupHandles, trainHandles } from './unit-handles.js';
import { freeId, settleRiders, trim } from './unit-rules.js';
import { view } from './view.js';
import { squallHandle } from './weather.js';
import { fireHandles, windHandle } from './wildfire.js';

const layers = ['map', 'terrain', 'roads', 'objects', 'plants', 'units', 'mission'];
export const layersOf = mission => isContract(mission) ? ['objects', 'mission'] : layers;
export const thingsOf = ({ map, mission }) => (isContract(mission) ? mission : map).objects;
export const tints = { hostile: '#ff6a4d', friendly: '#7cc4ff', neutral: '#f2f2ee', water: '#79b8d8', plants: '#a5cf74', chosen: '#ffffff' };

const midpointGap = 44;
const turnReach = 34;
const scarReach = 58;
const homes = { stamps: 'map', sea: 'map', roads: 'map', squares: 'map', vegetation: 'map', objects: 'map', groups: 'mission', vehicles: 'mission', radio: 'mission', escort: 'mission', objective: 'mission', marks: 'mission', stages: 'mission', trains: 'mission', lifts: 'mission', breaks: 'mission', losses: 'mission', floods: 'mission', fires: 'mission' };
const shortest = { sea: limits.seaPoints[0], roads: limits.roadPoints[0], rails: limits.roadPoints[0], waterways: limits.roadPoints[0], vehicles: limits.course[0], breaks: limits.breakPoints[0], floods: limits.pourPoints[0] };
const isPoint = /\.(points|course|ponds)\.|^(rails|waterways)\./;
const needed = /^escort\.|\.gangway$/;

export const bound = (value, [min, max]) => Math.min(Math.max(value, min), max);
export const offsetAt = (data, x, z) => Math.round(bound(routeOf(data).nearest({ x, z }).along - data.mission.escort.from, limits.offset));

export const locate = (data, id) => {
  const keys = id.split('.');
  const isOwn = keys[0] === 'objects' && isContract(data.mission);
  let holder = data[isOwn ? 'mission' : homes[keys[0]] ?? 'map'];
  for (const key of keys.slice(0, -1)) holder = holder?.[key];
  return { holder, key: keys.at(-1), value: holder?.[keys.at(-1)] };
};

const dropEmpty = mission => {
  for (const key of ['marks', 'stages', 'floods', 'fires', 'trains', 'lifts', 'breaks', 'losses']) if (mission[key] && !Object.keys(mission[key]).length) delete mission[key];
  return true;
};

export const removeItem = (data, id) => {
  const { holder, key, value } = locate(data, id);
  if (value === undefined || needed.test(id) || id === 'objective' && isContract(data.mission)) return false;
  const [group] = id.split('.');
  if (!Array.isArray(holder)) {
    delete holder[key];
    if (group === 'groups') trim('groups', holder);
    return dropEmpty(data.mission);
  }
  if (isPoint.test(id) && holder.length <= (shortest[group] ?? outlines[group].points[0])) return false;
  holder.splice(Number(key), 1);
  if (group === 'roads' && !holder.length) delete data.map.roads[id.split('.')[1]].heights;
  if (group === 'trains') settleRiders(data.mission);
  if (group === 'stages' && holder !== data.mission.stages && holder.length === 1) data.mission.stages[id.split('.')[1]] = holder[0];
  return dropEmpty(data.mission);
};

const copyShift = 25;
const truckGap = 45;
const trainGap = 200;

const drives = ({ kind, at, arrival }) => at && (kind in vehicles || arrival === 'truck');

const behindLast = ({ map, mission }, name) => {
  const road = pathOf(map.roads[name].points);
  const places = [...mission.groups, ...mission.vehicles].filter(item => item.road === name && drives(item)).map(({ at: [x, z] }) => road.nearest({ x, z }).along);
  const { x, z } = road.at(Math.min(...places) - truckGap);
  return [x, z].map(Math.round);
};

const copyTrain = (trains, copy) => {
  copy.id = freeId(copy.id, trains.map(({ id }) => id));
  copy.at = Math.max(copy.at - trainGap, 0);
  return `trains.${trains.push(copy) - 1}`;
};

export const copyItem = (data, id) => {
  const { holder, value } = locate(data, id);
  const [group, , inner] = id.split('.');
  if (inner || ['stages', 'floods'].includes(group) || !Array.isArray(holder) && !outlines[group]) return null;
  const copy = JSON.parse(JSON.stringify(value));
  if (copy.points) shift(copy.points, copyShift, 0);
  if (outlines[group]) return addOutline(data.map, group, copy);
  delete copy.voyage;
  if (copy.rail) return copyTrain(holder, copy);
  const at = copy.at ?? copy.zone;
  if (drives(copy) && Object.hasOwn(data.map.roads, copy.road)) copy.at = behindLast(data, copy.road);
  else if (at) at[0] += copyShift;
  else if (copy.x !== undefined) copy.x += copyShift;
  else if (copy.offset !== undefined) copy.offset = bound(copy.offset - copyShift, limits.offset);
  return `${group}.${holder.push(copy) - 1}`;
};

const spot = (id, item, extra) => ({
  id, owner: id, at: [item.x, item.z],
  move(x, z) { Object.assign(item, { x, z }); },
  ...extra,
});

export const pin = (id, at, extra) => ({
  id, owner: id, at,
  move(x, z) { at.splice(0, 2, x, z); },
  ...extra,
});

export const edge = (owner, [x, z], radius, range, set) => ({
  id: `${owner}.radius`, owner, at: [x + radius, z], shape: 'dot',
  move(a, b) { set(Math.round(bound(Math.hypot(a - x, b - z), range))); },
});

export const mark = (id, owner, route, holder, key, extra) => {
  const { x, z } = route.at(holder[key]);
  return { id, owner, at: [x, z], shape: 'flag', move(a, b) { holder[key] = Math.floor(route.nearest({ x: a, z: b }).along); }, ...extra };
};

const dial = (id, owner, holder, key, [x, z], reach, extra) => ({
  id, owner, at: [x + Math.sin(holder[key]) * reach * view.scale, z + Math.cos(holder[key]) * reach * view.scale], shape: 'dot',
  move(a, b) { holder[key] = Number(Math.atan2(a - x, b - z).toFixed(2)); },
  ...extra,
});

const moonOver = ({ area, climate: { light } }) => {
  const moon = moonOf(light);
  const far = Math.cos(moon.height) * area;
  return {
    id: 'moon', owner: null, at: [Math.sin(moon.heading) * far, -Math.cos(moon.heading) * far], shape: 'moon', label: t('moon'),
    move(x, z) { Object.assign(moon, { heading: Math.atan2(x, -z), height: bound(Math.acos(Math.min(Math.hypot(x, z) / area, 1)), moonHeight) }); },
  };
};

export const chain = (id, points, closed, tint) => [
  ...points.map((at, i) => pin(`${id}.${i}`, at, { shape: 'square', tint })),
  ...points.flatMap((point, i) => {
    const next = points[i + 1] ?? (closed ? points[0] : null);
    if (!next || Math.hypot(next[0] - point[0], next[1] - point[1]) / view.scale < midpointGap) return [];
    const middle = point.map((value, axis) => (value + next[axis]) / 2);
    return [{
      id: `${id}.${i}+`, owner: `${id}.${i}`, at: middle, shape: 'plus', tint,
      insert() {
        points.splice(i + 1, 0, middle.map((value, axis) => Number(value.toFixed(axis < 2 ? 0 : 1))));
        return `${id}.${i + 1}`;
      },
    }];
  }),
];

const track = (id, points, selected) => {
  const handles = chain(id, points, false);
  const crowded = lengthOf({ points }) / points.length < midpointGap / 2 * view.scale;
  return crowded && !selected?.startsWith(`${id}.`) ? [handles[Math.floor(points.length / 2)]] : handles;
};

export const shift = (points, dx, dz) => points.forEach(point => { point.splice(0, 2, ...[point[0] + dx, point[1] + dz].map(value => Number(value.toFixed(2)))); });

const outlined = (map, selected) => Object.entries(outlines).flatMap(([kind, { tint }]) => Object.entries(map[kind] ?? {}).flatMap(([key, item]) => {
  const id = `${kind}.${key}`;
  const { points } = item;
  const [x, z] = middleOf(points);
  const height = item.level ?? item.height;
  return [
    ...selected === id && item.turn !== undefined ? [dial(`${id}.turn`, id, item, 'turn', [x, z], turnReach)] : [],
    { id, owner: id, at: [x, z], shape: 'ring', tint, label: height === undefined ? '' : `${height} m`, move(a, b) { shift(points, Math.round(a - x), Math.round(b - z)); } },
    ...chain(`${id}.points`, points, true, tint).map(handle => handle.insert ? handle : { ...handle, move(a, b) { handle.move(...toShore(map, kind, a, b)); } }),
  ];
}));

const collect = {
  map: ({ map }) => [...squallHandle({ map }, 'map'), { ...edge('area', [0, 0], map.area, limits.area, value => { map.area = value; }), owner: null }, moonOver(map)],

  terrain: ({ map }, selected) => [
    ...map.stamps.flatMap((stamp, i) => {
      const id = `stamps.${i}`;
      return [
        ...selected === id ? [edge(id, [stamp.x, stamp.z], stamp.radius, limits.stampRadius, value => { stamp.radius = value; })] : [],
        spot(id, stamp, { shape: 'ring', label: `${stamp.height} m` }),
      ];
    }),
    ...map.sea ? chain('sea.points', map.sea.points, true, tints.water) : [],
    ...(map.sea?.ponds ?? []).flatMap((points, i) => chain(`sea.ponds.${i}`, points, true, tints.water)),
    ...Object.entries(map.waterways ?? {}).flatMap(([name, points]) => chain(`waterways.${name}`, points, false, tints.water)),
    ...outlined(map, selected),
  ],

  roads: ({ map }, selected) => [
    ...(map.squares ?? []).flatMap((square, i) => {
      const id = `squares.${i}`;
      return [
        ...selected === id ? [edge(id, [square.x, square.z], square.radius, limits.squareRadius, value => { square.radius = value; })] : [],
        spot(id, square, { shape: 'ring' }),
      ];
    }),
    ...Object.entries(map.roads).flatMap(([name, road]) => [...chain(`roads.${name}.points`, road.points, false), ...heightHandles(name, road)]),
    ...Object.entries(map.rails ?? {}).flatMap(([name, points]) => track(`rails.${name}`, points, selected)),
  ],

  objects: (data, selected) => thingsOf(data).flatMap((item, i) => {
    const id = `objects.${i}`;
    const at = [item.x, item.z];
    return [
      ...selected === id ? [dial(`${id}.turn`, id, item, 'turn', at, turnReach)] : [],
      ...selected === id && item.scars ? [dial(`${id}.scars`, id, item.scars, 'side', at, scarReach, { tint: tints.hostile, line: true, label: t('scars') })] : [],
      spot(id, item, { shape: 'footprint', model: item.model, turn: item.turn, side: item.scars?.side }),
    ];
  }),

  plants: ({ map }, selected) => map.vegetation.flatMap(({ zone }, i) => {
    const id = `vegetation.${i}`;
    if (!zone) return [];
    return [
      ...selected === id ? [edge(id, zone, zone[2], limits.zoneRadius, value => { zone[2] = value; })] : [],
      pin(id, zone, { shape: 'ring', tint: tints.plants }),
    ];
  }),

  units(data, selected) {
    const { groups, vehicles: cars, escort, objective } = data.mission;
    const route = routeOf(data);
    const due = (id, item, tint) => route && isOnRoute(item) ? [mark(`${id}.when`, id, route, item.when, 'route', { tint, line: true })] : [];
    return [
      ...groups.flatMap((group, i) => {
        const id = `groups.${i}`;
        const { side } = people[group.kind];
        const tint = tints[side];
        return [
          ...selected === id ? [edge(id, group.at, group.radius, limits.radius, value => { group.radius = value; })] : [],
          pin(id, group.at, { shape: side, tint, label: String(group.count), late: group.when?.time }),
          ...selected?.startsWith(id + '.') || selected === id ? ['sector', 'inner'].filter(key => group[key]).map(key => pin(`${id}.${key}`, group[key], { shape: 'ring', tint, label: t(key) })) : [],
          ...due(id, group, tint),
          ...groupHandles(data, group, id, selected),
        ];
      }),
      ...cars.flatMap((car, i) => {
        const id = `vehicles.${i}`;
        const tint = tints[vehicles[car.kind].side];
        if (car.at) return [
          pin(id, car.at, { shape: 'car', tint, late: car.when?.time }), ...due(id, car, tint),
          ...car.voyage ? [pin(`${id}.voyage.gangway`, car.voyage.gangway, { shape: 'dot', tint, label: t('gangway') }), ...chain(`${id}.voyage.course`, car.voyage.course, false, tint)] : [],
          ...detourHandles(data, car, id, selected),
        ];
        if (!route || car.offset === undefined) return [];
        const { x, z } = route.at(escort.from + car.offset);
        return [{ id, owner: id, at: [x, z], shape: 'car', tint, move(a, b) { car.offset = offsetAt(data, a, b); } }];
      }),
      ...route ? [mark('escort.from', 'escort.from', route, escort, 'from', { shape: 'start' }), mark('escort.to', 'escort.to', route, escort, 'to', { shape: 'finish' })] : [],
      ...trainHandles(data, selected),
      ...objective ? [pin('objective', objective, { shape: 'finish' })] : [],
      ...startHandles(data, selected),
    ];
  },

  mission(data, selected) {
    const route = routeOf(data);
    return [
      ...route ? data.mission.radio.flatMap((message, i) => isOnRoute(message) ? [mark(`radio.${i}`, `radio.${i}`, route, message.when, 'route', { label: String(i + 1) })] : []) : [],
      ...isContract(data.mission) ? [pin('objective', data.mission.objective, { shape: 'finish' })] : [],
      ...startHandles(data, selected),
      ...storyHandles(data, selected),
      ...breakHandles(data, selected),
      ...floodHandles(data, selected),
      ...fireHandles(data, selected),
      ...windHandle(data, selected),
      ...squallHandle(data, 'mission', selected),
    ];
  },
};

export const handlesOf = (data, layer, selected) => collect[layer](data, selected);

export const lengthOf = ({ points }) => Math.round(pathOf(points).length);
