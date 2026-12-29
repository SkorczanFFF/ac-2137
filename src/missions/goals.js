import { tactics } from '../config/tactics.js';
import { housesAt, isHouse } from '../core/marks.js';
import { say } from '../core/radio.js';
import { state } from '../core/state.js';
import { conditions } from '../core/triggers.js';
import { isServed } from '../units/lifeboats.js';
import { hasStopped } from '../units/trains.js';

const castOffTime = 6;
const living = units => units.filter(unit => unit.alive).length;
const counter = (key, total, value = total) => ({ key, value, total });
const countdown = seconds => ({ ...counter('time', seconds), timed: true });
// A truck that has let its squad off has troops: null, and still does not count.
const friendly = ({ list }) => list.filter(({ side, troops }) => side === 'friendly' && troops === undefined);
const defeatOf = units => {
  const foes = units.filter(({ side, vehicle, arms }) => side === 'hostile' && (!vehicle || arms));
  return () => foes.length > 0 && foes.filter(({ alive, squad }) => alive && squad.order !== 'scattered').length <= foes.length * tactics.beaten;
};
const muster = (defenders, guards) => {
  const present = guards.filter(({ aboard }) => !aboard);
  Object.assign(defenders, { value: living(present), total: present.length });
};
const isComing = when => !when?.stage || conditions.stage(when.stage);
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

  evacuation({ goal }, { ferry, people, objective, obstacles, units, thaw }) {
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
    let castOff;
    let diverted = false;
    return {
      status: [aboard, hull, ...guards.length ? [defenders] : [], ...riders.length ? [squad] : [], departure],
      update() {
        const health = Math.max(Math.ceil(ferry.health / ferry.strength * 100), 0);
        if (hull.value > 50 && health <= 50) say('radioFerry', true);
        const isIn = ferry.boarding || ferry.fetching;
        if (boarding && !isIn) {
          castOff = state.time;
          say('radioCastOff', true);
        }
        boarding = isIn;
        if (!diverted && ferry.diverted && state.time > castOff + castOffTime) {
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
        if (defenders.value < goal.defenders) return { won: false, reason: 'lostDefenders' };
        if (squad.value < goal.squad) return { won: false, reason: 'lostSquad' };
        if (!boarding && riders.filter(person => person.alive && person.aboard).length < goal.squad) return { won: false, reason: 'lostBehind' };
        if (!isEnough(waiting)) return { won: false, reason: 'lostCivilians' };
        if (!isEnough(waiting.filter(person => !isCutOff(person)))) return { won: false, reason: 'lostBridge' };
        const lost = thaw ? thaw.cutOff(waiting.map(({ position }) => position), ferry.gangway) : [];
        if (lost.length && !isEnough(waiting.filter(({ position }) => !lost.includes(position)))) return { won: false, reason: 'lostIce' };
        if (isBeaten()) return { won: true, reason: 'wonClear' };
        return ferry.sailed && { won: true, reason: 'wonEvacuation' };
      },
    };
  },

  rescue({ goal }, { ferry, people, objective, thaw, vehicles }) {
    const { members = [] } = objective;
    const passengers = people.list.filter(person => person.boards);
    const safe = new Set();
    const home = counter('home', goal.civilians, 0);
    const squad = { ...counter('squad', members.length), lost: goal.squad - 1 };
    const hull = { ...counter('ferry', 100), percent: true, lost: 0 };
    // Who ran from the water to a dry place that no way leads from is not called and stays there.
    const isStuck = person => person.loft || person.house?.seats ? !isServed(person, vehicles) : person.astray > tactics.lost || person.fled && !person.called;
    const isComing = person => person.alive && !safe.has(person) && (person.aboard || (ferry.boarding || ferry.fetching) && !isStuck(person));
    return {
      status: [home, ...members.length ? [squad] : [], ...ferry.path ? [hull] : []],
      update() {
        if (!ferry.path || ferry.sailed) for (const person of passengers) if (person.alive && person.aboard) safe.add(person);
        home.value = safe.size;
        squad.value = living(members);
        if (ferry.path) hull.value = Math.max(Math.ceil(ferry.health / ferry.strength * 100), 0);
      },
      outcome() {
        if (!ferry.alive && !ferry.sailed) return { won: false, reason: 'lostFerry' };
        if (squad.value < goal.squad) return { won: false, reason: 'lostSquad' };
        const coming = passengers.filter(isComing);
        if (safe.size + coming.length < goal.civilians) return { won: false, reason: 'lostRescue' };
        const walking = coming.filter(person => !person.aboard).map(({ position }) => position);
        const cutOff = thaw && walking.length ? thaw.cutOff(walking, ferry.gangway).length : 0;
        if (safe.size + coming.length - cutOff < goal.civilians) return { won: false, reason: 'lostIce' };
        return !(objective.anchor < objective.to) && coming.length === cutOff && { won: true, reason: 'wonRescue' };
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

  demolition({ goal }, { people, vehicles, obstacles }) {
    const guards = friendly(people);
    const wagons = vehicles.trains.cars.map(({ block }) => block);
    const stores = obstacles.filter(thing => thing.alive && thing.charge && !wagons.includes(thing));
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

  intercept({ goal }, { objective, vehicles }) {
    const column = vehicles.list.filter(vehicle => vehicle.side === 'hostile' && !vehicle.arms && vehicle.road && !vehicle.troops && isComing(vehicle.squad.when));
    const guards = goal.squad ? objective.members : [];
    const trains = vehicles.trains.list.filter(({ side, stop, when }) => side === 'hostile' && stop === Infinity && isComing(when));
    const total = column.length + trains.length;
    const stopped = counter('stopped', total, 0);
    const escaped = { ...counter('escaped', goal.escaped, 0), lost: goal.escaped };
    const squad = { ...counter('squad', guards.length), lost: goal.squad - 1 };
    return {
      status: [stopped, escaped, ...guards.length ? [squad] : []],
      update() {
        stopped.value = column.filter(vehicle => !vehicle.alive && !vehicle.escaped).length + trains.filter(train => !train.escaped && hasStopped(train)).length;
        escaped.value = [...column, ...trains].filter(item => item.escaped).length;
        squad.value = living(guards);
      },
      outcome() {
        if (squad.value < goal.squad) return { won: false, reason: 'lostSquad' };
        if (escaped.value >= goal.escaped) return { won: false, reason: trains.some(train => train.escaped) ? 'lostTrain' : 'lostIntercept' };
        return stopped.value + escaped.value === total && { won: true, reason: 'wonIntercept' };
      },
    };
  },

  contract({ goal: { wins, spares, shells, thrifty }, marks }, { obstacles, isDue, isStill }) {
    if (!wins) return { status: [], waits: true, update() {}, outcome() {} };
    const housesOf = ids => [...new Set(ids.flatMap(id => housesAt(marks[id], obstacles)))];
    const { fallen: felled, ...others } = wins;
    const prey = housesOf(felled ? [felled] : []);
    const targets = [...new Set([...prey, ...housesOf(wins.razed ? [wins.razed] : [])])];
    const flammable = targets.length ? targets : obstacles.filter(isHouse);
    const kept = housesOf(spares);
    const streets = spares.filter(id => !housesOf([id]).length);
    const whole = kept.map(({ left }) => left);
    const destroyed = counter('destroyed', targets.length, 0);
    const spared = counter('spared', kept.length);
    const fallen = houses => houses.filter(house => house.fallen).length;
    const isWon = () => isDue(others) && (!felled || fallen(prey) > 0);
    const isBurning = () => flammable.some(({ alive, fire }) => alive && fire > 0);
    const leftOf = id => state.ammo[id].rounds + state.ammo[id].stock;
    const close = (won, reason) => {
      const used = shells.g105 - leftOf('g105');
      const isClean = kept.every(({ left }, i) => left === whole[i]);
      return { won, reason, ticks: { done: won, clean: won && isClean, thrifty: won && used <= thrifty }, shells: used };
    };
    let told = false;
    return {
      kept,
      waits: true,
      status: [...targets.length ? [destroyed] : [], ...kept.length ? [spared] : []],
      update() {
        destroyed.value = fallen(targets);
        spared.value = kept.length - fallen(kept);
        if (spared.value < spared.total) spared.lost = spared.total - 1;
      },
      outcome() {
        if (!isStill()) return null;
        if (spared.value < spared.total) return close(false, 'lostSpared');
        if (streets.some(blocked => isDue({ blocked }))) return close(false, 'lostTarget');
        if (isWon()) return close(true, 'wonContract');
        const isDown = targets.length > 0 && destroyed.value === destroyed.total;
        const isEmpty = !Object.keys(shells).some(leftOf);
        if (!isDown && !isEmpty) return null;
        if (isBurning()) {
          if (isEmpty) told ||= say('radioBurning');
          return null;
        }
        return close(false, isDown ? 'lostTarget' : 'lostShells');
      },
    };
  },
};
