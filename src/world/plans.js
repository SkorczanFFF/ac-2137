import { Box3, Plane, Vector3 } from 'three';
import { rooms as rules } from '../config/destruction.js';
import { facesOf } from '../models/geometry.js';

const step = 0.5;
const skin = 0.05;
const beside = new Vector3();

const solidsOf = ({ index, attributes: { position } }, shapes, sunk) => {
  if (!shapes) return [Array.from({ length: index.count / 3 }, (_, i) => [0, 1, 2].map(k => new Vector3().fromBufferAttribute(position, index.getX(i * 3 + k))))];
  const solids = shapes.map(shape => facesOf(shape).map(({ points }) => points));
  const outline = new Box3().setFromPoints(solids.flat(2));
  const origin = outline.getCenter(new Vector3()).setY(outline.min.y + sunk);
  solids.flat(2).forEach(point => point.sub(origin));
  return solids;
};

export const isPitched = ({ top = [1, 1] }) => Math.min(...top) < rules.attic.taper;

const overlap = (low, high, start, length) => Math.max(Math.min(high, start + length) - Math.max(low, start), 0);
const sideOf = (at, low, high) => Math.sign(Math.round(at - (low + high) / 2));

const measureSpans = (solids, lowest, min, columns, rows) => {
  const spans = Array.from({ length: columns * rows }, () => []);
  for (const faces of solids) {
    const known = new Map();
    for (const [a, b, c] of faces) {
      const area = (b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z);
      if (Math.abs(area) < 0.001) continue;
      const [left, right] = [Math.min(a.x, b.x, c.x), Math.max(a.x, b.x, c.x)].map(x => Math.round((x - min.x) / step));
      const [front, back] = [Math.min(a.z, b.z, c.z), Math.max(a.z, b.z, c.z)].map(z => Math.round((z - min.z) / step));
      for (let row = front; row < Math.min(back, rows); row++) {
        for (let column = left; column < Math.min(right, columns); column++) {
          const [x, z] = [min.x + (column + 0.5) * step - a.x, min.z + (row + 0.5) * step - a.z];
          const u = (x * (c.z - a.z) - (c.x - a.x) * z) / area;
          const v = ((b.x - a.x) * z - x * (b.z - a.z)) / area;
          if (u < 0 || v < 0 || u + v > 1) continue;
          const cell = row * columns + column;
          if (!known.has(cell)) {
            known.set(cell, [lowest, -Infinity]);
            spans[cell].push(known.get(cell));
          }
          const span = known.get(cell);
          const y = a.y + (b.y - a.y) * u + (c.y - a.y) * v;
          span[0] = Math.min(span[0], y);
          span[1] = Math.max(span[1], y);
        }
      }
    }
  }
  return spans;
};

const divide = ({ apart, things = [], floor = true, ...space }, rise, most) => {
  const from = space.from ?? [0, 0, 0];
  const to = most.map((count, k) => Math.min(space.to?.[k] ?? count, count - 1));
  const split = { floors: [1], shafts: [0, 2] }[apart] ?? [];
  return split.reduce((list, axis) => list.flatMap(part => Array.from({ length: to[axis] - from[axis] + 1 }, (_, k) => {
    const [low, high] = [part.from, part.to].map(end => end.with(axis, from[axis] + k));
    return { from: low, to: high, floor, things: axis === 1 ? things.map(({ at: [x, y, z], ...thing }) => ({ ...thing, at: [x, y + k * rise, z] })) : things };
  })), [{ from, to, floor, things }]);
};

export const createPlan = (geometry, { shapes, sunk = 0, structure: { storey: rise = rules.storey, rooms: grid = [], core = [], splits, open = [], ...look } = {} } = {}) => {
  const { min, max } = geometry.boundingBox;
  const size = max.clone().sub(min);
  const [columns, rows] = [size.x, size.z].map(length => Math.ceil(length / step));
  const solids = solidsOf(geometry, shapes, sunk);
  const spans = measureSpans(solids, shapes ? Infinity : 0, min, columns, rows);
  const [across, deep] = [size.x, size.z].map((length, k) => grid[k] ?? Math.max(Math.round(length / rules.width), 2));
  const [width, depth] = [size.x / across, size.z / deep];
  const halves = splits ?? (across > 1 ? [Math.round(across / 2)] : []);
  const spansAt = (x, z) => spans[Math.floor((z - min.z) / step) * columns + Math.floor((x - min.x) / step)] ?? [];
  const isSolid = (x, y, z) => spansAt(x, z).some(([low, high]) => y >= low && y < high);
  const topAt = (x, z) => Math.max(...spansAt(x, z).map(([, high]) => high));

  const createRoom = (column, storey, row, last) => {
    const floor = storey * rise;
    const isCore = core.some(([x, z]) => x === column && z === row);
    const part = halves.filter(start => start <= column).length;
    const places = [];
    let spots = 0;
    for (let x = min.x + column * width + step / 2; x < min.x + (column + 1) * width; x += step) {
      for (let z = min.z + row * depth + step / 2; z < min.z + (row + 1) * depth; z += step) {
        spots += 1;
        if (isSolid(x, floor + rise / 2, z)) places.push([x, last ? topAt(x, z) : 0, z]);
      }
    }
    const [x, top, z] = [0, 1, 2].map(axis => places.reduce((sum, place) => sum + place[axis], 0) / places.length);
    const [halfX, halfZ] = [[0, x], [2, z]].map(([axis, middle]) => Math.sqrt(3 * places.reduce((sum, place) => sum + (place[axis] - middle) ** 2, 0) / places.length));
    const weight = places.length / spots;
    if (weight < rules.solid) return { column, storey, row, part, weight: 0, box: new Box3(new Vector3(min.x + column * width, floor, min.z + row * depth), new Vector3(min.x + (column + 1) * width, floor + rise, min.z + (row + 1) * depth)) };
    return { column, storey, row, part, weight, isCore, box: new Box3(new Vector3(x - halfX, floor, z - halfZ), new Vector3(x + halfX, last ? top : floor + rise, z + halfZ)) };
  };
  const layStorey = (storey, last) => Array.from({ length: across * deep }, (_, i) => createRoom(i % across, storey, Math.floor(i / across), last));

  const levels = [];
  for (let level = layStorey(0, false); !levels.length || level.some(({ weight }) => weight); level = layStorey(levels.length, false)) levels.push(level);
  const storeys = levels.length;
  const rooms = [...levels.slice(0, -1), layStorey(storeys - 1, true)].flat();
  const indexOf = (column, storey, row) => column < 0 || row < 0 || storey < 0 || column >= across || row >= deep || storey >= storeys ? -1 : column + across * (row + deep * storey);

  const roofs = solids.filter((_, k) => shapes && !shapes[k].fine && isPitched(shapes[k])).map(faces => {
    const { min: low, max: high } = new Box3().setFromPoints(faces.flat());
    return { low, high, eave: Math.floor(low.y / rise + 0.1) };
  }).sort((a, b) => a.eave - b.eave);
  const quarters = new Map();
  for (const { column, row } of levels[0]) {
    const [x, z] = [min.x + column * width, min.z + row * depth];
    const highest = levels.findLastIndex(level => level[column + across * row].weight);
    const roof = roofs.find(({ low, high, eave }) => highest >= eave && highest < eave + rules.attic.storeys
      && overlap(low.x, high.x, x, width) * overlap(low.z, high.z, z, depth) >= width * depth / 2);
    if (!roof) continue;
    const { low, high, eave } = roof;
    const key = [roofs.indexOf(roof), sideOf(x + width / 2, low.x, high.x), sideOf(z + depth / 2, low.z, high.z)].join();
    const quarter = quarters.get(key) ?? [];
    quarters.set(key, quarter);
    for (let storey = eave; storey < Math.min(eave + rules.attic.storeys, storeys); storey++) quarter.push(indexOf(column, storey, row));
  }
  rooms.forEach((room, i) => {
    const above = indexOf(room.column, room.storey + 1, room.row);
    Object.assign(room, { together: [i], isCore: Boolean(room.isCore && rooms[above]?.weight) });
  });
  quarters.forEach(quarter => quarter.sort((a, b) => a - b).forEach(i => Object.assign(rooms[i], { together: quarter, isAttic: true })));

  const spaces = open.flatMap(space => divide(space, rise, [across, storeys, deep]));
  spaces.forEach(({ from, to }, space) => {
    for (const room of rooms) {
      const { column, storey, row } = room;
      if ([column, storey, row].every((at, k) => at >= from[k] && at <= to[k])) room.space = space;
    }
  });
  rooms.forEach((room, i) => {
    const under = rooms[i - across * deep];
    room.foot = room.space !== undefined && under?.space === room.space ? under.foot : i;
  });

  const hulls = spaces.length ? solids.map(faces => faces.map(face => new Plane().setFromCoplanarPoints(...face))) : [];

  const starts = [0, ...halves, across];
  const parts = starts.slice(1).map((last, index) => {
    const first = starts[index];
    const [low, high] = [min.clone().setX(min.x + first * width), max.clone().setX(min.x + last * width)];
    const floors = 1 + Math.max(...rooms.map(({ part, weight, storey }) => part === index && weight ? storey : -1));
    return { index, first, last, min: low, max: high, middle: low.clone().add(high).setY(0).multiplyScalar(0.5), storeys: floors, top: floors === storeys ? max.y : floors * rise };
  });

  return {
    rooms, parts, storeys, walls: 1 + Math.max(...rooms.map(({ weight, isAttic, storey }) => weight && !isAttic ? storey : -1)), across, deep, width, depth, rise, look, spaces, min, max,
    top: max.y,
    weight: rooms.reduce((sum, { weight }) => sum + weight, 0),
    reach: size.length() / 2,
    beside: ({ column, storey, row }, x, y, z) => indexOf(column + x, storey + y, row + z),
    isRoof: ({ x, y, z }) => y > topAt(x, z) - rules.roof,
    isInside(point, normal) {
      const [behind, ahead] = [-skin, skin].map(step => {
        const { x, y, z } = beside.copy(point).addScaledVector(normal, step);
        return hulls.some(hull => hull.every(plane => plane.distanceToPoint(beside) < 0)) ? rooms[this.cellAt(x, y, z)].space : undefined;
      });
      return behind !== undefined && behind === ahead;
    },
    cellAt: (x, y, z) => indexOf(...[(x - min.x) / width, y / rise + 0.01, (z - min.z) / depth].map((place, axis) => Math.min(Math.max(Math.floor(place), 0), [across, storeys, deep][axis] - 1))),
    roomHit(point) {
      const i = this.roomAt(point);
      const under = i < 0 || rooms[i].weight ? i : this.beside(rooms[i], 0, -1, 0);
      return rooms[under]?.weight ? under : i;
    },
    roomAt({ x, y, z }) {
      if (!isSolid(x, y, z)) return -1;
      return indexOf(Math.floor((x - min.x) / width), Math.min(Math.floor(y / rise), storeys - 1), Math.floor((z - min.z) / depth));
    },
  };
};
