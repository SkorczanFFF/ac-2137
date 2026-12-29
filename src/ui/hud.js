import { guns } from '../config/guns.js';
import { keys } from '../config/keys.js';
import { radar } from '../config/scene.js';
import { touch } from '../core/device.js';
import { emit } from '../core/events.js';
import { t } from '../core/i18n.js';
import { bindTrigger, followSquad, selectGun, switchSensor, togglePolarity } from '../core/input.js';
import { mode } from '../core/profile.js';
import { isContract, isFree, isOrder } from './contract.js';
import { mark } from './dial.js';
import { isCritical, tally } from './format.js';
import { icons } from './icons.js';
import { reachOf } from './plan.js';
import { createSigns } from './signs.js';

const dial = 42;
const cross = '<circle r="3"/><path d="M-70 0H-18M18 0H70M0 18V54"/><path d="M-46 -34A57 57 0 0 1 46 -34"/>';
const flame = 'M34 48C24 44 24 34 30 29C30 33 32 34 33 34C32 27 35 21 40 18C39 25 47 29 46 38C45 44 41 47 34 48Z';
const threatMarks = 12;
const blinkTime = 0.3;
const tools = {
  sensor: icons.sensor,
  follow: '<circle cx="12" cy="12" r="7"/><path d="M12 2V7M12 17V22M2 12H7M17 12H22"/>',
  polarity: icons.polarity,
  pause: '<path d="M8 5V19M16 5V19" stroke-width="4"/>',
};
const degrees = angle => (angle * 180 / Math.PI).toFixed(0);
const written = new WeakMap();

const set = (element, name, value) => {
  const last = written.get(element) ?? {};
  if (last[name] === value) return;
  written.set(element, { ...last, [name]: value });
  if (name === 'text') element.textContent = value;
  else element.setAttribute(name, value);
};

const toolButton = ([id, icon]) => `<button data-tool="${id}" data-key="${keys[id]}"><svg viewBox="0 0 24 24">${icon}</svg><span></span></button>`;

const gunButton = (id, i) => {
  const [caliber, unit] = guns[id].name.split(' ');
  return `<button data-gun="${id}" data-key="${i + 1}">${caliber}<small> ${unit}</small><b></b><i></i></button>`;
};

export const createHud = (root, game) => {
  root.innerHTML = `
    <svg class="signs"></svg>
    <div class="data"><span></span><span></span></div>
    <div class="status"></div>
    <div class="radio"></div>
    <div class="hint"></div>
    <svg class="reticle"><g class="casing">${cross}</g>${cross}${'<path class="bearing" d="M-6 -80L0 -100L6 -80L0 -85Z"/>'.repeat(threatMarks)}<path class="flame" d="${flame}"/></svg>
    <svg class="orbit" viewBox="-50 -50 100 100"><circle r="${dial}" stroke-dasharray="3 5"/>${mark('threat').repeat(threatMarks)}${['convoy', 'aim', 'plane'].map(mark).join('')}</svg>
    <div class="wind" ${mode.windGrip || game.ground.wildfire ? '' : 'hidden'}><svg viewBox="-12 -12 24 24"><path d="M0 10V-10M-5 -4L0 -10L5 -4"/></svg><span></span></div>
    <div class="tools">${Object.entries(tools).map(toolButton).join('')}</div>
    <div class="guns">${Object.keys(game.state.ammo).map(gunButton).join('')}</div>
    <button class="fire"><i></i><span></span></button>
  `;
  const find = selector => root.querySelector(selector);
  const [radio, hint, plane, aim, convoy, trigger, charge] = ['.radio', '.hint', '.plane', '.aim', '.convoy', '.fire', '.fire i'].map(find);
  const data = [...find('.data').children];
  const board = find('.status');
  let shown = null;
  let status = [];
  const [arrow, breeze] = ['.wind path', '.wind span'].map(find);
  const [sensor, follow, polarity, pause] = Object.keys(tools).map(tool => find(`[data-tool=${tool}]`));
  const label = (button, text) => set(button.lastChild, 'text', text);
  const reticle = find('.reticle');
  const signs = createSigns(find('.signs'), set, game);
  const reach = isOrder ? reachOf(game.mission) : radar;
  const [threats, bearings] = ['.threat', '.bearing'].map(selector => [...root.querySelectorAll(selector)]);
  const gunButtons = [...root.querySelectorAll('[data-gun]')].map(button => ({ button, id: button.dataset.gun, left: button.querySelector('b'), bar: button.querySelector('i') }));
  gunButtons.forEach(({ button, id }) => { button.onpointerdown = () => selectGun(id); });
  bindTrigger(trigger);
  follow.hidden = isFree;
  if (isContract) set(convoy, 'visibility', 'hidden');
  sensor.onpointerdown = switchSensor;
  polarity.onpointerdown = togglePolarity;
  follow.onpointerdown = followSquad;
  pause.onpointerdown = () => emit('pause');

  const place = (element, x, z, center, rotation = 0) => {
    const dx = (x - center.x) / reach;
    const dz = (z - center.z) / reach;
    const scale = dial / Math.max(1, Math.hypot(dx, dz));
    set(element, 'transform', `translate(${(dx * scale).toFixed(1)} ${(dz * scale).toFixed(1)}) rotate(${degrees(rotation)})`);
  };

  const showStatus = items => {
    shown = items;
    board.innerHTML = '<span><small></small> <b></b></span>'.repeat(items.length);
    status = [...board.children].map(item => [item, ...item.children]);
  };

  return state => {
    const range = state.plane.distanceTo(state.aim);
    [
      `${t('range')} ${range.toFixed(0)} M`,
      `${t('flightTime')} ${(range / guns[state.gun].velocity).toFixed(1)} S`,
    ].forEach((text, i) => set(data[i], 'text', text));
    if (state.status !== shown) showStatus(state.status);
    state.status.forEach((item, i) => {
      const [box, name, value] = status[i];
      set(box, 'class', isCritical(item) ? 'critical' : '');
      set(name, 'text', t(item.key));
      set(value, 'text', tally(item));
    });
    set(radio, 'text', state.radio?.until > state.time ? t(state.radio.key) : '');
    label(sensor, t(state.sensor));
    label(polarity, t(state.whiteHot ? 'whiteHot' : 'blackHot'));
    set(polarity, 'class', state.whiteHot ? '' : 'flipped');
    set(polarity, 'style', state.sensor === 'infrared' ? '' : 'display: none');
    label(follow, t(isContract ? 'toTarget' : 'follow'));
    set(follow, 'class', state.track ? 'on' : '');
    label(trigger, t('fire'));
    label(pause, t('pause'));
    set(trigger, 'class', state.ammo[state.gun].reload > 0 ? 'fire loading' : 'fire');
    set(hint, 'text', !touch && !document.pointerLockElement ? t('hint') : '');
    for (const { button, id, left, bar } of gunButtons) {
      const { rounds, stock, reload } = state.ammo[id];
      const share = reload > 0 ? 1 - reload : rounds / guns[id].magazine;
      set(button, 'class', `${id === state.gun ? 'on' : ''} ${reload > 0 ? 'loading' : ''} ${rounds + stock ? '' : 'empty'}`);
      set(left, 'text', Number.isFinite(stock) ? rounds + stock : '');
      set(bar, 'style', `--share: ${share.toFixed(2)}`);
      if (id === state.gun) set(charge, 'style', `--share: ${share.toFixed(2)}`);
    }
    const [aheadX, aheadZ] = [state.aim.x - state.plane.x, state.aim.z - state.plane.z];
    const bearing = (x, z) => `rotate(${degrees(Math.atan2(z * aheadX - x * aheadZ, x * aheadX + z * aheadZ))})`;
    const { x, z } = state.wind;
    set(arrow, 'transform', bearing(x, z));
    set(breeze, 'text', `${t('wind')} ${Math.hypot(x, z).toFixed(0)}\xa0M/S`);
    const center = isOrder ? state.objective.center : state.center;
    place(plane, state.plane.x, state.plane.z, center, -state.heading);
    place(aim, state.aim.x, state.aim.z, center);
    place(convoy, state.objective.center.x, state.objective.center.z, center);
    const inView = range * Math.tan(state.fov * Math.PI / 360);
    signs.draw();
    const foes = isContract ? signs.targets() : state.threats;
    threats.forEach((element, i) => {
      const threat = foes[i];
      const [dx, dz] = threat ? [threat.x - state.aim.x, threat.z - state.aim.z] : [0, 0];
      set(element, 'visibility', threat ? 'visible' : 'hidden');
      set(bearings[i], 'visibility', Math.hypot(dx, dz) > inView ? 'visible' : 'hidden');
      if (!threat) return;
      place(element, threat.x, threat.z, center);
      set(bearings[i], 'transform', bearing(dx, dz));
    });
    set(reticle, 'class', `reticle${state.danger ? ' danger' : ''}${state.kindles ? ' kindles' : ''}${state.time - state.confirmed < blinkTime ? ' hit' : ''}`);
  };
};
