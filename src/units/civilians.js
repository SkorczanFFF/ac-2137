import { people as kinds } from '../config/people.js';
import { tactics } from '../config/tactics.js';
import { advance, headingTo, holdPosture } from './movement.js';
import { between, flatDistance, isFoe, openSpot } from './targets.js';

const inDanger = (person, units) => units.some(unit => unit.side === 'hostile' && isFoe(person.side, unit) && flatDistance(unit.position, person.position) < tactics.civilianAlarm);

const runHome = (person, obstacles) => {
  person.house = obstacles.reduce((best, house) => flatDistance(house, person.position) < flatDistance(best, person.position) ? house : best);
  person.goal.set(person.house.x, 0, person.house.z);
};

export const civilian = (person, field, dt) => {
  const { walk, run } = kinds[person.kind];
  person.rest -= dt;
  person.panic -= dt;
  person.decide -= dt;
  if (person.decide <= 0) {
    person.decide = 0.8 + Math.random() * 0.6;
    if (inDanger(person, field.units)) person.panic = between(tactics.shelterTime);
  }

  if (person.sheltered) {
    person.sheltered = person.panic > 0;
    return;
  }
  if (person.panic > 0) {
    if (!person.house) runHome(person, field.obstacles);
    person.sheltered = flatDistance(person.position, person.house) < person.house.radius + 0.4;
    holdPosture(person, 0.2, 0, dt);
    advance(person, run, headingTo(person.position, person.goal), field, dt);
    return;
  }

  const settled = person.rest <= 0 && flatDistance(person.position, person.goal) < 1.5;
  if (settled || person.house) {
    person.house = null;
    person.goal.copy(openSpot(person.home, person.radius, field.obstacles));
    person.rest = 2 + Math.random() * 9;
  }
  holdPosture(person, 0, 0, dt);
  advance(person, person.rest > 0 ? 0 : walk, headingTo(person.position, person.goal), field, dt);
};
