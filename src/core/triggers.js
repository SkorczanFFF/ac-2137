import { haltOf } from '../units/trains.js';
import { state } from './state.js';

export const clock = () => state.time + state.rush;

const begun = id => state.stages.findLast(stage => !id || stage.id === id);
const isAt = ({ at: [x, z], radius }, place) => Math.hypot(place.x - x, place.z - z) < radius;
const hasHalted = (id, place, { marks, trains }) => trains.some(train => train.side === 'hostile' && haltOf(train, marks[id]) === place);
const isActive = ({ side, alive, squad }) => side === 'hostile' && alive && squad.awake;

export const conditions = {
  time: seconds => clock() >= seconds,
  route: (meters, { objective }) => objective.anchor >= meters,
  voyage: (meters, { ferry }) => ferry.along >= meters,
  stage: id => Boolean(begun(id)),
  after: (seconds, _, { stage }) => clock() >= begun(stage)?.since + seconds,
  fallen: (id, { marks, obstacles }) => obstacles.some(thing => thing.fallen && isAt(marks[id], thing)),
  standing: (id, { marks, obstacles }) => !obstacles.some(thing => (thing.fallen || thing.leaning) && isAt(marks[id], thing)),
  leaning: (id, { marks, obstacles }) => obstacles.some(thing => thing.leaning && isAt(marks[id], thing)),
  blocked: (id, { marks, obstacles }) => obstacles.some(thing => thing.heap && isAt(marks[id], thing)),
  cleared: (id, { marks, units }) => !units.some(unit => isActive(unit) && isAt(marks[id], unit.position)),
  halted: (id, field) => hasHalted(id, 'at', field),
  short: (id, field) => hasHalted(id, 'before', field),
};

export const conditionTypes = {
  time: { takes: 'seconds', editable: true },
  route: { takes: 'metres', editable: true },
  voyage: { takes: 'metres' },
  stage: { takes: 'stage' },
  after: { takes: 'seconds' },
  fallen: { takes: 'mark' },
  standing: { takes: 'mark' },
  leaning: { takes: 'mark' },
  blocked: { takes: 'mark' },
  cleared: { takes: 'mark' },
  halted: { takes: 'mark' },
  short: { takes: 'mark' },
};

export const createTriggers = field => when => Object.entries(when).every(([name, value]) => conditions[name](value, field, when));
