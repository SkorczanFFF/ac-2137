import { buildings } from '../config/destruction.js';

export const isHouse = ({ model }) => Boolean(buildings[model]?.frame);
export const isBreakable = ({ model, unbreakable }) => !unbreakable && buildings[model]?.health < Infinity;
export const isCracked = ({ model, health }) => health < buildings[model]?.health / 2;
// What a contract may keep from breaking. A building is protected by a mark instead.
export const isProp = thing => isBreakable(thing) && !isHouse(thing);
export const isAt = ({ at: [x, z], radius }, place) => Math.hypot(place.x - x, place.z - z) < radius;
// A thrown wreck still belongs to the place where it stood.
export const isMarked = (mark, thing) => isAt(mark, thing.stood ?? thing) && (!mark.models || mark.models.includes(thing.model));
export const housesAt = (mark, things) => things.filter(thing => isHouse(thing) && isMarked(mark, thing));
export const targetsOf = ({ goal: { wins }, marks = {} }, things) => [...new Set([wins.fallen, wins.razed].flatMap(name => Object.hasOwn(marks, name) ? housesAt(marks[name], things) : []))];
