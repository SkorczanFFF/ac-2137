import { guns } from '../config/guns.js';
import { flight } from '../config/scene.js';
import { emit } from '../core/events.js';
import { t } from '../core/i18n.js';
import { bindTrigger, followSquad, selectGun, switchSensor, togglePolarity } from '../core/input.js';

const dial = 42;
const threatMarks = 12;
const written = new WeakMap();

const set = (element, name, value) => {
  const last = written.get(element) ?? {};
  if (last[name] === value) return;
  written.set(element, { ...last, [name]: value });
  if (name === 'text') element.textContent = value;
  else element.setAttribute(name, value);
};

export const createHud = root => {
  root.innerHTML = `
    <div class="title">AC-2137</div>
    <div class="data"></div>
    <div class="status"></div>
    <div class="radio"></div>
    <div class="hint"></div>
    <svg class="reticle"><circle r="3"/><path d="M-70 0H-18M18 0H70M0 18V54"/><path d="M-46 -34A57 57 0 0 1 46 -34"/></svg>
    <svg class="orbit" viewBox="-50 -50 100 100"><circle r="${dial}" stroke-dasharray="3 5"/>${'<path class="threat" d="M-3 -3L3 3M3 -3L-3 3"/>'.repeat(threatMarks)}<rect class="convoy" x="-3" y="-3" width="6" height="6"/><circle class="aim" r="3"/><path class="plane" d="M0 -8L5 6H-5Z"/></svg>
    <div class="tools"><button data-tool="sensor" data-key="C"></button><button data-tool="polarity" data-key="T"></button><button data-tool="follow" data-key="F"></button><button data-tool="pause" data-key="P"></button></div>
    <div class="guns">${Object.entries(guns).map(([id, gun], i) => `<button data-gun="${id}" data-key="${i + 1}">${gun.name}<i></i></button>`).join('')}</div>
    <button class="fire"></button>
  `;
  const find = selector => root.querySelector(selector);
  const [data, status, radio, hint, plane, aim, convoy, trigger] = ['.data', '.status', '.radio', '.hint', '.plane', '.aim', '.convoy', '.fire'].map(find);
  const mouse = matchMedia('(pointer: fine)').matches;
  const [sensor, polarity, follow, pause] = ['sensor', 'polarity', 'follow', 'pause'].map(tool => find(`[data-tool=${tool}]`));
  const threats = [...root.querySelectorAll('.threat')];
  const gunButtons = [...root.querySelectorAll('[data-gun]')].map(button => ({ button, id: button.dataset.gun, bar: button.querySelector('i') }));
  gunButtons.forEach(({ button, id }) => { button.onpointerdown = () => selectGun(id); });
  bindTrigger(trigger);
  sensor.onpointerdown = switchSensor;
  polarity.onpointerdown = togglePolarity;
  follow.onpointerdown = followSquad;
  pause.onpointerdown = () => emit('pause');

  const mark = (element, x, z, center, rotation = 0) => {
    const dx = (x - center.x) / flight.radius;
    const dz = (z - center.z) / flight.radius;
    const scale = dial / Math.max(1, Math.hypot(dx, dz));
    set(element, 'transform', `translate(${(dx * scale).toFixed(1)} ${(dz * scale).toFixed(1)}) rotate(${rotation.toFixed(0)})`);
  };

  return state => {
    const range = state.plane.distanceTo(state.aim);
    set(data, 'text', [
      `${t('altitude')} ${flight.altitude} M`,
      `${t('range')} ${range.toFixed(0)} M`,
      `${t('flightTime')} ${(range / guns[state.gun].velocity).toFixed(1)} S`,
    ].join('\n'));
    set(status, 'text', state.status.map(({ key, value, total }) => `${t(key)} ${value}/${total}`).join('   '));
    set(radio, 'text', state.radio?.until > state.time ? t(state.radio.key) : '');
    set(sensor, 'text', t(state.sensor));
    set(polarity, 'text', t(state.whiteHot ? 'whiteHot' : 'blackHot'));
    set(polarity, 'style', state.sensor === 'infrared' ? '' : 'display: none');
    set(follow, 'text', t('follow'));
    set(follow, 'class', state.track ? 'on' : '');
    set(trigger, 'text', t('fire'));
    set(pause, 'text', t('pause'));
    set(hint, 'text', mouse && !document.pointerLockElement ? t('hint') : '');
    for (const { button, id, bar } of gunButtons) {
      const { rounds, reload } = state.ammo[id];
      const share = reload > 0 ? 1 - reload / guns[id].reload : rounds / guns[id].magazine;
      set(button, 'class', id === state.gun ? 'on' : '');
      set(bar, 'style', `width: ${(100 * share).toFixed(0)}%; opacity: ${reload > 0 ? 0.4 : 1}`);
    }
    mark(plane, state.plane.x, state.plane.z, state.center, -state.angle * 180 / Math.PI);
    mark(aim, state.aim.x, state.aim.z, state.center);
    mark(convoy, state.objective.center.x, state.objective.center.z, state.center);
    threats.forEach((element, i) => {
      const threat = state.threats[i];
      set(element, 'visibility', threat ? 'visible' : 'hidden');
      if (threat) mark(element, threat.x, threat.z, state.center);
    });
  };
};
