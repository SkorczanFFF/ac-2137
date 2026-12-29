import { flight } from '../config/scene.js';
import { on } from '../core/events.js';
import { blockPageZoom } from '../core/zoom.js';
import { furnish } from '../maps/furnish.js';
import { templateId } from '../missions/index.js';
import { isContract } from '../missions/order.js';
import { bindKeys, createBar } from './bar.js';
import { doc, openDocument, readDraft } from './document.js';
import { untilReleased } from './dom.js';
import { openBuiltIn, rescueDraft } from './files.js';
import { handlesOf, layersOf, locate } from './items.js';
import { createOverlay } from './overlay.js';
import { createPanel } from './panel.js';
import { bindPointer } from './pointer.js';
import { structureOf } from './problems.js';
import { session, updateSession } from './session.js';
import { t } from './texts.js';
import { fitView, view } from './view.js';
import { createWorld } from './world.js';

const find = selector => document.querySelector(selector);
const [cover, stage, ground, marks] = ['#cover', '#stage', '#ground', '#marks'].map(find);
const world = createWorld(ground);
const overlay = createOverlay(marks);
const panel = createPanel(find('#panel'));
const bar = createBar({ bar: find('#bar'), tabs: find('#layers'), status: find('#status') });
const showForms = untilReleased(() => {
  bar.render();
  panel.render();
});
const stale = { frame: 0, ground: false, forms: false };

const draw = () => {
  stale.frame = 0;
  if (!doc.data) return;
  if (session.selected && locate(doc.data, session.selected).value === undefined) session.selected = null;
  if (stale.forms) showForms();
  if (stale.ground) world.render();
  const handles = handlesOf(doc.data, session.layer, session.selected);
  overlay.draw({ data: doc.data, layer: session.layer, selected: session.selected, handles, footprint: world.footprint, ghost: session.tool?.ghost });
  Object.assign(stale, { ground: false, forms: false });
};

const redraw = (moved = false, forms = false) => {
  stale.ground ||= moved;
  stale.forms ||= forms;
  stale.frame ||= requestAnimationFrame(draw);
};

const fail = error => {
  cover.hidden = false;
  cover.textContent = `${t('failed')}: ${error.message}`;
  throw error;
};

const rebuild = async ({ map, mission }) => {
  if (structureOf(doc.data).some(({ path }) => /^map\.|^mission\.objects/.test(path))) return;
  await world.show(furnish(map, mission));
  if (world.isBusy()) return;
  redraw(true, !cover.hidden);
  cover.hidden = true;
};

on('document', data => {
  if (world.isReady()) redraw(false, true);
  rebuild(data).catch(fail);
});
on('opened', ({ map, mission }) => {
  const layers = layersOf(mission);
  updateSession({ layer: layers.includes(session.layer) ? session.layer : layers.at(-1), selected: null, tool: null });
  fitView(...isContract(mission) ? [mission.objective, flight.site] : [[0, 0], map.area]);
});
on('session', ({ moved }) => {
  session.moved = false;
  if (world.isReady()) redraw(moved, true);
});
on('settings', () => redraw(false, true));

const measure = () => Object.assign(view, { width: stage.clientWidth || 1, height: stage.clientHeight || 1 });

new ResizeObserver(() => {
  measure();
  world.resize(devicePixelRatio);
  overlay.resize(devicePixelRatio);
  if (world.isReady()) draw(redraw(true));
}).observe(stage);

blockPageZoom();
bindPointer(marks, { redraw, footprint: world.footprint, onHover: bar.point });
bindKeys();
addEventListener('beforeunload', event => doc.kept || event.preventDefault());

measure();
const open = async () => {
  const { data, source } = readDraft();
  const problems = data.map ? structureOf(data) : [];
  if (data.map && !problems.length) return openDocument(data, source);
  if (problems.length) await rescueDraft(problems, data);
  return openBuiltIn(templateId);
};
open().catch(fail);
