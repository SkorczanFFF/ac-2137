import { Vector3 } from 'three';
import { guns } from '../config/guns.js';
import { windGrip } from '../config/modes.js';
import { emit } from '../core/events.js';
import { mode } from '../core/profile.js';
import { surfaceAt } from '../world/terrain.js';

const muzzle = new Vector3(9, -7, 0);

export const createWeapons = (state, camera, tracers, detonate) => {
  const [calm, strong] = mode.wind;
  state.wind.set(Math.random() - 0.5, 0, Math.random() - 0.5).setLength(calm + Math.random() * (strong - calm));
  if (mode.stock) for (const [id, gun] of Object.entries(guns)) state.ammo[id].stock = mode.stock[id] - gun.magazine;

  const fire = (id, gun) => {
    const angle = Math.random() * Math.PI * 2;
    const miss = Math.sqrt(Math.random()) * gun.spread * mode.spread;
    const to = state.aim.clone().addScaledVector(state.wind, windGrip * state.plane.distanceTo(state.aim) / gun.velocity);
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
