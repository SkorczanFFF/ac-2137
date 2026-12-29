import { Quaternion, Vector3 } from 'three';
import { ice as rules } from '../config/ice.js';
import { emit } from '../core/events.js';
import { isAfloat, isIce } from '../world/terrain.js';
import { flatDistance, isAwake } from './targets.js';

const beat = 0.5;
const across = new Vector3(1, 0, 0);
const tilt = new Quaternion();

const waits = vehicle => !isAwake(vehicle) && Boolean(vehicle.squad.when);

const founder = (vehicle, dt) => {
  const { speed, lean } = rules.sinking;
  if (vehicle.position.y < -vehicle.size.y - 1) return;
  vehicle.position.y -= speed * dt;
  vehicle.quaternion.multiply(tilt.setFromAxisAngle(across, vehicle.tips * lean * speed / vehicle.size.y * dt));
};

const standBack = ({ position }, units) => {
  for (const unit of units) {
    if (unit.vehicle || !unit.alive || unit.sheltered || flatDistance(unit.position, position) > rules.strain) continue;
    unit.cover = null;
    unit.goal.subVectors(unit.position, position).setY(0).setLength(rules.strain + 2).add(position);
  }
};

const strain = (vehicle, { ice, thaw, units }, dt) => {
  const { position, size } = vehicle;
  if (!vehicle.halt || flatDistance(vehicle.halt, position) > rules.still) Object.assign(vehicle, { halt: position.clone(), stood: 0, beats: 0 });
  vehicle.stood += dt;
  const share = vehicle.stood / ice.holdsAt(position.x, position.z);
  const beats = Math.floor(vehicle.stood / beat);
  if (share < rules.warns || beats === vehicle.beats) return;
  if (!vehicle.beats || share >= 1) emit('cracked', { at: position });
  vehicle.beats = beats;
  standBack(vehicle, units);
  if (share < 1) ice.strain(position, rules.strain, share);
  else thaw.open(position, size.z / 2 + 1);
};

export const tread = (vehicle, field, dt) => {
  if (vehicle.escaped || field.physics.moves(vehicle)) return false;
  if (vehicle.drowned) founder(vehicle, dt);
  if (vehicle.drowned) return false;
  if (!waits(vehicle) && isIce(vehicle.position.x, vehicle.position.z)) strain(vehicle, field, dt);
  if (!isAfloat(vehicle.position)) return false;
  const { alive } = vehicle;
  Object.assign(vehicle, { drowned: true, tips: Math.random() < 0.5 ? 1 : -1, whole: alive, alive: false, deadFor: alive ? Infinity : vehicle.deadFor });
  if (alive) field.effects.wake(vehicle.position, vehicle.size.z);
  return alive;
};
