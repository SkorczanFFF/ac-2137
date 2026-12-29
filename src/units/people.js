import { BoxGeometry, CapsuleGeometry, Color, Matrix4, Vector3 } from 'three';
import { heavyBlast } from '../config/destruction.js';
import { guns } from '../config/guns.js';
import { ice as frost } from '../config/ice.js';
import { body, bodyHeat, bullet, corpseCooling, fright, panicRadius, people as kinds, ragdollReach, tearing } from '../config/people.js';
import { tactics } from '../config/tactics.js';
import { readBody } from '../physics/physics.js';
import { heat, sensorMaterial, signal } from '../render/thermal.js';
import { addLod, createColored, isVisible, showInstances } from '../render/visibility.js';
import { carry } from '../world/lifts.js';
import { isAfloat } from '../world/terrain.js';
import { alight } from './arrivals.js';
import { civilian } from './civilians.js';
import { flee } from './floods.js';
import { partCount, partMatrix, partPlacements, poseFrames } from './pose.js';
import { soldier } from './soldiers.js';
import { commandSquad, shakeSquad } from './squads.js';
import { between, flatDistance, isInside, spot } from './targets.js';

const sizes = body.map(part => new Vector3(...part.size));
const matrix = new Matrix4();
const away = new Vector3();
const color = new Color();

export const createPeople = (scene, { people: list, squads }, field) => {
  const { physics, effects, cover, climate: { ground, albedo: { land } } } = field;
  const near = new CapsuleGeometry(0.5, 1, 2, 8).scale(1, 0.5, 1);
  const far = new BoxGeometry(0.88, 1, 0.88);
  const mesh = createColored(scene, far, sensorMaterial(), list.length * body.length);
  addLod(mesh, near, far, 1.8);

  const record = person => {
    for (let k = 0; k < partCount(person.kind); k++) partMatrix(k, matrix).toArray(person.matrices, k * 16);
  };

  const fill = (person, start) => {
    const cooling = Math.exp(-person.deadFor / corpseCooling);
    const count = partCount(person.kind);
    for (let k = 0; k < count; k++) {
      const { warmth, loose, albedo = kinds[person.kind].albedo } = body[k];
      mesh.setColorAt(start + k, signal(heat(ground + (bodyHeat - ground) * warmth * cooling), person.white && !loose ? land : albedo, color));
    }
    mesh.instanceMatrix.array.set(person.matrices.subarray(0, count * 16), start * 16);
    return start + count;
  };

  const blink = (person, dt) => {
    const { strobe } = kinds[person.kind];
    person.blink += dt;
    if (!strobe || field.signalsOff || isInside(person) || person.blink < strobe) return;
    person.blink = 0;
    effects.strobe(person.position, 1.9 - Math.abs(person.prone) * 1.4, 0.5);
  };

  const kill = (person, origin, push, violence = 0) => {
    person.alive = false;
    poseFrames(person);
    const near = [...cover.nearby(person.position, ragdollReach)].filter(thing => flatDistance(thing, person.position) < ragdollReach);
    if (physics.drop(person, partPlacements(person.kind), origin, push, near, violence)) return;
    Object.assign(person, { prone: Math.random() < 0.5 ? 1 : -1, crouch: 0, pace: 0 });
    poseFrames(person);
    record(person);
  };

  const sinkBody = (person, dt) => carry(person, -frost.sinking.speed * dt);

  const drown = person => {
    effects.wake(person.position, 1.5);
    kill(person, person.position, 0);
    if (!physics.ragdolls.some(({ owner }) => owner === person)) sinkBody(person, 100);
  };

  const live = (person, dt) => {
    if (person.loft || person.perch) field.upstairs.wait(person, dt);
    else if (person.refuge && !person.down) flee(person, field, dt);
    else (kinds[person.kind].arms ? soldier : civilian)(person, field, dt);
  };

  const isInWater = ({ sheltered, position }) => !sheltered && position.y > -4 && isAfloat(position);

  const scare = (person, origin, distance, power) => {
    const closeness = 1 - distance / panicRadius;
    if (person.squad) shakeSquad(person.squad, power * closeness);
    person.suppression = Math.min(1, person.suppression + tactics.suppression.blast * power * closeness);
    if (!kinds[person.kind].arms) {
      person.panic = between(tactics.shelterTime);
      return;
    }
    if (person.side !== 'hostile' || distance > fright.reach || Math.random() > fright.chance + power) return;
    person.panic = between(fright.time);
    person.cover = null;
    person.scattered = true;
    person.goal.copy(person.position).add(away.subVectors(person.position, origin).setY(0).setLength(fright.run)).add(spot(fright.spread));
  };

  return {
    list,
    shoot(person, origin) {
      if (person.side === 'friendly' && !person.down && Math.random() < tactics.woundChance) {
        person.down = true;
        person.cover = null;
      } else kill(person, origin, bullet.push);
    },
    blast(origin, charge, feltAt) {
      const killed = [];
      const power = (charge.blast / guns.g105.blast) ** 1.5;
      for (const person of list) {
        if (!person.alive || isInside(person)) continue;
        const distance = person.position.distanceTo(origin);
        const { blast, push } = distance < charge.blast ? feltAt(person.position) : charge;
        if (distance < blast) {
          const violence = kinds[person.kind].arms && blast > heavyBlast ? Math.max(0, 1 - distance / (blast * tearing)) : 0;
          kill(person, origin, push * (1.2 - distance / blast * 0.6), violence);
          killed.push(person);
        } else if (distance < panicRadius) scare(person, origin, distance, power);
      }
      return killed;
    },
    crush(isUnder, origin, push) {
      const killed = list.filter(person => person.alive && !person.sheltered && isUnder(person.position));
      for (const person of killed) kill(person, origin, push);
      return killed;
    },
    bury(losses, push) {
      const killed = list.filter(person => person.alive && person.sheltered && !(person.loft && person.perch) && losses.some(({ house, share }) => house === person.house && Math.random() < share));
      for (const person of killed) {
        person.sheltered = false;
        kill(person, person.goal, push);
      }
      return killed;
    },
    disembark(ferry) {
      for (const person of list) if (person.alive && person.aboard && (person.boards || person.house === ferry)) alight(person, ferry.gangway, tactics.arrival.spread, field);
    },
    update(dt) {
      for (const { owner, bodies } of physics.ragdolls) {
        bodies.forEach((item, k) => {
          const { position, quaternion } = readBody(item);
          matrix.compose(position, quaternion, sizes[k]).toArray(owner.matrices, k * 16);
        });
        owner.position.copy(bodies[0].translation());
      }
      squads.forEach(squad => commandSquad(squad, field, dt));
      for (const person of list) {
        if (field.ice && isInWater(person)) (person.alive ? drown : sinkBody)(person, dt);
        if (person.alive) {
          live(person, dt);
          blink(person, dt);
        } else person.deadFor += dt;
      }
    },
    draw() {
      let count = 0;
      for (const person of list) {
        if (isInside(person) || !isVisible(person.position, 6)) continue;
        if (person.alive) {
          poseFrames(person);
          record(person);
        }
        count = fill(person, count);
      }
      showInstances(mesh, count);
    },
  };
};
