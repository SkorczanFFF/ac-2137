import { Color, InstancedMesh, MathUtils, Matrix4, Quaternion, Vector3 } from 'three';
import { vehicles as kinds, wreck } from '../config/vehicles.js';
import { say } from '../core/radio.js';
import { addLod, isVisible, showInstances } from '../render/visibility.js';
import { modelMaterial } from '../world/library.js';
import { heightAt, normalAt, roadX } from '../world/terrain.js';
import { findFoe, isAwake, turnTo } from './targets.js';

const up = new Vector3(0, 1, 0);
const one = new Vector3(1, 1, 1);
const path = new Vector3();
const turn = new Quaternion();
const matrix = new Matrix4();
const color = new Color();

const settle = vehicle => {
  vehicle.position.y = heightAt(vehicle.position.x, vehicle.position.z);
  vehicle.quaternion.setFromUnitVectors(up, normalAt(vehicle.position.x, vehicle.position.z)).multiply(turn.setFromAxisAngle(up, vehicle.heading));
};

const cruiseLane = 0.6;
const standoff = 0.62;

const commission = ({ kind, convoy = false, offset = 0, at }, start) => {
  const vehicle = {
    ...kinds[kind], kind, vehicle: true, convoy, offset, along: start.z, lane: cruiseLane,
    squad: { awake: at === undefined, at }, goal: new Vector3(), reposition: 0,
    position: start, quaternion: new Quaternion(), heading: 0,
    pace: 0, wait: Math.random(), left: 0, decide: 0, foe: null, alive: true, deadFor: 0, blink: Math.random(), smoke: 0,
  };
  settle(vehicle);
  return vehicle;
};

export const createVehicles = (scene, library, { route, vehicles }, field, onDestroyed) => {
  const { physics, effects, units, escort } = field;
  const list = vehicles.map(spec => {
    const z = spec.convoy ? route.from + spec.offset : spec.along;
    return commission(spec, new Vector3(roadX(z) + (spec.side ?? cruiseLane), 0, z));
  });
  const extents = Object.fromEntries(list.map(({ model }) => [model, library[model].near.boundingBox.getSize(new Vector3())]));
  const fleets = [...Map.groupBy(list, vehicle => vehicle.model)].map(([model, members]) => {
    const { near, far, detail } = library[model];
    const mesh = new InstancedMesh(far, modelMaterial, members.length);
    mesh.setColorAt(0, color.setScalar(1));
    mesh.frustumCulled = false;
    scene.add(mesh);
    addLod(mesh, near, far, detail);
    return { mesh, members };
  });
  const followSquad = (vehicle, dt) => {
    const wrecked = list.some(other => !other.alive && Math.abs(other.position.z - vehicle.along - 7) < 9 && Math.abs(other.position.x - vehicle.position.x) < 9);
    const gap = escort.anchor + vehicle.offset - vehicle.along;
    vehicle.pace = MathUtils.damp(vehicle.pace, escort.contact ? 0 : MathUtils.clamp(gap * 0.6, 0, 5), 2, dt);
    vehicle.lane = MathUtils.damp(vehicle.lane, wrecked ? -4.5 : cruiseLane, vehicle.pace * 0.25, dt);
    const slope = roadX(vehicle.along + 1) - roadX(vehicle.along);
    vehicle.along += vehicle.pace / Math.hypot(1, slope) * dt;
    vehicle.position.set(roadX(vehicle.along) + vehicle.lane, 0, vehicle.along);
    turnTo(vehicle, Math.atan2(slope, 1), dt * 4);
  };

  const choosePosition = vehicle => {
    const bearing = Math.atan2(vehicle.position.x - vehicle.foe.position.x, vehicle.position.z - vehicle.foe.position.z) + (Math.random() - 0.5) * 1.6;
    const distance = vehicle.arms.range * standoff;
    vehicle.goal.set(Math.sin(bearing), 0, Math.cos(bearing)).multiplyScalar(distance).add(vehicle.foe.position);
    vehicle.reposition = 7 + Math.random() * 6;
  };

  const hunt = (vehicle, dt) => {
    vehicle.decide -= dt;
    vehicle.reposition -= dt;
    if (vehicle.decide <= 0 || !vehicle.foe?.alive) {
      vehicle.decide = 1;
      vehicle.foe = findFoe(vehicle, units, 500);
    }
    if (!vehicle.foe) return;
    if (vehicle.reposition <= 0) choosePosition(vehicle);
    path.subVectors(vehicle.goal, vehicle.position).setY(0);
    vehicle.pace = MathUtils.damp(vehicle.pace, path.length() > 8 ? vehicle.speed : 0, 1.5, dt);
    if (vehicle.pace > 0.3) turnTo(vehicle, Math.atan2(path.x, path.z), dt * vehicle.pace * 0.22);
    vehicle.position.x += Math.sin(vehicle.heading) * vehicle.pace * dt;
    vehicle.position.z += Math.cos(vehicle.heading) * vehicle.pace * dt;
    if (vehicle.position.distanceTo(vehicle.foe.position) < vehicle.arms.range) field.fire(vehicle, vehicle.foe, vehicle.arms, dt);
  };

  const alert = vehicle => {
    if (isAwake(vehicle) || escort.anchor < vehicle.squad.at) return;
    vehicle.squad.awake = true;
    say('radioTechnical');
  };

  const blink = (vehicle, dt) => {
    vehicle.blink += dt;
    if (!vehicle.strobe || vehicle.blink < vehicle.strobe) return;
    vehicle.blink = 0;
    effects.flash(vehicle.position, extents[vehicle.model].y + 0.6, 0.8, 0.14);
  };

  const burn = (vehicle, dt) => {
    vehicle.deadFor += dt;
    vehicle.smoke -= dt;
    if (vehicle.smoke > 0 || vehicle.deadFor > wreck.burning || !isVisible(vehicle.position, 12)) return;
    vehicle.smoke = 0.12;
    effects.burn(vehicle.position);
  };

  const hurt = (vehicle, damage) => {
    if (!vehicle.alive) return;
    vehicle.health -= damage;
    if (vehicle.health > 0) return;
    vehicle.alive = false;
    physics.toss(vehicle, extents[vehicle.model]);
    onDestroyed(vehicle);
  };

  return {
    list,
    hurt,
    blast(origin, { blast, damage }) {
      for (const vehicle of list) {
        const gap = Math.max(vehicle.position.distanceTo(origin) - extents[vehicle.model].z / 2, 0);
        if (vehicle.alive && gap < blast) hurt(vehicle, damage * (1 - gap / blast * 0.7));
      }
    },
    update(dt) {
      for (const vehicle of list) {
        if (!vehicle.alive) {
          burn(vehicle, dt);
          continue;
        }
        alert(vehicle);
        if (vehicle.convoy) followSquad(vehicle, dt);
        else if (isAwake(vehicle)) hunt(vehicle, dt);
        settle(vehicle);
        blink(vehicle, dt);
      }
      for (const { mesh, members } of fleets) {
        let count = 0;
        for (const vehicle of members) {
          if (!isVisible(vehicle.position, 6)) continue;
          mesh.setMatrixAt(count, matrix.compose(vehicle.position, vehicle.quaternion, one));
          mesh.setColorAt(count, color.setScalar(vehicle.alive ? 1 : 1 + wreck.glow * Math.exp(-vehicle.deadFor / wreck.cooling)));
          count += 1;
        }
        showInstances(mesh, count);
      }
    },
  };
};
