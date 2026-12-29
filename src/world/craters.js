import { BufferAttribute, BufferGeometry, Mesh, PlaneGeometry, Vector3 } from 'three';
import { craters as rules, heavyBlast } from '../config/destruction.js';
import { groundOrder, splash } from '../config/scene.js';
import { quality } from '../core/profile.js';
import { cutByHoles } from './frozen.js';
import { surfaceMaterial } from './surface.js';
import { clearedAt, levelAt, normalAt, onWater, spanAt } from './terrain.js';

const lift = 0.08;
const up = new Vector3(0, 1, 0);
const land = { height: clearedAt, normal: (x, z) => normalAt(x, z, clearedAt), order: groundOrder.crater };
const sea = { height: levelAt, normal: () => up, order: groundOrder.foam };
const layout = { position: 3, normal: 3, vertex_spot: 2, vertex_born: 1, vertex_cooling: 1, vertex_seed: 1 };
const inputs = { spot: 'vec2', born: 'float', cooling: 'float', seed: 'float' };

const plainEdge = ({ water }) => ({ buried: water.toFixed(1), spread: '1.0 - smoothstep(0.5, 1.0, gap + spray * 0.5)' });

const crumbledEdge = ({ water, ground }) => ({
  buried: `mix(${water.toFixed(1)}, ${ground.toFixed(1)}, smoothstep(0.35, 0.95, gap))`,
  spread: '1.0 - smoothstep(0.5, 1.0, gap + spray * 0.4 + (grain(at * 2.6) + grain(at * 6.1) * 0.8) * smoothstep(0.4, 0.6, gap))',
});

const craterMaterial = ({ contrast, albedo }, { buried, spread }, clock, terrain) => surfaceMaterial(cutByHoles({
  uniforms: { time: clock },
  inputs,
  prepare: `
    vec2 outward = spot / max(length(spot), 0.001);
    float gap = length(spot) * (1.0 + grain(spot * 2.5 + seed) * 0.6);
    float pit = 1.0 - smoothstep(0.12, 0.45, gap);
    float rim = smoothstep(0.32, 0.45, gap) * (1.0 - smoothstep(0.48, 0.65, gap));
    float spray = grain(outward * 4.0 + seed) + 0.5;
    float embers = 0.5 * smoothstep(0.15, 0.4, grain(spot * 9.0 + seed));
    float warmth = max(pit, embers) * exp((born - time) / (cooling * mix(0.4, 1.0, pit)));
    float inside = smoothstep(0.02, 0.3, gap) * (1.0 - smoothstep(0.38, 0.48, gap));
    float outside = smoothstep(0.44, 0.52, gap) * (1.0 - smoothstep(0.55, 0.7, gap));
  `,
  celsius: `${buried} + ${contrast.toFixed(2)} * fine + ${rules.heat.toFixed(1)} * warmth`,
  albedo: `${albedo.land.toFixed(3)} * (0.7 + 0.9 * rim - 0.4 * pit + fine * 0.12)`,
  alpha: spread,
  slope: 'outward * (1.2 * inside - 0.7 * outside)',
}, terrain));

const foamMaterial = ({ water, contrast }, clock) => surfaceMaterial({
  uniforms: { time: clock },
  inputs,
  prepare: `
    float age = (time - born) / cooling;
    float gap = length(spot) / (1.0 - 0.7 * exp(-age * 7.0)) * (1.0 + grain(spot * 2.5 + seed) * 0.7);
    vec2 drift = at + time * vec2(0.12, 0.2);
    float lace = grain(drift * 0.8) + grain(drift * 2.1) * 0.8 + 0.35 * smoothstep(0.4, 0.8, gap);
  `,
  celsius: `${water.toFixed(1)} + ${splash.foam.warmth.toFixed(1)} + ${contrast.toFixed(2)} * fine`,
  albedo: `${splash.foam.albedo.toFixed(3)} * (1.0 + lace * 0.5)`,
  alpha: '(0.9 - 0.5 * age) * smoothstep(1.4 * age - 0.5, 1.4 * age - 0.1, lace) * (1.0 - smoothstep(0.75, 1.0, gap))',
});

const createLayer = (scene, material, segments, { height, normal, order }) => {
  const patch = new PlaneGeometry(2, 2, segments, segments).rotateX(-Math.PI / 2);
  const { count } = patch.attributes.position;
  const geometry = new BufferGeometry().setIndex(Array.from({ length: rules.count }, (_, slot) => Array.from(patch.index.array, i => i + slot * count)).flat());
  for (const [name, size] of Object.entries(layout)) geometry.setAttribute(name, new BufferAttribute(new Float32Array(rules.count * count * size), size));
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = order;
  scene.add(mesh);
  let next = 0;

  return (at, radius, { born, cooling, seed }) => {
    const start = next * count;
    next = (next + 1) % rules.count;
    for (let i = 0; i < count; i++) {
      const [u, , v] = patch.attributes.position.array.subarray(i * 3);
      const [x, z] = [at.x + u * radius, at.z + v * radius];
      const vertex = { position: [x, height(x, z) + lift, z], normal: [...normal(x, z)], vertex_spot: [u, v], vertex_born: [born], vertex_cooling: [cooling], vertex_seed: [seed] };
      for (const [name, values] of Object.entries(vertex)) geometry.attributes[name].set(values, (start + i) * layout[name]);
    }
    for (const attribute of Object.values(geometry.attributes)) {
      attribute.addUpdateRange(start * attribute.itemSize, count * attribute.itemSize);
      attribute.needsUpdate = true;
    }
  };
};

export const createCraters = (scene, { climate, sea: water, lakes }, terrain, clock) => {
  const material = craterMaterial(climate, (quality.detail ? crumbledEdge : plainEdge)(climate), clock, terrain);
  const [light, heavy] = [1, 4].map(segments => createLayer(scene, material, segments, land));
  const foam = (water || lakes) && createLayer(scene, foamMaterial(climate, clock), 1, sea);

  return {
    dig(at, blast) {
      if (onWater(at)) return foam(at, blast * splash.foam.size, { born: clock.value, cooling: splash.foam.life * Math.sqrt(blast), seed: Math.random() * 100 });
      if (spanAt(at.x, at.z) || at.y - clearedAt(at.x, at.z) > blast * rules.reach) return;
      const add = blast > heavyBlast ? heavy : light;
      add(at, blast * rules.size, { born: clock.value, cooling: rules.cooling * Math.sqrt(blast), seed: Math.random() * 100 });
    },
  };
};
