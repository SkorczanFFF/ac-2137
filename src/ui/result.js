import { t } from '../core/i18n.js';
import { modeId } from '../core/profile.js';
import { missionIds } from '../missions/index.js';
import { missionState, nextMission, saveWin, wonCount } from '../missions/progress.js';
import { clock, missionTitle, rows, tally } from './format.js';
import { missionId, openMenu, openMission, restart } from './navigation.js';
import { openScreen } from './screen.js';

const announce = next => {
  if (wonCount() === missionIds.length) return t('campaignDone');
  return next && missionState(next) !== 'done' ? `${t('unlocked')}: ${missionTitle(next)}` : '';
};

export const showResult = ({ result: { won, reason }, status, kills, time }) => {
  const isFirst = missionState(missionId) !== 'done';
  const record = won && saveWin(missionId, modeId, time);
  const next = won && nextMission(missionId);
  const news = record && isFirst ? announce(next) : '';
  document.exitPointerLock?.();

  const draw = () => `
    <h2>${t(won ? 'won' : 'lost')}</h2>
    <p>${t(reason)}</p>
    ${news && `<strong>${news}</strong>`}
    <dl>${rows([
      [t('time'), `${clock(time)}${record ? ` ${t('record')}` : ''}`],
      ...status.filter(({ timed }) => !timed).map(item => [t(item.key), tally(item)]),
      [t('kills'), kills],
    ])}</dl>
    <nav>
      ${next ? `<button class="action main" data-action="next" data-first>${t('next')}: ${missionTitle(next)}</button>` : ''}
      <button class="action ${next ? '' : 'main'}" data-action="restart" ${next ? '' : 'data-first'}>${t('again')}</button>
      <button class="action" data-action="menu">${t('menu')}</button>
    </nav>
  `;
  openScreen('result', draw, { next: () => openMission(next), restart, menu: openMenu });
};
