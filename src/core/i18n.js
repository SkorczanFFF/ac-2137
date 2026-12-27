import pl from '../locales/pl.json';
import en from '../locales/en.json';

const texts = { pl, en };
let language = localStorage.getItem('language') ?? (navigator.language.startsWith('pl') ? 'pl' : 'en');

export const t = key => texts[language][key];
export const currentLanguage = () => language;
export const switchLanguage = () => {
  language = language === 'pl' ? 'en' : 'pl';
  localStorage.setItem('language', language);
};
