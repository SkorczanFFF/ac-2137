import { emit } from '../core/events.js';
import { say } from '../core/radio.js';
import { state } from '../core/state.js';
import { isFoe } from '../units/targets.js';
import { goals } from './goals.js';

const surveyStep = 0.25;

export const createRules = (mission, battle) => {
  const { units, objective, isDue, playerKills } = battle;
  const goal = goals[mission.goal.type](mission, battle);
  const victims = { key: 'victims', value: 0, total: mission.victims };
  const messages = [...mission.radio];
  let survey = 0;

  Object.assign(state, { status: [...goal.status, victims], objective, track: objective });
  state.aim.copy(objective.center);
  state.center.copy(objective.center).setY(0);

  const countVictims = () => {
    const hit = playerKills.splice(0).filter(unit => unit.side !== 'hostile').length;
    victims.value += hit;
    if (hit) say('radioVictim', true);
  };

  const spotThreats = () => {
    const hostiles = units.filter(unit => isFoe('friendly', unit));
    state.threats = [...new Map(hostiles.map(unit => [unit.squad, unit.position])).values()];
  };

  const judge = () => {
    const result = victims.value >= victims.total ? { won: false, reason: 'lostVictims' } : goal.outcome();
    if (!result) return;
    state.result = result;
    emit('finished', result);
  };

  return {
    update(dt) {
      if (state.result) return;
      countVictims();
      survey -= dt;
      if (survey > 0) return;
      survey = surveyStep;
      const due = messages.find(({ when }) => isDue(when));
      if (due && say(due.say)) messages.splice(messages.indexOf(due), 1);
      spotThreats();
      goal.update();
      judge();
    },
  };
};
