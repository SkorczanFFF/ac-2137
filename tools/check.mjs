import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { kinds, models } from '../src/config/assets.js';
import { goalNumbers } from '../src/config/goals.js';
import { people } from '../src/config/people.js';
import { surfaces } from '../src/config/scene.js';
import { arrivals, startOrders } from '../src/config/tactics.js';
import { vehicles } from '../src/config/vehicles.js';
import { conditions, conditionTypes } from '../src/core/triggers.js';
import { describe } from '../src/editor/describe.js';
import { goals } from '../src/missions/goals.js';
import { idPattern, radioKeysOf, validateMap, validateMission } from '../src/missions/validate.js';
import { validateModel } from '../src/models/validate.js';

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
  const [a, b] = [first, second].map(name => new Set(leaves(texts[name])));
  for (const key of a.difference(b)) report(`locales/${second}.json`, `brak tekstu ${key}`);
  for (const key of b.difference(a)) report(`locales/${first}.json`, `brak tekstu ${key}`);
};

const texts = loadAll('locales');
const maps = loadAll('maps');
const missions = loadAll('missions');
const known = radioKeysOf(texts.pl ?? {});
const tell = item => describe(item, texts['editor.pl'].problem);

compareTexts('pl', 'en');
compareTexts('editor.pl', 'editor.en');
const numbers = Object.assign({}, ...Object.values(goalNumbers));
for (const key of Object.keys(numbers)) if (!texts.pl.limit?.[key]) report('locales/pl.json', `brak tekstu limit.${key}`);
for (const [group, items] of Object.entries({ model: models, modelKind: kinds, vehicle: vehicles, kind: people, surface: surfaces, order: startOrders, arrival: arrivals, condition: conditions, goal: goalNumbers, goalNumber: numbers })) {
  for (const key of Array.isArray(items) ? items : Object.keys(items)) if (!texts['editor.pl'][group]?.[key]) report('locales/editor.pl.json', `brak tekstu ${group}.${key}`);
}

for (const [name, map] of Object.entries(maps)) {
  if (!idPattern.test(name)) report(`maps/${name}.json`, 'niepoprawna nazwa pliku');
  if (map) validateMap(map).forEach(item => report(`maps/${name}.json`, tell(item)));
}

for (const [name, mission] of Object.entries(missions)) {
  const place = `missions/${name}.json`;
  if (!mission) continue;
  if (!Object.hasOwn(maps, mission.map)) report(place, `nie ma mapy ${mission.map}`);
  else validateMission({ name, map: maps[mission.map], mission }, known).filter(item => !item.path.startsWith('map.')).forEach(item => report(place, tell(item)));
  for (const language of ['pl', 'en']) {
    for (const key of ['name', 'place', 'briefing']) if (!texts[language]?.mission?.[name]?.[key]) report(`locales/${language}.json`, `brak tekstu mission.${name}.${key}`);
  }
}

for (const type of new Set(Object.keys(goals)).symmetricDifference(new Set(Object.keys(goalNumbers)))) report('config/goals.js', `cel ${type} musi być też w missions/goals.js`);

for (const name of new Set(Object.keys(conditions)).symmetricDifference(new Set(Object.keys(conditionTypes)))) report('core/triggers.js', `warunek ${name} musi być w conditions i w conditionTypes`);

for (const [id, model] of Object.entries(models)) validateModel(model, id).forEach(item => report('models/models.json', tell(item)));

const library = `${root}/public/models.glb`;
if (existsSync(library)) {
  const file = readFileSync(library);
  const names = new Set(JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12))).nodes.map(node => node.name));
  for (const id of Object.keys(models)) for (const level of ['near', 'far']) if (!names.has(`${id}_${level}`)) report('public/models.glb', `brak modelu ${id}_${level}`);
} else report('public/models.glb', 'brak pliku');
for (const [kind, { model }] of Object.entries(vehicles)) if (!Object.hasOwn(models, model)) report('config/vehicles.js', `${kind}: nieznany model ${model}`);

console.log(problems.length ? [...new Set(problems)].join('\n') : `W porządku: mapy ${Object.keys(maps).length}, misje ${Object.keys(missions).length}, modele ${Object.keys(models).length}.`);
process.exitCode = problems.length ? 1 : 0;
