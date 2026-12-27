import { AdditiveBlending, CapsuleGeometry, InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, Vector3 } from 'three';
import { guns } from '../config/guns.js';
import { heightAt } from '../world/terrain.js';

const up = new Vector3(0, 1, 0);
const muzzle = new Vector3(9, -7, 0);
const position = new Vector3();
const direction = new Vector3();
const size = new Vector3();
const quaternion = new Quaternion();
const matrix = new Matrix4();
const capacity = 120;

export const createWeapons = (scene, camera, onImpact) => {
  const shells = [];
  const mesh = new InstancedMesh(
    new CapsuleGeometry(0.5, 1, 1, 6).scale(1, 0.5, 1),
    new MeshBasicMaterial({ color: 0xffffff, blending: AdditiveBlending, transparent: true, depthWrite: false }),
    capacity,
  );
  mesh.frustumCulled = false;
  scene.add(mesh);

  const fire = (state, gun) => {
    const from = muzzle.clone().applyQuaternion(camera.quaternion).add(camera.position);
    const angle = Math.random() * Math.PI * 2;
    const miss = Math.sqrt(Math.random()) * gun.spread;
    const to = state.aim.clone();
    to.x += Math.cos(angle) * miss;
    to.z += Math.sin(angle) * miss;
    to.y = heightAt(to.x, to.z);
    shells.push({ gun, from, to, age: 0, flight: from.distanceTo(to) / gun.velocity });
    state.shake = Math.max(state.shake, gun.shake);
  };

  const cycle = (state, dt) => {
    for (const [id, gun] of Object.entries(guns)) {
      const ammo = state.ammo[id];
      ammo.wait = Math.max(ammo.wait - dt, -dt);
      if (ammo.reload > 0) {
        ammo.reload -= dt;
        if (ammo.reload <= 0) ammo.rounds = gun.magazine;
      }
      while (state.firing && state.gun === id && ammo.rounds > 0 && ammo.wait <= 0) {
        fire(state, gun);
        ammo.wait += 60 / gun.rpm;
        ammo.rounds -= 1;
        if (!ammo.rounds) ammo.reload = gun.reload;
      }
    }
  };

  return {
    update(state, dt) {
      cycle(state, dt);
      for (const shell of [...shells]) {
        shell.age += dt;
        if (shell.age < shell.flight) continue;
        shells.splice(shells.indexOf(shell), 1);
        onImpact(shell.to, shell.gun);
      }
      mesh.count = Math.min(shells.length, capacity);
      shells.slice(0, capacity).forEach(({ from, to, age, flight, gun }, i) => {
        position.lerpVectors(from, to, age / flight);
        quaternion.setFromUnitVectors(up, direction.subVectors(to, from).normalize());
        const [width, length] = gun.tracer;
        mesh.setMatrixAt(i, matrix.compose(position, quaternion, size.set(width, length, width)));
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
};
