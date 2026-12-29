import { people as kinds } from '../config/people.js';
import { tactics } from '../config/tactics.js';
import { alight, board, stayInside } from './arrivals.js';
import { flee } from './floods.js';
import { advance, headingTo, holdPosture, losesWay } from './movement.js';
import { between, flatDistance, isFoe, nearestShelter, openSpot } from './targets.js';
import { hasStopped } from './trains.js';
import { isAtDoor } from './upstairs.js';

const inDanger = (person, units) => units.some(unit => unit.side === 'hostile' && isFoe(person.side, unit) && flatDistance(unit.position, person.position) < tactics.civilianAlarm);

const isCalled = ({ called }, { ferry }) => called && Boolean(ferry?.alive && ferry.boarding);

const takeShelter = (person, field) => {
  person.nearest = Infinity;
  if (!person.house?.alive) person.house = nearestShelter(person.position, field.obstacles);
  const refuge = person.house ?? person.home;
  if (isCalled(person, field) && flatDistance(person.position, field.ferry.gangway) < flatDistance(person.position, refuge)) {
    board(person, field.ferry);
    return;
  }
  person.goal.copy(refuge).setY(0);
  person.sheltered = Boolean(person.house) && isAtDoor(person.house, person);
};

const ride = (person, field, dt) => {
  stayInside(person);
  if (!hasStopped(person.house.train) || !person.called) return;
  person.rest -= dt;
  if (person.rest > 0) return;
  alight(person, person.house.position, tactics.arrival.spread, field);
  Object.assign(person, { home: person.position.clone(), freed: true });
};

export const civilian = (person, field, dt) => {
  if (person.aboard) return;
  if (person.loft || person.perch) {
    field.upstairs.wait(person, dt);
    return;
  }
  if (person.refuge) {
    flee(person, field, dt);
    return;
  }
  person.called ||= Boolean(person.boards) && field.isDue(person.boards);
  if (person.house?.train) {
    ride(person, field, dt);
    return;
  }
  const { walk, brisk, run } = kinds[person.kind];
  person.rest -= dt;
  person.panic -= dt;
  person.decide -= dt;
  if (person.decide <= 0) {
    person.decide = 0.8 + Math.random() * 0.6;
    if (inDanger(person, field.units)) person.panic = between(tactics.shelterTime);
  }

  const isCalledLast = field.ferry?.lastCall && isCalled(person, field);
  if (person.sheltered) {
    person.sheltered = person.panic > 0 && !isCalledLast;
    return;
  }
  if (person.panic > 0 && !isCalledLast) {
    takeShelter(person, field);
    holdPosture(person, 0.2, 0, dt);
    advance(person, flatDistance(person.position, person.goal) > 1.5 ? run : 0, headingTo(person.position, person.goal), field, dt);
    return;
  }
  if (isCalled(person, field)) {
    person.house = null;
    board(person, field.ferry);
    const next = field.wayfinder.lead(person, field.ferry.gangway, dt);
    losesWay(person, next?.left ?? flatDistance(person.position, person.goal), dt);
    holdPosture(person, 0, 0, dt);
    const pace = isCalledLast || person.freed || field.thaw?.isDoomed(person.position) ? run : brisk;
    advance(person, next ? pace : 0, headingTo(person.position, next ?? person.goal), field, dt);
    return;
  }

  const settled = person.rest <= 0 && flatDistance(person.position, person.goal) < 1.5;
  if (settled || person.house) {
    person.house = null;
    person.goal.copy(openSpot(person.home, person.radius, field.cover));
    person.rest = 2 + Math.random() * 9;
  }
  holdPosture(person, 0, 0, dt);
  advance(person, person.rest > 0 ? 0 : walk, headingTo(person.position, person.goal), field, dt);
};
