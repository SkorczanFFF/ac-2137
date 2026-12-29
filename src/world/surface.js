import { BufferAttribute, BufferGeometry } from 'three';
import { hashShader } from '../render/hash.js';
import { heat, sensorMaterial } from '../render/thermal.js';
import { boundsOf } from './polygon.js';

const shared = `${hashShader}
  float grain(vec2 p) {
    vec2 i = floor(p);
    vec2 f = smoothstep(0.0, 1.0, fract(p));
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y) - 0.5;
  }
  float cover(float x, float width, float pixel) { return clamp((width - abs(x)) / pixel + 0.5, 0.0, 1.0) * min(width * 2.0 / pixel, 1.0); }
`;

const overlay = { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };

export const geometryOf = (attributes, indices = null) => {
  const geometry = new BufferGeometry().setIndex(indices);
  for (const [name, [list, size]] of Object.entries(attributes)) geometry.setAttribute(name, new BufferAttribute(new Float32Array(list), size));
  return geometry;
};

// The triangles of the land under an outline, split like the land itself. `add` takes over one vertex of it and says whether it lies inside.
export const drape = ({ cells, cell, half }, points, margin, add) => {
  const [[left, right], [top, bottom]] = boundsOf(points).map(([low, high]) => [Math.max(Math.floor((low - margin + half) / cell), 0), Math.min(Math.ceil((high + margin + half) / cell), cells)]);
  const wide = right - left + 1;
  const [isInside, indices] = [[], []];
  for (let row = top; row <= bottom; row++) {
    for (let column = left; column <= right; column++) {
      const c = isInside.push(add(row * (cells + 1) + column)) - 1;
      if (row === top || column === left) continue;
      const [a, b, d] = [c - wide - 1, c - 1, c - wide];
      for (const corners of [[a, b, d], [b, c, d]]) if (corners.some(corner => isInside[corner])) indices.push(...corners);
    }
  }
  return indices;
};

export const surfaceMaterial = ({ celsius, albedo, alpha, slope, glow, rise, prepare = '', helpers = '', inputs = {}, uniforms = {} }) => {
  const material = sensorMaterial(alpha ? overlay : {});
  const declare = write => Object.entries(inputs).map(([name, type]) => write(name, type)).join('');
  const varyings = `varying vec2 at;${declare((name, type) => `varying ${type} ${name};`)}`;
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${varyings}${declare((name, type) => `attribute ${type} vertex_${name};`)}${rise ? Object.keys(uniforms).filter(name => rise.includes(name)).map(name => `uniform float ${name};`).join('') : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nat = position.xz;${declare(name => `${name} = vertex_${name};`)}${rise ? `float lifted = ${rise};transformed.y += lifted;depth += lifted;` : ''}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${varyings}${Object.entries(uniforms).map(([name, { value }]) => `uniform ${value.isTexture ? 'sampler2D' : 'float'} ${name};`).join('')}${shared}${helpers}`)
      .replace('#include <color_fragment>', `
        float fine = grain(at * 0.7) * 2.0 + grain(at * 2.3) * 1.5;
        ${prepare}
        diffuseColor.rgb = vec3(${heat(0).toFixed(5)} + ${(heat(1) - heat(0)).toFixed(6)} * (${celsius}), ${albedo}, 0.0);
        ${alpha ? `diffuseColor.a = ${alpha};` : ''}
        ${glow ? `totalEmissiveRadiance.g = diffuseColor.g * ${glow};` : ''}`)
      .replace('#include <normal_fragment_maps>', slope ? `vec2 tilt = ${slope};\nnormal = normalize(normal - mat3(viewMatrix) * vec3(tilt.x, 0.0, tilt.y));` : '');
  };
  material.customProgramCacheKey = () => prepare + celsius + albedo + alpha + slope + glow + rise;
  return material;
};
