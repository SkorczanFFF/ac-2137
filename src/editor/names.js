import { conditionTypes } from '../config/conditions.js';
import { isContract } from '../missions/order.js';
import { hectares } from '../missions/validate.js';
import { handlesOf, layersOf, lengthOf, locate } from './items.js';
import { outlines } from './outlines.js';
import { t } from './texts.js';
import { cardName, lineText } from './words.js';

const names = {
  stamps: ({ radius, height }) => t('stampRow', { radius, height }),
  sea: (_, key) => t(key === 'ponds' ? 'pond' : 'sea'),
  roads: (road, name) => t('roadRow', { name, length: lengthOf(road) }),
  rails: (points, name) => t('roadRow', { name, length: lengthOf({ points }) }),
  waterways: (points, name) => t('roadRow', { name, length: lengthOf({ points }) }),
  squares: ({ radius }) => t('squareRow', { radius }),
  objects: ({ model }) => t(`model.${model}`),
  vegetation: ({ model, density, zone, near }) => t(`plantRow.${zone ? 'zone' : near ? 'near' : 'all'}`, { name: t(`model.${model}`), density }),
  groups: ({ kind, count }) => t('groupRow', { name: t(`kind.${kind}`), count }),
  vehicles: ({ kind, offset }) => t(offset === undefined ? 'vehicleRow' : 'convoyRow', { name: t(`vehicle.${kind}`), offset }),
  trains: ({ id, wagons }) => t('trainRow', { name: id, count: wagons.length }),
  lifts: ({ span }) => t('liftRow', { name: span }),
  breaks: ({ width }) => t('breakRow', { width }),
  losses: ({ say }) => lineText(say),
  floods: ({ lake }) => t('floodRow', { name: lake }),
  fires: () => t('fire'),
  escort: (_, mark) => t(`escort.${mark}`),
  objective: () => t('objective'),
  radio: ({ say }) => lineText(say),
  marks: (_, name) => t('markName', { name }),
  stages: ({ id }) => t('stageName', { name: id }),
  ...Object.fromEntries(Object.keys(outlines).map(kind => [kind, ({ crop, points }, name) => t(`outlineRow.${kind}`, { name, crop: crop && t(`crop.${crop}`), area: hectares(points).toFixed(1) })])),
};
const layerOf = { stamps: 'terrain', sea: 'terrain', waterways: 'terrain', roads: 'roads', rails: 'roads', squares: 'roads', objects: 'objects', vegetation: 'plants', groups: 'units', vehicles: 'units', trains: 'units', ...Object.fromEntries(Object.keys(outlines).map(kind => [kind, 'terrain'])) };
const twinned = new RegExp(`^(groups|breaks|floods|fires|vehicles|squares|stamps|${Object.keys(outlines).join('|')}|sea\\.ponds)\\.(\\d+)`);

export const partOf = (data, id) => {
  const [group, key] = id.split('.');
  return { group, key, item: locate(data, group === 'stages' ? id : `${group}.${key}`).value };
};

const ownLayers = { objects: 'own', mission: 'contract' };
export const layerKey = ({ mission }, layer) => isContract(mission) ? ownLayers[layer] : layer;

const units = { seconds: ' s', metres: ' m' };
export const valueText = (name, value) => `${value}${units[conditionTypes[name]?.takes] ?? ''}`;
const startOf = ({ when = {} }) => Object.entries(when).map(([name, value]) => valueText(name, value));
const labelOf = (data, id) => {
  const { group, key, item } = partOf(data, id);
  return [names[group](item, key), ...['groups', 'vehicles', 'trains', 'fires'].includes(group) ? startOf(item) : []].join(', ');
};

export const nameOf = (data, id) => {
  const label = labelOf(data, id);
  const [, list, i] = id.match(twinned) ?? [];
  const twins = Array.from({ length: i ?? 0 }, (_, n) => labelOf(data, `${list}.${n}`)).filter(other => other === label).length;
  return twins ? `${label} (${twins + 1})` : label;
};

export const placeOf = (data, path) => {
  const id = path.replace(/^(map|mission)\./, '').replace(/\[(\d+)\]/g, '.$1');
  const [group, key, branch] = id.split('.');
  const { marks = {}, stages = [] } = data.mission;
  if (isContract(data.mission) && path.startsWith('map.')) return { layer: 'mission', selected: null, name: t('layer.map') };
  if (group === 'texts') return { layer: 'mission', selected: null, name: `${t(`settings.${key}`)}, ${cardName(branch)}` };
  if (group === 'haven') return { layer: 'mission', selected: null, name: t('haven') };
  if (group === 'marks' && marks[key]) return { layer: 'mission', selected: `marks.${key}`, at: marks[key].at };
  if (group === 'stages' && stages[key]) return { layer: 'mission', selected: Array.isArray(stages[key]) ? `stages.${key}.${Number(branch) || 0}` : `stages.${key}` };
  const places = layersOf(data.mission).flatMap(layer => handlesOf(data, layer, null).map(({ owner, at }) => ({ layer, selected: owner, at }))).filter(({ selected }) => selected);
  const found = places.find(({ selected }) => id === selected || id.startsWith(`${selected}.`)) ?? places.find(({ selected }) => selected.startsWith(`${group}.${key}.`));
  return found ?? { layer: layerOf[group] ?? (path.startsWith('mission.') ? 'mission' : 'map'), selected: Number(key) >= 0 && names[group] ? `${group}.${key}` : null };
};
