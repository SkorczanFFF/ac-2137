import { HemisphereLight, Scene } from 'three';
import { climate } from '../config/scene.js';
import { heatColor } from './thermal.js';

export const createScene = () => {
  const scene = new Scene();
  scene.background = heatColor(climate.ground);
  return scene.add(new HemisphereLight(0xffffff, 0xc0c0c0, Math.PI));
};
