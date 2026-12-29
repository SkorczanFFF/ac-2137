import { PerspectiveCamera } from 'three';
import { createBattle } from './combat/battle.js';
import { startGun } from './config/guns.js';
import { flight } from './config/scene.js';
import { selectGun } from './core/input.js';
import { state } from './core/state.js';
import { areaOf, isContract } from './missions/order.js';
import { createRules } from './missions/rules.js';
import { createPhysics } from './physics/physics.js';
import { updateFlight } from './render/flight.js';
import { createScene } from './render/scene.js';
import { createGround } from './world/ground.js';
import { loadLibrary } from './world/library.js';
import { createObjects } from './world/objects.js';
import { buildTerrain } from './world/terrain.js';
import { createWeather } from './world/weather.js';

export const createGame = (mission, map) => {
  selectGun(startGun);
  return { state, mission: { groups: [], vehicles: [], ...mission }, map, camera: new PerspectiveCamera(state.fov, 1, 100, flight.radius * 5) };
};

export const worldOrder = [
  ['loadTerrain', game => {
    game.scene = createScene(game.map.climate);
    game.terrain = buildTerrain(game.map);
    game.ground = createGround(game.terrain, game.map);
    game.scene.add(game.ground.group);
    state.area = areaOf(game.mission, game.map);
  }],
  ['loadModels', async game => {
    game.library = await loadLibrary(game.map.climate, isContract(game.mission));
    Object.assign(game, createObjects(game.scene, game.library, game.terrain, game.map));
  }],
  ['loadPhysics', async game => {
    game.physics = await createPhysics(game.terrain, game.library);
    game.physics.rehearse(game.obstacles.find(({ solid, radius }) => solid && radius > 0) ?? { x: 0, z: 0, radius: 0 });
  }],
  ['loadUnits', game => {
    game.weather = createWeather(game.map, game.mission);
    game.battle = createBattle(game, game.mission);
    game.rules = createRules(game.mission, game.battle, game.weather);
  }],
];

export const simulate = ({ camera, ground, weather, battle, rules }, dt) => {
  state.time += dt;
  ground.clock.value = state.time;
  updateFlight(state, camera, dt);
  weather.update(dt);
  battle.update(dt);
  rules.update(dt);
};
