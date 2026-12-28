import { guns } from '../config/guns.js';
import { t } from '../core/i18n.js';
import { loadMission } from '../missions/index.js';
import { stagesOf } from '../missions/stages.js';
import { legend } from './dial.js';
import { clock, controls, rows } from './format.js';
import { drawMaps } from './minimap.js';
import { exit, missionId, restart } from './navigation.js';

const painted = () => Promise.race([
  new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  new Promise(resolve => setTimeout(resolve, 100)),
]);

const briefing = () => `
  <header>
    <h2>${t(`mission.${missionId}.name`)}</h2>
    <p>${t(`mission.${missionId}.place`)}</p>
    <p class="story">${t(`mission.${missionId}.briefing`)}</p>
  </header>
  <section><h3 class="plate">${t('limit.title')}</h3><dl class="limits"></dl></section>
  <section><h3 class="plate">${t('marks.title')}</h3>${legend()}<p>${t('recognition')}</p></section>
  <section><h3 class="plate">${t('arsenal')}</h3><dl class="arsenal">${rows(Object.entries(guns).map(([id, { name }]) => [name, t(`gun.${id}`)]))}</dl></section>
  <section><h3 class="plate">${t('controls.title')}</h3>${controls()}</section>
`;

const given = ({ goal = {} }) => Object.fromEntries(Object.entries(goal).filter(([, value]) => value));
const limits = mission => {
  const stages = stagesOf(mission);
  const { type, ...numbers } = Object.assign({}, ...[mission, ...stages].map(given));
  return rows(Object.entries({ ...numbers, victims: mission.victims })
    .filter(([key]) => !(stages.length && key === 'seconds'))
    .map(([key, value]) => [key === 'seconds' ? clock(value) : value, t(`limit.${key}`)]));
};

export const createLoader = root => {
  const [label, dial, ring, button, menu] = ['.label', '.dial', '.progress', '.start', '.menu'].map(selector => root.querySelector(selector));
  const show = (key, progress) => {
    label.textContent = t(key);
    ring.style.strokeDashoffset = 1 - progress;
    return painted();
  };
  menu.onclick = exit.open;

  return {
    show,
    async brief() {
      root.querySelector('article').innerHTML = briefing();
      root.classList.add('briefed');
      menu.textContent = t(exit.name);
      dial.dataset.map = missionId;
      drawMaps(root);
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
      root.classList.remove('done');
      root.classList.add('failed');
      label.textContent = `${t('failed')}: ${error.message}`;
      button.textContent = t('again');
      button.hidden = false;
      button.onclick = restart;
      button.focus();
    },
    close() { root.remove(); },
  };
};
