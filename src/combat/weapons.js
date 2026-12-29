import { MathUtils, Vector3 } from 'three';
import { rooms } from '../config/destruction.js';
import { guns } from '../config/guns.js';
import { emit } from '../core/events.js';
import { mode } from '../core/profile.js';
import { surfaceAt } from '../world/terrain.js';

const muzzle = new Vector3(9, -7, 0);

export const impact = ({ plane, aim, wind }, gun) => {
  const range = plane.distanceTo(aim);
  const at = aim.clone().addScaledVector(wind, mode.windGrip * range / gun.velocity);
  at.y = surfaceAt(at.x, at.z);
  return { at, scatter: gun.spread * mode.spread * range / 1000 };
};

const stockFor = ({ type, shells }) => {
  if (type !== 'contract') return mode.stock;
  return shells && Object.fromEntries(Object.entries(guns).map(([id, { damage }]) => [id, damage > rooms.armor ? shells[id] ?? 0 : Infinity]));
};

export const createWeapons = (state, camera, tracers, goal, detonate) => {
  const stock = stockFor(goal);
  if (stock) for (const [id, { magazine }] of Object.entries(guns)) {
    const rounds = Math.min(magazine, stock[id]);
    Object.assign(state.ammo[id], { rounds, stock: stock[id] - rounds });
  }

  const fire = (id, gun) => {
    const angle = Math.random() * Math.PI * 2;
    const { at: to, scatter } = impact(state, gun);
    const miss = Math.sqrt(Math.random()) * scatter;
    to.x += Math.cos(angle) * miss;
    to.z += Math.sin(angle) * miss;
    to.y = surfaceAt(to.x, to.z);
    const from = muzzle.clone().applyQuaternion(camera.quaternion).add(state.plane);
    tracers.add({
      from,
      to,
      velocity: gun.velocity,
      size: gun.tracer,
      arrive: () => detonate(from, to, gun),
    });
    state.shake = Math.max(state.shake, gun.shake);
    state.jolt.x += MathUtils.randFloatSpread(gun.kick);
    state.jolt.y += gun.kick;
    emit('fired', { gun: id });
  };

  return {
    update(dt) {
      for (const [id, gun] of Object.entries(guns)) {
        const ammo = state.ammo[id];
        ammo.wait = Math.max(ammo.wait - dt, -dt);
        if (ammo.reload > 0) {
          ammo.reload -= dt / (gun.reload * mode.reload);
          if (ammo.reload <= 0) {
            ammo.rounds = Math.min(gun.magazine, ammo.stock);
            ammo.stock -= ammo.rounds;
            emit('reloaded', { gun: id });
          }
        }
        while (state.firing && state.gun === id && ammo.rounds > 0 && ammo.wait <= 0) {
          fire(id, gun);
          ammo.wait += 60 / gun.rpm;
          ammo.rounds -= 1;
          if (!ammo.rounds && ammo.stock) ammo.reload = 1;
        }
      }
    },
  };
};
