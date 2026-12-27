import { master, sounds } from '../config/sound.js';

export const createMixer = (context, kit) => {
  const bus = new GainNode(context, { gain: master.mix });
  const volume = new GainNode(context, { gain: 0 });
  bus.connect(new DynamicsCompressorNode(context, master.compressor)).connect(volume).connect(context.destination);
  const voices = Object.fromEntries(Object.keys(sounds).map(name => [name, []]));
  const latest = {};

  return {
    bus,
    setVolume(value) { volume.gain.setTargetAtTime(value ** 2, context.currentTime, master.fade); },
    play(name, { delay = 0, spacing = 0, gain = 1, muffle = 1, pitch = 1 } = {}) {
      const now = context.currentTime;
      const { limit, cutoff } = sounds[name];
      voices[name] = voices[name].filter(voice => voice.end > now);
      if (voices[name].length >= limit) return null;

      const start = latest[name] = Math.max(now + delay, (latest[name] ?? 0) + spacing);
      const playbackRate = pitch * (1 + (Math.random() - 0.5) * master.variation);
      const source = new AudioBufferSourceNode(context, { buffer: kit[name], playbackRate });
      const level = new GainNode(context, { gain });
      source.connect(new BiquadFilterNode(context, { type: 'lowpass', frequency: cutoff * muffle })).connect(level).connect(bus);
      source.start(start);

      const voice = {
        end: start + kit[name].duration / playbackRate,
        stop() {
          voice.end = context.currentTime;
          level.gain.setTargetAtTime(0, voice.end, master.fade);
          source.stop(voice.end + master.fade * 6);
        },
      };
      voices[name].push(voice);
      return voice;
    },
  };
};
