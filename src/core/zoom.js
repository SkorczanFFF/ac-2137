const speeds = { wheel: 0.0012, pinch: 0.01 };
const largestStep = 0.25;
const gestures = ['gesturestart', 'gesturechange'];

export const blockPageZoom = () => {
  addEventListener('wheel', event => { if (event.ctrlKey) event.preventDefault(); }, { passive: false });
  for (const name of gestures) addEventListener(name, event => event.preventDefault(), { passive: false });
};

export const bindZoom = (surface, zoomBy) => {
  let scale = 1;

  surface.addEventListener('wheel', event => {
    event.preventDefault();
    const step = event.deltaY * (event.ctrlKey ? speeds.pinch : speeds.wheel);
    zoomBy(Math.exp(Math.min(Math.max(step, -largestStep), largestStep)), event);
  }, { passive: false });

  if (navigator.maxTouchPoints) return;
  for (const name of gestures) {
    surface.addEventListener(name, event => {
      if (name === 'gesturechange') zoomBy(scale / event.scale, event);
      scale = event.scale;
    });
  }
};
