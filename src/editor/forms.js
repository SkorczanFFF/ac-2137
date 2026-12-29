import { hasWindows, models } from '../config/assets.js';
import { buildings } from '../config/destruction.js';
import { crops } from '../config/ground.js';
import { ice } from '../config/ice.js';
import { limits } from '../config/limits.js';
import { surfaces } from '../config/scene.js';
import { doc } from './document.js';
import { breakForm } from './breaks.js';
import { button } from './dom.js';
import { extendLine, isNeeded, removeLine, removeOutline, renameLine, renameOutline } from './drawing.js';
import { angle, choiceField, fine, idField, named, note, numberField, optionField, placeFields as place, precise, row, switchField } from './fields.js';
import { floodForm } from './floods.js';
import { groundAt } from './ground.js';
import { heightFields, heightForm } from './heights.js';
import { locate } from './items.js';
import { routeOf } from './marks.js';
import { partOf } from './names.js';
import { middleOf, outlines } from './outlines.js';
import { session } from './session.js';
import { markForm, stageForm } from './story.js';
import { t } from './texts.js';
import { defaults, plantCircle, removePond } from './tools.js';
import { unitForms } from './unit-forms.js';
import { triggerFields } from './when.js';
import { lineFields, radioKeys } from './words.js';

const nearStart = 60;
const scarredRooms = 8;

const modelField = item => choiceField(t('modelName'), item.model, named('model', Object.keys(models)), value => {
  item.model = value;
  if (!buildings[value]?.frame) delete item.scars;
  if (!hasWindows(value)) delete item.lit;
});

const nameField = (kind, name, set) => idField(t('name'), name, value => set(kind, name, value), Object.keys(doc.data.map[kind]).filter(other => other !== name));

const lineForm = (kind, name, ...fields) => {
  const needed = isNeeded(kind, name);
  const [, , part, i] = session.selected.split('.');
  return [
    nameField(kind, name, renameLine),
    part === 'heights' ? heightForm(doc.data.map.roads[name], Number(i)) : place(locate(doc.data, session.selected).value, 0, 1),
    ...fields,
    button(t(`extendLine.${kind}`), () => extendLine(kind, name)),
    button(t(`removeLine.${kind}`), () => removeLine(kind, name), { className: 'risky', disabled: needed }),
    needed && note(t(`lineInUse.${kind}`)),
  ];
};

const outlineValues = {
  crop: item => choiceField(t('cropName'), item.crop, named('crop', Object.keys(crops)), value => { item.crop = value; }),
  turn: item => numberField(t('rows'), item, 'turn', limits.turn, angle),
  height: item => [
    choiceField(t('yardHeight'), item.height === undefined ? '' : 'own', [['', t('onGround')], ['own', t('ownHeight')]], value => {
      if (value) item.height = groundAt(middleOf(item.points));
      else delete item.height;
    }),
    item.height !== undefined && numberField(t('height'), item, 'height', limits.wayHeight, fine),
  ],
  level: item => numberField(t('waterLevel'), item, 'level', limits.lakeLevel, fine),
  depth: item => [
    choiceField(t('inside'), item.depth ? 'water' : '', [['water', t('lakeWater')], ['', t('lakeDry')]], value => {
      if (value) item.depth = defaults.sea.depth;
      else delete item.depth;
    }),
    item.depth ? numberField(t('depth'), item, 'depth', limits.seaDepth) : note(t('dryAbout')),
  ],
  holds: item => numberField(t('holds'), item, 'holds', limits.holds, { start: ice.holds }),
};
const outlineForm = (item, key) => {
  const [kind, , , point] = session.selected.split('.');
  return [
    outlines[kind].name && nameField(kind, key, renameOutline),
    outlines[kind].values.map(value => outlineValues[value](item)),
    point && [place(item.points[point], 0, 1), button(t('removeOutline'), () => removeOutline(`${kind}.${key}`), { className: 'risky' })],
  ];
};

const forms = {
  ...unitForms,

  stamps: stamp => [row(numberField(t('radius'), stamp, 'radius', limits.stampRadius), numberField(t('height'), stamp, 'height', limits.stampHeight, fine)), place(stamp, 'x', 'z')],

  sea: (_, key) => [
    place(locate(doc.data, session.selected).value, 0, 1),
    key === 'ponds' && button(t('removePond'), () => removePond(Number(session.selected.split('.')[2])), { className: 'risky' }),
  ],

  roads(road, name) {
    return lineForm('roads', name,
      numberField(t('width'), road, 'width', limits.roadWidth, fine),
      choiceField(t('surfaceName'), road.surface ?? '', [['', t('unpaved')], ...named('surface', surfaces)], value => {
        if (value) road.surface = value;
        else for (const key of ['surface', 'tram']) delete road[key];
      }),
      road.surface && switchField(t('tram'), road, 'tram'),
      switchField(t('lamps'), road, 'lamps'),
      (!road.surface || road.hidden) && switchField(t('hiddenRoad'), road, 'hidden'),
      ...heightFields(road, name));
  },

  rails: (_, name) => lineForm('rails', name),

  waterways: (_, name) => lineForm('waterways', name),

  squares: square => [
    row(numberField(t('radius'), square, 'radius', limits.squareRadius), numberField(t('island'), square, 'island', limits.island)),
    switchField(t('lamps'), square, 'lamps'),
    place(square, 'x', 'z'),
  ],

  objects: item => [
    modelField(item), place(item, 'x', 'z'), numberField(t('turn'), item, 'turn', limits.turn, angle),
    buildings[item.model]?.frame && [
      optionField(t('scars'), item, 'scars', () => ({ side: item.turn, rooms: scarredRooms })),
      item.scars && row(numberField(t('scarredRooms'), item.scars, 'rooms', limits.scars), numberField(t('scarredSide'), item.scars, 'side', limits.turn, angle)),
    ],
    hasWindows(item.model) && (doc.data.map.climate.light.lit || item.lit !== undefined ? [
      optionField(t('ownLight'), item, 'lit', () => limits.lit[1]),
      item.lit !== undefined && numberField(t('lit'), item, 'lit', limits.lit, precise),
    ] : note(t('darkMap'))),
  ],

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

  escort: (_, mark) => numberField(t(`escort.${mark}`), doc.data.mission.escort, mark, [0, Math.floor(routeOf(doc.data).length)]),

  objective: () => place(doc.data.mission.objective, 0, 1),

  radio: message => [
    ...lineFields(t('radioText'), message, radioKeys()),
    triggerFields(message, false),
  ],

  breaks: breakForm,
  floods: floodForm,
  marks: markForm,
  stages: stageForm,
};

export const formOf = id => {
  const { group, key, item } = partOf(doc.data, id);
  return (forms[group] ?? outlineForm)(item, key);
};
