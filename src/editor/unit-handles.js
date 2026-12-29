import { people } from '../config/people.js';
import { trains as trainRules, vehicles } from '../config/vehicles.js';
import { chain, mark, pin, tints } from './items.js';
import { pathOf } from './marks.js';
import { t } from './texts.js';

const isOpen = (id, selected) => selected === id || Boolean(selected?.startsWith(`${id}.`));
const pathIn = (lines, name) => lines && Object.hasOwn(lines, name) ? pathOf(lines[name].points ?? lines[name]) : null;
const courseOf = ({ at, voyage: { course } }) => pathOf([at, ...course]);
const detourOf = car => {
  const { from, course } = car.voyage.detour;
  const { x, z } = courseOf(car).at(from);
  return pathOf([[x, z], ...course]);
};
const flags = (id, path, holder, keys, tint) => keys.filter(key => path && holder[key] !== undefined).map(key => mark(`${id}.${key}`, id.split('.', 2).join('.'), path, holder, key, { tint, label: t(`flag.${key}`) }));

export const groupHandles = ({ map }, group, id, selected) => isOpen(id, selected) ? flags(id, pathIn(map.roads, group.road), group, ['until', 'stop'], tints[people[group.kind].side]) : [];

export const detourHandles = (car, id, selected) => {
  if (!car.voyage?.detour || !isOpen(id, selected)) return [];
  const tint = tints[vehicles[car.kind].side];
  const key = `${id}.voyage.detour`;
  return [...flags(key, courseOf(car), car.voyage.detour, ['from', 'until'], tint), ...chain(`${key}.course`, car.voyage.detour.course, false, tint)];
};

export const trainHandles = ({ map, mission: { trains = [] } }, selected) => trains.flatMap((train, i) => {
  const id = `trains.${i}`;
  const tint = tints[train.side];
  const path = pathIn(map.rails, train.rail);
  if (!path) return [];
  const { voyage } = train;
  return [
    ...isOpen(id, selected) ? flags(id, path, train, ['stop', 'to'], tint) : [],
    ...voyage && isOpen(id, selected) ? flags(`${id}.voyage`, path, voyage, ['to'], tint) : [],
    ...voyage ? [pin(`${id}.voyage.gangway`, voyage.gangway, { shape: 'dot', tint, label: t('gangway') })] : [],
    mark(id, id, path, train, 'at', { shape: 'car', tint, label: train.id, late: train.when?.time, train, path }),
  ];
});

export const carsOf = ({ train: { at, to, wagons }, path }, footprint) => {
  const way = to < at ? -1 : 1;
  let behind = -trainRules.gap;
  return ['locomotive', ...wagons].map(model => {
    const [, back, , front] = footprint(model);
    behind += trainRules.gap + front - back;
    const { x, z, heading } = path.at(at - way * (behind - (front - back) / 2));
    return { at: [x, z], model, turn: heading };
  });
};

export const waysOf = ({ map, mission: { vehicles: cars, trains = [] } }, selected) => [
  ...cars.flatMap((car, i) => {
    if (!car.at || !car.voyage) return [];
    const way = { path: courseOf(car), tint: tints[vehicles[car.kind].side] };
    return [way, ...car.voyage.detour && isOpen(`vehicles.${i}`, selected) ? [{ ...way, path: detourOf(car), dash: [6, 5] }] : []];
  }),
  ...trains.flatMap((train, i) => isOpen(`trains.${i}`, selected) && pathIn(map.rails, train.rail) ? [{ path: pathIn(map.rails, train.rail), tint: tints[train.side] }] : []),
];

export const spotOf = ({ map, mission: { marks = {} } }, { rail, at, span }) => {
  const path = pathIn(map.rails, rail);
  if (!path) return marks[span]?.at;
  const { x, z } = path.at(at);
  return [x, z];
};
