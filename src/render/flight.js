import { MathUtils, Vector3 } from 'three';
import { flight } from '../config/scene.js';
import { heightAt } from '../world/terrain.js';

const forward = new Vector3();

export const updateFlight = (state, camera, dt) => {
  state.angle += flight.speed / flight.radius * dt;
  camera.position.set(Math.cos(state.angle) * flight.radius, flight.altitude, -Math.sin(state.angle) * flight.radius);

  forward.subVectors(state.aim, camera.position);
  const range = forward.length();
  const steepness = Math.abs(forward.y) / range;
  forward.setY(0).normalize();
  const metersPerPixel = 2 * Math.tan(MathUtils.degToRad(state.fov / 2)) * range / innerHeight;
  const right = state.look.x * metersPerPixel;
  const ahead = -state.look.y * metersPerPixel / steepness;
  state.aim.x += -forward.z * right + forward.x * ahead;
  state.aim.z += forward.x * right + forward.z * ahead;
  state.aim.setY(0).clampLength(0, flight.aimLimit);
  state.aim.y = heightAt(state.aim.x, state.aim.z);
  state.look.x = state.look.y = 0;

  camera.fov = MathUtils.damp(camera.fov, state.fov, 9, dt);
  camera.updateProjectionMatrix();
  camera.lookAt(state.aim);
  camera.rotateZ(Math.sin(state.time * 0.7) * 0.006);
  state.shake *= Math.exp(-7 * dt);
  const shake = state.shake * MathUtils.degToRad(camera.fov) * 0.03;
  camera.rotateX(Math.sin(state.time * 71) * shake);
  camera.rotateY(Math.sin(state.time * 53) * shake);
};
