import { Vector3 } from 'three';

export const between = ([low, high]) => low + Math.random() * (high - low);

export const spot = radius => {
  const angle = Math.random() * Math.PI * 2;
  const distance = Math.sqrt(Math.random()) * radius;
  return new Vector3(Math.cos(angle) * distance, 0, Math.sin(angle) * distance);
};

export const flatDistance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export const isAwake = unit => unit.squad?.awake !== false;

export const isFoe = (side, unit) => unit.alive && !unit.down && unit.side !== side && unit.side !== 'neutral' && isAwake(unit);

export const findFoe = (seeker, units, reach) => {
  let foe = null;
  let nearest = reach;
  for (const unit of units) {
    if (!isFoe(seeker.side, unit)) continue;
    const distance = unit.position.distanceTo(seeker.position) * (unit.convoy ? 1.25 : 1) * (0.7 + Math.random() * 0.6);
    if (distance >= nearest) continue;
    nearest = distance;
    foe = unit;
  }
  return foe;
};

export const turnTo = (unit, heading, rate) => {
  const difference = heading - unit.heading;
  unit.heading += Math.atan2(Math.sin(difference), Math.cos(difference)) * Math.min(1, rate);
};
