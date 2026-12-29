const clamp = (value, low, high) => Math.min(Math.max(value, low), high);

export const bank = 6;
const grid = 4;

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

export const createArea = points => {
  const [[left, right], [top, bottom]] = [0, 1].map(axis => points.map(point => point[axis])).map(values => [Math.min(...values), Math.max(...values)]);
  const samples = [];
  for (let x = left; x <= right; x += grid) for (let z = top; z <= bottom; z += grid) if (depthInside(points, x, z) > 0) samples.push({ x, z });
  return { samples, nearest: ({ x, z }) => ({ gap: Math.max(-depthInside(points, x, z), 0) }) };
};

export const outlinesOf = ({ points, ponds = [] }) => [points, ...ponds];

export const watersOf = ({ sea, lakes = {} }) => [...sea ? outlinesOf(sea) : [], ...Object.values(lakes).flatMap(({ depth, points }) => depth ? [points] : [])];

export const waterDepth = (sea, x, z) => Math.max(...outlinesOf(sea).map(outline => depthInside(outline, x, z)));
