import { MathUtils } from 'three';
import { tactics } from '../config/tactics.js';
import { state } from '../core/state.js';
import { intoHull, outOfHull } from '../world/hull.js';
import { heightAt, isCliff, isDoomed, isWater } from '../world/terrain.js';
import { strideAt } from './pose.js';
import { between, flatDistance, turnTo } from './targets.js';

export const skirt = (position, { x, z }, radius, heading, stride) => {
  const dx = position.x - x;
  const dz = position.z - z;
  if (Math.abs(dx) > radius || Math.abs(dz) > radius) return;
  const distance = Math.hypot(dx, dz) || 1;
  if (distance > radius) return;
  const aside = (dx * Math.cos(heading) - dz * Math.sin(heading)) / distance;
  const slip = Math.abs(aside) < 0.5 ? (aside < 0 ? -stride : stride) * 0.7 : 0;
  position.x = x + (dx * radius - dz * slip) / distance;
  position.z = z + (dz * radius + dx * slip) / distance;
};

const slide = (mover, obstacle, clearance, from, stride) => {
  const { position, goal } = mover;
  const { hull } = obstacle;
  const reach = [hull.x + clearance, hull.z + clearance];
  const place = intoHull(obstacle, position);
  if (place.some((part, k) => Math.abs(part) >= reach[k])) return;
  const [before, aim] = [from, goal].map(point => intoHull(obstacle, point));
  const [across, along] = obstacle.isRolling || Math.abs(before[0]) - reach[0] > Math.abs(before[1]) - reach[1] ? [0, 1] : [1, 0];
  const side = Math.sign(before[across]) || 1;
  place[across] = side * reach[across];
  if (aim.every((part, k) => Math.abs(part) < reach[k])) goal.copy(from);
  else if (aim[across] * side < 0) {
    const turn = across ? -side : side;
    if (!(state.time - mover.slidAt < tactics.wallMemory)) {
      const [back, ahead] = [-1, 1].map(end => Math.abs(end * reach[along] - before[along]) + Math.hypot(end * reach[along] - aim[along], place[across] - aim[across]));
      mover.hand = back < ahead ? -turn : turn;
    }
    mover.slidAt = state.time;
    place[along] = before[along] + mover.hand * turn * stride;
  }
  Object.assign(position, outOfHull(obstacle, place));
};

export const avoid = (mover, obstacle, clearance, from, stride) => {
  if (obstacle.hull) slide(mover, obstacle, clearance || tactics.wallGap, from, stride);
  else skirt(mover.position, obstacle, obstacle.radius + clearance, mover.heading, stride);
};

export const losesWay = (person, gap, dt) => {
  if (gap < person.nearest - 1) Object.assign(person, { nearest: gap, astray: 0 });
  else person.astray += dt;
};

export const keepAshore = (position, x, z) => {
  const isBarred = (toX, toZ) => isWater(toX, toZ) || isCliff({ x, z }, { x: toX, z: toZ }) || isDoomed({ x: toX, z: toZ }) && !isDoomed({ x, z });
  if (!isBarred(position.x, position.z) || isWater(x, z)) return;
  if (!isBarred(position.x, z)) position.z = z;
  else if (!isBarred(x, position.z)) position.x = x;
  else Object.assign(position, { x, z });
};

const isDryAhead = ({ x, z }, heading, reach) => tactics.shore.shares.every(share => !isWater(x + Math.sin(heading) * reach * share, z + Math.cos(heading) * reach * share));

// How far along the edge the way ahead opens again.
const lengthOfEdge = ({ x, z }, facing, hand) => {
  const { probes, across } = tactics.shore;
  const aside = facing + hand * Math.PI / 2;
  return probes.find(along => isDryAhead({ x: x + Math.sin(aside) * along, z: z + Math.cos(aside) * along }, facing, across)) ?? Infinity;
};

export const isSkirting = person => state.time - person.skirtedAt < tactics.shore.memory;

const aroundWater = (person, facing) => {
  const { reach, turns, arrival } = tactics.shore;
  const { position, goal } = person;
  const gap = flatDistance(position, goal);
  if (isDryAhead(position, facing, Math.min(reach, gap))) return facing;
  if (gap < arrival && isWater(goal.x, goal.z)) return null;
  if (!isSkirting(person)) {
    const [left, right] = [1, -1].map(hand => lengthOfEdge(position, facing, hand));
    person.edgeSide = left === right ? Math.random() < 0.5 ? 1 : -1 : left < right ? 1 : -1;
  }
  person.skirtedAt = state.time;
  for (const side of [person.edgeSide, -person.edgeSide]) {
    const turn = turns.find(angle => isDryAhead(position, facing + side * angle, reach));
    if (!turn) continue;
    person.edgeSide = side;
    return facing + side * turn;
  }
  return null;
};

const sidestep = (person, dt) => {
  const { span, slack, time } = tactics.sidestep;
  person.detour -= dt;
  person.walked += person.pace * dt;
  if (person.walked < span) return;
  if (flatDistance(person.position, person.mark) < person.walked * slack) {
    if (person.task !== 'aid' && flatDistance(person.position, person.goal) < span) person.goal.copy(person.position);
    else Object.assign(person, { detour: between(time), detourSide: Math.random() < 0.5 ? -1 : 1 });
  }
  person.walked = 0;
  person.mark.copy(person.position);
};

export const advance = (person, wanted, ahead, field, dt) => {
  const course = field.ice && wanted ? aroundWater(person, ahead) : ahead;
  const [pace, facing] = course === null ? [0, ahead] : [wanted, course];
  person.pace = MathUtils.damp(person.pace, pace, pace ? 5 : 12, dt);
  if (person.pace < 0.05) person.pace = 0;
  turnTo(person, person.detour > 0 ? facing + person.detourSide * tactics.sidestep.turn : facing, dt * 6);
  if (!person.pace) return;
  const { x: fromX, z: fromZ } = person.position;
  person.position.x += Math.sin(person.heading) * person.pace * dt;
  person.position.z += Math.cos(person.heading) * person.pace * dt;
  for (const obstacle of field.cover.nearby(person.position)) if (obstacle.solid && !obstacle.heap) avoid(person, obstacle, 0, { x: fromX, y: 0, z: fromZ }, person.pace * dt);
  const space = person.squad ? tactics.personalSpace : tactics.crowdSpace;
  for (const mate of person.mates) {
    if (mate !== person && mate.alive && !mate.down && !mate.sheltered) skirt(person.position, mate.position, space, person.heading, 0);
  }
  keepAshore(person.position, fromX, fromZ);
  sidestep(person, dt);
  person.position.y = heightAt(person.position.x, person.position.z);
  person.phase += person.pace / strideAt(person.pace) * Math.PI * 2 * dt;
};

export const holdPosture = (person, crouch, prone, dt) => {
  person.crouch = MathUtils.damp(person.crouch, crouch, 6, dt);
  person.prone = MathUtils.damp(person.prone, prone, 5, dt);
};

export const headingTo = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);
