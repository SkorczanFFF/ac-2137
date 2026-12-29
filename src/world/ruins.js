import { Box3, BoxGeometry, BufferGeometry, Color, CylinderGeometry, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, MathUtils, Matrix4, MeshDepthMaterial, Quaternion, Triangle, Vector3 } from 'three';
import { models } from '../config/assets.js';
import { falls, frames, heavyBlast, loads, rooms as rules, rubble as debris } from '../config/destruction.js';
import { emit } from '../core/events.js';
import { groupBy } from '../core/group.js';
import { quality } from '../core/profile.js';
import { createHoles, pierce } from '../render/holes.js';
import { heat, sensorMaterial, signal } from '../render/thermal.js';
import { addLod, isVisible, moveInstance, showInstances } from '../render/visibility.js';
import { createFall, isLeaning, moveFall, samplePoints } from './falls.js';
import { assess, measureStrengths } from './loads.js';
import { bare, cap, lay, pile } from './masonry.js';
import { createPlan } from './plans.js';
import { chooseScars } from './scars.js';
import { footing, surfaceAt } from './terrain.js';

const between = ([low, high]) => MathUtils.lerp(low, high, Math.random());

const hidden = new Matrix4().makeScale(0, 0, 0);
const up = new Vector3(0, 1, 0);
const one = new Vector3(1, 1, 1);
const stride = 0.25;
const probes = Array.from({ length: 210 }, (_, k) => {
  const line = Math.floor((Math.sqrt(8 * k + 1) - 1) / 2);
  const across = k - line * (line + 1) / 2;
  return [19 - line, across, line - across].map(share => (share + 0.3) / 19.9);
});
const visible = { under: 0.2, other: 0.08 };
const around = rules.soot.map(offset => offset.slice(0, 3));
const nowhere = -10000;
const facings = [[0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]].map(facing => new Vector3(...facing));
const spot = new Vector3();
const matrix = new Matrix4();
const carrier = new Matrix4();
const color = new Color();
const tilt = new Quaternion();

const hollow = ({ index, attributes: { position } }, plan) => {
  if (!plan.spaces.length) return index;
  const face = new Triangle();
  const normal = new Vector3();
  return Array.from({ length: index.count / 3 }, (_, i) => [0, 1, 2].map(k => index.getX(i * 3 + k))).filter(corners => {
    face.setFromAttributeAndIndices(position, ...corners).getNormal(normal);
    let spare = probes.length * (normal.y < -0.5 ? visible.under : visible.other);
    return probes.some(([a, b, c]) => !plan.isInside(spot.copy(face.a).multiplyScalar(a).addScaledVector(face.b, b).addScaledVector(face.c, c), normal) && --spare < 0);
  }).flat();
};

const createShell = (scene, { near, far, detail, material }, plan, holes, most) => {
  const [parts, spans] = [0, 1].map(() => new InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(DynamicDrawUsage));
  const [close, distant] = [near, far].map(source => {
    const { attributes, boundingSphere } = source;
    const geometry = Object.assign(new BufferGeometry().setIndex(hollow(source, plan)), { boundingSphere });
    for (const [name, values] of Object.entries({ ...attributes, part: parts, span: spans })) geometry.setAttribute(name, values);
    return geometry;
  });
  const mesh = new InstancedMesh(distant, pierce(material, holes, plan), most);
  if (quality.shadows) mesh.customDepthMaterial = pierce(new MeshDepthMaterial(), holes, plan);
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);
  addLod(mesh, close, distant, detail);
  let count = 0;
  return {
    clear() { count = 0; },
    add({ first: start, base }, placement, floor, { first, last }, from, to) {
      if (count === most) return;
      mesh.setMatrixAt(count, placement);
      parts.setXYZW(count, start, floor, from, to);
      spans.setXYZW(count, first, last, base.elements[12], base.elements[14]);
      count += 1;
    },
    show() {
      showInstances(mesh, count);
      parts.needsUpdate = spans.needsUpdate = true;
    },
  };
};

export const createRuins = (scene, library, list, { rubble, effects, climate: { ground, contrast }, isSteady, events }) => {
  const kinds = groupBy(list.filter(({ frame }) => frame), ({ model }) => model);
  const plans = new Map([...kinds].map(([model, [{ frame }]]) => {
    const plan = createPlan(library[model].near, models[model]);
    return [model, { ...plan, strengths: measureStrengths(plan, frame) }];
  }));
  const holes = createHoles([...kinds].reduce((sum, [model, group]) => sum + group.length * plans.get(model).rooms.length, 0));
  const shells = new Map([...kinds].map(([model, group]) => [model, createShell(scene, library[model], plans.get(model), holes, group.length * plans.get(model).parts.length * rules.parts)]));
  const [blocks, drums] = [new BoxGeometry(1, 1, 1), new CylinderGeometry(0.5, 0.5, 1, 10)].map(geometry => {
    const mesh = new InstancedMesh(geometry, sensorMaterial(), quality.blocks);
    mesh.setColorAt(0, color);
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  });
  const ruins = [];
  let used = 0;
  let time = 0;

  const enter = building => {
    if (building.ruin) return building.ruin;
    const { x, z, turn, model, health, frame, settled } = building;
    const plan = plans.get(model);
    const { length } = plan.rooms;
    building.ruin = {
      building, plan, strengths: plan.strengths, first: used, base: new Matrix4().compose(spot.set(x, footing(x, z, settled), z), tilt.setFromAxisAngle(up, turn), one),
      health: Float32Array.from(plan.rooms, ({ isCore }) => health * (isSteady ? 1 : between(rules.luck)) * (isCore ? frames[frame].core : 1)), gone: new Uint8Array(length), crushed: new Uint8Array(length), dark: new Uint8Array(length), soot: new Float32Array(length), born: new Float32Array(length).fill(-Infinity),
      bodies: plan.parts.map(part => ({ part, storeys: part.storeys, fall: null, heap: [] })), marks: [], slabs: [], burning: [], lying: [], blocks: null, told: 1, tired: 0, look: 0, guilty: false, isOpen: false,
    };
    used += length;
    ruins.push(building.ruin);
    return building.ruin;
  };

  const paint = ruin => {
    const { plan, bodies, gone, dark, soot, first } = ruin;
    plan.rooms.forEach(({ storey, part }, i) => {
      if (storey < bodies[part].storeys) holes.image.data.set([gone[i] ? 255 : dark[i] * 128, Math.min(soot[i], 1) * 255], (first + i) * 2);
    });
    holes.needsUpdate = true;
    ruin.blocks = null;
  };

  const toWorld = ({ base }, point) => point.applyMatrix4(base);

  const lose = (ruin, i) => {
    const { building, plan, gone } = ruin;
    if (!ruin.isOpen) moveInstance(building, hidden);
    ruin.isOpen = true;
    gone[i] = 1;
    building.left = plan.rooms.reduce((sum, { weight }, j) => sum + (gone[j] ? 0 : weight), 0) / plan.weight;
  };

  const tell = ruin => {
    const share = ruin.told && 1 - ruin.building.left / ruin.told;
    ruin.told = ruin.building.left;
    return share;
  };

  const mark = (ruin, at, damage) => {
    const { plan, gone, marks } = ruin;
    const own = plan.roomAt(at);
    if (own < 0 || gone[own]) return;
    const facing = facings.find(direction => {
      const room = plan.roomAt(spot.copy(at).addScaledVector(direction, stride * 2));
      return room < 0 || gone[room];
    });
    if (!facing) return;
    const size = Math.sqrt(damage) * rules.marks.size * (0.7 + Math.random() * 0.6);
    const turn = tilt.setFromUnitVectors(up, facing).multiply(new Quaternion().setFromAxisAngle(up, Math.random() * 3));
    const extent = new Vector3(size, 0.1 + stride * 2, size * (0.6 + Math.random() * 0.4));
    const { storey, part } = plan.rooms[own];
    marks.push({ room: own, storey, part, matrix: new Matrix4().compose(at, turn, extent), born: time, warmth: 0, glow: rules.marks.glow, albedo: rules.marks.albedo });
    if (marks.length > quality.marks) marks.shift();
  };

  const crumble = (ruin, box, origin = toWorld(ruin, box.getCenter(new Vector3())), push = 1) => {
    rubble.spill(ruin.building, box, origin, push);
    effects.dust(toWorld(ruin, box.getCenter(new Vector3())), rules.dust);
  };

  const open = (ruin, i) => {
    const { plan, soot } = ruin;
    const room = plan.rooms[i];
    lose(ruin, i);
    ruin.marks = ruin.marks.filter(({ room: own }) => own !== i);
    for (const [x, y, z, share] of rules.soot) {
      const j = plan.beside(room, x, y, z);
      if (j >= 0) soot[j] += share;
    }
    for (const [x, y, z] of around) {
      const j = plan.beside(room, x, y, z);
      if (j < 0 || ruin.gone[j] || plan.rooms[j].weight || plan.rooms[j].isAttic) continue;
      const isHeld = y < 1 && around.some(([dx, dy, dz]) => {
        const k = dy < 1 ? plan.beside(plan.rooms[j], dx, dy, dz) : -1;
        return k >= 0 && plan.rooms[k].weight && !ruin.gone[k];
      });
      if (!isHeld) open(ruin, j);
    }
    for (const j of room.together) if (!ruin.gone[j]) open(ruin, j);
  };

  const fell = (ruin, i) => {
    const { rooms } = ruin.plan;
    const fallen = rooms[i].together.filter(j => !ruin.gone[j] && rooms[j].weight);
    open(ruin, i);
    return fallen;
  };

  const burst = (ruin, i, origin, push) => {
    const fallen = fell(ruin, i);
    if (!fallen.length) return;
    for (const j of fallen) {
      ruin.born[j] = time;
      crumble(ruin, ruin.plan.rooms[j].box, origin, push);
    }
    ruin.burning.push(fallen[0]);
    if (ruin.burning.length > rules.fires) ruin.burning.shift();
  };

  const crush = (ruin, i) => {
    ruin.crushed[i] = 1;
    if (ruin.gone[i]) return;
    for (const j of fell(ruin, i)) crumble(ruin, ruin.plan.rooms[j].box);
  };

  const settle = (ruin, body) => {
    let verdict = assess(ruin, body);
    while (verdict && !verdict.falls) {
      for (const i of verdict.crushed) crush(ruin, i);
      verdict = assess(ruin, body);
    }
    if (!verdict) return;
    const { rise } = ruin.plan;
    const { part, storeys } = body;
    const upright = { ...part, rise, storeys, top: storeys < part.storeys ? storeys * rise : part.top };
    body.fall = { ...createFall(upright, verdict), failing: verdict.storey, weak: verdict.crushed.toSorted(() => Math.random() - 0.5), crack: 0, sweep: 0 };
    if (!body.fall.warning) release(ruin, body);
  };

  const settleAll = ruin => ruin.bodies.forEach(body => { if (!body.fall) settle(ruin, body); });

  const release = (ruin, body) => {
    const { plan, building } = ruin;
    const { fall, part } = body;
    const isAbove = room => room.part === part.index && room.storey >= fall.from;
    for (const i of fall.weak) crush(ruin, i);
    paint(ruin);
    fall.blocks = [...lay(ruin).filter(isAbove), ...fall.pieces.flatMap(({ from }) => cap(plan, part, from, { ...bare, born: time }))];
    plan.rooms.forEach((room, i) => { if (isAbove(room)) lose(ruin, i); });
    fall.isFree = true;
    body.storeys = fall.from;
    body.heap = [];
    ruin.marks = ruin.marks.filter(({ room }) => !isAbove(plan.rooms[room]));
    const hearths = plan.rooms.flatMap((room, i) => isAbove(room) && room.storey === fall.from && room.weight ? [i] : []);
    ruin.burning = [...ruin.burning.filter(i => !isAbove(plan.rooms[i])), ...hearths].slice(-rules.fires);
    if (fall.isHigh) emit('collapsed', { at: toWorld(ruin, part.middle.clone()) });
  };

  const lookOfHeap = () => ({ born: time, warmth: rules.inside.warmth * Math.random(), glow: rules.inside.glow * Math.random() ** 2, albedo: debris.albedo });

  const land = (ruin, { part, fall, heap }, piece) => {
    const { building, plan, first, slabs, bodies } = ruin;
    const { floor, height, isHigh, toward } = fall;
    if (toward) {
      plan.rooms.forEach((room, i) => { if (room.part === part.index && room.storey >= piece.from && room.storey < piece.to && Math.random() < falls.breaks) holes.image.data[(first + i) * 2] = 255; });
      holes.needsUpdate = true;
      slabs.push(...pile(piece.landed.box, quality.heap * 2, 1.6, lookOfHeap));
      rubble.spill(building, piece.landed.box, toWorld(ruin, piece.landed.box.getCenter(new Vector3())), falls.push, falls.spray);
    } else {
      const { min, max, middle } = part;
      const box = piece.landed.box = new Box3(min.clone().setY(floor), max.clone().setY(floor + height * rules.heap)).expandByVector(new Vector3(min.x - max.x, 0, min.z - max.z).multiplyScalar(0.1));
      const center = toWorld(ruin, spot.copy(middle).setY(floor)).clone();
      const bottom = Math.min(...plan.rooms.filter(room => room.part === part.index && room.storey === fall.from).map(({ foot }) => plan.rooms[foot].box.min.y));
      heap.push(...pile(box.clone().translate(spot.set(0, bottom - floor, 0)), quality.heap, 1, lookOfHeap));
      rubble.collapse(building, center, falls.push, floor, { within: new Box3(min.clone().setY(floor), max.clone().setY(floor + height)).expandByScalar(stride) });
    }
    ruin.blocks = null;
    const standing = Math.max(...bodies.map(({ storeys }) => storeys)) / plan.storeys;
    events.land({ building, box: piece.landed.box, share: tell(ruin), isHigh, isLong: Boolean(toward), standing, guilty: ruin.guilty });
  };

  const warn = (ruin, { fall, part }, dt) => {
    fall.crack -= dt;
    if (fall.crack > 0) return;
    fall.crack = between(falls.cracks);
    const next = fall.weak.shift();
    if (next !== undefined) {
      crush(ruin, next);
      paint(ruin);
    }
    const rooms = ruin.plan.rooms.filter(room => room.part === part.index && room.weight && room.storey >= fall.failing && room.storey <= fall.failing + 1);
    crumble(ruin, rooms[Math.floor(Math.random() * rooms.length)].box);
    emit('cracked', { at: toWorld(ruin, part.middle.clone().setY(fall.floor)) });
  };

  const drop = (ruin, body, dt) => {
    const { base, guilty, building } = ruin;
    const { fall, part } = body;
    const height = base.elements[13];
    const landed = moveFall(fall, dt, point => {
      const { x, z } = toWorld(ruin, spot.copy(point));
      return surfaceAt(x, z, falls.shoal) - height;
    });
    if (isLeaning(fall)) {
      warn(ruin, body, dt);
      return;
    }
    if (!fall.isFree) release(ruin, body);
    fall.sweep -= dt;
    if (fall.toward && fall.sweep < 0) {
      fall.sweep = falls.sweep;
      events.sweep({ building, part, points: samplePoints(fall).map(point => toWorld(ruin, point)), reach: fall.height * 1.5, guilty });
    }
    landed.forEach(piece => land(ruin, body, piece));
    if (fall.pieces.some(({ landed: rest }) => !rest || rest.age < 1)) return;
    if (fall.toward) ruin.lying.push(...fall.pieces.map(piece => ({ ...piece, part })));
    body.fall = null;
  };

  const tire = (ruin, dt) => {
    ruin.look -= dt;
    if (ruin.look > 0) return;
    ruin.look = 1;
    if (!(ruin.building.fire > 0) || ruin.tired >= 1) return;
    ruin.tired = Math.min(ruin.tired + 1 / loads.fire.time, 1);
    settleAll(ruin);
    paint(ruin);
  };

  const scar = building => {
    const ruin = enter(building);
    const { broken, worn } = chooseScars(ruin, building);
    for (const i of broken) open(ruin, i);
    for (const i of worn) {
      ruin.health[i] *= rules.scars.health;
      ruin.soot[i] += rules.scars.soot;
    }
    ruin.told = building.left;
    paint(ruin);
  };

  const smash = (ruin, i) => {
    crush(ruin, i);
    settleAll(ruin);
    paint(ruin);
    return tell(ruin);
  };

  const placeIn = ({ base }, fall, { storey }) => carrier.multiplyMatrices(base, fall.pieces.findLast(({ from }) => storey >= from).matrix);

  list.filter(({ frame, scars }) => frame && scars).forEach(scar);

  return {
    isStill: () => ruins.every(({ bodies }) => bodies.every(({ fall }) => !fall)),
    meet({ model, box, ruin }, { origin, direction }, entry) {
      const plan = plans.get(model);
      const start = entry.distanceTo(origin) + 0.01;
      for (let distance = start; ; distance += stride) {
        spot.copy(origin).addScaledVector(direction, distance);
        if (!box.containsPoint(spot)) return Infinity;
        const room = plan.roomAt(spot);
        if (room >= 0 && !ruin?.gone[room]) return distance;
      }
    },
    bore(building, at) {
      const plan = plans.get(building.model);
      const ruin = enter(building);
      const pointAt = y => toWorld(ruin, at.clone().setY(y));
      const passed = [];
      for (let i = plan.roomHit(at); i >= 0; i = plan.beside(plan.rooms[i], 0, -1, 0)) if (plan.rooms[i].weight && !ruin.gone[i]) passed.push(i);
      if (!passed.length) return pointAt(at.y);
      const lowest = passed.pop();
      const floors = passed.filter(i => plan.rooms[i].foot === i).map(i => plan.rooms[i].box.min.y);
      for (const y of [at.y, ...floors]) effects.dust(pointAt(y), rules.dust);
      mark(ruin, at, rules.bore);
      ruin.blocks = null;
      emit('cracked', { at: pointAt(at.y) });
      return toWorld(ruin, plan.rooms[lowest].box.getCenter(new Vector3()));
    },
    strike(building, at, origin, { blast, damage, push, reach = rules.reach }, guilty) {
      const plan = plans.get(building.model);
      const struck = plan.roomHit(at);
      const isRoof = Boolean(building.roof) && struck >= 0 && plan.isRoof(at);
      const far = blast * (struck < 0 ? rules.reach : reach);
      const armor = isRoof ? building.roof : rules.armor;
      const near = plan.rooms.flatMap(({ box }, i) => {
        const gap = i === struck ? 0 : box.distanceToPoint(at);
        return gap < blast * rules.panes && !building.ruin?.gone[i] ? [{ i, gap }] : [];
      });
      if (!near.length) return 0;
      const ruin = enter(building);
      const { dark, soot, health } = ruin;
      ruin.guilty ||= guilty;
      near.sort((a, b) => a.gap - b.gap);
      const [{ i: closest, gap: miss }] = near;
      if (miss && blast > heavyBlast) effects.dust(toWorld(ruin, plan.rooms[closest].box.clampPoint(at, new Vector3())), rules.dust);
      const isCracked = ({ i, gap }) => gap < rules.cracked && health[plan.rooms[i].together[0]] < building.health * rules.direct;
      const hit = struck < 0 || isRoof || damage < armor ? -1 : near.find(isCracked)?.i ?? struck;
      const least = building.health * rules.direct * Math.min(damage / rules.full, 1);
      const done = new Set();
      for (const { i, gap } of near) {
        const [whole] = plan.rooms[i].together;
        dark[i] = 1;
        const blow = Math.max(damage * (1 - gap / far) - armor, 0);
        const force = i === hit ? Math.max(blow, least) : blow;
        soot[i] += (force * 0.4 + damage * (1 - gap / (blast * rules.panes)) * rules.scorch) / building.health;
        if (done.has(whole)) continue;
        done.add(whole);
        health[whole] -= force;
        if (health[whole] <= 0) burst(ruin, i, origin, push);
      }
      mark(ruin, at, damage);
      const opened = tell(ruin);
      if (opened) settleAll(ruin);
      paint(ruin);
      return ruin.bodies.some(({ fall }) => fall?.isFree) ? opened : 1 - (1 - opened) * (1 - tell(ruin));
    },
    smash(building, points, guilty, falling) {
      const plan = plans.get(building.model);
      return points.reduce((share, point) => {
        const i = plan.roomAt(point);
        if (i < 0 || building.ruin?.gone[i] || plan.rooms[i].part === falling?.index) return share;
        const ruin = enter(building);
        ruin.guilty ||= guilty;
        return 1 - (1 - share) * (1 - smash(ruin, i));
      }, 0);
    },
    hearth: ({ ruin }, target) => {
      const { rooms } = ruin.plan;
      const { box, foot } = rooms[ruin.burning[Math.floor(Math.random() * ruin.burning.length)]];
      return toWorld(ruin, box.getCenter(target).setY(rooms[foot].box.min.y));
    },
    update(dt) {
      time += dt;
      for (const ruin of ruins) {
        const { bodies, building } = ruin;
        bodies.forEach(body => { if (body.fall) drop(ruin, body, dt); });
        building.leaning = bodies.some(({ fall }) => fall && isLeaning(fall));
        tire(ruin, dt);
      }
    },
    draw() {
      shells.forEach(shell => shell.clear());
      let [count, rounds] = [0, 0];
      const put = (base, { matrix: own, born, warmth, glow, albedo, round, isThing }) => {
        if (count + rounds >= quality.blocks * (isThing ? rules.inside.share : 1)) return;
        const mesh = round ? drums : blocks;
        const at = round ? rounds++ : count++;
        mesh.setMatrixAt(at, matrix.multiplyMatrices(base, own));
        mesh.setColorAt(at, signal(heat(ground + contrast * warmth + glow * Math.exp((born - time) / debris.cooling)), albedo, color));
      };
      for (const ruin of ruins.toReversed()) {
        const { building, plan, base, bodies, lying, isOpen } = ruin;
        const isWide = lying.length || bodies.some(({ fall }) => fall);
        if (!isVisible(spot.set(building.x, base.elements[13] + plan.top / 2, building.z), plan.reach * (isWide ? 2.5 : 1))) continue;
        const shell = shells.get(building.model);
        for (const { part, storeys, fall } of bodies) {
          const upright = fall?.from ?? storeys;
          if (isOpen && upright) shell.add(ruin, base, nowhere, part, 0, upright);
          const floor = fall && !fall.toward ? base.elements[13] + fall.floor : nowhere;
          for (const { from, to, matrix: own } of fall?.pieces ?? []) shell.add(ruin, matrix.multiplyMatrices(base, own), floor, part, from, to);
          if (fall?.isFree) for (const block of fall.blocks) put(placeIn(ruin, fall, block), block);
        }
        for (const { from, to, part, matrix: own } of lying) shell.add(ruin, matrix.multiplyMatrices(base, own), nowhere, part, from, to);
        ruin.blocks ??= [...(isOpen ? lay(ruin) : []), ...ruin.marks, ...ruin.slabs, ...bodies.flatMap(({ heap }) => heap)];
        for (const block of ruin.blocks) {
          const fall = bodies[block.part]?.fall;
          put(fall && !fall.isFree && block.storey >= fall.from ? placeIn(ruin, fall, block) : base, block);
        }
      }
      shells.forEach(shell => shell.show());
      showInstances(blocks, count);
      showInstances(drums, rounds);
    },
  };
};
