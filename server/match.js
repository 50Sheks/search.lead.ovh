/* One match, from the first spawn to the vote: who shot whom, money, scores and objectives. Browsers only ever ask: everything is
   checked and decided here */
'use strict';
const { rules, worldOf, canMove } = require('./world'), { think, outfit, navOf } = require('./bots'), { MODE } = require('./modes'), { Cars, SIZE } = require('./cars'), { Goods } = require('./goods'), { Streaks } = require('./streaks');
const { fanned, ARENAS, MODES, PAY, RULES, STORE, SPIN, SLASH, inSlash, LADDER, GUN_IDS, HOLDS, holdOf, ARMS, THROWN, LEAD, EACH, TAIL, LOADED, TAU, config, scatter, looseness, warm, bodyOf, runOf, struck, flyBlade, flyShell, facing } = rules;

const TICK = 50, REWIND = 450, KEEP = 14, BURN = 250;    // milliseconds: between updates, the furthest back a shot can be judged; how many updates are remembered; and between burns
const finite = (v, or) => typeof v === 'number' && Number.isFinite(v) ? v : or;
const HANDS = 0.28;                                      // seconds to bring a gun up

const ducked = p => (p.flags & 34) === 32 ? 1 : 0;       // crouching, and not in the middle of a slide
class Match {
  constructor(lobby) {
    this.lobby = lobby; this.map = lobby.map; this.mode = lobby.mode; this.M = MODES[this.mode]; this.limit = this.M.fixed ? this.M.limit : lobby.limit; this.world = worldOf(this.map); this.arena = ARENAS[this.map]; this.big = !!this.arena.big; navOf(this.map); this.world.use(null);
    this.scores = [0, 0]; this.snaps = []; this.shots = []; this.shells = []; this.blades = []; this.over = false; this.ends = this.now() + rules.timeOf(this.mode, this.arena.size) * 1000; this.told = 0; this.stale = true;
    this.O = MODE[this.mode]; this.o = {}; this.streaks = new Streaks(this); if (this.big) { this.cars = new Cars(this); this.goods = new Goods(this); } this.O.begin?.(this);
    // Everyone's held where they are to begin with, while they buy guns. Modes played in rounds do that before every one
    if (!this.M.rounds) { this.openAt = this.now(); this.hush = (this.M.shop ? RULES.open : RULES.brief) * 1000; this.playFor = this.ends - this.openAt; this.o.starts = this.openAt + this.hush; this.ends = this.o.starts + this.playFor; }
    // Aims for a fixed beat, as timers alone run late and the whole match would run slow
    let due = Date.now() + TICK; const beat = () => { try { this.tick(); } catch (e) { console.error(e); lobby.broke(); } if (this.stopped) return; const t = Date.now(); due = t - due > 250 ? t + TICK : due + TICK; this.timer = setTimeout(beat, Math.max(5, due - t)); }; this.timer = setTimeout(beat, TICK);
  }
  now() { return Date.now(); }
  get all() { return this.lobby.everyone(); }
  get live() { return this.all.filter(p => p.alive); }
  // On the map, give or take
  inside(x, z, more = 0) { return Math.hypot(x, z) < this.world.edge[0] + more; }
  tell(o) { for (const p of this.all) if (p.in && p.socket) p.socket.tell(o); }
  foes(p, q) { return p !== q && (this.M.solo || p.team !== q.team); }
  stop() { this.stopped = true; clearTimeout(this.timer); }

  /* ---------- Coming and going ---------- */
  join(p) {
    Object.assign(p, { in: true, ready: !p.socket, alive: false, hp: 0, score: 0, kills: 0, deaths: 0, cash: PAY.start, arms: null, thrown: 'saber', level: 0, backAt: this.now() + 300, fresh: true, hurtBy: new Map(), multi: 0, multiAt: 0, held: false, up: null }); this.streaks.join(p);
    if (this.M.rounds) p.cash = PAY.first; this.stale = true;
    p.socket?.tell({ t: 'play', map: this.map, mode: this.mode, limit: this.limit, team: this.M.solo ? -1 : p.team });
  }
  leave(p) { this.streaks.dead(p); if (p.car) this.cars.leave(p, true); p.alive = false; p.in = false; this.blades = this.blades.filter(b => b.by !== p); this.stale = true; }
  // Everywhere has a score: far from the enemy and out of their sight is good, on top of somebody is bad
  spot(p) {
    if (this.big) return this.front(p);
    const list = this.live.filter(q => q !== p), side = this.O.side ? this.O.side(this, p) : this.M.solo || !p.fresh ? null : p.team; let best = null, top = -1e9;
    for (const s of this.world.W.spawns) {
      let v = Math.random() * 8; if (side !== null && (s.x < 0 ? 0 : 1) !== side) v -= 1000;
      for (const q of list) { const d = Math.hypot(q.x - s.x, q.z - s.z); if (d < 1.6) v -= 300; if (!this.foes(p, q)) continue; v -= Math.max(0, 34 - d) * 2; if (d < 60 && this.clear([s.x, this.floorOf(s) + 1.5, s.z], [q.x, q.y + 1.5, q.z])) v -= 25; }
      if (v > top) { top = v; best = s; }
    }
    return best;
  }
  // The same on a large map: from a few places picked at random, as there are hundreds
  front(p) {
    const W = this.world, them = this.live.filter(q => this.foes(p, q)), us = this.live.filter(q => q !== p && !this.foes(p, q)), from = p.fresh && !this.M.solo ? W.bases[p.team] : this.O.fronts?.(this, p) || W.places; let best = from[0], top = -1e9;
    for (let i = 0; i < 12; i++) {
      const s = from[Math.floor(Math.random() * from.length)]; let v = Math.random() * 8, rays = 0; for (const q of us) if (Math.hypot(q.x - s.x, q.z - s.z) < 1.4) v -= 300;
      for (const q of them) { const d = Math.hypot(q.x - s.x, q.z - s.z); if (d < 1.6) v -= 300; v -= Math.max(0, 40 - d) * 2; if (d < 55 && rays++ < 4 && this.clear([s.x, s.y + 1.5, s.z], [q.x, q.y + 1.5, q.z])) v -= 25; } if (v > top) { top = v; best = s; }
    }
    return best;
  }
  floorOf(s) { return this.world.floorAt(s.x, s.z, (s.y ?? this.world.terrain(s.x, s.z)) + 0.3); }
  spawn(p) {
    const s = this.spot(p), now = this.now();
    Object.assign(p, { alive: true, car: null, hp: 100, x: s.x, z: s.z, y: this.floorOf(s), yaw: s.yaw, pitch: 0, flags: 1, room: 4, movedAt: now, airAt: now, epoch: (p.epoch + 1) & 255, bornAt: now, safe: now + RULES.safe * 1000, hurtAt: 0, nextShot: 0, drawn: now, loading: null, aimAt: 0,
      cigs: 5, drinks: 2, cig: 0, sip: 0, mend: false, drunk: 0, slowed: 0, numbed: 0, bladeAt: 0, fire: null, seed: Math.floor(Math.random() * 2 ** 32), n: 0, held: false, home: s, strayed: false });
    if (!this.M.shop) { this.arm(p, LADDER[Math.min(p.level, LADDER.length - 1)], true); p.thrown = 'saber'; }
    else if (!p.arms) { p.arms = {}; this.arm(p, 'sidearm'); p.thrown = 'saber'; }
    else if (this.keeps) this.handIn(p);
    if (this.M.shop && this.keeps) for (const A of Object.values(p.arms)) { const S = ARMS[A.id]; A.boost = 0; A.ammo = S.mag; A.spare = S.spare ?? S.mag * 8; }        // free guns come back full. In rounds, whoever lived through the last one has what they had left
    p.hurtBy.clear(); p.fresh = false; this.streaks.fresh(p); p.gun = GUN_IDS.indexOf(p.best);
    p.socket?.tell({ t: 'spawn', x: p.x, y: p.y, z: p.z, yaw: p.yaw, epoch: p.epoch, seed: p.seed, ...this.kit(p) }); this.stale = true;
    if (p.bot) outfit(this, p);
  }
  kit(p) { return { arms: p.arms ? Object.entries(p.arms).map(([h, A]) => [A.id, A.ammo, A.spare, A.boost ? 1 : 0, HOLDS.indexOf(h)]) : [], best: p.best, thrown: p.thrown, cash: p.cash }; }
  // Where a gun is, or would go, and putting one in their hands
  place(p, id) { return holdOf(p.arms, id, HOLDS.find(h => p.arms[h]?.id === GUN_IDS[p.gun])); }
  draw(p, id) { p.gun = GUN_IDS.indexOf(id); p.loading = null; p.drawn = this.now() + 300; }
  // Guns from crates last one life, even where you keep the rest. You get back what they took the place of
  handIn(p) {
    for (const [h, A] of Object.entries(p.arms)) if (STORE[A.id].crate) { if (A.was) p.arms[h] = { id: A.was }; else delete p.arms[h]; if (p.best === A.id) p.best = A.was; }
    if (!Object.keys(p.arms).length) this.arm(p, 'sidearm'); if (!this.own(p, p.best)) p.best = Object.values(p.arms)[0].id;
  }
  arm(p, id, only) { const S = ARMS[id]; if (only) p.arms = {}; p.arms ||= {}; const h = this.place(p, id), old = p.arms[h]; p.arms[h] = { id, ammo: S.mag, spare: S.spare ?? S.mag * 8 }; if (STORE[id].crate && old) p.arms[h].was = STORE[old.id].crate ? old.was : old.id; p.best = id; p.loading = null; }

  /* ---------- What people ask to do ---------- */
  hear(p, o) {
    if (o.t === 'ready') { if (!p.ready) { p.ready = true; if (this.big) { for (const c of this.cars.list) p.socket?.tell(this.cars.news(c)); p.socket?.tell({ ...this.goods.all(), felled: [...this.cars.felled] }); } this.streaks.late(p); p.backAt = Math.max(p.backAt, this.now()); this.stale = true; } return; }
    if (o.t === 'vote') { if (this.over && Number.isInteger(o.i) && o.i >= 0 && o.i < this.options.length) { p.vote = o.i; this.polls(); } return; }
    if (this.over) return;
    if (o.t === 'buy') return this.buy(p, o.id);
    if (o.t === 'at') { if (Number.isInteger(o.i) && o.i >= -1 && o.i < 5) p.wants = o.i; return; }
    if (!p.alive) return; if (this.big) this.world.use(this.cars.felled);
    if (p.up) { if (o.t === 'ship') this.streaks.ship(p, o); return; } if (o.t === 'streak') { this.streaks.call(p, o.id, o.yaw, o.pitch); return; }
    if (o.t === 'car') { this.cars?.use(p, o.n); return; } if (p.car) { if (o.t === 'fell') this.cars.fell(p, o.i); else if (o.t === 'dent' && finite(o.n, 0) > 0) this.cars.hit(p.car, Math.min(200, o.n) * rules.GARAGE.tough, p); }
    if (this.goods && !p.car) { if (o.t === 'open') return this.goods.open(p, o.n); if (o.t === 'wall') return this.goods.buy(p, o.n); if (o.t === 'take') return this.goods.take(p, o.k); }
    if (p.car && !['smoke', 'drink'].includes(o.t)) return;
    if (o.t === 'reload') this.reload(p); else if (o.t === 'throw') this.throw(p, finite(o.yaw, p.yaw), finite(o.pitch, 0));
    else if (o.t === 'hold') { p.held = o.on === true && !this.streaks.open(p); }
    else if (o.t === 'smoke' && p.cigs > 0 && !(p.cig > 0)) { p.cigs--; p.cig = config.rush.time; this.tell({ t: 'act', id: p.id, k: 'smoke' }); } else if (o.t === 'drink' && p.drinks > 0 && !(p.sip > 0)) { p.drinks--; p.sip = 1; this.tell({ t: 'act', id: p.id, k: 'drink' }); }
  }
  get keeps() { return !!this.M.shop && rules.freeGuns(this.mode); }
  canShop(p) { const now = this.now(); return this.M.shop && !this.over && p.in && p.alive && (now < (this.o.starts || 0) || !this.M.rounds && !p.strayed && now < p.bornAt + RULES.shopTime * 1000 + 300); }
  buy(p, id) {
    if (typeof id !== 'string' || !rules.forSale(id) || !this.canShop(p)) return;
    const T = THROWN[id], A = T ? null : ARMS[id]; if (!p.arms) { if (p.alive) return; this.arm(p, 'sidearm'); }
    const had = T ? null : p.arms[this.place(p, id)], mine = T ? p.thrown === id : had?.id === id, price = mine ? rules.refillOf(this.mode, id) : rules.priceOf(this.mode, id);
    if (mine && (T || (had.ammo >= A.mag && had.spare >= (A.spare ?? A.mag * 8))) || p.cash < price) return;
    const boost = mine && !T && had.boost; p.cash -= price; if (T) p.thrown = id; else { this.arm(p, id); if (boost) p.arms[this.place(p, id)].boost = boost; this.draw(p, id); }
    p.socket?.tell({ t: 'kit', bought: id, ...this.kit(p) });
  }
  // The same message as moving, with a shot on the end
  heard(p, b) {
    if (!p.alive || this.over || p.up) return; if (this.big) this.world.use(this.cars.felled);
    if (b[0] === 4) { if (p.car && b.length === 15 && b[1] === p.epoch) this.cars.drive(p, b); return; } if (p.car) return;
    const shot = b[0] === 3 && b.length === 29; if (!shot && (b[0] !== 1 || b.length !== 13)) return; if (b[1] !== p.epoch) return;
    if (!this.move(p, b.readInt16LE(2) / 64, b.readInt16LE(4) / 64, b.readInt16LE(6) / 64)) return;
    p.yaw = b.readUInt16LE(8) / 65535 * TAU; p.pitch = b.readInt8(10) / 127 * 1.5; const f = b[11] & 231, now = this.now(); if (f & 4 && !(p.flags & 4)) p.aimAt = now; p.flags = f; this.hold(p, b[12]);
    if (shot) this.fire(p, { at: b.readUInt32LE(13), yaw: b.readFloatLE(17), pitch: b.readFloatLE(21), eye: b[25] / 100, aim: b[26] / 255, trick: b[27], n: b[28] });
  }
  move(p, x, y, z) {
    const now = this.now(), waiting = now < (this.o.starts || 0) && Math.hypot(x - p.home.x, z - p.home.z) > 2.5;
    if (waiting || !canMove(this.world, p, x, y, z, now)) { p.epoch = (p.epoch + 1) & 255; p.room = 2; p.movedAt = p.airAt = now; p.fixes = (p.fixes || 0) + 1; p.socket?.tell({ t: 'fix', x: p.x, y: p.y, z: p.z, epoch: p.epoch }); return false; }
    p.x = x; p.y = y; p.z = z; if (now >= (this.o.starts || 0) && Math.hypot(x - p.home.x, z - p.home.z) > RULES.shopNear + 1) p.strayed = true; return true;
  }
  hold(p, i) { const id = GUN_IDS[i]; if (i === p.gun || !id || !this.own(p, id)) return; p.gun = i; p.loading = null; p.drawn = this.now() + HANDS * 1000 - 120; }

  /* ---------- Guns ---------- */
  reload(p) {
    const A = this.inHand(p), S = A && ARMS[A.id]; if (!A) return; this.settle(p, A, S); if (p.loading || A.ammo >= S.mag || A.spare <= 0) return;
    A.heat = 0; p.loading = { at: this.now(), n: Math.min(S.mag - A.ammo, A.spare), one: !!S.single, got: 0 };
  }
  own(p, id) { return Object.values(p.arms || {}).find(A => A.id === id); }
  inHand(p) { return this.own(p, GUN_IDS[p.gun]); }
  // Whatever has been loaded by now. A little early is let off, as messages don't arrive evenly
  settle(p, A, S) {
    const L = p.loading; if (!L) return; const t = (this.now() - L.at) / 1000 * ((L.quick ||= p.cig > 0) ? config.rush.hands : 1) + 0.2, add = n => { n = Math.min(n, A.spare); A.ammo += n; A.spare -= n; };
    if (L.one) { const due = Math.max(0, Math.min(L.n, Math.floor((t - LEAD) / EACH))); if (due > L.got) { add(due - L.got); L.got = due; } if (t >= LEAD + L.n * EACH + TAIL) p.loading = null; }
    else if (t >= S.reload * config.reloadPace * LOADED) { add(L.n); p.loading = null; }
  }
  fire(p, q) {
    const A = this.inHand(p), now = this.now(); if (!A || !p.alive || p.up || this.over || now < p.drawn || now < (this.o.starts || 0)) return false; const S = ARMS[A.id], F = STORE[A.id]; if (!F) return false;
    this.settle(p, A, S); if (p.loading) { if (!p.loading.one || !A.ammo) return false; p.loading = null; }
    if (!A.ammo) { p.socket?.tell({ t: 'ammo', id: A.id, ammo: A.ammo, spare: A.spare }); return false; }
    // Shots can come in a bunch after a hiccup, but over time never faster than the gun can fire
    const fan = fanned(S, q.aim) && S.fan, gap = (fan ? fan.rate : S.rate) * 980, spare = gap < 150 ? 250 : 80; if (p.nextShot > now + 60) return false; p.nextShot = Math.max(p.nextShot, now - spare) + gap;
    if (!Number.isFinite(q.yaw) || !Number.isFinite(q.pitch) || Math.abs(q.yaw) > 1e5 || Math.abs(q.pitch) > 1.6) return false;
    const step = (q.n - p.n) & 255; if (!step || step > 60) return false; p.n = q.n;        // each shot's scatter can only be used once
    A.ammo--; p.safe = 0; p.firedAt = now; const aim = p.flags & 4 ? Math.min(q.aim, ((now - p.aimAt) / 1000 + 0.12) / S.grip.aim * (p.cig > 0 ? config.rush.hands : 1)) : 0, o = [p.x, p.y + Math.max(0.3, Math.min(2.3, q.eye)), p.z];
    this.shots.push([p.id, p.gun, q.n, q.yaw, q.pitch, aim]);
    if (S.shell) { this.launch(p, A.id, S, o, scatter(p.seed, q.n, 0, q.yaw, q.pitch, 0.004), q.n, A.boost); return true; }
    const t = Math.max(now - REWIND, Math.min(now, q.at + this.lobby.born)), them = this.live.filter(v => !v.car && this.foes(p, v)).map(v => [v, this.bodyAt(v, t)]), loose = looseness(S, aim, warm(A, A.id, S, Math.min(q.at, now - this.lobby.born + 250) / 1000)), took = new Map(), dmg = F.dmg * (fan ? fan.dmg : 1) * (A.boost || 1);
    for (let i = 0; i < (S.pellets || 1); i++) {
      const d = scatter(p.seed, q.n, i, q.yaw, q.pitch, loose, !!S.pellets), reach = S.spray ? F.range : 300, hits = []; let wall = this.world.rayWorld(o, d, reach); const metal = this.cars?.struck(o, d, wall); if (metal && !S.pierce) wall = metal.t;
      for (const [v, body] of them) { const h = struck(o, d, body, S.spray && S.spray !== 'laser' ? 1 + Math.min(1.2, Math.hypot(v.x - p.x, v.z - p.z) * 0.12) : 1); if (h && h.t < Math.min(wall, reach)) hits.push([v, h]); }
      hits.sort((a, b) => a[1].t - b[1].t); const sky = this.streaks.list.length && this.streaks.struck(p, o, d, t, Math.min(wall, reach, hits.length ? hits[0][1].t : 1e9)); if (sky) { this.streaks.hit(sky, dmg, p); continue; } if (!S.pierce) hits.length = Math.min(1, hits.length); if (metal && (S.pierce || !hits.length)) this.cars.hit(metal.c, dmg, p);
      for (const [v, h] of hits) { const r = took.get(v) || { dmg: 0, head: false }, fade = S.spray ? 1 : rules.faded(S, h.t, 0.35); r.dmg += dmg * fade * (h.part === 'head' ? F.head || 1 : h.part === 'legs' ? F.legs || 0.9 : 1); r.head ||= h.part === 'head'; took.set(v, r); }
    }
    for (const [v, r] of took) { if (F.slow) this.slow(v, F.slow, F.numb); if (F.burn) this.light(v, p, A.id, F.burn, A.boost); this.hurt(v, r.dmg, p, { gun: A.id, head: r.head, trick: S.cls === 'Sniper' ? q.trick & 1 && aim > 0 ? 'quick' : aim < 0.15 ? 'hip' : '' : '' }); }
    return true;
  }
  slow(v, s, numb = false) {
    const now = this.now(), until = now + s * 1000; if (now < v.safe || v.car) return; if (until > (numb ? v.numbed : v.slowed) + 200) { v.socket?.tell({ t: 'slow', s, numb }); if (numb) { v.numbed = until; this.tell({ t: 'act', id: v.id, k: 'numb', s }); } }
    v.slowed = Math.max(v.slowed, until);
  }
  // Sets somebody alight. More flame keeps it going rather than adding to it, and whoever lit it last gets the credit
  light(v, by, gun, B, boost = 1) {
    const now = this.now(); if (now < v.safe || v.car || !v.alive) return; const F = v.fire; v.fire = { by, gun, until: now + B.secs * 1000, next: F ? F.next : now + BURN, told: F ? F.told : 0, dmg: B.dps * BURN / 1000 * (boost || 1) };
    if (now > v.fire.told + 400) { v.fire.told = now; this.tell({ t: 'act', id: v.id, k: 'burn', s: B.secs }); }
  }
  // One lick of the flames
  burn(v, now) {
    const F = v.fire; if (v.car || !F.by.in || now >= F.until + 1) { v.fire = null; if (now < F.until) this.tell({ t: 'act', id: v.id, k: 'burn', s: 0 }); return; }
    if (now >= F.next) { F.next += BURN; this.hurt(v, F.dmg, F.by, { gun: F.gun, burn: true }); }
  }
  // Where someone was, as the person shooting saw them: between two of the updates that were sent out
  bodyAt(v, t) {
    const h = this.snaps; let i = h.length - 1; while (i > 0 && h[i].t > t) i--; const a = h[i]?.at.get(v.id), b = h[i + 1]?.at.get(v.id) || a; if (!a || a.epoch !== v.epoch) return bodyOf(v.x, v.y, v.z, v.yaw, v.flags & 2 ? 1 : 0, 0, ducked(v));
    const k = b === a ? 0 : Math.max(0, Math.min(1, (t - h[i].t) / (h[i + 1].t - h[i].t))), w = (m, n) => m + (n - m) * k, c = b === a ? h[i - 1]?.at.get(v.id) : a, d = b === a ? a : b, s = (b === a ? h[i].t - h[i - 1]?.t : h[i + 1].t - h[i].t) / 1000, run = c && c.epoch === d.epoch && s > 0 ? runOf((d.x - c.x) / s, (d.z - c.z) / s, a.yaw) : 0; return bodyOf(w(a.x, b.x), w(a.y, b.y), w(a.z, b.z), a.yaw, w(a.slid, b.slid), run, w(a.duck, b.duck));
  }
  clear(a, b) { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 0.01; return this.world.rayWorld(a, d.map(k => k / l), l) >= l - 0.15; }

  launch(p, id, S, o, d, n, boost) {
    const at = o.map((v, i) => v + d[i] * 0.7), from = this.world.blocked(...at) ? o : at, s = { key: `${p.id}.${p.epoch}.${n}`, by: p, id, x: from[0], y: from[1], z: from[2], vx: d[0] * S.speed, vy: d[1] * S.speed + (S.fall ? 2 : 0), vz: d[2] * S.speed, t: 0, boost: boost || 1 };
    this.shells.push(s); this.tell({ t: 'shell', key: s.key, by: p.id, id, x: s.x, y: s.y, z: s.z, vx: s.vx, vy: s.vy, vz: s.vz });
  }
  boom(s) {
    const F = STORE[s.id]; s.gone = true; this.tell({ t: 'boom', key: s.key, id: s.id, x: s.x, y: s.y, z: s.z }); this.blast(s.by, s.id, F, s.x, s.y, s.z, null, s.boost);
  }
  // Hurts everybody in reach who isn't behind something. F: {dmg, splash, slow}
  blast(by, id, F, x, y, z, how, boost = 1) {
    const s = { x, y, z, by }, most = F.dmg * boost; this.cars?.near(x, y, z, F.splash, most * rules.GARAGE.blast, by);
    for (const v of this.live) {
      if (v.car || v !== s.by && !this.foes(s.by, v)) continue; const c = [v.x, v.y + 1, v.z], l = Math.max(0, Math.hypot(c[0] - s.x, c[1] - s.y, c[2] - s.z) - 0.4); if (l > F.splash || (l > 0.8 && !this.clear([s.x, s.y + 0.15, s.z], c) && !this.clear([s.x, s.y + 0.15, s.z], [v.x, v.y + 1.6, v.z]))) continue;
      if (F.slow && v !== s.by) this.slow(v, F.slow); this.hurt(v, most * (1 - l / F.splash * 0.7) * (v === s.by ? 0.5 : 1), s.by, { gun: id, from: [s.x, s.z], ...how }); if (this.over) return;
    }
  }
  throw(p, yaw, pitch) {
    const mine = this.blades.find(b => b.by === p); if (mine) { if (!mine.back) { mine.back = true; mine.t = 0; mine.cut.clear(); } return; }
    if (this.now() < (this.o.starts || 0) || this.now() < p.bladeAt || Math.abs(pitch) > 1.6 || Math.abs(yaw) > 1e5) return;
    if (p.thrown === 'katana') { this.slash(p, yaw, pitch); return; }
    const d = facing(yaw, pitch), v = config.saberSpeed * THROWN[p.thrown].speed; p.safe = 0; this.blades.push({ by: p, id: p.thrown, x: p.x + d[0] * 0.8, y: p.y + 1.4 + d[1] * 0.8, z: p.z + d[2] * 0.8, vx: d[0] * v, vy: d[1] * v, vz: d[2] * v, t: 0, back: false, cut: new Set() });
    this.tell({ t: 'blade', by: p.id, id: p.thrown, yaw, pitch });
  }

  // The katana: everybody in front at once. A little further than it looks, as people have moved on since they were seen there
  slash(p, yaw, pitch) {
    p.safe = 0; p.bladeAt = this.now() + THROWN.katana.rest * 1000 - 400; this.tell({ t: 'blade', by: p.id, id: 'katana', yaw, pitch });
    for (const v of [...this.live]) {
      if (!v.alive || !this.foes(p, v) || !inSlash(p.x, p.z, yaw, v.x, v.z, SLASH.versus + 0.4) || Math.abs(v.y - p.y) > 2.2 || !this.clear([p.x, p.y + 1.5, p.z], [v.x, v.y + 1, v.z])) continue;
      this.hurt(v, STORE.katana.dmg, p, { gun: 'katana' }); if (this.over) return;
    }
  }

  /* ---------- Getting hurt ---------- */
  // Cut by a thrown blade. Each has its own way of making it worse
  bladeHit(b, v) {
    const by = b.by, how = { gun: b.id }, spun = b.id === 'saber' && b.hover > 0 && !b.back; this.hurt(v, spun ? SPIN.dmg : STORE[b.id].dmg, by, how); if (this.over) return;
    if (b.id === 'axe' && v.alive) this.slow(v, 2.5, true);
    if (b.id === 'bat') { if (v.alive) this.slow(v, 1.4, true); for (const o of this.live) if (o !== v && this.foes(by, o) && !b.cut.has(o) && Math.hypot(o.x - v.x, o.y - v.y, o.z - v.z) < 4) { b.cut.add(o); this.hurt(o, 45, by, how); if (this.over) return; if (o.alive) this.slow(o, 1.2, true); } }
  }
  // Back in the hand. It rests from here: a little less than it says, as the news takes time to travel
  bladeBack(b) {
    b.gone = true; b.by.bladeAt = this.now() + THROWN[b.id].rest * 1000 - 400;
  }
  hurt(v, dmg, by, how) {
    if (v.car) { this.cars.hit(v.car, dmg, by); return; }        // the car takes it instead
    const now = this.now(); if (!v.alive || this.over || now < v.safe || !(dmg > 0)) return; dmg *= 1 - 0.4 * v.drunk; if (by !== v && by.cig > 0 && ARMS[how.gun]) dmg *= config.rush.hurt;
    dmg = Math.min(dmg, v.hp); v.hp -= dmg; v.hurtAt = now; v.mend = false; if (!how.burn && now - (v.jerkAt || 0) > 250) { v.jerkAt = now; this.tell({ t: 'act', id: v.id, k: 'hurt' }); } if (by !== v) { v.hurtBy.set(by, (v.hurtBy.get(by) || 0) + dmg); v.seen = by; }
    const [x, z] = how.from || [by.x, by.z], dead = v.hp <= 0.01; v.socket?.tell({ t: 'hurt', dmg: Math.round(dmg), x: +x.toFixed(1), z: +z.toFixed(1), burn: how.burn });
    if (by !== v) by.socket?.tell({ t: 'hit', id: v.id, head: how.head, dead, dmg: Math.round(dmg) }); if (dead) this.kill(v, by, how);
  }
  kill(v, by, how) {
    const now = this.now(), own = by === v; this.goods?.dead(v); this.streaks.dead(v); v.alive = false; v.hp = 0; v.fire = null; v.deaths++; v.held = false; v.backAt = now + RULES.back * 1000; if (!this.keeps) v.arms = null; this.blades = this.blades.filter(b => b.by !== v); this.stale = true;
    if (!own) {
      if (!how.streak) this.streaks.kill(by); by.kills++; by.multi = now - by.multiAt < 4000 ? by.multi + 1 : 1; by.multiAt = now; by.cash += PAY.kill + (how.head ? PAY.head : 0);
      for (const [q, d] of v.hurtBy) if (q !== by && q.in && d >= 30) { q.cash += PAY.assist; this.owe(q); }
    }
    this.tell({ t: 'kill', who: v.id, by: by.id, gun: how.gun, head: !!how.head, trick: how.trick || '', multi: by.multi, pay: own ? 0 : PAY.kill + (how.head ? PAY.head : 0), far: Math.round(Math.hypot(v.x - by.x, v.z - by.z)) });
    if (this.M.shop && !this.M.rounds) v.cash += PAY.respawn; this.owe(v); if (!own) { this.owe(by); this.O.kill?.(this, by, v, how); } else this.O.lost?.(this, v);
  }
  owe(p) { p.socket?.tell({ t: 'cash', cash: p.cash }); }
  pay(p, n) { p.cash += n; this.owe(p); }
  // Points towards winning. p gets the credit on the scoreboard; pass a team to give it to nobody in particular
  // n: points for them. on: how much closer it gets their team to winning
  score(p, n, on = 0, team = p?.team) { if (this.over) return; if (p) p.score = Math.max(0, p.score + n); if (!this.M.solo) this.scores[team] += on; this.stale = true; if ((this.M.solo ? this.O.mark(p) : this.scores[team]) >= this.limit) this.finish(); }

  /* ---------- Every update ---------- */
  tick() {
    const now = this.now(), dt = TICK / 1000; if (this.big) this.world.use(this.cars.felled);
    if (this.over && this.polled === false && now - (this.pollAt || 0) >= 200) { this.polled = true; this.pollAt = now; this.tell({ t: 'votes', n: this.options.map((_, i) => this.all.filter(p => p.vote === i).length) }); }
    if (this.over) { if (now >= this.until) this.next(); else this.send(now); return; }
    for (const p of this.all) {
      if (!p.in || !p.ready) continue;
      if (!p.alive) { if (now >= p.backAt && (!this.O.canSpawn || this.O.canSpawn(this, p))) this.spawn(p); continue; }
      if (p.sip > 0 && (p.sip -= dt) <= 0) { if (p.drunk > 0.85) { p.drunk = 0.45; p.hp = Math.max(5, p.hp - 15); p.hurtAt = now; p.mend = false; } else { p.drunk = Math.min(1, p.drunk + 0.3); p.hp = Math.min(100, p.hp + config.booze); p.mend = true; } }
      if (!p.up && rules.lethal(this.arena, p.x, p.y, p.z)) { const by = p.seen && p.seen !== p && p.seen.in && now - p.hurtAt < 5000 ? p.seen : p; this.kill(p, by, { gun: this.arena.hull ? 'sea' : 'fall' }); if (this.over) break; continue; }        // whoever hit you last gets the credit
      if (p.fire) { this.burn(p, now); if (this.over) break; if (!p.alive) continue; }
      p.drunk = Math.max(0, p.drunk - dt / 90); if (p.cig > 0) p.cig -= dt; if (p.mend || now - p.hurtAt > config.healMatch.wait * 1000) p.hp = Math.min(100, p.hp + config.healMatch.rate * dt);
      if (p.loading) { const A = this.inHand(p); if (A && now - p.loading.at > 4000) this.settle(p, A, ARMS[A.id]); }
      if (p.bot) think(this, p, dt, now);
    }
    if (this.big) { this.cars.tick(dt, now); this.goods.tick(now); if (this.over) { this.send(now); return; } }
    this.streaks.tick(dt, now); if (this.over) { this.send(now); return; }
    const { blocked, terrain } = this.world;
    for (const s of this.shells) for (let i = 0; i < 5 && !s.gone; i++) if (flyShell(s, ARMS[s.id], dt / 5, blocked, terrain) || this.cars?.out.some(c => (s.t > 0.25 || c.by !== s.by) && Math.hypot(c.x - s.x, c.y + 0.6 - s.y, c.z - s.z) < 1.5) || this.live.some(v => (v !== s.by || s.t > 0.4) && (v === s.by || this.foes(s.by, v)) && bodyOf(v.x, v.y, v.z, v.yaw, v.flags & 2 ? 1 : 0, 0, ducked(v)).some(b => Math.hypot(b[0] - s.x, b[1] - s.y, b[2] - s.z) < b[3] + 0.3))) this.boom(s);
    this.shells = this.shells.filter(s => !s.gone);
    for (const b of this.blades) for (let i = 0; i < 4 && !b.gone; i++) {
      if (flyBlade(b, dt / 4, b.by, blocked)) { this.bladeBack(b); break; } const wide = b.hover > 0 && !b.back, reach = wide ? SPIN.reach : THROWN[b.id].reach * 0.6 + 0.35;
      for (const v of this.live) if (this.foes(b.by, v) && !b.cut.has(v) && Math.hypot(v.x - b.x, v.z - b.z) < reach && b.y > v.y - 0.3 && b.y < v.y + (wide ? 2.6 : 2)) { b.cut.add(v); this.bladeHit(b, v); if (this.over) { this.send(now); return; } }
    }
    this.blades = this.blades.filter(b => !b.gone && b.by.alive);
    if (!this.M.rounds && now < this.o.starts) {          // waits a while for anybody whose map is still loading
      if (now - this.openAt < 20e3 && this.all.some(p => p.in && !p.bot && !p.ready)) { this.o.starts = now + this.hush; this.ends = this.o.starts + this.playFor; this.stale = true; }
      if (this.o.until) this.o.until = this.o.starts + RULES.move * 1000;        // the first hill gets its full time
      this.send(now); return;
    }
    this.O.step?.(this, dt, now); if (!this.over && !this.M.rounds && now >= this.ends) this.finish();
    this.send(now);
  }
  send(now) {
    const list = this.live, t = now - this.lobby.born, shots = this.shots.splice(0).slice(-250), b = Buffer.alloc(8 + list.length * 12 + shots.length * 8 + (this.cars ? 1 + this.cars.out.length * SIZE : 0)), S = 6 + list.length * 12; b[0] = 2; b.writeUInt32LE(t >>> 0, 1); b[5] = list.length;
    this.snaps.push({ t: now, at: new Map(list.map(p => [p.id, { x: p.x, y: p.y, z: p.z, yaw: p.yaw, slid: p.flags & 2 ? 1 : 0, duck: ducked(p), epoch: p.epoch }])) }); if (this.snaps.length > KEEP) this.snaps.shift();
    const turn = v => Math.round(((v % TAU + TAU) % TAU) / TAU * 65535), tilt = (v, k) => Math.round(Math.max(-1, Math.min(1, v / 1.6)) * k);
    list.forEach((p, i) => { const o = 6 + i * 12; b[o] = p.id; b.writeInt16LE(Math.round(p.x * 64), o + 1); b.writeInt16LE(Math.round(p.y * 64), o + 3); b.writeInt16LE(Math.round(p.z * 64), o + 5); b.writeUInt16LE(turn(p.yaw), o + 7); b.writeInt8(Math.round(Math.max(-1, Math.min(1, p.pitch / 1.5)) * 127), o + 9); b[o + 10] = p.flags | (now < p.safe ? 8 : 0) | (p.car ? 16 : 0); b[o + 11] = p.gun; });
    b[S] = shots.length; shots.forEach(([id, gun, n, yaw, pitch, aim], i) => { const o = S + 1 + i * 8; b[o] = id; b[o + 1] = gun; b[o + 2] = n; b.writeUInt16LE(turn(yaw), o + 3); b.writeInt16LE(tilt(pitch, 32767), o + 5); b[o + 7] = Math.round(aim * 255); }); this.cars?.write(b, S + 1 + shots.length * 8);
    for (const p of this.all) if (p.in && p.ready && p.socket) { const mine = Buffer.from(b); mine[mine.length - 1] = Math.ceil(p.alive ? p.hp : 0); p.socket.send(mine); }
    if (now - this.told > (this.stale ? 240 : 1000)) { this.told = now; this.stale = false; this.tell(this.report(now)); }
  }
  report(now) {
    return { t: 'score', starts: !this.M.rounds && now < this.o.starts ? this.o.starts - now : 0, left: this.over ? 0 : Math.max(0, Math.round((this.O.left ? this.O.left(this, now) : this.ends - Math.max(now, this.o.starts || 0)) / 1000)), scores: this.scores, table: this.all.filter(p => p.in).map(p => [p.id, p.team, p.score, p.kills, p.deaths, p.alive ? 1 : 0, this.O.mark?.(p) || 0]), o: this.O.show?.(this, now) || null };
  }

  /* ---------- The end, and what's next ---------- */
  finish() {
    if (this.over) return; const now = this.now(); this.over = true; this.until = now + RULES.vote * 1000; this.shells = []; this.blades = []; this.streaks.clear();
    const rank = this.all.filter(p => p.in).sort((a, b) => (this.M.solo ? this.O.mark(b) - this.O.mark(a) : 0) || b.score - a.score || b.kills - a.kills), [a, b] = this.scores; this.won = this.M.solo ? rank[0]?.id ?? -1 : a === b ? -1 : a > b ? 0 : 1;
    // The same again, or one of three others
    const size = this.lobby.size, others = rules.modesFor(size).flatMap(mode => rules.readyArenas(size, mode).map(map => ({ map, mode }))).filter(o => o.map !== this.map || o.mode !== this.mode); this.options = [{ map: this.map, mode: this.mode }];
    while (this.options.length < 4 && others.length) this.options.push(others.splice(Math.floor(Math.random() * others.length), 1)[0]);
    for (const p of this.all) p.vote = undefined; this.tell({ t: 'over', won: this.won, solo: !!this.M.solo, options: this.options, secs: RULES.vote }); this.tell(this.report(now)); this.stale = false;
  }
  polls() { this.polled = false; const people = this.all.filter(p => p.socket && p.in && p.ready); if (people.length && people.every(p => p.vote !== undefined)) this.until = Math.min(this.until, this.now() + 2500); }
  next() {
    const n = this.options.map((_, i) => this.all.filter(p => p.vote === i).length), most = Math.max(...n), tied = this.options.filter((_, i) => n[i] === most), o = most ? tied[Math.floor(Math.random() * tied.length)] : this.options[1] || this.options[0];
    this.lobby.goOn(o);
  }
}
module.exports = { Match, TICK };
