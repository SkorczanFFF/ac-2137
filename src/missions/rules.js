import { emit } from '../core/events.js';
import { state } from '../core/state.js';
import { say } from '../core/radio.js';
import { isAwake } from '../units/targets.js';

const surveyStep = 0.25;

export const createRules = (mission, { units, escort, vehicles, playerKills }) => {
  const convoy = vehicles.list.filter(vehicle => vehicle.convoy);
  const alive = list => list.filter(unit => unit.alive).length;
  let survey = 0;
  let halfway = false;

  const squad = { key: 'squad', value: escort.members.length, total: escort.members.length };
  const cargo = { key: 'vehicles', value: convoy.length, total: convoy.length };
  const victims = { key: 'victims', value: 0, total: mission.victims };
  const route = { key: 'route', value: 0, total: 100 };
  Object.assign(state, { status: [squad, cargo, victims, route], lead: escort, track: escort });
  state.aim.copy(escort.center);
  state.center.copy(escort.center).setY(0);
  say('radioStart');

  const countVictims = () => {
    const hit = playerKills.splice(0).filter(unit => unit.side !== 'hostile').length;
    victims.value += hit;
    if (hit) say('radioVictim', true);
  };

  const takeStock = () => {
    const { from, to } = mission.route;
    const running = alive(convoy);
    if (running < cargo.value) say('radioLost');
    cargo.value = running;
    squad.value = alive(escort.members);
    route.value = Math.min(Math.floor((escort.anchor - from) / (to - from) * 100), 100);
    if (route.value > 50 && !halfway) {
      halfway = true;
      say('radioHalf');
    }
    const hostiles = units.filter(unit => unit.alive && unit.side === 'hostile' && isAwake(unit));
    state.threats = [...new Map(hostiles.map(unit => [unit.squad, unit.position])).values()];
  };

  const finish = (won, reason) => {
    state.result = { won, reason };
    emit('finished', state.result);
  };
  const judge = () => {
    if (victims.value >= mission.victims) finish(false, 'lostVictims');
    else if (squad.value < mission.required.squad) finish(false, 'lostSquad');
    else if (cargo.value < mission.required.vehicles) finish(false, 'lostConvoy');
    else if (route.value === 100) finish(true, 'wonEscort');
  };

  return {
    update(dt) {
      if (state.result) return;
      countVictims();
      survey -= dt;
      if (survey > 0) return;
      survey = surveyStep;
      takeStock();
      judge();
    },
  };
};
