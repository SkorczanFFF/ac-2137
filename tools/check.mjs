import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { kinds, models } from '../src/config/assets.js';
import { conditionTypes } from '../src/config/conditions.js';
import { buildings, trees } from '../src/config/destruction.js';
import { goalNumbers } from '../src/config/goals.js';
import { people } from '../src/config/people.js';
import { surfaces } from '../src/config/scene.js';
import { arrivals, startOrders } from '../src/config/tactics.js';
import { vehicles } from '../src/config/vehicles.js';
import { conditions } from '../src/core/triggers.js';
import { describe } from '../src/editor/describe.js';
import { goals } from '../src/missions/goals.js';
import { listOf } from '../src/missions/order.js';
import { idPattern, validateMap, validateMission } from '../src/missions/validate.js';
import { clashesOf } from '../src/models/geometry.js';
import { validateModel } from '../src/models/validate.js';
import { fingerprint } from './fingerprint.mjs';

const root = process.argv[2] ?? '.';
const problems = [];
const report = (place, text) => problems.push(`${place}: ${text}`);

const load = path => {
  try {
    return JSON.parse(readFileSync(`${root}/${path}`, 'utf8'));
  } catch (error) {
    report(path, error.message);
    return null;
  }
};
const loadAll = folder => Object.fromEntries(readdirSync(`${root}/src/${folder}`).filter(name => name.endsWith('.json')).map(name => [name.slice(0, -5), load(`src/${folder}/${name}`)]));
const leaves = (value, path = '') => value && typeof value === 'object' ? Object.entries(value).flatMap(([key, item]) => leaves(item, path ? `${path}.${key}` : key)) : [path];

const compareTexts = (first, second) => {
  const [a, b] = [first, second].map(name => new Set(leaves(texts[name] ?? {})));
  for (const key of a.difference(b)) report(`locales/${second}.json`, `brak tekstu ${key}`);
  for (const key of b.difference(a)) report(`locales/${first}.json`, `brak tekstu ${key}`);
};

const scripts = readdirSync(`${root}/src`, { recursive: true }).filter(name => name.endsWith('.js'));
const mentions = (paths, pattern) => paths.flatMap(path => [...readFileSync(`${root}/src/${path}`, 'utf8').matchAll(pattern)].flatMap(([, ...keys]) => keys.filter(Boolean)));

const texts = loadAll('locales');
const languages = new Set(Object.keys(texts).map(name => name.replace('editor.', '')));
const maps = loadAll('maps');
const missions = loadAll('missions');
const contracts = loadAll('missions/contracts');
const tell = item => describe(item, texts['editor.pl'].problem);

for (const language of languages) for (const part of ['', 'editor.']) compareTexts(`${part}pl`, part + language);
for (const key of mentions(scripts.filter(path => !path.startsWith('editor')), /'((?:radio|load|won|lost)[A-Z]\w*)'|\b(?:counter\(|key: )'(\w+)'/g)) if (!texts.pl[key]) report('locales/pl.json', `brak tekstu ${key}`);
for (const key of mentions(scripts, /\bproblem\([^',)]*'(\w+)'(?: : '(\w+)')?|\bcode: '(\w+)'/g)) if (!texts['editor.pl'].problem[key]) report('locales/editor.pl.json', `brak tekstu problem.${key}`);
const numbers = Object.assign({}, ...Object.values(goalNumbers));
for (const key of Object.keys(numbers)) if (!texts.pl.limit?.[key]) report('locales/pl.json', `brak tekstu limit.${key}`);
for (const [group, items] of Object.entries({ model: models, modelKind: kinds, vehicle: vehicles, kind: people, surface: surfaces, order: startOrders, arrival: arrivals, condition: conditions, goal: goalNumbers, goalNumber: numbers, takes: [...new Set(Object.values(conditionTypes).map(({ takes }) => takes))] })) {
  for (const key of Array.isArray(items) ? items : Object.keys(items)) if (!texts['editor.pl'][group]?.[key]) report('locales/editor.pl.json', `brak tekstu ${group}.${key}`);
}

for (const [name, map] of Object.entries(maps)) {
  if (!idPattern.test(name)) report(`maps/${name}.json`, 'niepoprawna nazwa pliku');
  if (map) validateMap(map).forEach(item => report(`maps/${name}.json`, tell(item)));
}

const order = load('src/config/order.json') ?? { campaign: [], later: [], free: [], contracts: [] };
const listed = Object.entries(order).flatMap(([list, names]) => names.map(name => ({ list, name })));
for (const [i, { list, name }] of listed.entries()) {
  const mission = contracts[name] ?? missions[name];
  if (!mission?.goal || listOf({ name, mission }, order) !== list || listed.findIndex(other => other.name === name) < i) report('config/order.json', `${name} nie pasuje do listy ${list}`);
}
for (const name of Object.keys(contracts)) if (!listed.some(item => item.name === name)) report('config/order.json', `brak zlecenia ${name} na liście free albo contracts`);

for (const [name, mission] of [...Object.entries(missions), ...Object.entries(contracts)]) {
  const isContract = contracts[name] === mission;
  const place = `missions/${isContract ? 'contracts/' : ''}${name}.json`;
  if (!mission) continue;
  if (isContract && missions[name]) report(place, 'misja ma już tę nazwę');
  if (isContract !== (mission.goal?.type === 'contract')) report(place, 'cel contract mają zlecenia w missions/contracts i tylko one');
  if (!Object.hasOwn(maps, mission.map)) report(place, `nie ma mapy ${mission.map}`);
  else validateMission({ name, map: maps[mission.map], mission }, texts.pl ?? {}).filter(item => !item.path.startsWith('map.')).forEach(item => report(place, tell(item)));
  for (const language of languages) {
    for (const key of ['name', 'place', 'briefing']) if (!texts[language]?.mission?.[name]?.[key]) report(`locales/${language}.json`, `brak tekstu mission.${name}.${key}`);
  }
}

for (const type of new Set(Object.keys(goals)).symmetricDifference(new Set([...Object.keys(goalNumbers), 'contract']))) report('config/goals.js', `cel ${type} musi być też w missions/goals.js`);

for (const name of new Set(Object.keys(conditions)).symmetricDifference(new Set(Object.keys(conditionTypes)))) report('core/triggers.js', `warunek ${name} musi być w conditions i w conditionTypes`);

for (const [id, model] of Object.entries(models)) {
  const wrong = validateModel(model, id);
  wrong.forEach(item => report('models/models.json', tell(item)));
  if (model.shapes && !wrong.length) for (const [i, k] of clashesOf(model)) report('models/models.json', `${id}: kształty ${i} i ${k} mają ściany w jednej płaszczyźnie i różne heat, więc będą migać`);
}

const library = `${root}/public/models.glb`;
if (existsSync(library)) {
  const file = readFileSync(library);
  const { nodes, extras } = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12)));
  const names = new Set(nodes.map(node => node.name));
  if (extras?.inputs !== fingerprint(root)) report('public/models.glb', 'starszy niż modele, uruchom npm run assets');
  for (const id of Object.keys(models)) for (const level of ['near', 'far']) if (!names.has(`${id}_${level}`)) report('public/models.glb', `brak modelu ${id}_${level}`);
} else report('public/models.glb', 'brak pliku');
for (const id of [...Object.keys(buildings), ...trees.models]) if (!Object.hasOwn(models, id)) report('config/destruction.js', `nieznany model ${id}`);
for (const [kind, { model }] of Object.entries(vehicles)) if (!Object.hasOwn(models, model)) report('config/vehicles.js', `${kind}: nieznany model ${model}`);

console.log(problems.length ? [...new Set(problems)].join('\n') : `W porządku: mapy ${Object.keys(maps).length}, misje ${Object.keys(missions).length}, zlecenia ${Object.keys(contracts).length}, modele ${Object.keys(models).length}.`);
process.exitCode = problems.length ? 1 : 0;
