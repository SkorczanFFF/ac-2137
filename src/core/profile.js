import { modes } from '../config/modes.js';
import { qualities } from '../config/quality.js';
import { settings } from './settings.js';

export const quality = qualities[settings.quality];
export const modeId = settings.mode;
export const mode = modes[modeId];
