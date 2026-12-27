import { modes } from '../config/modes.js';
import { qualities } from '../config/quality.js';
import { settings } from './settings.js';

export const quality = qualities[settings.quality];
export const mode = modes[settings.mode];
