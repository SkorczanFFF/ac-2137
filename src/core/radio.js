import { emit } from './events.js';
import { state } from './state.js';

const holdTime = 2.5;
const showTime = 5;
const repeatTime = 25;
const spoken = {};

export const say = (key, urgent = false) => {
  const busy = state.radio && state.time < state.radio.since + holdTime;
  if (!urgent && (busy || state.time < spoken[key] + repeatTime)) return false;
  spoken[key] = state.time;
  state.radio = { key, since: state.time, until: state.time + showTime };
  emit('radio', { key });
  return true;
};
