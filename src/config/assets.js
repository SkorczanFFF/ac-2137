const car = name => `car-kit/files/Models/GLB format/${name}.glb`;
const nature = name => `nature-kit/files/Models/GLTF format/${name}.glb`;
const city = name => `city-kit-industrial/files/Models/GLB format/${name}.glb`;

export const models = {
  truck: { file: car('truck'), fit: { z: 5.6 }, triangles: [900, 160], detail: 3, warm: 'engine', warmer: [5, 86], albedo: 0.3 },
  flatbed: { file: car('truck-flat'), fit: { z: 5.6 }, triangles: [900, 160], detail: 3, warm: 'engine', warmer: [5, 86], albedo: 0.34 },
  van: { file: car('van'), fit: { z: 5 }, triangles: [900, 160], detail: 3, warm: 'engine', warmer: [5, 78], albedo: 0.5 },
  ambulance: { file: car('ambulance'), fit: { z: 6 }, triangles: [900, 160], detail: 3, warm: 'engine', warmer: [5, 86], albedo: 0.85 },
  pine: { file: nature('tree_pineDefaultA'), fit: { y: 11 }, triangles: [230, 50], detail: 3, warm: 'none', cover: 0.5, warmer: [9, 9], albedo: 0.13 },
  pineRound: { file: nature('tree_pineRoundC'), fit: { y: 9 }, triangles: [206, 50], detail: 3, warm: 'none', cover: 0.5, warmer: [7, 7], albedo: 0.16 },
  bush: { file: nature('plant_bushDetailed'), fit: { y: 1.3 }, triangles: [104, 30], detail: 1.5, warm: 'none', warmer: [6, 6], albedo: 0.18 },
  rock: { file: nature('rock_largeB'), fit: { y: 2 }, triangles: [85, 30], detail: 2, warm: 'none', cover: 1.6, warmer: [8, 8], albedo: 0.4 },
  house: { file: city('building-h'), fit: { y: 7 }, triangles: [698, 160], detail: 6, warm: 'ground', warmer: [2, 14], albedo: 0.5 },
  depot: { file: city('building-i'), fit: { y: 6.5 }, triangles: [798, 160], detail: 6, warm: 'ground', warmer: [2, 12], albedo: 0.42 },
  workshop: { file: city('building-d'), fit: { y: 12 }, triangles: [900, 160], detail: 6, warm: 'ground', warmer: [2, 17], albedo: 0.46 },
};
