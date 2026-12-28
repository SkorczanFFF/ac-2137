import { Matrix4, Vector3 } from 'three';
import { lifts as rules } from '../config/destruction.js';
import { emit } from '../core/events.js';
import { isAt } from '../core/triggers.js';
import { moveInstance } from '../render/visibility.js';
import { isNear, outOfHull } from './hull.js';
import { isOnSpan, sunken } from './terrain.js';

const matrix = new Matrix4();

const carry = ({ position, matrices = [] }, rise) => {
  position.y += rise;
  for (let i = 13; i < matrices.length; i += 16) matrices[i] += rise;
};

export const createLifts = ({ lifts = [], marks }, { obstacles, spans, units, physics, effects, isDue }, crush) => {
  const list = spans.map(span => ({
    ...lifts.find(lift => isAt(marks[lift.span], span)), span,
    towers: obstacles.filter(thing => thing.hoist && Math.hypot(thing.x - span.x, thing.z - span.z) < rules.reach),
    middle: new Vector3(span.x, span.base, span.z), patience: rules.patience, speed: 0,
  }));
  for (const { span, seconds } of list) {
    span.isJammed = !seconds;
    physics.lay(span);
  }

  const moveTo = ({ span }, level) => {
    const lying = units.filter(({ alive, afloat, position }) => !alive && !afloat && isNear(span, position) && position.y > span.level - rules.slack);
    for (const wreck of lying) carry(wreck, level - span.level);
    span.level = level;
    physics.lay(span);
    moveInstance(span, matrix.makeRotationY(span.turn).setPosition(span.x, level - sunken, span.z));
  };

  const letGo = ({ span, middle }) => {
    crush({ losses: [], isUnder: place => place.y > span.base - rules.slack && isOnSpan(span, place), at: middle });
    span.isDown = false;
  };

  const raise = (lift, dt) => {
    const { span, seconds } = lift;
    if (span.isDown) {
      lift.patience -= dt;
      if (lift.patience > 0 && units.some(({ alive, afloat, sheltered, position }) => alive && !afloat && !sheltered && isOnSpan(span, position))) return;
      letGo(lift);
    }
    const top = span.base + span.rises;
    moveTo(lift, Math.min(span.level + span.rises / seconds * dt, top));
    span.isUp = span.level === top;
  };

  const drop = (lift, dt) => {
    const { span, middle } = lift;
    span.isUp = false;
    lift.speed += rules.gravity * dt;
    moveTo(lift, Math.max(span.level - lift.speed * dt, span.base));
    if (span.level > span.base) return;
    span.isDown = true;
    for (const end of [-1, 1]) {
      const { x, z } = outOfHull(span, [0, end * span.hull.z]);
      effects.dust(new Vector3(x, span.base, z), span.hull.x);
    }
    emit('collapsed', { at: middle });
    crush({ losses: [], isUnder: place => isOnSpan(span, place), at: middle, guilty: true });
  };

  return {
    update(dt) {
      for (const lift of list) {
        const { span, towers, when } = lift;
        if (!span.alive) {
          physics.clear(span);
          continue;
        }
        span.isJammed ||= towers.some(({ alive }) => !alive);
        if (span.isJammed && !span.isDown) drop(lift, dt);
        span.isShut = !span.isDown || !span.isJammed && (span.isShut || isDue(when));
        if (span.isShut && !span.isJammed && !span.isUp) raise(lift, dt);
      }
    },
  };
};
