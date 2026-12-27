import { PerspectiveCamera, Timer, WebGLRenderer } from 'three';
import { createSound } from './audio/sound.js';
import { createBattle } from './combat/battle.js';
import { flight } from './config/scene.js';
import { on } from './core/events.js';
import { bindInput, lockPointer } from './core/input.js';
import { state } from './core/state.js';
import map from './maps/pass.json';
import { missions } from './missions/index.js';
import { createRules } from './missions/rules.js';
import { createPhysics } from './physics/physics.js';
import { updateFlight } from './render/flight.js';
import { createScene } from './render/scene.js';
import { createThermal } from './render/thermal.js';
import { updateVisibility } from './render/visibility.js';
import { createHud } from './ui/hud.js';
import { showResult } from './ui/result.js';
import { createGround } from './world/ground.js';
import { loadLibrary } from './world/library.js';
import { createObjects } from './world/objects.js';
import { buildTerrain } from './world/terrain.js';

const loadOrder = [
  ['loadTerrain', game => {
    game.scene = createScene();
    game.terrain = buildTerrain();
    game.scene.add(createGround(game.terrain));
  }],
  ['loadModels', async game => {
    game.library = await loadLibrary();
    Object.assign(game, createObjects(game.scene, game.library, map));
  }],
  ['loadPhysics', async game => { game.physics = await createPhysics(game.terrain); }],
  ['loadUnits', game => {
    game.battle = createBattle(game, game.mission);
    game.rules = createRules(game.mission, game.battle);
  }],
  ['loadSensor', async game => {
    game.thermal = createThermal(game.renderer);
    await game.renderer.compileAsync(game.scene, game.camera);
  }],
];

const simulate = ({ camera, battle, rules }, dt) => {
  state.time += dt;
  updateFlight(state, camera, dt);
  updateVisibility(camera, camera.position.distanceTo(state.aim));
  battle.update(dt);
  rules.update(dt);
};

const createLoop = (game, hud) => {
  const timer = new Timer();
  const updateHud = createHud(hud);
  return now => {
    timer.update(now);
    simulate(game, Math.min(timer.getDelta(), 0.05));
    game.thermal.render(game.scene, game.camera, state);
    updateHud(state, game.camera);
  };
};

export const loadGame = async ({ canvas, hud, report, missionId }) => {
  const game = {
    state,
    mission: missions[missionId],
    renderer: new WebGLRenderer({ canvas, powerPreference: 'high-performance' }),
    camera: new PerspectiveCamera(state.fov, 1, 100, flight.radius * 5),
  };
  for (const [i, [label, load]] of loadOrder.entries()) {
    await report(label, (i + 1) / (loadOrder.length + 1));
    await load(game);
  }

  const resize = () => {
    game.camera.aspect = innerWidth / innerHeight;
    game.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    game.renderer.setSize(innerWidth, innerHeight, false);
    game.thermal.resize(game.camera.aspect);
  };
  addEventListener('resize', resize);
  resize();
  if (import.meta.env.DEV) window.game = Object.assign(game, { simulate: dt => simulate(game, dt) });

  const sound = await createSound(state, game.camera);
  on('finished', () => showResult(hud, state));
  let loop;

  return {
    start() {
      bindInput(canvas);
      lockPointer(canvas);
      loop = createLoop(game, hud);
      this.resume();
    },
    pause() {
      game.renderer.setAnimationLoop(null);
      sound.pause();
    },
    resume() {
      game.renderer.setAnimationLoop(loop);
      sound.resume();
    },
  };
};
