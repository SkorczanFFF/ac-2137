import { goalNumbers } from '../config/goals.js';
import { limits } from '../config/limits.js';
import { loadMap } from '../maps/index.js';
import { loadMission, missionIds, templateId } from '../missions/index.js';
import { missionTitle } from '../ui/format.js';
import { ask } from './dialog.js';
import { doc, openDocument } from './document.js';
import { mapNames, missionNames, openBuiltIn } from './files.js';
import { agree } from './problems.js';
import { t } from './texts.js';
import { defaults } from './tools.js';

const blankSize = 3200;

export const chooseMission = async () => {
  const id = await ask({ title: t('open'), lines: [t('openAbout')], actions: [...missionNames().map(name => [name, missionIds.includes(name) ? missionTitle(name) : name]), ['', t('cancel')]] });
  if (id) await openBuiltIn(id);
};

export const openBlank = async () => {
  if (!await agree('new')) return;
  const name = t('blankName');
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

export const duplicate = () => {
  const { name, map, mission } = doc.data;
  openDocument({ name: freeName(name, missionNames()), map, mission: { ...mission, map: freeName(mission.map, mapNames()) } });
};
