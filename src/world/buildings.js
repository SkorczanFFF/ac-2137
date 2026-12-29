import { Box3, MathUtils, Matrix4, Mesh, Quaternion, Ray, Raycaster, Vector3 } from 'three';
import { blastDamage } from '../combat/blast.js';
import { armor, blasts, falls, floods, leaks, rubble as rules } from '../config/destruction.js';
import { wreck } from '../config/vehicles.js';
import { emit } from '../core/events.js';
import { isCracked } from '../core/marks.js';
import { hideInstance, isVisible, moveInstance } from '../render/visibility.js';
import { hullOf, intoHull, outOfHull } from './hull.js';
import { createRuins } from './ruins.js';
import { footing, layRubble, surfaceAt } from './terrain.js';
import { createWrecks } from './wrecks.js';

const longestShadow = 2;
const up = new Vector3(0, 1, 0);
const one = new Vector3(1, 1, 1);
const ray = new Ray();
const caster = new Raycaster();
const spot = new Vector3();
const local = new Vector3();
const tilt = new Quaternion();
const yaw = new Quaternion();
const matrix = new Matrix4();
const chipped = new Vector3(3, 3, 3);
const chest = new Vector3(0, 1, 0);

const toLocal = (building, point, target) => {
  const [across, along] = intoHull(building, point);
  return target.set(across, point.y - building.level, along);
};

const baseOf = ({ x, level, z }) => new Vector3(x, level, z);

const toWorld = (building, point) => point.applyAxisAngle(up, building.turn).add(baseOf(building));

const heapsIn = (building, { min, max }) => {
  const box = new Box3(new Vector3(), new Vector3(0, falls.lying, 0));
  const [columns, rows] = [max.x - min.x, max.z - min.z].map(length => Math.max(Math.round(length / falls.heap.spacing), 1));
  return Array.from({ length: columns * rows }, (_, i) => {
    const place = spot.set(MathUtils.lerp(min.x, max.x, ((i % columns) + 0.5) / columns), 0, MathUtils.lerp(min.z, max.z, (Math.floor(i / columns) + 0.5) / rows));
    const { x, z } = toWorld(building, place);
    return { x, z, turn: 0, scale: 1, box, radius: falls.heap.radius, heap: true, solid: true, alive: true, health: Infinity };
  });
};

export const createBuildings = (scene, library, obstacles, { physics, rubble, effects, climate, cover, isSteady, crush }) => {
  const list = [...obstacles];
  const wrecks = createWrecks(scene, library, list, { physics, cover });
  const falling = new Set();
  const veils = [];
  const ruins = createRuins(scene, library, list, { rubble, effects, climate, isSteady, events: { sweep: event => sweep(event), land: event => land(event) } });

  const touch = ({ model }) => {
    caster.ray.copy(ray);
    return caster.intersectObject(new Mesh(library[model].near))[0]?.distance ?? Infinity;
  };

  const dust = building => effects.dust(baseOf(building), building.box.max.x + building.box.max.z, 1, building.cold);

  const lose = building => {
    if (building.frame) building.hull = undefined;
    Object.assign(building, { alive: false, fallen: true, left: 0, solid: Boolean(building.deck || building.long), radius: building.radius * (building.wreck ? 1 : building.cover ?? rules.cover), fire: building.cold ? 0 : rules.fire });
  };

  const collapse = (building, at, push) => {
    const { x, z, turn, box, charge, deck, long } = building;
    const isSlender = !deck && box.max.y > rules.slender * 2 * Math.max(box.max.x, box.max.z);
    const away = new Vector3(x - at.x, 0, z - at.z);
    if (away.length() < 1) away.setFromCylindricalCoords(1, Math.random() * Math.PI * 2, 0);
    away.normalize();
    lose(building);
    if (building.wreck) wrecks.add(building);
    else {
      dust(building);
      falling.add({ building, at: at.clone(), push, away, axis: long ? new Vector3(Math.sin(turn), 0, Math.cos(turn)) : new Vector3().crossVectors(up, away), age: 0, angle: 0, speed: rules.topple.kick, move: long ? settle : charge ? burst : isSlender ? topple : settle });
    }
    if (charge) return;
    const struck = box.clampPoint(toLocal(building, at, local), spot);
    rubble.spill(building, new Box3().setFromCenterAndSize(struck, chipped).intersect(box), at, push, building.wreck ? wreck.torn : 1);
  };

  const flatten = (building, at) => {
    collapse(building, at, falls.push);
    return { house: building, share: 1 };
  };

  const sweep = ({ building: source, part, points, reach, guilty }) => {
    const losses = list.flatMap(building => {
      if (!building.alive || building.health === Infinity || Math.hypot(building.x - source.x, building.z - source.z) > reach + building.radius) return [];
      const hits = points.map(point => toLocal(building, point, new Vector3())).filter(point => building.box.containsPoint(point));
      if (!hits.length) return [];
      return [building.frame ? { house: building, share: ruins.smash(building, hits, guilty, building === source ? part : null) } : flatten(building, baseOf(building))];
    });
    if (losses.length) crush({ losses, guilty });
  };

  const veil = (at, radius) => {
    const cloud = { x: at.x, z: at.z, radius, veil: true, alive: true, left: falls.veil.lasts };
    veils.push(cloud);
    obstacles.push(cloud);
  };

  const land = ({ building, box, share, isHigh, isLong, standing, guilty }) => {
    const at = toWorld(building, box.getCenter(new Vector3()));
    const breadth = Math.max(box.max.x - box.min.x, box.max.z - box.min.z);
    const isUnder = place => {
      const { x, z } = toLocal(building, place, local);
      return x > box.min.x - falls.margin && x < box.max.x + falls.margin && z > box.min.z - falls.margin && z < box.max.z + falls.margin;
    };
    const buried = list.filter(thing => thing !== building && thing.alive && !thing.frame && thing.health < Infinity && isUnder(thing)).map(thing => flatten(thing, at));
    building.fire = rules.fire;
    if (!standing && building.alive) lose(building);
    const heaps = isLong ? heapsIn(building, box) : [];
    obstacles.push(...heaps);
    heaps.forEach(cover.add);
    if (isLong) {
      const size = box.getSize(new Vector3()).multiplyScalar(0.5);
      const pile = { x: at.x, z: at.z, turn: building.turn, top: building.level + box.min.y + falls.top };
      layRubble({ ...pile, ...hullOf({ max: size.clone().addScalar(falls.skirt.reach / 2) }) });
      rubble.strew(building, { ...pile, ...hullOf({ max: size }) });
    }
    effects.dust(at, isHigh ? breadth * falls.dust : building.radius * 1.5, isHigh ? falls.lingers : 1);
    if (isHigh) veil(at, breadth * falls.veil.size);
    crush({ losses: [{ house: building, share }, ...buried], isUnder, at, heaps, guilty });
  };

  const lift = dt => {
    for (const cloud of [...veils]) {
      cloud.left -= dt;
      if (cloud.left > 0) continue;
      veils.splice(veils.indexOf(cloud), 1);
      obstacles.splice(obstacles.indexOf(cloud), 1);
    }
  };

  const batter = (building, at, charge, guilty) => {
    const share = ruins.strike(building, toLocal(building, at, local), at, charge, guilty);
    return share ? [{ house: building, share }] : [];
  };

  const wallsBetween = (building, from, to) => {
    const [start, end] = [from, to].map(point => toLocal(building, point, new Vector3()).add(chest));
    const length = start.distanceTo(end);
    let metres = 0;
    for (let distance = 1; distance < length; distance++) {
      spot.lerpVectors(start, end, distance / length);
      if (building.box.containsPoint(spot) && (!building.frame || ruins.stands(building, spot))) metres++;
    }
    return metres;
  };

  const feltFrom = (at, charge) => {
    const near = list.filter(({ alive, solid, x, z, radius }) => alive && solid && Math.hypot(x - at.x, z - at.z) < charge.blast + radius);
    return (place, owner) => {
      const metres = near.reduce((sum, building) => building.alive && building !== owner ? sum + wallsBetween(building, at, place) : sum, 0);
      return metres ? { ...charge, blast: Math.max(charge.blast - metres * blasts.walls, 0) } : charge;
    };
  };

  const dryFace = building => {
    const faces = [-1, 1].map(side => outOfHull(building, [0, side * (building.box.max.z + 1)]));
    const { x, z } = faces.toSorted((a, b) => surfaceAt(a.x, a.z) - surfaceAt(b.x, b.z))[0];
    return new Vector3(x, MathUtils.lerp(surfaceAt(x, z), building.level + building.box.max.y, leaks.height), z);
  };

  const crack = (building, at) => {
    building.leak = { at: dryFace(building), wait: 0 };
    effects.dust(at, leaks.dust);
    emit('cracked', { at });
  };

  const gush = ({ leak }, dt) => {
    leak.wait -= dt;
    if (leak.wait > 0 || !isVisible(leak.at, 12)) return;
    leak.wait = leaks.every;
    effects.spray(leak.at, leaks.size);
  };

  const burst = (fall, dt) => {
    const { building } = fall;
    fall.age += dt;
    if (fall.age < rules.burst) return;
    falling.delete(fall);
    hideInstance(building);
    rubble.collapse(building, baseOf(building), building.charge.push, 0, { squash: 1, apart: true });
  };

  const topple = (fall, dt) => {
    const { building, at, push, away, axis } = fall;
    const { x, z, turn, box } = building;
    fall.speed += 1.5 * rules.topple.gravity / box.max.y * Math.sin(fall.angle) * dt;
    fall.angle = Math.min(fall.angle + fall.speed * dt, Math.PI / 2);
    const edge = new Vector3(x, footing(building), z).addScaledVector(away, box.max.x);
    const pose = new Matrix4().makeRotationAxis(axis, fall.angle).setPosition(edge).multiply(matrix.makeRotationY(turn).setPosition(away.x * -box.max.x, 0, away.z * -box.max.x));
    if (fall.angle < Math.PI / 2) {
      moveInstance(building, pose);
      return;
    }
    falling.delete(fall);
    hideInstance(building);
    const spin = axis.clone().multiplyScalar(fall.speed);
    rubble.collapse(building, at, push, 0, { squash: 1, pose, swing(position, target) {
      target.crossVectors(spin, spot.subVectors(position, edge));
      const spread = target.length() * rules.topple.spread;
      target.addScaledVector(spot.randomDirection().setY(0), spread).addScaledVector(away, spread);
    } });
    effects.dust(edge.addScaledVector(away, box.max.y / 2), box.max.y * 0.35);
  };

  const settle = (fall, dt) => {
    const { building, at, push, axis } = fall;
    const { x, z, turn, box, walls, long } = building;
    fall.age += dt;
    const share = Math.min((fall.age / rules.fall) ** 2, 1);
    if (share < 1 || long) {
      tilt.setFromAxisAngle(axis, (long ? rules.tip : rules.lean) * share).multiply(yaw.setFromAxisAngle(up, turn));
      moveInstance(building, matrix.compose(spot.set(x, footing(building) - box.max.y * (1 - walls) * share, z), tilt, one));
    }
    if (share < 1) return;
    falling.delete(fall);
    if (!long) {
      hideInstance(building);
      rubble.collapse(building, at, push);
    }
    dust(building);
  };

  const burn = building => {
    const { x, z, box, alive, ruin, level, blaze = 1 } = building;
    const share = rules.smoke / rules.fire;
    building.smoke = rules.smoke;
    building.burnt = Math.min((building.burnt ?? 0) + share, 1);
    rubble.scorch(building, share);
    if (alive && ruin) {
      if (!ruins.hearth(building, spot)) return;
    } else spot.set(x + (Math.random() - 0.5) * box.max.x, level + (alive ? box.max.y * 0.6 : 0), z + (Math.random() - 0.5) * box.max.z);
    if (isVisible(spot, 25 * blaze)) effects.burn(spot, blaze);
  };

  list.filter(({ health, wreck }) => health < Infinity && !wreck).forEach(rubble.prepare);

  return {
    isStill: () => !falling.size && ruins.isStill(),
    intercept(from, to) {
      const flight = from.distanceTo(to);
      let nearest = flight;
      for (const building of list) {
        const height = building.level + building.box.max.y + (building.rises ?? 0) - to.y;
        if (!building.alive || Math.hypot(building.x - to.x, building.z - to.z) > building.radius + Math.max(height, 0) * longestShadow) continue;
        toLocal(building, from, ray.origin);
        toLocal(building, to, ray.direction).sub(ray.origin).normalize();
        if (ray.intersectBox(building.box, local)) nearest = Math.min(nearest, building.frame ? ruins.meet(building, ray, local) : building.sloped ? touch(building) : local.distanceTo(ray.origin));
      }
      return from.clone().lerp(to, nearest / flight);
    },
    bore(at) {
      const building = list.find(house => house.alive && house.frame && house.box.containsPoint(toLocal(house, at, local)));
      return building ? ruins.bore(building, local) : at;
    },
    feltFrom,
    blast(at, charge, guilty) {
      const feltAt = feltFrom(at, charge);
      const gapTo = building => building.box.distanceToPoint(toLocal(building, at, local));
      const reached = list.filter(({ alive }) => alive).map(building => ({ building, gap: gapTo(building) })).filter(({ gap }) => gap < charge.blast).sort((a, b) => a.gap - b.gap);
      const losses = reached.flatMap(({ building, gap }) => {
        const face = toWorld(building, building.box.clampPoint(toLocal(building, at, local), new Vector3()));
        const felt = feltAt(face, building);
        if (gap >= felt.blast) return [];
        if (building.frame) return batter(building, at, felt, guilty);
        const wasCracked = isCracked(building);
        building.health -= Math.max(blastDamage(gap, felt) - (building.armor ?? armor), 0);
        if (isCracked(building)) {
          if (building.armor && !wasCracked) crack(building, at);
          if (!building.cold) building.fire = rules.fire;
        }
        if (building.health > 0) return [];
        collapse(building, at, charge.push);
        return [{ house: building, share: 1 }];
      });
      wrecks.blast(at, charge, feltAt);
      rubble.blast(at, charge, feltAt);
      return losses;
    },
    kindle(building) {
      if (building.frame) ruins.kindle(building);
      else building.fire = rules.fire;
    },
    drown(depthAt) {
      return list.flatMap(building => {
        const depth = depthAt(building);
        if (depth < floods.deep) return [];
        building.fire = 0;
        if (!building.alive) return [];
        const isSwept = !building.frame && building.health <= floods.light;
        if (isSwept) {
          lose(building);
          building.fire = 0;
          hideInstance(building);
          effects.spray(baseOf(building).setY(building.level + depth), leaks.size);
        }
        return isSwept || building.box.max.y < depth + floods.upstairs ? [{ house: building, share: 1 }] : [];
      });
    },
    ram(at, { blast, damage }) {
      return list.filter(building => building.alive && !building.frame && building.health <= damage && building.box.distanceToPoint(toLocal(building, at, local)) < blast).map(building => flatten(building, at));
    },
    update(dt) {
      rubble.update(dt);
      wrecks.update(dt);
      ruins.update(dt);
      falling.forEach(fall => fall.move(fall, dt));
      lift(dt);
      for (const building of list) {
        if (building.leak && building.alive) gush(building, dt);
        if (!(building.fire > 0)) continue;
        building.fire -= dt;
        building.smoke -= dt;
        if (!(building.smoke > 0)) burn(building);
      }
    },
    draw() {
      ruins.draw();
      wrecks.draw();
      rubble.draw();
    },
  };
};
