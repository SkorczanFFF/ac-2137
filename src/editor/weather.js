import { limits } from '../config/limits.js';
import { weathers } from '../config/weather.js';
import { change } from './document.js';
import { button, make } from './dom.js';
import { angle, choiceField, named, numberField, optionField, precise, row, switchField } from './fields.js';
import { bound, locate } from './items.js';
import { t } from './texts.js';

const kinds = Object.keys(weathers);
const usual = { strength: 0.6, lightning: 12, gusts: 1 };
const newSquall = { turn: 0, width: 300, speed: 6, passes: [120] };
const share = { ...precise, nudge: 0.1 };
export const squallReach = 0.6;
const isWet = kind => 'rain' in weathers[kind].sound;
const suits = { lightning: isWet, snowRoofs: kind => !isWet(kind) };

const setKind = (holder, kind) => {
  if (!kinds.includes(kind)) {
    if (kind) holder.weather = null;
    else delete holder.weather;
    return;
  }
  holder.weather = Object.assign({ kind, strength: usual.strength }, holder.weather, { kind });
  for (const key of Object.keys(suits)) if (!suits[key](kind)) delete holder.weather[key];
};

const addPass = ({ passes, width, speed }) => passes.push(bound(Math.round(Math.max(...passes) + 3 * width / speed), limits.trigger));

const squallFields = squall => [
  row(numberField(t('squallTurn'), squall, 'turn', limits.turn, angle), numberField(t('width'), squall, 'width', limits.squallWidth)),
  numberField(t('squallSpeed'), squall, 'speed', limits.squallSpeed),
  ...squall.passes.map((_, i) => row(
    numberField(t('squallPass', { number: i + 1 }), squall.passes, i, limits.trigger),
    button(t('remove'), change(() => squall.passes.splice(i, 1)), { className: 'risky', disabled: squall.passes.length <= limits.passes[0] }))),
  button(t('addPass'), change(() => addPass(squall)), { disabled: squall.passes.length >= limits.passes[1] }),
];

export const weatherFields = (holder, isStage) => {
  const { weather } = holder;
  const clear = isStage ? [['', t('asBefore')], ['clear', t('clearSky')]] : [['', t('clearSky')]];
  const fits = key => suits[key](weather.kind) || weather[key] !== undefined;
  return [
    choiceField(t('weather'), weather?.kind ?? (weather === null ? 'clear' : ''), [...clear, ...named('weatherKind', kinds)], kind => setKind(holder, kind)),
    weather && [
      row(numberField(t('strength'), weather, 'strength', limits.strength, share), numberField(t('gusts'), weather, 'gusts', limits.gusts, { ...share, start: usual.gusts })),
      fits('lightning') && numberField(t('lightning'), weather, 'lightning', limits.lightning, { start: usual.lightning }),
      !isStage && fits('snowRoofs') && switchField(t('snowRoofs'), weather, 'snowRoofs'),
      optionField(t('squall'), weather, 'squall', () => structuredClone(newSquall), { yes: t('crosses') }),
      weather.squall && make('fieldset', {}, squallFields(weather.squall)),
    ],
  ];
};

export const weatherText = weather => weather ? t(`weatherKind.${weather.kind}`) : t('clearSky');

export const squallOf = (data, layer, selected) => {
  if (layer === 'map') return data.map.climate.weather?.squall;
  return layer === 'mission' && selected?.startsWith('stages.') ? locate(data, selected).value?.weather?.squall : undefined;
};

export const squallHandle = (data, layer, selected) => {
  const squall = squallOf(data, layer, selected);
  if (!squall) return [];
  const far = data.map.area * squallReach;
  return [{
    id: 'squall', owner: layer === 'map' ? null : selected, at: [Math.sin(squall.turn) * far, Math.cos(squall.turn) * far], shape: 'dot',
    label: `${t('squall')}: ${squall.passes.join(', ')} s`,
    move(x, z) { squall.turn = Number(Math.atan2(x, z).toFixed(2)); },
  }];
};
