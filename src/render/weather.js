import { DataTexture, LinearMipmapNearestFilter, MathUtils, Matrix3, Vector2, Vector3, Vector4 } from 'three';
import { flight, smokeAlbedo } from '../config/scene.js';
import { lightning, roofSnow, squall } from '../config/weather.js';
import { lessMotion } from '../core/device.js';
import { createRandom } from '../core/random.js';
import { layered, tiling } from './noise.js';

const { clamp, degToRad, euclideanModulo, lerp } = MathUtils;
const size = 512;
const dots = 130;
const octave = 0.31;
const sparse = 0.7;
const hurry = 1.35;
const farthest = 1e5;
const leap = 0.3;
const tow = 0.07;

const right = new Vector3();
const top = new Vector3();
const ahead = new Vector3();
const from = new Vector3();
const axis = new Vector3();
const across = new Vector3();
const moved = new Vector3();
const gust = new Vector3();
const slant = new Vector2();

const wrap = value => euclideanModulo(value, 1);

const stretched = heights => {
  const [low, high] = heights.reduce(([a, b], value) => [Math.min(a, value), Math.max(b, value)], [Infinity, -Infinity]);
  return heights.map(value => (value - low) / (high - low) * 255);
};

const scatter = random => {
  const flakes = new Float32Array(size * size);
  for (let n = 0; n < dots; n++) {
    const radius = 2.5 + 4.5 * random() ** 2;
    const strength = 0.35 + 0.65 * random();
    const [x, y] = [random() * size, random() * size];
    const reach = Math.ceil(radius) + 1;
    for (let v = -reach; v <= reach; v++) for (let u = -reach; u <= reach; u++) {
      const [column, row] = [Math.floor(x) + u, Math.floor(y) + v];
      const i = euclideanModulo(row, size) * size + euclideanModulo(column, size);
      flakes[i] = Math.max(flakes[i], (1 - ((column - x) ** 2 + (row - y) ** 2) / radius ** 2) * strength * 255);
    }
  }
  return flakes;
};

const createMists = () => {
  const random = createRandom(7);
  const channels = [
    stretched(layered(random, [[3, 3, 0.5], [7, 7, 0.3], [15, 15, 0.16], [31, 31, 0.09], [64, 64, 0.05]], size)),
    scatter(random),
    stretched(layered(random, [[4, 4, 0.4], [9, 9, 0.3], [19, 19, 0.18], [41, 41, 0.1], [90, 90, 0.06]], size)),
  ];
  const data = new Uint8Array(size * size * 4).map((_, i) => channels[i % 4]?.[i >> 2] ?? 255);
  return Object.assign(new DataTexture(data, size, size), tiling, { minFilter: LinearMipmapNearestFilter });
};

export const weatherShader = `
  #ifdef WEATHER
  #define GRAIN * mix(1.0, sensor.x, cover)
  #define HALO * mix(1.0, sensor.y, cover)
  uniform sampler2D mists;
  uniform vec4 veil;
  uniform vec4 air;
  uniform vec4 scales;
  uniform vec4 shifts;
  uniform vec4 bands;
  uniform vec4 sensor;
  varying vec4 falls;
  varying vec3 drift;
  varying vec2 along;
  float cover = 0.0;
  float weather(float value, float tone, float thickness, float opacity) {
    vec2 spot = drift.xy / drift.z;
    float mist = texture2D(mists, spot * scales.xy + shifts.xy).r * 0.7 + texture2D(mists, spot * scales.zw + shifts.zw).b * 0.3;
    cover = sensor.z;
    #ifdef BANDS
    vec2 gaps = abs(along.x / along.y + (mist - 0.5) * ${squall.edge.toFixed(1)} - bands.xy);
    cover *= 1.0 - smoothstep(bands.z, bands.w, min(gaps.x, gaps.y));
    #endif
    value = mix(value, tone * (0.55 + 0.9 * mist), clamp((veil.x + veil.y * (mist - 0.5)) * thickness, 0.0, veil.z) * cover);
    #ifdef FALLS
    float missing = ${sparse.toFixed(2)} * (1.0 - cover);
    vec2 flakes = max(vec2(texture2D(mists, falls.xy).g, texture2D(mists, falls.zw).g) - missing, 0.0) / (1.0 - missing);
    value = mix(value, tone * sensor.w, min((flakes.x + flakes.y * 0.6) * opacity, 0.8) * min(cover * 5.0, 1.0));
    #endif
    return value;
  }
  #else
  #define GRAIN
  #define HALO
  #endif
`;

const vertexShader = `
  uniform mat3 streaks[2];
  uniform mat3 cloud;
  uniform mat3 track;
  varying vec2 at;
  varying vec4 falls;
  varying vec3 drift;
  varying vec2 along;
  void main() {
    at = uv;
    vec3 place = vec3(uv - 0.5, 1.0);
    falls = vec4((streaks[0] * place).xy, (streaks[1] * place).xy);
    drift = cloud * place;
    along = (track * place).xy;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const moonlightOf = ({ look, here, flash }, light) => light.moon * lerp(1, look.moon, here) + flash * lightning.light * light.window[1];

export const createSky = (scene, light, weather) => {
  if (!weather.all.length) return () => {};
  const moon = scene.getObjectByProperty('isDirectionalLight', true);
  const above = scene.getObjectByProperty('isHemisphereLight', true);
  const home = moon.position.clone().normalize();
  return () => {
    moon.color.g = moonlightOf(weather, light);
    above.color.g = light.sky + weather.flash * lightning.sky * light.window[1];
    moon.position.copy(!lessMotion.matches && weather.flash > 0.03 ? weather.bolt : home).add(moon.target.position);
  };
};

export const createVeil = ({ ground, light, window: warmth }, weather, uniforms) => {
  const { all } = weather;
  const share = ([low, high], value) => (value - low) / (high - low);
  const [coldest, hottest] = uniforms.warmth.value;
  const level = lerp(coldest, hottest, share(warmth, ground));
  const offsets = [new Vector2(), new Vector2(0.37, 0.61)];
  const last = { time: 0, aim: new Vector3() };
  const own = {
    mists: { value: createMists() },
    streaks: { value: [new Matrix3(), new Matrix3()] },
    cloud: { value: new Matrix3() },
    track: { value: new Matrix3() },
    veil: { value: new Vector4() },
    air: { value: new Vector4() },
    scales: { value: new Vector4() },
    shifts: { value: new Vector4() },
    bands: { value: new Vector4() },
    sensor: { value: new Vector4() },
  };
  Object.assign(uniforms, own);

  const onPlane = (axes, height, view, aspect) => {
    const rays = [right.x * view * aspect, right.y * view * aspect, right.z * view * aspect, top.x * view, top.y * view, top.z * view, ahead.x, ahead.y, ahead.z];
    const down = [0, 1, 2].map(k => -rays[k * 3 + 1]);
    return [...axes.flatMap(({ x, z }) => down.map((fall, k) => (from.x * x + from.z * z) * fall + height * (rays[k * 3] * x + rays[k * 3 + 2] * z))), ...down];
  };

  const drawFalls = ({ speed, drive, stretch, count, pace, follow = 1 }, { heading, aim, time }, aspect, tall) => {
    const force = weather.here * weather.gusts;
    const dt = clamp(time - last.time, 0, 0.1);
    axis.set(Math.sin(heading), 0, Math.cos(heading)).multiplyScalar(flight.speed * tow).add(gust).multiplyScalar(drive * force);
    axis.y -= speed;
    slant.set(axis.dot(right), axis.dot(top)).normalize();
    moved.subVectors(aim, last.aim);
    const [x, y] = [moved.dot(right), moved.dot(top)].map(step => clamp(step / tall, -leap, leap) * follow);
    count.forEach((tiles, k) => {
      const length = tiles / stretch;
      offsets[k].set(wrap(offsets[k].x + (x * slant.y - y * slant.x) * tiles), wrap(offsets[k].y + (x * slant.x + y * slant.y - pace[k] * dt) * length));
      own.streaks.value[k].set(slant.y * aspect * tiles, -slant.x * tiles, offsets[k].x, slant.x * aspect * length, slant.y * length, offsets[k].y, 0, 0, 1);
    });
  };

  return {
    vertexShader,
    defines: { WEATHER: '', ...all.some(({ kind }) => kind !== 'fog') && { FALLS: '' }, ...all.some(spec => spec.squall) && { BANDS: '' } },
    update({ matrixWorld, fov, aspect }, state) {
      const { look, here, strength, gusts, flash, way } = weather;
      const { plane, aim, wind, time } = state;
      const { veil, air, drift, falls } = look;
      matrixWorld.extractBasis(right, top, ahead);
      ahead.negate();
      from.subVectors(plane, aim);
      const view = 2 * Math.tan(degToRad(fov / 2));

      const blowing = wind.length();
      gust.copy(weather.squall ? way : wind).setLength(blowing);
      axis.copy(gust).normalize();
      across.set(-axis.z, 0, axis.x);
      own.cloud.value.set(...onPlane([axis, across], from.y * (1 - drift.height), view, aspect));
      const tile = 1 / drift.scale;
      own.scales.value.set(tile / drift.stretch, tile, tile / drift.stretch / octave, tile / octave);
      const [forward, aside] = [aim.dot(axis), aim.dot(across)];
      const { x, y, z, w } = own.scales.value;
      own.shifts.value.set(wrap((forward - blowing * drift.pace * time) * x), wrap(aside * y), wrap((forward - blowing * drift.pace * hurry * time) * z), wrap(aside * w));

      if (weather.squall) {
        const [behind, before] = weather.bandsAround(weather.alongOf(aim));
        const half = weather.squall.width / 2;
        own.track.value.set(...onPlane([way], from.y, view, aspect), 0, 0, 0);
        own.bands.value.set(Math.max(behind, -farthest), Math.min(before, farthest), half - squall.edge / 2, half + squall.edge / 2);
      } else {
        own.track.value.set(0, 0, 0, 0, 0, 1, 0, 0, 0);
        own.bands.value.set(0, 0, farthest, farthest * 2);
      }

      if (falls) drawFalls(falls, state, aspect, view * from.length());
      const narrowed = lerp(1, look.gain, here);
      uniforms.warmth.value.set(lerp(level, coldest, narrowed), lerp(level, hottest, narrowed));
      uniforms.haze.value = moonlightOf(weather, light) * smokeAlbedo;
      own.veil.value.set(veil.base, veil.gusts * gusts, veil.most, veil.infrared);
      own.air.value.set(
        share(light.window, air.bright * (light.sky + light.moon * look.moon)) * (1 + flash * lightning.gain),
        share(warmth.map(celsius => lerp(ground, celsius, narrowed)), ground + air.celsius),
        falls?.opacity.television ?? 0, falls?.opacity.infrared ?? 0,
      );
      own.sensor.value.set(look.grain, look.halo, strength, falls?.bright ?? 0);
      last.time = time;
      last.aim.copy(aim);
    },
  };
};

const decimal = value => value.toFixed(4);

export const coverRoofs = (material, warmth) => {
  const { onBeforeCompile } = material;
  const [flat, steep] = [roofSnow.slope[1], roofSnow.slope[0]];
  material.onBeforeCompile = shader => {
    onBeforeCompile(shader);
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `
      float lying = ${decimal(roofSnow.share)} * smoothstep(${decimal(steep)}, ${decimal(flat)}, dot(normal, viewMatrix[1].xyz));
      diffuseColor.rg = mix(diffuseColor.rg, vec2(${decimal(warmth)}, ${decimal(roofSnow.albedo)}), lying);
      #include <emissivemap_fragment>`);
  };
  return material;
};
