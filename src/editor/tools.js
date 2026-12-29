import { goalNumbers } from '../config/goals.js';
import { limits } from '../config/limits.js';
import { people } from '../config/people.js';
import { defaultOrder, startOrders, tactics } from '../config/tactics.js';
import { vehicles } from '../config/vehicles.js';
import { conditionTypes } from '../core/triggers.js';
import { loadMission, templateId } from '../missions/index.js';
import { escortsOf } from '../missions/stages.js';
import { columnOf, triggersOf } from '../missions/validate.js';
import { commit, doc } from './document.js';
import { bound } from './items.js';
import { marksOf, routeOf } from './marks.js';
import { session, updateSession } from './session.js';
import { t } from './texts.js';
import { view } from './view.js';

export const defaults = { road: 9, stamp: { radius: 160, height: 25 }, square: { radius: 30, island: 10 }, group: { count: 8, radius: 15 }, plants: { density: 5, clear: 12, radius: 120 }, sea: { depth: 12, shore: 3 }, voyage: { departs: 540, shore: 25, course: 200 }, warning: 70, time: 60 };

const start = (key, hint, place, once = false) => {
  const tool = { key, hint, place: (x, z) => {
    const selected = place(x, z);
    updateSession({ selected, tool: once ? null : session.tool });
    commit();
  } };
  updateSession({ tool: session.tool?.key === key ? null : tool });
};

const add = (id, items, item) => `${id}.${items.push(item) - 1}`;

export const startTrigger = (x, z) => {
  const route = routeOf(doc.data);
  return route ? { route: Math.round(bound(route.nearest({ x, z }).along - defaults.warning, [doc.data.mission.escort.from, route.length])) } : { time: defaults.time };
};

export const placeObject = model => start(`object.${model}`, t('hint.place', { name: t(`model.${model}`) }), (x, z) => add('objects', doc.data.map.objects, { model, x, z, turn: 0 }));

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

export const placeVehicle = kind => start(`vehicle.${kind}`, t('hint.place', { name: t(`vehicle.${kind}`) }), (x, z) => {
  const route = routeOf(doc.data);
  const { side, afloat } = vehicles[kind];
  const convoy = route && side === 'friendly' && !afloat;
  const { departs, shore, course } = defaults.voyage;
  const place = convoy
    ? { offset: Math.round(bound(route.nearest({ x, z }).along - doc.data.mission.escort.from, limits.offset)) }
    : { at: [x, z], ...side === 'hostile' ? { when: startTrigger(x, z) } : side === 'friendly' && afloat && { voyage: { departs, gangway: [x, z - shore], course: [[x, z + course]] } } };
  return add('vehicles', doc.data.mission.vehicles, { kind, ...place });
}, true);

export const placeObjective = () => start('objective', t('hint.objective'), (x, z) => {
  doc.data.mission.objective = [x, z];
  return 'objective';
}, true);

export const renameRoad = (name, next) => {
  const { map, mission } = doc.data;
  map.roads = Object.fromEntries(Object.entries(map.roads).map(([key, road]) => [key === name ? next : key, road]));
  for (const item of [...escortsOf(mission), ...mission.groups, ...mission.vehicles]) if (item.road === name) item.road = next;
  updateSession({ selected: session.selected.replace(`roads.${name}.`, `roads.${next}.`) });
};

export const removeRoad = name => {
  const { map, mission } = doc.data;
  delete map.roads[name];
  for (const item of [...mission.groups, ...mission.vehicles]) if (item.road === name) for (const key of ['road', 'until', 'stop']) delete item[key];
  updateSession({ selected: null });
  commit();
};

export const extendRoad = name => start(`extend.${name}`, t('hint.road'), (x, z) => {
  const road = doc.data.map.roads[name];
  if (!road) return updateSession({ tool: null });
  const { points } = road;
  const [first, last] = [points[0], points.at(-1)].map(point => Math.hypot(point[0] - x, point[1] - z));
  if (first && last) points[first < last ? 'unshift' : 'push']([x, z]);
  return `roads.${name}.points.${first < last ? 0 : points.length - 1}`;
});

export const newRoad = () => {
  let first = null;
  let name = null;
  const place = (x, z) => {
    const { roads } = doc.data.map;
    const last = roads[name]?.points.at(-1) ?? first;
    if (last && last[0] === x && last[1] === z) return undefined;
    if (name && roads[name]) {
      roads[name].points.push([x, z]);
    } else if (!first) {
      first = [x, z];
      return updateSession({ tool: { ...session.tool, ghost: first } });
    } else {
      let number = 1;
      while (roads[`road${number}`]) number += 1;
      name = `road${number}`;
      roads[name] = { width: defaults.road, points: [first, [x, z]] };
      first = null;
    }
    updateSession({ selected: `roads.${name}.points.${roads[name].points.length - 1}`, tool: { ...session.tool, ghost: null } });
    return commit();
  };
  updateSession({ tool: session.tool?.key === 'road' ? null : { key: 'road', hint: t('hint.newRoad'), place } });
};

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

const past = new WeakMap();

export const setEscort = async road => {
  const { mission } = doc.data;
  const escort = mission.escort ?? past.get(mission) ?? structuredClone(await loadMission(templateId)).escort;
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
  past.set(mission, mission.escort);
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

export const setOrder = (group, order) => {
  const { when, road, until, arrival, stop, ride } = group;
  const known = { ...past.get(group), ...when && { when }, [group.order ?? defaultOrder(when)]: { road, until, arrival, stop, ride } };
  past.set(group, known);
  const trigger = startOrders[order] ? known.when ?? startTrigger(...group.at) : undefined;
  const march = known[order] ?? (order === 'advance' ? { road, ride } : {});
  Object.assign(group, { order: order === defaultOrder(trigger) ? undefined : order, when: trigger, road: undefined, until: undefined, arrival: undefined, stop: undefined, ride: undefined, ...march });
  for (const key of ['order', 'when', 'road', 'until', 'arrival', 'stop', 'ride']) if (group[key] === undefined) delete group[key];
};

export const setKind = (group, kind) => {
  group.kind = kind;
  if (people[kind].arms) return;
  setOrder(group, defaultOrder(group.when));
  for (const key of ['road', 'until', 'arrival', 'stop', 'ride']) delete group[key];
};

export const conditionNames = () => Object.keys(conditionTypes).filter(name => conditionTypes[name].editable && (name !== 'route' || doc.data.mission.escort));
