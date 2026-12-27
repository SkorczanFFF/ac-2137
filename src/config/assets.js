const car = name => `car-kit/files/Models/GLB format/${name}.glb`;
const nature = name => `nature-kit/files/Models/GLTF format/${name}.glb`;
const water = name => `watercraft-kit/files/Models/GLB format/${name}.glb`;
const city = name => `city-kit-industrial/files/Models/GLB format/${name}.glb`;

export const models = {
  truck: { file: car('truck'), fit: { z: 5.6 }, triangles: [900, 160], detail: 3, warm: 'engine', warmer: [5, 86], albedo: 0.3 },
  flatbed: { file: car('truck-flat'), fit: { z: 5.6 }, triangles: [900, 160], detail: 3, warm: 'engine', warmer: [5, 86], albedo: 0.34 },
  van: { file: car('van'), fit: { z: 5 }, triangles: [900, 160], detail: 3, warm: 'engine', warmer: [5, 78], albedo: 0.5 },
  ambulance: { file: car('ambulance'), fit: { z: 6 }, triangles: [900, 160], detail: 3, warm: 'engine', warmer: [5, 86], albedo: 0.85 },
  speedboat: { file: water('boat-speed-d'), fit: { z: 8.4 }, triangles: [250, 90], detail: 3, warm: 'stern', warmer: [4, 70], albedo: 0.55, afloat: true },
  ferry: { file: water('ship-ocean-liner-small'), fit: { z: 46 }, triangles: [1750, 400], detail: 6, warm: 'funnel', warmer: [6, 46], albedo: 0.42, afloat: true },
  pine: { file: nature('tree_pineDefaultA'), fit: { y: 11 }, triangles: [230, 50], detail: 3, warm: 'none', cover: 0.5, warmer: [9, 9], albedo: 0.13 },
  pineRound: { file: nature('tree_pineRoundC'), fit: { y: 9 }, triangles: [206, 50], detail: 3, warm: 'none', cover: 0.5, warmer: [7, 7], albedo: 0.16 },
  palm: { file: nature('tree_palmTall'), fit: { y: 9 }, triangles: [190, 60], detail: 3, warm: 'none', cover: 0.45, warmer: [7, 7], albedo: 0.16 },
  oak: { file: nature('tree_oak'), fit: { y: 8 }, triangles: [196, 50], detail: 3, warm: 'none', cover: 0.5, warmer: [8, 8], albedo: 0.14 },
  scrub: { file: nature('plant_bushLarge'), fit: { y: 1.6 }, triangles: [60, 24], detail: 1.5, warm: 'none', warmer: [5, 5], albedo: 0.17 },
  bush: { file: nature('plant_bushDetailed'), fit: { y: 1.3 }, triangles: [104, 30], detail: 1.5, warm: 'none', warmer: [6, 6], albedo: 0.18 },
  rock: { file: nature('rock_largeB'), fit: { y: 2 }, triangles: [85, 30], detail: 2, warm: 'none', cover: 1.6, warmer: [8, 8], albedo: 0.4 },
  house: { file: city('building-h'), fit: { y: 7 }, triangles: [698, 160], detail: 6, warm: 'ground', warmer: [2, 14], albedo: 0.5 },
  depot: { file: city('building-i'), fit: { y: 6.5 }, triangles: [798, 160], detail: 6, warm: 'ground', warmer: [2, 12], albedo: 0.42 },
  workshop: { file: city('building-d'), fit: { y: 12 }, triangles: [900, 160], detail: 6, warm: 'ground', warmer: [2, 17], albedo: 0.46 },
  warehouse: { file: city('building-s'), fit: { x: 28 }, triangles: [876, 160], detail: 6, warm: 'ground', warmer: [1, 12], albedo: 0.46 },
  container: { file: water('cargo-container-a'), fit: { z: 6 }, triangles: [160, 60], detail: 3, warm: 'none', warmer: [-3, -3], albedo: 0.15 },
};
