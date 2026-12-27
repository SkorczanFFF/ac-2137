import { read, write } from './storage.js';

export const localId = 'local';
export const readLocal = () => read(localId);
export const writeLocal = pair => write(localId, pair);
