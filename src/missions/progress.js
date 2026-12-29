import { read, write } from '../core/storage.js';
import { contractIds, missionIds } from './index.js';

const times = read('progress');
const contracts = read('contracts');
const unlocked = new URLSearchParams(location.search).has('unlocked');

export const bestTime = (id, mode) => times[id]?.[mode];
export const ticksOf = id => contracts[id];
export const nextMission = id => missionIds.includes(id) ? missionIds[missionIds.indexOf(id) + 1] : undefined;
export const wonCount = () => missionIds.filter(id => times[id]).length;

export const missionState = id => {
  if (times[id]) return 'done';
  if (id === missionIds.find(other => !times[other])) return 'next';
  return unlocked || times[missionIds[missionIds.indexOf(id) - 1]] ? 'open' : 'locked';
};

const count = ticks => Object.values(ticks ?? {}).filter(Boolean).length;
export const saveTicks = (id, ticks) => {
  if (!contractIds.includes(id) || count(ticks) <= count(ticksOf(id))) return {};
  contracts[id] = ticks;
  return { isLost: !write('contracts', contracts) };
};

export const saveWin = (id, mode, time) => {
  if (!missionIds.includes(id) || bestTime(id, mode) <= time) return {};
  times[id] = { ...times[id], [mode]: time };
  return { record: true, isLost: !write('progress', times) };
};
