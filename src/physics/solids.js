import { Quaternion, Vector3 } from 'three';
import { trees } from '../config/destruction.js';
import { footing } from '../world/terrain.js';

const up = new Vector3(0, 1, 0);

const pointsOf = ({ attributes: { position } }, scale) => Float32Array.from({ length: position.count * 3 }, (_, i) => position.getComponent(Math.floor(i / 3), i % 3) * scale);

const stands = ({ solid, radius, alive = true, isRolling }) => solid && radius > 0 && alive && !isRolling;

export const createSolids = (RAPIER, world, library, group) => {
  const colliders = new Map();

  const shapeOf = ({ model, radius, scale, box, heap }) => {
    const half = box.max.y * scale / 2;
    if (heap || trees.models.includes(model)) return { shape: RAPIER.ColliderDesc.cylinder(half, radius), lift: half };
    return { shape: RAPIER.ColliderDesc.convexHull(pointsOf(library[model].far, scale)), lift: 0 };
  };

  const raise = thing => {
    const { x, z, turn, settled } = thing;
    const { shape, lift } = shapeOf(thing);
    shape.setTranslation(x, footing(x, z, settled) + lift, z).setRotation(new Quaternion().setFromAxisAngle(up, turn)).setFriction(0.9).setCollisionGroups(group);
    colliders.set(thing, world.createCollider(shape));
  };

  const remove = thing => {
    world.removeCollider(colliders.get(thing), true);
    colliders.delete(thing);
  };

  return {
    raise(things, parts) {
      for (const thing of things) {
        if (!stands(thing)) continue;
        if (!colliders.has(thing)) raise(thing);
        if (parts.some(({ position }) => colliders.get(thing).containsPoint(position))) remove(thing);
      }
    },
    clear(isNeeded) {
      for (const thing of [...colliders.keys()]) if (!stands(thing) || !isNeeded(thing)) remove(thing);
    },
  };
};
