import { Vector3 } from 'three';
import { blastDamage } from '../combat/blast.js';
import { impact } from '../combat/weapons.js';
import { rooms } from '../config/destruction.js';
import { guns } from '../config/guns.js';
import { tactics } from '../config/tactics.js';
import { vehicleCharge } from '../config/vehicles.js';
import { emit } from '../core/events.js';
import { isAt } from '../core/marks.js';
import { say } from '../core/radio.js';
import { state } from '../core/state.js';
import { clock } from '../core/triggers.js';
import { enterOrbit } from '../render/flight.js';
import { flatDistance, hullGap, isFoe, isInside } from '../units/targets.js';
import { gapTo, isNear } from '../world/hull.js';
import { grounded, isBroken, isFlooded } from '../world/terrain.js';
import { goals } from './goals.js';

const surveyStep = 0.25;
const praised = 4;
const blackoutTime = 2;
const windTime = 3;

export const createRules = (mission, battle, weather) => {
  const { units, obstacles, objective, isDue, playerKills } = battle;
  const victims = { key: 'victims', value: 0, total: mission.victims, lost: mission.victims };
  const messages = [...mission.radio];
  const breeze = new Vector3();
  const ahead = [...mission.stages ?? []];
  const { losses = [] } = mission;
  const spans = obstacles.filter(({ deck }) => deck);
  let stage = mission;
  let goal;
  let risks = [];
  let survey = 0;

  const experts = (mission.escort?.teams ?? []).filter(({ needed }) => needed).map(({ name, count, needed }) => ({ key: 'experts', value: count, total: count, lost: needed - 1, name }));

  const grain = mission.grain && { key: 'grain', value: 100, total: 100, percent: true, lost: mission.grain - 1 };

  const setStatus = () => { state.status = [...goal.status, ...grain ? [grain] : [], ...experts, ...risks, ...units.length ? [victims] : []]; };

  const setGoal = () => {
    goal = goals[stage.goal.type](stage, battle);
    setStatus();
  };

  const recount = () => {
    for (const team of experts) team.value = objective.members.filter(member => member.team === team.name && member.alive).length;
    if (grain) grain.value = Math.floor(battle.wildfire.left() * 100);
    const now = battle.risks();
    const isSame = now.length === risks.length;
    risks = now;
    if (!isSame) setStatus();
  };

  const renewsGoal = ({ goal: fresh, escort, transport }) => {
    const { type } = stage.goal;
    return fresh || escort && type === 'escort' || transport && ['evacuation', 'rescue'].includes(type);
  };

  const enter = next => {
    ahead.shift();
    stage = { ...stage, waits: false, ...next };
    state.stages.push({ id: next.id, since: clock() });
    battle.redirect(next);
    if (next.area) state.area = next.area;
    if (next.weather !== undefined) weather.change(next.weather);
    if (next.quench) for (const thing of obstacles) if (isAt(mission.marks[next.quench], thing)) thing.fire = 0;
    if (!renewsGoal(next)) return;
    setGoal();
    goal.update();
  };

  setGoal();
  state.objective = objective;
  enterOrbit(state, objective.center, mission.wind);

  const countKills = () => {
    if (!playerKills.length) return;
    const killed = playerKills.splice(0);
    const innocent = killed.filter(unit => unit.side !== 'hostile').length;
    const hostile = killed.length - innocent;
    victims.value += innocent;
    if (innocent) say('radioVictim', true);
    if (!hostile) return;
    state.kills += hostile;
    state.confirmed = state.time;
    if (hostile >= praised) say('radioGoodHit');
  };

  // A store counts once a blast reaches it, a vehicle only when this blast destroys it, or the sight would turn red next to every truck.
  const setsOff = ({ at, charge, scatter }, thing) => thing.vehicle
    ? blastDamage(Math.max(hullGap(thing, at) - scatter, 0), charge) >= thing.health
    : flatDistance(thing, at) <= charge.blast + scatter + thing.radius;

  const expectedBlasts = () => {
    const gun = guns[state.gun];
    const { at: target, scatter } = impact(state, gun);
    const blasts = [{ at: target, charge: gun, scatter }];
    const whole = new Set([...obstacles.filter(({ charge }) => charge), ...units.filter(({ vehicle }) => vehicle)].filter(({ alive }) => alive));
    for (const blast of blasts) {
      for (const thing of whole) {
        if (!setsOff(blast, thing)) continue;
        whole.delete(thing);
        blasts.push({ at: thing.position ?? grounded(thing.x, thing.z), charge: thing.charge ?? vehicleCharge, scatter: 0 });
      }
    }
    return blasts;
  };

  const unitGap = (unit, at) => {
    if (unit.vehicle) return hullGap(unit, at);
    if (unit.house?.train) return hullGap(unit.house, at);
    return isInside(unit) ? gapTo(unit.house, at) : unit.position.distanceTo(at);
  };

  const endangers = houses => {
    const gun = guns[state.gun];
    if (!houses || gun.damage <= rooms.armor) return false;
    const { at, scatter } = impact(state, gun);
    const hit = battle.intercept(state.plane, at);
    return houses.some(house => house.alive && isNear(house, hit, gun.blast * rooms.reach + scatter));
  };

  const kindles = () => {
    const gun = guns[state.gun];
    const { at, scatter } = impact(state, gun);
    return battle.wildfire.kindles(at, gun.blast, scatter);
  };

  const spotThreats = () => {
    const hostiles = units.filter(unit => isFoe('friendly', unit));
    const nearest = (a, b) => flatDistance(a, objective.center) - flatDistance(b, objective.center);
    state.threats = [...new Map(hostiles.map(unit => [unit.squad, unit.position])).values()].sort(nearest);
  };

  const isCut = (path, start, end = path.length) => spans.some(span => {
    if (span.alive) return false;
    const { along, gap } = path.nearest(span);
    return gap < span.radius && along > start && along - span.radius < end;
  });

  const between = ({ samples, length }, start, end) => {
    const [first, last] = [start, end].map(along => along / length * (samples.length - 1));
    return samples.filter((_, i) => i > first && i < last);
  };

  const isHoled = (path, start, end = path.length) => between(path, start, end).some(({ x, z }) => isBroken(x, z));

  const isUnderWater = (path, start, end = path.length) => between(path, start, end).some(isFlooded);

  const isShutOff = ({ path, joined, detour, diverted, along, fetching }, isShut) => {
    const place = fetching ? 0 : along - joined;
    if (!isShut(path, place)) return false;
    return !detour || !diverted && along >= detour.until || isShut(path, place, detour.from) || isShut(detour.path, 0);
  };

  const isWayClosed = (isShut, ridden = battle.ferry) => {
    const { route } = battle;
    const { anchor, to, members } = objective;
    const walking = anchor < to ? members.filter(({ alive, aboard }) => alive && !aboard) : [];
    if (walking.length && isShut(route, Math.min(...walking.map(({ position }) => route.nearest(position).along)), to)) return true;
    return Boolean(ridden?.path) && isShutOff(ridden, isShut);
  };

  const isChannelClosed = () => {
    const { ferry, vehicles: { closures } } = battle;
    return Boolean(ferry?.afloat) && isShutOff(ferry, (...way) => closures.isClosed(ferry, ...way));
  };

  const isAdrift = () => {
    const { route, ferry, thaw } = battle;
    if (!thaw) return false;
    if (ferry?.path && !ferry.afloat && isShutOff(ferry, isHoled)) return true;
    const { anchor, to, members } = objective;
    if (!(anchor < to)) return false;
    const living = members.filter(({ alive }) => alive);
    const walking = living.filter(({ aboard }) => !aboard).map(({ position }) => position);
    const lost = thaw.cutOff(walking, route.at(to), between(route, anchor, to));
    return lost.length > 0 && living.length - lost.length < Math.max(stage.goal.squad ?? 0, 1);
  };

  const isStranded = () => battle.ferry?.alive === false && [stage, ...ahead.flat()].some(({ goal: { type } = {} }) => ['evacuation', 'rescue'].includes(type));

  const outcome = () => {
    if (victims.value >= victims.total) return { won: false, reason: 'lostVictims' };
    const loss = losses.find(({ when, until }) => isDue(when) && !(until && isDue(until)));
    if (loss) return { won: false, reason: loss.say };
    if (experts.some(({ value, lost }) => value <= lost)) return { won: false, reason: 'lostExperts' };
    if (grain?.value <= grain?.lost) return { won: false, reason: 'lostGrain' };
    if (isStranded()) return { won: false, reason: 'lostFerry' };
    if (isChannelClosed()) return { won: false, reason: 'lostChannel' };
    if (isAdrift()) return { won: false, reason: 'lostIce' };
    if (isWayClosed(isCut)) return { won: false, reason: 'lostBridge' };
    return isWayClosed(isUnderWater, battle.ferry?.afloat ? null : battle.ferry) ? { won: false, reason: 'lostFlood' } : goal.outcome();
  };

  const judge = () => {
    const result = outcome();
    if (ahead.length && (!result || result.won)) {
      const next = [ahead[0]].flat().find(({ when }) => when ? isDue(when) : result);
      if (next) enter(next);
      return;
    }
    if (!result) return;
    state.result = result;
    emit('finished', result);
  };

  return {
    update(dt) {
      if (state.result) return;
      countKills();
      if (stage.wind) state.wind.lerp(breeze.set(stage.wind[0], 0, stage.wind[1]), 1 - Math.exp(-dt / windTime));
      if (stage.blackout) state.lights = Math.max(state.lights - dt / blackoutTime, 0);
      survey -= dt;
      if (survey > 0) return;
      survey = surveyStep;
      const due = messages.find(({ when }) => isDue(when));
      if (due && say(due.say, false, 4)) messages.splice(messages.indexOf(due), 1);
      spotThreats();
      if (!state.threats.length && !stage.waits && !goal.waits) state.rush += surveyStep * tactics.rush;
      const blasts = expectedBlasts();
      state.kindles = Boolean(battle.wildfire) && kindles();
      state.danger = units.some(unit => unit.alive && (unit.side !== 'hostile' || unit.poses) && !unit.aboard && blasts.some(({ at, charge, scatter }) => unitGap(unit, at) < charge.blast + scatter)) || endangers(goal.kept);
      goal.update();
      recount();
      judge();
    },
  };
};
