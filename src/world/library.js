import { BufferAttribute, MathUtils } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { models } from '../config/assets.js';
import { heat, heatMaterial } from '../render/thermal.js';

export const modelMaterial = heatMaterial(0, { color: 0xffffff, vertexColors: true, flatShading: true });

const withHeat = (geometry, [cold, hot], { ground, contrast }) => {
  const weights = geometry.attributes._heat;
  const colors = new Float32Array(weights.count * 3);
  for (let i = 0; i < weights.count; i++) colors.fill(heat(ground + contrast * MathUtils.lerp(cold, hot, weights.getX(i))), i * 3, i * 3 + 3);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry.setAttribute('color', new BufferAttribute(colors, 3));
};

export const loadLibrary = async climate => {
  const { scene } = await new GLTFLoader().loadAsync('/models.glb');
  return Object.fromEntries(Object.entries(models).map(([id, { warmer, detail }]) => {
    const [near, far] = ['near', 'far'].map(level => withHeat(scene.getObjectByName(`${id}_${level}`).geometry, warmer, climate));
    return [id, { near, far, detail }];
  }));
};
