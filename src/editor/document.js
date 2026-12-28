import { emit } from '../core/events.js';
import { read, write } from '../core/storage.js';
import { keepMarks } from './marks.js';
import { structureOf } from './problems.js';

const depth = 100;
const stores = ['sessionStorage', 'localStorage'];
let history = [];
let index = 0;

export const doc = { data: null, source: null, kept: true };

const show = () => {
  const draft = { ...doc.data, source: doc.source };
  doc.kept = !structureOf(doc.data).length && stores.map(store => write('draft', draft, store)).every(Boolean);
  emit('document', doc.data);
};

export const openDocument = (data, source = null) => {
  history = [JSON.stringify(data)];
  index = 0;
  Object.assign(doc, { data: JSON.parse(history[0]), source });
  show();
  emit('opened', doc.data);
};

export const commit = () => {
  keepMarks(JSON.parse(history[index]), doc.data);
  const next = JSON.stringify(doc.data);
  if (next === history[index]) return;
  history = [...history.slice(Math.max(index + 2 - depth, 0), index + 1), next];
  index = history.length - 1;
  show();
};

export const canTravel = step => Boolean(history[index + step]);

export const travel = step => {
  if (!canTravel(step)) return;
  index += step;
  doc.data = JSON.parse(history[index]);
  show();
};

export const readDraft = () => {
  const { source, ...data } = stores.map(store => read('draft', store)).find(({ map }) => map) ?? {};
  return { data, source };
};
