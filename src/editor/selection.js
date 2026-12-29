import { commit, doc } from './document.js';
import { button, iconButton, make, refill } from './dom.js';
import { lakeOf } from './floods.js';
import { copyItem, handlesOf, locate, removeItem } from './items.js';
import { nameOf, placeOf } from './names.js';
import { middleOf } from './outlines.js';
import { session, updateSession } from './session.js';
import { mayRemove } from './story.js';
import { t } from './texts.js';
import { spotOf } from './unit-handles.js';
import { fitView, view } from './view.js';

const roomAround = 1.5;

const zoomTo = points => {
  const { scale } = view;
  const [x, z] = middleOf(points);
  fitView([x, z], roomAround * Math.max(...points.map(([a, b]) => Math.hypot(a - x, b - z))));
  view.scale = Math.min(view.scale, scale);
};

export const select = id => {
  const { value } = locate(doc.data, id);
  if (value === undefined) return;
  const at = id.includes('.heights.') ? handlesOf(doc.data, 'roads', id).find(handle => handle.id === id).at : Array.isArray(value) ? value : spotOf(doc.data, value) ?? value.at ?? value.zone ?? (value.x === undefined ? null : [value.x, value.z]);
  if (at) Object.assign(view, { x: at[0], z: at[1] });
  const { points } = value.lake ? lakeOf(doc.data, value) ?? {} : value;
  if (points) zoomTo(points);
  updateSession({ selected: id, tool: null, open: true, moved: true });
};

export const selectPath = path => {
  const { layer, selected, at } = placeOf(doc.data, path);
  if (at) Object.assign(view, { x: at[0], z: at[1] });
  updateSession({ layer, selected, tool: null, open: true, moved: true });
};

export const removeSelected = async () => {
  if (!session.selected || !await mayRemove(session.selected) || !removeItem(doc.data, session.selected)) return;
  updateSession({ selected: null });
  commit();
};

export const copySelected = () => {
  const selected = session.selected && copyItem(doc.data, session.selected);
  if (!selected) return;
  updateSession({ selected });
  commit();
};

const works = action => Boolean(action(structuredClone(doc.data), session.selected));

export const createSelection = root => ({
  render() {
    const { selected, tool } = session;
    root.hidden = !selected || Boolean(tool);
    if (root.hidden) return;
    refill(root,
      make('strong', {}, nameOf(doc.data, selected)),
      button(t('edit'), () => selected === session.selected && select(selected), { className: 'edit' }),
      works(copyItem) && button(t('copy'), copySelected, { title: 'Ctrl+D' }),
      button(t(selected.split('.').length > 2 && !selected.startsWith('stages.') ? 'removePoint' : 'remove'), removeSelected, { className: 'risky', disabled: !works(removeItem), data: { key: 'Del' } }),
      iconButton('close', t('deselect'), () => updateSession({ selected: null }), { data: { key: 'Esc' } }),
    );
  },
});
