export const sounds = {
  g25: { limit: 5, cutoff: 3200, layers: [
    { wave: 'noise', filter: 'lowpass', from: 2600, to: 500, gain: 0.5, attack: 0.002, decay: 0.09 },
    { wave: 'triangle', from: 170, to: 80, gain: 0.5, attack: 0.002, decay: 0.07 },
  ] },
  g40: { limit: 3, cutoff: 2600, layers: [
    { wave: 'sine', from: 135, to: 46, gain: 0.9, attack: 0.003, decay: 0.42 },
    { wave: 'noise', filter: 'lowpass', from: 1000, to: 160, gain: 0.55, attack: 0.002, decay: 0.26 },
    { wave: 'noise', filter: 'bandpass', from: 2300, to: 1700, q: 3, gain: 0.22, attack: 0.002, decay: 0.08, delay: 0.13 },
  ] },
  g105: { limit: 2, cutoff: 3000, layers: [
    { wave: 'sine', from: 84, to: 27, gain: 1.1, attack: 0.004, decay: 1.7 },
    { wave: 'triangle', from: 150, to: 40, gain: 0.6, attack: 0.003, decay: 0.7 },
    { wave: 'noise', filter: 'lowpass', from: 1500, to: 80, gain: 1, attack: 0.003, decay: 1.5 },
    { wave: 'noise', filter: 'bandpass', from: 760, to: 520, q: 4, gain: 0.4, attack: 0.004, decay: 0.28, delay: 0.42 },
    { wave: 'triangle', from: 330, to: 296, gain: 0.1, attack: 0.003, decay: 0.4, delay: 0.46 },
    { wave: 'triangle', from: 890, to: 870, gain: 0.05, attack: 0.002, decay: 0.3, delay: 0.95 },
    { wave: 'noise', filter: 'bandpass', from: 2700, to: 2300, q: 5, gain: 0.18, attack: 0.002, decay: 0.12, delay: 0.95 },
  ] },
  b250: { limit: 2, cutoff: 3000, layers: [
    { wave: 'noise', filter: 'bandpass', from: 1100, to: 700, q: 4, gain: 0.5, attack: 0.002, decay: 0.12 },
    { wave: 'sine', from: 70, to: 40, gain: 0.7, attack: 0.004, decay: 0.5, delay: 0.05 },
    { wave: 'triangle', from: 1250, to: 420, gain: 0.07, attack: 1.2, decay: 3.6, delay: 0.3 },
  ] },
  reload: { limit: 3, cutoff: 5000, layers: [
    { wave: 'noise', filter: 'bandpass', from: 2400, to: 2000, q: 4, gain: 0.32, attack: 0.002, decay: 0.05 },
    { wave: 'noise', filter: 'bandpass', from: 1300, to: 900, q: 3, gain: 0.45, attack: 0.002, decay: 0.09, delay: 0.14 },
    { wave: 'triangle', from: 210, to: 120, gain: 0.22, attack: 0.002, decay: 0.12, delay: 0.14 },
  ] },
  pop: { limit: 10, cutoff: 900, layers: [
    { wave: 'noise', filter: 'lowpass', from: 900, to: 130, gain: 1.1, attack: 0.004, decay: 0.7 },
  ] },
  blast: { limit: 8, cutoff: 1300, layers: [
    { wave: 'sine', from: 58, to: 24, gain: 0.7, attack: 0.008, decay: 1.6 },
    { wave: 'noise', filter: 'lowpass', from: 1100, to: 60, gain: 1.1, attack: 0.006, decay: 2.4 },
    { wave: 'noise', filter: 'bandpass', from: 700, to: 260, q: 0.8, gain: 0.35, attack: 0.05, decay: 1.8, delay: 0.12 },
  ] },
  wreck: { limit: 2, cutoff: 2200, layers: [
    { wave: 'noise', filter: 'bandpass', from: 1500, to: 600, q: 5, gain: 0.6, attack: 0.004, decay: 0.9, delay: 0.1 },
    { wave: 'triangle', from: 260, to: 110, gain: 0.12, attack: 0.004, decay: 0.7, delay: 0.16 },
    { wave: 'noise', filter: 'bandpass', from: 1900, to: 1500, q: 6, gain: 0.3, attack: 0.003, decay: 0.3, delay: 0.55 },
  ] },
  crack: { limit: 4, cutoff: 1800, layers: [
    { wave: 'noise', filter: 'bandpass', from: 1400, to: 500, q: 2, gain: 0.8, attack: 0.002, decay: 0.12 },
    { wave: 'noise', filter: 'bandpass', from: 900, to: 300, q: 3, gain: 0.6, attack: 0.002, decay: 0.2, delay: 0.17 },
    { wave: 'triangle', from: 92, to: 58, gain: 0.35, attack: 0.05, decay: 1.1, delay: 0.1 },
  ] },
  collapse: { limit: 2, cutoff: 900, layers: [
    { wave: 'sine', from: 46, to: 24, gain: 0.9, attack: 0.4, decay: 5 },
    { wave: 'noise', filter: 'lowpass', from: 420, to: 70, gain: 1.2, attack: 1.2, decay: 6 },
    { wave: 'noise', filter: 'bandpass', from: 900, to: 260, q: 0.8, gain: 0.35, attack: 2, decay: 4 },
  ] },
  thunder: { limit: 3, cutoff: 700, layers: [
    { wave: 'noise', filter: 'lowpass', from: 700, to: 120, gain: 0.5, attack: 0.03, decay: 1.1 },
    { wave: 'noise', filter: 'lowpass', from: 260, to: 50, gain: 1.4, attack: 0.5, decay: 5.5, delay: 0.1 },
    { wave: 'noise', filter: 'lowpass', from: 200, to: 45, gain: 1.1, attack: 0.7, decay: 5, delay: 1.9 },
    { wave: 'sine', from: 44, to: 24, gain: 0.5, attack: 0.3, decay: 4 },
  ] },
  shot: { limit: 4, cutoff: 2400, layers: [
    { wave: 'noise', filter: 'bandpass', from: 1900, to: 900, q: 0.9, gain: 0.32, attack: 0.002, decay: 0.09 },
  ] },
  squelch: { limit: 3, cutoff: 3400, layers: [
    { wave: 'square', from: 1180, to: 1180, gain: 0.08, attack: 0.004, decay: 0.07 },
    { wave: 'noise', filter: 'bandpass', from: 1700, to: 1500, q: 1.2, gain: 0.34, attack: 0.003, decay: 0.16, delay: 0.05 },
  ] },
  won: { limit: 1, cutoff: 4000, layers: [
    { wave: 'triangle', from: 146.8, to: 146.8, gain: 0.3, attack: 0.02, decay: 2.8 },
    { wave: 'triangle', from: 293.7, to: 293.7, gain: 0.3, attack: 0.01, decay: 1.6 },
    { wave: 'triangle', from: 440, to: 440, gain: 0.3, attack: 0.01, decay: 1.6, delay: 0.24 },
    { wave: 'triangle', from: 587.3, to: 587.3, gain: 0.34, attack: 0.01, decay: 2.4, delay: 0.48 },
  ] },
  lost: { limit: 1, cutoff: 2200, layers: [
    { wave: 'triangle', from: 293.7, to: 293.7, gain: 0.32, attack: 0.01, decay: 1.4 },
    { wave: 'triangle', from: 233.1, to: 233.1, gain: 0.32, attack: 0.01, decay: 1.6, delay: 0.36 },
    { wave: 'triangle', from: 146.8, to: 143, gain: 0.4, attack: 0.02, decay: 3, delay: 0.72 },
    { wave: 'sine', from: 73.4, to: 71.5, gain: 0.4, attack: 0.02, decay: 3, delay: 0.72 },
  ] },
};

export const reloadPitch = { g25: 1.35, g40: 1, g105: 0.7, b250: 0.55 };

export const engines = {
  wave: 'sawtooth',
  blades: [67.2, 67.9, 68.3, 69.1],
  cutoff: 380,
  gain: 0.035,
  wind: { filter: 'bandpass', frequency: 520, q: 0.5, gain: 0.08 },
  rise: 2,
};

export const outside = {
  rain: { filter: 'bandpass', frequency: 2600, q: 0.4 },
  gale: { filter: 'bandpass', frequency: 360, q: 1.6, sway: 140, pace: 0.11 },
  blaze: { filter: 'bandpass', frequency: 1100, q: 0.5, sway: 600, pace: 5.7 },
};

export const air = { speed: 340, longestDelay: 0.6, reference: 1500, loudest: 1.6 };

export const explosion = { loudness: 0.6, pitch: 0.35 };

export const master = {
  sampleRate: 44100,
  noiseSeconds: 2,
  variation: 0.04,
  mix: 0.5,
  fade: 0.02,
  compressor: { threshold: -16, knee: 10, ratio: 6, attack: 0.003, release: 0.2 },
};
