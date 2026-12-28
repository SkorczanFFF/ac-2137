import { Matrix4, Quaternion, Ray, Vector3 } from 'three';
import { blastDamage } from '../combat/blast.js';
import { armor, buildings as kinds, rubble as rules } from '../config/destruction.js';
import { isVisible, moveInstance } from '../render/visibility.js';
import { footing, grounded, heightAt } from './terrain.js';

const hidden = new Matrix4().makeScale(0, 0, 0);
const longestShadow = 2;
const up = new Vector3(0, 1, 0);
const one = new Vector3(1, 1, 1);
const ray = new Ray();
const spot = new Vector3();
const local = new Vector3();
const tilt = new Quaternion();
const yaw = new Quaternion();
const matrix = new Matrix4();

const toLocal = ({ x, z, turn }, point, target) => {
  const dx = point.x - x;
  const dz = point.z - z;
  return target.set(dx * Math.cos(turn) - dz * Math.sin(turn), point.y - heightAt(x, z), dx * Math.sin(turn) + dz * Math.cos(turn));
};

export const createBuildings = (list, rubble, effects) => {
  const falling = new Set();

  const dust = ({ x, z, box }) => effects.dust(grounded(x, z), box.max.x + box.max.z);

  const collapse = (building, at, push) => {
    const heading = Math.random() * Math.PI * 2;
    Object.assign(building, { alive: false, solid: Boolean(building.deck), radius: building.radius * (building.cover ?? rules.cover), fire: rules.fire });
    falling.add({ building, at: at.clone(), push, axis: new Vector3(Math.cos(heading), 0, Math.sin(heading)), age: 0 });
    dust(building);
  };

  const settle = (fall, dt) => {
    const { building, at, push, axis } = fall;
    const { x, z, turn, box, walls } = building;
    fall.age += dt;
    const share = (fall.age / rules.fall) ** 2;
    if (share < 1) {
      tilt.setFromAxisAngle(axis, rules.lean * share).multiply(yaw.setFromAxisAngle(up, turn));
      moveInstance(building, matrix.compose(spot.set(x, footing(x, z) - box.max.y * (1 - walls) * share, z), tilt, one));
      return;
    }
    falling.delete(fall);
    moveInstance(building, hidden);
    rubble.collapse(building, at, push);
    dust(building);
  };

  const burn = building => {
    const { x, z, box, alive, blaze = 1 } = building;
    building.smoke = rules.smoke;
    spot.set(x + (Math.random() - 0.5) * box.max.x, heightAt(x, z) + (alive ? box.max.y * 0.6 : 0), z + (Math.random() - 0.5) * box.max.z);
    if (isVisible(spot, 25 * blaze)) effects.burn(spot, blaze);
  };

  return {
    intercept(from, to) {
      const flight = from.distanceTo(to);
      let nearest = flight;
      for (const building of list) {
        if (!building.alive || Math.hypot(building.x - to.x, building.z - to.z) > building.radius + building.box.max.y * longestShadow) continue;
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
      falling.forEach(fall => settle(fall, dt));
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
