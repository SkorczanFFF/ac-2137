import { Box3, BufferAttribute, BufferGeometry, DataTexture, FloatType, Group, Mesh, PlaneGeometry, RedFormat, Sphere, Vector3 } from 'three';
import { climate } from '../config/scene.js';
import { heat, heatMaterial } from '../render/thermal.js';
import { roadX, size } from './terrain.js';

const tiles = 16;
const samples = 2048;

const roadTexture = () => {
  const data = Float32Array.from({ length: samples }, (_, i) => roadX(((i + 0.5) / samples - 0.5) * size));
  const texture = new DataTexture(data, samples, 1, RedFormat, FloatType);
  texture.needsUpdate = true;
  return texture;
};

const groundMaterial = () => {
  const material = heatMaterial(0, { color: 0xffffff });
  material.onBeforeCompile = shader => {
    shader.uniforms.road = { value: roadTexture() };
    shader.uniforms.celsius = { value: new Vector3(climate.ground, climate.road, heat(0)) };
    shader.uniforms.degree = { value: heat(1) - heat(0) };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 at;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nat = position.xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 at;
        uniform sampler2D road;
        uniform vec3 celsius;
        uniform float degree;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float grain(vec2 p) {
          vec2 i = floor(p);
          vec2 f = smoothstep(0.0, 1.0, fract(p));
          return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y) - 0.5;
        }
        float roadAt(float z) {
          float p = (z / ${size.toFixed(1)} + 0.5) * ${samples.toFixed(1)} - 0.5;
          int i = int(floor(p));
          return mix(texelFetch(road, ivec2(i, 0), 0).r, texelFetch(road, ivec2(i + 1, 0), 0).r, fract(p));
        }`)
      .replace('#include <color_fragment>', `
        float side = abs(at.x - roadAt(at.y));
        float fine = grain(at * 0.7) * 2.0 + grain(at * 2.3) * 1.5;
        float open = celsius.x + grain(at / 190.0) * 3.5 + grain(at.yx / 61.0 + 7.0) * 4.0 + grain(at / 17.0) * 3.0 + fine;
        float track = celsius.y + fine * 0.5 + 1.6 * smoothstep(0.7, 0.2, abs(side - 1.4));
        diffuseColor.rgb = vec3(celsius.z + degree * mix(track, open, smoothstep(3.6, 5.6, side)));`);
  };
  return material;
};

const tileGeometry = ({ attributes, index }, cells, row, column) => {
  const span = cells / tiles;
  const indices = new Uint32Array(span * span * 6);
  for (let i = 0; i < span; i++) {
    const start = ((row * span + i) * cells + column * span) * 6;
    indices.set(index.array.subarray(start, start + span * 6), i * span * 6);
  }
  const bounds = new Box3();
  const point = new Vector3();
  indices.forEach(i => bounds.expandByPoint(point.fromBufferAttribute(attributes.position, i)));
  const tile = new BufferGeometry().setIndex(new BufferAttribute(indices, 1));
  tile.setAttribute('position', attributes.position).setAttribute('normal', attributes.normal);
  tile.boundingSphere = bounds.getBoundingSphere(new Sphere());
  return tile;
};

export const createGround = ({ heights, cells }) => {
  const geometry = new PlaneGeometry(size, size, cells, cells).rotateX(-Math.PI / 2);
  heights.forEach((height, i) => geometry.attributes.position.setY(i, height));
  geometry.computeVertexNormals();
  const material = groundMaterial();
  const group = new Group();
  for (let row = 0; row < tiles; row++) {
    for (let column = 0; column < tiles; column++) group.add(new Mesh(tileGeometry(geometry, cells, row, column), material));
  }
  return group;
};
