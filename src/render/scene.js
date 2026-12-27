import { DirectionalLight, HemisphereLight, Scene } from 'three';
import { heat, signal } from './thermal.js';

const heatShade = 0.527;

export const createScene = ({ ground, albedo, light }) => {
  const scene = new Scene();
  scene.background = signal(heat(ground), albedo.land * light.sky);
  const sky = new HemisphereLight(0xffffff, 0xffffff, Math.PI);
  signal(1, light.sky, sky.color);
  signal(heatShade, light.sky * heatShade, sky.groundColor);
  const moon = new DirectionalLight(0xffffff, Math.PI);
  signal(0, light.moon, moon.color);
  moon.position.set(...light.from);
  return scene.add(sky, moon);
};
