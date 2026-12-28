import { Box3, BufferAttribute, BufferGeometry, DataTexture, Group, LinearFilter, Mesh, PlaneGeometry, RedFormat, Sphere, Vector3 } from 'three';
import { groundOrder } from '../config/scene.js';
import { quality } from '../core/profile.js';
import { landDetail, roadDetail, seaDetail, shallows } from './detail.js';
import { heightAt } from './terrain.js';
import { surfaceMaterial } from './surface.js';

const tiles = 16;
const seaMargin = 3000;
const point = new Vector3();

const tileGeometry = ({ attributes, index }, cells, row, column) => {
  const span = cells / tiles;
  const indices = new Uint32Array(span * span * 6);
  for (let i = 0; i < span; i++) {
    const start = ((row * span + i) * cells + column * span) * 6;
    indices.set(index.array.subarray(start, start + span * 6), i * span * 6);
  }
  const bounds = new Box3();
  for (let r = row * span; r <= (row + 1) * span; r++) {
    for (let c = column * span; c <= (column + 1) * span; c++) bounds.expandByPoint(point.fromBufferAttribute(attributes.position, r * (cells + 1) + c));
  }
  const tile = new BufferGeometry().setIndex(new BufferAttribute(indices, 1));
  tile.setAttribute('position', attributes.position).setAttribute('normal', attributes.normal);
  tile.boundingSphere = bounds.getBoundingSphere(new Sphere());
  return tile;
};

const plainLand = ({ ground, contrast, albedo }) => ({
  celsius: `${ground.toFixed(1)} + ${contrast.toFixed(2)} * (grain(at / 190.0) * 3.5 + grain(at.yx / 61.0 + 7.0) * 4.0 + grain(at / 17.0) * 3.0 + fine)`,
  albedo: `${albedo.land.toFixed(3)} * (1.0 + grain(at / 17.0) * 0.6 - grain(at.yx / 61.0 + 7.0) * 0.8 + fine * 0.12)`,
});

const createLand = ({ heights, cells, size, sea }, climate) => {
  const geometry = new PlaneGeometry(size, size, cells, cells).rotateX(-Math.PI / 2);
  heights.forEach((height, i) => geometry.attributes.position.setY(i, height));
  geometry.computeVertexNormals();
  const material = surfaceMaterial((quality.detail ? landDetail : plainLand)(climate, sea));
  return Array.from({ length: tiles * tiles }, (_, i) => new Mesh(tileGeometry(geometry, cells, Math.floor(i / tiles), i % tiles), material));
};

const plainRoad = ({ road, contrast, albedo }, width, edge) => ({
  uniforms: { edge: { value: edge } },
  inputs: { side: 'float' },
  celsius: `${road.toFixed(1)} + ${contrast.toFixed(2)} * (fine * 0.5 + 1.6 * smoothstep(0.7, 0.2, abs(abs(side) - 1.4)))`,
  albedo: `${albedo.road.toFixed(3)} * (1.0 + fine * 0.05 - 0.3 * smoothstep(0.7, 0.2, abs(abs(side) - 1.4)))`,
  alpha: 'smoothstep(edge, edge - 2.0, abs(side) + grain(at / 5.0))',
});

const createRoad = ({ samples, length, at }, width, climate) => {
  const edge = width / 2 + (quality.detail ? 1.6 : 1);
  const strips = quality.detail ? Math.ceil(edge / 2) : 1;
  const positions = [];
  const sides = [];
  const alongs = [];
  const indices = [];
  const row = strips * 2 + 1;
  samples.forEach((_, i) => {
    const along = i / (samples.length - 1) * length;
    for (let k = 0; k < row; k++) {
      const side = (k / strips - 1) * edge;
      const { x, z } = at(along, side);
      positions.push(x, heightAt(x, z) + 0.05, z);
      sides.push(side);
      alongs.push(along);
    }
    if (!i) return;
    const start = i * row;
    for (let k = 0; k < row - 1; k++) indices.push(start + k - row, start + k, start + k - row + 1, start + k, start + k + 1, start + k - row + 1);
  });
  const geometry = new BufferGeometry().setIndex(indices);
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('vertex_side', new BufferAttribute(new Float32Array(sides), 1));
  geometry.setAttribute('vertex_along', new BufferAttribute(new Float32Array(alongs), 1));
  geometry.computeVertexNormals();
  const mesh = new Mesh(geometry, surfaceMaterial((quality.detail ? roadDetail : plainRoad)(climate, width, edge)));
  mesh.renderOrder = groundOrder.road - 1 / width;
  return mesh;
};

const plainSea = ({ water, contrast, albedo }, clock) => ({
  uniforms: { time: clock },
  celsius: `${water.toFixed(1)} + ${contrast.toFixed(2)} * (grain(at / 90.0 + time * 0.02) * 1.6 + grain(at / vec2(9.0, 4.0) + time * vec2(0.25, 0.4)) * 1.2 + grain(at / vec2(3.0, 5.0) - time * 0.5) * 0.7)`,
  albedo: `${albedo.water.toFixed(3)} * (1.0 + grain(at / 60.0) * 0.8 + grain(at / vec2(5.0, 2.0) + time * vec2(0.3, 0.5)) * 1.2 + 2.2 * smoothstep(0.32, 0.46, grain(at / vec2(4.0, 1.5) + time * vec2(0.2, 0.35))))`,
});

const createDepths = ({ heights, cells }) => {
  const levels = Uint8Array.from(heights, height => Math.min(Math.max((height + shallows) / (shallows * 2), 0), 1) * 255);
  const texture = new DataTexture(levels, cells + 1, cells + 1, RedFormat);
  return Object.assign(texture, { magFilter: LinearFilter, minFilter: LinearFilter, needsUpdate: true });
};

const createSea = (terrain, climate, clock) => {
  const { size } = terrain;
  const geometry = new PlaneGeometry(size + seaMargin, size + seaMargin).rotateX(-Math.PI / 2);
  if (!quality.detail) return new Mesh(geometry, surfaceMaterial(plainSea(climate, clock)));
  const depths = createDepths(terrain);
  const mesh = new Mesh(geometry, surfaceMaterial(seaDetail(climate, terrain.sea, clock, depths, terrain.cells / (terrain.cells + 1) / size)));
  return Object.assign(mesh, { renderOrder: groundOrder.sea, dispose: () => depths.dispose() });
};

export const createGround = (terrain, { roads, sea, climate }) => {
  const clock = { value: 0 };
  const group = new Group().add(...createLand(terrain, climate));
  for (const [id, { width }] of Object.entries(roads)) group.add(createRoad(terrain.roads[id], width, climate));
  if (sea) group.add(createSea(terrain, climate, clock));
  return { group, clock };
};
