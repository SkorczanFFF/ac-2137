import { Matrix4, Ray, Vector3 } from 'three';
import { blastDamage } from '../combat/blast.js';
import { armor, buildings as kinds, rubble as rules } from '../config/destruction.js';
import { isVisible, moveInstance } from '../render/visibility.js';
import { heightAt } from './terrain.js';

const hidden = new Matrix4().makeScale(0, 0, 0);
const shadow = 30;
const ray = new Ray();
const spot = new Vector3();
const local = new Vector3();

const toLocal = ({ x, z, turn }, point, target) => {
  const dx = point.x - x;
  const dz = point.z - z;
  return target.set(dx * Math.cos(turn) - dz * Math.sin(turn), point.y - heightAt(x, z), dx * Math.sin(turn) + dz * Math.cos(turn));
};

export const createBuildings = (list, rubble, effects) => {
  const collapse = (building, at, push) => {
    building.alive = false;
    building.radius *= rules.cover;
    building.fire = rules.fire;
    moveInstance(building, hidden);
    rubble.collapse(building, at, push);
    effects.dust(spot.set(building.x, heightAt(building.x, building.z), building.z), building.box.max.x + building.box.max.z);
  };

  const burn = building => {
    const { x, z, box, alive } = building;
    building.smoke = rules.smoke;
    spot.set(x + (Math.random() - 0.5) * box.max.x, heightAt(x, z) + (alive ? box.max.y * 0.6 : 0), z + (Math.random() - 0.5) * box.max.z);
    if (isVisible(spot, 12)) effects.burn(spot);
  };

  return {
    intercept(from, to) {
      const flight = from.distanceTo(to);
      let nearest = flight;
      for (const building of list) {
        if (!building.alive || Math.hypot(building.x - to.x, building.z - to.z) > building.radius + shadow) continue;
        toLocal(building, from, ray.origin);
        toLocal(building, to, ray.direction).sub(ray.origin).normalize();
        if (ray.intersectBox(building.box, local)) nearest = Math.min(nearest, local.distanceTo(ray.origin));
      }
      return from.clone().lerp(to, nearest / flight);
    },
    blast(at, charge) {
      return list.filter(building => {
        if (!building.alive) return false;
        const gap = building.box.distanceToPoint(toLocal(building, at, local));
        if (gap >= charge.blast) return false;
        building.health -= Math.max(blastDamage(gap, charge) - armor, 0);
        if (building.health < kinds[building.model]?.health / 2) building.fire = rules.fire;
        if (building.health > 0) return false;
        collapse(building, at, charge.push);
        return true;
      });
    },
    update(dt) {
      rubble.update(dt);
      for (const building of list) {
        if (!(building.fire > 0)) continue;
        building.fire -= dt;
        building.smoke -= dt;
        if (!(building.smoke > 0)) burn(building);
      }
    },
    draw: rubble.draw,
  };
};
