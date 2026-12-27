import { BufferAttribute, Color, MathUtils } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { models } from '../config/assets.js';
import { heat, sensorMaterial, signal } from '../render/thermal.js';

export const modelMaterial = sensorMaterial({ vertexColors: true, flatShading: true });

const color = new Color();

const withSignals = (geometry, { warmer: [cold, hot], albedo }, { ground, contrast }) => {
  const weights = geometry.attributes._heat;
  const colors = new Float32Array(weights.count * 3);
  for (let i = 0; i < weights.count; i++) signal(heat(ground + contrast * MathUtils.lerp(cold, hot, weights.getX(i))), albedo, color).toArray(colors, i * 3);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry.setAttribute('color', new BufferAttribute(colors, 3));
};

export const loadLibrary = async climate => {
  const { scene } = await new GLTFLoader().loadAsync('/models.glb');
  return Object.fromEntries(Object.entries(models).map(([id, model]) => {
    const [near, far] = ['near', 'far'].map(level => withSignals(scene.getObjectByName(`${id}_${level}`).geometry, model, climate));
    return [id, { near, far, detail: model.detail }];
  }));
};
