import { goalNumbers } from '../config/goals.js';
import { limits } from '../config/limits.js';
import { people } from '../config/people.js';
import { tactics } from '../config/tactics.js';
import { vehicles } from '../config/vehicles.js';
import { loadMission, templateId } from '../missions/index.js';
import { columnOf, triggersOf } from '../missions/validate.js';
import { commit, doc } from './document.js';
import { bound, thingsOf } from './items.js';
import { marksOf, routeOf } from './marks.js';
import { session, updateSession } from './session.js';
import { t } from './texts.js';
import { hasCarrier, mayCarry } from './unit-rules.js';
import { view } from './view.js';

export const defaults = { road: 9, stamp: { radius: 160, height: 25 }, square: { radius: 30, island: 10 }, group: { count: 8, radius: 15 }, plants: { density: 5, clear: 12, radius: 120 }, sea: { depth: 12, shore: 3 }, voyage: { departs: 540, gangway: { ship: 25, truck: 7 }, course: 200 }, warning: 70, time: 60 };

export const start = (key, hint, place, once = false) => {
  const tool = { key, hint, place: (x, z) => {
    const selected = place(x, z);
    updateSession({ selected, tool: once ? null : session.tool });
    commit();
  } };
  updateSession({ tool: session.tool?.key === key ? null : tool });
};

export const add = (id, items, item) => `${id}.${items.push(item) - 1}`;

export const startTrigger = (x, z) => {
  const route = routeOf(doc.data);
  return route ? { route: Math.round(bound(route.nearest({ x, z }).along - defaults.warning, [doc.data.mission.escort.from, route.length])) } : { time: defaults.time };
};

export const placeObject = model => start(`object.${model}`, t('hint.place', { name: t(`model.${model}`) }), (x, z) => add('objects', thingsOf(doc.data), { model, x, z, turn: 0 }));

export const placeStamp = () => start('stamp', t('hint.stamp'), (x, z) => add('stamps', doc.data.map.stamps, { x, z, ...defaults.stamp }), true);

export const placeSquare = () => start('square', t('hint.square'), (x, z) => {
  const { map } = doc.data;
  map.squares ??= [];
  return add('squares', map.squares, { x, z, ...defaults.square });
}, true);

export const addPlants = model => {
  const selected = add('vegetation', doc.data.map.vegetation, { model, density: defaults.plants.density, clear: defaults.plants.clear });
  updateSession({ selected });
  commit();
};

export const placeGroup = kind => start(`group.${kind}`, t('hint.place', { name: t(`kind.${kind}`) }), (x, z) => add('groups', doc.data.mission.groups, {
  kind, ...defaults.group, at: [x, z], ...people[kind].side === 'hostile' && { when: startTrigger(x, z) },
}), true);

export const newVoyage = ({ kind, at: [x, z], turn = 0 }) => {
  const { departs, gangway, course } = defaults.voyage;
  const along = metres => [x + Math.sin(turn) * metres, z + Math.cos(turn) * metres].map(Math.round);
  return { departs, gangway: along(-gangway[vehicles[kind].afloat ? 'ship' : 'truck']), course: [along(course)] };
};

export const placeVehicle = kind => start(`vehicle.${kind}`, t('hint.place', { name: t(`vehicle.${kind}`) }), (x, z) => {
  const route = routeOf(doc.data);
  const { side, afloat } = vehicles[kind];
  const convoy = route && side === 'friendly' && !afloat;
  const isCarrier = afloat && mayCarry({ kind }) && !hasCarrier(doc.data.mission.vehicles);
  const place = convoy
    ? { offset: Math.round(bound(route.nearest({ x, z }).along - doc.data.mission.escort.from, limits.offset)) }
    : { at: [x, z], ...side === 'hostile' ? { when: startTrigger(x, z) } : isCarrier && { voyage: newVoyage({ kind, at: [x, z] }) } };
  return add('vehicles', doc.data.mission.vehicles, { kind, ...place });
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
  updateSession({ selected: 'sea.points.0' });
  commit();
};

export const addPond = () => {
  const { sea } = doc.data.map;
  sea.ponds ??= [];
  updateSession({ selected: `${add('sea.ponds', sea.ponds, square())}.0` });
  commit();
};

export const removePond = i => {
  doc.data.map.sea.ponds.splice(i, 1);
  updateSession({ selected: null });
  commit();
};

export const plantCircle = layer => {
  delete layer.near;
  layer.zone = [Math.round(view.x), Math.round(view.z), defaults.plants.radius];
};

export const setEscort = async road => {
  const { mission } = doc.data;
  const escort = mission.escort ?? structuredClone(await loadMission(templateId)).escort;
  mission.escort = { ...escort, road };
  const { length, samples } = routeOf(doc.data);
  const reach = doc.data.map.area - tactics.contactRange;
  const inside = samples.flatMap(({ x, z }, i) => Math.hypot(x, z) < reach ? [i / (samples.length - 1) * length] : []);
  const { tail, head } = columnOf(mission);
  const [from, to] = [(inside[0] ?? length * 0.3) - tail, (inside.at(-1) ?? length * 0.7) - head].map(along => bound(along, limits.trigger));
  Object.assign(mission.escort, { from: Math.ceil(from), to: Math.floor(to) });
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

export const setGoal = type => { doc.data.mission.goal = { type, ...goalNumbers[type] }; };
