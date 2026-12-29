import { AddEquation, CustomBlending, DataTexture, DynamicDrawUsage, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, MathUtils, MaxEquation, Mesh, OneFactor, PlaneGeometry, ShaderMaterial, Vector3 } from 'three';
import { blasts } from '../config/destruction.js';
import { createRandom } from '../core/random.js';
import { layered, tiling } from '../render/noise.js';
import { shove } from './blast.js';

const side = 128;
const stride = 16;
const still = new Vector3();
const gust = new Vector3();
const slots = ['place', 'trail', 'tone', 'flow'];

const bumps = (cells, random) => {
  const points = Array.from({ length: cells * cells }, () => [random(), random()]);
  return (u, v) => {
    const [x, y] = [u * cells, v * cells];
    const [column, row] = [Math.floor(x), Math.floor(y)];
    let nearest = 1;
    for (let r = row - 1; r <= row + 1; r++) {
      for (let c = column - 1; c <= column + 1; c++) {
        const [px, py] = points[(r + cells) % cells * cells + (c + cells) % cells];
        nearest = Math.min(nearest, (c + px - x) ** 2 + (r + py - y) ** 2);
      }
    }
    return 1 - nearest;
  };
};

const noiseTexture = () => {
  const random = createRandom(3);
  const layers = [[3, 0.62], [7, 0.28], [16, 0.1]].map(([cells, share]) => [bumps(cells, random), share]);
  const heights = Float32Array.from({ length: side * side }, (_, i) => layers.reduce((sum, [layer, share]) => sum + share * layer(i % side / side, Math.floor(i / side) / side), 0));
  const wisps = layered(random, [[4, 4, 0.4], [8, 8, 0.3], [16, 16, 0.2], [32, 32, 0.1]], side);
  const at = (x, y) => heights[(y + side) % side * side + (x + side) % side];
  const data = new Uint8Array(side * side * 4);
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const slope = [at(x + 1, y) - at(x - 1, y), at(x, y + 1) - at(x, y - 1)];
      data.set([at(x, y) * 255, ...slope.map(value => MathUtils.clamp(127.5 + value * 500, 0, 255)), wisps[y * side + x] * 255], (y * side + x) * 4);
    }
  }
  return Object.assign(new DataTexture(data, side, side), tiling);
};

const vertexShader = `
  attribute vec4 place;
  attribute vec4 trail;
  attribute vec4 tone;
  attribute vec4 flow;
  uniform vec3 moon;
  varying vec2 spot;
  varying vec2 at;
  varying vec4 look;
  varying vec3 beam;
  varying float age;
  void main() {
    spot = position.xy;
    look = tone;
    age = flow.w;
    beam = mat3(viewMatrix) * moon;
    vec2 pull = (mat3(viewMatrix) * trail.xyz).xy;
    float stretch = length(pull);
    vec2 along = stretch > 0.001 ? pull / stretch : vec2(0.0, 1.0);
    vec2 corner = place.w * (position.x * vec2(along.y, -along.x) + position.y * along) + position.y * pull;
    at = ((mat3(viewMatrix) * flow.xyz).xy + corner) / trail.w;
    vec4 center = viewMatrix * vec4(place.xyz, 1.0);
    center.xyz -= normalize(center.xyz) * place.w;
    center.xy += corner;
    gl_Position = projectionMatrix * center;
  }
`;

const shared = `
  uniform sampler2D noise;
  uniform float clock;
  varying vec2 spot;
  varying vec2 at;
  varying vec4 look;
  varying vec3 beam;
  varying float age;
`;

const surfaces = {
  fire: `
    uniform float ambient;
    void main() {
      vec4 coarse = texture2D(noise, at);
      vec4 fine = texture2D(noise, at * 2.3 + coarse.gb * 0.5 - vec2(0.0, clock * 0.4));
      float height = 0.6 * coarse.r + 0.4 * fine.r;
      float wisp = 0.5 * coarse.a + 0.5 * fine.a;
      float body = 1.0 - spot.y * spot.y - spot.x * spot.x * (1.4 + spot.y);
      float mask = smoothstep(0.0, 0.35 + 0.8 * age, body + (wisp - 0.5) * (1.2 + 2.4 * age) - age * 0.4);
      if (mask == 0.0) discard;
      float warmth = look.x * mix(1.0, smoothstep(0.35, 0.85, height), min(age * 3.0, 1.0)) * max(body, 0.0);
      float margin = 0.03 + 0.5 * warmth;
      gl_FragColor = vec4(ambient - margin + (warmth + margin) * mask, look.y * warmth * warmth * mask, 0.0, 0.0);
    }
  `,
  smoke: `
    uniform float moonlight;
    uniform float sky;
    void main() {
      vec4 coarse = texture2D(noise, at);
      vec4 fine = texture2D(noise, at * 2.3 + coarse.gb * 0.7 + vec2(clock * 0.03, -clock * 0.05));
      float height = 0.65 * coarse.r + 0.35 * fine.r;
      float wisp = 0.6 * coarse.a + 0.4 * fine.a;
      vec2 slope = coarse.gb + 0.2 * fine.gb - 0.6;
      float body = 1.0 - dot(spot, spot);
      float share = smoothstep(0.0, 0.6, body + (wisp - 0.5) * (1.0 + 4.0 * age) - age * age * 1.2);
      vec3 normal = normalize(vec3(spot - slope * 5.0, 0.6));
      float lit = smoothstep(-0.1, 1.0, dot(normal, beam));
      float density = look.z * share;
      gl_FragColor = vec4(look.x * share * height * height * 2.0, 0.0, density, density * (look.w * (sky * height + 1.5 * moonlight * lit) + look.y * height * height));
    }
  `,
};

const createLayer = (scene, surface, blendEquation, uniforms, size) => {
  const plane = new PlaneGeometry(2, 2);
  const geometry = new InstancedBufferGeometry().setIndex(plane.index).setAttribute('position', plane.attributes.position);
  const data = new InstancedInterleavedBuffer(new Float32Array(size * stride), stride).setUsage(DynamicDrawUsage);
  slots.forEach((name, i) => geometry.setAttribute(name, new InterleavedBufferAttribute(data, 4, i * 4)));
  const mesh = new Mesh(geometry, new ShaderMaterial({
    vertexShader,
    fragmentShader: shared + surfaces[surface],
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: CustomBlending,
    blendEquation,
    blendEquationAlpha: AddEquation,
    blendSrc: OneFactor,
    blendDst: OneFactor,
  }));
  mesh.frustumCulled = false;
  scene.add(mesh);
  const items = new Set();
  return {
    add({ position, velocity = still, drift = still, offset = still, cooling = 1, fading = cooling, ...rest }) {
      if (items.size === size) items.delete(items.values().next().value);
      items.add({ heat: 0, glow: 0, density: 0, albedo: 0, drag: 0, fall: 0, blur: 0, scale: 1, age: 0, cooling, fading, ...rest, position: position.clone(), velocity: velocity.clone(), drift: drift.clone(), offset: offset.clone() });
    },
    push(at, charge) {
      for (const { position, velocity } of items) velocity.add(shove(at, position, charge, blasts.smoke, gust));
    },
    update(dt) {
      for (const item of items) {
        item.age += dt;
        if (item.age >= item.life) items.delete(item);
        item.velocity.multiplyScalar(Math.exp(-item.drag * dt));
        item.velocity.y -= item.fall * dt;
        item.offset.addScaledVector(item.velocity, dt);
        item.position.addScaledVector(item.velocity, dt).addScaledVector(item.drift, dt);
        item.fly?.(item, dt);
      }
    },
    draw() {
      let count = 0;
      for (const { age, life, position, velocity, offset, from, to, heat, glow, density, albedo, blur, scale, cooling, fading } of items) {
        const k = age / life;
        data.array.set([
          position.x, position.y, position.z, from + (to - from) * Math.sqrt(k),
          velocity.x * blur, velocity.y * blur, velocity.z * blur, scale,
          heat * Math.exp(-age / cooling), glow * Math.exp(-age / fading), density, albedo,
          offset.x, offset.y, offset.z, k,
        ], count * stride);
        count += 1;
      }
      data.clearUpdateRanges();
      data.addUpdateRange(0, count * stride);
      data.needsUpdate = true;
      geometry.instanceCount = count;
      mesh.visible = count > 0;
    },
  };
};

export const createBillows = (scene, size) => {
  const sky = scene.getObjectByProperty('isHemisphereLight', true);
  const moon = scene.getObjectByProperty('isDirectionalLight', true);
  const clock = { value: 0 };
  const common = { noise: { value: noiseTexture() }, moon: { value: moon.position.clone().normalize() }, clock };
  const fire = createLayer(scene, 'fire', MaxEquation, { ...common, ambient: { value: scene.background.r } }, size);
  const above = { moonlight: { value: moon.color.g }, sky: { value: sky.color.g } };
  const smoke = createLayer(scene, 'smoke', AddEquation, { ...common, ...above }, size);
  return {
    moon: common.moon.value,
    fire: fire.add,
    smoke: smoke.add,
    push: smoke.push,
    update(dt) {
      clock.value += dt;
      fire.update(dt);
      smoke.update(dt);
    },
    draw() {
      common.moon.value.subVectors(moon.position, moon.target.position).normalize();
      above.moonlight.value = moon.color.g;
      above.sky.value = sky.color.g;
      fire.draw();
      smoke.draw();
    },
  };
};
