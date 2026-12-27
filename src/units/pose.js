import { Matrix4, Quaternion, Vector3 } from 'three';
import { body, people as kinds } from '../config/people.js';

const index = Object.fromEntries(body.map((part, i) => [part.name, i]));
const parents = body.map(part => index[part.parent]);
const offsets = body.map(part => new Vector3(...part.offset));
const shapes = body.map((part, i) => new Matrix4().compose(offsets[i], new Quaternion(), new Vector3(...part.size)));
const frames = body.map(() => new Matrix4());
const angles = new Float32Array(body.length);
const root = new Matrix4();
const local = new Matrix4();

export const partCount = kind => kinds[kind].armed ? body.length : body.length - 1;

const setPose = ({ kind, pace, phase }) => {
  const effort = pace / 4;
  const swing = pace ? 0.35 + effort * 0.45 : 0;
  const s = Math.sin(phase) * swing;
  const c = Math.cos(phase) * swing * 1.8;
  const lean = 0.04 + effort * 0.22;
  angles[index.pelvis] = lean;
  angles[index.thighL] = -s - lean;
  angles[index.thighR] = s - lean;
  angles[index.shinL] = Math.max(0, c) + 0.05;
  angles[index.shinR] = Math.max(0, -c) + 0.05;
  const armed = kinds[kind].armed;
  angles[index.upperArmL] = armed ? -0.8 : s * 0.9;
  angles[index.upperArmR] = armed ? -0.5 : -s * 0.9;
  angles[index.lowerArmL] = angles[index.lowerArmR] = armed ? -1 : -0.25 - effort;
};

export const poseFrames = person => {
  setPose(person);
  root.makeRotationY(person.heading).setPosition(person.position);
  body.forEach((part, i) => {
    local.makeRotationX(angles[i]).setPosition(...part.at);
    frames[i].multiplyMatrices(parents[i] === undefined ? root : frames[parents[i]], local);
  });
};

export const partMatrix = (i, target) => target.multiplyMatrices(frames[i], shapes[i]);

export const partPlacements = kind => Array.from({ length: partCount(kind) }, (_, i) => ({
  position: offsets[i].clone().applyMatrix4(frames[i]),
  quaternion: new Quaternion().setFromRotationMatrix(frames[i]),
}));
