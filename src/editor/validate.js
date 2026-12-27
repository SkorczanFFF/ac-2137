import { models } from '../config/assets.js';
import { buildings } from '../config/destruction.js';
import { goalNumbers } from '../config/goals.js';
import { people } from '../config/people.js';
import { arrivals, startOrders, tactics } from '../config/tactics.js';
import { vehicles } from '../config/vehicles.js';
import { conditions } from '../core/triggers.js';
import { createPath } from '../world/paths.js';
import { depthInside } from '../world/polygon.js';

export const limits = {
  size: [1000, 8000], seed: [0, 9999], area: [200, 4000], relief: [0, 3], celsius: [-60, 120], contrast: [0, 3], shade: [0, 10], albedo: [0, 1], light: [0, 5], direction: [-1, 1],
  roads: [0, 12], roadPoints: [2, 200], roadWidth: [3, 60], roadMargin: 300,
  stamps: [0, 64], stampRadius: [10, 3000], stampHeight: [-100, 400], seaPoints: [3, 64], seaDepth: [1, 60], shore: [0, 30],
  roadsLength: 60000, layers: [0, 24], density: [0, 60], clear: [0, 300], near: [5, 500], zoneRadius: [5, 3000], plants: 150000,
  objects: [0, 600], turn: [-7, 7],
  victims: [1, 50], groups: [0, 40], count: [1, 60], people: 400, radius: [1, 300],
  goal: { squad: [0, 72], vehicles: [0, 30], civilians: [0, 400], defenders: [0, 400], seconds: [1, 1200], escaped: [1, 30] },
  vehicles: [0, 30], course: [1, 24], offset: [-300, 300], teams: [1, 6], teamCount: [1, 12], ahead: [-200, 200], lateral: [0, 60], pace: [0.5, 6],
  radio: [0, 30], trigger: [0, 20000], problems: 40, bytes: 2000000,
};

export const idPattern = /^(?!(?:con|prn|aux|nul|com\d|lpt\d|local)$)[a-z][a-z0-9-]{0,23}$/;
export const radioKeysOf = texts => Object.keys(texts).filter(key => key.startsWith('radio'));
export const armed = Object.keys(people).filter(kind => people[kind].arms);

const problem = (code, path, values) => [{ code, path, ...values }];
const short = value => String(typeof value === 'object' ? JSON.stringify(value) : value).slice(0, 40);
const isObject = value => typeof value === 'object' && value !== null && !Array.isArray(value);

const number = ([min, max]) => (value, path) => Number.isFinite(value) && value >= min && value <= max ? [] : problem('number', path, { min, max, value: short(value) });
const whole = ([min, max]) => (value, path) => Number.isInteger(value) && value >= min && value <= max ? [] : problem('whole', path, { min, max, value: short(value) });
const oneOf = options => (value, path) => options.includes(value) ? [] : problem('unknown', path, { value: short(value), options: options.join(', ') });
const id = (value, path) => typeof value === 'string' && idPattern.test(value) ? [] : problem('id', path, { value: short(value) });
const nullable = check => (value, path) => value === null ? [] : check(value, path);
const tuple = (...checks) => (value, path) => Array.isArray(value) && value.length === checks.length
  ? checks.flatMap((check, i) => check(value[i], `${path}[${i}]`))
  : problem('tuple', path, { count: checks.length });
const list = (check, [min, max]) => (value, path) => Array.isArray(value) && value.length >= min && value.length <= max
  ? value.flatMap((item, i) => check(item, `${path}[${i}]`))
  : problem('list', path, { min, max });
const shape = (required, optional = {}) => (value, path) => {
  if (!isObject(value)) return problem('object', path);
  const inside = key => path ? `${path}.${key}` : key;
  return [
    ...Object.keys(required).filter(key => !Object.hasOwn(value, key)).flatMap(key => problem('missing', inside(key))),
    ...Object.entries(value).flatMap(([key, item]) => {
      const check = Object.hasOwn(required, key) ? required[key] : Object.hasOwn(optional, key) && optional[key];
      return check ? check(item, inside(key)) : problem('surplus', inside(key).slice(0, 80));
    }),
  ];
};
const record = (check, [min, max]) => (value, path) => {
  if (!isObject(value)) return problem('object', path);
  const entries = Object.entries(value);
  if (entries.length < min || entries.length > max) return problem('list', path, { min, max });
  return entries.flatMap(([key, item]) => [...id(key, `${path}.${key}`), ...check(item, `${path}.${key}`)]);
};
const celsius = number(limits.celsius);
const [albedo, light, direction] = [limits.albedo, limits.light, limits.direction].map(number);
const climate = shape({
  ground: celsius, road: celsius, water: celsius, contrast: number(limits.contrast), shade: number(limits.shade), window: tuple(celsius, celsius),
  albedo: shape({ land: albedo, road: albedo, water: albedo }),
  light: shape({ moon: light, from: tuple(direction, direction, direction), sky: light, window: tuple(light, light) }),
});

const coordinate = number([-limits.size[1], limits.size[1]]);
const point = tuple(coordinate, coordinate);
const model = oneOf(Object.keys(models));

const mapShape = shape({
  size: number(limits.size), seed: whole(limits.seed), area: number(limits.area), relief: number(limits.relief), climate,
  roads: record(shape({ width: number(limits.roadWidth), points: list(point, limits.roadPoints) }), limits.roads),
  stamps: list(shape({ x: coordinate, z: coordinate, radius: number(limits.stampRadius), height: number(limits.stampHeight) }), limits.stamps),
  sea: nullable(shape({ depth: number(limits.seaDepth), shore: number(limits.shore), points: list(point, limits.seaPoints) })),
  vegetation: list(shape({ model, density: number(limits.density), clear: number(limits.clear) }, { near: number(limits.near), zone: tuple(coordinate, coordinate, number(limits.zoneRadius)) }), limits.layers),
  objects: list(shape({ model, x: coordinate, z: coordinate, turn: number(limits.turn) }), limits.objects),
});

const trigger = (value, path) => [
  ...shape({}, Object.fromEntries(Object.keys(conditions).map(name => [name, number(limits.trigger)])))(value, path),
  ...isObject(value) && !Object.keys(value).length ? problem('emptyTrigger', path) : [],
];

const goal = (value, path) => {
  const type = isObject(value) && Object.hasOwn(goalNumbers, value.type) ? value.type : null;
  if (!type) return oneOf(Object.keys(goalNumbers))(value?.type, `${path}.type`);
  return shape({ type: () => [], ...Object.fromEntries(Object.keys(goalNumbers[type]).map(key => [key, number(limits.goal[key])])) })(value, path);
};

const missionShape = radioKeys => shape({
  map: id, victims: whole(limits.victims), goal,
  radio: list(shape({ when: trigger, say: oneOf(radioKeys) }), limits.radio),
  groups: list(shape(
    { kind: oneOf(Object.keys(people)), count: whole(limits.count), at: point, radius: number(limits.radius) },
    { order: oneOf(Object.keys(startOrders)), when: trigger, road: id, arrival: oneOf(arrivals), sector: point, inner: point },
  ), limits.groups),
  vehicles: list(shape(
    { kind: oneOf(Object.keys(vehicles)) },
    { offset: number(limits.offset), at: point, turn: number(limits.turn), when: trigger, road: id, voyage: shape({ departs: number(limits.trigger), gangway: point, course: list(point, limits.course) }) },
  ), limits.vehicles),
}, {
  escort: shape({
    road: id, from: number(limits.trigger), to: number(limits.trigger), pace: number(limits.pace), kind: oneOf(armed),
    teams: list(shape({ name: id, count: whole(limits.teamCount), ahead: number(limits.ahead), lateral: number(limits.lateral) }), limits.teams),
  }),
  objective: point,
});

const sum = (items, value) => items.reduce((total, item, i) => total + value(item, i), 0);

const roadsLength = ({ roads }) => sum(Object.values(roads), ({ points }) => sum(points.slice(1), ([x, z], i) => Math.hypot(x - points[i][0], z - points[i][1])));
const plantCount = map => sum(map.vegetation, ({ density, near, zone }) => density / 10000 * (zone ? Math.PI * zone[2] ** 2 : near ? roadsLength(map) * near * 2 : map.size ** 2));

const mapBudget = map => [
  ...roadsLength(map) > limits.roadsLength ? problem('roadsTooLong', 'roads', { max: limits.roadsLength }) : [],
  ...plantCount(map) > limits.plants ? problem('tooManyPlants', 'vegetation', { max: limits.plants }) : [],
];

const placed = ({ size, sea }, [x, z], path, { margin = 0, afloat = false } = {}) => {
  if (Math.max(Math.abs(x), Math.abs(z)) > size / 2 + margin) return problem('outside', path);
  const wet = Boolean(sea) && depthInside(sea.points, x, z) > 0;
  if (afloat && !wet) return problem('ashore', path);
  return !afloat && wet ? problem('inSea', path) : [];
};

const knownRoad = ({ roads }, road, path) => road === undefined || Object.hasOwn(roads, road) ? [] : problem('unknown', path, { value: road, options: Object.keys(roads).join(', ') });

const isPosted = ({ kind, arrival }) => people[kind].side === 'friendly' && arrival !== 'truck';
export const columnOf = ({ escort, vehicles: cars }) => {
  const places = [0, ...escort.teams.flatMap(({ ahead, count }) => [ahead, ahead - (count - 1) * tactics.spacing]), ...cars.flatMap(({ offset }) => offset ?? [])];
  return { tail: Math.min(...places), head: Math.max(...places) };
};
const headcount = (groups, wanted) => sum(groups.filter(wanted), group => group.count);

const available = ({ escort, groups, vehicles: cars }) => {
  const defenders = headcount(groups, isPosted);
  const fleet = side => cars.filter(({ kind }) => vehicles[kind].side === side && !vehicles[kind].arms);
  return {
    escort: { squad: escort ? sum(escort.teams, team => team.count) : 0, vehicles: cars.filter(car => car.offset !== undefined).length },
    evacuation: { civilians: headcount(groups, ({ kind, when }) => !people[kind].arms && when), defenders },
    defense: { defenders, vehicles: fleet('friendly').length },
    demolition: { defenders },
    intercept: { escaped: fleet('hostile').filter(({ road }) => road).length },
  };
};

const goalSense = (mission, { objects }) => {
  const { goal, escort, vehicles: cars } = mission;
  return [
    ...Object.entries(available(mission)[goal.type]).filter(([key, most]) => goal[key] > most).flatMap(([key]) => problem('goalTooHigh', `goal.${key}`)),
    ...goal.type === 'escort' && !escort ? problem('noEscort', 'escort') : [],
    ...goal.type === 'evacuation' && cars.filter(car => car.voyage).length !== 1 ? problem('noFerry', 'vehicles') : [],
    ...goal.type === 'demolition' && !objects.some(({ model }) => buildings[model]?.charge) ? problem('noTargets', 'goal.type') : [],
  ];
};

const narrow = ([low, high], path) => low < high ? [] : problem('narrow', path);

const mapSense = map => [
  ...narrow(map.climate.window, 'climate.window'),
  ...narrow(map.climate.light.window, 'climate.light.window'),
  ...map.area > map.size / 2 ? problem('areaTooBig', 'area', { max: map.size / 2 }) : [],
  ...Object.entries(map.roads).flatMap(([name, { points }]) => points.flatMap((at, i) => placed(map, at, `roads.${name}.points[${i}]`, { margin: limits.roadMargin }))),
  ...map.objects.flatMap((item, i) => placed(map, [item.x, item.z], `objects[${i}]`, models[item.model])),
];

const arrivalSense = ({ kind, order, road, arrival }, { objects }, path) => {
  if (!arrival) return [];
  if (!people[kind].arms || order !== 'advance') return problem('arrivalOrder', path);
  if (arrival === 'truck') return road ? [] : problem('arrivalRoad', path);
  return objects.some(({ model }) => buildings[model]?.shelter) ? [] : problem('noShelter', path);
};

const marched = (mission, { length, samples }) => {
  const { tail, head } = columnOf(mission);
  const [start, end] = [mission.escort.from + tail, mission.escort.to + head].map(along => Math.max(along, 0) / length * samples.length);
  return samples.slice(start, end).map(({ x, z }) => [x, z]);
};

const inReach = ({ area }, spots, path, margin = 0) => {
  const min = Math.ceil(Math.max(...spots.map(([x, z]) => Math.hypot(x, z))) + margin + tactics.contactRange);
  return min > area ? problem('outOfReach', path, { min }) : [];
};

const missionSense = (mission, map) => {
  const { escort, objective, groups, radio } = mission;
  const cars = mission.vehicles;
  const road = escort && Object.hasOwn(map.roads, escort.road) && map.roads[escort.road];
  const route = road && createPath(road.points);
  const length = route ? route.length : 0;
  const triggers = [
    ...radio.map(({ when }, i) => [when, `radio[${i}].when`]),
    ...groups.map(({ when }, i) => [when, `groups[${i}].when`]),
    ...cars.map(({ when }, i) => [when, `vehicles[${i}].when`]),
  ].filter(([when]) => when?.route !== undefined);
  return [
    ...!escort && !objective ? problem('noObjective', 'objective') : [],
    ...escort && !road ? problem('unknown', 'escort.road', { value: escort.road, options: Object.keys(map.roads).join(', ') }) : [],
    ...road && escort.to > length ? problem('pastRoad', 'escort.to', { max: Math.floor(length) }) : [],
    ...escort && escort.from >= escort.to ? problem('backwards', 'escort.from') : [],
    ...triggers.flatMap(([{ route }, path]) => !escort ? problem('routeWithoutEscort', path) : road && route > length ? problem('pastRoad', path, { max: Math.floor(length) }) : []),
    ...route ? inReach(map, marched(mission, route), 'escort.from') : [],
    ...objective ? placed(map, objective, 'objective') : [],
    ...goalSense(mission, map),
    ...groups.flatMap(({ kind, at, radius, order, when, road: along, inner }, i) => [
      ...placed(map, at, `groups[${i}].at`),
      ...isPosted(groups[i]) && order !== 'advance' ? Object.entries({ at, ...inner && { inner } }).flatMap(([name, post]) => inReach(map, [post], `groups[${i}].${name}`, radius)) : [],
      ...inner ? placed(map, inner, `groups[${i}].inner`) : [],
      ...knownRoad(map, along, `groups[${i}].road`),
      ...people[kind].arms && order && startOrders[order] !== Boolean(when) ? problem(when ? 'needlessTrigger' : 'missingTrigger', `groups[${i}]`, { order }) : [],
      ...arrivalSense(groups[i], map, `groups[${i}].arrival`),
    ]),
    ...cars.flatMap(({ kind, at, offset, road: along, voyage }, i) => {
      const path = `vehicles[${i}]`;
      if (Boolean(at) === (offset !== undefined)) return problem('vehiclePlace', path);
      if (!at && vehicles[kind].side !== 'friendly') return problem('foreignConvoy', path);
      if (at) return [
        ...placed(map, at, `${path}.at`, vehicles[kind]),
        ...knownRoad(map, along, `${path}.road`),
        ...vehicles[kind].side === 'friendly' && !voyage ? inReach(map, [at], `${path}.at`) : [],
        ...voyage ? [...placed(map, voyage.gangway, `${path}.voyage.gangway`), ...voyage.course.flatMap((spot, n) => placed(map, spot, `${path}.voyage.course[${n}]`, vehicles[kind]))] : [],
      ];
      return escort ? [] : problem('convoyWithoutEscort', path);
    }),
  ];
};

const under = (prefix, problems) => problems.map(item => ({ ...item, path: `${prefix}.${item.path}` }));
const orElse = (problems, next) => problems.length ? problems : next();

const mapStructure = map => orElse(mapShape(map, ''), () => mapBudget(map));
const missionStructure = (mission, radioKeys) => orElse(missionShape(radioKeys)(mission, ''), () => sum(mission.groups, group => group.count) > limits.people ? problem('tooManyPeople', 'groups', { max: limits.people }) : []);

export const checkStructure = ({ map, mission }, radioKeys) => [...under('map', mapStructure(map)), ...under('mission', missionStructure(mission, radioKeys))].slice(0, limits.problems);
export const checkSense = ({ map, mission }) => [...under('map', mapSense(map)), ...under('mission', missionSense(mission, map))].slice(0, limits.problems);
export const validateMap = map => orElse(mapStructure(map), () => mapSense(map));
export const validatePair = (pair, radioKeys) => orElse(checkStructure(pair, radioKeys), () => checkSense(pair));
