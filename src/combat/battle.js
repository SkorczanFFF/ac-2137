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
  const roster = createRoster(mission, route, obstacles);
  const objective = roster.escort ?? { center: grounded(...mission.objective) };
  const isDue = createTriggers(objective);
  const field = { units: [], obstacles, cover, physics, effects, climate: map.climate, route, objective, isDue };

  const detonate = (at, charge) => {
    effects.explode(at, charge.blast);
    emit('exploded', { at, blast: charge.blast });
    const people = crowd.blast(at, charge);
    const destroyed = vehicles.blast(at, charge);
    return [...people, ...destroyed, ...destroyed.flatMap(vehicle => detonate(vehicle.position, vehicleCharge))];
  };
  field.fire = createFirefight(tracers, effects, (foe, damage, origin) => {
    if (!foe.vehicle) crowd.shoot(foe, origin);
    else if (vehicles.hurt(foe, damage)) detonate(foe.position, vehicleCharge);
  });

  const vehicles = createVehicles(scene, library, mission, field);
  const crowd = createPeople(scene, roster, field);
  field.units.push(...crowd.list, ...vehicles.list);
  const battle = { units: field.units, objective, isDue, squads: roster.squads, people: crowd, vehicles, playerKills: [] };
  const weapons = createWeapons(state, camera, tracers, (at, gun) => battle.playerKills.push(...detonate(at, gun)));

  return Object.assign(battle, {
    update(dt) {
      for (const layer of [weapons, tracers, physics, vehicles, crowd, effects]) layer.update(dt);
    },
    draw() {
      for (const layer of [tracers, vehicles, crowd, effects]) layer.draw();
    },
  });
};
