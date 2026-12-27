import pl from '../locales/pl.json';
import en from '../locales/en.json';
import { saveSettings, settings } from './settings.js';

const texts = { pl, en };

export const t = key => texts[settings.language][key];
export const currentLanguage = () => settings.language;
export const switchLanguage = () => saveSettings({ language: settings.language === 'pl' ? 'en' : 'pl' });
