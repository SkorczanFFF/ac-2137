import { settings } from '../core/settings.js';

export const modes = {
  arcade: { spread: 1, reload: 1, wind: 0, stock: null },
  realistic: { spread: 1.6, reload: 1.5, wind: 5, stock: { g25: 3000, g40: 256, g105: 100 } },
};

export const mode = modes[settings.mode];
