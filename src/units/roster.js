import { Vector3 } from 'three';
import { body, people as kinds } from '../config/people.js';
import { tactics } from '../config/tactics.js';
import { quality } from '../core/profile.js';
import { grounded, heightAt } from '../world/terrain.js';
import { createSquad } from './squads.js';
import { spot } from './targets.js';

const createPerson = (kind, position, extra) => ({
  kind, side: kinds[kind].side, position: position.setY(heightAt(position.x, position.z)), goal: position.clone(), heading: 0, watch: 0,
  pace: 0, phase: Math.random() * 6, crouch: 0, prone: 0, task: 'guard', team: 'base', cover: null, delay: 0,
  suppression: 0, panic: 0, rest: Math.random() * 6, decide: Math.random(), wait: Math.random() * 2, left: 0, foe: null,
  alive: true, down: false, limping: false, care: 0, helper: null, sheltered: false, house: null, deadFor: 0, blink: Math.random(),
  matrices: new Float32Array(body.length * 16), ...extra,
});

const enlist = squad => {
  squad.members.forEach(member => { member.squad = squad; });
  return squad;
};

const escortSquad = ({ kind, teams, from, pace }, route) => {
  const members = teams.flatMap(({ name, count, ahead, lateral }) => Array.from({ length: count }, (_, i) => {
    const slot = { ahead: ahead - i * tactics.spacing, lateral: (i % 2 ? -1 : 1) * lateral };
    const { x, z } = route.at(from + slot.ahead, slot.lateral);
    return createPerson(kind, new Vector3(x, 0, z), { slot, team: name, task: 'march' });
  }));
  return enlist(createSquad({ side: kinds[kind].side, order: 'escort', voice: true, members, anchor: from, pace }));
};

const groupMembers = ({ kind, count, radius }, home) => {
  const size = kinds[kind].arms ? count : Math.round(count * quality.people);
  return Array.from({ length: size }, (_, i) => {
    const team = i >= size * (1 - tactics.flankShare) ? 'flank' : i % 2 ? 'base' : 'support';
    return createPerson(kind, home.clone().add(spot(radius)), { home, radius, team });
  });
};

export const createRoster = (mission, route) => {
  const escort = mission.escort && escortSquad(mission.escort, route);
  const squads = escort ? [escort] : [];
  const people = squads.flatMap(squad => squad.members);
  for (const { at, when, order = when ? 'ambush' : 'guard', ...group } of mission.groups) {
    const home = grounded(...at);
    const members = groupMembers(group, home);
    people.push(...members);
    if (kinds[group.kind].arms) squads.push(enlist(createSquad({ side: kinds[group.kind].side, order, awake: !when, when, home, radius: group.radius, members })));
  }
  return { escort, squads, people };
};
