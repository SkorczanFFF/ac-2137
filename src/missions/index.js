import { localId, readLocal } from '../core/local.js';

const files = import.meta.glob('./*.json', { import: 'default' });
const campaign = ['pass', 'port', 'delta', 'saltpan', 'well', 'works', 'station', 'crossing'];
export const [templateId] = campaign;
const place = id => campaign.includes(id) ? campaign.indexOf(id) : campaign.length;

export const missionIds = Object.keys(files).map(path => path.slice(2, -5)).sort((a, b) => place(a) - place(b));
export const hasMission = id => missionIds.includes(id) || (id === localId && Boolean(readLocal().mission));
export const loadMission = id => id === localId ? readLocal().mission : files[`./${id}.json`]();
