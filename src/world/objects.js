import { DynamicDrawUsage, InstancedMesh, Object3D, Sphere, Vector3 } from 'three';
import { models } from '../config/assets.js';
import { quality } from '../config/quality.js';
import { createRandom } from '../core/random.js';
import { addLod, addSectors } from '../render/visibility.js';
import { createCover } from './cover.js';
import { modelMaterial } from './library.js';
import { forestAt, heightAt, roadX, size } from './terrain.js';

const sectorSize = 140;
const coverBelt = 420;
const hectares = size * size / 10000;
const holder = new Object3D();

const toSectors = (placements, reach) => {
  const groups = Map.groupBy(placements, ({ x, z }) => Math.floor(x / sectorSize) + ':' + Math.floor(z / sectorSize));
  return [...groups.values()].map(group => {
    const matrices = new Float32Array(group.length * 16);
    const points = group.map(({ x, z, turn, scale = 1 }, i) => {
      holder.position.set(x, heightAt(x, z) - 0.15, z);
      holder.rotation.y = turn;
      holder.scale.setScalar(scale);
      holder.updateMatrix();
      holder.matrix.toArray(matrices, i * 16);
      return holder.position.clone();
    });
    const sphere = new Sphere().setFromPoints(points);
    sphere.radius += reach;
    return { sphere, matrices, visible: false };
  });
};

const place = (scene, { near, far, detail }, placements) => {
  const mesh = new InstancedMesh(far, modelMaterial, placements.length);
  const { center, radius } = near.boundingSphere;
  const largest = placements.reduce((most, { scale = 1 }) => Math.max(most, scale), 0);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);
  addLod(mesh, near, far, detail);
  addSectors(mesh, toSectors(placements, (center.length() + radius) * largest));
};

const scatter = ({ density, clear, within }, obstacles, random) => {
  const placements = [];
  const count = Math.round(density * (within ? size * within * 2 / 10000 : hectares) * quality.vegetation);
  while (placements.length < count) {
    const z = (random() - 0.5) * size;
    const x = within ? roadX(z) + (random() - 0.5) * 2 * within : (random() - 0.5) * size;
    if (Math.abs(x - roadX(z)) < clear || (!within && forestAt(x, z) < random() * 0.9 - 0.15)) continue;
    if (obstacles.some(obstacle => Math.hypot(x - obstacle.x, z - obstacle.z) < obstacle.radius + 5)) continue;
    placements.push({ x, z, turn: random() * 6.28, scale: 0.55 + random() ** 2 * 0.95 });
  }
  return placements;
};

export const createObjects = (scene, library, map) => {
  const random = createRandom(2137);
  const objects = map.objects.map(({ model, along, side, turn }) => ({ model, x: roadX(along) + side, z: along, turn }));
  const extent = new Vector3();
  const obstacles = objects.map(({ model, x, z }) => {
    library[model].near.boundingBox.getSize(extent);
    return { x, z, radius: Math.max(extent.x, extent.z) / 2 };
  });
  for (const [model, placements] of Map.groupBy(objects, object => object.model)) place(scene, library[model], placements);
  const covers = obstacles.map(obstacle => ({ ...obstacle }));
  for (const layer of map.vegetation) {
    const placements = scatter(layer, obstacles, random);
    place(scene, library[layer.model], placements);
    const { cover } = models[layer.model];
    if (cover) covers.push(...placements.filter(({ x, z }) => Math.abs(x - roadX(z)) < coverBelt).map(({ x, z, scale }) => ({ x, z, radius: cover * scale })));
  }
  return { obstacles, cover: createCover(covers) };
};
