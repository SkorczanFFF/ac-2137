import { commit } from './document.js';
import { make } from './dom.js';
import { bound } from './items.js';
import { t } from './texts.js';
import { idPattern } from './validate.js';

const wrap = (label, input) => make('label', { className: 'field' }, make('span', {}, label), input);
const tidy = (value, step) => Number((Math.round(value / step) * step).toFixed(4));

export const numberField = (label, holder, key, range, { step = 1, factor = 1 } = {}) => {
  const shown = () => tidy(holder[key] * factor, step / 10);
  const input = make('input', { type: 'number', step, min: factor === 1 ? range[0] : Math.ceil(range[0] * factor), max: factor === 1 ? range[1] : Math.floor(range[1] * factor), value: shown() });
  input.onchange = () => {
    if (Number.isFinite(input.valueAsNumber)) holder[key] = tidy(bound(tidy(input.valueAsNumber, step) / factor, range), step / factor / 100);
    input.value = shown();
    commit();
  };
  return wrap(label, input);
};

export const choiceField = (label, value, options, set) => {
  const input = make('select', { onchange: async () => {
    await set(input.value);
    commit();
  } }, options.map(([key, text]) => make('option', { value: key, selected: key === value }, text)));
  return wrap(label, input);
};

export const idField = (label, value, set) => {
  const input = make('input', { type: 'text', value, maxLength: 24, spellcheck: false, autocapitalize: 'off', autocomplete: 'off' });
  input.oninput = () => input.setCustomValidity(idPattern.test(input.value) ? '' : t('problem.id'));
  input.onchange = () => {
    if (!input.reportValidity()) return;
    set(input.value);
    commit();
  };
  return wrap(label, input);
};
