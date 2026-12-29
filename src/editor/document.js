import { emit } from '../core/events.js';
import { read, write } from '../core/storage.js';
import { isContract } from '../missions/order.js';
import { keepMarks } from './marks.js';
import { refuse, structureOf } from './problems.js';
import { withWords } from './words.js';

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
  history = [JSON.stringify(withWords(data))];
  index = 0;
  Object.assign(doc, { data: JSON.parse(history[0]), source });
  show();
  emit('opened', doc.data);
};

export const keepSource = source => {
  doc.source = source;
  show();
};

export const commit = () => {
  const before = JSON.parse(history[index]);
  keepMarks(before, doc.data);
  const next = JSON.stringify(doc.data);
  if (next === history[index]) return;
  const problems = structureOf(doc.data);
  if (problems.length && !structureOf(before).length) {
    refuse(problems, doc.data);
    travel(0);
    return;
  }
  history = [...history.slice(Math.max(index + 2 - depth, 0), index + 1), next];
  index = history.length - 1;
  show();
};

export const change = action => () => {
  action();
  commit();
};

export const canTravel = step => Boolean(history[index + step]);

export const travel = step => {
  if (!canTravel(step)) return;
  index += step;
  doc.data = JSON.parse(history[index]);
  show();
};

// A contract used to be a mission with nobody in it. Files and drafts from that time still open.
export const renewed = data => {
  const { mission } = data;
  if (!mission?.goal || !isContract(mission) || mission.objects) return data;
  const { victims, groups, vehicles, ...rest } = mission;
  return groups?.length || vehicles?.length ? data : { ...data, mission: { objects: [], ...rest } };
};

export const readDraft = () => {
  const { source, ...data } = stores.map(store => read('draft', store)).find(({ map }) => map) ?? {};
  return { data: renewed(data), source };
};
