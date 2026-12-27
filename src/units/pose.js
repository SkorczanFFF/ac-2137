import { MathUtils, Matrix4, Quaternion, Vector3 } from 'three';
import { body, gait, people as kinds } from '../config/people.js';

const { lerp, smoothstep } = MathUtils;
const index = Object.fromEntries(body.map((part, i) => [part.name, i]));
const parents = body.map(part => index[part.parent]);
const offsets = body.map(part => new Vector3(...part.offset));
const shapes = body.map((part, i) => new Matrix4().compose(offsets[i], new Quaternion(), new Vector3(...part.size)));
const frames = body.map(() => new Matrix4());
const angles = new Float32Array(body.length);
const leg = body[index.pelvis].at[1] + body[index.thighL].at[1];
const root = new Matrix4();
const local = new Matrix4();
let sink = 0;

export const partCount = kind => kinds[kind].arms ? body.length : body.length - 1;

export const strideAt = pace => gait.stride.base * pace ** gait.stride.growth;

const stepAt = (phase, contact, reach) => {
  const at = phase / (Math.PI * 2) % 1;
  if (at < contact) return { thigh: Math.asin(reach * (2 * at / contact - 1)), bend: 0 };
  const swing = (at - contact) / (1 - contact) * Math.PI;
  return { thigh: Math.asin(reach) * Math.cos(swing), bend: Math.sin(swing) };
};

const setPose = ({ kind, pace, phase, crouch, prone }) => {
  const aiming = Math.max(prone, 0);
  const running = smoothstep(pace, ...gait.running);
  const style = name => lerp(gait.walk[name], gait.run[name], running);
  const contact = style('contact');
  const reach = strideAt(pace) * contact / 2 / leg;
  const left = stepAt(phase, contact, reach);
  const right = stepAt(phase + Math.PI, contact, reach);
  const lean = style('lean') + crouch * 0.2;
  const [kneeL, kneeR] = [left, right].map(({ bend }) => style('knee') + bend * style('bend') * Math.min(pace, 1));
  const planted = Math.min(Math.abs(left.thigh), Math.abs(right.thigh));
  sink = crouch * 0.46 + leg * (1 - Math.cos(planted)) * style('bob');
  angles[index.pelvis] = lean;
  angles[index.thighL] = lerp(left.thigh - kneeL * style('lift'), -1.45, crouch) - lean;
  angles[index.thighR] = lerp(right.thigh - kneeR * style('lift'), -1.2, crouch) - lean;
  angles[index.shinL] = lerp(kneeL, 2.1, crouch);
  angles[index.shinR] = lerp(kneeR, 2.2, crouch);
  angles[index.head] = -0.75 * aiming;
  angles[index.rifle] = -1.5 * aiming;
  const armed = kinds[kind].arms;
  const swing = Math.cos(phase) * reach;
  angles[index.upperArmL] = armed ? -0.8 - crouch * 0.4 - aiming * 1.8 : swing;
  angles[index.upperArmR] = armed ? -0.5 - crouch * 0.4 - aiming * 1.9 : -swing;
  angles[index.lowerArmL] = angles[index.lowerArmR] = armed ? -1 + aiming * 0.6 : -style('elbow');
};

export const poseFrames = person => {
  setPose(person);
  root.makeRotationY(person.heading).setPosition(person.position);
  root.multiply(local.makeRotationX(person.prone * 1.5).setPosition(0, Math.abs(person.prone) * 0.16, 0));
  body.forEach((part, i) => {
    const [x, y, z] = person.prone > 0.5 && part.proneAt || part.at;
    local.makeRotationX(angles[i]).setPosition(x, i === index.pelvis ? y - sink : y, z);
    frames[i].multiplyMatrices(parents[i] === undefined ? root : frames[parents[i]], local);
  });
};

export const partMatrix = (i, target) => target.multiplyMatrices(frames[i], shapes[i]);

export const partPlacements = kind => Array.from({ length: partCount(kind) }, (_, i) => ({
  position: offsets[i].clone().applyMatrix4(frames[i]),
  quaternion: new Quaternion().setFromRotationMatrix(frames[i]),
}));
