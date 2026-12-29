import { languages } from '../config/languages.js';
import { limits } from '../config/limits.js';
import order from '../config/order.json';
import { settings } from '../core/settings.js';
import en from '../locales/en.json';
import pl from '../locales/pl.json';
import { arrange, isContract, listOf } from '../missions/order.js';
import { freeLine, isOwnLine, spokenIn, withTexts } from '../missions/texts.js';
import { lossKeysOf, radioKeysOf, riskKeysOf } from '../missions/validate.js';
import { commit, doc } from './document.js';
import { button, make } from './dom.js';
import { choiceField, note, textField } from './fields.js';
import { t } from './texts.js';

const locales = { pl, en };
const inAll = value => Object.fromEntries(languages.map(language => [language, value(language)]));
const wordsOf = key => inAll(language => locales[language][key]);
const isKnown = (key, line) => languages.every(language => locales[language][key] === line[language]);

const keepOwnLines = ({ name, mission, texts: { lines } }) => {
  for (const { say } of spokenIn(mission)) if (isOwnLine(say, name) && Object.hasOwn(pl, say)) lines[say] ??= wordsOf(say);
};

export const withWords = data => {
  if (data.texts) return data;
  const cards = inAll(language => {
    const { name = '', place = '', briefing = '' } = locales[language].mission[data.name] ?? {};
    return { name, place, briefing };
  });
  const full = { ...data, texts: { ...cards, lines: {} } };
  keepOwnLines(full);
  return full;
};

export const rename = (data, next) => {
  const { lines } = data.texts;
  data.texts.lines = {};
  data.name = next;
  for (const [key, line] of Object.entries(lines)) {
    if (isKnown(key, line)) continue;
    const fresh = freeLine(key.slice(0, key.startsWith('radio') ? 5 : 4), next, other => Object.hasOwn(pl, other) || Object.hasOwn(data.texts.lines, other));
    data.texts.lines[fresh] = line;
    for (const item of spokenIn(data.mission)) if (item.say === key) item.say = fresh;
  }
  keepOwnLines(data);
};

export const learn = data => {
  Object.assign(order, arrange(order, data));
  for (const language of languages) Object.assign(locales[language], withTexts(locales[language], language, data));
};

export const lineText = key => {
  const line = doc.data.texts.lines[key];
  return line ? line[settings.language] || t('emptyLine') : t(key);
};
const lineKeys = keysOf => [...new Set([...keysOf(doc.data.texts.lines), ...keysOf(pl)])];
export const radioKeys = () => lineKeys(radioKeysOf);
export const lossKeys = () => lineKeys(lossKeysOf);
export const riskKeys = () => lineKeys(riskKeysOf);

const writeLine = item => {
  const { name, texts: { lines } } = doc.data;
  const key = freeLine(item.say.startsWith('radio') ? 'radio' : 'lost', name, other => Object.hasOwn(pl, other) || Object.hasOwn(lines, other));
  lines[key] = inAll(() => '');
  item.say = key;
  commit();
};

export const lineFields = (label, item, keys) => [
  choiceField(label, item.say, keys.map(key => [key, lineText(key)]), value => {
    item.say = value;
    keepOwnLines(doc.data);
  }),
  doc.data.texts.lines[item.say]
    ? languages.map(language => textField(t(`settings.${language}`), doc.data.texts.lines[item.say], language, limits.texts.line, { long: true, lang: language }))
    : button(t('ownLine'), () => writeLine(item)),
];

const placeField = () => {
  const { name, after } = doc.data;
  const names = order[listOf(doc.data, order)];
  const others = names.filter(other => other !== name);
  const now = names.includes(name) ? names[names.indexOf(name) - 1] : others.at(-1);
  const value = after === null || others.includes(after) ? after : now;
  return others.length > 0 && choiceField(t('menuPlace'), value ?? '', [['', t('menuFirst')], ...others.map(other => [other, t('menuAfter', { name: t(`mission.${other}.name`) })])], other => { doc.data.after = other || null; });
};

export const cardName = key => t(`card.${key === 'place' && isContract(doc.data.mission) ? 'task' : key}`);

export const cardFields = () => [
  note(t('cardAbout')),
  ...languages.map(language => {
    const card = doc.data.texts[language];
    const field = (key, long) => textField(cardName(key), card, key, limits.texts[key], { long, lang: language });
    return make('fieldset', {}, make('legend', {}, t(`settings.${language}`)), field('name'), field('place'), field('briefing', true));
  }),
  placeField(),
];
