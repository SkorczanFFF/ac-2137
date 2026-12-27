import { on } from '../core/events.js';
import { t } from '../core/i18n.js';
import { fillScreen } from './fullscreen.js';
import { missionId, openMenu, restart } from './navigation.js';
import { closeScreen, openScreen } from './screen.js';
import { openSettings } from './settings.js';

const portrait = matchMedia('(pointer: coarse) and (orientation: portrait)');

const draw = () => `
  <h2>${t('pause')}</h2>
  <p>${t(`mission.${missionId}.name`)}</p>
  <nav>
    <button class="action main" data-action="resume" data-first>${t('resume')}</button>
    <button class="action" data-action="settings">${t('settings.title')}</button>
    <button class="action" data-action="restart">${t('restart')}</button>
    <button class="action" data-action="menu">${t('menu')}</button>
  </nav>
`;

export const bindPause = game => {
  let paused = false;

  const hold = () => { if (portrait.matches) game.pause(); };

  const open = () => openScreen('pause', draw, { resume, settings: () => openSettings(open, true), restart, menu: openMenu });
  const resume = () => {
    paused = false;
    closeScreen();
    fillScreen();
    game.resume();
    hold();
  };
  const pause = () => {
    if (paused || game.state.result) return;
    paused = true;
    game.pause();
    document.exitPointerLock?.();
    open();
  };

  on('pause', pause);
  addEventListener('keydown', ({ code, repeat }) => {
    if (code === 'Escape') pause();
    if (code === 'KeyP' && !repeat) paused ? resume() : pause();
  });
  document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement) pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) game.state.result ? game.pause() : pause(); });
  portrait.addEventListener('change', ({ matches }) => {
    if (matches) pause();
    else if (!paused && !game.state.result) game.resume();
  });
  hold();
};
