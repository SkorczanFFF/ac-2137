import { boosts, guns } from '../config/guns.js';
import { t } from '../core/i18n.js';
import { ranges, saveSettings, settings } from '../core/settings.js';

const percent = key => `${Math.round(settings[key] * 100)}%`;

export const slider = (key, name = t(`settings.${key}`)) => {
  const { min, max, step } = ranges[key];
  return `
    <label class="slider">
      ${name} <b>${percent(key)}</b>
      <input type="range" name="${key}" min="${min}" max="${max}" step="${step}" value="${settings[key]}">
    </label>
  `;
};

export const slide = ({ name, value, labels }) => {
  saveSettings({ [name]: Number(value) });
  labels[0].querySelector('b').textContent = percent(name);
};

export const boostSliders = () => `
  <p class="plate">${t('boost.title')}</p>
  ${Object.entries(boosts).map(([gun, kinds]) => `
    <div class="boosts" role="group" aria-label="${guns[gun].name}"><span>${guns[gun].name}</span>${kinds.map(kind => slider(`${gun}.${kind}`, t(`boost.${kind}`))).join('')}</div>
  `).join('')}
`;
