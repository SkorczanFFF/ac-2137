import { BufferAttribute, InstancedMesh, MathUtils, Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { models } from '../config/assets.js';
import { quality } from '../config/quality.js';
import { addLod } from '../render/lod.js';
import { createRandom } from '../core/random.js';
import { heat, heatMaterial } from '../render/thermal.js';
import { forestAt, heightAt, roadX } from './terrain.js';

const material = heatMaterial(0, { color: 0xffffff, vertexColors: true, flatShading: true });
const holder = new Object3D();
const forestSize = 1300;

const withHeat = (geometry, [cold, hot]) => {
  const weights = geometry.attributes._heat;
  const colors = new Float32Array(weights.count * 3);
  for (let i = 0; i < weights.count; i++) colors.fill(heat(MathUtils.lerp(cold, hot, weights.getX(i))), i * 3, i * 3 + 3);
  return geometry.setAttribute('color', new BufferAttribute(colors, 3));
};

const place = (scene, library, id, placements) => {
  const { temperature, detail } = models[id];
  const [near, far] = ['near', 'far'].map(level => withHeat(library.getObjectByName(`${id}_${level}`).geometry, temperature));
  const mesh = new InstancedMesh(far, material, placements.length);
  placements.forEach(({ x, z, turn, scale = 1 }, i) => {
    holder.position.set(x, heightAt(x, z) - 0.15, z);
    holder.rotation.y = turn;
    holder.scale.setScalar(scale);
    holder.updateMatrix();
    mesh.setMatrixAt(i, holder.matrix);
  });
  mesh.frustumCulled = false;
  scene.add(mesh);
  addLod(mesh, near, far, detail);
};

const scatter = ({ count, clear }, random) => {
  const placements = [];
  while (placements.length < count * quality.vegetation) {
    const x = (random() - 0.5) * forestSize;
    const z = (random() - 0.5) * forestSize;
    if (Math.abs(x - roadX(z)) > clear && forestAt(x, z) > random() * 0.5 - 0.1) placements.push({ x, z, turn: random() * 6.28, scale: 0.75 + random() * 0.6 });
  }
  return placements;
};

export const createObjects = async (scene, map) => {
  const { scene: library } = await new GLTFLoader().loadAsync('/models.glb');
  const random = createRandom(2137);
  for (const layer of map.vegetation) place(scene, library, layer.model, scatter(layer, random));
  for (const [id, objects] of Object.entries(Object.groupBy(map.objects, object => object.model))) {
    place(scene, library, id, objects.map(({ along, side, turn }) => ({ x: roadX(along) + side, z: along, turn })));
  }
};
