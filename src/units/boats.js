import { MathUtils, Quaternion, Vector3 } from 'three';
import { tactics } from '../config/tactics.js';
import { wreck } from '../config/vehicles.js';
import { seaDepth } from '../world/terrain.js';
import { hullGap } from './targets.js';

const { offing, shallows, lookAhead, detours, berth, trim } = tactics.boat;
const up = new Vector3(0, 1, 0);
const across = new Vector3(1, 0, 0);
const along = new Vector3(0, 0, 1);
const probe = new Vector3();
const tilt = new Quaternion();

export const isOpenSea = ({ x, z }) => seaDepth(x, z) > offing;
export const isShallow = ({ x, z }) => seaDepth(x, z) < shallows;

const isClear = (boat, course, others) => [0.4, 1].every(share => {
  probe.set(Math.sin(course), 0, Math.cos(course)).multiplyScalar(lookAhead * share).add(boat.position);
  return isOpenSea(probe) && others.every(other => other === boat || !other.afloat || hullGap(other, probe) > berth);
});

export const openCourse = (boat, course, others) => course + (detours.find(turn => isClear(boat, course + turn, others)) ?? Math.PI);

export const float = boat => {
  boat.position.y = -boat.draft;
  boat.quaternion.setFromAxisAngle(up, boat.heading).multiply(tilt.setFromAxisAngle(across, -trim * boat.pace / boat.speed));
};

export const sink = (boat, dt) => {
  const { delay, speed, lean } = wreck.sinking;
  if (boat.deadFor < delay || isSunk(boat)) return;
  boat.position.y -= speed * dt;
  boat.quaternion.multiply(tilt.setFromAxisAngle(along, lean * speed / boat.size.y * dt));
};

export const isSunk = boat => boat.afloat && boat.position.y < -boat.size.y;

export const drift = (boat, others) => {
  for (const other of others) {
    if (other === boat || !other.afloat || isSunk(other)) continue;
    const gap = hullGap(other, boat.position);
    if (gap >= boat.size.x) continue;
    probe.subVectors(boat.position, other.position).setY(0).setLength(boat.size.x - gap);
    boat.position.add(probe);
  }
};
