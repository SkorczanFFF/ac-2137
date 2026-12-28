import { emit } from '../core/events.js';

export const session = { layer: 'map', selected: null, tool: null, open: false, held: null };

export const updateSession = changes => {
  Object.assign(session, changes);
  emit('session', session);
};
