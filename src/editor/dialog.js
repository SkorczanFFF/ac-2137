import { button, make } from './dom.js';

const dialog = document.querySelector('#dialog');

export const ask = ({ title, lines = [], actions }) => new Promise(resolve => {
  dialog.replaceChildren(
    make('h2', { className: 'plate' }, title),
    ...lines.length > 1 ? [make('ul', {}, lines.map(text => make('li', {}, text)))] : lines.map(text => make('p', {}, text)),
    make('nav', { className: lines.length ? '' : 'list' }, actions.map(([value, text]) => button(text, () => dialog.close(value)))),
  );
  dialog.returnValue = '';
  dialog.onclose = () => resolve(dialog.returnValue);
  dialog.showModal();
});
