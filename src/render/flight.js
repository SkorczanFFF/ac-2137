import { MathUtils, Vector3 } from 'three';
import { flight } from '../config/scene.js';
import { sway } from '../core/profile.js';
import { surfaceAt } from '../world/terrain.js';

const levelTurn = flight.speed / flight.radius;
const unitNoise = Math.sqrt(24);
const up = new Vector3(0, 1, 0);
const forward = new Vector3();
const offset = new Vector3();
const outward = new Vector3();

const calm = layer => ({ ...layer, raw: 0, value: 0 });
const gust = calm(flight.gust);
const swings = { x: flight.swings.map(calm), y: flight.swings.map(calm) };

const wander = (noise, dt) => {
  const { time, size, value } = noise;
  const keep = Math.exp(-dt / time);
  noise.raw = noise.raw * keep + size * Math.sqrt(1 - keep * keep) * MathUtils.randFloatSpread(unitNoise);
  noise.value += (noise.raw - value) * (1 - keep);
  return noise.value - value;
};

const shortest = angle => MathUtils.euclideanModulo(angle + Math.PI, Math.PI * 2) - Math.PI;
const bearingOf = ({ plane, center }) => Math.atan2(center.z - plane.z, plane.x - center.x);
const radiusAt = (bearing, { x, z }) => flight.radius * (1 + flight.oval * Math.cos(2 * (bearing - Math.atan2(-z, x))));

export const enterOrbit = (state, place, wind) => {
  state.aim.copy(place);
  state.center.set(place.x + flight.slack, 0, place.z);
  state.plane.set(state.center.x + flight.radius, flight.altitude, place.z);
  if (wind) state.wind.set(wind[0], 0, wind[1]);
  else state.wind.set(Math.random() - 0.5, 0, Math.random() - 0.5).setLength(MathUtils.randFloat(...flight.wind));
  state.heading = 0;
  state.turn = levelTurn;
};

const fly = (state, dt) => {
  const { plane, center, wind } = state;
  const bearing = bearingOf(state);
  const strayed = Math.hypot(plane.x - center.x, plane.z - center.z) / radiusAt(bearing, wind) - 1;
  const course = bearing + Math.atan(flight.hold * strayed);
  wander(gust, dt);
  const turn = levelTurn + flight.steer * shortest(course - state.heading) + gust.value;
  state.turn = MathUtils.damp(state.turn, MathUtils.clamp(turn, 0, flight.tightest), flight.response, dt);
  state.heading += state.turn * dt;
  plane.x += (wind.x - Math.sin(state.heading) * flight.speed) * dt;
  plane.z += (wind.z - Math.cos(state.heading) * flight.speed) * dt;
};

const carrySight = (state, dt) => {
  const { aim, center, wind } = state;
  const before = bearingOf(state);
  fly(state, dt);
  const bearing = bearingOf(state);
  outward.subVectors(state.plane, center).setY(0).setLength(radiusAt(bearing, wind) - radiusAt(before, wind));
  aim.sub(center).applyAxisAngle(up, shortest(bearing - before) * sway).addScaledVector(outward, sway).add(center);
  for (const axis of ['x', 'y']) for (const swing of swings[axis]) state.jolt[axis] += wander(swing, dt);
};

const tether = (aim, post, reach) => {
  offset.subVectors(aim, post).setY(0).clampLength(0, reach);
  aim.set(post.x + offset.x, 0, post.z + offset.z);
};

const moveAim = (state, dt) => {
  forward.subVectors(state.aim, state.plane);
  const range = forward.length();
  const steepness = Math.abs(forward.y) / range;
  forward.setY(0).normalize();
  const view = 2 * Math.tan(MathUtils.degToRad(state.fov / 2)) * range;
  if (state.look.x || state.look.y) state.track = null;
  if (state.track) state.aim.lerp(state.track.center, 1 - Math.exp(-5 * dt));
  const right = (state.look.x / state.height + state.jolt.x * sway) * view;
  const ahead = (state.jolt.y * sway - state.look.y / state.height) * view / steepness;
  state.look.x = state.look.y = state.jolt.x = state.jolt.y = 0;
  state.aim.x += -forward.z * right + forward.x * ahead;
  state.aim.z += forward.x * right + forward.z * ahead;
  state.aim.setY(0).clampLength(0, state.area);
  tether(state.aim, state.plane, flight.radius + flight.reach);
  tether(state.aim, state.center, flight.reach);
  state.aim.y = surfaceAt(state.aim.x, state.aim.z);
};

const shiftOrbit = (state, dt) => {
  const excess = Math.max(offset.length() - flight.slack, 0);
  state.center.add(offset.setLength(flight.drift * Math.min(excess / 200, 1) * dt));
};

export const updateFlight = (state, camera, dt) => {
  carrySight(state, dt);
  moveAim(state, dt);
  shiftOrbit(state, dt);

  camera.position.copy(state.plane);
  camera.fov = MathUtils.damp(camera.fov, state.fov, 9, dt);
  camera.updateProjectionMatrix();
  camera.lookAt(state.aim);
  state.shake *= Math.exp(-7 * dt);
  const shake = state.shake * MathUtils.degToRad(camera.fov) * 0.03;
  camera.rotateX(Math.sin(state.time * 71) * shake);
  camera.rotateY(Math.sin(state.time * 53) * shake);
};
