export const lodPixels = 14;

export const qualities = {
  low: { lines: 480, people: 0.4, terrain: 128, heatTexels: 1024, vegetation: 0.5, ragdolls: 8, puffs: 240 },
  high: { lines: 720, people: 1, terrain: 256, heatTexels: 1536, vegetation: 1, ragdolls: 24, puffs: 640 },
};

export const quality = qualities[matchMedia('(pointer: coarse)').matches ? 'low' : 'high'];
