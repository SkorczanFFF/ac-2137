import { Box3, MathUtils, Matrix4, Quaternion, Vector3 } from 'three';
import { falls as rules, rubble } from '../config/destruction.js';
import { between } from '../units/targets.js';

const up = new Vector3(0, 1, 0);
const body = new Matrix4();
const step = new Matrix4();
const point = new Vector3();

const turnAbout = (pivot, axis, angle) => step.makeRotationAxis(axis, angle).setPosition(point.copy(pivot).applyMatrix4(step).negate().add(pivot));

export const createFall = ({ storeys, rise, top, min, max, middle }, { storey, side, edge }) => {
  const from = storey > 1 ? storey : 0;
  const floor = from * rise;
  const height = top - floor;
  const isHigh = height > rules.high;
  const heading = Math.random() * Math.PI * 2;
  const toward = isHigh && side ? new Vector3(side[0], 0, side[1]) : null;
  const count = toward ? MathUtils.clamp(Math.round(height / rules.piece), 1, 3) : 1;
  const cuts = Array.from({ length: count + 1 }, (_, k) => from + Math.round(k * (storeys - from) / count));
  const pieces = cuts.slice(1).map((to, k) => ({ from: cuts[k], to, foot: cuts[k] * rise, head: Math.min(to * rise, top), matrix: new Matrix4(), landed: null }));
  const fall = { from, floor, height, isHigh, toward, pieces, age: 0, warning: isHigh ? between(rules.warning) : 0, angle: 0, speed: 0, drop: 0, sinking: 0, away: 0 };
  if (!toward) return Object.assign(fall, { axis: new Vector3(Math.cos(heading), 0, Math.sin(heading)), lasts: Math.max(Math.sqrt(height / 5), 1) });
  const [front, back] = [toward, toward.clone().negate()].map(way => way.dot(way.x + way.z > 0 ? max : min));
  const at = (reach, y) => new Vector3(toward.x ? toward.x * reach : middle.x, y, toward.z ? toward.z * reach : middle.z);
  return Object.assign(fall, {
    axis: new Vector3().crossVectors(up, toward), at, front, back: -back, pivot: at(edge, floor), toe: at(front, floor),
    breadth: toward.x ? max.z - min.z : max.x - min.x,
    settles: Math.asin(MathUtils.clamp(rise / (front - edge), 0.05, 0.5)),
  });
};

export const createDrop = (area, { from, to, floor }, away) => {
  const height = area.max.y - floor;
  return { from, to, floor, height, area, axis: new Vector3().crossVectors(up, away), pieces: [{ from, to, matrix: new Matrix4(), landed: null }], age: 0, warning: 0, angle: 0, speed: 0, lasts: Math.max(Math.sqrt(height / 5), 1) };
};

const pose = ({ axis, angle, pivot, toe, settles, toward, pieces, at, back, drop, away }) => {
  body.copy(turnAbout(pivot, axis, Math.min(angle, settles)));
  if (angle > settles) {
    const edge = toe.clone().applyMatrix4(body);
    body.premultiply(turnAbout(edge, axis, angle - settles));
  }
  body.premultiply(step.makeTranslation(toward.x * away, -drop, toward.z * away));
  const lag = rules.lag * MathUtils.smoothstep(angle, ...rules.bends);
  pieces.forEach((piece, k) => {
    if (k) body.multiply(turnAbout(at(back, piece.foot), axis, -lag));
    if (!piece.landed) piece.matrix.copy(body);
  });
};

const frontOf = ({ at, front }, { foot, head }) => at(front, (foot + head) / 2);

const touchDown = (fall, piece, ground) => {
  const { toward, front, back, at, axis } = fall;
  const hit = frontOf(fall, piece);
  const from = { position: hit.clone().applyMatrix4(piece.matrix), quaternion: new Quaternion().setFromRotationMatrix(piece.matrix) };
  const flat = Math.min(rules.lying / (front - back), 0.6);
  const half = (piece.head - piece.foot) / 2;
  const [near, far] = [-half, half].map(reach => from.position.clone().addScaledVector(toward, reach));
  const box = new Box3().setFromPoints([near, far]).expandByVector(new Vector3(toward.z ? fall.breadth / 2 : 0, 0, toward.x ? fall.breadth / 2 : 0));
  box.min.y = ground;
  box.max.y = ground + rules.lying;
  piece.landed = {
    age: 0, from, hit, box,
    position: from.position.clone().setY(ground - 0.4),
    quaternion: new Quaternion().setFromAxisAngle(axis, Math.PI / 2 + (Math.random() - 0.5) * 0.06).premultiply(new Quaternion().setFromAxisAngle(up, (Math.random() - 0.5) * 0.16)),
    scale: new Vector3(toward.x ? flat : 1, 1, toward.z ? flat : 1),
  };
};

const lie = ({ matrix, landed }, dt) => {
  const { from, position, quaternion, scale, hit } = landed;
  landed.age = Math.min(landed.age + dt / rules.flattens, 1);
  const share = landed.age;
  matrix.compose(from.position.clone().lerp(position, share), from.quaternion.clone().slerp(quaternion, share), new Vector3(1, 1, 1).lerp(scale, share)).multiply(step.makeTranslation(-hit.x, -hit.y, -hit.z));
};

const tip = (fall, dt, groundAt) => {
  const { pieces, height, floor } = fall;
  fall.speed += 1.5 * rules.gravity * rules.haste / height * Math.sin(fall.angle) * dt;
  fall.angle += fall.speed * dt;
  if (floor && fall.angle > rules.slips) {
    fall.sinking += rules.gravity * dt;
    fall.drop += fall.sinking * dt;
    fall.away += rules.slides * dt;
  }
  pose(fall);
  return pieces.filter(piece => {
    // Until the body lies almost flat, its lowest piece is only pushed into the ground.
    if (piece.landed || fall.angle < rules.lies) return false;
    const spot = frontOf(fall, piece).applyMatrix4(piece.matrix);
    const ground = groundAt(spot);
    if (spot.y > ground + 0.5 && fall.angle < rules.furthest) return false;
    touchDown(fall, piece, ground);
    return true;
  });
};

const sink = (fall, dt) => {
  const { axis, height, lasts, pieces: [piece] } = fall;
  fall.speed += dt;
  const share = (fall.speed / lasts) ** 2;
  piece.matrix.makeRotationAxis(axis, fall.angle + rubble.lean * share * 0.6).setPosition(0, -height * share, 0);
  if (share < 1) return [];
  piece.landed = {};
  return [piece];
};

export const moveFall = (fall, dt, groundAt) => {
  const { toward, axis, warning, pieces: [first] } = fall;
  fall.age += dt;
  if (fall.age > warning) {
    const landed = (toward ? tip : sink)(fall, dt, groundAt);
    fall.pieces.forEach(piece => { if (piece.landed?.from) lie(piece, dt); });
    return landed;
  }
  const share = fall.age / warning;
  fall.angle = (toward ? rules.lean : rules.lean * 0.3) * share ** 2 * (1 + 0.08 * Math.sin(fall.age * 9));
  if (toward) pose(fall);
  else first.matrix.makeRotationAxis(axis, fall.angle).setPosition(0, -share * rules.settling, 0);
  return [];
};

export const isLeaning = fall => fall.isHigh && fall.age <= fall.warning;

export const samplePoints = ({ at, front, back, toward, breadth, pieces }) => pieces.filter(({ landed }) => !landed).flatMap(({ foot, head, matrix }) => {
  const points = [];
  for (let y = foot + 2; y < head; y += rules.stride) {
    for (let side = -breadth / 2 + 1; side < breadth / 2; side += rules.stride) {
      for (const reach of [front, (front + back) / 2]) points.push(at(reach, y).add(point.set(toward.z ? side : 0, 0, toward.x ? side : 0)).applyMatrix4(matrix));
    }
  }
  return points;
});
