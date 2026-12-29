import { Vector3 } from 'three';
import { body, people as kinds } from '../config/people.js';
import { defaultOrder, tactics } from '../config/tactics.js';
import { transports } from '../config/vehicles.js';
import { grounded, heightAt } from '../world/terrain.js';
import { hide } from './arrivals.js';
import { createSquad } from './squads.js';
import { between, nearestShelter, openSpot } from './targets.js';

const createPerson = (kind, position, extra) => ({
  kind, side: kinds[kind].side, position: position.setY(heightAt(position.x, position.z)), goal: position.clone(), heading: 0, watch: 0,
  pace: 0, phase: Math.random() * 6, crouch: 0, prone: 0, task: 'guard', team: 'base', cover: null, scattered: false, flank: null, delay: 0, reaction: 0,
  suppression: 0, panic: 0, rest: Math.random() * 6, decide: Math.random(), wait: Math.random() * 2, left: 0, foe: null,
  alive: true, down: false, limping: false, care: 0, helper: null, shelter: null, towing: false, sheltered: false, house: null, mates: [], post: null, aboard: false, mark: position.clone(), walked: 0, nearest: Infinity, astray: 0, detour: 0, detourSide: 1, deadFor: 0, blink: Math.random(),
  matrices: new Float32Array(body.length * 16), ...extra,
});

const enlist = squad => {
  squad.members.forEach(member => Object.assign(member, { squad, mates: squad.members }));
  return squad;
};

const escortSquad = ({ kind, teams, from, to, pace }, route) => {
  const members = teams.flatMap(({ name, count, ahead, lateral, needed }) => Array.from({ length: count }, (_, i) => {
    const loose = () => between([-tactics.looseness, tactics.looseness]);
    const slot = { ahead: ahead - i * tactics.spacing + loose(), lateral: (i % 2 ? -1 : 1) * lateral + loose() };
    const { x, z } = route.at(from + slot.ahead, slot.lateral);
    return createPerson(kind, new Vector3(x, 0, z), { slot, team: name, needed, task: 'march' });
  }));
  return enlist(createSquad({ side: kinds[kind].side, order: 'escort', voice: true, members, anchor: from, to, pace, radius: tactics.haltRadius }));
};

const groupMembers = ({ kind, count, radius, white }, home, cover) => Array.from({ length: count }, (_, i) => {
  const team = i >= count * (1 - tactics.flankShare) ? 'flank' : i % 2 ? 'base' : 'support';
  return createPerson(kind, openSpot(home, radius, cover), { home, radius, team, white });
});

export const createRoster = (mission, route, roads, { obstacles, cover }) => {
  const escort = mission.escort && escortSquad(mission.escort, route);
  const squads = escort ? [escort] : [];
  const people = squads.flatMap(squad => squad.members);
  const carriers = [];
  const riders = [];
  for (const { at, when, order = defaultOrder(when), sector, inner, retreat, road, until, arrival, stop, ride, ...group } of mission.groups) {
    const home = grounded(...at);
    const members = groupMembers(group, home, cover);
    people.push(...members);
    if (kinds[group.kind].arms) {
      const posts = { sector: sector && grounded(...sector), inner: inner && grounded(...inner), road: roads[road], until };
      const { side } = kinds[group.kind];
      const squad = enlist(createSquad({ side, order, awake: !when, when, retreat, home, radius: group.radius, members, ...posts }));
      squads.push(squad);
      if (arrival === 'building') hide(squad, nearestShelter(home, obstacles));
      if (arrival === 'truck') carriers.push({ kind: transports[side], at, when, road, stop, troops: squad });
      if (ride) riders.push({ ride, squad });
    } else if (when) {
      members.forEach(member => Object.assign(member, { boards: when, mates: members }));
      if (ride) riders.push({ ride, members });
    }
  }
  return { escort, squads, people, carriers, riders };
};
