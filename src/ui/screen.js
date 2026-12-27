const root = document.querySelector('#screen');

export const openScreen = (name, draw, actions, onInput) => {
  const paint = () => {
    root.innerHTML = draw();
    root.querySelector('[data-first]')?.focus();
  };
  root.className = name;
  root.hidden = false;
  root.scrollTop = 0;
  root.onclick = event => {
    const { action, value } = event.target.closest('[data-action]')?.dataset ?? {};
    actions[action]?.(value);
  };
  root.oninput = event => onInput?.(event.target, paint);
  paint();
};

export const closeScreen = () => {
  root.hidden = true;
  root.replaceChildren();
};
