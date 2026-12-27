import RAPIER from '@dimforge/rapier3d-compat';
import { Quaternion, Vector3 } from 'three';
import { body } from '../config/people.js';
import { quality } from '../core/profile.js';

const step = 1 / 60;
const settleTime = 2.5;
const groups = { ground: 0x0001ffff, ragdoll: 0x00020001, wreck: 0x00040001 };
const vector = ([x, y, z]) => ({ x, y, z });
const indexOf = Object.fromEntries(body.map((part, i) => [part.name, i]));
const direction = new Vector3();
const spin = () => (Math.random() - 0.5) * 8;

const groundCollider = ({ heights, cells, size }) => {
  const line = cells + 1;
  const columns = Float32Array.from(heights, (_, i) => heights[i % line * line + Math.floor(i / line)]);
  return RAPIER.ColliderDesc.heightfield(cells, cells, columns, { x: size, y: 1, z: size });
};

export const createPhysics = async terrain => {
  await RAPIER.init();
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  world.timestep = step;
  world.createCollider(groundCollider(terrain).setFriction(1).setCollisionGroups(groups.ground));
  const ragdolls = [];
  const wrecks = new Set();
  const center = new Vector3();
  let pending = 0;

  const freeze = ragdoll => {
    ragdoll.bodies.forEach(item => world.removeRigidBody(item));
    ragdolls.splice(ragdolls.indexOf(ragdoll), 1);
  };

  const follow = ({ owner, item, half }) => {
    readBody(item, owner.position, owner.quaternion);
    owner.position.sub(center.set(0, half, 0).applyQuaternion(owner.quaternion));
  };

  return {
    ragdolls,
    toss(owner, extent) {
      const half = extent.y / 2;
      const { x, y, z } = center.set(0, half, 0).applyQuaternion(owner.quaternion).add(owner.position);
      const item = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(x, y + 0.3, z)
        .setRotation(owner.quaternion)
        .setLinvel(spin() * 0.4, 5 + Math.random() * 3, spin() * 0.4)
        .setAngvel({ x: spin() * 0.6, y: spin() * 0.3, z: spin() * 0.6 })
        .setAngularDamping(0.6));
      world.createCollider(RAPIER.ColliderDesc.cuboid(extent.x * 0.46, half * 0.9, extent.z * 0.47).setDensity(300).setFriction(0.9).setCollisionGroups(groups.wreck), item);
      wrecks.add({ owner, item, half, age: 0 });
    },
    drop(owner, parts, origin, push) {
      if (ragdolls.length >= quality.ragdolls) {
        if (ragdolls[0].age < settleTime) return false;
        freeze(ragdolls[0]);
      }
      const force = push * (0.35 + Math.random() * 0.9);
      const drift = new Vector3(Math.random() - 0.5, 0, Math.random() - 0.5);
      const bodies = parts.map(({ position, quaternion }, i) => {
        direction.subVectors(position, origin).normalize();
        direction.add(drift);
        direction.y = Math.abs(direction.y) + 0.5;
        direction.multiplyScalar(force * (0.85 + Math.random() * 0.3));
        const item = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic()
          .setTranslation(position.x, position.y, position.z)
          .setRotation(quaternion)
          .setLinvel(direction.x, direction.y, direction.z)
          .setAngvel({ x: spin(), y: spin(), z: spin() })
          .setLinearDamping(0.15)
          .setAngularDamping(1.6)
          .setCcdEnabled(true));
        const [x, y, z] = body[i].size;
        world.createCollider(RAPIER.ColliderDesc.cuboid(x * 0.45, y * 0.45, z * 0.45).setDensity(1000).setFriction(0.9).setCollisionGroups(groups.ragdoll), item);
        return item;
      });
      parts.forEach((_, i) => {
        const { parent, at, offset, hinge, loose } = body[i];
        if (!parent || loose) return;
        const socket = vector(at.map((v, k) => v - body[indexOf[parent]].offset[k]));
        const pivot = vector(offset.map(v => -v));
        const data = hinge ? RAPIER.JointData.revolute(socket, pivot, { x: 1, y: 0, z: 0 }) : RAPIER.JointData.spherical(socket, pivot);
        const joint = world.createImpulseJoint(data, bodies[indexOf[parent]], bodies[i], true);
        if (hinge) joint.setLimits(...hinge);
      });
      ragdolls.push({ owner, bodies, age: 0 });
      return true;
    },
    update(dt) {
      pending = Math.min(pending + dt, step * 3);
      while (pending >= step) {
        world.step();
        pending -= step;
      }
      for (const wreck of wrecks) {
        wreck.age += dt;
        follow(wreck);
        if (wreck.age < 15 && !wreck.item.isSleeping()) continue;
        world.removeRigidBody(wreck.item);
        wrecks.delete(wreck);
      }
      for (const ragdoll of [...ragdolls]) {
        ragdoll.age += dt;
        if (ragdoll.age > 12 || ragdoll.bodies.every(item => item.isSleeping())) freeze(ragdoll);
      }
    },
  };
};

export const readBody = (item, position = new Vector3(), quaternion = new Quaternion()) => {
  position.copy(item.translation());
  quaternion.copy(item.rotation());
  return { position, quaternion };
};
