import { touch } from '../core/device.js';
import { t } from '../core/i18n.js';
import { missionIds } from '../missions/index.js';

export const missionTitle = id => `${missionIds.indexOf(id) + 1}. ${t(`mission.${id}.name`)}`;

export const clock = seconds => {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
};

export const tally = ({ value, total, timed, percent }) => {
  if (timed) return Number.isFinite(value) ? clock(value) : '–:––';
  return percent ? `${value}%` : `${value}/${total}`;
};

const margin = ({ key, timed, percent }) => {
  if (key === 'spared') return 0;
  if (timed) return 60;
  return percent ? 25 : 1;
};

export const isCritical = item => {
  const { value, total, lost } = item;
  const [left, most] = lost < total ? [value - lost, total - lost] : [lost - value, lost];
  return lost >= 0 && left < most && left <= margin(item);
};

export const rows = pairs => pairs.map(([name, value]) => `<div><dt>${name}</dt><dd>${value}</dd></div>`).join('');

export const controls = () => `<dl class="keys">${rows(t(touch ? 'controls.touch' : 'controls.mouse'))}</dl>`;
