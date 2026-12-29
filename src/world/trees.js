import { Matrix4, Vector3 } from 'three';
import { isTree } from '../config/assets.js';
import { trees as rules } from '../config/destruction.js';
import { moveInstance } from '../render/visibility.js';
import { grounded, heightAt } from './terrain.js';

const { sway } = rules;
const up = new Vector3(0, 1, 0);
const axis = new Vector3();
const matrix = new Matrix4();
const hidden = new Matrix4().makeScale(0, 0, 0);

const felledBy = blast => blast * Math.min(blast * rules.reach, 1);

const restAngle = ({ x, z, scale, box }, away) => {
  const length = box.max.y * scale;
  const rise = heightAt(x + away.x * length, z + away.z * length) - heightAt(x, z);
  return Math.PI / 2 - Math.atan2(rise + box.max.x * scale * 0.6, length);
};

const fall = ({ tree, height, lean, speed, away, rest }, dt) => {
  speed.addScaledVector(away, rules.gravity / height * Math.sin(lean.length() + 0.05) * dt);
  lean.addScaledVector(speed, dt);
  if (lean.length() < rest) return true;
  lean.setLength(rest);
  speed.multiplyScalar(-rules.bounce);
  return speed.length() > 0.15;
};

const swing = ({ lean, speed, pace, shock }, dt) => {
  speed.addScaledVector(lean, -(pace ** 2) * dt).multiplyScalar(Math.exp(-2 * sway.damping * pace * dt));
  lean.addScaledVector(speed, dt);
  if (shock || Math.hypot(lean.length(), speed.length() / pace) > sway.still) return true;
  lean.setScalar(0);
  return false;
};

export const createTrees = (cover, posts, darken) => {
  const moving = new Map();

  const stir = tree => {
    const height = tree.box.max.y * tree.scale;
    const upright = new Matrix4().fromArray((tree.lamp ?? tree).sector.matrices, (tree.lamp ?? tree).slot * 16);
    const body = { tree, height, upright, pace: Math.sqrt(sway.stiffness / height), lean: new Vector3(), speed: new Vector3() };
    moving.set(tree, body);
    return body;
  };

  return {
    blast(at, { blast, push }, feltAt) {
      const felled = felledBy(blast);
      const reach = blast * sway.reach;
      for (const tree of [...cover.nearby(at, reach), ...posts]) {
        const gap = Math.hypot(tree.x - at.x, tree.z - at.z);
        const falls = gap <= felled && gap <= felledBy(feltAt(grounded(tree.x, tree.z)).blast);
        if (gap > reach || !tree.radius || !(tree.lamp ? falls : isTree(tree.model))) continue;
        const peak = blast * sway.lean * (1 - (gap - felled) / (reach - felled));
        const body = moving.get(tree) ?? stir(tree);
        if (!falls && body.shock?.peak >= peak) continue;
        const heading = Math.atan2(tree.x - at.x, tree.z - at.z) + (falls ? (Math.random() - 0.5) * 0.5 : 0);
        const away = new Vector3().setFromCylindricalCoords(1, heading, 0);
        body.shock = { away, wait: gap / rules.shock, peak };
        if (!falls) continue;
        tree.radius = 0;
        if (tree.user?.cover === tree) tree.user.cover = null;
        if (tree.lamp) {
          moveInstance(tree.lamp, hidden);
          darken(tree);
        }
        Object.assign(body.shock, { kick: push * 0.12 * (1.2 - gap / felled), rest: restAngle(tree, away) });
      }
    },
    update(dt) {
      for (const body of moving.values()) {
        const { tree, upright, lean, speed, pace, shock } = body;
        if (shock) shock.wait -= dt;
        if (shock?.wait <= 0) {
          const { away, peak, rest, kick = pace * (peak - lean.dot(away)) } = shock;
          speed.addScaledVector(away, Math.max(0, kick - speed.dot(away)));
          Object.assign(body, { away, rest, shock: null });
        }
        if (!(body.rest ? fall : swing)(body, dt)) moving.delete(tree);
        matrix.makeRotationAxis(axis.crossVectors(up, lean).normalize(), lean.length()).multiply(upright).copyPosition(upright);
        moveInstance(tree, matrix);
      }
    },
  };
};
