import { handlesOf, layers, lengthOf, locate } from './items.js';
import { t } from './texts.js';

const names = {
  stamps: ({ radius, height }) => t('stampRow', { radius, height }),
  sea: () => t('sea'),
  roads: (road, name) => t('roadRow', { name, length: lengthOf(road) }),
  objects: ({ model }) => t(`model.${model}`),
  vegetation: ({ model, density, zone, near }) => t(`plantRow.${zone ? 'zone' : near ? 'near' : 'all'}`, { name: t(`model.${model}`), density }),
  groups: ({ kind, count }) => t('groupRow', { name: t(`kind.${kind}`), count }),
  vehicles: ({ kind, offset }) => t(offset === undefined ? 'vehicleRow' : 'convoyRow', { name: t(`vehicle.${kind}`), offset }),
  escort: (_, mark) => t(`escort.${mark}`),
  objective: () => t('objective'),
  radio: ({ say }) => t(say),
};
const layerOf = { stamps: 'terrain', sea: 'terrain', roads: 'roads', objects: 'objects', vegetation: 'plants', groups: 'units', vehicles: 'units' };

export const partOf = (data, id) => {
  const [group, key] = id.split('.');
  return { group, key, item: locate(data, `${group}.${key}`).value };
};

export const nameOf = (data, id) => {
  const { group, key, item } = partOf(data, id);
  return names[group](item, key);
};

export const placeOf = (data, path) => {
  const id = path.replace(/^(map|mission)\./, '').replace(/\[(\d+)\]/g, '.$1');
  const [group, key] = id.split('.');
  const found = layers.flatMap(layer => handlesOf(data, layer, null).map(({ owner, at }) => ({ layer, selected: owner, at }))).find(({ selected }) => selected && (id === selected || id.startsWith(`${selected}.`)));
  return found ?? { layer: layerOf[group] ?? (path.startsWith('mission.') ? 'mission' : 'map'), selected: Number(key) >= 0 ? `${group}.${key}` : null };
};
