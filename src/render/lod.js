import { MathUtils } from 'three';
import { lodPixels, quality } from '../config/quality.js';
import { flight } from '../config/scene.js';

const slant = Math.hypot(flight.radius, flight.altitude);
const entries = [];

export const addLod = (mesh, near, far, detail) => entries.push({ mesh, near, far, detail });

export const updateLod = fov => {
  const metersPerLine = 2 * Math.tan(MathUtils.degToRad(fov / 2)) * slant / quality.lines;
  for (const { mesh, near, far, detail } of entries) mesh.geometry = detail / metersPerLine > lodPixels ? near : far;
};
