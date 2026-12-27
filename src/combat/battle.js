import { vehicleCharge } from '../config/vehicles.js';
import { emit } from '../core/events.js';
import { createTriggers } from '../core/triggers.js';
import { createPeople } from '../units/people.js';
import { createRoster } from '../units/roster.js';
import { createVehicles } from '../units/vehicles.js';
import { grounded } from '../world/terrain.js';
import { createEffects } from './effects.js';
import { createFirefight } from './firefight.js';
import { createTracers } from './tracers.js';
import { createWeapons } from './weapons.js';

export const createBattle = ({ state, scene, camera, library, map, terrain, obstacles, cover, physics }, mission) => {
  const effects = createEffects(scene);
  const tracers = createTracers(scene);
  const route = terrain.roads[mission.escort?.road];
  const roster = createRoster(mission, route);
  const objective = roster.escort ?? { center: grounded(...mission.objective) };
  const isDue = createTriggers(objective);
  const field = { units: [], obstacles, cover, physics, effects, climate: map.climate, route, objective, isDue };

  const detonate = (at, charge) => {
    effects.explode(at, charge.blast);
    emit('exploded', { at, blast: charge.blast });
    vehicles.blast(at, charge);
    return people.blast(at, charge);
  };
  field.fire = createFirefight(tracers, effects, (foe, damage, origin) => foe.vehicle ? vehicles.hurt(foe, damage) : people.shoot(foe, origin));

  const vehicles = createVehicles(scene, library, mission, field, vehicle => detonate(vehicle.position, vehicleCharge));
  const people = createPeople(scene, roster, field);
  field.units.push(...people.list, ...vehicles.list);
  const battle = { units: field.units, objective, isDue, squads: roster.squads, people, vehicles, playerKills: [] };
  const weapons = createWeapons(state, camera, tracers, (at, gun) => battle.playerKills.push(...detonate(at, gun)));

  return Object.assign(battle, {
    update(dt) {
      weapons.update(dt);
      tracers.update(dt);
      physics.update(dt);
      vehicles.update(dt);
      people.update(dt);
      effects.update(dt);
    },
    draw() {
      for (const layer of [tracers, vehicles, people, effects]) layer.draw();
    },
  });
};
