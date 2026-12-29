import { rooms } from '../config/destruction.js';
import { cityLights, windows as rules } from '../config/scene.js';
import { hashShader } from './hash.js';
import { heat, power } from './thermal.js';

const { gap, sill, size: [width, height], glass, warmth: [dark, bright], widest } = rules;
const { storey } = rooms;
const degree = heat(1) - heat(0);
const decimal = value => value.toFixed(4);
const ownShare = 0.001;

export const stretchOf = lit => lit === undefined ? 1 : 1 + ownShare * (1 + lit);

const varyings = `
  varying vec4 bays;
  flat varying vec3 home;
  flat varying float litShare;
`;

export const glaze = (material, share, isDeserted) => {
  const { onBeforeCompile } = material;
  material.onBeforeCompile = shader => {
    onBeforeCompile(shader);
    Object.assign(shader.uniforms, { power, share: { value: share } });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 bay;
        ${varyings}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        bays = bay;
        home = vec3(instanceMatrix[3].xz, step(0.9999, instanceMatrix[1].y));
        litShare = (instanceMatrix[1].y - 1.0) / ${decimal(ownShare)} - 1.0;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float power;
        uniform float share;
        ${varyings}${hashShader}`)
      .replace('#include <emissivemap_fragment>', `
        vec2 cell = floor(bays.xy);
        vec2 grid = floor(bays.zw + 0.5);
        float side = floor(grid.x / ${decimal(widest)});
        vec2 inside = step(0.0, cell) * step(cell + 0.5, vec2(grid.x - side * ${decimal(widest)}, grid.y));
        vec2 frame = abs(bays.xy - cell - vec2(0.5, ${decimal((sill + height / 2) / storey)})) - vec2(${decimal(width / 2 / gap)}, ${decimal(height / 2 / storey)});
        vec2 pane = inside * clamp(0.5 - frame / max(fwidth(bays.xy), 0.0001), 0.0, 1.0);
        vec2 room = cell + home.xy + side * 17.0;
        float lit = ${isDeserted ? '0.0' : 'step(hash(room), litShare < -0.5 ? share : litShare)'};
        float bulb = hash(room.yx + 5.0);
        diffuseColor.r += pane.x * pane.y * mix(${decimal(dark * degree)}, ${decimal(bright * degree)}, lit);
        diffuseColor.g *= 1.0 - ${decimal(1 - glass)} * pane.x * pane.y;
        totalEmissiveRadiance.g = ${decimal(cityLights.window)} * power * home.z * pane.x * pane.y * lit * (bulb > 0.6 ? 1.0 : 0.2 + 0.6 * bulb);`);
  };
  return material;
};
