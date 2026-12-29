import { BoxGeometry, Matrix4, Quaternion, Vector3 } from 'three';
import { quality } from '../core/profile.js';
import { sensorMaterial } from '../render/thermal.js';
import { createColored } from '../render/visibility.js';
import { isIce } from './terrain.js';

const gravity = 9.8;
const at = new Vector3();
const matrix = new Matrix4();

// Small pieces that only fly in an arc and then lie still, so thousands of them cost no physics.
export const createGravel = scene => {
  const mesh = createColored(scene, new BoxGeometry(), sensorMaterial({ flatShading: true }), quality.gravel);
  mesh.count = 0;
  const flying = new Map();
  let next = 0;

  return {
    throw(from, to, length, look, lasts = 0.3 + Math.sqrt(2 * Math.max(from.y - to.y, 0) / gravity)) {
      const size = new Vector3(1, 0.5 + Math.random() * 0.4, 0.6 + Math.random() * 0.4).multiplyScalar(length);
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
        if (share < 1) continue;
        flying.delete(index);
        // Ice can open later, and then nothing would hold it.
        if (isIce(to.x, to.z)) mesh.setMatrixAt(index, matrix.makeScale(0, 0, 0));
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
};
