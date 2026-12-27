import { guns } from '../config/guns.js';
import { flight } from '../config/scene.js';
import { currentLanguage, switchLanguage, t } from '../core/i18n.js';
import { bindTrigger, selectGun, togglePolarity } from '../core/input.js';

export const createHud = root => {
  root.innerHTML = `
    <div class="title">AC-2137</div>
    <div class="data"></div>
    <svg class="reticle"><circle r="3"/><path d="M-70 0H-18M18 0H70M0 18V54"/><path d="M-46 -34A57 57 0 0 1 46 -34"/></svg>
    <svg class="orbit" viewBox="-50 -50 100 100"><circle r="42" stroke-dasharray="3 5"/><circle class="aim" r="3"/><path class="plane" d="M0 -8L5 6H-5Z"/></svg>
    <div class="tools"><button data-tool="polarity"></button><button data-tool="language"></button></div>
    <div class="guns">${Object.entries(guns).map(([id, gun]) => `<button data-gun="${id}">${gun.name}<i></i></button>`).join('')}</div>
    <button class="fire">${t('fire')}</button>
  `;
  const find = selector => root.querySelector(selector);
  const data = find('.data');
  const plane = find('.plane');
  const aim = find('.aim');
  const polarity = find('[data-tool=polarity]');
  const language = find('[data-tool=language]');
  const gunButtons = [...root.querySelectorAll('[data-gun]')];
  gunButtons.forEach(button => { button.onclick = () => selectGun(button.dataset.gun); });
  const bars = gunButtons.map(button => button.querySelector('i'));
  bindTrigger(find('.fire'));
  polarity.onclick = togglePolarity;
  language.onclick = switchLanguage;

  return (state, camera) => {
    const range = camera.position.distanceTo(state.aim);
    data.textContent = [
      `${t('altitude')} ${flight.altitude} M`,
      `${t('range')} ${range.toFixed(0)} M`,
      `${t('flightTime')} ${(range / guns[state.gun].velocity).toFixed(1)} S`,
    ].join('\n');
    polarity.textContent = t(state.whiteHot ? 'whiteHot' : 'blackHot');
    language.textContent = currentLanguage().toUpperCase();
    gunButtons.forEach((button, i) => {
      const id = button.dataset.gun;
      const { rounds, reload } = state.ammo[id];
      button.classList.toggle('on', id === state.gun);
      bars[i].style.width = `${100 * (reload > 0 ? 1 - reload / guns[id].reload : rounds / guns[id].magazine)}%`;
      bars[i].style.opacity = reload > 0 ? 0.4 : 1;
    });
    const x = Math.cos(state.angle) * 42;
    const y = -Math.sin(state.angle) * 42;
    plane.setAttribute('transform', `translate(${x} ${y}) rotate(${-state.angle * 180 / Math.PI})`);
    aim.setAttribute('cx', state.aim.x / flight.radius * 42);
    aim.setAttribute('cy', state.aim.z / flight.radius * 42);
  };
};
