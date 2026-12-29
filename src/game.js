import { Timer, WebGLRenderer } from 'three';
import { createSound } from './audio/sound.js';
import { bindInput, lockPointer } from './core/input.js';
import { state } from './core/state.js';
import { loadMapOf } from './maps/index.js';
import { loadMission } from './missions/index.js';
import { createShadows } from './render/shadows.js';
import { createThermal } from './render/thermal.js';
import { updateVisibility } from './render/visibility.js';
import { createSky } from './render/weather.js';
import { createGame, simulate, worldOrder } from './simulation.js';
import { createHud } from './ui/hud.js';

const sharpest = 1440;
const shortest = 9;
const patience = 30;

const loadOrder = [
  ...worldOrder,
  ['loadSensor', async game => {
    game.thermal = createThermal(game.renderer, game.map.climate, game.weather);
    game.sky = createSky(game.scene, game.map.climate.light, game.weather);
    game.shadows = createShadows(game.renderer, game.scene);
    await game.thermal.compile(game.scene, game.camera);
  }],
  ['loadSound', async game => { game.sound = await createSound(state, game.weather, game.ground.wildfire); }],
];

const createFrame = (game, hud) => {
  const updateHud = createHud(hud, game);
  return dt => {
    simulate(game, dt);
    updateVisibility(game.camera, state.plane.distanceTo(state.aim));
    game.sky();
    game.battle.draw();
    game.shadows.follow(game.camera, state);
    game.thermal.render(game.scene, game.camera, state);
    game.sound.update();
    updateHud(state);
  };
};

export const loadGame = async ({ canvas, hud, report, fail, missionId }) => {
  const mission = await loadMission(missionId);
  const game = createGame(mission, await loadMapOf(mission));
  game.renderer = new WebGLRenderer({ canvas, powerPreference: 'high-performance' });
  game.renderer.debug.onShaderError = (gl, program, vertex, fragment) => { throw new Error([vertex, fragment].map(shader => gl.getShaderInfoLog(shader)).join(' ').trim() || gl.getProgramInfoLog(program)); };
  for (const [i, [label, load]] of loadOrder.entries()) {
    await report(label, (i + 1) / (loadOrder.length + 1));
    await load(game);
  }

  const resize = () => {
    state.height = innerHeight;
    game.camera.aspect = innerWidth / innerHeight;
    game.renderer.setPixelRatio(Math.min(devicePixelRatio, 2, sharpest / innerHeight));
    game.renderer.setSize(innerWidth, innerHeight, false);
    game.thermal.resize(game.camera.aspect);
  };
  addEventListener('resize', resize);
  resize();
  if (import.meta.env.DEV) window.game = Object.assign(game, { simulate: dt => simulate(game, dt) });

  let last = 0;
  const timer = new Timer();
  const frame = createFrame(game, hud);
  for (const sensor of ['television', 'infrared']) {
    state.sensor = sensor;
    frame(0);
  }

  return {
    state,
    mission,
    start() {
      bindInput(canvas);
      this.resume();
    },
    pause() {
      state.firing = false;
      game.renderer.setAnimationLoop(null);
      game.sound.pause();
    },
    resume() {
      let failures = 0;
      state.look.x = state.look.y = 0;
      lockPointer(canvas);
      game.renderer.setAnimationLoop(now => {
        if (now - last < shortest) return;
        last = now;
        timer.update(now);
        try {
          frame(Math.min(timer.getDelta(), 0.05));
          failures = 0;
        } catch (error) {
          failures += 1;
          if (failures === patience) fail(error);
          throw error;
        }
      });
      game.sound.resume();
    },
  };
};
