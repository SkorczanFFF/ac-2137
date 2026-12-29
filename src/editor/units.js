import { people } from '../config/people.js';
import { defaultOrder, startOrders } from '../config/tactics.js';
import { isAt } from '../core/marks.js';
import { furnish } from '../maps/furnish.js';
import { berthOf, isSpan, mayJoinConvoy } from '../missions/validate.js';
import { bank, waterDepth } from '../world/polygon.js';
import { commit, doc } from './document.js';
import { put } from './fields.js';
import { bound, locate, offsetAt } from './items.js';
import { pathOf, routeOf, voyageOf } from './marks.js';
import { updateSession } from './session.js';
import { t } from './texts.js';
import { add, defaults, finish, newVoyage, start, startTrigger } from './tools.js';
import { freeId, settleRiders, trim } from './unit-rules.js';
import { lossKeys } from './words.js';

const newTrain = { speed: 12, wagons: ['boxcar', 'boxcar'], run: 400, gangway: 8 };
const sight = 60;
const wayRound = { from: 0.3, until: 0.5, side: 40 };
const newLift = 90;

const rounded = ({ x, z }) => [x, z].map(Math.round);
const endOf = path => Math.floor(path.length);
const nearestLine = (lines, [x, z]) => Object.entries(lines).map(([name, points]) => ({ name, ...pathOf(points).nearest({ x, z }) })).sort((a, b) => a.gap - b.gap)[0];
export const railOf = ({ rail }) => pathOf(doc.data.map.rails[rail]);

const settleRoad = group => {
  if (group.arrival !== 'truck' || group.road) return;
  const { map: { roads } } = doc.data;
  const road = nearestLine(Object.fromEntries(Object.entries(roads).map(([name, { points }]) => [name, points])), group.at);
  if (road) group.road = road.name;
};

export const setOrder = (group, order) => {
  if (startOrders[order]) group.when ??= startTrigger(...group.at);
  else delete group.when;
  group.order = order === defaultOrder(group.when) ? undefined : order;
  trim('groups', group);
};

export const setKind = (group, kind) => {
  group.kind = kind;
  if (people[kind].arms && group.ride) group.order = 'advance';
  trim('groups', group);
};

export const setArrival = (group, value) => {
  delete group.arrival;
  delete group.ride;
  if (value === 'train') {
    group.when ??= startTrigger(...group.at);
    group.ride = { train: doc.data.mission.trains.find(({ wagons }) => wagons.length).id, wagon: 1 };
  } else if (value) group.arrival = value;
  settleRoad(group);
  trim('groups', group);
};

export const setRoad = (group, road) => {
  put(group, 'road', road);
  for (const key of ['until', 'stop']) delete group[key];
};

const isDry = ([x, z]) => {
  const { sea } = doc.data.map;
  return !sea || waterDepth(sea, x, z) <= -bank;
};

export const setPost = (group, key, isOn) => {
  const spots = [[0, sight], [sight, 0], [-sight, 0], [0, -sight]].map(([x, z]) => [group.at[0] + x, group.at[1] + z]);
  put(group, key, isOn && (key === 'inner' && spots.find(isDry) || spots.at(-1)));
  trim('groups', group);
};

const leaveConvoy = car => {
  const { x, z, heading } = routeOf(doc.data).at(doc.data.mission.escort.from + car.offset);
  Object.assign(car, { at: rounded({ x, z }), turn: Number(heading.toFixed(2)) });
  trim('vehicles', car);
};

export const setPlace = (car, inConvoy) => {
  if (!inConvoy) return leaveConvoy(car);
  car.offset = offsetAt(doc.data, ...car.at);
  delete car.at;
  return trim('vehicles', car);
};

export const setVehicle = (car, kind) => {
  car.kind = kind;
  if (car.at || mayJoinConvoy(car)) trim('vehicles', car);
  else leaveConvoy(car);
};

export const setVoyage = (car, isOn) => {
  put(car, 'voyage', isOn && newVoyage({ ...car, at: berthOf(doc.data.map, car) }));
  trim('vehicles', car);
};

export const setDetour = (car, isOn) => {
  const { voyage } = car;
  if (!isOn) {
    delete voyage.detour;
    return;
  }
  const way = voyageOf(doc.data.map, car);
  const [from, until] = [wayRound.from, wayRound.until].map(share => Math.floor(way.length * share));
  voyage.detour = { when: { time: defaults.time }, from, until, course: [rounded(way.at((way.length + from) / 2, wayRound.side)), [...voyage.course.at(-1)]] };
};

export const setDeparture = (voyage, isTrigger) => {
  const { departs } = voyage;
  if (isTrigger) voyage.departs = { time: departs };
  else voyage.departs = departs.time ?? defaults.voyage.departs;
};

export const extendCourse = key => start(`extend.${key}`, t('hint.course'), (x, z) => {
  const course = locate(doc.data, key).value;
  if (!course) return updateSession({ tool: null });
  return `${key}.${course.push([x, z]) - 1}`;
});

export const placeTrain = side => start(`train.${side}`, t('hint.train'), (x, z) => {
  const { map, mission: { trains = [] } } = doc.data;
  const { name: rail, along } = nearestLine(map.rails, [x, z]);
  const { speed, wagons } = newTrain;
  return add('trains', { id: freeId(t('trainStem'), trains.map(({ id }) => id)), side, rail, at: Math.round(along), speed, when: startTrigger(x, z), wagons: [...wagons] });
}, true);

export const purposes = { stops: ({ stop }) => stop !== undefined, carries: ({ voyage }) => voyage, passes: () => true };
export const purposeOf = train => Object.keys(purposes).find(name => purposes[name](train));

const stopFrom = (at, path) => Math.min(at + newTrain.run, endOf(path));

export const setPurpose = (train, purpose) => {
  const path = railOf(train);
  delete train.stop;
  delete train.voyage;
  if (purpose === 'stops') train.stop = stopFrom(train.at, path);
  if (purpose === 'carries') train.voyage = { departs: defaults.voyage.departs, gangway: rounded(path.at(train.at, newTrain.gangway)) };
  trim('trains', train);
};

export const setSide = (train, side) => {
  train.side = side;
  trim('trains', train);
};

export const setRail = (train, rail) => {
  const [old, fresh] = [railOf(train), railOf({ rail })];
  const moved = metre => bound(Math.round(fresh.nearest(old.at(metre)).along), [0, endOf(fresh)]);
  train.rail = rail;
  train.at = Math.min(moved(train.at), endOf(fresh) - 1);
  for (const holder of [train, train.voyage ?? {}]) if (holder.to !== undefined) holder.to = moved(holder.to);
  if (train.to === train.at) delete train.to;
  if (train.voyage?.to <= train.at) delete train.voyage.to;
  if (train.stop === undefined) return;
  const stop = moved(train.stop);
  train.stop = stop > train.at ? stop : stopFrom(train.at, fresh);
};

export const renameTrain = (train, id) => {
  for (const { ride } of doc.data.mission.groups) if (ride?.train === train.id) ride.train = id;
  train.id = id;
};

export const addWagon = train => {
  train.wagons.push(train.wagons.at(-1) ?? newTrain.wagons[0]);
  commit();
};

export const setWagon = (train, i, model) => {
  if (model) {
    train.wagons[i] = model;
    return;
  }
  train.wagons.splice(i, 1);
  for (const { ride } of doc.data.mission.groups) if (ride?.train === train.id && ride.wagon > i + 1) ride.wagon -= 1;
  settleRiders(doc.data.mission);
};

export const spanMarks = ({ map, mission }) => Object.entries(mission.marks ?? {})
  .filter(([, mark]) => furnish(map, mission).objects.some(item => isSpan(item) && isAt(mark, item)))
  .map(([name]) => name);

export const addLift = () => finish(add('lifts', { span: spanMarks(doc.data)[0], when: { time: defaults.time }, seconds: newLift }));
export const addLoss = () => finish(add('losses', { when: { time: defaults.time }, say: lossKeys()[0] }));
