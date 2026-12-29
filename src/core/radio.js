import { emit } from './events.js';
import { state } from './state.js';

const holdTime = 2.5;
const showTime = 5;
const repeatTime = 25;
const spoken = {};

export const say = (key, urgent = false, hold = holdTime) => {
  const busy = state.radio && state.time < state.radio.since + Math.max(hold, state.radio.hold);
  if (!urgent && (busy || state.time < spoken[key] + repeatTime)) return false;
  spoken[key] = state.time;
  state.radio = { key, hold, since: state.time, until: state.time + showTime };
  emit('radio', { key });
  return true;
};
