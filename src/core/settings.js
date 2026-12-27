const defaults = {
  language: navigator.language.startsWith('pl') ? 'pl' : 'en',
  quality: matchMedia('(pointer: coarse)').matches ? 'low' : 'high',
  mode: 'arcade',
  volume: 0.7,
  sensitivity: 1,
};

export const settings = { ...defaults, ...JSON.parse(localStorage.getItem('settings')) };

export const saveSettings = changes => localStorage.setItem('settings', JSON.stringify(Object.assign(settings, changes)));
