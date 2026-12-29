import { Quaternion, Vector3 } from 'three';
import { tactics } from '../config/tactics.js';
import { wreck } from '../config/vehicles.js';
import { outOfHull, roundsOf } from '../world/hull.js';
import { heightAt, isBroken, isFlooded, isIce, isOnSpan, landAt, levelAt, seaDepth } from '../world/terrain.js';
import { hullGap } from './targets.js';

const { offing, shallows, lookAhead, detours, berth, trim, watch } = tactics.boat;
const up = new Vector3(0, 1, 0);
const across = new Vector3(1, 0, 0);
const along = new Vector3(0, 0, 1);
const iceSight = 100;
const iceStep = 4;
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
  const { x, z } = boat.position;
  boat.position.y = Math.max(levelAt(x, z) - boat.draft, boat.seats ? heightAt(x, z) : -Infinity);
  boat.quaternion.setFromAxisAngle(up, boat.heading).multiply(tilt.setFromAxisAngle(across, -trim * boat.pace / boat.speed));
};

const shapeOf = ({ position: { x, z }, heading, size }) => ({ x, z, turn: heading, hull: { x: size.x / 2, z: size.z / 2 } });

export const pointsOf = boat => {
  const shape = shapeOf(boat);
  return [-1, -0.33, 0.33, 1].flatMap(end => [-1, 0, 1].map(side => outOfHull(shape, [side * shape.hull.x, end * shape.hull.z])))
    .map(({ x, z }) => new Vector3(x, boat.position.y, z));
};

const isUnderWay = ({ alive, path, way, sailed }) => alive && Boolean(path ?? way) && !sailed;

export const sink = (boat, dt) => {
  const { delay, speed, lean } = wreck.sinking;
  if (boat.deadFor < delay || isSunk(boat) || boat.position.y < landAt(boat.position.x, boat.position.z)) return;
  boat.position.y -= speed * dt;
  boat.quaternion.multiply(tilt.setFromAxisAngle(along, lean * speed / boat.size.y * dt));
};

export const isSunk = ({ afloat, drowned, position, size }) => (afloat || drowned) && position.y < levelAt(position.x, position.z) - size.y;

export const drift = (boat, others) => {
  for (const other of others) {
    if (other === boat || !other.afloat || isSunk(other)) continue;
    const gap = hullGap(other, boat.position);
    if (gap >= boat.size.x) continue;
    probe.subVectors(boat.position, other.position).setY(0).setLength(boat.size.x - gap);
    boat.position.add(probe);
  }
};

const iceAhead = ({ afloat, cuts }, path, from, way) => {
  if (cuts) return Infinity;
  const stops = afloat ? isIce : isBroken;
  for (let shift = 0; shift < iceSight; shift += iceStep) {
    const along = from + shift * way;
    if (along < 0 || along > path.length) return Infinity;
    const { x, z } = path.at(along);
    if (stops(x, z)) return shift;
  }
  return Infinity;
};

export const createClosures = ({ obstacles, spans, ice }, vehicles) => {
  const places = new Map();
  let closures = [];
  let left = 0;

  const collect = () => [
    ...spans.filter(({ alive, isShut }) => alive && isShut).map(span => ({ source: span, rounds: roundsOf(span) })),
    ...spans.filter(({ alive, isUp }) => alive && !isUp).map(span => ({ source: span, afloat: true, isLasting: span.isJammed, rounds: roundsOf(span) })),
    ...obstacles.filter(({ heap }) => heap).map(heap => ({ source: heap, afloat: true, isLasting: true, rounds: [heap] })),
    ...vehicles.filter(ship => ship.afloat && !ship.arms && !isSunk(ship)).map(ship => ({ source: ship, afloat: true, isLasting: !isUnderWay(ship), isShip: true, rounds: roundsOf(shapeOf(ship)) })),
  ].flatMap(({ rounds, ...closure }) => rounds.map(({ x, z, radius }) => ({ ...closure, x, z, radius })));

  const puddles = ({ samples, length }) => samples.flatMap(({ x, z }, i) => isFlooded({ x, z }) ? [{ source: { x, z, turn: 0, hull: { x: 0, z: 0 } }, isLasting: true, radius: 0, gap: 0, along: i / (samples.length - 1) * length }] : []);

  const ahead = (vehicle, path, from, way) => {
    if (!places.has(path)) places.set(path, [...closures.map(closure => ({ ...closure, ...path.nearest(closure) })), ...puddles(path)]);
    return places.get(path).flatMap(({ source, afloat = false, isLasting, isShip, radius, along, gap }) => {
      const reach = radius + vehicle.size.x / 2;
      const distance = (along - from) * way;
      if (source === vehicle || source.seats && vehicle.seats || afloat !== Boolean(vehicle.afloat) || gap >= reach || distance <= 0 || !afloat && isOnSpan(source, vehicle.position) || vehicle.arms && isShip && !isLasting) return [];
      return [{ isLasting, room: distance - Math.sqrt(reach ** 2 - gap ** 2) }];
    });
  };

  return {
    roomAhead: (vehicle, path, from, way = 1) => Math.min(ice ? iceAhead(vehicle, path, from, way) : Infinity, ...ahead(vehicle, path, from, way).map(({ room }) => room)),
    isClosed: (vehicle, path, from, to = Infinity) => ahead(vehicle, path, from, 1).some(({ isLasting, room }) => isLasting && from + room < to),
    update(dt) {
      left -= dt;
      if (left > 0) return;
      left = watch;
      closures = collect();
      places.clear();
    },
  };
};
