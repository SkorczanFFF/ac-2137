import { DataTexture, FloatType, LinearFilter, Mesh, PlaneGeometry, RedFormat } from 'three';
import { quality } from '../config/quality.js';
import { heat, heatMaterial } from '../render/thermal.js';
import { cells, groundCelsius, size } from './terrain.js';

const texels = quality.heatTexels;

const groundMaterial = () => {
  const data = new Float32Array(texels * texels);
  for (let row = 0; row < texels; row++) {
    for (let column = 0; column < texels; column++) {
      const x = ((column + 0.5) / texels - 0.5) * size;
      const z = (0.5 - (row + 0.5) / texels) * size;
      data[row * texels + column] = heat(groundCelsius(x, z));
    }
  }
  const heatMap = new DataTexture(data, texels, texels, RedFormat, FloatType);
  heatMap.minFilter = heatMap.magFilter = LinearFilter;
  heatMap.needsUpdate = true;

  const material = heatMaterial(0, { color: 0xffffff });
  material.onBeforeCompile = shader => {
    shader.uniforms.heatMap = { value: heatMap };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 groundUv;\nvarying vec2 groundAt;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ngroundUv = uv;\ngroundAt = position.xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 groundUv;
        varying vec2 groundAt;
        uniform sampler2D heatMap;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float grain(vec2 p) {
          vec2 i = floor(p);
          vec2 f = smoothstep(0.0, 1.0, fract(p));
          return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y) - 0.5;
        }`)
      .replace('#include <color_fragment>', 'diffuseColor.rgb = vec3(texture2D(heatMap, groundUv).r + grain(groundAt * 0.7) * 0.014 + grain(groundAt * 2.3) * 0.01);');
  };
  return material;
};

export const createGround = heights => {
  const geometry = new PlaneGeometry(size, size, cells, cells).rotateX(-Math.PI / 2);
  heights.forEach((height, i) => geometry.attributes.position.setY(i, height));
  geometry.computeVertexNormals();
  return new Mesh(geometry, groundMaterial());
};
