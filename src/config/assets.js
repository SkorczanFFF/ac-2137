const car = name => `car-kit/files/Models/GLB format/${name}.glb`;
const nature = name => `nature-kit/files/Models/GLTF format/${name}.glb`;
const water = name => `watercraft-kit/files/Models/GLB format/${name}.glb`;
const city = name => `city-kit-industrial/files/Models/GLB format/${name}.glb`;
const commercial = name => `city-kit-commercial/files/Models/GLB format/${name}.glb`;
const suburban = name => `city-kit-suburban/files/Models/GLB format/${name}.glb`;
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
  flats: {
    boxes: [
      [0, 0, 0, 13, 14.4, 12], ...[-5.85, 5.85].map(z => [0, 14.4, z, 13, 0.6, 0.3]), ...[-6.35, 6.35].map(x => [x, 14.4, 0, 0.3, 0.6, 11.4]),
      [-3, 14.4, -1.6, 3, 2.2, 4], [3.2, 14.4, 1.2, 2.4, 1.2, 0.8], [3.2, 14.4, -2.8, 2.4, 1.2, 0.8],
    ],
    triangles: [96, 24], detail: 4, warm: 'ground', warmer: [2, 12], albedo: 0.5,
  },
  tower: {
    boxes: [
      [0, 0, 0, 13, 26.4, 12], ...[-5.85, 5.85].map(z => [0, 26.4, z, 13, 0.6, 0.3]), ...[-6.35, 6.35].map(x => [x, 26.4, 0, 0.3, 0.6, 11.4]),
      [-1.5, 26.4, -0.8, 6, 3, 4.6], [4, 26.4, 2.4, 1.2, 1.2, 2.4], [4, 26.4, -2.8, 1.2, 1.2, 2.4],
    ],
    triangles: [96, 24], detail: 4, warm: 'ground', warmer: [2, 12], albedo: 0.55,
  },
  tenement: { file: suburban('building-type-e'), fit: { y: 13 }, triangles: [700, 160], detail: 6, warm: 'ground', warmer: [2, 14], albedo: 0.42 },
  townhouse: { file: commercial('building-a'), fit: { y: 13 }, triangles: [700, 160], detail: 6, warm: 'ground', warmer: [2, 14], albedo: 0.46 },
  villa: { file: suburban('building-type-s'), fit: { y: 10 }, triangles: [700, 160], detail: 6, warm: 'ground', warmer: [2, 14], albedo: 0.5 },
  shop: { file: commercial('building-e'), fit: { y: 8.5 }, triangles: [700, 160], detail: 6, warm: 'ground', warmer: [2, 14], albedo: 0.5 },
  hospital: { file: commercial('building-n'), fit: { y: 18 }, triangles: [1200, 240], detail: 8, warm: 'ground', warmer: [4, 16], albedo: 0.7 },
  cathedral: {
    boxes: [
      ...[[-1, [12, 13, 9, 5, 11]], [1, [13, 12.5, 10, 4, 7]]].flatMap(([side, heights]) => heights.flatMap((height, i) => [
        [side * 6.6, 0, i * 4 - 10, 1.6, height, 1.3],
        [side * 6.2, 0, i * 4 - 8, 0.9, Math.min(height, 4), 2.7],
        ...height > 11 ? [[side * 6.2, height - 2.5, i * 4 - 8, 0.9, 2.5, 2.7]] : [],
      ])),
      ...[-2.8, 2.8].flatMap(x => [[-7, 7], [-3, 2.4], [1, 5.5], [5, 1.2]].map(([z, height]) => [x, 0, z, 1.1, height, 1.1])),
      [0, 0, -14.2, 6, 11, 0.9], ...[-1, 1].map(side => [side * 4.6, 0, -12.5, 0.9, 8.5, 4.6, side * 0.75]),
      [-4.6, 0, 12, 1.3, 21, 5.6], [4.6, 0, 12, 1.3, 15, 5.6], [-2.9, 0, 14.4, 2.2, 23, 1.2], [2.9, 0, 14.4, 2.2, 17, 1.2], [0, 7, 14.4, 3.6, 5, 1.2], [0, 0, 9.4, 8, 12, 1.2], [-2.6, 12, 9.4, 2.8, 5, 1.2],
      [2, 0, 3, 2.6, 0.9, 2, 0.6], [-1.6, 0, -4.4, 3.2, 1.1, 2.2, 1.1], [0.6, 0, -8.4, 2, 0.8, 2.8, 0.3],
    ],
    triangles: [600, 240], detail: 8, warm: 'ground', warmer: [2, 8], albedo: 0.36, skin: 'stone',
  },
  helicopter: {
    boxes: [
      [0, 0.3, 2.4, 2.5, 2.1, 6.6], [0, 0.3, 6.4, 2, 1.3, 1.6], [0, 1.6, 6, 2.1, 0.7, 1], ...[-1, 1].map(side => [side * 1.5, 0.1, 1.4, 0.7, 0.9, 2.8]),
      ...[-0.65, 0.65].map(x => [x, 2.4, 0.6, 0.95, 0.9, 3.2]), [0, 2.4, 1, 0.5, 1.4, 0.5],
      [0.9, 1.2, -3.6, 1, 1.1, 6, -0.3], [2.3, 1.1, -7.9, 0.4, 2.9, 1.8, -0.3], [2, 1.5, -7, 3.6, 0.15, 0.9, -0.3], [2.75, 2.4, -8.1, 0.15, 0.25, 2.6, -0.3],
      [2.8, 3.7, 3.7, 0.65, 0.12, 7.6, 0.8], [-2.8, 3.7, -1.7, 0.65, 0.12, 7.6, 0.8], [2.9, 3.7, -1.6, 0.65, 0.12, 7.6, -0.85], [-4.6, 0, 5.2, 0.65, 0.12, 5.4, -0.4],
      [-3, 0, -2.6, 1.4, 0.3, 1.8, 0.7], [3.4, 0, 6.2, 1, 0.4, 0.8, 0.4], [-2.6, 0, 8.2, 0.8, 0.25, 1.4, 1.2],
    ],
    triangles: [240, 180], detail: 4, warm: 'funnel', warmer: [-4, 46], albedo: 0.4, skin: 'metal',
  },
  tram: {
    boxes: [
      ...[-4, 4].map(z => [0, 0, z, 1.9, 0.5, 2.8]), [0, 0.5, 0, 2.4, 1.2, 13], [0, 1.7, 0, 2.2, 0.8, 12.8], [0, 2.5, 0, 2.4, 0.35, 13], ...[-6.8, 6.8].map(z => [0, 0.5, z, 1.8, 2, 0.8]),
      [0, 2.85, -3.4, 1.4, 0.4, 2.4], [0, 2.85, 3, 1.2, 0.2, 1.6], ...[-0.5, 0.5].map(x => [x, 3.05, 3, 0.12, 0.9, 0.12]), [0, 3.95, 3, 1.7, 0.12, 0.5],
    ],
    triangles: [144, 96], detail: 3, warm: 'none', warmer: [-2, -2], albedo: 0.5, skin: 'vehicle',
  },
  lamp: { boxes: [[0, 0, 0, 0.3, 8.4, 0.3], [0, 8.4, 0, 0.45, 0.25, 2.2]], triangles: [24, 24], detail: 2, warm: 'top', warmer: [2, 34], albedo: 0.4, skin: 'metal' },
  barricade: {
    boxes: [
      [-2.9, 0, 0.1, 4.4, 1.9, 2, 0.25], [-2.6, 1.9, 0, 1.6, 0.5, 1.4, 0.7], ...[0.4, 2.4, 4.4].map((x, i) => [x, 0, (i % 2) * 0.5 - 0.2, 1.8, 0.9, 1, i * 0.3 - 0.2]), [1.4, 0.9, 0, 1.8, 0.8, 0.9, 0.15], [3.3, 0.9, 0.1, 1.5, 0.7, 0.9, -0.3],
      [0.6, 1.6, 0.2, 5.2, 0.2, 0.3, 0.35], [2.6, 1.5, -0.3, 4, 0.2, 0.3, -0.5], [-4.9, 0, -0.9, 1, 0.8, 1, 0.5], [-0.8, 0, 1.4, 1.1, 0.6, 1.1, 0.4], [4.6, 0, -1.2, 1.2, 0.6, 0.9, 0.9], [2, 0, -1.4, 3.4, 0.25, 0.35, 0.3],
    ],
    triangles: [168, 96], detail: 3, warm: 'none', warmer: [4, 4], albedo: 0.42, skin: 'stone',
  },
  wideBridge: {
    boxes: [
      ...[-1, 1].flatMap(side => [
        [side * 16, 4.8, 0, 6, 1.6, 12], [side * 18.8, 6.4, 0, 0.4, 0.9, 12], [side * 13.2, 6.4, 0, 0.3, 0.3, 12],
        [side * 17, 0, 0, 2, 4.8, 12], [side * 18, 0, 0, 2, 5.4, 2.4], [side * 18.65, 6.4, 0, 0.7, 1.4, 0.7],
      ]),
    ],
    sunk: 6, triangles: [144, 72], detail: 4, warm: 'none', warmer: [5, 5], albedo: 0.42, skin: 'stone',
  },
  highrise: {
    boxes: [
      [0, 0, 0, 33, 3.5, 29], [0, 3.5, 0, 37, 3.5, 33, 0, [0.9, 0.9]], ...[21, 34].map(y => [0, y, 0, 8, 5.5, 11, 0, [1, 0.6]]),
      ...[-10.5, 10.5].flatMap(x => [
        [x, 7, 0, 13, 37, 14], [x, 7, 0, 9, 37, 21], [x, 44, 0, 4, 3, 6],
        ...[11, 17.5, 24, 30.5, 37, 43.4].flatMap(y => [[x, y, 0, 15, 1.4, 16, 0, [0.87, 0.88]], [x, y, 0, 11, 1.4, 23, 0, [0.82, 0.92]]]),
        ...[-1, 1].flatMap(side => [[x + 3 * side, 44.2, 8.6 * side, 0.9, 3, 0.9], [x - 3 * side, 44.2, 8.6 * side, 0.9, 2, 0.9]]),
      ]),
    ],
    triangles: [560, 200], detail: 8, warm: 'ground', warmer: [1, 6], albedo: 0.26, skin: 'stone',
  },
  roundTower: {
    boxes: [
      ...Array.from({ length: 12 }, (_, i) => i * Math.PI / 6).flatMap(turn => [
        [Math.sin(turn) * 10.7, 0, Math.cos(turn) * 10.7, 6.7, 10.5, 3.6, turn],
        ...[-1.65, 1.65].map(side => [Math.sin(turn) * 12 + Math.cos(turn) * side, 10.5, Math.cos(turn) * 12 - Math.sin(turn) * side, 1.9, 1.7, 1, turn]),
      ]),
      ...[0, 1, 2, 3].map(i => [0, 0, 0, 3.7, 15, 9, i * Math.PI / 4]), ...[0, 1].map(i => [0, 15, 0, 7, 4, 7, i * Math.PI / 4, [0, 0]]),
    ],
    triangles: [500, 200], detail: 8, warm: 'ground', warmer: [3, 10], albedo: 0.3, skin: 'stone',
  },
  gate: {
    boxes: [
      ...[-2.85, 2.85].map(x => [x, 0, 0, 0.3, 6.5, 7]), [0, 6.5, 0, 6, 11, 7], [0, 17.5, 0, 5, 9, 5, 0, [0, 0]],
      ...[-1, 1].flatMap(x => [-1, 1].map(z => [x * 2.5, 17.5, z * 3, 1, 3.5, 1, 0, [0.2, 0.2]])),
    ],
    triangles: [96, 60], detail: 8, warm: 'ground', warmer: [3, 10], albedo: 0.4, skin: 'stone',
  },
  gateTower: {
    boxes: [
      [0, 0, 0, 7.4, 13, 7.4], [0, 13, 0, 8, 1, 8], ...[-1, 1].flatMap(x => [-1, 1].map(z => [x * 3.4, 14, z * 3.4, 1.2, 1.6, 1.2])),
      ...[0, 1].flatMap(turn => [-1, 1].map(side => turn ? [side * 3.5, 14, 0, 1, 1.6, 1.8] : [0, 14, side * 3.5, 1.8, 1.6, 1])), [0, 14, 0, 5, 5, 5, 0, [0, 0]],
    ],
    triangles: [132, 60], detail: 8, warm: 'ground', warmer: [3, 10], albedo: 0.4, skin: 'stone',
  },
  theatre: {
    boxes: [
      [0, 0, -2, 24, 12, 24], [0, 12, -2, 25, 6, 24.5, 0, [0, 1]], [0, 12, -7.5, 15, 9, 9], [0, 21, -7.5, 15.6, 2.6, 9.6, 0, [0, 1]],
      [0, 0, 12.4, 21, 1, 5.2], ...[-8.75, -6.25, -3.75, -1.25, 1.25, 3.75, 6.25, 8.75].map(x => [x, 1, 13.4, 1, 8.6, 1, Math.PI / 4]), [0, 9.6, 12, 19.6, 1.6, 4.4, 0, [1.07, 1.3]], [0, 11.2, 12, 21, 4.6, 5.7, 0, [0, 1]],
    ],
    triangles: [180, 120], detail: 8, warm: 'ground', warmer: [3, 12], albedo: 0.55, skin: 'stone',
  },
  church: {
    boxes: [
      [0, 0, 8, 7.4, 24, 7.4], ...[-1, 1].flatMap(x => [-1, 1].map(z => [x * 3.2, 0, 8 + z * 3.2, 1.4, 25, 1.4])), ...[-1, 1].flatMap(x => [-1, 1].map(z => [x * 3.2, 25, 8 + z * 3.2, 1.4, 4, 1.4, 0, [0, 0]])),
      ...[0, 1].map(i => [0, 24, 8, 6, 23, 6, i * Math.PI / 4, [0, 0]]),
      [0, 0, -2, 12, 11, 15], [0, 11, -2, 12.8, 9, 15, 0, [0, 1]], [0, 0, -4, 18, 11, 6.4], [0, 11, -4, 18, 7.5, 7, 0, [1, 0]], [0, 19, -4, 1.6, 7, 1.6, 0, [0, 0]],
      [0, 0, -10.6, 7, 9, 3], [0, 9, -10, 8, 6, 4.4, 0, [0, 0]], ...[-1, 1].flatMap(side => [4.6, 1.6, -8.6].map(z => [side * 6.4, 0, z, 1.4, 9.5, 1])),
    ],
    triangles: [320, 140], detail: 8, warm: 'ground', warmer: [3, 10], albedo: 0.32, skin: 'stone',
  },
  monument: {
    boxes: [
      [0, 0, 0, 9, 0.5, 9], [0, 0.5, 0, 7, 0.5, 7], [0, 1, 0, 3, 5.6, 5.2], [0, 6.6, 0, 3.6, 0.5, 5.8],
      ...[[-0.45, 1.3], [0.45, 1.5], [-0.45, -1.4], [0.45, -1.2]].map(([x, z]) => [x, 7.1, z, 0.45, 2, 0.5]), [0, 9, 0, 1.4, 1.5, 3.8], [0, 10, 1.9, 0.8, 2.1, 1], [0, 11.4, 2.5, 0.65, 0.8, 1.7], [0, 8.2, -2.1, 0.4, 2, 0.5],
      [0, 10.1, -0.2, 1.9, 0.9, 1.1], [0, 11, -0.2, 1.1, 1.8, 0.8], [0, 12.8, -0.2, 0.6, 0.7, 0.6], [0.8, 12, 0.3, 0.35, 2.4, 0.35],
    ],
    triangles: [200, 110], detail: 6, warm: 'ground', warmer: [4, 10], albedo: 0.45, skin: 'stone',
  },
  rowhouse: {
    boxes: [
      [0, 0, 0, 13, 13, 11.6], [0, 13, 0, 12.4, 6.5, 12, 0, [1, 0]], ...[-5.2, 4.4].map((x, i) => [x, 16, i * 3 - 1.8, 1.7, 4.6, 0.9]),
      ...[-3, 3].flatMap(x => [[x, 13.6, 3.6, 1.8, 2.4, 3], [x, 16, 3.4, 2.1, 1, 3.4, 0, [0, 1]]]),
    ],
    triangles: [84, 28], detail: 5, warm: 'ground', warmer: [2, 14], albedo: 0.42,
  },
  gablehouse: {
    boxes: [
      [0, 0, 0, 13, 13, 11.6], [0, 13, 0, 12.4, 6.5, 12, 0, [1, 0]], [0, 13, 3, 8, 5.5, 6, 0, [0, 1]], ...[-5.3, 5.3].map(x => [x, 16, -1.8, 0.9, 4.4, 1.8]), [0, 13, 0, 0.9, 8, 0.9],
    ],
    triangles: [72, 28], detail: 5, warm: 'ground', warmer: [2, 14], albedo: 0.48,
  },
  cornerhouse: {
    boxes: [
      [0, 0, 0, 11.6, 13, 11.6], [0, 13, 0, 11.8, 6.5, 12, 0, [1, 0]], [0, 13, 0, 12, 6.5, 11.8, 0, [0, 1]], [3.7, 0, 3.7, 4.5, 17.5, 4.5], [3.7, 17.5, 3.7, 4.6, 6.4, 4.6, 0, [0, 0]], [-3, 16, -3, 1.5, 4.4, 1],
    ],
    triangles: [64, 44], detail: 5, warm: 'ground', warmer: [2, 14], albedo: 0.42,
  },
  container: { file: water('cargo-container-a'), fit: { z: 6 }, triangles: [160, 60], detail: 3, warm: 'none', warmer: [-3, -3], albedo: 0.15, skin: 'metal' },
};
