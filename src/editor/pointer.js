import { limits } from '../config/limits.js';
import { bindZoom } from '../core/zoom.js';
import { commit, doc, travel } from './document.js';
import { handlesOf, layersOf } from './items.js';
import { session, updateSession } from './session.js';
import { pan, toScreen, toWorld, view, zoomAt } from './view.js';

const slack = { mouse: 5, pen: 5, touch: 10 };
const grips = { mouse: 12, pen: 16, touch: 24 };
const cloth = 15;
const far = limits.size[1] / 2;

export const bindPointer = (canvas, { redraw, footprint, onHover }) => {
  const fingers = new Map();
  let grab = null;

  const place = ({ clientX, clientY }) => {
    const { left, top } = canvas.getBoundingClientRect();
    return [clientX - left, clientY - top];
  };

  const aim = spot => toWorld(...spot).map(value => Math.round(Math.min(Math.max(value, -far), far)));

  const pick = (layer, [px, py], type) => {
    let best = null;
    let lowest = Infinity;
    const handles = handlesOf(doc.data, layer, session.selected);
    for (const handle of handles) {
      const [x, y] = toScreen(handle.at);
      const main = handle.id !== handle.owner && !handle.insert && handles.find(({ id }) => id === handle.owner);
      if (main && Math.hypot(x - toScreen(main.at)[0], y - toScreen(main.at)[1]) < grips[type]) continue;
      const [left, back, right, front] = handle.model ? footprint(handle.model) : [0, 0, 0, 0];
      const body = Math.min(right - left, front - back) / 2 / view.scale;
      const gap = Math.max(Math.min(...[0, handle.shape === 'flag' ? cloth : 0].map(rise => Math.hypot(x - px, y - rise - py))) - body, 0);
      if (gap > grips[type]) continue;
      const score = main?.model ? gap - grips[type] : gap;
      if (score >= lowest) continue;
      lowest = score;
      best = handle;
    }
    return best;
  };

  const drag = ([px, py]) => {
    if (grab.insert) {
      grab.id = grab.insert();
      grab.owner = grab.id;
      grab.insert = null;
      updateSession({ selected: grab.id });
    }
    handlesOf(doc.data, session.layer, session.selected).find(({ id }) => id === grab.id)?.move(...aim([px + grab.shift[0], py + grab.shift[1]]));
    session.held = grab.touch ? grab.id : null;
    redraw(grab.touch);
  };

  const drop = () => {
    if (grab?.moved && grab.held) travel(0);
    grab = null;
    session.held = null;
  };

  const click = (spot, type) => {
    if (session.tool) return session.tool.place(...aim(spot));
    if (grab.insert) {
      updateSession({ selected: grab.insert() });
      return commit();
    }
    if (grab.id) return updateSession({ selected: grab.owner });
    const layer = layersOf(doc.data.mission).find(name => pick(name, spot, type)?.owner);
    return updateSession(layer ? { layer, selected: pick(layer, spot, type).owner } : { selected: null });
  };

  canvas.addEventListener('pointerdown', event => {
    canvas.setPointerCapture(event.pointerId);
    document.activeElement?.blur();
    fingers.set(event.pointerId, place(event));
    if (fingers.size > 1) return drop();
    const spot = place(event);
    const hit = event.button || session.tool ? null : pick(session.layer, spot, event.pointerType);
    const touch = event.pointerType === 'touch';
    const [x, y] = hit ? toScreen(hit.at) : spot;
    grab = {
      origin: spot, last: spot, moved: false, button: event.button, touch, shift: [x - spot[0], y - spot[1]],
      id: hit?.id, owner: hit?.owner, insert: hit?.insert, held: hit && (!touch || hit.owner === session.selected),
    };
    return undefined;
  });

  canvas.addEventListener('pointermove', event => {
    const spot = place(event);
    onHover(aim(spot));
    if (!fingers.has(event.pointerId)) {
      canvas.style.cursor = session.tool ? 'crosshair' : pick(session.layer, spot, event.pointerType) ? 'grab' : '';
      return;
    }
    if (fingers.size === 2) {
      const middle = () => [...fingers.values()].reduce(([x, y], [a, b]) => [x + a / 2, y + b / 2], [0, 0]);
      const spread = () => {
        const [a, b] = [...fingers.values()];
        return Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
      };
      const [before, width] = [middle(), spread()];
      fingers.set(event.pointerId, spot);
      const after = middle();
      pan(after[0] - before[0], after[1] - before[1]);
      zoomAt(...after, width / spread());
      redraw(true);
      return;
    }
    fingers.set(event.pointerId, spot);
    if (!grab) return;
    if (!grab.moved) {
      const [dx, dy] = [grab.origin[0] - spot[0], grab.origin[1] - spot[1]];
      const still = slack[event.pointerType] / Math.hypot(dx, dy);
      if (still >= 1) return;
      Object.assign(grab, { moved: true, shift: [grab.shift[0] + dx * still, grab.shift[1] + dy * still] });
    }
    if (grab.held) drag(spot);
    else {
      pan(spot[0] - grab.last[0], spot[1] - grab.last[1]);
      redraw(true);
    }
    grab.last = spot;
  });

  canvas.addEventListener('pointerup', event => {
    fingers.delete(event.pointerId);
    if (!grab) return;
    const { moved, held, owner, button } = grab;
    session.held = null;
    if (moved && held) {
      updateSession({ selected: owner });
      commit();
    } else if (!moved && !button) click(place(event), event.pointerType);
    grab = null;
  });

  canvas.addEventListener('pointercancel', event => {
    fingers.delete(event.pointerId);
    drop();
  });

  canvas.addEventListener('contextmenu', event => event.preventDefault());
  bindZoom(canvas, (factor, event) => {
    zoomAt(...place(event), factor);
    onHover(aim(place(event)));
    redraw(true);
  });
};
