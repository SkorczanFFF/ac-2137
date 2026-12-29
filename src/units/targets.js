import { MathUtils, Vector3 } from 'three';
import { crossesHull, isNear } from '../world/hull.js';
import { isOnSlab, isWater } from '../world/terrain.js';

export const between = ([low, high]) => low + Math.random() * (high - low);

export const spot = radius => {
  const angle = Math.random() * Math.PI * 2;
  const distance = Math.sqrt(Math.random()) * radius;
  return new Vector3(Math.cos(angle) * distance, 0, Math.sin(angle) * distance);
};

export const isWalled = (point, cover) => [...cover.nearby(point)].some(thing => thing.hull && thing.solid && isNear(thing, point, 1));

export const openSpot = (center, radius, cover) => {
  const isHigh = isOnSlab(center);
  for (let tries = 0; tries < 12; tries++) {
    const point = spot(radius).add(center);
    if (isOnSlab(point) === isHigh && !isWater(point.x, point.z) && ![...cover.nearby(point)].some(thing => (thing.solid || !isHigh) && isNear(thing, point, 1))) return point;
  }
  return center.clone();
};

// Those on a roof or in a lifeboat are sheltered, but out in the open.
export const isInside = ({ sheltered, perch }) => sheltered && !perch;

export const flatDistance = (a, b) => Math.sqrt((a.x - b.x) ** 2 + (a.z - b.z) ** 2);

export const hullGap = ({ position, heading, size, afloat, train }, point) => {
  const isLong = afloat || train;
  const keel = isLong ? (size.z - size.x) / 2 : 0;
  const x = point.x - position.x;
  const z = point.z - position.z;
  const along = MathUtils.clamp(x * Math.sin(heading) + z * Math.cos(heading), -keel, keel);
  return Math.max(Math.hypot(x - Math.sin(heading) * along, point.y - position.y, z - Math.cos(heading) * along) - (isLong ? size.x : size.z) / 2, 0);
};

export const nearestTo = (position, units) => {
  let nearest = null;
  let lowest = Infinity;
  for (const unit of units) {
    const distance = flatDistance(unit.position, position);
    if (distance >= lowest) continue;
    lowest = distance;
    nearest = unit;
  }
  return nearest;
};

export const isRefuge = ({ alive, shelter, fire }) => Boolean(alive && shelter) && !(fire > 0);

export const nearestShelter = (position, obstacles) => {
  const gap = house => flatDistance(house, position);
  return obstacles.filter(isRefuge).reduce((best, house) => best && gap(best) <= gap(house) ? best : house, null);
};

export const isAwake = unit => unit.squad?.awake !== false;

export const isFoe = (side, unit) => unit.alive && !unit.down && !unit.aboard && !unit.poses && unit.side !== side && unit.side !== 'neutral' && isAwake(unit);

export const isBlocked = (from, to, obstacles) => {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const length = dx * dx + dz * dz || 1;
  return obstacles.some(thing => {
    const { x, z, radius, solid, low, veil, hull } = thing;
    if (!veil && (!solid || low)) return false;
    const k = MathUtils.clamp(((x - from.x) * dx + (z - from.z) * dz) / length, 0, 1);
    const gap = Math.hypot(from.x + dx * k - x, from.z + dz * k - z);
    return hull ? gap < radius * Math.SQRT2 && crossesHull(thing, from, to) : gap < radius * 0.8;
  });
};

export const findFoe = (seeker, units, reach, obstacles = []) => {
  let foe = null;
  let nearest = reach;
  for (const unit of units) {
    if (!isFoe(seeker.side, unit)) continue;
    const distance = unit.position.distanceTo(seeker.position) * (unit.convoy ? 1.25 : 1) * (0.7 + Math.random() * 0.6);
    if (distance >= nearest || isBlocked(seeker.position, unit.position, obstacles)) continue;
    nearest = distance;
    foe = unit;
  }
  return foe;
};

export const angleTo = (unit, heading) => {
  const difference = heading - unit.heading;
  return Math.atan2(Math.sin(difference), Math.cos(difference));
};

export const turnTo = (unit, heading, rate) => {
  unit.heading += angleTo(unit, heading) * Math.min(1, rate);
};
