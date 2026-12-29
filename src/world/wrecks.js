import { Color, Matrix4, Quaternion, Vector3 } from 'three';
import { shove, speedAt } from '../combat/blast.js';
import { ice as frost } from '../config/ice.js';
import { wreck as rules } from '../config/vehicles.js';
import { groupBy } from '../core/group.js';
import { signal } from '../render/thermal.js';
import { addLod, createColored, hideInstance, isVisible, showInstances } from '../render/visibility.js';
import { createModelMaterial } from './library.js';
import { isSinking } from './terrain.js';

const paint = createModelMaterial({ MOVING: '' });
const up = new Vector3(0, 1, 0);
const one = new Vector3(1, 1, 1);
const intact = new Color(1, 1, 1);
const color = new Color();
const matrix = new Matrix4();
const middle = new Vector3();
const push = new Vector3();

// Draws the vehicles that move or have burnt out, one mesh for a model.
export const createFleets = (scene, library, vehicles, isShown) => {
  const fleets = [...groupBy(vehicles, ({ model }) => model)].map(([model, members]) => {
    const { near, far, detail } = library[model];
    const mesh = createColored(scene, far, paint, members.length);
    addLod(mesh, near, far, detail);
    return { mesh, members };
  });
  return {
    draw() {
      for (const { mesh, members } of fleets) {
        let count = 0;
        for (const vehicle of members) {
          if (!isShown(vehicle) || !isVisible(vehicle.position, vehicle.size.z)) continue;
          mesh.setMatrixAt(count, matrix.compose(vehicle.position, vehicle.quaternion, one));
          mesh.setColorAt(count, vehicle.alive || vehicle.whole ? intact : signal(1 + rules.glow * Math.exp(-vehicle.deadFor / rules.cooling), rules.albedo, color));
          count += 1;
        }
        showInstances(mesh, count);
      }
    },
  };
};

// A parked vehicle belongs to the map until it is destroyed. Then it burns out in one piece, and every blast strong enough throws it, the one that destroyed it too.
export const createWrecks = (scene, library, obstacles, { physics, cover }) => {
  const list = [];
  const fleets = createFleets(scene, library, obstacles.filter(({ wreck }) => wreck), ({ position }) => Boolean(position));

  return {
    add(vehicle) {
      const { x, level, z, turn, box } = vehicle;
      hideInstance(vehicle);
      Object.assign(vehicle, { stood: { x, z }, position: new Vector3(x, level, z), quaternion: new Quaternion().setFromAxisAngle(up, turn), size: box.getSize(new Vector3()), deadFor: 0 });
      list.push(vehicle);
    },
    blast(at, charge, feltAt) {
      for (const vehicle of list) {
        const { position, quaternion, size } = vehicle;
        const load = rules.density * size.y;
        middle.set(0, size.y / 2, 0).applyQuaternion(quaternion).add(position);
        if (speedAt(middle.distanceTo(at), charge, load) < rules.stirs || shove(at, middle, feltAt(position), load, push).length() < rules.stirs) continue;
        // The ground throws the wave back.
        push.y = Math.abs(push.y);
        physics.toss(vehicle, push, cover.around(position, rules.reach));
      }
    },
    update(dt) {
      for (const vehicle of list) {
        const { position } = vehicle;
        vehicle.deadFor += dt;
        if (isSinking(position) && !physics.moves(vehicle)) position.y -= frost.sinking.speed * dt;
        Object.assign(vehicle, { x: position.x, level: position.y, z: position.z });
      }
    },
    draw: fleets.draw,
  };
};
