import { MathUtils } from 'three';
import { tactics } from '../config/tactics.js';
import { state } from '../core/state.js';
import { createPath } from '../world/paths.js';
import { grounded } from '../world/terrain.js';
import { turnTo } from './targets.js';

export const moor = ({ at, voyage: { departs, gangway, course } }) => ({ departs, gangway: grounded(...gangway), path: createPath([at, ...course]), along: 0, boarding: true, sailed: false });

export const sail = (ferry, dt) => {
  ferry.boarding = state.time < ferry.departs;
  if (ferry.boarding) return;
  ferry.pace = MathUtils.damp(ferry.pace, ferry.speed, tactics.ferry.ease, dt);
  ferry.along = Math.min(ferry.along + ferry.pace * dt, ferry.path.length);
  ferry.sailed = ferry.along === ferry.path.length;
  const { x, z, heading } = ferry.path.at(ferry.along);
  ferry.position.set(x, 0, z);
  turnTo(ferry, heading, dt * tactics.ferry.helm);
};
