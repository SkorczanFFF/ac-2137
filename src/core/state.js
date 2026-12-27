import { Vector3 } from 'three';
import { guns } from '../config/guns.js';

export const state = {
  time: 0,
  angle: 0,
  plane: new Vector3(),
  center: new Vector3(),
  aim: new Vector3(),
  look: { x: 0, y: 0 },
  gun: 'g105',
  fov: guns.g105.fov,
  ammo: Object.fromEntries(Object.entries(guns).map(([id, gun]) => [id, { rounds: gun.magazine, stock: Infinity, reload: 0, wait: 0 }])),
  sensor: 'infrared',
  whiteHot: true,
  firing: false,
  shake: 0,
  wind: new Vector3(),
  area: 0,
  height: 1,
  track: null,
  objective: null,
  threats: [],
  status: null,
  radio: null,
  result: null,
};
