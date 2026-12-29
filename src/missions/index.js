import { localId, readLocal } from '../core/local.js';
import { shellsOf } from '../core/profile.js';

const files = import.meta.glob('./*.json', { import: 'default' });
const contracts = import.meta.glob('./contracts/*.json', { import: 'default' });
export const campaign = ['pass', 'port', 'delta', 'saltpan', 'well', 'works', 'station', 'crossing'];
export const [templateId] = campaign;
export const contractIds = ['freefire', 'lonetower', 'betweenblocks', 'middlesections', 'boulevardshut', 'boulevardopen'];
const order = [...campaign, 'city', 'junction', 'fort', 'drawbridge'];
const place = id => order.includes(id) ? order.indexOf(id) : order.length;

export const missionIds = Object.keys(files).map(path => path.slice(2, -5)).sort((a, b) => place(a) - place(b));
export const hasMission = id => [...missionIds, ...contractIds].includes(id) || (id === localId && Boolean(readLocal().mission));
const supplied = mission => mission.goal.shells ? { ...mission, goal: { ...mission.goal, shells: shellsOf(mission.goal) } } : mission;
export const loadMission = async id => id === localId ? readLocal().mission : supplied(await (files[`./${id}.json`] ?? contracts[`./contracts/${id}.json`])());
