import { limits } from '../config/limits.js';
import { loadMap, mapIds } from '../maps/index.js';
import { loadMission, missionIds } from '../missions/index.js';
import { ask } from './dialog.js';
import { doc, openDocument } from './document.js';
import { make } from './dom.js';
import { pretty } from './format.js';
import { agree, inform, problemsOf, refuse, structureOf, tell } from './problems.js';
import { t } from './texts.js';

const stamp = { game: 'AC-2137', version: 1 };
const linkLife = 60000;
const saved = { maps: {}, missions: {} };

export const mapNames = () => [...new Set([...mapIds, ...Object.keys(saved.maps)])];
export const missionNames = () => [...new Set([...missionIds, ...Object.keys(saved.missions)])];

export const openBuiltIn = async id => {
  const mission = saved.missions[id] ?? await loadMission(id);
  const map = saved.maps[mission.map] ?? await loadMap(mission.map);
  openDocument({ name: id, map, mission }, { name: id, map: mission.map });
};

const download = data => {
  const url = URL.createObjectURL(new Blob([pretty({ ...stamp, ...data }) + '\n'], { type: 'application/json' }));
  make('a', { href: url, download: `${data.name}.json` }).click();
  setTimeout(() => URL.revokeObjectURL(url), linkLife);
};

export const rescueDraft = async (problems, data) => {
  const answer = await ask({ title: t('oldDraft'), lines: problems.map(item => tell(item)), actions: [['yes', t('export')], ['', t('cancel')]] });
  if (answer === 'yes') download(data);
};

export const saveFile = async () => {
  const problems = structureOf(doc.data);
  if (problems.length) return refuse(problems, doc.data);
  download(doc.data);
  return undefined;
};

const pickFile = () => new Promise(resolve => {
  const picker = make('input', { type: 'file', accept: '.json,application/json', hidden: true });
  picker.onchange = picker.oncancel = () => {
    picker.remove();
    resolve(picker.files[0]);
  };
  document.body.append(picker);
  picker.click();
});

const readFile = async file => {
  if (file.size > limits.bytes) return { problems: [{ code: 'tooBigFile', path: file.name, max: limits.bytes / 1000000 }] };
  try {
    const { game, version, name, map, mission } = JSON.parse(await file.text());
    if (game !== stamp.game || version !== stamp.version) return { problems: [{ code: 'foreign', path: file.name }] };
    return { problems: structureOf({ name, map, mission }), data: { name, map, mission } };
  } catch {
    return { problems: [{ code: 'notJson', path: file.name }] };
  }
};

export const loadFile = async () => {
  const file = await pickFile();
  if (!file) return;
  const { problems, data } = await readFile(file);
  if (problems.length) await refuse(problems);
  else if (await agree('import')) openDocument(data);
};

export const canSaveToProject = import.meta.env.DEV;

export const saveToProject = async () => {
  const data = structuredClone(doc.data);
  const { name, mission } = data;
  const problems = problemsOf(data);
  if (problems.length) return refuse(problems, data);
  const replaced = [
    ...missionNames().includes(name) && name !== doc.source?.name ? [`src/missions/${name}.json`] : [],
    ...mapNames().includes(mission.map) && mission.map !== doc.source?.map ? [`src/maps/${mission.map}.json`] : [],
  ];
  if (replaced.length && await ask({ title: t('overwrite'), lines: [replaced.join(', ')], actions: [['yes', t('replace')], ['', t('cancel')]] }) !== 'yes') return undefined;
  const response = await fetch('/editor/save', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) }).catch(() => null);
  const answer = await response?.json().catch(() => null);
  if (answer?.problems) return refuse(answer.problems, data);
  if (!response?.ok) return inform(t('failed'), [answer?.message ?? t('noServer')]);
  doc.source = { name, map: mission.map };
  saved.maps[mission.map] = data.map;
  saved.missions[name] = mission;
  return inform(t('saved'), answer.files);
};
