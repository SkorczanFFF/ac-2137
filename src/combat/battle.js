import { Vector3 } from 'three';
import { craters as pits, falls, floods as flooding } from '../config/destruction.js';
import { ice as frost } from '../config/ice.js';
import { trains as rails, vehicleCharge } from '../config/vehicles.js';
import { emit } from '../core/events.js';
import { createTriggers } from '../core/triggers.js';
import { isContract } from '../missions/order.js';
import { createHaven } from '../units/ferry.js';
import { createFloods } from '../units/floods.js';
import { createPeople } from '../units/people.js';
import { createRoster } from '../units/roster.js';
import { createUpstairs } from '../units/upstairs.js';
import { hullGap } from '../units/targets.js';
import { createVehicles } from '../units/vehicles.js';
import { createWayfinder } from '../units/wayfinder.js';
import { createBuildings } from '../world/buildings.js';
import { createCraters } from '../world/craters.js';
import { isNear } from '../world/hull.js';
import { createLifts } from '../world/lifts.js';
import { createRubble } from '../world/rubble.js';
import { grounded, isIce } from '../world/terrain.js';
import { createThaw } from '../world/thaw.js';
import { createTrees } from '../world/trees.js';
import { createEffects } from './effects.js';
import { createFirefight } from './firefight.js';
import { createTracers } from './tracers.js';
import { createWeapons } from './weapons.js';

const impactShake = 0.4;

export const createBattle = ({ state, scene, camera, library, map, terrain, ground, obstacles, cover, posts, physics, weather }, mission) => {
  const craters = createCraters(scene, map, terrain, ground.clock);
  const effects = createEffects(scene);
  const tracers = createTracers(scene);
  const buildings = createBuildings(scene, library, obstacles, { physics, rubble: createRubble(scene, physics, map.climate), effects, climate: map.climate, cover, isSteady: isContract(mission), crush: event => crush(event) });
  const trees = createTrees(cover, posts, ({ x, z, index, box }) => {
    ground.darken(index);
    effects.strobe(grounded(x, z), box.max.y, 1);
  });
  const { roads } = terrain;
  const route = roads[mission.escort?.road];
  const roster = createRoster(mission, route, roads, { obstacles, cover });
  const objective = roster.escort ?? { center: grounded(...mission.objective) };
  const field = { units: [], obstacles, spans: obstacles.filter(({ rises }) => rises), cover, physics, effects, climate: map.climate, clock: ground.clock, route, roads, rails: terrain.rails, waterways: terrain.waterways, objective, marks: mission.marks, haven: mission.haven && grounded(...mission.marks[mission.haven].at), ice: terrain.ice, wildfire: ground.wildfire, fires: [...mission.fires ?? []] };
  field.isDue = createTriggers(field);
  field.wayfinder = createWayfinder(field, terrain.half);
  field.upstairs = createUpstairs(field, buildings.intercept);

  const shatter = (at, { blast }) => {
    if (blast < frost.breaks.blast || !isIce(at.x, at.z) || at.y - frost.level > blast * pits.reach) return at;
    field.thaw.open(at, blast * frost.breaks.size);
    return at.clone().setY(0);
  };
  const detonate = (place, charge, guilty) => {
    const at = shatter(place, charge);
    const boat = vehicles.list.find(vehicle => vehicle.afloat && !hullGap(vehicle, at));
    const burst = boat ? at.clone().setY(boat.position.y + boat.size.y / 2) : at;
    craters.dig(burst, charge.blast);
    effects.explode(burst, charge);
    emit('exploded', { at, blast: charge.blast });
    ground.wildfire?.ignite(at, charge.blast, Boolean(guilty));
    const losses = buildings.blast(at, charge, guilty);
    const feltAt = buildings.feltFrom(at, charge);
    trees.blast(at, charge, feltAt);
    const people = [...crowd.blast(at, charge, feltAt), ...crowd.bury(losses, charge.push)];
    const destroyed = vehicles.blast(at, charge, feltAt);
    return [...people, ...destroyed, ...wreck(destroyed, guilty), ...ignite(losses, guilty)];
  };
  const ignite = (losses, guilty) => losses.filter(({ house }) => house.charge).flatMap(({ house: { x, z, charge } }) => detonate(grounded(x, z), charge, guilty));
  const wreck = (destroyed, guilty) => [...crowd.bury(destroyed.map(house => ({ house, share: 1 })), vehicleCharge.push), ...destroyed.flatMap(({ position, charge = vehicleCharge }) => detonate(position, charge, guilty))];
  const crush = ({ losses, isUnder = () => false, at, heaps = [], guilty }) => {
    const destroyed = vehicles.crush(isUnder);
    heaps.forEach(({ x, z }) => trees.blast(grounded(x, z), falls.wind, () => falls.wind));
    if (terrain.ice) heaps.forEach(heap => terrain.ice.strain(heap, heap.radius + frost.strain, 1));
    const killed = [...crowd.crush(isUnder, at, falls.push), ...crowd.bury(losses, falls.push), ...destroyed, ...wreck(destroyed, guilty), ...ignite(losses, guilty)];
    if (guilty) battle.playerKills.push(...killed);
  };
  const drown = depthAt => {
    const isDeep = place => depthAt(place) > flooding.deep;
    const houses = buildings.drown(depthAt);
    const swept = vehicles.drown(isDeep);
    battle.playerKills.push(...crowd.crush(isDeep, new Vector3(), 0), ...crowd.bury([...houses, ...swept.map(house => ({ house, share: 1 }))], 0), ...swept);
  };
  const burn = (isUnder, damage, guilty) => {
    const destroyed = vehicles.singe(isUnder, damage);
    const killed = [...crowd.crush(isUnder, new Vector3(), 0), ...destroyed, ...wreck(destroyed, guilty)];
    if (guilty) battle.playerKills.push(...killed);
  };
  const collide = car => {
    const nose = new Vector3(Math.sin(car.heading), 0, Math.cos(car.heading)).multiplyScalar(car.size.z / 2).add(car.position);
    crush({ losses: buildings.ram(nose, rails.ram), isUnder: place => place !== car.position && isNear(car.block, place, rails.ram.margin), at: car.position });
  };
  field.fire = createFirefight(tracers, effects, weather, (foe, damage, origin) => {
    if (!foe.vehicle) crowd.shoot(foe, origin);
    else if (vehicles.hurt(foe, damage)) wreck([foe]);
  });

  const vehicles = createVehicles(scene, library, { ...mission, vehicles: [...mission.vehicles, ...roster.carriers], riders: roster.riders }, field);
  const lifts = createLifts(mission, field, crush);
  const transports = { train: vehicles.trains.cars.find(car => car.gangway), vehicle: vehicles.list.find(vehicle => vehicle.path), foot: mission.haven && createHaven(mission.marks[mission.haven]) };
  field.ferry = transports.train ?? transports.vehicle ?? transports.foot;
  field.trains = vehicles.trains.list;
  const crowd = createPeople(scene, roster, field);
  field.units.push(...crowd.list, ...vehicles.list, ...vehicles.trains.cars);
  if (terrain.ice) field.thaw = createThaw(terrain.ice, mission, field);
  const floods = createFloods(scene, mission, terrain, field, { drown, burst: at => detonate(at, flooding.burst, false) });
  const battle = { risks: floods.risks, units: field.units, objective, route, thaw: field.thaw, wildfire: ground.wildfire, isDue: field.isDue, people: crowd, vehicles, obstacles, ferry: field.ferry, playerKills: [] };
  const strike = (at, gun) => {
    state.shake = Math.max(state.shake, gun.shake * impactShake);
    battle.playerKills.push(...detonate(at, gun, true));
  };
  const weapons = createWeapons(state, camera, tracers, mission, (from, to, gun) => {
    const at = buildings.intercept(from, to);
    if (!gun.fuse) return strike(at, gun);
    const bottom = buildings.bore(at);
    tracers.add({ from: at, to: bottom, flight: gun.fuse, size: gun.tracer, dark: true, arrive: () => strike(bottom, gun) });
  });

  return Object.assign(battle, {
    isStill: () => tracers.isIdle() && buildings.isStill(),
    intercept: buildings.intercept,
    redirect({ objective: place, escort, transport, signalsOff = false }) {
      field.signalsOff = signalsOff;
      if (transport) {
        crowd.disembark(field.ferry);
        field.ferry = battle.ferry = transports[transport];
      }
      if (place) objective.center.copy(grounded(...place));
      if (!escort) return;
      const { road, from, to, boards } = escort;
      field.route = battle.route = roads[road];
      Object.assign(objective, { order: 'escort', anchor: from, to, boards });
    },
    update(dt) {
      for (const layer of [weapons, tracers, physics, buildings, lifts, trees, vehicles]) layer.update(dt);
      vehicles.trains.leads().forEach(collide);
      if (field.thaw) crowd.bury([...field.thaw.update(dt), ...vehicles.drowned.splice(0)].map(house => ({ house, share: 1 })), 0);
      battle.playerKills.push(...field.upstairs.update(dt, crowd.crush));
      ground.wildfire?.update(dt, field, state.wind, { burn, kindle: buildings.kindle });
      for (const layer of [floods, crowd, field.wayfinder, effects]) layer.update(dt);
    },
    draw() {
      for (const layer of [buildings, tracers, vehicles, crowd, effects]) layer.draw();
    },
  });
};
