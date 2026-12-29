import { boost, boostKeys } from '../config/guns.js';
import { languages } from '../config/languages.js';
import { modes } from '../config/modes.js';
import { qualities } from '../config/quality.js';
import { touch } from './device.js';
import { emit } from './events.js';
import { read, write } from './storage.js';

export const choices = { language: languages, mode: Object.keys(modes), quality: Object.keys(qualities) };
export const ranges = { volume: { min: 0, max: 1, step: 0.05 }, sensitivity: { min: 0.2, max: 2.5, step: 0.1 }, ...Object.fromEntries(boostKeys.map(key => [key, boost])) };

const defaults = {
  language: navigator.language.startsWith('pl') ? 'pl' : 'en',
  quality: touch ? 'low' : 'high',
  mode: 'arcade',
  volume: 0.7,
  sensitivity: 1,
  ...Object.fromEntries(boostKeys.map(key => [key, 1])),
};

const saved = read('settings');
const isValid = (key, value) => key in choices ? choices[key].includes(value) : value >= ranges[key].min && value <= ranges[key].max;

export const settings = Object.fromEntries(Object.entries(defaults).map(([key, value]) => [key, isValid(key, saved[key]) ? saved[key] : value]));

export const saveSettings = changes => {
  Object.assign(settings, changes);
  write('settings', { ...read('settings'), ...changes });
  emit('settings', settings);
};
