import { hasWindows, models } from '../config/assets.js';
import { buildings } from '../config/destruction.js';
import { limits } from '../config/limits.js';
import { people } from '../config/people.js';
import { surfaces } from '../config/scene.js';
import { arrivals, defaultOrder, startOrders } from '../config/tactics.js';
import { vehicles } from '../config/vehicles.js';
import { conditionTypes } from '../core/triggers.js';
import { escortsOf } from '../missions/stages.js';
import { doc } from './document.js';
import { button } from './dom.js';
import { choiceField, fine, idField, named, note, numberField, row } from './fields.js';
import { locate } from './items.js';
import { routeOf } from './marks.js';
import { partOf, valueText } from './names.js';
import { radioKeys } from './problems.js';
import { session } from './session.js';
import { t } from './texts.js';
import { conditionNames, defaults, extendRoad, plantCircle, removePond, removeRoad, renameRoad, setKind, setOrder, startTrigger } from './tools.js';
import { view } from './view.js';

const angle = { step: 1, factor: 180 / Math.PI, nudge: 15 };
const nearStart = 60;

const place = (holder, x, z) => {
  const far = doc.data.map.size / 2 + limits.roadMargin;
  return row(numberField('X', holder, x, [-far, far]), numberField('Z', holder, z, [-far, far]));
};

const whenNote = (key, when) => note(t(key, { list: Object.entries(when).map(([name, value]) => `${t(`condition.${name}`)} (${valueText(name, value)})`).join(', ') }));

const triggerFields = (item, optional) => {
  const given = Object.keys(item.when ?? {});
  if (given.length > 1 || given.some(key => !conditionTypes[key]?.editable)) return whenNote('fileTrigger', item.when);
  const [name] = given;
  const names = named('condition', conditionNames());
  return [
    choiceField(t('trigger'), name ?? '', optional ? [['', t('atStart')], ...names] : names, next => {
      if (!next) delete item.when;
      else item.when = next === 'time' ? { time: defaults.time } : startTrigger(...item.at ?? [view.x, view.z]);
    }),
    name && numberField(t(`conditionValue.${name}`), item.when, name, limits.trigger),
  ];
};

const departureField = voyage => Number.isFinite(voyage.departs) ? numberField(t('departs'), voyage, 'departs', limits.trigger) : whenNote('fileDeparts', voyage.departs);

const optionField = (label, item, key, none, options) => choiceField(label, item[key] ?? '', [['', none], ...options], value => {
  if (value) item[key] = value;
  else delete item[key];
});
const roadField = item => choiceField(t('road'), item.road ?? '', [['', t('straight')], ...Object.keys(doc.data.map.roads).map(name => [name, name])], value => {
  if (value) item.road = value;
  else for (const key of ['road', 'until']) delete item[key];
});
const switchField = (label, item, key) => choiceField(label, item[key] ? 'yes' : '', [['', t('no')], ['yes', t('yes')]], value => {
  if (value) item[key] = true;
  else delete item[key];
});
const modelField = item => choiceField(t('modelName'), item.model, named('model', Object.keys(models)), value => {
  item.model = value;
  if (!buildings[value]?.frame) delete item.scars;
  if (!hasWindows(value)) delete item.lit;
});

const forms = {
  stamps: stamp => [row(numberField(t('radius'), stamp, 'radius', limits.stampRadius), numberField(t('height'), stamp, 'height', limits.stampHeight)), place(stamp, 'x', 'z')],

  sea: (_, key) => [
    place(locate(doc.data, session.selected).value, 0, 1),
    key === 'ponds' && button(t('removePond'), () => removePond(Number(session.selected.split('.')[2])), { className: 'risky' }),
  ],

  roads(road, name) {
    const { map, mission } = doc.data;
    const taken = Object.keys(map.roads).filter(other => other !== name);
    const used = escortsOf(mission).some(escort => escort.road === name);
    return [
      idField(t('name'), name, value => renameRoad(name, value), taken),
      numberField(t('width'), road, 'width', limits.roadWidth, fine),
      choiceField(t('surfaceName'), road.surface ?? '', [['', t('unpaved')], ...named('surface', surfaces)], value => {
        if (value) road.surface = value;
        else for (const key of ['surface', 'tram', 'lamps']) delete road[key];
      }),
      road.surface && row(switchField(t('tram'), road, 'tram'), switchField(t('lamps'), road, 'lamps')),
      place(locate(doc.data, session.selected).value, 0, 1),
      button(t('extendRoad'), () => extendRoad(name)),
      button(t('removeRoad'), () => removeRoad(name), { className: 'risky', disabled: used }),
      used && note(t('roadInUse')),
    ];
  },

  squares: square => [
    row(numberField(t('radius'), square, 'radius', limits.squareRadius), numberField(t('island'), square, 'island', limits.island)),
    switchField(t('lamps'), square, 'lamps'),
    place(square, 'x', 'z'),
  ],

  objects: item => [modelField(item), place(item, 'x', 'z'), numberField(t('turn'), item, 'turn', limits.turn, angle)],

  vegetation: layer => [
    modelField(layer),
    row(numberField(t('density'), layer, 'density', limits.density, fine), numberField(t('clear'), layer, 'clear', limits.clear)),
    choiceField(t('where'), layer.zone ? 'zone' : layer.near ? 'near' : 'all', named('place', ['all', 'near', 'zone']), value => {
      if (value === 'zone') return plantCircle(layer);
      delete layer.zone;
      if (value === 'near') layer.near ??= nearStart;
      else delete layer.near;
      return undefined;
    }),
    layer.near && numberField(t('near'), layer, 'near', limits.near),
    layer.zone && [numberField(t('radius'), layer.zone, 2, limits.zoneRadius), place(layer.zone, 0, 1)],
  ],

  groups: group => [
    choiceField(t('kindName'), group.kind, named('kind', Object.keys(people)), value => setKind(group, value)),
    row(numberField(t('count'), group, 'count', limits.count), numberField(t('radius'), group, 'radius', limits.radius)),
    people[group.kind].arms && choiceField(t('orderName'), group.order ?? defaultOrder(group.when), named('order', Object.keys(startOrders)), value => setOrder(group, value)),
    group.order === 'advance' && [roadField(group), optionField(t('arrivalName'), group, 'arrival', t('onFoot'), named('arrival', arrivals))],
    triggerFields(group, true),
    place(group.at, 0, 1),
  ],

  vehicles: car => [
    choiceField(t('kindName'), car.kind, named('vehicle', Object.keys(vehicles)), value => {
      car.kind = value;
      delete car[vehicles[value].afloat ? 'road' : 'waterway'];
    }),
    car.at ? [
      numberField(t('turn'), car, 'turn', limits.turn, angle),
      !vehicles[car.kind].afloat && !car.voyage && roadField(car),
      car.voyage ? [departureField(car.voyage), car.voyage.wait !== undefined && numberField(t('wait'), car.voyage, 'wait', limits.trigger)] : triggerFields(car, true),
      place(car.at, 0, 1),
    ] : numberField(t('offset'), car, 'offset', limits.offset),
  ],

  escort: (_, mark) => numberField(t(`escort.${mark}`), doc.data.mission.escort, mark, [0, Math.floor(routeOf(doc.data).length)]),

  objective: () => place(doc.data.mission.objective, 0, 1),

  radio: message => [
    choiceField(t('radioText'), message.say, radioKeys.map(name => [name, t(name)]), value => { message.say = value; }),
    triggerFields(message, false),
  ],
};

export const formOf = id => {
  const { group, key, item } = partOf(doc.data, id);
  return forms[group](item, key);
};
