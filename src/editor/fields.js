import { limits } from '../config/limits.js';
import { idPattern } from '../missions/validate.js';
import { commit, doc } from './document.js';
import { button, make } from './dom.js';
import { bound } from './items.js';
import { t } from './texts.js';

const wrap = (label, ...inputs) => make('label', { className: 'field' }, make('span', {}, label), ...inputs);
const tidy = (value, step) => Number((Math.round(value / step) * step).toFixed(4));
const largestNudge = 10;
const unfolded = new Set(['cardTitle']);
const nudgeFor = ([min, max]) => Math.min(largestNudge, 10 ** Math.floor(Math.log10((max - min) / 100)));

export const fine = { step: 0.1 };
export const precise = { step: 0.01 };
export const angle = { step: 1, factor: 180 / Math.PI, nudge: 15 };
export const named = (group, keys) => keys.map(key => [key, t(`${group}.${key}`)]);
export const title = text => make('h2', { className: 'plate' }, text);
export const note = text => make('p', {}, text);
export const row = (...items) => make('div', { className: 'row' }, ...items);
export const fold = (name, ...items) => make('details', { open: unfolded.has(name), ontoggle: ({ target }) => unfolded[target.open ? 'add' : 'delete'](name) }, make('summary', { className: 'plate' }, t(name)), ...items.flat(3));

export const numberField = (label, holder, key, range, { step = 1, factor = 1, nudge = Math.max(step, nudgeFor(range)), start } = {}) => {
  const isEmpty = () => start !== undefined && holder[key] === undefined;
  const shown = () => isEmpty() ? '' : tidy((holder[key] ?? 0) * factor, step / 10);
  const input = make('input', { type: 'number', step, min: factor === 1 ? range[0] : Math.ceil(range[0] * factor), max: factor === 1 ? range[1] : Math.floor(range[1] * factor), value: shown(), placeholder: start === undefined ? '' : t('noNumber') });
  input.onchange = () => {
    if (start !== undefined && !input.value) delete holder[key];
    else if (Number.isFinite(input.valueAsNumber)) holder[key] = tidy(bound(tidy(input.valueAsNumber, step) / factor, range), step / factor / 100);
    input.value = shown();
    commit();
  };
  const nudger = (sign, change) => button(sign, () => {
    input.valueAsNumber = isEmpty() ? start : shown() + change;
    input.onchange();
  }, { ariaLabel: `${label} ${sign}`, tabIndex: -1 });
  return wrap(label, input, nudger('−', -nudge), nudger('+', nudge));
};

export const metreField = (label, holder, key, path, options) => numberField(label, holder, key, [0, Math.floor(path.length)], options);

// An empty value means no field, so a number that can be 0 is not for this.
export const put = (holder, key, value) => {
  if (value) holder[key] = value;
  else delete holder[key];
};

export const choiceField = (label, value, options, set) => {
  const input = make('select', { onchange: async () => {
    await set(input.value);
    commit();
  } }, options.map(([key, text, disabled = false]) => make('option', { value: key, selected: key === value, disabled }, text)));
  return wrap(label, input);
};

export const yesNo = (label, isOn, set, { yes = t('yes'), blocked = false } = {}) => choiceField(label, isOn ? 'yes' : '', [['', t('no')], ['yes', yes, blocked && !isOn]], value => set(Boolean(value)));
export const optionField = (label, item, key, start, options) => yesNo(label, (item[key] ?? false) !== false, isOn => {
  if (isOn) item[key] = start();
  else delete item[key];
}, options);
export const switchField = (label, item, key) => optionField(label, item, key, () => true);

export const placeFields = (holder, x, z) => {
  const far = doc.data.map.size / 2 + limits.roadMargin;
  return row(numberField('X', holder, x, [-far, far], fine), numberField('Z', holder, z, [-far, far], fine));
};

export const textField = (label, holder, key, [, maxLength], { long = false, lang } = {}) => {
  const input = make(long ? 'textarea' : 'input', { value: holder[key], maxLength, lang, ...long && { rows: Math.ceil(maxLength / 70) } });
  input.oninput = () => input.setCustomValidity(input.value.includes('<') ? t('problem.text', { max: maxLength }) : '');
  input.onchange = () => {
    if (!input.reportValidity()) return;
    holder[key] = input.value.trim().replace(/\s+/g, ' ');
    commit();
  };
  return wrap(label, input);
};

export const idField = (label, value, set, taken = []) => {
  const input = make('input', { type: 'text', value, spellcheck: false, autocapitalize: 'off', autocomplete: 'off' });
  input.oninput = () => input.setCustomValidity(!idPattern.test(input.value) ? t('problem.id') : taken.includes(input.value) ? t('taken') : '');
  input.onchange = () => {
    if (!input.reportValidity()) return;
    set(input.value);
    commit();
  };
  return wrap(label, input);
};
