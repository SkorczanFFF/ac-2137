export const make = (tag, { data, ...props } = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  Object.assign(node.dataset, data);
  node.append(...children.flat().filter(child => child || child === 0));
  return node;
};

export const button = (text, onclick, { chosen, ...props } = {}) => {
  const node = make('button', { type: 'button', onclick, ...props }, text);
  if (chosen !== undefined) node.setAttribute('aria-pressed', String(chosen));
  return node;
};
