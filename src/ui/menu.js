import { t } from '../core/i18n.js';
import { choices, settings } from '../core/settings.js';
import { campaign, contractIds, freeIds, missionIds, orderIds } from '../missions/index.js';
import { bestTime, missionState, ticksOf, wonCount } from '../missions/progress.js';
import { tickRow } from './contract.js';
import { clock, missionTitle } from './format.js';
import { needsInstall } from './fullscreen.js';
import { icons as common } from './icons.js';
import { openEditor, openMission, sectionId } from './navigation.js';
import { openScreen } from './screen.js';
import { openSettings } from './settings.js';

const icons = {
  locked: '<path d="M5 11H19V21H5ZM8 11V7A4 4 0 0 1 16 7V11"/>',
  next: '<path d="M6 4L20 12L6 20Z"/>',
  open: '<circle cx="12" cy="12" r="8"/>',
  done: '<path d="M4 12L10 18L20 6"/>',
  editor: '<path d="M12 3L14.6 9.2L21.3 9.8L16.2 14.2L17.8 20.8L12 17.3L6.2 20.8L7.8 14.2L2.7 9.8L9.4 9.2Z"/>',
};

const author = 'https://github.com/SkorczanFFF';

const bestTimes = id => choices.mode
  .filter(mode => bestTime(id, mode))
  .map(mode => `<span>${t(`settings.${mode}`)} <b>${clock(bestTime(id, mode))}</b></span>`)
  .join('');

const card = id => {
  const state = missionState(id);
  return `
    <button class="card ${state}" data-action="play" data-value="${id}" ${state === 'locked' ? 'disabled' : ''}>
      <span class="map" data-map="${id}"></span>
      <strong>${missionTitle(id)}</strong>
      <svg viewBox="0 0 24 24">${icons[state]}</svg>
      <span>${t(`mission.${id}.place`)}</span>
      <span class="state">${bestTimes(id) || t(`state.${state}`)}</span>
    </button>
  `;
};

const editorCard = () => `
  <button class="card editor" data-action="editor">
    <span class="map"><svg class="terrain" viewBox="-60 -40 120 80"><polyline points="-60,30 -30,14 18,-12 60,-26"/><path d="M-34 10h8v8h-8zM14 -16h8v8h-8zM-6 -5v12M-12 1h12"/></svg></span>
    <strong>${t('editorTitle')}</strong>
    <svg viewBox="0 0 24 24">${icons.editor}</svg>
    <span>${t('editorAbout')}</span>
  </button>
`;

const cards = () => [
  ...campaign.map(card),
  campaign.some(id => missionState(id) === 'locked') ? '' : editorCard(),
  ...missionIds.filter(id => !campaign.includes(id)).map(card),
].join('');

const hasWrecking = () => missionState(missionIds[1]) !== 'locked';
const wreckingIcon = `<svg class="wreck" viewBox="0 0 24 24">${common.wrecking}</svg>`;
const wreckingTitle = () => `${wreckingIcon}${t('contract.title')} ${orderIds.filter(id => ticksOf(id)?.done).length}/${orderIds.length}`;

const wreckingCard = id => `
  <button class="card" data-action="play" data-value="${id}">
    <span class="map" data-map="${id}"></span>
    <strong>${t(`mission.${id}.name`)}</strong>
    <span>${t(`mission.${id}.place`)}</span>
    <span class="state">${freeIds.includes(id) ? wreckingIcon : tickRow(ticksOf(id))}</span>
  </button>
`;

const wrecking = () => `
  <section class="wrecking" id="${sectionId}">
    <h2 class="plate">${wreckingTitle()}</h2>
    <p>${t('contract.about')}</p>
    <div class="cards">${contractIds.map(wreckingCard).join('')}</div>
  </section>
`;

const featured = () => {
  const next = missionIds.find(id => missionState(id) === 'next');
  const id = next ?? missionIds[0];
  return `
    <section class="featured">
      <p class="plate">${t(next ? 'state.next' : 'campaignDone')}</p>
      <div class="map" data-map="${id}"></div>
      <h2>${missionTitle(id)}</h2>
      <p>${t(`mission.${id}.place`)}</p>
      <p class="story">${t(`mission.${id}.briefing`)}</p>
      <button class="action main" data-action="play" data-value="${id}" data-first>${t('play')}</button>
      <p>${t('settings.mode')}: ${t(`settings.${settings.mode}`)}</p>
      ${hasWrecking() ? `<button class="action lead" data-action="wrecking">${wreckingTitle()}</button>` : ''}
    </section>
  `;
};

const draw = () => `
  <header>
    <h1><img class="brand" src="/logo.svg" alt="AC-2137"></h1>
    <p>${t(needsInstall ? 'install' : 'tagline')}</p>
    <a href="${author}" target="_blank" rel="noopener">GitHub</a>
    <button class="action" data-action="settings">${t('settings.title')}</button>
  </header>
  <div class="scroll">
    ${featured()}
    <section>
      <p class="plate">${t('completed')} ${wonCount()}/${missionIds.length}</p>
      <div class="cards">${cards()}</div>
      ${hasWrecking() ? wrecking() : ''}
    </section>
  </div>
`;

const showWrecking = behavior => {
  const section = document.getElementById(sectionId);
  section?.scrollIntoView({ behavior });
  section?.querySelector('.card').focus({ preventScroll: true });
};

export const openMenuScreen = () => {
  openScreen('menu', draw, { play: openMission, editor: openEditor, settings: () => openSettings(openMenuScreen), wrecking: () => showWrecking('auto') });
  if (location.hash === `#${sectionId}`) showWrecking('instant');
};
