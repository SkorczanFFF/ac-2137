import { t } from '../core/i18n.js';
import { missionIds } from '../missions/index.js';

export const missionTitle = id => `${missionIds.indexOf(id) + 1}. ${t(`mission.${id}.name`)}`;

export const clock = seconds => {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
};

export const tally = ({ value, total, timed, percent }) => {
  if (timed) return clock(value);
  return percent ? `${value}%` : `${value}/${total}`;
};

export const rows = pairs => pairs.map(([name, value]) => `<div><dt>${name}</dt><dd>${value}</dd></div>`).join('');
