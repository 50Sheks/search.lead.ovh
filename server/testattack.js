/* Attacks a server of its own on this computer, and checks that somebody else's match carries on regardless.
   node server/testattack.js            all of them
   node server/testattack.js guess      just that one */
'use strict';
const net = require('net'), crypto = require('crypto'), { Client, serve, wait } = require('./testclient');
let bad = 0; const check = (what, ok, more = '') => { console.log(ok ? '  ok ' : 'FAIL ', what, more); if (!ok) bad++; };
// Somebody minding their own business in a match with bots
const bystander = async S => { const c = new Client(S.port, '198.51.100.7'), r = await c.join('Bystander', 'Quiet lobby'); if (r?.t !== 'in') throw Error('bystander ' + JSON.stringify(r)); c.tell({ t: 'start' }); await c.until(o => o.t === 'spawn'); await wait(1000); c.gaps.length = 0; S.log.length = 0; return c; };
const calm = async (S, c, what) => { if (c.gaps.length < 100) await wait(3000); const g = [...c.gaps].sort((a, b) => a - b), worst = g.at(-1) || 1e9, cpu = Math.round(S.log.reduce((s, m) => s + m.cpu, 0) / S.log.length); check(`${what}: the other match didn't notice`, !c.closed && g.length > 20 && worst < 400 && Math.max(...S.log.map(m => m.stuck)) < 100, `(longest wait ${Math.round(worst)} ms, usually 50; server's own longest pause ${Math.max(...S.log.map(m => m.stuck))} ms, processor ${cpu}%)`); };
const mb = S => S.log.at(-1).mb;

const ATTACKS = {
  async restart(S, by) {                               // a host starting and ending a match over and over
    const c = new Client(S.port, '203.0.113.1'); await c.join('Host', 'Restart'); for (let i = 0; i < 60 && !c.closed; i++) { for (let k = 0; k < 4; k++) { c.tell({ t: 'start' }); c.tell({ t: 'end' }); } await wait(90); } const n = c.said.filter(o => o.t === 'play').length;
    check('matches can only be started now and then', n <= 6, `(${n} in 5 seconds)`); await calm(S, by, 'Restarting');
  },
  async swap(S, by) {                                  // everyone in a full lobby swapping teams as fast as they can
    const all = []; for (let i = 0; i < 12; i++) { const c = new Client(S.port, `203.0.113.${i + 1}`); await c.join('S' + i, 'Swappers'); all.push(c); } all.forEach(c => { c.bytes = 0; });
    for (let i = 0; i < 50; i++) { for (const c of all) for (let k = 0; k < 8; k++) c.tell({ t: 'side' }); await wait(100); } const kb = all.reduce((s, c) => s + c.bytes, 0) / 5000;
    check('swapping teams doesn’t multiply', kb < 400, `(${Math.round(kb)} kB/s sent back)`); await calm(S, by, 'Swapping');
  },
  async pings(S, by) {
    const c = new Client(S.port, '203.0.113.1'); await c.join('P', 'Pings'); const many = Buffer.concat(Array(2000).fill(c.frame(9, Buffer.alloc(100, 7)))); for (let i = 0; i < 40 && !c.closed; i++) { c.raw.write(many); await wait(100); }
    check('a flood of pings is cut off', c.closed); await calm(S, by, 'Pings');
  },
  async deaf(S, by) {                                  // people who never read what they're sent, in a busy match
    const all = []; for (let i = 0; i < 12; i++) { const c = new Client(S.port, `203.0.113.${i + 1}`); await c.join('D' + i, 'Deaf'); all.push(c); } all[0].tell({ t: 'start' }); await wait(1500); const m0 = mb(S); all.forEach(c => c.raw.pause());
    for (let i = 0; i < 250; i++) { for (const c of all) { c.tell({ t: 'throw', yaw: i % 6, pitch: 0 }); c.tell({ t: 'throw', yaw: 1, pitch: 0 }); c.send(9, Buffer.alloc(120)); c.send(9, Buffer.alloc(120)); } await wait(80); }
    check('not reading doesn’t fill the server’s memory', mb(S) - m0 < 60, `(${m0} to ${mb(S)} MB in 20 seconds)`); await calm(S, by, 'Not reading');
  },
  async names(S, by) {                                 // asking for thousands of lobbies that will be refused
    const all = []; for (let i = 0; i < 40; i++) { const c = new Client(S.port, `203.0.113.${1 + i % 8}`); if (await c.ready) { c.tell({ t: 'hello', name: 'x' }); all.push(c); } } const m0 = mb(S); let n = 0;
    for (let i = 0; i < 80; i++) { for (const c of all) for (let k = 0; k < 8; k++) c.tell({ t: 'make', lobby: 'n' + n++, pass: 'abcd' }); await wait(100); }
    const made = all.filter(c => c.said.some(o => o.t === 'in')).length, left = all.filter(c => !c.closed && !c.said.some(o => o.t === 'in')).length; check('made-up lobby names don’t pile up', mb(S) - m0 < 60 && !left, `(${n} asked for, ${made} made, ${m0} to ${mb(S)} MB, ${left} still asking)`);
    const c = new Client(S.port, '198.51.100.33'), r = await c.join('Real', 'A real one'); check('there’s still room for a real lobby', r?.t === 'in', r?.why || ''); await calm(S, by, 'Made-up names');
  },
  async guess(S, by) {                                 // guessing a password from one house with lots of IPv6 addresses
    const own = new Client(S.port, '203.0.113.9'); await own.join('Owner', 'Secret', 'the-real-one'); let tried = 0; const one = async (ip, i) => { const c = new Client(S.port, ip), r = await c.join('G', 'Secret', 'guess' + i); if (r?.why === 'Wrong password for that lobby') tried++; c.raw.destroy(); };
    for (let i = 0; i < 60; i += 4) await Promise.all([0, 1, 2, 3].map(k => one(`2001:db8:1:2::${(i + k + 1).toString(16)}`, i + k))); check('one IPv6 house gets one set of guesses', tried > 0 && tried <= 8, `(${tried} guesses got through)`);
    const mates = await Promise.all(Array.from({ length: 10 }, async (_, i) => { const c = new Client(S.port, '198.51.100.21'); return (await c.join('M' + i, 'Secret', 'the-real-one'))?.t; })); check('ten friends in one house can all get in at once', mates.every(t => t === 'in'), `(${mates.filter(t => t === 'in').length} did)`);
    const f = new Client(S.port, '198.51.100.20'), r = await f.join('Friend', 'Secret', 'the-real-one'); check('a friend can still get in', r?.t === 'in', r?.why || ''); await calm(S, by, 'Guessing');
  },
  async rejoin(S, by) {                                // passwords are slow to check on purpose, so make it check lots
    const own = new Client(S.port, '203.0.113.9'); await own.join('Owner', 'Revolving'); let ins = 0, stop = Date.now() + 6000, refused = 0, tries = 0; const go = async () => { while (Date.now() < stop) { const c = new Client(S.port, '203.0.113.10'), r = await c.join('R', 'Revolving'); if (r?.t === 'in') ins++; c.raw.destroy(); } };
    const work = Promise.all(Array.from({ length: 8 }, go)); while (Date.now() < stop) { await wait(500); const c = new Client(S.port, `198.51.100.${50 + tries++}`), r = await c.join('N', 'New ' + tries); if (r?.t !== 'in') refused++; c.raw.destroy(); } await work;
    check('coming and going is limited', ins <= 85, `(${ins} in 6 seconds)`); check('others can still sign in meanwhile', refused <= 1, `(${refused} of ${tries} turned away)`); await calm(S, by, 'Rejoining');
  },
  async list(S, by) {                                  // changing a lobby as fast as possible while a crowd watches the list
    const all = []; for (let i = 0; i < 100; i++) { const c = new Client(S.port, `203.0.113.${1 + i % 6}`); await c.ready; c.tell({ t: 'hello', name: 'L' + i }); all.push(c); } const hosts = []; for (let i = 0; i < 20; i++) { const c = new Client(S.port, `203.0.114.${i + 1}`); await c.join('H' + i, 'Flicker ' + i, ''); hosts.push(c); } all.forEach(c => { c.bytes = 0; });
    for (let i = 0; i < 60; i++) { for (const c of hosts) c.tell({ t: 'set', most: 2 + Math.floor(Math.random() * 11) }); await wait(100); } const kb = all.reduce((s, c) => s + c.bytes, 0) / 6000 / all.length; check('the list only goes out now and then', kb > 0.5 && kb < 12, `(${kb.toFixed(1)} kB/s each)`); await calm(S, by, 'Watching the list');
  },
  async idle(S, by) {                                  // connecting and never signing in, to use up all the places
    const all = []; for (let i = 0; i < 480; i++) all.push(new Client(S.port, `203.0.113.${1 + i % 6}`)); await Promise.all(all.map(c => c.ready)); const held = all.filter(c => c.open).length;
    const c = new Client(S.port, '198.51.100.30'), r = await c.join('Real', 'Real people'); check('six addresses can’t fill it up', r?.t === 'in', `(they held ${held} places)`); await calm(S, by, 'Hogging');
  },
  async rubbish(S, by) {                               // random nonsense from people in a match
    const kinds = ['join', 'make', 'hello', 'lobbies', 'set', 'start', 'side', 'enter', 'out', 'ready', 'reload', 'throw', 'hold', 'smoke', 'drink', 'buy', 'vote', 'at', 'car', 'fell', 'dent', 'open', 'wall', 'take', '__proto__', 'constructor'], vals = [undefined, null, -1, 0, 1, 1e308, -1e308, 0.5, '', '__proto__', 'x'.repeat(300), {}, [], [[]], true, { toString: 1 }], keys = ['n', 'i', 'k', 'id', 'on', 'yaw', 'pitch', 'map', 'mode', 'size', 'most', 'limit', 'bots', 'name', 'lobby', 'pass'];
    const any = a => a[Math.floor(Math.random() * a.length)], all = []; for (let i = 0; i < 10; i++) { const c = new Client(S.port, `203.0.113.${i + 1}`); await c.join('R' + i, 'Rubbish'); all.push(c); } all[0].tell({ t: 'start' }); await wait(1200); let n = 0;
    for (let i = 0; i < 150; i++) { for (const c of all) { if (c.closed) continue; n += 3; const o = { t: any(kinds) }; for (let k = 0; k < 3; k++) o[any(keys)] = any(vals); c.tell(o); const b = crypto.randomBytes(any([0, 1, 12, 13, 14, 15, 29, 60])); if (b.length > 1) { b[0] = any([1, 3, 4, b[0]]); b[1] = c.epoch || 0; } c.send(2, b); if (c.x !== undefined) c.move(); } await wait(40); }
    check('nothing broke', !S.dead && !S.errors, `(${n} messages) ${S.errors.slice(0, 300)}`); await calm(S, by, 'Rubbish');
  },
  async slow(S, by) {                                  // half-finished requests
    const all = Array.from({ length: 500 }, () => { const s = net.connect(S.port, '127.0.0.1', () => s.write('GET /play HTTP/1.1\r\nHost: x\r\n')); s.resume(); s.on('error', () => {}); s.on('close', () => { s.done = true; }); return s; }); await wait(1000);
    const c = new Client(S.port, '198.51.100.31'), r = await c.join('Real', 'Patient'); check('half-finished requests don’t block the door', r?.t === 'in'); for (let i = 0; i < 45 && all.some(s => !s.done); i++) await wait(1000); check('and they get hung up on', all.every(s => s.done), `(${all.filter(s => !s.done).length} left)`); all.forEach(s => s.destroy()); await calm(S, by, 'Half-finished requests');
  },
};
(async () => {
  const want = process.argv.slice(2), names = Object.keys(ATTACKS).filter(k => !want.length || want.includes(k)); let port = 8440; const lines = {};
  // Three at a time, each with a server to itself
  const work = async () => { for (let k; k = names.shift();) { const S = await serve(port++); try { const by = await bystander(S); await wait(500); await ATTACKS[k](S, by); } catch (e) { check(k + ' ran', false, e.stack); } S.child.kill(); } };
  await Promise.all([work(), work(), work()]); console.log(bad ? `${bad} failed` : 'All fine'); process.exit(bad ? 1 : 0);
})();
