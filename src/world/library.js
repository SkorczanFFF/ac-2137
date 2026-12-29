import { BufferAttribute, Color, MathUtils } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { hasWindows, models, skins } from '../config/assets.js';
import { quality } from '../core/profile.js';
import { dress } from '../render/skin.js';
import { heat, sensorMaterial, signal } from '../render/thermal.js';
import { coverRoofs } from '../render/weather.js';
import { glaze } from '../render/windows.js';
import { withFacades } from './facades.js';

export const createModelMaterial = defines => {
  const material = sensorMaterial({ vertexColors: true, flatShading: true });
  return quality.detail ? dress(Object.assign(material, { defines })) : material;
};

const color = new Color();

const withSkin = (geometry, name, contrast) => {
  const marks = ['sky', 'patch', 'leaf', 'seam'].map(mark => skins[name][mark]);
  const skin = [marks.map(([celsius]) => celsius * contrast * (heat(1) - heat(0))), marks.map(([, shade]) => shade)];
  const { count } = geometry.attributes.position;
  ['skinWarmth', 'skinShade'].forEach((id, k) => geometry.setAttribute(id, new BufferAttribute(new Float32Array(count * 4).map((_, i) => skin[k][i % 4]), 4)));
};

const withSignals = (geometry, { warmer: [cold, hot], albedo, skin = 'building' }, { ground, contrast }) => {
  const weights = geometry.attributes._heat;
  const colors = new Float32Array(weights.count * 3);
  for (let i = 0; i < weights.count; i++) signal(heat(ground + contrast * MathUtils.lerp(cold, hot, weights.getX(i))), albedo, color).toArray(colors, i * 3);
  if (quality.detail) withSkin(geometry, skin, contrast);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry.setAttribute('color', new BufferAttribute(colors, 3));
};

export const loadLibrary = async (climate, isDeserted) => {
  const { scene } = await new GLTFLoader().loadAsync('/models.glb');
  const { light: { lit }, weather, ground } = climate;
  const roofed = () => weather?.snowRoofs ? coverRoofs(createModelMaterial({}), heat(ground)) : createModelMaterial({});
  const settled = roofed();
  const isGlazed = Boolean(lit) || isDeserted;
  const glazed = isGlazed && glaze(roofed(), lit ?? 0, isDeserted);
  return Object.fromEntries(Object.entries(models).map(([id, model]) => {
    const lived = isGlazed && hasWindows(id);
    const [near, far] = ['near', 'far'].map(level => {
      const { geometry } = scene.getObjectByName(`${id}_${level}`);
      return withSignals(lived ? withFacades(geometry) : geometry, model, climate);
    });
    return [id, { near, far, detail: model.detail, material: lived ? glazed : settled }];
  }));
};
