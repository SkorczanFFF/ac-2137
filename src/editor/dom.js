import { icons } from '../ui/icons.js';

export const make = (tag, { data, ...props } = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  Object.assign(node.dataset, data);
  node.append(...children.flat().filter(child => child || child === 0));
  return node;
};

export const button = (text, onclick, { chosen, className = '', ...props } = {}) => {
  const node = make('button', { type: 'button', className: `action ${className}`, onclick, ...props }, text);
  if (chosen !== undefined) node.setAttribute('aria-pressed', String(chosen));
  return node;
};

export const iconButton = (name, text, onclick, props) => {
  const node = button(make('span', {}, text), onclick, { title: text, ...props });
  node.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 24 24">${icons[name]}</svg>`);
  return node;
};

export const untilReleased = render => {
  let pressed = false;
  let late = false;
  const show = () => {
    late = pressed;
    if (!pressed) render();
  };
  addEventListener('pointerdown', ({ target }) => { pressed = !target.matches('canvas'); });
  for (const name of ['pointerup', 'pointercancel']) {
    addEventListener(name, () => {
      pressed = false;
      if (late) setTimeout(show);
    });
  }
  return show;
};

export const refill = (root, ...children) => {
  const buttons = () => [...root.querySelectorAll('button')];
  const focused = buttons().indexOf(document.activeElement);
  root.replaceChildren(...children.filter(Boolean));
  buttons()[focused]?.focus();
};
