import { hasWindows, models } from '../config/assets.js';
import { conditionTypes } from '../config/conditions.js';
import { buildings, lifts as liftRules } from '../config/destruction.js';
import { goalNumbers, goalOptions } from '../config/goals.js';
import { crops } from '../config/ground.js';
import { languages } from '../config/languages.js';
import { limits } from '../config/limits.js';
import { people } from '../config/people.js';
import { surfaces } from '../config/scene.js';
import { arrivals, startOrders, tactics } from '../config/tactics.js';
import { vehicles } from '../config/vehicles.js';
import { weathers } from '../config/weather.js';
import { housesAt, isAt, isBreakable, isHouse, isMarked, isProp, targetsOf } from '../core/marks.js';
import { furnish } from '../maps/furnish.js';
import { createPath } from '../world/paths.js';
import { bank, depthInside, iceDepth, outlinesOf, waterDepth, watersOf } from '../world/polygon.js';
import { heightAlong } from '../world/slopes.js';
import { areaOf, isContract, isFree } from './order.js';
import { escortsOf } from './stages.js';
import { isOwnLine } from './texts.js';

export const idPattern = /^(?!(?:con|prn|aux|nul|com\d|lpt\d|local)$)[a-z][a-z0-9-]{0,23}$/;
export const radioKeysOf = texts => Object.keys(texts).filter(key => key.startsWith('radio'));
export const lossKeysOf = texts => Object.keys(texts).filter(key => /^lost[A-Z]/.test(key));
export const riskKeysOf = texts => Object.keys(texts).filter(key => /^risk[A-Z]/.test(key));
export const transports = ['vehicle', 'train', 'foot'];
export const sides = ['friendly', 'hostile'];
export const escorts = Object.keys(people).filter(kind => people[kind].arms && people[kind].side === 'friendly');

const problem = (code, path, values) => [{ code, path, ...values }];
const short = value => String(typeof value === 'object' ? JSON.stringify(value) : value).slice(0, 40);
const isObject = value => typeof value === 'object' && value !== null && !Array.isArray(value);

const number = ([min, max]) => (value, path) => Number.isFinite(value) && value >= min && value <= max ? [] : problem('number', path, { min, max, value: short(value) });
const whole = ([min, max]) => (value, path) => Number.isInteger(value) && value >= min && value <= max ? [] : problem('whole', path, { min, max, value: short(value) });
const oneOf = options => (value, path) => options.includes(value) ? [] : problem('unknown', path, { value: short(value), options: options.join(', ') });
const id = (value, path) => typeof value === 'string' && idPattern.test(value) ? [] : problem('id', path, { value: short(value) });
const flag = oneOf([true, false]);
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
export const checks = { number, whole, oneOf, flag, tuple, list, shape };

const celsius = number(limits.celsius);
const [albedo, light, direction] = [limits.albedo, limits.light, limits.direction].map(number);
const sky = {
  required: { kind: oneOf(Object.keys(weathers)), strength: number(limits.strength) },
  optional: { gusts: number(limits.gusts), lightning: number(limits.lightning), squall: shape({ turn: number(limits.turn), width: number(limits.squallWidth), speed: number(limits.squallSpeed), passes: list(number(limits.trigger), limits.passes) }) },
};
const climate = shape({
  ground: number(limits.ground), road: celsius, water: celsius, contrast: number(limits.contrast), shade: number(limits.shade), window: tuple(celsius, celsius),
  albedo: shape({ land: albedo, road: albedo, water: albedo }),
  light: shape({ moon: light, from: tuple(direction, number(limits.moonHeight), direction), sky: light, window: tuple(light, light) }, { lit: number(limits.lit) }),
}, { weather: shape(sky.required, { ...sky.optional, snowRoofs: flag }) });

const coordinate = number([-limits.size[1], limits.size[1]]);
const point = tuple(coordinate, coordinate);
const shoreline = list(point, limits.seaPoints);
const model = oneOf(Object.keys(models));
export const wagons = Object.keys(buildings).filter(key => buildings[key].long && models[key].kind === 'rail');

const thing = shape({ model, x: coordinate, z: coordinate, turn: number(limits.turn) }, { scars: shape({ side: number(limits.turn), rooms: whole(limits.scars) }), lit: number(limits.lit) });

const mapShape = shape({
  size: number(limits.size), seed: whole(limits.seed), area: number(limits.area), relief: number(limits.relief), climate,
  roads: record(shape({ width: number(limits.roadWidth), points: list(point, limits.roadPoints) }, { surface: oneOf(surfaces), tram: flag, lamps: flag, hidden: flag, heights: list(tuple(number(limits.trigger), number(limits.wayHeight)), limits.heights) }), limits.roads),
  stamps: list(shape({ x: coordinate, z: coordinate, radius: number(limits.stampRadius), height: number(limits.stampHeight) }), limits.stamps),
  sea: nullable(shape({ depth: number(limits.seaDepth), shore: number(limits.shore), points: shoreline }, { ponds: list(shoreline, limits.ponds) })),
  vegetation: list(shape({ model, density: number(limits.density), clear: number(limits.clear) }, { near: number(limits.near), zone: tuple(coordinate, coordinate, number(limits.zoneRadius)) }), limits.layers),
  objects: list(thing, limits.objects),
}, {
  rails: record(list(point, limits.roadPoints), limits.rails),
  waterways: record(list(point, limits.roadPoints), limits.waterways),
  squares: list(shape({ x: coordinate, z: coordinate, radius: number(limits.squareRadius) }, { island: number(limits.island), lamps: flag }), limits.squares),
  fields: list(shape({ crop: oneOf(Object.keys(crops)), turn: number(limits.turn), points: list(point, limits.fieldPoints) }), limits.fields),
  yards: list(shape({ turn: number(limits.turn), points: list(point, limits.fieldPoints) }, { height: number(limits.wayHeight) }), limits.yards),
  lakes: record(shape({ level: number(limits.lakeLevel), points: shoreline }, { depth: number(limits.seaDepth) }), limits.lakes),
  ice: list(shape({ points: shoreline }, { holds: number(limits.holds) }), limits.ice),
});

const markConditions = Object.keys(conditionTypes).filter(name => conditionTypes[name].takes === 'mark');
const valueChecks = { seconds: number(limits.trigger), metres: number(limits.trigger), stage: id, mark: id };
const triggerOf = (types, empty) => (value, path) => [
  ...shape({}, Object.fromEntries(types.map(([name, { takes }]) => [name, valueChecks[takes]])))(value, path),
  ...isObject(value) && !Object.keys(value).length ? problem(empty, path) : [],
];
const trigger = triggerOf(Object.entries(conditionTypes), 'emptyTrigger');
const wrecking = triggerOf(Object.entries(conditionTypes).filter(([, { wrecks }]) => wrecks), 'alreadyMet');

const goalShape = keys => Object.fromEntries(keys.map(key => [key, number(limits.goal[key])]));
const goal = (value, path) => {
  const type = isObject(value) && Object.hasOwn(goalNumbers, value.type) ? value.type : null;
  if (!type) return oneOf(Object.keys(goalNumbers))(value?.type, `${path}.type`);
  return shape({ type: () => [], ...goalShape(Object.keys(goalNumbers[type])) }, goalShape(goalOptions[type] ?? []))(value, path);
};
const freeFire = shape({ type: () => [] });
const wreckingOrder = shape({
  type: () => [], wins: wrecking, spares: list(id, limits.spares), thrifty: whole(limits.shells),
  shells: shape({ g105: whole(limits.shells) }, { g40: whole(limits.shells) }),
}, { unbreakable: list(oneOf(Object.keys(models).filter(name => isProp({ model: name }))), limits.unbreakable) });

const on = oneOf([true]);
const wind = tuple(number(limits.wind), number(limits.wind));
const departure = (value, path) => (isObject(value) ? trigger : number(limits.trigger))(value, path);
const section = { road: id, from: number(limits.trigger), to: number(limits.trigger) };
const stage = shape({ id }, { when: trigger, goal, objective: point, area: number(limits.area), escort: shape(section, { boards: on }), transport: oneOf(transports), blackout: on, signalsOff: on, waits: on, quench: id, weather: nullable(shape(sky.required, sky.optional)), wind });
const step = (value, path) => (Array.isArray(value) ? list(stage, limits.branches) : stage)(value, path);

const messages = texts => list(shape({ when: trigger, say: oneOf(radioKeysOf(texts)) }), limits.radio);
const marked = record(shape({ at: point, radius: number(limits.radius) }, { models: list(model, limits.markModels) }), limits.marks);

// What can happen to a place. Missions and contracts take the same, so a new field belongs here once.
const events = texts => ({
  marks: marked,
  wind,
  grain: whole(limits.grain),
  fires: list(shape({ when: trigger, at: point, radius: number(limits.fireRadius) }), limits.fires),
  losses: list(shape({ when: trigger, say: oneOf(lossKeysOf(texts)) }, { until: trigger }), limits.losses),
  lifts: list(shape({ span: id, when: trigger, seconds: number(limits.liftTime) }), limits.lifts),
  floods: list(shape({ lake: id, when: trigger, to: number(limits.lakeLevel), seconds: number(limits.floodTime) }, { from: point, alarm: trigger, people: oneOf(riskKeysOf(texts)), bursts: id, pours: shape({ width: number(limits.pourWidth), points: list(tuple(coordinate, coordinate, number(limits.wayHeight)), limits.pourPoints) }) }), limits.floods),
  breaks: list(shape({ when: trigger, points: list(point, limits.breakPoints), width: number(limits.breakWidth), speed: number(limits.breakSpeed) }), limits.breaks),
});

// Free fire has no end, so nothing in it can be lost.
const contractShape = texts => (contract, path) => {
  const { losses, grain, ...harmless } = events(texts);
  const isOrder = Object.keys(contract.goal).length > 1;
  return shape({
    map: id, objects: list(thing, limits.extras), objective: point, radio: messages(texts), goal: isOrder ? wreckingOrder : freeFire,
  }, { ...harmless, ...isOrder && { losses, grain } })(contract, path);
};

const missionShape = texts => shape({
  map: id, victims: whole(limits.victims), goal, radio: messages(texts),
  groups: list(shape(
    { kind: oneOf(Object.keys(people)), count: whole(limits.count), at: point, radius: number(limits.radius) },
    { order: oneOf(Object.keys(startOrders)), when: trigger, road: id, until: number(limits.trigger), arrival: oneOf(arrivals), stop: number(limits.trigger), ride: shape({ train: id, wagon: whole(limits.wagon) }), sector: point, inner: point, retreat: trigger, white: on },
  ), limits.groups),
  vehicles: list(shape(
    { kind: oneOf(Object.keys(vehicles)) },
    { offset: number(limits.offset), at: point, turn: number(limits.turn), when: trigger, road: id, waterway: id, cuts: number(limits.cuts), voyage: shape({ departs: departure, gangway: point, course: list(point, limits.course) }, { wait: number(limits.trigger), detour: shape({ when: trigger, from: number(limits.trigger), until: number(limits.trigger), course: list(point, limits.course) }) }) },
  ), limits.vehicles),
}, {
  escort: shape({
    road: id, from: number(limits.trigger), to: number(limits.trigger), pace: number(limits.pace), kind: oneOf(escorts),
    teams: list(shape({ name: id, count: whole(limits.teamCount), ahead: number(limits.ahead), lateral: number(limits.lateral) }, { needed: whole(limits.teamCount) }), limits.teams),
  }),
  ...events(texts),
  objective: point,
  trains: list(shape(
    { id, side: oneOf(sides), rail: id, at: number(limits.trigger), speed: number(limits.trainSpeed), wagons: list(oneOf(wagons), limits.wagons) },
    { stop: number(limits.trigger), to: number(limits.trigger), when: trigger, brakes: on, voyage: shape({ departs: departure, gangway: point }, { wait: number(limits.trigger), to: number(limits.trigger) }) },
  ), limits.trains),
  haven: id,
  stages: list(step, limits.stages),
});

const sum = (items, value) => items.reduce((total, item, i) => total + value(item, i), 0);

const lineLength = points => sum(points.slice(1), ([x, z], i) => Math.hypot(x - points[i][0], z - points[i][1]));
export const hectares = points => Math.abs(sum(points, ([x, z], i) => points.at(i - 1)[0] * z - x * points.at(i - 1)[1])) / 20000;
const roadsLength = ({ roads }) => sum(Object.values(roads), ({ points }) => lineLength(points));
const plantCount = map => sum(map.vegetation, ({ density, near, zone }) => density / 10000 * (zone ? Math.PI * zone[2] ** 2 : near ? roadsLength(map) * near * 2 : map.size ** 2));

const mapBudget = map => [
  ...roadsLength(map) > limits.roadsLength ? problem('roadsTooLong', 'roads', { max: limits.roadsLength }) : [],
  ...sum(Object.values(map.rails ?? {}), lineLength) > limits.railsLength ? problem('railsTooLong', 'rails', { max: limits.railsLength }) : [],
  ...sum(map.fields ?? [], ({ points }) => hectares(points)) > limits.fieldsArea ? problem('fieldsTooLarge', 'fields', { max: limits.fieldsArea }) : [],
  ...sum(map.yards ?? [], ({ points }) => hectares(points)) > limits.yardsArea ? problem('yardsTooLarge', 'yards', { max: limits.yardsArea }) : [],
  ...sum(Object.values(map.waterways ?? {}), lineLength) > limits.waterwaysLength ? problem('waterwaysTooLong', 'waterways', { max: limits.waterwaysLength }) : [],
  ...plantCount(map) > limits.plants ? problem('tooManyPlants', 'vegetation', { max: limits.plants }) : [],
];

const depthOf = (map, x, z) => Math.max(...watersOf(map).map(outline => depthInside(outline, x, z)));

const placed = (map, [x, z], path, { margin = 0, shore = 0, afloat = false } = {}) => {
  if (Math.max(Math.abs(x), Math.abs(z)) > map.size / 2 + margin) return problem('outside', path);
  const depth = depthOf(map, x, z);
  if (afloat) return depth > 0 ? [] : problem('ashore', path);
  if (shore > 0 && map.yards?.some(({ height, points }) => height !== undefined && depthInside(points, x, z) > 0)) return [];
  return depth > -shore && iceDepth(map, x, z) <= 0 ? problem('inSea', path) : [];
};
const flooded = ({ lakes = {}, ...map }, isFull) => ({ ...map, lakes: Object.fromEntries(Object.entries(lakes).map(([name, lake]) => [name, { ...lake, depth: lake.depth || Number(isFull(name)) }])) });
const manned = (map, at, path, vehicle) => placed(map, at, path, { shore: bank, ...vehicle });

const knownRoad = ({ roads }, road, path) => road === undefined || Object.hasOwn(roads, road) ? [] : problem('unknown', path, { value: road, options: Object.keys(roads).join(', ') });

export const mayCarry = ({ kind }) => vehicles[kind].side === 'friendly' && !vehicles[kind].arms;
export const mayJoinConvoy = ({ kind }) => vehicles[kind].side === 'friendly' && !vehicles[kind].afloat;
export const hasCarrier = (items, except) => items.some(item => item !== except && item.voyage);
export const transportOf = ({ vehicles: cars = [] }) => cars.find(({ at, voyage }) => at && voyage);

const isPosted = ({ kind, arrival, ride }) => people[kind].side === 'friendly' && arrival !== 'truck' && !ride;
export const columnOf = ({ escort, vehicles: cars }) => {
  const places = [0, ...escort.teams.flatMap(({ ahead, count }) => [ahead, ahead - (count - 1) * tactics.spacing]), ...cars.flatMap(({ offset }) => offset ?? [])];
  return { tail: Math.min(...places), head: Math.max(...places) };
};
const headcount = (groups, wanted) => sum(groups.filter(wanted), group => group.count);

const available = mission => {
  const { goal, escort, groups, vehicles: cars, trains = [] } = mission;
  const defenders = headcount(groups, isPosted);
  const squad = escort ? sum(escort.teams, team => team.count) : 0;
  const civilians = headcount(groups, ({ kind, when }) => !people[kind].arms && when);
  const fleet = side => cars.filter(({ kind }) => vehicles[kind].side === side && !vehicles[kind].arms);
  return {
    escort: { squad, vehicles: cars.filter(car => car.offset !== undefined).length },
    evacuation: { civilians, defenders: goal.squad ? defenders : defenders + squad, squad: escortsOf(mission).some(({ boards }) => boards) ? squad : 0 },
    defense: { defenders: defenders + squad, vehicles: fleet('friendly').length },
    rescue: { civilians, squad },
    demolition: { defenders: defenders + squad },
    intercept: { escaped: fleet('hostile').filter(({ road }) => road).length + trains.filter(({ side, stop }) => side === 'hostile' && stop === undefined).length, squad },
  };
};

const hasTransport = ({ vehicles: cars = [], trains = [] }) => {
  const counts = [cars, trains].map(list => list.filter(({ voyage }) => voyage).length);
  return Math.max(...counts) === 1;
};

const orderSense = (mission, { objects }) => {
  if (isFree(mission)) return [];
  const { goal: { spares, shells, thrifty, unbreakable = [] }, marks = {} } = mission;
  const targets = targetsOf(mission, objects);
  return [
    ...thrifty > shells.g105 ? problem('tooThrifty', 'goal.thrifty', { max: shells.g105 }) : [],
    ...spares.flatMap((name, i) => oneOf(Object.keys(marks))(name, `goal.spares[${i}]`)),
    ...unbreakable.flatMap((name, i) => oneOf([...new Set(objects.map(({ model }) => model))])(name, `goal.unbreakable[${i}]`)),
    ...spares.flatMap((name, i) => Object.hasOwn(marks, name) && targets.some(house => isMarked(marks[name], house)) ? problem('sparedTarget', `goal.spares[${i}]`) : []),
  ];
};

const goalSense = (mission, { objects }) => {
  const { goal, escort } = mission;
  return [
    ...Object.entries(available(mission)[goal.type]).filter(([key, most]) => goal[key] > most).flatMap(([key]) => problem('goalTooHigh', `goal.${key}`)),
    ...goal.type === 'escort' && !escort ? problem('noEscort', 'escort') : [],
    ...goal.type === 'evacuation' && !hasTransport(mission) ? problem('noFerry', 'vehicles') : [],
    ...goal.type === 'rescue' && !mission.haven && !hasTransport(mission) ? problem('noHaven', 'goal.type') : [],
    ...goal.type === 'demolition' && !objects.some(({ model }) => buildings[model]?.charge) ? problem('noTargets', 'goal.type') : [],
  ];
};

const narrow = ([low, high], path) => low < high ? [] : problem('narrow', path);

const looseEnds = ({ size, roads, yards = [] }) => {
  const [slack, reach] = limits.looseEnd;
  const paths = Object.entries(roads).map(([name, { width, points }]) => ({ name, width, points, ...createPath(points) }));
  return paths.flatMap(road => [0, road.points.length - 1].flatMap(i => {
    const [x, z] = road.points[i];
    if (Math.max(Math.abs(x), Math.abs(z)) > size / 2 || yards.some(({ points }) => depthInside(points, x, z) > 0)) return [];
    const near = paths.filter(other => other !== road && other.nearest({ x, z }).gap - other.width / 2 < reach);
    const tip = road.samples.filter(spot => Math.hypot(spot.x - x, spot.z - z) < reach);
    const joined = near.some(other => tip.some(spot => other.nearest(spot).gap <= Math.max(road.width, other.width) / 2 + slack));
    return near.length && !joined ? problem('looseEnd', `roads.${road.name}.points[${i}]`, { road: near[0].name }) : [];
  }));
};

const lineSense = (map, points, path) => [
  ...lineLength(points) ? [] : problem('pointRoad', `${path}[0]`),
  ...points.flatMap((at, i) => placed(map, at, `${path}[${i}]`, { margin: limits.roadMargin })),
];

const waterSense = (map, points, path) => {
  const strays = points.flatMap((spot, i) => placed(map, spot, `${path}[${i}]`, { afloat: true }));
  return strays.length || createPath(points).samples.every(({ x, z }) => depthOf(map, x, z) > 0) ? strays : problem('ashore', path);
};

const heightSense = ({ heights, points }, path) => {
  if (!heights) return [];
  const { length } = createPath(points);
  return heights.flatMap(([metre, height], i) => {
    const [before, low] = heights[i - 1] ?? [];
    return [
      ...metre <= before ? problem('backwards', `${path}[${i}]`) : [],
      ...metre > length ? problem('pastRoad', `${path}[${i}]`, { max: Math.floor(length) }) : [],
      ...Math.abs(height - low) > (metre - before) * limits.grade ? problem('tooSteep', `${path}[${i}]`, { max: limits.grade * 100 }) : [],
    ];
  });
};

export const isSpan = ({ model: kind }) => Boolean(buildings[kind]?.rises);

const spanSense = ({ objects }) => objects.flatMap((span, i) => {
  if (!isSpan(span)) return [];
  const towers = objects.filter(({ model: kind, x, z }) => buildings[kind]?.hoist && Math.hypot(x - span.x, z - span.z) < liftRules.reach);
  return towers.length < 2 ? problem('noTowers', `objects[${i}]`, { max: liftRules.reach }) : [];
});

const ashore = map => ({ ...map, ice: [] });

const iceSense = ({ sea, ice = [] }) => {
  if (!sea) return ice.length ? problem('iceWithoutSea', 'ice') : [];
  const shore = outlinesOf(sea).flat();
  return ice.flatMap(({ points }, i) => points.some(([x, z]) => waterDepth(sea, x, z) > 0) || shore.some(([x, z]) => depthInside(points, x, z) > 0) ? [] : problem('dryIce', `ice[${i}]`));
};

const thingSense = (map, things) => things.flatMap((item, i) => {
  const { model: kind, x, z, scars, lit } = item;
  return [
    ...placed(isHouse(item) ? ashore(map) : map, [x, z], `objects[${i}]`, { afloat: models[kind].afloat || isSpan(item) }),
    ...scars && !isHouse(item) ? problem('noFrame', `objects[${i}].scars`) : [],
    ...lit !== undefined && !hasWindows(kind) ? problem('noWindows', `objects[${i}].lit`) : [],
  ];
});

const mapSense = map => [
  ...iceSense(map),
  ...narrow(map.climate.window, 'climate.window'),
  ...narrow(map.climate.light.window, 'climate.light.window'),
  ...map.area > map.size / 2 ? problem('areaTooBig', 'area', { max: map.size / 2 }) : [],
  ...Object.entries(map.roads).flatMap(([name, { points }]) => lineSense(map, points, `roads.${name}.points`)),
  ...Object.entries(map.rails ?? {}).flatMap(([name, points]) => lineSense(map, points, `rails.${name}`)),
  ...Object.entries(map.waterways ?? {}).flatMap(([name, points]) => waterSense(flooded(map, () => true), points, `waterways.${name}`)),
  ...Object.entries(map.roads).flatMap(([name, road]) => heightSense(road, `roads.${name}.heights`)),
  ...looseEnds(map),
  ...Object.entries(map.roads).flatMap(([name, { surface, tram }]) => !surface && tram ? problem('needAsphalt', `roads.${name}.points[0]`) : []),
  ...(map.squares ?? []).flatMap(({ x, z }, i) => placed(ashore(map), [x, z], `squares[${i}]`)),
  ...(map.fields ?? []).flatMap(({ points }, i) => points.flatMap((at, n) => placed(ashore(map), at, `fields[${i}].points[${n}]`))),
  ...(map.yards ?? []).flatMap(({ points }, i) => points.flatMap((at, n) => placed(ashore(map), at, `yards[${i}].points[${n}]`, { shore: -limits.quay }))),
  ...thingSense(map, map.objects),
  ...spanSense(map),
];

const arrivalSense = ({ kind, order, road, arrival }, { objects }, path) => {
  if (!arrival) return [];
  if (!people[kind].arms || order !== 'advance') return problem('arrivalOrder', path);
  if (arrival === 'truck') return road ? [] : problem('arrivalRoad', path);
  return objects.some(({ model }) => buildings[model]?.shelter) ? [] : problem('noShelter', path);
};

const untilSense = ({ order, road, until }, { roads }, path) => {
  if (until === undefined) return [];
  if (order !== 'advance' || !Object.hasOwn(roads, road)) return problem('untilRoad', path);
  const { length } = createPath(roads[road].points);
  return until > length ? problem('pastRoad', path, { max: Math.floor(length) }) : [];
};

const stopSense = ({ at: [x, z], road, arrival, stop }, { roads }, path) => {
  if (stop === undefined) return [];
  if (arrival !== 'truck') return problem('stopWithoutTruck', path);
  if (!Object.hasOwn(roads, road)) return [];
  const { length, nearest } = createPath(roads[road].points);
  if (stop > length) return problem('pastRoad', path, { max: Math.floor(length) });
  return nearest({ x, z }).along >= stop ? problem('backwards', path) : [];
};

const marched = (mission, { samples, step }) => {
  const { tail, head } = columnOf(mission);
  const [start, end] = [mission.escort.from + tail, mission.escort.to + head].map(along => Math.max(along, 0) / step);
  return samples.slice(start, end).map(({ x, z }) => [x, z]);
};

const inReach = ({ area }, spots, path, margin = 0) => {
  const min = Math.ceil(Math.max(...spots.map(([x, z]) => Math.hypot(x, z))) + margin + tactics.contactRange);
  return min > area ? problem('outOfReach', path, { min }) : [];
};

const rideSense = ({ kind, order, when, arrival, ride }, trains, path) => {
  if (!ride) return [];
  const train = trains.find(({ id: name }) => name === ride.train);
  return [
    ...train ? [] : problem('unknown', `${path}.ride.train`, { value: ride.train, options: trains.map(({ id: name }) => name).join(', ') }),
    ...train && ride.wagon > train.wagons.length ? problem('noWagon', `${path}.ride.wagon`, { max: train.wagons.length }) : [],
    ...people[kind].arms && order !== 'advance' ? problem('arrivalOrder', `${path}.ride`) : [],
    ...people[kind].arms || when ? [] : problem('missingTrigger', path),
    ...arrival ? problem('twoArrivals', `${path}.ride`) : [],
  ];
};

const secondVoyage = (items, i, path) => items[i].voyage && hasCarrier(items.slice(0, i)) ? problem('secondVoyage', `${path}.voyage`) : [];

const trainSense = ({ id: name, side, rail, at, stop = Infinity, to, when, voyage }, i, { trains }, map) => {
  const path = `trains[${i}]`;
  const { rails = {} } = map;
  if (!Object.hasOwn(rails, rail)) return problem('unknown', `${path}.rail`, { value: rail, options: Object.keys(rails).join(', ') });
  const { length } = createPath(rails[rail]);
  return [
    ...trains.findIndex(train => train.id === name) < i ? problem('sameTrain', `${path}.id`) : [],
    ...at >= Math.min(stop, voyage?.to ?? length, length) ? problem('backwards', `${path}.at`) : [],
    ...[['stop', stop], ['to', to], ['voyage.to', voyage?.to]].flatMap(([key, place]) => place < Infinity && place > length ? problem('pastRoad', `${path}.${key}`, { max: Math.floor(length) }) : []),
    ...voyage && (stop < Infinity || to !== undefined || when) ? problem('voyageStop', `${path}.voyage`) : [],
    ...to !== undefined && (stop < Infinity || to === at) ? problem('backwards', `${path}.to`) : [],
    ...voyage && side !== 'friendly' ? problem('foreignVoyage', `${path}.voyage`) : [],
    ...secondVoyage(trains, i, path),
    ...voyage ? manned(map, voyage.gangway, `${path}.voyage.gangway`) : [],
  ];
};

const routeOf = ({ roads }, { road }) => Object.hasOwn(roads, road) ? createPath(roads[road].points) : null;

const teamSense = ({ teams }) => teams.flatMap(({ name, count, needed }, i) => [
  ...teams.findIndex(team => team.name === name) < i ? problem('sameTeam', `escort.teams[${i}].name`) : [],
  ...needed > count ? problem('goalTooHigh', `escort.teams[${i}].needed`) : [],
]);

const sectionSense = (mission, map) => {
  const { road, from, to } = mission.escort;
  const route = routeOf(map, mission.escort);
  return [
    ...knownRoad(map, road, 'escort.road'),
    ...route && to > route.length ? problem('pastRoad', 'escort.to', { max: Math.floor(route.length) }) : [],
    ...from >= to ? problem('backwards', 'escort.from') : [],
    ...route ? inReach(map, marched(mission, route), 'escort.from') : [],
  ];
};

const redirectSense = (mission, escort, map) => {
  if (!mission.escort) return problem('noEscort', 'escort');
  return [
    ...escort.road !== mission.escort.road && mission.vehicles.some(({ offset }) => offset !== undefined) ? problem('convoyRoad', 'escort.road') : [],
    ...escort.boards && !hasTransport(mission) ? problem('noFerry', 'escort.boards') : [],
    ...sectionSense({ ...mission, escort: { ...mission.escort, ...escort } }, map),
  ];
};

export const placesOf = ({ stages = [] }) => stages.flatMap((step, turn) => [step].flat().map((stage, i) => ({ stage, turn, path: `stages[${turn}]${Array.isArray(step) ? `[${i}]` : ''}` })));

const stageSense = (mission, map) => placesOf(mission).flatMap(({ stage: { id: name, goal, objective, area, escort, transport, quench }, path }, i, all) => [
  ...all.findIndex(({ stage }) => stage.id === name) < i ? problem('sameStage', `${path}.id`) : [],
  ...goal ? under(path, goalSense({ ...mission, goal }, map)) : [],
  ...objective ? mission.escort ? problem('squadObjective', `${path}.objective`) : placed(map, objective, `${path}.objective`) : [],
  ...area > map.size / 2 ? problem('areaTooBig', `${path}.area`, { max: map.size / 2 }) : [],
  ...escort ? under(path, redirectSense(mission, escort, map)) : [],
  ...quench ? oneOf(Object.keys(mission.marks ?? {}))(quench, `${path}.quench`) : [],
  ...transport === 'foot' ? mission.haven ? [] : problem('noHaven', `${path}.transport`) : transport && !mission[`${transport}s`]?.some(({ voyage }) => voyage) ? problem('noFerry', `${path}.transport`) : [],
]);

export const triggersOf = mission => {
  const { goal, radio, losses = [], groups = [], vehicles: cars = [], trains = [], lifts = [], floods = [], breaks = [], fires = [] } = mission;
  const stages = placesOf(mission);
  const before = last => stages.filter(({ turn }) => turn < last).map(({ stage }) => stage.id);
  const every = before(Infinity);
  return [
    { when: goal.wins, path: 'goal.wins', known: every },
    ...radio.map(({ when }, i) => ({ when, path: `radio[${i}].when`, known: every })),
    ...losses.flatMap(({ when, until }, i) => [[when, 'when'], [until, 'until']].map(([when, field]) => ({ when, path: `losses[${i}].${field}`, known: every }))),
    ...groups.flatMap(({ when, retreat }, i) => [[when, 'when'], [retreat, 'retreat']].map(([when, field]) => ({ when, path: `groups[${i}].${field}`, known: every }))),
    ...cars.map(({ when }, i) => ({ when, path: `vehicles[${i}].when`, known: every })),
    ...cars.flatMap(({ voyage }, i) => [[voyage?.departs, 'departs'], [voyage?.detour?.when, 'detour.when']].map(([when, field]) => ({ when, path: `vehicles[${i}].voyage.${field}`, known: every }))),
    ...trains.map(({ when }, i) => ({ when, path: `trains[${i}].when`, known: every })),
    ...trains.map(({ voyage }, i) => ({ when: voyage?.departs, path: `trains[${i}].voyage.departs`, known: every })),
    ...lifts.map(({ when }, i) => ({ when, path: `lifts[${i}].when`, known: every })),
    ...floods.flatMap(({ when, alarm }, i) => [[when, 'when'], [alarm, 'alarm']].map(([when, field]) => ({ when, path: `floods[${i}].${field}`, known: every }))),
    ...breaks.map(({ when }, i) => ({ when, path: `breaks[${i}].when`, known: every })),
    ...fires.map(({ when }, i) => ({ when, path: `fires[${i}].when`, known: every })),
    ...stages.map(({ stage: { id: begins, when }, turn, path }) => ({ when, path: `${path}.when`, known: before(turn), begins })),
  ].filter(({ when }) => isObject(when));
};

const waterwayOf = ({ waterways = {} }, { waterway }) => Object.hasOwn(waterways, waterway) ? waterways[waterway] : null;
export const berthOf = (map, car) => waterwayOf(map, car)?.at(-1) ?? car.at;
export const voyageLine = (map, car) => [berthOf(map, car), ...car.voyage.course];

// What the mission or the map must have before a condition can be met. One without a code must be at the mark itself, and markSense looks there.
export const needs = {
  escort: { isMet: ({ escort }) => Boolean(escort), code: 'routeWithoutEscort' },
  voyage: { isMet: mission => Boolean(transportOf(mission)), code: 'voyageWithoutFerry' },
  wayOut: { isMet: mission => Boolean(mission.haven) || hasTransport(mission), code: 'noHaven' },
  ice: { isMet: (_, { ice }) => ice?.length > 0, code: 'noIce' },
  hostileTrain: { isMet: ({ trains = [] }) => trains.some(({ side }) => side === 'hostile'), code: 'noTrain' },
  span: { isMet: (_, { objects }) => objects.some(isSpan) },
  flood: { isMet: ({ floods }) => floods?.length > 0 },
  grain: { isMet: (_, { fields = [] }) => fields.some(({ crop }) => crops[crop].burns) },
};

const needSense = (when, mission, map, path) => [...new Set(Object.keys(when).map(name => needs[conditionTypes[name].needs]))]
  .flatMap(need => need?.code && !need.isMet(mission, map) ? problem(need.code, path) : []);

const triggerSense = (mission, map) => {
  const { escort, marks = {} } = mission;
  const transport = transportOf(mission);
  const sailing = transport && createPath(voyageLine(map, transport)).length;
  const sectionOf = name => placesOf(mission).find(({ stage }) => stage.id === name)?.stage.escort;
  return triggersOf(mission).flatMap(({ when, path, known, begins }) => {
    const end = sectionOf(when.stage)?.to ?? Math.max(...[escort, ...known.map(sectionOf)].flatMap(section => section?.to ?? []));
    return [
      ...needSense(when, mission, map, path),
      ...escort && when.route > end ? problem('pastSection', path, { max: end }) : [],
      ...when.voyage > sailing ? problem('pastRoad', path, { max: Math.floor(sailing) }) : [],
      ...when.stage === undefined ? [] : oneOf(known)(when.stage, `${path}.stage`),
      ...when.after === undefined || when.stage || begins ? [] : problem('afterWithoutStage', path),
      ...markConditions.filter(name => when[name] !== undefined).flatMap(name => oneOf(Object.keys(marks))(when[name], `${path}.${name}`)),
    ];
  });
};

const isByGrain = ({ fields = [] }, { at: [x, z], radius }) => fields.some(({ crop, points }) => crops[crop].burns && depthInside(points, x, z) > -radius);

const grainSense = (mission, map) => [
  ...(mission.fires ?? []).flatMap((fire, i) => isByGrain(map, fire) ? [] : problem('noGrain', `fires[${i}]`)),
  ...mission.grain && !needs.grain.isMet(mission, map) ? problem('noGrain', 'grain') : [],
];

const markSense = (mission, map) => Object.entries(mission.marks ?? {}).flatMap(([name, mark]) => {
  const { at: [x, z] } = mark;
  const isNamed = condition => triggersOf(mission).some(({ when }) => when[condition] === name);
  const isTarget = item => isBreakable(item) && isMarked(mark, item);
  const { wins, spares } = mission.goal;
  const isStreet = Object.values(map.roads).some(({ width, points }) => createPath(points).nearest({ x, z }).gap < width / 2);
  const isRazed = isNamed('razed') || wins?.fallen === name || spares?.includes(name) && !isStreet;
  const houses = housesAt(mark, map.objects);
  const isLift = mission.lifts?.some(({ span }) => span === name);
  return [
    ...placed({ ...map, sea: null, lakes: {} }, [x, z], `marks.${name}.at`),
    ...(['fallen', 'standing', 'damaged'].some(isNamed) || mission.floods?.some(({ bursts }) => bursts === name)) && !mission.trains?.length && !map.objects.some(isTarget) || isRazed && !houses.length ? problem('emptyMark', `marks.${name}`) : [],
    ...isNamed('leaning') && !houses.length ? problem('emptyLeaning', `marks.${name}`) : [],
    ...isNamed('flooded') && !mission.floods?.some(({ lake }) => depthInside(map.lakes?.[lake]?.points ?? [[x, z]], x, z) > 0) ? problem('dryMark', `marks.${name}`) : [],
    ...isNamed('burnt') && !isByGrain(map, mark) ? problem('noGrain', `marks.${name}`) : [],
    ...isNamed('ablaze') && !map.objects.some(isTarget) ? problem('emptyMark', `marks.${name}`) : [],
    ...(isLift || ['raised', 'lowered'].some(isNamed)) && !map.objects.some(item => isSpan(item) && isAt(mark, item)) ? problem('noSpan', `marks.${name}`) : [],
  ];
});

const detourSense = (car, map, path) => {
  const { kind, voyage: { detour } } = car;
  const { length } = createPath(voyageLine(map, car));
  return [
    ...detour.from >= detour.until ? problem('backwards', `${path}.from`) : [],
    ...detour.until > length ? problem('pastRoad', `${path}.until`, { max: Math.floor(length) }) : [],
    ...detour.course.flatMap((spot, n) => placed(map, spot, `${path}.course[${n}]`, vehicles[kind])),
  ];
};

const floodSense = ({ lake: name, to, from, pours }, i, map) => {
  const { lakes = {} } = map;
  const path = `floods[${i}]`;
  if (!Object.hasOwn(lakes, name)) return problem('unknown', `${path}.lake`, { value: name, options: Object.keys(lakes).join(', ') });
  const { level, depth, points } = lakes[name];
  return [
    ...depth ? problem('fullLake', `${path}.lake`) : [],
    ...to <= level ? problem('fallingFlood', `${path}.to`, { min: level }) : [],
    ...from && depthInside(points, ...from) < 0 ? problem('floodOutside', `${path}.from`) : [],
    ...(pours?.points ?? []).flatMap(([x, z], n) => placed({ ...map, sea: null, lakes: {} }, [x, z], `${path}.pours.points[${n}]`)),
  ];
};

const isShallow = (line, { kind }, floods, { lakes = {}, roads, yards = [] }) => {
  const { draft } = vehicles[kind];
  const ways = Object.values(roads).filter(({ heights }) => heights).map(({ points, width, heights }) => ({ width, heights, ...createPath(points) }));
  return createPath(line).samples.some(({ x, z }) => {
    const levels = floods.filter(({ lake }) => depthInside(lakes[lake]?.points ?? [[x, z]], x, z) > 0).map(({ to }) => to);
    const near = ways.map(way => ({ way, ...way.nearest({ x, z }) })).filter(({ way, gap }) => gap < way.width / 2);
    const ground = Math.max(...near.map(({ way, along }) => heightAlong(way.heights, along)), ...yards.filter(({ height, points }) => height !== undefined && depthInside(points, x, z) > 0).map(({ height }) => height));
    return levels.length > 0 && ground > Math.max(...levels) - draft - tactics.lifeboat.keel.spare;
  });
};

const lineOnWater = (car, { haven, marks = {}, floods = [] }, map, path) => {
  const line = waterwayOf(map, car);
  const { seats } = vehicles[car.kind];
  if (!line) return seats && !car.waterway ? problem('needWaterway', path) : [];
  if (waterSense(map, line, path).length) return problem('dryWaterway', `${path}.waterway`);
  if (!seats) return [];
  if (isShallow(line, car, floods, map)) return problem('shallowWaterway', `${path}.waterway`);
  if (!haven) return problem('noHaven', path);
  const { at: [x, z] } = Object.hasOwn(marks, haven) ? marks[haven] : { at: line.at(-1) };
  return Math.hypot(x - line.at(-1)[0], z - line.at(-1)[1]) > tactics.lifeboat.shore ? problem('farHaven', `${path}.waterway`, { max: tactics.lifeboat.shore }) : [];
};

const sailsOnIce = (car, map) => createPath([car.at, ...waterwayOf(map, car) ?? [], ...car.voyage.course]).samples.some(({ x, z }) => iceDepth(map, x, z) > 0);

const breakSense = ({ breaks = [], vehicles: cars = [] }, map) => [
  ...breaks.flatMap(({ points }, i) => map.ice?.length && createPath(points).samples.some(({ x, z }) => iceDepth(map, x, z) > 0) ? [] : problem('noIce', `breaks[${i}]`)),
  ...cars.flatMap(({ kind, cuts }, i) => cuts === undefined ? [] : !vehicles[kind].afloat ? problem('cutsOnLand', `vehicles[${i}].cuts`) : map.ice?.length ? [] : problem('noIce', `vehicles[${i}].cuts`)),
  ...cars.some(({ cuts }) => cuts) ? [] : cars.flatMap((car, i) => vehicles[car.kind].afloat && car.voyage && sailsOnIce(car, map) ? problem('needCuts', `vehicles[${i}].cuts`) : []),
];

const eventSense = (mission, map) => {
  const { floods = [], lifts = [], marks = {} } = mission;
  const isMark = oneOf(Object.keys(marks));
  return [
    ...triggerSense(mission, map),
    ...markSense(mission, map),
    ...grainSense(mission, map),
    ...lifts.flatMap(({ span }, i) => isMark(span, `lifts[${i}].span`)),
    ...floods.flatMap((flood, i) => floodSense(flood, i, map)),
    ...floods.flatMap(({ bursts }, i) => bursts ? isMark(bursts, `floods[${i}].bursts`) : []),
    ...breakSense(mission, map),
  ];
};

const missionSense = (mission, map) => {
  const { escort, objective, groups, trains = [], floods = [], haven, marks = {} } = mission;
  const cars = mission.vehicles;
  const wet = flooded(map, name => floods.some(({ lake }) => lake === name));
  return [
    ...!escort && !objective ? problem('noObjective', 'objective') : [],
    ...escort ? [...sectionSense(mission, map), ...teamSense(escort)] : [],
    ...eventSense(mission, map),
    ...objective ? placed(map, objective, 'objective') : [],
    ...goalSense(mission, map),
    ...haven ? Object.hasOwn(marks, haven) ? manned(map, marks[haven].at, `marks.${haven}.at`) : oneOf(Object.keys(marks))(haven, 'haven') : [],
    ...trains.flatMap((train, i) => trainSense(train, i, mission, map)),
    ...stageSense(mission, map),
    ...groups.flatMap(({ kind, at, radius, order, when, road: along, inner, retreat }, i) => [
      ...manned(map, at, `groups[${i}].at`),
      ...isPosted(groups[i]) && order !== 'advance' ? Object.entries({ at, ...inner && { inner } }).flatMap(([name, post]) => inReach(map, [post], `groups[${i}].${name}`, radius)) : [],
      ...inner ? manned(map, inner, `groups[${i}].inner`) : [],
      ...retreat && !inner ? problem('missing', `groups[${i}].inner`) : [],
      ...knownRoad(map, along, `groups[${i}].road`),
      ...people[kind].arms && order && startOrders[order] !== Boolean(when) ? problem(when ? 'needlessTrigger' : 'missingTrigger', `groups[${i}]`, { order }) : [],
      ...untilSense(groups[i], map, `groups[${i}].until`),
      ...arrivalSense(groups[i], map, `groups[${i}].arrival`),
      ...stopSense(groups[i], map, `groups[${i}].stop`),
      ...rideSense(groups[i], trains, `groups[${i}]`),
    ]),
    ...cars.flatMap(({ kind, at, offset, road: along, voyage, waterway }, i) => {
      const path = `vehicles[${i}]`;
      if (Boolean(at) === (offset !== undefined)) return problem('vehiclePlace', path);
      const { side, afloat, arms } = vehicles[kind];
      if (!at && !mayJoinConvoy(cars[i])) return problem('foreignConvoy', path);
      if (!at && voyage) return problem('voyageInConvoy', path);
      if (along && afloat) return problem('boatOnRoad', path);
      if (waterway && !afloat) return problem('noWaterway', `${path}.waterway`);
      const land = afloat && !arms ? wet : map;
      if (at) return [
        ...manned(land, at, `${path}.at`, vehicles[kind]),
        ...knownRoad(map, along, `${path}.road`),
        ...waterway ? oneOf(Object.keys(map.waterways ?? {}))(waterway, `${path}.waterway`) : [],
        ...afloat ? lineOnWater(cars[i], mission, land, path) : [],
        ...side === 'friendly' && !voyage ? inReach(map, [at], `${path}.at`) : [],
        ...voyage && !mayCarry(cars[i]) ? problem('foreignVoyage', `${path}.voyage`) : [],
        ...secondVoyage(cars, i, path),
        ...voyage ? [...manned(map, voyage.gangway, `${path}.voyage.gangway`), ...voyage.course.flatMap((spot, n) => placed(land, spot, `${path}.voyage.course[${n}]`, vehicles[kind])), ...voyage.detour ? detourSense(cars[i], land, `${path}.voyage.detour`) : []] : [],
      ];
      return escort ? [] : problem('convoyWithoutEscort', path);
    }),
  ];
};

const contractSense = (contract, map) => {
  const site = furnish(map, contract);
  return [
    ...thingSense(map, contract.objects),
    ...spanSense(contract),
    ...placed(map, contract.objective, 'objective'),
    ...areaOf(contract, map) > map.size / 2 ? problem('areaTooBig', 'objective', { max: map.size / 2 }) : [],
    ...eventSense(contract, site),
    ...orderSense(contract, site),
  ];
};

const under = (prefix, problems) => problems.map(item => ({ ...item, path: item.path ? `${prefix}.${item.path}` : prefix }));
const orElse = (problems, next) => problems.length ? problems : next();

const mapStructure = map => orElse(mapShape(map, ''), () => mapBudget(map));
const missionStructure = (mission, texts) => mission?.goal && isContract(mission) ? contractShape(texts)(mission, '') : orElse(missionShape(texts)(mission, ''), () => sum(mission.groups, group => group.count) > limits.people ? problem('tooManyPeople', 'groups', { max: limits.people }) : []);

const text = ([, max]) => (value, path) => typeof value === 'string' && value.length <= max && !value.includes('<') ? [] : problem('text', path, { max });
export const card = shape({ name: text(limits.texts.name), place: text(limits.texts.place), briefing: text(limits.texts.briefing) });
const eachLanguage = check => Object.fromEntries(languages.map(language => [language, check]));
const line = shape(eachLanguage(text(limits.texts.line)));
const linesOf = name => (value, path) => {
  if (!isObject(value)) return problem('object', path);
  const entries = Object.entries(value);
  if (entries.length > limits.lines[1]) return problem('list', path, { min: 0, max: limits.lines[1] });
  return entries.flatMap(([key, item]) => isOwnLine(key, name) ? line(item, `${path}.${key}`) : problem('foreignLine', `${path}.${short(key)}`));
};
const textStructure = (texts, name) => texts === undefined ? [] : shape({ ...eachLanguage(card), lines: linesOf(name) })(texts, '');

const isWritten = value => value.trim().length > 0;
const speechSense = ({ mission, texts }) => ['radio', 'losses'].flatMap(key => (mission[key] ?? []).flatMap(({ say }, i) => {
  const words = texts?.lines[say];
  return !words || languages.every(language => isWritten(words[language])) ? [] : problem('emptyText', `${key}[${i}].say`);
}));
export const validateTexts = ({ texts }) => texts
  ? languages.flatMap(language => Object.entries(texts[language]).flatMap(([key, value]) => isWritten(value) ? [] : problem('emptyText', `texts.${language}.${key}`)))
  : problem('missing', 'texts');

export const checkStructure = ({ name, map, mission, texts, after = null }, known) => orElse(id(name, 'name'), () => [
  ...nullable(id)(after, 'after'),
  ...under('texts', textStructure(texts, name)),
  ...under('map', mapStructure(map)),
  ...under('mission', missionStructure(mission, { ...known, ...texts?.lines })),
]).slice(0, limits.problems);
const checkSense = ({ map, mission, texts }) => [...under('map', mapSense(map)), ...under('mission', [...(isContract(mission) ? contractSense : missionSense)(mission, map), ...speechSense({ mission, texts })])].slice(0, limits.problems);
export const validateMap = map => orElse(mapStructure(map), () => mapSense(map));
export const validateMission = (data, texts) => orElse(checkStructure(data, texts), () => checkSense(data));
