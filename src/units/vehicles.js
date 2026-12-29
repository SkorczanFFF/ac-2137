import { Color, InstancedMesh, MathUtils, Matrix4, Quaternion, Vector3 } from 'three';
import { blastDamage } from '../combat/blast.js';
import { ice as frost } from '../config/ice.js';
import { tactics } from '../config/tactics.js';
import { vehicles as kinds, wreck } from '../config/vehicles.js';
import { emit } from '../core/events.js';
import { groupBy } from '../core/group.js';
import { quality } from '../core/profile.js';
import { say } from '../core/radio.js';
import { signal } from '../render/thermal.js';
import { addLod, isVisible, showInstances } from '../render/visibility.js';
import { crossesHull, isNear, roundsOf } from '../world/hull.js';
import { createModelMaterial } from '../world/library.js';
import { clearedAt, grounded, isBroken, isCliff, isFlooded, isOnSpan, isWater, normalAt } from '../world/terrain.js';
import { hide } from './arrivals.js';
import { createClosures, drift, float, isOpenSea, isShallow, isSunk, openCourse, pointsOf, sink } from './boats.js';
import { moor, sail, steam } from './ferry.js';
import { tread } from './footing.js';
import { fetch } from './lifeboats.js';
import { avoid, keepAshore, skirt } from './movement.js';
import { angleTo, between, findFoe, flatDistance, hullGap, isAwake, isBlocked, isFoe, turnTo } from './targets.js';
import { createTracks } from './tracks.js';
import { createTrains } from './trains.js';

const homing = 2;
const paint = createModelMaterial({ MOVING: '' });
const up = new Vector3(0, 1, 0);
const one = new Vector3(1, 1, 1);
const path = new Vector3();
const turn = new Quaternion();
const matrix = new Matrix4();
const intact = new Color(1, 1, 1);
const color = new Color();

const stand = vehicle => {
  vehicle.position.y = clearedAt(vehicle.position.x, vehicle.position.z);
  vehicle.quaternion.setFromUnitVectors(up, normalAt(vehicle.position.x, vehicle.position.z, clearedAt)).multiply(turn.setFromAxisAngle(up, vehicle.heading));
};

const settle = vehicle => vehicle.afloat ? float(vehicle) : stand(vehicle);

const commission = ({ kind, offset, when, road, stop, troops, cuts, ...spec }, { x, z, heading = 0 }, along, library) => {
  const vehicle = {
    ...kinds[kind], kind, vehicle: true, convoy: offset !== undefined, offset, along, lane: tactics.convoy.lane, slant: 0, road, stop, troops, cuts,
    size: library[kinds[kind].model].near.boundingBox.getSize(new Vector3()), strength: kinds[kind].health,
    squad: { awake: !when, when }, goal: new Vector3(), reposition: 0,
    position: grounded(x, z), base: new Vector3(x, 0, z), quaternion: new Quaternion(), heading,
    pace: 0, wait: Math.random(), left: 0, decide: 0, foe: null, alive: true, deadFor: 0, blink: Math.random(), smoke: 0,
    ...spec.voyage && moor(spec),
  };
  settle(vehicle);
  if (troops) hide(troops, vehicle);
  return vehicle;
};

export const createVehicles = (scene, library, mission, field) => {
  const { physics, effects, units, route, roads, waterways, objective, spans } = field;
  const list = mission.vehicles.map(spec => {
    const [x, z] = spec.at ?? [];
    const road = spec.at ? !kinds[spec.kind].arms && roads[spec.road] : route;
    const way = waterways[spec.waterway];
    if (way && (!kinds[spec.kind].arms || kinds[spec.kind].poses)) {
      const { along } = way.nearest({ x, z });
      const berth = way.at(way.length);
      const fetching = Boolean(spec.voyage);
      return Object.assign(commission({ ...spec, at: [berth.x, berth.z] }, way.at(along), along, library), { way, along, fetching }, fetching && { boarding: false });
    }
    if (!road) return Object.assign(commission(spec, { x, z, heading: spec.turn }, 0, library), { way });
    const along = spec.at ? road.nearest({ x, z }).along : mission.escort.from + spec.offset;
    return commission(spec, road.at(along, tactics.convoy.lane), along, library);
  });
  const trains = createTrains(library, mission, field);
  const closures = field.closures = createClosures(field, list);
  const all = [...list, ...trains.cars];
  const blocks = trains.cars.map(({ block }) => block);
  field.obstacles.push(...blocks);
  const fixtures = field.obstacles.filter(({ deck, long }) => deck || long);
  const drowned = [];
  let heaps = [];
  field.cover.join(blocks);
  const fleets = [...groupBy(all, vehicle => vehicle.model)].map(([model, members]) => {
    const { near, far, detail } = library[model];
    const mesh = new InstancedMesh(far, paint, members.length);
    mesh.setColorAt(0, intact);
    mesh.frustumCulled = false;
    scene.add(mesh);
    addLod(mesh, near, far, detail);
    return { mesh, members };
  });
  const tracks = quality.detail && createTracks(scene, field);
  const sights = field.ice ? [0.2, 0.4, 0.7, 1] : [0.4, 1];

  const follow = (vehicle, road, pace, lane, dt) => {
    const { radius, sideways, angle, reach, axles } = tactics.steering;
    vehicle.pace = MathUtils.damp(vehicle.pace, pace, 2, dt);
    const step = vehicle.pace * dt;
    const bend = Math.abs(step) / Math.max(radius, vehicle.pace ** 2 / sideways);
    const slant = MathUtils.clamp((lane - vehicle.lane) / reach, -angle, angle) * Math.sign(step);
    vehicle.slant += MathUtils.clamp(slant - vehicle.slant, -bend, bend);
    vehicle.lane += Math.sin(vehicle.slant) * step;
    vehicle.along += Math.cos(vehicle.slant) * step;
    const { x, z } = road.at(vehicle.along);
    const [rear, front] = [-axles, axles].map(shift => road.at(vehicle.along + shift));
    const heading = Math.atan2(front.x - rear.x, front.z - rear.z);
    vehicle.position.set(x + Math.cos(heading) * vehicle.lane, 0, z - Math.sin(heading) * vehicle.lane);
    vehicle.heading = heading + vehicle.slant;
  };

  const isBuried = (vehicle, road) => {
    const ahead = road.at(vehicle.along + tactics.convoy.lookAhead, vehicle.lane);
    return isFlooded(ahead) || heaps.some(heap => flatDistance(heap, ahead) < heap.radius + vehicle.size.x / 2);
  };

  const findLane = (vehicle, road, direction, blocks) => {
    const { lane, detours, berth, clearance, sight, shoulder, steepest, wreckGap } = tactics.convoy;
    const here = road.at(vehicle.along);
    const wrecks = list.filter(other => other !== vehicle && !other.afloat && !other.escaped && blocks(other)).map(({ position }) => ({ position, girth: 0 }));
    const hurdles = [...wrecks, ...heaps.map(heap => ({ position: heap, girth: heap.radius - vehicle.size.x }))].filter(({ position }) => flatDistance(position, here) < sight).map(({ position, girth }) => {
      const along = vehicle.along + (position.x - here.x) * Math.sin(here.heading) + (position.z - here.z) * Math.cos(here.heading);
      const { x, z, heading } = road.at(along);
      return { along, girth, aside: (position.x - x) * Math.cos(heading) - (position.z - z) * Math.sin(heading) };
    }).filter(({ along }) => (along - vehicle.along) * direction > -wreckGap);
    const room = side => Math.min(...hurdles.map(({ aside, girth }) => Math.abs(aside - side) - girth));
    if (room(lane) > berth) return lane;
    const strain = side => Math.abs(side - vehicle.lane) - room(side);
    const isFirm = ({ x, z }) => !isWater(x, z) && normalAt(x, z).y > steepest
      && [...field.cover.nearby({ x, z })].every(thing => !thing.solid || !isNear(thing, { x, z }, vehicle.size.x / 2));
    const isOpen = side => hurdles.every(({ along }) => shoulder.every(shift => isFirm(road.at(along + shift, side))));
    return [...detours.flatMap(detour => [detour, -detour].sort((a, b) => strain(a) - strain(b))), lane].find(side => room(side) > clearance && (side === lane || isOpen(side)));
  };

  const isCutOff = ({ position }, ahead) => fixtures.some(thing => thing.deck ? !thing.alive && flatDistance(thing, ahead) < tactics.convoy.wreckGap : !thing.isRolling && crossesHull(thing, position, ahead));

  const isGapAhead = ({ position }, points) => spans.some(span => (span.isShut || !span.alive) && !isOnSpan(span, position) && points.some(point => isOnSpan(span, point)));

  const isHoleAhead = ({ size, lane }, placeAt) => Boolean(field.ice) && frost.ahead.some(shift => [-0.5, 0, 0.5].some(side => {
    const { x, z } = placeAt(size.z / 2 + shift, lane + side * size.x);
    return isBroken(x, z);
  }));

  const waitsAhead = (vehicle, placeAt) => {
    if (!trains.list.length && !spans.length) return false;
    const points = tactics.convoy.crossing.map(shift => placeAt(shift + vehicle.pace / 2));
    return trains.isComing(points) || isGapAhead(vehicle, points);
  };

  const driveConvoy = (vehicle, dt) => {
    const gap = objective.anchor + vehicle.offset - (objective.contact ? tactics.backOff : 0) - vehicle.along;
    const lane = findLane(vehicle, route, Math.sign(gap), other => !other.alive || !other.convoy && !other.arms);
    const isBehind = list.some(other => other.convoy && other.alive && other.isStuck && other.along > vehicle.along && other.along - vehicle.along < tactics.convoy.wreckGap);
    vehicle.isStuck = gap > 0 && (isBehind || isBuried(vehicle, route) || isHoleAhead(vehicle, (shift, side) => route.at(vehicle.along + shift, side)) || waitsAhead(vehicle, shift => route.at(vehicle.along + shift)));
    follow(vehicle, route, vehicle.isStuck ? 0 : MathUtils.clamp(gap * 0.6, ...tactics.convoy.speed), lane ?? vehicle.lane, dt);
  };

  const isDelivered = ({ position, side, along, stop }, road) => stop ? along >= stop : Math.min(road.nearest(objective.center).along - along, flatDistance(position, objective.center)) < tactics.arrival.objective
    || units.some(unit => !unit.vehicle && isFoe(side, unit) && flatDistance(unit.position, position) < tactics.arrival.foe);

  const retire = vehicle => { vehicle.squad = { awake: false, order: 'scattered' }; };

  const haul = (vehicle, dt) => {
    const road = roads[vehicle.road];
    const ahead = road.at(vehicle.along + tactics.convoy.lookAhead);
    const barriers = list.filter(other => other !== vehicle && !other.afloat && !other.escaped && flatDistance(other.position, ahead) < tactics.convoy.wreckGap);
    const leads = other => other.alive && other.road === vehicle.road && other.along > vehicle.along;
    const lane = findLane(vehicle, road, 1, other => !leads(other));
    const isStuck = isCutOff(vehicle, ahead) || isBuried(vehicle, road) || isHoleAhead(vehicle, (shift, side) => road.at(vehicle.along + shift, side)) || (vehicle.troops ? lane === undefined : barriers.some(other => !other.alive && other.deadFor < tactics.convoy.clearing));
    const unloads = Boolean(vehicle.troops) && (isStuck || Boolean(vehicle.beats) || isDelivered(vehicle, road));
    follow(vehicle, road, isStuck || unloads || barriers.some(leads) || waitsAhead(vehicle, shift => road.at(vehicle.along + shift)) ? 0 : vehicle.speed, lane ?? vehicle.lane, dt);
    if (unloads && vehicle.pace < 0.5) {
      vehicle.troops.awake = true;
      Object.assign(vehicle, { troops: null, road: null });
      retire(vehicle);
    }
    if (vehicle.along < road.length) return;
    vehicle.escaped = true;
    retire(vehicle);
  };

  const choosePosition = (vehicle, { standoff, bearing: spread, reposition }) => {
    vehicle.reposition = between(reposition);
    for (let tries = 0; tries < 8; tries++) {
      const bearing = Math.atan2(vehicle.position.x - vehicle.foe.position.x, vehicle.position.z - vehicle.foe.position.z) + (Math.random() - 0.5) * spread * (1 + tries * 0.3);
      vehicle.goal.set(Math.sin(bearing), 0, Math.cos(bearing)).multiplyScalar(vehicle.arms.range * standoff).add(vehicle.foe.position);
      if (vehicle.afloat ? isOpenSea(vehicle.goal) : !isWater(vehicle.goal.x, vehicle.goal.z) && !isBlocked(vehicle.position, vehicle.goal, field.obstacles)) return;
    }
    vehicle.goal.copy(vehicle.afloat ? vehicle.position : vehicle.foe.position);
  };

  const patrol = (boat, { standoff, reposition, ends }) => {
    boat.reposition = between(reposition);
    const { along, gap } = boat.way.nearest(boat.foe.position);
    const reach = Math.sqrt(Math.max((boat.arms.range * standoff) ** 2 - gap ** 2, 0)) * between(ends);
    const { x, z } = boat.way.at(MathUtils.clamp(along + (boat.way.nearest(boat.position).along < along ? -reach : reach), 0, boat.way.length));
    boat.goal.set(x, 0, z);
  };

  const legOf = ({ way, position, goal }) => {
    const [from, to] = [position, goal].map(place => way.nearest(place).along);
    return { from, distance: Math.abs(to - from), side: Math.sign(to - from) };
  };

  const waitsAfloat = boat => {
    if (!boat.way) return false;
    const { from, distance, side } = legOf(boat);
    return closures.roomAhead(boat, boat.way, from, side) < Math.min(tactics.boat.lookAhead, distance);
  };

  const buoyOf = boat => {
    const { from, distance, side } = legOf(boat);
    return distance > tactics.boat.lookAhead ? boat.way.at(from + side * tactics.boat.lookAhead) : boat.goal;
  };

  const destination = vehicle => {
    if (vehicle.way) return buoyOf(vehicle);
    const { road: name, foe, arms, goal, position } = vehicle;
    const road = roads[name];
    if (!road || flatDistance(position, foe.position) <= arms.range) return goal;
    const { along, gap } = road.nearest(position);
    const ahead = along + Math.max(tactics.roadAhead - gap * homing, 0);
    return ahead < road.nearest(foe.position).along ? road.at(ahead) : goal;
  };

  const findCourse = (vehicle, course, distance, near, { clearance, lookAhead, margin, fire, detours }) => {
    const { x, z } = vehicle.position;
    const [toX, toZ] = [Math.sin(course) * distance, Math.cos(course) * distance];
    const sight = Math.min(lookAhead, distance);
    const hurdles = [
      ...near.flatMap(roundsOf).map(thing => ({ dx: thing.x - x, dz: thing.z - z, radius: thing.radius })),
      ...list.filter(other => other !== vehicle && !other.afloat && !other.escaped && (!other.alive || !other.arms)).map(({ position, size, alive, deadFor }) => ({ dx: position.x - x, dz: position.z - z, radius: size.z / 2 + (alive || deadFor > wreck.burning ? 0 : fire) })),
    ].map(({ dx, dz, radius }) => ({ dx, dz, ring: Math.min(radius + clearance + margin, Math.hypot(dx, dz), Math.hypot(dx - toX, dz - toZ)) })).filter(({ dx, dz, ring }) => Math.hypot(dx, dz) < sight + ring);
    const isOpen = heading => {
      const [aheadX, aheadZ] = [Math.sin(heading), Math.cos(heading)];
      return sights.map(share => ({ x: x + aheadX * sight * share, z: z + aheadZ * sight * share })).every(ahead => !isWater(ahead.x, ahead.z) && !isCliff(vehicle.position, ahead)) && hurdles.every(({ dx, dz, ring }) => {
        const along = MathUtils.clamp(dx * aheadX + dz * aheadZ, 0, sight);
        return Math.hypot(dx - aheadX * along, dz - aheadZ * along) > ring - 0.1;
      });
    };
    const bias = turn => Math.abs(turn) + Math.abs(angleTo(vehicle, course + turn)) * 0.4;
    return course + (detours.toSorted((a, b) => bias(a) - bias(b)).find(turn => isOpen(course + turn)) ?? 0);
  };

  const drive = (vehicle, course, rules, dt) => {
    const { clearance, sharp, slow, lookAhead, margin } = rules;
    const { radius, sideways } = tactics.steering;
    const { x: fromX, z: fromZ } = vehicle.position;
    const near = field.obstacles.filter(thing => (thing.solid || !thing.alive && !thing.hoist) && flatDistance(thing, vehicle.position) < thing.radius + lookAhead + clearance + margin);
    const turn = angleTo(vehicle, findCourse(vehicle, course, path.length(), near, rules));
    if (Math.abs(turn) > sharp) vehicle.pace = MathUtils.damp(vehicle.pace, vehicle.speed * slow, 3, dt);
    const bend = vehicle.pace * dt / Math.max(radius, vehicle.pace ** 2 / sideways);
    vehicle.heading += MathUtils.clamp(turn, -bend, bend);
    vehicle.position.x += Math.sin(vehicle.heading) * vehicle.pace * dt;
    vehicle.position.z += Math.cos(vehicle.heading) * vehicle.pace * dt;
    for (const obstacle of near) avoid(vehicle, obstacle, clearance, { x: fromX, y: 0, z: fromZ }, vehicle.pace * dt);
    for (const other of list) if (other !== vehicle && other.alive && (other.waits || !other.arms)) skirt(vehicle.position, other.position, other.size.z / 2 + clearance, vehicle.heading, vehicle.pace * dt);
    keepAshore(vehicle.position, fromX, fromZ);
  };

  const cruise = (boat, course, { helm }, dt) => {
    const { x, z } = boat.position;
    if (!boat.waits) turnTo(boat, openCourse(boat, course, list), dt * helm);
    boat.position.x += Math.sin(boat.heading) * boat.pace * dt;
    boat.position.z += Math.cos(boat.heading) * boat.pace * dt;
    drift(boat, list);
    if (isShallow(boat.position)) Object.assign(boat.position, { x, z });
  };

  const hunt = (vehicle, dt) => {
    const rules = vehicle.afloat ? tactics.boat : tactics.technical;
    vehicle.decide -= dt;
    vehicle.reposition -= dt;
    if (vehicle.decide <= 0 || !vehicle.foe?.alive) {
      vehicle.decide = 1;
      vehicle.foe = findFoe(vehicle, units, Infinity);
    }
    if (!vehicle.foe) return;
    const beaten = vehicle.health < vehicle.strength * rules.retreat;
    if (beaten) vehicle.goal.copy(vehicle.base);
    else if (vehicle.reposition <= 0) (vehicle.way ? patrol : choosePosition)(vehicle, rules);
    path.subVectors(destination(vehicle), vehicle.position).setY(0);
    const arrived = path.length() < rules.arrival;
    if (arrived && beaten) {
      retire(vehicle);
      return;
    }
    if (arrived && vehicle.afloat) vehicle.reposition = 0;
    const { position: { x, z }, heading } = vehicle;
    vehicle.waits = vehicle.afloat ? waitsAfloat(vehicle) : waitsAhead(vehicle, shift => ({ x: x + Math.sin(heading) * shift, z: z + Math.cos(heading) * shift }));
    vehicle.pace = MathUtils.damp(vehicle.pace, vehicle.waits ? 0 : arrived ? rules.idle : vehicle.speed, vehicle.waits ? 3 : 1.5, dt);
    (vehicle.afloat ? cruise : drive)(vehicle, Math.atan2(path.x, path.z), rules, dt);
    if (vehicle.position.distanceTo(vehicle.foe.position) < vehicle.arms.range && !isBlocked(vehicle.position, vehicle.foe.position, field.obstacles)) field.fire(vehicle, vehicle.foe, vehicle.arms, dt);
  };

  const alert = vehicle => {
    const { when } = vehicle.squad;
    if (isAwake(vehicle) || !when || !field.isDue(when)) return;
    vehicle.squad.awake = true;
    if (vehicle.alarm) say(vehicle.alarm);
  };

  const blink = (vehicle, dt) => {
    vehicle.blink += dt;
    if (!vehicle.strobe || field.signalsOff && !vehicle.poses || vehicle.blink < vehicle.strobe) return;
    vehicle.blink = 0;
    effects.strobe(vehicle.position, vehicle.lamp ?? vehicle.size.y + 0.6, 0.8);
  };

  const trail = (boat, dt) => {
    boat.smoke -= dt;
    if (boat.smoke > 0 || boat.pace < 2 || !isVisible(boat.position, 12)) return;
    boat.smoke = boat.size.x * 0.8 / boat.pace;
    path.set(Math.sin(boat.heading), 0, Math.cos(boat.heading)).multiplyScalar(-boat.size.z * 0.45).add(boat.position).setY(boat.position.y + boat.draft);
    effects.wake(path, boat.size.x);
  };

  const smoulder = (vehicle, dt) => {
    vehicle.smoke -= dt;
    if (vehicle.smoke > 0 || !isVisible(vehicle.position, 12)) return;
    vehicle.smoke = 0.12;
    effects.burn(path.copy(vehicle.position).setY(vehicle.position.y + (vehicle.lamp ?? 0)));
  };

  const burn = (vehicle, dt) => {
    vehicle.deadFor += dt;
    if (vehicle.deadFor < wreck.burning && !isSunk(vehicle)) smoulder(vehicle, dt);
  };

  const hurt = (vehicle, damage) => {
    if (!vehicle.alive) return false;
    vehicle.health -= damage;
    vehicle.poses = false;
    vehicle.squad.awake ||= Boolean(vehicle.squad.when);
    if (vehicle.health > 0) return false;
    vehicle.alive = false;
    if (vehicle.train) trains.uncouple(vehicle);
    else if (!vehicle.afloat) physics.toss(vehicle, vehicle.size);
    emit('destroyed', { at: vehicle.position });
    return true;
  };

  return {
    list,
    trains,
    hurt,
    blast(origin, charge, feltAt) {
      return all.filter(vehicle => {
        const gap = hullGap(vehicle, origin);
        if (gap >= charge.blast) return false;
        const felt = feltAt(vehicle.position);
        return gap < felt.blast && hurt(vehicle, blastDamage(gap, felt));
      });
    },
    closures,
    singe: (isUnder, damage) => list.filter(vehicle => !vehicle.afloat && !vehicle.escaped && isUnder(vehicle.position) && hurt(vehicle, damage)),
    drowned,
    drown(isUnder) {
      const swept = list.filter(vehicle => vehicle.alive && !vehicle.afloat && !vehicle.escaped && isUnder(vehicle.position));
      for (const vehicle of swept) Object.assign(vehicle, { alive: false, health: 0, deadFor: Infinity });
      return swept;
    },
    crush: isUnder => all.filter(vehicle => !vehicle.escaped && (vehicle.afloat ? pointsOf(vehicle) : [vehicle.position]).some(isUnder) && hurt(vehicle, Infinity)),
    update(dt) {
      closures.update(dt);
      heaps = field.obstacles.filter(({ heap }) => heap);
      for (const vehicle of list) {
        if (field.ice && !vehicle.afloat && tread(vehicle, field, dt)) drowned.push(vehicle);
        if (!vehicle.alive) {
          if (!vehicle.whole) burn(vehicle, dt);
          if (vehicle.afloat) sink(vehicle, dt);
          continue;
        }
        alert(vehicle);
        if (vehicle.convoy) driveConvoy(vehicle, dt);
        else if (vehicle.path && !vehicle.fetching) sail(vehicle, field, dt);
        else if (vehicle.seats) {
          if (isAwake(vehicle)) fetch(vehicle, field, dt);
        }
        else if (vehicle.way && (!vehicle.arms || vehicle.poses)) {
          if (isAwake(vehicle)) steam(vehicle, field, dt);
          if (vehicle.sailed) vehicle.poses = false;
        }
        else if (isAwake(vehicle) && (vehicle.arms || roads[vehicle.road])) (vehicle.arms ? hunt : haul)(vehicle, dt);
        settle(vehicle);
        blink(vehicle, dt);
        if (vehicle.afloat) (vehicle.health < vehicle.strength / 2 ? smoulder : trail)(vehicle, dt);
      }
      trains.update(dt);
      for (const car of trains.cars) (car.alive ? blink : burn)(car, dt);
      if (tracks) tracks.update(list);
    },
    draw() {
      for (const { mesh, members } of fleets) {
        let count = 0;
        for (const vehicle of members) {
          if (isSunk(vehicle) || !isVisible(vehicle.position, vehicle.size.z)) continue;
          mesh.setMatrixAt(count, matrix.compose(vehicle.position, vehicle.quaternion, one));
          mesh.setColorAt(count, vehicle.alive || vehicle.whole ? intact : signal(1 + wreck.glow * Math.exp(-vehicle.deadFor / wreck.cooling), wreck.albedo, color));
          count += 1;
        }
        showInstances(mesh, count);
      }
    },
  };
};
