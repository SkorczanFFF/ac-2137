import { limits } from '../config/limits.js';
import { people } from '../config/people.js';
import { vehicles } from '../config/vehicles.js';
import { isOnRoute, pathOf, routeOf } from './marks.js';
import { t } from './texts.js';
import { view } from './view.js';

export const layers = ['map', 'terrain', 'roads', 'objects', 'plants', 'units', 'mission'];
export const tints = { hostile: '#ff6a4d', friendly: '#7cc4ff', neutral: '#f2f2ee', water: '#79b8d8', plants: '#a5cf74', chosen: '#ffffff' };

const midpointGap = 44;
const turnReach = 34;
const homes = { stamps: 'map', sea: 'map', roads: 'map', squares: 'map', vegetation: 'map', objects: 'map', groups: 'mission', vehicles: 'mission', radio: 'mission', escort: 'mission', objective: 'mission' };
const shortest = { sea: limits.seaPoints[0], roads: limits.roadPoints[0], vehicles: limits.course[0] };
const needed = /^escort\.|\.gangway$/;

export const bound = (value, [min, max]) => Math.min(Math.max(value, min), max);

export const locate = (data, id) => {
  const keys = id.split('.');
  let holder = data[homes[keys[0]]];
  for (const key of keys.slice(0, -1)) holder = holder?.[key];
  return { holder, key: keys.at(-1), value: holder?.[keys.at(-1)] };
};

export const removeItem = (data, id) => {
  const { holder, key, value } = locate(data, id);
  if (value === undefined || needed.test(id)) return false;
  if (!Array.isArray(holder)) return delete holder[key];
  if (/\.(points|course|ponds)\./.test(id) && holder.length <= shortest[id.split('.')[0]]) return false;
  holder.splice(Number(key), 1);
  return true;
};

const copyShift = 25;
const truckGap = 45;

const drives = ({ kind, at, arrival }) => at && (kind in vehicles || arrival === 'truck');

const behindLast = ({ map, mission }, name) => {
  const road = pathOf(map.roads[name].points);
  const places = [...mission.groups, ...mission.vehicles].filter(item => item.road === name && drives(item)).map(({ at: [x, z] }) => road.nearest({ x, z }).along);
  const { x, z } = road.at(Math.min(...places) - truckGap);
  return [x, z].map(Math.round);
};

export const copyItem = (data, id) => {
  const { holder, value } = locate(data, id);
  if (!Array.isArray(holder) || id.split('.').length > 2) return null;
  const copy = JSON.parse(JSON.stringify(value));
  const at = copy.at ?? copy.zone;
  if (drives(copy) && Object.hasOwn(data.map.roads, copy.road)) copy.at = behindLast(data, copy.road);
  else if (at) at[0] += copyShift;
  else if (copy.x !== undefined) copy.x += copyShift;
  else if (copy.offset !== undefined) copy.offset = bound(copy.offset - copyShift, limits.offset);
  return `${id.split('.')[0]}.${holder.push(copy) - 1}`;
};

const spot = (id, item, extra) => ({
  id, owner: id, at: [item.x, item.z],
  move(x, z) { Object.assign(item, { x, z }); },
  ...extra,
});

const pin = (id, at, extra) => ({
  id, owner: id, at,
  move(x, z) { at.splice(0, 2, x, z); },
  ...extra,
});

const edge = (owner, [x, z], radius, range, set) => ({
  id: `${owner}.radius`, owner, at: [x + radius, z], shape: 'dot',
  move(a, b) { set(Math.round(bound(Math.hypot(a - x, b - z), range))); },
});

const mark = (id, owner, route, holder, key, extra) => {
  const { x, z } = route.at(holder[key]);
  return { id, owner, at: [x, z], shape: 'flag', move(a, b) { holder[key] = Math.floor(route.nearest({ x: a, z: b }).along); }, ...extra };
};

const chain = (id, points, closed, tint) => [
  ...points.map((at, i) => pin(`${id}.${i}`, at, { shape: 'square', tint })),
  ...points.flatMap(([x, z], i) => {
    const next = points[i + 1] ?? (closed ? points[0] : null);
    if (!next || Math.hypot(next[0] - x, next[1] - z) / view.scale < midpointGap) return [];
    const middle = [(x + next[0]) / 2, (z + next[1]) / 2];
    return [{
      id: `${id}.${i}+`, owner: `${id}.${i}`, at: middle, shape: 'plus', tint,
      insert() {
        points.splice(i + 1, 0, middle.map(Math.round));
        return `${id}.${i + 1}`;
      },
    }];
  }),
];

const collect = {
  map: ({ map }) => [{ ...edge('area', [0, 0], map.area, limits.area, value => { map.area = value; }), owner: null }],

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
  ],

  roads: ({ map }, selected) => [
    ...(map.squares ?? []).flatMap((square, i) => {
      const id = `squares.${i}`;
      return [
        ...selected === id ? [edge(id, [square.x, square.z], square.radius, limits.squareRadius, value => { square.radius = value; })] : [],
        spot(id, square, { shape: 'ring' }),
      ];
    }),
    ...Object.entries(map.roads).flatMap(([name, { points }]) => chain(`roads.${name}.points`, points, false)),
  ],

  objects: ({ map }, selected) => map.objects.flatMap((item, i) => {
    const id = `objects.${i}`;
    const reach = turnReach * view.scale;
    return [
      ...selected === id ? [{
        id: `${id}.turn`, owner: id, at: [item.x + Math.sin(item.turn) * reach, item.z + Math.cos(item.turn) * reach], shape: 'dot',
        move(x, z) { item.turn = Number(Math.atan2(x - item.x, z - item.z).toFixed(2)); },
      }] : [],
      spot(id, item, { shape: 'footprint', model: item.model, turn: item.turn }),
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
        ];
      }),
      ...cars.flatMap((car, i) => {
        const id = `vehicles.${i}`;
        const tint = tints[vehicles[car.kind].side];
        if (car.at) return [
          pin(id, car.at, { shape: 'car', tint, late: car.when?.time }), ...due(id, car, tint),
          ...car.voyage ? [pin(`${id}.voyage.gangway`, car.voyage.gangway, { shape: 'dot', tint, label: t('gangway') }), ...chain(`${id}.voyage.course`, car.voyage.course, false, tint)] : [],
        ];
        if (!route || car.offset === undefined) return [];
        const { x, z } = route.at(escort.from + car.offset);
        return [{ id, owner: id, at: [x, z], shape: 'car', tint, move(a, b) { car.offset = Math.round(bound(route.nearest({ x: a, z: b }).along - escort.from, limits.offset)); } }];
      }),
      ...route ? [mark('escort.from', 'escort.from', route, escort, 'from', { shape: 'start' }), mark('escort.to', 'escort.to', route, escort, 'to', { shape: 'finish' })] : [],
      ...objective ? [pin('objective', objective, { shape: 'finish' })] : [],
    ];
  },

  mission(data) {
    const route = routeOf(data);
    return route ? data.mission.radio.flatMap((message, i) => isOnRoute(message) ? [mark(`radio.${i}`, `radio.${i}`, route, message.when, 'route', { label: String(i + 1) })] : []) : [];
  },
};

export const handlesOf = (data, layer, selected) => collect[layer](data, selected);

export const lengthOf = ({ points }) => Math.round(pathOf(points).length);
