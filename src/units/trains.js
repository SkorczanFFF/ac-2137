import { MathUtils, Quaternion, Vector3 } from 'three';
import { buildings, rubble } from '../config/destruction.js';
import { trains as rules } from '../config/vehicles.js';
import { hullOf } from '../world/hull.js';
import { createPath } from '../world/paths.js';
import { heightAt } from '../world/terrain.js';
import { hide } from './arrivals.js';
import { load, moor } from './ferry.js';

const up = new Vector3(0, 1, 0);
const across = new Vector3(1, 0, 0);
const along = new Vector3(0, 0, 1);
const tilt = new Quaternion();

const createCar = (model, { side }, library) => {
  const { near: { boundingBox: box } } = library[model];
  const { health, charge, walls } = buildings[model];
  return {
    model, side, vehicle: true, health, charge, walls, size: box.getSize(new Vector3()), squad: { awake: false },
    position: new Vector3(), quaternion: new Quaternion(), heading: 0, alive: true, deadFor: 0, blink: Math.random(), smoke: 0,
    block: { model, box, scale: 1, charge, solid: true, alive: true, long: true, ...hullOf(box) },
  };
};

const couple = train => {
  train.length = -rules.gap;
  for (const car of train.cars) {
    train.length += rules.gap + car.size.z;
    Object.assign(car, { train, behind: train.length - car.size.z / 2 });
  }
  return train;
};

const settle = ({ cars, path, front, pace }) => {
  for (const car of cars) {
    const reach = car.size.z * rules.bogie;
    const [rear, lead] = [-reach, reach].map(offset => path.at(front - car.behind + offset));
    const [low, high] = [rear, lead].map(({ x, z }) => heightAt(x, z));
    const [x, z] = [(rear.x + lead.x) / 2, (rear.z + lead.z) / 2];
    car.heading = Math.atan2(lead.x - rear.x, lead.z - rear.z);
    const fallen = Math.min(car.deadFor / rubble.fall, 1) ** 2;
    car.position.set(x, (low + high) / 2 - car.size.y * (1 - car.walls) * fallen, z);
    car.quaternion.setFromAxisAngle(up, car.heading)
      .multiply(tilt.setFromAxisAngle(across, Math.atan2(low - high, reach * 2)))
      .multiply(tilt.setFromAxisAngle(along, rubble.tip * fallen));
    Object.assign(car.block, { x, z, turn: car.heading, alive: car.alive, fallen: !car.alive, isRolling: pace > 0 });
  }
};

export const hasStopped = ({ pace, when, isLoose }) => !pace && (!when || isLoose);

export const haltOf = (train, { at: [x, z], radius }) => {
  if (!hasStopped(train)) return null;
  const { path, front, length } = train;
  const { along: place } = path.nearest({ x, z });
  if (front < place - radius) return 'before';
  return front - length > place + radius ? 'past' : 'at';
};

const seat = (trains, { ride: { train, wagon }, squad, members }) => {
  const house = trains.find(({ id }) => id === train).cars[wagon];
  if (squad) hide(squad, house);
  else members.forEach(member => Object.assign(member, { sheltered: true, house }));
};

const turnRound = ({ samples }) => createPath(samples.map(({ x, z }) => [x, z]).reverse());

const wayOf = (track, { at, stop = Infinity, to, voyage }) => {
  const { length } = track;
  if (to < at) return { path: turnRound(track), front: length - at, stop, end: length - to };
  return { path: track, front: at, stop, end: voyage?.to ?? to ?? length };
};

export const createTrains = (library, { trains = [], riders }, field) => {
  const { rails, isDue } = field;
  const list = trains.map(({ id, side, rail, speed, when = { time: 0 }, brakes, wagons, voyage, ...spec }) => {
    const train = { id, side, ...wayOf(rails[rail], { ...spec, voyage }), speed, when, brakes, pace: 0, cars: ['locomotive', ...wagons].map(model => createCar(model, { side }, library)) };
    Object.assign(train.cars[0], { strobe: side === 'friendly' && rules.strobe, strength: train.cars[0].health, ...voyage && moor({ voyage }) });
    return couple(train);
  });
  const sections = [...list];
  list.forEach(settle);
  riders.forEach(rider => seat(list, rider));

  const roomAhead = train => {
    const tails = sections.filter(other => other !== train && other.path === train.path && other.front > train.front).map(({ front, length }) => front - length - rules.margin);
    return Math.max(Math.min(train.stop, ...tails) - train.front, 0);
  };

  const roll = (train, dt) => {
    const target = train.isLoose ? 0 : Math.min(train.speed, Math.sqrt(2 * rules.brake * roomAhead(train)));
    train.pace = MathUtils.clamp(target, train.pace - rules.emergency * dt, train.pace + rules.drive * dt);
    train.front += train.pace * dt;
    if (train.stop < Infinity || train.front < train.end) return;
    Object.assign(train, { escaped: true, stop: train.front, pace: 0 });
    train.cars[0].sailed = true;
  };

  const isHeld = ({ when, isLoose, cars: [lead] }) => {
    if (lead.gangway) load(lead, field);
    return !isLoose && Boolean(when || lead.boarding);
  };

  const depart = train => {
    if (isDue(train.when)) train.when = null;
  };

  return {
    list,
    cars: list.flatMap(({ cars }) => cars),
    leads: () => sections.filter(({ pace }) => pace > 1).map(({ cars: [lead] }) => lead),
    isComing: points => sections.some(({ path, front, length, pace }) => pace > 0 && points.some(point => {
      const { along, gap } = path.nearest(point);
      return gap < rules.crossing && along > front - length - rules.margin && along < front + pace * rules.warning;
    })),
    uncouple(car) {
      const { train } = car;
      const place = train.cars.indexOf(car);
      if (!place || train.brakes) train.isLoose = true;
      if (train.isLoose) return;
      sections.push(couple({ ...train, cars: train.cars.splice(place), front: train.front - car.behind + car.size.z / 2, isLoose: true }));
      couple(train);
    },
    update(dt) {
      for (const train of sections) {
        // The frames drawn while loading last no time: a train released in one would count as stopped.
        if (dt && train.when && !train.isLoose) depart(train);
        if (!isHeld(train)) roll(train, dt);
        settle(train);
      }
      for (const { side, when, pace, cars: [lead] } of list) lead.squad.awake = side === 'hostile' ? pace > 0 : !when;
    },
  };
};
