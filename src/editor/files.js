import { limits } from '../config/limits.js';
import order from '../config/order.json';
import { loadMap, mapIds } from '../maps/index.js';
import { missionIds, readMission } from '../missions/index.js';
import { fileOf, isContract } from '../missions/order.js';
import { validateTexts } from '../missions/validate.js';
import { ask } from './dialog.js';
import { doc, keepSource, openDocument, renewed } from './document.js';
import { make } from './dom.js';
import { pretty } from './format.js';
import { agree, inform, problemsOf, refuse, structureOf, tell } from './problems.js';
import { t } from './texts.js';
import { learn } from './words.js';

const stamp = { game: 'AC-2137', version: 1 };
const linkLife = 60000;
const saved = { maps: {}, missions: {} };

export const mapNames = () => [...new Set([...mapIds, ...Object.keys(saved.maps)])];
export const contractNames = () => [...order.free, ...order.contracts];
export const missionNames = () => [...new Set([...order.campaign, ...order.later, ...missionIds, ...Object.keys(saved.missions)])].filter(name => !contractNames().includes(name));

const printOf = value => {
  let print = 0;
  for (const letter of JSON.stringify(value)) print = Math.imul(print, 31) + letter.codePointAt() | 0;
  return print;
};
const sourceOf = ({ name, map, mission }) => ({ mission: { name, print: printOf(mission) }, map: { name: mission.map, print: printOf(map) } });

const mapOf = async id => saved.maps[id] ?? await loadMap(id);
const missionOf = async id => saved.missions[id] ?? await readMission(id);

export const openOnMap = async (id, dataOn) => {
  const data = dataOn(await mapOf(id));
  openDocument(data, { map: sourceOf(data).map });
};

export const openBuiltIn = async id => {
  const mission = await missionOf(id);
  const map = await mapOf(mission.map);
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
    const { game, version, name, map, mission, texts, after } = JSON.parse(await file.text());
    const data = renewed({ name, map, mission, texts, after });
    if (game !== stamp.game || version !== stamp.version) return { problems: [{ code: 'foreign', path: file.name }] };
    return { problems: structureOf(data), data };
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

const replacedBy = async (path, names, name, opened) => {
  if (!names.includes(name)) return [];
  if (name !== opened?.name) return [path];
  return await isChanged(path, opened.print) ? [t('changedFile', { path })] : [];
};

const refuseMap = async (others, { map }) => {
  const lines = await Promise.all(others.map(async ({ name, problems }) => {
    const mission = await missionOf(name);
    return problems.map(item => `${t(`mission.${name}.name`)} — ${tell(item, { map, mission })}`);
  }));
  return inform(t('sharedMap'), [t('sharedMapAbout'), ...lines.flat()]);
};

export const saveToProject = async () => {
  const data = structuredClone(doc.data);
  const { name, mission } = data;
  const problems = [...problemsOf(data), ...validateTexts(data)];
  if (problems.length) return refuse(problems, data);
  const isOrder = isContract(mission);
  const replaced = [
    ...await replacedBy(fileOf(name, isOrder), isOrder ? contractNames() : missionNames(), name, doc.source?.mission),
    ...isOrder ? [] : await replacedBy(`src/maps/${mission.map}.json`, mapNames(), mission.map, doc.source?.map),
  ];
  if (replaced.length && await ask({ title: t('overwrite'), lines: [replaced.join(', ')], actions: [['yes', t('replace')], ['', t('cancel')]] }) !== 'yes') return undefined;
  const response = await fetch('/editor/save', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) }).catch(() => null);
  const answer = await response?.json().catch(() => null);
  if (answer?.problems) return refuse(answer.problems, data);
  if (answer?.others) return refuseMap(answer.others, data);
  if (!response?.ok) return inform(t('failed'), [answer?.message ?? t('noServer')]);
  keepSource(sourceOf(data));
  saved.maps[mission.map] = data.map;
  saved.missions[name] = mission;
  learn(data);
  return inform(t('saved'), answer.files.length ? answer.files : [t('unchanged')]);
};
