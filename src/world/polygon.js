const clamp = (value, low, high) => Math.min(Math.max(value, low), high);

export const depthInside = (polygon, x, z) => {
  let inside = false;
  let gap = Infinity;
  polygon.forEach(([ax, az], i) => {
    const [bx, bz] = polygon[(i + 1) % polygon.length];
    if (az > z !== bz > z && x < (bx - ax) * (z - az) / (bz - az) + ax) inside = !inside;
    const k = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2 || 1), 0, 1);
    gap = Math.min(gap, Math.hypot(ax + (bx - ax) * k - x, az + (bz - az) * k - z));
  });
  return inside ? gap : -gap;
};
