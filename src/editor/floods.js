import { limits } from '../config/limits.js';
import { depthInside } from '../world/polygon.js';
import { commit, doc } from './document.js';
import { button } from './dom.js';
import { choiceField, fine, numberField, placeFields, title, yesNo } from './fields.js';
import { groundAt } from './ground.js';
import { bound, chain, locate, pin, tints } from './items.js';
import { middleOf } from './outlines.js';
import { session, updateSession } from './session.js';
import { t } from './texts.js';
import { add, defaults, start } from './tools.js';
import { markField, triggerFields } from './when.js';
import { lineText, riskKeys } from './words.js';

const usual = { rise: 5, seconds: 60, pour: { width: 10, length: 40, above: 0.3 } };

export const lakeOf = ({ map }, { lake }) => Object.hasOwn(map.lakes ?? {}, lake) ? map.lakes[lake] : null;
const dryLakes = ({ lakes = {} }) => Object.keys(lakes).filter(name => !lakes[name].depth);

const topOf = name => bound(doc.data.map.lakes[name].level + usual.rise, limits.lakeLevel);
const sourceOf = ({ points }) => {
  const middle = middleOf(points).map(Math.round);
  return depthInside(points, ...middle) < 0 ? [...points[0]] : middle;
};

const addFlood = () => {
  const { map, mission } = doc.data;
  mission.floods ??= [];
  const lakes = dryLakes(map);
  const lake = lakes.find(name => !mission.floods.some(flood => flood.lake === name)) ?? lakes[0];
  updateSession({ selected: add('floods', mission.floods, { lake, when: { time: defaults.time }, to: topOf(lake), seconds: usual.seconds }) });
  commit();
};

export const floodSection = (data, list) => {
  const { floods = [] } = data.mission;
  const lakes = dryLakes(data.map);
  if (!floods.length && !lakes.length) return null;
  return [
    title(t('floods')),
    list(floods.map((_, i) => `floods.${i}`)),
    button(t('addFlood'), addFlood, { disabled: !lakes.length || floods.length >= limits.floods[1] }),
  ];
};

const pourAt = (x, z) => [x, z, Number((groundAt([x, z]) + usual.pour.above).toFixed(1))];
const newPour = ([x, z]) => ({ width: usual.pour.width, points: [-0.5, 0.5].map(share => pourAt(x, z + usual.pour.length * share)) });

const extendPour = id => start(`extend.${id}`, t('hint.course'), (x, z) => {
  const points = locate(doc.data, id).value;
  if (!points) return updateSession({ tool: null });
  return `${id}.${points.push(pourAt(x, z)) - 1}`;
});

const pourFields = (flood, key, lake) => {
  const { pours } = flood;
  const id = `floods.${key}.pours.points`;
  const point = session.selected.startsWith(`${id}.`) && locate(doc.data, session.selected).value;
  return [
    yesNo(t('pours'), pours, isOn => {
      if (isOn) flood.pours = newPour(flood.from ?? sourceOf(lake));
      else {
        delete flood.pours;
        updateSession({ selected: `floods.${key}` });
      }
    }, { blocked: !lake }),
    pours && [
      numberField(t('width'), pours, 'width', limits.pourWidth, fine),
      point && [placeFields(point, 0, 1), numberField(t('height'), point, 2, limits.wayHeight, fine)],
      button(t('extendPour'), () => extendPour(id), { chosen: session.tool?.key === `extend.${id}`, disabled: pours.points.length >= limits.pourPoints[1] }),
    ],
  ];
};

export const floodForm = (flood, key) => {
  const lake = lakeOf(doc.data, flood);
  const names = [...new Set([flood.lake, ...dryLakes(doc.data.map)])];
  return [
    choiceField(t('floodLake'), flood.lake, names.map(name => [name, name]), name => {
      Object.assign(flood, { lake: name, to: Math.max(flood.to, topOf(name)) });
      if (flood.from) flood.from = sourceOf(doc.data.map.lakes[name]);
    }),
    triggerFields(flood, false),
    numberField(t('floodTo'), flood, 'to', limits.lakeLevel, fine),
    numberField(t('floodTime'), flood, 'seconds', limits.floodTime),
    choiceField(t('floodFrom'), flood.from ? 'point' : '', [['', t('everywhere')], ['point', t('fromPoint'), !lake]], value => {
      if (value) flood.from = sourceOf(lake);
      else delete flood.from;
    }),
    flood.from && placeFields(flood.from, 0, 1),
    markField(t('floodBursts'), flood, 'bursts', t('no')),
    pourFields(flood, key, lake),
    triggerFields(flood, true, { key: 'alarm', label: t('floodAlarm'), none: t('noAlarm') }),
    (flood.alarm || flood.people) && choiceField(t('atRisk'), flood.people ?? '', [['', t('no')], ...riskKeys().map(key => [key, lineText(key)])], value => {
      if (value) flood.people = value;
      else delete flood.people;
    }),
  ];
};

const pourHandles = (id, { points }, isOpen) => chain(`${id}.pours.points`, points, false, tints.water)
  .map((handle, i) => isOpen && i < points.length ? { ...handle, label: `${points[i][2]} m` } : handle);

export const floodHandles = ({ mission: { floods = [] } }, selected) => floods.flatMap(({ lake, from, pours }, i) => {
  const id = `floods.${i}`;
  return [
    ...from ? [pin(`${id}.from`, from, { owner: id, shape: 'ring', tint: tints.water, label: lake })] : [],
    ...pours ? pourHandles(id, pours, selected === id || selected?.startsWith(`${id}.`)) : [],
  ];
});
