import { PerspectiveCamera, Timer, WebGLRenderer } from 'three';
import { createSound } from './audio/sound.js';
import { createBattle } from './combat/battle.js';
import { startGun } from './config/guns.js';
import { flight } from './config/scene.js';
import { bindInput, lockPointer, selectGun } from './core/input.js';
import { state } from './core/state.js';
import { loadMap } from './maps/index.js';
import { loadMission } from './missions/index.js';
import { createRules } from './missions/rules.js';
import { createPhysics } from './physics/physics.js';
import { updateFlight } from './render/flight.js';
import { createScene } from './render/scene.js';
import { createShadows } from './render/shadows.js';
import { createThermal } from './render/thermal.js';
import { updateVisibility } from './render/visibility.js';
import { createHud } from './ui/hud.js';
import { createGround } from './world/ground.js';
import { loadLibrary } from './world/library.js';
import { createObjects } from './world/objects.js';
import { buildTerrain } from './world/terrain.js';

const sharpest = 1440;
const shortest = 9;

const loadOrder = [
  ['loadTerrain', game => {
    game.scene = createScene(game.map.climate);
    game.terrain = buildTerrain(game.map);
    game.ground = createGround(game.terrain, game.map);
    game.scene.add(game.ground.group);
    state.area = game.map.area;
  }],
  ['loadModels', async game => {
    game.library = await loadLibrary(game.map.climate);
    Object.assign(game, createObjects(game.scene, game.library, game.terrain, game.map));
  }],
  ['loadPhysics', async game => { game.physics = await createPhysics(game.terrain, game.library); }],
  ['loadUnits', game => {
    game.battle = createBattle(game, game.mission);
    game.rules = createRules(game.mission, game.battle);
  }],
  ['loadSensor', async game => {
    game.thermal = createThermal(game.renderer, game.map.climate);
    game.shadows = createShadows(game.renderer, game.scene);
    await game.thermal.compile(game.scene, game.camera);
  }],
  ['loadSound', async game => { game.sound = await createSound(state); }],
];

const simulate = ({ camera, ground, battle, rules }, dt) => {
  state.time += dt;
  ground.clock.value = state.time;
  updateFlight(state, camera, dt);
  battle.update(dt);
  rules.update(dt);
};

const createFrame = (game, hud) => {
  const updateHud = createHud(hud);
  return dt => {
    simulate(game, dt);
    updateVisibility(game.camera, state.plane.distanceTo(state.aim));
    game.battle.draw();
    game.shadows.follow(game.camera, state);
    game.thermal.render(game.scene, game.camera, state);
    updateHud(state);
  };
};

export const loadGame = async ({ canvas, hud, report, missionId }) => {
  const mission = await loadMission(missionId);
  selectGun(startGun);
  const game = {
    state,
    mission,
    map: await loadMap(mission.map),
    renderer: new WebGLRenderer({ canvas, powerPreference: 'high-performance' }),
    camera: new PerspectiveCamera(state.fov, 1, 100, flight.radius * 5),
  };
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
      lockPointer(canvas);
      game.renderer.setAnimationLoop(now => {
        if (now - last < shortest) return;
        last = now;
        timer.update(now);
        frame(Math.min(timer.getDelta(), 0.05));
      });
      game.sound.resume();
    },
  };
};
