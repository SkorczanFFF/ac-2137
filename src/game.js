import { PerspectiveCamera, Timer, WebGLRenderer } from 'three';
import { createEffects } from './combat/effects.js';
import { createWeapons } from './combat/weapons.js';
import { flight } from './config/scene.js';
import { bindInput, lockPointer } from './core/input.js';
import { state } from './core/state.js';
import map from './maps/pass.json';
import { createPhysics } from './physics/physics.js';
import { updateFlight } from './render/flight.js';
import { updateLod } from './render/lod.js';
import { createScene } from './render/scene.js';
import { createThermal } from './render/thermal.js';
import { createHud } from './ui/hud.js';
import { createPeople } from './units/people.js';
import { createGround } from './world/ground.js';
import { createObjects } from './world/objects.js';
import { buildTerrain } from './world/terrain.js';

const loadOrder = [
  ['loadTerrain', game => {
    game.scene = createScene();
    game.ground = createGround(buildTerrain());
    game.scene.add(game.ground);
  }],
  ['loadModels', game => createObjects(game.scene, map)],
  ['loadPhysics', async game => { game.physics = await createPhysics(game.ground.geometry); }],
  ['loadUnits', game => {
    game.effects = createEffects(game.scene);
    game.people = createPeople(game.scene, map, game.physics, game.effects);
    game.weapons = createWeapons(game.scene, game.camera, (at, gun) => {
      game.effects.explode(at, gun.blast);
      game.people.blast(at, gun.blast, gun.push);
    });
  }],
  ['loadSensor', async game => {
    game.thermal = createThermal(game.renderer);
    await game.renderer.compileAsync(game.scene, game.camera);
  }],
];

const createLoop = ({ renderer, scene, camera, physics, effects, people, weapons, thermal }, updateHud) => {
  const timer = new Timer();
  return now => {
    timer.update(now);
    const dt = Math.min(timer.getDelta(), 0.05);
    state.time += dt;
    updateFlight(state, camera, dt);
    weapons.update(state, dt);
    physics.update(dt);
    people.update(dt);
    effects.update(dt);
    updateLod(camera.fov);
    thermal.render(scene, camera, state);
    updateHud(state, camera);
  };
};

export const loadGame = async ({ canvas, hud, report }) => {
  const game = {
    state,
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
  if (import.meta.env.DEV) window.game = game;

  return {
    start() {
      bindInput(canvas);
      lockPointer(canvas);
      game.renderer.setAnimationLoop(createLoop(game, createHud(hud)));
    },
  };
};
