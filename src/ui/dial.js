import { radar } from '../config/scene.js';
import { t } from '../core/i18n.js';
import { isFree, isOrder } from './contract.js';
import { missionId } from './navigation.js';

const symbols = {
  convoy: '<rect x="-3" y="-3" width="6" height="6"/>',
  threat: '<path d="M-3 -3L3 3M3 -3L-3 3"/>',
  aim: '<circle r="3"/>',
  plane: '<path d="M0 -8L5 6H-5Z"/>',
};

const own = isOrder ? { convoy: 'spared', threat: 'target' } : {};
const names = isFree ? ['aim', 'plane'] : Object.keys(symbols);

export const mark = name => `<g class="${name}">${symbols[name]}</g>`;

export const legend = () => `<p class="legend">${names.map(name => `
  <span><svg viewBox="-9 -9 18 18">${mark(name)}</svg>${t(`marks.${own[name] ?? name}`)}</span>
`).join('')}</p>`;

export const field = ({ center }) => `
  <figure class="plot">
    <div class="dial" data-map="${missionId}" ${isOrder ? '' : `data-view="${center.x - radar} ${center.z - radar} ${radar * 2} ${radar * 2}"`}>
      <svg viewBox="-50 -50 100 100">${document.querySelector('.orbit').innerHTML}</svg>
    </div>
    <figcaption>${legend()}</figcaption>
  </figure>
`;
