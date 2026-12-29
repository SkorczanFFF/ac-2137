import { outOfHull } from '../world/hull.js';
import { boundsOf } from '../world/polygon.js';

const square = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];
const ringOf = sides => Array.from({ length: sides }, (_, i) => [Math.sin, Math.cos].map(wave => wave(i / sides * Math.PI * 2) / 2));

const cornersOf = ({ at: [x, y, z], size: [width, height, depth], turn = 0, top = [1, 1], sides }) => (sides ? ringOf(sides) : square).flatMap(([across, along]) => [[0, 1, 1], [height, ...top]].map(([rise, wide, deep]) => {
  const corner = outOfHull({ x, z, turn }, [across * width * wide, along * depth * deep]);
  return [corner.x, y + rise, corner.z];
}));

// How far the shapes of a model reach along x, y and z. It needs no 3D engine, so the menu uses it too.
export const outlineOf = shapes => boundsOf(shapes.flatMap(cornersOf));
