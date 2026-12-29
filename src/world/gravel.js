import { BoxGeometry, Color, InstancedMesh, MathUtils, Matrix4, Quaternion, Vector3 } from 'three';
import { quality } from '../core/profile.js';
import { sensorMaterial } from '../render/thermal.js';
import { isIce } from './terrain.js';

const gravity = 9.8;
const at = new Vector3();
const matrix = new Matrix4();
const color = new Color();

// Small pieces that only fly in an arc and then lie still, so thousands of them cost no physics.
export const createGravel = scene => {
  const mesh = new InstancedMesh(new BoxGeometry(), sensorMaterial({ flatShading: true }), quality.gravel);
  mesh.setColorAt(0, color);
  mesh.frustumCulled = false;
  mesh.count = 0;
  scene.add(mesh);
  const flying = new Map();
  let next = 0;

  return {
    throw(from, to, length, look) {
      if (isIce(to.x, to.z)) return;
      const size = new Vector3(1, 0.5 + Math.random() * 0.4, 0.6 + Math.random() * 0.4).multiplyScalar(length);
      const lasts = 0.3 + Math.sqrt(2 * Math.max(from.y - to.y, 0) / gravity);
      flying.set(next, { from, to, size, turn: new Quaternion().random(), age: 0, lasts });
      mesh.setColorAt(next, look);
      mesh.instanceColor.needsUpdate = true;
      mesh.count = Math.max(mesh.count, next + 1);
      next = (next + 1) % quality.gravel;
    },
    update(dt) {
      if (!flying.size) return;
      for (const [index, grain] of flying) {
        const { from, to, size, turn, lasts } = grain;
        grain.age = Math.min(grain.age + dt, lasts);
        const share = grain.age / lasts;
        at.lerpVectors(from, to, share).y += gravity / 2 * grain.age * (lasts - grain.age);
        mesh.setMatrixAt(index, matrix.compose(at, turn, size));
        if (share === 1) flying.delete(index);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
};
