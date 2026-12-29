import { drawMaps } from './minimap.js';

const root = document.querySelector('#screen');
let leave = null;

addEventListener('keydown', event => {
  if (event.code !== 'Escape' || root.hidden || !leave) return;
  event.stopImmediatePropagation();
  if (!event.repeat) leave();
});

export const openScreen = (name, draw, actions, onInput) => {
  const paint = () => {
    root.innerHTML = draw();
    drawMaps(root);
    root.querySelector('[data-first]')?.focus();
  };
  root.className = name;
  root.hidden = false;
  root.scrollTop = 0;
  root.onclick = event => {
    const { action, value } = event.target.closest('[data-action]')?.dataset ?? {};
    actions[action]?.(value);
  };
  leave = actions.back;
  root.oninput = event => onInput?.(event.target, paint);
  paint();
};

export const closeScreen = () => {
  root.hidden = true;
  root.replaceChildren();
};
