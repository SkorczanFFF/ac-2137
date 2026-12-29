import { heavyBlast } from '../config/destruction.js';
import { guns } from '../config/guns.js';
import { air, explosion, master, reloadPitch } from '../config/sound.js';
import { on } from '../core/events.js';
import { settings } from '../core/settings.js';
import { startEngines } from './engines.js';
import { createMixer } from './mixer.js';
import { startOutside } from './outside.js';
import { createNoise, renderKit } from './synth.js';

let mixer;

const setVolume = value => mixer?.setVolume(value);

export const createSound = async (state, weather, wildfire) => {
  const noise = createNoise();
  const kit = await renderKit(noise);
  let context;
  let outside;
  let awake = false;
  let sleep;
  let line = [];
  const play = (name, options) => mixer?.play(name, options);

  const hear = at => {
    const distance = state.plane.distanceTo(at);
    const closeness = Math.min(air.reference / distance, air.loudest);
    return { gain: closeness, muffle: closeness, delay: Math.min(distance / air.speed, air.longestDelay) };
  };

  const wake = () => { if (awake && context.state !== 'running') context.resume().catch(() => {}); };

  const open = () => {
    context = new AudioContext();
    mixer = createMixer(context, kit);
    startEngines(context, noise, mixer.bus);
    if (weather.all.length || wildfire) outside = startOutside(context, noise, mixer.bus);
    addEventListener('pointerup', wake);
    addEventListener('keydown', wake);
  };

  on('fired', ({ gun, rpm }) => play(gun, { spacing: 60 / rpm }));
  on('reloaded', ({ gun }) => play('reload', { pitch: reloadPitch[gun] }));
  on('shot', ({ at }) => play('shot', hear(at)));
  on('destroyed', ({ at }) => play('wreck', hear(at)));
  on('cracked', ({ at }) => play('crack', hear(at)));
  on('collapsed', ({ at }) => play('collapse', hear(at)));
  on('exploded', ({ at, blast }) => {
    const size = blast / guns.g105.blast;
    const heard = hear(at);
    play(blast < heavyBlast ? 'pop' : 'blast', { ...heard, gain: heard.gain * size ** explosion.loudness, pitch: size ** -explosion.pitch });
  });
  on('thunder', ({ distance }) => {
    const closeness = Math.min(air.reference / distance, air.loudest);
    play('thunder', { gain: closeness, muffle: closeness, delay: distance / air.speed });
  });
  on('radio', () => {
    line.forEach(voice => voice?.stop());
    line = [play('squelch'), play('squelch', { delay: state.radio.until - state.radio.since })];
  });
  on('finished', ({ won }) => play(won ? 'won' : 'lost'));
  on('settings', ({ volume }) => { if (awake) setVolume(volume); });

  return {
    update() { outside?.(weather, wildfire?.roar() ?? 0); },
    resume() {
      awake = true;
      clearTimeout(sleep);
      if (!context) open();
      wake();
      mixer.setVolume(settings.volume);
    },
    pause() {
      awake = false;
      setVolume(0);
      sleep = setTimeout(() => context?.suspend(), master.fade * 6000);
    },
  };
};
