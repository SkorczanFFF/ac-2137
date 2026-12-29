import { gunsFor } from '../config/guns.js';
import { t } from '../core/i18n.js';
import { loadMapOf } from '../maps/index.js';
import { loadMission } from '../missions/index.js';
import { ticksOf } from '../missions/progress.js';
import { stagesOf } from '../missions/stages.js';
import { isContract, isFree, tickList } from './contract.js';
import { legend } from './dial.js';
import { clock, controls, rows } from './format.js';
import { drawMaps } from './minimap.js';
import { exit, missionId, restart } from './navigation.js';
import { planOf } from './plan.js';
import { boostSliders, slide } from './sliders.js';

const painted = () => Promise.race([
  new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  new Promise(resolve => setTimeout(resolve, 100)),
]);

const conditions = () => `
  <section><h3 class="plate">${t('limit.title')}</h3><dl class="limits"></dl></section>
  ${isContract ? `<section><h3 class="plate">${t('tick.title')}</h3><div class="ticks"></div></section>` : ''}
  <section><h3 class="plate">${t(isContract ? 'marks.plan' : 'marks.title')}</h3>${legend()}<p>${t(isContract ? 'signs' : 'recognition')}</p></section>
`;

const briefing = () => `
  <header>
    <h2>${t(`mission.${missionId}.name`)}</h2>
    <p>${t(`mission.${missionId}.place`)}</p>
    <p class="story">${t(`mission.${missionId}.briefing`)}</p>
  </header>
  ${isFree ? `<section>${boostSliders()}</section>` : conditions()}
  <section><h3 class="plate">${t('arsenal')}</h3><dl class="arsenal">${rows(Object.entries(gunsFor(isFree)).map(([id, { name }]) => [name, t(`${isContract ? 'wreckingGun' : 'gun'}.${id}`)]))}</dl></section>
  <section><h3 class="plate">${t('controls.title')}</h3>${controls()}</section>
`;

const given = ({ goal = {} }) => Object.fromEntries(Object.entries(goal).filter(([, value]) => value));
const limits = mission => {
  const stages = stagesOf(mission);
  const { type, ...numbers } = Object.assign({}, ...[mission, ...stages].map(given));
  return rows(Object.entries({ ...numbers, grain: mission.grain && `${mission.grain}%`, victims: mission.victims })
    .filter(([key, value]) => value && !(stages.length && key === 'seconds'))
    .map(([key, value]) => [key === 'seconds' ? clock(value) : value, t(`limit.${key}`)]));
};

const terms = ({ goal, marks }, { objects }) => {
  const { target, spared } = planOf({ goal, marks }, objects);
  const count = (key, places) => {
    const houses = places.flatMap(place => place.houses).length;
    const streets = places.filter(place => !place.houses.length).length;
    return [[houses, `limit.${key}`], [streets, `limit.${key}Street`]];
  };
  return rows([...count('target', target), ...count('spared', spared), ...Object.entries(goal.shells).reverse().map(([gun, shells]) => [shells, `limit.${gun}`])]
    .filter(([value]) => value)
    .map(([value, key]) => [value, t(key)]));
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
      const article = root.querySelector('article');
      article.innerHTML = briefing();
      article.oninput = ({ target }) => slide(target);
      root.classList.add('briefed');
      menu.textContent = t(exit.name);
      dial.dataset.map = missionId;
      drawMaps(root);
      if (isFree) return;
      const mission = await loadMission(missionId);
      root.querySelector('.limits').innerHTML = isContract ? terms(mission, await loadMapOf(mission)) : limits(mission);
      if (isContract) root.querySelector('.ticks').outerHTML = tickList(ticksOf(missionId), mission.goal.thrifty);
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
