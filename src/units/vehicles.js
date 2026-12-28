import { Color, InstancedMesh, MathUtils, Matrix4, Quaternion, Vector3 } from 'three';
import { blastDamage } from '../combat/blast.js';
import { tactics } from '../config/tactics.js';
import { vehicles as kinds, wreck } from '../config/vehicles.js';
import { emit } from '../core/events.js';
import { groupBy } from '../core/group.js';
import { quality } from '../core/profile.js';
import { say } from '../core/radio.js';
import { signal } from '../render/thermal.js';
import { addLod, isVisible, showInstances } from '../render/visibility.js';
import { createModelMaterial } from '../world/library.js';
import { grounded, heightAt, isWater, normalAt } from '../world/terrain.js';
import { hide } from './arrivals.js';
import { drift, float, isOpenSea, isShallow, isSunk, openCourse, sink } from './boats.js';
import { moor, sail } from './ferry.js';
import { keepAshore, skirt } from './movement.js';
import { between, findFoe, flatDistance, hullGap, isAwake, isBlocked, isFoe, turnTo } from './targets.js';
import { createTracks } from './tracks.js';

const paint = createModelMaterial({ MOVING: '' });
const up = new Vector3(0, 1, 0);
const one = new Vector3(1, 1, 1);
const path = new Vector3();
const turn = new Quaternion();
const matrix = new Matrix4();
const intact = new Color(1, 1, 1);
const color = new Color();

const stand = vehicle => {
  vehicle.position.y = heightAt(vehicle.position.x, vehicle.position.z);
  vehicle.quaternion.setFromUnitVectors(up, normalAt(vehicle.position.x, vehicle.position.z)).multiply(turn.setFromAxisAngle(up, vehicle.heading));
};

const settle = vehicle => vehicle.afloat ? float(vehicle) : stand(vehicle);

const commission = ({ kind, offset, when, road, troops, ...spec }, { x, z, heading = 0 }, along, library) => {
  const vehicle = {
    ...kinds[kind], kind, vehicle: true, convoy: offset !== undefined, offset, along, lane: tactics.convoy.lane, road, troops,
    size: library[kinds[kind].model].near.boundingBox.getSize(new Vector3()), strength: kinds[kind].health,
    squad: { awake: !when, when }, goal: new Vector3(), reposition: 0,
    position: grounded(x, z), base: new Vector3(x, 0, z), quaternion: new Quaternion(), heading,
    pace: 0, wait: Math.random(), left: 0, decide: 0, foe: null, alive: true, deadFor: 0, blink: Math.random(), smoke: 0,
    ...spec.voyage && moor(spec),
  };
  settle(vehicle);
  if (troops) hide(troops, vehicle);
  return vehicle;
};

export const createVehicles = (scene, library, mission, field) => {
  const { physics, effects, units, route, roads, objective } = field;
  const list = mission.vehicles.map(spec => {
    const [x, z] = spec.at ?? [];
    const road = spec.at ? !kinds[spec.kind].arms && roads[spec.road] : route;
    if (!road) return commission(spec, { x, z, heading: spec.turn }, 0, library);
    const along = spec.at ? road.nearest({ x, z }).along : mission.escort.from + spec.offset;
    return commission(spec, road.at(along, tactics.convoy.lane), along, library);
  });
  const fleets = [...groupBy(list, vehicle => vehicle.model)].map(([model, members]) => {
    const { near, far, detail } = library[model];
    const mesh = new InstancedMesh(far, paint, members.length);
    mesh.setColorAt(0, intact);
    mesh.frustumCulled = false;
    scene.add(mesh);
    addLod(mesh, near, far, detail);
    return { mesh, members };
  });
  const tracks = quality.detail && createTracks(scene, field);

  const follow = (vehicle, road, pace, wrecked, dt) => {
    vehicle.pace = MathUtils.damp(vehicle.pace, pace, 2, dt);
    vehicle.lane = MathUtils.damp(vehicle.lane, wrecked ? tactics.convoy.detour : tactics.convoy.lane, Math.abs(vehicle.pace) * 0.25, dt);
    vehicle.along += vehicle.pace * dt;
    const { x, z, heading } = road.at(vehicle.along, vehicle.lane);
    vehicle.position.set(x, 0, z);
    turnTo(vehicle, heading, dt * 4);
  };

  const inTheWay = (vehicle, road, direction) => {
    const ahead = road.at(vehicle.along + direction * tactics.convoy.lookAhead);
    return list.filter(other => other !== vehicle && !other.escaped && flatDistance(other.position, ahead) < tactics.convoy.wreckGap);
  };

  const driveConvoy = (vehicle, dt) => {
    const gap = objective.anchor + vehicle.offset - (objective.contact ? tactics.backOff : 0) - vehicle.along;
    const wrecked = inTheWay(vehicle, route, Math.sign(gap)).some(other => !other.alive || !other.convoy && !other.arms);
    follow(vehicle, route, MathUtils.clamp(gap * 0.6, ...tactics.convoy.speed), wrecked, dt);
  };

  const isDelivered = ({ position, side, along }, road) => Math.min(road.length - along, flatDistance(position, objective.center)) < tactics.arrival.objective
    || units.some(unit => !unit.vehicle && isFoe(side, unit) && flatDistance(unit.position, position) < tactics.arrival.foe);

  const isBroken = ahead => field.obstacles.some(span => span.deck && !span.alive && flatDistance(span, ahead) < tactics.convoy.wreckGap);

  const retire = vehicle => { vehicle.squad = { awake: false, order: 'scattered' }; };

  const haul = (vehicle, dt) => {
    const road = roads[vehicle.road];
    const barriers = inTheWay(vehicle, road, 1);
    const leads = other => other.alive && other.road === vehicle.road && other.along > vehicle.along;
    const isStuck = isBroken(road.at(vehicle.along + tactics.convoy.lookAhead)) || barriers.some(other => !other.alive && other.deadFor < tactics.convoy.clearing);
    const isParked = other => other.alive && other.side === vehicle.side && !other.arms && !other.troops && !leads(other);
    const unloads = Boolean(vehicle.troops) && (isStuck || barriers.some(isParked) || isDelivered(vehicle, road));
    follow(vehicle, road, isStuck || unloads || barriers.some(leads) ? 0 : vehicle.speed, barriers.some(other => !leads(other)), dt);
    if (unloads && vehicle.pace < 0.5) {
      vehicle.troops.awake = true;
      Object.assign(vehicle, { troops: null, road: null });
      retire(vehicle);
    }
    if (vehicle.along < road.length) return;
    vehicle.escaped = true;
    retire(vehicle);
  };

  const choosePosition = (vehicle, { standoff, bearing: spread, reposition }) => {
    vehicle.reposition = between(reposition);
    for (let tries = 0; tries < 8; tries++) {
      const bearing = Math.atan2(vehicle.position.x - vehicle.foe.position.x, vehicle.position.z - vehicle.foe.position.z) + (Math.random() - 0.5) * spread * (1 + tries * 0.3);
      vehicle.goal.set(Math.sin(bearing), 0, Math.cos(bearing)).multiplyScalar(vehicle.arms.range * standoff).add(vehicle.foe.position);
      if (vehicle.afloat ? isOpenSea(vehicle.goal) : !isWater(vehicle.goal.x, vehicle.goal.z) && !isBlocked(vehicle.position, vehicle.goal, field.obstacles)) return;
    }
    vehicle.goal.copy(vehicle.position);
  };

  const destination = ({ road: name, foe, arms, goal, position }) => {
    const road = roads[name];
    const along = road ? road.nearest(position).along + tactics.roadAhead : Infinity;
    return along < road?.length && flatDistance(position, foe.position) > arms.range ? road.at(along) : goal;
  };

  const drive = (vehicle, course, { clearance }, dt) => {
    const { x: fromX, z: fromZ } = vehicle.position;
    if (vehicle.pace > 0.3) turnTo(vehicle, course, dt * vehicle.pace * 0.22);
    vehicle.position.x += Math.sin(vehicle.heading) * vehicle.pace * dt;
    vehicle.position.z += Math.cos(vehicle.heading) * vehicle.pace * dt;
    for (const obstacle of field.obstacles) if (obstacle.solid || !obstacle.alive) skirt(vehicle.position, obstacle, obstacle.radius + clearance, vehicle.heading, vehicle.pace * dt);
    for (const other of list) if (other.alive && !other.arms) skirt(vehicle.position, other.position, other.size.z / 2 + clearance, vehicle.heading, vehicle.pace * dt);
    keepAshore(vehicle.position, fromX, fromZ);
  };

  const cruise = (boat, course, { helm }, dt) => {
    const { x, z } = boat.position;
    turnTo(boat, openCourse(boat, course, list), dt * helm);
    boat.position.x += Math.sin(boat.heading) * boat.pace * dt;
    boat.position.z += Math.cos(boat.heading) * boat.pace * dt;
    drift(boat, list);
    if (isShallow(boat.position)) Object.assign(boat.position, { x, z });
  };

  const hunt = (vehicle, dt) => {
    const rules = vehicle.afloat ? tactics.boat : tactics.technical;
    vehicle.decide -= dt;
    vehicle.reposition -= dt;
    if (vehicle.decide <= 0 || !vehicle.foe?.alive) {
      vehicle.decide = 1;
      vehicle.foe = findFoe(vehicle, units, Infinity);
    }
    if (!vehicle.foe) return;
    const beaten = vehicle.health < vehicle.strength * rules.retreat;
    if (beaten) vehicle.goal.copy(vehicle.base);
    else if (vehicle.reposition <= 0) choosePosition(vehicle, rules);
    path.subVectors(destination(vehicle), vehicle.position).setY(0);
    const arrived = path.length() < rules.arrival;
    if (arrived && beaten) {
      retire(vehicle);
      return;
    }
    if (arrived && vehicle.afloat) vehicle.reposition = 0;
    vehicle.pace = MathUtils.damp(vehicle.pace, arrived ? rules.idle : vehicle.speed, 1.5, dt);
    (vehicle.afloat ? cruise : drive)(vehicle, Math.atan2(path.x, path.z), rules, dt);
    if (vehicle.position.distanceTo(vehicle.foe.position) < vehicle.arms.range && !isBlocked(vehicle.position, vehicle.foe.position, field.obstacles)) field.fire(vehicle, vehicle.foe, vehicle.arms, dt);
  };

  const alert = vehicle => {
    const { when } = vehicle.squad;
    if (isAwake(vehicle) || !when || !field.isDue(when)) return;
    vehicle.squad.awake = true;
    if (vehicle.alarm) say(vehicle.alarm);
  };

  const blink = (vehicle, dt) => {
    vehicle.blink += dt;
    if (!vehicle.strobe || vehicle.blink < vehicle.strobe) return;
    vehicle.blink = 0;
    effects.strobe(vehicle.position, vehicle.lamp ?? vehicle.size.y + 0.6, 0.8);
  };

  const trail = (boat, dt) => {
    boat.smoke -= dt;
    if (boat.smoke > 0 || boat.pace < 2 || !isVisible(boat.position, 12)) return;
    boat.smoke = boat.size.x * 0.8 / boat.pace;
    path.set(Math.sin(boat.heading), 0, Math.cos(boat.heading)).multiplyScalar(-boat.size.z * 0.45).add(boat.position);
    effects.wake(path, boat.size.x);
  };

  const smoulder = (vehicle, dt) => {
    vehicle.smoke -= dt;
    if (vehicle.smoke > 0 || !isVisible(vehicle.position, 12)) return;
    vehicle.smoke = 0.12;
    effects.burn(path.copy(vehicle.position).setY(vehicle.position.y + (vehicle.lamp ?? 0)));
  };

  const burn = (vehicle, dt) => {
    vehicle.deadFor += dt;
    if (vehicle.deadFor < wreck.burning && !isSunk(vehicle)) smoulder(vehicle, dt);
  };

  const hurt = (vehicle, damage) => {
    if (!vehicle.alive) return false;
    vehicle.health -= damage;
    vehicle.squad.awake ||= Boolean(vehicle.squad.when);
    if (vehicle.health > 0) return false;
    vehicle.alive = false;
    if (!vehicle.afloat) physics.toss(vehicle, vehicle.size);
    emit('destroyed', { at: vehicle.position });
    return true;
  };

  return {
    list,
    hurt,
    blast(origin, charge) {
      return list.filter(vehicle => {
        const gap = hullGap(vehicle, origin);
        return gap < charge.blast && hurt(vehicle, blastDamage(gap, charge));
      });
    },
    update(dt) {
      for (const vehicle of list) {
        if (!vehicle.alive) {
          burn(vehicle, dt);
          if (vehicle.afloat) sink(vehicle, dt);
          continue;
        }
        alert(vehicle);
        if (vehicle.convoy) driveConvoy(vehicle, dt);
        else if (vehicle.path) sail(vehicle, field, dt);
        else if (isAwake(vehicle) && (vehicle.arms || roads[vehicle.road])) (vehicle.arms ? hunt : haul)(vehicle, dt);
        settle(vehicle);
        blink(vehicle, dt);
        if (vehicle.afloat) (vehicle.health < vehicle.strength / 2 ? smoulder : trail)(vehicle, dt);
      }
      if (tracks) tracks.update(list);
    },
    draw() {
      for (const { mesh, members } of fleets) {
        let count = 0;
        for (const vehicle of members) {
          if (isSunk(vehicle) || !isVisible(vehicle.position, vehicle.size.z)) continue;
          mesh.setMatrixAt(count, matrix.compose(vehicle.position, vehicle.quaternion, one));
          mesh.setColorAt(count, vehicle.alive ? intact : signal(1 + wreck.glow * Math.exp(-vehicle.deadFor / wreck.cooling), wreck.albedo, color));
          count += 1;
        }
        showInstances(mesh, count);
      }
    },
  };
};
