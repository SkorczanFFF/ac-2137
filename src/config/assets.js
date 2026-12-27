const car = name => `car-kit/files/Models/GLB format/${name}.glb`;
const nature = name => `nature-kit/files/Models/GLTF format/${name}.glb`;
const water = name => `watercraft-kit/files/Models/GLB format/${name}.glb`;
const city = name => `city-kit-industrial/files/Models/GLB format/${name}.glb`;

export const models = {
  truck: { file: car('truck'), fit: { z: 5.6 }, triangles: [900, 160], detail: 3, warm: 'engine', warmer: [5, 86] },
  flatbed: { file: car('truck-flat'), fit: { z: 5.6 }, triangles: [900, 160], detail: 3, warm: 'engine', warmer: [5, 86] },
  van: { file: car('van'), fit: { z: 5 }, triangles: [900, 160], detail: 3, warm: 'engine', warmer: [5, 78] },
  ambulance: { file: car('ambulance'), fit: { z: 6 }, triangles: [900, 160], detail: 3, warm: 'engine', warmer: [5, 86] },
  speedboat: { file: water('boat-speed-d'), fit: { z: 8.4 }, triangles: [250, 90], detail: 3, warm: 'stern', warmer: [4, 70], afloat: true },
  ferry: { file: water('ship-ocean-liner-small'), fit: { z: 46 }, triangles: [1750, 400], detail: 6, warm: 'funnel', warmer: [6, 46], afloat: true },
  pine: { file: nature('tree_pineDefaultA'), fit: { y: 11 }, triangles: [230, 50], detail: 3, warm: 'none', cover: 0.5, warmer: [9, 9] },
  pineRound: { file: nature('tree_pineRoundC'), fit: { y: 9 }, triangles: [206, 50], detail: 3, warm: 'none', cover: 0.5, warmer: [7, 7] },
  palm: { file: nature('tree_palmTall'), fit: { y: 9 }, triangles: [190, 60], detail: 3, warm: 'none', cover: 0.45, warmer: [7, 7] },
  oak: { file: nature('tree_oak'), fit: { y: 8 }, triangles: [196, 50], detail: 3, warm: 'none', cover: 0.5, warmer: [8, 8] },
  scrub: { file: nature('plant_bushLarge'), fit: { y: 1.6 }, triangles: [60, 24], detail: 1.5, warm: 'none', warmer: [5, 5] },
  bush: { file: nature('plant_bushDetailed'), fit: { y: 1.3 }, triangles: [104, 30], detail: 1.5, warm: 'none', warmer: [6, 6] },
  rock: { file: nature('rock_largeB'), fit: { y: 2 }, triangles: [85, 30], detail: 2, warm: 'none', cover: 1.6, warmer: [8, 8] },
  house: { file: city('building-h'), fit: { y: 7 }, triangles: [698, 160], detail: 6, warm: 'ground', warmer: [2, 14] },
  depot: { file: city('building-i'), fit: { y: 6.5 }, triangles: [798, 160], detail: 6, warm: 'ground', warmer: [2, 12] },
  workshop: { file: city('building-d'), fit: { y: 12 }, triangles: [900, 160], detail: 6, warm: 'ground', warmer: [2, 17] },
  warehouse: { file: city('building-s'), fit: { x: 28 }, triangles: [876, 160], detail: 6, warm: 'ground', warmer: [1, 12] },
  container: { file: water('cargo-container-a'), fit: { z: 6 }, triangles: [160, 60], detail: 3, warm: 'none', warmer: [-3, -3] },
};
