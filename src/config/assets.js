const car = name => `car-kit/files/Models/GLB format/${name}.glb`;
const nature = name => `nature-kit/files/Models/GLTF format/${name}.glb`;
const city = name => `city-kit-industrial/files/Models/GLB format/${name}.glb`;

export const models = {
  truck: { file: car('truck'), fit: { z: 5.6 }, triangles: [900, 160], detail: 3, warm: 'engine', temperature: [-3, 78] },
  flatbed: { file: car('truck-flat'), fit: { z: 5.6 }, triangles: [900, 160], detail: 3, warm: 'engine', temperature: [-3, 78] },
  van: { file: car('van'), fit: { z: 5 }, triangles: [900, 160], detail: 3, warm: 'engine', temperature: [-3, 70] },
  ambulance: { file: car('ambulance'), fit: { z: 6 }, triangles: [900, 160], detail: 3, warm: 'engine', temperature: [-3, 78] },
  pine: { file: nature('tree_pineDefaultA'), fit: { y: 11 }, triangles: [230, 50], detail: 5, warm: 'none', cover: 0.5, temperature: [1, 1] },
  pineRound: { file: nature('tree_pineRoundC'), fit: { y: 9 }, triangles: [206, 50], detail: 5, warm: 'none', cover: 0.5, temperature: [-1, -1] },
  bush: { file: nature('plant_bushDetailed'), fit: { y: 1.3 }, triangles: [104, 30], detail: 1.5, warm: 'none', temperature: [-2, -2] },
  rock: { file: nature('rock_largeB'), fit: { y: 2 }, triangles: [85, 30], detail: 2, warm: 'none', cover: 1.6, temperature: [0, 0] },
  house: { file: city('building-h'), fit: { y: 7 }, triangles: [698, 160], detail: 6, warm: 'ground', temperature: [-6, 6] },
  depot: { file: city('building-i'), fit: { y: 6.5 }, triangles: [798, 160], detail: 6, warm: 'ground', temperature: [-6, 4] },
  workshop: { file: city('building-d'), fit: { y: 12 }, triangles: [900, 160], detail: 6, warm: 'ground', temperature: [-6, 9] },
};
