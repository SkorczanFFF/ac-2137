import { MathUtils, Vector3 } from 'three';
import { ice as frost } from '../config/ice.js';
import { tactics } from '../config/tactics.js';
import { groupBy } from '../core/group.js';
import { say } from '../core/radio.js';
import { grounded, isBroken, isDrop, isWater } from '../world/terrain.js';
import { board, stepOut } from './arrivals.js';
import { headingTo, isSkirting } from './movement.js';
import { between, flatDistance, isBlocked, isFoe, isWalled, nearestTo, openSpot, spot } from './targets.js';
import { hasStopped } from './trains.js';

const sectors = { point: 0, rear: Math.PI };
const toward = new Vector3();
const around = new Vector3();

const able = squad => squad.members.filter(member => member.alive && !member.down && !member.aboard);
const calmness = members => 1 - members.reduce((sum, member) => sum + member.suppression, 0) / (members.length || 1);
const report = (squad, key) => { if (squad.voice) say(key); };
const foesOf = (squad, field) => field.units.filter(unit => isFoe(squad.side, unit));
const gapTo = (squad, position) => squad.members.reduce((least, member) => member.alive ? Math.min(least, flatDistance(member.position, position)) : least, Infinity);

const sees = (squad, { position }, obstacles) => squad.members.some(member => member.alive && !member.aboard && flatDistance(member.position, position) < tactics.contactRange && !isBlocked(member.position, position, obstacles));

const firmAt = (road, along, side) => {
  const place = road.at(along, side);
  return isBroken(place.x, place.z) && along < road.length ? firmAt(road, along + 4) : place;
};

const goOpen = (person, near) => {
  person.cover = null;
  person.goal.copy(isWater(near.x, near.z) || isDrop(person.position, near) ? person.position : near);
};

const takeCover = (person, field, threat, near) => {
  const found = field.cover.find(person, threat, near);
  if (found) {
    person.cover = found.cover;
    person.goal.copy(found.position);
  } else goOpen(person, near);
  person.delay = Math.random() * 1.2;
  person.scattered = false;
};

const fightFromCover = (members, field, threat) => {
  for (const member of members) {
    member.task = 'fight';
    member.reaction = between(tactics.reaction);
    takeCover(member, field, threat, member.post?.position ?? member.position);
  }
};

const regainCover = (squad, field, threat) => {
  for (const member of able(squad)) {
    if (member.task === 'fight' && member.scattered && member.panic <= 0) takeCover(member, field, threat, member.position);
  }
};

const boundForward = (members, field, threat) => {
  for (const member of members) {
    const distance = flatDistance(member.position, threat);
    if (member.task !== 'fight' || member.suppression > tactics.pinned || distance < tactics.closest) continue;
    toward.subVectors(threat, member.position).setY(0).setLength(Math.min(tactics.boundLength, distance - tactics.closest));
    takeCover(member, field, threat, around.copy(member.position).add(toward));
    if (flatDistance(member.goal, threat) > distance - tactics.boundGain) goOpen(member, around);
  }
};

// A wall between two close enemies would hold both sides there for good, so the squad goes round it.
const goRound = (squad, { obstacles }, threat) => {
  for (const member of able(squad)) {
    if (member.task !== 'fight' || member.needed) continue;
    const isBlind = !member.foe && flatDistance(member.position, threat) < tactics.closest + tactics.boundLength && isBlocked(member.position, threat, obstacles);
    if (isBlind) goOpen(member, threat);
    else if (member.rounding) goOpen(member, member.position);
    member.rounding = isBlind;
  }
};

const alternateBounds = (squad, field, threat, dt) => {
  squad.boundIn -= dt;
  if (squad.boundIn > 0) return;
  squad.boundIn = between(tactics.boundTime);
  const teams = [...groupBy(able(squad).filter(member => member.flank !== 'moving'), member => member.team)];
  const moving = teams.length > 1 ? teams.filter(([team, [{ needed }]]) => team !== 'rear' && !needed) : teams;
  squad.turn = (squad.turn + 1) % moving.length || 0;
  if (moving.length) boundForward(moving[squad.turn][1], field, threat);
};

const releaseHelpers = squad => {
  for (const member of squad.members) {
    if (member.task !== 'aid' || squad.members.some(patient => patient.alive && patient.down && patient.helper === member)) continue;
    Object.assign(member, { task: 'fight', towing: false });
  }
};

const findHelper = (squad, patient) => {
  const free = able(squad).filter(member => member.task !== 'aid' && member.suppression < tactics.steady);
  if (squad.contact && (calmness(able(squad)) < tactics.steady || squad.members.some(member => member.task === 'aid'))) return null;
  return nearestTo(patient.position, free);
};

const treat = (patient, field, threat, dt) => {
  const { helper } = patient;
  const reached = flatDistance(helper.position, patient.position) < tactics.aidReach;
  if (reached) patient.shelter ??= (threat && field.cover.find(patient, threat, patient.position)?.position || patient.position).clone();
  helper.task = 'aid';
  helper.goal.copy(reached ? patient.shelter : patient.position);
  helper.towing = reached && flatDistance(helper.position, patient.shelter) > tactics.aidReach;
  if (reached && (!helper.towing || !helper.pace)) patient.care += dt;
};

const helpWounded = (squad, field, threat, dt) => {
  releaseHelpers(squad);
  const alone = !able(squad).length;
  for (const patient of squad.members) {
    if (!patient.alive || !patient.down) continue;
    if (alone) patient.care += dt * tactics.selfAidPace[squad.contact ? 'contact' : 'calm'];
    if (!patient.helper?.alive || patient.helper.down) {
      patient.helper = findHelper(squad, patient);
      if (patient.helper) report(squad, 'radioWounded');
    }
    if (patient.helper) treat(patient, field, threat, dt);
    if (patient.care < tactics.aidTime) continue;
    Object.assign(patient, { down: false, limping: true, care: 0, task: 'fight', helper: null, shelter: null });
    patient.goal.copy(patient.post?.position ?? patient.position);
  }
};

const reactToContact = (squad, field, dt) => {
  const foes = foesOf(squad, field)
    .filter(unit => sees(squad, unit, field.obstacles))
    .map(unit => ({ unit, gap: gapTo(squad, unit.position) }))
    .sort((a, b) => a.gap - b.gap)
    .map(({ unit }) => unit);
  if (!foes.length) {
    squad.calm += dt;
    if (squad.calm > tactics.calmTime) squad.contact = false;
    return foes;
  }
  squad.calm = 0;
  if (squad.contact) regainCover(squad, field, foes[0].position);
  else {
    squad.contact = true;
    squad.boundIn = between(tactics.boundTime);
    fightFromCover(able(squad), field, foes[0].position);
  }
  return foes;
};

const isSprung = (squad, field) => {
  const { objective } = field;
  return squad.shock > 0 || field.isDue(squad.when) || Boolean(objective.contact) && gapTo(objective, squad.center) < tactics.springRange;
};

const flankCenter = (threat, side) => new Vector3(-toward.z, 0, toward.x).multiplyScalar(tactics.flankDistance * side).add(threat).addScaledVector(toward, -tactics.flankShort);

const flankOut = (squad, field, threat) => {
  toward.subVectors(threat, squad.center).setY(0).normalize();
  let center = flankCenter(threat, squad.flankSide);
  if (isWater(center.x, center.z)) center = flankCenter(threat, -squad.flankSide);
  for (const member of able(squad)) {
    if (member.team !== 'flank' || member.flank) continue;
    member.flank = 'moving';
    takeCover(member, field, threat, around.copy(center).add(spot(tactics.flankSpread)));
  }
};

const fallBack = (squad, field, members) => {
  const refuge = field.route?.at(field.route.nearest(squad.center).along);
  for (const member of members) {
    member.task = 'withdraw';
    member.cover = null;
    if (refuge) {
      toward.subVectors(member.position, refuge).setY(0).setLength(tactics.withdrawDistance);
      member.goal.copy(member.position).add(toward).add(spot(tactics.withdrawSpread));
    } else member.goal.copy(openSpot(squad.home, tactics.withdrawSpread, field.cover));
  }
};

const holdPosts = (squad, field) => {
  const members = able(squad);
  members.forEach((member, i) => {
    if (member.task === 'aid') return;
    if (!member.post) {
      takeCover(member, field, squad.sector, openSpot(squad.home, squad.radius, field.cover));
      member.post = { position: member.goal.clone(), cover: member.cover };
      if (!squad.placed) member.position.copy(grounded(member.goal.x, member.goal.z));
    }
    member.task = 'hold';
    member.cover = member.post.cover;
    member.goal.copy(member.post.position);
    member.watch = headingTo(member.position, squad.sector) + ((i + 0.5) / members.length - 0.5) * tactics.sectorArc;
  });
  squad.placed = true;
};

const loiter = (squad, { obstacles, cover }) => {
  for (const member of able(squad)) {
    if (member.task === 'aid') continue;
    if (member.task === 'guard' && (Math.random() > tactics.guardShift || flatDistance(member.position, member.goal) > 2)) continue;
    member.task = 'guard';
    member.cover = null;
    member.watch = Math.random() * Math.PI * 2;
    const next = openSpot(squad.home, squad.radius, cover);
    if (!isBlocked(member.position, next, obstacles)) member.goal.copy(next);
  }
};

const walkInFile = (squad, along) => {
  const { gap, side } = tactics.file;
  able(squad).forEach((member, i) => {
    const { x, z, heading } = firmAt(squad.road, along + tactics.leap - Math.floor(i / 2) * gap, i % 2 ? side : -side);
    Object.assign(member, { task: 'advance', cover: null, watch: heading });
    member.goal.set(x, 0, z);
  });
};

const stay = squad => Object.assign(squad, { order: 'guard', home: squad.center.clone(), placed: true, speed: 0 });

const boardAll = (members, ferry) => {
  for (const member of members) {
    if (member.task === 'aid') continue;
    Object.assign(member, { task: 'march', cover: null });
    board(member, ferry);
  }
};

const isOverrun = (squad, foes) => {
  const alive = squad.members.filter(member => member.alive).length;
  return alive <= squad.strength * tactics.holdLosses || foes.filter(foe => !foe.vehicle && gapTo(squad, foe.position) < tactics.overrun).length > alive;
};

const pullBack = (squad, field, threat) => {
  squad.sector = squad.home;
  squad.home = squad.inner;
  squad.inner = null;
  say('radioFallback');
  for (const member of squad.members) {
    member.post = { position: openSpot(squad.home, squad.radius, field.cover), cover: null };
    if (member.down) continue;
    member.task = 'fight';
    takeCover(member, field, threat, member.post.position);
    if (member.team === 'base') member.delay += tactics.coverFireTime;
  }
};

// The squad waits for a straggler as long as he is getting closer.
const isAwaited = (member, slack) => {
  const gap = flatDistance(member.position, member.goal);
  if (gap < slack || gap < member.nearest - 1) Object.assign(member, { nearest: gap < slack ? Infinity : gap, astray: 0 });
  else member.astray += tactics.thinkStep;
  return gap >= slack && member.astray < tactics.patience;
};

const orders = {
  escort(squad, field, dt) {
    const before = squad.contact;
    const foes = reactToContact(squad, field, dt);
    if (squad.contact && !before) report(squad, 'radioContact');
    if (!squad.contact && before) report(squad, 'radioMoving');
    helpWounded(squad, field, foes[0]?.position, dt);
    squad.speed = 0;
    const members = able(squad);
    if (!members.length) return;
    const { ferry } = field;
    if (squad.boards && ferry.alive && ferry.lastCall) {
      boardAll(members, ferry);
      return;
    }
    const isFleeing = Boolean(field.thaw?.isDoomed(squad.center));
    if (squad.contact && !isFleeing) {
      if (!foes.length) return;
      const bold = members.length >= foes.length * tactics.superiority;
      if (bold || members.length >= foes.length * tactics.advantage && calmness(members) > tactics.steady) {
        alternateBounds(squad, field, foes[0].position, dt);
        goRound(squad, field, foes[0].position);
      }
      else if (foes.length > members.length) report(squad, 'radioPinned');
      return;
    }
    if (squad.anchor >= squad.to) {
      if (squad.boards && ferry.alive && ferry.boarding) boardAll(members, ferry);
      else stay(squad);
      return;
    }
    let gathered = isFleeing || !squad.members.some(member => member.alive && member.down);
    for (const member of members) {
      if (member.task === 'aid') continue;
      const { ahead, lateral } = member.slot;
      const place = firmAt(field.route, squad.anchor + ahead, lateral);
      const { x, z, heading } = isWalled(place, field.cover) ? field.route.at(squad.anchor + ahead) : place;
      member.task = 'march';
      member.cover = null;
      member.watch = heading + (sectors[member.team] ?? Math.sign(lateral) * Math.PI / 2);
      member.goal.set(x, 0, z);
      const isLate = isAwaited(member, isSkirting(member) ? tactics.shore.slack : tactics.gathered);
      gathered &&= !isLate || isFleeing || Boolean(field.thaw?.cutOff([member.position], place).length);
    }
    squad.speed = gathered ? isFleeing ? Math.max(squad.pace, frost.flight) : squad.pace : 0;
  },

  guard(squad, field, dt) {
    const foes = reactToContact(squad, field, dt);
    helpWounded(squad, field, foes[0]?.position, dt);
    const isCalledBack = Boolean(squad.retreat) && field.isDue(squad.retreat);
    if (squad.inner && (isCalledBack || foes.length && isOverrun(squad, foes))) pullBack(squad, field, foes[0]?.position ?? squad.sector ?? squad.home);
    if (squad.contact) return;
    (squad.sector ? holdPosts : loiter)(squad, field);
  },

  ambush(squad, field) {
    if (!squad.placed) {
      squad.placed = true;
      const road = squad.road ?? field.route;
      const killZone = road ? road.at(road.nearest(squad.home).along) : field.objective.center;
      for (const member of squad.members) {
        member.task = 'ambush';
        takeCover(member, field, killZone, member.position);
        member.position.copy(member.goal);
        member.watch = headingTo(member.position, killZone);
      }
    }
    if (!isSprung(squad, field)) return;
    Object.assign(squad, { awake: true, order: 'assault', flankIn: between(tactics.flankDelay) });
    for (const member of able(squad)) member.task = 'fight';
  },

  advance(squad, field) {
    const { refuge, road } = squad;
    if (refuge?.troops || refuge?.train && !hasStopped(refuge.train)) return;
    if (!squad.awake && !isSprung(squad, field)) {
      if (!refuge) loiter(squad, field);
      return;
    }
    squad.awake = true;
    if (refuge) {
      stepOut(squad, field);
      return;
    }
    const reached = road ? road.nearest(squad.center).along : Infinity;
    if (reached < squad.until) {
      walkInFile(squad, reached);
      return;
    }
    const along = reached + tactics.roadAhead;
    const isOnRoad = along < road?.nearest(field.objective.center).along;
    const foe = nearestTo(squad.center, foesOf(squad, field));
    const isClose = foe && gapTo(squad, foe.position) < tactics.contactRange;
    const isThere = road && !isOnRoad || flatDistance(squad.center, field.objective.center) < tactics.arrival.objective;
    if (squad.side === 'friendly' && (isClose || isThere)) {
      stay(squad);
      return;
    }
    if (isClose) {
      Object.assign(squad, { order: 'assault', flankIn: between(tactics.flankDelay) });
      fightFromCover(able(squad), field, foe.position);
      return;
    }
    const ahead = isOnRoad ? road.at(along) : field.objective.center;
    toward.subVectors(ahead, squad.center).setY(0).normalize();
    const members = able(squad);
    members.forEach((member, i) => {
      const row = Math.ceil(i / 2) * tactics.wedge;
      member.task = 'advance';
      member.cover = null;
      member.watch = Math.atan2(toward.x, toward.z);
      member.goal.copy(squad.center).addScaledVector(toward, tactics.leap + members.length / 4 * tactics.wedge - row);
      member.goal.x -= toward.z * row * (i % 2 ? 1 : -1);
      member.goal.z += toward.x * row * (i % 2 ? 1 : -1);
    });
  },

  assault(squad, field, dt) {
    const members = able(squad);
    if (1 - members.length / squad.strength >= tactics.breakLosses || squad.shock > tactics.shockLimit) {
      Object.assign(squad, { order: 'withdraw', rally: between(tactics.rallyTime), coverFire: tactics.coverFireTime });
      fallBack(squad, field, members.filter(member => member.team !== 'base'));
      return;
    }
    const threat = nearestTo(squad.center, foesOf(squad, field))?.position ?? field.objective.center;
    regainCover(squad, field, threat);
    squad.flankIn -= dt;
    if (squad.flankIn <= 0) flankOut(squad, field, threat);
    for (const member of members) {
      if (member.flank === 'moving' && flatDistance(member.position, member.goal) < 3) member.flank = 'set';
    }
    alternateBounds(squad, field, threat, dt);
  },

  withdraw(squad, field, dt) {
    squad.rally -= dt;
    squad.coverFire -= dt;
    const members = able(squad);
    if (squad.coverFire <= 0) fallBack(squad, field, members.filter(member => member.task !== 'withdraw'));
    if (squad.rally > 0) return;
    const willing = members.length >= tactics.rallyFewest && members.length / squad.strength > tactics.rallyShare && flatDistance(squad.center, field.objective.center) < tactics.rallyReach;
    if (!willing || squad.regrouped) {
      Object.assign(squad, { awake: false, order: 'scattered' });
      return;
    }
    members.forEach(member => { member.flank = null; });
    Object.assign(squad, { regrouped: true, order: 'advance', strength: members.length, shock: 0 });
  },

  scattered(squad, field) {
    if (gapTo(field.objective.members ? field.objective : squad, field.objective.members ? squad.center : field.objective.center) > tactics.contactRange) return;
    Object.assign(squad, { awake: true, order: 'withdraw', rally: between(tactics.rallyTime), coverFire: 0 });
  },
};

export const createSquad = values => ({
  awake: true, contact: false, calm: 0, turn: 0, boundIn: 0, flankIn: 0, think: Math.random() * tactics.thinkStep, shock: 0, speed: 0, anchor: 0,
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

export const shakeSquad = (squad, power) => {
  squad.shock = MathUtils.clamp(squad.shock + power * tactics.shockPower / squad.strength, 0, tactics.shockLimit * 1.5);
};
