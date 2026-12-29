import { heatRange } from './scene.js';

export const limits = {
  size: [1000, 8000], seed: [0, 9999], area: [200, 4000], relief: [0, 3], celsius: [-60, 120], ground: [heatRange.min + 1, heatRange.max], contrast: [0, 3], shade: [0, 10], albedo: [0, 1], light: [0, 5], lit: [0, 1], direction: [-1, 1], moonHeight: [0.1, 1],
  strength: [0.1, 1], gusts: [0, 2], lightning: [3, 120], squallWidth: [100, 2000], squallSpeed: [1, 40], passes: [1, 8],
  roads: [0, 20], roadPoints: [2, 200], roadWidth: [3, 60], roadMargin: 300, looseEnd: [1, 25], rails: [0, 40], waterways: [0, 12],
  squares: [0, 12], squareRadius: [8, 80], island: [0, 60],
  stamps: [0, 64], stampRadius: [10, 3000], stampHeight: [-100, 400], seaPoints: [3, 128], ponds: [0, 8], seaDepth: [1, 60], shore: [0, 30],
  lakes: [0, 8], lakeLevel: [-20, 200], heights: [1, 24], wayHeight: [-20, 200], grade: 0.25, floods: [0, 6], floodTime: [5, 600], pourWidth: [2, 60], pourPoints: [2, 24],
  fields: [0, 60], fieldPoints: [3, 24], fieldsArea: 400, yards: [0, 20], quay: 1, ice: [0, 12], holds: [3, 20],
  roadsLength: 60000, railsLength: 40000, waterwaysLength: 40000, layers: [0, 24], density: [0, 60], clear: [0, 300], near: [5, 500], zoneRadius: [5, 3000], plants: 150000,
  objects: [0, 800], extras: [0, 24], turn: [-7, 7], scars: [1, 40],
  victims: [1, 50], groups: [0, 40], count: [1, 60], people: 400, radius: [1, 300],
  goal: { squad: [0, 72], vehicles: [0, 30], civilians: [0, 400], defenders: [0, 400], seconds: [1, 1200], escaped: [1, 30] },
  shells: [1, 500], spares: [1, 12],
  texts: { name: [1, 30], place: [1, 80], briefing: [1, 500], line: [1, 90] }, lines: [0, 60],
  vehicles: [0, 30], course: [1, 24], offset: [-300, 300], teams: [1, 6], teamCount: [1, 12], ahead: [-200, 200], lateral: [0, 60], pace: [0.5, 6],
  lifts: [0, 4], liftTime: [1, 600], breaks: [0, 4], breakPoints: [2, 24], breakWidth: [6, 3000], breakSpeed: [0.5, 40], cuts: [6, 40],
  trains: [0, 4], trainSpeed: [1, 30], wagons: [0, 20], wagon: [1, 20],
  stages: [0, 12], branches: [1, 4], marks: [0, 24], markModels: [1, 8],
  model: { shapes: [1, 120], place: [-60, 60], length: [0.05, 80], taper: [0, 5], sides: [3, 24], seed: [0, 9999], heat: [-2, 2], triangles: [4, 1200], detail: [1, 10], warmer: [-10, 100], cover: [0.1, 5], sunk: [0, 60], storey: [2, 8], rooms: [1, 12], cores: [0, 12], splits: [0, 3], spaces: [0, 4], things: [0, 24], copies: [1, 24], step: [0, 60], storeys: [0, 30], pieces: [0, 120], warmth: [-20, 90], gap: [0.5, 20], rise: [1, 20], sill: [0, 20], arch: [0, 5], lean: [0, 1], pane: [0.1, 15] },
  building: { health: [10, 10000], walls: [0, 1], reserve: [1, 10], armor: [0, 1000], cover: [0.1, 5], rises: [1, 60], blaze: [0.1, 10], blast: [1, 60], push: [0, 40], damage: [1, 2000] },
  radio: [0, 30], losses: [0, 10], trigger: [0, 20000], problems: 40, bytes: 2000000,
};
