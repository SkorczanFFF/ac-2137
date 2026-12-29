const capital = name => name.split('-').map(part => part.charAt(0).toUpperCase() + part.slice(1)).join('');

export const isOwnLine = (key, name) => new RegExp(`^(radio|lost)${capital(name)}([A-Z]\\w*)?$`).test(key);
export const freeLine = (kind, name, isTaken) => {
  let number = 1;
  while (isTaken(`${kind}${capital(name)}Line${number}`)) number += 1;
  return `${kind}${capital(name)}Line${number}`;
};

export const spokenIn = ({ radio, losses = [] }) => [...radio, ...losses];

export const withTexts = (locale, language, { name: id, mission, texts }) => {
  const { name, place, briefing } = texts[language];
  const lines = Object.fromEntries(spokenIn(mission).filter(({ say }) => texts.lines[say]).map(({ say }) => [say, texts.lines[say][language]]));
  const entries = Object.entries({ ...locale, mission: { ...locale.mission, [id]: { name, place, briefing } } }).map(([key, text]) => [key, lines[key] ?? text]);
  const last = entries.findLastIndex(([key]) => key.startsWith('radio'));
  return Object.fromEntries(entries.toSpliced(last + 1, 0, ...Object.entries(lines).filter(([key]) => !Object.hasOwn(locale, key))));
};
