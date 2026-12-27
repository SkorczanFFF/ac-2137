import { Color, InstancedMesh, MathUtils, Matrix4, Quaternion, Vector3 } from 'three';
import { blastDamage } from '../combat/blast.js';
import { tactics } from '../config/tactics.js';
import { vehicles as kinds, wreck } from '../config/vehicles.js';
import { emit } from '../core/events.js';
import { groupBy } from '../core/group.js';
import { say } from '../core/radio.js';
import { signal } from '../render/thermal.js';
import { addLod, isVisible, showInstances } from '../render/visibility.js';
import { modelMaterial } from '../world/library.js';
import { grounded, heightAt, normalAt } from '../world/terrain.js';
import { between, findFoe, flatDistance, isAwake, isBlocked, turnTo } from './targets.js';

const paint = modelMaterial.clone();
const up = new Vector3(0, 1, 0);
const one = new Vector3(1, 1, 1);
const path = new Vector3();
const turn = new Quaternion();
const matrix = new Matrix4();
const intact = new Color(1, 1, 1);
const color = new Color();

const settle = vehicle => {
  vehicle.position.y = heightAt(vehicle.position.x, vehicle.position.z);
  vehicle.quaternion.setFromUnitVectors(up, normalAt(vehicle.position.x, vehicle.position.z)).multiply(turn.setFromAxisAngle(up, vehicle.heading));
};

const commission = ({ kind, offset, when }, { x, z, heading = 0 }, along) => {
  const vehicle = {
    ...kinds[kind], kind, vehicle: true, convoy: offset !== undefined, offset, along, lane: tactics.convoy.lane,
    squad: { awake: !when, when }, goal: new Vector3(), reposition: 0,
    position: grounded(x, z), quaternion: new Quaternion(), heading,
    pace: 0, wait: Math.random(), left: 0, decide: 0, foe: null, alive: true, deadFor: 0, blink: Math.random(), smoke: 0,
  };
  settle(vehicle);
  return vehicle;
};

export const createVehicles = (scene, library, mission, field) => {
  const { physics, effects, units, route, objective } = field;
  const list = mission.vehicles.map(spec => {
    if (spec.at) return commission(spec, { x: spec.at[0], z: spec.at[1] });
    const along = mission.escort.from + spec.offset;
    return commission(spec, route.at(along, tactics.convoy.lane), along);
  });
  const extents = Object.fromEntries(list.map(({ model }) => [model, library[model].near.boundingBox.getSize(new Vector3())]));
  const fleets = [...groupBy(list, vehicle => vehicle.model)].map(([model, members]) => {
    const { near, far, detail } = library[model];
    const mesh = new InstancedMesh(far, paint, members.length);
    mesh.setColorAt(0, intact);
    mesh.frustumCulled = false;
    scene.add(mesh);
    addLod(mesh, near, far, detail);
    return { mesh, members };
  });
  const driveConvoy = (vehicle, dt) => {
    const { lane, detour, lookAhead, wreckGap, speed } = tactics.convoy;
    const gap = objective.anchor + vehicle.offset - (objective.contact ? tactics.backOff : 0) - vehicle.along;
    const ahead = route.at(vehicle.along + Math.sign(gap) * lookAhead);
    const wrecked = list.some(other => !other.alive && flatDistance(other.position, ahead) < wreckGap);
    vehicle.pace = MathUtils.damp(vehicle.pace, MathUtils.clamp(gap * 0.6, ...speed), 2, dt);
    vehicle.lane = MathUtils.damp(vehicle.lane, wrecked ? detour : lane, Math.abs(vehicle.pace) * 0.25, dt);
    vehicle.along += vehicle.pace * dt;
    const { x, z, heading } = route.at(vehicle.along, vehicle.lane);
    vehicle.position.set(x, 0, z);
    turnTo(vehicle, heading, dt * 4);
  };

  const choosePosition = vehicle => {
    const { standoff, bearing: spread, reposition } = tactics.technical;
    const bearing = Math.atan2(vehicle.position.x - vehicle.foe.position.x, vehicle.position.z - vehicle.foe.position.z) + (Math.random() - 0.5) * spread;
    const distance = vehicle.arms.range * standoff;
    vehicle.goal.set(Math.sin(bearing), 0, Math.cos(bearing)).multiplyScalar(distance).add(vehicle.foe.position);
    vehicle.reposition = between(reposition);
  };

  const hunt = (vehicle, dt) => {
    vehicle.decide -= dt;
    vehicle.reposition -= dt;
    if (vehicle.decide <= 0 || !vehicle.foe?.alive) {
      vehicle.decide = 1;
      vehicle.foe = findFoe(vehicle, units, tactics.technical.sight);
    }
    if (!vehicle.foe) return;
    if (vehicle.reposition <= 0) choosePosition(vehicle);
    path.subVectors(vehicle.goal, vehicle.position).setY(0);
    vehicle.pace = MathUtils.damp(vehicle.pace, path.length() > 8 ? vehicle.speed : 0, 1.5, dt);
    if (vehicle.pace > 0.3) turnTo(vehicle, Math.atan2(path.x, path.z), dt * vehicle.pace * 0.22);
    vehicle.position.x += Math.sin(vehicle.heading) * vehicle.pace * dt;
    vehicle.position.z += Math.cos(vehicle.heading) * vehicle.pace * dt;
    if (vehicle.position.distanceTo(vehicle.foe.position) < vehicle.arms.range && !isBlocked(vehicle.position, vehicle.foe.position, field.obstacles)) field.fire(vehicle, vehicle.foe, vehicle.arms, dt);
  };

  const alert = vehicle => {
    if (isAwake(vehicle) || !field.isDue(vehicle.squad.when)) return;
    vehicle.squad.awake = true;
    if (vehicle.arms) say('radioTechnical');
  };

  const blink = (vehicle, dt) => {
    vehicle.blink += dt;
    if (!vehicle.strobe || vehicle.blink < vehicle.strobe) return;
    vehicle.blink = 0;
    effects.strobe(vehicle.position, extents[vehicle.model].y + 0.6, 0.8);
  };

  const burn = (vehicle, dt) => {
    vehicle.deadFor += dt;
    vehicle.smoke -= dt;
    if (vehicle.smoke > 0 || vehicle.deadFor > wreck.burning || !isVisible(vehicle.position, 12)) return;
    vehicle.smoke = 0.12;
    effects.burn(vehicle.position);
  };

  const hurt = (vehicle, damage) => {
    if (!vehicle.alive) return false;
    vehicle.health -= damage;
    vehicle.squad.awake = true;
    if (vehicle.health > 0) return false;
    vehicle.alive = false;
    physics.toss(vehicle, extents[vehicle.model]);
    emit('destroyed', { at: vehicle.position });
    return true;
  };

  return {
    list,
    hurt,
    blast(origin, charge) {
      return list.filter(vehicle => {
        const gap = Math.max(vehicle.position.distanceTo(origin) - extents[vehicle.model].z / 2, 0);
        return gap < charge.blast && hurt(vehicle, blastDamage(gap, charge));
      });
    },
    update(dt) {
      for (const vehicle of list) {
        if (!vehicle.alive) {
          burn(vehicle, dt);
          continue;
        }
        alert(vehicle);
        if (vehicle.convoy) driveConvoy(vehicle, dt);
        else if (vehicle.arms && isAwake(vehicle)) hunt(vehicle, dt);
        settle(vehicle);
        blink(vehicle, dt);
      }
    },
    draw() {
      for (const { mesh, members } of fleets) {
        let count = 0;
        for (const vehicle of members) {
          if (!isVisible(vehicle.position, 6)) continue;
          mesh.setMatrixAt(count, matrix.compose(vehicle.position, vehicle.quaternion, one));
          mesh.setColorAt(count, vehicle.alive ? intact : signal(1 + wreck.glow * Math.exp(-vehicle.deadFor / wreck.cooling), wreck.albedo, color));
          count += 1;
        }
        showInstances(mesh, count);
      }
    },
  };
};
