export const fillScreen = () => document.documentElement.requestFullscreen?.()
  .then(() => screen.orientation.lock?.('landscape'))
  .catch(() => {});
