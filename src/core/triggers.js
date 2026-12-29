import { hullGap } from '../units/targets.js';
import { isFlooded } from '../world/terrain.js';
import { haltOf } from '../units/trains.js';
import { housesAt, isAt, isCracked, isMarked } from './marks.js';
import { state } from './state.js';

export const clock = () => state.time + state.rush;

const begun = id => state.stages.findLast(stage => !id || stage.id === id);
const hasHalted = (id, place, { marks, trains }) => trains.some(train => train.side === 'hostile' && haltOf(train, marks[id]) === place);
const isAcross = (ship, { at: [x, z], radius }) => ship.side === 'hostile' && ship.afloat && !ship.arms && (!ship.alive || ship.sailed) && hullGap(ship, { x, y: ship.position.y, z }) < radius;
const isDamaged = thing => thing.alive && !thing.veil && (thing.left < 1 || isCracked(thing));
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
  crossable: (id, { marks: { [id]: { at: [x, z] } }, ferry, wayfinder }) => Boolean(ferry) && wayfinder.reaches({ x, z }, ferry.gangway),
  cleared: (id, field) => !isHeld(id, field),
  reached: isHeld,
  halted: (id, field) => hasHalted(id, 'at', field),
  short: (id, field) => hasHalted(id, 'before', field),
  raised: (id, { marks, spans }) => spans.some(span => span.isUp && isAt(marks[id], span)),
  lowered: (id, { marks, spans }) => spans.some(span => span.isDown && span.alive && isAt(marks[id], span)),
  flooded: (id, { marks: { [id]: { at: [x, z] } } }) => isFlooded({ x, z }),
  broken: (id, { marks, ice }) => Boolean(ice?.hasHole(marks[id])),
  burnt: (id, { marks, wildfire }) => Boolean(wildfire?.hasBurnt(marks[id])),
  ablaze: (id, { marks, obstacles }) => obstacles.some(thing => thing.caught && isAt(marks[id], thing)),
  whole: (id, { marks, ice }) => Boolean(ice) && !ice.hasHole(marks[id]),
};

export const createTriggers = field => when => Object.entries(when).every(([name, value]) => conditions[name](value, field, when));
