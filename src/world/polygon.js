const clamp = (value, low, high) => Math.min(Math.max(value, low), high);

export const depthInside = (polygon, x, z) => {
  let inside = false;
  let gap = Infinity;
  let [ax, az] = polygon.at(-1);
  for (const [bx, bz] of polygon) {
    const [dx, dz] = [bx - ax, bz - az];
    if (az > z !== bz > z && x < dx * (z - az) / dz + ax) inside = !inside;
    const k = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    gap = Math.min(gap, (ax + dx * k - x) ** 2 + (az + dz * k - z) ** 2);
    [ax, az] = [bx, bz];
  }
  return Math.sqrt(gap) * (inside ? 1 : -1);
};

export const outlinesOf = ({ points, ponds = [] }) => [points, ...ponds];

export const waterDepth = (sea, x, z) => Math.max(...outlinesOf(sea).map(outline => depthInside(outline, x, z)));
