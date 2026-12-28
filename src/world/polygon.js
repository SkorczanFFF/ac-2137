const clamp = (value, low, high) => Math.min(Math.max(value, low), high);

export const bank = 6;

export const depthInside = (polygon, x, z) => {
  let inside = false;
  let gap = Infinity;
  let last = polygon.at(-1);
  for (const point of polygon) {
    const ax = last[0];
    const az = last[1];
    const dx = point[0] - ax;
    const dz = point[1] - az;
    if (az > z !== point[1] > z && x < dx * (z - az) / dz + ax) inside = !inside;
    const k = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    const offX = ax + dx * k - x;
    const offZ = az + dz * k - z;
    gap = Math.min(gap, offX * offX + offZ * offZ);
    last = point;
  }
  return Math.sqrt(gap) * (inside ? 1 : -1);
};

export const outlinesOf = ({ points, ponds = [] }) => [points, ...ponds];

export const waterDepth = (sea, x, z) => Math.max(...outlinesOf(sea).map(outline => depthInside(outline, x, z)));
