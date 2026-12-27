import { on } from './core/events.js';
import { t } from './core/i18n.js';
import { settings } from './core/settings.js';
import { blockPageZoom } from './core/zoom.js';
import { hasMission } from './missions/index.js';
import { fillScreen } from './ui/fullscreen.js';
import { createLoader } from './ui/loader.js';
import { openMenuScreen } from './ui/menu.js';
import { missionId } from './ui/navigation.js';
import { bindPause } from './ui/pause.js';
import { showResult } from './ui/result.js';

const find = selector => document.querySelector(selector);
const loader = createLoader(find('#loader'));

const applyLanguage = () => {
  document.documentElement.lang = settings.language;
  find('#rotate').textContent = t('rotate');
};

const play = async () => {
  document.documentElement.classList.add('playing');
  loader.brief();
  await loader.show('loadEngine', 0.05);
  const { loadGame } = await import('./game.js');
  const game = await loadGame({ canvas: find('#view'), hud: find('#hud'), report: loader.show, missionId });
  on('finished', () => showResult(game.state));
  await loader.ready();
  if (matchMedia('(pointer: coarse)').matches) fillScreen();
  game.start();
  bindPause(game);
};

on('settings', applyLanguage);
applyLanguage();
blockPageZoom();

if (hasMission(missionId)) {
  play().catch(error => {
    loader.fail(error);
    throw error;
  });
} else {
  openMenuScreen();
  loader.close();
}
