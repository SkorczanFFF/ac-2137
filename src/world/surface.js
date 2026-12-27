import { heat, heatMaterial } from '../render/thermal.js';

const noise = `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float grain(vec2 p) {
    vec2 i = floor(p);
    vec2 f = smoothstep(0.0, 1.0, fract(p));
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y) - 0.5;
  }
`;

export const surfaceMaterial = ({ celsius, alpha, across, uniforms = {}, ...options }) => {
  const material = heatMaterial(0, { color: 0xffffff, ...options });
  const varyings = `varying vec2 at;${across ? 'varying float side;' : ''}`;
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${varyings}${across ? 'attribute float across;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nat = position.xz;${across ? 'side = across;' : ''}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${varyings}${Object.keys(uniforms).map(name => `uniform float ${name};`).join('')}${noise}`)
      .replace('#include <color_fragment>', `
        float fine = grain(at * 0.7) * 2.0 + grain(at * 2.3) * 1.5;
        diffuseColor.rgb = vec3(${heat(0).toFixed(5)} + ${(heat(1) - heat(0)).toFixed(6)} * (${celsius}));
        ${alpha ? `diffuseColor.a = ${alpha};` : ''}`);
  };
  material.customProgramCacheKey = () => celsius + alpha;
  return material;
};
