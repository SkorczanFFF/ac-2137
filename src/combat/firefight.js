import { Vector3 } from 'three';
import { tactics } from '../config/tactics.js';
import { emit } from '../core/events.js';
import { isVisible } from '../render/visibility.js';

const bullet = { velocity: 420, size: [0.1, 4] };

export const createFirefight = (tracers, effects, hit) => (shooter, foe, arms, dt) => {
  shooter.wait -= dt;
  if (shooter.wait > 0) return;
  shooter.left = (shooter.left || arms.burst) - 1;
  shooter.wait = shooter.left ? arms.interval : arms.pause * (0.6 + Math.random() * 0.8);
  const lands = Math.random() < arms.accuracy[foe.vehicle ? 'vehicle' : 'person'] * (1 - (shooter.suppression ?? 0) * 0.7) * (foe.cover ? 0.5 : 1);
  const from = shooter.position.clone();
  const to = foe.position.clone();
  from.y += arms.muzzle;
  to.y += 1;
  if (!lands) to.add(new Vector3().randomDirection().multiplyScalar(2.5));
  emit('shot', { at: from, side: shooter.side });
  if (isVisible(from, 3)) effects.flash(from, 0, 0.32, 0.07);
  tracers.add({ ...bullet, from, to, arrive: () => {
    if (!foe.alive) return;
    if (lands) hit(foe, arms.damage, from);
    else if (!foe.vehicle) foe.suppression = Math.min(1, foe.suppression + tactics.suppression.shot);
  } });
};
