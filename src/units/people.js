import { BoxGeometry, CapsuleGeometry, InstancedMesh, MathUtils, Matrix4, Vector3 } from 'three';
import { body, corpseCooling, panicRadius, people as kinds } from '../config/people.js';
import { quality } from '../config/quality.js';
import { climate } from '../config/scene.js';
import { readBody } from '../physics/physics.js';
import { addLod } from '../render/lod.js';
import { heatColor, heatMaterial } from '../render/thermal.js';
import { heightAt, roadX } from '../world/terrain.js';
import { partCount, partMatrix, partPlacements, poseFrames } from './pose.js';

const sizes = body.map(part => new Vector3(...part.size));
const matrix = new Matrix4();
const hidden = new Matrix4().makeScale(0, 0, 0);
const away = new Vector3();

const spot = radius => {
  const angle = Math.random() * Math.PI * 2;
  const distance = Math.sqrt(Math.random()) * radius;
  return new Vector3(Math.cos(angle) * distance, 0, Math.sin(angle) * distance);
};

export const createPeople = (scene, map, physics, effects) => {
  const list = map.people.flatMap(group => Array.from({ length: Math.round(group.count * quality.people) }, () => {
    const home = new Vector3(roadX(group.along) + group.side, 0, group.along);
    return { kind: group.kind, home, radius: group.radius, position: home.clone().add(spot(group.radius)), target: home.clone().add(spot(group.radius)), heading: 0, pace: 0, phase: Math.random() * 6, rest: Math.random() * 4, alive: true, deadFor: 0, panic: 0, blink: Math.random() };
  }));
  const near = new CapsuleGeometry(0.5, 1, 2, 8).scale(1, 0.5, 1);
  const far = new BoxGeometry(0.88, 1, 0.88);
  const mesh = new InstancedMesh(far, heatMaterial(0, { color: 0xffffff }), list.length * body.length);
  mesh.frustumCulled = false;
  scene.add(mesh);
  addLod(mesh, near, far, 1.8);

  const paint = (person, i) => body.forEach((part, k) => {
    const celsius = climate.ground + (part.celsius - climate.ground) * Math.exp(-person.deadFor / corpseCooling);
    mesh.setColorAt(i * body.length + k, heatColor(celsius));
  });
  list.forEach((person, i) => {
    paint(person, i);
    for (let k = partCount(person.kind); k < body.length; k++) mesh.setMatrixAt(i * body.length + k, hidden);
  });

  const walk = (person, dt) => {
    const { walk: slow, run } = kinds[person.kind];
    person.rest -= dt;
    person.panic -= dt;
    away.subVectors(person.target, person.position).setY(0);
    if (away.length() < 1) {
      person.target.copy(person.home).add(spot(person.radius));
      person.rest = Math.random() * 5;
    }
    person.pace = MathUtils.damp(person.pace, person.panic > 0 ? run : person.rest > 0 ? 0 : slow, 6, dt);
    if (person.pace < 0.05) person.pace = 0;
    const heading = Math.atan2(away.x, away.z);
    person.heading += Math.atan2(Math.sin(heading - person.heading), Math.cos(heading - person.heading)) * Math.min(1, dt * 7);
    person.position.x += Math.sin(person.heading) * person.pace * dt;
    person.position.z += Math.cos(person.heading) * person.pace * dt;
    person.position.y = heightAt(person.position.x, person.position.z);
    person.phase += person.pace / (1.1 + person.pace * 0.35) * Math.PI * 2 * dt;
  };

  const kill = (person, origin, push) => {
    person.alive = false;
    poseFrames(person);
    physics.drop(person, partPlacements(person.kind), origin, push);
  };

  return {
    list,
    blast(origin, radius, push) {
      for (const person of list) {
        if (!person.alive) continue;
        const distance = person.position.distanceTo(origin);
        if (distance < radius) kill(person, origin, push * (1.2 - distance / radius * 0.6));
        else if (distance < panicRadius) {
          person.panic = 4 + Math.random() * 4;
          person.target.copy(person.position).add(away.subVectors(person.position, origin).setY(0).setLength(60)).add(spot(15));
        }
      }
    },
    update(dt) {
      list.forEach((person, i) => {
        if (!person.alive) {
          person.deadFor += dt;
          paint(person, i);
          return;
        }
        walk(person, dt);
        poseFrames(person);
        for (let k = 0; k < partCount(person.kind); k++) mesh.setMatrixAt(i * body.length + k, partMatrix(k, matrix));
        const { strobe } = kinds[person.kind];
        person.blink += dt;
        if (strobe && person.blink > strobe) {
          person.blink = 0;
          effects.flash(person.position, 1.9, 0.9, 0.14);
        }
      });
      for (const { owner, bodies } of physics.ragdolls) {
        const start = list.indexOf(owner) * body.length;
        bodies.forEach((item, k) => {
          const { position, quaternion } = readBody(item);
          mesh.setMatrixAt(start + k, matrix.compose(position, quaternion, sizes[k]));
        });
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    },
  };
};
