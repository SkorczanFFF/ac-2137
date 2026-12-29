import { isHouse } from '../core/marks.js';
import { loadMapOf } from '../maps/index.js';
import { loadMission } from '../missions/index.js';
import { isContract, isFree } from '../missions/order.js';
import { outlineOf } from '../models/outline.js';
import { outOfHull } from '../world/hull.js';
import { outlinesOf, watersOf } from '../world/polygon.js';
import { planOf, reachOf } from './plan.js';

const reach = 0.4;
const dash = 10;
const leastCross = 0.26;

const waterOf = map => watersOf(map).map(points => `<polygon points="${points}"/>`).join('');
const floodsOf = ({ lakes = {} }) => Object.values(lakes).filter(({ depth }) => !depth).map(({ points }) => `<polygon class="flood" points="${points}"/>`).join('');

let clips = 0;

const iceOf = ({ sea, ice = [] }) => {
  if (!sea || !ice.length) return '';
  const id = `water-${++clips}`;
  return `<clipPath id="${id}">${outlinesOf(sea).map(points => `<polygon points="${points}"/>`).join('')}</clipPath><g clip-path="url(#${id})">${ice.map(({ points }) => `<polygon class="ice" points="${points}"/>`).join('')}</g>`;
};

const wreckingPlan = async (mission, map) => {
  const { models } = await import('../config/assets.js');
  const [x, z] = mission.objective;
  const sight = reachOf(mission);
  const { target, spared } = planOf(mission, map.objects);
  const cornersOf = (house, least = 0) => {
    const [across, , along] = outlineOf(models[house.model].shapes);
    const half = [across, along].map(([low, high]) => (high - low) / 2);
    const stretch = Math.max(least / Math.hypot(...half), 1);
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(sides => Object.values(outOfHull(house, sides.map((side, i) => side * half[i] * stretch))).map(value => value.toFixed(1)));
  };
  const outline = house => `M${cornersOf(house).join('L')}Z`;
  const crossed = house => {
    const [a, b, c, d] = cornersOf(house, sight * leastCross);
    return `${outline(house)}M${a}L${c}M${b}L${d}`;
  };
  const housesIn = places => places.flatMap(({ houses }) => houses);
  const streets = (name, places) => places.filter(({ houses }) => !houses.length).map(({ mark: { at: [x, z], radius } }) => `<circle class="${name}" cx="${x}" cy="${z}" r="${radius}"/>`).join('');
  const others = map.objects.filter(house => isHouse(house) && ![target, spared].some(places => housesIn(places).includes(house)));
  return `
    <svg class="terrain plan" viewBox="${x - sight} ${z - sight} ${sight * 2} ${sight * 2}">
      ${waterOf(map)}
      ${Object.values(map.roads).map(({ points, width }) => `<polyline points="${points}" style="stroke-width: ${width}"/>`).join('')}
      <path class="other" d="${others.map(outline).join('')}"/>
      <path class="spared" d="${housesIn(spared).map(outline).join('')}"/>
      ${streets('spared', spared)}
      <path class="target" d="${housesIn(target).map(crossed).join('')}"/>
      ${streets('target', target)}
    </svg>
  `;
};

const minimap = (map, view) => {
  const { area, roads, rails = {}, yards = [], objects } = map;
  const edge = area * reach;
  const water = waterOf(map);
  const marks = objects.map(({ x, z, turn }) => `M${x} ${z}l${(Math.cos(turn) * dash).toFixed(1)} ${(-Math.sin(turn) * dash).toFixed(1)}`);
  return `
    <svg class="terrain" viewBox="${view ?? `${-edge} ${-edge} ${edge * 2} ${edge * 2}`}">
      <g class="shore">${water}</g>${water}${iceOf(map)}${floodsOf(map)}
      ${yards.map(({ points }) => `<polygon class="yard" points="${points}"/>`).join('')}
      ${Object.values(rails).map(points => `<polyline class="rail" points="${points}"/>`).join('')}
      ${Object.values(roads).map(({ points }) => `<polyline points="${points}"/>`).join('')}
      <path d="${marks.join('')}"/>
    </svg>
  `;
};

const sketch = async frame => {
  const mission = await loadMission(frame.dataset.map);
  const map = await loadMapOf(mission);
  const { view } = frame.dataset;
  frame.insertAdjacentHTML('afterbegin', isContract(mission) && !isFree(mission) && !view ? await wreckingPlan(mission, map) : minimap(map, view));
};

export const drawMaps = root => root.querySelectorAll('[data-map]').forEach(frame => sketch(frame).catch(() => {}));
