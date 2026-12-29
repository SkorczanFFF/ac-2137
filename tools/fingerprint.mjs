import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { qualities } from '../src/config/quality.js';

const drawing = ['src/models/geometry.js', 'src/core/random.js', 'tools/assets.mjs'];

const shapesOf = models => Object.entries(models).map(([id, { strength, structure, windows, ...drawn }]) => [id, drawn]);

export const fingerprint = (root = '.') => {
  const [models, ...code] = ['src/models/models.json', ...drawing].map(path => readFileSync(`${root}/${path}`, 'utf8'));
  return createHash('sha256').update(JSON.stringify(shapesOf(JSON.parse(models))) + code.join('') + qualities.low.lodPixels).digest('hex');
};
