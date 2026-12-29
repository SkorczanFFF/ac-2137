import { BufferAttribute, BufferGeometry, Mesh, ShaderMaterial, Vector3 } from 'three';
import { tracks as rules } from '../config/vehicles.js';
import { glowing } from '../render/blending.js';
import { heat } from '../render/thermal.js';
import { heightAt, roadGap, spanAt } from '../world/terrain.js';
import { flatDistance } from './targets.js';

const lift = 0.06;
const layout = { position: 3, side: 1, born: 1, power: 1 };

const trackMaterial = (contrast, clock) => new ShaderMaterial({
  ...glowing,
  polygonOffset: true,
  polygonOffsetFactor: -3,
  polygonOffsetUnits: -3,
  uniforms: { time: clock },
  vertexShader: `
    attribute float side;
    attribute float born;
    attribute float power;
    varying float across;
    varying float warmth;
    uniform float time;
    void main() {
      across = side;
      warmth = power * exp((born - time) / ${rules.cooling.toFixed(1)});
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    varying float across;
    varying float warmth;
    void main() {
      float pixel = fwidth(across);
      float wheel = 1.0 - smoothstep(0.12, 0.3 + pixel, abs(abs(across) - 1.0));
      gl_FragColor = vec4(${((heat(rules.heat) - heat(0)) * contrast).toFixed(5)} * wheel * warmth / (1.0 + pixel), 0.0, 0.0, 1.0);
    }
  `,
});

const edges = ({ position: { x, z }, heading, size }) => [-1, 1].map(side => {
  const reach = side * (size.x / 2 + rules.margin);
  const [u, v] = [x + Math.cos(heading) * reach, z - Math.sin(heading) * reach];
  return [u, heightAt(u, v) + lift, v];
});

export const createTracks = (scene, { climate, clock }) => {
  const last = new Map();
  const corners = Array.from({ length: rules.count }, (_, slot) => [0, 2, 1, 1, 2, 3].map(i => i + slot * 4)).flat();
  const geometry = new BufferGeometry().setIndex(corners);
  for (const [name, size] of Object.entries(layout)) geometry.setAttribute(name, new BufferAttribute(new Float32Array(rules.count * 4 * size), size));
  const mesh = new Mesh(geometry, trackMaterial(climate.contrast, clock));
  mesh.frustumCulled = false;
  scene.add(mesh);
  let next = 0;

  const lay = (from, to, vehicle) => {
    const side = (vehicle.size.x / 2 + rules.margin) / (vehicle.size.x / 2 - rules.inset);
    const values = {
      position: [...from.edges, ...to.edges].flat(),
      side: [-side, side, -side, side],
      born: [from.born, from.born, to.born, to.born],
      power: [from.power, from.power, to.power, to.power],
    };
    for (const [name, array] of Object.entries(values)) {
      const start = next * 4 * layout[name];
      geometry.attributes[name].set(array, start);
      geometry.attributes[name].addUpdateRange(start, array.length);
      geometry.attributes[name].needsUpdate = true;
    }
    next = (next + 1) % rules.count;
  };

  const roll = vehicle => {
    const from = last.get(vehicle);
    if (from && flatDistance(from.at, vehicle.position) < rules.step) return;
    const { x, z } = vehicle.position;
    if (spanAt(x, z)) {
      last.delete(vehicle);
      return;
    }
    const to = { at: new Vector3(x, 0, z), edges: edges(vehicle), born: clock.value, power: (roadGap(x, z) < rules.verge ? rules.paved : 1) * (0.6 + 0.4 * Math.random()) };
    if (from) lay(from, to, vehicle);
    last.set(vehicle, to);
  };

  return {
    update(vehicles) {
      for (const vehicle of vehicles) if (vehicle.alive && !vehicle.afloat && !vehicle.escaped) roll(vehicle);
    },
  };
};
