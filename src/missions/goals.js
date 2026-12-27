import { say } from '../core/radio.js';

const living = units => units.filter(unit => unit.alive).length;
const counter = (key, total, value = total) => ({ key, value, total });

export const goals = {
  escort({ goal, escort: { from, to } }, { objective, vehicles }) {
    const convoy = vehicles.list.filter(vehicle => vehicle.convoy);
    const squad = counter('squad', objective.members.length);
    const cargo = counter('vehicles', convoy.length);
    const route = counter('route', 100, 0);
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
};
