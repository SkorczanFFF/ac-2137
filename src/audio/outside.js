import { outside } from '../config/sound.js';
import { openNoise } from './synth.js';

export const startOutside = (context, noise, output) => {
  const levels = Object.fromEntries(Object.entries(outside).map(([name, layer]) => {
    const { source, output: sound, frequency } = openNoise(context, noise, layer);
    const level = new GainNode(context, { gain: 0 });
    sound.connect(level).connect(output);
    source.start();
    if (layer.sway) {
      const sway = new OscillatorNode(context, { frequency: layer.pace });
      sway.connect(new GainNode(context, { gain: layer.sway })).connect(frequency);
      sway.start();
    }
    return [name, level.gain];
  }));
  return ({ look, here }, roar) => { for (const [name, gain] of Object.entries(levels)) gain.value = name === 'blaze' ? roar : here * (look?.sound[name] ?? 0); };
};
