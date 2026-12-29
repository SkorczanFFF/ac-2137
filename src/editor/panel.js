import { kinds, models } from '../config/assets.js';
import { goalNumbers, goalOptions } from '../config/goals.js';
import { limits } from '../config/limits.js';
import { people } from '../config/people.js';
import { vehicles } from '../config/vehicles.js';
import { isContract } from '../missions/order.js';
import { stagesOf } from '../missions/stages.js';
import { escorts, sides } from '../missions/validate.js';
import { watersOf } from '../world/polygon.js';
import { breakSection } from './breaks.js';
import { freeName } from './catalog.js';
import { contractFields } from './contract.js';
import { change, doc } from './document.js';
import { button, iconButton, make } from './dom.js';
import { drawOutline, newLine } from './drawing.js';
import { angle, choiceField, fine, fold, idField, named, note, numberField, precise, row, title } from './fields.js';
import { floodSection } from './floods.js';
import { formOf } from './forms.js';
import { thingsOf } from './items.js';
import { compass, moonHeight, moonOf } from './moon.js';
import { layerKey, nameOf } from './names.js';
import { outlines } from './outlines.js';
import { createSelection, select } from './selection.js';
import { session, updateSession } from './session.js';
import { markSection, stageSection } from './story.js';
import { t } from './texts.js';
import { addPlants, addPond, addSea, placeGroup, placeObject, placeObjective, placeSquare, placeStamp, placeVehicle, removeEscort, setEscort, setGoal } from './tools.js';
import { addLift, addLoss, hasSpans, placeTrain, spanMarks } from './units.js';
import { weatherFields } from './weather.js';
import { grainSection, windFields } from './wildfire.js';
import { cardFields, radioKeys, rename } from './words.js';

const teamStart = { name: 'team', count: 3, ahead: 0, lateral: 4 };

const toolButton = (text, key, start, props) => button(text, start, { chosen: session.tool?.key === key, ...props });
const lineButton = kind => toolButton(t(`newLine.${kind}`), kind, () => newLine(kind));
const palette = (group, tool, keys, start) => make('div', { className: 'palette' }, named(group, keys).map(([key, text]) => toolButton(text, `${tool}.${key}`, () => start(key))));
const list = ids => ids.length ? make('ol', {}, ids.map(id => make('li', {}, button(nameOf(doc.data, id), () => select(id), { chosen: session.selected === id })))) : null;
const modelsOf = kind => Object.keys(models).filter(key => models[key].kind === kind);
const idsOf = (group, items) => items.map((_, i) => `${group}.${i}`);
const titled = (text, items) => items && [title(text), items];
const lineList = (kind, lines = {}) => list(Object.entries(lines).map(([name, line]) => {
  const points = line.points ?? line;
  return `${kind}.${name}${line.points ? '.points' : ''}.${Math.floor(points.length / 2)}`;
}));

const nameField = () => idField(t('missionFile'), doc.data.name, value => rename(doc.data, value));

const radioSection = ({ radio }) => [
  title(t('radio')),
  list(idsOf('radio', radio)),
  button(t('addRadio'), change(() => updateSession({ selected: `radio.${radio.push({ when: { time: 0 }, say: radioKeys()[0] }) - 1}` })), { disabled: radio.length >= limits.radio[1] }),
];

const contractSection = data => [
  fold('cardTitle', ...cardFields()),
  nameField(),
  ...contractFields(data),
  button(t('moveObjective'), placeObjective),
  markSection(data.mission),
  radioSection(data.mission),
];

const sections = {
  map({ map, mission }) {
    const { climate } = map;
    return [
      row(numberField(t('size'), map, 'size', limits.size, { step: 100 }), numberField(t('area'), map, 'area', limits.area, { step: 10 })),
      row(numberField(t('relief'), map, 'relief', limits.relief, fine), numberField(t('seed'), map, 'seed', limits.seed)),
      title(t('files')),
      nameField(),
      idField(t('mapFile'), mission.map, value => { mission.map = value; }),
      fold('climate',
        row(numberField(t('ground'), climate, 'ground', limits.ground), numberField(t('road'), climate, 'road', limits.celsius)),
        row(numberField(t('water'), climate, 'water', limits.celsius), numberField(t('contrast'), climate, 'contrast', limits.contrast, fine)),
        numberField(t('shade'), climate, 'shade', limits.shade, fine),
        row(numberField(t('coldest'), climate.window, 0, limits.celsius), numberField(t('hottest'), climate.window, 1, limits.celsius))),
      fold('weather', weatherFields(climate)),
      fold('nightLight',
        row(numberField(t('moon'), climate.light, 'moon', limits.light, precise), numberField(t('sky'), climate.light, 'sky', limits.light, precise)),
        row(numberField(t('moonHeading'), moonOf(climate.light), 'heading', compass, angle), numberField(t('moonHeight'), moonOf(climate.light), 'height', moonHeight, angle)),
        numberField(t('lit'), climate.light, 'lit', limits.lit, precise),
        row(numberField(t('coldest'), climate.light.window, 0, limits.light, precise), numberField(t('hottest'), climate.light.window, 1, limits.light, precise))),
      fold('brightness',
        row(numberField(t('ground'), climate.albedo, 'land', limits.albedo, precise), numberField(t('road'), climate.albedo, 'road', limits.albedo, precise)),
        numberField(t('water'), climate.albedo, 'water', limits.albedo, precise)),
    ];
  },

  terrain: ({ map }) => [
    make('div', { className: 'palette' },
      toolButton(t('addStamp'), 'stamp', placeStamp),
      Object.entries(outlines).map(([kind, { count, onWater }]) => toolButton(t(`newOutline.${kind}`), kind, () => drawOutline(kind), { disabled: Object.keys(map[kind] ?? {}).length >= count[1] || onWater && !map.sea }))),
    list(idsOf('stamps', map.stamps)),
    title(t('sea')),
    map.sea ? [
      row(numberField(t('depth'), map.sea, 'depth', limits.seaDepth), numberField(t('shore'), map.sea, 'shore', limits.shore)),
      button(t('removeSea'), change(() => { map.sea = null; }), { className: 'risky' }),
      button(t('addPond'), addPond, { disabled: map.sea.ponds?.length >= limits.ponds[1] }),
      list((map.sea.ponds ?? []).map((_, i) => `sea.ponds.${i}.0`)),
    ] : button(t('addSea'), addSea),
    watersOf(map).length > 0 && lineButton('waterways'),
    lineList('waterways', map.waterways),
    Object.keys(outlines).map(kind => titled(t(`outlines.${kind}`), list(Object.keys(map[kind] ?? {}).map(key => `${kind}.${key}`)))),
    fold('dam', ...t('damSteps').map(note)),
  ],

  roads: ({ map }) => [
    make('div', { className: 'palette' }, lineButton('roads'), lineButton('rails'), toolButton(t('newSquare'), 'square', placeSquare)),
    lineList('roads', map.roads),
    titled(t('rails'), lineList('rails', map.rails)),
    titled(t('squares'), list(idsOf('squares', map.squares ?? []))),
  ],

  objects: data => [
    ...kinds.map(kind => fold(`modelKind.${kind}`, palette('model', 'object', modelsOf(kind), placeObject))),
    note(t('objectCount', { count: thingsOf(data).length, max: limits[isContract(data.mission) ? 'extras' : 'objects'][1] })),
  ],

  plants: ({ map }) => [
    list(idsOf('vegetation', map.vegetation)),
    title(t('addPlants')),
    palette('model', 'plants', modelsOf('nature'), addPlants),
  ],

  units: ({ map: { rails = {} }, mission: { groups, vehicles: cars, trains = [] } }) => [
    title(t('addGroup')),
    palette('kind', 'group', Object.keys(people), placeGroup),
    title(t('addVehicle')),
    palette('vehicle', 'vehicle', Object.keys(vehicles), placeVehicle),
    title(t('addTrain')),
    Object.keys(rails).length ? palette('kind', 'train', sides, placeTrain) : note(t('needRail')),
    title(t('unitList')),
    list([...idsOf('groups', groups), ...idsOf('vehicles', cars), ...idsOf('trains', trains)]),
  ],

  mission({ map, mission }) {
    if (isContract(mission)) return contractSection(doc.data);
    const { goal, escort, objective, lifts = [], losses = [] } = mission;
    const spans = spanMarks(doc.data);
    const roads = Object.keys(map.roads);
    const isLedOn = stagesOf(mission).some(stage => stage.escort);
    return [
      fold('cardTitle', ...cardFields()),
      choiceField(t('goalName'), goal.type, named('goal', Object.keys(goalNumbers)), setGoal),
      ...Object.keys(goalNumbers[goal.type]).map(name => numberField(t(`goalNumber.${name}`), goal, name, limits.goal[name])),
      ...(goalOptions[goal.type] ?? []).map(name => numberField(t(`goalOption.${name}`), goal, name, limits.goal[name], { start: 1 })),
      numberField(t('victims'), mission, 'victims', limits.victims),
      windFields(mission, t('anyWind')),
      button(t(objective ? 'moveObjective' : 'addObjective'), () => {
        updateSession({ layer: 'units' });
        placeObjective();
      }),
      stageSection(mission),
      markSection(mission),
      title(t('escortTitle')),
      roads.length ? choiceField(t('escortRoad'), escort?.road ?? '', [['', t('noEscort'), isLedOn], ...roads.map(name => [name, name])], value => value ? setEscort(value) : removeEscort()) : note(t('needRoad')),
      isLedOn && note(t('escortInStages')),
      escort && [
        row(numberField(t('escort.from'), escort, 'from', limits.trigger), numberField(t('escort.to'), escort, 'to', limits.trigger)),
        row(choiceField(t('escortKind'), escort.kind, named('kind', escorts), value => { escort.kind = value; }), numberField(t('pace'), escort, 'pace', limits.pace, fine)),
        ...escort.teams.map((team, i) => make('fieldset', {},
          row(idField(t('teamName'), team.name, value => { team.name = value; }, escort.teams.filter(other => other !== team).map(({ name }) => name)), numberField(t('count'), team, 'count', limits.teamCount)),
          row(numberField(t('ahead'), team, 'ahead', limits.ahead), numberField(t('lateral'), team, 'lateral', limits.lateral)),
          numberField(t('needed'), team, 'needed', [limits.teamCount[0], team.count], { start: limits.teamCount[0] }),
          button(t('removeTeam'), change(() => escort.teams.splice(i, 1)), { className: 'risky', disabled: escort.teams.length <= limits.teams[0] }))),
        button(t('addTeam'), change(() => escort.teams.push({ ...teamStart, name: freeName(teamStart.name, escort.teams.map(({ name }) => name)) })), { disabled: escort.teams.length >= limits.teams[1] }),
      ],
      title(t('losses')),
      list(idsOf('losses', losses)),
      button(t('addLoss'), addLoss, { disabled: losses.length >= limits.losses[1] }),
      (hasSpans(map) || lifts.length > 0) && [
        title(t('lifts')),
        list(idsOf('lifts', lifts)),
        spans.length ? button(t('addLift'), addLift, { disabled: lifts.length >= limits.lifts[1] }) : note(t('needSpan')),
      ],
      breakSection(doc.data, list),
      floodSection(doc.data, list),
      grainSection(doc.data, list),
      radioSection(mission),
    ];
  },
};

export const createPanel = root => {
  const selection = createSelection(document.querySelector('#selection'));
  const header = make('header');
  const content = make('div', { className: 'scroll' });
  root.append(header, content);
  const controls = () => [...content.querySelectorAll('input, select, textarea, button, summary')];
  const labelOf = control => control?.closest('.field')?.firstChild.textContent ?? control?.textContent;
  let shown = null;

  const render = () => {
    const { layer, selected, tool, open } = session;
    session.open = open && !tool;
    document.body.classList.toggle('open', Boolean(session.open));
    selection.render();
    const chosen = tool ? null : selected;
    const name = labelOf(document.activeElement);
    const focused = controls().indexOf(document.activeElement);
    const { scrollTop } = content;
    header.replaceChildren(make('h2', {}, chosen ? nameOf(doc.data, chosen) : t(`layer.${layerKey(doc.data, layer)}`)), iconButton('close', t('close'), () => updateSession({ open: false })));
    content.replaceChildren(...[chosen ? formOf(chosen) : sections[layer](doc.data)].flat(Infinity).filter(Boolean));
    content.scrollTop = shown === `${layer} ${chosen}` ? scrollTop : 0;
    shown = `${layer} ${chosen}`;
    const control = controls()[focused];
    if (control && labelOf(control) === name) control.focus({ preventScroll: true });
  };

  return { render };
};
