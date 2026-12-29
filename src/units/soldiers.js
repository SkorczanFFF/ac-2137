import { MathUtils } from 'three';
import { people as kinds } from '../config/people.js';
import { tactics } from '../config/tactics.js';
import { heightAt } from '../world/terrain.js';
import { stayInside } from './arrivals.js';
import { flee } from './floods.js';
import { advance, headingTo, holdPosture } from './movement.js';
import { findFoe, flatDistance, isAwake } from './targets.js';

const lookForFoe = (person, arms, field, dt) => {
  person.decide -= dt;
  if (person.decide > 0 && (!person.foe || person.foe.alive && !person.foe.down)) return;
  person.decide = 0.6 + Math.random() * 0.8;
  person.foe = findFoe(person, field.units, arms.range, field.obstacles);
};

const paceFor = (person, { walk, run }, distance) => {
  const top = person.limping ? tactics.pace.limp : run;
  if (person.towing) return tactics.pace.tow;
  if (person.task === 'march') return distance < 1 ? 0 : MathUtils.clamp(0.9 + distance * 0.4, 0, top);
  if (person.task === 'advance') return Math.min(top, tactics.pace.jog);
  return person.task === 'guard' ? walk : top;
};

const followHelper = ({ position, helper }) => {
  const gap = flatDistance(position, helper.position);
  if (gap < tactics.towLength || gap > tactics.aidReach * 1.5) return;
  position.lerp(helper.position, 1 - tactics.towLength / gap);
  position.y = heightAt(position.x, position.z);
};

export const soldier = (person, field, dt) => {
  if (person.loft || person.perch) {
    field.upstairs.wait(person, dt);
    return;
  }
  if (person.refuge && !person.down) {
    flee(person, field, dt);
    return;
  }
  if (person.sheltered) {
    stayInside(person);
    return;
  }
  const kind = kinds[person.kind];
  person.suppression = Math.max(person.suppression - tactics.suppression.recovery * dt, 0);
  person.delay -= dt;
  person.panic -= dt;
  if (person.down) {
    holdPosture(person, 0, -1, dt);
    person.pace = 0;
    if (person.helper?.towing) followHelper(person);
    return;
  }

  const distance = flatDistance(person.position, person.goal);
  const facing = headingTo(person.position, person.goal);
  if (person.panic > 0 || person.task === 'withdraw') {
    holdPosture(person, 0.15, 0, dt);
    advance(person, distance > 1.5 ? kind.run : 0, facing + Math.sin(person.phase * 0.3) * 0.3, field, dt);
    return;
  }

  if (isAwake(person)) lookForFoe(person, kind.arms, field, dt);
  else person.foe = null;
  const pinned = person.suppression > tactics.pinned;
  person.reaction -= dt;
  if (person.reaction > 0 && !pinned) {
    advance(person, person.pace, person.heading, field, dt);
    return;
  }
  const travelling = !pinned && person.delay <= 0 && distance > (person.task === 'march' ? 1 : 1.3);
  if (travelling) {
    const weave = person.task === 'fight' ? Math.sin(person.phase * 0.3) * 0.25 : 0;
    holdPosture(person, person.task === 'fight' ? 0.2 : 0, 0, dt);
    advance(person, paceFor(person, kind, distance), facing + weave, field, dt);
    return;
  }

  const lying = pinned || person.task === 'ambush' || (person.task === 'fight' && !person.cover);
  const kneeling = !lying && (person.task !== 'guard' || Boolean(person.foe));
  holdPosture(person, Number(kneeling), Number(lying), dt);
  advance(person, 0, person.foe ? headingTo(person.position, person.foe.position) : person.watch, field, dt);
  if (person.foe && !pinned && person.task !== 'aid' && person.pace < 0.4) field.fire(person, person.foe, kind.arms, dt);
};
