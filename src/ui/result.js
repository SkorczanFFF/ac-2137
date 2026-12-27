import { t } from '../core/i18n.js';

export const showResult = (root, { result, status }) => {
  document.exitPointerLock?.();
  const panel = document.createElement('section');
  panel.className = 'result';
  panel.innerHTML = `
    <h2>${t(result.won ? 'won' : 'lost')}</h2>
    <p>${t(result.reason)}</p>
    <p>${status.map(({ key, value, total }) => `${t(key)} ${value}/${total}`).join(', ')}</p>
    <button>${t('again')}</button>
  `;
  panel.querySelector('button').onclick = () => location.reload();
  root.append(panel);
};
