import { BoxGeometry, CylinderGeometry, IcosahedronGeometry, MathUtils, Triangle, Vector3 } from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { qualities } from '../config/quality.js';
import { createRandom } from '../core/random.js';

const steepest = -0.7;
const touch = 0.001;
const spare = 1.2;

const smooth = (from, to, value) => MathUtils.smoothstep(value, from, to);

export const warmth = {
  none: () => 0,
  ground: ({ y }) => 1 - y,
  stern: ({ y, front }) => smooth(0.3, 0.45, -front) * smooth(0.2, 0.45, y),
  funnel: ({ y, front }) => (1 - smooth(0.2, 0.26, Math.abs(front))) * (smooth(0.45, 0.55, y) * 0.15 + smooth(0.62, 0.76, y) * (1 - smooth(0.88, 0.92, y)) * 0.85),
  top: ({ y }) => y,
  engine: ({ node, y, front }) => node.startsWith('wheel') ? 0.3 : smooth(0.15, 0.42, front) * (1 - smooth(0.55, 0.8, y)) + 0.04,
  diesel: ({ y, front }) => 0.1 + (1 - smooth(0.05, 0.2, front)) * (0.06 + smooth(0.6, 0.95, y) * 0.4),
};
warmth.crowd = spot => Math.max(warmth.engine(spot), smooth(0.05, 0.2, -spot.front) * smooth(0.35, 0.6, spot.y) * 0.3);

const createLump = seed => {
  const random = createRandom(seed);
  const lump = mergeVertices(new IcosahedronGeometry(1, 1).deleteAttribute('normal').deleteAttribute('uv'));
  const { position } = lump.attributes;
  const point = new Vector3();
  for (let i = 0; i < position.count; i++) position.setXYZ(i, ...point.fromBufferAttribute(position, i).multiplyScalar(MathUtils.lerp(0.7, 1, random())));
  const { x, y, z } = lump.center().boundingBox.getSize(new Vector3());
  return lump.scale(1 / x, 1 / y, 1 / z);
};

const createSolid = ({ sides, lump }, isRough) => {
  if (lump !== undefined) return createLump(lump);
  if (sides) return new CylinderGeometry(0.5, 0.5, 1, isRough ? Math.max(Math.min(sides, 4), Math.ceil(sides / 2)) : sides);
  return new BoxGeometry();
};

export const facesOf = (shape, isRough) => {
  const { at: [x, y, z], size: [width, height, depth], turn = 0, top: [wide, deep] = [1, 1], heat = 0 } = shape;
  const solid = createSolid(shape, isRough);
  const { position } = solid.attributes;
  for (let i = 0; i < position.count; i++) {
    const rise = position.getY(i) + 0.5;
    position.setX(i, position.getX(i) * MathUtils.lerp(1, wide, rise)).setZ(i, position.getZ(i) * MathUtils.lerp(1, deep, rise));
  }
  const corners = solid.scale(width, height, depth).rotateY(turn).translate(x, y + height / 2, z).toNonIndexed().getAttribute('position');
  return Array.from({ length: corners.count / 3 }, (_, i) => {
    const points = [0, 1, 2].map(k => new Vector3().fromBufferAttribute(corners, i * 3 + k));
    const face = new Triangle(...points);
    return { shape, points, heat, area: face.getArea(), normal: face.getNormal(new Vector3()) };
  }).filter(({ area }) => area > 0);
};

const onlySeen = solids => {
  const lowest = Math.min(...solids.flat().flatMap(({ points }) => points.map(({ y }) => y)));
  const holds = (solid, point) => solid.every(({ points: [from], normal }) => point.clone().sub(from).dot(normal) < touch);
  return solids.flatMap((solid, i) => solid.filter(({ points }) => points.some(({ y }) => y > lowest + touch)
    && !solids.some((other, k) => k !== i && points.every(point => holds(other, point)))));
};

const probes = [[1, 1, 1], [8, 1, 1], [1, 8, 1], [1, 1, 8], [4, 4, 1], [4, 1, 4], [1, 4, 4]];

export const clashesOf = ({ shapes }) => {
  const solids = shapes.map(shape => facesOf(shape));
  const isHidden = (point, own) => solids.some((solid, k) => !own.includes(k) && solid.every(({ points: [from], normal }) => point.clone().sub(from).dot(normal) < 0));
  const shares = (i, k) => solids[i].some(({ points: [a, b, c], normal }) => normal.y > steepest && solids[k].some(other => normal.dot(other.normal) > 0.9999
    && Math.abs(a.clone().sub(other.points[0]).dot(normal)) < touch && probes.some(([p, q, r]) => {
      const point = a.clone().multiplyScalar(p).addScaledVector(b, q).addScaledVector(c, r).divideScalar(p + q + r);
      return Triangle.containsPoint(point, ...other.points) && !isHidden(point.addScaledVector(normal, touch * 10), [i, k]);
    })));
  return shapes.flatMap(({ heat = 0 }, i) => shapes.flatMap((other, k) => k > i && heat !== (other.heat ?? 0) && (shares(i, k) || shares(k, i)) ? [[i, k]] : []));
};

const drawFar = ({ shapes, detail, triangles }) => {
  const speck = 7 * (detail / qualities.low.lodPixels) ** 2;
  const isSeen = ({ shape, area, normal }) => shape.lump !== undefined || (shape.sides || area > speck) && normal.y > steepest;
  const large = shapes.filter(({ fine }) => !fine);
  const draw = isRough => onlySeen(large.map(shape => facesOf(shape, isRough))).filter(isSeen);
  const faces = draw(false);
  return faces.length > triangles[1] * spare ? draw(true) : faces;
};

const cornersOf = faces => faces.flatMap(({ points, heat }) => points.map(point => ({ node: '', at: point.toArray(), heat })));

export const createMesh = (corners, { fit, warm, sunk = 0 }, { outline = corners, direction = 1 } = {}) => {
  const [min, max] = [Math.min, Math.max].map(pick => [0, 1, 2].map(k => outline.reduce((edge, { at }) => pick(edge, at[k]), outline[0].at[k])));
  const ratios = ['x', 'y', 'z'].map((axis, k) => fit?.[axis] && fit[axis] / (max[k] - min[k]));
  const scale = ratios.map(ratio => ratio ?? ratios.find(Boolean) ?? 1);
  const positions = [];
  const heats = [];
  const known = new Map();
  const all = corners.map(({ node, at, heat = 0 }) => {
    const point = [(at[0] - (min[0] + max[0]) / 2) * scale[0] * direction, (at[1] - min[1]) * scale[1] - sunk, (at[2] - (min[2] + max[2]) / 2) * scale[2] * direction];
    const key = [...point, heat].map(value => value.toFixed(3)).join();
    if (!known.has(key)) {
      known.set(key, heats.length);
      positions.push(...point);
      heats.push(warmth[warm]({ node, y: (at[1] - min[1]) / (max[1] - min[1]), front: point[2] / ((max[2] - min[2]) * scale[2]) }) + heat);
    }
    return known.get(key);
  });
  const indices = Array.from({ length: all.length / 3 }, (_, i) => all.slice(i * 3, i * 3 + 3)).filter(face => new Set(face).size === 3).flat();
  return { positions: new Float32Array(positions), heats: new Float32Array(heats), indices: new Uint32Array(indices) };
};

export const buildModel = model => {
  const outline = cornersOf(onlySeen(model.shapes.map(shape => facesOf(shape))));
  return [outline, cornersOf(drawFar(model))].map(corners => createMesh(corners, model, { outline }));
};
