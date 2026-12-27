import { t } from '../core/i18n.js';
import { choices, settings } from '../core/settings.js';
import { loadMap } from '../maps/index.js';
import { loadMission, missionIds } from '../missions/index.js';
import { bestTime, missionState, wonCount } from '../missions/progress.js';
import { clock, missionTitle, rows } from './format.js';
import { needsInstall } from './fullscreen.js';
import { minimap } from './minimap.js';
import { openMission } from './navigation.js';
import { openScreen } from './screen.js';
import { openSettings } from './settings.js';

const icons = {
  locked: '<path d="M5 11H19V21H5ZM8 11V7A4 4 0 0 1 16 7V11"/>',
  next: '<path d="M6 4L20 12L6 20Z"/>',
  open: '<circle cx="12" cy="12" r="8"/>',
  done: '<path d="M4 12L10 18L20 6"/>',
};

const author = 'SkorczanFFF';

const bestTimes = id => `<dl>${rows(choices.mode.map(mode => {
  const time = bestTime(id, mode);
  return [t(`settings.${mode}`), time === undefined ? '-:--' : clock(time)];
}))}</dl>`;

const card = (id, i) => {
  const state = missionState(id);
  return `
    <button class="card ${state}" data-action="play" data-value="${id}" ${state === 'locked' ? 'disabled' : ''} ${state === 'next' ? 'data-first' : ''}>
      <div class="map" data-map="${id}"><b><svg viewBox="0 0 24 24">${icons[state]}</svg>${t(`state.${state}`)}</b></div>
      <div class="about">
        <strong>${missionTitle(id)}</strong>
        <span>${t(`mission.${id}.place`)}</span>
        ${state === 'locked' ? `<p>${t('finishFirst')}: ${missionTitle(missionIds[i - 1])}</p>` : bestTimes(id)}
      </div>
    </button>
  `;
};

const draw = () => `
  <header>
    <div>
      <h1><img class="brand" src="/logo.svg" alt="AC-2137"></h1>
      <p>${t('completed')} ${wonCount()}/${missionIds.length}. ${t('settings.mode')}: ${t(`settings.${settings.mode}`)}.</p>
      <p>${t(needsInstall ? 'install' : 'tagline')}</p>
    </div>
    <button class="action" data-action="settings">${t('settings.title')}</button>
  </header>
  <div class="scroll">
    <div class="cards">${missionIds.map(card).join('')}</div>
    <footer><a href="https://github.com/${author}" target="_blank" rel="noopener">GitHub: ${author}</a></footer>
  </div>
`;

const sketch = async frame => {
  const { map } = await loadMission(frame.dataset.map);
  frame.insertAdjacentHTML('afterbegin', minimap(await loadMap(map)));
};

export const openMenuScreen = () => {
  openScreen('menu', draw, { play: openMission, settings: () => openSettings(openMenuScreen) });
  document.querySelectorAll('[data-map]').forEach(frame => sketch(frame).catch(() => {}));
};
