export const hullOf = ({ max }) => ({ hull: { x: max.x, z: max.z }, radius: Math.hypot(max.x, max.z) });

export const intoHull = ({ x, z, turn }, point) => {
  const dx = point.x - x;
  const dz = point.z - z;
  return [dx * Math.cos(turn) - dz * Math.sin(turn), dx * Math.sin(turn) + dz * Math.cos(turn)];
};

export const outOfHull = ({ x, z, turn }, [across, along]) => ({ x: x + across * Math.cos(turn) + along * Math.sin(turn), z: z - across * Math.sin(turn) + along * Math.cos(turn) });

export const roundsOf = thing => {
  const { hull } = thing;
  if (!hull) return [thing];
  const radius = Math.min(hull.x, hull.z);
  const shares = hull.x === hull.z ? [0] : [-1, -0.33, 0.33, 1];
  return shares.map(share => ({ ...outOfHull(thing, [share * (hull.x - radius), share * (hull.z - radius)]), radius }));
};

export const gapTo = (thing, point) => {
  const { x, z, radius, hull } = thing;
  if (!hull) return Math.hypot(x - point.x, z - point.z) - radius;
  const [across, along] = intoHull(thing, point);
  return Math.hypot(Math.max(Math.abs(across) - hull.x, 0), Math.max(Math.abs(along) - hull.z, 0));
};

export const isNear = (thing, point, margin = 0) => gapTo(thing, point) <= margin;

export const crossesHull = (thing, from, to) => {
  const [a, b] = [from, to].map(point => intoHull(thing, point));
  let [enter, leave] = [0, 1];
  [thing.hull.x, thing.hull.z].forEach((reach, k) => {
    const [first, second] = [-reach, reach].map(edge => (edge - a[k]) / (b[k] - a[k]));
    enter = Math.max(enter, Math.min(first, second));
    leave = Math.min(leave, Math.max(first, second));
  });
  return enter < leave;
};
