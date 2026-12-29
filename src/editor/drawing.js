import { limits } from '../config/limits.js';
import { escortsOf } from '../missions/stages.js';
import { commit, doc } from './document.js';
import { locate, removeItem } from './items.js';
import { nextName, relink } from './links.js';
import { addOutline, outlines, toShore } from './outlines.js';
import { session, updateSession } from './session.js';
import { mayRemove } from './story.js';
import { t } from './texts.js';
import { defaults, start } from './tools.js';

const lines = {
  roads: { key: 'road', make: points => ({ width: defaults.road, points }), needs: escortsOf, follows: ({ groups, vehicles: cars }) => [...groups, ...cars] },
  rails: { key: 'rail', make: points => points, needs: ({ trains = [] }) => trains, follows: () => [] },
  waterways: { key: 'waterway', make: points => points, needs: ({ vehicles: cars }) => cars, follows: () => [] },
};
const pointsId = (kind, name) => kind === 'roads' ? `roads.${name}.points` : `${kind}.${name}`;

export const isNeeded = (kind, name) => lines[kind].needs(doc.data.mission).some(item => item[lines[kind].key] === name);

const rekey = (items, name, next) => Object.fromEntries(Object.entries(items).map(([other, item]) => [other === name ? next : other, item]));

export const renameLine = (kind, name, next) => {
  const { map, mission } = doc.data;
  const { key, needs, follows } = lines[kind];
  map[kind] = rekey(map[kind], name, next);
  for (const item of [...needs(mission), ...follows(mission)]) if (item[key] === name) item[key] = next;
  updateSession({ selected: session.selected.replace(`${kind}.${name}.`, `${kind}.${next}.`) });
};

export const removeLine = (kind, name) => {
  const { map, mission } = doc.data;
  const { key, follows } = lines[kind];
  delete map[kind][name];
  for (const item of follows(mission)) if (item[key] === name) for (const field of [key, 'until', 'stop']) delete item[field];
  updateSession({ selected: null });
  commit();
};

export const extendLine = (kind, name) => start(`extend.${kind}.${name}`, t('hint.extend', { name }), (x, z) => {
  const id = pointsId(kind, name);
  const points = locate(doc.data, id).value;
  if (!points) return updateSession({ tool: null });
  const [first, last] = [points[0], points.at(-1)].map(point => Math.hypot(point[0] - x, point[1] - z));
  if (first && last) points[first < last ? 'unshift' : 'push']([x, z]);
  return `${id}.${first < last ? 0 : points.length - 1}`;
});

export const draw = (key, hint, least, create, aim = (x, z) => [x, z]) => {
  let sketch = [];
  let id = null;
  const place = (...spot) => {
    const [x, z] = aim(...spot);
    const drawn = id && locate(doc.data, id).value;
    const points = drawn ?? sketch;
    const last = points.at(-1);
    if (last && last[0] === x && last[1] === z) return undefined;
    points.push([x, z]);
    if (points.length < least) return updateSession({ tool: { ...session.tool, ghost: sketch } });
    if (!drawn) {
      id = create(points);
      sketch = [];
    }
    updateSession({ selected: `${id}.${points.length - 1}`, tool: { ...session.tool, ghost: null } });
    return commit();
  };
  updateSession({ tool: session.tool?.key === key ? null : { key, hint, place } });
};

export const newLine = kind => draw(kind, t('hint.line', { name: t(`newLine.${kind}`) }), limits.roadPoints[0], points => {
  const { map } = doc.data;
  map[kind] ??= {};
  const name = nextName(lines[kind].key, Object.keys(map[kind]));
  map[kind][name] = lines[kind].make(points);
  return pointsId(kind, name);
});

export const drawOutline = kind => draw(kind, t('hint.outline', { name: t(`newOutline.${kind}`) }), outlines[kind].points[0], points => {
  return `${addOutline(doc.data.map, kind, { ...outlines[kind].start(points), points })}.points`;
}, (x, z) => toShore(doc.data.map, kind, x, z));

export const renameOutline = (kind, name, next) => {
  const { map, mission } = doc.data;
  map[kind] = rekey(map[kind], name, next);
  relink(mission, kind, name, next);
  updateSession({ selected: [kind, next, ...session.selected.split('.').slice(2)].join('.') });
};

export const removeOutline = async id => {
  if (!await mayRemove(id)) return;
  removeItem(doc.data, id);
  updateSession({ selected: null });
  commit();
};
