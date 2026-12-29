import { modes } from '../config/modes.js';
import { qualities } from '../config/quality.js';
import { flight } from '../config/scene.js';
import { touch } from './device.js';
import { settings } from './settings.js';

export const quality = qualities[settings.quality];
export const modeId = settings.mode;
export const mode = modes[modeId];
export const shellsOf = ({ shells }) => Object.fromEntries(Object.entries(shells).map(([gun, count]) => [gun, Math.round(count * mode.shells)]));
export const sway = mode.sway * (touch ? flight.touch : 1);
