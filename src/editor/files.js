import { localId, writeLocal } from '../core/local.js';
import pl from '../locales/pl.json';
import { loadMap, mapIds } from '../maps/index.js';
import { loadMission, missionIds } from '../missions/index.js';
import { goalNumbers } from '../config/goals.js';
import { describe } from './describe.js';
import { ask } from './dialog.js';
import { doc, openDocument } from './document.js';
import { make } from './dom.js';
import { pretty } from './format.js';
import { t } from './texts.js';
import { checkStructure, idPattern, limits, validatePair } from './validate.js';

const format = { game: 'AC-2137', version: 1 };
const model = 'pass';
const blankSize = 3200;
const opened = { name: null, map: null };
const saved = { maps: {}, missions: {} };

const allMaps = () => [...new Set([...mapIds, ...Object.keys(saved.maps)])];
const allMissions = () => [...new Set([...missionIds, ...Object.keys(saved.missions)])];
const getMap = id => saved.maps[id] ?? loadMap(id);
const getMission = id => saved.missions[id] ?? loadMission(id);

export const radioKeys = Object.keys(pl).filter(key => key.startsWith('radio'));

const nameProblems = name => typeof name === 'string' && idPattern.test(name) ? [] : [{ code: 'id', path: 'name', value: String(name).slice(0, 40) }];
export const structureOf = ({ name, map, mission }) => [...nameProblems(name), ...checkStructure({ map, mission }, radioKeys)];
export const problemsOf = ({ name, map, mission }) => [...nameProblems(name), ...validatePair({ map, mission }, radioKeys)];

const inform = (title, lines) => ask({ title, lines, actions: [['ok', t('ok')]] });
const tell = item => describe(item, t('problem'));
const refuse = problems => inform(t('problems'), problems.map(tell));

export const showProblems = async problems => {
  const answer = await ask({ title: t(problems.length ? 'problems' : 'noProblems'), actions: [...problems.map((item, i) => [String(i), tell(item)]), ['', t('ok')]] });
  return problems[answer]?.path;
};

const track = (name, map) => Object.assign(opened, { name, map });
const freeId = (id, taken) => {
  const stem = id.replace(/-\d+$/, '').slice(0, 20);
  let number = 2;
  while (taken.includes(`${stem}-${number}`)) number += 1;
  return `${stem}-${number}`;
};

export const openBuiltIn = async id => {
  const mission = await getMission(id);
  const map = await getMap(mission.map);
  track(id, mission.map);
  openDocument({ name: id, map, mission });
};

export const chooseMission = async () => {
  const id = await ask({ title: t('open'), lines: [t('openAbout')], actions: [...allMissions().map(name => [name, name]), ['', t('cancel')]] });
  if (id) await openBuiltIn(id);
  return Boolean(id);
};

const agree = about => ask({ title: t(about), lines: [t(`${about}About`)], actions: [['yes', t(about)], ['', t('cancel')]] });

export const openBlank = async () => {
  if (await agree('new') !== 'yes') return;
  const name = t('blankName');
  const [map, mission] = await Promise.all([loadMap(model), loadMission(model)]);
  const half = blankSize / 2;
  track(null, null);
  openDocument({
    name,
    map: {
      ...map, size: blankSize, area: 1000, relief: 0.6, seed: Math.floor(Math.random() * limits.seed[1]), stamps: [], sea: null, objects: [],
      roads: { main: { width: 9, points: [[-120, -half], [40, -half / 3], [-40, half / 3], [120, half]] } },
    },
    mission: {
      ...mission, map: name, victims: 3, goal: { type: 'escort', ...goalNumbers.escort },
      escort: { ...mission.escort, road: 'main', from: 900, to: 2300 },
      radio: [{ when: { time: 0 }, say: 'radioStart' }], groups: [], vehicles: mission.vehicles.filter(({ offset }) => offset !== undefined),
    },
  });
};

export const duplicate = () => {
  const { name, map, mission } = doc.data;
  track(null, null);
  openDocument({ name: freeId(name, allMissions()), map, mission: { ...mission, map: freeId(mission.map, allMaps()) } });
};

export const exportFile = () => {
  const url = URL.createObjectURL(new Blob([pretty({ ...format, ...doc.data }) + '\n'], { type: 'application/json' }));
  make('a', { href: url, download: `${doc.data.name}.json` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

const unpack = async file => {
  if (file.size > limits.bytes) return { problems: [{ code: 'tooBigFile', path: file.name, max: limits.bytes / 1000000 }] };
  try {
    const { game, version, name, map, mission } = JSON.parse(await file.text());
    if (game !== format.game || version !== format.version) return { problems: [{ code: 'foreign', path: file.name }] };
    return { problems: structureOf({ name, map, mission }), data: { name, map, mission } };
  } catch {
    return { problems: [{ code: 'notJson', path: file.name }] };
  }
};

export const importFile = async file => {
  const { problems, data } = await unpack(file);
  if (problems.length) {
    await refuse(problems);
    return false;
  }
  if (await agree('import') !== 'yes') return false;
  track(null, null);
  openDocument(data);
  return true;
};

export const play = () => {
  const { map, mission } = doc.data;
  const problems = problemsOf(doc.data);
  if (problems.length) return refuse(problems);
  if (!writeLocal({ map, mission: { ...mission, map: localId } })) return inform(t('failed'), [t('noStorage')]);
  return open(`./?mission=${localId}`, 'ac2137');
};

export const save = async () => {
  const data = structuredClone(doc.data);
  const { name, map, mission } = data;
  const problems = problemsOf(data);
  if (problems.length) return refuse(problems);
  const replaced = [
    ...allMissions().includes(name) && name !== opened.name ? [`src/missions/${name}.json`] : [],
    ...allMaps().includes(mission.map) && mission.map !== opened.map ? [`src/maps/${mission.map}.json`] : [],
  ];
  if (replaced.length && await ask({ title: t('overwrite'), lines: [replaced.join(', ')], actions: [['yes', t('replace')], ['', t('cancel')]] }) !== 'yes') return undefined;
  const response = await fetch('/editor/save', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) }).catch(() => null);
  const answer = await response?.json().catch(() => null);
  if (answer?.problems) return refuse(answer.problems);
  if (!response?.ok) return inform(t('failed'), [answer?.message ?? t('noServer')]);
  track(name, mission.map);
  saved.maps[mission.map] = map;
  saved.missions[name] = mission;
  return inform(t('saved'), answer.files);
};
