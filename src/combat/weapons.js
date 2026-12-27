import { Vector3 } from 'three';
import { guns } from '../config/guns.js';
import { emit } from '../core/events.js';
import { surfaceAt } from '../world/terrain.js';

const muzzle = new Vector3(9, -7, 0);

export const createWeapons = (state, camera, tracers, detonate) => {
  const fire = (id, gun) => {
    const angle = Math.random() * Math.PI * 2;
    const miss = Math.sqrt(Math.random()) * gun.spread;
    const to = state.aim.clone();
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
          ammo.reload -= dt;
          if (ammo.reload <= 0) {
            ammo.rounds = gun.magazine;
            emit('reloaded', { gun: id });
          }
        }
        while (state.firing && state.gun === id && ammo.rounds > 0 && ammo.wait <= 0) {
          fire(id, gun);
          ammo.wait += 60 / gun.rpm;
          ammo.rounds -= 1;
          if (!ammo.rounds) ammo.reload = gun.reload;
        }
      }
    },
  };
};
