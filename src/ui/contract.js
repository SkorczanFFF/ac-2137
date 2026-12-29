import { t } from '../core/i18n.js';
import { localId, readLocal } from '../core/local.js';
import { contractIds, freeIds } from '../missions/index.js';
import { isContract as isWrecking, isFree as isUnlimited } from '../missions/order.js';
import { missionId } from './navigation.js';

const drafted = missionId === localId && readLocal().mission;
export const isContract = drafted ? isWrecking(drafted) : contractIds.includes(missionId);
export const isFree = drafted ? isUnlimited(drafted) : freeIds.includes(missionId);
export const isOrder = isContract && !isFree;

const names = ['done', 'clean', 'thrifty'];
const glyph = isEarned => `<svg class="tick" viewBox="0 0 24 24">${isEarned ? '<path d="M3 12L9 18L21 5"/>' : '<circle cx="12" cy="12" r="5"/>'}</svg>`;

export const earned = ticks => names.filter(name => ticks?.[name]).length;
export const hasAll = ticks => earned(ticks) === names.length;
export const score = ticks => `${earned(ticks)}/${names.length}`;
export const tickRow = ticks => `<span class="ticks" role="img" aria-label="${score(ticks)}">${names.map(name => glyph(ticks?.[name])).join('')}</span>`;

export const tickList = (ticks, thrifty, shells = '') => `<dl class="ticks">${names.map(name => `
  <div>${glyph(ticks?.[name])}<dt>${t(`tick.${name}`)}</dt><dd>${t(`tick.${name}About`)}${name === 'thrifty' ? ` ${thrifty}` : ''}</dd>${name === 'thrifty' ? `<b>${shells}</b>` : ''}</div>
`).join('')}</dl>`;
