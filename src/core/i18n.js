import en from '../locales/en.json';
import pl from '../locales/pl.json';
import { settings } from './settings.js';

const texts = { pl, en };

export const t = path => path.split('.').reduce((node, key) => node?.[key], texts[settings.language]) ?? path;
