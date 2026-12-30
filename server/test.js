/* Checks the server from the outside, including being rude to it: node server/test.js */
'use strict';
const { spawn } = require('child_process'), net = require('net'), path = require('path');
const PORT = 8431, ORIGIN = `http://localhost:${PORT}`, wait = ms => new Promise(d => setTimeout(d, ms));
let bad = 0; const check = (what, ok) => { console.log(ok ? '  ok ' : 'FAIL ', what); if (!ok) bad++; };

class Bot {
  constructor(origin = ORIGIN) {
    this.said = []; this.states = 0; this.closed = false; this.ws = new WebSocket(`ws://localhost:${PORT}/play`, { headers: { Origin: origin } }); this.ws.binaryType = 'arraybuffer';
    this.ws.onmessage = m => { if (typeof m.data === 'string') { const o = JSON.parse(m.data); this.said.push(o); if (o.t === 'in') this.id = o.id; if (o.t === 'lobby') this.lobby = o; if (o.t === 'play') this.tell({ t: 'ready' }); if (o.t === 'spawn' || o.t === 'fix') { this.epoch = o.epoch; this.at = o; if (o.t === 'fix') this.fixes = (this.fixes || 0) + 1; } } else { this.states++; this.last = new DataView(m.data); if (this.last.byteLength !== 8 + this.last.getUint8(5) * 12 + this.last.getUint8(6 + this.last.getUint8(5) * 12) * 8) this.odd = true; } };
    this.ready = new Promise(d => { this.ws.onopen = () => d(true); this.ws.onerror = () => {}; this.ws.onclose = () => { this.closed = true; d(false); }; });
  }
  tell(o) { this.ws.send(typeof o === 'string' ? o : JSON.stringify(o)); }
  async join(name, lobby, pass) { if (!await this.ready) return null; const n = this.said.length; this.tell({ t: 'join', name, lobby, pass }); for (let i = 0; i < 100; i++) { const r = this.said.slice(n).find(o => o.t === 'in' || o.t === 'no'); if (r) return r; await wait(20); } return null; }
  move(x, y, z, epoch = this.epoch) { const b = new DataView(new ArrayBuffer(13)); b.setUint8(0, 1); b.setUint8(1, epoch); [x, y, z].forEach((v, i) => b.setInt16(2 + i * 2, Math.round(v * 64), true)); b.setUint8(11, 1); this.ws.send(b.buffer); }
  sees(id) { const b = this.last; for (let i = 0; b && i < b.getUint8(5); i++) { const o = 6 + i * 12; if (b.getUint8(o) === id) return [1, 3, 5].map(k => b.getInt16(o + k, true) / 64); } return null; }
  close() { this.ws.close(); }
}
const status = (url, origin) => new Promise(d => { const s = net.connect(PORT, '127.0.0.1', () => s.write(`GET ${url} HTTP/1.1\r\nHost: localhost\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: AAAAAAAAAAAAAAAAAAAAAA==\r\n${origin ? `Origin: ${origin}\r\n` : ''}\r\n`)); s.once('data', b => { d(+b.toString().slice(9, 12)); s.destroy(); }); s.on('error', () => d(0)); });
// Sends raw bytes after a proper hello, and says whether it was hung up on
const rude = bytes => new Promise(d => { const s = net.connect(PORT, '127.0.0.1', () => s.write(`GET /play HTTP/1.1\r\nHost: localhost\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: AAAAAAAAAAAAAAAAAAAAAA==\r\nOrigin: ${ORIGIN}\r\n\r\n`)); s.once('data', () => { s.write(bytes); const t = setTimeout(() => { d(false); s.destroy(); }, 1500); s.on('data', () => {}); s.on('close', () => { clearTimeout(t); d(true); }); }); s.on('error', () => {}); });

// The rules of a fight, against the real match with the clock in our hands
async function fights() {
  console.log('Fighting'); const { rules, worldOf } = require('./world'), { Match } = require('./match'), { STORE, ARMS, GUN_IDS, RULES, MODES, LADDER } = rules, w = worldOf('culdesac');
  let clock = 1e6; Match.prototype.now = () => clock; const open = (x, z) => { const y = w.terrain(x, z); return !w.blocked(x, y + 0.9, z) && !w.blocked(x, y + 1.6, z) && w.floorAt(x, z, y + 1) - y < 0.2; };
  // Two places 14 m apart, with nothing or something in between
  const pair = clear => { for (let i = 0; i < 20000; i++) { const x = Math.random() * 50 - 25, z = Math.random() * 30 - 15, a = Math.random() * 7, X = x + Math.sin(a) * 14, Z = z + Math.cos(a) * 14; if (!open(x, z) || !open(X, Z)) continue; const o = [x, w.terrain(x, z) + 1.6, z], d = [X - x, w.terrain(X, Z) + 1.2 - o[1], Z - z], l = Math.hypot(...d), far = w.rayWorld(o, d.map(v => v / l), 60), over = [1.6, 2].some(h => { const e = [X - x, w.terrain(X, Z) + h - o[1], Z - z], L = Math.hypot(...e); return w.rayWorld(o, e.map(v => v / L), 60) > L - 1; }); if (clear ? far > l + 1 : far < l - 3 && !over) return [[x, z], [X, Z]]; } throw new Error('nowhere'); };
  const game = (mode, n = 2, map = 'culdesac', held = false) => {          // held: leave out the wait at the start
    const people = [], lobby = { map, mode, limit: MODES[mode].limit, born: 0, everyone: () => people, halt() { this.halted = true; }, goOn(o) { this.on = o; }, news() {}, bots: new Map(), players: new Map(), most: 12, size: 'small' }, m = new Match(lobby); m.stop();
    for (let i = 0; i < n; i++) { const p = { id: i + 1, name: 'p' + i, team: i % 2, said: [], socket: { tell(o) { p.said.push(o); }, send() {} }, epoch: 0, x: 0, y: 0, z: 0 }; people.push(p); lobby.players.set(p.id, p); m.join(p); m.hear(p, { t: 'ready' }); }
    if (!held) m.ends = clock + 1e9; for (const p of people) { p.backAt = 0; m.spawn(p); } if (!MODES[mode].rounds && !held) m.o.starts = 0; clock += 3000; return { m, people, lobby };
  };
  const put = (p, [x, z]) => Object.assign(p, { x, z, y: w.terrain(x, z), movedAt: clock, airAt: clock, room: 4, safe: 0, hp: 100 });
  const pass = (m, ms) => { for (let t = 0; t < ms; t += 50) { clock += 50; m.tick(); } };
  // over: anything to send that isn't true
  const shoot = (m, p, v, over = {}) => {
    const o = [p.x, p.y + 1.65, p.z], d = [v.x - o[0], v.y + 1.2 - o[1], v.z - o[2]], q = { at: clock, yaw: Math.atan2(-d[0], -d[2]), pitch: Math.atan2(d[1], Math.hypot(d[0], d[2])), n: (p.n + 1) & 255, gun: p.gun, epoch: p.epoch, x: p.x, y: p.y, z: p.z, ...over }, b = Buffer.alloc(29);
    b[0] = 3; b[1] = q.epoch; [q.x, q.y, q.z].forEach((c, i) => b.writeInt16LE(Math.round(c * 64), 2 + i * 2)); b[11] = 5; b[12] = q.gun; b.writeUInt32LE(q.at >>> 0, 13); b.writeFloatLE(q.yaw, 17); b.writeFloatLE(q.pitch, 21); b[25] = 165; b[26] = 255; b[28] = q.n; m.heard(p, b);
  };
  const { m, people: [a, b] } = game('tdm'), clear = pair(true), hidden = pair(false), full = () => { const A = m.inHand(a); A.ammo = ARMS[A.id].mag; a.loading = null; a.nextShot = 0; b.hp = 100; b.safe = 0; put(a, clear[0]); put(b, clear[1]); m.snaps = []; pass(m, 400); b.hp = 100; };
  full(); a.aimAt = 0; a.flags = 5; shoot(m, a, b); check('a straight shot hits', b.hp < 100 && a.said.some(o => o.t === 'hit'));
  full(); b.safe = clock + 500; shoot(m, a, b); check('not in the moment after a respawn', b.hp === 100);
  full(); put(a, hidden[0]); put(b, hidden[1]); m.snaps = []; pass(m, 300); b.hp = 100; shoot(m, a, b); check('not through a wall', b.hp === 100);
  full(); b.team = a.team; shoot(m, a, b); check('not your own team', b.hp === 100); b.team = 1 - a.team;
  full(); shoot(m, a, b, { yaw: NaN }); shoot(m, a, b, { pitch: Infinity }); shoot(m, a, b, { yaw: 1e30 }); check('aiming at nonsense does nothing', b.hp === 100);
  full(); shoot(m, a, b, { epoch: a.epoch + 9 }); check('shots from before a respawn are ignored', b.hp === 100);
  full(); { const A = m.inHand(a), was = A.ammo; for (let i = 0; i < 40; i++) shoot(m, a, b); const most = Math.ceil(80 / (ARMS[A.id].rate * 980)) + 1; check('forty shots at once count as no more than the gun can fire', was - A.ammo >= 1 && was - A.ammo <= most); }
  full(); { const A = m.inHand(a), S = ARMS[A.id], was = A.ammo; for (let i = 0; i < 30; i++) { clock += S.rate * 500; shoot(m, a, b, { yaw: 0, pitch: 1 }); } check('nor over time at twice the speed', was - A.ammo <= Math.ceil(30 * 0.5 / 0.98) + 2); }
  full(); { const n = a.n + 1 & 255; shoot(m, a, b, { n }); const hp = b.hp; clock += 1000; shoot(m, a, b, { n }); check('the same shot can\u2019t be used twice', b.hp === hp); }
  full(); m.inHand(a).ammo = 0; shoot(m, a, b); check('not without ammo', b.hp === 100);
  full(); m.inHand(a).ammo = 1; m.hear(a, { t: 'reload' }); clock += 100; shoot(m, a, b); check('not in the middle of a reload', b.hp === 100);
  full(); shoot(m, a, b, { gun: GUN_IDS.indexOf('minigun') }); check('naming a gun you haven\u2019t got keeps the one you have', GUN_IDS[a.gun] === 'sidearm');
  full(); { const x = b.x, z = b.z; const l = Math.hypot(b.x - a.x, b.z - a.z); b.x += (z - a.z) / l * 4; b.z -= (x - a.x) / l * 4; m.snaps = []; pass(m, 1500); b.hp = 100; shoot(m, a, { x, y: b.y, z }, { at: clock - 1500 }); check('claiming to have seen long ago doesn\u2019t work', b.hp === 100); }
  full(); a.room = 4; a.movedAt = clock; shoot(m, a, b, { x: b.x, z: b.z }); check('jumping there isn\u2019t allowed', a.x === clear[0][0]); check('nor shooting from somewhere you aren\u2019t', b.hp === 100);
  { full(); a.aimAt = 0; a.flags = 5; b.hp = 1; shoot(m, a, b); check('a kill counts, pays, and scores', !b.alive && a.kills === 1 && m.scores[a.team] === 1 && a.score === 100); const said = b.said.length; shoot(m, b, a); check('the dead can\u2019t shoot', a.hp === 100); pass(m, RULES.back * 1000 + 300); check('and come back', b.alive && b.said.slice(said).some(o => o.t === 'spawn')); }
  { const cash = a.cash, dear = Object.keys(ARMS).filter(id => ARMS[id].cls === 'Wonder'); a.bornAt = clock; a.strayed = false; for (const id of dear) m.hear(a, { t: 'buy', id }); check(`none of the ${dear.length} wonder weapons are sold`, !a.arms.Wonder); m.hear(a, { t: 'buy', id: 'smg' }); m.hear(a, { t: 'buy', id: 'katana' }); check('guns are free in casual modes', a.arms.Automatic?.id === 'smg' && a.thrown === 'katana' && a.cash === cash); a.arms.Automatic.ammo = 1; a.arms.Automatic.spare = 0; a.safe = 0; m.hurt(a, 999, b, { gun: 'sidearm' }); check('and dying', !a.alive); pass(m, RULES.back * 1000 + 300); check('keeps them, loaded again', a.alive && a.arms.Automatic?.id === 'smg' && a.arms.Automatic.ammo === ARMS.smg.mag && a.arms.Automatic.spare > 0 && a.thrown === 'katana'); a.strayed = false; a.bornAt = clock - RULES.shopTime * 1000 - 1000; m.hear(a, { t: 'buy', id: 'rail' }); check('no shopping once the time is up', !a.arms.Sniper); }
  { // Rounds: guns cost points, and only whoever lives keeps theirs
    const g = game('snd', 4), M = g.m, o = M.o; pass(M, 3000); const p = g.people[0], q = g.people.find(k => k.team !== p.team); p.cash = 100; M.hear(p, { t: 'buy', id: 'smg' }); check('in rounds, no buying what you can\u2019t afford', !p.arms.Automatic && p.cash === 100); for (const k of [p, q]) { k.cash = 1000; M.hear(k, { t: 'buy', id: 'smg' }); } check('buying costs points', p.arms.Automatic?.id === 'smg' && p.cash === 1000 - STORE.smg.price);
    pass(M, 16000); check('the round is on', o.phase === 'live'); p.arms.Automatic.ammo = 7; for (const k of g.people) if (k.team === q.team) { k.safe = 0; M.hurt(k, 999, p, { gun: 'smg' }); } check('and is won', o.phase === 'done' || (pass(M, 100), o.phase === 'done')); pass(M, 6000);
    check('whoever lived keeps their gun, as they left it', o.round === 2 && p.alive && p.arms.Automatic?.id === 'smg' && p.arms.Automatic.ammo === 7 && M.inHand(p).id === 'smg'); check('whoever died starts with a pistol', q.alive && !q.arms.Automatic && !!q.arms.Pistol);
  }
  { // Everyone's held still to begin with, and after that there's only a moment to shop, where you came back
    const g = game('tdm', 2, 'culdesac', true), M = g.m, [p, q] = g.people, at = [p.x, p.z], buy = (k, id) => { M.hear(k, { t: 'buy', id }); return Object.values(k.arms).some(A => A.id === id); };
    check('nobody can move at the start', !M.move(p, p.x + 3, p.y, p.z) && p.x === at[0]); check('or shoot', !M.fire(p, { at: clock, yaw: 0, pitch: 0, eye: 1.6, aim: 0, n: 1 })); check('but they can shop', buy(p, 'smg')); pass(M, 9000); check('for the whole wait', buy(p, 'bolt')); pass(M, 4000); check('then it opens', clock > M.o.starts && !buy(p, 'rail')); check('and the clock starts there', M.ends - M.o.starts === M.playFor);
    q.safe = 0; M.hurt(q, 999, p, { gun: 'smg' }); check('no shopping while you\u2019re out', !buy(q, 'smg')); pass(M, RULES.back * 1000 + 300); check('shopping again on coming back', q.alive && buy(q, 'smg')); q.room = 30; const b = q.x; for (const d of [6, -6]) if (!q.strayed) { q.room = 30; M.move(q, b + d, w.floorAt(b + d, q.z, 2), q.z); } check('but not once you\u2019ve walked off', q.strayed && !buy(q, 'rail'));
  }
  { // Guns get wilder the longer they fire
    const { warm, looseness } = rules, S = ARMS.rifle, H = {}; let t = 5; const was = looseness(S, 1, warm(H, 'rifle', S, t)); for (let i = 0; i < 11; i++) warm(H, 'rifle', S, t += S.rate); const hot = looseness(S, 1, warm(H, 'rifle', S, t += S.rate)); check('spread grows as you hold the trigger', hot > was * 1.8); check('and settles once you stop', looseness(S, 1, warm(H, 'rifle', S, t + 3)) === was);
  }
  { const g = game('gun'); g.people[0].cash = 1e5; g.people[0].bornAt = clock; g.m.hear(g.people[0], { t: 'buy', id: 'smg' }); check('no shop in Gun Game', g.people[0].cash === 1e5 && g.m.inHand(g.people[0]).id === LADDER[0]); }
  // What each mode is played to, and that nothing else gets anybody closer to it
  for (const [mode, n] of [['tdm', 3], ['ffa', 3], ['kc', 3], ['dom', 5], ['hard', 5], ['snd', 2], ['gun', LADDER.length]]) {
    const { m: M, people: [p, q] } = game(mode), O = M.o, kill = () => { q.alive = true; q.hp = 100; if (mode === 'snd') { O.phase = 'live'; O.spawning = false; O.ends = clock + 9e6; p.alive = true; } M.kill(q, p, { gun: 'rail' }); }, at = () => M.M.solo ? M.O.mark(p) : M.scores[p.team]; if (mode !== 'gun') M.limit = n; let went = 0, early = false, bare = null;
    for (; went < 400 && !M.over; went++) {
      if (at() >= n) early = true;
      if (mode === 'dom' || mode === 'hard') { if (!went) { kill(); bare = at() === 0; if (mode === 'dom') O.flags[0].own = p.team, O.flags[0].k = p.team ? 1 : -1; } q.alive = false; q.backAt = clock + 9e6; if (mode === 'hard') { O.until = clock + 9e6; put(p, [O.at.x, O.at.z]); p.y = O.at.y; p.alive = true; } pass(M, 1000); }
      else { kill(); if (mode === 'kc') { bare ??= at() === 0; const g = O.tags.at(-1); put(p, [g.x, g.z]); p.y = g.y; p.alive = true; pass(M, 50); } else if (mode === 'snd') { bare ??= at() === 0; pass(M, 50); if (O.phase === 'done') O.phase = 'live'; } }
    }
    const took = { dom: n * 2, hard: n }[mode] || n; check(`${rules.MODES[mode].name} is played to ${rules.MODES[mode].to}`, M.over && !early && bare !== false && Math.abs(went - took) <= 2 && at() === n && M.won === (M.M.solo ? p.id : p.team), `(${at()} of ${n} after ${went})`);
  }
  { m.scores[a.team] = m.limit - 1; full(); a.aimAt = 0; a.flags = 5; b.hp = 1; shoot(m, a, b); check('reaching the points ends it', m.over && m.options.length > 1); const n = a.score; shoot(m, a, b); check('nothing counts after that', a.score === n); m.hear(a, { t: 'vote', i: 1 }); m.hear(b, { t: 'vote', i: 1 }); m.hear(b, { t: 'vote', i: 99 }); m.hear(b, { t: 'vote', i: 0.5 }); const want = m.options[1]; clock = Math.max(clock, m.until) + 10; m.tick(); check('and the vote decides what\u2019s next', m.lobby.on?.mode === want.mode); }
  { // Search and Destroy, a whole round each way
    const g = game('snd', 4), M = g.m, o = M.o, [p, q, r, s] = g.people; pass(M, 17000); check('the round starts', o.phase === 'live' && g.people.every(k => k.alive)); const at = o.sites[0], bomber = g.people.find(k => k.team === o.att), guard = g.people.find(k => k.team !== o.att);
    M.hear(bomber, { t: 'hold', on: true }); pass(M, 5000); check('no planting away from the sites', o.phase === 'live'); put(guard, [at.x, at.z]); M.hear(guard, { t: 'hold', on: true }); pass(M, 5000); check('defenders can\u2019t plant', o.phase === 'live'); put(bomber, [at.x, at.z]); pass(M, 2000); M.hear(bomber, { t: 'hold', on: false }); pass(M, 100); M.hear(bomber, { t: 'hold', on: true }); pass(M, 2500); check('letting go starts it again', o.phase === 'live'); pass(M, 2000); check('planting works', o.phase === 'planted' && !!o.bomb);
    put(guard, [o.bomb.x, o.bomb.z]); pass(M, RULES.defuse * 1000 + 300); check('so does defusing, and it wins the round', o.phase === 'done' && M.scores[guard.team] === 1); pass(M, 5000 + 16000); check('the next round follows', o.round === 2 && g.people.every(k => k.alive));
    const b2 = g.people.find(k => k.team === o.att); put(b2, [at.x, at.z]); M.hear(b2, { t: 'hold', on: true }); pass(M, 4500); pass(M, RULES.fuse * 1000 + 500); check('left alone, it goes off', o.phase === 'done' && M.scores[b2.team] >= 1 && p.said.some(k => k.t === 'boom' && k.id === 'bomb'));
  }
  { // Killstreaks. Kills them the way a bullet does, so everything counts as it would
    const { STREAKS, planeAt, gullAt } = rules, get = (p, t) => p.said.filter(o => o.t === t), new4 = (mode = 'tdm', on = true) => { const g = game(mode, 4), M = g.m; if (!on) { g.lobby.streaks = false; const { Streaks } = require('./streaks'); M.streaks = new Streaks(M); g.people.forEach(p => M.streaks.join(p)); } M.limit = 1e9; g.people.forEach((p, i) => put(p, [[0, 24], [6, 24], [-6, 24], [12, 24]][i])); return g; };
    const slay = (M, by, v) => { v.alive = true; v.car = null; v.hp = 1; v.safe = 0; M.hurt(v, 50, by, { gun: 'rifle' }); };
    { const { m: M, people: [p, q] } = new4(), had = []; for (let n = 1; n <= 14; n++) { slay(M, p, q); if (get(p, 'bank').at(-1)?.got && p.bank.length > had.length) had.push([n, p.bank.at(-1)]); } check('each streak comes at its number of kills', JSON.stringify(had) === JSON.stringify(Object.entries(STREAKS).map(([id, S]) => [S.kills, id])), JSON.stringify(had));
      M.hurt(p, 500, q, { gun: 'rifle' }); M.spawn(p); check('dying starts the count again, but keeps what was earned', p.run === 0 && p.bank.length === 5); }
    { const g = new4(), M = g.m, [p, q] = g.people; p.bot = true; for (let n = 0; n < 14; n++) slay(M, p, q); check('bots only get the gull and the crate', p.bank.join() === 'gull,crate'); }
    { const M1 = new4('tdm', false), M2 = new4('gun'); for (const { m: M, people: [p, q] } of [M1, M2]) for (let n = 0; n < 5; n++) slay(M, p, q); check('none when the host turns them off, or in Gun Game', !M1.people[0].bank.length && !M2.people[0].bank.length); }
    const g = new4(), M = g.m, [p, q, r, s] = g.people, S = M.streaks, call = (k, id, ...a) => { k.bank = [id]; k.up = null; return S.call(k, id, ...a); };
    { p.bank = []; M.hear(p, { t: 'streak', id: 'ac130' }); M.hear(p, { t: 'streak', id: '__proto__' }); M.hear(p, { t: 'streak' }); M.hear(p, { t: 'ship', g: 0, yaw: 0, pitch: -1, at: 0 }); check('no calling in what you haven\u2019t earned', !S.list.length && !S.falls.length); }
    { check('a gull goes up', call(p, 'gull')); check('one each for a team', !call(r, 'gull') && call(q, 'gull')); const G = S.list[0], at = gullAt(G, S.t()), o = [at[0], at[1] + 5, at[2]], hit = S.struck(q, o, [0, -1, 0], clock, 50); check('only the other side can shoot it', hit?.s === G && !S.struck(r, o, [0, -1, 0], clock, 50)); S.hit(hit, 100, q); check('and down it comes', !S.list.includes(G)); pass(M, 21000); check('they leave by themselves', !S.list.length); }
    { put(p, [0, 24]); const ok = call(p, 'crate'); check('a crate drops', ok); M.hear(p, { t: 'hold', on: true }); const early = S.list.length; pass(M, 3200); put(q, [p.x, p.z]); const gun = S.list[0].gun; M.hear(q, { t: 'hold', on: true }); const A = q.arms[ARMS[gun].cls]; check('anyone can open it once it lands, for a better gun', early === 1 && !S.list.length && A.id === gun && A.boost === STREAKS.crate.boost && get(q, 'kit').at(-1).crate); q.safe = 0; M.hurt(q, 500, p, { gun: 'rifle' }); M.spawn(q); check('it\u2019s an ordinary gun after that', !Object.values(q.arms).some(A => A.boost)); }
    { put(p, [0, 24]); put(q, [0, 14]); p.run = 0; const y = w.terrain(0, 14) - (p.y + 1.6); p.yaw = 0; const ok = call(p, 'trawler', 0, Math.atan2(y, 10)); pass(M, 1800); const warned = q.alive && q.hp === 100; M.live.forEach(k => { if (k !== q) put(k, [0, 24]); }); q.x = S.falls[0].x; q.z = S.falls[0].z; q.y = S.falls[0].y; q.safe = 0; pass(M, 1300); check('a trawler strike warns, then lands', ok && warned && !q.alive, `(${ok} ${warned} ${q.hp})`); check('its kills don\u2019t count towards another', p.run === 0); q.alive = true; put(q, [6, 24]); }
    { put(p, [0, 24]); put(q, [0, 16]); s.alive = false; s.backAt = 1e12; const ok = call(p, 'geese'); q.hp = 100; for (let i = 0; i < 160 && q.hp === 100; i++) { q.safe = 0; pass(M, 50); } check('geese find somebody', ok && q.hp <= 70, `(${Math.round(q.hp)})`); const F = S.list[0]; for (const k of [...F.flock]) S.hit({ s: F, g: k }, 50, q); check('and can all be shot', !S.list.length); s.alive = true; }
    { put(p, [0, 24]); put(q, [6, 24]); q.alive = true; const ok = call(p, 'ac130'), G = p.up, was = [p.x, p.z]; M.heard(p, (() => { const b = Buffer.alloc(13); b[0] = 1; b[1] = p.epoch; b.writeInt16LE(64 * (p.x + 1), 2); b.writeInt16LE(64 * p.y, 4); b.writeInt16LE(64 * p.z, 6); return b; })()); check('up in the AC-130, you stay put', ok && G && p.x === was[0]); check('only one at a time, for everybody', !call(q, 'ac130') && !q.up);
      const aim = g => { const o = planeAt(G, S.t()), d = [q.x - o[0], q.y + 1 - o[1], q.z - o[2]]; M.hear(p, { t: 'ship', g, yaw: Math.atan2(-d[0], -d[2]), pitch: Math.atan2(d[1], Math.hypot(d[0], d[2])), at: S.t() }); }; { const spot = w.W.spawns.find(k => { const o = planeAt(G, S.t()), d = [k.x - o[0], w.terrain(k.x, k.z) + 1 - o[1], k.z - o[2]], l = Math.hypot(...d); return w.rayWorld(o, d.map(v => v / l), l) > l - 0.5; }); put(q, [spot.x, spot.z]); } p.run = 0; aim(0); aim(0); aim(0); const once = S.falls.length; pass(M, 900); check('its big gun kills, once every five seconds', once === 1 && !q.alive && p.run === 0, `(${once} ${q.hp})`);
      for (const bad of [{ g: 9 }, { g: 1, yaw: 'x', pitch: -1, at: 0 }, { g: 1, yaw: 0, pitch: 1, at: 0 }, { g: 1, yaw: 0, pitch: -1, at: null }]) M.hear(p, { t: 'ship', ...bad }); check('nonsense fires nothing', !S.falls.length); const o = planeAt(G, S.t()); q.alive = true; const h = S.struck(q, [o[0], o[1] - 30, o[2]], [0, 1, 0], clock, 300); for (let i = 0; i < 9; i++) S.hit(h, 101, q); check('it can be shot down, and you\u2019re back', !p.up && p.alive);
      call(p, 'ac130'); p.safe = 0; M.hurt(p, 500, q, { gun: 'rifle' }); check('killing the gunner ends it', !p.up && !S.list.length); M.spawn(p); call(p, 'ac130'); pass(M, 25500); check('it leaves after 25 seconds', !S.list.length && !p.up); }
  }
}

async function main() {
  console.log('Getting in'); check('another site is refused', await status('/play', 'https://evil.example') === 403); check('no origin is refused', await status('/play') === 403); check('other addresses are refused', await status('/other', ORIGIN) === 404); check('the right page gets in', await status('/play', ORIGIN) === 101);
  console.log('Rude messages'); check('unmasked', await rude(Buffer.from([0x81, 2, 123, 125]))); check('in pieces', await rude(Buffer.from([0x01, 0x81, 0, 0, 0, 0, 65]))); check('claims to be enormous', await rude(Buffer.from([0x81, 0xff, 0, 0, 0, 255, 255, 255, 255, 255]))); check('over the limit', await rude(Buffer.from([0x81, 0xfe, 0x40, 0, 0, 0, 0, 0]))); check('not JSON', await rude(Buffer.from([0x81, 0x81, 0, 0, 0, 0, 65])));
  { const f = new Bot(); await f.ready; for (let i = 0; i < 300; i++) f.tell({ t: 'x' }); await wait(300); check('a flood of messages', f.closed); }

  console.log('Lobbies'); const a = new Bot(), b = new Bot(), c = new Bot();
  check('short password refused', (await a.join('Ann', 'Test', 'abc')).t === 'no'); check('making a lobby', (await a.join('  Ann\u0000\u202e  ', 'Test', 'secret')).t === 'in'); await wait(50); check('odd characters are taken out of names', a.lobby.players[0].name === 'Ann');
  const wrong = await b.join('Bob', 'test', 'guess'); check('wrong password refused', wrong.t === 'no' && !b.id); check('right password, any capitals', (await b.join('ann', 'TEST', 'secret')).t === 'in'); await wait(80); check('same names are told apart', a.lobby.players[1].name === 'ann 2'); check('nobody is told the password', !JSON.stringify(a.said).includes('secret'));
  b.tell({ t: 'set', most: 3 }); b.tell({ t: 'start' }); await wait(80); check('only the host can change things', a.lobby.most === 12 && !a.lobby.playing);
  a.tell({ t: 'set', most: 2, size: '__proto__', map: 'constructor' }); await wait(80); check('host sets the player limit, nonsense ignored', a.lobby.most === 2 && a.lobby.size === 'small' && a.lobby.map === 'culdesac'); check('full lobby', (await c.join('Cat', 'test', 'secret')).why === 'That lobby is full');
  a.tell({ t: 'set', most: 500 }); await wait(80); check('no more than the size allows', a.lobby.most === 12);

  a.tell({ t: 'set', mode: '__proto__', limit: 1e9 }); await wait(60); check('nonsense modes ignored, points to win kept in bounds', a.lobby.mode === 'tdm' && a.lobby.limit === 750);
  b.tell({ t: 'side' }); await wait(60); check('you can swap teams', a.lobby.players[0].team === a.lobby.players[1].team); b.tell({ t: 'side' }); a.tell({ t: 'set', bots: false, mode: 'tdm' });

  console.log('In a match'); const { RULES } = require('./world').rules; a.tell({ t: 'start' }); await wait(500); check('everyone is put in, apart from each other', a.at && b.at && Math.hypot(a.at.x - b.at.x, a.at.z - b.at.z) > 15); check('updates arrive', a.states > 5 && b.states > 5 && !a.odd);
  const { worldOf } = require('./world'), w = worldOf('culdesac'), walk = async (p, dx, dz, v, n) => { for (let i = 0; i < n; i++) { p.X += dx * v / 30; p.Z += dz * v / 30; p.move(p.X, w.floorAt(p.X, p.Z, 0.5), p.Z); await wait(33); } };
  // Along the side of the map at a sprint, away from whichever corner it started in
  Object.assign(a, { X: a.at.x, Z: a.at.z }); a.fixes = 0; const side = a.Z > 0 ? -1 : 1, from = [a.X, a.Z]; let clear = 0; for (let d = 0; d < 12 && !w.blocked(a.X, w.terrain(a.X, a.Z + side * d) + 0.9, a.Z + side * d); d += 0.2) clear = d;
  a.move(a.X, a.at.y, a.Z + side * 4); await wait(150); check('nobody gets to move at the start', a.fixes === 1); a.fixes = 0; await wait(RULES.open * 1000);
  await walk(a, 0, side, 19, Math.max(3, Math.floor(clear / 19 * 30) - 2)); await wait(150); let seen = b.sees(a.id); check('walking is allowed, and others see it', !a.fixes && seen && Math.hypot(seen[0] - a.X, seen[2] - a.Z) < 0.1 && Math.hypot(a.X - from[0], a.Z - from[1]) > 1);
  a.move(-a.X, 0, -a.Z); await wait(150); seen = b.sees(a.id); check('teleporting is undone', a.fixes === 1 && Math.hypot(seen[0] - a.X, seen[2] - a.Z) < 0.1);
  a.move(a.X, 40, a.Z); await wait(100); check('so is flying off', a.fixes === 2); a.move(100, 0, 0); await wait(100); check('and leaving the map', a.fixes === 3); a.move(a.X, -3, a.Z); await wait(100); check('and going underground', a.fixes === 4);
  a.move(a.X, 0.1, a.Z + 0.2, (a.epoch + 200) & 255); await wait(100); check('out-of-date messages are ignored', a.fixes === 4);
  { const p = { x: -21, y: 0.1, z: 3, room: 30, movedAt: Date.now(), airAt: Date.now() }, { canMove } = require('./world'); check('walking through a house wall is not', !canMove(w, p, -21, 0.1, 13.5, Date.now()) || !canMove(w, { ...p, x: -21, z: 3 }, -21, 0.1, -9, Date.now())); }
  for (let i = 0; i < 40 && !a.closed; i++) { a.X += side ? 0 : 0; a.move(a.X, 0, a.Z); await wait(20); }
  { const nasty = [{ t: 'buy', id: '__proto__' }, { t: 'buy', id: {} }, { t: 'vote', i: -1 }, { t: 'vote', i: 1e9 }, { t: 'throw', yaw: null, pitch: 'up' }, { t: 'hold' }, { t: 'reload', x: [] }, { t: 'constructor' }, { t: ['buy'] }]; for (const o of nasty) b.tell(o); b.ws.send(new Uint8Array(29).fill(255)); b.ws.send(new Uint8Array([3, 0, 0])); await wait(200); check('nonsense in a match changes nothing', a.lobby.playing && a.states > 5 && !a.closed); }
  b.tell({ t: 'end' }); await wait(80); check('only the host can end it', a.lobby.playing); a.close(); await wait(150); check('the next person becomes host', b.lobby.host === b.id && b.lobby.players.length === 1); b.tell({ t: 'end' }); await wait(80); check('and can end it', !b.lobby.playing); b.close(); await wait(150);
  check('an empty lobby is gone, password and all', (await c.join('Cat', 'test', 'different')).t === 'in');

  { c.tell({ t: 'start' }); await wait(700); check('bots fill the empty places, evenly', c.lobby.players.length === 12 && c.lobby.players.filter(p => p.team).length === 6 && c.last?.getUint8(5) >= 10); c.tell({ t: 'out' }); await wait(80); }
  await fights();

  console.log('Guessing'); let stopped = 0; for (let i = 0; i < 12 && !stopped; i++) { const g = new Bot(), r = await g.join('Eve', 'test', 'guess' + i); if (/Too many/.test(r.why)) stopped = i + 1; g.close(); } check(`stopped after ${stopped} tries`, stopped > 0 && stopped <= 10);
  c.close();
}
const server = spawn(process.execPath, [path.join(__dirname, 'server.js'), '--local'], { env: { MAPS: 'small', ...process.env, PORT }, stdio: ['ignore', 'pipe', 'inherit'] });
server.stdout.once('data', () => main().catch(e => { console.error(e); bad++; }).finally(() => { server.kill(); console.log(bad ? `${bad} failed` : 'All passed'); process.exit(bad ? 1 : 0); }));
