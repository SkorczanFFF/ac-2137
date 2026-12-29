import { Quaternion, Vector3 } from 'three';
import { shove } from '../combat/blast.js';
import { blasts, rubble } from '../config/destruction.js';
import { ice as frost } from '../config/ice.js';
import { body, mostRagdolls } from '../config/people.js';
import { wreck } from '../config/vehicles.js';
import { quality } from '../core/profile.js';
import { grounded } from '../world/terrain.js';
import { createSolids } from './solids.js';

const loading = import('@dimforge/rapier3d-compat');
const step = 1 / 60;
const settleTime = 2.5;
const onIce = 0x20;
const groups = { ground: 0x0001ffff, ice: 0x0020ffff, ragdoll: 0x00020011, solid: 0x00100006, wreck: 0x00040011, rubble: 0x00080009, flying: 0x00080001 };
const vector = ([x, y, z]) => ({ x, y, z });
const indexOf = Object.fromEntries(body.map((part, i) => [part.name, i]));
const direction = new Vector3();
const up = new Vector3(0, 1, 0);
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
  if (terrain.ice) world.createCollider(RAPIER.ColliderDesc.cuboid(terrain.size / 2, 1, terrain.size / 2).setTranslation(0, frost.level - 1, 0).setFriction(0.6).setCollisionGroups(groups.ice));
  world.step();
  const solids = createSolids(RAPIER, world, library, groups.solid);
  const ragdolls = [];
  const loose = new Map();
  const decks = new Map();
  const center = new Vector3();
  const gust = new Vector3();
  let pending = 0;

  const freeze = ragdoll => {
    ragdoll.bodies.forEach(item => world.removeRigidBody(item));
    ragdolls.splice(ragdolls.indexOf(ragdoll), 1);
  };

  // The ice is one slab with no holes in it, so a body over open water stops touching it instead.
  const restOnIce = item => {
    const { x, y, z } = item.translation();
    const collider = item.collider(0);
    const group = collider.collisionGroups();
    const holds = y > -frost.underfoot && terrain.ice.solidAt(x, z) > 0;
    if (!holds && y < 0) item.setLinearDamping(frost.sinking.drag);
    const next = holds ? group | onIce : group & ~onIce;
    if (next === group) return;
    collider.setCollisionGroups(next);
    item.wakeUp();
  };

  const clearSolids = () => solids.clear(thing => [...ragdolls, ...loose.values()].some(({ near }) => near?.has(thing)));

  const follow = ({ owner, item, half }) => {
    readBody(item, owner.position, owner.quaternion);
    owner.position.sub(center.set(0, half, 0).applyQuaternion(owner.quaternion));
  };

  const tumble = ({ x, y, z }, speed) => direction.randomDirection().multiplyScalar(Math.min(speed * rubble.tumble / Math.max(x, y, z), 9));

  const shapeOf = ({ x, y, z }, points, isBall) => {
    if (points) return RAPIER.ColliderDesc.convexHull(points.array.map((value, i) => value * [x, y, z][i % 3] * 0.95));
    return isBall ? RAPIER.ColliderDesc.ball((x + y + z) * 0.15) : RAPIER.ColliderDesc.cuboid(x * 0.46, y * 0.45, z * 0.47);
  };

  const release = (owner, extent, { at, velocity, turn, density, group, friction = 0.9, bounce = 0, air = 0, points, isBall, half = 0, near }) => {
    const item = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(at.x, at.y, at.z)
      .setRotation(owner.quaternion)
      .setLinvel(velocity.x, velocity.y, velocity.z)
      .setAngvel(turn)
      .setLinearDamping(air)
      .setAngularDamping(isBall ? 2.5 : 0.6));
    world.createCollider(shapeOf(extent, points, isBall).setDensity(density).setFriction(friction).setRestitution(bounce).setCollisionGroups(group), item);
    loose.set(owner, { owner, item, half, near, age: 0 });
  };

  return {
    ragdolls,
    lay(span) {
      const { x, z, turn, level, hull } = span;
      if (!decks.has(span)) decks.set(span, world.createCollider(RAPIER.ColliderDesc.cuboid(hull.x, 0.5, hull.z).setRotation(new Quaternion().setFromAxisAngle(up, turn)).setFriction(1).setCollisionGroups(groups.ground)));
      decks.get(span).setTranslation({ x, y: level - 0.5, z });
    },
    clear(span) {
      if (!decks.has(span)) return;
      world.removeCollider(decks.get(span), true);
      decks.delete(span);
    },
    moves: owner => loose.has(owner),
    launch(owner, material) {
      if (loose.size >= quality.loose) return false;
      release(owner, owner.size, { ...material, at: owner.position, turn: tumble(owner.size, material.velocity.length()), air: rubble.air / owner.load, group: material.apart ? groups.flying : groups.rubble });
      return true;
    },
    forget(owner) {
      if (!loose.has(owner)) return;
      world.removeRigidBody(loose.get(owner).item);
      loose.delete(owner);
    },
    blast(at, { blast }, feltAt) {
      const isFar = position => gust.copy(position).distanceTo(at) > blast * blasts.reach;
      for (const { owner, item } of loose.values()) {
        if (!owner.load || isFar(owner.position)) continue;
        const speed = shove(at, owner.position, feltAt(owner.position), owner.load, gust).length();
        if (speed < blasts.still) continue;
        item.setLinvel(gust.add(item.linvel()), true);
        item.setAngvel(tumble(owner.size, speed), true);
      }
      for (const item of ragdolls.flatMap(({ bodies }) => bodies)) {
        const position = item.translation();
        if (!isFar(position) && shove(at, position, feltAt(position), blasts.body, gust).length() > blasts.still) item.setLinvel(gust.add(item.linvel()), true);
      }
    },
    toss(owner, velocity, near) {
      const { size } = owner;
      const half = size.y / 2;
      const at = center.set(0, half, 0).applyQuaternion(owner.quaternion).add(owner.position);
      at.y += 0.3;
      this.forget(owner);
      clearSolids();
      solids.raise(near, [{ position: at }]);
      release(owner, size, { at, velocity, turn: tumble(size, velocity.length()), density: wreck.density, group: groups.wreck, half, near: new Set(near) });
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
    rehearse(near) {
      const position = grounded(near.x + near.radius, near.z);
      this.drop(null, body.map(() => ({ position, quaternion: new Quaternion() })), position, 1, [near], 0);
      ragdolls[0].age = Infinity;
      this.update(step);
    },
    update(dt) {
      clearSolids();
      if (terrain.ice) for (const item of [...ragdolls.flatMap(({ bodies }) => bodies), ...[...loose.values()].map(({ item }) => item)]) restOnIce(item);
      pending = Math.min(pending + dt, step * 3);
      while (pending >= step) {
        world.step();
        pending -= step;
      }
      for (const piece of loose.values()) {
        piece.age += dt;
        follow(piece);
        if (piece.age < 15 && !piece.item.isSleeping()) continue;
        world.removeRigidBody(piece.item);
        loose.delete(piece.owner);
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
