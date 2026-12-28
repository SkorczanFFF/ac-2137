import { BoxGeometry, Color, InstancedMesh, MathUtils, Matrix4, Quaternion, Vector3 } from 'three';
import { buildings, rubble as rules } from '../config/destruction.js';
import { quality } from '../core/profile.js';
import { heat, sensorMaterial, signal } from '../render/thermal.js';
import { isVisible, showInstances } from '../render/visibility.js';
import { grounded } from './terrain.js';

const up = new Vector3(0, 1, 0);
const local = new Vector3();
const away = new Vector3();
const tilt = new Quaternion();
const matrix = new Matrix4();
const color = new Color();
const jitter = amount => (Math.random() - 0.5) * amount;
const part = share => share * (0.45 + Math.random() * 0.5);
const thickness = () => MathUtils.lerp(...rules.thickness, Math.random());

const wallPanels = (size, height, piece) => [[size.x, size.z, 0], [size.z, size.x, 1]].flatMap(([length, depth, turned]) => {
  const columns = Math.max(1, Math.round(length / piece));
  const rows = Math.max(1, Math.round(height / piece));
  return Array.from({ length: columns * rows * 2 }, (_, i) => {
    const along = ((i % columns) + 0.5) / columns * length - length / 2;
    const row = Math.floor(i / columns) % rows;
    const across = (i < columns * rows ? 1 : -1) * depth * 0.48;
    const extent = [part(length / columns), part(height / rows), thickness()];
    return {
      at: turned ? [across, (row + 0.5) / rows * height, along] : [along, (row + 0.5) / rows * height, across],
      extent: turned ? extent.toReversed() : extent,
    };
  });
});

const roofSlabs = (size, height, piece) => {
  const columns = Math.max(1, Math.round(size.x / piece));
  const rows = Math.max(1, Math.round(size.z / piece));
  return Array.from({ length: columns * rows }, (_, i) => ({
    at: [((i % columns) + 0.5) / columns * size.x - size.x / 2, height + 0.6, (Math.floor(i / columns) + 0.5) / rows * size.z - size.z / 2],
    extent: [part(size.x / columns), thickness(), part(size.z / rows)],
  }));
};

const stubs = size => Array.from({ length: rules.stubs }, (_, i) => {
  const [length, depth] = i % 2 ? [size.z, size.x] : [size.x, size.z];
  const width = length * (0.12 + Math.random() * 0.25);
  const height = Math.min(0.6 + Math.random() * 1.8, size.y);
  const along = jitter(length - width);
  const across = (i % 4 < 2 ? 1 : -1) * depth * 0.48;
  return i % 2 ? { at: [across, height / 2, along], extent: [0.4, height, width] } : { at: [along, height / 2, across], extent: [width, height, 0.4] };
});

const bricks = size => Array.from({ length: rules.bricks }, () => ({
  at: [jitter(size.x), 0.2, jitter(size.z)],
  extent: [part(Math.min(2.4, size.x)), part(Math.min(1.4, size.y)), part(Math.min(1.8, size.z))],
  lean: 3,
}));

export const createRubble = (scene, physics, { ground, contrast }) => {
  const chunks = [];
  const mesh = new InstancedMesh(new BoxGeometry(1, 1, 1), sensorMaterial(), quality.chunks);
  mesh.setColorAt(0, color);
  mesh.frustumCulled = false;
  scene.add(mesh);

  const place = ({ x, z, turn }, { at, extent, lean = 0 }) => {
    const quaternion = new Quaternion().setFromAxisAngle(up, turn);
    const chunk = {
      position: local.set(...at).applyQuaternion(quaternion).add(grounded(x, z)).clone(),
      quaternion: quaternion.multiply(tilt.setFromAxisAngle(away.randomDirection(), lean * Math.random())),
      size: new Vector3(...extent),
      celsius: ground + contrast * MathUtils.lerp(...rules.warmth, Math.random()),
      glow: rules.glow * Math.random() ** 3,
      age: 0,
    };
    if (chunks.length === quality.chunks) chunks.shift();
    chunks.push(chunk);
    return chunk;
  };

  return {
    collapse(building, origin, push) {
      const size = building.box.getSize(new Vector3());
      const height = size.y * buildings[building.model].walls;
      const surface = 2 * (size.x + size.z) * height + size.x * size.z;
      const piece = Math.max(rules.smallest, Math.sqrt(surface / (quality.chunks / rules.share)));
      for (const still of [...stubs(size), ...bricks(size)]) place(building, still);
      for (const loose of [...wallPanels(size, height, piece), ...roofSlabs(size, height, piece)]) {
        const chunk = place(building, { ...loose, lean: 0.3 });
        away.subVectors(chunk.position, origin);
        const force = push * (0.2 + Math.random() * 0.8) / (1 + away.length() / 5);
        away.normalize().multiplyScalar(force).add(local.set(jitter(3), Math.random() * force * 0.6, jitter(3)));
        physics.launch(chunk, chunk.size, away);
      }
    },
    update(dt) {
      for (const chunk of chunks) chunk.age += dt;
    },
    draw() {
      let count = 0;
      for (const { position, quaternion, size, celsius, glow, age } of chunks) {
        if (!isVisible(position, 6)) continue;
        mesh.setMatrixAt(count, matrix.compose(position, quaternion, size));
        mesh.setColorAt(count, signal(heat(celsius + glow * Math.exp(-age / rules.cooling)), rules.albedo, color));
        count += 1;
      }
      showInstances(mesh, count);
    },
  };
};
