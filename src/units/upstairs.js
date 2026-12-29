import { Vector3 } from 'three';
import { floods as flooding } from '../config/destruction.js';
import { isNear } from '../world/hull.js';
import { createRoofs } from '../world/roofs.js';
import { grounded, isWater, levelAt } from '../world/terrain.js';
import { holdPosture } from './movement.js';
import { flatDistance } from './targets.js';

const { step, furthest } = flooding.escape;
const { near, doorstep, climb, watch, slip } = flooding.roof;

const isTall = ({ alive, shelter, frame, fallen, fire, level, box }, to) => alive && shelter && frame && !fallen && !(fire > 0) && level + box.max.y >= to + flooding.upstairs;

const isAcrossWater = (from, to) => {
  const steps = Math.ceil(flatDistance(from, to) / step);
  return Array.from({ length: steps }, (_, i) => i / steps).some(share => isWater(from.x + (to.x - from.x) * share, from.z + (to.z - from.z) * share));
};

export const isAtDoor = ({ stairs, position }) => isNear(stairs.house, position, doorstep);

export const goUp = person => {
  const { house, to } = person.stairs;
  if (person.squad) person.squad.refuge = null;
  Object.assign(person, { stairs: null, refuge: null, fled: true, sheltered: true, house, loft: { to, left: (house.level + house.box.max.y - person.position.y) / climb } });
};

export const isWaiting = ({ alive, loft, perch, side }) => alive && Boolean(loft && perch) && side !== 'hostile';

export const createUpstairs = ({ obstacles, units }, intercept) => {
  const roofs = createRoofs(intercept);
  let left = 0;

  const nearestHouse = ({ position }, to) => {
    const gap = house => flatDistance(house, position);
    return obstacles.filter(house => isTall(house, to) && gap(house) < furthest)
      .toSorted((a, b) => gap(a) - gap(b))
      .find(house => !isAcrossWater(position, house) && roofs.spotsOf(house, to).length);
  };

  const lead = (person, to, findGround = () => null) => {
    const { position, sheltered, house: home } = person;
    if (sheltered && home && isTall(home, to) && roofs.spotsOf(home, to).length) {
      person.stairs = { house: home, to };
      goUp(person);
      return;
    }
    const house = nearestHouse(person, to);
    const ground = findGround(house ? Math.max(flatDistance(house, position), near) : furthest);
    person.stairs = house && !ground ? { house, to } : null;
    Object.assign(person, { nearest: Infinity, astray: 0 });
    person.refuge = person.stairs ? grounded(house.x, house.z) : ground?.clone();
  };

  const settle = person => {
    const { house, loft } = person;
    const taken = units.filter(other => other.loft && other.perch && other.house === house).map(({ perch }) => perch);
    const spots = roofs.spotsOf(house, loft.to);
    const spot = spots.find(place => !taken.some(perch => perch.distanceTo(place) < 0.5)) ?? spots[Math.floor(Math.random() * spots.length)];
    if (!spot) {
      Object.assign(person, { loft: null, sheltered: false, house: null });
      lead(person, loft.to);
      return;
    }
    Object.assign(person, { perch: spot.clone(), crouch: 0, prone: person.down ? -1 : 0, pace: 0, heading: Math.random() * Math.PI * 2 });
    person.position.copy(spot);
    person.goal.copy(spot);
    loft.share = house.left;
  };

  const isLost = ({ house, loft, perch }) => {
    if (levelAt(perch.x, perch.z) - perch.y > flooding.deep) return true;
    if (house.left === loft.share && house.alive) return false;
    loft.share = house.left;
    return !house.alive || roofs.heightAt(house, perch) < perch.y - slip;
  };

  return {
    lead,
    wait(person, dt) {
      const { loft } = person;
      if (!loft) return;
      holdPosture(person, 0, person.down ? -1 : 0, dt);
      if (person.perch) return;
      loft.left -= dt;
      if (loft.left <= 0) settle(person);
    },
    update(dt, crush) {
      left -= dt;
      if (left > 0) return [];
      left = watch;
      for (const person of units) if (person.alive && person.stairs && !person.stairs.house.alive) lead(person, person.stairs.to);
      const lost = units.filter(person => person.alive && person.loft && person.perch && isLost(person));
      const isGuilty = new Map(lost.map(person => [person, !person.house.ruin || Boolean(person.house.ruin.guilty)]));
      for (const person of lost) Object.assign(person, { sheltered: false, perch: null, loft: null });
      return crush(place => lost.some(({ position }) => position === place), new Vector3(), 1).filter(person => isGuilty.get(person));
    },
  };
};
