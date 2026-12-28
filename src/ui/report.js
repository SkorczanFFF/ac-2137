import { t } from '../core/i18n.js';
import { isCritical, tally } from './format.js';

const limit = ({ lost, total, timed, percent }) => {
  if (timed || percent || !(lost >= 0)) return '';
  return lost < total ? `${t('atLeast')} ${lost + 1}` : `${t('fewerThan')} ${total}`;
};

const row = item => `
  <div class="${isCritical(item) ? 'critical' : ''}">
    <dt>${t(item.key)} <small>${limit(item)}</small></dt>
    <dd>${tally(item)}<i style="--share: ${item.value / item.total || 0}; --lost: ${item.lost / item.total || 0}"></i></dd>
  </div>
`;

export const report = items => `<dl class="report">${items.map(row).join('')}</dl>`;
