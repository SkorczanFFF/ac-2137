import { limits } from '../config/limits.js';
import { conditionTypes } from '../config/conditions.js';
import { isHouse, isProp } from '../core/marks.js';
import { furnish } from '../maps/furnish.js';
import { isFree } from '../missions/order.js';
import { commit } from './document.js';
import { button, make } from './dom.js';
import { choiceField, named, note, numberField, put, row, title } from './fields.js';
import { t } from './texts.js';

const start = { shells: { g40: 42, g105: 22 }, thrifty: 12 };
const ring = 6;
const wrecking = Object.keys(conditionTypes).filter(name => conditionTypes[name].wrecks);

const pairOf = ({ objects }, [x, z] = [0, 0]) => {
  const nearest = (houses, from) => houses.toSorted((a, b) => Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(b.x - from.x, b.z - from.z))[0];
  const houses = objects.filter(isHouse);
  const target = nearest(houses, { x, z });
  const neighbour = target && nearest(houses.filter(house => Math.hypot(house.x - target.x, house.z - target.z) > ring * 2), target);
  return neighbour && { target, neighbour };
};

const orderFor = (map, mission) => {
  const pair = pairOf(map, mission.objective);
  if (!pair) return null;
  const marks = Object.fromEntries(Object.entries(pair).map(([name, { x, z }]) => [name, { at: [x, z], radius: ring }]));
  return { ...mission, goal: { type: 'contract', wins: { fallen: 'target' }, spares: ['neighbour'], ...structuredClone(start) }, marks: { ...marks, ...mission.marks } };
};

export const newContract = (name, map) => {
  const mission = { map: name, objects: [], objective: [0, 0], goal: { type: 'contract' }, marks: {}, radio: [] };
  const wanted = orderFor(map, mission);
  return wanted ? { ...wanted, objective: [...wanted.marks.target.at] } : mission;
};

const setKind = (map, mission, kind) => {
  if (kind === 'free') {
    mission.goal = { type: 'contract' };
    delete mission.losses;
    delete mission.grain;
  } else Object.assign(mission, orderFor(map, mission));
};

const pick = (goal, key, options, least) => {
  const { [key]: names = [] } = goal;
  return make('div', { className: 'palette' }, options.map(([name, text]) => {
    const chosen = names.includes(name);
    return button(text, () => {
      const next = chosen ? names.filter(other => other !== name) : [...names, name];
      put(goal, key, next.length > 0 && next);
      commit();
    }, { chosen, disabled: names.length === (chosen ? least : limits[key][1]) });
  }));
};

const orderFields = ({ goal: { wins, spares, shells }, goal, marks = {} }, { objects }) => {
  const props = [...new Set(objects.map(({ model }) => model))].filter(model => isProp({ model }));
  const names = [...new Set([...Object.keys(marks), ...wrecking.flatMap(key => wins[key] ?? []), ...spares])];
  const needed = wrecking.filter(key => wins[key]);
  const second = { get g40() { return shells.g40 ?? 0; }, set g40(value) { put(shells, 'g40', value); } };
  return [
    title(t('wins')),
    ...wrecking.map(key => choiceField(t(`condition.${key}`), wins[key] ?? '', [['', t('notWanted'), needed.length === 1 && needed[0] === key], ...names.map(name => [name, name])], name => put(wins, key, name))),
    title(t('spares')),
    pick(goal, 'spares', names.map(name => [name, name]), limits.spares[0]),
    title(t('unbreakable')),
    pick(goal, 'unbreakable', named('model', props), 0),
    title(t('shells')),
    row(numberField(t('shells105'), shells, 'g105', limits.shells), numberField(t('shells40'), second, 'g40', [0, limits.shells[1]])),
    numberField(t('thrifty'), goal, 'thrifty', limits.shells),
  ];
};

export const contractFields = ({ map, mission }) => {
  const site = furnish(map, mission);
  const free = isFree(mission);
  return [
    choiceField(t('contractKind'), free ? 'free' : 'order', [['free', t('contractFree')], ['order', t('contractOrder'), free && !pairOf(site)]], kind => setKind(site, mission, kind)),
    ...free ? [note(t(pairOf(site) ? 'freeAbout' : 'needHouses'))] : orderFields(mission, site),
  ];
};
