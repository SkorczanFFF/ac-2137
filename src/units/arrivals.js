import { tactics } from '../config/tactics.js';
import { grounded } from '../world/terrain.js';
import { flatDistance, openSpot } from './targets.js';

const placeOf = refuge => refuge.position ?? grounded(refuge.x, refuge.z);

export const stayInside = person => {
  person.position.copy(placeOf(person.house));
  person.goal.copy(person.position);
};

export const hide = (squad, refuge) => {
  squad.refuge = refuge;
  for (const member of squad.members) {
    Object.assign(member, { sheltered: true, house: refuge, aboard: Boolean(refuge.vehicle) });
    stayInside(member);
  }
};

export const board = (person, ferry) => {
  person.goal.copy(ferry.gangway);
  if (flatDistance(person.position, ferry.gangway) > tactics.ferry.gate) return;
  Object.assign(person, { aboard: true, sheltered: true, house: person.squad ? ferry : null });
};

export const alight = (person, place, reach, { cover }) => {
  const { x, z } = openSpot(place, reach, cover);
  person.position.copy(grounded(x, z));
  person.goal.copy(person.position);
  Object.assign(person, { sheltered: false, aboard: false, house: null });
};

export const stepOut = (squad, field) => {
  const { refuge } = squad;
  const person = squad.members.find(({ sheltered }) => sheltered);
  if (!person) {
    squad.refuge = null;
    return;
  }
  alight(person, placeOf(refuge), (refuge.radius ?? 0) + tactics.arrival.spread, field);
};
