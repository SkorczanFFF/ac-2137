import { Vector3 } from 'three';
import { bullet } from '../config/people.js';
import { tactics } from '../config/tactics.js';
import { emit } from '../core/events.js';
import { isVisible } from '../render/visibility.js';
import { flatDistance } from '../units/targets.js';

const inCover = ({ cover, position, goal }) => Boolean(cover) && flatDistance(position, goal) < 2;

const aimPoint = ({ position, heading, size, draft = 0 }) => {
  const along = size ? (Math.random() - 0.5) * (size.z - size.x) : 0;
  return new Vector3(position.x + Math.sin(heading) * along, position.y + draft + 1, position.z + Math.cos(heading) * along);
};

export const createFirefight = (tracers, effects, weather, hit) => (shooter, foe, arms, dt) => {
  shooter.wait -= dt;
  if (shooter.wait > 0) return;
  shooter.left = (shooter.left || arms.burst) - 1;
  shooter.wait += shooter.left ? arms.interval : arms.pause * (0.6 + Math.random() * 0.8);
  const lands = Math.random() < arms.accuracy[foe.vehicle ? 'vehicle' : 'person'] * (1 - (shooter.suppression ?? 0) * tactics.suppression.accuracyLoss) * (inCover(foe) ? tactics.coverBonus : 1) * weather.steadinessAt(shooter.position);
  const from = shooter.position.clone();
  const to = aimPoint(foe);
  from.y += arms.muzzle;
  if (!lands) to.add(new Vector3().randomDirection().multiplyScalar(bullet.scatter));
  emit('shot', { at: from, side: shooter.side });
  if (isVisible(from, 3)) effects.flash(from, 0, 0.32, 0.07);
  tracers.add({ velocity: bullet.velocity, size: bullet.size, from, to, arrive: () => {
    if (!foe.alive) return;
    if (lands) hit(foe, arms.damage, from);
    else if (!foe.vehicle) foe.suppression = Math.min(1, foe.suppression + tactics.suppression.shot);
  } });
};
