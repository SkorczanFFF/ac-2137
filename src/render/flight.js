import { MathUtils, Vector3 } from 'three';
import { flight } from '../config/scene.js';
import { surfaceAt } from '../world/terrain.js';

const forward = new Vector3();
const offset = new Vector3();

const moveAim = (state, dt) => {
  forward.subVectors(state.aim, state.plane);
  const range = forward.length();
  const steepness = Math.abs(forward.y) / range;
  forward.setY(0).normalize();
  const metersPerPixel = 2 * Math.tan(MathUtils.degToRad(state.fov / 2)) * range / state.height;
  if (state.look.x || state.look.y) state.track = null;
  if (state.track) state.aim.lerp(state.track.center, 1 - Math.exp(-5 * dt));
  const right = state.look.x * metersPerPixel;
  const ahead = -state.look.y * metersPerPixel / steepness;
  state.look.x = state.look.y = 0;
  state.aim.x += -forward.z * right + forward.x * ahead;
  state.aim.z += forward.x * right + forward.z * ahead;
  state.aim.setY(0).clampLength(0, state.area);
  offset.subVectors(state.aim, state.center).clampLength(0, flight.reach);
  state.aim.addVectors(state.center, offset);
  state.aim.y = surfaceAt(state.aim.x, state.aim.z);
};

const shiftOrbit = (state, dt) => {
  const excess = Math.max(offset.length() - flight.slack, 0);
  state.center.add(offset.setLength(flight.drift * Math.min(excess / 200, 1) * dt));
};

export const updateFlight = (state, camera, dt) => {
  state.angle += flight.speed / flight.radius * dt;
  state.plane.set(Math.cos(state.angle) * flight.radius, flight.altitude, -Math.sin(state.angle) * flight.radius).add(state.center);
  moveAim(state, dt);
  shiftOrbit(state, dt);

  camera.position.copy(state.plane);
  camera.fov = MathUtils.damp(camera.fov, state.fov, 9, dt);
  camera.updateProjectionMatrix();
  camera.lookAt(state.aim);
  camera.rotateZ(Math.sin(state.time * 0.7) * 0.006);
  state.shake *= Math.exp(-7 * dt);
  const shake = state.shake * MathUtils.degToRad(camera.fov) * 0.03;
  camera.rotateX(Math.sin(state.time * 71) * shake);
  camera.rotateY(Math.sin(state.time * 53) * shake);
};
