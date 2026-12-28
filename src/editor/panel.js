import { kinds, models } from '../config/assets.js';
import { goalNumbers } from '../config/goals.js';
import { limits } from '../config/limits.js';
import { people } from '../config/people.js';
import { vehicles } from '../config/vehicles.js';
import { stagesOf } from '../missions/stages.js';
import { freeName } from './catalog.js';
import { commit, doc } from './document.js';
import { button, iconButton, make } from './dom.js';
import { choiceField, fine, idField, named, note, numberField, row, title } from './fields.js';
import { formOf } from './forms.js';
import { nameOf } from './names.js';
import { radioKeys } from './problems.js';
import { createSelection, select } from './selection.js';
import { session, updateSession } from './session.js';
import { t } from './texts.js';
import { addPlants, addPond, addSea, newRoad, placeGroup, placeObject, placeObjective, placeSquare, placeStamp, placeVehicle, removeEscort, setEscort, setGoal } from './tools.js';

const precise = { step: 0.01 };
const teamStart = { name: 'team', count: 3, ahead: 0, lateral: 4 };
const unfolded = new Set();

const change = action => () => {
  action();
  commit();
};
const toolButton = (text, key, start) => button(text, start, { chosen: session.tool?.key === key });
const palette = (group, tool, keys, start) => make('div', { className: 'palette' }, named(group, keys).map(([key, text]) => toolButton(text, `${tool}.${key}`, () => start(key))));
const list = ids => ids.length ? make('ol', {}, ids.map(id => make('li', {}, button(nameOf(doc.data, id), () => select(id), { chosen: session.selected === id })))) : null;
const modelsOf = kind => Object.keys(models).filter(key => models[key].kind === kind);
const idsOf = (group, items) => items.map((_, i) => `${group}.${i}`);
const stageName = ({ id, goal }) => `${id} (${t(goal ? `goal.${goal.type}` : 'sameGoal')})`;
const stagesNote = steps => note(t('fileStages', { count: steps.length, list: steps.map(step => Array.isArray(step) ? t('branch', { list: step.map(stageName).join(', ') }) : stageName(step)).join('; ') }));
const fold = (name, ...items) => make('details', { open: unfolded.has(name), ontoggle: ({ target }) => unfolded[target.open ? 'add' : 'delete'](name) }, make('summary', { className: 'plate' }, t(name)), ...items);

const sections = {
  map({ map, mission }) {
    const { climate } = map;
    return [
      row(numberField(t('size'), map, 'size', limits.size, { step: 100 }), numberField(t('area'), map, 'area', limits.area, { step: 10 })),
      row(numberField(t('relief'), map, 'relief', limits.relief, fine), numberField(t('seed'), map, 'seed', limits.seed)),
      title(t('files')),
      idField(t('missionFile'), doc.data.name, value => { doc.data.name = value; }),
      idField(t('mapFile'), mission.map, value => { mission.map = value; }),
      fold('climate',
        row(numberField(t('ground'), climate, 'ground', limits.ground), numberField(t('road'), climate, 'road', limits.celsius)),
        row(numberField(t('water'), climate, 'water', limits.celsius), numberField(t('contrast'), climate, 'contrast', limits.contrast, fine)),
        numberField(t('shade'), climate, 'shade', limits.shade, fine),
        row(numberField(t('coldest'), climate.window, 0, limits.celsius), numberField(t('hottest'), climate.window, 1, limits.celsius))),
      fold('nightLight',
        row(numberField(t('moon'), climate.light, 'moon', limits.light, precise), numberField(t('sky'), climate.light, 'sky', limits.light, precise)),
        numberField(t('lit'), climate.light, 'lit', limits.lit, precise),
        row(numberField(t('coldest'), climate.light.window, 0, limits.light, precise), numberField(t('hottest'), climate.light.window, 1, limits.light, precise))),
      fold('brightness',
        row(numberField(t('ground'), climate.albedo, 'land', limits.albedo, precise), numberField(t('road'), climate.albedo, 'road', limits.albedo, precise)),
        numberField(t('water'), climate.albedo, 'water', limits.albedo, precise)),
    ];
  },

  terrain: ({ map }) => [
    toolButton(t('addStamp'), 'stamp', placeStamp),
    list(idsOf('stamps', map.stamps)),
    title(t('sea')),
    map.sea ? [
      row(numberField(t('depth'), map.sea, 'depth', limits.seaDepth), numberField(t('shore'), map.sea, 'shore', limits.shore)),
      button(t('removeSea'), change(() => { map.sea = null; }), { className: 'risky' }),
      button(t('addPond'), addPond, { disabled: map.sea.ponds?.length >= limits.ponds[1] }),
      list((map.sea.ponds ?? []).map((_, i) => `sea.ponds.${i}.0`)),
    ] : button(t('addSea'), addSea),
  ],

  roads: ({ map }) => [
    toolButton(t('newRoad'), 'road', newRoad),
    list(Object.entries(map.roads).map(([name, { points }]) => `roads.${name}.points.${Math.floor(points.length / 2)}`)),
    toolButton(t('newSquare'), 'square', placeSquare),
    list(idsOf('squares', map.squares ?? [])),
  ],

  objects: ({ map }) => [
    ...kinds.map(kind => fold(`modelKind.${kind}`, palette('model', 'object', modelsOf(kind), placeObject))),
    note(t('objectCount', { count: map.objects.length, max: limits.objects[1] })),
  ],

  plants: ({ map }) => [
    list(idsOf('vegetation', map.vegetation)),
    title(t('addPlants')),
    palette('model', 'plants', modelsOf('nature'), addPlants),
  ],

  units: ({ mission: { groups, vehicles: cars } }) => [
    title(t('addGroup')),
    palette('kind', 'group', Object.keys(people), placeGroup),
    title(t('addVehicle')),
    palette('vehicle', 'vehicle', Object.keys(vehicles), placeVehicle),
    title(t('unitList')),
    list([...idsOf('groups', groups), ...idsOf('vehicles', cars)]),
  ],

  mission({ map, mission }) {
    const { goal, escort, radio, objective, stages } = mission;
    const roads = Object.keys(map.roads);
    const isLedOn = stagesOf(mission).some(stage => stage.escort);
    return [
      choiceField(t('goalName'), goal.type, named('goal', Object.keys(goalNumbers)), setGoal),
      ...Object.keys(goalNumbers[goal.type]).map(name => numberField(t(`goalNumber.${name}`), goal, name, limits.goal[name])),
      numberField(t('victims'), mission, 'victims', limits.victims),
      stages?.length && stagesNote(stages),
      button(t(objective ? 'moveObjective' : 'addObjective'), () => {
        updateSession({ layer: 'units' });
        placeObjective();
      }),
      title(t('escortTitle')),
      roads.length ? choiceField(t('escortRoad'), escort?.road ?? '', [['', t('noEscort'), isLedOn], ...roads.map(name => [name, name])], value => value ? setEscort(value) : removeEscort()) : note(t('needRoad')),
      isLedOn && note(t('escortInStages')),
      escort && [
        row(numberField(t('escort.from'), escort, 'from', limits.trigger), numberField(t('escort.to'), escort, 'to', limits.trigger)),
        numberField(t('pace'), escort, 'pace', limits.pace, fine),
        ...escort.teams.map((team, i) => make('fieldset', {},
          row(idField(t('teamName'), team.name, value => { team.name = value; }), numberField(t('count'), team, 'count', limits.teamCount)),
          row(numberField(t('ahead'), team, 'ahead', limits.ahead), numberField(t('lateral'), team, 'lateral', limits.lateral)),
          button(t('removeTeam'), change(() => escort.teams.splice(i, 1)), { className: 'risky', disabled: escort.teams.length <= limits.teams[0] }))),
        button(t('addTeam'), change(() => escort.teams.push({ ...teamStart, name: freeName(teamStart.name, escort.teams.map(({ name }) => name)) })), { disabled: escort.teams.length >= limits.teams[1] }),
      ],
      title(t('radio')),
      list(idsOf('radio', radio)),
      button(t('addRadio'), change(() => updateSession({ selected: `radio.${radio.push({ when: { time: 0 }, say: radioKeys[0] }) - 1}` })), { disabled: radio.length >= limits.radio[1] }),
    ];
  },
};

export const createPanel = root => {
  const selection = createSelection(document.querySelector('#selection'));
  const header = make('header');
  const content = make('div', { className: 'scroll' });
  root.append(header, content);
  const controls = () => [...content.querySelectorAll('input, select, button, summary')];
  const labelOf = control => control?.closest('.field')?.firstChild.textContent ?? control?.textContent;
  let pressed = false;
  let late = false;
  let shown = null;

  const render = () => {
    late = pressed;
    if (pressed) return;
    const { layer, selected, tool, open } = session;
    session.open = open && !tool;
    document.body.classList.toggle('open', Boolean(session.open));
    selection.render();
    const chosen = tool ? null : selected;
    const name = labelOf(document.activeElement);
    const focused = controls().indexOf(document.activeElement);
    const { scrollTop } = content;
    header.replaceChildren(make('h2', {}, chosen ? nameOf(doc.data, chosen) : t(`layer.${layer}`)), iconButton('close', t('close'), () => updateSession({ open: false })));
    content.replaceChildren(...[chosen ? formOf(chosen) : sections[layer](doc.data)].flat(3).filter(Boolean));
    content.scrollTop = shown === `${layer} ${chosen}` ? scrollTop : 0;
    shown = `${layer} ${chosen}`;
    const control = controls()[focused];
    if (control && labelOf(control) === name) control.focus({ preventScroll: true });
  };

  root.addEventListener('pointerdown', () => { pressed = true; });
  for (const name of ['pointerup', 'pointercancel']) {
    addEventListener(name, () => {
      pressed = false;
      if (late) setTimeout(render);
    });
  }
  return { render };
};
