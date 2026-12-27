import { MathUtils, Matrix4, Quaternion, Vector3 } from 'three';
import { body, people as kinds } from '../config/people.js';

const index = Object.fromEntries(body.map((part, i) => [part.name, i]));
const parents = body.map(part => index[part.parent]);
const offsets = body.map(part => new Vector3(...part.offset));
const shapes = body.map((part, i) => new Matrix4().compose(offsets[i], new Quaternion(), new Vector3(...part.size)));
const frames = body.map(() => new Matrix4());
const angles = new Float32Array(body.length);
const root = new Matrix4();
const local = new Matrix4();

export const partCount = kind => kinds[kind].arms ? body.length : body.length - 1;

const setPose = ({ kind, pace, phase, crouch, prone }) => {
  const aiming = Math.max(prone, 0);
  const effort = pace / 4;
  const swing = pace ? 0.35 + effort * 0.45 : 0;
  const s = Math.sin(phase) * swing;
  const c = Math.cos(phase) * swing * 1.8;
  const lean = 0.04 + effort * 0.22 + crouch * 0.2;
  angles[index.pelvis] = lean;
  angles[index.thighL] = MathUtils.lerp(-s, -1.45, crouch) - lean;
  angles[index.thighR] = MathUtils.lerp(s, -1.2, crouch) - lean;
  angles[index.shinL] = MathUtils.lerp(Math.max(0, c) + 0.05, 2.1, crouch);
  angles[index.shinR] = MathUtils.lerp(Math.max(0, -c) + 0.05, 2.2, crouch);
  angles[index.head] = -0.75 * aiming;
  angles[index.rifle] = -1.5 * aiming;
  const armed = kinds[kind].arms;
  angles[index.upperArmL] = armed ? -0.8 - crouch * 0.4 - aiming * 1.8 : s * 0.9;
  angles[index.upperArmR] = armed ? -0.5 - crouch * 0.4 - aiming * 1.9 : -s * 0.9;
  angles[index.lowerArmL] = angles[index.lowerArmR] = armed ? -1 + aiming * 0.6 : -0.25 - effort;
};

export const poseFrames = person => {
  setPose(person);
  root.makeRotationY(person.heading).setPosition(person.position);
  root.multiply(local.makeRotationX(person.prone * 1.5).setPosition(0, Math.abs(person.prone) * 0.16, 0));
  body.forEach((part, i) => {
    const [x, y, z] = person.prone > 0.5 && part.proneAt || part.at;
    local.makeRotationX(angles[i]).setPosition(x, i === index.pelvis ? y - person.crouch * 0.46 : y, z);
    frames[i].multiplyMatrices(parents[i] === undefined ? root : frames[parents[i]], local);
  });
};

export const partMatrix = (i, target) => target.multiplyMatrices(frames[i], shapes[i]);

export const partPlacements = kind => Array.from({ length: partCount(kind) }, (_, i) => ({
  position: offsets[i].clone().applyMatrix4(frames[i]),
  quaternion: new Quaternion().setFromRotationMatrix(frames[i]),
}));
