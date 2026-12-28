import { MathUtils, Vector3 } from 'three';
import { blasts } from '../config/destruction.js';
import { heightAt } from '../world/terrain.js';
import { shove } from './blast.js';

const { fragments: rules } = blasts;
const between = ([low, high]) => MathUtils.lerp(low, high, Math.random());

const land = ({ position, velocity, bounces }) => {
  position.y = heightAt(position.x, position.z) + 0.05;
  if (!bounces) return { velocity: velocity.setScalar(0), fall: 0 };
  velocity.multiplyScalar(rules.grip).setY(velocity.y * -rules.bounce / rules.grip);
  return { bounces: bounces - 1 };
};

export const throwFragments = (at, charge, add, puff) => {
  const count = Math.min(Math.round(rules.count * charge.blast ** 1.5), rules.most);
  const trails = Math.round(charge.blast * rules.trails);
  for (let i = 0; i < count; i++) {
    const position = new Vector3().randomDirection().multiplyScalar(charge.blast * 0.05);
    position.y = Math.abs(position.y);
    const smokes = i < trails;
    const share = smokes ? 0.3 : Math.random() ** 2;
    const size = MathUtils.lerp(...rules.size, smokes ? 1 : share);
    let wait = 0;
    const fly = (item, dt) => {
      if (item.fall && item.velocity.y < 0 && item.position.y < heightAt(item.position.x, item.position.z) + 0.05) Object.assign(item, land(item));
      wait -= dt;
      if (!smokes || wait > 0 || !item.fall) return;
      wait = rules.puff.every;
      puff({ position: item.position.clone(), from: rules.puff.size[0], to: rules.puff.size[1], life: rules.puff.life * (0.7 + Math.random() * 0.6) });
    };
    const velocity = shove(at, position.add(at), charge, MathUtils.lerp(...rules.load, share), new Vector3());
    add({ position, velocity, fall: rules.gravity, drag: rules.drag, bounces: rules.bounces, from: size, to: size * 0.6, life: between(rules.life), fly });
  }
};
