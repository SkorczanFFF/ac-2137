import { AdditiveBlending, CapsuleGeometry, InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, Vector3 } from 'three';
import { isVisible, showInstances } from '../render/visibility.js';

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
    new MeshBasicMaterial({ color: 0xffffff, blending: AdditiveBlending, transparent: true, depthWrite: false }),
    capacity,
  );
  mesh.frustumCulled = false;
  scene.add(mesh);

  return {
    add({ from, to, velocity, size, arrive }) {
      flying.add({ from, to, size, arrive, age: 0, flight: from.distanceTo(to) / velocity });
    },
    update(dt) {
      let count = 0;
      for (const tracer of flying) {
        tracer.age += dt;
        if (tracer.age >= tracer.flight) {
          flying.delete(tracer);
          tracer.arrive();
          continue;
        }
        const { from, to, size: [width, length] } = tracer;
        position.lerpVectors(from, to, tracer.age / tracer.flight);
        if (count === capacity || !isVisible(position, length)) continue;
        quaternion.setFromUnitVectors(up, direction.subVectors(to, from).normalize());
        mesh.setMatrixAt(count, matrix.compose(position, quaternion, scale.set(width, length, width)));
        count += 1;
      }
      showInstances(mesh, count);
    },
  };
};
