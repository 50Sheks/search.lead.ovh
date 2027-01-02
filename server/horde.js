/* One co-op match, on a thread of its own. Any search makes a map, and a big one takes seconds to build, so nobody else's match waits
   for it. Started by coop.js, which passes on whatever the players send. The enemies are the game's own (see horde.inside.js) */
'use strict';
const { parentPort, workerData } = require('worker_threads'), fs = require('fs'), path = require('path'), vm = require('vm');
const { FILES, read, bake, rules } = require('./world'), { Cars } = require('./cars');
const { TAU, GUN_IDS } = rules;

const TICK = 50, PATIENCE = 45e3;                        // milliseconds: between updates, and how long to wait for people whose maps are still loading
const post = (id, data) => parentPort.postMessage([id, data]);        // id 0: everybody
const say = (p, o) => post(p.id, JSON.stringify(o)), now = () => Date.now(), num = (v, or = 0) => typeof v === 'number' && Number.isFinite(v) ? v : or;

const room = { window: {}, matchMedia: () => ({ matches: false }), console, setTimeout, document: {} }; vm.createContext(room);
new vm.Script(`(function () {${read([...FILES.slice(0, 7), 'core/state', ...FILES.slice(7), 'game/weapons', 'game/effects', 'game/enemies', 'game/turns', 'game/giants', 'game/hurt', 'game/troops', 'game/wild', 'game/patrols', 'game/garrison', 'game/heavy', 'game/cars'])}\n;${bake}\n${fs.readFileSync(path.join(__dirname, 'horde.inside.js'), 'utf8')}\n})();`, { filename: 'horde' }).runInContext(room);
const game = room.window.inside, map = game.begin(workerData.seed, workerData.difficulty), friendly = !!workerData.friendly;
if (!map) { parentPort.postMessage([0, null, 'That one\u2019s for playing on your own']); return; }

const players = new Map(), began = now(); let over = false, shots = [];
const tell = o => { const s = JSON.stringify(o); for (const p of players.values()) if (p.in) post(p.id, s); };
/* What cars.js expects of a match */
const garage = { tough: 1, o: {}, now, foes: (a, b) => friendly && a !== b, clear: () => true, hurt: () => {}, inside: (x, z, by = 0) => Math.hypot(x, z) < map.arena + 3 + by, tell(o) { tell(o); if (o.t === 'bang') { const c = this.cars?.list[o.n]; if (c) game.bomb(c.x, c.y + 0.7, c.z, c.hitBy?.in ? c.hitBy : c.by || c.gunner); } },
  get all() { return [...players.values()]; }, get live() { return [...players.values()].filter(p => p.in && p.alive); },
  world: { W: { lid: () => 1e9, garage: map.garage.map(c => ({ x: c.x, z: c.z, yaw: c.yaw, id: c.id, paint: c.paint, y: c.deck ? c.deck.y - c.down : undefined })) }, props: game.props, use: game.use, walled: game.walled, blocked: game.blocked, terrain: game.terrain, floorAt: game.floorAt, pumpsAt: game.pumpsAt } };
const cars = garage.cars = new Cars(garage);
game.host = {
  tell: say,
  // aboard: it was meant for somebody in it. Otherwise whoever's in it says what blasts near them did
  dent(c, n, aboard) { if (aboard || !c.by && !c.gunner) cars.hit(c, n, null); },
  // A free car, out of the sky
  deliver(c, drop = 40) { let q = cars.list.find(q => q.gone && now() > q.backAt - 5e3); if (!q) { if (cars.list.length >= Math.max(44, map.garage.length + 8)) return; q = { n: cars.list.length, gone: true, backAt: 0 }; cars.list.push(q); } q.home = { x: c.x, z: c.z, yaw: c.yaw, id: c.id, paint: c.paint, drop }; cars.put(q); },
  page(n, about, secs, note) { tell({ t: 'page', n, about, secs, note }); for (const p of players.values()) if (p.in && !p.alive) back(p); }
};

/* ---------- Coming and going ---------- */
function join(id, name) {
  const p = { id, name, in: false, ready: false, alive: false, epoch: 0, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, flags: 0, gun: 0, look: 0, state: 0, hp: 100, car: null, satAt: 0, ack: 0, notes: [], hunt: game.freshHunt(), kills: 0, downs: 0, at: now(), since: now(), socket: { tell: o => say(p, o) } };
  p.me = game.someone(p); players.set(id, p); game.join(p); game.size(players.size);
}
function leave(id) { const p = players.get(id); if (!p) return; if (p.car) cars.leave(p, true); p.in = p.alive = false; players.delete(id); game.leave(p); game.size(Math.max(1, players.size)); tell({ t: 'team', table: table() }); finished(); }
function enter(p) {                                      // their map's up
  if (p.in) return; p.ready = p.in = true; for (const c of cars.list) say(p, cars.news(c)); say(p, { t: 'felled', list: [...cars.felled] }); back(p); say(p, { t: 'where', n: game.page });
}
function back(p) {
  const [x, y, z] = game.spot(p); p.epoch = (p.epoch + 1) & 255; Object.assign(p, { alive: true, x, y, z, hp: 100, car: null, bladeAt: 0 }); Object.assign(p.me, { x, y, z, vx: 0, vz: 0, hp: 100 });
  say(p, { t: 'back', x, y, z, epoch: p.epoch }); tell({ t: 'team', table: table() });
}
function down(p) {
  if (!p.in || !p.alive) return; if (p.car) cars.leave(p, true); p.alive = false; p.downs++; tell({ t: 'down', id: p.id }); tell({ t: 'team', table: table() }); finished();
}
const table = () => [...players.values()].map(p => [p.id, p.kills, p.downs, p.alive ? 1 : 0]);
function finished() {
  const here = [...players.values()].filter(p => p.in); if (over || !here.length || here.some(p => p.alive)) return;
  over = true; tell({ t: 'over', page: game.page, table: table() }); post(0, 'over');
}

/* ---------- What players send ---------- */
function heard(p, b) {
  if (!p.in || over || !b.length) return; const kind = b[0];
  if (kind === 1 && b.length === 16 || kind === 4 && b.length === 18) {
    if (b[1] !== p.epoch || !p.alive) return; const back = p.car && p.car.gunner === p; if ((kind === 4) !== (!!p.car && !back)) return; const t = now(), dt = Math.max(0.01, (t - p.at) / 1000), x = p.x, y = p.y, z = p.z; p.at = t;
    if (kind === 4) { cars.drive(p, b); if (!p.car) return; p.yaw = p.car.yaw + Math.PI; p.pitch = 0; p.flags = 1; }
    else if (back) { p.x = p.car.x; p.y = p.car.y; p.z = p.car.z; p.yaw = b.readUInt16LE(8) / 65535 * TAU; p.pitch = b.readInt8(10) / 127 * 1.5; p.flags = 9; }
    else { p.x = b.readInt16LE(2) / 64; p.y = b.readInt16LE(4) / 64; p.z = b.readInt16LE(6) / 64; const l = Math.hypot(p.x, p.z), most = map.arena + 3; if (l > most) { p.x *= most / l; p.z *= most / l; } p.yaw = b.readUInt16LE(8) / 65535 * TAU; p.pitch = b.readInt8(10) / 127 * 1.5; p.flags = b[11] & 231; p.gun = b[12] < GUN_IDS.length ? b[12] : 0; }
    const o = kind === 4 ? 15 : 13, k = 1 - Math.exp(-dt * 12), m = p.me; p.hp = Math.min(100, b[o]); p.state = b[o + 1]; p.look = b[o + 2];
    if (dt < 1 && Math.hypot(p.x - x, p.z - z) < 6) { m.vx += ((p.x - x) / dt - m.vx) * k; m.vz += ((p.z - z) / dt - m.vz) * k; } else m.vx = m.vz = 0;
    Object.assign(m, { x: p.x, y: p.y, z: p.z, yaw: p.yaw, hp: p.hp }); m.on.camo = p.state & 1; m.ground = !!(p.flags & 1); m.low = (p.flags & 34) === 34 ? 1.25 : p.flags & 2 ? 0.85 : p.flags & 32 ? 0.55 : 0;
  } else if (kind === 5 && b.length >= 4) {              // hits, things done to enemies, shots for show, and hits on friends
    p.ack = b.readUInt16LE(1); let o = 3;
    while (o < b.length) {
      const what = b[o++];
      if (what === 1 && o + 9 <= b.length) { if (p.alive) game.hit(p, b.readUInt16LE(o), b.readFloatLE(o + 2), b[o + 6], b.readInt8(o + 7) / 127, b.readInt8(o + 8) / 127); o += 9; }
      else if (what === 2 && o + 7 <= b.length) { if (p.alive) game.mark(p, b.readUInt16LE(o), b[o + 2], b.readFloatLE(o + 3)); o += 7; }
      else if (what === 3 && o + 6 <= b.length) { if (p.alive && shots.length < 60 && b[o] < GUN_IDS.length) shots.push(Buffer.concat([Buffer.from([p.id]), b.subarray(o, o + 6)])); o += 6; }
      else if (what === 4 && o + 5 <= b.length) { const q = players.get(b[o]), n = b.readFloatLE(o + 1); if (friendly && q && q !== p && q.in && q.alive && p.alive && n > 0) { if (q.car) cars.hit(q.car, Math.min(n, 400), p); else say(q, { t: 'ouch', n: Math.min(150, n), x: p.x, z: p.z, by: p.id }); } o += 5; }
      else return;
    }
  }
}
const SHOWN = { shell: ['x', 'y', 'z', 'vx', 'vy', 'vz'], field: ['x', 'y', 'z', 'vx', 'vy', 'vz', 'life', 'far', 'size', 'fling', 'reach'], spell: ['x', 'y', 'z', 'n'], cast: ['n'], zap: ['a', 'b', 'c', 'd', 'e', 'f', 'w', 'life'], beam: ['x', 'z'] };
function hear(p, o) {
  if (o.t === 'ready') { enter(p); return; } if (!p.in || over) return;
  if (o.t === 'down') down(p);
  else if (o.t === 'car' && p.alive) { if (Number.isInteger(o.n)) cars.use(p, o.n, o.gun); }
  else if (o.t === 'fell') { if (p.car) cars.fell(p, o.i); }
  else if (o.t === 'dent' && p.alive) { const c = o.c === undefined ? p.car : cars.list[o.c], n = num(o.n); if (c && !c.gone && n > 0) cars.hit(c, Math.min(n, 2000), p); }
  else if (o.t === 'throw' && p.alive) { if (now() < (p.bladeAt || 0)) return; const id = ['saber', 'katana', 'bat', 'axe'].includes(o.id) ? o.id : 'saber'; p.bladeAt = now() + rules.THROWN[id].rest * 1000 - 400; p.bladeTill = now() + 9000; for (const q of players.values()) if (q !== p && q.in) say(q, { t: 'blade', by: p.id, id, yaw: num(o.yaw), pitch: Math.max(-1.6, Math.min(1.6, num(o.pitch))) }); }
  else if (o.t === 'act' && p.alive && ['smoke', 'drink'].includes(o.k)) { for (const q of players.values()) if (q !== p && q.in) say(q, { t: 'act', id: p.id, k: o.k }); }
  // Something for the others to see: a rocket, a black hole, a bolt of lightning. It's only a picture of it, and only numbers and known names get through
  else if (o.t === 'show' && p.alive && Object.hasOwn(SHOWN, o.k)) {
    const q = { t: 'show', k: o.k, by: p.id }; for (const k of SHOWN[o.k]) q[k] = Math.max(-1000, Math.min(1000, num(o[k])));
    if (o.k === 'shell' || o.k === 'field') { if (typeof o.id !== 'string' || !Object.hasOwn(rules.ARMS, o.id)) return; q.id = o.id; } if (['hole', 'pulse', 'grav', 'beam', 'storm', 'fire', 'spikes', 'sith', 'inferno', 'star', 'mutiny', 'lock'].includes(o.kind)) q.kind = o.kind; if (Array.isArray(o.color) && o.color.length === 3) q.color = o.color.map(v => Math.max(0, Math.min(2, num(v)))); if (o.big === true) q.big = true;
    for (const r of players.values()) if (r !== p && r.in) say(r, q);
  }
}
parentPort.on('message', ([what, id, a]) => { try { const p = players.get(id); if (what === 'join') join(id, a); else if (what === 'leave') leave(id); else if (what === 'b' && p) heard(p, Buffer.from(a.buffer, a.byteOffset, a.byteLength)); else if (what === 'o' && p) hear(p, a); } catch (e) { console.error('co-op:', e.message); } });

/* ---------- Every tick ---------- */
const out = Buffer.alloc(16384);
function snapshot() {
  const b = out, here = [...players.values()].filter(p => p.in); b[0] = 5; b.writeUInt32LE((now() - began) >>> 0, 1); b[5] = Math.min(255, game.page); b.writeUInt16LE(Math.min(65535, game.left), 6); let o = 8; const at = v => Math.round(Math.max(-511, Math.min(511, v)) * 64);
  const live = here.filter(p => p.alive); b[o++] = live.length;
  for (const p of live) { b[o] = p.id; b.writeInt16LE(at(p.x), o + 1); b.writeInt16LE(at(p.y), o + 3); b.writeInt16LE(at(p.z), o + 5); b.writeUInt16LE(Math.round(((p.yaw % TAU + TAU) % TAU) / TAU * 65535), o + 7); b.writeInt8(Math.round(Math.max(-1, Math.min(1, p.pitch / 1.5)) * 127), o + 9); b[o + 10] = p.flags | (p.car ? 16 : 0); b[o + 11] = p.gun; b[o + 12] = p.hp; b[o + 13] = p.look; o += 14; }
  b[o++] = here.length; for (const p of here) { b[o] = p.id; b.writeUInt16LE(p.ack, o + 1); o += 3; }
  b[o++] = shots.length; for (const s of shots) { s.copy(b, o); o += 7; } shots = [];
  o = cars.write(b, o); o = game.write(b, o); return Uint8Array.prototype.slice.call(b, 0, o);
}
let due = now() + TICK, last = now();
function beat() {
  const t = now(), dt = Math.min(0.12, (t - last) / 1000); last = t;
  const list = [...players.values()], waiting = list.some(p => !p.ready && t - p.since < PATIENCE) && game.page === 0;
  if (list.some(p => p.in) && !over) {
    cars.tick(Math.max(0.001, dt), t); for (const c of cars.list) c.ground = true;
    if (!waiting) { const steps = dt > 0.06 ? 3 : 2; for (let i = 0; i < steps; i++) game.step(dt / steps, cars.out); }
    for (const p of list) { if (p.in && p.notes.length) say(p, { t: 'fx', l: p.notes }); p.notes = []; }
    const s = snapshot(); for (const p of list) if (p.in) post(p.id, s);
  }
  due = now() - due > 250 ? now() + TICK : due + TICK; setTimeout(beat, Math.max(5, due - now()));
}
post(0, 'ready'); beat();
