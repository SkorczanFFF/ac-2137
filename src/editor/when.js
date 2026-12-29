import { limits } from '../config/limits.js';
import { conditionTypes } from '../config/conditions.js';
import { stagesOf } from '../missions/stages.js';
import { commit, doc } from './document.js';
import { make } from './dom.js';
import { choiceField, named, numberField } from './fields.js';
import { nextName } from './links.js';
import { courseOf, pathOf } from './marks.js';
import { valueText } from './names.js';
import { session, updateSession } from './session.js';
import { t } from './texts.js';
import { defaults, startTrigger } from './tools.js';
import { spotOf } from './unit-handles.js';
import { view } from './view.js';
import { hasGrain } from './wildfire.js';

const markRadius = 12;
const someWay = 100;
const hasHostileTrain = ({ trains = [] }) => trains.some(({ side }) => side === 'hostile');
const hasIce = () => doc.data.map.ice?.length;
const isRipe = () => hasGrain(doc.data.map);
const needs = { route: ({ escort }) => escort, voyage: () => courseOf(doc.data), halted: hasHostileTrain, short: hasHostileTrain, broken: hasIce, whole: hasIce, flooded: ({ floods }) => floods?.length, burnt: isRipe, ablaze: isRipe, crossable: ({ haven }) => haven || courseOf(doc.data) };

export const whenText = when => Object.entries(when).map(([name, value]) => `${t(`condition.${name}`)}: ${valueText(name, value)}`).join(' + ');

export const placeMark = then => {
  const { selected } = session;
  const place = (x, z) => {
    const { mission } = doc.data;
    mission.marks ??= {};
    const name = nextName(t('markStem'), Object.keys(mission.marks));
    mission.marks[name] = { at: [x, z], radius: markRadius };
    then?.(name);
    updateSession({ selected: then ? selected : `marks.${name}`, tool: null, open: true });
    commit();
  };
  updateSession({ tool: session.tool?.key === 'mark' ? null : { key: 'mark', hint: t('hint.mark'), place } });
};

const pickField = (label, holder, key, names, { none, more = [] } = {}) => {
  const value = holder[key];
  const lost = value !== undefined && !names.includes(value) ? [[value, t('gone', { name: value })]] : [];
  return choiceField(label, value ?? '', [...none ? [['', none]] : [], ...lost, ...names.map(name => [name, name]), ...more], next => {
    if (next === '+') return placeMark(name => { holder[key] = name; });
    if (next) holder[key] = next;
    else delete holder[key];
    return undefined;
  });
};

export const markField = (label, holder, key, none) => {
  const names = Object.keys(doc.data.mission.marks ?? {});
  return pickField(label, holder, key, names, { none, more: [['+', t('newMark'), names.length >= limits.marks[1]]] });
};

const nearestMark = ([x, z]) => {
  const gap = ([, { at }]) => Math.hypot(at[0] - x, at[1] - z);
  return Object.entries(doc.data.mission.marks ?? {}).sort((a, b) => gap(a) - gap(b))[0]?.[0];
};

const firstValue = {
  seconds: () => defaults.time,
  metres: (name, { at }) => name === 'voyage' ? Math.round(pathOf(courseOf(doc.data)).length / 2) : startTrigger(...at)[name] ?? someWay,
  stage: (_, { known }) => known.at(-1),
  mark: (_, { at }) => nearestMark(at),
};

const canAsk = (name, { known, begins }) => {
  if (needs[name] && !needs[name](doc.data.mission)) return false;
  return Boolean(known.length) || conditionTypes[name].takes !== 'stage' && (name !== 'after' || begins);
};

export const triggerFields = (item, optional, { key = 'when', label = t('trigger'), none = t('atStart'), known = stagesOf(doc.data.mission).map(({ id }) => id), begins = false, clear = () => { delete item[key]; } } = {}) => {
  const when = item[key] ?? {};
  const given = Object.keys(when);
  const scope = { known, begins, at: [spotOf(doc.data, item), item.at, [view.x, view.z]].find(Array.isArray) };

  const write = (old, fresh) => {
    const entries = Object.entries(when);
    const next = Object.fromEntries(old ? entries.flatMap(entry => entry[0] === old ? fresh : [entry]) : [...entries, ...fresh]);
    const isLoose = next.after !== undefined && next.stage === undefined && !begins;
    if (isLoose && fresh[0]?.[0] !== 'after') delete next.after;
    const whole = isLoose && next.after !== undefined ? { stage: known.at(-1), ...next } : next;
    if (Object.keys(whole).length) item[key] = whole;
    else if (optional) clear();
    else item[key] = { time: defaults.time };
  };

  const choice = (old, title, empty) => {
    const names = Object.keys(conditionTypes).filter(name => name === old || !given.includes(name));
    const options = named('condition', names).map(([name, text]) => [name, text, name !== old && !canAsk(name, scope)]);
    return choiceField(title, old ?? '', [...empty ? [['', empty]] : [], ...options], name => {
      if (!name) return write(old, []);
      const { takes } = conditionTypes[name];
      const value = firstValue[takes](name, scope);
      return value === undefined ? placeMark(mark => write(old, [[name, mark]])) : write(old, [[name, value]]);
    });
  };

  const valueField = name => {
    const { takes } = conditionTypes[name];
    const title = t(`takes.${takes}`);
    if (takes === 'mark') return markField(title, when, name);
    return takes === 'stage' ? pickField(title, when, name, known) : numberField(title, when, name, limits.trigger);
  };

  if (!given.length) return [choice(undefined, label, none)];
  const only = given.length === 1;
  const rows = given.flatMap((name, i) => [choice(name, i ? t('alsoWhen') : label, only ? optional && none : t('noCondition')), valueField(name)]);
  const fields = [...rows, choice(undefined, t('alsoWhen'), t('noCondition'))];
  return only ? fields : [make('fieldset', {}, fields)];
};
