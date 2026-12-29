import { buildings } from '../config/destruction.js';
import { limits } from '../config/limits.js';
import { conditionTypes } from '../config/conditions.js';
import { furnish } from '../maps/furnish.js';
import { commit } from './document.js';
import { button, make } from './dom.js';
import { choiceField, note, numberField, row, title } from './fields.js';
import { valueText } from './names.js';
import { t } from './texts.js';

const start = { shells: { g40: 42, g105: 22 }, thrifty: 12 };
const ring = 6;
const wrecking = Object.keys(conditionTypes).filter(name => conditionTypes[name].wrecks);

const pairOf = ({ objects }, [x, z] = [0, 0]) => {
  const nearest = (houses, from) => houses.toSorted((a, b) => Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(b.x - from.x, b.z - from.z))[0];
  const houses = objects.filter(({ model }) => buildings[model]?.frame);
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
  if (kind === 'free') mission.goal = { type: 'contract' };
  else Object.assign(mission, orderFor(map, mission));
};

const toggle = (list, name) => {
  if (list.includes(name)) list.splice(list.indexOf(name), 1);
  else list.push(name);
  commit();
};

const orderFields = ({ goal: { wins, spares, shells }, goal, marks = {} }) => {
  const names = [...new Set([...Object.keys(marks), ...wrecking.flatMap(key => wins[key] ?? []), ...spares])];
  const others = Object.entries(wins).filter(([key]) => !wrecking.includes(key));
  const needed = wrecking.filter(key => wins[key]);
  const second = { get g40() { return shells.g40 ?? 0; }, set g40(value) {
    if (value) shells.g40 = value;
    else delete shells.g40;
  } };
  return [
    title(t('wins')),
    ...wrecking.map(key => choiceField(t(`condition.${key}`), wins[key] ?? '', [['', t('notWanted'), needed.length === 1 && needed[0] === key], ...names.map(name => [name, name])], name => {
      if (name) wins[key] = name;
      else delete wins[key];
    })),
    others.length > 0 && note(t('otherWins', { list: others.map(([key, value]) => `${t(`condition.${key}`)} (${valueText(key, value)})`).join(', ') })),
    title(t('spares')),
    make('div', { className: 'palette' }, names.map(name => {
      const chosen = spares.includes(name);
      return button(name, () => toggle(spares, name), { chosen, disabled: spares.length === limits.spares[chosen ? 0 : 1] });
    })),
    title(t('shells')),
    row(numberField(t('shells105'), shells, 'g105', limits.shells), numberField(t('shells40'), second, 'g40', [0, limits.shells[1]])),
    numberField(t('thrifty'), goal, 'thrifty', limits.shells),
  ];
};

export const contractFields = ({ map, mission }) => {
  const site = furnish(map, mission);
  return [
    choiceField(t('contractKind'), mission.goal.wins ? 'order' : 'free', [['free', t('contractFree')], ['order', t('contractOrder'), !mission.goal.wins && !pairOf(site)]], kind => setKind(site, mission, kind)),
    ...mission.goal.wins ? orderFields(mission) : [note(t(pairOf(site) ? 'freeAbout' : 'needHouses'))],
  ];
};
