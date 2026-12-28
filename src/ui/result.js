import { t } from '../core/i18n.js';
import { modeId } from '../core/profile.js';
import { missionIds } from '../missions/index.js';
import { missionState, nextMission, saveWin, wonCount } from '../missions/progress.js';
import { field } from './dial.js';
import { clock, missionTitle, rows } from './format.js';
import { exit, missionId, openMission, restart } from './navigation.js';
import { report } from './report.js';
import { openScreen } from './screen.js';

export const showResult = ({ result: { won, reason }, status, kills, time, center }) => {
  const isFirst = missionState(missionId) !== 'done';
  const { record, isLost } = won ? saveWin(missionId, modeId, time) : {};
  const next = won && nextMission(missionId);
  const isUnlocked = isFirst && record && next && missionState(next) !== 'done';
  const isFinale = isFirst && record && wonCount() === missionIds.length;
  document.exitPointerLock?.();

  const preview = () => `
    <figure class="plot">
      <p class="plate">${t(isUnlocked ? 'unlocked' : 'state.next')}</p>
      <div class="map" data-map="${next}"></div>
      <strong>${missionTitle(next)}</strong>
      <figcaption>${t(`mission.${next}.place`)}</figcaption>
    </figure>
  `;

  const draw = () => `
    <section>
      <p class="plate">${t(`mission.${missionId}.name`)}</p>
      <h2>${t(won ? 'won' : 'lost')}</h2>
      <p>${t(reason)}</p>
      ${isFinale ? `<strong>${t('campaignDone')}</strong>` : ''}
      <nav>
        ${next ? `<button class="action main" data-action="next" data-first>${t('next')}</button>` : ''}
        <button class="action ${next ? '' : 'main'}" data-action="restart" ${next ? '' : 'data-first'}>${t('again')}</button>
        <button class="action" data-action="exit">${t(exit.name)}</button>
      </nav>
    </section>
    <section>
      <p class="plate">${t('report')}</p>
      <p class="score"><b>${clock(time)}</b> ${record ? t('record') : t('time')}</p>
      ${isLost ? `<p>${t('notSaved')}</p>` : ''}
      ${report(status.filter(({ timed }) => !timed))}
      <dl>${rows([[t('kills'), kills], [t('settings.mode'), t(`settings.${modeId}`)]])}</dl>
    </section>
    ${next ? preview() : field({ center })}
  `;
  openScreen(won ? 'console' : 'console lost', draw, { next: () => openMission(next), restart, exit: exit.open });
};
