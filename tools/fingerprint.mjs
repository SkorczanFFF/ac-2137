import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { qualities } from '../src/config/quality.js';

const inputs = ['src/models/models.json', 'src/models/geometry.js', 'src/core/random.js', 'tools/assets.mjs'];

export const fingerprint = (root = '.') => createHash('sha256')
  .update(inputs.map(path => readFileSync(`${root}/${path}`, 'utf8')).join('') + qualities.low.lodPixels)
  .digest('hex');
