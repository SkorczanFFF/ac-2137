import { MathUtils, Vector3 } from 'three';
import { rooms } from '../config/destruction.js';
import { boost, gunsFor } from '../config/guns.js';
import { emit, on } from '../core/events.js';
import { mode } from '../core/profile.js';
import { settings } from '../core/settings.js';
import { isContract, isFree } from '../missions/order.js';
import { surfaceAt } from '../world/terrain.js';

const muzzle = new Vector3(9, -7, 0);

export const impact = ({ plane, aim, wind }, gun) => {
  const range = plane.distanceTo(aim);
  const at = aim.clone().addScaledVector(wind, mode.windGrip * range / gun.velocity);
  at.y = surfaceAt(at.x, at.z);
  return { at, scatter: gun.spread * mode.spread * range / 1000 };
};

const stockOf = (mission, id, { damage }) => {
  if (!isContract(mission)) return mode.stock?.[id] ?? Infinity;
  const { shells } = mission.goal;
  return shells && damage > rooms.armor ? shells[id] ?? 0 : Infinity;
};

const boosted = (id, gun) => {
  const [power, pace] = ['power', 'pace'].map(kind => settings[`${id}.${kind}`] ?? 1);
  const wave = power ** boost.wave;
  return { ...gun, damage: gun.damage * power, blast: gun.blast * wave, push: gun.push * wave, rpm: gun.rpm * pace, reload: gun.reload / pace, kick: gun.kick / pace };
};

export const createWeapons = (state, camera, tracers, mission, detonate) => {
  const own = Object.entries(gunsFor(isFree(mission)));
  let arms = own;
  if (isFree(mission)) {
    const tune = () => { arms = own.map(([id, gun]) => [id, boosted(id, gun)]); };
    tune();
    on('settings', tune);
  }
  state.ammo = Object.fromEntries(own.map(([id, gun]) => {
    const stock = stockOf(mission, id, gun);
    const rounds = Math.min(gun.magazine, stock);
    return [id, { rounds, stock: stock - rounds, reload: 0, wait: 0 }];
  }));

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
      dark: Boolean(gun.fuse),
      arrive: () => detonate(from, to, gun),
    });
    state.shake = Math.max(state.shake, gun.shake);
    state.jolt.x += MathUtils.randFloatSpread(gun.kick);
    state.jolt.y += gun.kick;
    emit('fired', { gun: id, rpm: gun.rpm });
  };

  return {
    update(dt) {
      for (const [id, gun] of arms) {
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
