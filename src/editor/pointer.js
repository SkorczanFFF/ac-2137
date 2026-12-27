import { commit, doc, travel } from './document.js';
import { handlesOf, layers } from './items.js';
import { session, updateSession } from './session.js';
import { limits } from './validate.js';
import { pan, toScreen, toWorld, view, zoomAt } from './view.js';

const slack = 5;
const grips = { mouse: 12, pen: 16, touch: 24 };
const wheelSpeed = 0.0015;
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
    for (const handle of handlesOf(doc.data, layer, session.selected)) {
      const [x, y] = toScreen(handle.at);
      const [left, back, right, front] = handle.model ? footprint(handle.model) : [0, 0, 0, 0];
      const body = Math.min(right - left, front - back) / 2 / view.scale;
      const gap = Math.max(Math.hypot(x - px, y - py) - body, 0);
      if (gap > grips[type]) continue;
      const score = handle.id !== handle.owner && !handle.insert ? gap - grips[type] : gap;
      if (score >= lowest) continue;
      lowest = score;
      best = handle;
    }
    return best;
  };

  const drag = spot => {
    if (grab.insert) {
      grab.id = grab.insert();
      grab.owner = grab.id;
      grab.insert = null;
      updateSession({ selected: grab.id });
    }
    handlesOf(doc.data, session.layer, session.selected).find(({ id }) => id === grab.id)?.move(...aim(spot));
    redraw();
  };

  const click = (spot, type) => {
    if (session.tool) return session.tool.place(...aim(spot));
    if (grab.insert) {
      updateSession({ selected: grab.insert() });
      return commit();
    }
    if (grab.id) return updateSession({ selected: grab.owner });
    const layer = layers.find(name => pick(name, spot, type)?.owner);
    return updateSession(layer ? { layer, selected: pick(layer, spot, type).owner } : { selected: null });
  };

  canvas.addEventListener('pointerdown', event => {
    canvas.setPointerCapture(event.pointerId);
    document.activeElement?.blur();
    fingers.set(event.pointerId, place(event));
    if (fingers.size > 1) {
      if (grab?.moved && grab.id) travel(0);
      grab = null;
      return;
    }
    const spot = place(event);
    const hit = event.button || session.tool ? null : pick(session.layer, spot, event.pointerType);
    grab = { origin: spot, last: spot, moved: false, button: event.button, id: hit?.id, owner: hit?.owner, insert: hit?.insert };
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
    grab.moved ||= Math.hypot(spot[0] - grab.origin[0], spot[1] - grab.origin[1]) > slack;
    if (!grab.moved) return;
    if (grab.id) drag(spot);
    else {
      pan(spot[0] - grab.last[0], spot[1] - grab.last[1]);
      redraw(true);
    }
    grab.last = spot;
  });

  canvas.addEventListener('pointerup', event => {
    fingers.delete(event.pointerId);
    if (!grab) return;
    const { moved, id, owner, button } = grab;
    if (moved && id) {
      updateSession({ selected: owner });
      commit();
    } else if (!moved && !button) click(place(event), event.pointerType);
    grab = null;
  });

  canvas.addEventListener('pointercancel', event => {
    fingers.delete(event.pointerId);
    if (grab?.moved && grab.id) travel(0);
    grab = null;
  });

  canvas.addEventListener('contextmenu', event => event.preventDefault());
  canvas.addEventListener('wheel', event => {
    event.preventDefault();
    zoomAt(...place(event), Math.exp(event.deltaY * wheelSpeed));
    onHover(aim(place(event)));
    redraw(true);
  }, { passive: false });
};
