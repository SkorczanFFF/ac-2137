import { localId, writeLocal } from '../core/local.js';
import { openMission } from '../ui/navigation.js';
import { doc } from './document.js';
import { inform, problemsOf, refuse } from './problems.js';
import { t } from './texts.js';

export const play = () => {
  const { map, mission } = doc.data;
  const problems = problemsOf(doc.data);
  if (problems.length) return refuse(problems, doc.data);
  if (!writeLocal({ map, mission: { ...mission, map: localId } })) return inform(t('failed'), [t('noStorage')]);
  return openMission(localId);
};
