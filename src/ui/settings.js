import { t } from '../core/i18n.js';
import { choices, ranges, saveSettings, settings } from '../core/settings.js';
import { openScreen } from './screen.js';

const percent = key => `${Math.round(settings[key] * 100)}%`;

const option = (key, value) => `
  <label>
    <input type="radio" name="${key}" value="${value}" ${settings[key] === value ? 'checked' : ''} ${key === 'language' && settings[key] === value ? 'data-first' : ''}>
    <b>${t(`settings.${value}`)}</b>
    ${key === 'language' ? '' : `<span>${t(`settings.${value}About`)}</span>`}
  </label>
`;

const choice = key => `
  <fieldset class="${key}"><legend>${t(`settings.${key}`)}</legend>${choices[key].map(value => option(key, value)).join('')}</fieldset>
`;

const slider = key => {
  const { min, max, step } = ranges[key];
  return `
    <label class="slider">
      ${t(`settings.${key}`)} <output>${percent(key)}</output>
      <input type="range" name="${key}" min="${min}" max="${max}" step="${step}" value="${settings[key]}">
    </label>
  `;
};

export const openSettings = (back, playing = false) => {
  const draw = () => `
    <header><h2>${t('settings.title')}</h2><button class="action" data-action="back">${t('back')}</button></header>
    <form class="scroll">
      <div>${choice('language')}${Object.keys(ranges).map(slider).join('')}</div>
      <div>${choice('mode')}${choice('quality')}${playing ? `<p>${t('settings.later')}</p>` : ''}</div>
    </form>
  `;
  const change = ({ type, name, value, labels }, paint) => {
    saveSettings({ [name]: type === 'range' ? Number(value) : value });
    if (type === 'range') labels[0].querySelector('output').textContent = percent(name);
    if (name === 'language') paint();
  };
  openScreen('settings', draw, { back }, change);
};
