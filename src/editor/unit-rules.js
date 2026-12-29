import { people } from '../config/people.js';
import { defaultOrder } from '../config/tactics.js';
import { vehicles } from '../config/vehicles.js';
import { nextName } from './links.js';

const isArmed = ({ kind }) => Boolean(people[kind].arms);
const isPost = group => isArmed(group) && (orderOf(group) === 'guard' || group.order === 'advance' && people[group.kind].side === 'friendly');
const isAfloat = ({ kind }) => Boolean(vehicles[kind].afloat);
export const orderOf = ({ order, when }) => order ?? defaultOrder(when);
export const mayCarry = ({ kind }) => vehicles[kind].side === 'friendly' && !vehicles[kind].arms;
export const hasCarrier = (items, except) => items.some(item => item !== except && item.voyage);
export const mayJoinConvoy = car => vehicles[car.kind].side === 'friendly' && !isAfloat(car);

// A field stands before the ones that depend on it.
const belongs = {
  groups: {
    order: isArmed,
    road: group => isArmed(group) && orderOf(group) !== 'guard',
    until: group => group.order === 'advance' && group.road,
    ride: group => isArmed(group) ? group.order === 'advance' : group.when,
    arrival: group => group.order === 'advance' && !group.ride,
    stop: group => group.arrival === 'truck' && group.road,
    sector: isPost,
    inner: isPost,
    retreat: group => group.inner,
  },
  vehicles: {
    offset: car => !car.at && mayJoinConvoy(car),
    turn: car => car.at,
    when: car => car.at,
    voyage: car => car.at && mayCarry(car),
    road: car => car.at && !isAfloat(car) && !car.voyage,
    waterway: car => car.at && isAfloat(car),
    cuts: car => car.at && isAfloat(car),
  },
  trains: {
    voyage: train => train.side === 'friendly',
    stop: train => !train.voyage,
    to: train => !train.voyage && train.stop === undefined,
    when: train => !train.voyage,
  },
};

export const fits = (list, item, key) => Boolean(belongs[list][key](item));
export const trim = (list, item) => {
  for (const key of Object.keys(belongs[list])) if (item[key] === undefined || !fits(list, item, key)) delete item[key];
};

export const freeId = (name, taken) => nextName(name.replace(/-?\d+$/, '').slice(0, 20), taken);

export const settleRiders = ({ groups, trains = [] }) => {
  for (const group of groups) {
    const { ride } = group;
    if (!ride) continue;
    const wagons = trains.find(({ id }) => id === ride.train)?.wagons.length;
    if (wagons) ride.wagon = Math.min(ride.wagon, wagons);
    else delete group.ride;
  }
};
