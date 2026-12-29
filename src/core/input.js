import { MathUtils } from 'three';
import { guns } from '../config/guns.js';
import { keys } from '../config/keys.js';
import { zoom } from '../config/scene.js';
import { touch } from './device.js';
import { settings } from './settings.js';
import { state } from './state.js';
import { bindZoom } from './zoom.js';

const closeUp = touch ? zoom.touch : 1;
const tap = { time: 200, slip: 10, pause: 300 };
const refusal = 1300; // after Esc the browser refuses the pointer for 1.25 s

const isScreenOpen = () => Boolean(document.querySelector('#screen:not([hidden])'));

const resetZoom = () => { state.fov = guns[state.gun].fov * closeUp; };

export const selectGun = id => {
  state.gun = id;
  if (!state.fov) resetZoom();
};
export const togglePolarity = () => { state.whiteHot = !state.whiteHot; };
export const switchSensor = () => { state.sensor = state.sensor === 'infrared' ? 'television' : 'infrared'; };
export const followSquad = () => { state.track = state.objective; };
const zoomBy = factor => { state.fov = MathUtils.clamp(state.fov * factor, zoom.min, zoom.max); };

export const bindTrigger = button => {
  button.addEventListener('pointerdown', () => { state.firing = true; });
  for (const end of ['pointerup', 'pointercancel']) button.addEventListener(end, () => { state.firing = false; });
};

export const lockPointer = (canvas, isLast) => {
  if (touch || isScreenOpen() || document.pointerLockElement === canvas) return;
  canvas.requestPointerLock()?.catch(() => { if (!isLast) setTimeout(lockPointer, refusal, canvas, true); });
};

export const bindInput = canvas => {
  const touches = new Map();
  let press = null;
  let lastTap = null;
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
    press = touches.size === 1 ? { id: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp } : null;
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
  const countTap = ({ pointerId, clientX, clientY, timeStamp }) => {
    if (pointerId !== press?.id) return;
    const isTap = timeStamp - press.time < tap.time && Math.hypot(clientX - press.x, clientY - press.y) < tap.slip;
    const isDouble = isTap && press.time - lastTap < tap.pause;
    if (isDouble) resetZoom();
    lastTap = isTap && !isDouble ? timeStamp : null;
  };
  addEventListener('pointerup', countTap);
  addEventListener('pointerup', release);
  addEventListener('pointercancel', release);
  addEventListener('blur', () => {
    touches.clear();
    state.firing = false;
  });
  bindZoom(canvas, zoomBy);
  const actions = { sensor: switchSensor, follow: followSquad, polarity: togglePolarity, zoom: resetZoom };
  addEventListener('keydown', ({ code, key, repeat }) => {
    if (repeat || isScreenOpen()) return;
    const gun = Object.keys(state.ammo)[Number(key) - 1];
    if (gun) selectGun(gun);
    for (const [name, act] of Object.entries(actions)) if (code === `Key${keys[name]}`) act();
  });
};
