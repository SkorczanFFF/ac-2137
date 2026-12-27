import { MathUtils } from 'three';
import { guns } from '../config/guns.js';
import { zoom } from '../config/scene.js';
import { settings } from './settings.js';
import { state } from './state.js';
import { bindZoom } from './zoom.js';

const closeUp = matchMedia('(pointer: coarse)').matches ? zoom.touch : 1;

export const selectGun = id => {
  state.gun = id;
  state.fov = guns[id].fov * closeUp;
};
export const togglePolarity = () => { state.whiteHot = !state.whiteHot; };
export const switchSensor = () => { state.sensor = state.sensor === 'infrared' ? 'television' : 'infrared'; };
export const followSquad = () => { state.track = state.objective; };
const zoomBy = factor => { state.fov = MathUtils.clamp(state.fov * factor, zoom.min, zoom.max); };

export const bindTrigger = button => {
  button.addEventListener('pointerdown', () => { state.firing = true; });
  for (const end of ['pointerup', 'pointercancel']) button.addEventListener(end, () => { state.firing = false; });
};

export const lockPointer = canvas => {
  if (matchMedia('(pointer: fine)').matches) canvas.requestPointerLock()?.catch(() => {});
};

export const bindInput = canvas => {
  const touches = new Map();
  const spread = () => {
    const [a, b] = [...touches.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };

  canvas.addEventListener('pointerdown', event => {
    if (event.pointerType === 'mouse') {
      if (document.pointerLockElement === canvas) state.firing = true;
      else lockPointer(canvas);
      return;
    }
    touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
  });

  canvas.addEventListener('pointermove', event => {
    if (event.pointerType === 'mouse') {
      if (document.pointerLockElement !== canvas) return;
      state.look.x += event.movementX * settings.sensitivity;
      state.look.y += event.movementY * settings.sensitivity;
      return;
    }
    const last = touches.get(event.pointerId);
    if (!last) return;
    const before = touches.size === 2 ? spread() : 0;
    if (touches.size === 1) {
      state.look.x += (event.clientX - last.x) * settings.sensitivity;
      state.look.y += (event.clientY - last.y) * settings.sensitivity;
    }
    touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (before) zoomBy(before / spread());
  });

  const release = ({ pointerId, pointerType }) => {
    touches.delete(pointerId);
    if (pointerType === 'mouse') state.firing = false;
  };
  addEventListener('pointerup', release);
  addEventListener('pointercancel', release);
  addEventListener('blur', () => {
    touches.clear();
    state.firing = false;
  });
  bindZoom(canvas, zoomBy);
  addEventListener('keydown', event => {
    const gun = Object.keys(guns)[Number(event.key) - 1];
    if (gun) selectGun(gun);
    if (event.code === 'KeyT') togglePolarity();
    if (event.code === 'KeyC') switchSensor();
    if (event.code === 'KeyF') followSquad();
  });
};
