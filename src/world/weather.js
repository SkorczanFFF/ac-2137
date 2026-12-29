import { MathUtils, Vector3 } from 'three';
import { blindness, change, lightning, squall as bands, weathers } from '../config/weather.js';
import { lessMotion } from '../core/device.js';
import { emit } from '../core/events.js';
import { state } from '../core/state.js';
import { clock } from '../core/triggers.js';
import { stagesOf } from '../missions/stages.js';

const { clamp, damp, randFloat, smoothstep } = MathUtils;
const approach = (value, goal, step) => value + clamp(goal - value, -step, step);

const flicker = since => Math.max(...lightning.pulses.map(([at, strength, fade]) => since < at ? 0 : strength * Math.exp((at - since) / fade)));
const brighten = since => lightning.soft.strength * since / lightning.soft.rise * Math.exp(1 - since / lightning.soft.rise);

const sameSky = (one, other) => one?.kind === other?.kind && !one?.squall && !other?.squall;

export const createWeather = ({ climate }, mission) => {
  const all = [climate.weather, ...stagesOf(mission).map(({ weather }) => weather)].filter(Boolean);
  let now = 0;
  let front = { spec: climate.weather, since: 0 };
  let next = front;
  let calm = change.seconds;
  let struck = -1000;

  const travelled = pass => (now - front.since - pass) * front.spec.squall.speed;

  const weather = {
    all,
    look: weathers[all[0]?.kind],
    squall: null,
    strength: front.spec?.strength ?? 0,
    gusts: front.spec?.gusts ?? 1,
    here: null,
    flash: 0,
    bolt: new Vector3(),
    way: new Vector3(),

    alongOf: ({ x, z }) => x * weather.way.x + z * weather.way.z,

    bandsAround(along) {
      const gaps = weather.squall.passes.map(pass => travelled(pass) - along);
      return [Math.max(...gaps.filter(gap => gap <= 0)), Math.min(...gaps.filter(gap => gap > 0))];
    },

    // How far from the middle of a band its edge begins and ends.
    edges: () => [-1, 1].map(side => (weather.squall.width + side * bands.edge) / 2),

    coverAt(place) {
      if (!weather.squall) return weather.strength;
      const gap = Math.min(...weather.bandsAround(weather.alongOf(place)).map(Math.abs));
      return weather.strength * (1 - smoothstep(gap, ...weather.edges()));
    },

    steadinessAt: place => weather.look?.blinds || weather.squall ? 1 - blindness * weather.coverAt(place) : 1,

    change(spec) { next = { spec, since: clock() }; },

    update(dt) {
      if (!all.length) return;
      now = damp(now, clock(), 1 / change.settle, dt);
      if (front !== next && (!weather.strength || sameSky(front.spec, next.spec))) turnTo(next);
      const { spec } = front;
      const step = dt / change.seconds;
      weather.strength = approach(weather.strength, front === next && spec ? spec.strength : 0, step);
      weather.gusts = approach(weather.gusts, spec?.gusts ?? 1, step);
      const cover = weather.coverAt(state.aim);
      weather.here = damp(weather.here ?? cover, cover, 1 / change.settle, dt);
      if (front === next && spec?.lightning) strike(spec.lightning, dt);
      weather.flash = (lessMotion.matches ? brighten : flicker)(state.time - struck);
    },
  };

  const turnTo = other => {
    front = other;
    weather.look = weathers[front.spec?.kind] ?? weather.look;
    weather.squall = front.spec?.squall;
    if (weather.squall) weather.way.set(Math.sin(weather.squall.turn), 0, Math.cos(weather.squall.turn));
  };

  const strike = (every, dt) => {
    calm -= dt;
    if (calm > 0) return;
    calm = every * randFloat(...lightning.spread);
    struck = state.time;
    const bearing = Math.random() * Math.PI * 2;
    weather.bolt.set(Math.sin(bearing), lightning.height, Math.cos(bearing)).normalize();
    emit('thunder', { distance: randFloat(...lightning.distance) });
  };

  turnTo(front);
  return weather;
};
