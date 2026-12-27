import RAPIER from '@dimforge/rapier3d-compat';
import { Quaternion, Vector3 } from 'three';
import { body } from '../config/people.js';
import { quality } from '../config/quality.js';

const step = 1 / 60;
const groups = { ground: 0x0001ffff, ragdoll: 0x00020001 };
const vector = ([x, y, z]) => ({ x, y, z });
const indexOf = Object.fromEntries(body.map((part, i) => [part.name, i]));
const direction = new Vector3();
const spin = () => (Math.random() - 0.5) * 8;

export const createPhysics = async ground => {
  await RAPIER.init();
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  world.timestep = step;
  world.createCollider(RAPIER.ColliderDesc
    .trimesh(new Float32Array(ground.attributes.position.array), new Uint32Array(ground.index.array))
    .setFriction(1)
    .setCollisionGroups(groups.ground));
  const ragdolls = [];
  let pending = 0;

  const freeze = ragdoll => {
    ragdoll.bodies.forEach(item => world.removeRigidBody(item));
    ragdolls.splice(ragdolls.indexOf(ragdoll), 1);
  };

  return {
    ragdolls,
    drop(owner, parts, origin, push) {
      if (ragdolls.length >= quality.ragdolls) freeze(ragdolls[0]);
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
    },
    update(dt) {
      pending = Math.min(pending + dt, step * 3);
      while (pending >= step) {
        world.step();
        pending -= step;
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
