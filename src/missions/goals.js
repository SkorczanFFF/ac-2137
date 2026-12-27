import { say } from '../core/radio.js';
import { state } from '../core/state.js';
const living = units => units.filter(unit => unit.alive).length;
const counter = (key, total, value = total) => ({ key, value, total });

export const goals = {
  escort({ goal, escort: { from, to } }, { objective, vehicles }) {
    const convoy = vehicles.list.filter(vehicle => vehicle.convoy);
    const squad = counter('squad', objective.members.length);
    const cargo = counter('vehicles', convoy.length);
    const route = { ...counter('route', 100, 0), percent: true };
    return {
      status: [squad, cargo, route],
      update() {
        const running = living(convoy);
        if (running < cargo.value) say('radioLost');
        cargo.value = running;
        squad.value = living(objective.members);
        route.value = Math.min(Math.floor((objective.anchor - from) / (to - from) * 100), 100);
      },
      outcome() {
        if (squad.value < goal.squad) return { won: false, reason: 'lostSquad' };
        if (cargo.value < goal.vehicles) return { won: false, reason: 'lostConvoy' };
        return route.value === 100 && { won: true, reason: 'wonEscort' };
      },
    };
  },

  evacuation({ goal }, { ferry, people }) {
    const guards = people.list.filter(person => person.side === 'friendly');
    const passengers = people.list.filter(person => person.boards);
    const aboard = counter('aboard', goal.civilians, 0);
    const hull = { ...counter('ferry', 100), percent: true };
    const defenders = counter('defenders', guards.length);
    const departure = { ...counter('departure', ferry.departs), timed: true };
    let boarding = true;
    return {
      status: [aboard, hull, defenders, departure],
      update() {
        const health = Math.max(Math.ceil(ferry.health / ferry.strength * 100), 0);
        if (hull.value > 50 && health <= 50) say('radioFerry', true);
        if (boarding && !ferry.boarding) say('radioCastOff', true);
        boarding = ferry.boarding;
        hull.value = health;
        aboard.value = passengers.filter(person => person.aboard).length;
        defenders.value = living(guards);
        departure.value = Math.max(ferry.departs - state.time, 0);
      },
      outcome() {
        const waiting = boarding ? living(passengers.filter(person => !person.aboard)) : 0;
        if (!ferry.alive) return { won: false, reason: 'lostFerry' };
        if (defenders.value < goal.defenders) return { won: false, reason: 'lostDefenders' };
        if (aboard.value + waiting < goal.civilians) return { won: false, reason: 'lostCivilians' };
        return ferry.sailed && { won: true, reason: 'wonEvacuation' };
      },
    };
  },
};
