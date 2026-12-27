import { AdditiveBlending, BufferAttribute, CircleGeometry, Color, IcosahedronGeometry, InstancedMesh, MeshBasicMaterial, Object3D, Quaternion, Vector3 } from 'three';
import { quality } from '../core/profile.js';
import { showInstances } from '../render/visibility.js';
import { heightAt, normalAt } from '../world/terrain.js';

const up = new Vector3(0, 1, 0);
const holder = new Object3D();
const color = new Color();
const glow = options => new MeshBasicMaterial({ blending: AdditiveBlending, transparent: true, depthWrite: false, ...options });

const createPool = (scene, geometry, material, size) => {
  const mesh = new InstancedMesh(geometry, material, size);
  const items = Array.from({ length: size }, () => ({ age: 1, life: 0, position: new Vector3(), velocity: new Vector3(), quaternion: new Quaternion(), from: 0, to: 0, heat: 0, drag: 0, fall: 0 }));
  let next = 0;
  mesh.frustumCulled = false;
  mesh.setColorAt(0, color.setScalar(0));
  scene.add(mesh);
  return {
    add(values) {
      const item = items[next];
      next = (next + 1) % size;
      item.velocity.set(0, 0, 0);
      item.quaternion.identity();
      for (const [key, value] of Object.entries({ drag: 0, fall: 0, age: 0, ...values })) value.isVector3 || value.isQuaternion ? item[key].copy(value) : item[key] = value;
    },
    update(dt) {
      for (const item of items) {
        item.age += dt;
        if (item.age >= item.life) continue;
        item.velocity.multiplyScalar(Math.exp(-item.drag * dt));
        item.velocity.y -= item.fall * dt;
        item.position.addScaledVector(item.velocity, dt);
      }
    },
    draw() {
      let count = 0;
      for (const item of items) {
        if (item.age >= item.life) continue;
        const k = item.age / item.life;
        holder.position.copy(item.position);
        holder.quaternion.copy(item.quaternion);
        holder.scale.setScalar(item.from + (item.to - item.from) * Math.sqrt(k));
        holder.updateMatrix();
        mesh.setMatrixAt(count, holder.matrix);
        mesh.setColorAt(count, color.setScalar(item.heat * (1 - k) ** 2));
        count += 1;
      }
      showInstances(mesh, count);
    },
  };
};

const scarGeometry = () => {
  const geometry = new CircleGeometry(1, 18).rotateX(-Math.PI / 2);
  const colors = new Float32Array(geometry.attributes.position.count * 3);
  colors.fill(1, 0, 3);
  return geometry.setAttribute('color', new BufferAttribute(colors, 3));
};

export const createEffects = scene => {
  const puffs = createPool(scene, new IcosahedronGeometry(1, 1), glow(), quality.puffs);
  const scars = createPool(scene, scarGeometry(), glow({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 120);
  const random = () => Math.random() - 0.5;

  return {
    flash(at, height, size, life) {
      puffs.add({ position: new Vector3(at.x, at.y + height, at.z), from: size, to: size, heat: 1, life });
    },
    explode(at, radius) {
      const position = at.clone().setY(at.y + radius * 0.1);
      puffs.add({ position, from: radius * 0.3, to: radius * 0.75, heat: 1.4, life: 0.16 + radius * 0.012 });
      for (let i = 0; i < 3 + radius; i++) {
        const velocity = new Vector3(random(), Math.random() * 0.7, random()).multiplyScalar(radius * 3);
        puffs.add({ position, velocity, drag: 3, from: radius * 0.1, to: radius * 0.4, heat: 0.28, life: 0.7 + Math.random() * radius * 0.12 });
      }
      for (let i = 0; i < 3 + radius * 1.5; i++) {
        const velocity = new Vector3(random(), 0.25 + Math.random() * 0.7, random()).multiplyScalar(10 + radius * 3.2);
        puffs.add({ position, velocity, fall: 12, drag: 0.5, from: 0.12 + radius * 0.02, to: 0.05, heat: 1, life: 0.6 + Math.random() * (0.6 + radius * 0.08) });
      }
      const quaternion = new Quaternion().setFromUnitVectors(up, normalAt(at.x, at.z));
      scars.add({ position: new Vector3(at.x, heightAt(at.x, at.z) + 0.15, at.z), quaternion, from: radius * 0.28, to: radius * 0.34, heat: 0.26, life: 10 + radius * 2 });
    },
    burn(at) {
      const position = new Vector3(at.x + random() * 2, at.y + 1.2, at.z + random() * 2);
      puffs.add({ position, velocity: new Vector3(random() * 1.5, 4 + Math.random() * 3, random() * 1.5), drag: 0.6, from: 0.9, to: 2.4, heat: 0.3, life: 1.1 + Math.random() * 0.7 });
    },
    update(dt) {
      puffs.update(dt);
      scars.update(dt);
    },
    draw() {
      puffs.draw();
      scars.draw();
    },
  };
};
