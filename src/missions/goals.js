import { tactics } from '../config/tactics.js';
import { say } from '../core/radio.js';
import { state } from '../core/state.js';

const living = units => units.filter(unit => unit.alive).length;
const counter = (key, total, value = total) => ({ key, value, total });
const countdown = seconds => ({ ...counter('time', seconds), timed: true });
const friendly = ({ list }) => list.filter(({ side, troops }) => side === 'friendly' && !troops);
const defeatOf = units => {
  const foes = units.filter(({ side, vehicle, arms }) => side === 'hostile' && (!vehicle || arms));
  return () => foes.length > 0 && foes.filter(({ alive, squad }) => alive && squad.order !== 'scattered').length <= foes.length * tactics.beaten;
};
const muster = (defenders, guards) => {
  const present = guards.filter(({ aboard }) => !aboard);
  Object.assign(defenders, { value: living(present), total: present.length });
};
const recount = (cargo, fleet) => {
  const running = living(fleet);
  if (running < cargo.value) say('radioLost');
  cargo.value = running;
};

export const goals = {
  escort({ goal, escort: { from, to } }, { objective, vehicles, units }) {
    const isBeaten = defeatOf(units);
    const convoy = vehicles.list.filter(vehicle => vehicle.convoy);
    const squad = { ...counter('squad', objective.members.length), lost: goal.squad - 1 };
    const cargo = { ...counter('vehicles', convoy.length, living(convoy)), lost: goal.vehicles - 1 };
    const route = { ...counter('route', 100, 0), percent: true };
    return {
      status: [squad, ...convoy.length ? [cargo] : [], route],
      update() {
        recount(cargo, convoy);
        squad.value = living(objective.members);
        route.value = Math.min(Math.floor((objective.anchor - from) / (to - from) * 100), 100);
      },
      outcome() {
        if (squad.value < goal.squad) return { won: false, reason: 'lostSquad' };
        if (cargo.value < goal.vehicles) return { won: false, reason: 'lostConvoy' };
        if (isBeaten()) return { won: true, reason: 'wonClear' };
        return route.value === 100 && { won: true, reason: 'wonEscort' };
      },
    };
  },

  evacuation({ goal }, { ferry, people, objective, obstacles, units }) {
    const isBeaten = defeatOf(units);
    const riders = goal.squad ? objective.members : [];
    const guards = friendly(people).filter(person => !riders.includes(person));
    const passengers = people.list.filter(person => person.boards);
    const spans = obstacles.filter(({ deck }) => deck);
    const toFerry = ({ x, z }) => Math.hypot(x - ferry.gangway.x, z - ferry.gangway.z);
    const isCutOff = ({ position }) => spans.some(span => !span.alive && toFerry(span) < toFerry(position));
    const aboard = counter('aboard', goal.civilians, 0);
    const hull = { ...counter('ferry', 100), percent: true, lost: 0 };
    const defenders = { ...counter('defenders', guards.length), lost: goal.defenders - 1 };
    const squad = { ...counter('squad', riders.length), lost: goal.squad - 1 };
    const departure = countdown(ferry.departs);
    let boarding = true;
    let diverted = false;
    return {
      status: [aboard, hull, ...guards.length ? [defenders] : [], ...riders.length ? [squad] : [], departure],
      update() {
        const health = Math.max(Math.ceil(ferry.health / ferry.strength * 100), 0);
        if (hull.value > 50 && health <= 50) say('radioFerry', true);
        if (boarding && !ferry.boarding) say('radioCastOff', true);
        boarding = ferry.boarding;
        if (!diverted && !boarding && ferry.diverted) {
          diverted = true;
          say('radioDetour', true);
        }
        hull.value = health;
        aboard.value = passengers.filter(person => person.aboard).length;
        muster(defenders, guards);
        squad.value = living(riders);
        departure.value = ferry.boarding ? Math.max(ferry.departs - state.time, 0) : 0;
        if (departure.total === Infinity) departure.total = departure.value;
      },
      outcome() {
        const waiting = boarding ? passengers.filter(person => person.alive && !person.aboard) : [];
        const isEnough = coming => aboard.value + coming.length >= goal.civilians;
        if (!ferry.alive) return { won: false, reason: 'lostFerry' };
        if (defenders.value < goal.defenders) return { won: false, reason: 'lostDefenders' };
        if (squad.value < goal.squad) return { won: false, reason: 'lostSquad' };
        if (!boarding && riders.filter(person => person.alive && person.aboard).length < goal.squad) return { won: false, reason: 'lostBehind' };
        if (!isEnough(waiting)) return { won: false, reason: 'lostCivilians' };
        if (!isEnough(waiting.filter(person => !isCutOff(person)))) return { won: false, reason: 'lostBridge' };
        if (isBeaten()) return { won: true, reason: 'wonClear' };
        return ferry.sailed && { won: true, reason: 'wonEvacuation' };
      },
    };
  },

  defense({ goal }, { people, vehicles, units }) {
    const isBeaten = defeatOf(units);
    const [guards, fleet] = [people, vehicles].map(friendly);
    const defenders = { ...counter('defenders', guards.length), lost: goal.defenders - 1 };
    const cargo = { ...counter('vehicles', fleet.length, living(fleet)), lost: goal.vehicles - 1 };
    const time = countdown(goal.seconds);
    const end = state.time + goal.seconds;
    return {
      status: [defenders, ...fleet.length ? [cargo] : [], time],
      update() {
        recount(cargo, fleet);
        muster(defenders, guards);
        time.value = Math.max(end - state.time, 0);
      },
      outcome() {
        if (defenders.value < goal.defenders) return { won: false, reason: 'lostDefenders' };
        if (cargo.value < goal.vehicles) return { won: false, reason: 'lostConvoy' };
        if (isBeaten()) return { won: true, reason: 'wonClear' };
        return time.value === 0 && { won: true, reason: 'wonDefense' };
      },
    };
  },

  demolition({ goal }, { people, obstacles }) {
    const guards = friendly(people);
    const stores = obstacles.filter(({ alive, charge }) => alive && charge);
    const destroyed = counter('destroyed', stores.length, 0);
    const defenders = { ...counter('defenders', guards.length), lost: goal.defenders - 1 };
    const time = { ...countdown(goal.seconds), lost: 0 };
    const end = state.time + goal.seconds;
    return {
      status: [destroyed, defenders, time],
      update() {
        destroyed.value = stores.length - living(stores);
        muster(defenders, guards);
        time.value = Math.max(end - state.time, 0);
      },
      outcome() {
        if (defenders.value < goal.defenders) return { won: false, reason: 'lostDefenders' };
        if (destroyed.value === stores.length) return { won: true, reason: 'wonDemolition' };
        return time.value === 0 && { won: false, reason: 'lostTime' };
      },
    };
  },

  intercept({ goal }, { vehicles }) {
    const column = vehicles.list.filter(({ side, arms, road, troops }) => side === 'hostile' && !arms && road && !troops);
    const stopped = counter('stopped', column.length, 0);
    const escaped = { ...counter('escaped', goal.escaped, 0), lost: goal.escaped };
    return {
      status: [stopped, escaped],
      update() {
        stopped.value = column.filter(vehicle => !vehicle.alive && !vehicle.escaped).length;
        escaped.value = column.filter(vehicle => vehicle.escaped).length;
      },
      outcome() {
        if (escaped.value >= goal.escaped) return { won: false, reason: 'lostIntercept' };
        return stopped.value + escaped.value === column.length && { won: true, reason: 'wonIntercept' };
      },
    };
  },
};
