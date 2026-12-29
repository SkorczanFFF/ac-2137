import { limits } from '../config/limits.js';
import { people } from '../config/people.js';
import { arrivals, startOrders } from '../config/tactics.js';
import { vehicles } from '../config/vehicles.js';
import { wagons } from '../missions/validate.js';
import { doc } from './document.js';
import { button, make } from './dom.js';
import { angle, choiceField, fold, idField, named, note, numberField, placeFields, row, switchField, title } from './fields.js';
import { locate } from './items.js';
import { pathOf, routeOf } from './marks.js';
import { session } from './session.js';
import { t } from './texts.js';
import { defaults } from './tools.js';
import { spotOf } from './unit-handles.js';
import { fits, mayCarry, mayJoinConvoy, orderOf } from './unit-rules.js';
import { addWagon, extendCourse, purposeOf, purposes, railOf, renameTrain, setArrival, setDeparture, setDetour, setKind, setOrder, setPlace, setPost, setPurpose, setRail, setRoad, setSide, setVehicle, setVoyage, setWagon, spanMarks } from './units.js';
import { triggerFields } from './when.js';
import { lineFields, lossKeys } from './words.js';

const guess = { metre: { start: 100 }, wait: { start: 60 } };

const yesNo = (label, isOn, set, blocked = false) => choiceField(label, isOn ? 'yes' : '', [['', t('no')], ['yes', t('yes'), blocked && !isOn]], value => { set(Boolean(value)); });
const nameField = (label, value, names, set, none) => choiceField(label, value ?? '', [...none ? [['', none]] : [], ...names.map(name => [name, name])], set);
const metreField = (label, holder, key, path, options) => numberField(label, holder, key, [0, Math.floor(path.length)], options);
const pointFields = home => {
  const { value } = locate(doc.data, session.selected);
  return placeFields(Array.isArray(value) ? value : home, 0, 1);
};

const triggerAs = (item, key, optional, words) => {
  const own = name => name === 'when' ? key : name;
  const holder = new Proxy(item, {
    get: (target, name) => name === 'at' ? spotOf(doc.data, target) ?? target.at : target[own(name)],
    set: (target, name, value) => Reflect.set(target, own(name), value),
    deleteProperty: (target, name) => Reflect.deleteProperty(target, own(name)),
  });
  return triggerFields(holder, optional, words);
};
const signalFields = (label, item, key) => [
  yesNo(label, item[key], isOn => {
    if (isOn) item[key] = { time: defaults.time };
    else delete item[key];
  }),
  item[key] && triggerAs(item, key, false, { label: t('signal') }),
];

const roadField = (item, isNeeded) => choiceField(t('road'), item.road ?? '', [['', t('straight'), isNeeded], ...Object.keys(doc.data.map.roads).map(name => [name, name])], value => setRoad(item, value));

const riderFields = group => {
  const { trains } = doc.data.mission;
  const { ride } = group;
  const train = trains.find(({ id }) => id === ride.train);
  return [
    row(
      nameField(t('train'), ride.train, trains.filter(other => other.wagons.length).map(({ id }) => id), id => Object.assign(ride, { train: id, wagon: 1 })),
      numberField(t('wagon'), ride, 'wagon', [limits.wagon[0], train?.wagons.length ?? limits.wagon[1]]),
    ),
    note(t('rideAbout')),
  ];
};

const arrivalFields = (group, road) => {
  const { trains = [] } = doc.data.mission;
  const hasSeats = trains.some(train => train.wagons.length);
  const options = people[group.kind].arms ? arrivals : [];
  if (!options.length && !hasSeats) return null;
  return [
    choiceField(t('arrivalName'), group.ride ? 'train' : group.arrival ?? '', [['', t('onFoot')], ...named('arrival', options), ['train', t('arrival.train'), !hasSeats]], value => setArrival(group, value)),
    group.ride && riderFields(group),
    fits('groups', group, 'stop') && metreField(t('stop'), group, 'stop', road, guess.metre),
  ];
};

const defenceFields = group => fold('defence',
  yesNo(t('sectorUse'), group.sector, isOn => setPost(group, 'sector', isOn)),
  yesNo(t('innerUse'), group.inner, isOn => setPost(group, 'inner', isOn)),
  group.inner && signalFields(t('retreat'), group, 'retreat'));

const groupForm = group => {
  const { arms } = people[group.kind];
  const { roads } = doc.data.map;
  const road = Object.hasOwn(roads, group.road) && pathOf(roads[group.road].points);
  return [
    choiceField(t('kindName'), group.kind, named('kind', Object.keys(people)), value => setKind(group, value)),
    row(numberField(t('count'), group, 'count', limits.count), numberField(t('radius'), group, 'radius', limits.radius)),
    arms && choiceField(t('orderName'), orderOf(group), named('order', Object.keys(startOrders)), value => setOrder(group, value)),
    fits('groups', group, 'road') && (group.order === 'advance' ? roadField(group, group.arrival === 'truck') : nameField(t('ambushRoad'), group.road, Object.keys(roads), value => setRoad(group, value), t('ownRoad'))),
    road && fits('groups', group, 'until') && metreField(t('until'), group, 'until', road, guess.metre),
    (!arms || group.order === 'advance') && arrivalFields(group, road),
    group.order !== 'guard' && triggerFields(group, !group.order && !group.ride),
    pointFields(group.at),
    fits('groups', group, 'sector') && defenceFields(group),
  ];
};

const departureFields = voyage => {
  const isTimed = Number.isFinite(voyage.departs);
  return [
    choiceField(t('departsWhen'), isTimed ? '' : 'signal', [['', t('atSecond')], ['signal', t('atSignal')]], value => setDeparture(voyage, Boolean(value))),
    isTimed ? numberField(t('departs'), voyage, 'departs', limits.trigger) : triggerAs(voyage, 'departs', false, { label: t('signal') }),
    numberField(t('wait'), voyage, 'wait', limits.trigger, guess.wait),
  ];
};

const extendButton = (key, course) => button(t('extendCourse'), () => extendCourse(key), { disabled: course.length >= limits.course[1], chosen: session.tool?.key === `extend.${key}` });

const detourFields = (car, id) => {
  const { voyage } = car;
  const { detour } = voyage;
  const path = pathOf([car.at, ...voyage.course]);
  return fold('detour',
    yesNo(t('detourUse'), detour, isOn => setDetour(car, isOn)),
    detour && [
      triggerAs(detour, 'when', false, { label: t('signal') }),
      row(metreField(t('detourFrom'), detour, 'from', path), metreField(t('detourUntil'), detour, 'until', path)),
      extendButton(`${id}.voyage.detour.course`, detour.course),
    ]);
};

const vehicleForm = (car, key) => {
  const { map: { waterways = {} }, mission } = doc.data;
  const id = `vehicles.${key}`;
  const { voyage } = car;
  const isTaken = mission.vehicles.some(other => other !== car && other.voyage);
  return [
    choiceField(t('kindName'), car.kind, named('vehicle', Object.keys(vehicles)), value => setVehicle(car, value)),
    routeOf(doc.data) && mayJoinConvoy(car) && choiceField(t('where'), car.at ? 'map' : 'convoy', named('standing', ['convoy', 'map']), value => setPlace(car, value === 'convoy')),
    car.at ? [
      mayCarry(car) && yesNo(t('carries'), voyage, isOn => setVoyage(car, isOn), isTaken),
      isTaken && !voyage && mayCarry(car) && note(t('carriesTaken')),
      fits('vehicles', car, 'road') && roadField(car),
      fits('vehicles', car, 'waterway') && Object.keys(waterways).length > 0 && nameField(t('waterway'), car.waterway, Object.keys(waterways), value => {
        if (value) car.waterway = value;
        else delete car.waterway;
      }, t('openWater')),
      voyage ? departureFields(voyage) : triggerFields(car, true),
      numberField(t('turn'), car, 'turn', limits.turn, angle),
      pointFields(car.at),
      voyage && [extendButton(`${id}.voyage.course`, voyage.course), detourFields(car, id), fold('noticed', note(t('noticedAbout')), triggerFields(car, true))],
    ] : numberField(t('offset'), car, 'offset', limits.offset),
  ];
};

const trainForm = train => {
  const { map: { rails = {} }, mission: { trains } } = doc.data;
  const { voyage } = train;
  const path = Object.hasOwn(rails, train.rail) ? railOf(train) : { length: limits.trigger[1] };
  const purpose = purposeOf(train);
  const mayTake = train.side === 'friendly' && !trains.some(other => other !== train && other.voyage);
  const others = trains.filter(other => other !== train).map(({ id }) => id);
  return [
    row(idField(t('name'), train.id, value => renameTrain(train, value), others), choiceField(t('sideName'), train.side, named('kind', ['friendly', 'hostile']), value => setSide(train, value))),
    nameField(t('rail'), train.rail, Object.keys(rails), value => setRail(train, value)),
    row(metreField(t('trainAt'), train, 'at', path), numberField(t('trainSpeed'), train, 'speed', limits.trainSpeed)),
    choiceField(t('purposeName'), purpose, named('purpose', Object.keys(purposes)).map(([name, text]) => [name, text, name === 'carries' && !voyage && !mayTake]), value => setPurpose(train, value)),
    purpose === 'stops' && metreField(t('trainStop'), train, 'stop', path),
    purpose === 'passes' && metreField(t('trainTo'), train, 'to', path, guess.metre),
    voyage ? [departureFields(voyage), metreField(t('trainTo'), voyage, 'to', path, guess.metre), title(t('gangway')), placeFields(voyage.gangway, 0, 1)] : triggerAs(train, 'when', true),
    switchField(t('brakes'), train, 'brakes'),
    title(t('wagons')),
    make('div', { className: 'palette' }, train.wagons.map((model, i) => choiceField(String(i + 1), model, [...named('model', wagons), ['', t('removeWagon')]], value => setWagon(train, i, value)))),
    button(t('addWagon'), () => addWagon(train), { disabled: train.wagons.length >= limits.wagons[1] }),
  ];
};

const liftForm = lift => [
  nameField(t('span'), lift.span, [...new Set([lift.span, ...spanMarks(doc.data)])], value => { lift.span = value; }),
  numberField(t('liftTime'), lift, 'seconds', limits.liftTime),
  triggerAs(lift, 'when', false),
];

const lossForm = loss => [
  ...lineFields(t('lossText'), loss, lossKeys()),
  triggerFields(loss, false),
  signalFields(t('lossUntil'), loss, 'until'),
];

export const unitForms = { groups: groupForm, vehicles: vehicleForm, trains: trainForm, lifts: liftForm, losses: lossForm };
