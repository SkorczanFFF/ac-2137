import { MathUtils } from 'three';
import { tactics } from '../config/tactics.js';
import { state } from '../core/state.js';
import { createPath } from '../world/paths.js';
import { grounded } from '../world/terrain.js';
import { turnTo } from './targets.js';

export const moor = ({ at, voyage: { departs, wait = 0, gangway, course } }) => ({
  ...Number.isFinite(departs) ? { departs: departs + wait } : { departs: Infinity, signal: departs },
  wait, gangway: grounded(...gangway), path: createPath([at, ...course]), along: 0, boarding: true, sailed: false,
});

const isAwaited = (person, { boards, members }) => person.alive && !person.aboard && Boolean(person.boards || boards && members.includes(person));

export const sail = (ferry, { units, objective, isDue }, dt) => {
  if (ferry.signal && isDue(ferry.signal)) Object.assign(ferry, { departs: state.time + ferry.wait, signal: null });
  ferry.boarding = state.time < ferry.departs && (state.time < ferry.departs - ferry.wait || units.some(unit => isAwaited(unit, objective)));
  if (ferry.boarding) return;
  ferry.pace = MathUtils.damp(ferry.pace, ferry.speed, tactics.ferry.ease, dt);
  ferry.along = Math.min(ferry.along + ferry.pace * dt, ferry.path.length);
  ferry.sailed = ferry.along === ferry.path.length;
  const { x, z, heading } = ferry.path.at(ferry.along);
  ferry.position.set(x, 0, z);
  turnTo(ferry, heading, dt * tactics.ferry.helm);
};
