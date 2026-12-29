import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
const [, , name, playerName = 'good', modeName = 'arcade', device = 'desktop', verbose] = process.argv;
const home = process.cwd();
const root = process.env.SIM_ROOT ?? home;
globalThis.matchMedia = query => ({ matches: query.includes('coarse') === (device === 'touch') });
Object.defineProperty(globalThis, 'localStorage', { value: { getItem: key => key === 'settings' ? JSON.stringify({ mode: modeName, quality: 'low' }) : null, setItem() {} }, configurable: true });
globalThis.ProgressEvent ??= Event;
const src = p => import(pathToFileURL(root + '/' + p).href);
const json = p => JSON.parse(readFileSync(root + '/src/' + p, 'utf8'));
const THREE = await src('node_modules/three/build/three.module.js');
THREE.DefaultLoadingManager.setURLModifier(path => 'data:;base64,' + readFileSync(root + '/public' + path, 'base64'));
const { guns } = await src('src/config/guns.js');
const { selectGun } = await src('src/core/input.js');
const { updateVisibility } = await src('src/render/visibility.js');
const { createGame, simulate, worldOrder } = await src('src/simulation.js');
const mission = json('missions/' + name + '.json');
const map = json('maps/' + mission.map + '.json');
const game = createGame(mission, map);
for (const [, load] of worldOrder) await load(game);
const { state, camera, battle } = game;
state.height = 720;
camera.aspect = 1.8;
const players = {
  none: null,
  novice: { delay: 12, gain: 1.6, learn: 0.5, think: 3.5, pan: 55, error: 9, lead: 0.2, sight: 130, recognise: 2.6 },
  slow: { delay: 9, gain: 2, learn: 0.8, think: 2.6, pan: 80, error: 6, lead: 0.5, sight: 170, recognise: 1.6 },
  fair: { delay: 8, gain: 2.4, learn: 1.2, think: 1.6, pan: 140, error: 3.5, lead: 0.8, sight: 230, recognise: 0.8 },
  ace: { delay: 5, gain: 3.4, learn: 1.8, think: 0.5, pan: 420, error: 1.4, lead: 1, sight: 450, recognise: 0.15 },
  good: { delay: 6, gain: 3, learn: 1.6, think: 0.9, pan: 240, error: 2, lead: 0.95, sight: 300, recognise: 0.3 },
};
const player = players[playerName];
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const placeOf = thing => thing.position ?? thing;
const last = new Map();
let target = null, wait = 0, seen = 0, offset = new THREE.Vector3(), shots = 0;
const stages = (mission.stages ?? []).flat();
const goalOf = () => (state.stages ?? []).map(({ id }) => stages.find(stage => stage.id === id)?.goal).findLast(Boolean)?.type ?? mission.goal.type;
let goalType = goalOf();
const isStore = o => o.alive && o.charge && !('isRolling' in o);
const holes = {};
// SIM_BURN="wagon:-200:0,home:212:-60" lights the grain at these places in these stages, otherwise the player spares it.
const burns = (process.env.SIM_BURN ?? '').split(',').filter(Boolean).map(text => {
  const [stage, x, z] = text.split(':');
  const at = [Number(x), Number(z)];
  return { stage, burn: true, x: at[0], z: at[1], get alive() { return !battle.wildfire.hasBurnt({ at, radius: 5 }); } };
});
const kindles = (place, gun) => Boolean(mission.grain) && battle.wildfire.kindles(place, guns[gun].blast, 6);
const choices = () => {
  const due = burns.filter(({ stage, alive }) => alive && stage === state.stages.at(-1)?.id);
  if (due.length) return due;
  // SIM_RASH opens the water without waiting for the people below.
  if (!process.env.SIM_RASH && state.status.some(({ key, value }) => key.startsWith('risk') && value)) return [];
  const next = [mission.stages?.[state.stages.length - 1] ?? []].flat();
  if (process.env.SIM_STOP && next.some(({ when }) => when?.short)) return battle.vehicles.trains.leads().filter(({ side, position }) => side === 'hostile' && Math.hypot(position.x, position.z) < state.area);
  const open = next.flatMap(({ when }) => when?.fallen ?? when?.broken ?? []);
  if (process.env.SIM_MARK === 'none') return [];
  const name = open.includes(process.env.SIM_MARK) ? process.env.SIM_MARK : open[0];
  const mark = mission.marks?.[name];
  if (next.some(({ when }) => when?.broken === name)) return mark ? [holes[name] ??= { alive: true, x: mark.at[0], z: mark.at[1] }] : [];
  return mark ? battle.obstacles.filter(o => o.alive && o.health < Infinity && flat(o, { x: mark.at[0], z: mark.at[1] }) < mark.radius) : [];
};
const isInside = ({ position }) => Math.hypot(position.x, position.z) < state.area + 5;
const isEnemy = u => u.alive && u.side === 'hostile' && (!u.poses || state.stages.some(({ id }) => stages.find(stage => stage.id === id)?.signalsOff)) && (!u.vehicle || u.arms || u.troops || u.way || goalType === 'intercept');
const scared = new Map();
// SIM_FELL=boats:malthouse,granary:granary:wave fells the building with scars at a mark, from the stage named before it to the one named after it. The player hits the foot of the scarred wall while it can be seen, with 40 mm between the shells of 105 mm.
const jobs = (process.env.SIM_FELL ?? '').split(',').filter(Boolean).map(job => {
  const [stage, id, end] = job.split(':');
  const isThere = thing => thing.scars && flat(thing, { x: mission.marks[id].at[0], z: mission.marks[id].at[1] }) < mission.marks[id].radius;
  const { x, z, scars: { side } } = map.objects.find(isThere);
  return { stage, end, side, house: battle.obstacles.find(o => o.x === x && o.z === z), thing: { alive: true, position: new THREE.Vector3() }, aside: 0, up: 5 };
});
const aimAtWall = ({ side, house, thing, aside, up }) => {
  const [sin, cos] = [Math.sin(side), Math.cos(side)];
  const { max } = house.box;
  const depth = Math.abs(sin * Math.cos(house.turn) - cos * Math.sin(house.turn)) > 0.7 ? max.x : max.z;
  const wall = { x: house.x + sin * depth + cos * aside, z: house.z + cos * depth - sin * aside };
  const down = up / (state.plane.y - house.level - up);
  thing.position.set(wall.x + (wall.x - state.plane.x) * down, 0, wall.z + (wall.z - state.plane.z) * down);
  return ((state.plane.x - wall.x) * sin + (state.plane.z - wall.z) * cos) / state.plane.distanceTo(thing.position) > 0.3;
};
const isIn = stage => state.stages.some(({ id }) => id === stage);
const nextJob = () => jobs.find(job => isIn(job.stage) && !isIn(job.end) && !job.house.leaning && !job.house.fallen && aimAtWall(job));
const choose = () => {
  const job = nextJob();
  const isLoaded = state.ammo.g105.reload <= 0 && state.ammo.g105.rounds > 0;
  if (job && (isLoaded || !battle.units.some(u => isEnemy(u) && u.squad?.awake !== false && isInside(u)))) {
    if (job.thing !== target) Object.assign(job, { aside: (Math.random() - 0.5) * job.house.box.max.x, up: 2 + Math.random() * 8 });
    return { thing: job.thing, gun: isLoaded ? 'g105' : 'g40' };
  }
  const friends = battle.units.filter(u => u.alive && u.side !== 'hostile' && !u.aboard);
  const own = friends.filter(u => u.side === 'friendly');
  const near = list => list.reduce((n, u) => Math.min(n, u), Infinity);
  const foes = battle.units.filter(u => isEnemy(u) && (process.env.HUNT ? u.squad?.order !== 'scattered' : u.squad?.awake !== false) && !u.sheltered && isInside(u));
  const chosen = choices();
  const stores = goalType === 'demolition' ? battle.obstacles.filter(isStore) : [];
  let best = null, lowest = Infinity;
  for (const thing of [...foes, ...stores, ...chosen]) {
    const place = placeOf(thing);
    const danger = own.length ? near(own.map(u => flat(u.position, place))) : 300;
    const travel = flat(place, state.aim);
    let score = travel * 0.7 + Math.min(danger, 500) * 0.9 - (thing.vehicle ? 60 : 0) - (thing === target ? 60 : 0);
    if (thing.charge) score = travel * 0.4 + 170;
    if (chosen.includes(thing)) score = travel * 0.4 - 100;
    const linked = thing.charge ? stores.filter(s => flat(s, thing) < 60) : [];
    const scare = linked.some(s => friends.some(u => u.side === 'neutral' && (u.sheltered ? flat(u.house, s) - u.house.radius : flat(u.position, s) - 2) < s.charge.blast));
    if (goalType === 'intercept' && thing.vehicle && !thing.arms) score = travel * 0.6 - 200;
    const crowd = thing.vehicle || !thing.position ? 3 : foes.filter(f => flat(f.position, place) < 12).length;
    const gap = near(friends.map(u => flat(u.position, place)));
    const reach = thing.charge ? thing.charge.blast : 0;
    const gun = thing.charge ? (!scare ? 'g105' : state.time - (scared.get(thing) ?? -99) > 12 ? 'g40' : null) : crowd >= 3 && gap > guns.g105.blast + 4 ? 'g105' : gap > guns.g40.blast + 3 ? 'g40' : gap > guns.g25.blast + 2.5 ? 'g25' : null;
    if (!gun || !thing.burn && kindles(place, gun) && gap <= guns.g25.blast + 2.5) continue;
    if (score < lowest) { lowest = score; best = { thing, gun: thing.burn ? 'g40' : kindles(place, gun) ? 'g25' : gun, scare }; }
  }
  return best;
};
const step = 1 / 30;
const bridgeAt = Number(process.env.SIM_BRIDGE ?? Infinity);
const spans = game.obstacles.filter(o => o.deck);
let plan = null;
const gaps = [];
const flow = { x: 0, z: 0 };
const play = () => {
  wait -= step; seen += step;
  if (wait <= 0 || (plan && plan.thing.alive === false)) {
    const next = choose();
    if (next?.thing !== plan?.thing) seen = 0;
    plan = next; target = plan?.thing ?? null; wait = player.think;
    if (plan) { const ready = state.ammo[plan.gun]; if (ready.reload > 0 && plan.gun === 'g105') plan.gun = 'g40'; if (state.ammo[plan.gun].reload > 0 && !plan.thing.charge && !plan.thing.burn && !kindles(placeOf(plan.thing), 'g40')) plan.gun = plan.gun === 'g40' ? 'g25' : 'g40'; selectGun(plan.gun); }
    offset.set((Math.random() - 0.5) * 2 * player.error, 0, (Math.random() - 0.5) * 2 * player.error);
  }
  state.firing = false;
  if (!plan) return;
  const job = jobs.find(({ thing }) => thing === plan.thing);
  if (job && !aimAtWall(job)) return;
  const place = placeOf(plan.thing);
  const before = last.get(plan.thing) ?? place;
  const speed = new THREE.Vector3(place.x - before.x, 0, place.z - before.z).divideScalar(step);
  last.set(plan.thing, { x: place.x, z: place.z });
  const flight = state.plane.distanceTo(state.aim) / guns[state.gun].velocity;
  const dodge = plan.scare ? 48 : 0;
  const goal = new THREE.Vector3(place.x + dodge, 0, place.z).addScaledVector(speed, flight * player.lead).add(offset);
  gaps.push({ x: goal.x - state.aim.x, z: goal.z - state.aim.z });
  const [late] = gaps.length > player.delay ? gaps.splice(0, gaps.length - player.delay) : gaps;
  const gap = Math.hypot(late.x, late.z);
  const near = gap < 30 ? player.learn * step : 0;
  flow.x += late.x * near; flow.z += late.z * near;
  const [vx, vz] = [late.x * player.gain + flow.x, late.z * player.gain + flow.z];
  const pace = Math.hypot(vx, vz);
  const move = Math.min(1, player.pan / (pace || 1)) * step;
  state.aim.x += vx * move; state.aim.z += vz * move;
  if (gap > player.sight) seen = 0;
  if (gap < 4 && seen > player.recognise) {
    const unsafe = state.danger;
    if (!unsafe) { state.firing = true; shots += 1; if (plan.scare) scared.set(plan.thing, state.time); }
  }
};
const show = () => state.status.map(({ key, value, total }) => key + ' ' + Math.round(value) + '/' + total).join(', ');
const limit = Number(process.env.SIM_UNTIL ?? 1500);
let nextLog = 0;
const log = [];
const M = { total: 0, empty: 0, streak: 0, longest: 0, longestAt: 0, cleared: null, half: null };
while (!state.result && state.time < limit) {
  if (player) { state.track = null; play(); }
  if (state.time > bridgeAt && spans.length && spans.every(o => o.alive)) { const { x, z } = spans[Math.floor(spans.length / 2)]; state.aim.set(x, 0, z); selectGun('g105'); state.firing = state.ammo.g105.rounds > 0; }
  simulate(game, step);
  goalType = goalOf();
  { const live = battle.units.filter(u => isEnemy(u) && !u.escaped && u.squad?.order !== 'scattered');
    M.total ||= live.length;
    const targets = live.filter(u => !u.sheltered && isInside(u)).length + (goalType === 'demolition' ? battle.obstacles.filter(isStore).length : 0);
    if (live.length <= M.total / 2) M.half ??= Math.round(state.time);
    if (!live.length) M.cleared ??= Math.round(state.time);
    if (targets) M.streak = 0; else { M.empty += step; M.streak += step; if (M.streak > M.longest) { M.longest = M.streak; M.longestAt = Math.round(state.time - M.streak); } }
    M.left = live.length; }
  updateVisibility(camera, 1500);
  if (verbose && state.time >= nextLog) { nextLog += 30; const foes = battle.units.filter(u => u.alive && u.side === 'hostile' && u.squad?.awake !== false); log.push(Math.round(state.time) + 's ' + (stages.length ? (state.stages.at(-1).id ?? 'first') + ': ' : '') + show() + ' | active foes ' + foes.length + ' | kills ' + state.kills + (battle.objective.anchor !== undefined ? ' | route ' + Math.round(battle.objective.anchor) : '')); }
}
console.log(JSON.stringify({ won: Boolean(state.result?.won), reason: state.result?.reason ?? 'unfinished', time: Math.round(state.time), status: show(), kills: state.kills, shots, route: state.status.find(s => s.key === "route")?.value, stages: stages.length ? state.stages.slice(1).map(({ id }) => id).join(' ') : undefined, m: M, log: verbose ? log : undefined }));
process.exit(0);
