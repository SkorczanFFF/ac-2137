import { idPattern } from '../missions/validate.js';
import { commit } from './document.js';
import { button, make } from './dom.js';
import { bound } from './items.js';
import { t } from './texts.js';

const wrap = (label, ...inputs) => make('label', { className: 'field' }, make('span', {}, label), ...inputs);
const tidy = (value, step) => Number((Math.round(value / step) * step).toFixed(4));
const largestNudge = 10;
const nudgeFor = ([min, max]) => Math.min(largestNudge, 10 ** Math.floor(Math.log10((max - min) / 100)));

export const fine = { step: 0.1 };
export const named = (group, keys) => keys.map(key => [key, t(`${group}.${key}`)]);
export const title = text => make('h2', { className: 'plate' }, text);
export const note = text => make('p', {}, text);
export const row = (...items) => make('div', { className: 'row' }, ...items);

export const numberField = (label, holder, key, range, { step = 1, factor = 1, nudge = Math.max(step, nudgeFor(range)) } = {}) => {
  const shown = () => tidy((holder[key] ?? 0) * factor, step / 10);
  const input = make('input', { type: 'number', step, min: factor === 1 ? range[0] : Math.ceil(range[0] * factor), max: factor === 1 ? range[1] : Math.floor(range[1] * factor), value: shown() });
  input.onchange = () => {
    if (Number.isFinite(input.valueAsNumber)) holder[key] = tidy(bound(tidy(input.valueAsNumber, step) / factor, range), step / factor / 100);
    input.value = shown();
    commit();
  };
  const nudger = (sign, change) => button(sign, () => {
    input.valueAsNumber = shown() + change;
    input.onchange();
  }, { ariaLabel: `${label} ${sign}`, tabIndex: -1 });
  return wrap(label, input, nudger('−', -nudge), nudger('+', nudge));
};

export const choiceField = (label, value, options, set) => {
  const input = make('select', { onchange: async () => {
    await set(input.value);
    commit();
  } }, options.map(([key, text, disabled = false]) => make('option', { value: key, selected: key === value, disabled }, text)));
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
