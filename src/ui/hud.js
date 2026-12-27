import { guns } from '../config/guns.js';
import { flight } from '../config/scene.js';
import { emit } from '../core/events.js';
import { t } from '../core/i18n.js';
import { bindTrigger, followSquad, selectGun, togglePolarity } from '../core/input.js';

const dial = 42;
const threatMarks = 12;

export const createHud = root => {
  root.innerHTML = `
    <div class="title">AC-2137</div>
    <div class="data"></div>
    <div class="status"></div>
    <div class="radio"></div>
    <div class="hint" hidden></div>
    <svg class="reticle"><circle r="3"/><path d="M-70 0H-18M18 0H70M0 18V54"/><path d="M-46 -34A57 57 0 0 1 46 -34"/></svg>
    <svg class="orbit" viewBox="-50 -50 100 100"><circle r="${dial}" stroke-dasharray="3 5"/>${'<path class="threat" d="M-3 -3L3 3M3 -3L-3 3"/>'.repeat(threatMarks)}<rect class="convoy" x="-3" y="-3" width="6" height="6"/><circle class="aim" r="3"/><path class="plane" d="M0 -8L5 6H-5Z"/></svg>
    <div class="tools"><button data-tool="polarity" data-key="T"></button><button data-tool="follow" data-key="F"></button><button data-tool="pause" data-key="P"></button></div>
    <div class="guns">${Object.entries(guns).map(([id, gun], i) => `<button data-gun="${id}" data-key="${i + 1}">${gun.name}<i></i></button>`).join('')}</div>
    <button class="fire"></button>
  `;
  const find = selector => root.querySelector(selector);
  const [data, status, radio, hint, plane, aim, convoy, trigger] = ['.data', '.status', '.radio', '.hint', '.plane', '.aim', '.convoy', '.fire'].map(find);
  const mouse = matchMedia('(pointer: fine)').matches;
  const [polarity, follow, pause] = ['polarity', 'follow', 'pause'].map(tool => find(`[data-tool=${tool}]`));
  const threats = [...root.querySelectorAll('.threat')];
  const gunButtons = [...root.querySelectorAll('[data-gun]')].map(button => ({ button, id: button.dataset.gun, bar: button.querySelector('i') }));
  gunButtons.forEach(({ button, id }) => { button.onclick = () => selectGun(id); });
  bindTrigger(trigger);
  polarity.onclick = togglePolarity;
  follow.onclick = followSquad;
  pause.onclick = () => emit('pause');

  const mark = (element, x, z, center, rotation = 0) => {
    const dx = (x - center.x) / flight.radius;
    const dz = (z - center.z) / flight.radius;
    const scale = dial / Math.max(1, Math.hypot(dx, dz));
    element.setAttribute('transform', `translate(${dx * scale} ${dz * scale}) rotate(${rotation})`);
  };

  return (state, camera) => {
    const range = camera.position.distanceTo(state.aim);
    data.textContent = [
      `${t('altitude')} ${flight.altitude} M`,
      `${t('range')} ${range.toFixed(0)} M`,
      `${t('flightTime')} ${(range / guns[state.gun].velocity).toFixed(1)} S`,
    ].join('\n');
    status.textContent = state.status.map(({ key, value, total }) => `${t(key)} ${value}/${total}`).join('   ');
    radio.textContent = state.radio?.until > state.time ? t(state.radio.key) : '';
    polarity.textContent = t(state.whiteHot ? 'whiteHot' : 'blackHot');
    follow.textContent = t('follow');
    follow.classList.toggle('on', Boolean(state.track));
    trigger.textContent = t('fire');
    pause.textContent = t('pause');
    hint.textContent = t('hint');
    hint.hidden = !mouse || Boolean(document.pointerLockElement);
    for (const { button, id, bar } of gunButtons) {
      const { rounds, reload } = state.ammo[id];
      button.classList.toggle('on', id === state.gun);
      bar.style.width = `${100 * (reload > 0 ? 1 - reload / guns[id].reload : rounds / guns[id].magazine)}%`;
      bar.style.opacity = reload > 0 ? 0.4 : 1;
    }
    mark(plane, camera.position.x, camera.position.z, state.center, -state.angle * 180 / Math.PI);
    mark(aim, state.aim.x, state.aim.z, state.center);
    mark(convoy, state.lead.center.x, state.lead.center.z, state.center);
    threats.forEach((element, i) => {
      const threat = state.threats[i];
      element.style.display = threat ? '' : 'none';
      if (threat) mark(element, threat.x, threat.z, state.center);
    });
  };
};
