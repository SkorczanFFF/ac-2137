import { hasWindows, models } from '../config/assets.js';
import { buildings } from '../config/destruction.js';
import { crops } from '../config/ground.js';
import { limits } from '../config/limits.js';
import { surfaces } from '../config/scene.js';
import { doc } from './document.js';
import { button } from './dom.js';
import { extendLine, isNeeded, removeLine, removeOutline, renameLine } from './drawing.js';
import { angle, choiceField, fine, idField, named, note, numberField, placeFields as place, precise, row, switchField } from './fields.js';
import { locate } from './items.js';
import { routeOf } from './marks.js';
import { partOf } from './names.js';
import { session } from './session.js';
import { markForm, stageForm } from './story.js';
import { t } from './texts.js';
import { plantCircle, removePond } from './tools.js';
import { unitForms } from './unit-forms.js';
import { triggerFields } from './when.js';
import { lineFields, radioKeys } from './words.js';

const nearStart = 60;
const scarredRooms = 8;

const optionField = (label, item, key, start) => choiceField(label, item[key] === undefined ? '' : 'yes', [['', t('no')], ['yes', t('yes')]], value => {
  if (value) item[key] = start();
  else delete item[key];
});

const modelField = item => choiceField(t('modelName'), item.model, named('model', Object.keys(models)), value => {
  item.model = value;
  if (!buildings[value]?.frame) delete item.scars;
  if (!hasWindows(value)) delete item.lit;
});

const lineForm = (kind, name, ...fields) => {
  const needed = isNeeded(kind, name);
  return [
    idField(t('name'), name, value => renameLine(kind, name, value), Object.keys(doc.data.map[kind]).filter(other => other !== name)),
    ...fields,
    place(locate(doc.data, session.selected).value, 0, 1),
    button(t(`extendLine.${kind}`), () => extendLine(kind, name)),
    button(t(`removeLine.${kind}`), () => removeLine(kind, name), { className: 'risky', disabled: needed }),
    needed && note(t(`lineInUse.${kind}`)),
  ];
};

const outlineValues = {
  crop: item => choiceField(t('cropName'), item.crop, named('crop', Object.keys(crops)), value => { item.crop = value; }),
  turn: item => numberField(t('rows'), item, 'turn', limits.turn, angle),
};
const outlineForm = item => {
  const [kind, i, , point] = session.selected.split('.');
  return [
    Object.keys(item).map(key => outlineValues[key]?.(item)),
    point && [place(item.points[point], 0, 1), button(t('removeOutline'), () => removeOutline(`${kind}.${i}`), { className: 'risky' })],
  ];
};

const forms = {
  ...unitForms,

  stamps: stamp => [row(numberField(t('radius'), stamp, 'radius', limits.stampRadius), numberField(t('height'), stamp, 'height', limits.stampHeight)), place(stamp, 'x', 'z')],

  sea: (_, key) => [
    place(locate(doc.data, session.selected).value, 0, 1),
    key === 'ponds' && button(t('removePond'), () => removePond(Number(session.selected.split('.')[2])), { className: 'risky' }),
  ],

  roads(road, name) {
    return lineForm('roads', name,
      numberField(t('width'), road, 'width', limits.roadWidth, fine),
      choiceField(t('surfaceName'), road.surface ?? '', [['', t('unpaved')], ...named('surface', surfaces)], value => {
        if (value) road.surface = value;
        else for (const key of ['surface', 'tram', 'lamps']) delete road[key];
      }),
      road.surface && row(switchField(t('tram'), road, 'tram'), switchField(t('lamps'), road, 'lamps')));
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

  marks: markForm,
  stages: stageForm,
};

export const formOf = id => {
  const { group, key, item } = partOf(doc.data, id);
  return (forms[group] ?? outlineForm)(item, key);
};
