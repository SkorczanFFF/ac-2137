import { commit, doc } from './document.js';
import { button, iconButton, make, refill } from './dom.js';
import { copyItem, locate, removeItem } from './items.js';
import { nameOf, placeOf } from './names.js';
import { session, updateSession } from './session.js';
import { t } from './texts.js';
import { view } from './view.js';

export const select = id => {
  const { value } = locate(doc.data, id);
  if (value === undefined) return;
  const at = Array.isArray(value) ? value : value.at ?? value.zone ?? (value.x === undefined ? null : [value.x, value.z]);
  if (at) Object.assign(view, { x: at[0], z: at[1] });
  updateSession({ selected: id, tool: null, open: true, moved: true });
};

export const selectPath = path => {
  const { layer, selected, at } = placeOf(doc.data, path);
  if (at) Object.assign(view, { x: at[0], z: at[1] });
  updateSession({ layer, selected, tool: null, open: true, moved: true });
};

export const removeSelected = () => {
  if (!session.selected || !removeItem(doc.data, session.selected)) return;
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
      button(t(selected.split('.').length > 2 ? 'removePoint' : 'remove'), removeSelected, { className: 'risky', disabled: !works(removeItem), data: { key: 'Del' } }),
      iconButton('close', t('deselect'), () => updateSession({ selected: null }), { data: { key: 'Esc' } }),
    );
  },
});
