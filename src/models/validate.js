import { kinds, skins } from '../config/assets.js';
import { materials } from '../config/destruction.js';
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
const structure = shape({}, {
  storey: number(limits.model.storey), rooms: tuple(whole(limits.model.rooms), whole(limits.model.rooms)),
  core: list(tuple(whole([0, limits.model.rooms[1]]), whole([0, limits.model.rooms[1]])), limits.model.cores), splits: list(whole(limits.model.rooms), limits.model.splits), walls: oneOf(['x', 'z']), posts: flag, albedo: number(limits.albedo),
});
const required = { kind: oneOf(kinds), triangles: tuple(triangles, triangles), detail: number(limits.model.detail), warm: oneOf(Object.keys(warmth)), warmer: tuple(warmer, warmer), albedo: number(limits.albedo) };
const optional = { skin: oneOf(Object.keys(skins)), material, cover: number(limits.model.cover), sunk: number(limits.model.sunk), afloat: flag, structure };
const drawn = shape({ ...required, shapes: list(solid, limits.model.shapes) }, optional);
const packed = shape({ ...required, file: text, fit: shape({}, { x: length, y: length, z: length }) }, optional);

export const validateModel = (model, path) => (model?.file ? packed : drawn)(model, path);
