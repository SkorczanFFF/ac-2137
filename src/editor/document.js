import { emit } from '../core/events.js';
import { read, write } from '../core/storage.js';
import { keepMarks } from './marks.js';

const depth = 100;
let history = [];
let index = 0;

export const doc = { data: null };

const show = () => {
  write('draft', doc.data);
  emit('document', doc.data);
};

export const openDocument = data => {
  history = [JSON.stringify(data)];
  index = 0;
  doc.data = JSON.parse(history[0]);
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

export const readDraft = () => read('draft');
