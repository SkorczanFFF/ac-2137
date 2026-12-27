import { Color, HalfFloatType, Mesh, MeshLambertMaterial, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, Vector2, WebGLRenderTarget } from 'three';
import { quality } from '../core/profile.js';
import { heatRange } from '../config/scene.js';

export const heat = celsius => (celsius - heatRange.min) / (heatRange.max - heatRange.min);
export const heatColor = (celsius, target = new Color()) => target.setScalar(heat(celsius));
export const heatMaterial = (celsius, options) => new MeshLambertMaterial({ color: heatColor(celsius), ...options });

export const createThermal = (renderer, climate) => {
  const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType });
  const material = new ShaderMaterial({
    depthTest: false,
    uniforms: {
      image: { value: target.texture },
      texel: { value: new Vector2() },
      window: { value: new Vector2(...climate.window.map(heat)) },
      time: { value: 0 },
      whiteHot: { value: 1 },
    },
    vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `
      varying vec2 at;
      uniform sampler2D image;
      uniform vec2 texel;
      uniform vec2 window;
      uniform float time;
      uniform float whiteHot;
      float random(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float level(vec2 p) { return clamp((texture2D(image, p).r - window.x) / (window.y - window.x), 0.0, 1.6); }
      void main() {
        float glow = 0.0;
        for (int i = 0; i < 8; i++) {
          float a = float(i) * 0.7854;
          glow += level(at + vec2(cos(a), sin(a)) * texel * 2.5);
        }
        float value = mix(level(at), glow / 8.0, 0.3) + max(glow / 8.0 - 0.8, 0.0) * 0.5;
        vec2 cell = floor(at / texel);
        value += (random(cell + fract(time) * 91.7) - 0.5) * 0.07;
        value += (random(vec2(cell.y, 3.0)) - 0.5) * 0.015;
        value = mix(1.0 - value, value, whiteHot);
        value *= 1.0 - 0.45 * pow(length(at - 0.5) * 1.3, 3.0);
        gl_FragColor = vec4(vec3(clamp(value, 0.0, 1.0)), 1.0);
      }
    `,
  });
  const screen = new Scene().add(new Mesh(new PlaneGeometry(2, 2), material));
  const flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1);

  return {
    async compile(scene, camera) {
      renderer.setRenderTarget(target);
      const ready = renderer.compileAsync(scene, camera);
      renderer.setRenderTarget(null);
      await Promise.all([ready, renderer.compileAsync(screen, flat)]);
    },
    resize(aspect) {
      target.setSize(Math.round(quality.lines * aspect), quality.lines);
      material.uniforms.texel.value.set(1 / target.width, 1 / target.height);
    },
    render(scene, camera, state) {
      material.uniforms.time.value = state.time;
      material.uniforms.whiteHot.value = Number(state.whiteHot);
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(screen, flat);
    },
  };
};
