const car = name => `car-kit/files/Models/GLB format/${name}.glb`;
const nature = name => `nature-kit/files/Models/GLTF format/${name}.glb`;
const water = name => `watercraft-kit/files/Models/GLB format/${name}.glb`;
const city = name => `city-kit-industrial/files/Models/GLB format/${name}.glb`;
const parked = (name, albedo, length = 4.4) => ({ file: car(name), fit: { z: length }, triangles: [900, 160], detail: 3, warm: 'none', warmer: [-2, -2], albedo, skin: 'vehicle' });

export const skins = {
  building: { sky: [-7, 0], patch: [4, 0.4], leaf: [1.5, 0.25], seam: [1.6, -0.2] },
  metal: { sky: [-3, 0], patch: [3, 0.4], leaf: [1, 0.15], seam: [0.8, -0.12] },
  vehicle: { sky: [-4, 0], patch: [2, 0.2], leaf: [2, 0.15], seam: [0, 0] },
  stone: { sky: [0, 0], patch: [3, 0.4], leaf: [3, 0.5], seam: [0, 0] },
  foliage: { sky: [-3, 0], patch: [3, 0.4], leaf: [2, 2], seam: [0, 0] },
};

export const torn = 1;

export const models = {
  truck: { file: car('truck'), fit: { z: 5.6 }, triangles: [900, 160], detail: 3, warm: 'engine', warmer: [5, 86], albedo: 0.3, skin: 'vehicle' },
  flatbed: { file: car('truck-flat'), fit: { z: 5.6 }, triangles: [900, 160], detail: 3, warm: 'engine', warmer: [5, 86], albedo: 0.34, skin: 'vehicle' },
  van: { file: car('van'), fit: { z: 5 }, triangles: [900, 160], detail: 3, warm: 'engine', warmer: [5, 78], albedo: 0.5, skin: 'vehicle' },
  ambulance: { file: car('ambulance'), fit: { z: 6 }, triangles: [900, 160], detail: 3, warm: 'engine', warmer: [5, 86], albedo: 0.85, skin: 'vehicle' },
  speedboat: { file: water('boat-speed-d'), fit: { z: 8.4 }, triangles: [250, 90], detail: 3, warm: 'stern', warmer: [4, 70], albedo: 0.55, skin: 'vehicle', afloat: true },
  ferry: { file: water('ship-ocean-liner-small'), fit: { z: 46 }, triangles: [1750, 400], detail: 6, warm: 'funnel', warmer: [6, 46], albedo: 0.42, skin: 'metal', afloat: true },
  pine: { file: nature('tree_pineDefaultA'), fit: { y: 11 }, triangles: [230, 50], detail: 3, warm: 'none', cover: 0.5, warmer: [9, 9], albedo: 0.13, skin: 'foliage' },
  pineRound: { file: nature('tree_pineRoundC'), fit: { y: 9 }, triangles: [206, 50], detail: 3, warm: 'none', cover: 0.5, warmer: [7, 7], albedo: 0.16, skin: 'foliage' },
  palm: { file: nature('tree_palmTall'), fit: { y: 9 }, triangles: [190, 60], detail: 3, warm: 'none', cover: 0.45, warmer: [7, 7], albedo: 0.16, skin: 'foliage' },
  oak: { file: nature('tree_oak'), fit: { y: 8 }, triangles: [196, 50], detail: 3, warm: 'none', cover: 0.5, warmer: [8, 8], albedo: 0.14, skin: 'foliage' },
  scrub: { file: nature('plant_bushLarge'), fit: { y: 1.6 }, triangles: [60, 24], detail: 1.5, warm: 'none', warmer: [5, 5], albedo: 0.17, skin: 'foliage' },
  bush: { file: nature('plant_bushDetailed'), fit: { y: 1.3 }, triangles: [104, 30], detail: 1.5, warm: 'none', warmer: [6, 6], albedo: 0.18, skin: 'foliage' },
  rock: { file: nature('rock_largeB'), fit: { y: 2 }, triangles: [85, 30], detail: 2, warm: 'none', cover: 1.6, warmer: [8, 8], albedo: 0.4, skin: 'stone' },
  house: { file: city('building-h'), fit: { y: 7 }, triangles: [698, 160], detail: 6, warm: 'ground', warmer: [2, 14], albedo: 0.5 },
  depot: { file: city('building-i'), fit: { y: 6.5 }, triangles: [798, 160], detail: 6, warm: 'ground', warmer: [2, 12], albedo: 0.42 },
  workshop: { file: city('building-d'), fit: { y: 12 }, triangles: [900, 160], detail: 6, warm: 'ground', warmer: [2, 17], albedo: 0.46 },
  warehouse: { file: city('building-s'), fit: { x: 28 }, triangles: [876, 160], detail: 6, warm: 'ground', warmer: [1, 12], albedo: 0.46 },
  block: { file: city('building-a'), fit: { x: 26 }, triangles: [900, 160], detail: 6, warm: 'ground', warmer: [2, 13], albedo: 0.4 },
  factory: { file: city('building-e'), fit: { x: 24 }, triangles: [900, 160], detail: 6, warm: 'ground', warmer: [2, 16], albedo: 0.44 },
  foundry: { file: city('building-c'), fit: { z: 26 }, triangles: [900, 160], detail: 6, warm: 'ground', warmer: [3, 20], albedo: 0.4 },
  plant: { file: city('building-l'), fit: { x: 28 }, triangles: [900, 160], detail: 6, warm: 'ground', warmer: [2, 15], albedo: 0.46 },
  hangar: { file: city('building-j'), fit: { z: 18 }, triangles: [886, 160], detail: 6, warm: 'ground', warmer: [1, 11], albedo: 0.48 },
  cooler: { file: city('chimney-large'), fit: { y: 32 }, triangles: [218, 110], detail: 6, warm: 'top', warmer: [1, 26], albedo: 0.5, skin: 'metal' },
  chimney: { file: city('chimney-medium'), fit: { y: 34 }, triangles: [160, 90], detail: 4, warm: 'top', warmer: [1, 34], albedo: 0.45, skin: 'metal' },
  wellhead: { file: city('chimney-small'), fit: { y: 7 }, triangles: [124, 60], detail: 2, warm: 'top', warmer: [6, 90], albedo: 0.3, skin: 'metal' },
  tank: { file: city('detail-tank-large'), fit: { z: 17 }, triangles: [566, 140], detail: 5, warm: 'ground', warmer: [9, 17], albedo: 0.62, skin: 'metal' },
  waterTower: { file: city('water-tower'), fit: { y: 20 }, triangles: [700, 150], detail: 4, warm: 'none', warmer: [-2, -2], albedo: 0.42, skin: 'metal' },
  bridge: { file: nature('bridge_center_stone'), fit: { x: 12 }, sunk: 1.55, triangles: [52, 52], detail: 4, warm: 'none', warmer: [5, 5], albedo: 0.4, skin: 'stone' },
  tent: { file: nature('tent_detailedClosed'), fit: { x: 6 }, triangles: [228, 60], detail: 3, warm: 'none', warmer: [-4, -4], albedo: 0.5, skin: 'metal' },
  cactus: { file: nature('cactus_tall'), fit: { y: 4 }, triangles: [122, 40], detail: 2, warm: 'none', cover: 0.4, warmer: [-6, -6], albedo: 0.2, skin: 'foliage' },
  crag: { file: nature('rock_tallA'), fit: { y: 7 }, triangles: [136, 50], detail: 3, warm: 'none', cover: 2.6, warmer: [4, 4], albedo: 0.36, skin: 'stone' },
  lorry: { file: car('delivery'), fit: { z: 7 }, triangles: [900, 160], detail: 3, warm: 'engine', warmer: [5, 86], albedo: 0.34, skin: 'vehicle' },
  prisonLorry: { file: car('delivery'), fit: { z: 7 }, triangles: [900, 160], detail: 3, warm: 'crowd', warmer: [5, 86], albedo: 0.34, skin: 'vehicle' },
  firetruck: { file: car('firetruck'), fit: { z: 8 }, triangles: [900, 160], detail: 3, warm: 'engine', warmer: [5, 86], albedo: 0.6, skin: 'vehicle' },
  car: parked('sedan', 0.5),
  hatchback: parked('hatchback-sports', 0.3),
  jeep: parked('suv', 0.22),
  taxi: parked('taxi', 0.65),
  tractor: parked('tractor', 0.32),
  garbageTruck: parked('garbage-truck', 0.4, 7),
  barrier: {
    boxes: [-2.05, 0, 2.05].flatMap(x => [[x, 0, 0, 1.9, 0.45, 0.9], [x, 0.45, 0, 1.9, 0.75, 0.4]]),
    triangles: [80, 80], detail: 2, warm: 'none', warmer: [5, 5], albedo: 0.55, skin: 'stone',
  },
  station: {
    boxes: [
      [0, 4.4, 3, 13, 0.7, 8], [0, 0, -5, 11, 3.6, 5], [0, 3.6, -5, 11.6, 0.3, 5.6], [7, 0, 7.6, 0.25, 6, 0.25], [7, 3.6, 7.6, 0.3, 2.4, 1.6],
      ...[-3.5, 3.5].flatMap(x => [[x, 0, 3, 1.1, 0.2, 5], [x, 0.2, 3, 0.4, 4.2, 0.4], [x, 0.2, 1.4, 0.6, 1.6, 0.9], [x, 0.2, 4.6, 0.6, 1.6, 0.9]]),
    ],
    triangles: [160, 160], detail: 6, warm: 'ground', warmer: [-1, 11], albedo: 0.55,
  },
  brazier: { boxes: [[0, 0, 0, 0.65, 0.95, 0.65]], triangles: [12, 12], detail: 2, warm: 'top', warmer: [10, 90], albedo: 0.3, skin: 'metal' },
  container: { file: water('cargo-container-a'), fit: { z: 6 }, triangles: [160, 60], detail: 3, warm: 'none', warmer: [-3, -3], albedo: 0.15, skin: 'metal' },
};
