import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
const [, , name, playerName = 'good', modeName = 'arcade', device = 'desktop', verbose] = process.argv;
const home = process.cwd();
const root = process.env.SIM_ROOT ?? home;
globalThis.matchMedia = query => ({ matches: query.includes('coarse') === (device === 'touch') });
Object.defineProperty(globalThis, 'localStorage', { value: { getItem: key => key === 'settings' ? JSON.stringify({ mode: modeName, quality: 'low' }) : null, setItem() {} }, configurable: true });
const mod = p => import(pathToFileURL(home + '/node_modules/' + p).href);
const src = p => import(pathToFileURL(root + '/src/' + p).href);
const json = p => JSON.parse(readFileSync(root + '/src/' + p, 'utf8'));
const THREE = await mod('three/build/three.module.js');
const { NodeIO } = await mod('@gltf-transform/core/dist/index.js');
const { models } = await src('config/assets.js');
const { guns } = await src('config/guns.js');
const doc = await new NodeIO().read(root + '/public/models.glb');
const meshes = Object.fromEntries(doc.getRoot().listNodes().map(n => [n.getName(), n.getMesh()]));
const geo = key => { const p = meshes[key].listPrimitives()[0]; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p.getAttribute('POSITION').getArray(), 3)); g.setIndex(new THREE.BufferAttribute(p.getIndices().getArray(), 1)); g.computeBoundingBox(); g.computeBoundingSphere(); return g; };
const library = Object.fromEntries(Object.entries(models).map(([id, m]) => [id, { near: geo(id + '_near'), far: geo(id + '_far'), detail: m.detail }]));
const { state } = await src('core/state.js');
const mission = json('missions/' + name + '.json');
const map = json('maps/' + mission.map + '.json');
const { buildTerrain } = await src('world/terrain.js');
const { createGround } = await src('world/ground.js');
const { createObjects } = await src('world/objects.js');
const { createPhysics } = await src('physics/physics.js');
const { createBattle } = await src('combat/battle.js');
const { createScene } = await src('render/scene.js');
const { updateFlight } = await src('render/flight.js');
const { updateVisibility } = await src('render/visibility.js');
const { createRules } = await src('missions/rules.js');
const scene = createScene(map.climate);
const terrain = buildTerrain(map);
const ground = createGround(terrain, map);
scene.add(ground.group);
state.area = map.area; state.gun = 'g40'; state.fov = 6; state.height = 720;
const objects = createObjects(scene, library, terrain, map);
const physics = await createPhysics(terrain);
const camera = new THREE.PerspectiveCamera(6, 1.8, 100, 6000);
const battle = createBattle({ state, scene, camera, library, map, terrain, ground, ...objects, physics }, mission);
const rules = createRules(mission, battle);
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
const goalType = mission.goal.type;
const scared = new Map();
const choose = () => {
  const friends = battle.units.filter(u => u.alive && u.side !== 'hostile' && !u.aboard);
  const own = friends.filter(u => u.side === 'friendly');
  const near = list => list.reduce((n, u) => Math.min(n, u), Infinity);
  const foes = battle.units.filter(u => u.alive && u.side === 'hostile' && (process.env.HUNT ? u.squad?.order !== 'scattered' : u.squad?.awake !== false) && !u.sheltered && (!u.vehicle || u.arms || u.troops || goalType === 'intercept') && Math.hypot(u.position.x, u.position.z) < state.area + 5);
  const stores = goalType === 'demolition' ? battle.obstacles.filter(o => o.alive && o.charge) : [];
  let best = null, lowest = Infinity;
  for (const thing of [...foes, ...stores]) {
    const place = placeOf(thing);
    const danger = own.length ? near(own.map(u => flat(u.position, place))) : 300;
    const travel = flat(place, state.aim);
    let score = travel * 0.7 + Math.min(danger, 500) * 0.9 - (thing.vehicle ? 60 : 0) - (thing === target ? 60 : 0);
    if (thing.charge) score = travel * 0.4 + 170;
    const linked = thing.charge ? stores.filter(s => flat(s, thing) < 60) : [];
    const scare = linked.some(s => friends.some(u => u.side === 'neutral' && (u.sheltered ? flat(u.house, s) - u.house.radius : flat(u.position, s) - 2) < s.charge.blast));
    if (goalType === 'intercept' && thing.vehicle && !thing.arms) score = travel * 0.6 - 200;
    const crowd = thing.vehicle || thing.charge ? 3 : foes.filter(f => flat(f.position, place) < 12).length;
    const gap = near(friends.map(u => flat(u.position, place)));
    const reach = thing.charge ? thing.charge.blast : 0;
    const gun = thing.charge ? (!scare ? 'g105' : state.time - (scared.get(thing) ?? -99) > 12 ? 'g40' : null) : crowd >= 3 && gap > guns.g105.blast + 4 ? 'g105' : gap > guns.g40.blast + 3 ? 'g40' : gap > guns.g25.blast + 2.5 ? 'g25' : null;
    if (!gun) continue;
    if (score < lowest) { lowest = score; best = { thing, gun, scare }; }
  }
  return best;
};
const step = 1 / 30;
const bridgeAt = Number(process.env.SIM_BRIDGE ?? Infinity);
const spans = objects.obstacles.filter(o => o.deck);
let plan = null;
const gaps = [];
const flow = { x: 0, z: 0 };
const ranges = [];
const play = () => {
  wait -= step; seen += step;
  if (wait <= 0 || (plan && plan.thing.alive === false)) {
    const next = choose();
    if (next?.thing !== plan?.thing) seen = 0;
    plan = next; target = plan?.thing ?? null; wait = player.think;
    if (plan) { const ready = state.ammo[plan.gun]; if (ready.reload > 0 && plan.gun === 'g105') plan.gun = 'g40'; if (state.ammo[plan.gun].reload > 0 && !plan.thing.charge) plan.gun = plan.gun === 'g40' ? 'g25' : 'g40'; state.gun = plan.gun; state.fov = guns[plan.gun].fov; }
    offset.set((Math.random() - 0.5) * 2 * player.error, 0, (Math.random() - 0.5) * 2 * player.error);
  }
  state.firing = false;
  if (!plan) return;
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
while (!state.result && state.time < limit) {
  state.time += step;
  ground.clock.value = state.time;
  if (player) { state.track = null; play(); }
  if (state.time > bridgeAt && spans.length && spans.every(o => o.alive)) { const { x, z } = spans[Math.floor(spans.length / 2)]; state.aim.set(x, 0, z); state.gun = 'g105'; state.firing = state.ammo.g105.rounds > 0; }
  updateFlight(state, camera, step);
  globalThis.heldAll = (globalThis.heldAll ?? 0) + 1; { const q = battle.objective; const T = globalThis.T ??= { march: 0, gather: 0, wounded: 0, fight: 0 }; if (q?.members) T[q.contact ? 'fight' : q.speed ? 'march' : q.members.some(m => m.alive && m.down) ? 'wounded' : 'gather'] += step; } if (Math.hypot(state.plane.x - state.aim.x, state.plane.z - state.aim.z) > 1799) globalThis.heldNow = (globalThis.heldNow ?? 0) + 1;
  ranges.push(state.plane.distanceTo(state.aim));
  battle.update(step);
  if (process.env.SIM_DEATHS) for (const u of battle.units) if (!u.alive && u.side === 'neutral' && !u.told) { u.told = true; console.log('ofiara', state.time.toFixed(1), 'w', Math.round(u.position.x), Math.round(u.position.z), u.sheltered ? 'w domu' : 'na dworze', u.house ? 'dom ' + u.house.model + ' ' + u.house.x + ' ' + u.house.z + ' stoi ' + u.house.alive : '', 'cel', Math.round(state.aim.x), Math.round(state.aim.z), state.gun, plan?.thing.charge ? (plan.scare ? 'straszy' : 'zbiornik') : 'wrog', 'zagrozenie', state.danger); }
  rules.update(step);
  { const M = globalThis.M ??= { total: 0, empty: 0, streak: 0, longest: 0, longestAt: 0, cleared: null, half: null };
    const live = battle.units.filter(u => u.alive && u.side === 'hostile' && !u.escaped && u.squad?.order !== 'scattered' && (!u.vehicle || u.arms || u.troops || goalType === 'intercept'));
    M.total ||= live.length;
    const targets = live.filter(u => !u.sheltered && Math.hypot(u.position.x, u.position.z) < state.area + 5).length + (goalType === 'demolition' ? battle.obstacles.filter(o => o.alive && o.charge).length : 0);
    if (live.length <= M.total / 2) M.half ??= Math.round(state.time);
    if (!live.length) M.cleared ??= Math.round(state.time);
    if (targets) M.streak = 0; else { M.empty += step; M.streak += step; if (M.streak > M.longest) { M.longest = M.streak; M.longestAt = Math.round(state.time - M.streak); } }
    M.left = live.length; }
  updateVisibility(camera, 1500);
  if (verbose && state.time >= nextLog) { nextLog += 30; const foes = battle.units.filter(u => u.alive && u.side === 'hostile' && u.squad?.awake !== false); log.push(Math.round(state.time) + 's ' + show() + ' | active foes ' + foes.length + ' | kills ' + state.kills + (battle.objective.anchor !== undefined ? ' | route ' + Math.round(battle.objective.anchor) : '')); }
}
console.log(JSON.stringify({ won: Boolean(state.result?.won), reason: state.result?.reason ?? 'unfinished', time: Math.round(state.time), status: show(), kills: state.kills, shots, held: (globalThis.heldNow ?? 0) / globalThis.heldAll, split: globalThis.T, route: state.status.find(s => s.key === "route")?.value, m: globalThis.M, near: Math.round(Math.min(...ranges)), far: Math.round(Math.max(...ranges)), log: verbose ? log : undefined }));
if (process.env.SIM_LEFT) for (const s of battle.obstacles.filter(o => o.alive && o.charge)) console.log('zbiornik', s.x, s.z, battle.units.filter(u => u.alive && u.side !== 'hostile' && flat(u.position, s) < 45).map(u => u.side[0] + Math.round(flat(u.position, s)) + (u.sheltered ? 's' : '')).join(' '));
if (process.env.SIM_WHERE) {
  const marks = new Map(battle.units.filter(u => u.alive && !u.aboard).map(u => [u, { x: u.position.x, z: u.position.z }]));
  for (let i = 0; i < 600; i++) { state.time += step; ground.clock.value = state.time; updateFlight(state, camera, step); battle.update(step); rules.update(step); }
  for (const [u, at] of marks) if (u.alive && u.side !== 'friendly') console.log(u.side, u.kind ?? u.type ?? '', 'z', Math.round(at.x), Math.round(at.z), 'do', Math.round(u.position.x), Math.round(u.position.z), 'ruch', flat(u.position, at).toFixed(0), u.sheltered ? 'w domu' : '', u.squad?.order ?? '');
}
process.exit(0);
