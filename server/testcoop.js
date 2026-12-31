/* Co-op against a server of its own: the settings, playing, friendly fire, going down, and people who send nonsense
   node server/testcoop.js            all of them, side by side
   node server/testcoop.js rubbish    just that one */
'use strict';
const crypto = require('crypto'), { Client, serve, wait } = require('./testclient');
// How far it is from the middle of the map a search makes to the glass, worked out here from the game's own scripts
const arenaOf = seed => { const { FILES, read } = require('./world'); return require('vm').runInNewContext(`(() => { ${read(FILES)}\n; return makeWorld(seed).arena; })()`, { window: {}, document: {}, matchMedia: () => ({ matches: false }), me: null, clock: 0, seed, console }); };
let bad = 0; const check = (what, ok, more = '') => { console.log(ok ? '  ok ' : 'FAIL ', what, more); if (!ok) bad++; };
const has = f => o => o.t === 'lobby' && f(o);
// Someone in a co-op match. Keeps still unless told otherwise, and doesn't mind being hit
class Mate extends Client {
  got(kind, b) { super.got(kind, b); if (kind === 2 && b[0] === 5) this.snap = this.read(b); if (kind === 1) { const o = this.said[this.said.length - 1]; if (o?.t === 'back') { Object.assign(this, { x: o.x, y: o.y, z: o.z, epoch: o.epoch }); this.up = true; this.walk ||= setInterval(() => this.here(), 50); } if (o?.t === 'fx' || o?.t === 'car') this.said.pop(); if (o?.t === 'fx') (this.fx ||= []).push(...o.l.map(n => n[0] === 'd' ? [...n] : [n[0]])); } }
  here(hp = 100, more = {}) { if (this.closed) { clearInterval(this.walk); return; } if (!this.up) return; const b = Buffer.alloc(16); b[0] = 1; b[1] = this.epoch; [more.x ?? this.x, more.y ?? this.y, more.z ?? this.z].forEach((v, i) => b.writeInt16LE(Math.round(v * 64), 2 + i * 2)); b[11] = 1; b[13] = hp; this.send(2, b); }
  read(b) {
    const s = { page: b[5], left: b.readUInt16LE(6), people: [], acks: {}, foes: [] }; let o = 8; for (let n = b[o++]; n > 0; n--, o += 14) s.people.push({ id: b[o], x: b.readInt16LE(o + 1) / 64, z: b.readInt16LE(o + 5) / 64, hp: b[o + 12] });
    for (let n = b[o++]; n > 0; n--, o += 3) s.acks[b[o]] = b.readUInt16LE(o + 1); o += 1 + b[o] * 7; o += 1 + b[o] * 15; let n = b.readUInt16LE(o); o += 2;
    for (; n > 0; n--) { const f = { n: b.readUInt16LE(o), type: b[o + 2], x: b.readInt16LE(o + 3) / 64, z: b.readInt16LE(o + 7) / 64, hp: b.readUInt16LE(o + 10), flags: b.readUInt32LE(o + 12) }; s.foes.push(f); o += 19 + (f.flags & 67108864 ? 4 : 0) + (f.flags & 16384 ? 7 : 0); f.roam = !!(f.flags & 67108864); } return s;
  }
  act(...ops) { this.seq = (this.seq || 0) + 1; const h = Buffer.alloc(3); h[0] = 5; h.writeUInt16LE(this.seq, 1); this.send(2, Buffer.concat([h, ...ops])); }
}
const hit = (n, much, how = 0) => { const b = Buffer.alloc(10); b[0] = 1; b.writeUInt16LE(n, 1); b.writeFloatLE(much, 3); b[7] = how; b[8] = 127; return b; }, mark = (n, k, v) => { const b = Buffer.alloc(8); b[0] = 2; b.writeUInt16LE(n, 1); b[3] = k; b.writeFloatLE(v, 4); return b; }, hurt = (id, n) => { const b = Buffer.alloc(6); b[0] = 4; b[1] = id; b.writeFloatLE(n, 2); return b; };
let house = 0; const someone = async (S, name, lobby) => { const c = new Mate(S.port, `198.51.100.${++house}`), r = await c.join(name, lobby); c.id = r?.id; c.why = r?.why; return c; };
async function match(S, lobby, n, o = {}) {
  const all = [await someone(S, 'Host', lobby)]; all[0].tell({ t: 'set', size: 'coop' }); await all[0].until(has(o => o.size === 'coop')); all[0].tell({ t: 'set', seed: 'penguin', ...o }); for (let i = 1; i < n; i++) all.push(await someone(S, 'Mate ' + i, lobby));
  all[0].tell({ t: 'start' }); for (const c of all) await c.until(o => o.t === 'back', 20000); for (let i = 0; i < 100 && !all[0].snap?.foes.length; i++) await wait(100); return all;
}
const TESTS = {
  async settings(S) {
    const a = await someone(S, 'Ann', 'Settings'); a.tell({ t: 'set', size: 'coop' }); check('a lobby can be co-op, for four', !!await a.until(has(o => o.size === 'coop' && o.most === 4)));
    a.tell({ t: 'set', most: 64 }); a.tell({ t: 'set', seed: '  <b>pen\u0000guin</b>  ' + 'x'.repeat(200), friendly: true }); const o = await a.until(has(o => o.friendly)); check('the search is tidied, and no more than four', o.most === 4 && o.seed.length <= 60 && !/\0/.test(o.seed), `"${o.seed}"`);
    const rest = []; for (let i = 0; i < 4; i++) rest.push(await someone(S, 'B' + i, 'Settings')); check('a fifth is turned away', rest[2].id && !rest[3].id, rest[3].why); rest[0].tell({ t: 'set', seed: 'mine', friendly: false }); await wait(300); const l = a.said.filter(o => o.t === 'lobby').pop(); check('only the host picks', l.seed === o.seed && l.friendly);
    a.tell({ t: 'set', seed: 'dannyg from smethwick' }); a.tell({ t: 'start' }); const b = await a.until(o => o.t === 'busy', 15000); check('the test map is refused', !!b, b?.why);
    await wait(300); a.tell({ t: 'set', seed: '' }); await wait(1500); a.tell({ t: 'start' }); const p = await a.until(o => o.t === 'play' && o.coop !== 'dannyg from smethwick', 15000); check('an empty search makes one up', /^[a-z]{6}$/.test(p?.coop || ''), p?.coop); a.tell({ t: 'end' }); await wait(300); a.tell({ t: 'set', size: 'small' }); check('and back to the other modes', !!await a.until(has(o => o.size === 'small' && o.map)));
  },
  async playing(S) {
    const [a, b] = await match(S, 'Playing', 2, { friendly: false }), page = await a.until(o => o.t === 'page'); for (let i = 0; i < 100 && !(a.snap.foes.length > 5); i++) await new Promise(d => setTimeout(d, 50));        // they arrive a few at a time
    check('two people, one lot of enemies', a.snap.people.length === 2 && a.snap.foes.length > 5 && page?.n === 1, `(${a.snap.foes.length} so far, about ${a.snap.left} to come)`);
    const f = a.snap.foes[0]; a.act(hit(f.n, 1)); await wait(200); check('a scratch isn\u2019t enough', a.snap.foes.some(g => g.n === f.n && g.hp <= f.hp) && a.snap.acks[a.id] === a.seq); a.act(hit(f.n, 1e6)); await wait(250);
    check('a big hit is, and everyone hears', !b.snap.foes.some(g => g.n === f.n) && b.fx.some(n => n[0] === 'd' && n[1] === f.n)); const left = a.snap.left; a.act(hit(f.n, 1e6), hit(65000, 1e6), hit(f.n, NaN), hit(f.n, -5, 200)); await wait(200); check('hitting nobody does nothing', a.snap.left === left && !S.dead);
    const g = a.snap.foes.find(g => !(g.flags & 16384)); a.act(mark(g.n, 0, 1e9), mark(g.n, 15, 1e9), mark(g.n, 99, 1), mark(g.n, 0, NaN)); await wait(200); const now = a.snap.foes.find(q => q.n === g.n); check('freezing one, but not flinging it off the map', now && now.flags & 128 && Math.hypot(now.x - g.x, now.z - g.z) < 5);
    a.act(hurt(b.id, 100)); await wait(200); check('no friendly fire unless it\u2019s on', !b.said.some(o => o.t === 'ouch' && o.by)); const edge = arenaOf('penguin'), at = [a.x, a.z]; a.x = a.z = 511; await wait(250); const me = b.snap.people.find(p => p.id === a.id); check('nobody leaves the dome', Math.hypot(me.x, me.z) < edge + 3.5 && Math.hypot(me.x, me.z) > edge, `(${Math.round(Math.hypot(me.x, me.z))} m out)`); [a.x, a.z] = at;
    b.up = false; b.tell({ t: 'down' }); check('going down', !!await a.until(o => o.t === 'down' && o.id === b.id)); const c = await someone(S, 'Late', 'Playing'); c.tell({ t: 'enter' }); check('joining late', !!await c.until(o => o.t === 'back', 9000)); c.raw.destroy();
    // Clear the page, and whoever's down gets back up
    const e = Date.now() + 25000; while (Date.now() < e && !b.up) { a.act(...a.snap.foes.slice(0, 40).map(f => hit(f.n, 1e7))); await wait(60); } check('back for the next page', b.up && a.said.some(o => o.t === 'page' && o.n === 2)); a.tell({ t: 'down' }); a.up = false; await wait(100); check('not over while one\u2019s up', !a.said.some(o => o.t === 'over')); b.up = false; b.tell({ t: 'down' }); const over = await a.until(o => o.t === 'over'); check('over once everyone\u2019s down', over?.page >= 2, JSON.stringify(over?.table));
    await wait(500); check('and back in the lobby', !a.said.filter(o => o.t === 'lobby').pop().playing);
  },
  async seats() {                                        // two in a gun truck: one drives, the other's on the gun
    const { Cars } = require('./cars'), said = []; let now = 1000, foes = false; const m = { o: {}, all: [], live: [], now: () => now, tell: o => said.push(o), foes: () => foes, clear() {}, near() {}, blast() {}, inside: () => true, hurt: (p, n) => { p.hp -= n; }, world: { W: { garage: [{ x: 0, z: 0, yaw: 0, id: 'f150', paint: [] }, { x: 30, z: 0, yaw: 0, id: 'golf', paint: [] }] }, terrain: () => 0, floorAt: () => 0, blocked: () => false, walled: () => false, props: [], use() {}, pumpsAt: () => false } };
    const who = (id, x = 1) => ({ id, x, y: 0, z: 0, hp: 100, in: true, alive: true, epoch: 0, satAt: 0, socket: { tell() {} } }), a = who(1), b = who(2), c = who(3), d = who(4, 30); m.all = m.live = [a, b, c, d];
    const cars = new Cars(m), t = cars.list[0], later = () => { now += 400; }; cars.use(a, 0, false); cars.use(b, 0, true); check('one drives and one\u2019s on the gun', t.by === a && t.gunner === b); cars.use(c, 0, true); cars.use(c, 0); check('and that\u2019s it full', !c.car); later(); cars.use(b, 0, false); check('nobody can take a seat that\u2019s taken', t.by === a && t.gunner === b);
    cars.use(a, -1); check('the driver gets out, and the gun\u2019s still manned', !t.by && !a.car && t.gunner === b && !t.leftAt); later(); cars.use(b, 0, false); check('then the gunner can drive', t.by === b && !t.gunner); later(); cars.use(b, 0, true); check('and go back', t.gunner === b && !t.by); cars.tick(0.05); cars.use(d, 1, true); check('there\u2019s no gun on a Golf', !cars.list[1].gunner);
    const hp = t.hp; cars.hit(t, 10, null); check('enemies can hurt it', t.hp === hp - 10); cars.hit(t, 10, c); check('friends can\u2019t', t.hp === hp - 10); foes = true; cars.hit(t, 10, c); cars.hit(t, 10, null); check('unless friendly fire\u2019s on', t.hp === hp - 30); a.x = t.x + 1; cars.use(a, 0, false); check('a mate joins at the wheel', t.by === a); cars.blow(t); check('and it takes both with it', !a.car && !b.car && a.hp < 0 && b.hp < 0 && t.gone);
  },
  async friendly(S) {
    const [a, b] = await match(S, 'Friendly', 2, { friendly: true }); a.act(hurt(b.id, 1e6)); const o = await b.until(o => o.t === 'ouch' && o.by === a.id); check('friendly fire, within reason', o?.n === 150); a.act(hurt(a.id, 50), hurt(77, 50), hurt(b.id, -5), hurt(b.id, NaN)); await wait(300); check('but not at yourself, or healing', !a.said.some(o => o.by === a.id) && b.said.filter(o => o.by).length === 1);
    // Numbers go up with people
    const about = async (lobby, n) => (await (await match(S, lobby, n))[0].until(o => o.t === 'page')).about; const one = await about('Alone', 1), four = await about('Four', 4); check('more enemies for more people', four > one * 2.2 && four < one * 3.4, `(${one} for one, ${four} for four)`);
  },
  async rubbish(S) {
    const by = new Client(S.port, '198.51.100.200'); await by.join('Bystander', 'Quiet'); by.tell({ t: 'start' }); await by.until(o => o.t === 'spawn');
    const all = await match(S, 'Rubbish', 4, { friendly: true }), any = a => a[Math.floor(Math.random() * a.length)]; let n = 0; by.gaps.length = 0;
    const kinds = ['ready', 'down', 'car', 'fell', 'dent', 'throw', 'show', 'set', 'enter', 'out', 'vote', 'buy', '__proto__', 'constructor'], keys = ['n', 'i', 'c', 'k', 'kind', 'id', 'x', 'y', 'z', 'vx', 'yaw', 'pitch', 'color', 'seed', 'size', 'life'], vals = [undefined, null, -1, 0, 3, 1e308, 'NaN', '__proto__', 'shell', 'field', 'zap', 'cast', 'rocket', 'hole', [], [1, 2, 3], ['a', {}, null], {}, true, 'x'.repeat(40)];
    for (let i = 0; i < 160; i++) { for (const c of all) { if (c.closed) continue; n += 4; const o = { t: any(kinds) }; for (let k = 0; k < 5; k++) o[any(keys)] = any(vals); c.tell(o); const b = crypto.randomBytes(any([0, 1, 3, 4, 13, 16, 18, 29, 60, 200, 460])); if (b.length) b[0] = any([1, 4, 5, 5]); c.send(2, b); if (b.length > 1) { const d = Buffer.from(b); d[1] = c.epoch || 0; c.send(2, d); } if (c.snap?.foes.length) c.act(mark(any(c.snap.foes).n, i % 22, any([NaN, 1e30, -1e30, 3])), hit(any(c.snap.foes).n, any([NaN, Infinity, 5]), i % 9)); } await wait(60); }
    check('nothing broke', !S.dead && !S.errors, `(${n} messages) ${S.errors.slice(0, 400)}`); const s = all.find(c => !c.closed)?.snap; check('and it\u2019s still going, or it ended properly', !!s && s.foes.every(f => Math.abs(f.x) <= 511 && Number.isFinite(f.x)) || all.some(c => c.said.some(o => o.t === 'over')));
    const g = [...by.gaps].sort((a, b) => a - b); check('somebody else\u2019s match carries on', g.length > 100 && g[Math.floor(g.length * 0.99)] < 130, `(${Math.round(g[Math.floor(g.length * 0.99)])} ms)`);
  },
  async crowd(S) {                                       // as many as are allowed, on big maps
    const by = new Client(S.port, '198.51.100.201'); await by.join('Bystander', 'Quiet'); by.tell({ t: 'start' }); await by.until(o => o.t === 'spawn'); by.gaps.length = 0; const m0 = S.log.at(-1).mb;
    const lots = await Promise.all(['forest', 'swamp', 'desert town', 'tokyo city'].map((seed, i) => match(S, 'Crowd ' + i, 4, { seed }))); const e = await someone(S, 'E', 'One more'); e.tell({ t: 'set', size: 'coop' }); await wait(200); e.tell({ t: 'start' }); const no = await e.until(o => o.t === 'busy'); check('four co-op matches at once, and no more', !!no, no?.why);
    lots.forEach(a => a.forEach(c => { c.gaps.length = 0; c.bytes = 0; })); S.log.length = 0; await wait(12000); const g = lots.flat().flatMap(c => c.gaps).sort((a, b) => a - b), q = [...by.gaps].sort((a, b) => a - b), avg = k => Math.round(S.log.reduce((s, m) => s + m[k], 0) / S.log.length);
    check('all four keep time', g[Math.floor(g.length * 0.95)] < 90, `(${Math.round(g[Math.floor(g.length * 0.95)])} ms between updates at worst, ${avg('cpu')}% of a core, ${Math.round(lots.flat().reduce((s, c) => s + c.bytes, 0) / lots.flat().length / 12000)} kB/s each)`); check('somebody else\u2019s match doesn\u2019t notice', q[Math.floor(q.length * 0.99)] < 130, `(${Math.round(q[Math.floor(q.length * 0.99)])} ms)`);
    const m = Math.max(...S.log.map(l => l.mb)); check('and it all fits', m < 950, `(${m0} to ${m} MB)`); lots.forEach(a => a[0].tell({ t: 'end' })); await wait(2500); check('ending them gives it back', S.log.at(-1).mb < m, `(${S.log.at(-1).mb} MB)`);
  }
};
(async () => {
  const only = process.argv[2], list = Object.keys(TESTS).filter(k => !only || k === only);
  await Promise.all(list.map(async k => { const S = await serve(8460 + Object.keys(TESTS).indexOf(k)); try { await TESTS[k](S); if (S.errors) check(k + ' said nothing alarming', false, S.errors.slice(0, 500)); } catch (e) { check(k, false, e.stack); } S.child.kill(); }));
  console.log(bad ? `${bad} failed` : 'All fine'); process.exit(bad ? 1 : 0);
})();
