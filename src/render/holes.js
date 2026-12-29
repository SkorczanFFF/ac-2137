import { DataTexture, DoubleSide, RGFormat } from 'three';
import { rooms } from '../config/destruction.js';
import { lights } from '../config/scene.js';
import { hashShader } from './hash.js';
import { heat } from './thermal.js';

export const states = { dark: 85, ablaze: 170, gone: 255 };
const line = 256;
const decimal = value => value.toFixed(4);

export const createHoles = count => {
  const lines = Math.ceil((count + 1) / line);
  return new DataTexture(new Uint8Array(line * lines * 2), line, lines, RGFormat);
};

export const pierce = (source, holes, { min, width, depth, rise, across, deep, storeys }) => {
  const material = Object.assign(source.clone(), { side: DoubleSide });
  const uniforms = { holes: { value: holes }, plot: { value: [min.x, min.z, width, depth] }, rise: { value: rise }, plan: { value: [across, storeys, deep] } };
  material.onBeforeCompile = shader => {
    source.onBeforeCompile(shader);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replaceAll('instanceMatrix[3].xz', 'span.zw')
      .replace('#include <common>', `#include <common>
        attribute vec4 part;
        attribute vec4 span;
        varying vec4 brickwork;
        flat varying vec3 slice;
        flat varying vec2 aisle;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        brickwork = vec4(position, (instanceMatrix * vec4(position, 1.0)).y - part.y);
        slice = part.xzw;
        aisle = span.xy;`);
    const isGlazed = shader.fragmentShader.includes('vec2 pane');
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `
        uniform sampler2D holes;
        uniform vec4 plot;
        uniform float rise;
        uniform vec3 plan;
        varying vec4 brickwork;
        flat varying vec3 slice;
        flat varying vec2 aisle;
        ${shader.fragmentShader.includes(hashShader) ? '' : hashShader}
        float ragged(float size) {
          vec3 brick = floor(brickwork.xyz / size + 0.37);
          return hash(vec2(brick.x + brick.z * 7.0, brick.y)) - 0.5;
        }
        void main() {`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        float bite = ragged(0.45);
        float crack = ragged(1.3);
        vec3 torn = brickwork.xyz + vec3(bite + crack, bite - crack, crack - bite) * ${decimal(rooms.torn)};
        vec3 chamber = clamp(floor(vec3((torn.x - plot.x) / plot.z, torn.y / rise, (torn.z - plot.y) / plot.w)), vec3(0.0), plan - 1.0);
        float number = slice.x + chamber.x + plan.x * (chamber.z + plan.z * chamber.y);
        vec2 hole = texelFetch(holes, ivec2(mod(number, ${decimal(line)}), number / ${decimal(line)}), 0).rg;
        if (hole.r > 0.75 || brickwork.w < 0.0 || chamber.y < slice.y || chamber.y >= slice.z || chamber.x < aisle.x || chamber.x >= aisle.y) discard;`)
      .replace('#include <lights_lambert_fragment>', `
        diffuseColor.g *= 1.0 - (gl_FrontFacing ? hole.g * (0.8 + 0.4 * crack) : 0.7);
        totalEmissiveRadiance.g *= gl_FrontFacing && hole.r < 0.25 ? 1.0 : 0.0;
        float blaze = step(0.5, hole.r) * (gl_FrontFacing ? ${isGlazed ? 'pane.x * pane.y * mix(0.3, 1.0, bulb)' : '0.0'} : 1.0) * (0.75 + 0.5 * crack);
        diffuseColor.r += blaze * ${decimal(heat(rooms.ablaze) - heat(0))};
        totalEmissiveRadiance.g += blaze * ${decimal(lights.fire)};
        #include <lights_lambert_fragment>`);
  };
  material.customProgramCacheKey = () => `${source.customProgramCacheKey()} holes`;
  return material;
};
