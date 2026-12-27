import { t } from '../core/i18n.js';
import { choices } from '../core/settings.js';
import { missionIds } from '../missions/index.js';
import { bestTime, isUnlocked } from '../missions/progress.js';
import { clock, rows } from './format.js';
import { needsInstall } from './fullscreen.js';
import { openMission } from './navigation.js';
import { openScreen } from './screen.js';
import { openSettings } from './settings.js';

const bestTimes = id => `<dl>${rows(choices.mode.map(mode => {
  const time = bestTime(id, mode);
  return [t(`settings.${mode}`), time === undefined ? t('notWon') : clock(time)];
}))}</dl>`;

const card = (id, i) => `
  <button class="card" data-action="play" data-value="${id}" ${isUnlocked(id) ? '' : 'disabled'}>
    <small>${t('missionNumber')} ${i + 1}</small>
    <strong>${t(`mission.${id}.name`)}</strong>
    <span>${t(`mission.${id}.place`)}</span>
    ${isUnlocked(id) ? bestTimes(id) : `<em>${t('locked')}</em>`}
  </button>
`;

const draw = () => `
  <header>
    <div><h1>AC-2137</h1><p>${t(needsInstall ? 'install' : 'tagline')}</p></div>
    <button class="action" data-action="settings">${t('settings.title')}</button>
  </header>
  <div class="cards scroll">${missionIds.map(card).join('')}</div>
`;

export const openMenuScreen = () => openScreen('menu', draw, { play: openMission, settings: () => openSettings(openMenuScreen) });
