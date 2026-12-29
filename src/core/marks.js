import { buildings } from '../config/destruction.js';

export const isHouse = ({ model }) => Boolean(buildings[model]?.frame);
export const isBreakable = ({ model }) => buildings[model]?.health < Infinity;
export const isCracked = ({ model, health }) => health < buildings[model]?.health / 2;
export const isAt = ({ at: [x, z], radius }, place) => Math.hypot(place.x - x, place.z - z) < radius;
export const isMarked = (mark, thing) => isAt(mark, thing) && (!mark.models || mark.models.includes(thing.model));
export const housesAt = (mark, things) => things.filter(thing => isHouse(thing) && isMarked(mark, thing));
export const targetsOf = ({ goal: { wins }, marks = {} }, things) => [...new Set([wins.fallen, wins.razed].flatMap(name => Object.hasOwn(marks, name) ? housesAt(marks[name], things) : []))];
