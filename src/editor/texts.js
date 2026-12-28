import { find, t as gameText } from '../core/i18n.js';
import en from '../locales/editor.en.json';
import pl from '../locales/editor.pl.json';
import { fill } from './describe.js';

const texts = { pl, en };

export const t = (path, values) => {
  const text = find(texts, path) ?? gameText(path);
  return typeof text === 'string' ? fill(text, values) : text;
};
