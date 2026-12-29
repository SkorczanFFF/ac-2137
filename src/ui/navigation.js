import { localId } from '../core/local.js';
import { contractIds } from '../missions/index.js';

const query = new URLSearchParams(location.search);
export const missionId = query.get('mission');
export const sectionId = 'demolka';

const open = (page, mission) => {
  if (mission) query.set('mission', mission);
  else query.delete('mission');
  const address = new URL(page, location);
  address.search = query;
  location.href = address;
};

export const openMission = id => open('.', id);
export const openMenu = () => open(contractIds.includes(missionId) ? `.#${sectionId}` : '.');
export const openEditor = () => open('editor.html');
export const restart = () => location.reload();

addEventListener('pageshow', ({ persisted }) => { if (persisted && !missionId) location.reload(); });

export const exit = missionId === localId ? { name: 'editor', open: openEditor } : { name: 'menu', open: openMenu };
