import { emit, on } from './core/events.js';
import { useTexts } from './core/i18n.js';
import { localId, readLocal } from './core/local.js';
import { settings } from './core/settings.js';
import { blockPageZoom } from './core/zoom.js';
import { hasMission } from './missions/index.js';
import { bindRotation, fillScreen } from './ui/fullscreen.js';
import { createLoader } from './ui/loader.js';
import { openMenuScreen } from './ui/menu.js';
import { missionId } from './ui/navigation.js';
import { bindPause } from './ui/pause.js';
import { showResult } from './ui/result.js';

const outro = 4000;
const find = selector => document.querySelector(selector);
const loader = createLoader(find('#loader'));

const applyLanguage = () => { document.documentElement.lang = settings.language; };

const play = async () => {
  document.documentElement.classList.add('playing');
  loader.brief();
  await loader.show('loadEngine', 0.05);
  const { loadGame } = await import('./game.js');
  const fail = error => {
    if (game.state.result) return;
    emit('pause');
    loader.fail(error);
  };
  const game = await loadGame({ canvas: find('#view'), hud: find('#hud'), report: loader.show, fail, missionId });
  on('finished', () => {
    showResult(game);
    setTimeout(game.pause, outro);
  });
  await loader.ready();
  fillScreen();
  game.start();
  bindPause(game);
};

if (missionId === localId) useTexts(readLocal().texts);
on('settings', applyLanguage);
applyLanguage();
blockPageZoom();
bindRotation(find('#rotate'));

if (hasMission(missionId)) {
  play().catch(error => {
    loader.fail(error);
    throw error;
  });
} else {
  openMenuScreen();
  loader.close();
}
