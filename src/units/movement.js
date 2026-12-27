import { MathUtils } from 'three';
import { tactics } from '../config/tactics.js';
import { heightAt } from '../world/terrain.js';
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

export const advance = (person, pace, facing, field, dt) => {
  person.pace = MathUtils.damp(person.pace, pace, 5, dt);
  if (person.pace < 0.05) person.pace = 0;
  turnTo(person, facing, dt * 6);
  if (!person.pace) return;
  person.position.x += Math.sin(person.heading) * person.pace * dt;
  person.position.z += Math.cos(person.heading) * person.pace * dt;
  for (const { x, z, radius, alive } of field.obstacles) if (alive) pushOut(person.position, x, z, radius);
  for (const mate of person.squad?.members ?? []) {
    if (mate !== person && mate.alive && !mate.down) pushOut(person.position, mate.position.x, mate.position.z, tactics.personalSpace);
  }
  person.position.y = heightAt(person.position.x, person.position.z);
  person.phase += person.pace / (1.1 + person.pace * 0.35) * Math.PI * 2 * dt;
};

export const holdPosture = (person, crouch, prone, dt) => {
  person.crouch = MathUtils.damp(person.crouch, crouch, 6, dt);
  person.prone = MathUtils.damp(person.prone, prone, 5, dt);
};

export const headingTo = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);
