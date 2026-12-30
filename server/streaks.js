/* Killstreaks: what somebody earns for several kills in one life, and everything it does once it's called in. What each one is is in
   js/data/modes.js. Kills made with one never count towards the next.
   p.bank: what somebody has earned, kept when they die. p.used: what they've called in during this life, as each one only works once a life */
'use strict';
const { rules } = require('./world');
const { STREAKS, RULES, STORE, ARMS, GUN_IDS, FIND, hasStreaks, gullAt, planeAt, facing, struck } = rules;
const KEEP = 14, r2 = v => +v.toFixed(2);

class Streaks {
  constructor(m) { this.m = m; this.on = m.lobby.streaks !== false && hasStreaks(m.mode); this.list = []; this.falls = []; this.n = 0; }
  t(now = this.m.now()) { return now - this.m.lobby.born; }                // the clock that browsers are told
  news(s) { return { t: 'sky', k: s.k, id: s.id, by: s.by.id, team: s.by.team, x: r2(s.x), y: r2(s.y), z: r2(s.z), at: s.at, until: s.until }; }

  /* ---------- Earning them ---------- */
  join(p) { p.bank = []; p.used = new Set(); this.fresh(p); }
  fresh(p) { p.run = 0; p.got = new Set(); if (p.used.size) { p.used.clear(); this.owns(p); } }        // a new life
  kill(p) {
    if (!this.on || !p.alive) return; p.run++;
    for (const id in STREAKS) if (STREAKS[id].kills === p.run && !p.got.has(id) && !(p.bot && !STREAKS[id].bot)) { p.got.add(id); if (!p.bank.includes(id)) p.bank.push(id); p.callAt = this.m.now() + 1500 + Math.random() * 3000; this.owns(p, id); }
  }
  owns(p, got) { p.socket?.tell({ t: 'bank', list: p.bank, used: [...p.used], got }); }

  /* ---------- Calling them in ---------- */
  // One of each at a time for a team, and one AC-130 for everybody
  taken(p, id) { return this.list.some(s => s.id === id && (id === 'ac130' || this.m.M.solo || s.by.team === p.team)); }
  outside(x, y, z) { return this.m.world.rayWorld([x, y, z], [0, 1, 0], 70) >= 70; }
  call(p, id, yaw, pitch) {
    const m = this.m, now = m.now(), S = typeof id === 'string' && Object.hasOwn(STREAKS, id) ? STREAKS[id] : null, no = why => { p.socket?.tell({ t: 'nope', why }); return false; };
    if (!this.on || !S || m.over || !p.alive || p.car || p.up || !p.bank.includes(id) || now < (m.o.starts || 0)) return false;
    if (p.used.has(id)) return no('Once a life. It\u2019ll keep for the next one');
    if (this.taken(p, id)) return no(id === 'ac130' ? 'There\u2019s already an AC-130 up' : 'Your team already has one of those out');
    const s = { id, by: p, x: p.x, y: p.y, z: p.z, at: this.t(now), until: this.t(now) + S.secs * 1000 };
    if (id === 'trawler') {
      if (!Number.isFinite(yaw) || !Number.isFinite(pitch) || Math.abs(yaw) > 1e5 || Math.abs(pitch) > 1.6) return false;
      const o = [p.x, p.y + 1.6, p.z], d = facing(yaw, pitch), l = m.world.rayWorld(o, d, S.range); if (l >= S.range) return no('Too far away');
      s.x = o[0] + d[0] * l; s.z = o[2] + d[2] * l; if (!m.inside(s.x, s.z)) return no('Too far away'); s.y = this.under(s.x, s.z, o[1] + d[1] * l + 60);
      for (let i = 0; i < S.shells; i++) { const a = Math.random() * 7, r = i ? S.off * Math.sqrt(Math.random()) : 0, x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r; this.falls.push({ at: now + S.wait * 1000 + i * S.gap * 1000, id, F: S, by: p, x, z, y: this.under(x, z, s.y + 60) + 0.1 }); }
    } else if (id === 'crate') {
      if (!this.outside(p.x, p.y + 1.9, p.z)) return no('Go outside first'); { const x = p.x - Math.sin(p.yaw) * 1.7, z = p.z - Math.cos(p.yaw) * 1.7, y = m.world.floorAt(x, z, p.y + 0.3); if (Math.abs(y - p.y) < 0.4 && m.inside(x, z, -1) && !m.world.blocked(x, y + 0.6, z) && m.clear([p.x, p.y + 1, p.z], [x, y + 1, z]) && this.outside(x, y + 1.9, z)) Object.assign(s, { x, y, z }); }
      s.gun = S.guns[Math.floor(Math.random() * S.guns.length)]; s.land = now + S.fall * 1000;
      const nav = require('./bots').navOf(m.map), n = nav.near(s.x, s.y, s.z); s.reached = n >= 0 && Math.hypot(nav.x[n] - s.x, nav.z[n] - s.z) < 1.2 && Math.abs(nav.y[n] - s.y) < 0.6;
    } else if (id === 'geese') {
      s.hp = S.hp; s.lookAt = 0; s.flock = Array.from({ length: S.n }, (_, n) => ({ n, x: p.x, y: p.y + 2.2, z: p.z, vx: Math.sin(n * 1.26) * 4, vy: 3, vz: Math.cos(n * 1.26) * 4, hp: S.hp, rest: 0.4, past: [] }));
    } else { s.hp = S.hp; if (!m.big && id === 'ac130') { s.x = s.z = 0; s.y = m.world.terrain(0, 0); } }
    if (id === 'ac130') { p.up = s; p.flags = 1; p.loading = null; p.held = false; s.next = S.guns.map(() => 0); }
    s.k = ++this.n; this.list.push(s); p.bank.splice(p.bank.indexOf(id), 1); p.used.add(id); p.safe = p.up ? Infinity : 0; m.tell(this.news(s)); this.owns(p); return true;
  }
  under(x, z, from) { return from - this.m.world.rayWorld([x, from, z], [0, -1, 0], 300); }        // the first thing down from there
  // Nothing hurts whoever's in the AC-130, or for a moment after
  end(s, why) { const i = this.list.indexOf(s); if (i < 0) return; this.list.splice(i, 1); if (s.by.up === s) { s.by.up = null; s.by.movedAt = s.by.airAt = this.m.now(); s.by.safe = this.m.now() + RULES.safe * 1000; } this.m.tell({ t: 'skyend', k: s.k, why }); }
  clear() { this.falls = []; for (const s of [...this.list]) this.end(s); }
  dead(p) { if (p.up) this.end(p.up, 'dead'); }
  late(p) { for (const s of this.list) p.socket?.tell(this.news(s)); this.owns(p); }        // for somebody who's just arrived

  /* ---------- The AC-130's guns ---------- */
  ship(p, o) {
    const s = p.up, m = this.m, now = m.now(); if (!s) return; if (o.off === true) { this.end(s); return; }
    const S = STREAKS.ac130, G = Number.isInteger(o.g) && S.guns[o.g]; if (!G || ![o.yaw, o.pitch, o.at].every(Number.isFinite) || Math.abs(o.yaw) > 1e5 || o.pitch > S.low || o.pitch < -1.56) return;
    if (s.next[o.g] > now + 60) return; s.next[o.g] = Math.max(s.next[o.g], now - 80) + G.rate * 980;
    const at = planeAt(s, Math.max(this.t(now) - 450, Math.min(this.t(now), o.at))), a = Math.random() * 7, r = Math.random() * G.off, d = facing(o.yaw + Math.cos(a) * r, o.pitch + Math.sin(a) * r), ground = m.world.rayWorld(at, d, 300); if (ground >= 300) return; let l = ground;
    for (const v of m.live) if (!v.car && m.foes(p, v)) { const h = struck(at, d, m.bodyAt(v, o.at + m.lobby.born), 1.5); if (h && h.t < l) l = h.t; }        // goes off against somebody, not behind them
    const x = at[0] + d[0] * l, z = at[2] + d[2] * l;
    this.falls.push({ at: now + l / S.speed * 1000, id: 'ac130', g: o.g, F: G, by: p, x, y: Math.max(at[1] + d[1] * l, m.world.terrain(x, z)) + 0.1, z });        // from that far up a shot can come out slightly under the ground
  }

  /* ---------- Shooting them down ---------- */
  // The nearest of somebody else's along this line, closer than far. t: when it was on the shooter's screen
  struck(p, o, d, now, far) {
    let best = null; const t = this.t(now), look = (s, x, y, z, r, g) => { const h = struck(o, d, [[x, y, z, r, '']]); if (h && h.t < far) { far = h.t; best = { s, g, t: h.t }; } };
    for (const s of this.list) {
      if (!(s.hp > 0) || !this.m.foes(p, s.by)) continue;
      if (s.id === 'gull') look(s, ...gullAt(s, t), 0.75); else if (s.id === 'ac130') look(s, ...planeAt(s, t), 5);
      else for (const g of s.flock) { const h = g.past; let i = h.length - 1; if (i < 0) continue; while (i > 0 && h[i].t > t) i--; const a = h[i], b = h[i + 1] || a, k = b === a ? 0 : Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t))); look(s, a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k, 0.55, g); }
    }
    return best;
  }
  hit({ s, g }, dmg, by) {
    const o = g || s; if (!(o.hp > 0)) return; o.hp -= dmg; const dead = o.hp <= 0; by.socket?.tell({ t: 'hit', id: 0, head: false, dead, dmg: Math.round(dmg) }); if (!dead) return;
    if (g) { s.flock.splice(s.flock.indexOf(g), 1); if (s.flock.length) return; } this.m.pay(by, rules.PAY.kill); this.end(s, 'shot');
  }

  /* ---------- Every update ---------- */
  tick(dt, now) {
    const m = this.m; if (!this.on) return;
    for (const f of this.falls.filter(f => now >= f.at)) { m.tell({ t: 'land', id: f.id, g: f.g, x: r2(f.x), y: r2(f.y), z: r2(f.z) }); m.blast(f.by, f.id, f.F, f.x, f.y, f.z, { streak: true }); if (m.over) return; }
    this.falls = this.falls.filter(f => now < f.at);
    for (const p of m.live) if (p.bot && p.bank.length && now >= p.callAt) { p.callAt = now + 3000; if (!m.M.rounds || m.o.phase === 'live' || m.o.phase === 'planted') { const id = p.bank.find(id => !p.used.has(id)); if (id) this.call(p, id); } }
    for (const s of [...this.list]) { if (this.t(now) >= s.until || !s.by.in) this.end(s); else if (s.flock) { this.fly(s, dt, now); if (m.over) return; } }
  }
  fly(s, dt, now) {
    const S = STREAKS.geese, m = this.m, w = m.world, look = now >= s.lookAt; if (look) s.lookAt = now + 250;
    for (const g of s.flock) {
      g.rest = Math.max(0, g.rest - dt); if (g.prey && (!g.prey.alive || g.prey.car)) g.prey = null;
      if (look) { let far = S.see; g.prey = null; for (const v of m.live) { if (v.car || now < v.safe || !m.foes(s.by, v)) continue; const d = Math.hypot(v.x - g.x, v.z - g.z) + s.flock.filter(q => q !== g && q.prey === v).length * 4; if (d < far && m.clear([g.x, g.y, g.z], [v.x, v.y + 1.3, v.z])) { far = d; g.prey = v; } } }
      const v = g.prey, a = g.n * 1.26 + now / 900, to = v && !g.rest ? [v.x, v.y + 1.3, v.z] : v ? [v.x + Math.cos(a) * 5, v.y + 4, v.z + Math.sin(a) * 5] : [s.x + Math.cos(a) * 9, s.y + 6, s.z + Math.sin(a) * 9], d = [to[0] - g.x, to[1] - g.y, to[2] - g.z], l = Math.hypot(...d) || 0.01, k = 1 - Math.exp(-5 * dt);
      g.vx += (d[0] / l * S.pace - g.vx) * k; g.vy += (d[1] / l * S.pace - g.vy) * k; g.vz += (d[2] / l * S.pace - g.vz) * k; if (w.blocked(g.x + g.vx * 0.2, g.y, g.z + g.vz * 0.2)) g.vy = 7;
      const x = g.x + g.vx * dt, y = Math.min(g.y + g.vy * dt, w.W.lid(g.x, g.z) - 2), z = g.z + g.vz * dt; if (!w.blocked(x, y, z)) { g.x = x; g.y = y; g.z = z; } else if (!w.blocked(g.x, y, g.z)) { g.y = y; g.vx *= -0.5; g.vz *= -0.5; } else g.vy = -g.vy;
      g.past.push({ t: this.t(now), x: g.x, y: g.y, z: g.z }); if (g.past.length > KEEP) g.past.shift();
      if (v && !g.rest && l < 1.1) { g.rest = S.rest; g.vy = 6; m.hurt(v, S.dmg, s.by, { gun: 'geese', streak: true, from: [g.x, g.z] }); if (m.over) return; }
    }
    m.tell({ t: 'flock', k: s.k, at: this.t(now), g: s.flock.map(g => [g.n, r2(g.x), r2(g.y), r2(g.z)]) });
  }

  /* ---------- What's in a crate ---------- */
  near(p, more = 0) { const now = this.m.now(); return p.alive && !p.car && this.list.find(s => s.id === 'crate' && now >= s.land && Math.hypot(p.x - s.x, p.z - s.z) < STREAKS.crate.reach + more && Math.abs(p.y - s.y) < 2) || null; }
  open(p) {
    const s = this.near(p, 0.4), m = this.m; if (!s) return false; const old = p.arms[m.place(p, s.gun)]; this.end(s);
    if (m.goods && old && old.id !== 'sidearm' && old.id !== s.gun) m.goods.lay({ id: old.id, ammo: old.ammo, spare: old.spare, x: p.x, y: p.y, z: p.z }, FIND.lie);
    m.arm(p, s.gun); m.own(p, s.gun).boost = STREAKS.crate.boost; m.draw(p, s.gun);
    p.socket?.tell({ t: 'kit', bought: s.gun, crate: true, ...m.kit(p) }); return true;
  }
  // One a bot might fancy
  fancied(p) { if (!this.on || p.whim > 0.6 || Object.values(p.arms).some(A => A.boost)) return null; const now = this.m.now(), s = this.list.find(s => s.id === 'crate' && s.reached && now >= s.land && Math.hypot(p.x - s.x, p.z - s.z) < 24); return s ? { x: s.x, y: s.y, z: s.z, get: () => this.open(p) } : null; }
}
module.exports = { Streaks };
