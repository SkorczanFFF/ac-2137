import { Color, Frustum, InstancedMesh, MathUtils, Matrix4, Sphere } from 'three';
import { quality } from '../core/profile.js';

const frustum = new Frustum();
const projection = new Matrix4();
const sphere = new Sphere();
const white = new Color();
const nowhere = new Matrix4().makeScale(0, 0, 0);
const levels = [];
const sectored = [];
const thinnest = 1.3;
const hold = 0.85;
let metersPerLine = 0;

// The instances lie all over the map, so the mesh as a whole is never out of sight.
export const createInstances = (scene, geometry, material, most) => {
  const mesh = new InstancedMesh(geometry, material, most);
  mesh.frustumCulled = false;
  scene.add(mesh);
  return mesh;
};
// The shader knows about colours only if the first one is there before the mesh is drawn.
export const createColored = (...parts) => {
  const mesh = createInstances(...parts);
  mesh.setColorAt(0, white);
  return mesh;
};

export const addLod = (mesh, near, far, detail) => levels.push({ mesh, near, far, detail });
export const addSectors = (mesh, sectors) => sectored.push({ mesh, sectors });
export const moveInstance = ({ sector, slot }, matrix) => {
  matrix.toArray(sector.matrices, slot * 16);
  sector.moved = true;
};
export const hideInstance = thing => moveInstance(thing, nowhere);
export const forget = parent => {
  for (const items of [levels, sectored]) items.splice(0, items.length, ...items.filter(({ mesh }) => mesh.parent !== parent));
};
export const visibleWidth = width => Math.max(width, metersPerLine * thinnest);
export const isVisible = (center, radius) => frustum.intersectsSphere(sphere.set(center, radius));

export const showInstances = (mesh, count) => {
  mesh.count = count;
  mesh.visible = count > 0;
  for (const attribute of [mesh.instanceMatrix, mesh.instanceColor]) {
    if (!attribute) continue;
    attribute.clearUpdateRanges();
    attribute.addUpdateRange(0, count * attribute.itemSize);
    attribute.needsUpdate = true;
  }
};

const refresh = ({ mesh, sectors }) => {
  let changed = false;
  for (const sector of sectors) {
    const visible = frustum.intersectsSphere(sector.sphere);
    changed ||= visible !== sector.visible || visible && sector.moved;
    sector.visible = visible;
    sector.moved = false;
  }
  if (!changed) return;
  let count = 0;
  for (const { visible, matrices } of sectors) {
    if (!visible) continue;
    mesh.instanceMatrix.array.set(matrices, count * 16);
    count += matrices.length / 16;
  }
  showInstances(mesh, count);
};

export const updateVisibility = (camera, range) => {
  camera.updateMatrixWorld();
  frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  metersPerLine = 2 * Math.tan(MathUtils.degToRad(camera.fov / 2)) * range / quality.lines;
  for (const { mesh, near, far, detail } of levels) mesh.geometry = detail / metersPerLine > quality.lodPixels * (mesh.geometry === near ? hold : 1) ? near : far;
  sectored.forEach(refresh);
};
