import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { existsSync } from 'node:fs';
import { MeshoptSimplifier } from 'meshoptimizer';
import { models } from '../src/config/assets.js';
import { buildModel, createMesh } from '../src/models/geometry.js';
import { fingerprint } from './fingerprint.mjs';

const target = 'public/models.glb';
const source = file => 'assets-src/' + file;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const previous = await io.read(target);
const output = new Document();
const buffer = output.createBuffer();
const scene = output.createScene();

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

const loadPack = async model => {
  const document = await io.read(source(model.file));
  const wheel = document.getRoot().listNodes().find(node => node.getName().startsWith('wheel-front'));
  const mesh = createMesh(collect(document), model, { direction: Math.sign(wheel?.getWorldTranslation()[2] ?? 1) });
  return [mesh, mesh];
};

const simplify = ({ positions, heats, indices }, triangles) => {
  let reduced = indices.slice();
  if (reduced.length > triangles * 3) [reduced] = MeshoptSimplifier.simplify(indices, positions, 3, triangles * 3, 0.3);
  const isTorn = reduced.length > triangles * 3.6;
  if (isTorn) [reduced] = MeshoptSimplifier.simplifySloppy(indices, positions, 3, null, triangles * 3, 0.3);
  reduced = reduced.slice();
  const [remap, count] = MeshoptSimplifier.compactMesh(reduced);
  const result = { positions: new Float32Array(count * 3), heats: new Float32Array(count), indices: reduced, drawn: indices.length / 3, isTorn };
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

const build = async model => (model.shapes ? buildModel(model) : await loadPack(model)).map((mesh, i) => simplify(mesh, model.triangles[i]));

await MeshoptSimplifier.ready;
for (const [id, model] of Object.entries(models)) {
  const names = ['near', 'far'].map(level => `${id}_${level}`);
  const isKept = !model.shapes && !existsSync(source(model.file));
  const levels = isKept ? names.map(keep) : await build(model);
  levels.forEach((level, i) => store(names[i], level));
  const warnings = model.shapes ? levels.flatMap(({ drawn, isTorn }, i) => isTorn ? [`${names[i]} has ${drawn} triangles instead of ${model.triangles[i]} and gets torn: mark small shapes as fine`] : []) : [];
  console.log(id, isKept ? 'kept' : 'built', levels.map(level => level.indices.length / 3).join(' / '), ...warnings);
}
output.getRoot().setExtras({ inputs: fingerprint() });
await io.write(target, output);
