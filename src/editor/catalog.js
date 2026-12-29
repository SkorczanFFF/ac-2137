import { goalNumbers } from '../config/goals.js';
import { limits } from '../config/limits.js';
import { loadMap } from '../maps/index.js';
import { loadMission, templateId } from '../missions/index.js';
import { isContract } from '../missions/order.js';
import { newContract } from './contract.js';
import { ask } from './dialog.js';
import { doc, openDocument } from './document.js';
import { contractNames, mapNames, missionNames, openBuiltIn, openOnMap } from './files.js';
import { agree } from './problems.js';
import { t } from './texts.js';
import { defaults } from './tools.js';
import { rename } from './words.js';

const blankSize = 3200;
const allNames = () => [...missionNames(), ...contractNames()];

export const chooseMission = async () => {
  const missions = missionNames().map((name, i) => [name, `${i + 1}. ${t(`mission.${name}.name`)}`]);
  const contracts = contractNames().map(name => [name, `${t('goal.contract')}: ${t(`mission.${name}.name`)}`]);
  const id = await ask({ title: t('open'), lines: [t('openAbout')], actions: [...missions, ...contracts, ['', t('cancel')]] });
  if (id) await openBuiltIn(id);
};

export const openBlank = async () => {
  if (!await agree('new')) return;
  const name = unused(t('blankName'), [...allNames(), ...mapNames()]);
  const [{ climate, vegetation }, mission] = await Promise.all([loadMap(templateId), loadMission(templateId)]);
  const half = blankSize / 2;
  openDocument({
    name,
    map: {
      size: blankSize, seed: Math.floor(Math.random() * limits.seed[1]), area: 1000, relief: 0.6, climate,
      roads: { main: { width: defaults.road, points: [[-120, -half], [40, -half / 3], [-40, half / 3], [120, half]] } },
      stamps: [], sea: null, vegetation, objects: [],
    },
    mission: {
      map: name, victims: 3, goal: { type: 'escort', ...goalNumbers.escort },
      escort: { ...mission.escort, road: 'main', from: 900, to: 2300 },
      radio: [{ when: { time: 0 }, say: 'radioStart' }], groups: [], vehicles: mission.vehicles.filter(({ offset }) => offset !== undefined),
    },
  });
};

export const freeName = (name, taken) => {
  const stem = name.replace(/-\d+$/, '').slice(0, 20);
  let number = 2;
  while (taken.includes(`${stem}-${number}`)) number += 1;
  return `${stem}-${number}`;
};

const unused = (name, taken) => taken.includes(name) ? freeName(name, taken) : name;

export const openContract = async () => {
  const id = await ask({ title: t('newContract'), lines: [t('newContractAbout')], actions: [...mapNames().map(name => [name, name]), ['', t('cancel')]] });
  if (id) await openOnMap(id, map => ({ name: unused(t('blankContract'), allNames()), map, mission: newContract(id, map) }));
};

export const duplicate = () => {
  const { after, ...data } = structuredClone(doc.data);
  rename(data, freeName(data.name, allNames()));
  if (isContract(data.mission)) return openDocument(data, { map: doc.source?.map });
  data.mission.map = freeName(data.mission.map, mapNames());
  return openDocument(data);
};
