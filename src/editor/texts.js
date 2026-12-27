import en from '../locales/editor.en.json';
import pl from '../locales/editor.pl.json';
import { settings } from '../core/settings.js';
import { fill } from './describe.js';

const texts = { pl, en };

export const t = (path, values) => {
  const text = path.split('.').reduce((node, key) => node?.[key], texts[settings.language]) ?? path.split('.').at(-1);
  return typeof text === 'string' ? fill(text, values) : text;
};
