import pl from '../locales/pl.json';
import { checkStructure, radioKeysOf, validateMission } from '../missions/validate.js';
import { describe } from './describe.js';
import { ask } from './dialog.js';
import { nameOf, placeOf } from './names.js';
import { t } from './texts.js';

export const radioKeys = radioKeysOf(pl);
export const structureOf = data => checkStructure(data, radioKeys);
export const problemsOf = data => validateMission(data, radioKeys);

const placeName = (data, path) => {
  const { layer, selected, name } = placeOf(data, path);
  return selected ? nameOf(data, selected).replace(/[.!]$/, '') : name ?? t(`layer.${layer}`);
};
export const tell = (item, data) => describe(data ? { ...item, path: placeName(data, item.path) } : item, t('problem'));

export const agree = async about => await ask({ title: t(about), lines: [t(`${about}About`)], actions: [['yes', t(about)], ['', t('cancel')]] }) === 'yes';
export const inform = (title, lines) => ask({ title, lines, actions: [['ok', t('ok')]] });
export const refuse = (problems, data) => inform(t('problems'), problems.map(item => tell(item, data)));

export const showProblems = async (problems, data) => {
  const answer = await ask({ title: t(problems.length ? 'problems' : 'noProblems'), actions: [...problems.map((item, i) => [String(i), tell(item, data)]), ['', t('ok')]] });
  return problems[answer]?.path;
};
