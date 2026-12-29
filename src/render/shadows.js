import { MathUtils, Vector3 } from 'three';
import { shadows as rules } from '../config/scene.js';
import { quality } from '../core/profile.js';

const up = new Vector3(0, 1, 0);

export const createShadows = (renderer, scene) => {
  if (!quality.shadows) return { follow() {} };
  const moon = scene.getObjectByProperty('isDirectionalLight', true);
  const { shadow, target } = moon;
  const [toMoon, right, top] = [new Vector3(), new Vector3(), new Vector3()];

  Object.assign(renderer.shadowMap, { enabled: true, needsUpdate: true });
  shadow.intensity = rules.strength;
  shadow.mapSize.setScalar(quality.shadows);
  scene.add(target);
  scene.traverse(mesh => {
    mesh.receiveShadow = Boolean(mesh.material?.isMeshLambertMaterial);
    mesh.castShadow = mesh.receiveShadow && Boolean(mesh.isInstancedMesh);
  });
  moon.castShadow = true;

  return {
    follow({ position, fov, aspect }, { aim, sensor }) {
      renderer.shadowMap.autoUpdate = sensor === 'television';
      toMoon.subVectors(moon.position, target.position).normalize();
      right.crossVectors(up, toMoon).normalize();
      top.crossVectors(toMoon, right);
      const range = position.distanceTo(aim);
      const height = 2 * Math.tan(MathUtils.degToRad(fov / 2)) * range;
      const reach = Math.hypot(height * aspect, height * range / (position.y - aim.y)) / 2;
      const half = 2 ** (Math.ceil(Math.log2(reach) * rules.steps) / rules.steps);
      const texel = 2 * half / quality.shadows;
      const snap = axis => Math.round(aim.dot(axis) / texel) * texel;
      target.position.copy(right).multiplyScalar(snap(right)).addScaledVector(top, snap(top)).addScaledVector(toMoon, aim.dot(toMoon));
      moon.position.copy(target.position).addScaledVector(toMoon, half + rules.depth);
      shadow.normalBias = texel * rules.bias;
      Object.assign(shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 0, far: 2 * (half + rules.depth) }).updateProjectionMatrix();
    },
  };
};
