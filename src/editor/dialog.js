import { button, make } from './dom.js';

const dialog = document.querySelector('#dialog');

export const ask = ({ title, lines = [], actions }) => new Promise(resolve => {
  dialog.replaceChildren(
    make('h2', {}, title),
    lines.length > 1 ? make('ul', {}, lines.map(text => make('li', {}, text))) : make('p', {}, lines[0] ?? ''),
    make('nav', {}, actions.map(([value, text]) => button(text, () => dialog.close(value)))),
  );
  dialog.returnValue = '';
  dialog.onclose = () => resolve(dialog.returnValue);
  dialog.showModal();
});
