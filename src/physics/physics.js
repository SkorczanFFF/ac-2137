import { Quaternion, Vector3 } from 'three';
import { body, mostRagdolls } from '../config/people.js';
import { createSolids } from './solids.js';

const loading = import('@dimforge/rapier3d-compat');
const step = 1 / 60;
const settleTime = 2.5;
const groups = { ground: 0x0001ffff, ragdoll: 0x00020011, solid: 0x00100002, wreck: 0x00040001, rubble: 0x00080009 };
const vector = ([x, y, z]) => ({ x, y, z });
const indexOf = Object.fromEntries(body.map((part, i) => [part.name, i]));
const direction = new Vector3();
const spin = () => (Math.random() - 0.5) * 8;

const groundCollider = (RAPIER, { heights, cells, size }) => {
  const line = cells + 1;
  const columns = Float32Array.from(heights, (_, i) => heights[i % line * line + Math.floor(i / line)]);
  return RAPIER.ColliderDesc.heightfield(cells, cells, columns, { x: size, y: 1, z: size });
};

export const createPhysics = async (terrain, library) => {
  const { default: RAPIER } = await loading;
  await RAPIER.init();
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  world.timestep = step;
  world.createCollider(groundCollider(RAPIER, terrain).setFriction(1).setCollisionGroups(groups.ground));
  world.step();
  const solids = createSolids(RAPIER, world, library, groups.solid);
  const ragdolls = [];
  const loose = new Set();
  const center = new Vector3();
  let pending = 0;

  const freeze = ragdoll => {
    ragdoll.bodies.forEach(item => world.removeRigidBody(item));
    ragdolls.splice(ragdolls.indexOf(ragdoll), 1);
  };

  const clearSolids = () => solids.clear(thing => ragdolls.some(({ near }) => near.has(thing)));

  const follow = ({ owner, item, half }) => {
    readBody(item, owner.position, owner.quaternion);
    owner.position.sub(center.set(0, half, 0).applyQuaternion(owner.quaternion));
  };

  const release = (owner, extent, { at, velocity, turn, density, group, half = 0 }) => {
    const item = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(at.x, at.y, at.z)
      .setRotation(owner.quaternion)
      .setLinvel(velocity.x, velocity.y, velocity.z)
      .setAngvel(turn)
      .setAngularDamping(0.6));
    world.createCollider(RAPIER.ColliderDesc.cuboid(extent.x * 0.46, extent.y * 0.45, extent.z * 0.47).setDensity(density).setFriction(0.9).setCollisionGroups(group), item);
    loose.add({ owner, item, half, age: 0 });
  };

  return {
    ragdolls,
    launch(owner, extent, velocity) {
      release(owner, extent, { at: owner.position, velocity, turn: { x: spin() * 0.3, y: spin() * 0.2, z: spin() * 0.3 }, density: 900, group: groups.rubble });
    },
    toss(owner, extent) {
      const half = extent.y / 2;
      release(owner, extent, {
        at: center.set(0, half + 0.3, 0).applyQuaternion(owner.quaternion).add(owner.position),
        velocity: { x: spin() * 0.4, y: 5 + Math.random() * 3, z: spin() * 0.4 },
        turn: { x: spin() * 0.6, y: spin() * 0.3, z: spin() * 0.6 },
        density: 300,
        group: groups.wreck,
        half,
      });
    },
    drop(owner, parts, origin, push, near, violence) {
      if (ragdolls.length >= mostRagdolls) {
        if (ragdolls[0].age < settleTime) return false;
        freeze(ragdolls[0]);
      }
      clearSolids();
      solids.raise(near, parts);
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
        const { parent, at, offset, hinge, loose, tears = 0 } = body[i];
        if (!parent || loose || Math.random() < tears * violence) return;
        const socket = vector(at.map((v, k) => v - body[indexOf[parent]].offset[k]));
        const pivot = vector(offset.map(v => -v));
        const data = hinge ? RAPIER.JointData.revolute(socket, pivot, { x: 1, y: 0, z: 0 }) : RAPIER.JointData.spherical(socket, pivot);
        const joint = world.createImpulseJoint(data, bodies[indexOf[parent]], bodies[i], true);
        if (hinge) joint.setLimits(...hinge);
      });
      ragdolls.push({ owner, bodies, near: new Set(near), age: 0 });
      return true;
    },
    update(dt) {
      clearSolids();
      pending = Math.min(pending + dt, step * 3);
      while (pending >= step) {
        world.step();
        pending -= step;
      }
      for (const piece of loose) {
        piece.age += dt;
        follow(piece);
        if (piece.age < 15 && !piece.item.isSleeping()) continue;
        world.removeRigidBody(piece.item);
        loose.delete(piece);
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
