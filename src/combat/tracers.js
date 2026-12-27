import { AdditiveBlending, CapsuleGeometry, InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, Vector3 } from 'three';
import { lights } from '../config/scene.js';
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
  const mesh = new InstancedMesh(
    new CapsuleGeometry(0.5, 1, 1, 6).scale(1, 0.5, 1),
    new MeshBasicMaterial({ color: signal(1, lights.tracer), blending: AdditiveBlending, transparent: true, depthWrite: false }),
    capacity,
  );
  mesh.frustumCulled = false;
  scene.add(mesh);

  return {
    add({ from, to, velocity, size, arrive }) {
      flying.add({ from, to, size, arrive, age: 0, flight: from.distanceTo(to) / velocity });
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
      let count = 0;
      for (const { from, to, age, flight, size: [width, length] } of flying) {
        position.lerpVectors(from, to, age / flight);
        if (count === capacity || !isVisible(position, length)) continue;
        quaternion.setFromUnitVectors(up, direction.subVectors(to, from).normalize());
        const thickness = visibleWidth(width);
        mesh.setMatrixAt(count, matrix.compose(position, quaternion, scale.set(thickness, length, thickness)));
        count += 1;
      }
      showInstances(mesh, count);
    },
  };
};
