import { Data3DTexture, RepeatWrapping } from 'three';
import { torn } from '../config/assets.js';
import { rooms } from '../config/destruction.js';
import { createRandom } from '../core/random.js';
import { solid } from './blending.js';
import { hashShader } from './hash.js';
import { tiling } from './noise.js';

const size = 32;
let speckle;

const createSpeckle = () => {
  const random = createRandom(size);
  const texture = new Data3DTexture(Uint8Array.from({ length: size ** 3 * 4 }, () => random() * 256), size, size, size);
  return Object.assign(texture, tiling, { wrapR: RepeatWrapping });
};

const varyings = `
  varying vec4 warmths;
  varying vec4 shades;
  varying vec3 spot;
  varying float own;
`;

export const dress = material => {
  speckle ??= { value: createSpeckle() };
  Object.assign(material, solid, { alphaToCoverage: true });
  material.onBeforeCompile = shader => {
    shader.uniforms.speckle = speckle;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 skinWarmth;
        attribute vec4 skinShade;
        ${varyings}${hashShader}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        warmths = skinWarmth;
        shades = skinShade;
        spot = position * length(instanceMatrix[0].xyz);
        #ifdef MOVING
        own = 0.0;
        #else
        own = hash(instanceMatrix[3].xz) - 0.5;
        #endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler3D speckle;
        ${varyings}
        float lines(float x, float gap, float width) {
          float pixel = fwidth(x);
          return (1.0 - smoothstep(width, width + pixel * 1.5, abs(fract(x / gap) - 0.5) * gap)) * smoothstep(0.2, 0.1, pixel / gap);
        }`)
      .replace('#include <normal_fragment_maps>', `
        vec3 face = normalize(cross(dFdx(spot), dFdy(spot)));
        vec3 place = spot + own * 40.0;
        vec4 fine = texture(speckle, place * 0.07, 1.5) - 0.5;
        vec4 tiny = texture(speckle, place.yzx * 0.19, 1.5) - 0.5;
        vec4 broad = texture(speckle, place.zxy / 100.0) - 0.5;
        float wall = step(abs(face.y), 0.3);
        vec2 along = abs(face.y) > 0.98 ? vec2(1.0, 0.0) : normalize(vec2(-face.z, face.x) + 1e-5);
        float seam = mix(lines(dot(spot.xz, along), 1.6, 0.07), lines(spot.y, ${rooms.storey.toFixed(1)}, 0.1), wall);
        seam *= clamp(0.7 + broad.y * 2.0 + fine.z, 0.0, 1.0);
        vec4 marks = vec4(smoothstep(0.1, 0.8, dot(normal, viewMatrix[1].xyz)), broad.x * 1.4 + fine.y * 0.6 + own * 0.6, min(fine.x * 0.4 + tiny.x - 0.1, 0.1), seam);
        diffuseColor.r += dot(warmths, marks);
        diffuseColor.g *= max(1.0 + dot(shades, marks), 0.0);
        if (shades.z > ${torn.toFixed(1)}) {
          float turned = 1.0 - abs(dot(normalize(vViewPosition), normal));
          float edge = fine.w * 0.7 + tiny.w * 1.2 + mix(0.45, -0.12, smoothstep(0.3, 0.95, turned));
          diffuseColor.a = clamp(edge / max(fwidth(edge), 0.02) + 0.5, 0.0, 1.0);
          normal = normalize(normal + fine.xyz + tiny.xyz * 1.6);
        }`);
  };
  return material;
};
