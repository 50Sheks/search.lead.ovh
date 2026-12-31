/* Co-op: up to four people against the game's own enemies, on a map made from a search. The server runs the enemies (see
   server/horde.js) and says where they are. What you see are copies of them, which your own guns, blades and cars hit just as they
   would on your own. What that did is passed on to the server, and its word on who's still standing comes back a moment later */
'use strict';

const HOWS = ['shot', 'blast', 'saber', 'bat', 'sonic', 'nuke', 'car', 'rival'];
// What can be done to an enemy, and what giants get up to, each sent as its place in the list. In the same order as in server/horde.inside.js
const MARKS = ['stalled', 'burn', 'slow', 'slowBy', 'held', 'shove', 'sx', 'sz', 'spikes', 'volts', 'air', 'rise', 'hopV', 'dx', 'dz', 'x', 'y', 'z', 'turned', 'torch', 'split'];
const STATES = ['walk', 'truck', 'stand', 'stomp', 'spew', 'bite', 'charge', 'ready', 'roar', 'howl', 'swipe', 'tail', 'pounce', 'gore', 'shell', 'salvo', 'fire', 'call', 'harpoon', 'reel', 'breach', 'warn', 'slam', 'throw', 'leapfish', 'spit', 'bombs', 'fuel', 'open', 'dig', 'spared', 'beached', 'crash'];
const together = () => !!(W?.coop && net?.play);

async function openCoop(o) {
  await openMap(o.coop, null, o.difficulty);
  if (!net?.play) { if (mode === 'paused') quit(); return; }
  if (mode === 'paused') { if (net.play !== o) { mode = 'menu'; openPlay(net.play); return; } startCoop(o); if (navigator.userActivation?.isActive !== false) go(); }
  else if (mode === 'menu') { net.play = null; ask({ t: 'out' }); say(document.getElementById('status').textContent); showDoor(); }
}
const openPlay = o => o.coop === undefined ? openArena(o) : openCoop(o);
function startCoop(o) {
  Object.assign(net, { mode: null, team: 0, alive: false, waiting: true, rounds: true, diedAt: -9, killer: 0, voting: null, shop: false, seat: -1, dent: 0, epoch: 0, lag: undefined, fallen: [], blades: [], table: [], left: 0, foes: new Map(), gone: new Map(), hits: [], sent: [], shots: [], seq: 0, actAt: 0 });
  net.others.clear(); clearTags(); W.coop = { friendly: !!o.friendly }; guest = true; foes = []; cars = []; car = undefined; me.driving = false; wave = { n: 0, queue: [], left: 0, spare: 0, rest: 0 };
  $.quit.textContent = 'Back to lobby';
}
function endCoop() { guest = false; if (W) W.coop = null; if (F.top) F.top.hidden = true; }

// A gun truck somebody can now have isn't a wreck as well
function tidyTrucks() { corpses = corpses.filter(c => !TYPES[c.type]?.steals || !cars.some(o => MODELS[o.id].army && !o.wreck && hypot(o.x - c.x, o.z - c.z) < 5)); }

/* ---------- Telling the server ---------- */
// Called as something is hurt here, for whatever it comes to
// weak: it was the head, or the driver
function tellHit(f, n, how, dir, weak) {
  const last = net.hits[net.hits.length - 1], h = HOWS.indexOf(how) + (weak ? 128 : 0); let q = last && last.seq === undefined && last.f === f && last.how === h ? last : null;
  if (q) q.n += n; else net.hits.push(q = { f, n, how: h, dx: dir[0], dz: dir[2] }); if (f.hp - n <= 0) net.gone.set(f.n, q);
}
function tellFriend(id, n) { const q = net.sent.find(q => q[0] === 4 && q[1] === id); if (q) q[2] += n; else net.sent.push([4, id, n]); }
const armOf = S => Object.keys(ARMS).find(id => ARMS[id] === S || ARMS[id] === Object.getPrototypeOf(S)), tidyNo = v => Math.round(v * 100) / 100;
function show(k, o) { if (!net.quiet && net.shown20 < 7) { net.shown20++; ask({ t: 'show', k, ...o }); } }
function showCast(kind, f, big) { show('cast', { kind, n: f.n, big }); }
function showZap(a, b, color, w, life) { show('zap', { a: tidyNo(a[0]), b: tidyNo(a[1]), c: tidyNo(a[2]), d: tidyNo(b[0]), e: tidyNo(b[1]), f: tidyNo(b[2]), w, life, color: color.map(tidyNo) }); }
const actBytes = new DataView(new ArrayBuffer(470));
function sendActs() {
  // Anything of an enemy's that isn't as it was left when they were last put in their places was done by something here
  const acts = net.sent; net.sent = [];
  for (const q of net.hits) if (q.seq === undefined) acts.push([1, q]);
  for (const f of foes) { if (!f.base) continue; for (let i = 0; i < MARKS.length; i++) { const k = MARKS[i], v = +f[k] || 0; if (Math.abs(v - f.base[k]) < 0.01) continue; f.base[k] = v; f.hold[k] = clock + 0.45; acts.push([2, f.n, i, k === 'volts' || k === 'split' ? Math.max(0, v - clock) : v]); } }
  for (const s of net.shots.splice(0)) acts.push([3, s]);
  const b = actBytes; let o = 0; const start = () => { net.seq = net.seq + 1 & 65535; b.setUint8(0, 5); b.setUint16(1, net.seq, true); o = 3; }, send = () => { if (o > 3 && net.ws.readyState === 1) net.ws.send(b.buffer.slice(0, o)); }, tight = v => Math.round(clamp(v || 0, -1, 1) * 127);
  if (acts.length) start();
  for (const [kind, a, i, v] of acts) {
    if (o > 455) { send(); start(); } b.setUint8(o, kind); o++;
    if (kind === 1) { a.seq = net.seq; b.setUint16(o, a.f.n, true); b.setFloat32(o + 2, a.n, true); b.setUint8(o + 6, a.how); b.setInt8(o + 7, tight(a.dx)); b.setInt8(o + 8, tight(a.dz)); o += 9; }
    else if (kind === 2) { b.setUint16(o, a, true); b.setUint8(o + 2, i); b.setFloat32(o + 3, v, true); o += 7; }
    else if (kind === 3) { b.setUint8(o, a[0]); b.setUint16(o + 1, Math.round(((a[1] % TAU + TAU) % TAU) / TAU * 65535), true); b.setInt16(o + 3, Math.round(clamp(a[2] / 1.6, -1, 1) * 32767), true); b.setUint8(o + 5, Math.round(a[3] * 255)); o += 6; }
    else { b.setUint8(o, a); b.setFloat32(o + 1, i, true); o += 5; }
  }
  if (acts.length) send();
  // Rockets, black holes and the like, so everyone else can see them too
  net.shown20 = 0; const at = q => ({ x: tidyNo(q.x), y: tidyNo(q.y || 0), z: tidyNo(q.z) });
  for (const q of shells) if (!q.told && !q.ghost) { q.told = true; show('shell', { id: armOf(q.S), ...at(q), vx: tidyNo(q.vx), vy: tidyNo(q.vy), vz: tidyNo(q.vz) }); }
  for (const q of fields) if (!q.told && !q.ghost) { q.told = true; const d = q.d || [0, 0, 0]; show('field', { kind: q.kind, id: q.S && armOf(q.S) || 'hole', ...at(q), vx: tidyNo(d[0]), vy: tidyNo(d[1]), vz: tidyNo(d[2]), life: q.life - q.t, far: q.far || 0, size: q.size || 0, fling: q.fling || 0, reach: q.S?.reach || 0, color: q.C }); } else if (q.kind === 'beam' && !q.ghost) show('beam', at(q));
  for (const q of spells) if (!q.told && !q.ghost) { q.told = true; show('spell', { kind: q.kind, ...at(q), n: q.f?.n || 0 }); }
  for (const c of cars) if (c.dent > 0) { ask({ t: 'dent', c: c.n, n: Math.round(c.dent) }); c.dent = 0; }
}
const out18 = new DataView(new ArrayBuffer(18));
// The last three bytes of where you are, on foot or in a car: health, what you're up to, and how fancy your gun is
function sendTail(b, o) {
  for (let i = 0; i < o; i++) out18.setUint8(i, b.getUint8(i)); const A = slot(); out18.setUint8(o, Math.ceil(clamp(me.hp, 0, 100))); out18.setUint8(o + 1, me.on.camo > 0 ? 1 : 0); out18.setUint8(o + 2, (A.tier || 1) | (A.fx ? Object.keys(FX).indexOf(A.fx) + 1 : 0) << 3);
  net.ws.send(out18.buffer.slice(0, o + 3));
}

/* ---------- What the server says ---------- */
const COOP = {
  back(o) {
    net.epoch = o.epoch; net.alive = true; net.waiting = false; me.driving = false; net.seat = -1; Object.assign(me, { hp: 100, hurtAt: -9, cig: 0, drunk: 0, sip: 0, low: 0, pitch: 0, safe: clock + 2, ...STEADY }); saber.state = 'held'; saber.readyAt = 0; gun.scope = 0; putMe(o);
    const x = o.x - W.start.x, z = o.z - W.start.z; me.yaw = hypot(x, z) > 6 ? Math.atan2(x, z) : 0;
  },
  page(o) {
    polish(); if (wave.n && !stats.hit && stats.kills > stats.pageKills + 9) medal('flawless'); stats.hit = false; stats.pageKills = stats.kills;
    if (o.n > 1) { me.cigs += 2; me.drinks++; pop('Two smokes and a drink, on the house'); }
    wave.n = o.n; banner(`Page ${o.n}`, `About ${o.about} results (${o.secs} seconds)${o.note ? '. ' + o.note : ''}`); sound.wave();
  },
  where(o) { if (o.n) wave.n = o.n; },
  felled(o) { for (const i of o.list) fellNow(props[i]); },
  ouch(o) { if (net.alive && !me.driving) hurtMe(o.n, o.x, o.z); },
  act(o) { heardAct(o); },
  down(o) { const p = net.others.get(o.id); if (o.id === net.id) return; if (p && p.x !== undefined) { net.fallen.push({ ...p, past: null, fell: clock, way: Math.random() < 0.5 ? -1 : 1 }); net.others.delete(o.id); } pop(`${nameOf(o.id)} is down`); },
  team(o) { net.table = o.table; },
  bang(o) { const c = carOf(o.n); HEARD.bang(o); if (!c || !net.alive) return; const d = hypot(me.x - c.x, me.y - c.y, me.z - c.z); if (d < CAR_BOMB.reach * 0.75) hurtMe(Math.round(CAR_BOMB.hurt * (1 - d / CAR_BOMB.reach)), c.x, c.z); },
  over(o) {
    net.alive = false; me.driving = false; stats.end = clock; mode = 'dead'; keys.clear(); gun.want = gun.trigger = gun.wheel = false; gun.scope = 0;
    ending('You all got battered', `Page ${o.page}. ${o.table.map(([id, kills]) => `${nameOf(id)}: ${kills}`).join(', ')}`, 'Back to lobby');
  },
  fx(o) { for (const [kind, ...a] of o.l) if (Object.hasOwn(SEEN, kind)) SEEN[kind](...a); },
  show(o) {
    const S = o.id && Object.assign(Object.create(ARMS[o.id]), { ghost: true, safe: true }), told = { ghost: true, told: true };
    if (o.k === 'shell') { if (!S.shell) return; shells.push({ kind: S.shell, S, x: o.x, y: o.y, z: o.z, vx: o.vx, vy: o.vy, vz: o.vz, t: 0, n: 0, left: 3, ...told }); heardGun(S, o); }
    else if (o.k === 'field') { if (o.kind === 'hole') S.reach = o.reach; fields.push({ kind: o.kind, S, x: o.x, y: o.y, z: o.z, d: [o.vx, o.vy, o.vz], t: o.kind === 'beam' ? -0.4 : 0, life: clamp(o.life, 0, 6), range: ARMS.sonic.range, spark: 0, far: o.far, size: o.size || undefined, C: o.color, fling: o.fling, tick: 0, by: o.by, ...told }); if (hypot(o.x - me.x, o.z - me.z) < 60) { if (o.kind === 'pulse') sound.pulse(); else if (o.kind === 'grav') sound.lift(clamp(1.2 - hypot(o.x - me.x, o.z - me.z) / 70, 0, 1)); } }
    else if (o.k === 'beam') { const q = fields.find(q => q.kind === 'beam' && q.by === o.by); if (q) { q.x = o.x; q.z = o.z; } }
    else if (o.k === 'spell') { const f = net.foes.get(o.n) || { hp: 0 }; spells.push(o.kind === 'fire' ? { kind: 'fire', f, x: o.x, y: o.y, z: o.z, t: 0, life: 4, tick: 0, ...told } : { kind: 'spikes', x: o.x, z: o.z, list: [], next: 0.2, n: 0, t: 0, life: 10, ...told }); }
    else if (o.k === 'zap') { net.quiet = true; zap([o.a, o.b, o.c], [o.d, o.e, o.f], o.color || [1, 1, 1], clamp(o.w, 0, 4), clamp(o.life, 0, 1)); net.quiet = false; }
    else if (o.k === 'cast') { const f = net.foes.get(o.n), C = FX[o.kind]?.color; if (f && C) { burst(...heart(f), C, o.big ? 3.6 : 2.2, 0.45, o.big ? 9 : 0); shock(f.x, f.z, o.big ? 5 : 2.8, C, 14); } }
  }
};
// The enemies' own noises and mess, noted down by the server as they happen
const SEEN = {
  s(name, ...a) { if (Object.hasOwn(sound, name) && mode !== 'dead') sound[name](...a); }, t(...a) { tone(...a); }, h(...a) { hiss(...a); },
  p(x, y, z, n, v, color, glow, size) { puff(x, y, z, n, v, color || W.dust, glow, size); },
  o(text, style, color) { pop(text, style, color); }, b(text, sub) { banner(text, sub); }, w(n, label, style) { award(n, label, style); },
  k(type, how, x, y, z) { if (!TYPES[type]) return; stats.kills++; decorate({ type, x, y, z, scale: 1 }, how); },
  d(n, how, dx, dz) { const f = net.foes.get(n); if (!f) return; net.foes.delete(n); if (!foes.includes(f)) return; f.hp = 0; if (TYPES[f.type].boss && !TYPES[f.type].roam) dropChest(f.x + 0.8, f.z, true); felled(f, HOWS[how], [dx, 0, dz]); if (TYPES[f.type].steals) tidyTrucks(); },
  x(type, x, y, z) { if (TYPES[type]) explode({ type, x, y, z, scale: TYPES[type].scale, hp: 0 }); },
  f(x, y, z, vx, vy, vz, r, dmg, color, bomb) { balls.push({ x, y, z, vx, vy, vz, r, dmg, t: 0, color: color || undefined, bomb: bomb ? { x: bomb[0], z: bomb[1], time: bomb[2], gas: bomb[3] > 0 } : undefined }); },
  r(x, z, most, dmg) { ring(x, z, most, dmg); }, y(x, z) { if (net.alive) yank({ x, z }); }, v() { quake(); },
  l(...v) { tracer(v.slice(0, 3), v.slice(3), ARMS.rifle, [1, 0.34, 0.2], true); }
};

/* ---------- Where everything is, twenty times a second ---------- */
function newCopy(n, type, x, y, z) {
  const T = TYPES[type], f = { n, type, scale: T.scale, herd: {}, x, y, z, yaw: 0, hp: T.hp, max: T.hp, past: [], base: {}, hold: {}, mine: -9, phase: rand(0, TAU), phase0: T.flies ? n % 2 ? 1 : -1 : n * 2.4 % TAU, hurt: 0, slide: 0, dive: 0, air: 0, fuse: 0, aim: 0, ax: 0, ay: 0, az: 0, wind: 0, atk: 0, load: 0, loadFor: 1, flap: 0, grab: 0, beat: 0, tilt: 0, cool: 9, peck: 9, dodge: 0, st: 0, morph: 0, state: 'walk', wide: T.girth * T.scale };
  for (const k of MARKS) { f[k] ??= 0; f.base[k] = +f[k]; } net.foes.set(n, f); foes.push(f); return f;
}
function heardHorde(buffer) {
  if (!guest || !net.foes || mode === 'menu' || mode === 'loading') return; const b = new DataView(buffer), t = b.getUint32(1, true), late = performance.now() - t, seen = new Set(), at = o => b.getInt16(o, true) / 64; let o = 8;
  net.lag = net.lag === undefined || late < net.lag ? late : net.lag + Math.min(1, (late - net.lag) * 0.02); net.left = b.getUint16(6, true);
  for (let n = b.getUint8(o++); n > 0; n--, o += 14) {
    const id = b.getUint8(o); seen.add(id); if (id === net.id) continue; let p = net.others.get(id); if (!p) net.others.set(id, p = { id, past: [], phase: 0, scale: 1 });
    p.past.push({ t, x: at(o + 1), y: at(o + 3), z: at(o + 5), yaw: b.getUint16(o + 7, true) / 65535 * TAU, pitch: b.getInt8(o + 9) / 127 * 1.5, flags: b.getUint8(o + 10), gun: b.getUint8(o + 11) }); p.hp = b.getUint8(o + 12); const look = b.getUint8(o + 13); p.tier = look & 7; p.fx = Object.keys(FX)[(look >> 3) - 1]; if (p.past.length > 20) p.past.shift();
  }
  for (const id of net.others.keys()) if (!seen.has(id)) net.others.delete(id);
  let ack = 0; for (let n = b.getUint8(o++); n > 0; n--, o += 3) if (b.getUint8(o) === net.id) ack = b.getUint16(o + 1, true);
  const heard = q => q.seq !== undefined && (ack - q.seq & 65535) < 32768; net.hits = net.hits.filter(q => !heard(q)); const owed = new Map(); for (const q of net.hits) owed.set(q.f.n, (owed.get(q.f.n) || 0) + q.n);
  for (let n = b.getUint8(o++); n > 0; n--, o += 7) { const id = b.getUint8(o); if (id !== net.id) theyFired(id, b.getUint8(o + 1), b.getUint16(o + 2, true) / 65535 * TAU, b.getInt16(o + 4, true) / 32767 * 1.6, b.getUint8(o + 6) / 255); }
  heardCars(b, o, buffer.byteLength, t); o += 1 + b.getUint8(o) * 15;
  const kinds = W.kinds ||= Object.keys(TYPES), here = new Set();
  for (let n = b.getUint16(o, true), i = (o += 2, 0); i < n; i++) {
    const id = b.getUint16(o, true), type = kinds[b.getUint8(o + 2)], T = TYPES[type], flags = b.getUint32(o + 12, true), s = { t, x: at(o + 3), y: at(o + 5), z: at(o + 7), yaw: b.getUint8(o + 9) / 255 * TAU, flags, atk: b.getUint8(o + 16) / 255 * 0.6, wind: b.getUint8(o + 17) / 255 * 0.6, load: b.getUint8(o + 18) }, max = T.hp * b.getUint8(o + 19) / 50, hp = b.getUint16(o + 10, true) / 65535 * max; o += 20;
    if (T.roam) { s.state = STATES[b.getUint8(o)]; s.st = b.getUint8(o + 1) / 255 * 5; s.morph = b.getUint8(o + 2) / 255; s.tilt = b.getInt8(o + 3) / 100; o += 4; }
    if (flags & 16384) { s.ax = at(o); s.ay = at(o + 2); s.az = at(o + 4); s.aim = b.getUint8(o + 6) / 255 * 2; o += 7; } here.add(id);
    const dead = net.gone.get(id); if (dead) { if (!heard(dead)) continue; net.gone.delete(id); net.foes.delete(id); }        // it had more left in it than it looked
    let f = net.foes.get(id); if (!f) { f = newCopy(id, type, s.x, s.y, s.z); f.max = f.hp = max; f.word = hp; if (hypot(s.x - me.x, s.z - me.z) < 90) puff(s.x, s.y + 0.3, s.z, 10, 3); }
    if (hp < f.word - 0.5) f.hurt = Math.max(f.hurt, T.roam ? 0.3 : 0.8); f.word = hp; f.hp = Math.max(0.5, hp - (owed.get(id) || 0)); f.past.push(s); if (f.past.length > 8) f.past.shift();
  }
  for (const [id, f] of net.foes) if (!here.has(id)) { net.foes.delete(id); const i = foes.indexOf(f); if (i >= 0) foes.splice(i, 1); } for (const id of net.gone.keys()) if (!here.has(id)) net.gone.delete(id);
}
const near2 = (a, b, k) => a + (b - a) * k;
function placeFoes(dt) {
  const t = seenAt(), soft = Math.min(1, dt * 6);
  for (const f of foes) {
    const h = f.past; if (!h.length) continue; let i = h.length - 1; while (i > 0 && h[i].t > t) i--; const a = h[i], b = h[i + 1] || a, k = b === a ? 0 : clamp((t - a.t) / (b.t - a.t), 0, 1), T = TYPES[f.type], flag = n => (a.flags & n) > 0, x = f.x, y = f.y, z = f.z, big = T.roam, bird = T.flies;
    if (!(f.mine > clock)) { if (hypot(b.x - a.x, b.z - a.z) > 6) { f.x = b.x; f.y = b.y; f.z = b.z; } else { f.x = near2(a.x, b.x, k); f.y = near2(a.y, b.y, k); f.z = near2(a.z, b.z, k); } f.yaw = a.yaw + Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw)) * k; }
    const moved = Math.min(1, hypot(f.x - x, f.z - z)); f.phase += moved * (big && !soldierly(T) || T.dino ? strideOf(T) : T.kind === 'wheels' ? 2.2 : 4.2) / f.scale; if (dt > 0) { f.pace = lerp(f.pace || 0, clamp(moved / dt / (big ? (T.run || 8) * 0.55 : Math.max(3, T.speed)), 0, 1), soft); f.vx = (f.x - x) / dt; f.vz = (f.z - z) / dt; }
    f.on = f.awake = flag(1); f.slide = flag(2) ? 1 : 0; f.dive = flag(4) ? 1 : 0; f.locked = flag(32); f.snap = flag(64);
    f.duck = flag(65536); f.gunup = flag(131072); f.jets = flag(262144); f.team = flag(1048576) ? 'wild' : undefined; f.chute = flag(4194304); if (flag(8388608) && f.rider && TYPES[f.type].kit?.rider) thrown(f, TYPES[f.type]); f.rider = !flag(8388608); f.tailless = flag(16777216); f.threw = flag(33554432) ? Math.max(0.01, (f.threw || 0.7) - dt) : 0; f.flash = Math.max(0, (f.flash || 0) - dt * 14); f.boomed = Math.max(0, (f.boomed || 0) - dt * 2.5);
    if (flag(2097152) && !(clock < f.fired)) { f.fired = clock + 0.09; f.shotAt = clock; f.flash = 1; if (T.shells) f.boomed ||= f.state === 'shell' ? 1 : 0; } if (!big) f.state = flag(524288) ? 'call' : 'walk';
    const up = f.y - terrain(f.x, f.z), air = bird || T.air || T.kind === 'mole' || T.wet ? up : flag(8) ? Math.max(0.01, up) : 0;
    if (flag(16)) { f.fuse = f.fuse > 0 ? Math.max(0.01, f.fuse - dt) : T.fuse || 0.7; f.hurt = Math.sin(f.fuse * 40) > 0 ? 1 : 0; } else { f.fuse = 0; f.hurt = Math.max(0, f.hurt - dt * (big ? 3 : 4)); }
    f.atk = b.atk >= a.atk ? near2(a.atk, b.atk, k) : a.atk; f.wind = b.wind && b.wind <= a.wind ? near2(a.wind, b.wind, k) : a.wind; f.load = a.load ? 1 - near2(a.load, b.load >= a.load ? b.load : a.load, k) / 256 : 0;
    if (a.aim) { const c = b.aim ? b : a; f.aim = Math.max(0.01, near2(a.aim, c.aim, k)); f.ax = near2(a.ax, c.ax, k); f.ay = near2(a.ay, c.ay, k); f.az = near2(a.az, c.az, k); } else f.aim = 0;
    if (big) { f.state = a.state; f.st = b.state === a.state ? near2(a.st, b.st, k) : a.st; f.morph = near2(a.morph, b.morph, k); if (T.kind === 'kraken') f.arm = Math.round(a.morph * 255); else if (T.kind === 'mech') f.lame = f.morph; else if (T.kind === 'bomber') f.wheels = f.morph; f.tilt = near2(a.tilt, b.tilt, k); }
    else if (bird) { f.beat += dt * (f.dive ? 3 : 9); f.grab += ((f.dive || f.atk ? 1 : 0) - f.grab) * soft; f.tilt += (clamp((y - f.y) / (dt || 1) * 0.06, -0.4, 0.9) - f.tilt) * soft; }
    if (!bird) f.flap = f.fuse > 0 ? 2.2 : f.wind > 0 ? 2.4 : air > 0 ? 1.8 : lerp(f.flap, moved > 0.002 ? 0.35 : 0.1, soft);
    // Anything done to it here holds for as long as the news takes to go there and back. After that it's as the server says
    const H = f.hold, B = f.base, mark = (key, v, runs) => { if (H[key] > clock) { if (runs && f[key] > 0) f[key] = Math.max(0.001, f[key] - dt); } else f[key] = v; B[key] = +f[key]; };
    mark('stalled', flag(128) ? 1 : 0, true); mark('spikes', flag(256) ? 1 : 0); mark('burn', flag(512) ? 1 : 0, true); mark('slow', flag(1024) ? 1 : 0, true); mark('slowBy', 0.6); mark('turned', flag(2048) ? 1 : 0); mark('torch', flag(4096) ? 1 : 0); mark('volts', flag(8192) ? clock + 0.2 : 0); mark('split', flag(134217728) ? clock + 0.2 : 0); mark('held', flag(32768) ? 0.1 : 0, true);
    mark('air', air); for (const key of ['shove', 'sx', 'sz', 'rise', 'hopV', 'dx', 'dz']) mark(key, 0); B.x = f.x; B.y = f.y; B.z = f.z;
    if (big && net.alive && !me.driving) { const px = me.x - f.x, pz = me.z - f.z, l = hypot(px, pz) || 0.01, room = T.girth * f.scale * 0.9 + 0.4; if (T.kind === 'tank' ? (roomFor(f, T, f.scale), false) : !T.wet && l < room && Math.abs(f.air) < 1.5 && me.y - f.y < T.mid * 2 * f.scale) { me.x += px / l * (room - l); me.z += pz / l * (room - l); } }        // you can't stand inside one
  }
}
// Something here has got hold of an enemy, so for a moment it's moved from here
function claim() { for (const f of foes) if (f.base && (Math.abs(f.x - f.base.x) > 0.01 || Math.abs(f.z - f.base.z) > 0.01)) f.mine = clock + 0.2; }

/* ---------- Playing ---------- */
function stepCoop(dt) {
  stepNetCars(dt); if (me.driving && !car) me.driving = false; if (net.alive) stepMe(dt); else stepDead(dt); stepMedals(); placeFoes(dt);
  for (const b of net.blades) { const p = net.others.get(b.by); if (!p || flyBlade(b, dt, p, blocked)) b.gone = true; } net.blades = net.blades.filter(b => !b.gone);
}
function sendCoop() { const now = performance.now(); if (now - net.actAt > 48) { net.actAt = now; if (net.alive) sendActs(); else { net.hits = net.hits.filter(q => q.seq !== undefined); net.sent = []; net.shots = []; } } }
function goDown() {
  if (!net.alive) return; Object.assign(net, { alive: false, diedAt: clock, killer: 0, seat: -1 }); me.hp = 0; me.driving = false; me.vx = me.vz = 0; me.slide = 0; keys.clear(); gun.want = gun.trigger = gun.wheel = false; gun.scope = gun.reload = 0; gun.todo = []; hook = null; saber.state = 'held'; shake = 0.5; ask({ t: 'down' });
}
// Friends in the way of a shot, if that counts. Everything hits them as hard as it hits people in the other modes, not enemies
function hitFriends(S, id, o, reach = 300) {
  if (!W.coop.friendly) return; const d = facing(aimYaw(), aimPitch()), wall = Math.min(reach, rayWorld(o, d, reach)), foe = S.pierce ? null : lineUp(o, d).hits[0], P = STORE[id]; let best = null;
  for (const p of net.others.values()) { if (p.x === undefined || p.flags & 16) continue; const h = struck(o, d, bodyOf(p.x, p.y, p.z, p.yaw, p.slid || 0, 0, p.duck || 0), S.spray ? 1.8 : 1); if (h && h.t < wall && !(foe && foe.t < h.t) && (!best || h.t < best.t)) best = { ...h, p }; }
  if (best) { hitMark(false, best.part === 'head'); tellFriend(best.p.id, (P ? P.dmg * (best.part === 'head' ? P.head || 1 : 1) : 30) * (S.pellets ? S.pellets * 0.6 * faded(S, best.t, 0.35) : 1)); }
}
function blastFriends(x, y, z, S) { if (!W.coop.friendly) return; for (const p of net.others.values()) { if (p.x === undefined || p.flags & 16) continue; const l = hypot(p.x - x, p.y + 0.8 - y, p.z - z); if (l < S.reach) tellFriend(p.id, (S.hurt || 45) * 1.4 * (1 - l / S.reach)); } }
function drawBlades(L, glow) { for (const b of net.blades) { if (b.hover > 0) glow.sphere.add(trs(b.x, b.y, b.z, 0, 0, 0, SPIN.reach, 0.12, SPIN.reach), ...W.saber, 0.28); drawThrown(mul(trs(b.x, b.y, b.z, 0, 0.3, 0.2), mul(trs(0, 0, 0, b.spin || 0, 0, 0, 1.9), trs(0, 0, -0.45, 0, Math.PI / 2, 0))), b.id, L, glow); } }
