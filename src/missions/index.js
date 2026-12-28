import { localId, readLocal } from '../core/local.js';

const files = import.meta.glob('./*.json', { import: 'default' });
export const campaign = ['pass', 'port', 'delta', 'saltpan', 'well', 'works', 'station', 'crossing'];
export const [templateId] = campaign;
const order = [...campaign, 'city', 'junction', 'fort', 'drawbridge'];
const place = id => order.includes(id) ? order.indexOf(id) : order.length;

export const missionIds = Object.keys(files).map(path => path.slice(2, -5)).sort((a, b) => place(a) - place(b));
export const hasMission = id => missionIds.includes(id) || (id === localId && Boolean(readLocal().mission));
export const loadMission = id => id === localId ? readLocal().mission : files[`./${id}.json`]();
