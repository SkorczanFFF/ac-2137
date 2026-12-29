import { BoxGeometry, Color, CylinderGeometry, IcosahedronGeometry, MathUtils, Matrix4, Quaternion, Vector3 } from 'three';
import { shove, speedAt } from '../combat/blast.js';
import { blasts, falls, materials, rubble as rules } from '../config/destruction.js';
import { ice as frost } from '../config/ice.js';
import { quality } from '../core/profile.js';
import { heat, sensorMaterial, signal } from '../render/thermal.js';
import { createColored, isVisible, showInstances } from '../render/visibility.js';
import { between } from '../units/targets.js';
import { blacken, breakModel, materialOf } from './debris.js';
import { createGravel } from './gravel.js';
import { hullOf, isNear, outOfHull } from './hull.js';
import { heightAt, isHeaped, isSinking, levelAt } from './terrain.js';

const up = new Vector3(0, 1, 0);
const east = new Vector3(1, 0, 0);
const one = new Vector3(1, 1, 1);
const local = new Vector3();
const away = new Vector3();
const tilt = new Quaternion();
const matrix = new Matrix4();
const color = new Color();
const jitter = amount => (Math.random() - 0.5) * amount;
const part = share => share * between(rules.broken);
const chargeOf = push => ({ push, blast: push * rules.reach });
const lie = (quaternion, sway = 0) => quaternion.setFromAxisAngle(up, Math.random() * 6).multiply(tilt.setFromAxisAngle(east, (sway && jitter(sway)) - Math.PI / 2));
const skew = ({ quaternion }) => quaternion.multiply(tilt.setFromAxisAngle(away.randomDirection(), rules.askew * Math.random()));

const bend = (geometry, depth, profile) => {
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i++) position.setZ(i, position.getZ(i) * depth + profile(position.getX(i)));
  return geometry;
};
const arc = parts => bend(new BoxGeometry(1, 1, 1, parts), 0.3, x => 0.35 - 2.8 * x * x);
const rough = geometry => {
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const length = 0.85 + 0.3 * Math.sin(x * 23 + y * 41 + z * 67);
    position.setXYZ(i, x * length, y * length, z * length);
  }
  return geometry;
};
const lid = bend(new CylinderGeometry(0.06, 0.5, 1, 10).rotateX(Math.PI / 2), 0.5, x => Math.abs(x) - 0.25);

const forms = {
  block: { drawn: new BoxGeometry() },
  sheet: { drawn: bend(new BoxGeometry(1, 1, 1, 4), 0.3, x => Math.round(x * 4) % 2 ? 0.35 : -0.35) },
  curve: { drawn: arc(4), solid: arc(2), hollow: true },
  lid: { drawn: lid, solid: lid, hollow: true },
  lump: { drawn: rough(new IcosahedronGeometry(0.55, 0)), isBall: true },
};

const pick = shares => {
  let left = Math.random() * Object.values(shares).reduce((sum, share) => sum + share, 0);
  return Object.keys(shares).find(name => (left -= shares[name]) < 0);
};

const shapeOf = ({ kind, size: [width, height, bulge], material }) => {
  const { pieces, thickness } = materials[material];
  if (kind === 'lid') return { form: 'lid', extent: [width, height, bulge] };
  if (kind === 'bar') return { form: 'block', extent: [part(width), height, bulge] };
  const { form, bends, size: [across, along, thick] } = rules.pieces[kind === 'lump' ? 'lump' : pick(pieces)];
  const isCurved = bends && bulge > thickness / 2;
  const [long, wide] = [width * across, height * along].map(length => part(Math.min(length, rules.largest)));
  return { form: isCurved ? 'curve' : form, extent: [long, wide, isCurved ? Math.max(bulge / 0.7, thickness) : thickness * thick * between(rules.thicker)] };
};

export const createRubble = (scene, physics, { ground, contrast }) => {
  const chunks = [];
  const gravel = createGravel(scene);
  const plans = new Map();
  const meshes = Object.fromEntries(Object.entries(forms).map(([form, { drawn }]) => [form, createColored(scene, drawn, sensorMaterial({ flatShading: true }), quality.chunks)]));

  const piecesOf = ({ model, box }) => {
    if (!plans.has(model)) plans.set(model, breakModel(model, box, quality.chunks / rules.share));
    return plans.get(model);
  };

  const warmthOf = ({ cold }) => ground + (cold ? 0 : contrast) * between(rules.warmth);
  const gritOf = building => signal(heat(warmthOf(building)), blacken(materials[materialOf(building.model)].albedo, building.burnt), color);

  const add = (building, material, { form, extent }, position, quaternion) => {
    const { density, thickness } = materials[material];
    const size = new Vector3(...extent);
    const least = Math.min(...extent);
    position.y = Math.max(position.y, heightAt(position.x, position.z) + least / 2);
    if (chunks.length === quality.chunks) physics.forget(chunks.shift());
    const chunk = { building, burnt: building.burnt, material, form, position, quaternion, size, load: density * (forms[form].hollow ? thickness : least), celsius: warmthOf(building), glow: (building.cold ? 0 : rules.glow) * Math.random() ** 3, age: 0 };
    chunks.push(chunk);
    return chunk;
  };

  const release = (chunk, velocity, apart) => {
    const { density, friction, bounce } = materials[chunk.material];
    const { solid, isBall } = forms[chunk.form];
    return physics.launch(chunk, { velocity, apart, density, friction, bounce, isBall, points: solid?.attributes.position });
  };

  const drop = (chunk, velocity, apart) => {
    if (release(chunk, velocity, apart)) return;
    const { position, quaternion, size } = chunk;
    lie(quaternion);
    position.y = heightAt(position.x, position.z) + size.z / 2;
  };

  const loosen = (at, charge, feltAt) => {
    const isMoved = (gap, felt, { load }) => speedAt(gap, felt, load) > blasts.still;
    const reached = chunks.flatMap(chunk => {
      const gap = chunk.position.distanceTo(at);
      return !chunk.sunk && !physics.moves(chunk) && isMoved(gap, charge, chunk) && isMoved(gap, feltAt(chunk.position), chunk) ? [{ chunk, gap }] : [];
    });
    for (const { chunk } of reached.sort((a, b) => a.gap - b.gap)) if (!release(chunk, away.setScalar(0))) return;
  };

  const uprightOf = ({ x, z, turn, level }) => new Matrix4().compose(local.set(x, level, z), tilt.setFromAxisAngle(up, turn), one);

  const put = (building, piece, shape, from, at) => add(building, piece.material, shape, at.applyMatrix4(from), new Quaternion().setFromRotationMatrix(from).multiply(piece.turn));

  const isStump = ({ isLow, material }) => isLow && Math.random() < materials[material].standing;

  const leave = (building, piece, shape, upright) => {
    shape.extent[1] = Math.min(between(rules.standing), piece.tall);
    put(building, piece, shape, upright, piece.at.clone().add(local.set(0, (shape.extent[1] - piece.size[1]) / 2, 0).applyQuaternion(piece.turn)));
  };

  return {
    prepare: piecesOf,
    pour(building, { min, max }, floor, moundAt) {
      const { spread } = rules;
      const middle = min.clone().add(max).divideScalar(2);
      const upright = uprightOf(building);
      const rest = piecesOf(building)
        .filter(({ at }) => at.x > min.x - 1 && at.x < max.x + 1 && at.z > min.z - 1 && at.z < max.z + 1 && at.y > floor)
        .sort((a, b) => a.at.y - b.at.y);
      const wallNear = ({ x, z }) => {
        const [across, along] = [max.x - middle.x - Math.abs(x - middle.x), max.z - middle.z - Math.abs(z - middle.z)];
        return { gap: Math.min(across, along), way: across < along ? new Vector3(Math.sign(x - middle.x), 0, 0) : new Vector3(0, 0, Math.sign(z - middle.z)) };
      };
      const crumble = piece => {
        const shape = shapeOf(piece);
        if (!floor && isStump(piece)) return leave(building, piece, shape, upright);
        shape.extent[0] *= between(spread.crushed);
        shape.extent[1] *= between(spread.crushed);
        const { x, z } = piece.at;
        const { gap, way } = wallNear(piece.at);
        if (gap > 1) {
          lie(put(building, piece, shape, upright, new Vector3(x, moundAt(x, z), z)).quaternion, 1);
          return;
        }
        const chunk = put(building, piece, shape, upright, new Vector3(x, floor + 0.6, z).addScaledVector(way, 0.5));
        skew(chunk);
        way.transformDirection(upright).multiplyScalar(between(spread.speed));
        drop(chunk, way.add(local.set(jitter(1.5), Math.random() * spread.up, jitter(1.5))));
      };
      const strew = () => {
        const at = new Vector3(MathUtils.lerp(min.x, max.x, Math.random()), 0, MathUtils.lerp(min.z, max.z, Math.random()));
        const length = MathUtils.lerp(...spread.grit, Math.random() ** 2);
        const look = gritOf(building);
        if (Math.random() < spread.inside) {
          const to = at.setY(moundAt(at.x, at.z)).applyMatrix4(upright);
          return gravel.throw(to.clone().setY(to.y + 1), to, length, look);
        }
        const { gap, way } = wallNear(at);
        const from = at.addScaledVector(way, gap + 0.3).setY(floor + 0.5).applyMatrix4(upright);
        const to = from.clone().addScaledVector(way.transformDirection(upright), spread.over * Math.random() ** 1.5);
        gravel.throw(from, to.setY(heightAt(to.x, to.z) + length * 0.1), length, look);
      };
      let strewn = 0;
      return share => {
        while (rest.length && rest[0].at.y - floor <= share * (max.y - floor)) crumble(rest.shift());
        for (; strewn < quality.grit * share; strewn++) strew();
      };
    },
    collapse(building, origin, push, { pose, squash = building.walls, swing, apart } = {}) {
      const upright = uprightOf(building);
      for (const piece of piecesOf(building)) {
        const shape = shapeOf(piece);
        const at = piece.at.clone();
        if (isStump(piece)) {
          leave(building, piece, shape, upright);
          continue;
        }
        const chunk = put(building, piece, shape, pose ?? upright, at.setY(at.y * squash));
        skew(chunk);
        shove(origin, chunk.position, chargeOf(push), chunk.load, away);
        if (swing) swing(chunk.position, local);
        else local.set(0, -2 * piece.at.y * (1 - squash) / rules.fall, 0);
        drop(chunk, away.add(local), apart);
      }
    },
    spill(building, { min, max }, origin, push, times = 1) {
      const material = materialOf(building.model);
      const upright = uprightOf(building);
      for (let i = 0; i < quality.spill * times; i++) {
        const at = new Vector3(...[min.x, min.y, min.z].map((from, axis) => MathUtils.lerp(from, max.getComponent(axis), Math.random()))).applyMatrix4(upright);
        const chunk = add(building, material, shapeOf({ kind: 'plate', size: [...rules.crumb, 0], material }), at, new Quaternion().random());
        drop(chunk, shove(origin, at, chargeOf(push), chunk.load, away).add(local.set(jitter(3), 0, jitter(3))));
      }
    },
    // What slides off a fallen building into the water. It lies still, so the way people take over it can be seen.
    strew(building, pile) {
      const { count, reach, piece, tilt: lean } = falls.skirt;
      const material = materialOf(building.model);
      const { hull } = pile;
      for (let i = 0; i < quality.spill * count; i++) {
        const [across, along] = [hull.x, hull.z].map(edge => jitter(edge * 2));
        const beyond = Math.random() * reach;
        const isEnd = Math.random() * (hull.x + hull.z) < hull.x;
        const { x, z } = outOfHull(pile, isEnd ? [across, Math.sign(along) * (hull.z + beyond)] : [Math.sign(across) * (hull.x + beyond), along]);
        if (!isHeaped(x, z) || levelAt(x, z) < pile.top - falls.lying) continue;
        const flat = lie(new Quaternion(), lean * 2);
        const chunk = add(building, material, shapeOf({ kind: 'plate', size: [...piece, 0], material }), new Vector3(x, 0, z), flat);
        chunk.position.y -= chunk.size.z;
      }
    },
    scorch(building, share) {
      const outline = { ...building, ...hullOf(building.box) };
      for (const chunk of chunks) if (chunk.building === building && isNear(outline, chunk.position, 1)) chunk.burnt = Math.min((chunk.burnt ?? 0) + share, 1);
    },
    // Small pieces that jump out from under a body that hits the ground.
    splash(building, from, way) {
      const { grit } = rules.spread;
      const { reach, flies } = falls.slam;
      const length = MathUtils.lerp(...grit, Math.random() ** 2);
      const to = from.clone().addScaledVector(way, reach * Math.random() ** 1.5).add(local.set(jitter(reach / 3), 0, jitter(reach / 3)));
      gravel.throw(from, to.setY(heightAt(to.x, to.z) + length * 0.1), length, gritOf(building), between(flies));
    },
    blast(at, charge, feltAt) {
      loosen(at, charge, feltAt);
      physics.blast(at, charge, feltAt);
    },
    update(dt) {
      gravel.update(dt);
      for (const chunk of chunks.slice(0, Math.max(chunks.length - quality.chunks * rules.worn, 0))) {
        if (!chunk.sunk) physics.forget(chunk);
        chunk.sunk = (chunk.sunk ?? 0) + rules.sinks * dt;
        chunk.position.y -= rules.sinks * dt;
        if (chunk.sunk > Math.max(...chunk.size.toArray())) chunks.splice(chunks.indexOf(chunk), 1);
      }
      for (const chunk of chunks) {
        chunk.age += dt;
        if (!chunk.sunk && !physics.moves(chunk) && isSinking(chunk.position)) chunk.position.y -= frost.sinking.speed * dt;
      }
    },
    draw() {
      const counts = Object.fromEntries(Object.keys(forms).map(form => [form, 0]));
      for (const { form, material, position, quaternion, size, celsius, glow, age, burnt } of chunks) {
        if (!isVisible(position, 8)) continue;
        meshes[form].setMatrixAt(counts[form], matrix.compose(position, quaternion, size));
        meshes[form].setColorAt(counts[form], signal(heat(celsius + glow * Math.exp(-age / rules.cooling)), blacken(materials[material].albedo, burnt), color));
        counts[form] += 1;
      }
      for (const [form, mesh] of Object.entries(meshes)) showInstances(mesh, counts[form]);
    },
  };
};
