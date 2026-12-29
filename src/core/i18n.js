import en from '../locales/en.json';
import pl from '../locales/pl.json';
import { settings } from './settings.js';

const texts = { pl, en };
let own = {};

export const find = (languages, path) => path.split('.').reduce((node, key) => node?.[key], languages[settings.language]);
export const useTexts = extra => { own = extra ?? {}; };
export const t = path => (find(own, path) || find(texts, path)) ?? path;
