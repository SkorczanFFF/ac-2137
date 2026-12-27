import { Color, HemisphereLight, Scene } from 'three';
import { heatRange } from '../config/scene.js';
import { heatColor } from './thermal.js';

export const createScene = ({ ground, shade }) => {
  const scene = new Scene();
  const below = new Color().setScalar(1 - 2 * shade / (ground - heatRange.min));
  scene.background = heatColor(ground);
  return scene.add(new HemisphereLight(0xffffff, below, Math.PI));
};
