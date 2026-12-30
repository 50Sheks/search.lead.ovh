/* Fills a server of its own on this computer as full as it goes, and measures how it copes.
   node server/testload.js bots       five large matches, each one person and 63 bots
   node server/testload.js people     five large matches of 64 people and six small ones of 12 */
'use strict';
const { fork } = require('child_process'), { Client, serve, wait } = require('./testclient');
const mid = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(s.length * p))]; };

// One process's share of the people. They wander about, shooting
async function crowd(port, lobbies) {
  const all = [], person = ip => { const c = new Client(port, ip); c.dir = Math.random() * 7; c.n = 0; c.on = o => { if (o.t === 'fix') { c.dir = Math.random() * 7; c.fixes = (c.fixes || 0) + 1; } if (o.t === 'spawn') { c.n = 0; c.up = true; c.lives = (c.lives || 0) + 1; } if (o.t === 'kill' && o.who === c.said.find(q => q.t === 'in')?.id) c.up = false; }; return c; };
  for (const L of lobbies) {
    const host = person(`10.${L.n}.0.1`), r = await host.join('Host', 'Load ' + L.n); if (r?.t !== 'in') throw Error(JSON.stringify(r)); host.tell({ t: 'set', size: L.size }); host.tell({ t: 'set', map: L.map, mode: L.mode, most: L.most, bots: true, limit: 50000 }); await wait(100); all.push(host);
    const rest = []; for (let i = 1; i < L.people; i++) { const c = person(`10.${L.n}.1.${i >> 2}`); rest.push(c.join('P' + i, 'Load ' + L.n)); all.push(c); } const no = (await Promise.all(rest)).filter(r => r?.t !== 'in'); if (no.length) console.log(L.map, no.length, 'turned away:', no[0]?.why); host.tell({ t: 'start' });
  }
  const go = setInterval(() => { for (const c of all) { if (!c.up || c.closed) continue; c.x += Math.sin(c.dir) * 0.15; c.z += Math.cos(c.dir) * 0.15; c.move(); if (Math.random() < 0.08) { const b = Buffer.alloc(29); b[0] = 3; b[1] = c.epoch; [c.x, c.y, c.z].forEach((v, i) => b.writeInt16LE(Math.round(v * 64), 2 + i * 2)); b.writeUInt32LE(4e9, 13); b.writeFloatLE(Math.random() * 6, 17); b[25] = 150; b[28] = c.n = (c.n + 1) & 255; c.send(2, b); } } }, 33);
  process.on('message', async m => {
    if (m === 'begin') for (const c of all) { c.gaps.length = 0; c.bytes = 0; }
    if (m === 'end') { clearInterval(go); process.send({ gaps: all.flatMap(c => c.gaps.filter((_, i) => i % 4 === 0)), worst: Math.max(...all.map(c => Math.max(0, ...c.gaps))), bytes: all.reduce((s, c) => s + c.bytes, 0), playing: all.filter(c => c.states && !c.closed).length, all: all.length, fixes: all.reduce((s, c) => s + (c.fixes || 0), 0), moved: all.filter(c => c.lives).length }); setTimeout(() => process.exit(), 200); }
  }); process.send('up');
}
async function test(kind) {
  const bots = kind === 'bots', maps = ['horseshoe', 'oldtown', 'radiomast', 'underground', 'branchline'], jobs = maps.map((map, i) => ({ n: i + 1, map, mode: 'conq', size: 'large', most: 64, people: bots ? 1 : 64 }));
  if (!bots) ['villa', 'party', 'halfpipe', 'derrick', 'scaffold', 'marketday'].forEach((map, i) => jobs.push({ n: i + 10, map, mode: 'dom', size: 'small', most: 12, people: 12 }));
  const S = await serve(8450, 'all'), parts = [[], [], []]; jobs.forEach((j, i) => parts[i % 3].push(j)); console.log('server ready');
  const kids = parts.map(p => fork(__filename, ['crowd', JSON.stringify(p)])); await Promise.all(kids.map(k => new Promise((y, n) => { k.once('message', y); k.once('exit', () => n(Error('a crowd gave up'))); }))); await wait(4000);
  S.log.length = 0; kids.forEach(k => k.send('begin')); const secs = 20; await wait(secs * 1000); const L = [...S.log], out = Promise.all(kids.map(k => new Promise(y => k.once('message', y)))); kids.forEach(k => k.send('end')); const R = await out, gaps = R.flatMap(r => r.gaps), sum = f => R.reduce((s, r) => s + r[f], 0);
  console.log(`${kind}: ${sum('playing')} of ${sum('all')} getting updates, ${sum('moved')} spawned, ${sum('fixes')} moves refused | updates every ${mid(gaps, 0.5).toFixed(0)} ms, 95% within ${mid(gaps, 0.95).toFixed(0)}, 99% within ${mid(gaps, 0.99).toFixed(0)}, worst ${Math.max(...R.map(r => r.worst)).toFixed(0)} | one core ${Math.round(L.reduce((s, m) => s + m.cpu, 0) / L.length)}% busy, worst freeze ${Math.max(...L.map(m => m.stuck))} ms, ${Math.max(...L.map(m => m.mb))} MB, ${(sum('bytes') * 8 / secs / 1e6).toFixed(0)} Mbit/s out${S.errors ? '\n' + S.errors.slice(0, 500) : ''}`);
  S.child.kill(); process.exit(sum('playing') === sum('all') && mid(gaps, 0.95) < 100 ? 0 : 1);
}
if (process.argv[2] === 'crowd') crowd(8450, JSON.parse(process.argv[3])).catch(e => { console.error(e); process.exit(1); }); else test(process.argv[2] || 'people');
