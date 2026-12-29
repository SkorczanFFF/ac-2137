import { kinds, skins } from '../config/assets.js';
import { frames, materials } from '../config/destruction.js';
import { limits } from '../config/limits.js';
import { checks } from '../missions/validate.js';
import { warmth } from './geometry.js';

const { number, whole, oneOf, flag, tuple, list, shape } = checks;
const [place, length, taper, warmer] = ['place', 'length', 'taper', 'warmer'].map(name => number(limits.model[name]));
const triangles = whole(limits.model.triangles);
const material = oneOf(Object.keys(materials));
const text = (value, path) => typeof value === 'string' ? [] : [{ code: 'missing', path }];

const solid = shape({ at: tuple(place, place, place), size: tuple(length, length, length) }, {
  turn: number(limits.turn), top: tuple(taper, taper), sides: whole(limits.model.sides), lump: whole(limits.model.seed), heat: number(limits.model.heat), material, fine: flag,
});
const [aside, up] = [[0, limits.model.rooms[1] - 1], limits.model.storeys].map(whole);
const cell = tuple(aside, up, aside);
const inside = shape({ at: tuple(place, place, place), size: tuple(length, length, length) }, {
  turn: number(limits.turn), tilt: number(limits.turn), round: oneOf(['up', 'along']), times: tuple(whole(limits.model.copies), whole(limits.model.copies)), step: tuple(number(limits.model.step), number(limits.model.step)),
  warmth: number(limits.model.warmth), albedo: number(limits.albedo), fine: flag,
});
const open = shape({}, { from: cell, to: cell, apart: oneOf(['floors', 'shafts']), floor: flag, things: list(inside, limits.model.things) });
const structure = shape({}, {
  storey: number(limits.model.storey), rooms: tuple(whole(limits.model.rooms), whole(limits.model.rooms)),
  core: list(tuple(whole([0, limits.model.rooms[1]]), whole([0, limits.model.rooms[1]])), limits.model.cores), splits: list(whole(limits.model.rooms), limits.model.splits), open: list(open, limits.model.spaces), albedo: number(limits.albedo),
});
const windows = shape({}, {
  ...Object.fromEntries(['gap', 'rise', 'sill', 'arch', 'lean'].map(name => [name, number(limits.model[name])])), size: tuple(number(limits.model.pane), number(limits.model.pane)), lit: number(limits.lit),
});
const { building: most } = limits;
const strength = shape({ walls: number(most.walls) }, {
  health: number(most.health), frame: oneOf(Object.keys(frames)), reserve: number(most.reserve), roof: number(most.armor), armor: number(most.armor),
  cover: number(most.cover), rises: number(most.rises), blaze: number(most.blaze), charge: shape({ blast: number(most.blast), push: number(most.push), damage: number(most.damage) }),
  ...Object.fromEntries(['shelter', 'deck', 'long', 'wreck', 'low', 'cold', 'sloped', 'hoist'].map(name => [name, flag])),
});
const required = { kind: oneOf(kinds), triangles: tuple(triangles, triangles), detail: number(limits.model.detail), warm: oneOf(Object.keys(warmth)), warmer: tuple(warmer, warmer), albedo: number(limits.albedo) };
const optional = { skin: oneOf(Object.keys(skins)), material, cover: number(limits.model.cover), sunk: number(limits.model.sunk), afloat: flag, tree: flag, strength, structure, windows };
const drawn = shape({ ...required, shapes: list(solid, limits.model.shapes) }, optional);
const packed = shape({ ...required, file: text, fit: shape({}, { x: length, y: length, z: length }) }, optional);

const crowded = ({ structure: { open = [] } = {} }, path) => {
  const pieces = open.flatMap(({ things = [] }) => things).reduce((sum, { times: [columns, rows] = [1, 1] }) => sum + columns * rows, 0);
  return whole(limits.model.pieces)(pieces, `${path}.structure.open`);
};

export const validateModel = (model, path) => {
  const wrong = (model?.file ? packed : drawn)(model, path);
  return wrong.length ? wrong : crowded(model, path);
};
