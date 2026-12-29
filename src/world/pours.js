import { BufferAttribute, BufferGeometry, Mesh } from 'three';
import { groundOrder, splash } from '../config/scene.js';
import { surfaceMaterial } from './surface.js';

const speed = 9;

export const createPour = ({ width, points }, { water, contrast, albedo }, { age }, clock) => {
  const [positions, normals, sides, alongs, indices] = [[], [], [], [], []];
  let along = 0;
  points.forEach(([x, z, height], i) => {
    const [[fromX, fromZ, high], [toX, toZ, low]] = [points[Math.max(i - 1, 0)], points[Math.min(i + 1, points.length - 1)]];
    const run = Math.hypot(toX - fromX, toZ - fromZ) || 1;
    const steep = Math.hypot(run, high - low);
    const [dx, dz] = [(toX - fromX) / run, (toZ - fromZ) / run];
    if (i) along += Math.hypot(x - points[i - 1][0], z - points[i - 1][1], height - points[i - 1][2]);
    for (const side of [-1, 1]) {
      positions.push(x + dz * side * width / 2, height, z - dx * side * width / 2);
      normals.push(dx * (high - low) / steep, run / steep, dz * (high - low) / steep);
      sides.push(side * width / 2);
      alongs.push(along);
    }
    if (i) indices.push(...[[-2, 0, -1], [0, 1, -1]].flat().map(corner => corner + i * 2));
  });
  const geometry = new BufferGeometry().setIndex(indices);
  for (const [name, list, size] of [['position', positions, 3], ['normal', normals, 3], ['vertex_side', sides, 1], ['vertex_along', alongs, 1]]) geometry.setAttribute(name, new BufferAttribute(new Float32Array(list), size));
  const material = surfaceMaterial({
    uniforms: { age, time: clock },
    inputs: { side: 'float', along: 'float' },
    prepare: `
      float fall = along - time * ${speed.toFixed(1)};
      float churn = grain(vec2(side / 1.1, fall / 9.0)) + grain(vec2(side / 0.45 + 7.0, fall / 4.0)) * 0.7 + grain(vec2(side / 2.6, fall / 2.2)) * 0.6;
      float front = age * ${speed.toFixed(1)} - along + churn * 3.0;
    `,
    celsius: `${water.toFixed(2)} + ${contrast.toFixed(2)} * churn * 1.5`,
    albedo: `mix(${albedo.water.toFixed(3)}, ${splash.foam.albedo.toFixed(2)}, smoothstep(-0.8, 0.5, churn))`,
    alpha: `step(0.001, age) * smoothstep(0.0, 2.0, front) * smoothstep(${(width / 2).toFixed(2)}, ${(width / 2 - 1).toFixed(2)}, abs(side) - churn * 0.5) * smoothstep(-1.4, -0.4, churn)`,
  });
  return Object.assign(new Mesh(geometry, material), { renderOrder: groundOrder.foam });
};
