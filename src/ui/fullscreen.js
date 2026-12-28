import { touch } from '../core/device.js';
import { on } from '../core/events.js';
import { t } from '../core/i18n.js';

const root = document.documentElement;
const landscape = matchMedia('(orientation: landscape)');
const installed = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;

const canFill = touch && Boolean(root.requestFullscreen);
export const needsInstall = touch && !canFill && !installed;

export const fillScreen = () => {
  if (!canFill || document.fullscreenElement) return;
  root.requestFullscreen({ navigationUI: 'hide' })
    .then(() => screen.orientation.lock?.('landscape'))
    .catch(() => {});
};

export const bindRotation = notice => {
  const label = () => { notice.textContent = t(canFill ? 'rotateOrTap' : 'rotate'); };
  on('settings', label);
  label();
  notice.onclick = fillScreen;
  screen.orientation?.addEventListener('change', () => { if (landscape.matches) fillScreen(); });
};
