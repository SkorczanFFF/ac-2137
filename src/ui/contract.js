import { t } from '../core/i18n.js';
import { contractIds } from '../missions/index.js';
import { missionId } from './navigation.js';

export const [freeId, ...orders] = contractIds;
export const isContract = contractIds.includes(missionId);
export const isFree = missionId === freeId;
export const isOrder = isContract && !isFree;

const names = ['done', 'clean', 'thrifty'];
const glyph = isEarned => `<svg class="tick" viewBox="0 0 24 24">${isEarned ? '<path d="M3 12L9 18L21 5"/>' : '<circle cx="12" cy="12" r="5"/>'}</svg>`;

export const earned = ticks => names.filter(name => ticks?.[name]).length;
export const score = ticks => `${earned(ticks)}/${names.length}`;
export const tickRow = ticks => `<span class="ticks" role="img" aria-label="${score(ticks)}">${names.map(name => glyph(ticks?.[name])).join('')}</span>`;

export const tickList = (ticks, thrifty, shells = '') => `<dl class="ticks">${names.map(name => `
  <div>${glyph(ticks?.[name])}<dt>${t(`tick.${name}`)}</dt><dd>${t(`tick.${name}About`)}${name === 'thrifty' ? ` ${thrifty}` : ''}</dd>${name === 'thrifty' ? `<b>${shells}</b>` : ''}</div>
`).join('')}</dl>`;
