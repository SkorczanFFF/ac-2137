import { limits } from '../config/limits.js';
import { doc } from './document.js';
import { button } from './dom.js';
import { draw, removeOutline } from './drawing.js';
import { fine, note, numberField, placeFields, row, title } from './fields.js';
import { bound, chain, shift, tints } from './items.js';
import { session } from './session.js';
import { t } from './texts.js';
import { add, defaults } from './tools.js';
import { extendCourse } from './units.js';
import { triggerFields } from './when.js';
import { view } from './view.js';

const newBreak = { width: 60, speed: 6 };
const ringReach = 34;

const drawBreak = () => draw('break', t('hint.line', { name: t('addBreak') }), limits.breakPoints[0], points => {
  const { mission } = doc.data;
  mission.breaks ??= [];
  return `${add('breaks', mission.breaks, { when: { time: defaults.time }, points, ...newBreak })}.points`;
});

export const breakSection = ({ map, mission: { breaks = [] } }, list) => {
  if (!map.ice?.length && !breaks.length) return null;
  return [
    title(t('breaks')),
    list(breaks.map((_, i) => `breaks.${i}`)),
    map.ice?.length ? button(t('addBreak'), drawBreak, { chosen: session.tool?.key === 'break', disabled: breaks.length >= limits.breaks[1] }) : note(t('needIce')),
  ];
};

export const breakForm = (item, key) => {
  const id = `breaks.${key}`;
  const point = session.selected.split('.')[3];
  return [
    row(numberField(t('width'), item, 'width', limits.breakWidth), numberField(t('breakSpeed'), item, 'speed', limits.breakSpeed, fine)),
    triggerFields(item, false),
    button(t('extendBreak'), () => extendCourse(`${id}.points`), { disabled: item.points.length >= limits.breakPoints[1] }),
    point && [placeFields(item.points[point], 0, 1), button(t('removeOutline'), () => removeOutline(id), { className: 'risky' })],
  ];
};

const besideStart = ([[ax, az], [bx, bz]]) => {
  const heading = Math.atan2(bx - ax, bz - az);
  return side => [(ax + bx) / 2 + Math.cos(heading) * side, (az + bz) / 2 - Math.sin(heading) * side];
};

export const breakHandles = ({ mission: { breaks = [] } }, selected) => breaks.flatMap((item, i) => {
  const id = `breaks.${i}`;
  const { points, width } = item;
  const beside = besideStart(points);
  const [x, z] = beside(-Math.max(width / 2, ringReach * view.scale));
  const [middle, side] = [beside(0), beside(1)];
  const isOpen = selected === id || selected?.startsWith(`${id}.`);
  const across = (a, b) => Math.abs((a - middle[0]) * (side[0] - middle[0]) + (b - middle[1]) * (side[1] - middle[1]));
  return [
    ...isOpen ? [{ id: `${id}.width`, owner: id, at: beside(width / 2), shape: 'dot', tint: tints.water, move(a, b) { item.width = Math.round(bound(across(a, b) * 2, limits.breakWidth)); } }] : [],
    { id, owner: id, at: [x, z], shape: 'ring', tint: tints.water, move(a, b) { shift(points, Math.round(a - x), Math.round(b - z)); } },
    ...chain(`${id}.points`, points, false, tints.water),
  ];
});
