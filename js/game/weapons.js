/* Shooting, reloading, throwing, weapon tiers and picking things up */
'use strict';

/* ---------- Sniper ---------- */

// Playing against people you carry two main guns and a pistol. Otherwise it's one gun of each class
const places = () => W?.mp ? HOLDS : CLASSES, placeOf = id => W?.mp && ARMS[id] ? holdOf(me.arms, id, gun.cls) : ITEM(id).cls;
const slot = () => me.arms[gun.cls], spec = () => tuned(slot());
const full = id => ({ id, ammo: ARMS[id].mag, spare: ARMS[id].spare ?? Infinity });
function reload() {
  const A = slot(), S = spec();
  if (gun.reload > 0 || net?.calls) return;
  if (A.ammo === S.mag) { if (!gun.show && gun.bolt <= 0 && gun.draw <= 0) { gun.show = SHOW; flair(); sound.twirl(); } return; }      // nothing to load: show off
  if (!A.spare) {
    if (A.ammo) return;
    pop(`${S.name} is empty`); switchTo(places().find(c => me.arms[c] && (me.arms[c].ammo || me.arms[c].spare)));
    return;
  }
  if (gun.bolt > 0 && S.rate > 0.4) { gun.again = true; return; }        // finish working the action first
  delete gun.heat[A.id]; const n = Math.min(S.mag - A.ammo, A.spare), H = HANDLING[A.id] || {}, singles = H.how === 'shells';
  gun.reloadFor = singles ? LEAD + n * EACH + TAIL : S.reload * config.reloadPace;
  gun.reload = gun.reloadFor; gun.dry = !A.ammo; gun.had = A.ammo; gun.toLoad = n; gun.show = 0; gun.mustRelease = !!S.bolt; flair(); gun.todo = [];
  if (W.mp) { sendMe(true); ask({ t: 'reload' }); }
  const T = gun.reloadFor, at = (p, f) => gun.todo.push({ t: p * T, f }), brass = (n, ...a) => () => { for (let i = 0; i < n; i++) eject(...a); };
  if (!singles) at(LOADED, () => { const k = Math.min(S.mag - A.ammo, A.spare); A.ammo += k; A.spare -= k; });
  if (singles) {
    at(0.02, () => sound.part('move'));
    for (let i = 0; i < n; i++) gun.todo.push({ t: LEAD + (i + 0.7) * EACH, f() { A.ammo++; A.spare--; gun.toLoad--; sound.part('shell'); } });
    gun.todo.push({ t: T - TAIL * 0.72, f: () => sound.part('back') }, { t: T - TAIL * 0.7, f: () => sound.twirl() }, { t: T - TAIL * 0.2, f: () => sound.part('home') });
  } else if (H.how === 'break') { at(0.08, () => sound.part('out')); at(0.2, brass(2 - A.ammo, 'shell', [0, 0.03, 0.02], [0.3, 2.6, 2.2])); at(0.48, () => sound.part('shell')); at(0.55, () => sound.part('shell')); at(0.7, () => sound.part('slam')); at(0.74, () => sound.twirl()); }
  else if (H.how === 'wheel') { at(0.1, () => sound.part('out')); at(0.26, brass(6 - A.ammo, 'case', [-0.04, 0, 0.1], [-0.5, -0.4, 1.4])); at(0.5, () => sound.part('in')); at(0.55, () => sound.part('ratchet')); at(0.68, () => sound.part('slam')); at(0.72, () => sound.twirl()); }
  else if (H.how === 'clip') { if (!gun.dry) { at(0.12, () => sound.part('back')); at(0.18, () => { sound.part('ping'); eject('clip', [0, 0.05, -0.02], [0.35, 2.6, 0.6], 2.5); }); } at(0.44, () => sound.part('in')); at(0.57, () => { sound.part('home'); sound.part('slam'); }); at(0.7, () => sound.twirl()); }
  else if (H.how === 'front') { at(0.05, () => sound.part('move')); at(0.44, () => sound.part('in')); at(0.6, () => sound.part('slam')); at(0.68, () => sound.twirl()); }
  else {
    at(0.14, () => sound.part('out')); at(0.49, () => sound.part('in')); at(0.53, () => sound.part('slam'));
    if (gun.dry && H.how === 'bolt') { at(0.66, () => sound.part('home')); at(0.73, () => sound.part('lock')); } else if (gun.dry && H.pull) { at(0.61, () => sound.part('back')); at(0.7, () => sound.part('home')); } else if (gun.dry && H.how === 'pistol') at(0.62, () => sound.part('home'));
    at(0.76, () => H.end === 'rev' ? sound.part('ratchet') : sound.twirl());
  }
}
// How each gun is handled. how: what kind of loading. end: the flourish it finishes on. pull: where its charging handle is.
// hold: the bottom of its magazine, where your hand goes
const HANDLING = {
  bolt: { how: 'bolt', end: 'roll', hold: [-0.1, -0.03] }, enfield: { how: 'bolt', end: 'roll', hold: [-0.105, -0.03] }, tactical: { how: 'shells', end: 'roll' }, heavy: { how: 'pistol', end: 'flip', hold: [-0.155, 0.155] }, marksman: { end: 'roll', pull: [-0.045, 0.03, 0.1], hold: [-0.14, -0.05] }, rail: { end: 'roll', pull: [-0.06, 0.024, -0.02], hold: [-0.11, -0.05] },
  pump: { how: 'shells', end: 'flip' }, double: { how: 'break', end: 'flip' }, sweeper: { end: 'roll', pull: [-0.055, 0.026, -0.1], hold: [-0.195, -0.075] },
  smg: { end: 'flip', pull: [-0.03, 0.029, 0.13], hold: [-0.19, -0.075] }, garand: { how: 'clip', end: 'roll' }, rifle: { end: 'roll', pull: [-0.05, 0.03, -0.13], hold: [-0.165, -0.085] }, minigun: { end: 'rev', hold: [-0.19, 0.005] },
  sidearm: { how: 'pistol', end: 'flip', hold: [-0.155, 0.155] }, revolver: { how: 'wheel', end: 'flip' }, burst: { how: 'pistol', end: 'flip', hold: [-0.205, 0.172] },
  rocket: { how: 'front', end: 'turn' }, grenade: { end: 'flip', hold: [-0.075, -0.06], whirl: true }, foam: { end: 'turn', hold: [-0.155, -0.03] }, flame: { end: 'roll', hold: [-0.135, 0] }, stasis: { end: 'turn', hold: [-0.135, -0.06] }, laser: { end: 'roll', hold: [-0.125, -0.055] },
  arc: { end: 'roll', hold: [-0.145, -0.05] }, hole: { end: 'turn', hold: [-0.14, -0.05] }, sonic: { end: 'flip', hold: [-0.15, -0.02] }, swarm: { end: 'roll', hold: [-0.155, -0.04] }, lance: { end: 'turn', hold: [-0.105, -0.03] }, grav: { end: 'turn', hold: [-0.12, -0.04] }
};
// Throw a spent case out of the gun. at and v are in the gun's own directions: right, up, back
function eject(what, at, v, life = 1.6) {
  const m = gun.port; if (!m || scoped()) return;
  const w = (q, o = 0) => [0, 1, 2].map(i => m[i] * q[0] + m[4 + i] * q[1] + m[8 + i] * q[2] + o * m[12 + i]), p = w(at, 1), j = () => rand(0.8, 1.2), u = w([v[0] * j(), v[1] * j(), v[2] * j()]);
  bits.push({ case: what, x: p[0], y: p[1], z: p[2], vx: u[0] + me.vx, vy: u[1] + me.vy * 0.5, vz: u[2] + me.vz, r: 0, t: 0, life, spin: rand(14, 26), yaw: rand(0, TAU), color: [1, 1, 1], glow: 0 });
}
// What happens after each shot, for guns with something to work by hand
function cycle(S, A) {
  const T = gun.pace, at = (p, f) => gun.todo.push({ t: p * T, f }), H = HANDLING[A.id]; gun.dry = !A.ammo; gun.todo = [];
  if (T > 0.4) { flair(); if (gun.lastExtra && Math.random() < 0.7) gun.extra = 1; gun.lastExtra = gun.extra > 1; }
  if (H.how === 'bolt') { at(0.27, () => sound.part('lock')); at(0.45, () => { sound.part('back'); eject('rifle', [0.03, 0.03, -0.02], [1.7, 1.9, 0.5], 2.5); }); if (A.ammo) { at(0.62, () => sound.part('home')); at(0.75, () => sound.part('lock')); if (gun.extra > 1) at(0.76, () => sound.twirl()); } }
  else if (A.id === 'pump') { at(0.32, () => { sound.part('back'); eject('shell', [0.035, 0.01, -0.02], [1.9, 1.3, 0.3], 2.5); }); at(0.62, () => sound.part('home')); if (gun.extra > 1) at(0.2, () => sound.twirl()); }
  else if (A.id === 'rail') { at(0.3, () => { sound.part('back'); eject('cell', [-0.03, 0.03, -0.02], [-1.6, 1.6, 0.4], 2.5); }); at(0.5, () => sound.part('home')); }
  else if (A.id === 'revolver') at(0.6, () => sound.part('lock'));
  else if (A.id === 'grenade') at(0.4, () => sound.part('ratchet'));
  else if (A.id === 'garand') { eject('rifle', [0.03, 0.035, 0], [1.4, 1.9, 0.2], 1.4); if (!A.ammo) { sound.part('ping'); eject('clip', [0, 0.05, -0.02], [0.35, 3, 0.8], 2.5); } }
  else if (['marksman', 'sweeper', 'smg', 'rifle', 'minigun', 'sidearm', 'burst', 'heavy', 'tactical'].includes(A.id)) eject(A.id === 'sweeper' || A.id === 'tactical' ? 'shell' : A.id === 'marksman' || A.id === 'rifle' ? 'rifle' : 'case', [0.03, 0.03, 0], [1.6, 1.5, 0.4], A.id === 'minigun' || A.id === 'smg' ? 0.8 : 1.4);
}
const SHOW = 0.75, flair = () => { gun.flair = Math.random() < 0.5 ? -1 : 1; gun.extra = Math.random() < 0.35 ? 2 : 1; };
// How the weapon flies about, p from 0 to 1: [x, y, z, yaw, pitch, roll]. It always ends exactly where it started.
function swag(S, p) {
  const ease = (a, b) => { const k = clamp((p - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }, arc = Math.sin(clamp(p, 0, 1) * Math.PI), up = Math.sin(ease(0.1, 0.9) * Math.PI), way = gun.flair || 1, more = gun.extra || 1, far = -up * S.tip * 0.75;
  switch (S.cls) {
    case 'Sniper': return [-0.05 * arc, 0.17 * up, -0.06 * arc, 0.5 * arc * way, 0.28 * arc, TAU * ease(0.15, 0.85) * more * way];                                   // tossed and barrel-rolled
    case 'Shotgun': return [0.03 * arc, 0.1 * up, far, 0, TAU * ease(0.25, 0.95), 0.35 * arc * way];                                                                // flip-cocked
    case 'Automatic': return [-0.08 * arc, 0.06 * arc, -0.05 * arc, 0.45 * Math.sin(ease(0, 0.6) * Math.PI), 0.3 * arc, -0.95 * Math.sin(ease(0, 0.65) * Math.PI) + TAU * ease(0.62, 1) * way];
    case 'Pistol': return [0, 0.05 * arc, -up * 0.16, 0, TAU * 2 * more * ease(0.08, 0.92), 0.25 * arc * way];                                                     // round the trigger finger
    case 'Special': if (!S.shell) break; return [0.05 * arc, 0.24 * up, far * 0.9, TAU * ease(0.1, 0.9) * way, 0.25 * arc, 0.5 * arc];                                                     // helicoptered overhead
  }
  return [-0.09 * arc, 0.13 * arc + Math.sin(p * 18) * 0.012 * arc, far * 0.8, TAU * ease(0.1, 0.9) * way, 0.35 * arc, TAU * ease(0.05, 0.95) * more];                    // floats and gyrates
}
function switchTo(cls) {
  if (!cls || !me.arms[cls] || cls === gun.cls) return;
  gun.todo = []; gun.again = false; gun.cls = cls; gun.bolt = gun.reload = gun.scope = gun.spin = 0; gun.draw = gun.drawFor = spec().grip.draw; gun.show = 0; gun.mustRelease = false; flair(); sound.scope(); hiss(1800, 1200, 0.07, 0.3, 'bandpass');
}

// The dynamite on a postie's chest: a box across the front of him. Distance to it along a line, or Infinity
function vestHit(f, o, d) {
  if (TYPES[f.type].body !== 'walrus') return Infinity;
  const s = Math.sin(f.yaw), c = Math.cos(f.yaw), k = f.scale, x = o[0] - f.x, z = o[2] - f.z, from = [x * c - z * s, o[1] - f.y, x * s + z * c], dir = [d[0] * c - d[2] * s, d[1], d[0] * s + d[2] * c];
  if (dir[2] > -0.1) return Infinity;                    // from behind there's a walrus in the way
  let t0 = 0, t1 = Infinity;
  for (const [i, lo, hi] of [[0, -0.4, 0.4], [1, 0.68, 1.18], [2, 0.36, 0.6]]) {
    if (Math.abs(dir[i]) < 1e-6) { if (from[i] < lo * k || from[i] > hi * k) return Infinity; continue; }
    const a = (lo * k - from[i]) / dir[i], b = (hi * k - from[i]) / dir[i]; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
  }
  return t0 <= t1 && t0 > 0 ? t0 : Infinity;
}
const SET_OFF = 1e6;                                     // any bullet will do it
// Everything a line hits before the first wall, nearest first
function lineUp(o, d, wide = 1) {
  const wall = rayWorld(o, d), hits = [];
  for (const f of foes) {
    if (f.turned > 0) continue;                          // your shots go past your own side
    const boomAt = vestHit(f, o, d); if (boomAt < wall) { hits.push({ f, t: boomAt, head: false, vest: true }); continue; }
    for (const [i, s] of hitSpheres(f).entries()) {
      const x = o[0] - s[0], y = o[1] - s[1], z = o[2] - s[2], r = Math.max(s[3], 0.24) * wide;
      const b = x * d[0] + y * d[1] + z * d[2], q = b * b - (x * x + y * y + z * z - r * r);
      if (q < 0) continue;
      const t = -b - Math.sqrt(q);
      if (t > 0 && t < wall) { hits.push({ f, t, head: i === 0, part: i }); break; }
    }
  }
  return { wall, hits: hits.sort((p, q) => p.t - q.t) };
}
const stray = loose => { const a = rand(0, TAU), r = Math.random(), k = (spec().pellets ? Math.sqrt(r) : r) * loose; return facing(aimYaw() + Math.cos(a) * k, clamp(aimPitch() + Math.sin(a) * k, -1.55, 1.55)); };
function muzzleAt(o, d) {
  const off = scoped() ? 0.02 : 0.2 * (1 - gun.scope);
  return [o[0] + Math.cos(me.yaw) * off + d[0], o[1] - 0.12 + d[1], o[2] - Math.sin(me.yaw) * off + d[2]];
}

function fire() {
  if (me.climb) return;                                  // hands full
  if (lowered()) { if (gun.reload <= 0 && gun.draw <= 0) gun.asked = clock; return; }
  gun.asked = -9;
  const S = spec(), before = stats.shots;
  via = S; shoot(); via = null;
  if (stats.shots !== before) recoil(S);         // only once the shot has left
}
function shoot() {
  if (gun.reload > 0 && HANDLING[slot().id].how === 'shells' && slot().ammo && gun.draw <= 0 && !gun.wheel) { gun.reload = 0; gun.todo = []; }        // a shotgun can stop loading and fire what it's got
  if (gun.bolt > 0 || gun.reload > 0 || gun.draw > 0 || gun.wheel) return;
  const S = spec(), A = slot(), o = eyePos();
  if (!A.ammo) { sound.empty(); reload(); return; }
  if (S.spinUp && gun.spin < S.spinUp) return;
  const rising = S.cls === 'Sniper' && gun.want && gun.scope > 0.45 && !scoped(), quick = quickLeft() > 0 || rising, hip = gun.scope < 0.15;     // a hair early still counts
  const fan = fanned(S, gun.scope) && S.fan; A.ammo--; gun.bolt = gun.pace = fan ? fan.rate : S.rate; if (S.bolt) gun.mustRelease = true; stats.shots++; if (!S.spray) cycle(S, A);
  if (W.mp) { fireAt(S, A, quick, hip); return; }          // the server says who it hit
  if (guest) { net.shots.push([GUN_IDS.indexOf(A.id), aimYaw(), aimPitch(), gun.scope]); if (!S.shell && !S.wonder) hitFriends(S, A.id, o, S.spray ? S.range : 300); }
  if (S.spray) { spray(S, o); return; }
  if (S.wonder) { flash = 1; wonder(S, o); return; }
  flash = 1; shake = Math.max(shake, S.kick * 4); sound.gun(S.snd);
  if (S.shell) {
    const d = stray(0.004), m = muzzleAt(o, d);
    if (blocked(...m)) for (let i = 0; i < 3; i++) m[i] = o[i];
    shells.push({ kind: S.shell, S, x: m[0], y: m[1], z: m[2], vx: d[0] * S.speed, vy: d[1] * S.speed + (S.fall ? 2 : 0), vz: d[2] * S.speed, t: 0 });
    return;
  }
  if (S.cls === 'Sniper') { snipe(S, o, quick, hip); return; }
  // Pellets and bullets: add up what each target takes, then hurt it once
  const took = new Map(), loose = looseness(S, gun.scope, warm(gun.heat[A.id] ||= {}, A.id, S, clock));
  for (let i = 0; i < (S.pellets || 1); i++) {
    const d = stray(loose), { wall, hits } = lineUp(o, d), stop = S.pierce ? hits.length : 1;
    for (const { f, t, head, vest, part } of hits.slice(0, stop)) {
      const q = took.get(f) || { dmg: 0, head: false, d, part };
      q.dmg += S.dmg * (fan ? fan.dmg : 1) * (head ? S.head || 1.3 : 1) * faded(S, t, 0.25); q.head ||= head; if (vest) { q.dmg = SET_OFF; q.vest = true; } took.set(f, q);
    }
    const far = hits.length && !S.pierce ? hits[0].t : wall;
    shootCars(o, d, far, S.dmg);
    if (far === wall && wall < 419 && (i < 4)) puff(o[0] + d[0] * wall, o[1] + d[1] * wall, o[2] + d[2] * wall, 4, 3);
    if (i < 8) tracer(barrel(o, d), o.map((v, k) => v + d[k] * Math.min(far, 220)), S, S.fx && FX[S.fx].color);
  }
  for (const [f, q] of took) {
    blow = { cls: S.cls, head: q.head, part: q.part, vest: q.vest, last: !A.ammo && S.mag > 2 }; const dead = damage(f, q.dmg, 'shot', q.d); blow = null; hitMark(dead, q.head);
    if (dead) award(TYPES[f.type].worth + (q.vest ? 150 : q.head ? 50 : 0), q.vest ? 'Return to sender' : q.head ? 'Headshot' : `${TYPES[f.type].name} destroyed`);
  }
}

/* What a shot looks like. It hits the moment it's fired: this is a short bright streak that chases down the line it took, quick enough to have arrived
   by the time you notice. Snipers leave a wisp of vapour hanging behind it as well */
const FLIGHT = { Sniper: [560, 9, 1.25], Automatic: [330, 5, 1], Pistol: [270, 3.6, 0.9], Shotgun: [230, 2.4, 0.62] };
function tracer(a, b, S, color, foe = false) {
  if (S.beam) { trails.push({ a, b, t: 0, color: S.beam, wide: 1.5, ray: true, life: 0.3 }); return; }
  const [v, long, fat] = FLIGHT[S.cls] || FLIGHT.Automatic, l = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); if (l < 0.6) return;
  const pace = Math.max(v * (foe ? 0.6 : 1), l / 0.14); trails.push({ a, b, t: 0, l, v: pace, long, fat, red: foe, color: color || [1, 0.72, 0.36], life: (l + long) / pace }); if (S.cls === 'Sniper') trails.push({ a, b, t: 0, l, wisp: true, life: 0.7 });
}

function snipe(S, o, quick, hip) {
  // The scope makes it true; from the hip it goes roughly that way.
  const d = stray(quick || scoped() ? 0 : 0.055 * (1 - gun.scope) + 0.01);
  let { wall, hits } = lineUp(o, d, quick ? 1.25 : 1), kills = 0;
  for (const { f, head, vest, part } of hits) {
    const sliding = f.slide > 0;
    blow = { cls: 'Sniper', head, part, vest, quick, hip: hip && !quick, last: !slot().ammo }; const dead = damage(f, vest ? SET_OFF : quick ? S.quick : head ? S.head : hip ? S.hip : S.dmg, 'shot', d); blow = null;
    hitMark(dead);
    if (!dead) continue;
    kills++;
    const worth = TYPES[f.type].worth;
    if (vest) { if (quick) { stats.quick++; sound.quick(); } award(worth + 150 + (quick ? 150 : 0), quick ? 'Quickscope, return to sender' : 'Return to sender', 'gold'); }
    else if (quick) { stats.quick++; sound.quick(); award(worth + 150 + (head ? 50 : 0), head ? 'Quickscope headshot' : 'Quickscope', 'gold'); }
    else if (hip) award(worth + 200, 'No-scope', 'gold');
    else award(worth + (head ? 75 : 0) + (sliding ? 50 : 0), head ? 'Headshot' : `${TYPES[f.type].name} destroyed`);
  }
  if (kills > 1) { medal('collateral'); pop(`${kills} in one shot +${earn(kills * 100)}`, 'gold'); }
  shootCars(o, d, wall, quick ? 400 : S.dmg);
  const end = o.map((v, k) => v + d[k] * wall);
  if (wall < 419) puff(...end, 14, 4);
  tracer(barrel(o, d), end, S, S.fx && FX[S.fx].color);
}

// The end of the barrel, where it looks to be. Only for drawing from: what's really fired starts nearer your eye
function barrel(o, d) { return gun.out && !scoped() ? spotOn(gun.out, 0, 0.012, -spec().tip) : muzzleAt(o, d); }
// The laser drill's beam, from one tick to the next. Your own follows your aim in between, and is only ever drawn once
function lase(a, b, far, own) {
  if (own) trails = trails.filter(t => !t.own); trails.push({ a, b, t: 0, laser: true, own, far, life: own ? 0.09 : 0.075 });
  const range = own && !W.mp ? ARMS.laser.range : STORE.laser.range; if (far < range - 0.5) puff(...b, 3, 4, [1, 0.35, 0.12], 1, 0.035);
}
// Flames, stasis and lasers: held down, many small ticks
function spray(S, o) {
  const d = facing(aimYaw(), aimPitch()), m = barrel(o, d);
  if (S.spray === 'flame') sound.flame('mine', 0.85); else if (clock - gun.hiss > 0.11) { gun.hiss = clock; if (S.spray === 'stasis') hiss(6500, 4200, 0.18, 0.2, 'bandpass'); else { tone('sawtooth', 210, 190, 0.14, 0.1); tone('sine', 1320, 1280, 0.13, 0.035); } }
  if (S.spray === 'laser') {
    const { wall, hits } = lineUp(o, d, 1.15), hit = hits[0], far = Math.min(hit ? hit.t : wall, S.range), end = o.map((v, k) => v + d[k] * far);
    lase(m, end, far, true);
    shootSpikes(o, d, far, S.dmg);
    if (hit && hit.t < S.range) { blow = { cls: S.cls, head: hit.head, part: hit.part }; const dead = damage(hit.f, hit.vest ? SET_OFF : S.dmg * (hit.head ? 1.5 : 1), 'shot', d); blow = null; hitMark(dead, hit.head); if (dead) award(TYPES[hit.f.type].worth + 25, 'Melted'); }
    return;
  }
  const stasis = S.spray === 'stasis'; shootSpikes(o, d, S.range, S.dmg);
  for (let i = 0; i < 8 && bits.length < 600; i++) {
    const q = stray(stasis ? 0.07 : 0.13), v = S.range * rand(1.8, 2.4);
    bits.push({ x: m[0], y: m[1], z: m[2], vx: q[0] * v + me.vx, vy: q[1] * v + 1.5, vz: q[2] * v + me.vz, r: stasis ? 0.045 : rand(0.05, 0.17), t: 0, life: rand(0.3, 0.5), color: stasis ? [0.65, 0.9, 1] : [1, rand(0.3, 0.75), 0.08], glow: stasis ? 0.6 : 1 });
  }
  for (const f of [...foes]) {
    const T = TYPES[f.type];
    if (!hitSpheres(f).some(q => {
      const v = [q[0] - o[0], q[1] - o[1], q[2] - o[2]], l = hypot(...v) || 0.01, a = (v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / l;
      return l < S.range + q[3] && a > Math.cos((stasis ? 0.1 : 0.17) + Math.atan(q[3] / l)) && rayWorld(o, v.map(k => k / l), l) > l - q[3] - 0.5;
    })) continue;
    if (stasis) { if (!(f.stalled > 0) && (f.clog = (f.clog || 0) + (T.roam ? 0.011 : T.boss ? 0.018 : T.body === 'bear' ? 0.05 : 0.1)) >= 1) stall(f, T.boss ? 1.8 : 4); }
    else f.burn = 3;
    const dead = damage(f, S.dmg, 'blast', d); hitMark(dead); if (dead) award(T.worth + 25, stasis ? 'Shattered' : 'Roasted');
  }
}
// A crackling line of light from a to b
function zap(a, b, color, wide = 1.6, life = 0) {        // give it a life and it hangs in the air flickering, with side branches
  if (guest) showZap(a, b, color, wide, life);
  const l = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = clamp(Math.ceil(l / 2), 2, 9); let from = a;
  for (let i = 1; i <= n; i++) { const k = i / n, w = i < n ? 0.5 : 0, to = a.map((v, j) => lerp(v, b[j], k) + rand(-w, w)); trails.push({ a: from, b: to, t: 0, color, wide, core: true, life }); if (life && i < n && Math.random() < 0.55) { const mid = to.map((v, j) => v + (b[j] - a[j]) / n * 0.7 + rand(-1.3, 1.3)), tip = mid.map(v => v + rand(-0.9, 0.9)); trails.push({ a: to, b: mid, t: 0, color, wide: wide * 0.55, core: true, life }, { a: mid, b: tip, t: 0, color, wide: wide * 0.35, core: true, life }); } from = to; }
}
const heart = f => [f.x, f.y + TYPES[f.type].mid * f.scale, f.z];
function wonder(S, o) {
  const d = facing(aimYaw(), aimPitch()), m = muzzleAt(o, d); if (blocked(...m)) for (let i = 0; i < 3; i++) m[i] = o[i];
  if (S.wonder === 'arc') {
    hiss(9000, 1200, 0.3, 0.8, 'bandpass'); tone('sawtooth', 1400, 90, 0.28, 0.25); shake = Math.max(shake, 0.25);
    const near = (from, reach, test) => { let best = null, most = reach; for (const f of foes) { if (done.has(f) || f.turned > 0 || (TYPES[f.type].roam && f.air < -1.2)) continue; const h = heart(f), l = hypot(h[0] - from[0], h[1] - from[1], h[2] - from[2]) - TYPES[f.type].girth * f.scale; if (l < most && test(h, l)) { most = l; best = f; } } return best; };
    const done = new Set(), ahead = near(o, 55, h => { const v = h.map((k, i) => k - o[i]), l = hypot(...v) || 1; return (v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / l > 0.965 && rayWorld(o, v.map(k => k / l), l) > l - 1; });
    // Wherever it lands, the storm carries on: see stepFields
    const storm = (x, y, z) => { const mine = fields.filter(q => q.kind === 'storm' && !q.ghost); if (mine.length > 3) mine[0].t = mine[0].life; fields.push({ kind: 'storm', S, x, y: Math.max(y, terrain(x, z) + 1.1), z, t: 0, life: 6, tick: 0.3, spark: 0 }); };
    if (!ahead) { const e = o.map((k, i) => k + d[i] * Math.max(0, Math.min(45, rayWorld(o, d)) - 0.4)); zap(m, e, S.glow, 2, 0.12); storm(...e); return; }
    let from = m, f = ahead, kills = 0;
    for (let i = 0; f && i < 12; i++) {
      done.add(f); const h = heart(f), l = hypot(h[0] - from[0], h[2] - from[2]) || 1; zap(from, h, S.glow, i ? 2 : 3, 0.14); puff(...h, 8, 5, S.glow, 1, 0.07); if (!i) storm(...h);
      const T = TYPES[f.type], dead = damage(f, S.dmg * 0.94 ** i, 'blast', [(h[0] - from[0]) / l, 0, (h[2] - from[2]) / l]); hitMark(dead);
      if (dead) { kills++; award(T.worth + 40, 'Electrified'); } else if (!T.roam && !T.boss) { f.held = 0.7; f.aim = f.fuse = f.dive = 0; f.locked = false; }
      from = h; f = near(h, 11, () => true);
    }
    if (kills > 2) { pop(`${kills} chained +${earn(kills * 75)}`, 'gold'); }
  } else if (S.wonder === 'sonic') {
    sound.pulse(); shake = 0.9; fields.push({ kind: 'pulse', S, x: m[0], y: m[1], z: m[2], d, t: 0, life: 0.55, range: S.range });
    if (!me.driving) { me.vx -= d[0] * 5; me.vz -= d[2] * 5; }
    let kills = 0;
    for (const f of [...foes]) {
      const T = TYPES[f.type], h = heart(f), v = h.map((k, i) => k - o[i]), l = hypot(...v) || 0.1;
      if (f.hp <= 0 || f.turned > 0 || l - T.girth * f.scale > S.range || (l > 2.5 && (v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / l < 0.72)) continue;
      const n = hypot(v[0], v[2]) || 1, fade = 1 - Math.min(1, l / S.range) * 0.5;
      if (f.primed > clock) { if (shatterAt(f, S, 3 * fade)) kills++; continue; }
      f.primed = clock + 7; const dead = damage(f, S.dmg * fade, 'sonic', [v[0] / n, 0, v[2] / n]); hitMark(dead);
      if (dead) { kills++; award(T.worth + 40, 'Shaken apart'); } else if (!T.roam) { f.shove = T.boss ? 14 : 24; f.sx = v[0] / n; f.sz = v[2] / n; f.fuse = f.aim = 0; f.locked = false; }
    }
    if (kills > 2) { pop(`${kills} shattered +${earn(kills * 75)}`, 'gold'); }
    for (const b of balls) if (hypot(b.x - o[0], b.z - o[2]) < S.range) b.gone = true;
  } else if (S.wonder === 'swarm') {
    sound.gun(S.snd); sound.drone(1);
    // Something big in the sights gets all five. Otherwise each finds its own
    let prey = null, most = 0.985; for (const f of foes) { const T = TYPES[f.type]; if (!(T.boss || T.roam) || f.hp <= 0 || f.turned > 0 || (T.roam && f.air < -1.2)) continue; const h = heart(f), v = h.map((k, i) => k - o[i]), l = hypot(...v) || 1, a = (v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / l + Math.min(0.1, T.girth * f.scale / l * 0.1); if (l < 90 && a > most) { most = a; prey = f; } }
    for (let i = 0; i < 5; i++) { const q = facing(aimYaw() + (i - 2) * 0.22, clamp(aimPitch() + 0.18, -1.4, 1.4)); shells.push({ kind: 'drone', S, x: m[0], y: m[1], z: m[2], vx: q[0] * S.speed, vy: q[1] * S.speed, vz: q[2] * S.speed, t: 0, n: i, left: 3, prey, all: !!prey }); }
  } else if (S.wonder === 'grav') {
    let l = Math.max(0, Math.min(45, rayWorld(o, d)) - 0.3);
    for (const f of foes) { if (f.hp <= 0 || f.turned > 0) continue; const h = heart(f), v = h.map((k, i) => k - o[i]), a = v[0] * d[0] + v[1] * d[1] + v[2] * d[2]; if (a > 1 && a < l && hypot(v[0] - d[0] * a, v[1] - d[1] * a, v[2] - d[2] * a) < 2 + TYPES[f.type].girth * f.scale) l = a; }        // stops by the first one it passes near
    const e = o.map((k, i) => k + d[i] * l), y = Math.max(terrain(e[0], e[2]), floorAt(e[0], e[2], e[1] + 0.5));
    shake = Math.max(shake, 0.4); fields.push({ kind: 'grav', S, x: e[0], y, z: e[2], t: 0, life: S.life, far: S.reach, list: new Map(), cars: new Map() }); sound.lift(1);
  } else if (S.wonder === 'beam') {
    tone('sine', 300, 1500, 0.8, 0.25); const l = Math.min(120, rayWorld(o, d));
    fields.push({ kind: 'beam', S, x: o[0] + d[0] * l, z: o[2] + d[2] * l, t: -0.5, life: S.life, tick: 0 });
  } else { sound.gun(S.snd); shells.push({ kind: S.shell, S, x: m[0], y: m[1], z: m[2], vx: d[0] * S.speed, vy: d[1] * S.speed + 2, vz: d[2] * S.speed, t: 0 }); }
}
// Something that was primed coming apart, which sets off any others near it. True if that killed it
function shatterAt(f, S, k) {
  const T = TYPES[f.type], h = heart(f); f.primed = 0; puff(...h, 26, 9, S.glow, 0.9, 0.09); shock(f.x, f.z, 6, S.glow, 24); sound.sunder();
  fields.push({ kind: 'shatter', S, x: h[0], y: h[1], z: h[2], t: 0, life: 0.13, told: true });
  const dead = damage(f, S.dmg * k, 'sonic', [0, 0, 0]); hitMark(dead); if (dead) award(T.worth + 60, 'Shattered'); return dead;
}
// How far up the Downfall has something, from 0 to 1: a quick start, a moment hanging there, then straight down
const lifted = (t, from) => t > 1.8 ? Math.max(0, 1 - ((t - 1.8) / 0.14) ** 2) : 1 - (1 - clamp((t - from) / 1.35, 0, 1)) ** 2.4;
// How far a spot is from the line between two others, across the ground
const offLine = (x, z, a, b) => { const u = b.x - a.x, w = b.z - a.z, k = clamp(((x - a.x) * u + (z - a.z) * w) / (u * u + w * w || 1), 0, 1); return [hypot(x - a.x - u * k, z - a.z - w * k), k]; };
const JOIN = 18;           // how far apart two nodes can be and still join up
// Black holes, pulses, stopped time and beams from orbit
function stepFields(dt) {
  for (const q of fields) {
    q.t += dt;
    if (q.kind === 'storm') {                            // keeps on striking whoever's nearest
      if (Math.random() < dt * 9) { const a = rand(0, TAU), l = rand(1, 3); trails.push({ a: [q.x, q.y, q.z], b: [q.x + Math.cos(a) * l, q.y + rand(-1, 1.6), q.z + Math.sin(a) * l], t: 0, color: q.S.glow, wide: 1, core: true, life: 0.08 }); }
      if ((q.spark -= dt) <= 0) {                        // joins up with every newer node of the same person's in reach
        q.spark = 0.12; for (const p of fields) {
          if (p === q || p.kind !== 'storm' || p.by !== q.by || p.t > q.t || (p.t === q.t && fields.indexOf(p) < fields.indexOf(q)) || p.t >= p.life || q.t >= q.life || hypot(p.x - q.x, p.y - q.y, p.z - q.z) > JOIN) continue;
          let from = [q.x, q.y, q.z]; for (let i = 1; i <= 5; i++) { const w = i < 5 ? 0.28 : 0, to = [lerp(q.x, p.x, i / 5) + rand(-w, w), lerp(q.y, p.y, i / 5) + rand(-w, w), lerp(q.z, p.z, i / 5) + rand(-w, w)]; trails.push({ a: from, b: to, t: 0, color: q.S.glow, wide: 1.7, core: true, life: 0.13 }); from = to; }
          if (q.ghost) continue;
          for (const f of [...foes]) {
            const T = TYPES[f.type]; if (f.hp <= 0 || f.turned > 0 || clock < f.fenced || (T.roam && f.air < -1.2)) continue; const [l, k] = offLine(f.x, f.z, q, p), h = heart(f); if (l > 0.7 + T.girth * f.scale || Math.abs(h[1] - lerp(q.y, p.y, k)) > 1.6 + T.mid * f.scale) continue;
            f.fenced = clock + 0.35; puff(...h, 6, 4, q.S.glow, 1, 0.06); const dead = damage(f, q.S.dmg * 0.5, 'blast', [0, 0, 0]); hitMark(dead); if (dead) award(T.worth + 40, 'Electrified'); else if (!T.roam && !T.boss) { f.held = 0.4; f.aim = f.fuse = 0; f.locked = false; }
          }
        }
      }
      if (q.ghost || (q.tick -= dt) > 0) continue; q.tick = 0.42; let best = null, most = 10;
      for (const f of foes) { const T = TYPES[f.type]; if (f.turned > 0 || (T.roam && f.air < -1.2)) continue; const h = heart(f), l = hypot(h[0] - q.x, h[1] - q.y, h[2] - q.z) - T.girth * f.scale + (q.last === f ? 5 : 0); if (l < most) { most = l; best = f; } }
      if (!best) continue; q.last = best; const h = heart(best), T = TYPES[best.type], l = hypot(h[0] - q.x, h[2] - q.z) || 1; zap([q.x, q.y, q.z], h, q.S.glow, 1.8, 0.1); hiss(7000, 1500, 0.1, 0.3, 'bandpass');
      const dead = damage(best, q.S.dmg * 0.4, 'blast', [(h[0] - q.x) / l, 0, (h[2] - q.z) / l]); hitMark(dead); if (dead) award(T.worth + 40, 'Electrified'); else if (!T.roam && !T.boss) { best.held = 0.35; best.aim = best.fuse = 0; best.locked = false; }
    } else if (q.kind === 'shatter') {                   // a beat later, on to the next
      if (q.t >= q.life) for (const f of [...foes]) if (f.primed > clock && f.hp > 0 && hypot(f.x - q.x, f.z - q.z) < 9) { const h = heart(f); trails.push({ a: [q.x, q.y, q.z], b: h, t: 0, color: q.S.glow, wide: 1.4, core: true, life: 0.12 }); shatterAt(f, q.S, 2); }
    } else if (q.kind === 'scorch') {
      if (Math.random() < dt * 14) puff(q.x + rand(-1.6, 1.6), q.y + 0.15, q.z + rand(-1.6, 1.6), 1, 2.4, [1, rand(0.25, 0.5), 0.1], 1, 0.09);
      if (q.ghost || (q.tick -= dt) > 0) continue; q.tick = 0.3;
      for (const f of [...foes]) { const T = TYPES[f.type]; if (f.hp <= 0 || f.turned > 0 || f.air > 1 || f.air < -1.2 || Math.abs(f.y - q.y) > 2 || hypot(f.x - q.x, f.z - q.z) > 2.4 + T.girth * f.scale || clock < f.singed) continue; f.singed = clock + 0.28; f.burn = 2; const dead = damage(f, q.S.dmg * 0.5, 'blast', [0, 0, 0]); hitMark(dead); if (dead) award(T.worth + 40, 'Burnt out'); }
    } else if (q.kind === 'grav') {                      // up they go, and then down
      const near = clamp(1.2 - hypot(q.x - me.x, q.z - me.z) / 70, 0, 1), over = q.t >= q.life; shake = Math.max(shake, near * 0.12 * Math.min(1, q.t));
      for (const c of cars) {                            // whoever fired it, everyone sees the cars go up
        const mine = c === car && me.driving, l = hypot(c.x - q.x, c.z - q.z); if (mine || c.by || c.wreck || l > q.far + 0.5 || Math.abs(c.y - q.y) > 8) continue; const h = lifted(q.t, 0) * (3.2 + (c.x * 7 % 1 + 1) * 0.6);
        if (guest) { c.y += h; if (over && !q.ghost) hurtCar(c, 420, q.x, q.z); continue; }
        if (!q.cars.has(c)) q.cars.set(c, c.y); c.y = q.cars.get(c) + h; c.vy = 0; c.ground = false; if (over) { c.vy = -14; hurtCar(c, 420, q.x, q.z, rand(0.4, 0.9)); }
      }
      if (over) { sound.slam(near); shake = Math.max(shake, near * 1.1); shock(q.x, q.z, q.far + 7, q.S.glow, 34); puff(q.x, q.y + 0.3, q.z, 60, 13, W.dust, 0, 0.24); puff(q.x, q.y + 0.3, q.z, 30, 9, q.S.glow, 1, 0.09); fields.push({ kind: 'crack', S: q.S, x: q.x, y: q.y, z: q.z, far: q.far, t: 0, life: 6, told: true, turn: rand(0, TAU) }); }
      if (q.ghost) continue;
      if (!over) {
        for (const f of foes) {
          const T = TYPES[f.type]; if (f.hp <= 0 || f.turned > 0 || T.still || (T.roam && f.air < -1.2)) continue; let u = q.list.get(f);
          if (!u) { if (q.t > 1.5 || hypot(f.x - q.x, f.z - q.z) > q.far + T.girth * f.scale * 0.5 || Math.abs(f.y - q.y) > (T.air ? 14 : 8)) continue; q.list.set(f, u = { at: q.t, y: f.y, now: 0, most: rand(4, 6.2) / Math.max(1, f.scale * 0.7) }); f.fuse = 0; if (!T.roam) f.stalled = 0; }
          if (T.roam) { f.stalled = Math.max(f.stalled || 0, 0.15); continue; }       // far too heavy to go up, but it's going nowhere
          const h = lifted(q.t, u.at) * u.most; if (h < u.now || !blocked(f.x, u.y + h + T.mid * 2 * f.scale, f.z)) u.now = h;        // as far as the ceiling, indoors
          f.held = 0.12; f.shove = 0; f.aim = f.fuse = f.slide = f.dive = 0; f.locked = false; f.y = u.y + u.now + Math.sin(clock * 3 + f.phase0) * 0.12 * Math.min(1, u.now); f.yaw += dt * 1.1 * (f.phase0 % 1 > 0.5 ? 1 : -1); f.phase += dt * 11; f.flap = 1.8;
        }
        for (const b of balls) if (hypot(b.x - q.x, b.y - q.y, b.z - q.z) < q.far) b.gone = true;       // nothing thrown gets through it
        continue;
      }
      let kills = 0; const all = [...foes]; via = q.S.fx ? q.S : null;
      for (const f of all) {
        const T = TYPES[f.type], u = q.list.get(f), dx = f.x - q.x, dz = f.z - q.z, l = hypot(dx, dz) || 1; if (f.hp <= 0 || f.turned > 0 || !foes.includes(f)) continue;
        if (u) { if (!T.roam) { f.y = u.y; f.held = 0.02; } f.stalled = 0; puff(f.x, f.y + 0.2, f.z, 16, 6, W.dust, 0, 0.13); }
        else if (T.still || T.air || T.roam && f.air < -1.2 || l > q.far + 7 || Math.abs(f.y - q.y) > 4) continue;       // only caught by the wave going out
        const dead = damage(f, u ? q.S.dmg + (T.roam || T.boss ? f.max * 0.06 : 0) : q.S.dmg * 0.35, 'blast', [dx / l, 0, dz / l]); hitMark(dead); if (dead) { kills++; award(T.worth + 50, 'Brought down'); } else if (!T.roam) { f.shove = u ? 6 : 16; f.sx = dx / l; f.sz = dz / l; }
      }
      via = null; if (kills > 2) pop(`${kills} brought down +${earn(kills * 75)}`, 'gold');
    } else if (q.kind === 'hole') {
      // Two of somebody's near each other become one bigger one
      if (!q.C && q.t < q.life) for (const p of fields) if (p !== q && p.kind === 'hole' && !p.C && p.by === q.by && p.t < q.t && p.t < p.life && hypot(p.x - q.x, p.y - q.y, p.z - q.z) < 15) { q.x = (q.x + p.x) / 2; q.y = Math.max(q.y, p.y); q.z = (q.z + p.z) / 2; q.base = Math.min(2, (q.base || 1) + 0.5); q.size = q.base; q.far = 24; q.ate = (q.ate || 0) + (p.ate || 0) + 4; q.t = Math.min(q.t, 0.6); p.t = 99; p.merged = true; shock(q.x, q.z, 12, [0.6, 0.25, 1], 20); tone('sine', 160, 26, 1.1, 0.6); shake = Math.max(shake, 0.6); break; }
      if (q.merged) continue;
      if (Math.random() < 0.5) { const a = rand(0, TAU), l = rand(4, 9); bits.push({ x: q.x + Math.cos(a) * l, y: q.y + rand(-1, 2), z: q.z + Math.sin(a) * l, vx: -Math.cos(a) * l * 2.2, vy: 2.5, vz: -Math.sin(a) * l * 2.2, r: 0.1, t: 0, life: 0.45, color: [0.7, 0.35, 1], glow: 1 }); }
      if (Math.floor(q.t * 5) !== Math.floor((q.t - dt) * 5)) tone('sine', 70, 45, 0.25, q.C ? 0.2 : 0.4);
      for (const f of q.ghost ? [] : [...foes]) {          // ghost: it's a friend's, and only for show
        const T = TYPES[f.type], h = heart(f), x = q.x - h[0], y = q.y - h[1], z = q.z - h[2], l = hypot(x, z) || 0.1;
        const far = q.far || 17; if (T.roam || l > far || f.turned > 0) continue;
        const v = Math.min(l, (T.boss ? 3 : 7 + (far - l) * 0.9) * dt); f.x += (x / l * v) - (T.boss ? 0 : z / l * v * 0.8); f.z += (z / l * v) + (T.boss ? 0 : x / l * v * 0.8);
        // Past the edge there's no coming back, and it grows on what it eats
        if (!q.C && l < 1.7 * (q.base || 1) && Math.abs(y) < 3.2 && q.t > 0.35 && !(clock < f.gulp)) { f.gulp = clock + 0.3; via = q.S.fx ? q.S : null; const dead = damage(f, T.boss ? q.S.dmg * 0.35 : q.S.dmg * 2.5, 'blast', [0, 0, 0]); via = null; hitMark(dead); if (dead) { q.ate = (q.ate || 0) + 1; q.size = (q.base || 1) + Math.min(0.7, q.ate * 0.05); award(T.worth + 40, 'Swallowed'); tone('sine', 200, 40, 0.18, 0.3); continue; } }
        if (T.boss) continue;
        f.held = 0.12; f.aim = f.fuse = f.slide = f.dive = 0; f.locked = false; f.yaw += dt * 9; f.phase += dt * 20; f.flap = 2.2;
        f.y = Math.max(terrain(f.x, f.z), f.y + clamp(y + Math.sin(clock * 5 + f.phase0) * 0.8, -4, 4) * dt * (l < 7 ? 2.5 : 0));
      }
      if (q.dot && !q.ghost && (q.tick = (q.tick || 0) - dt) <= 0) { q.tick = 0.25; for (const f of [...foes]) if (hypot(f.x - q.x, f.z - q.z) < q.far * 0.7) strike(f, q.dot, FORCE.star, q.x, q.z); }
      if (q.t > q.life && q.fling && !q.ghost) for (const f of foes) { const a = f.x - q.x, b = f.z - q.z, l = hypot(a, b) || 1; if (l > q.S.reach + 3 || TYPES[f.type].roam || f.turned > 0) continue; const w = l > 0.6 ? Math.atan2(b, a) : rand(0, TAU); f.held = 0; f.sx = Math.cos(w); f.sz = Math.sin(w); if (TYPES[f.type].body === 'owl' || TYPES[f.type].boss) f.shove = q.fling; else Object.assign(f, { air: Math.max(0.1, f.y - terrain(f.x, f.z)), rise: 6.5, dx: f.sx, dz: f.sz, hopV: q.fling }); }        // up, out and away
      if (q.t > q.life) { if (q.C) { burst(q.x, q.y, q.z, q.C, q.dot ? 6.5 : 3.5, q.dot ? 0.65 : 0.45); shock(q.x, q.z, q.dot ? 9 : 6, q.C, 18); tone('sine', 150, 32, 0.8, 0.45); } blast(q.x, q.y, q.z, q.ate ? Object.assign(Object.create(q.S), { dmg: q.S.dmg * (1 + Math.min(1.5, q.ate * 0.1)), reach: q.S.reach + Math.min(5, q.ate * 0.35) }) : q.S); puff(q.x, q.y, q.z, q.C ? 24 : 60, q.C ? 9 : 14, [0.7, 0.35, 1], 1, q.C ? 0.11 : 0.16); shake = q.C ? Math.max(shake, clamp(0.35 - hypot(me.x - q.x, me.z - q.z) / 80, 0, 0.3)) : 1; }
    } else if (q.kind === 'beam') {
      const o = eyePos(), d = facing(aimYaw(), aimPitch()), l = Math.min(120, rayWorld(o, d)), x = o[0] + d[0] * l - q.x, z = o[2] + d[2] * l - q.z, n = hypot(x, z), v = Math.min(n, 34 * dt); q.wide = 1 + 0.8 * clamp(q.t / q.life, 0, 1);
      if (n > 0.01 && !q.ghost) { q.x += x / n * v; q.z += z / n * v; }
      if (q.t < 0) continue;
      if (!q.mark || hypot(q.x - q.mark[0], q.z - q.mark[1]) > 2.6) { q.mark = [q.x, q.z]; fields.push({ kind: 'scorch', S: q.S, x: q.x, y: floorAt(q.x, q.z, 99), z: q.z, t: 0, life: 4, tick: 0, ghost: q.ghost, told: true, turn: rand(0, TAU) }); }
      if (q.t >= q.life) { const y = terrain(q.x, q.z) + 0.5; shock(q.x, q.z, 11, q.S.glow, 26); blast(q.x, y, q.z, Object.assign(Object.create(q.S), { dmg: q.S.dmg * 13, reach: 9 })); continue; }       // and goes out with a bang
      const y = terrain(q.x, q.z); puff(q.x + rand(-2, 2), y + 0.2, q.z + rand(-2, 2), 2, 9, [1, rand(0.4, 0.8), 0.2], 1, 0.12); shake = Math.max(shake, clamp(0.5 - hypot(me.x - q.x, me.z - q.z) / 60, 0, 0.35));
      if ((q.tick -= dt) > 0) continue;
      q.tick = 0.1; tone('sawtooth', 95, 80, 0.13, 0.22); hiss(1600, 700, 0.12, 0.25);
      for (const f of q.ghost ? [] : [...foes]) {
        const T = TYPES[f.type], a = f.x - q.x, b = f.z - q.z, k = hypot(a, b) || 1;
        if (k > q.S.reach * q.wide + T.girth * f.scale || (T.roam && f.air < -1.2)) continue;
        f.burn = 2; via = q.S; const dead = damage(f, q.S.dmg, 'blast', [a / k, 0, b / k]); via = null; hitMark(dead); if (dead) award(T.worth + 40, 'Vaporised');
      }
    }
  }
  fields = fields.filter(q => q.t < q.life);
}
function stall(f, time) { if (f.turned > 0) return; f.clog = 0; f.stalled = time; f.burn = 0; f.fuse = 0; hiss(7000, 2500, 0.25, 0.4, 'bandpass'); puff(f.x, f.y + 0.7, f.z, 14, 3, [0.7, 0.92, 1], 0.4, 0.07); }

function blast(x, y, z, S) {
  const foam = S.shell === 'foam', was = via; via = S.fx ? S : null;
  puff(x, y, z, foam ? 80 : 45, 10, foam ? [0.95, 0.97, 1] : W.dust, 0, foam ? 0.2 : 0.14); if (!foam) puff(x, y, z, 45, 9, [1, 0.55, 0.15], 1, 0.16);
  const d = hypot(me.x - x, me.y + 0.8 - y, me.z - z); if (foam) { sound.crash(1); sound.flump(1); tone('sine', 90, 30, 0.6, 0.8); } else sound.boom(clamp(1.05 - d / 75, 0.12, 1)); shake = Math.max(shake, clamp(1.3 - d / 30, 0, 1));
  if (d < S.reach * 0.75 && !S.safe) hurtMe(Math.round((foam ? 12 : S.hurt || 45) * (1 - d / S.reach)), x, z);
  if (S.ghost) { via = was; return; } if (guest) blastFriends(x, y, z, S);
  for (const q of spells) if (q.kind === 'spikes') for (const c of q.list) if (hypot(c.x - x, c.y + 0.8 - y, c.z - z) < S.reach) crack(c, S.dmg);
  if (!foam && !S.gentle) for (const c of [...cars]) { const l = hypot(c.x - x, c.y + 0.5 - y, c.z - z) - 1; if (l < S.reach && !(c === car && me.driving)) hurtCar(c, Math.min(S.dmg, 420) * (1 - Math.max(0, l) / S.reach * 0.7), x, z, rand(0.25, 0.7)); }
  let kills = 0;
  for (const f of [...foes]) {
    const T = TYPES[f.type], dx = f.x - x, dy = f.y + T.mid * f.scale - y, dz = f.z - z, l = Math.max(0.01, hypot(dx, dy, dz) - T.girth * f.scale);
    if (f.hp <= 0 || l > S.reach || (T.roam && f.air < -1.2)) continue;
    if (S.clog) stall(f, T.boss ? 1.5 : S.clog);
    const n = hypot(dx, dz) || 1, dead = damage(f, S.dmg * (1 - l / S.reach * 0.6) * (S.clog ? 0.5 : 1), 'blast', [dx / n, 0, dz / n]); hitMark(dead);
    if (dead) { kills++; award(T.worth + 50, foam ? 'Foamed' : S.label || 'Blown up'); }
  }
  via = was;
  if (kills > 2) { medal('chainre'); pop(`${kills} at once +${earn(kills * 75)}`, 'gold'); }
}
function stepShells(dt) {
  if (W.mp) { if (fighting() && net.blades) stepNetShells(dt); return; }
  for (const b of shells) {
    b.t += dt; b.vy -= b.S.fall * dt;
    if (b.kind === 'drone') {                            // each hunts its own, unless they were all sent after one
      if (b.prey && (b.prey.hp <= 0 || !foes.includes(b.prey))) { b.prey = null; b.all = false; }
      if (!b.prey) { let most = 60; b.prey = null; const taken = new Set(shells.map(g => g.prey)); for (const f of foes) { const l = hypot(f.x - b.x, f.z - b.z) + (taken.has(f) ? 25 : 0); if (l < most && !(f.turned > 0) && !(TYPES[f.type].roam && f.air < -1.2)) { most = l; b.prey = f; } } }
      const h = b.prey ? heart(b.prey) : [b.x + b.vx, Math.max(terrain(b.x, b.z) + 3, b.y), b.z + b.vz], v = [h[0] - b.x, h[1] - b.y, h[2] - b.z], l = hypot(...v) || 1, k = 1 - Math.exp(-(b.t < 0.25 ? 1 : 6) * dt);
      b.vx += (v[0] / l * b.S.speed - b.vx) * k; b.vy += (v[1] / l * b.S.speed + (l > 8 ? 2 : 0) + Math.sin(b.t * 9 + b.n * 2) * 2 - b.vy) * k; b.vz += (v[2] / l * b.S.speed - b.vz) * k;
      if (blocked(b.x + b.vx * 0.12, b.y + b.vy * 0.12, b.z + b.vz * 0.12) && l > 2) b.vy = 9;
      if ((b.trail = (b.trail || 0) - dt) <= 0) { b.trail = 0.03; const p = [b.x, b.y, b.z]; if (b.was) trails.push({ a: b.was, b: p, t: 0, color: b.S.glow, wide: 0.7, life: 0.16 }); b.was = p; } if (Math.random() < dt * 1.2) sound.drone(clamp(14 / (hypot(b.x - me.x, b.z - me.z) + 4), 0.05, 0.8));
    }
    const px = b.x, py = b.y, pz = b.z;
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    if (b.kind === 'rocket' && Math.random() < 0.6) { puff(b.x, b.y, b.z, 1, 0.8, [0.6, 0.62, 0.68], 0.3, 0.12); puff(b.x, b.y, b.z, 1, 0.8, [1, 0.6, 0.2], 1, 0.08); }
    const hit = !(b.t < b.free) && foes.some(f => !(f.turned > 0) && hitSpheres(f).some(q => hypot(q[0] - b.x, q[1] - b.y, q[2] - b.z) < q[3] + 0.35));
    let bang = hit || b.t > (b.kind === 'grenade' ? 1.7 : b.kind === 'drone' ? 4.5 : 7);
    if (!bang && blocked(b.x, b.y, b.z)) {
      if (b.kind !== 'grenade') bang = true;
      else {                                             // bounce off whichever way is clear
        const x = b.x, z = b.z; b.x = px; b.z = pz;
        if (blocked(px, b.y, pz)) { b.y = py; b.vy = Math.abs(b.vy) > 1 ? -b.vy * 0.45 : 0; b.vx *= 0.7; b.vz *= 0.7; if (blocked(px, py, pz)) b.y = terrain(px, pz) + 0.08; }
        else { if (blocked(x, b.y, pz)) b.vx *= -0.55; if (blocked(px, b.y, z)) b.vz *= -0.55; }
        if (Math.abs(b.vy) > 1.5) tone('square', 260, 180, 0.04, 0.08);
      }
    }
    // A drone drills through and turns back for more, until it's had three
    if (hit && b.kind === 'drone' && --b.left > 0) { blast(b.x, b.y, b.z, b.S); if (!b.all) b.prey = null; b.t = 0; b.free = 0.35; b.vy = 11; b.vx *= 0.5; b.vz *= 0.5; b.was = null; continue; }
    if (bang) { b.gone = true; if (b.kind === 'hole') fields.push({ kind: 'hole', S: b.S, x: px, y: Math.max(terrain(px, pz) + 2, py), z: pz, t: 0, life: 3.4, ghost: b.ghost, told: b.ghost }); else { blast(b.x, b.y, b.z, b.S); } }
  }
  shells = shells.filter(b => !b.gone);
}

/* ---------- Weapon tiers ---------- */
// A weapon as it is at its tier: the same thing, hitting harder, and knowing its special effect
const tunes = {};
function tuned({ id, tier = 1, fx = null }) {
  if (tier < 2) return ARMS[id];
  return tunes[`${id} ${tier} ${fx}`] ||= (() => {
    const S = ARMS[id], o = Object.create(S); Object.assign(o, { tier, fx });
    for (const k of S.cls === 'Sniper' ? ['dmg', 'hip', 'head', 'quick'] : ['dmg']) if (S[k]) o[k] = Math.round(S[k] * BOOST[tier]);
    return o;
  })();
}
const title = A => `${ITEM(A.id).name}${A.tier > 1 ? ` ${ROMAN[A.tier]}` : ''}`;
// The gun in your hands, or if that's as good as it gets, another one of yours
const toUpgrade = () => [slot(), ...CLASSES.map(c => me.arms[c])].find(A => A && (A.tier || 1) < 5);
function tierUp(A) {
  A.tier = (A.tier || 1) + 1; if (A.tier > 3 && !A.fx) A.fx = pick(Object.keys(FX));
  pop(`${title(A)}: ${A.tier < 4 ? `${BOOST[A.tier]}x damage` : `${FX[A.fx].name}${A.tier > 4 ? ', at full power' : ''}`}`, 'gold', A.fx ? css(FX[A.fx].color) : ''); sound.prize(A.tier - 1);
  if (A === slot() && gun.bolt <= 0 && gun.reload <= 0) { gun.show = SHOW; flair(); }
}

/* ---------- Picking weapons up ---------- */
function takeLoot(o) {
  const I = ITEM(o.id), old = me.arms[I.cls];
  if (I.cls === 'Thrown' && saber.state !== 'held') { pop('Catch the other one first'); return; }
  o.gone = true; sound.catch(); sound.part('home');
  if (old && !W.lab) loot.push({ ...old, x: o.x, y: o.y, z: o.z, shy: true });      // the old one stays where the new one was
  me.arms[I.cls] = I.cls === 'Thrown' ? { id: o.id } : { ...full(o.id), ...(o.ammo === undefined ? {} : { ammo: o.ammo, spare: o.spare, tier: o.tier, fx: o.fx }) };
  pop(`${I.name}: ${I.does}`, 'gold');
  if (I.cls === gun.cls) { gun.todo = []; gun.again = false; gun.bolt = gun.reload = gun.scope = gun.spin = 0; gun.draw = gun.drawFor = 0.28; } else if (I.cls !== 'Thrown' && !old && !gun.trigger) switchTo(I.cls);
  loot = loot.filter(q => !q.gone); nearLoot = null;
}
function stepLoot(dt) {
  nearLoot = null; stepChests(dt); stepShops(dt);
  for (const o of loot) if (o.wait > 0) o.wait -= dt;
  if (me.driving) return;
  let close = 2.1;
  for (const o of [...loot]) {
    const d = hypot(o.x - me.x, o.z - me.z);
    if (d > close || Math.abs(o.y - me.y) > 2 || o.wait > 0) continue;
    if (POWERS[o.id]) { o.gone = true; usePower(o.id); continue; }
    const I = ITEM(o.id), mine = me.arms[I.cls];
    if (!mine) { takeLoot(o); return; }
    if (mine.id !== o.id || (o.tier || 1) > (mine.tier || 1)) { close = d; nearLoot = o; continue; }
    const most = I.spare;                                // same gun again: just take the ammo
    if (most && mine.spare < most) { mine.spare = most; o.gone = true; sound.catch(); pop(`${I.name} ammo`); }
  }
  loot = loot.filter(o => !o.gone);
}
// White for a hit, yellow for a headshot, red for a kill. A lesser one never cuts a better one short
let marked = { at: -9, rank: 0 };
function hitMark(kill, head) {
  const rank = kill ? 2 : head ? 1 : 0; if (rank < marked.rank && clock - marked.at < 0.18) return;
  if (clock - marked.at > 0.045 || rank > marked.rank) sound.hit(rank);
  marked = { at: clock, rank }; $.hit.style.color = ['#fff', '#ffd34d', '#ff4a3d'][rank];
  $.hit.getAnimations().forEach(a => a.cancel());
  $.hit.animate([{ opacity: 1, transform: `scale(${[0.95, 1.1, 1.45][rank]}) rotate(${kill ? 8 : 0}deg)` }, { opacity: 1, transform: 'scale(.8)', offset: 0.45 }, { opacity: 0, transform: 'scale(.72)' }], { duration: [240, 300, 460][rank], easing: 'ease-out' });
}

/* ---------- Lightsaber ---------- */
function throwSaber() {
  if (saber.state === 'held' && clock < saber.readyAt) return;
  if (me.arms.Thrown.id === 'katana') { slash(); return; }
  if (W.mp) { if (!mpAlive() || saber.state === 'back') return; ask({ t: 'throw', yaw: aimYaw(), pitch: aimPitch() }); }
  if (saber.state === 'out' || saber.state === 'spin') { comeBack(); return; }
  if (saber.state !== 'held') return; if (guest) ask({ t: 'throw', id: me.arms.Thrown.id, yaw: aimYaw(), pitch: aimPitch() });
  const d = facing(aimYaw(), aimPitch()), o = eyePos(), v = config.saberSpeed * THROWN[me.arms.Thrown.id].speed;
  Object.assign(saber, { state: 'out', t: 0, x: o[0] + d[0] * 0.8, y: o[1] - 0.25 + d[1] * 0.8, z: o[2] + d[2] * 0.8,
    vx: d[0] * v, vy: d[1] * v, vz: d[2] * v });
  saber.cut.clear();
  if (me.arms.Thrown.id === 'saber') sound.saber(); else hiss(500, 1800, 0.22, 0.35, 'bandpass');
}
function comeBack() { saber.state = 'back'; saber.t = 0; saber.cut.clear(); }   // it cuts again on the way home
// As far as it goes: the lightsaber stays there a while first. See flyBlade too
function farEnd() { if (me.arms.Thrown.id !== 'saber') { comeBack(); return; } Object.assign(saber, { state: 'spin', t: 0, beat: 0 }); saber.cut.clear(); }
function caught() { saber.state = 'held'; saber.readyAt = clock + THROWN[me.arms.Thrown.id].rest; sound.catch(); }
// The katana cuts everybody in front of you at once, unless there's a wall in the way. Against other players the server says who's hit
function slash() {
  if (saber.state !== 'held' || W.mp && !mpAlive()) return; const S = THROWN.katana, o = eyePos(), yaw = aimYaw(), reach = W.mp ? SLASH.versus : SLASH.reach; let n = 0;
  if (W.mp || guest) ask({ t: 'throw', id: 'katana', yaw, pitch: aimPitch() });
  saber.readyAt = clock + S.rest; saber.slashAt = clock; slashAt(me.x, o[1] - 0.75, me.z, yaw, reach, true); hiss(900, 5200, 0.2, 0.4, 'bandpass'); tone('triangle', 2600, 900, 0.22, 0.1); shake = Math.max(shake, 0.12);
  if (W.mp) return; const clearTo = (x, y, z, near) => { const d = [x - o[0], y - o[1], z - o[2]], l = hypot(...d) || 0.01; return rayWorld(o, d.map(v => v / l), l) >= l - near; };
  for (const f of [...foes]) {
    const T = TYPES[f.type], h = heart(f), wide = T.girth * f.scale, tall = Math.max(T.mid * f.scale, 0.4); if (f.hp <= 0 || f.turned > 0 || !inSlash(me.x, me.z, yaw, f.x, f.z, reach + wide) || Math.abs(h[1] - o[1] + 0.4) > tall + 2.2 || !clearTo(...h, wide + 0.4)) continue;
    const x = f.x - me.x, z = f.z - me.z, l = hypot(x, z) || 1, dead = damage(f, S.dmg, 'saber', [x / l, 0, z / l]); n++; puff(...h, 16, 6, [1, 0.3, 0.24], 0.6, 0.06); hitMark(dead); if (dead) award(T.worth + 75, S.verb, 'green');
  }
  if (guest && W.coop.friendly) for (const p of net.others.values()) if (p.x !== undefined && !(p.flags & 16) && inSlash(me.x, me.z, yaw, p.x, p.z, SLASH.versus) && Math.abs(p.y - me.y) < 2.2 && clearTo(p.x, p.y + 1, p.z, 0.4)) { hitMark(false); tellFriend(p.id, STORE.katana.dmg); }
  for (const b of balls) if (!b.gone && inSlash(me.x, me.z, yaw, b.x, b.z, reach) && Math.abs(b.y - o[1]) < 2.5) { b.gone = true; puff(b.x, b.y, b.z, 16, 4); pop(`Shot sliced +${earn(25)}`, 'green'); n++; }
  if (n) { sound.slice(); shake = Math.max(shake, 0.25); }
}
// What the bat and the axe do besides hurting
function smash(f, S, x, z) {
  const T = TYPES[f.type], h = heart(f);
  if (S === THROWN.bat) {                                // up and away with this one, and everyone near it goes down
    shock(f.x, f.z, 5.5, [1, 0.8, 0.45], 26); tone('sine', 120, 34, 0.35, 0.6); shake = Math.max(shake, 0.3);
    if (f.hp > 0 && !T.roam) { stun(f, 0.1); f.sx = x; f.sz = z; if (T.boss || T.flies || T.kind === 'wheels') f.shove = 16; else Object.assign(f, { held: 0, air: Math.max(0.1, f.y - terrain(f.x, f.z)), rise: 7, dx: x, dz: z, hopV: 15 }); }
    for (const g of [...foes]) { const a = g.x - f.x, b = g.z - f.z, l = hypot(a, b) || 1; if (g === f || g.hp <= 0 || g.turned > 0 || saber.cut.has(g) || l > 4.8 + TYPES[g.type].girth * g.scale || Math.abs(g.y - f.y) > 3) continue; const dead = damage(g, S.dmg * 0.6, 'bat', [a / l, 0, b / l]); hitMark(dead); if (dead) award(TYPES[g.type].worth + 60, 'Bowled over', 'green'); else if (!TYPES[g.type].roam) { stun(g, 1.4); g.shove = 12; g.sx = a / l; g.sz = b / l; } }
  } else if (S === THROWN.axe) {                         // frozen solid, then slow for a while. The biggest shrug it off sooner
    const big = T.boss || T.roam; if (f.hp > 0) { slowDown(f, big ? 3.5 : 6.5, 0.45); stall(f, big ? 0.8 : 2.5); } puff(...h, 26, 7, [0.75, 0.93, 1], 0.6, 0.08); shock(f.x, f.z, 3, [0.45, 0.8, 1], 16); sound.crash(0.4); shake = Math.max(shake, 0.2);
  }
}

function stepSaber(dt) {
  if (saber.state === 'held') return;
  const S = THROWN[me.arms.Thrown.id], isSaber = me.arms.Thrown.id === 'saber';
  saber.t += dt; saber.spin += dt * (saber.state === 'spin' ? 44 : isSaber ? 26 : 17);
  if (saber.state === 'spin') { if (saber.t > SPIN.time) comeBack(); else if ((saber.beat -= dt) <= 0) { saber.beat = SPIN.beat; saber.cut.clear(); hiss(700, 2600, 0.16, 0.25, 'bandpass'); tone('sawtooth', 150, 210, 0.15, 0.08); } }
  const steps = 3, h = dt / steps;
  for (let s = 0; s < steps; s++) {
    if (saber.state === 'out') {
      const px = saber.x, py = saber.y, pz = saber.z;
      saber.x += saber.vx * h; saber.y += saber.vy * h; saber.z += saber.vz * h;
      if (blocked(saber.x, saber.y, saber.z)) {          // sparks, then home
        saber.x = px; saber.y = py; saber.z = pz;
        puff(px, py, pz, 14, 5, isSaber ? W.saber : [0.9, 0.95, 1], isSaber ? 1 : 0, 0.05); hiss(4200, 900, 0.18, 0.4, 'bandpass'); farEnd(); break;
      } else if (saber.t > config.saberTime * S.time) { farEnd(); break; }
    } else if (saber.state === 'back') {
      const tx = me.x - saber.x, ty = me.y + 1.3 - saber.y, tz = me.z - saber.z, d = hypot(tx, ty, tz) || 0.01;
      const v = Math.min(config.saberSpeed * (0.35 + saber.t * 2.2), 46);
      if (d < 1.1 + v * h) { caught(); return; }
      saber.x += tx / d * v * h; saber.y += ty / d * v * h; saber.z += tz / d * v * h;
    }
    const wide = saber.state === 'spin', reach = wide ? SPIN.reach : S.reach;
    for (const f of [...foes]) {
      const T = TYPES[f.type], m = T.mid * f.scale;
      if (saber.cut.has(f) || hypot(f.x - saber.x, f.z - saber.z) > reach + T.girth * f.scale || Math.abs(f.y + m - saber.y) > Math.max(m, 0.4) + 0.3 + reach * 0.4) continue;
      saber.cut.add(f);
      const l = wide ? hypot(f.x - saber.x, f.z - saber.z) || 1 : hypot(saber.vx, saber.vz) || 1, away = wide ? [(f.x - saber.x) / l, 0, (f.z - saber.z) / l] : [saber.vx / l, 0, saber.vz / l];
      const bat = S === THROWN.bat; if (bat) { sound.flump(1); tone('square', 520, 210, 0.07, 0.25); } else sound.slice();
      puff(f.x, f.y + m, f.z, 10, 4, isSaber ? [1, 0.6, 0.2] : [0.9, 0.95, 1], isSaber ? 1 : 0, 0.05);
      const dead = damage(f, S.dmg * (wide ? 0.5 : 1), bat ? 'bat' : 'saber', away); smash(f, S, away[0], away[2]);
      hitMark(dead);
      if (dead && saber.state === 'back') medal('back');
      if (dead) award(TYPES[f.type].worth + 75, saber.state === 'back' ? `${S.verb} on the return` : S.verb, 'green');
    }
    if (guest && W.coop.friendly) for (const p of net.others.values()) if (p.x !== undefined && !(p.flags & 16) && !saber.cut.has(p) && hypot(p.x - saber.x, p.y + 1 - saber.y, p.z - saber.z) < reach + 0.5) { saber.cut.add(p); hitMark(false); tellFriend(p.id, wide ? SPIN.dmg : STORE[me.arms.Thrown.id].dmg); }
    for (const b of balls) {
      if (!b.gone && hypot(b.x - saber.x, b.y - saber.y, b.z - saber.z) < (wide ? SPIN.reach : 1.3)) { b.gone = true; puff(b.x, b.y, b.z, 16, 4); pop(`Shot sliced +${earn(25)}`, 'green'); sound.slice(); }
    }
  }
}
