const root = document.documentElement;
const touch = matchMedia('(pointer: coarse)').matches;
const landscape = matchMedia('(orientation: landscape)');
const installed = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;

export const canFill = touch && Boolean(root.requestFullscreen);
export const needsInstall = touch && !canFill && !installed;

export const fillScreen = () => {
  if (!canFill || document.fullscreenElement) return;
  root.requestFullscreen({ navigationUI: 'hide' })
    .then(() => screen.orientation.lock?.('landscape'))
    .catch(() => {});
};

export const bindRotation = notice => {
  notice.onclick = fillScreen;
  screen.orientation?.addEventListener('change', () => { if (landscape.matches) fillScreen(); });
};
