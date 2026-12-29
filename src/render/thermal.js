import { Color, HalfFloatType, LinearMipmapLinearFilter, Mesh, MeshLambertMaterial, OrthographicCamera, PlaneGeometry, RGFormat, Scene, ShaderMaterial, Vector2, WebGLRenderTarget } from 'three';
import { heatRange, smokeAlbedo } from '../config/scene.js';
import { quality } from '../core/profile.js';
import { hashShader } from './hash.js';
import { createVeil, weatherShader } from './weather.js';

export const heat = celsius => (celsius - heatRange.min) / (heatRange.max - heatRange.min);
export const signal = (warmth, brightness, target = new Color()) => target.setRGB(warmth, brightness, 0);
export const power = { value: 1 };
export const sensorMaterial = options => new MeshLambertMaterial({ color: 0xffffff, ...options });

const shared = `
  varying vec2 at;
  uniform sampler2D image;
  uniform vec2 texel;
  uniform vec2 warmth;
  uniform vec2 brightness;
  uniform float haze;
  uniform float seed;
  uniform float whiteHot;
  ${hashShader}
  ${weatherShader}
  #ifdef RICH
  uniform sampler2D lens;
  vec2 spread(float level) {
    vec2 size = vec2(textureSize(lens, int(level)));
    vec2 f = fract(at * size - 0.5);
    vec2 g = 1.0 - f;
    vec2 last = (4.0 - 6.0 * g * g + 3.0 * g * g * g + f * f * f) / 6.0;
    vec4 near = vec4(at - (f + 1.0 - (4.0 - 6.0 * f * f + 3.0 * f * f * f) / 6.0 / (1.0 - last)) / size, at + (g + f * f * f / 6.0 / last) / size);
    return mix(mix(textureLod(lens, near.xy, level).rg, textureLod(lens, near.zy, level).rg, last.x), mix(textureLod(lens, near.xw, level).rg, textureLod(lens, near.zw, level).rg, last.x), last.y);
  }
  float press(float value, float most) { return value / (1.0 + abs(value) / most); }
  float grain(vec2 cell, float t) { return (hash(cell + t) + hash(floor(cell / 2.0) - t) - 1.0) / 2.0; }
  #endif
`;

const views = {
  infrared: `
    float warm(vec2 p) { return clamp((texture2D(image, p).r - warmth.x) / (warmth.y - warmth.x), 0.0, hottest); }
    float view(vec2 cell) {
      float glow = 0.0;
      for (int i = 0; i < 8; i++) {
        float a = float(i) * 0.7854;
        glow += warm(at + vec2(cos(a), sin(a)) * texel * 2.5);
      }
      #ifdef RICH
      vec2 near = spread(1.0);
      vec2 wide = spread(4.0);
      float value = mix(warm(at), glow / 8.0, 0.2);
      value += press((value - glow / 8.0) * 0.7, 0.1) + press((value - near.x) * 0.7, 0.12) + press((near.x - wide.x) * 0.5, 0.08);
      #ifdef WEATHER
      value = weather(value, air.y, veil.w, air.w);
      #endif
      value += (near.y * 0.3 + spread(3.0).y * 0.4 + spread(5.0).y * 0.7) HALO;
      value = mix(value, sqrt(max(value, 0.0)), 0.25);
      value += grain(cell, seed) * 0.09 GRAIN + (hash(vec2(cell.y, seed)) + hash(vec2(cell.y, 3.0)) - 1.0) * 0.012;
      #else
      float value = mix(warm(at), glow / 8.0, 0.3) + max(glow / 8.0 - 0.8, 0.0) * 0.5;
      #ifdef WEATHER
      value = weather(value, air.y, veil.w, air.w);
      #endif
      value += (hash(cell + seed) - 0.5) * 0.07 GRAIN;
      value += (hash(vec2(cell.y, 3.0)) - 0.5) * 0.015;
      #endif
      return mix(1.0 - value, value, whiteHot);
    }
  `,
  television: `
    float bright(vec2 p) {
      vec4 light = texture2D(image, p);
      return clamp((mix(light.g, ${quality.detail ? '(light.a - 1.0) / max(light.b, 0.001)' : 'haze'}, 0.88 - 0.88 * exp(-light.b)) - brightness.x) / (brightness.y - brightness.x), 0.0, 9.0);
    }
    float view(vec2 cell) {
      float turn = hash(cell + seed) * 6.2832;
      mat2 spin = mat2(cos(turn), sin(turn), -sin(turn), cos(turn));
      float glow = 0.0;
      for (int i = 0; i < 8; i++) {
        float a = float(i) * 2.4;
        glow += bright(at + spin * vec2(cos(a), sin(a)) * texel * (1.0 + 1.25 * float(i)));
      }
      float value = mix(bright(at), glow / 8.0, 0.3) + max(glow / 8.0 - 0.8, 0.0) * 0.8;
      #ifdef WEATHER
      value = weather(value, air.x, 1.0, air.z);
      #endif
      #ifdef RICH
      value += (spread(1.0).y * 0.15 + spread(3.0).y * 0.3 + spread(5.0).y * 0.4) HALO;
      #endif
      value = value * 1.45 / (value + 0.6);
      float grain = hash(floor(cell / 2.0) + seed * 1.7) + hash(cell - seed) - 1.0;
      return value + grain * (0.13 - 0.06 * min(value, 1.0)) GRAIN + 0.03;
    }
  `,
};

const defines = quality.detail ? { RICH: '', hottest: '4.0' } : { hottest: '1.6' };

const develop = () => `
  void main() {
    float value = view(floor(at / texel));
    value *= 1.0 - 0.45 * pow(length(at - 0.5) * 1.3, 3.0);
    gl_FragColor = vec4(vec3(clamp(value, 0.0, 1.0)), 1.0);
  }
`;

const measure = sensor => `
  void main() {
    vec2 sum = vec2(0.0);
    for (int i = 0; i < 4; i++) {
      float light = ${{ infrared: 'warm', television: 'bright' }[sensor]}(at + (vec2(i % 2, i / 2) * 2.0 - 1.0) * texel);
      sum += vec2(min(light, 1.0), max(light - 1.0, 0.0));
    }
    gl_FragColor = vec4(sum / 4.0, 0.0, 1.0);
  }
`;

const plainShader = 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

const createScreen = (plane, uniforms, main, veil) => new Scene().add(...Object.entries(views).map(([sensor, view]) => Object.assign(new Mesh(plane, new ShaderMaterial({
  depthTest: false,
  uniforms,
  defines: { ...defines, ...veil?.defines },
  vertexShader: veil?.vertexShader ?? plainShader,
  fragmentShader: shared + view + main(sensor),
})), { name: sensor })));

export const createThermal = (renderer, climate, weather) => {
  const { window: warmth, light } = climate;
  const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: quality.samples });
  const lens = quality.detail ? new WebGLRenderTarget(1, 1, { type: HalfFloatType, format: RGFormat, depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter }) : null;
  const uniforms = {
    image: { value: target.texture },
    lens: { value: lens?.texture },
    texel: { value: new Vector2() },
    warmth: { value: new Vector2(...warmth.map(heat)) },
    brightness: { value: new Vector2(...light.window) },
    haze: { value: light.moon * smokeAlbedo },
    seed: { value: 0 },
    whiteHot: { value: 1 },
  };
  const veil = weather?.all.length ? createVeil(climate, weather, uniforms) : null;
  const plane = new PlaneGeometry(2, 2);
  const passes = [[null, createScreen(plane, uniforms, develop, veil)]];
  if (lens) passes.unshift([lens, createScreen(plane, uniforms, measure)]);
  const flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1);

  return {
    dispose() {
      target.dispose();
      lens?.dispose();
    },
    async compile(scene, camera) {
      const ready = [[target, scene, camera], ...passes.map(([output, screen]) => [output, screen, flat])].map(([output, picture, eye]) => {
        renderer.setRenderTarget(output);
        return renderer.compileAsync(picture, eye);
      });
      await Promise.all(ready);
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
    },
    resize(aspect) {
      target.setSize(Math.round(quality.lines * aspect), quality.lines);
      lens?.setSize(Math.round(target.width / 4), Math.round(target.height / 4));
      uniforms.texel.value.set(1 / target.width, 1 / target.height);
    },
    render(scene, camera, state) {
      uniforms.seed.value = state.time * 91.7 % 97;
      uniforms.whiteHot.value = Number(state.whiteHot);
      power.value = state.lights ?? 1;
      veil?.update(camera, state);
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      for (const [output, screen] of passes) {
        for (const picture of screen.children) picture.visible = picture.name === state.sensor;
        renderer.setRenderTarget(output);
        renderer.render(screen, flat);
      }
    },
  };
};
