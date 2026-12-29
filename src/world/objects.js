import { BufferAttribute, DynamicDrawUsage, InstancedMesh, Matrix4, Object3D, Sphere } from 'three';
import { models } from '../config/assets.js';
import { buildings } from '../config/destruction.js';
import { vehicles } from '../config/vehicles.js';
import { groupBy } from '../core/group.js';
import { createRandom } from '../core/random.js';
import { addLod, addSectors, moveInstance } from '../render/visibility.js';
import { stretchOf } from '../render/windows.js';
import { createCover } from './cover.js';
import { hullOf } from './hull.js';
import { depthInside } from './polygon.js';
import { lampPosts } from './streets.js';
import { footing, forestAt, heightAt, isIce, isSea, laySpans, roadGap, sunken } from './terrain.js';

const sectorSize = 140;
const verge = 2;
const settling = 0.15;
const golden = (Math.sqrt(5) - 1) / 2;
const drafts = Object.fromEntries(Object.values(vehicles).filter(({ afloat }) => afloat).map(({ model, draft }) => [model, draft]));
const holder = new Object3D();
const hidden = new Matrix4().makeScale(0, 0, 0);

const toSectors = (placements, reach) => {
  const groups = groupBy(placements, ({ x, z }) => Math.floor(x / sectorSize) + ':' + Math.floor(z / sectorSize));
  return [...groups.values()].map(group => {
    const sector = { matrices: new Float32Array(group.length * 16), visible: false, moved: false };
    const points = group.map((placement, i) => {
      const { x, z, turn, scale, lit, settled } = placement;
      holder.position.set(x, footing(x, z, settled), z);
      holder.rotation.y = turn;
      holder.scale.setScalar(scale).y *= stretchOf(lit);
      holder.updateMatrix();
      holder.matrix.toArray(sector.matrices, i * 16);
      Object.assign(placement, { sector, slot: i });
      return holder.position.clone();
    });
    sector.sphere = new Sphere().setFromPoints(points);
    sector.sphere.radius += reach;
    return sector;
  });
};

const place = (scene, { near, far, detail, material }, placements) => {
  const mesh = new InstancedMesh(far, material, placements.length);
  const { center, radius } = near.boundingSphere;
  const largest = placements.reduce((most, { scale }) => Math.max(most, scale), 0);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);
  addLod(mesh, near, far, detail);
  addSectors(mesh, toSectors(placements, (center.length() + radius) * largest + (placements[0]?.rises ?? 0)));
};

const areas = ({ near, zone }, { size, roads }) => {
  if (zone) {
    const [x, z, radius] = zone;
    return [[Math.PI * radius ** 2, random => {
      const angle = random() * Math.PI * 2;
      const distance = Math.sqrt(random()) * radius;
      return { x: x + Math.cos(angle) * distance, z: z + Math.sin(angle) * distance };
    }]];
  }
  if (near) return Object.values(roads).map(road => [road.length * near * 2, random => road.at(random() * road.length, (random() - 0.5) * 2 * near)]);
  return [[size ** 2, random => ({ x: (random() - 0.5) * size, z: (random() - 0.5) * size })]];
};

const scatter = (layer, terrain, obstacles, fields, seed) => areas(layer, terrain).flatMap(([area, pick], i) => {
  const random = createRandom(seed + i * 7919);
  const placements = [];
  const wild = !layer.near && !layer.zone;
  const wide = Object.values(terrain.roads).filter(({ width }) => width / 2 > layer.clear);
  const count = Math.round(layer.density * area / 10000);
  for (let tries = count * 12; tries > 0 && placements.length < count; tries--) {
    const { x, z } = pick(random);
    const [luck, turn, size] = [random(), random(), random()];
    if (wild && forestAt(x, z) < luck * 0.9 - 0.15) continue;
    if (roadGap(x, z) < layer.clear || isSea(x, z) || wide.some(({ width, nearest }) => nearest({ x, z }).gap < width / 2 + verge)) continue;
    if (fields.some(({ points }) => depthInside(points, x, z) > 0)) continue;
    if (obstacles.some(obstacle => (x - obstacle.x) ** 2 + (z - obstacle.z) ** 2 < (obstacle.radius + 5) ** 2)) continue;
    placements.push({ x, z, turn: turn * 6.28, scale: 0.55 + size ** 2 * 0.95 });
  }
  return placements;
});

const unlit = geometry => {
  const { color } = geometry.attributes;
  if (!color) return geometry;
  const coldest = color.array.reduce((least, value, i) => i % 3 ? least : Math.min(least, value), Infinity);
  return geometry.clone().setAttribute('color', new BufferAttribute(color.array.map((value, i) => i % 3 ? value : coldest), 3));
};

const placePosts = (scene, model, lamps) => {
  const posts = lamps.map((lamp, index) => ({ ...lamp, lamp, index, box: model.near.boundingBox, radius: model.near.boundingBox.max.x }));
  if (!lamps.length) return posts;
  place(scene, model, lamps);
  place(scene, { ...model, near: unlit(model.near), far: unlit(model.far) }, posts);
  posts.forEach(post => moveInstance(post, hidden));
  return posts;
};

const isFrozenIn = ({ model, x, z }) => drafts[model] && isIce(x, z);
const moored = ({ model, x, z }, box) => ({ ...hullOf(box), draft: drafts[model], settled: heightAt(x, z) - sunken + drafts[model] });

export const createObjects = (scene, library, terrain, map) => {
  const { seed, objects, vegetation, fields = [] } = map;
  const obstacles = objects.map((object, i) => {
    const box = library[object.model].near.boundingBox;
    const { deck, hoist, long, rises, frame, blaze } = buildings[object.model] ?? {};
    return { health: Infinity, ...object, ...buildings[object.model], ...blaze && { fire: Infinity }, scale: 1, box, radius: Math.max(box.max.x, box.max.z), alive: true, left: 1, solid: !deck && !hoist, ...frame && { hull: hullOf(box).hull, settled: i * golden % 1 * settling }, ...(long || rises) && hullOf(box), ...isFrozenIn(object) && moored(object, box) };
  });
  laySpans(obstacles.filter(({ rises }) => rises));
  for (const obstacle of obstacles) obstacle.level = obstacle.draft ? -obstacle.draft : heightAt(obstacle.x, obstacle.z);
  for (const [model, placements] of groupBy(obstacles, object => object.model)) place(scene, library[model], placements);
  const posts = placePosts(scene, library.lamp, lampPosts(terrain, map));
  const covers = [...obstacles];
  for (const [i, layer] of vegetation.entries()) {
    const { model } = layer;
    const { cover = 0 } = models[model];
    const box = library[model].near.boundingBox;
    const placements = scatter(layer, terrain, obstacles, fields, seed + i * 101).map(spot => ({ ...spot, model, box, radius: cover * spot.scale, solid: true }));
    place(scene, library[model], placements);
    if (cover) placements.forEach(placement => covers.push(placement));
  }
  return { obstacles, cover: createCover(covers), posts };
};
