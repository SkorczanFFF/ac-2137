import { HemisphereLight, Scene } from 'three';
import { heatColor } from './thermal.js';

export const createScene = ({ ground }) => {
  const scene = new Scene();
  scene.background = heatColor(ground);
  return scene.add(new HemisphereLight(0xffffff, 0xc0c0c0, Math.PI));
};
