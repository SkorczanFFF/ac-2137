import { DynamicDrawUsage, InstancedMesh, Object3D, Sphere, Vector3 } from 'three';
import { models } from '../config/assets.js';
import { quality } from '../config/quality.js';
import { createRandom } from '../core/random.js';
import { addLod, addSectors } from '../render/visibility.js';
import { createCover } from './cover.js';
import { modelMaterial } from './library.js';
import { forestAt, heightAt, isWater, roadGap } from './terrain.js';

const sectorSize = 140;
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

const areas = ({ near, zone }, { size, roads }, random) => {
  if (zone) {
    const [x, z, radius] = zone;
    return [[Math.PI * radius ** 2, () => {
      const angle = random() * Math.PI * 2;
      const distance = Math.sqrt(random()) * radius;
      return { x: x + Math.cos(angle) * distance, z: z + Math.sin(angle) * distance };
    }]];
  }
  if (near) return Object.values(roads).map(road => [road.length * near * 2, () => road.at(random() * road.length, (random() - 0.5) * 2 * near)]);
  return [[size ** 2, () => ({ x: (random() - 0.5) * size, z: (random() - 0.5) * size })]];
};

const scatter = (layer, terrain, obstacles, random) => areas(layer, terrain, random).flatMap(([area, pick]) => {
  const placements = [];
  const count = Math.round(layer.density * area / 10000 * quality.vegetation);
  const wild = !layer.near && !layer.zone;
  for (let tries = count * 12; tries > 0 && placements.length < count; tries--) {
    const { x, z } = pick();
    if (wild && forestAt(x, z) < random() * 0.9 - 0.15) continue;
    if (roadGap(x, z) < layer.clear || isWater(x, z)) continue;
    if (obstacles.some(obstacle => Math.hypot(x - obstacle.x, z - obstacle.z) < obstacle.radius + 5)) continue;
    placements.push({ x, z, turn: random() * 6.28, scale: 0.55 + random() ** 2 * 0.95 });
  }
  return placements;
});

export const createObjects = (scene, library, terrain, { seed, objects, vegetation }) => {
  const random = createRandom(seed);
  const extent = new Vector3();
  const obstacles = objects.map(({ model, x, z }) => {
    library[model].near.boundingBox.getSize(extent);
    return { x, z, radius: Math.max(extent.x, extent.z) / 2 };
  });
  for (const [model, placements] of Map.groupBy(objects, object => object.model)) place(scene, library[model], placements);
  const covers = obstacles.map(obstacle => ({ ...obstacle }));
  for (const layer of vegetation) {
    const placements = scatter(layer, terrain, obstacles, random);
    place(scene, library[layer.model], placements);
    const { cover } = models[layer.model];
    if (cover) covers.push(...placements.map(({ x, z, scale }) => ({ x, z, radius: cover * scale })));
  }
  return { obstacles, cover: createCover(covers) };
};
