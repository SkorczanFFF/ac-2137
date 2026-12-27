import { engines } from '../config/sound.js';
import { openNoise } from './synth.js';

export const startEngines = (context, noise, output) => {
  const now = context.currentTime;
  const cabin = new GainNode(context, { gain: 0 });
  cabin.gain.setValueAtTime(0, now);
  cabin.gain.linearRampToValueAtTime(1, now + engines.rise);
  cabin.connect(output);

  const props = new BiquadFilterNode(context, { type: 'lowpass', frequency: engines.cutoff });
  props.connect(new GainNode(context, { gain: engines.gain })).connect(cabin);
  for (const frequency of engines.blades) {
    const blade = new OscillatorNode(context, { type: engines.wave, frequency });
    blade.connect(props);
    blade.start();
  }

  const wind = openNoise(context, noise, engines.wind);
  wind.output.connect(new GainNode(context, { gain: engines.wind.gain })).connect(cabin);
  wind.source.start();
};
