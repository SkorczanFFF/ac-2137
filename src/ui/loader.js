import { guns } from '../config/guns.js';
import { t } from '../core/i18n.js';
import { loadMission } from '../missions/index.js';
import { clock, rows } from './format.js';
import { missionId, openMenu } from './navigation.js';

const painted = () => Promise.race([
  new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  new Promise(resolve => setTimeout(resolve, 100)),
]);

const briefing = () => `
  <header><h2>${t(`mission.${missionId}.name`)}</h2><p>${t(`mission.${missionId}.place`)}</p></header>
  <p>${t(`mission.${missionId}.briefing`)}</p>
  <h3>${t('limit.title')}</h3>
  <dl class="limits"></dl>
  <p>${t('recognition')}</p>
  <h3>${t('arsenal')}</h3>
  <dl>${rows(Object.entries(guns).map(([id, { name }]) => [name, t(`gun.${id}`)]))}</dl>
  <h3>${t('controls.title')}</h3>
  <dl>${rows(t(matchMedia('(pointer: coarse)').matches ? 'controls.touch' : 'controls.mouse'))}</dl>
`;

const limits = ({ goal: { type, ...numbers }, victims }) => rows(Object.entries({ ...numbers, victims })
  .filter(([, value]) => value)
  .map(([key, value]) => [key === 'seconds' ? clock(value) : value, t(`limit.${key}`)]));

export const createLoader = root => {
  const [label, ring, button, menu] = ['.label', '.progress', '.start', '.menu'].map(selector => root.querySelector(selector));
  const show = (key, progress) => {
    label.textContent = t(key);
    ring.style.strokeDashoffset = 1 - progress;
    return painted();
  };
  menu.onclick = openMenu;

  return {
    show,
    async brief() {
      root.querySelector('article').innerHTML = briefing();
      root.classList.add('briefed');
      menu.textContent = t('menu');
      root.querySelector('.limits').innerHTML = limits(await loadMission(missionId));
    },
    async ready() {
      await show('ready', 1);
      button.textContent = t('start');
      button.hidden = false;
      button.focus();
      await new Promise(resolve => button.addEventListener('click', resolve, { once: true }));
      root.classList.add('done');
    },
    fail(error) {
      label.textContent = `${t('failed')}: ${error.message}`;
    },
    close() { root.remove(); },
  };
};
