import { conditionTypes } from '../core/triggers.js';
import { handlesOf, layers, lengthOf, locate } from './items.js';
import { t } from './texts.js';

const names = {
  stamps: ({ radius, height }) => t('stampRow', { radius, height }),
  sea: (_, key) => t(key === 'ponds' ? 'pond' : 'sea'),
  roads: (road, name) => t('roadRow', { name, length: lengthOf(road) }),
  squares: ({ radius }) => t('squareRow', { radius }),
  objects: ({ model }) => t(`model.${model}`),
  vegetation: ({ model, density, zone, near }) => t(`plantRow.${zone ? 'zone' : near ? 'near' : 'all'}`, { name: t(`model.${model}`), density }),
  groups: ({ kind, count }) => t('groupRow', { name: t(`kind.${kind}`), count }),
  vehicles: ({ kind, offset }) => t(offset === undefined ? 'vehicleRow' : 'convoyRow', { name: t(`vehicle.${kind}`), offset }),
  escort: (_, mark) => t(`escort.${mark}`),
  objective: () => t('objective'),
  radio: ({ say }) => t(say),
};
const layerOf = { stamps: 'terrain', sea: 'terrain', fields: 'terrain', yards: 'terrain', waterways: 'terrain', roads: 'roads', rails: 'roads', squares: 'roads', objects: 'objects', vegetation: 'plants', groups: 'units', vehicles: 'units', trains: 'units' };

export const partOf = (data, id) => {
  const [group, key] = id.split('.');
  return { group, key, item: locate(data, `${group}.${key}`).value };
};

const units = { seconds: ' s', metres: ' m' };
export const valueText = (name, value) => `${value}${units[conditionTypes[name]?.takes] ?? ''}`;
const startOf = ({ when = {} }) => Object.entries(when).map(([name, value]) => valueText(name, value));
const labelOf = (data, id) => {
  const { group, key, item } = partOf(data, id);
  return [names[group](item, key), ...group === 'groups' || group === 'vehicles' ? startOf(item) : []].join(', ');
};

export const nameOf = (data, id) => {
  const label = labelOf(data, id);
  const [, list, i] = id.match(/^(groups|vehicles|squares|stamps|sea\.ponds)\.(\d+)/) ?? [];
  const twins = Array.from({ length: i ?? 0 }, (_, n) => labelOf(data, `${list}.${n}`)).filter(other => other === label).length;
  return twins ? `${label} (${twins + 1})` : label;
};

export const placeOf = (data, path) => {
  const id = path.replace(/^(map|mission)\./, '').replace(/\[(\d+)\]/g, '.$1');
  const [group, key, branch] = id.split('.');
  const { marks = {}, stages = [] } = data.mission;
  if (group === 'marks' && marks[key]) return { layer: 'objects', selected: null, at: marks[key].at, name: t('markName', { name: key }) };
  if (group === 'stages' && stages[key]) return { layer: 'mission', selected: null, name: t('stageName', { name: [stages[key]].flat()[Number(branch) || 0].id }) };
  const found = layers.flatMap(layer => handlesOf(data, layer, null).map(({ owner, at }) => ({ layer, selected: owner, at }))).find(({ selected }) => selected && (id === selected || id.startsWith(`${selected}.`)));
  return found ?? { layer: layerOf[group] ?? (path.startsWith('mission.') ? 'mission' : 'map'), selected: Number(key) >= 0 && names[group] ? `${group}.${key}` : null };
};
