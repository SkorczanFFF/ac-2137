import { t } from '../core/i18n.js';
import { choices, saveSettings, settings } from '../core/settings.js';
import { openScreen } from './screen.js';
import { slide, slider } from './sliders.js';

const option = (key, value) => `
  <label>
    <input type="radio" name="${key}" value="${value}" ${settings[key] === value ? 'checked' : ''} ${key === 'language' && settings[key] === value ? 'data-first' : ''}>
    <b>${t(`settings.${value}`)}</b>
    ${key === 'language' ? '' : `<span>${t(`settings.${value}About`)}</span>`}
  </label>
`;

const choice = key => `
  <fieldset><legend><span class="plate">${t(`settings.${key}`)}</span></legend>${choices[key].map(value => option(key, value)).join('')}</fieldset>
`;

export const openSettings = (back, restart) => {
  const draw = () => `
    <header><h2>${t('settings.title')}</h2><button class="action" data-action="back">${t('back')}</button></header>
    <form class="scroll">
      <div>${choice('language')}${slider('volume')}${slider('sensitivity')}</div>
      <div>${choice('mode')}${choice('quality')}${restart ? `<p>${t('settings.later')}</p><button type="button" class="action" data-action="restart">${t('restart')}</button>` : ''}</div>
    </form>
  `;
  const change = (input, paint) => {
    const { type, name, value } = input;
    if (type === 'range') return slide(input);
    saveSettings({ [name]: value });
    if (name === 'language') paint();
  };
  openScreen('settings', draw, { back, restart }, change);
};
