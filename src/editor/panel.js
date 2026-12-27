import { models } from '../config/assets.js';
import { goalNumbers } from '../config/goals.js';
import { people } from '../config/people.js';
import { arrivals, defaultOrder, startOrders } from '../config/tactics.js';
import { vehicles } from '../config/vehicles.js';
import { t as gameText } from '../core/i18n.js';
import { commit, doc } from './document.js';
import { button, make } from './dom.js';
import { choiceField, idField, numberField } from './fields.js';
import { radioKeys } from './files.js';
import { copyItem, lengthOf, locate, removeItem } from './items.js';
import { routeOf } from './marks.js';
import { session, updateSession } from './session.js';
import { t } from './texts.js';
import {
  addPlants, addSea, conditionNames, defaults, extendRoad, newRoad, placeGroup, placeObject, placeObjective, placeStamp, placeVehicle,
  plantCircle, removeEscort, renameRoad, setEscort, setGoal, setKind, setOrder, startTrigger,
} from './tools.js';
import { armed, limits } from './validate.js';
import { view } from './view.js';

const degrees = 180 / Math.PI;
const fine = { step: 0.1 };
const precise = { step: 0.01 };
const angle = { step: 1, factor: degrees };
const teamStart = { name: 'team', count: 3, ahead: 0, lateral: 4 };
const nearStart = 60;

const named = (group, keys) => keys.map(key => [key, t(`${group}.${key}`)]);
const title = text => make('h2', {}, text);
const note = text => make('p', {}, text);
const row = (...items) => make('div', { className: 'row' }, ...items);
const palette = (group, keys, place) => make('div', { className: 'palette' }, keys.map(key => button(t(`${group}.${key}`), () => place(key), { chosen: session.tool?.key === `${group === 'model' ? 'object' : group === 'kind' ? 'group' : group}.${key}` })));
const change = action => () => {
  action();
  commit();
};

const select = id => {
  const { value } = locate(doc.data, id);
  const at = value.at ?? value.zone ?? (Array.isArray(value) ? value : value.x === undefined ? null : [value.x, value.z]);
  if (at) Object.assign(view, { x: at[0], z: at[1] });
  updateSession({ selected: id, tool: null, moved: true });
};

const rows = (name, items, text) => items.length ? make('ol', {}, items.map((item, i) => make('li', {}, button(text(item, i), () => select(`${name}.${i}`), { chosen: session.selected === `${name}.${i}` })))) : null;

export const removeSelected = () => {
  if (!session.selected || !removeItem(doc.data, session.selected)) return;
  updateSession({ selected: null });
  commit();
};

export const copySelected = () => {
  const selected = session.selected && copyItem(doc.data, session.selected);
  if (!selected) return;
  updateSession({ selected });
  commit();
};

const removal = () => button(t('remove'), removeSelected);
const itemActions = () => row(button(t('copy'), copySelected), removal());
const place = (holder, x, z) => {
  const far = doc.data.map.size / 2 + limits.roadMargin;
  return row(numberField('X', holder, x, [-far, far]), numberField('Z', holder, z, [-far, far]));
};

const triggerFields = (item, optional) => {
  const [name] = Object.keys(item.when ?? {});
  const names = named('condition', conditionNames());
  return [
    choiceField(t('trigger'), name ?? '', optional ? [['', t('atStart')], ...names] : names, next => {
      if (!next) delete item.when;
      else item.when = next === 'time' ? { time: defaults.time } : startTrigger(...item.at ?? [view.x, view.z]);
    }),
    name && numberField(t(`conditionValue.${name}`), item.when, name, limits.trigger),
  ];
};

const optionField = (label, item, key, none, options) => choiceField(label, item[key] ?? '', [['', none], ...options], value => {
  if (value) item[key] = value;
  else delete item[key];
});
const roadField = (item, { roads }) => optionField(t('road'), item, 'road', t('straight'), Object.keys(roads).map(name => [name, name]));
const arrivalField = group => optionField(t('arrivalName'), group, 'arrival', t('onFoot'), named('arrival', arrivals));

const chosenIn = name => {
  const [group, key] = session.selected?.split('.') ?? [];
  return group === name ? { key, value: doc.data.map[name]?.[key] ?? doc.data.mission[name]?.[key] } : {};
};

const sections = {
  map({ map, mission }) {
    const { climate } = map;
    return [
      title(t('files')),
      idField(t('missionFile'), doc.data.name, value => { doc.data.name = value; }),
      idField(t('mapFile'), mission.map, value => { mission.map = value; }),
      title(t('layer.map')),
      row(numberField(t('size'), map, 'size', limits.size, { step: 100 }), numberField(t('area'), map, 'area', limits.area, { step: 10 })),
      row(numberField(t('relief'), map, 'relief', limits.relief, fine), numberField(t('seed'), map, 'seed', limits.seed)),
      title(t('climate')),
      row(numberField(t('ground'), climate, 'ground', limits.celsius), numberField(t('road'), climate, 'road', limits.celsius)),
      row(numberField(t('water'), climate, 'water', limits.celsius), numberField(t('contrast'), climate, 'contrast', limits.contrast, fine)),
      numberField(t('shade'), climate, 'shade', limits.shade, fine),
      row(numberField(t('coldest'), climate.window, 0, limits.celsius), numberField(t('hottest'), climate.window, 1, limits.celsius)),
      title(t('nightLight')),
      row(numberField(t('moon'), climate.light, 'moon', limits.light, precise), numberField(t('sky'), climate.light, 'sky', limits.light, precise)),
      row(numberField(t('coldest'), climate.light.window, 0, limits.light, precise), numberField(t('hottest'), climate.light.window, 1, limits.light, precise)),
      title(t('brightness')),
      row(numberField(t('ground'), climate.albedo, 'land', limits.albedo, precise), numberField(t('road'), climate.albedo, 'road', limits.albedo, precise)),
      numberField(t('water'), climate.albedo, 'water', limits.albedo, precise),
    ];
  },

  terrain({ map }) {
    const { value: stamp } = chosenIn('stamps');
    const point = session.selected?.startsWith('sea.') && locate(doc.data, session.selected).value;
    return [
      title(t('stamps')),
      button(t('addStamp'), placeStamp, { chosen: session.tool?.key === 'stamp' }),
      rows('stamps', map.stamps, ({ radius, height }) => t('stampRow', { radius, height })),
      stamp && make('fieldset', {}, row(numberField(t('radius'), stamp, 'radius', limits.stampRadius), numberField(t('height'), stamp, 'height', limits.stampHeight)), place(stamp, 'x', 'z'), itemActions()),
      title(t('sea')),
      map.sea
        ? [row(numberField(t('depth'), map.sea, 'depth', limits.seaDepth), numberField(t('shore'), map.sea, 'shore', limits.shore)), point ? make('fieldset', {}, place(point, 0, 1), removal()) : note(t('seaAbout')), button(t('removeSea'), change(() => { map.sea = null; }))]
        : button(t('addSea'), addSea),
    ];
  },

  roads({ map, mission }) {
    const { key: name, value: road } = chosenIn('roads');
    return [
      button(t('newRoad'), newRoad, { chosen: session.tool?.key === 'road' }),
      make('ol', {}, Object.entries(map.roads).map(([key, item]) => make('li', {}, button(t('roadRow', { name: key, length: lengthOf(item) }), () => select(`roads.${key}.points.${Math.floor(item.points.length / 2)}`), { chosen: key === name })))),
      road && make('fieldset', {},
        row(idField(t('name'), name, value => renameRoad(name, value)), numberField(t('width'), road, 'width', limits.roadWidth, fine)),
        button(t('extendRoad'), () => extendRoad(name), { chosen: session.tool?.key === `extend.${name}` }),
        place(locate(doc.data, session.selected).value, 0, 1),
        row(button(t('removePoint'), removeSelected, { disabled: road.points.length <= limits.roadPoints[0] }), button(t('removeRoad'), change(() => {
          delete map.roads[name];
          updateSession({ selected: null });
        }), { disabled: mission.escort?.road === name })),
        mission.escort?.road === name && note(t('roadInUse'))),
      !road && note(t('roadsAbout')),
    ];
  },

  objects({ map }) {
    const { value: item } = chosenIn('objects');
    return [
      item && make('fieldset', {},
        choiceField(t('modelName'), item.model, named('model', Object.keys(models)), value => { item.model = value; }),
        place(item, 'x', 'z'), numberField(t('turn'), item, 'turn', limits.turn, angle), itemActions()),
      title(t('addObject')),
      palette('model', Object.keys(models), placeObject),
      note(t('objectCount', { count: map.objects.length, max: limits.objects[1] })),
    ];
  },

  plants({ map }) {
    const { value: layer } = chosenIn('vegetation');
    const where = layer && (layer.zone ? 'zone' : layer.near ? 'near' : 'all');
    return [
      rows('vegetation', map.vegetation, item => t(`plantRow.${item.zone ? 'zone' : item.near ? 'near' : 'all'}`, { name: t(`model.${item.model}`), density: item.density })),
      layer && make('fieldset', {},
        choiceField(t('modelName'), layer.model, named('model', Object.keys(models)), value => { layer.model = value; }),
        row(numberField(t('density'), layer, 'density', limits.density, fine), numberField(t('clear'), layer, 'clear', limits.clear)),
        choiceField(t('where'), where, named('place', ['all', 'near', 'zone']), value => {
          if (value === 'zone') return plantCircle(layer);
          delete layer.zone;
          if (value === 'near') layer.near ??= nearStart;
          else delete layer.near;
          return undefined;
        }),
        layer.near && numberField(t('near'), layer, 'near', limits.near),
        layer.zone && [numberField(t('radius'), layer.zone, 2, limits.zoneRadius), place(layer.zone, 0, 1)],
        itemActions()),
      title(t('addPlants')),
      palette('model', Object.keys(models).filter(key => models[key].warm === 'none'), addPlants),
    ];
  },

  units(data) {
    const { groups, vehicles: cars, escort, objective } = data.mission;
    const { value: group } = chosenIn('groups');
    const { value: car } = chosenIn('vehicles');
    const mark = session.selected?.startsWith('escort.') && session.selected.split('.')[1];
    return [
      group && make('fieldset', {},
        choiceField(t('kindName'), group.kind, named('kind', Object.keys(people)), value => setKind(group, value)),
        row(numberField(t('count'), group, 'count', limits.count), numberField(t('radius'), group, 'radius', limits.radius)),
        people[group.kind].arms && choiceField(t('orderName'), group.order ?? defaultOrder(group.when), named('order', Object.keys(startOrders)), value => setOrder(group, value)),
        group.order === 'advance' && [roadField(group, data.map), arrivalField(group)], triggerFields(group, true), place(group.at, 0, 1), itemActions()),
      car && make('fieldset', {},
        choiceField(t('kindName'), car.kind, named('vehicle', Object.keys(vehicles)), value => { car.kind = value; }),
        car.at ? [
          numberField(t('turn'), car, 'turn', limits.turn, angle), !vehicles[car.kind].afloat && roadField(car, data.map),
          car.voyage ? numberField(t('departs'), car.voyage, 'departs', limits.trigger) : triggerFields(car, true), place(car.at, 0, 1),
        ] : numberField(t('offset'), car, 'offset', limits.offset),
        itemActions()),
      mark && make('fieldset', {}, numberField(t(`escort.${mark}`), escort, mark, [0, Math.floor(routeOf(data).length)])),
      session.selected === 'objective' && objective && make('fieldset', {}, title(t('objective')), place(objective, 0, 1), removal()),
      title(t('addGroup')),
      palette('kind', Object.keys(people), placeGroup),
      title(t('addVehicle')),
      palette('vehicle', Object.keys(vehicles), placeVehicle),
      title(t('unitList')),
      rows('groups', groups, ({ kind, count }) => t('groupRow', { name: t(`kind.${kind}`), count })),
      rows('vehicles', cars, ({ kind, offset }) => t(offset === undefined ? 'vehicleRow' : 'convoyRow', { name: t(`vehicle.${kind}`), offset })),
    ];
  },

  mission({ map, mission }) {
    const { goal, escort, radio, objective } = mission;
    const roads = Object.keys(map.roads);
    const { value: message } = chosenIn('radio');
    return [
      title(t('goalTitle')),
      choiceField(t('goalName'), goal.type, named('goal', Object.keys(goalNumbers)), setGoal),
      ...Object.keys(goalNumbers[goal.type]).map(name => numberField(t(`goalNumber.${name}`), goal, name, limits.goal[name])),
      numberField(t('victims'), mission, 'victims', limits.victims),
      button(t(objective ? 'moveObjective' : 'addObjective'), placeObjective, { chosen: session.tool?.key === 'objective' }),
      title(t('escortTitle')),
      roads.length ? choiceField(t('escortRoad'), escort?.road ?? '', [['', t('noEscort')], ...roads.map(name => [name, name])], value => value ? setEscort(value) : removeEscort()) : note(t('needRoad')),
      escort && [
        row(numberField(t('escort.from'), escort, 'from', limits.trigger), numberField(t('escort.to'), escort, 'to', limits.trigger)),
        row(numberField(t('pace'), escort, 'pace', limits.pace, fine), choiceField(t('kindName'), escort.kind, named('kind', armed), value => { escort.kind = value; })),
        ...escort.teams.map((team, i) => make('fieldset', {},
          row(idField(t('teamName'), team.name, value => { team.name = value; }), numberField(t('count'), team, 'count', limits.teamCount)),
          row(numberField(t('ahead'), team, 'ahead', limits.ahead), numberField(t('lateral'), team, 'lateral', limits.lateral)),
          button(t('removeTeam'), change(() => escort.teams.splice(i, 1)), { disabled: escort.teams.length <= limits.teams[0] }))),
        button(t('addTeam'), change(() => escort.teams.push({ ...teamStart })), { disabled: escort.teams.length >= limits.teams[1] }),
      ],
      title(t('radio')),
      rows('radio', radio, ({ say }) => gameText(say)),
      message && make('fieldset', {},
        choiceField(t('radioText'), message.say, radioKeys.map(name => [name, gameText(name)]), value => { message.say = value; }),
        triggerFields(message, false),
        removal()),
      button(t('addRadio'), change(() => updateSession({ selected: `radio.${radio.push({ when: { time: 0 }, say: radioKeys[0] }) - 1}` })), { disabled: radio.length >= limits.radio[1] }),
    ];
  },
};

export const createPanel = root => {
  const controls = () => [...root.querySelectorAll('input, select, button')];
  const nameOf = control => control?.closest('.field')?.firstChild.textContent ?? control?.textContent;
  let pressed = false;
  let late = false;

  const render = () => {
    late = pressed;
    if (pressed) return;
    const name = nameOf(document.activeElement);
    const focused = controls().indexOf(document.activeElement);
    const { scrollTop } = root;
    root.replaceChildren(...sections[session.layer](doc.data).flat(3).filter(Boolean));
    root.scrollTop = scrollTop;
    const control = controls()[focused];
    if (control && nameOf(control) === name) control.focus({ preventScroll: true });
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
