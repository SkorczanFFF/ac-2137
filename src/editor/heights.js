import { limits } from '../config/limits.js';
import { doc } from './document.js';
import { button, make } from './dom.js';
import { groundAt } from './ground.js';
import { choiceField, fine, note, numberField, row } from './fields.js';
import { bound, mark } from './items.js';
import { pathOf } from './marks.js';
import { select } from './selection.js';
import { session, updateSession } from './session.js';
import { t } from './texts.js';
import { start } from './tools.js';

const rangeOf = ({ points, heights }, i) => [(heights[i - 1]?.[0] ?? -1) + 1, (heights[i + 1]?.[0] ?? Math.floor(pathOf(points).length) + 1) - 1];

const pairAt = (path, metre) => {
  const { x, z } = path.at(metre);
  return [metre, groundAt([x, z])];
};

export const heightHandles = (name, road) => (road.heights ?? []).map((pair, i) => {
  const id = `roads.${name}.heights.${i}`;
  const path = pathOf(road.points);
  return mark(id, id, path, pair, 0, { label: `${pair[1]} m`, move(x, z) { pair[0] = bound(Math.floor(path.nearest({ x, z }).along), rangeOf(road, i)); } });
});

const addHeight = name => start(`heights.${name}`, t('hint.height', { name }), (x, z) => {
  const road = doc.data.map.roads[name];
  if (!road?.heights) return updateSession({ tool: null });
  const path = pathOf(road.points);
  const metre = Math.floor(path.nearest({ x, z }).along);
  if (!road.heights.some(([other]) => other === metre)) road.heights = [...road.heights, pairAt(path, metre)].sort(([a], [b]) => a - b);
  return `roads.${name}.heights.${road.heights.findIndex(([other]) => other === metre)}`;
});

const setHeights = (road, name, isOwn) => {
  if (isOwn) {
    const path = pathOf(road.points);
    road.heights = [0, Math.floor(path.length)].map(metre => pairAt(path, metre));
    return;
  }
  delete road.heights;
  if (session.selected.includes('.heights.')) updateSession({ selected: `roads.${name}.points.0` });
};

export const heightFields = (road, name) => {
  const { heights } = road;
  const idOf = i => `roads.${name}.heights.${i}`;
  return [
    choiceField(t('roadHeight'), heights ? 'own' : '', [['', t('onGround')], ['own', t('ownHeight')]], value => setHeights(road, name, value)),
    heights && [
      make('ol', {}, heights.map(([metre, height], i) => make('li', {}, button(t('heightRow', { metre, height }), () => select(idOf(i)), { chosen: session.selected === idOf(i) })))),
      button(t('addHeight'), () => addHeight(name), { chosen: session.tool?.key === `heights.${name}`, disabled: heights.length >= limits.heights[1] }),
      note(t('heightsAbout', { max: limits.grade * 100 })),
    ],
  ];
};

export const heightForm = (road, i) => row(numberField(t('metre'), road.heights[i], 0, rangeOf(road, i)), numberField(t('height'), road.heights[i], 1, limits.wayHeight, fine));
