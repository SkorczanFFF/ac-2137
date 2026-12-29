import { Box3, BufferAttribute, BufferGeometry, DataTexture, Group, LinearFilter, Mesh, PlaneGeometry, RedFormat, Sphere, Vector3 } from 'three';
import { groundOrder, splash, widestDirt } from '../config/scene.js';
import { quality } from '../core/profile.js';
import { concrete, depthsOf, landDetail, roadDetail, seaDetail, shallows } from './detail.js';
import { createCracks } from './cracks.js';
import { createField } from './fields.js';
import { cutByHoles, freeze } from './frozen.js';
import { swellShader } from './lakes.js';
import { bank, depthInside } from './polygon.js';
import { createRails } from './rails.js';
import { createStreets } from './streets.js';
import { createStrip } from './strip.js';
import { drape, geometryOf, surfaceMaterial } from './surface.js';
import { createWildfire } from './wildfire.js';
import { createYard } from './yards.js';

const tiles = 16;
const seaMargin = 3000;
const lakeShelf = { dry: 2, deep: 8 };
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

const createLand = ({ heights, cells, size, sea }, climate, streets) => {
  const geometry = new PlaneGeometry(size, size, cells, cells).rotateX(-Math.PI / 2);
  heights.forEach((height, i) => geometry.attributes.position.setY(i, height));
  geometry.computeVertexNormals();
  const land = (quality.detail ? landDetail : plainLand)(climate, sea);
  const material = surfaceMaterial(streets ? streets.pave(land) : land);
  return Array.from({ length: tiles * tiles }, (_, i) => new Mesh(tileGeometry(geometry, cells, Math.floor(i / tiles), i % tiles), material));
};

const plainRoad = ({ road, contrast, albedo }, edge) => ({
  uniforms: { edge: { value: edge } },
  inputs: { side: 'float' },
  celsius: `${road.toFixed(1)} + ${contrast.toFixed(2)} * (fine * 0.5 + 1.6 * smoothstep(0.7, 0.2, abs(abs(side) - 1.4)))`,
  albedo: `${albedo.road.toFixed(3)} * (1.0 + fine * 0.05 - 0.3 * smoothstep(0.7, 0.2, abs(abs(side) - 1.4)))`,
  alpha: 'smoothstep(edge, edge - 2.0, abs(side) + grain(at / 5.0))',
});

const pavedRoad = (climate, width) => ({
  ...concrete(climate, 'vec2(side, along)'),
  uniforms: { edge: { value: width / 2 } },
  inputs: { side: 'float', along: 'float' },
  alpha: 'cover(side, edge, fwidth(side))',
});

const createRoad = (path, width, climate, streets, terrain) => {
  const edge = width / 2 + (quality.detail ? 1.6 : 1);
  const paint = cutByHoles(width > widestDirt ? pavedRoad(climate, width) : (quality.detail ? roadDetail : plainRoad)(climate, edge), terrain);
  const mesh = new Mesh(createStrip(path, edge, quality.detail ? Math.ceil(edge / 2) : 1), surfaceMaterial(streets ? streets.trim(paint) : paint));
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
  const { size, ice } = terrain;
  const cover = water => ice ? freeze(water, climate, terrain) : water;
  const geometry = new PlaneGeometry(size + seaMargin, size + seaMargin).rotateX(-Math.PI / 2);
  if (!quality.detail) return Object.assign(new Mesh(geometry, surfaceMaterial(cover(plainSea(climate, clock)))), ice && { dispose: ice.texture.dispose.bind(ice.texture) });
  const depths = createDepths(terrain);
  const mesh = new Mesh(geometry, surfaceMaterial(cover(seaDetail(climate, terrain.sea, clock, depthsOf(depths, terrain.cells / (terrain.cells + 1) / size)))));
  if (ice) mesh.material.depthWrite = true;
  return Object.assign(mesh, { renderOrder: ice ? groundOrder.ice : groundOrder.sea, dispose() { depths.dispose(); ice?.texture.dispose(); } });
};

const plainLake = (climate, clock) => {
  const { uniforms, celsius, albedo } = plainSea(climate, clock);
  return { uniforms, celsius, albedo, alpha: 'smoothstep(0.0, 0.3, depth + grain(at / 3.0) * 0.3)' };
};

const lakeGeometry = (land, terrain, { points, level, depth }) => {
  const [positions, depths] = [[], []];
  const indices = drape(terrain, points, bank, i => {
    const [x, z] = [land.getX(i), land.getZ(i)];
    positions.push(x, level, z);
    depths.push(level - land.getY(i));
    return depthInside(points, x, z) > (depth ? -bank : 0) && (!depth || depths.at(-1) > 0);
  });
  return geometryOf({ position: [positions, 3], normal: [depths.flatMap(() => [0, 1, 0]), 3], vertex_depth: [depths, 1] }, indices);
};

const createLake = (land, terrain, lake, climate, clock) => {
  const { prepare = '', uniforms, celsius, albedo, ...paint } = quality.detail ? seaDetail(climate, { depth: Math.min(lake.depth || lakeShelf.dry, lakeShelf.deep) }, clock, { uniforms: {}, measure: '' }) : plainLake(climate, clock);
  const water = {
    ...paint,
    inputs: { depth: 'float' },
    uniforms: { ...uniforms, ...lake.swell },
    rise: swellShader,
    prepare: `
      ${prepare}
      vec2 away = at - vec2(originX, originZ);
      float gap = length(away);
      float rush = step(0.01, gain) * step(gap * delay, age) * (1.0 - smoothstep(0.7, 1.3, (age - gap * delay) / fill));
      vec2 flow = away / max(gap, 1.0) * time;
      float churn = grain(at / 9.0 - flow * 0.9) + grain(at / 3.7 - flow * 2.0) * 0.8 + grain(vec2(atan(away.x, away.y) * 17.0, gap / 21.0 - time * 0.6)) * 0.7 * smoothstep(25.0, 90.0, gap);
      float foam = rush * smoothstep(-0.5, 1.1, churn + 1.4 * exp(-gap / 35.0) + 0.6 * smoothstep(1.2, 0.0, depth));
    `,
    celsius: `${celsius} + ${climate.contrast.toFixed(2)} * foam * 1.5`,
    albedo: `mix(${albedo}, ${splash.foam.albedo.toFixed(2)}, foam)`,
  };
  return Object.assign(new Mesh(lakeGeometry(land, terrain, lake), surfaceMaterial(water)), { renderOrder: groundOrder.sea });
};

export const createGround = (terrain, map) => {
  const { roads, sea, climate, fields = [], yards = [] } = map;
  const clock = { value: 0 };
  const streets = createStreets(terrain, map);
  const wildfire = terrain.wildfire = createWildfire(map, terrain, clock);
  const land = createLand(terrain, climate, streets);
  const group = new Group().add(...land);
  for (const field of fields) group.add(createField(land[0].geometry.attributes, terrain, field, climate, streets, wildfire));
  for (const [id, { width, surface, hidden }] of Object.entries(roads)) if (!surface && !hidden) group.add(createRoad(terrain.roads[id], width, climate, streets, terrain));
  for (const yard of yards) group.add(createYard(yard, climate, streets));
  for (const street of streets?.paint ?? []) group.add(street);
  if (streets) group.dispose = streets.dispose;
  if (Object.keys(terrain.rails).length) group.add(createRails(terrain.rails, climate));
  if (sea) group.add(createSea(terrain, climate, clock));
  for (const lake of terrain.lakes) group.add(createLake(land[0].geometry.attributes.position, terrain, lake, climate, clock));
  if (terrain.ice) group.add(createCracks(terrain, climate));
  return { group, clock, darken: streets?.darken, wildfire };
};
