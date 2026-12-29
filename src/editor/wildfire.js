import { crops } from '../config/ground.js';
import { limits } from '../config/limits.js';
import { doc } from './document.js';
import { button } from './dom.js';
import { angle, choiceField, fine, note, numberField, placeFields, row, title } from './fields.js';
import { edge, locate, pin, tints } from './items.js';
import { session } from './session.js';
import { t } from './texts.js';
import { add, defaults, start } from './tools.js';
import { triggerFields } from './when.js';
import { squallReach } from './weather.js';

const fireRadius = 6;
const newWind = [5, 0];
const forces = [0, limits.wind[1]];

export const hasGrain = ({ fields = [] }) => fields.some(({ crop }) => crops[crop].burns);

const gauge = wind => {
  const blow = (force, turn) => wind.splice(0, 2, ...[Math.sin(turn), Math.cos(turn)].map(part => Number((part * force).toFixed(1))));
  return {
    get force() { return Math.hypot(...wind); },
    set force(force) { blow(force, this.turn); },
    get turn() { return Math.atan2(...wind); },
    set turn(turn) { blow(this.force, turn); },
  };
};

export const windFields = (holder, none) => {
  const { wind } = holder;
  const shown = wind && gauge(wind);
  return [
    choiceField(t('wind'), wind ? 'own' : '', [['', none], ['own', t('ownWind')]], value => {
      if (value) holder.wind = [...newWind];
      else delete holder.wind;
    }),
    shown && row(numberField(t('windForce'), shown, 'force', forces, fine), numberField(t('windTurn'), shown, 'turn', limits.turn, angle)),
  ];
};

export const windText = wind => `${t('wind')}: ${Math.hypot(...wind).toFixed(0)} m/s`;

export const windHandle = (data, selected) => {
  const { wind } = (selected?.startsWith('stages.') ? locate(data, selected).value : data.mission) ?? {};
  if (!wind || !Math.hypot(...wind)) return [];
  const shown = gauge(wind);
  const far = data.map.area * squallReach;
  return [{
    id: 'wind', owner: selected?.startsWith('stages.') ? selected : null, at: [Math.sin(shown.turn) * far, Math.cos(shown.turn) * far], shape: 'dot', label: windText(wind),
    move(x, z) { shown.turn = Math.atan2(x, z); },
  }];
};

const placeFire = () => start('fire', t('hint.place', { name: t('fire') }), (x, z) => {
  const { mission } = doc.data;
  mission.fires ??= [];
  return add('fires', mission.fires, { when: { time: defaults.time }, at: [x, z], radius: fireRadius });
}, true);

export const grainSection = ({ map, mission }, list) => {
  const { fires = [] } = mission;
  if (!hasGrain(map) && !fires.length && !mission.grain) return null;
  return [
    title(t('fires')),
    numberField(t('grain'), mission, 'grain', limits.grain, { start: 35 }),
    list(fires.map((_, i) => `fires.${i}`)),
    hasGrain(map) ? button(t('addFire'), placeFire, { chosen: session.tool?.key === 'fire', disabled: fires.length >= limits.fires[1] }) : note(t('needGrain')),
  ];
};

export const fireForm = item => [triggerFields(item, false), numberField(t('radius'), item, 'radius', limits.fireRadius), placeFields(item.at, 0, 1)];

export const fireHandles = ({ mission: { fires = [] } }, selected) => fires.flatMap((item, i) => {
  const id = `fires.${i}`;
  return [
    ...selected === id ? [edge(id, item.at, item.radius, limits.fireRadius, value => { item.radius = value; })] : [],
    pin(id, item.at, { shape: 'ring', tint: tints.hostile, label: t('fire') }),
  ];
});
