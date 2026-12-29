import { Group, OrthographicCamera, WebGLRenderer } from 'three';
import { state } from '../core/state.js';
import { createScene } from '../render/scene.js';
import { createThermal } from '../render/thermal.js';
import { forget, updateVisibility } from '../render/visibility.js';
import { createGround } from '../world/ground.js';
import { loadLibrary } from '../world/library.js';
import { createObjects } from '../world/objects.js';
import { buildTerrain } from '../world/terrain.js';
import { view } from './view.js';

const ceiling = 3000;
const squareFov = 90;

const discard = group => {
  if (!group) return;
  group.removeFromParent();
  forget(group);
  group.traverse(node => {
    node.dispose?.();
    node.geometry?.dispose();
    node.material?.dispose();
  });
};

export const createWorld = canvas => {
  const renderer = new WebGLRenderer({ canvas });
  const camera = Object.assign(new OrthographicCamera(), { fov: squareFov, near: 1, far: ceiling * 2 });
  const built = {};
  const keys = {};
  let waiting = null;
  let busy = false;
  camera.up.set(0, 0, -1);

  const build = async map => {
    const { size, seed, relief, climate, roads, squares, rails, stamps, sea, fields, yards, objects, vegetation } = map;
    const wanted = [['climate', climate], ['land', [climate, size, seed, relief, roads, squares, rails, stamps, sea, fields, yards]], ['things', [objects, vegetation]]].map(([key, value]) => [key, JSON.stringify(value)]);
    const changed = Object.fromEntries(wanted.map(([key, value]) => [key, keys[key] !== value]));
    Object.assign(keys, Object.fromEntries(wanted));
    if (changed.climate) {
      built.library = await loadLibrary(climate);
      built.scene = createScene(climate);
      built.thermal?.dispose();
      built.thermal = createThermal(renderer, climate);
      built.thermal.resize(view.width / view.height);
    }
    if (changed.land) {
      discard(built.ground?.group);
      built.terrain = buildTerrain(map);
      built.ground = createGround(built.terrain, map);
      built.scene.add(built.ground.group);
    }
    if (changed.land || changed.things) {
      discard(built.things);
      built.things = new Group();
      createObjects(built.things, built.library, built.terrain, map);
      built.scene.add(built.things);
    }
  };

  return {
    isBusy: () => busy,
    isReady: () => Boolean(built.things),
    footprint(model) {
      const { min, max } = built.library[model].near.boundingBox;
      return [min.x, min.z, max.x, max.z];
    },
    async show(map) {
      waiting = map;
      if (busy) return;
      busy = true;
      try {
        while (waiting) {
          const next = waiting;
          waiting = null;
          await build(next);
        }
      } finally {
        busy = false;
      }
    },
    resize(ratio) {
      renderer.setPixelRatio(ratio);
      renderer.setSize(view.width, view.height, false);
      built.thermal?.resize(view.width / view.height);
    },
    render() {
      if (!built.things) return;
      const [halfWidth, halfHeight] = [view.width * view.scale / 2, view.height * view.scale / 2];
      Object.assign(camera, { left: -halfWidth, right: halfWidth, top: halfHeight, bottom: -halfHeight });
      camera.updateProjectionMatrix();
      camera.position.set(view.x, ceiling, view.z);
      camera.lookAt(view.x, 0, view.z);
      updateVisibility(camera, halfHeight);
      built.thermal.render(built.scene, camera, state);
    },
  };
};
