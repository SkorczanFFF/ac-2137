import en from '../locales/en.json';
import pl from '../locales/pl.json';
import { settings } from './settings.js';

const texts = { pl, en };

export const find = (languages, path) => path.split('.').reduce((node, key) => node?.[key], languages[settings.language]);
export const t = path => find(texts, path) ?? path;
