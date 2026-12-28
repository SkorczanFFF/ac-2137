import models from '../models/models.json' with { type: 'json' };
import { buildings } from './destruction.js';

export { models };

export const hasWindows = id => Boolean(buildings[id]?.shelter && !models[id].skin);

export const kinds = ['house', 'landmark', 'industry', 'vehicle', 'rail', 'boat', 'nature', 'other'];

export const skins = {
  building: { sky: [-7, 0], patch: [4, 0.4], leaf: [1.5, 0.25], seam: [1.6, -0.2], material: 'brick' },
  metal: { sky: [-3, 0], patch: [3, 0.4], leaf: [1, 0.15], seam: [0.8, -0.12], material: 'steel' },
  vehicle: { sky: [-4, 0], patch: [2, 0.2], leaf: [2, 0.15], seam: [0, 0], material: 'steel' },
  stone: { sky: [0, 0], patch: [3, 0.4], leaf: [3, 0.5], seam: [0, 0], material: 'stone' },
  foliage: { sky: [-3, 0], patch: [3, 0.4], leaf: [2, 2], seam: [0, 0], material: 'wood' },
};

export const torn = 1;
