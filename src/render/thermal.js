import { Color, HalfFloatType, Mesh, MeshLambertMaterial, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, Vector2, WebGLRenderTarget } from 'three';
import { heatRange, smokeAlbedo } from '../config/scene.js';
import { quality } from '../core/profile.js';
import { hashShader } from './hash.js';

export const heat = celsius => (celsius - heatRange.min) / (heatRange.max - heatRange.min);
export const signal = (warmth, brightness, target = new Color()) => target.setRGB(warmth, brightness, 0);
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
`;

const views = {
  infrared: `
    float warm(vec2 p) { return clamp((texture2D(image, p).r - warmth.x) / (warmth.y - warmth.x), 0.0, 1.6); }
    float view(vec2 cell) {
      float glow = 0.0;
      for (int i = 0; i < 8; i++) {
        float a = float(i) * 0.7854;
        glow += warm(at + vec2(cos(a), sin(a)) * texel * 2.5);
      }
      float value = mix(warm(at), glow / 8.0, 0.3) + max(glow / 8.0 - 0.8, 0.0) * 0.5;
      value += (hash(cell + seed) - 0.5) * 0.07;
      value += (hash(vec2(cell.y, 3.0)) - 0.5) * 0.015;
      return mix(1.0 - value, value, whiteHot);
    }
  `,
  television: `
    float bright(vec2 p) {
      vec3 light = texture2D(image, p).rgb;
      return clamp((mix(light.g, haze, 0.88 - 0.88 * exp(-light.b)) - brightness.x) / (brightness.y - brightness.x), 0.0, 9.0);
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
      value = value * 1.45 / (value + 0.6);
      float grain = hash(floor(cell / 2.0) + seed * 1.7) + hash(cell - seed) - 1.0;
      return value + grain * (0.13 - 0.06 * min(value, 1.0)) + 0.03;
    }
  `,
};

export const createThermal = (renderer, { window: warmth, light }) => {
  const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType });
  const uniforms = {
    image: { value: target.texture },
    texel: { value: new Vector2() },
    warmth: { value: new Vector2(...warmth.map(heat)) },
    brightness: { value: new Vector2(...light.window) },
    haze: { value: light.moon * smokeAlbedo },
    seed: { value: 0 },
    whiteHot: { value: 1 },
  };
  const plane = new PlaneGeometry(2, 2);
  const pictures = Object.fromEntries(Object.entries(views).map(([sensor, view]) => [sensor, new Mesh(plane, new ShaderMaterial({
    depthTest: false,
    uniforms,
    vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `${shared}${view}
      void main() {
        float value = view(floor(at / texel));
        value *= 1.0 - 0.45 * pow(length(at - 0.5) * 1.3, 3.0);
        gl_FragColor = vec4(vec3(clamp(value, 0.0, 1.0)), 1.0);
      }
    `,
  }))]));
  const screen = new Scene().add(...Object.values(pictures));
  const flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1);

  return {
    dispose: () => target.dispose(),
    async compile(scene, camera) {
      renderer.setRenderTarget(target);
      const ready = renderer.compileAsync(scene, camera);
      renderer.setRenderTarget(null);
      await Promise.all([ready, renderer.compileAsync(screen, flat)]);
    },
    resize(aspect) {
      target.setSize(Math.round(quality.lines * aspect), quality.lines);
      uniforms.texel.value.set(1 / target.width, 1 / target.height);
    },
    render(scene, camera, state) {
      uniforms.seed.value = state.time * 91.7 % 97;
      uniforms.whiteHot.value = Number(state.whiteHot);
      for (const [sensor, picture] of Object.entries(pictures)) picture.visible = sensor === state.sensor;
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(screen, flat);
    },
  };
};
