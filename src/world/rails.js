import { Mesh } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundOrder } from '../config/scene.js';
import { createStrip } from './strip.js';
import { surfaceMaterial } from './surface.js';

const gauge = 1.52;
const bed = 2.4;

const track = ({ road, contrast, albedo }) => ({
  helpers: 'float cover(float x, float width, float pixel) { return clamp((width - abs(x)) / pixel + 0.5, 0.0, 1.0) * min(width * 2.0 / pixel, 1.0); }',
  inputs: { side: 'float', along: 'float', iron: 'float' },
  prepare: `
    float rail = iron * cover(abs(side) - ${(gauge / 2).toFixed(2)}, 0.08, fwidth(side));
    float run = fwidth(along);
    float sleeper = cover((fract(along / 0.6) - 0.5) * 0.6, 0.13, run) * smoothstep(0.4, 0.2, run) * step(abs(side), 1.35);
  `,
  celsius: `${road.toFixed(1)} + ${contrast.toFixed(2)} * (fine * 0.6 + 1.5 - sleeper * 1.5 - rail * 6.0)`,
  albedo: `mix(${albedo.road.toFixed(3)} * (0.75 + fine * 0.05 + sleeper * 0.35), 0.75, rail)`,
  alpha: `mix(0.7 * smoothstep(${bed.toFixed(1)}, ${(bed - 0.9).toFixed(1)}, abs(side) + grain(at / 1.7)), rail, iron)`,
});

export const createRails = (rails, climate) => {
  const strips = [[bed, 0], [gauge, 1]].flatMap(([edge, iron]) => Object.values(rails).map(path => createStrip(path, edge, 1, { iron: path.samples.map(() => iron) })));
  return Object.assign(new Mesh(mergeGeometries(strips), surfaceMaterial(track(climate))), { renderOrder: groundOrder.road + 0.5 });
};
