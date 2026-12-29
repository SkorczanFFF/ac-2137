import { Vector3 } from 'three';
import { floods as rules } from '../config/destruction.js';
import { people as kinds } from '../config/people.js';
import { tactics } from '../config/tactics.js';
import { isMarked } from '../core/marks.js';
import { insideLake } from '../world/lakes.js';
import { bank } from '../world/polygon.js';
import { createPour } from '../world/pours.js';
import { floodAt, grounded, heightAt, isCliff, seaDepth } from '../world/terrain.js';
import { advance, headingTo, holdPosture, losesWay } from './movement.js';
import { flatDistance } from './targets.js';
import { goUp, isAtDoor } from './upstairs.js';

const { step, bearings, crowd } = rules.escape;

const highGround = (from, level, half, furthest) => {
  let rays = Array.from({ length: bearings }, (_, i) => ({ angle: i / bearings * Math.PI * 2, last: from }));
  for (let reach = step; reach < furthest && rays.length; reach += step) {
    rays = rays.flatMap(({ angle, last }) => {
      const spot = { x: from.x + Math.sin(angle) * reach, z: from.z + Math.cos(angle) * reach };
      const isShut = Math.max(Math.abs(spot.x), Math.abs(spot.z)) > half || seaDepth(spot.x, spot.z) > -bank || isCliff(last, spot);
      return isShut ? [] : [{ angle, last: spot }];
    });
    const safe = rays.find(({ last }) => heightAt(last.x, last.z) > level);
    if (safe) return grounded(safe.last.x, safe.last.z);
  }
  return null;
};

export const flee = (person, field, dt) => {
  const { refuge, hurries } = person;
  const { run, brisk } = kinds[person.kind];
  const isSafe = person.stairs ? isAtDoor(person.stairs.house, person) : flatDistance(person.position, refuge) < crowd;
  person.goal.copy(refuge);
  Object.assign(person, { sheltered: false, house: null });
  losesWay(person, flatDistance(person.position, refuge), dt);
  holdPosture(person, 0.1, 0, dt);
  advance(person, isSafe ? 0 : hurries ? run : brisk ?? run, headingTo(person.position, refuge), field, dt);
  if (isSafe && person.stairs) goUp(person);
  else if (isSafe || person.astray > tactics.patience) Object.assign(person, { home: isSafe ? refuge : person.position.clone(), stairs: null, refuge: null, fled: true, nearest: Infinity, astray: 0 });
};

export const createFloods = (scene, { floods = [] }, { lakes, half }, { units, obstacles, marks, effects, climate, clock, isDue, upstairs }, { drown, burst }) => {
  const list = floods.map(({ lake: id, from, pours, people, ...flood }) => {
    const lake = lakes.find(other => other.id === id);
    const age = { value: 0 };
    if (pours) scene.add(createPour(pours, climate, { age }, clock));
    const [x, z] = from ?? [lake.x, lake.z];
    return { ...flood, lake, age, origin: new Vector3(x, 0, z), far: Math.max(...lake.points.map(point => Math.hypot(point[0] - x, point[1] - z))), isSeen: Boolean(from), refuges: new Map(), crowd: [], risk: people && { key: people, value: 0, total: 0 }, called: false, began: false, spray: 0 };
  });
  const warned = [];
  const filling = new Map();
  let left = 0;

  const isLow = ({ lake, to }, { x, z }) => insideLake(lake, x, z) > 0 && heightAt(x, z) < to + rules.dry;

  const warn = (flood, isWarned) => {
    const crowd = units.filter(unit => !unit.vehicle && unit.alive && !unit.aboard && isWarned(unit) && isLow(flood, unit.position));
    warned.push(...crowd.map(person => ({ person, flood })));
    return crowd;
  };

  const countRisk = flood => {
    flood.crowd = flood.crowd.filter(({ alive, fled, position }) => alive && !fled && isLow(flood, position));
    return Object.assign(flood.risk, { value: flood.crowd.length });
  };

  const lead = ({ person, flood }) => {
    person.hurries = flood.began;
    if (person.side === 'hostile') Object.assign(person.squad, { awake: false, order: 'scattered' });
    if (person.refuge || person.perch || person.loft || !person.alive || person.aboard) return;
    const key = [person.position.x, person.position.z].map(value => Math.round(value / rules.escape.together)).join();
    const findGround = furthest => {
      if (!flood.refuges.has(key)) flood.refuges.set(key, highGround(person.position, flood.to + rules.dry, half, furthest));
      return flood.refuges.get(key);
    };
    upstairs.lead(person, flood.to, findGround);
  };

  // A lake takes the first flood that is due. A later one counts only when it goes higher, and waits until the water has stopped rising.
  const isNext = ({ lake, to }) => {
    const last = filling.get(lake);
    return !last || to > last.to && last.age.value >= last.seconds;
  };

  const begin = flood => {
    const { lake: { level, swell }, far, origin, seconds, to, bursts } = flood;
    filling.set(flood.lake, flood);
    flood.began = true;
    swell.base.value += swell.gain.value;
    swell.gain.value = to - level - swell.base.value;
    swell.age.value = 0;
    swell.delay.value = seconds * rules.spread / far;
    swell.fill.value = seconds * (1 - rules.spread);
    swell.originX.value = origin.x;
    swell.originZ.value = origin.z;
    if (bursts) for (const thing of obstacles.filter(thing => thing.alive && isMarked(marks[bursts], thing))) burst(grounded(thing.x, thing.z));
  };

  const gush = (flood, dt) => {
    const { origin, age, isSeen, seconds, to } = flood;
    flood.spray -= dt;
    if (flood.spray > 0 || !isSeen || age.value > seconds) return;
    flood.spray = rules.spray.every;
    effects.spray(origin.clone().setY(Math.max(heightAt(origin.x, origin.z), to)), rules.spray.size);
  };

  return {
    risks() {
      const isOver = list.some(({ began }) => began);
      return list.filter(({ risk, called }) => risk && called).map(countRisk).filter(({ value }) => value || !isOver);
    },
    update(dt) {
      for (const flood of list) {
        const { when, alarm, lake } = flood;
        if (!flood.called && alarm && isDue(alarm)) {
          flood.called = true;
          flood.crowd = warn(flood, ({ side }) => side === 'neutral');
          if (flood.risk) flood.risk.total = flood.crowd.length;
        }
        if (!flood.began) {
          if (!isNext(flood) || !isDue(when)) continue;
          begin(flood);
          warn(flood, ({ squad }) => squad?.order !== 'escort');
        }
        flood.age.value += dt;
        if (filling.get(lake) === flood) lake.swell.age.value = flood.age.value;
        gush(flood, dt);
      }
      if (warned.length) lead(warned.shift());
      left -= dt;
      if (left > 0 || !list.some(({ began }) => began)) return;
      left = rules.every;
      drown(({ x, z }) => floodAt(x, z));
    },
  };
};
