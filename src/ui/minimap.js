import { loadMap } from '../maps/index.js';
import { loadMission } from '../missions/index.js';
import { outlinesOf } from '../world/polygon.js';

const reach = 0.4;
const dash = 10;

const minimap = ({ area, sea, roads, rails = {}, objects }, view) => {
  const edge = area * reach;
  const water = sea ? outlinesOf(sea).map(points => `<polygon points="${points}"/>`).join('') : '';
  const marks = objects.map(({ x, z, turn }) => `M${x} ${z}l${(Math.cos(turn) * dash).toFixed(1)} ${(-Math.sin(turn) * dash).toFixed(1)}`);
  return `
    <svg class="terrain" viewBox="${view ?? `${-edge} ${-edge} ${edge * 2} ${edge * 2}`}">
      <g class="shore">${water}</g>${water}
      ${Object.values(rails).map(points => `<polyline class="rail" points="${points}"/>`).join('')}
      ${Object.values(roads).map(({ points }) => `<polyline points="${points}"/>`).join('')}
      <path d="${marks.join('')}"/>
    </svg>
  `;
};

const sketch = async frame => {
  const { map } = await loadMission(frame.dataset.map);
  frame.insertAdjacentHTML('afterbegin', minimap(await loadMap(map), frame.dataset.view));
};

export const drawMaps = root => root.querySelectorAll('[data-map]').forEach(frame => sketch(frame).catch(() => {}));
