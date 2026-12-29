import { Vector3 } from 'three';
import { grounded } from '../world/terrain.js';
import { planOf } from './plan.js';

const shapes = { spared: 'M-3.5 -3.5H3.5V3.5H-3.5Z', target: 'M-7 -7L7 7M7 -7L-7 7' };
const steps = 24;
const spot = new Vector3();

const ring = ({ at: [x, z], radius }) => Array.from({ length: steps }, (_, i) => {
  const angle = i / steps * Math.PI * 2;
  return grounded(x + Math.cos(angle) * radius, z + Math.sin(angle) * radius);
});

const signsOf = (name, { mark, houses }) => {
  if (!houses.length) return [{ name, center: grounded(...mark.at), points: ring(mark) }];
  return houses.map(house => ({ name, house, center: house, points: [new Vector3(house.x, house.level + house.box.max.y, house.z)] }));
};

export const createSigns = (root, set, { mission, obstacles, camera }) => {
  const plan = planOf(mission, obstacles);
  const signs = ['spared', 'target'].flatMap(name => plan[name].flatMap(place => signsOf(name, place)));
  root.innerHTML = signs.map(({ name, house }) => `<path class="${name}" ${house ? `d="${shapes[name]}"` : 'stroke-dasharray="8 6"'}/>`).join('');
  const goals = signs.filter(({ name }) => name === 'target');
  const falling = goals.filter(({ house }) => house);

  const toScreen = point => {
    const { x, y, z } = spot.copy(point).project(camera);
    return z < 1 && [((x + 1) / 2 * innerWidth).toFixed(1), ((1 - y) / 2 * innerHeight).toFixed(1)];
  };

  return {
    targets: () => (falling.length ? falling : goals).filter(({ house }) => !house?.fallen).map(({ center }) => center),
    draw() {
      signs.forEach(({ house, points }, i) => {
        const spots = points.map(toScreen);
        const isShown = !house?.fallen && spots.every(Boolean);
        set(root.children[i], 'display', isShown ? 'inline' : 'none');
        if (!isShown) return;
        if (house) set(root.children[i], 'transform', `translate(${spots[0].join(' ')})`);
        else set(root.children[i], 'd', `M${spots.join('L')}Z`);
      });
    },
  };
};
