import { goalNumbers, goalOptions } from '../config/goals.js';
import { limits } from '../config/limits.js';
import { isAt, isBreakable } from '../core/marks.js';
import { furnish } from '../maps/furnish.js';
import { isContract } from '../missions/order.js';
import { stagesOf } from '../missions/stages.js';
import { transports } from '../missions/validate.js';
import { commit, doc } from './document.js';
import { button, make } from './dom.js';
import { choiceField, idField, named, note, numberField, placeFields, row, switchField, title } from './fields.js';
import { edge, locate, mark, pin } from './items.js';
import { nextName, relink, usesOf } from './links.js';
import { marksOf, pathOf } from './marks.js';
import { ask } from './dialog.js';
import { nameOf } from './names.js';
import { placeName } from './problems.js';
import { select, selectPath } from './selection.js';
import { session, updateSession } from './session.js';
import { t } from './texts.js';
import { markField, placeMark, triggerFields, whenText } from './when.js';
import { view } from './view.js';
import { weatherFields, weatherText } from './weather.js';
import { windFields, windText } from './wildfire.js';

const shapes = { from: 'start', to: 'finish' };
const linked = /^stages\.|^(marks|lakes)\.[^.]+$/;

const idsOf = mission => stagesOf(mission).map(({ id }) => id);
const keysOf = id => id.split('.').slice(1).map(Number);
const lengthOf = road => Math.floor(pathOf(doc.data.map.roads[road].points).length);

const usersOf = (group, name) => usesOf(doc.data.mission, group, name).map(path => [`mission.${path}`, placeName(doc.data, `mission.${path}`)]);
const userList = users => make('ol', {}, users.map(([path, text]) => make('li', {}, button(text, () => selectPath(path), { chosen: false }))));

const goalFields = stage => {
  const { goal } = stage;
  const numbers = goal ? [...Object.keys(goalNumbers[goal.type]).map(name => [name]), ...(goalOptions[goal.type] ?? []).map(name => [name, { start: 1 }])] : [];
  return [
    choiceField(t('goalName'), goal?.type ?? '', [['', t('asBefore')], ...named('goal', Object.keys(goalNumbers))], type => {
      if (type) stage.goal = { type, ...goalNumbers[type] };
      else delete stage.goal;
    }),
    ...numbers.map(([name, options]) => numberField(t(`goalNumber.${name}`), goal, name, limits.goal[name], options)),
  ];
};

const escortFields = stage => {
  const { map, mission } = doc.data;
  const { escort } = stage;
  if (!mission.escort) return null;
  const roads = Object.keys(map.roads);
  return [
    choiceField(t('stage.escort'), escort?.road ?? '', [['', t('asBefore')], ...roads.map(name => [name, name])], road => {
      if (road) stage.escort = { ...escort, road, from: 0, to: lengthOf(road) };
      else delete stage.escort;
    }),
    escort && [
      row(numberField(t('escort.from'), escort, 'from', limits.trigger), numberField(t('escort.to'), escort, 'to', limits.trigger)),
      switchField(t('boards'), escort, 'boards'),
    ],
  ];
};

const objectiveFields = stage => !doc.data.mission.escort && [
  choiceField(t('stage.objective'), stage.objective ? 'new' : '', [['', t('asBefore')], ['new', t('newPlace')]], value => {
    if (value) stage.objective = [view.x, view.z].map(Math.round);
    else delete stage.objective;
  }),
  stage.objective && placeFields(stage.objective, 0, 1),
];

const havenField = () => markField(t('haven'), doc.data.mission, 'haven', t('noHaven'));

const transportFields = stage => [choiceField(t('stage.transport'), stage.transport ?? '', [['', t('asBefore')], ...named('transport', transports)], value => {
  if (value) stage.transport = value;
  else delete stage.transport;
}), stage.transport === 'foot' && havenField()];

const stageFields = {
  goal: goalFields,
  escort: escortFields,
  objective: objectiveFields,
  area: stage => numberField(t('stage.area'), stage, 'area', limits.area, { start: doc.data.map.area }),
  transport: transportFields,
  blackout: stage => switchField(t('stage.blackout'), stage, 'blackout'),
  signalsOff: stage => switchField(t('stage.signalsOff'), stage, 'signalsOff'),
  quench: stage => markField(t('stage.quench'), stage, 'quench', t('no')),
  waits: stage => switchField(t('stage.waits'), stage, 'waits'),
  weather: stage => weatherFields(stage, true),
  wind: stage => windFields(stage, t('asBefore')),
};

const changeText = (key, stage) => {
  if (key === 'goal') return t(`goal.${stage.goal.type}`);
  if (key === 'weather') return weatherText(stage.weather);
  if (key === 'wind') return windText(stage.wind);
  const value = stage.escort && key === 'escort' ? stage.escort.road : stage[key];
  const text = t(`stage.${key}`);
  return typeof value === 'object' || value === true ? text : `${text}: ${key === 'transport' ? t(`transport.${value}`) : value}`;
};
const changesOf = stage => Object.keys(stageFields).filter(key => stage[key] !== undefined).map(key => changeText(key, stage)).join('; ');

const freshStage = () => ({ id: nextName(t('stageStem'), idsOf(doc.data.mission)) });

const addStage = () => {
  const { mission } = doc.data;
  mission.stages ??= [];
  updateSession({ selected: `stages.${mission.stages.push(freshStage()) - 1}` });
  commit();
};

const addWay = i => {
  const { stages } = doc.data.mission;
  const ways = [stages[i]].flat();
  stages[i] = [...ways, { ...freshStage(), when: { after: 60 } }];
  updateSession({ selected: `stages.${i}.${ways.length}` });
  commit();
};

const move = (keys, by) => {
  const { stages } = doc.data.mission;
  const list = keys.length > 1 ? stages[keys[0]] : stages;
  const from = keys.at(-1);
  const to = from + by;
  [list[from], list[to]] = [list[to], list[from]];
  updateSession({ selected: `stages.${[...keys.slice(0, -1), to, ...session.selected.split('.').slice(keys.length + 1)].join('.')}` });
  commit();
};

const moveButtons = (keys, count, [before, after]) => row(
  button(t(before), () => move(keys, -1), { disabled: keys.at(-1) === 0 }),
  button(t(after), () => move(keys, 1), { disabled: keys.at(-1) === count - 1 }));

export const stageForm = stage => {
  const { mission } = doc.data;
  const keys = keysOf(session.selected);
  const [turn] = keys;
  const { stages } = mission;
  const known = stagesOf({ stages: stages.slice(0, turn) }).map(({ id }) => id);
  const ids = idsOf(mission).filter(id => id !== stage.id);
  const users = usersOf('stages', stage.id);
  return [
    idField(t('name'), stage.id, next => {
      relink(mission, 'stages', stage.id, next);
      stage.id = next;
    }, ids),
    triggerFields(stage, true, { label: t('stageStarts'), none: t('afterGoal'), known, begins: true }),
    title(t('stageChanges')),
    ...Object.values(stageFields).map(fields => fields(stage)),
    users.length && [title(t('startsHere')), userList(users)],
    title(t('stageOrder')),
    keys.length > 1 && moveButtons(keys, stages[turn].length, ['wayUp', 'wayDown']),
    moveButtons([turn], stages.length, keys.length > 1 ? ['choiceEarlier', 'choiceLater'] : ['earlier', 'later']),
    button(t('addWay'), () => addWay(turn), { disabled: [stages[turn]].flat().length >= limits.branches[1] }),
    note(t('wayAbout')),
  ];
};

const stageButton = (stage, id, number) => button([
  make('strong', {}, `${number}. ${stage.id}`),
  make('span', {}, stage.when ? whenText(stage.when) : t('afterGoal')),
  changesOf(stage) && make('span', {}, `→ ${changesOf(stage)}`),
], () => select(id), { chosen: session.selected === id });

const stepRow = (step, i) => {
  const id = `stages.${i}`;
  if (!Array.isArray(step)) return make('li', {}, stageButton(step, id, i + 2));
  return make('li', { className: 'choice' },
    make('p', {}, t('choice', { number: i + 2 })),
    make('ol', {}, step.map((way, n) => make('li', {}, stageButton(way, `${id}.${n}`, `${i + 2}${String.fromCharCode(97 + n)}`)))),
    step.length < limits.branches[1] && button(t('addWay'), () => addWay(i)));
};

export const stageSection = ({ goal, stages = [] }) => [
  title(t('stages')),
  make('ol', { className: 'course' }, make('li', {}, make('p', {}, t('firstStage', { goal: t(`goal.${goal.type}`) }))), stages.map(stepRow)),
  !stages.length && note(t('stagesAbout')),
  button(t('addStage'), addStage, { disabled: stages.length >= limits.stages[1] }),
];

const renameMark = (name, next) => {
  const { mission } = doc.data;
  mission.marks = Object.fromEntries(Object.entries(mission.marks).map(([key, spot]) => [key === name ? next : key, spot]));
  relink(mission, 'marks', name, next);
  updateSession({ selected: `marks.${next}` });
};

const toggleModel = (mark, model) => {
  const { models = [] } = mark;
  mark.models = models.includes(model) ? models.filter(other => other !== model) : [...models, model];
  if (!mark.models.length) delete mark.models;
  commit();
};

const modelFields = mark => {
  const { models = [] } = mark;
  const near = furnish(doc.data.map, doc.data.mission).objects.filter(item => isBreakable(item) && isAt(mark, item));
  const names = [...new Set([...models, ...near.map(({ model }) => model)])];
  return names.length > 0 && [
    title(t('markModels')),
    make('div', { className: 'palette' }, names.map(model => {
      const chosen = models.includes(model);
      return button(t(`model.${model}`), () => toggleModel(mark, model), { chosen, disabled: !chosen && models.length >= limits.markModels[1] });
    })),
    !models.length && note(t('allModels')),
  ];
};

export const markForm = ({ at }, name) => {
  const { marks } = doc.data.mission;
  const users = usersOf('marks', name);
  return [
    idField(t('name'), name, next => renameMark(name, next), Object.keys(marks).filter(other => other !== name)),
    numberField(t('radius'), marks[name], 'radius', limits.radius),
    placeFields(at, 0, 1),
    modelFields(marks[name]),
    ...users.length ? [title(t('usedBy')), userList(users)] : [note(t('markUnused'))],
  ];
};

export const markSection = ({ goal, marks = {} }) => [
  title(t('marks')),
  Object.keys(marks).length ? make('ol', {}, Object.keys(marks).map(name => make('li', {}, button(name, () => select(`marks.${name}`), { chosen: false })))) : note(t('marksAbout')),
  button(t('newMark'), () => placeMark(), { chosen: session.tool?.key === 'mark', disabled: Object.keys(marks).length >= limits.marks[1] }),
  !isContract({ goal }) && havenField(),
];

export const mayRemove = async id => {
  if (!linked.test(id)) return true;
  const [group, key] = id.split('.');
  const users = usersOf(group, group === 'stages' ? locate(doc.data, id).value.id : key);
  return !users.length || await ask({ title: t('remove'), lines: [t('removeUsed', { name: nameOf(doc.data, id) }), ...users.map(([, text]) => text)], actions: [['yes', t('remove')], ['', t('cancel')]] }) === 'yes';
};

const metresOf = (data, id, holders) => {
  const spots = marksOf(data.mission).filter(({ holder }) => holders.includes(holder));
  return spots.flatMap(({ line, holder, key }) => {
    const points = line(data);
    return points ? [mark(`${id}.${key}`, id, pathOf(points), holder, key, { shape: shapes[key] ?? 'flag', label: `${holder[key]} m` })] : [];
  });
};

export const startHandles = (data, selected) => {
  const [group, key] = selected?.split('.') ?? [];
  const when = data.mission[group]?.[key]?.when;
  const isShown = when?.route !== undefined && !when.stage;
  return when && !isShown ? metresOf(data, `${group}.${key}`, [when]) : [];
};

export const storyHandles = (data, selected) => {
  const { marks = {} } = data.mission;
  const stage = selected?.startsWith('stages.') && locate(data, selected).value;
  return [
    ...Object.entries(marks).flatMap(([name, spot]) => {
      const id = `marks.${name}`;
      return [
        ...selected === id ? [edge(id, spot.at, spot.radius, limits.radius, value => { spot.radius = value; })] : [],
        pin(id, spot.at, { shape: 'ring', label: name }),
      ];
    }),
    ...stage ? metresOf(data, selected, [stage.escort, stage.when]) : [],
    ...stage?.objective ? [pin(`${selected}.objective`, stage.objective, { owner: selected, shape: 'finish', label: t('objective') })] : [],
  ];
};
