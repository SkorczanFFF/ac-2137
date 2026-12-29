import { keys } from '../config/keys.js';
import { touch } from '../core/device.js';
import { on } from '../core/events.js';
import { t } from '../core/i18n.js';
import { modeId } from '../core/profile.js';
import { isContract, isFree, isOrder } from './contract.js';
import { field } from './dial.js';
import { clock, controls, rows } from './format.js';
import { fillScreen } from './fullscreen.js';
import { exit, missionId, restart } from './navigation.js';
import { report } from './report.js';
import { closeScreen, openScreen } from './screen.js';
import { openSettings } from './settings.js';
import { boostSliders, slide } from './sliders.js';

const portrait = matchMedia('(orientation: portrait)');

const buttons = () => `
  <nav>
    <button class="action main" data-action="back" data-key="${keys.pause}" data-first>${t('resume')}</button>
    <button class="action" data-action="settings">${t('settings.title')}</button>
    <button class="action" data-action="restart">${t('restart')}</button>
    <button class="action" data-action="exit">${t(exit.name)}</button>
  </nav>
`;

const question = key => `
  <p class="question">${t(isContract ? 'loseContract' : 'loseProgress')}</p>
  <nav>
    <button class="action main" data-action="back" data-first>${t('back')}</button>
    <button class="action risky" data-action="confirm">${t(key)}</button>
  </nav>
`;

const firedShells = ({ shells }, { g105: { rounds, stock } }) => shells.g105 - rounds - stock;

const draw = ({ state: { status, time, kills, radio, center, ammo }, mission: { goal } }, menu) => `
  <section>
    <p class="plate">${t('pause')}</p>
    <h2>${t(`mission.${missionId}.name`)}</h2>
    <p>${t(`mission.${missionId}.place`)}</p>
    ${menu}
  </section>
  <section>
    ${isFree ? boostSliders() : ''}
    <p class="plate">${t(isContract ? 'contract.report' : 'report')}</p>
    ${report(status)}
    <dl>${rows([
      ...isOrder ? [[t('contract.shells'), `${firedShells(goal, ammo)}/${goal.thrifty}`]] : [],
      [t('airborne'), clock(time)],
      ...isContract ? [] : [[t('kills'), kills]],
      [t('settings.mode'), t(`settings.${modeId}`)],
    ])}</dl>
    ${radio ? `<p class="plate">${t('lastCall')}</p><q>${t(radio.key)}</q>` : ''}
  </section>
  ${field({ center })}
  <section class="help">
    <p class="plate">${t('controls.title')}</p>
    ${controls()}
  </section>
`;

export const bindPause = game => {
  let paused = false;

  const hold = () => { if (touch && portrait.matches) game.pause(); };

  const ask = (key, confirm) => isFree ? confirm() : openScreen('console', () => draw(game, question(key)), { back: open, confirm });
  const open = () => openScreen('console', () => draw(game, buttons()), {
    back: resume,
    settings: () => openSettings(open, () => ask('restart', restart)),
    restart: () => ask('restart', restart),
    exit: () => ask(exit.name, exit.open),
  }, slide);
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
    if (code === `Key${keys.pause}` && !repeat) paused ? resume() : pause();
  });
  document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement) pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) game.state.result ? game.pause() : pause(); });
  if (touch) portrait.addEventListener('change', ({ matches }) => {
    if (matches) pause();
    else if (!paused && !game.state.result) game.resume();
  });
  hold();
};
