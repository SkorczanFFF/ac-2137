import { Vector3 } from 'three';
import { floods as rules } from '../config/destruction.js';
import { people as kinds } from '../config/people.js';
import { insideLake } from '../world/lakes.js';
import { bank } from '../world/polygon.js';
import { createPour } from '../world/pours.js';
import { floodAt, grounded, heightAt, isCliff, seaDepth } from '../world/terrain.js';
import { advance, headingTo, holdPosture } from './movement.js';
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
  const isSafe = person.stairs ? isAtDoor(person) : flatDistance(person.position, refuge) < crowd;
  person.goal.copy(refuge);
  Object.assign(person, { sheltered: false, house: null, nearest: Infinity });
  holdPosture(person, 0.1, 0, dt);
  advance(person, isSafe ? 0 : hurries ? run : brisk ?? run, headingTo(person.position, refuge), field, dt);
  if (isSafe && person.stairs) goUp(person);
  else if (isSafe) Object.assign(person, { home: refuge, refuge: null, fled: true });
};

export const createFloods = (scene, { floods = [] }, { lakes, half }, { units, effects, climate, clock, isDue, upstairs }, drown) => {
  const list = floods.map(({ lake: id, from, pours, people, ...flood }) => {
    const lake = lakes.find(other => other.id === id);
    if (pours) scene.add(createPour(pours, climate, lake.swell, clock));
    const [x, z] = from ?? [lake.x, lake.z];
    return { ...flood, lake, origin: new Vector3(x, 0, z), far: Math.max(...lake.points.map(point => Math.hypot(point[0] - x, point[1] - z))), isSeen: Boolean(from), refuges: new Map(), crowd: [], risk: people && { key: people, value: 0, total: 0 }, called: false, began: false, spray: 0 };
  });
  const warned = [];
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

  const begin = ({ lake: { level, swell }, far, origin, seconds, to }) => {
    swell.gain.value = to - level;
    swell.delay.value = seconds * rules.spread / far;
    swell.fill.value = seconds * (1 - rules.spread);
    swell.originX.value = origin.x;
    swell.originZ.value = origin.z;
  };

  const gush = (flood, dt) => {
    const { origin, lake, isSeen, seconds, to } = flood;
    flood.spray -= dt;
    if (flood.spray > 0 || !isSeen || lake.swell.age.value > seconds) return;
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
          if (list.some(other => other.lake === lake && other.began) || !isDue(when)) continue;
          flood.began = true;
          begin(flood);
          warn(flood, ({ squad }) => squad?.order !== 'escort');
        }
        lake.swell.age.value += dt;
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
