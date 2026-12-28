import { Box3, MathUtils, Matrix4, Quaternion, Vector3 } from 'three';
import { models, skins } from '../config/assets.js';
import { materials, rubble as rules } from '../config/destruction.js';

const { lerp } = MathUtils;
const axes = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)];
const [east, up, south] = axes;
const ends = [-0.5, 0.5];
const spot = new Vector3();
const basis = new Matrix4();
const lying = [east, south.clone().negate()];

const face = (along, rise) => new Quaternion().setFromRotationMatrix(basis.makeBasis(along, rise, new Vector3().crossVectors(along, rise)));

const cornersOf = ({ at, size: [width, height, depth], turn = 0, top: [wide, deep] = [1, 1] }) => ends.flatMap(x => ends.flatMap(z => [[0, 1, 1], [height, wide, deep]].map(([y, across, along]) => (
  new Vector3(x * width * across, y, z * depth * along).applyAxisAngle(up, turn).add(spot.set(...at))
))));

const shapesOf = (id, box) => {
  const { shapes, sunk = 0 } = models[id];
  if (!shapes) return [{ at: box.getCenter(new Vector3()).setY(box.min.y).toArray(), size: box.getSize(new Vector3()).toArray() }];
  const bounds = new Box3().setFromPoints(shapes.flatMap(cornersOf));
  const middle = bounds.getCenter(new Vector3());
  return shapes.map(({ at: [x, y, z], ...shape }) => ({ ...shape, at: [x - middle.x, y - bounds.min.y - sunk, z - middle.z] }));
};

const holds = ({ at: [x, y, z], size: [width, height, depth], turn = 0, top: [wide, deep] = [1, 1], sides }, point) => {
  const rise = (point.y - y) / height;
  if (rise < 0 || rise > 1) return false;
  spot.set(point.x - x, 0, point.z - z).applyAxisAngle(up, -turn);
  const [across, along] = [Math.abs(spot.x) / (width * lerp(1, wide, rise)), Math.abs(spot.z) / (depth * lerp(1, deep, rise))];
  return sides ? Math.hypot(across, along) < 0.5 : across < 0.5 && along < 0.5;
};

const wallsOf = ({ size: [width, height, depth], top: [wide, deep] = [1, 1], sides }, piece) => {
  const count = sides ? Math.max(rules.fewest, Math.round(Math.PI * (width + depth) / 2 / (piece * rules.around))) : 4;
  const breadth = (across, along, angle) => sides ? (across + along) / 2 * Math.sin(Math.PI / count) : Math.abs(Math.cos(angle)) * across + Math.abs(Math.sin(angle)) * along;
  return Array.from({ length: count }, (_, k) => {
    const angle = k / count * Math.PI * 2;
    const [x, z] = [Math.sin(angle), Math.cos(angle)];
    const from = new Vector3(x * width / 2, 0, z * depth / 2);
    return {
      from, along: new Vector3(z, 0, -x), rise: new Vector3(x * width * wide / 2, height, z * depth * deep / 2).sub(from),
      breadth: [breadth(width, depth, angle), breadth(width * wide, depth * deep, angle)], bulge: sides ? Math.tan(Math.PI / count / 2) / 2 : 0,
    };
  });
};

const capOf = (width, y, depth) => ({ from: new Vector3(0, y, depth / 2), along: east, rise: new Vector3(0, 0, -depth), breadth: [width, width], bulge: 0 });

const cut = ({ from, along, rise, breadth: [low, high], bulge }, piece) => {
  const slant = rise.length();
  const columns = bulge ? 1 : Math.max(Math.round((low + high) / 2 / piece), 1);
  const rows = Math.max(Math.round(slant / (bulge ? piece / rules.around : piece)), 1);
  const turn = face(along, rise.clone().normalize());
  return Array.from({ length: columns * rows }, (_, i) => {
    const share = (Math.floor(i / columns) + 0.5) / rows;
    const width = lerp(low, high, share) / columns;
    const size = [width, slant / rows, bulge * width];
    return { kind: 'plate', at: from.clone().addScaledVector(rise, share).addScaledVector(along, (i % columns - (columns - 1) / 2) * width), turn, size, tall: slant, area: size[0] * size[1] };
  });
};

const partsOf = (shape, piece, hasLid) => {
  const { size, top: [wide, deep] = [1, 1], sides, lump } = shape;
  const [width, height, depth] = size;
  const middle = new Vector3(0, height / 2, 0);
  const thin = size.map(length => length < rules.thin);
  if (lump !== undefined) return [{ kind: 'lump', at: middle, turn: new Quaternion(), size, area: width * height }];
  if (thin.filter(Boolean).length > 1) {
    const order = [0, 1, 2].map(k => (size.indexOf(Math.max(...size)) + k) % 3);
    return [{ kind: 'bar', at: middle, turn: face(axes[order[0]], axes[order[1]]), size: order.map(k => size[k]), area: size[order[0]] * rules.thin / 2 }];
  }
  const lid = (y, across, along, thick) => ({ kind: 'lid', at: new Vector3(0, y, 0), turn: face(...lying), size: [across, along, Math.max(thick, across * rules.bent)], area: 0 });
  if (sides && hasLid && (thin[1] || height < width * 0.6 && wide < 0.5)) return [lid(height / 2, width, depth, height)];
  if (thin[1]) return cut(capOf(width, height, depth), piece);
  const walls = wallsOf(shape, piece);
  if (!sides && (thin[0] || thin[2])) return cut({ ...walls[thin[0] ? 1 : 0], from: new Vector3(), rise: new Vector3(0, height, 0) }, piece);
  const covered = [width * wide, depth * deep];
  const roof = !(wide && deep) ? [] : sides && hasLid ? [lid(height, ...covered, 0)] : cut(capOf(covered[0] * (sides ? 0.7 : 1), height, covered[1] * (sides ? 0.7 : 1)), piece);
  return [...walls.flatMap(wall => cut(wall, piece)), ...roof];
};

export const materialOf = (id, { material, top, sides } = {}) => {
  const { skin = 'building', material: own = skins[skin].material } = models[id];
  const isRoof = !material && !sides && top?.includes(0);
  return material ?? (isRoof && materials[own].roof || own);
};

export const breakModel = (id, box, most) => {
  const shapes = shapesOf(id, box);
  const shatter = piece => shapes.flatMap((shape, i) => {
    const material = materialOf(id, shape);
    const yaw = new Quaternion().setFromAxisAngle(up, shape.turn ?? 0);
    return partsOf(shape, piece, materials[material].lid).flatMap(({ at, turn, ...part }) => {
      at.applyQuaternion(yaw).add(spot.set(...shape.at));
      const whole = yaw.clone().multiply(turn);
      const outside = south.clone().applyQuaternion(whole).multiplyScalar(part.kind === 'lid' ? 0 : 0.05).add(at);
      if (at.y < 0 || shapes.some((other, k) => k !== i && holds(other, outside))) return [];
      return [{ ...part, material, at, turn: whole, isLow: part.kind === 'plate' && at.y - part.size[1] / 2 < 1 && up.clone().applyQuaternion(whole).y > 0.7 }];
    });
  });
  const surface = shatter(rules.smallest * 2).reduce((sum, { area }) => sum + area, 0);
  const piece = Math.max(rules.smallest, Math.sqrt(surface / most));
  let due = 1;
  return shatter(piece).filter(({ kind, area }) => {
    if (kind === 'lid') return true;
    due += area / piece ** 2;
    if (due < 1) return false;
    due = Math.min(due - 1, 1);
    return true;
  }).slice(0, most);
};
