import { localId, readLocal } from '../core/local.js';

const files = import.meta.glob('./*.json', { import: 'default' });

export const mapIds = Object.keys(files).map(path => path.slice(2, -5));
export const loadMap = id => id === localId ? readLocal().map : files[`./${id}.json`]();
