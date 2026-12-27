import { MathUtils, Vector3 } from 'three';
import { tactics } from '../config/tactics.js';
import { say } from '../core/radio.js';
import { between, flatDistance, isFoe, spot } from './targets.js';

const sectors = { point: 0, rear: Math.PI };
const toward = new Vector3();
const around = new Vector3();
const able = squad => squad.members.filter(member => member.alive && !member.down);
const report = (squad, key) => { if (squad.voice) say(key); };
const calmness = members => 1 - members.reduce((sum, member) => sum + member.suppression, 0) / members.length;

const takeCover = (person, field, threat, near) => {
  const found = field.cover.find(person, threat, near);
  person.cover = found?.cover ?? null;
  person.goal.copy(found?.position ?? near);
  person.delay = Math.random() * 1.2;
};

const fightFromCover = (squad, field, threat) => {
  for (const member of able(squad)) {
    member.task = 'fight';
    takeCover(member, field, threat, member.position);
  }
};

const boundForward = (members, field, threat) => {
  for (const member of members) {
    const distance = flatDistance(member.position, threat);
    if (member.task !== 'fight' || member.suppression > tactics.pinned || distance < tactics.closest) continue;
    toward.subVectors(threat, member.position).setY(0).setLength(Math.min(tactics.boundLength, distance - tactics.closest));
    takeCover(member, field, threat, around.copy(member.position).add(toward));
  }
};

const alternateBounds = (squad, field, threat, dt) => {
  squad.boundIn -= dt;
  if (squad.boundIn > 0) return;
  squad.boundIn = between(tactics.boundTime);
  const teams = [...Map.groupBy(able(squad).filter(member => member.team !== 'flank'), member => member.team).values()];
  squad.turn = (squad.turn + 1) % teams.length || 0;
  if (teams.length) boundForward(teams[squad.turn], field, threat);
};

const helpWounded = (squad, dt) => {
  for (const member of squad.members) {
    if (member.task === 'aid' && !squad.members.some(patient => patient.alive && patient.down && patient.helper === member)) member.task = 'fight';
  }
  for (const patient of squad.members) {
    if (!patient.alive || !patient.down) continue;
    if (!patient.helper?.alive || patient.helper.down) {
      patient.helper = able(squad)
        .filter(member => member.task !== 'aid' && member.suppression < 0.5)
        .sort((a, b) => flatDistance(a.position, patient.position) - flatDistance(b.position, patient.position))[0];
      if (patient.helper) report(squad, 'radioWounded');
    }
    if (!patient.helper) continue;
    patient.helper.task = 'aid';
    patient.helper.goal.copy(patient.position);
    if (flatDistance(patient.helper.position, patient.position) > 2) continue;
    patient.care += dt;
    if (patient.care < tactics.aidTime) continue;
    Object.assign(patient, { down: false, limping: true, care: 0, task: 'fight' });
    patient.goal.copy(patient.position);
    patient.helper = null;
  }
};

const foesNear = (squad, field) => field.units
  .filter(unit => isFoe(squad.side, unit) && flatDistance(unit.position, squad.center) < tactics.contactRange)
  .sort((a, b) => flatDistance(a.position, squad.center) - flatDistance(b.position, squad.center));

const reactToContact = (squad, field, dt) => {
  const foes = foesNear(squad, field);
  if (!foes.length) {
    squad.calm += dt;
    if (squad.calm > tactics.calmTime) squad.contact = false;
    return foes;
  }
  squad.calm = 0;
  if (!squad.contact) {
    squad.contact = true;
    squad.boundIn = between(tactics.boundTime);
    fightFromCover(squad, field, foes[0].position);
  }
  return foes;
};

const orders = {
  escort(squad, field, dt) {
    const before = squad.contact;
    const foes = reactToContact(squad, field, dt);
    const members = able(squad);
    if (!members.length) return;
    if (squad.contact && !before) report(squad, 'radioContact');
    if (!squad.contact && before) report(squad, 'radioMoving');
    helpWounded(squad, dt);
    squad.speed = 0;
    if (squad.contact) {
      if (!foes.length) return;
      if (members.length >= foes.length * 0.6 && calmness(members) > 0.55) alternateBounds(squad, field, foes[0].position, dt);
      else if (foes.length > members.length) report(squad, 'radioPinned');
      return;
    }
    let gathered = !squad.members.some(member => member.alive && member.down);
    for (const member of members) {
      if (member.task === 'aid') continue;
      const { ahead, lateral } = member.slot;
      member.task = 'march';
      member.cover = null;
      member.watch = sectors[member.team] ?? Math.sign(lateral) * Math.PI / 2;
      member.goal.copy(field.route.at(squad.anchor + ahead, lateral)).setY(0);
      gathered &&= flatDistance(member.position, member.goal) < 14;
    }
    squad.speed = gathered ? squad.pace : 0;
  },

  guard(squad, field, dt) {
    reactToContact(squad, field, dt);
    helpWounded(squad, dt);
    if (squad.contact) return;
    for (const member of able(squad)) {
      if (member.task === 'aid') continue;
      if (member.task === 'guard' && (Math.random() > 0.04 || flatDistance(member.position, member.goal) > 2)) continue;
      member.task = 'guard';
      member.cover = null;
      member.watch = Math.random() * Math.PI * 2;
      member.goal.copy(squad.home).add(spot(squad.radius));
    }
  },

  ambush(squad, field) {
    if (!squad.placed) {
      squad.placed = true;
      const killZone = field.route ? field.route.at(field.route.nearest(squad.home).along) : field.objective.center;
      for (const member of squad.members) {
        member.task = 'ambush';
        takeCover(member, field, killZone, member.position);
        member.position.copy(member.goal);
        member.watch = Math.atan2(killZone.x - member.position.x, killZone.z - member.position.z);
      }
    }
    if (!field.isDue(squad.when) && !squad.shock) return;
    squad.awake = true;
    squad.order = 'assault';
    fightFromCover(squad, field, field.objective.center);
  },

  assault(squad, field, dt) {
    const members = able(squad);
    if (1 - members.length / squad.strength >= tactics.breakLosses || squad.shock > tactics.shockLimit) {
      squad.order = 'withdraw';
      squad.rally = between(tactics.rallyTime);
      for (const member of members) {
        toward.subVectors(member.position, field.objective.center).setY(0).setLength(tactics.withdrawDistance);
        member.task = 'withdraw';
        member.cover = null;
        member.goal.copy(member.position).add(toward).add(spot(40));
      }
      return;
    }
    const target = field.objective.center;
    for (const member of members) {
      if (member.team !== 'flank' || member.flanked) continue;
      member.flanked = true;
      toward.subVectors(target, squad.center).setY(0).normalize();
      around.set(-toward.z, 0, toward.x).multiplyScalar(tactics.flankDistance * squad.flankSide).add(target).addScaledVector(toward, -25).add(spot(12));
      takeCover(member, field, target, around);
    }
    alternateBounds(squad, field, target, dt);
  },

  withdraw(squad, field, dt) {
    squad.rally -= dt;
    if (squad.rally > 0) return;
    const members = able(squad);
    const willing = members.length >= 3 && members.length / squad.strength > 0.3 && flatDistance(squad.center, field.objective.center) < 400;
    if (!willing || squad.regrouped) {
      squad.awake = false;
      squad.order = 'scattered';
      return;
    }
    Object.assign(squad, { regrouped: true, order: 'assault', strength: members.length, shock: 0 });
    fightFromCover(squad, field, field.objective.center);
  },

  scattered() {},
};

export const createSquad = values => ({
  awake: true, contact: false, calm: 0, turn: 0, boundIn: 0, think: Math.random() * tactics.thinkStep, shock: 0, speed: 0, anchor: 0,
  center: values.members[0].position.clone(), strength: values.members.length, alive: true, flankSide: Math.random() < 0.5 ? -1 : 1, ...values,
});

export const commandSquad = (squad, field, dt) => {
  squad.shock = Math.max(squad.shock - tactics.shockDecay * dt, 0);
  squad.anchor += squad.speed * dt;
  squad.think -= dt;
  if (squad.think > 0) return;
  squad.think += tactics.thinkStep;
  const members = squad.members.filter(member => member.alive);
  squad.alive = members.length > 0;
  if (!squad.alive) return;
  squad.center.set(0, 0, 0);
  members.forEach(member => squad.center.addScaledVector(member.position, 1 / members.length));
  orders[squad.order](squad, field, tactics.thinkStep);
};

export const shakeSquad = (squad, amount) => { squad.shock = MathUtils.clamp(squad.shock + amount, 0, tactics.shockLimit * 1.5); };
