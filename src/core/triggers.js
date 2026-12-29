import { buildings } from '../config/destruction.js';
import { hullGap } from '../units/targets.js';
import { isFlooded } from '../world/terrain.js';
import { haltOf } from '../units/trains.js';
import { state } from './state.js';

export const clock = () => state.time + state.rush;

const begun = id => state.stages.findLast(stage => !id || stage.id === id);
export const isAt = ({ at: [x, z], radius }, place) => Math.hypot(place.x - x, place.z - z) < radius;
export const housesAt = (mark, things) => things.filter(thing => buildings[thing.model]?.frame && isAt(mark, thing));
const isMarked = (mark, thing) => isAt(mark, thing) && (!mark.models || mark.models.includes(thing.model));
const hasHalted = (id, place, { marks, trains }) => trains.some(train => train.side === 'hostile' && haltOf(train, marks[id]) === place);
const isAcross = (ship, { at: [x, z], radius }) => ship.side === 'hostile' && ship.afloat && !ship.arms && (!ship.alive || ship.sailed) && hullGap(ship, { x, y: ship.position.y, z }) < radius;
const isDamaged = ({ alive, veil, health, left, model }) => alive && !veil && (left < 1 || health < buildings[model]?.health / 2);
const isActive = ({ side, alive, squad }) => side === 'hostile' && alive && squad.awake;
const isHeld = (id, { marks, units }) => units.some(unit => isActive(unit) && isAt(marks[id], unit.position));

export const conditions = {
  time: seconds => clock() >= seconds,
  route: (meters, { objective }) => objective.anchor >= meters,
  voyage: (meters, { ferry }) => !ferry.fetching && ferry.along >= meters,
  stage: id => Boolean(begun(id)),
  after: (seconds, _, { stage }) => clock() >= begun(stage)?.since + seconds,
  fallen: (id, { marks, obstacles }) => obstacles.some(thing => thing.fallen && isMarked(marks[id], thing)),
  razed: (id, { marks, obstacles }) => housesAt(marks[id], obstacles).every(({ fallen }) => fallen),
  standing: (id, { marks, obstacles }) => !obstacles.some(thing => (thing.fallen || thing.leaning) && isMarked(marks[id], thing)),
  leaning: (id, { marks, obstacles }) => obstacles.some(thing => thing.leaning && isMarked(marks[id], thing)),
  damaged: (id, { marks, obstacles }) => obstacles.some(thing => isDamaged(thing) && isMarked(marks[id], thing)),
  blocked: (id, { marks, obstacles, units }) => obstacles.some(thing => thing.heap && isAt(marks[id], thing)) || units.some(unit => isAcross(unit, marks[id])),
  cleared: (id, field) => !isHeld(id, field),
  reached: isHeld,
  halted: (id, field) => hasHalted(id, 'at', field),
  short: (id, field) => hasHalted(id, 'before', field),
  raised: (id, { marks, spans }) => spans.some(span => span.isUp && isAt(marks[id], span)),
  lowered: (id, { marks, spans }) => spans.some(span => span.isDown && span.alive && isAt(marks[id], span)),
  flooded: (id, { marks: { [id]: { at: [x, z] } } }) => isFlooded({ x, z }),
  broken: (id, { marks, ice }) => Boolean(ice?.hasHole(marks[id])),
  whole: (id, { marks, ice }) => Boolean(ice) && !ice.hasHole(marks[id]),
};

export const conditionTypes = {
  time: { takes: 'seconds' },
  route: { takes: 'metres' },
  voyage: { takes: 'metres' },
  stage: { takes: 'stage' },
  after: { takes: 'seconds' },
  fallen: { takes: 'mark', wrecks: true },
  razed: { takes: 'mark', wrecks: true },
  standing: { takes: 'mark' },
  leaning: { takes: 'mark' },
  damaged: { takes: 'mark' },
  blocked: { takes: 'mark', wrecks: true },
  cleared: { takes: 'mark' },
  reached: { takes: 'mark' },
  halted: { takes: 'mark' },
  short: { takes: 'mark' },
  raised: { takes: 'mark' },
  lowered: { takes: 'mark' },
  flooded: { takes: 'mark' },
  broken: { takes: 'mark' },
  whole: { takes: 'mark' },
};

export const createTriggers = field => when => Object.entries(when).every(([name, value]) => conditions[name](value, field, when));
