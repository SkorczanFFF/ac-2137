import { languages } from '../config/languages.js';
import { localId, writeLocal } from '../core/local.js';
import { withTexts } from '../missions/texts.js';
import { openMission } from '../ui/navigation.js';
import { doc } from './document.js';
import { inform, problemsOf, refuse } from './problems.js';
import { t } from './texts.js';

export const play = () => {
  const { map, mission } = doc.data;
  const problems = problemsOf(doc.data);
  if (problems.length) return refuse(problems, doc.data);
  const texts = Object.fromEntries(languages.map(language => [language, withTexts({}, language, { ...doc.data, name: localId })]));
  if (!writeLocal({ map, mission: { ...mission, map: localId }, texts })) return inform(t('failed'), [t('noStorage')]);
  return openMission(localId);
};
