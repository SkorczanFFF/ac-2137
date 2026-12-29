import { flight } from '../config/scene.js';

export const isContract = ({ goal }) => goal.type === 'contract';
export const isFree = mission => isContract(mission) && !mission.goal.wins;
export const firedShells = ({ shells }, { g105: { rounds, stock } }) => shells.g105 - rounds - stock;
// How far from the middle of the map the player can aim. To hit the upper storeys the sight has to go past a building, so a contract at the edge keeps room on every side.
export const areaOf = (mission, map) => isContract(mission) ? Math.max(map.area, Math.hypot(...mission.objective) + flight.site) : map.area;
export const fileOf = (name, isOrder) => `src/missions/${isOrder ? 'contracts/' : ''}${name}.json`;

export const listOf = ({ name, mission }, { campaign }) => {
  if (isContract(mission)) return isFree(mission) ? 'free' : 'contracts';
  return campaign.includes(name) ? 'campaign' : 'later';
};

const put = (names, name, after) => {
  const others = names.filter(other => other !== name);
  const found = after === null ? 0 : others.indexOf(after) + 1 || names.indexOf(name);
  return others.toSpliced(found < 0 ? others.length : found, 0, name);
};

export const arrange = (order, data) => {
  const list = listOf(data, order);
  return Object.fromEntries(Object.entries(order).map(([key, names]) => [key, key === list ? put(names, data.name, data.after) : names.filter(name => name !== data.name)]));
};
