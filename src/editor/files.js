import { limits } from '../config/limits.js';
import { loadMap, mapIds } from '../maps/index.js';
import { loadMission, missionIds } from '../missions/index.js';
import { ask } from './dialog.js';
import { doc, keepSource, openDocument } from './document.js';
import { make } from './dom.js';
import { pretty } from './format.js';
import { agree, inform, problemsOf, refuse, structureOf, tell } from './problems.js';
import { t } from './texts.js';

const stamp = { game: 'AC-2137', version: 1 };
const linkLife = 60000;
const saved = { maps: {}, missions: {} };

export const mapNames = () => [...new Set([...mapIds, ...Object.keys(saved.maps)])];
export const missionNames = () => [...new Set([...missionIds, ...Object.keys(saved.missions)])];

const printOf = value => {
  let print = 0;
  for (const letter of JSON.stringify(value)) print = Math.imul(print, 31) + letter.codePointAt() | 0;
  return print;
};
const sourceOf = ({ name, map, mission }) => ({ mission: { name, print: printOf(mission) }, map: { name: mission.map, print: printOf(map) } });

export const openBuiltIn = async id => {
  const mission = saved.missions[id] ?? await loadMission(id);
  const map = saved.maps[mission.map] ?? await loadMap(mission.map);
  const data = { name: id, map, mission };
  openDocument(data, sourceOf(data));
};

const download = data => {
  const url = URL.createObjectURL(new Blob([pretty({ ...stamp, ...data }) + '\n'], { type: 'application/json' }));
  make('a', { href: url, download: `${data.name}.json` }).click();
  setTimeout(() => URL.revokeObjectURL(url), linkLife);
};

export const rescueDraft = async (problems, data) => {
  const answer = await ask({ title: t('oldDraft'), lines: problems.map(item => tell(item)), actions: [['yes', t('export')], ['no', t('discard')]] });
  if (!answer) return rescueDraft(problems, data);
  if (answer === 'yes') download(data);
  return undefined;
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

const isChanged = async (path, print) => {
  const response = await fetch(`/${path}`, { cache: 'no-store' }).catch(() => null);
  return Boolean(response) && printOf(await response.json().catch(() => null)) !== print;
};

const replacedBy = async (folder, names, name, opened) => {
  const path = `src/${folder}/${name}.json`;
  if (!names.includes(name)) return [];
  if (name !== opened?.name) return [path];
  return await isChanged(path, opened.print) ? [t('changedFile', { path })] : [];
};

export const saveToProject = async () => {
  const data = structuredClone(doc.data);
  const { name, mission } = data;
  const problems = problemsOf(data);
  if (problems.length) return refuse(problems, data);
  const replaced = [
    ...await replacedBy('missions', missionNames(), name, doc.source?.mission),
    ...await replacedBy('maps', mapNames(), mission.map, doc.source?.map),
  ];
  if (replaced.length && await ask({ title: t('overwrite'), lines: [replaced.join(', ')], actions: [['yes', t('replace')], ['', t('cancel')]] }) !== 'yes') return undefined;
  const response = await fetch('/editor/save', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) }).catch(() => null);
  const answer = await response?.json().catch(() => null);
  if (answer?.problems) return refuse(answer.problems, data);
  if (!response?.ok) return inform(t('failed'), [answer?.message ?? t('noServer')]);
  keepSource(sourceOf(data));
  saved.maps[mission.map] = data.map;
  saved.missions[name] = mission;
  return inform(t('saved'), answer.files);
};
