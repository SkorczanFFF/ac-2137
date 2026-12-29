export const isContract = ({ goal }) => goal.type === 'contract';
export const isFree = mission => isContract(mission) && !mission.goal.wins;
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
