const files = import.meta.glob('./*.json', { import: 'default' });
const campaign = ['pass', 'port'];
const place = id => campaign.includes(id) ? campaign.indexOf(id) : campaign.length;

export const missionIds = Object.keys(files).map(path => path.slice(2, -5)).sort((a, b) => place(a) - place(b));
export const loadMission = id => files[`./${id}.json`]();
