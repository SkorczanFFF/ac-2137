import { missionIds } from '../missions/index.js';
import { read, write } from './storage.js';

const times = read('progress');

export const bestTime = (id, mode) => times[id]?.[mode];
export const nextMission = id => missionIds.includes(id) ? missionIds[missionIds.indexOf(id) + 1] : undefined;
export const isUnlocked = id => {
  const previous = missionIds[missionIds.indexOf(id) - 1];
  return !previous || Boolean(times[previous]);
};

export const saveWin = (id, mode, time) => {
  const best = bestTime(id, mode);
  if (best <= time) return false;
  times[id] = { ...times[id], [mode]: time };
  write('progress', times);
  return true;
};
