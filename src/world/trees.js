import { MathUtils, Matrix4, Quaternion, Vector3 } from 'three';
import { trees as rules } from '../config/destruction.js';
import { moveInstance } from '../render/visibility.js';
import { grounded, heightAt } from './terrain.js';

const up = new Vector3(0, 1, 0);
const axis = new Vector3();
const scaling = new Vector3();
const tilt = new Quaternion();
const yaw = new Quaternion();
const matrix = new Matrix4();

const restAngle = ({ x, z, scale, box }, heading) => {
  const length = box.max.y * scale;
  const rise = heightAt(x + Math.sin(heading) * length, z + Math.cos(heading) * length) - heightAt(x, z);
  return Math.PI / 2 - Math.atan2(rise + box.max.x * scale * 0.6, length);
};

export const createTrees = cover => {
  const falling = new Set();

  return {
    fell(at, { blast, push }) {
      const reach = blast ** 2 * rules.reach;
      for (const tree of cover.nearby(at, reach)) {
        const gap = Math.hypot(tree.x - at.x, tree.z - at.z);
        if (gap > reach || !tree.radius || !rules.models.includes(tree.model)) continue;
        const heading = Math.atan2(tree.x - at.x, tree.z - at.z) + (Math.random() - 0.5) * 0.5;
        tree.radius = 0;
        if (tree.user?.cover === tree) tree.user.cover = null;
        falling.add({ tree, heading, wait: gap / rules.shock, angle: 0, speed: push * 0.12 * (1.2 - gap / reach), rest: restAngle(tree, heading) });
      }
    },
    update(dt) {
      for (const fall of falling) {
        const { tree, heading, rest } = fall;
        fall.wait -= dt;
        if (fall.wait > 0) continue;
        fall.speed += rules.gravity / (tree.box.max.y * tree.scale) * Math.sin(fall.angle + 0.05) * dt;
        fall.angle = MathUtils.clamp(fall.angle + fall.speed * dt, 0, rest);
        if (fall.angle === rest) {
          fall.speed *= -rules.bounce;
          if (fall.speed > -0.15) falling.delete(fall);
        }
        tilt.setFromAxisAngle(axis.set(Math.cos(heading), 0, -Math.sin(heading)), fall.angle);
        tilt.multiply(yaw.setFromAxisAngle(up, tree.turn));
        moveInstance(tree, matrix.compose(grounded(tree.x, tree.z), tilt, scaling.setScalar(tree.scale)));
      }
    },
  };
};
