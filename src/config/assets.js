import models from '../models/models.json' with { type: 'json' };

export { models };

export const skins = {
  building: { sky: [-7, 0], patch: [4, 0.4], leaf: [1.5, 0.25], seam: [1.6, -0.2] },
  metal: { sky: [-3, 0], patch: [3, 0.4], leaf: [1, 0.15], seam: [0.8, -0.12] },
  vehicle: { sky: [-4, 0], patch: [2, 0.2], leaf: [2, 0.15], seam: [0, 0] },
  stone: { sky: [0, 0], patch: [3, 0.4], leaf: [3, 0.5], seam: [0, 0] },
  foliage: { sky: [-3, 0], patch: [3, 0.4], leaf: [2, 2], seam: [0, 0] },
};

export const torn = 1;
