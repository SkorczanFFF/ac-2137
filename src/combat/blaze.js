import { MathUtils, PointLight, Vector3 } from 'three';
import { heavyBlast } from '../config/destruction.js';
import { fuelFire, glare, lights, soot, splash as water } from '../config/scene.js';
import { quality } from '../core/profile.js';
import { state } from '../core/state.js';
import { signal } from '../render/thermal.js';
import { onWater } from '../world/terrain.js';
import { createBillows } from './billows.js';
import { throwFragments } from './fragments.js';
import { churn, outward, throwWater } from './splash.js';

const { randFloat } = MathUtils;
const upward = (least = 0) => new Vector3().randomDirection().setY(randFloat(least, 1)).normalize();

const createLamps = scene => {
  const lamps = Array.from({ length: glare.lamps }, () => ({ light: new PointLight(signal(0, 1), 0, 0, 2), power: 0, age: 1, life: 0 }));
  scene.add(...lamps.map(({ light }) => light));
  return {
    shine(at, power, life) {
      const weakest = lamps.reduce((a, b) => b.light.intensity < a.light.intensity ? b : a);
      const lamp = lamps.find(({ light }) => light.intensity > 0 && light.position.distanceTo(at) < glare.reach) ?? weakest;
      if (lamp.light.intensity > power) return;
      Object.assign(lamp, { power, age: 0, life });
      lamp.light.position.copy(at);
      lamp.light.intensity = power;
    },
    update(dt) {
      for (const lamp of lamps) {
        lamp.age += dt;
        lamp.light.intensity = lamp.power * Math.exp(-lamp.age / lamp.life);
      }
    },
  };
};

export const createBlaze = scene => {
  const { moon, fire, smoke, push, update, draw } = createBillows(scene, quality.puffs);
  const lamps = createLamps(scene);
  const wind = (share, rise) => new Vector3(state.wind.x * share, rise, state.wind.z * share);
  const somewhere = () => new Vector3().randomDirection().multiplyScalar(200);

  const splash = (at, radius) => {
    const spray = { offset: somewhere(), heat: water.heat, cooling: 9, albedo: water.albedo, scale: 1 + radius * 0.5 };
    throwWater(at, radius, drop => smoke({ ...spray, ...drop, blur: 0.2, density: 0.8 }));
    if (radius <= heavyBlast) return;
    for (let i = 0; i < 2 + radius * 0.3; i++) smoke({ ...spray, position: at.clone().setY(at.y + radius * randFloat(0.1, 0.8)), velocity: outward().multiplyScalar(radius * 0.15), drag: 0.8, drift: wind(0.5, -0.5), from: radius * 0.15, to: radius * randFloat(0.35, 0.6), density: 0.25, life: randFloat(2, 5) });
  };

  return {
    explode(at, charge) {
      const { blast: radius } = charge;
      const position = at.clone().setY(at.y + radius * 0.12);
      const scale = 0.8 + radius * 1.5;
      const linger = radius > fuelFire.radius && !charge.fuse ? fuelFire.linger : 1;
      lamps.shine(position.clone().setY(at.y + radius * 0.5), glare.blast * radius ** 2.5, (0.04 + radius * 0.004) * linger);
      fire({ position, offset: somewhere(), from: radius * 0.4, to: radius * 0.65, heat: 4, glow: lights.flash, scale, life: 0.06 + radius * 0.002 });
      if (onWater(at)) return splash(at, radius);
      push(at, charge);
      for (let i = 0; i < 3 + radius * 0.4; i++) {
        fire({ position, velocity: upward().multiplyScalar(radius * randFloat(5, 11)), drag: 9, blur: 0.08, offset: somewhere(), from: radius * 0.08, to: radius * 0.02, heat: 3, glow: lights.flash, scale, life: randFloat(0.06, 0.15) });
      }
      for (let i = 0; i < 3 + radius * 0.75; i++) {
        fire({ position, velocity: upward().multiplyScalar(radius * randFloat(0.6, 3)), drag: 6 / Math.sqrt(linger), drift: wind(0.3, 1 + radius * 0.12 * linger), offset: somewhere(), from: radius * 0.1, to: radius * randFloat(0.2, 0.34) * (linger > 1 ? 1.4 : 1), heat: randFloat(0.8, 3), cooling: (0.05 + radius * 0.005) * linger, glow: lights.flash, scale: scale * 0.35, life: (0.2 + radius * 0.045) * Math.sqrt(linger) * randFloat(0.75, 1.25) });
      }
      throwFragments(at, charge, spark => fire({ ...spark, blur: 0.025, heat: 1.6, cooling: 1, glow: lights.spark, scale: 50 }), puff => smoke({ ...puff, offset: somewhere(), drift: wind(0.5, 0.4), heat: 0.01, density: 0.6, albedo: 0.2, scale: 3 }));
      const heart = somewhere();
      if (radius > heavyBlast) {
        for (let i = 0; i < 4 + radius * 0.4; i++) {
          const throwing = upward(0.5).multiplyScalar(radius * randFloat(1.8, 3.4));
          for (let k = 0.3; k <= 1; k += 0.23) smoke({ position, velocity: throwing.clone().multiplyScalar(k), fall: 9.8, drag: 1.8, blur: 0.18, offset: heart, from: radius * 0.04, to: radius * 0.12, heat: 0.05, cooling: 0.7, density: 1.4, albedo: 0.18, scale, life: randFloat(1.2, 1.9) });
        }
      }
      const drift = wind(0.5, 0.6 + radius * 0.06 * linger);
      for (let i = 0; i < 3 + radius * 0.5; i++) {
        const direction = upward();
        smoke({ position, velocity: direction.clone().multiplyScalar(radius * randFloat(0.2, 1.5)), drag: 1.8, drift, offset: heart, from: radius * 0.2, to: radius * randFloat(0.35, 0.7), heat: 0.016, cooling: 1.4, glow: 8, fading: (0.04 + radius * 0.006) * linger, density: Math.min(0.4 + radius * 0.1, 1), albedo: 0.25 / linger * (1 + 0.7 * direction.dot(moon)), scale, life: (0.3 + radius * 0.47) * randFloat(0.8, 1.2) });
      }
    },
    dust(at, radius, linger = 1, cold = false) {
      const heart = somewhere();
      const drift = wind(0.4, 0.8);
      for (let i = 0; i < 6 + radius; i++) {
        const out = outward();
        const spread = out.clone().multiplyScalar(radius * 0.3).setY(Math.random() * radius * 0.4);
        smoke({ position: at.clone().add(spread), velocity: out.multiplyScalar(radius * randFloat(0.3, 0.6)), drag: 0.9, drift, offset: heart.clone().add(spread), from: radius * 0.25, to: radius * randFloat(0.5, 0.85), heat: cold ? 0 : 0.025 / Math.sqrt(linger), density: 0.8, albedo: 0.55, scale: 1 + radius * 0.7, life: randFloat(2.5, 5.5) * linger });
      }
    },
    billow(position, way, size, cold = false) {
      smoke({ position, velocity: way.clone().multiplyScalar(size * randFloat(0.6, 1.6)), drag: 0.9, drift: wind(0.4, 0.6), offset: somewhere(), from: size * 0.35, to: size * randFloat(0.8, 1.4), heat: cold ? 0 : 0.02, density: 0.8, albedo: 0.55, scale: 1 + size * 0.7, life: randFloat(2.5, 5) });
    },
    burn(at, size = 1) {
      const around = () => new Vector3(at.x + randFloat(-1.6, 1.6) * size, at.y + 0.6 * size, at.z + randFloat(-1.6, 1.6) * size);
      const position = around();
      const pace = Math.sqrt(size);
      const lift = wind(0.6, 2 * pace);
      lamps.shine(position.clone().setY(position.y + 4 * size), glare.fire * size ** 2 * randFloat(0.6, 1.4), 0.5);
      for (let i = 0; i < 3; i++) {
        fire({ position: around(), velocity: new Vector3(randFloat(-0.7, 0.7), randFloat(1, 4), randFloat(-0.7, 0.7)).multiplyScalar(pace), drift: lift, blur: 0.3 * pace, offset: somewhere(), from: 1.1 * size, to: 0.2 * size, heat: randFloat(0.8, 2), cooling: 0.8 * pace, glow: lights.fire, scale: 2.5 * size, life: randFloat(0.6, 1.5) * pace });
      }
      const velocity = new Vector3(randFloat(-1, 1), randFloat(3, 5), randFloat(-1, 1)).multiplyScalar(pace);
      const breadth = Math.sin(velocity.clone().multiplyScalar(0.5).add(lift).angleTo(state.plane.clone().sub(at)));
      smoke({ position: position.clone().setY(position.y + 1.5 * size), velocity, drag: 0.5, drift: lift, offset: lift.clone().multiplyScalar(-state.time), from: 0.8 * size, to: 4.5 * size, heat: 0.02, cooling: 1.5 * pace, glow: 1, fading: 0.35 * size ** 1.3, density: soot.density * Math.max(breadth, 0.25) * size ** 0.5, albedo: soot.albedo, scale: 7 * size, life: randFloat(5, 8) * pace });
    },
    fume(at, { from, to, light, density, rise, life }) {
      smoke({ position: at, drift: wind(1, randFloat(...rise)), offset: somewhere(), from, to: randFloat(...to), glow: light, fading: life[1], density, albedo: 0.35, scale: 40, life: randFloat(...life) });
    },
    spray: splash,
    wake(at, width) {
      churn(at, width, drop => smoke({ ...drop, offset: somewhere(), density: 0.6, albedo: 0.7, scale: width * 2 }));
    },
    update(dt) {
      update(dt);
      lamps.update(dt);
    },
    draw,
  };
};
