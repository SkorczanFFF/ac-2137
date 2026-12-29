import { areaOf } from '../missions/order.js';
import { watersOf } from '../world/polygon.js';
import { lakeOf } from './floods.js';
import { tints } from './items.js';
import { pathOf } from './marks.js';
import { outlines } from './outlines.js';
import { session } from './session.js';
import { carsOf, waysOf } from './unit-handles.js';
import { toScreen, view } from './view.js';
import { squallOf, squallReach } from './weather.js';

const faint = 0.35;
const labelScale = 10;
const ringSize = 17;
const arrow = { size: 14, spread: 2.5 };
const lens = { radius: 52, zoom: 2, lift: 100 };
const page = getComputedStyle(document.body);
const [ink, shade] = ['--ink', '--pad'].map(name => page.getPropertyValue(name));

const shapes = {
  square: (pen, x, y, size) => pen.rect(x - size, y - size, size * 2, size * 2),
  dot: (pen, x, y, size) => pen.arc(x, y, size, 0, Math.PI * 2),
  ring: (pen, x, y, size) => {
    pen.arc(x, y, size + 2, 0, Math.PI * 2);
    shapes.plus(pen, x, y, size);
  },
  plus: (pen, x, y, size) => {
    pen.moveTo(x - size, y);
    pen.lineTo(x + size, y);
    pen.moveTo(x, y - size);
    pen.lineTo(x, y + size);
  },
  friendly: (pen, x, y, size) => pen.rect(x - size * 1.5, y - size * 1.5, size * 3, size * 3),
  neutral: (pen, x, y, size) => pen.arc(x, y, size * 1.8, 0, Math.PI * 2),
  hostile: (pen, x, y, size) => {
    pen.moveTo(x, y - size * 2);
    pen.lineTo(x + size * 2, y);
    pen.lineTo(x, y + size * 2);
    pen.lineTo(x - size * 2, y);
    pen.closePath();
  },
  car: (pen, x, y, size) => pen.rect(x - size * 1.8, y - size, size * 3.6, size * 2),
  flag: (pen, x, y, size) => {
    pen.moveTo(x, y);
    pen.lineTo(x, y - size * 4);
    pen.lineTo(x + size * 2.4, y - size * 3);
    pen.lineTo(x, y - size * 2);
  },
  moon: (pen, x, y, size) => {
    pen.arc(x, y, size * 2, 0.8, Math.PI * 2 - 0.8);
    pen.quadraticCurveTo(x - size, y, x + size * 2 * Math.cos(0.8), y + size * 2 * Math.sin(0.8));
  },
  start: (pen, x, y, size) => {
    pen.moveTo(x - size, y - size * 1.6);
    pen.lineTo(x + size * 2, y);
    pen.lineTo(x - size, y + size * 1.6);
    pen.closePath();
  },
  finish: (pen, x, y, size) => {
    pen.arc(x, y, size * 2, 0, Math.PI * 2);
    pen.moveTo(x + size, y);
    pen.arc(x, y, size, 0, Math.PI * 2);
  },
};

export const createOverlay = canvas => {
  const ground = document.querySelector('#ground');
  const pen = canvas.getContext('2d');

  const trace = (points, closed) => {
    pen.beginPath();
    points.forEach((point, i) => pen[i ? 'lineTo' : 'moveTo'](...toScreen(point)));
    if (closed) pen.closePath();
    pen.stroke();
  };

  const traceLine = points => trace(pathOf(points).samples.map(({ x, z }) => [x, z]));

  const circle = ([x, z], radius) => {
    pen.beginPath();
    pen.arc(...toScreen([x, z]), radius / view.scale, 0, Math.PI * 2);
    pen.stroke();
  };

  const write = (text, x, y) => {
    pen.lineWidth = 4;
    pen.setLineDash([]);
    pen.strokeStyle = shade;
    pen.strokeText(text, x, y);
    pen.fillText(text, x, y);
  };

  const style = (tint, alpha = 1, dash = [], width = 1.5) => {
    pen.strokeStyle = pen.fillStyle = tint;
    pen.globalAlpha = alpha;
    pen.lineWidth = width;
    pen.setLineDash(dash);
  };

  const channel = (points, width, alpha) => {
    style(tints.water, alpha * 0.3, [], width / view.scale);
    trace(points);
    style(tints.water, alpha);
    trace(points);
    points.slice(1).forEach(([x, z], i) => {
      const [fromX, fromZ] = points[i];
      const heading = Math.atan2(x - fromX, z - fromZ);
      const [tipX, tipZ] = [fromX + (x - fromX) * 0.75, fromZ + (z - fromZ) * 0.75];
      trace([-1, 0, 1].map(side => side ? [tipX + Math.sin(heading + side * arrow.spread) * arrow.size * view.scale, tipZ + Math.cos(heading + side * arrow.spread) * arrow.size * view.scale] : [tipX, tipZ]));
    });
  };

  const base = ({ map, mission }, layer) => {
    const strength = name => name === layer ? 1 : faint;
    const half = map.size / 2;
    style(ink, 0.6);
    trace([[-half, -half], [half, -half], [half, half], [-half, half]], true);
    style(ink, layer === 'map' ? 1 : 0.5, [8, 8]);
    circle([0, 0], areaOf(mission, map));
    style(ink, strength('roads'));
    for (const { points } of Object.values(map.roads)) traceLine(points);
    style(ink, strength('roads'), [2, 4]);
    Object.values(map.rails ?? {}).forEach(traceLine);
    style(tints.water, strength('terrain'));
    watersOf(map).forEach(points => trace(points, true));
    style(tints.water, strength('terrain'), [2, 4]);
    Object.values(map.waterways ?? {}).forEach(traceLine);
    for (const [kind, { tint }] of Object.entries(outlines)) {
      for (const { points, level, depth } of Object.values(map[kind] ?? {})) {
        style(tint, strength('terrain'), level !== undefined && !depth ? [6, 6] : []);
        trace(points, true);
      }
    }
    style(ink, strength('terrain'), [4, 5]);
    if (layer === 'terrain') map.stamps.forEach(({ x, z, radius }) => circle([x, z], radius));
    style(tints.plants, 1, [4, 5]);
    if (layer === 'plants') map.vegetation.forEach(({ zone }) => zone && circle(zone, zone[2]));
    if (layer !== 'units' && layer !== 'mission') return;
    for (const { points, width } of [...mission.breaks ?? [], ...(mission.floods ?? []).flatMap(({ pours }) => pours ?? [])]) channel(points, width, strength('mission'));
    for (const [name, { at, radius }] of Object.entries(mission.marks ?? {})) {
      style(ink, strength('mission'), [2, 3]);
      circle(at, radius);
      const [x, y] = toScreen(at);
      if (layer === 'units' && view.scale < labelScale) write(name, x + 14, y - 8);
    }
  };

  const flooded = (data, selected) => {
    if (!selected?.startsWith('floods.')) return;
    const lake = lakeOf(data, data.mission.floods[selected.split('.')[1]]);
    style(tints.water, 1, [], 2.5);
    if (lake) trace(lake.points, true);
  };

  const band = ({ turn, width }, { size, area }) => {
    const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
    const spot = (along, across) => [sin * along + cos * across, cos * along - sin * across];
    style(tints.water, 1, [10, 6]);
    trace([spot(-width / 2, -size), spot(-width / 2, size), spot(width / 2, size), spot(width / 2, -size)], true);
    pen.globalAlpha = 0.14;
    pen.fill();
    style(tints.water, 1, [], 2.5);
    const far = area * squallReach;
    trace([spot(-far, 0), spot(far, 0)]);
    trace([spot(far * 0.86, -far * 0.08), spot(far, 0), spot(far * 0.86, far * 0.08)]);
  };

  const outline = ({ at: [x, z], model, turn, side }, footprint) => {
    const [left, back, right, front] = footprint(model);
    const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
    trace([[left, back], [right, back], [right, front], [left, front]].map(([a, b]) => [x + a * cos + b * sin, z - a * sin + b * cos]), true);
    if (side === undefined) return;
    pen.strokeStyle = tints.hostile;
    trace([[x, z], [x + Math.sin(side) * front, z + Math.cos(side) * front]]);
  };

  const drawHandle = (handle, selected, footprint, owners) => {
    const chosen = handle.owner !== null && handle.owner === selected;
    const tint = chosen ? tints.chosen : handle.tint ?? ink;
    const [x, y] = toScreen(handle.at);
    if (handle.line) {
      style(tint, chosen ? 1 : 0.5, [3, 4]);
      trace([owners.get(handle.owner).at, handle.at]);
    }
    style(tint, 1, [], chosen ? 2.5 : 1.5);
    if (handle.shape === 'footprint') outline(handle, footprint);
    if (handle.train) carsOf(handle, footprint).forEach(car => outline(car, footprint));
    const tiny = handle.shape === 'footprint';
    pen.beginPath();
    (shapes[handle.shape] ?? shapes.dot)(pen, x, y, tiny ? 2.5 : handle.shape === 'plus' ? 4 : 5);
    if (handle.shape !== 'plus' && handle.shape !== 'ring' && !tiny) {
      pen.globalAlpha = chosen ? 0.5 : 0.25;
      pen.fill();
      pen.globalAlpha = 1;
    }
    pen.stroke();
    if (handle.id === selected) {
      pen.beginPath();
      pen.arc(x, y, ringSize, 0, Math.PI * 2);
      pen.stroke();
    }
    const label = [handle.label, handle.late === undefined ? null : `${handle.late} s`].filter(Boolean).join(' · ');
    if (label && view.scale < labelScale) write(label, x + 14, y - 8);
  };

  const magnify = ([x, y]) => {
    const { radius, zoom, lift } = lens;
    const [left, top] = y > lift + radius * 2 ? [x, y - lift] : [x + (x > view.width / 2 ? -lift : lift), y];
    const ratio = canvas.width / view.width;
    const reach = radius / zoom;
    pen.save();
    style(ink, 1);
    pen.beginPath();
    pen.arc(left, top, radius, 0, Math.PI * 2);
    pen.stroke();
    pen.clip();
    for (const image of [ground, canvas]) pen.drawImage(image, (x - reach) * ratio, (y - reach) * ratio, reach * 2 * ratio, reach * 2 * ratio, left - radius, top - radius, radius * 2, radius * 2);
    pen.restore();
  };

  return {
    resize(ratio) {
      canvas.width = view.width * ratio;
      canvas.height = view.height * ratio;
      pen.setTransform(ratio, 0, 0, ratio, 0, 0);
      pen.font = page.font;
      pen.lineJoin = 'round';
    },
    draw({ data, layer, selected, handles, footprint, ghost }) {
      pen.clearRect(0, 0, view.width, view.height);
      base(data, layer);
      flooded(data, selected);
      const squall = squallOf(data, layer, selected);
      if (squall) band(squall, data.map);
      const owners = new Map(handles.filter(({ id, owner }) => id === owner).map(handle => [handle.id, handle]));
      if (layer === 'units') {
        data.mission.groups.forEach(({ at, radius }, i) => {
          style(owners.get(`groups.${i}`).tint, 0.8, [4, 5]);
          circle(at, radius);
        });
        for (const { path, tint, dash } of waysOf(data, selected)) {
          style(tint, 0.6, dash);
          trace(path.samples.map(({ x, z }) => [x, z]));
        }
      }
      if (ghost) {
        style(ink);
        trace(ghost);
        handles = [...handles, ...ghost.map(at => ({ id: 'ghost', owner: 'ghost', at, shape: 'square' }))];
      }
      [...handles].reverse().forEach(handle => drawHandle(handle, selected, footprint, owners));
      pen.globalAlpha = 1;
      const held = handles.find(({ id }) => id === session.held);
      if (held) magnify(toScreen(held.at));
    },
  };
};
