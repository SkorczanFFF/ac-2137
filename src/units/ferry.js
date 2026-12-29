import { MathUtils } from 'three';
import { tactics } from '../config/tactics.js';
import { state } from '../core/state.js';
import { createPath } from '../world/paths.js';
import { grounded } from '../world/terrain.js';
import { turnTo } from './targets.js';

const bypass = (path, { course, ...detour }) => {
  const { x, z } = path.at(detour.from);
  return { ...detour, path: createPath([[x, z], ...course]) };
};

export const createHaven = ({ at }) => {
  const gangway = grounded(...at);
  return { gangway, position: gangway, radius: 0, alive: true, boarding: true, along: 0 };
};

export const moor = ({ at, voyage: { departs, wait = 0, gangway, course, detour } }) => {
  const path = course && createPath([at, ...course]);
  return {
    ...Number.isFinite(departs) ? { departs: departs + wait } : { departs: Infinity, signal: departs },
    wait, gangway: grounded(...gangway), path, joined: 0, along: 0, detour: detour && bypass(path, detour), diverted: false, boarding: true, sailed: false,
  };
};

const isAwaited = (person, { boards, members }) => person.alive && !person.aboard && Boolean(person.called || boards && members.includes(person));

const turnOff = (ferry, before) => {
  const { along, detour: { from, path } } = ferry;
  if (Math.max(before, along) < from || Math.min(before, along) > from) return;
  Object.assign(ferry, { path, joined: from, along: from, pace: Math.max(ferry.pace, 0), detour: null });
};

export const load = (ferry, { units, objective, isDue }) => {
  if (ferry.signal && isDue(ferry.signal)) Object.assign(ferry, { departs: state.time + ferry.wait, signal: null });
  ferry.boarding = state.time < ferry.departs && (state.time < ferry.departs - ferry.wait || units.some(unit => isAwaited(unit, objective)));
  ferry.lastCall = ferry.wait > 0 && ferry.boarding && state.time > ferry.departs - tactics.ferry.lastCall;
};

const moveTo = (ship, path, along, helm, dt) => {
  const { x, z, heading } = path.at(along);
  ship.position.set(x, 0, z);
  turnTo(ship, heading, dt * helm);
};

const paceWithin = ({ speed, size }, room) => Math.min(speed, Math.sqrt(2 * tactics.ferry.brake * Math.max(room - size.z / 2 - tactics.ferry.margin, 0)));

export const sail = (ferry, field, dt) => {
  load(ferry, field);
  const { isDue, closures } = field;
  const { detour, along: before } = ferry;
  const place = before - ferry.joined;
  ferry.diverted ||= Boolean(detour) && before < detour.until && (isDue(detour.when) || closures.isClosed(ferry, ferry.path, place));
  if (ferry.boarding) return;
  const isPast = ferry.diverted && before > detour?.from;
  ferry.pace = MathUtils.damp(ferry.pace, isPast ? -tactics.ferry.reverse * ferry.speed : paceWithin(ferry, closures.roomAhead(ferry, ferry.path, place)), tactics.ferry.ease, dt);
  ferry.along = Math.min(before + ferry.pace * dt, ferry.joined + ferry.path.length);
  if (ferry.diverted && detour) turnOff(ferry, before);
  const { path, joined, along } = ferry;
  ferry.sailed = along === joined + path.length;
  moveTo(ferry, path, along - joined, ferry.afloat ? tactics.ferry.helm : tactics.ferry.wheel, dt);
};

const arrive = ship => Object.assign(ship, { way: null, fetching: false, boarding: true, sailed: false, along: 0, pace: 0 });

export const steam = (ship, { closures }, dt) => {
  const { way, along, size } = ship;
  const { ease, helm, margin } = tactics.ferry;
  const berth = way.length - along + size.z / 2 + margin;
  ship.pace = MathUtils.damp(ship.pace, paceWithin(ship, Math.min(closures.roomAhead(ship, way, along), berth)), ease, dt);
  ship.along = Math.min(along + ship.pace * dt, way.length);
  ship.sailed = ship.along === way.length;
  moveTo(ship, way, ship.along, helm, dt);
  if (ship.fetching && ship.sailed) arrive(ship);
};
