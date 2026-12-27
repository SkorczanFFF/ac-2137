import { t } from '../core/i18n.js';
import { nextMission, saveWin } from '../core/progress.js';
import { settings } from '../core/settings.js';
import { clock, rows } from './format.js';
import { missionId, openMenu, openMission, restart } from './navigation.js';
import { openScreen } from './screen.js';

export const showResult = ({ result: { won, reason }, status, time }) => {
  const record = won && saveWin(missionId, settings.mode, time);
  const next = won && nextMission(missionId);
  document.exitPointerLock?.();

  const draw = () => `
    <h2>${t(won ? 'won' : 'lost')}</h2>
    <p>${t(reason)}</p>
    <dl>${rows([
      [t('time'), `${clock(time)}${record ? ` ${t('record')}` : ''}`],
      ...status.map(({ key, value, total }) => [t(key), `${value}/${total}`]),
    ])}</dl>
    <nav>
      ${next ? `<button class="action main" data-action="next" data-first>${t('next')}: ${t(`mission.${next}.name`)}</button>` : ''}
      <button class="action ${next ? '' : 'main'}" data-action="restart" ${next ? '' : 'data-first'}>${t('again')}</button>
      <button class="action" data-action="menu">${t('menu')}</button>
    </nav>
  `;
  openScreen('result', draw, { next: () => openMission(next), restart, menu: openMenu });
};
