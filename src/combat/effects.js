import { BufferAttribute, CircleGeometry, Color, IcosahedronGeometry, InstancedMesh, MeshBasicMaterial, Object3D, PlaneGeometry, Quaternion, Vector3 } from 'three';
import { blasts, heavyBlast } from '../config/destruction.js';
import { lights, plume, splash as water } from '../config/scene.js';
import { quality } from '../core/profile.js';
import { state } from '../core/state.js';
import { glowing } from '../render/blending.js';
import { showInstances } from '../render/visibility.js';
import { heightAt, normalAt, onWater } from '../world/terrain.js';
import { shove } from './blast.js';
import { createBlaze } from './blaze.js';
import { throwFragments } from './fragments.js';
import { between, churn, throwWater } from './splash.js';

const up = new Vector3(0, 1, 0);
const holder = new Object3D();
const color = new Color();
const gust = new Vector3();
const glow = options => new MeshBasicMaterial({ ...glowing, ...options });

const softMaterial = () => {
  const material = glow();
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 spot;')
      .replace('#include <project_vertex>', `
        spot = position.xy;
        float radius = length(instanceMatrix[0].xyz);
        vec4 mvPosition = modelViewMatrix * vec4(instanceMatrix[3].xyz, 1.0);
        mvPosition.xyz += vec3(position.xy * radius, 0.0) - normalize(mvPosition.xyz) * radius;
        gl_Position = projectionMatrix * mvPosition;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 spot;')
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat falloff = max(1.0 - dot(spot, spot), 0.0);\ndiffuseColor.rgb *= falloff * falloff;');
  };
  return material;
};

const createPool = (scene, geometry, material, size) => {
  const mesh = new InstancedMesh(geometry, material, size);
  const items = Array.from({ length: size }, () => ({ age: 1, life: 0, position: new Vector3(), velocity: new Vector3(), quaternion: new Quaternion(), from: 0, to: 0, heat: 0, light: 0, smoke: 0, drag: 0, fall: 0, bounces: 0, fly: null }));
  let next = 0;
  mesh.frustumCulled = false;
  mesh.setColorAt(0, color.setScalar(0));
  scene.add(mesh);
  return {
    add(values) {
      const isFree = ({ age, life }) => age >= life;
      const item = isFree(items[next]) ? items[next] : items.find(isFree) ?? items[next];
      next = (next + 1) % size;
      item.velocity.set(0, 0, 0);
      item.quaternion.identity();
      for (const [key, value] of Object.entries({ heat: 0, light: 0, smoke: 0, drag: 0, fall: 0, age: 0, fly: null, ...values })) value?.isVector3 || value?.isQuaternion ? item[key].copy(value) : item[key] = value;
    },
    push(at, charge) {
      for (const { age, life, drag, position, velocity } of items) if (age < life && drag) velocity.add(shove(at, position, charge, blasts.smoke, gust));
    },
    update(dt) {
      for (const item of items) {
        item.age += dt;
        if (item.age >= item.life) continue;
        item.velocity.multiplyScalar(Math.exp(-item.drag * dt));
        item.velocity.y -= item.fall * dt;
        item.position.addScaledVector(item.velocity, dt);
        item.fly?.(item, dt);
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
        const fade = (1 - k) ** 2;
        mesh.setColorAt(count, color.setRGB(item.heat * fade, item.light * fade, item.smoke * (1 - k)));
        count += 1;
      }
      showInstances(mesh, count);
    },
  };
};

const shockGeometry = () => {
  const geometry = new CircleGeometry(1, 18).rotateX(-Math.PI / 2);
  const colors = new Float32Array(geometry.attributes.position.count * 3);
  colors.fill(1, 0, 3);
  return geometry.setAttribute('color', new BufferAttribute(colors, 3));
};

export const createEffects = scene => {
  const puffs = createPool(scene, new IcosahedronGeometry(1, 1), glow(), quality.puffs);
  const beacons = {
    flash(at, height, size, life) {
      puffs.add({ position: new Vector3(at.x, at.y + height, at.z), from: size, to: size, heat: 1, light: lights.flash, life });
    },
    strobe(at, height, size) {
      puffs.add({ position: new Vector3(at.x, at.y + height, at.z), from: size, to: size, heat: 0.45, light: lights.strobe, life: 0.28 });
    },
  };
  if (quality.detail) {
    const blaze = createBlaze(scene);
    return {
      ...blaze,
      ...beacons,
      update(dt) {
        puffs.update(dt);
        blaze.update(dt);
      },
      draw() {
        puffs.draw();
        blaze.draw();
      },
    };
  }
  const smoke = createPool(scene, new PlaneGeometry(2, 2), softMaterial(), quality.puffs);
  const shocks = createPool(scene, shockGeometry(), glow({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 12);
  const random = () => Math.random() - 0.5;
  const spray = (at, radius) => throwWater(at, radius, drop => smoke.add({ ...drop, light: water.albedo }));

  return {
    ...beacons,
    spray,
    explode(at, charge) {
      const { blast: radius } = charge;
      const position = at.clone().setY(at.y + radius * 0.1);
      puffs.add({ position, from: radius * 0.3, to: radius * 0.75, heat: 1.4, light: lights.flash, life: 0.16 + radius * 0.012 });
      if (onWater(at)) return spray(at, radius);
      smoke.push(at, charge);
      for (let i = 0; i < 3 + radius; i++) {
        const velocity = new Vector3(random(), Math.random() * 0.7, random()).multiplyScalar(radius * 3);
        smoke.add({ position, velocity, drag: 3, from: radius * 0.15, to: radius * 0.6, heat: 0.4, smoke: 1.2, life: 0.7 + Math.random() * radius * 0.12 });
      }
      throwFragments(at, charge, spark => puffs.add({ ...spark, heat: 1, light: lights.spark }), puff => smoke.add({ ...puff, heat: 0.05, smoke: 0.7 }));
      if (radius > heavyBlast) {
        const ground = new Vector3(at.x, heightAt(at.x, at.z) + 0.15 + radius * 0.06, at.z);
        shocks.add({ position: ground, quaternion: new Quaternion().setFromUnitVectors(up, normalAt(at.x, at.z)), from: radius * 1.3, to: radius * 1.8, light: 1.8, life: 0.6 });
        for (let i = 0; i < 2 + radius / 4; i++) {
          const velocity = new Vector3(random() * 2, 0.5 + Math.random(), random() * 2).multiplyScalar(radius * 0.4);
          smoke.add({ position, velocity, drag: 0.9, from: radius * 0.4, to: radius * 1.1, smoke: 2, life: 4 + Math.random() * radius * 0.4 });
        }
      }
    },
    dust(at, radius, linger = 1, cold = false) {
      for (let i = 0; i < 6 + radius; i++) {
        const angle = Math.random() * Math.PI * 2;
        const position = new Vector3(at.x + Math.cos(angle) * radius * 0.4, at.y + Math.random() * radius * 0.4, at.z + Math.sin(angle) * radius * 0.4);
        const velocity = new Vector3(Math.cos(angle) * radius * 0.5, 0.6 + Math.random() * 1.6, Math.sin(angle) * radius * 0.5);
        smoke.add({ position, velocity, drag: 0.9, from: radius * 0.3, to: radius * 0.9, heat: cold ? 0 : 0.22 / linger ** 2, smoke: 1, life: (2.5 + Math.random() * 3) * linger });
      }
    },
    billow(position, way, size, cold = false) {
      const velocity = way.clone().multiplyScalar(size * (0.6 + Math.random())).setY(0.5 + Math.random());
      smoke.add({ position, velocity, drag: 0.9, from: size * 0.35, to: size * (0.8 + Math.random() * 0.6), heat: cold ? 0 : 0.15, smoke: 1, life: 2.5 + Math.random() * 2.5 });
    },
    burn(at, size = 1) {
      const position = new Vector3(at.x + random() * 2 * size, at.y + 1.2, at.z + random() * 2 * size);
      smoke.add({ position, velocity: new Vector3(random() * 1.5, 4 + Math.random() * 3, random() * 1.5).multiplyScalar(size), drag: 0.6, from: 1.1 * size, to: 3.2 * size, heat: 0.45 / Math.sqrt(size), light: lights.fire, smoke: 0.4, life: 1.1 + Math.random() * 0.9 });
      if (size > 1) smoke.add({ position, velocity: new Vector3(...plume.drift).multiplyScalar(0.6 + Math.random() * 0.8), from: size, to: plume.spread * size * Math.random(), smoke: plume.density * Math.random(), life: plume.life });
    },
    fume(at, { from, to, light, density, rise, life }) {
      smoke.add({ position: at, velocity: new Vector3(state.wind.x, between(...rise), state.wind.z), from, to: between(...to), light, smoke: density, life: between(...life) });
    },
    wake(at, width) {
      churn(at, width, drop => smoke.add({ ...drop, light: 0.2 }));
    },
    update(dt) {
      puffs.update(dt);
      smoke.update(dt);
      shocks.update(dt);
    },
    draw() {
      puffs.draw();
      smoke.draw();
      shocks.draw();
    },
  };
};
