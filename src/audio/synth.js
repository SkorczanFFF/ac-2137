import { master, sounds } from '../config/sound.js';

const { sampleRate } = master;
const silence = 0.0001;
const delayOf = ({ delay = 0 }) => delay;
const endOf = layer => delayOf(layer) + layer.attack + layer.decay;

export const createNoise = () => {
  const buffer = new AudioBuffer({ length: sampleRate * master.noiseSeconds, sampleRate });
  buffer.getChannelData(0).forEach((_, i, data) => { data[i] = Math.random() * 2 - 1; });
  return buffer;
};

export const openNoise = (context, noise, { filter, frequency = 0, q = 0.7 }) => {
  const source = new AudioBufferSourceNode(context, { buffer: noise, loop: true });
  const shape = new BiquadFilterNode(context, { type: filter, frequency, Q: q });
  return { source, output: source.connect(shape), frequency: shape.frequency };
};

const openTone = (context, { wave }) => {
  const source = new OscillatorNode(context, { type: wave });
  return { source, output: source, frequency: source.frequency };
};

const addLayer = (context, noise, layer) => {
  const { source, output, frequency } = layer.wave === 'noise' ? openNoise(context, noise, layer) : openTone(context, layer);
  const begin = delayOf(layer);
  const end = endOf(layer);
  const level = new GainNode(context, { gain: 0 });
  frequency.setValueAtTime(layer.from, begin);
  frequency.exponentialRampToValueAtTime(layer.to, end);
  level.gain.setValueAtTime(0, begin);
  level.gain.linearRampToValueAtTime(layer.gain, begin + layer.attack);
  level.gain.exponentialRampToValueAtTime(silence, end);
  output.connect(level).connect(context.destination);
  source.start(begin);
  source.stop(end);
};

const renderSound = (noise, { layers }) => {
  const length = Math.ceil(Math.max(...layers.map(endOf)) * sampleRate);
  const context = new OfflineAudioContext({ length, sampleRate });
  layers.forEach(layer => addLayer(context, noise, layer));
  return context.startRendering();
};

export const renderKit = async noise => Object.fromEntries(await Promise.all(
  Object.entries(sounds).map(async ([name, sound]) => [name, await renderSound(noise, sound)]),
));
