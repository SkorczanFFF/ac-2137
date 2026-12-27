import { MathUtils } from 'three';
import { tactics } from '../config/tactics.js';
import { heightAt, isWater } from '../world/terrain.js';
import { turnTo } from './targets.js';

const pushOut = (position, x, z, radius) => {
  const dx = position.x - x;
  const dz = position.z - z;
  if (Math.abs(dx) > radius || Math.abs(dz) > radius) return;
  const distance = Math.hypot(dx, dz) || 1;
  if (distance > radius) return;
  position.x = x + dx / distance * radius;
  position.z = z + dz / distance * radius;
};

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

export const keepAshore = (position, x, z) => {
  if (!isWater(position.x, position.z) || isWater(x, z)) return;
  if (!isWater(position.x, z)) position.z = z;
  else if (!isWater(x, position.z)) position.x = x;
  else Object.assign(position, { x, z });
};

export const advance = (person, pace, facing, field, dt) => {
  person.pace = MathUtils.damp(person.pace, pace, pace ? 5 : 12, dt);
  if (person.pace < 0.05) person.pace = 0;
  turnTo(person, facing, dt * 6);
  if (!person.pace) return;
  const { x: fromX, z: fromZ } = person.position;
  person.position.x += Math.sin(person.heading) * person.pace * dt;
  person.position.z += Math.cos(person.heading) * person.pace * dt;
  for (const obstacle of field.obstacles) if (obstacle.alive) skirt(person.position, obstacle, obstacle.radius, person.heading, person.pace * dt);
  const space = person.squad ? tactics.personalSpace : tactics.crowdSpace;
  for (const mate of person.mates) {
    if (mate !== person && mate.alive && !mate.down && !mate.sheltered) pushOut(person.position, mate.position.x, mate.position.z, space);
  }
  keepAshore(person.position, fromX, fromZ);
  person.position.y = heightAt(person.position.x, person.position.z);
  person.phase += person.pace / (1.1 + person.pace * 0.35) * Math.PI * 2 * dt;
};

export const holdPosture = (person, crouch, prone, dt) => {
  person.crouch = MathUtils.damp(person.crouch, crouch, 6, dt);
  person.prone = MathUtils.damp(person.prone, prone, 5, dt);
};

export const headingTo = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);
