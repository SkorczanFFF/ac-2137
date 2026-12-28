import { MathUtils, Vector3 } from 'three';
import { blasts as rules } from '../config/destruction.js';

const edgeLoss = 0.7;
const stray = new Vector3();

export const blastDamage = (gap, { blast, damage }) => gap < blast ? damage * (1 - gap / blast * edgeLoss) : 0;

export const speedAt = (gap, { blast, push }, load) => rules.speed * push * Math.max(1 - gap / (blast * rules.reach), 0) ** 2 / (1 + load / rules.weight);

export const shove = (from, to, charge, load, target) => {
  const gap = target.subVectors(to, from).length();
  target.addScaledVector(stray.randomDirection(), gap * rules.stray).y += gap * rules.lift;
  return target.setLength(speedAt(gap, charge, load) * MathUtils.lerp(...rules.luck, Math.random()));
};
