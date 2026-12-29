import { goalNumbers } from '../config/goals.js';
import { people } from '../config/people.js';
import { tactics } from '../config/tactics.js';
import { vehicles } from '../config/vehicles.js';
import { loadMission, templateId } from '../missions/index.js';
import { columnOf, hasCarrier, mayCarry, mayJoinConvoy, triggersOf } from '../missions/validate.js';
import { commit, doc } from './document.js';
import { bound, locate, offsetAt } from './items.js';
import { marksOf, pathOf, routeOf } from './marks.js';
import { session, updateSession } from './session.js';
import { t } from './texts.js';
import { view } from './view.js';

export const defaults = { road: 9, stamp: { radius: 160, height: 25 }, square: { radius: 30, island: 10 }, group: { count: 8, radius: 15 }, plants: { density: 5, clear: 12, radius: 120 }, sea: { depth: 12, shore: 3 }, voyage: { departs: 540, gangway: { ship: 25, truck: 7 }, course: 200 }, warning: 70, time: 60 };

export const newGoal = type => ({ type, ...goalNumbers[type] });

export const start = (key, hint, place, once = false) => {
  const tool = { key, hint, place: (x, z) => {
    const selected = place(x, z);
    updateSession({ selected, tool: once ? null : session.tool });
    commit();
  } };
  updateSession({ tool: session.tool?.key === key ? null : tool });
};

export const add = (list, item) => {
  const { holder, key } = locate(doc.data, list);
  holder[key] ??= [];
  return `${list}.${holder[key].push(item) - 1}`;
};

export const finish = selected => {
  updateSession({ selected });
  commit();
};

export const startTrigger = (x, z) => {
  const route = routeOf(doc.data);
  return route ? { route: Math.round(bound(route.nearest({ x, z }).along - defaults.warning, [doc.data.mission.escort.from, route.length])) } : { time: defaults.time };
};

export const placeObject = model => start(`object.${model}`, t('hint.place', { name: t(`model.${model}`) }), (x, z) => add('objects', { model, x, z, turn: 0 }));

export const placeStamp = () => start('stamp', t('hint.stamp'), (x, z) => add('stamps', { x, z, ...defaults.stamp }), true);

export const placeSquare = () => start('square', t('hint.square'), (x, z) => add('squares', { x, z, ...defaults.square }), true);

export const addPlants = model => finish(add('vegetation', { model, density: defaults.plants.density, clear: defaults.plants.clear }));

export const placeGroup = kind => start(`group.${kind}`, t('hint.place', { name: t(`kind.${kind}`) }), (x, z) => add('groups', {
  kind, ...defaults.group, at: [x, z], ...people[kind].side === 'hostile' && { when: startTrigger(x, z) },
}), true);

export const newVoyage = ({ kind, at: [x, z], turn = 0 }) => {
  const { departs, gangway, course } = defaults.voyage;
  const along = metres => [x + Math.sin(turn) * metres, z + Math.cos(turn) * metres].map(Math.round);
  return { departs, gangway: along(-gangway[vehicles[kind].afloat ? 'ship' : 'truck']), course: [along(course)] };
};

export const placeVehicle = kind => start(`vehicle.${kind}`, t('hint.place', { name: t(`vehicle.${kind}`) }), (x, z) => {
  const { side, afloat } = vehicles[kind];
  const isCarrier = afloat && mayCarry({ kind }) && !hasCarrier(doc.data.mission.vehicles);
  const place = routeOf(doc.data) && mayJoinConvoy({ kind })
    ? { offset: offsetAt(doc.data, x, z) }
    : { at: [x, z], ...side === 'hostile' ? { when: startTrigger(x, z) } : isCarrier && { voyage: newVoyage({ kind, at: [x, z] }) } };
  return add('vehicles', { kind, ...place });
}, true);

export const placeObjective = () => start('objective', t('hint.objective'), (x, z) => {
  doc.data.mission.objective = [x, z];
  return 'objective';
}, true);

const square = () => {
  const reach = Math.round(Math.min(view.width, view.height) * view.scale / 4);
  const [x, z] = [view.x, view.z].map(Math.round);
  return [[x - reach, z - reach], [x + reach, z - reach], [x + reach, z + reach], [x - reach, z + reach]];
};

export const addSea = () => {
  doc.data.map.sea = { ...defaults.sea, points: square() };
  finish('sea.points.0');
};

export const addPond = () => finish(`${add('sea.ponds', square())}.0`);

export const removePond = i => {
  doc.data.map.sea.ponds.splice(i, 1);
  finish(null);
};

export const plantCircle = layer => {
  delete layer.near;
  layer.zone = [Math.round(view.x), Math.round(view.z), defaults.plants.radius];
};

// The longest stretch of a road inside the area with room for the whole column, or all of the road, so that the check says what is wrong.
export const sectionOn = road => {
  const { map, mission } = doc.data;
  const { length, samples, step } = pathOf(map.roads[road].points);
  const { tail, head } = columnOf(mission);
  const reach = map.area - tactics.contactRange;
  const outside = [-1, ...samples.flatMap(({ x, z }, i) => Math.hypot(x, z) < reach ? [] : i), samples.length];
  const [first, last] = outside.slice(1).map((end, i) => [outside[i] + 1, end - 1]).sort(([a, b], [c, d]) => d - c - (b - a))[0];
  const [from, to] = [Math.ceil(first * step - tail), Math.floor(last * step - head)];
  return from < to ? { from, to } : { from: 0, to: Math.floor(length) };
};

export const setEscort = async road => {
  const { mission } = doc.data;
  const escort = mission.escort ?? structuredClone(await loadMission(templateId)).escort;
  mission.escort = { ...escort, road };
  Object.assign(mission.escort, sectionOn(road));
  const { length } = routeOf(doc.data);
  for (const { road: name, holder } of marksOf(mission)) if (name === road && holder.route > length) holder.route = Math.floor(length);
  commit();
};

export const removeEscort = () => {
  const { mission } = doc.data;
  delete mission.escort;
  mission.vehicles = mission.vehicles.filter(({ offset }) => offset === undefined);
  for (const { when } of triggersOf(mission)) {
    delete when.route;
    if (!Object.keys(when).length) when.time = defaults.time;
  }
  mission.objective ??= [Math.round(view.x), Math.round(view.z)];
  commit();
};
