import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { existsSync } from 'node:fs';
import { MeshoptSimplifier } from 'meshoptimizer';
import { BoxGeometry } from 'three';
import { models } from '../src/config/assets.js';

const target = 'public/models.glb';
const source = file => 'assets-src/' + file;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const previous = await io.read(target);
const output = new Document();
const buffer = output.createBuffer();
const scene = output.createScene();

const smooth = (from, to, value) => {
  const k = Math.min(Math.max((value - from) / (to - from), 0), 1);
  return k * k * (3 - 2 * k);
};

const warmth = {
  none: () => 0,
  ground: ({ y }) => 1 - y,
  stern: ({ y, front }) => smooth(0.3, 0.45, -front) * smooth(0.2, 0.45, y),
  funnel: ({ y, front }) => (1 - smooth(0.2, 0.26, Math.abs(front))) * (smooth(0.45, 0.55, y) * 0.15 + smooth(0.62, 0.76, y) * (1 - smooth(0.88, 0.92, y)) * 0.85),
  top: ({ y }) => y,
  engine: ({ node, y, front }) => node.startsWith('wheel') ? 0.3 : smooth(0.15, 0.42, front) * (1 - smooth(0.55, 0.8, y)) + 0.04,
};
warmth.crowd = spot => Math.max(warmth.engine(spot), smooth(0.05, 0.2, -spot.front) * smooth(0.35, 0.6, spot.y) * 0.3);

const collect = document => document.getRoot().listNodes().filter(node => node.getMesh()).flatMap(node => {
  const m = node.getWorldMatrix();
  return node.getMesh().listPrimitives().flatMap(primitive => {
    const position = primitive.getAttribute('POSITION');
    const indices = primitive.getIndices();
    return Array.from({ length: (indices ?? position).getCount() }, (_, i) => {
      const [x, y, z] = position.getElement(indices ? indices.getScalar(i) : i, []);
      return { node: node.getName(), at: [0, 1, 2].map(k => m[k] * x + m[4 + k] * y + m[8 + k] * z + m[12 + k]) };
    });
  });
});

const boxCorners = ([x, y, z, width, height, depth, turn = 0, [wide, deep] = [1, 1]]) => {
  const box = new BoxGeometry(width, height, depth);
  const { position } = box.attributes;
  for (let i = 0; i < position.count; i++) if (position.getY(i) > 0) position.setX(i, position.getX(i) * wide).setZ(i, position.getZ(i) * deep);
  const corners = box.rotateY(turn).translate(x, y + height / 2, z).toNonIndexed().getAttribute('position');
  return Array.from({ length: corners.count }, (_, i) => ({ node: '', at: [corners.getX(i), corners.getY(i), corners.getZ(i)] }));
};

const load = async ({ file, boxes }) => {
  if (boxes) return { corners: boxes.flatMap(boxCorners), direction: 1 };
  const document = await io.read(source(file));
  const wheel = document.getRoot().listNodes().find(node => node.getName().startsWith('wheel-front'));
  return { corners: collect(document), direction: Math.sign(wheel?.getWorldTranslation()[2] ?? 1) };
};

const prepare = ({ corners, direction }, { fit, warm, sunk = 0 }) => {
  const min = [0, 1, 2].map(k => corners.reduce((n, c) => Math.min(n, c.at[k]), Infinity));
  const max = [0, 1, 2].map(k => corners.reduce((n, c) => Math.max(n, c.at[k]), -Infinity));
  const [[axis, meters] = []] = Object.entries(fit ?? {});
  const scale = axis ? meters / (max['xyz'.indexOf(axis)] - min['xyz'.indexOf(axis)]) : 1;
  const positions = [];
  const heats = [];
  const known = new Map();
  const indices = corners.map(({ node, at }) => {
    const point = [(at[0] - (min[0] + max[0]) / 2) * scale * direction, (at[1] - min[1]) * scale - sunk, (at[2] - (min[2] + max[2]) / 2) * scale * direction];
    const key = point.map(v => v.toFixed(3)).join();
    if (!known.has(key)) {
      known.set(key, heats.length);
      positions.push(...point);
      heats.push(warmth[warm]({ node, y: (at[1] - min[1]) / (max[1] - min[1]), front: point[2] / ((max[2] - min[2]) * scale) }));
    }
    return known.get(key);
  });
  const solid = indices.filter((_, i) => new Set(indices.slice(i - i % 3, i - i % 3 + 3)).size === 3);
  return { positions: new Float32Array(positions), heats: new Float32Array(heats), indices: new Uint32Array(solid) };
};

const simplify = ({ positions, heats, indices }, triangles) => {
  let reduced = indices.slice();
  if (reduced.length > triangles * 3) [reduced] = MeshoptSimplifier.simplify(indices, positions, 3, triangles * 3, 0.08);
  if (reduced.length > triangles * 3.6) [reduced] = MeshoptSimplifier.simplifySloppy(indices, positions, 3, null, triangles * 3, 0.3);
  reduced = reduced.slice();
  const [remap, count] = MeshoptSimplifier.compactMesh(reduced);
  const result = { positions: new Float32Array(count * 3), heats: new Float32Array(count), indices: reduced };
  remap.forEach((target, i) => {
    if (target === 0xffffffff) return;
    result.positions.set(positions.subarray(i * 3, i * 3 + 3), target * 3);
    result.heats[target] = heats[i];
  });
  return result;
};

const store = (name, { positions, heats, indices }) => {
  const primitive = output.createPrimitive()
    .setAttribute('POSITION', output.createAccessor().setType('VEC3').setArray(positions).setBuffer(buffer))
    .setAttribute('_HEAT', output.createAccessor().setType('SCALAR').setArray(heats).setBuffer(buffer))
    .setIndices(output.createAccessor().setType('SCALAR').setArray(new Uint16Array(indices)).setBuffer(buffer));
  scene.addChild(output.createNode(name).setMesh(output.createMesh(name).addPrimitive(primitive)));
};

const keep = name => {
  const [primitive] = previous.getRoot().listNodes().find(node => node.getName() === name).getMesh().listPrimitives();
  const [positions, heats, indices] = [primitive.getAttribute('POSITION'), primitive.getAttribute('_HEAT'), primitive.getIndices()].map(accessor => accessor.getArray());
  return { positions, heats, indices };
};

const build = async model => {
  const full = prepare(await load(model), model);
  return model.triangles.map(triangles => simplify(full, triangles));
};

await MeshoptSimplifier.ready;
for (const [id, model] of Object.entries(models)) {
  const names = ['near', 'far'].map(level => `${id}_${level}`);
  const isKept = !model.boxes && !existsSync(source(model.file));
  const levels = isKept ? names.map(keep) : await build(model);
  levels.forEach((level, i) => store(names[i], level));
  console.log(id, isKept ? 'kept' : 'built', levels.map(level => level.indices.length / 3).join(' / '));
}
await io.write(target, output);
