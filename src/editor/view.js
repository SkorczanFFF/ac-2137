const zoomRange = [0.05, 20];
const bound = (value, [min, max]) => Math.min(Math.max(value, min), max);

export const view = { x: 0, z: 0, scale: 4, width: 1, height: 1 };

export const toScreen = ([x, z]) => [(x - view.x) / view.scale + view.width / 2, (z - view.z) / view.scale + view.height / 2];
export const toWorld = (px, py) => [view.x + (px - view.width / 2) * view.scale, view.z + (py - view.height / 2) * view.scale];

export const pan = (dx, dy) => {
  view.x -= dx * view.scale;
  view.z -= dy * view.scale;
};

export const zoomAt = (px, py, factor) => {
  const [x, z] = toWorld(px, py);
  view.scale = bound(view.scale * factor, zoomRange);
  view.x = x - (px - view.width / 2) * view.scale;
  view.z = z - (py - view.height / 2) * view.scale;
};

export const fitView = ([x, z], radius) => Object.assign(view, { x, z, scale: bound(radius * 2.2 / Math.min(view.width, view.height), zoomRange) });
