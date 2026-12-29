import order from '../config/order.json';
import { localId, readLocal } from '../core/local.js';
import { shellsOf } from '../core/profile.js';

const files = import.meta.glob('./*.json', { import: 'default' });
const contracts = import.meta.glob('./contracts/*.json', { import: 'default' });
export const templateId = 'pass';
export const { campaign, free: freeIds, contracts: orderIds } = order;
export const contractIds = [...freeIds, ...orderIds];
const listed = [...campaign, ...order.later];
const place = id => listed.includes(id) ? listed.indexOf(id) : listed.length;

export const missionIds = Object.keys(files).map(path => path.slice(2, -5)).sort((a, b) => place(a) - place(b));
export const hasMission = id => [...missionIds, ...contractIds].includes(id) || (id === localId && Boolean(readLocal().mission));
const supplied = mission => mission.goal.shells ? { ...mission, goal: { ...mission.goal, shells: shellsOf(mission.goal) } } : mission;
export const readMission = async id => id === localId ? readLocal().mission : (files[`./${id}.json`] ?? contracts[`./contracts/${id}.json`])();
export const loadMission = async id => supplied(await readMission(id));
