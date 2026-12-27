import { t } from '../core/i18n.js';

const painted = () => Promise.race([
  new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  new Promise(resolve => setTimeout(resolve, 100)),
]);

export const createLoader = root => {
  const label = root.querySelector('p');
  const ring = root.querySelector('.progress');
  const button = root.querySelector('button');
  const show = (key, progress) => {
    label.textContent = t(key);
    ring.style.strokeDashoffset = 1 - progress;
    return painted();
  };

  return {
    show,
    async ready() {
      await show('ready', 1);
      button.textContent = t('start');
      button.hidden = false;
      await new Promise(resolve => button.addEventListener('click', resolve, { once: true }));
      root.classList.add('done');
    },
    fail(error) {
      label.textContent = `${t('failed')}: ${error.message}`;
    },
  };
};
