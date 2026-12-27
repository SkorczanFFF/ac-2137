import { read, write } from '../core/storage.js';
import { missionIds } from './index.js';

const times = read('progress');

export const bestTime = (id, mode) => times[id]?.[mode];
export const nextMission = id => missionIds.includes(id) ? missionIds[missionIds.indexOf(id) + 1] : undefined;
export const isUnlocked = id => {
  const previous = missionIds[missionIds.indexOf(id) - 1];
  return !previous || Boolean(times[previous]);
};

export const saveWin = (id, mode, time) => {
  if (!missionIds.includes(id) || bestTime(id, mode) <= time) return false;
  times[id] = { ...times[id], [mode]: time };
  write('progress', times);
  return true;
};
