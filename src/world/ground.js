import { Box3, BufferAttribute, BufferGeometry, Group, Mesh, PlaneGeometry, Sphere, Vector3 } from 'three';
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

const createLand = ({ heights, cells, size }, { ground, contrast, albedo }) => {
  const geometry = new PlaneGeometry(size, size, cells, cells).rotateX(-Math.PI / 2);
  heights.forEach((height, i) => geometry.attributes.position.setY(i, height));
  geometry.computeVertexNormals();
  const material = surfaceMaterial({
    celsius: `${ground.toFixed(1)} + ${contrast.toFixed(2)} * (grain(at / 190.0) * 3.5 + grain(at.yx / 61.0 + 7.0) * 4.0 + grain(at / 17.0) * 3.0 + fine)`,
    albedo: `${albedo.land.toFixed(3)} * (1.0 + grain(at / 17.0) * 0.6 - grain(at.yx / 61.0 + 7.0) * 0.8 + fine * 0.12)`,
  });
  return Array.from({ length: tiles * tiles }, (_, i) => new Mesh(tileGeometry(geometry, cells, Math.floor(i / tiles), i % tiles), material));
};

const createRoad = ({ samples, length, at }, width, { road, contrast, albedo }) => {
  const edge = width / 2 + 1;
  const positions = [];
  const sides = [];
  const indices = [];
  samples.forEach((_, i) => {
    for (const side of [-edge, 0, edge]) {
      const { x, z } = at(i / (samples.length - 1) * length, side);
      positions.push(x, heightAt(x, z) + 0.05, z);
      sides.push(side);
    }
    if (!i) return;
    const start = i * 3;
    for (const k of [0, 1]) indices.push(start + k - 3, start + k, start + k - 2, start + k, start + k + 1, start + k - 2);
  });
  const geometry = new BufferGeometry().setIndex(indices);
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('across', new BufferAttribute(new Float32Array(sides), 1));
  geometry.computeVertexNormals();
  return new Mesh(geometry, surfaceMaterial({
    across: true,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    celsius: `${road.toFixed(1)} + ${contrast.toFixed(2)} * (fine * 0.5 + 1.6 * smoothstep(0.7, 0.2, abs(abs(side) - 1.4)))`,
    albedo: `${albedo.road.toFixed(3)} * (1.0 + fine * 0.05 - 0.3 * smoothstep(0.7, 0.2, abs(abs(side) - 1.4)))`,
    alpha: `smoothstep(${edge.toFixed(2)}, ${(edge - 2).toFixed(2)}, abs(side) + grain(at / 5.0))`,
  }));
};

const createSea = (size, { water, contrast, albedo }, clock) => {
  const geometry = new PlaneGeometry(size + seaMargin, size + seaMargin).rotateX(-Math.PI / 2);
  return new Mesh(geometry, surfaceMaterial({
    uniforms: { time: clock },
    celsius: `${water.toFixed(1)} + ${contrast.toFixed(2)} * (grain(at / 90.0 + time * 0.02) * 1.6 + grain(at / vec2(9.0, 4.0) + time * vec2(0.25, 0.4)) * 1.2 + grain(at / vec2(3.0, 5.0) - time * 0.5) * 0.7)`,
    albedo: `${albedo.water.toFixed(3)} * (1.0 + grain(at / 60.0) * 0.8 + grain(at / vec2(5.0, 2.0) + time * vec2(0.3, 0.5)) * 1.2 + 2.2 * smoothstep(0.32, 0.46, grain(at / vec2(4.0, 1.5) + time * vec2(0.2, 0.35))))`,
  }));
};

export const createGround = (terrain, { roads, sea, climate }) => {
  const clock = { value: 0 };
  const group = new Group().add(...createLand(terrain, climate));
  for (const [id, { width }] of Object.entries(roads)) group.add(createRoad(terrain.roads[id], width, climate));
  if (sea) group.add(createSea(terrain.size, climate, clock));
  return { group, clock };
};
