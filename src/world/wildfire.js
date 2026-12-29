import { DataTexture, DataUtils, HalfFloatType, LinearFilter, MathUtils, RedFormat, Vector3 } from 'three';
import { crops } from '../config/ground.js';
import { people as kinds } from '../config/people.js';
import { lights } from '../config/scene.js';
import { tactics } from '../config/tactics.js';
import { wildfire as rules } from '../config/wildfire.js';
import { isVisible } from '../render/visibility.js';
import { between } from '../units/targets.js';
import { boundsOf, depthInside } from './polygon.js';
import { grounded, isWater, roadGap } from './terrain.js';

const { cell, every, pace, burns, heat, light, waves, escape } = rules;
const never = DataUtils.toHalfFloat(60000);
const rim = 3;
const railWidth = 4;
const widest = 40;
const steady = 0.5;
const span = [-2, -1, 0, 1, 2];
const spokes = span.flatMap(x => span.map(z => [x, z])).filter(([x, z]) => Math.max(Math.abs(x), Math.abs(z)) === 1 || Math.abs(x * z) === 2);
const bearings = Array.from({ length: escape.bearings }, (_, i) => i / escape.bearings * Math.PI * 2);
const attacks = ['advance', 'assault'];
const decimal = value => value.toFixed(3);
const stepOf = due => Math.floor(due / every);

// Each cell holds the time when the fire comes to it, known a little ahead. The rules and the picture compare the same times with the same clock.
export const createWildfire = ({ fields = [] }, { ways }, clock) => {
  const outlines = fields.filter(({ crop }) => crops[crop].burns).map(({ points }) => points);
  if (!outlines.length) return null;
  const ends = boundsOf(outlines.flat());
  const [left, top] = ends.map(([low]) => low - rim * cell);
  const [columns, rows] = ends.map(([low, high]) => Math.ceil((high - low) / cell) + rim * 2);
  const placeOf = i => ({ x: left + (i % columns + 0.5) * cell, z: top + (Math.floor(i / columns) + 0.5) * cell });
  const cellAt = ({ x, z }) => {
    const [column, row] = [Math.floor((x - left) / cell), Math.floor((z - top) / cell)];
    return column >= 0 && column < columns && row >= 0 && row < rows ? row * columns + column : -1;
  };

  const cellsAround = ({ x, z }, radius) => {
    const [from, to] = [-radius, radius].map(shift => [Math.floor((x + shift - left) / cell), Math.floor((z + shift - top) / cell)]);
    const found = [];
    for (let row = Math.max(from[1], 0); row <= Math.min(to[1], rows - 1); row++) {
      for (let column = Math.max(from[0], 0); column <= Math.min(to[0], columns - 1); column++) {
        const i = row * columns + column;
        const place = placeOf(i);
        if (isFuel[i] && Math.hypot(place.x - x, place.z - z) < radius) found.push(i);
      }
    }
    return found;
  };

  const roads = ways.filter(({ hidden }) => !hidden);
  const isFuel = Uint8Array.from({ length: columns * rows }, (_, i) => {
    const { x, z } = placeOf(i);
    if (!outlines.some(points => depthInside(points, x, z) > 0) || isWater(x, z)) return 0;
    return Number(roadGap(x, z) > widest || roads.every(({ nearest, width = railWidth }) => nearest({ x, z }).gap > width / 2 + cell * 0.7));
  });
  const patches = Float32Array.from(isFuel, () => Math.random());
  const luck = Float32Array.from(isFuel, (_, i) => {
    const patch = Math.floor(Math.floor(i / columns) / pace.patch) * columns + Math.floor(i % columns / pace.patch);
    return MathUtils.lerp(...pace.luck, (Math.random() + patches[patch]) / 2);
  });
  const grown = isFuel.reduce((sum, fuel) => sum + fuel, 0);
  const dues = new Float32Array(isFuel.length).fill(Infinity);
  const isGuilty = new Uint8Array(isFuel.length);
  const data = new Uint16Array(isFuel.length).fill(never);
  const texture = Object.assign(new DataTexture(data, columns, rows, RedFormat, HalfFloatType), { magFilter: LinearFilter, minFilter: LinearFilter, needsUpdate: true });
  const [gustX, gustZ] = [{ value: 0 }, { value: 0 }];
  const wind = new Vector3();
  const queue = new Map();
  let next = 0;
  let delays = [];
  let rest = 0;
  let turned = -Infinity;
  let front = [];
  let burnt = 0;
  let exposed = null;

  const dueAt = place => {
    const i = cellAt(place);
    return isFuel[i] ? dues[i] : Infinity;
  };
  const isBurning = place => dueAt(place) <= clock.value && clock.value < dueAt(place) + burns;
  const isDoomed = place => dueAt(place) + burns > clock.value && dueAt(place) < clock.value + escape.shuns;
  const isRipe = i => dues[i] > clock.value;

  const wait = i => {
    const step = stepOf(dues[i]);
    if (!queue.has(step)) queue.set(step, []);
    queue.get(step).push(i);
    next = Math.min(next, step);
  };

  const reach = (i, due, guilty) => {
    if (due >= dues[i]) return;
    dues[i] = due;
    isGuilty[i] = guilty;
    data[i] = DataUtils.toHalfFloat(due);
    texture.needsUpdate = true;
    if (isFuel[i]) wait(i);
  };

  const plan = () => {
    for (const last = stepOf(clock.value + rules.ahead); next <= last; next++) {
      const step = next;
      for (const i of queue.get(step) ?? []) {
        if (stepOf(dues[i]) === step) spokes.forEach(([x, z], k) => reach(i + z * columns + x, Math.max(dues[i] + delays[k] * luck[i], clock.value), isGuilty[i]));
      }
      queue.delete(step);
    }
  };

  // A new wind changes what has not burned yet, so the plan starts again from the edge of the burnt ground.
  const turn = ({ x, z }) => {
    wind.set(x, 0, z);
    turned = clock.value;
    [gustX.value, gustZ.value] = [x, z];
    const force = wind.length();
    const best = pace.still + pace.wind * force;
    const lean = (best - pace.still) / (best + pace.still);
    delays = spokes.map(([a, b]) => cell * (Math.hypot(a, b) - lean * (a * x + b * z) / (force || 1)) / (best * (1 - lean)));
    queue.clear();
    exposed = null;
    dues.forEach((due, i) => {
      if (due <= clock.value) {
        if (isFuel[i]) wait(i);
        return;
      }
      dues[i] = Infinity;
      data[i] = never;
    });
    texture.needsUpdate = true;
  };

  const wayOut = ({ position, kind }) => {
    const { run } = kinds[kind];
    let rays = bearings.map(angle => ({ angle, deep: 0 }));
    let last = null;
    for (let gap = escape.step; gap < escape.furthest && rays.length; gap += escape.step) {
      const arrival = clock.value + gap / run;
      rays = rays.flatMap(({ angle, deep }) => {
        const spot = { x: position.x + Math.sin(angle) * gap, z: position.z + Math.cos(angle) * gap };
        if (isWater(spot.x, spot.z) || arrival > dueAt(spot) - escape.margin) return [];
        return [{ ...spot, angle, deep: isFuel[cellAt(spot)] ? 0 : deep + 1 }];
      });
      last = rays.find(({ deep }) => deep >= escape.deep) ?? rays[0] ?? last;
      if (last?.deep >= escape.deep) break;
    }
    return last && grounded(last.x, last.z);
  };

  const breakOff = squad => {
    if (attacks.includes(squad.order)) Object.assign(squad, { order: 'withdraw', rally: between(tactics.rallyTime), coverFire: Infinity });
  };

  const warn = person => {
    const due = dueAt(person.position);
    if (person.vehicle || !person.alive || person.refuge || person.sheltered || due > clock.value + escape.warns[person.side] || due + burns < clock.value) return;
    Object.assign(person, { refuge: wayOut(person), hurries: true });
    if (person.side === 'hostile') breakOff(person.squad);
  };

  const isAflame = i => dues[i] <= clock.value && clock.value < dues[i] + burns;
  // Sparks fly with the wind, so a building catches fire from grain on its windward side.
  const downwindOf = houses => houses.filter(({ solid, cold, health }) => solid && !cold && health < Infinity).map(house => {
    const windward = wind.clone().multiplyScalar(-rules.leaps.blown).add(house);
    return { house, cells: cellsAround(windward, house.radius + rules.leaps.reach) };
  }).filter(({ cells }) => cells.length >= rules.leaps.fewest);
  const spread = (houses, kindle) => {
    exposed ??= downwindOf(houses);
    for (const { house, cells } of exposed) {
      if (house.alive && !house.caught && cells.filter(isAflame).length >= Math.min(cells.length * rules.leaps.share, rules.leaps.enough)) {
        house.caught = true;
        kindle(house);
      }
    }
  };

  const light = (at, radius, guilty) => { for (const i of cellsAround(at, Math.max(radius, cell))) reach(i, clock.value, Number(guilty)); };

  const look = () => {
    front = [];
    burnt = 0;
    for (let i = 0; i < dues.length; i++) {
      if (!isFuel[i] || isRipe(i)) continue;
      burnt += 1;
      if (isAflame(i)) front.push(i);
    }
  };

  const blaze = effects => {
    const pick = count => Array.from({ length: count }, () => {
      const { x, z } = placeOf(front[Math.floor(Math.random() * front.length)]);
      return grounded(x, z);
    });
    pick(rules.flames * 4).filter(at => isVisible(at, cell)).slice(0, rules.flames).forEach(at => effects.burn(at, 1));
    const runs = at => dueAt(wind.clone().setLength(cell * 2).add(at)) > clock.value;
    pick(rules.smoke.most * 4).filter(runs).slice(0, Math.min(Math.ceil(front.length / rules.smoke.front), rules.smoke.most)).forEach(at => effects.fume(at, rules.smoke));
  };

  turn(wind);
  return {
    uniforms: { dues: { value: texture }, time: clock, gustX, gustZ },
    area: { left, top, width: columns * cell, depth: rows * cell },
    isDoomed,
    dispose: () => texture.dispose(),
    left: () => 1 - burnt / grown,
    isNear: building => Boolean(exposed?.some(({ house, cells }) => house === building && !house.caught && cells.some(i => isRipe(i) && dues[i] < Infinity))),
    roar: () => Math.min(front.length / rules.roar.cells, 1) * rules.roar.loud,
    kindles: (at, blast, scatter = 0) => blast >= rules.least && cellsAround(at, Math.max(blast / 2, cell) + scatter).some(isRipe),
    hasBurnt: ({ at: [x, z], radius }) => cellsAround({ x, z }, radius).some(i => !isRipe(i)),
    ignite(at, blast, guilty) {
      if (blast < rules.least) return;
      light(at, blast / 2, guilty);
      // Whoever judges the shot has to know at once what the fire will reach.
      rest = 0;
    },
    update(dt, { units, obstacles, effects, fires, isDue }, gale, { burn, kindle }) {
      rest -= dt;
      if (rest > 0) return;
      rest += every;
      for (const fire of fires.filter(({ when }) => isDue(when))) {
        fires.splice(fires.indexOf(fire), 1);
        light({ x: fire.at[0], z: fire.at[1] }, fire.radius, false);
      }
      if (gale.distanceTo(wind) > steady && clock.value > turned + rules.replans) turn(gale);
      plan();
      look();
      if (!front.length) return;
      blaze(effects);
      units.forEach(warn);
      spread(obstacles, kindle);
      for (const guilty of [0, 1]) burn(place => isBurning(place) && isGuilty[cellAt(place)] === guilty, rules.harm, Boolean(guilty));
    },
  };
};

export const scorch = (paint, { uniforms, area: { left, top, width, depth } }, { ground, albedo }) => ({
  ...paint,
  uniforms: { ...paint.uniforms, ...uniforms },
  prepare: `${paint.prepare}
    vec2 gust = vec2(gustX, gustZ);
    float force = max(length(gust), 0.1);
    vec2 blown = vec2(dot(at, gust), dot(at, vec2(-gust.y, gust.x))) / force;
    float ripple = force > 0.1 ? grain((blown - vec2(time * force, 0.0)) / vec2(${waves.size.map(decimal)})) : 0.0;
    float since = time - texture2D(dues, (at - vec2(${decimal(left)}, ${decimal(top)})) / vec2(${decimal(width)}, ${decimal(depth)})).r;
    float burnt = 0.0;
    float flame = 0.0;
    float ember = 0.0;
    float glare = 0.0;
    if (since > -30.0) {
      since += grain(at / 7.0) * 3.0 + grain(at / 2.3) * 2.0;
      burnt = smoothstep(-0.4, 0.8, since);
      flame = burnt * smoothstep(${decimal(burns)}, 0.5, since);
      if (flame > 0.0) flame *= 0.5 + 1.4 * smoothstep(-0.25, 0.35, grain((at - gust * time * 0.4) / 1.8) + grain((at - gust * time * 0.7) / 4.3) * 0.7);
      ember = exp(-max(since, 0.0) / ${decimal(heat.cooling)});
      vec2 spot = floor(at / 1.7);
      flame += 0.6 * step(hash(spot), 0.3) * smoothstep(0.35, 0.1, length(fract(at / 1.7) - 0.3 - 0.4 * vec2(hash(spot + 3.1), hash(spot + 7.7)))) * smoothstep(20.0, 5.0, since + 9.0 * hash(spot + 1.3)) * burnt;
      glare = ${decimal(light.share)} * exp(min(since, 0.0) / ${decimal(light.reach)}) * (1.0 - burnt);
    }
  `,
  celsius: `mix(${paint.celsius}, ${decimal(ground + heat.stays)} + ${decimal(heat.ash)} * ember + fine, burnt) + ${decimal(heat.flame)} * flame`,
  albedo: `mix(${paint.albedo} * (1.0 + ${decimal(waves.share)} * ripple), ${decimal(albedo.land * rules.soot)} * (1.0 + fine * 0.3 + streak * 2.0 - track * 0.4), burnt)`,
  glow: `(flame * ${decimal(lights.fire)} / max(diffuseColor.g, 0.001) + glare * ${decimal(lights.fire)})`,
});
