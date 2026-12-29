import { DataTexture, LinearFilter, Mesh, RGFormat } from 'three';
import { cityLights, groundOrder, street as rules } from '../config/scene.js';
import { quality } from '../core/profile.js';
import { power } from '../render/thermal.js';
import { createStrip } from './strip.js';
import { surfaceMaterial } from './surface.js';

const { lamp } = cityLights;
const cells = quality.detail ? 2048 : 1024;
const far = 1000;
const decimal = value => value.toFixed(3);

const alongStreet = ({ samples, nearest, at, length }, { width, lamps, tram }) => ({
  width, lamps, tram, at, length, samples,
  gap: spot => nearest(spot).gap - width / 2,
  parts: samples.slice(1).map((end, i) => [samples[i], end]),
  poles: step => Array.from({ length: Math.floor(length / step) }, (_, i) => {
    const side = (i % 2 ? 1 : -1) * width / 2;
    const along = (i + 0.5) * step;
    return [at(along, side + Math.sign(side)), at(along, side - Math.sign(side) * lamp.arm)];
  }),
});

const aroundSquare = ({ x, z, radius, island = 0, lamps }) => ({
  width: radius * 2, lamps, island: { x, z, radius: island },
  gap: spot => Math.hypot(spot.x - x, spot.z - z) - radius,
  parts: [[{ x, z }, { x, z }]],
  poles: step => {
    const count = Math.round(2 * Math.PI * radius / step);
    return Array.from({ length: count }, (_, i) => [radius + 1, radius - lamp.arm].map(reach => ({ x: x + Math.cos(i / count * 2 * Math.PI) * reach, z: z + Math.sin(i / count * 2 * Math.PI) * reach })));
  },
});

const lampsOf = (shapes, size) => shapes.filter(({ lamps }) => lamps).flatMap(shape => shape.poles(shape.width > lamp.narrow ? lamp.step : lamp.step * 2)
  .filter(([{ x, z }]) => Math.max(Math.abs(x), Math.abs(z)) < size / 2 && shapes.every(other => other === shape || other.gap({ x, z }) > lamp.apart)));

const visitCells = size => (left, right, top, bottom, draw) => {
  const cell = size / cells;
  const [from, to, first, last] = [left, right, top, bottom].map(edge => Math.min(Math.max(Math.floor((edge + size / 2) / cell), 0), cells - 1));
  for (let row = first; row <= last; row++) {
    for (let column = from; column <= to; column++) draw(row * cells + column, (column + 0.5) * cell - size / 2, (row + 0.5) * cell - size / 2);
  }
};

const measureKerbs = (shapes, visit) => {
  const kerbs = new Float32Array(cells * cells).fill(rules.reach);
  const [outX, outZ, own, ownX, ownZ] = Array.from({ length: 5 }, () => new Float32Array(cells * cells));
  own.fill(Infinity);

  for (const shape of shapes) {
    const { width, parts, samples = [] } = shape;
    const touched = [];
    const reach = width / 2 + rules.reach;
    const open = [samples.slice(0, 2), samples.slice(-2).reverse()].filter(([tip]) => tip && shapes.every(other => other === shape || other.gap(tip) > 0));
    for (const [a, b] of parts) {
      const [dx, dz] = [b.x - a.x, b.z - a.z];
      const span = dx * dx + dz * dz || 1;
      visit(Math.min(a.x, b.x) - reach, Math.max(a.x, b.x) + reach, Math.min(a.z, b.z) - reach, Math.max(a.z, b.z) + reach, (i, x, z) => {
        const share = Math.min(Math.max(((x - a.x) * dx + (z - a.z) * dz) / span, 0), 1);
        const [offX, offZ] = [x - a.x - dx * share, z - a.z - dz * share];
        const distance = Math.sqrt(offX * offX + offZ * offZ);
        if (distance > reach || distance - width / 2 >= own[i]) return;
        if (open.some(([tip, back]) => (x - tip.x) * (tip.x - back.x) + (z - tip.z) * (tip.z - back.z) > 0 && Math.hypot(x - tip.x, z - tip.z) < reach)) return;
        if (own[i] === Infinity) touched.push(i);
        own[i] = distance - width / 2;
        ownX[i] = offX / (distance || 1);
        ownZ[i] = offZ / (distance || 1);
      });
    }
    for (const i of touched) {
      const bend = rules.corner * (1 - outX[i] * ownX[i] - outZ[i] * ownZ[i]) / 2;
      const fill = Math.max(bend - Math.abs(kerbs[i] - own[i]), 0) ** 2 / (bend * 4 || 1);
      if (own[i] < kerbs[i]) [kerbs[i], outX[i], outZ[i]] = [own[i], ownX[i], ownZ[i]];
      kerbs[i] -= fill;
      own[i] = Infinity;
    }
  }
  for (const { island } of shapes) {
    if (!island?.radius) continue;
    const { x: midX, z: midZ, radius } = island;
    visit(midX - radius * 2, midX + radius * 2, midZ - radius * 2, midZ + radius * 2, (i, x, z) => { kerbs[i] = Math.max(kerbs[i], radius - Math.hypot(x - midX, z - midZ)); });
  }
  return kerbs;
};

const createField = (shapes, pools, size) => {
  const visit = visitCells(size);
  const light = new Float32Array(cells * cells);
  const levels = new Uint8Array(cells * cells * 2);
  measureKerbs(shapes, visit).forEach((gap, i) => { levels[i * 2] = Math.round((Math.min(Math.max(gap / rules.reach, -1), 1) + 1) * 127.5); });
  const shine = ({ x: midX, z: midZ }, power) => visit(midX - lamp.reach, midX + lamp.reach, midZ - lamp.reach, midZ + lamp.reach, (i, x, z) => {
    const spread = ((x - midX) ** 2 + (z - midZ) ** 2) / lamp.reach ** 2;
    if (spread >= 1) return;
    light[i] += power * (1 + spread * (lamp.reach / lamp.height) ** 2) ** -1.5 * (1 - spread);
    levels[i * 2 + 1] = Math.round(Math.min(Math.max(light[i], 0) / lamp.most, 1) * 255);
  });
  for (const pool of pools) shine(pool, 1);

  const texture = Object.assign(new DataTexture(levels, cells, cells, RGFormat), { magFilter: LinearFilter, minFilter: LinearFilter, needsUpdate: true });
  return {
    texture,
    darken(index) {
      shine(pools[index], -1);
      texture.needsUpdate = true;
    },
  };
};

const markJunctions = (shape, others) => {
  const { at, length, samples, width } = shape;
  const steps = (samples.length - 1) * 2;
  const step = length / steps;
  const [gate, walk] = [0, 1].map(() => new Float32Array(steps + 1).fill(far));
  for (const other of others) {
    for (let i = 0; i <= steps; i++) {
      const free = other.gap(at(i * step)) - width / 2;
      if (free > 0) i += Math.floor(free / step);
      else if ([-1, -0.5, 0, 0.5, 1].some(share => other.gap(at(i * step, share * width / 2)) < 0)) {
        gate[i] = 0;
        if (other.width > width * rules.crossing) walk[i] = 0;
      }
    }
  }
  for (const line of [gate, walk]) {
    for (let i = 1; i <= steps; i++) line[i] = Math.min(line[i], line[i - 1] + step);
    for (let i = steps - 1; i >= 0; i--) line[i] = Math.min(line[i], line[i + 1] + step);
  }
  return { gate: gate.filter((_, i) => i % 2 === 0), walk: walk.filter((_, i) => i % 2 === 0) };
};

const look = size => `
  vec2 street = texture2D(streets, at / ${size.toFixed(1)} + 0.5).rg;
  float kerb = (street.r * 2.0 - 1.0) * ${decimal(rules.reach)};
`;
const glow = `${decimal(lamp.level * lamp.most)} * street.g * power`;

const createPaint = (shape, others, { road, contrast, albedo }, size, streets) => {
  const { width, tram } = shape;
  const edge = width / 2;
  const { lane, dash, zebra } = rules;
  const { gauge, apart, bed } = rules.tram;
  const mesh = new Mesh(createStrip(shape, edge, Math.ceil(edge / (quality.detail ? 2 : 4)), markJunctions(shape, others)), surfaceMaterial({
    uniforms: { streets, power, rim: { value: edge }, tram: { value: Number(Boolean(tram)) } },
    inputs: { side: 'float', along: 'float', gate: 'float', walk: 'float' },
    prepare: `
      ${look(size)}
      float pixel = fwidth(side);
      float run = fwidth(along);
      float inner = tram * ${decimal(bed)};
      float row = (abs(side) - inner) / ${decimal(lane)};
      float rows = floor((rim - inner) / ${decimal(lane)});
      float dashes = cover((fract(along / ${decimal(dash * 3)}) - 0.5) * ${decimal(dash * 3)}, ${decimal(dash / 2)}, run);
      float middle = mix(cover(side, 0.1, pixel) * dashes, cover(abs(side) - 0.22, 0.09, pixel), step(${decimal(lane * 2)}, rim));
      float line = max(middle * (1.0 - tram), cover((row - floor(row + 0.5)) * ${decimal(lane)}, 0.08, pixel) * dashes * step(0.5, row) * step(row, rows - 0.5));
      float stripes = cover(walk - ${decimal(zebra[0] + zebra[1] / 2)}, ${decimal(zebra[1] / 2)}, run) * cover(fract(side) - 0.5, 0.25, pixel) * step(abs(side), rim - 0.4);
      float white = 0.85 * max(line * smoothstep(0.5, 1.0, gate) * smoothstep(${decimal(zebra[0] + zebra[1] + 1)}, ${decimal(zebra[0] + zebra[1] + 1.5)}, walk), stripes);
      float rail = tram * cover(abs(abs(side) - ${decimal(apart / 2)}) - ${decimal(gauge / 2)}, 0.07, pixel);
      float slabs = tram * 0.6 * step(abs(side), ${decimal(bed - 0.2)});
      float tracks = 0.35 * step(0.0, row) * step(row, rows) * smoothstep(0.3, 0.1, abs(abs(fract(row) - 0.5) - 0.22)) * smoothstep(0.0, 4.0, gate);
      float mark = max(white, rail);
    `,
    celsius: `${decimal(road)} + ${decimal(contrast)} * (fine * 0.3 + mix(mix(1.6, -1.5, step(0.01, slabs)), mix(-2.0, -4.0, step(white, rail)), step(0.01, mark)))`,
    albedo: `mix(${decimal(albedo.road)} * mix(0.8, 1.35, step(0.01, slabs)), mix(0.5, 0.3, step(white, rail)), step(0.01, mark)) * (1.0 + fine * 0.05)`,
    alpha: 'max(mark, max(slabs, tracks)) * step(kerb, 0.0)',
    glow,
  }));
  return Object.assign(mesh, { renderOrder: groundOrder.road });
};

const roadsWith = (terrain, roads, isWanted) => Object.entries(roads).filter(([, road]) => isWanted(road)).map(([id, road]) => alongStreet(terrain.roads[id], road));
const streetsOf = (terrain, roads) => roadsWith(terrain, roads, ({ surface }) => surface);
const lampsOn = (terrain, { size, roads, squares = [] }) => lampsOf([...roadsWith(terrain, roads, ({ surface, lamps }) => surface || lamps), ...squares.map(aroundSquare)], size);

export const lampPosts = (terrain, map) => lampsOn(terrain, map)
  .map(([{ x, z }, pool]) => ({ x, z, turn: Math.atan2(pool.x - x, pool.z - z), scale: 1 }));

export const createStreets = (terrain, map) => {
  const { size, roads, squares = [], climate } = map;
  const streets = streetsOf(terrain, roads);
  const shapes = [...streets, ...squares.map(aroundSquare)];
  const pools = lampsOn(terrain, map).map(([, pool]) => pool);
  if (!shapes.length && !pools.length) return null;
  const { texture, darken } = createField(shapes, pools, size);
  const uniform = { value: texture };
  const { road, ground, contrast, albedo } = climate;
  const { pavement, edge } = rules;
  const wear = quality.detail ? 'close.r * 0.5 + middle.a * 0.4' : 'fine';
  const rows = quality.detail ? '1.0 - 0.18 * cover(fract(kerb) - 0.5, 0.04, soft)' : '1.0';

  return {
    paint: streets.map(shape => createPaint(shape, shapes.filter(other => other !== shape), climate, size, uniform)),
    darken,
    dispose: () => texture.dispose(),
    pave: ({ uniforms, helpers, prepare = '', celsius, albedo: brightness, slope }) => ({
      helpers,
      uniforms: { ...uniforms, streets: uniform, power },
      prepare: `
        ${prepare}
        ${look(size)}
        float soft = fwidth(kerb) + 0.01;
        float paved = clamp(0.5 - (kerb - ${decimal(pavement)}) / soft, 0.0, 1.0);
        float asphalt = clamp(0.5 - kerb / soft, 0.0, 1.0);
        float stones = cover(kerb - ${decimal(edge / 2)}, ${decimal(edge / 2)}, soft);
        float gutter = cover(kerb + ${decimal(edge)}, ${decimal(edge)}, soft);
        float wear = ${wear};
      `,
      celsius: `mix(${celsius}, mix(${decimal((road + ground) / 2)}, ${decimal(road)}, asphalt) + ${decimal(contrast)} * (wear * 0.5 - stones * 1.5), paved)`,
      albedo: `mix(${brightness}, ${decimal(albedo.road)} * mix(1.9 * (${rows}), 1.0, asphalt) * (1.0 + wear * 0.06 + stones * 0.5 - gutter * 0.25), paved)`,
      slope: slope && `(${slope}) * (1.0 - 0.8 * paved)`,
      glow,
    }),
    trim: ({ uniforms, prepare = '', alpha, ...rest }) => ({
      ...rest, uniforms: { ...uniforms, streets: uniform, power }, prepare: prepare + look(size), alpha: `(${alpha}) * smoothstep(${decimal(pavement)}, ${decimal(pavement + 0.3)}, kerb)`, glow,
    }),
  };
};
