import { CapsuleGeometry, InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, Vector3 } from 'three';
import { lights } from '../config/scene.js';
import { glowing } from '../render/blending.js';
import { signal } from '../render/thermal.js';
import { isVisible, showInstances, visibleWidth } from '../render/visibility.js';

const up = new Vector3(0, 1, 0);
const position = new Vector3();
const direction = new Vector3();
const scale = new Vector3();
const quaternion = new Quaternion();
const matrix = new Matrix4();
const capacity = 500;

export const createTracers = scene => {
  const flying = new Set();
  const geometry = new CapsuleGeometry(0.5, 1, 1, 6).scale(1, 0.5, 1);
  const [bright, shaded] = [{ ...glowing, color: signal(1, lights.tracer) }, { color: signal(0, 0) }].map(look => {
    const mesh = new InstancedMesh(geometry, new MeshBasicMaterial(look), capacity);
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  });

  return {
    isIdle: () => !flying.size,
    add({ from, to, velocity, flight = from.distanceTo(to) / velocity, size, dark, arrive }) {
      flying.add({ from, to, size, arrive, age: 0, flight, mesh: dark ? shaded : bright });
    },
    update(dt) {
      for (const tracer of flying) {
        tracer.age += dt;
        if (tracer.age < tracer.flight) continue;
        flying.delete(tracer);
        tracer.arrive();
      }
    },
    draw() {
      const counts = new Map([[bright, 0], [shaded, 0]]);
      for (const { from, to, age, flight, mesh, size: [width, length] } of flying) {
        const count = counts.get(mesh);
        position.lerpVectors(from, to, age / flight);
        if (count === capacity || !isVisible(position, length)) continue;
        quaternion.setFromUnitVectors(up, direction.subVectors(to, from).normalize());
        const thickness = visibleWidth(width);
        mesh.setMatrixAt(count, matrix.compose(position, quaternion, scale.set(thickness, length, thickness)));
        counts.set(mesh, count + 1);
      }
      counts.forEach((count, mesh) => showInstances(mesh, count));
    },
  };
};
