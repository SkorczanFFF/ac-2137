import { MathUtils, Vector3 } from 'three';
import { tactics } from '../config/tactics.js';
import { intoHull, outOfHull } from '../world/hull.js';
import { floodAt, grounded, heightAt, isWater, levelAt } from '../world/terrain.js';
import { alight } from './arrivals.js';
import { float } from './boats.js';
import { flatDistance, turnTo } from './targets.js';
import { isWaiting } from './upstairs.js';

const { reach, berth, arrival, brake, ease, helm, lane, swing, each, watch, sight, keel, landing, rows } = tactics.lifeboat;
const { clamp, damp, lerp } = MathUtils;
const seat = new Vector3();

const wallOf = (house, { x, z, heading }) => {
  const { hull } = house;
  const [across, along] = intoHull(house, { x, z });
  const wall = outOfHull(house, [clamp(across, -hull.x, hull.x), clamp(along, -hull.z, hull.z)]);
  return (wall.x - x) * Math.cos(heading) - (wall.z - z) * Math.sin(heading);
};

const stopAt = (house, way) => {
  const { along, gap } = way.nearest(house);
  if (gap > house.radius * Math.SQRT2 + reach) return null;
  const aside = wallOf(house, way.at(along));
  return Math.abs(aside) < reach ? { house, along, aside: Math.sign(aside) * Math.max(Math.abs(aside) - berth, 0) } : null;
};

const stopOf = (boat, house) => {
  boat.stops ??= new Map();
  if (!boat.stops.has(house)) boat.stops.set(house, stopAt(house, boat.way));
  return boat.stops.get(house);
};

// Those on a roof or in a boat can still get home as long as nothing closes the line between them, a boat and its landing for good.
export const isServed = ({ house }, { list, closures }) => {
  const isOpen = (boat, from) => !closures.isClosed(boat, boat.way, Math.min(boat.along, from), boat.way.length);
  if (house.seats) return isOpen(house, house.along);
  return list.some(boat => boat.alive && boat.seats && stopOf(boat, house) && isOpen(boat, stopOf(boat, house).along));
};

const waterAhead = ({ way, along, draft }, side) => {
  for (let shift = 0; shift < sight; shift += keel.step) {
    const place = along + side * shift;
    if (place < 0 || place > way.length) return Infinity;
    const { x, z } = way.at(place);
    if (levelAt(x, z) - heightAt(x, z) < draft + keel.spare) return shift;
  }
  return Infinity;
};

const shoreOf = ({ way }, haven) => {
  const quay = way.at(way.length);
  const gap = flatDistance(quay, haven);
  for (let shift = 0; shift < gap; shift += 1) {
    const [x, z] = ['x', 'z'].map(axis => lerp(quay[axis], haven[axis], shift / gap));
    if (!isWater(x, z) && floodAt(x, z) <= 0) return grounded(x, z);
  }
  return haven;
};

const plan = (boat, units) => {
  const others = units.filter(({ seats, alive }) => seats && alive);
  const riders = units.filter(({ alive, house }) => alive && house === boat);
  const isTaken = house => others.some(other => other !== boat && other.target?.house === house);
  const houses = [...new Set(units.filter(isWaiting).map(({ house }) => house))].filter(house => !isTaken(house));
  const isUnloading = riders.length > 0 && Boolean(boat.target) && !boat.target.house && Math.abs(boat.target.along - boat.along) < arrival;
  const stops = riders.length < boat.seats && !isUnloading ? houses.flatMap(house => stopOf(boat, house) ?? []) : [];
  const gap = ({ along }) => Math.abs(along - boat.along);
  const place = others.filter(({ way }) => way === boat.way).indexOf(boat);
  const home = { along: boat.way.length - place * (boat.size.z + berth), aside: 0 };
  return { riders, target: stops.toSorted((a, b) => gap(a) - gap(b))[0] ?? (riders.length ? home : null) };
};

const land = (boat, person, field) => {
  alight(person, shoreOf(boat, field.haven), landing, field);
  const home = person.position.clone();
  Object.assign(person, { perch: null, home, panic: 0, freed: true, called: Boolean(person.boards), post: person.post && { position: home, cover: null } });
  if (person.squad) person.squad.home = home;
};

const trade = (boat, { house }, field) => {
  const person = field.units.find(unit => house ? isWaiting(unit) && unit.house === house : unit.alive && unit.house === boat);
  if (!person) return;
  if (house) Object.assign(person, { house: boat, loft: null });
  else land(boat, person, field);
};

const sitDown = (person, i, { position, quaternion, heading }) => {
  const { x, y, front, gap } = rows;
  person.position.copy(seat.set(i % 2 ? x : -x, y, front - Math.floor(i / 2) * gap).applyQuaternion(quaternion)).add(position);
  Object.assign(person, { heading, crouch: 1, prone: 0, pace: 0 });
};

const steer = (boat, { target, closures }, dt) => {
  const { way, along: from, aside: before = 0 } = boat;
  const gap = target ? target.along - from : 0;
  const ahead = Math.sign(gap) || 1;
  const isThere = Math.abs(gap) < arrival;
  const room = isThere ? 0 : Math.min(Math.abs(gap), waterAhead(boat, ahead) - boat.size.z / 2, closures.roomAhead(boat, way, from, ahead) - boat.size.z / 2 - berth);
  boat.pace = damp(boat.pace, Math.min(boat.speed, Math.sqrt(2 * brake * Math.max(room, 0))), ease, dt);
  boat.along = clamp(from + ahead * boat.pace * dt, 0, way.length);
  boat.aside = damp(before, target?.house && Math.abs(gap) < swing ? target.aside : ahead * lane, ease / 2, dt * Math.min(boat.pace, 1) + (isThere && target ? dt : 0));
  const { x, z, heading } = way.at(boat.along, boat.aside);
  boat.position.set(x, 0, z);
  if (boat.pace > 0.2) turnTo(boat, heading + Math.atan2(boat.aside - before, boat.along - from), dt * helm);
  float(boat);
  return isThere && boat.pace < 0.5;
};

export const fetch = (boat, field, dt) => {
  boat.look = (boat.look ?? 0) - dt;
  if (boat.look <= 0) Object.assign(boat, plan(boat, field.units), { look: watch });
  const { target, riders } = boat;
  boat.sailed = !target;
  const isThere = steer(boat, { target, closures: field.closures }, dt);
  riders.forEach((person, i) => sitDown(person, i, boat));
  boat.wait -= dt;
  if (!target || !isThere || boat.wait > 0) return;
  Object.assign(boat, { wait: each, look: 0 });
  trade(boat, target, field);
};
