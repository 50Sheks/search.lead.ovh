/* How enemies and giants arrive, hunt, attack and get hurt */
'use strict';

/* ---------- Playing together ---------- */
// In co-op the server runs everything in this file, and what's in `foes` in a browser are copies of them (see js/net/coop.js)
let guest = false;                                       // true in those browsers: how enemies behave, and what they do to each other, is up to the server
let people = 1, chase = null;                            // on the server: how many are playing, and what picks out who each enemy is after
/* How many times its usual health something has by now. The first two rounds are as listed, then it climbs quickly at first and levels off at
   1.9 times: between a tier 2 gun (1.5x) and a tier 3 one (2.25x), so an upgraded gun is always ahead. Bosses get half the extra, having
   plenty already. Rounds get smaller by the root of it, so tougher and more of them never both arrive at once */
const TOUGH = { from: 2, most: 0.9, over: 7 }, tougher = (n = wave.n) => 1 + TOUGH.most * (1 - Math.exp(-Math.max(0, n - TOUGH.from) / TOUGH.over));
const healthOf = T => Math.round(T.hp * (W.lab || T.still ? 1 : T.roam || T.boss ? (1 + tougher()) / 2 : tougher())), extra = f => f.max / TYPES[f.type].hp;        // extra: what blades, bumpers and effects are multiplied by, to keep up
const more = each => 1 + (people - 1) * each;            // each: how much every extra person adds

/* ---------- Enemies ---------- */
const chest = () => 1.1 - (me.driving ? 0 : (me.low || 0) * 0.65);      // how far up you to aim, crouching and all
// Somewhere fair to arrive: a nearby den, or straight up out of the ground
function arrival() {
  const doors = dens.filter(o => { const d = hypot(o.x - me.x, o.z - me.z); return d > 38 && d < 95; });
  if (doors.length && Math.random() < 0.6) return pick(doors);
  const moving = hypot(me.vx, me.vz) > 8 && (me.driving || Math.random() < 0.6), ahead = Math.atan2(me.vz, me.vx);
  for (let t = 0; t < 30; t++) {
    const a = moving ? ahead + rand(-0.9, 0.9) : rand(0, TAU), d = me.driving && moving ? rand(65, 110) : rand(42, 80), x = me.x + Math.cos(a) * d, z = me.z + Math.sin(a) * d;
    if (hypot(x, z) < W.arena - 5 && !blocked(x, terrain(x, z) + 0.5, z)) return { x, z };
  }
  return doors[0] || { x: me.x * 0.5, z: me.z * 0.5 + (me.z > 0 ? -40 : 40) };
}
// Animals arrive in herds, which wander about together until one of them spots you
const herdAt = o => ({ x: o.x, z: o.z, gx: o.x, gz: o.z, rest: rand(0, 2), t: -1, moved: -9, hunt: -9, tired: -9, aimAt: 0 });
let hunt = { wait: 0, calm: 0, lonely: false, peace: -9 };
const sightOf = T => config.sight * foeDial.sight * (T.roam ? T.sight : T.kind === 'fox' ? 55 : T.heavy ? 45 : T.flies ? 36 : T.gun ? 34 : T.wary ? 19 : 26);
let muffle = 1;                                          // how loud things are that don't already allow for how far off they are
function lockOn(f, T = TYPES[f.type]) {
  if (f.on || T.roam && !soldierly(T) || T.still || mild(f) || f.turned > 0 || me.on.camo > 0 || W.lab) return;
  f.on = true; f.lostAt = clock; f.cool = Math.max(f.cool, rand(0.4, 1.1));
  if (clock - (me.heardAt ?? -9) > 0.35) { me.heardAt = clock; cry(T, 0.7); }
}
const dxOf = f => me.x - f.x, dzOf = f => me.z - f.z;
// Decides whether this one is hunting you or minding its own business
function track(f, T, d) {
  if (W.lab) return;
  if (me.on.camo > 0) { f.on = false; return; }
  const sight = sightOf(T); if (mild(f)) { f.on = false; return; }
  if (!f.on) {
    if (d < sight) { lockOn(f, T); for (const g of foes) if (g.herd === f.herd && !g.on && hypot(g.x - f.x, g.z - f.z) < 7) lockOn(g); }
    return;
  }
  const busy = f.fuse > 0 || f.slide > 0 || f.dive > 0 || (f.air > 0 && !T.flies);
  // Out of sight counts for a lot: past half their range, a building between you is as good as distance
  if (d > sight * 0.5 && !(clock < f.lookAt)) { f.lookAt = clock + 0.3; const v = [dxOf(f), me.y - f.y, dzOf(f)], l = hypot(...v) || 1; f.unseen = rayWorld([f.x, f.y + 1.1, f.z], v.map(q => q / l), l) < l - 1; }
  if ((d < sight + config.escape && !(f.unseen && d > sight * 0.5)) || clock < (f.grudge || 0)) f.lostAt = clock;
  else if (!busy && clock - f.lostAt > config.forget) {  // you got away: they settle down where they are
    f.on = f.locked = f.angry = false; f.aim = f.wind = 0; f.herd.tired = clock + 14; hunt.calm = Math.min(hunt.calm, -2); if (!foes.some(g => g.on)) hunt.peace = clock + 7;        // and don't pick the trail straight back up
    if (hypot(f.herd.x - f.x, f.herd.z - f.z) > 15) Object.assign(f.herd, { x: f.x, z: f.z, gx: f.x, gz: f.z, rest: rand(1, 3) });
  }
}
// Round the block: when buildings are in the way, make for whichever street corner is on the way there. Null for straight ahead.
function streets(f, tx, tz) {
  const E = W.city.every, H = W.city.half + 0.5, go = (x, z) => { const l = hypot(x - f.x, z - f.z) || 1; return [(x - f.x) / l, (z - f.z) / l, l]; };
  if (!(clock < f.mapAt)) {
    f.mapAt = clock + rand(0.35, 0.6); f.map = null;
    const [dx, dz, l] = go(tx, tz), far = Math.min(l, 45);
    f.hid = rayWorld([f.x, f.y + 1.2, f.z], [dx, 0, dz], far) < far - 0.8;
    if (f.hid && l > 34) {
      const X = Math.round(f.x / E), Z = Math.round(f.z / E), ox = f.x - X * E, oz = f.z - Z * E, inX = Math.abs(ox) < H, inZ = Math.abs(oz) < H, u = Math.sign(ox) || 1, v = Math.sign(oz) || 1;
      if (!inX && !inZ) f.map = Math.abs(ox) < Math.abs(oz) ? [X * E, f.z] : [f.x, Z * E];              // out of the yard and on to the nearest street
      else {
        const ways = inX && inZ ? [[X + 1, Z], [X - 1, Z], [X, Z + 1], [X, Z - 1]] : inX ? [[X, Z], [X, Z + v]] : [[X, Z], [X + u, Z]]; let best = 1e9;
        for (const [i, j] of ways) { const x = i * E, z = j * E, c = hypot(x - f.x, z - f.z) + Math.abs(x - tx) + Math.abs(z - tz) + (hypot(x, z) > W.arena - 6 || !inTown(x, z) || grandGap(W, x, z) < 1 ? 200 : 0) + (i !== X ? 0 : Math.sin(f.phase0 || 0)); if (c < best) { best = c; f.map = [x, z]; } }
      }
    }
  }
  return f.map ? go(...f.map) : null;
}
/* Keeps you under threat. Herds still roam, spot you for themselves and lose you if you get away. But when too few are
   after you, the nearest herd picks up your trail and comes looking. After a clean getaway you're owed a few seconds' peace. */
function direct(dt) {
  if ((hunt.wait -= dt) > 0 || me.on.camo > 0) return; hunt.wait = 0.5;
  let after = 0, near = 0, total = 0; const herds = new Map(), v = hypot(me.vx, me.vz), go = me.driving ? [car.vx, car.vz] : [me.vx, me.vz], pace = hypot(...go) || 1;
  for (const f of foes) {
    const T = TYPES[f.type]; if (T.roam || T.still || f.loose || f.turned > 0) continue;
    const dx = f.x - me.x, dz = f.z - me.z, d = hypot(dx, dz); total++; if (d < 75) near++;
    if (f.on ? d < 60 : clock < f.herd.hunt && d < (W.city ? 60 : 80)) { after++; continue; }
    if (f.on || isSniper(f.type) || clock < f.herd.hunt || clock < f.herd.tired) continue;
    const cost = d - (pace > 6 ? 30 * (dx * go[0] + dz * go[1]) / (d || 1) / pace : 0); if (d < 175 && !(herds.get(f.herd) <= cost)) herds.set(f.herd, cost);       // ones up ahead first
  }
  hunt.lonely = near < 11;
  const want = Math.min(total, Math.round((4 + Math.min(6, wave.n * 0.8)) * config.pressure * foeDial.keen));
  if (after >= want) { hunt.calm = 0; return; }
  if ((hunt.calm += 0.5) < (after ? 1.5 : 3.5) / Math.max(0.2, config.pressure * foeDial.keen)) return;
  const next = [...herds].sort((a, b) => a[1] - b[1])[0]; if (!next) return;
  next[0].hunt = clock + (W.city ? 18 : 11); next[0].aimAt = 0; hunt.calm = 0;
}
function wander(h, dt) {
  if (h.t === clock || W.lab) return;                             // once a frame, whoever asks first
  h.t = clock; const hunting = clock < h.hunt;
  const x = h.gx - h.x, z = h.gz - h.z, l = hypot(x, z);
  if (l > 1 && !(hunting && !inTown(h.x, h.z) && clock > h.aimAt)) { const v = (hunting ? 12 : TYPES[h.kind]?.kind === 'wheels' ? 7 : 2.4) * dt; h.x += x / l * Math.min(l, v); h.z += z / l * Math.min(l, v); return; }
  if (!hunting && (h.rest -= dt) > 0) return;
  h.aimAt = clock + 0.7;
  // Mostly anywhere nearby, sometimes over towards you. The last few of a round come looking.
  const few = !wave.queue.length && foes.length < 9, near = hunting || few || Math.random() < 0.35, a = rand(0, TAU), q = hunting ? rand(0, 8) : near ? rand(10, few ? 22 : 45) : rand(20, 55);
  const lead = hunting ? 2 : 0, by = me.driving ? car : me;                  // hunters head you off rather than follow you round
  let gx = (near ? me.x + by.vx * lead : h.x) + Math.cos(a) * q, gz = (near ? me.z + by.vz * lead : h.z) + Math.sin(a) * q; const out = hypot(gx, gz) / (W.arena - 12);
  if (out > 1) { gx /= out; gz /= out; } else if (!near && h.kind) [gx, gz] = stroll(h);
  if (inTown(h.x, h.z) && inTown(gx, gz)) {              // herds keep to the streets, a block at a time
    const E = W.city.every, X = Math.round(h.x / E), Z = Math.round(h.z / E), inX = Math.abs(h.x - X * E) < 3, inZ = Math.abs(h.z - Z * E) < 3;
    if (inX && (!inZ || Math.abs(gz - h.z) > Math.abs(gx - h.x))) { gx = X * E; gz = (gz > h.z ? Math.floor(h.z / E + 1.1) : Math.ceil(h.z / E - 1.1)) * E; }
    else if (inZ) { gz = Z * E; gx = (gx > h.x ? Math.floor(h.x / E + 1.1) : Math.ceil(h.x / E - 1.1)) * E; }
    else if (Math.abs(h.x - X * E) < Math.abs(h.z - Z * E)) { gx = X * E; gz = h.z; } else { gx = h.x; gz = Z * E; }
    if (hypot(gx, gz) > W.arena - 8) { gx = X * E; gz = Z * E; }
    h.gx = gx; h.gz = gz; h.rest = few || hunting ? 0 : rand(0, 1.5); return;
  }
  h.gx = gx; h.gz = gz; h.rest = few ? 0.5 : rand(1.5, 6);
}
const isSniper = type => TYPES[type].kind === 'fox' || TYPES[type].kind === 'twin', sniping = () => foes.reduce((n, f) => n + isSniper(f.type), 0);
function spawn(type, home = arrival(), herd = herdAt(home)) {
  if (type === 'frogman' && lakes().length) { home = inLake(lakes()[0], 0.6, 0.95) || home; herd = herdAt(home); }
  // Never more than a couple of snipers: any others are swapped for something ordinary, so rounds stay the same size
  if (!W.lab && !TYPES[type].roam && isSniper(type) && sniping() >= config.snipers) type = pick(W.species.filter(o => !isSniper(o.id) && !o.few && o.from <= Math.max(1, wave.n))).id;
  type = localTo(type, home, herd); herd.kind ||= type; const T = TYPES[type], fast = T.flies || T.kind === 'wheels' || T.wet ? 1 : T.roam ? 1.1 : (soldierly(T) ? 1.15 : 1.4) * config.enemyPace;
  const f = { type, herd, on: false, x: home.x + rand(-1.6, 1.6), z: home.z + rand(-1.6, 1.6), y: 0, hp: healthOf(T), max: healthOf(T), scale: T.scale, yaw: rand(0, TAU), speed: (soldierly(T) && T.walk || T.speed) * fast * foeDial.feet * rand(0.88, 1.12) * (1 + Math.min(10, wave.n) * 0.03),
    phase: rand(0, TAU), hurt: 0, slide: 0, phase0: T.flies ? undefined : rand(0, TAU), cool: T.roam ? 1.5 : rand(2, 4), aim: 0, ax: 0, ay: 0, az: 0, dive: 0, wind: 0, air: 0, rise: 0, hopV: 0, fuse: 0, dodge: 0, side: 1, peck: 0, atk: 0, load: 0, loadFor: 1, jobs: 0, grab: 0, flap: 0, dx: 0, dz: 0, lx: 0, lz: 0, st: 0, prey: null, preyAt: 0, grudge: 0 };
  // `side` is also which way round an obstacle it goes, so whose side it's on is kept as `team` when that's not the usual
  if (!T.still) for (let t = 0; t < 8 && blocked(f.x, terrain(f.x, f.z) + 0.6, f.z); t++) { f.x = home.x + rand(-1.6, 1.6); f.z = home.z + rand(-1.6, 1.6); }
  if (T.flies) f.air = 13;
  f.y = terrain(f.x, f.z) + f.air;
  foes.push(f);
  if (!T.still && !T.roam) puff(f.x, f.y + 0.3, f.z, 14, 3);
  if (T.brings && !W.lab) { const [id, n] = T.brings; for (let i = 0; i < n && TYPES[id]; i++) { spawn(id, home, herd); foes[foes.length - 1].boss = f; } foes.push(foes.splice(foes.indexOf(f), 1)[0]); }
}

function nextWave() { polish();
  if (wave.n && !stats.hit && stats.kills > stats.pageKills + 9) medal('flawless'); stats.hit = false; stats.pageKills = stats.kills;
  const q = W.round(++wave.n); const had = q.list.length, want = Math.round(had * more(0.6) * foeDial.many / Math.sqrt(tougher())); q.gap /= foeDial.many;
  for (let i = 0; had + i < want; i++) if (!TYPES[q.list[i % had]].boss) q.list.push(q.list[i % had]);
  for (let i = q.list.length - 1; i >= 0 && q.list.length > want; i -= 2) if (!TYPES[q.list[i]].boss) q.list.splice(i, 1);
  const n = wave.size = q.list.length;
  wave.queue = q.list; wave.next = 0; wave.gap = q.gap;
  if (wave.n > 1) { me.cigs += 2; me.drinks++; pop('Two smokes and a drink, on the house'); }
  banner(`Page ${wave.n}`, `About ${n} results (${q.seconds} seconds)${q.note ? '. ' + q.note : ''}`);
  sound.wave();
  if (wave.n > 1 && Math.random() < 0.7) deliver();
  for (const id of q.big || []) arrive(id);
  for (const id of W.roam(wave.n)) if (foes.filter(f => TYPES[f.type].roam).length < 3) arrive(id);
  if (wave.n > 4 && !q.big?.length && Math.random() < 0.3 && builtUp(me.x, me.z) < 0.5) patrol();
  if (q.event) happening = { what: q.event, at: clock + rand(7, 16) };
}
// A car falls out of the sky, somewhere ahead of you
function deliver(id = rollCar(Math.random, cars, 'drop')) {
  for (let t = 0; t < 40; t++) {
    const a = -me.yaw - Math.PI / 2 + rand(-0.9, 0.9) * (1 + t / 12), d = rand(18, 45), x = me.x + Math.cos(a) * d, z = me.z + Math.sin(a) * d;
    if (hypot(x, z) > W.arena - 8 || around(x, z).some(s => hypot(Math.max(0, Math.abs(s.x - x) - (s.hx || s.r)), Math.max(0, Math.abs(s.z - z) - (s.hz || s.r))) < 3.2) || cars.some(o => hypot(o.x - x, o.z - z) < 6)) continue;
    const c = Object.assign(makeCar(painted({ id, x, z, yaw: rand(0, TAU), paint: pick(PAINTS) })), { ground: false, vy: -4, dropped: true }); c.y = c.camY = terrain(x, z) + 45;
    cars.push(c); pop(`Free delivery: ${MODELS[id].name} (${CAR_TIERS[MODELS[id].tier].name})`, 'gold'); sound.honk();
    if (cars.length > 34) { let far = null; for (const o of cars) if (o !== car && (!far || hypot(o.x - me.x, o.z - me.z) > hypot(far.x - me.x, far.z - me.z))) far = o; cars.splice(cars.indexOf(far), 1); }
    return c;
  }
}
// A boss turns up somewhere far off
function arrive(id) {
  const T = TYPES[id]; let f = null, lead = null; if (T.kind === 'twin') for (const g of foes) if (g.type === 'sniper') { g.type = 'rifle'; g.aim = 0; g.locked = false; }
  for (let i = 0; i < (T.count || 1); i++) {
    spawn(id); f = foes[foes.length - 1]; const pool = T.wet && inLake(lakes()[0] || { x: 0, z: 0, R: 1 }, 0.2, 0.7);
    if (pool) Object.assign(f, pool); else if (lead) { f.x = lead.x + rand(4, 9); f.z = lead.z + rand(4, 9); }
    else for (let t = 0; t < 60; t++) { const a = rand(0, TAU), d = T.air ? rand(130, 200) : rand(85, 160); f.x = me.x + Math.cos(a) * d; f.z = me.z + Math.sin(a) * d; if (hypot(f.x, f.z) < W.arena - 15 && (T.air || (t > 45 || Math.random() < taste(T, f.x, f.z)) && !blocked(f.x, terrain(f.x, f.z) + 1, f.z) && !(wetAt(f.x, f.z) > 0.6))) break; }
    lead ||= f; const l = hypot(f.x, f.z), most = W.arena - 12; if (l > most) { f.x *= most / l; f.z *= most / l; }
    Object.assign(f, { herd: herdAt(f), state: id === 'slop' ? 'truck' : T.kind === 'mole' ? 'dig' : 'walk', st: 0, morph: 0, awake: false, struck: false, gx: 0, gz: 0, goalAt: -1, air: { mole: -5, swimmer: -1, bomber: 30, heli: 34 }[T.kind] || 0, cool: 2, yaw: rand(0, TAU) }); if (soldierly(T)) f.herd.hunt = clock + 90; else f.speed = 1; f.y = terrain(f.x, f.z) + f.air;
  }
  setTimeout(() => { if (mode === 'playing' && foes.includes(f)) { banner(T.count > 1 ? T.name.replace(/^Twin Sniper/, 'Twin Snipers') : T.name, 'is roaming the map'.replace('is', T.count > 1 ? 'are' : 'is')); sound.horn(); } }, 3200);
  return f;
}

// A close-up attack: drawn back, landed after BLOW seconds, over after BLOW_END. Get out of reach in time and it misses
const BLOW = 0.17, BLOW_END = 0.52;
// Ranged animals reload while they wait for their next shot, so it never slows them down
function loadUp(f, most, share = 0.88) { f.load = f.loadFor = Math.max(0.3, Math.min(most, f.cool * share / Math.max(1, config.temper * foeDial.rate))); f.jobs = 0; }
function stepLoad(f, T, dt, d) {
  if (!(f.load > 0)) return;
  f.load -= dt; const p = 1 - f.load / f.loadFor, due = isSniper(f.type) ? f.snap ? [0.3, 0.6] : [0.2, 0.56, 0.8] : soldierly(T) ? [0.3, 0.7] : [];
  while (f.jobs < due.length && p >= due[f.jobs]) {
    f.jobs++; sound.distant(d, f.jobs > 1 || due.length < 2);
    if (isSniper(f.type) && f.jobs === 1 && d < 60) { const s = f.scale, x = Math.cos(f.yaw), z = -Math.sin(f.yaw); bits.push({ case: 'rifle', x: f.x + x * 0.25 * s, y: f.y + s, z: f.z + z * 0.25 * s, vx: x * 2, vy: 2.4, vz: z * 2, r: 0, t: 0, life: 1.6, spin: 18, yaw: rand(0, TAU), hit: true, color: [1, 1, 1], glow: 0 }); }
  }
}
// In a crowd only so many can get a bite in
function bite(amount, f) {
  if (clock - (me.bitAt ?? -9) < 0.22 / Math.sqrt(foeDial.rate)) return false;
  me.bitAt = clock; hurtMe(amount, f.x, f.z); return true;
}
// What the screen shows when you're hurt: how much blood, and which way each hit came from
let sores = [], blood = { n: 0, at: -9 };
const bleeding = () => blood.n * Math.exp(-(clock - blood.at) * 1.1);
function sting(amount, x, z, bleed = true, arc = true) {
  if (bleed) blood = { n: Math.min(1, bleeding() + 0.3 + amount / 45), at: clock }; if (!arc) return;
  sores = sores.filter(q => clock - q.at < 1.6); const w = Math.atan2(me.x - x, me.z - z), same = sores.find(q => Math.abs(Math.atan2(Math.sin(q.w - w), Math.cos(q.w - w))) < 0.3), n = clamp(amount / 40, 0.3, 1);
  if (same) Object.assign(same, { x, z, w, at: clock, n: Math.min(1, same.n * 0.6 + n) }); else { sores.push({ x, z, w, at: clock, n }); if (sores.length > 5) sores.shift(); }
}
function hurtMe(amount, fx, fz) {
  if (victim) { maul(victim, amount, fx, fz, actor); return; }       // it's having a go at somebody else
  if ((mode !== 'playing' && !(guest && mode === 'paused')) || W.mp) return;       // in multiplayer the server says when you're hurt
  if (clock < me.safe) return;                           // your own nuke doesn't get you
  if (me.driving) { sting(amount * 0.6, fx, fz, false); hurtCar(car, amount, fx, fz); return; }       // the car takes it for you
  amount *= 1 - 0.4 * me.drunk;                          // can't feel a thing
  stats.clean = 0; stats.hit = true;
  me.hp -= amount; me.hurtAt = clock; me.mend = false; shake = Math.max(shake, 0.4 + Math.min(0.35, amount / 90)); sting(amount, fx, fz);
  const d = hypot(me.x - fx, me.z - fz) || 1;
  me.vx += (me.x - fx) / d * amount * 0.35; me.vz += (me.z - fz) / d * amount * 0.35;
  sound.hurt();
  if (W.lab) me.hp = Math.max(1, me.hp);                 // nobody dies on the test map
  if (me.hp <= 0) { me.hp = 0; die(); }
}

/* Where an enemy can be hit, as spheres: head first (or whatever its weak spot is), then body. Each is how high, how far forward and how big,
   and how far across if it isn't down the middle */
const SHAPE = {
  fox: [[0.97, 0.5, 0.27], [0.64, 0.12, 0.36], [0.64, -0.35, 0.34]], bear: [[1.2, 1.15, 0.38], [0.98, 0.4, 0.62], [0.95, -0.45, 0.6]], wolf: [[1.05, 0.62, 0.28], [0.75, 0.15, 0.38], [0.75, -0.4, 0.36]], cat: [[1.02, 0.72, 0.27], [0.75, 0.25, 0.38], [0.75, -0.4, 0.36]],
  boar: [[0.68, 0.68, 0.28], [0.65, 0.15, 0.4], [0.62, -0.35, 0.36]], deer: [[1.62, 0.78, 0.26], [1.3, 0.5, 0.24], [1.0, 0.1, 0.36], [1.0, -0.4, 0.34], [0.45, 0, 0.3]], ape: [[1.3, 0.28, 0.3], [0.95, 0.1, 0.52], [0.6, -0.3, 0.45]], rat: [[0.32, 0.45, 0.2], [0.3, 0, 0.3]], snake: [[0.62, 0.55, 0.24], [0.2, 0.05, 0.42]],
  scorpion: [[0.45, 0.4, 0.3], [0.42, 0, 0.55], [1.2, -0.3, 0.3]], gator: [[0.42, 1.05, 0.33], [0.36, 0.2, 0.46], [0.34, -0.6, 0.42]], walrus: [[1.62, 0.08, 0.34], [0.95, 0, 0.6], [0.4, 0, 0.45]], owl: [[0.12, 0.42, 0.27], [0, 0, 0.52]], ptero: [[0.1, 0.62, 0.26], [0, 0, 0.42]], shark: [[0.05, 1.0, 0.4], [0.05, 0.1, 0.5], [0.05, -0.8, 0.35]],
  soldier: [[1.66, 0.03, 0.2], [1.24, 0, 0.32], [0.55, 0, 0.32], [0.95, 0, 0.3]], drone: [[0, 0, 0.42]], robodog: [[0.6, 0.45, 0.24], [0.5, 0, 0.36]], mine: [[0.1, 0, 0.3]], siren: [[2.9, 0, 0.45], [1.6, 0, 0.35], [0.6, 0, 0.35]],
  truck: [[1.15, -0.2, 0.42, 0.37], [0.65, 1.75, 0.85], [0.75, 0.2, 0.9], [0.7, -1.7, 0.85], [1.75, -1.6, 0.5]], sidecar: [[1.45, -0.2, 0.34], [0.8, 0, 0.6], [0.8, 0.1, 0.55, 0.9]], racer: [[1.05, 0, 0.6], [0.65, 1.3, 0.75], [0.65, -1.3, 0.75]],
  robot: [[2.2, 3.1, 1.5], [2.3, 0.4, 2], [2.4, -2.4, 2.1]], heli: [[2.8, -5.1, 0.95], [1.5, 1.6, 1.15], [1.5, 0, 1.3], [1.7, -2.4, 0.8]], tank: [[1.35, -2.7, 0.95], [1.1, 1.6, 1.4], [1.1, -0.6, 1.5], [2.2, 0.1, 1]], train: [[2.0, -4.6, 1.2], [2.0, 4.6, 1.5], [2.0, 1.6, 1.6], [2.0, -1.6, 1.6], [2.0, -9, 1.7], [2.0, -12, 1.7]],
  mech: [[3.4, 0.7, 0.9], [3.3, -0.3, 1.4], [1.7, 0.1, 0.7, 0.9], [1.7, 0.1, 0.7, -0.9], [0.6, 0.1, 0.6, 0.9], [0.6, 0.1, 0.6, -0.9]], gunboat: [[2.8, 0.2, 0.9], [1, 3, 1.3], [1, 0, 1.6], [1, -3, 1.5]], bomber: [[0.3, 0, 1.1, 4], [0.3, 0, 1.1, -4], [0.4, 5, 1.2], [0.4, 2, 1.4], [0.4, -2, 1.3], [0.5, -6, 1]],
  mole: [[1.9, -3.4, 1.2], [1.6, 3, 1.4], [1.6, 0.5, 1.7], [1.6, -1.8, 1.6]], kraken: [[3.6, 0.3, 1.5], [1.8, 0, 1.8], [5, -0.4, 1.2]], haddock: [[2.2, 3.2, 1], [2, 1, 1.5], [2, -1.2, 1.4], [2, -3, 0.9]],
  // Dinosaurs, in the same terms as FRAME
  rex: [[1.42, 1.12, 0.2], [1.1, 0.4, 0.27], [1.03, 0, 0.3], [0.5, 0, 0.2], [0.98, -0.6, 0.17]], spino: [[1.42, 1.18, 0.17], [1.15, 0.5, 0.22], [1.05, 0, 0.3], [1.5, 0, 0.24], [0.5, 0, 0.2], [0.98, -0.6, 0.16]], carno: [[1.48, 0.98, 0.18], [1.12, 0.4, 0.24], [1.03, 0, 0.27], [0.5, 0, 0.18], [0.98, -0.6, 0.15]], theri: [[1.82, 0.95, 0.14], [1.45, 0.6, 0.17], [1.12, 0.1, 0.33], [0.5, 0, 0.22], [0.98, -0.5, 0.18]],
  raptor: [[1.48, 1.02, 0.17], [1.12, 0.35, 0.24], [1.02, -0.05, 0.25], [0.5, 0, 0.2], [0.98, -0.6, 0.14]], dilo: [[1.54, 1.0, 0.17], [1.15, 0.4, 0.23], [1.02, -0.05, 0.25], [0.5, 0, 0.2]], pachy: [[1.45, 0.92, 0.18], [1.1, 0.35, 0.25], [1.02, -0.05, 0.27], [0.5, 0, 0.2]],
  trike: [[0.9, 1.15, 0.3], [0.88, 0.35, 0.4], [0.9, -0.2, 0.4], [0.35, 0, 0.32]], stego: [[0.72, 1.12, 0.14], [0.95, 0.35, 0.34], [1.0, -0.15, 0.38], [1.45, -0.05, 0.25], [0.35, 0, 0.28], [0.9, -0.8, 0.18]], anky: [[0.58, 1.02, 0.19], [0.62, 0.35, 0.38], [0.62, -0.2, 0.4], [0.5, -1, 0.16]], brachio: [[2.55, 1.1, 0.14], [2.0, 0.9, 0.16], [1.5, 0.7, 0.2], [1.08, 0.25, 0.34], [1.02, -0.25, 0.32], [0.4, 0, 0.28]], mosa: [[0.1, 1.2, 0.22], [0.1, 0.5, 0.28], [0.08, -0.1, 0.27], [0.05, -0.8, 0.18]]
};
const STOOD = [[10.1, 0.2, 1.15], [7.6, 0, 2.2], [5.6, 0, 1.9], [3.4, 0, 1.6], [1.3, 0, 1.6]];
function hitSpheres(f) {
  const s = f.scale, T = TYPES[f.type], fx = Math.sin(f.yaw), fz = Math.cos(f.yaw), low = f.duck ? 0.68 : 1, D = f.lame ? 1 - 0.45 * f.lame : 1; if (f.air < -1.2 && !T.wet) return [];
  const list = (T.body === 'robot' && f.morph > 0.5 ? STOOD : SHAPE[T.body] || SHAPE.soldier).map(([y, z, r, x = 0]) => [f.x + (fx * z + fz * x) * s, f.y + y * s * low * D, f.z + (fz * z - fx * x) * s, r * s]);
  if (T.kit?.rider && f.rider !== false) list.unshift([f.x - fx * 0.05 * s, f.y + 1.62 * s + 0.75, f.z - fz * 0.05 * s, 0.42]);        // the one on its back
  return list;
}

// Everything has its own voice
function cry(T, g) {
  switch (T.body) {
    case 'soldier': return sound.radio(g);
    case 'snake': return sound.rattle(g);
    case 'cat': case 'gator': case 'bear': case 'ape': return sound.growl(g * 0.7);
    case 'wolf': return sound.bark(g);
    case 'fox': return sound.yip();
    case 'rat': return sound.squawk(g * 0.4);
    case 'boar': case 'deer': return sound.snort(g);
    case 'drone': return sound.whine(g);
    case 'owl': case 'ptero': return sound.squawk(g);
    case 'raptor': case 'dilo': case 'pachy': return sound.screech(g);
    case 'scorpion': return sound.click(g);
    default: return T.dino ? sound.growl(g) : sound.clank();
  }
}
function groan(T, g) { if (soldierly(T)) sound.grunt(g); else if (T.body === 'bear') sound.growl(g); else cry(T, g); }
function throwBall(f, spread) {
  const T = TYPES[f.type], x = f.x, y = f.y + 1.3 * f.scale, z = f.z, speed = 17 * foeDial.toss;
  let tx = me.x, tz = me.z;
  const t = hypot(tx - x, tz - z) / speed;
  tx += me.vx * t * 0.6 + rand(-spread, spread); tz += me.vz * t * 0.6 + rand(-spread, spread);
  const time = Math.max(0.2, hypot(tx - x, tz - z) / speed);
  balls.push({ x, y, z, vx: (tx - x) / time, vz: (tz - z) / time, vy: (me.y + chest() - y) / time + 4.5 * time, r: T.ball, dmg: Math.round(T.dmg * 0.9), t: 0, color: T.toss }); landLater(time, tx, tz, 1.2, T.dmg);
  cry(T, 0.4);
}

/* Dogs take their time: they circle, and every so often one makes up its mind. Usually it's a bluff or a quick bite, and now and then a leap.
   No more than two of them have a go at once */
function dogged(f, T, d) {
  if (f.plan && (clock > f.planned || f.atk > BLOW && f.plan === 'bite')) { f.plan = null; f.cool = T.rest * rand(0.8, 1.4); }
  if (f.plan || f.cool > 0 || d > 14) return;
  const roll = Math.random(), going = foes.reduce((n, g) => n + (g !== f && g.plan && g.plan !== 'bluff'), 0);
  f.plan = going > 1 || roll < 0.35 ? 'bluff' : roll < 0.75 || d < 3 ? 'bite' : 'leap'; f.planned = clock + (f.plan === 'bluff' ? rand(0.5, 0.9) : 2.6); cry(T, f.plan === 'bluff' ? 0.45 : 0.6);
}

// Start whichever special move suits the distance; false if none does
function makeMove(f, T, d, dx, dz) {
  const near = { throw: [4, 34], slide: [4, T.body === 'bear' ? 30 : 19], hop: [3, T.kind === 'raptor' ? 13 : 15] }, can = T.moves.filter(m => d > near[m][0] && d < near[m][1] && (m !== 'throw' || balls.length + foes.reduce((n, g) => n + (g.wind > 0), 0) < 7));
  if (!can.length) return false;
  const m = pick(can), far = hypot(dx, dz) || 1;
  if (m === 'throw') {
    const o = [f.x, f.y + 1.3 * f.scale, f.z], h = me.y + chest() + 0.2 - o[1], l = hypot(dx, h, dz);
    if (rayWorld(o, [dx / l, h / l, dz / l], l) < l - 0.6 - (victim ? 1 : 0)) { f.cool = 0.4; return false; }
    f.wind = 0.55;
  } else if (m === 'slide') { f.slide = T.body === 'bear' || T.heavy ? 1.7 : 1.2; f.dx = dx / far; f.dz = dz / far; f.yaw = Math.atan2(dx, dz); groan(T, 0.8); }
  else {
    const time = 0.8, tx = dx + me.vx * time * 0.5, tz = dz + me.vz * time * 0.5, l = hypot(tx, tz) || 1;
    f.rise = 8 * time; f.air = 0.01; f.hopV = Math.min(l, 13) / time; f.dx = tx / l; f.dz = tz / l; cry(T, 0.6); puff(f.x, f.y, f.z, 8, 2.5);
  }
  return true;
}

// Somebody going off: hurts you, and everybody near. mine: you did it, so what it does to them is to your credit
function explode(f, mine) {
  if (own) { const [a, b, c] = [me, victim, actor]; me = own; own = victim = actor = null; try { explode(f, mine); } finally { own = me; [me, victim, actor] = [a, b, c]; } return; }
  const T = TYPES[f.type], y = f.y + 0.7 * f.scale, reach = T.reach || 2.8 + f.scale, far = hypot(f.x - me.x, f.z - me.z), near = clamp(1.4 - far / 45, 0.05, 1);
  puff(f.x, y, f.z, 40, 12, [0.3, 0.28, 0.26], 0, 0.14); puff(f.x, y, f.z, 34, 10, [1, 0.55, 0.15], 1, 0.14); puff(f.x, y, f.z, 24, 9, W.dust, 0, 0.13); shake = Math.max(shake, near); sound.boom(near); if (f.gone_) return; f.gone_ = true;
  const d = hypot(me.x - f.x, me.y + 0.8 - y, me.z - f.z);
  if (d < reach) { splatScreen(); hurtMe(Math.round(T.dmg * 2.4 * (1 - d / reach * 0.6)), f.x, f.z); }
  if (guest) return;
  for (const c of cars) { const l = hypot(c.x - f.x, c.z - f.z) - 1; if (l < reach && Math.abs(c.y - f.y) < 3 && !(c === car && me.driving)) hurtCar(c, T.dmg * 2.4 * (1 - Math.max(0, l) / reach * 0.6), f.x, f.z); }
  for (const g of [...foes]) {
    const dx = g.x - f.x, dz = g.z - f.z, l = hypot(dx, dz) || 1; if (g === f || g.hp <= 0 || l > reach + TYPES[g.type].girth * g.scale || Math.abs(g.y - f.y) > 4) continue;
    if (mine) { if (damage(g, 150, 'blast', [dx / l, 0, dz / l])) award(TYPES[g.type].worth + 50, 'Chain reaction', 'gold'); } else if (rivals(f, g)) maul(g, T.dmg * 2.4 * (1 - Math.min(1, l / reach) * 0.6), f.x, f.z, f.hp > 0 ? f : null);
  }
}

// Whatever flies circles overhead, then swoops, or does whatever else it's there for
function stepOwl(f, T, dt, d) {
  const x0 = f.x, z0 = f.z, y0 = f.y;
  if (f.dive > 0) {
    f.dive -= dt;
    const x = me.x - f.x, y = me.y + chest() - f.y, z = me.z - f.z, l = hypot(x, y, z) || 0.01, v = 14 * dt;
    f.x += x / l * v; f.y += y / l * v; f.z += z / l * v;
    if (T.boom && l < 1.7 + (me.driving ? 1 : 0)) { f.hp = 0; foes.splice(foes.indexOf(f), 1); explode(f); return; }
    if (l < (me.driving ? 1.9 : 1.1) + 0.25 * f.scale + (victim ? TYPES[victim.type].girth * victim.scale * 0.8 : 0)) { hurtMe(T.dmg, f.x, f.z); puff(f.x, f.y, f.z, 10, 3); f.dive = 0; f.grab = 1.4; }
    else if (blocked(f.x, f.y, f.z) || blocked(f.x + x / l * 0.7 * f.scale, f.y, f.z + z / l * 0.7 * f.scale)) { f.x = x0; f.y = y0; f.z = z0; f.dive = 0; }
    if (f.dive <= 0) f.cool = T.rest * rand(0.8, 1.3);
  } else {
    if (!f.on) wander(f.herd, dt);
    const c = f.on ? me : f.herd, a = Math.atan2(f.z - c.z, f.x - c.x) + 0.5 * (f.phase0 ??= Math.random() < 0.5 ? -1 : 1), R = f.on ? 17 : 11, x = c.x + Math.cos(a) * R - f.x, z = c.z + Math.sin(a) * R - f.z, l = hypot(x, z) || 1;
    const v = f.speed * (f.on || clock < f.herd.hunt ? 1 : 0.7) * dt;
    f.x += x / l * v; f.z += z / l * v;
    const wall = (x, y, z) => blocked(x, y, z) || blocked(x + (x - x0) / (v || 1) * 0.8 * f.scale, y, z + (z - z0) / (v || 1) * 0.8 * f.scale);
    if (wall(f.x, f.y, f.z)) {              // a building: turn back, and climb a bit in case that's the way over
      f.x = x0; f.z = z0; f.lift = clock + 0.8; if (!(clock < f.bankAt)) { f.phase0 *= -1; f.bankAt = clock + 1.6; }
    }
    const high = (clock < f.lift ? 40 : 0) + Math.max(terrain(f.x, f.z), f.on ? me.y : -99) + 8.5 + Math.sin(clock + f.phase) * 1.5;
    const up = clamp(high - f.y, -7 * dt, 7 * dt); if (!blocked(f.x, f.y + up - 0.3, f.z)) f.y += up; else if (up > 0) { f.x += (x0 - c.x) / (hypot(x0 - c.x, z0 - c.z) || 1) * v; f.z += (z0 - c.z) / (hypot(x0 - c.x, z0 - c.z) || 1) * v; if (blocked(f.x, f.y, f.z)) { f.x = x0; f.z = z0; } }
    const busy = f.on && overhead(f, T, dt, d);
    if (f.on && !busy && f.cool <= 0 && d < 30 && foes.reduce((n, g) => n + (g.dive > 0), 0) < (T.pack > 5 ? 4 : 2)) { f.dive = 2.2; if (T.boom) sound.whine(1); else cry(T, 0.6); }        // never more than a couple at once
  }
  unstick(f, 0.5 * f.scale, f.y - 0.3, W.arena, 0.8);
  f.y = Math.max(f.y, terrain(f.x, f.z) + 0.5); f.air = f.y - terrain(f.x, f.z);
  const mx = f.x - x0, mz = f.z - z0; f.vx = mx / dt; f.vz = mz / dt;
  if (hypot(mx, mz) > 1e-4) { const w = Math.atan2(mx, mz); f.yaw += Math.atan2(Math.sin(w - f.yaw), Math.cos(w - f.yaw)) * Math.min(1, dt * 7); }
  f.tilt = lerp(f.tilt || 0, clamp((y0 - f.y) / dt * 0.06, -0.4, 0.9), Math.min(1, dt * 6));
  f.beat = (f.beat || 0) + dt * (f.dive > 0 ? 3 : 9); f.grab = lerp(f.grab || 0, f.dive > 0 && hypot(me.x - f.x, me.y + 1 - f.y, me.z - f.z) < 8 ? 1 : 0, Math.min(1, dt * 7));
}

/* ---------- Giants ---------- */
function ring(x, z, max, dmg) { rings.push({ x, z, r: 1, max, dmg, hit: false }); sound.stomp(); shake = Math.max(shake, clamp(1.4 - hypot(me.x - x, me.z - z) / 45, 0, 1)); puff(x, terrain(x, z) + 0.2, z, 40, 9, W.dust, 0, 0.2); }
// Shockwaves roll outwards along the ground: jump them
function stepRings(dt) {
  for (const q of rings) {
    q.r += (q.v || 13) * dt;
    const d = hypot(me.x - q.x, me.z - q.z);
    if (!q.hit && Math.abs(d - q.r) < 0.7 && (me.driving ? car.ground : me.y - terrain(me.x, me.z) < 0.45)) { q.hit = true; hurtMe(Math.round(q.dmg * (1 - q.r / q.max * 0.5)), q.x, q.z); if (!me.driving && mode === 'playing') { me.vy = 5; me.ground = false; } }
  }
  rings = rings.filter(q => q.r < q.max);
}
function lob(x, y, z, spread, speed, size, dmg, color) { speed *= foeDial.toss;
  const far = hypot(me.x - x, me.z - z) / speed, tx = me.x + me.vx * far * 0.7 + rand(-spread, spread), tz = me.z + me.vz * far * 0.7 + rand(-spread, spread), time = Math.max(0.3, hypot(tx - x, tz - z) / speed);
  balls.push({ x, y, z, vx: (tx - x) / time, vz: (tz - z) / time, vy: (me.y + 0.8 - y) / time + 4.5 * time, r: size, dmg, t: 0, color });
}
function stepGiant(f, T, dt, d, dx, dz) {
  const S = f.scale, set = state => { f.state = state; f.st = 0; f.struck = false; };
  f.hurt = Math.max(0, f.hurt - dt * 3); f.st += dt; f.cool -= dt;
  const apart = () => {                                  // you can't stand inside one
    const px = me.x - f.x, pz = me.z - f.z, l = hypot(px, pz) || 0.01, room = T.girth * S * 0.9 + 0.4;
    if (!me.driving && l < room && Math.abs(f.air) < 1.5 && me.y - f.y < T.mid * 2 * S) { me.x += px / l * (room - l); me.z += pz / l * (room - l); }
  };
  if (W.lab) {                                           // on show: stands there, and the lorry keeps changing its mind
    f.awake = false; f.air = 0; f.y = terrain(f.x, f.z);
    const goal = Math.floor(clock / 9) % 2; f.state = goal ? 'stand' : 'truck'; f.morph += clamp(goal - f.morph, -dt / 1.3, dt / 1.3);
    apart(); return;
  }
  if (!f.awake && d < T.sight && !(me.on.camo > 0)) { f.awake = true; f.cool = 1.5; sound.horn(); }
  if (f.awake && (d > T.sight * 1.5 || me.on.camo > 0)) { f.awake = false; f.goalAt = -1; }
  if (!f.awake && (f.goalAt < clock || hypot(f.gx - f.x, f.gz - f.z) < 8)) { const a = rand(0, TAU), q = Math.sqrt(Math.random()) * (W.arena - 25); f.gx = Math.cos(a) * q; f.gz = Math.sin(a) * q; f.goalAt = clock + 60; }
  const tx = f.awake ? dx : f.gx - f.x, tz = f.awake ? dz : f.gz - f.z, round = inTown(f.x, f.z) ? streets(f, f.x + tx, f.z + tz) : null, want = (round ? Math.atan2(round[0], round[1]) : Math.atan2(tx, tz)) + (clock < f.skirt ? (f.way || 1) * 1.35 : 0);       // up against a building: go round it
  const turn = rate => { const a = Math.atan2(Math.sin(want - f.yaw), Math.cos(want - f.yaw)); f.yaw += clamp(a, -rate * dt, rate * dt); return Math.abs(a); };
  const go = v => { f.x += Math.sin(f.yaw) * v * dt; f.z += Math.cos(f.yaw) * v * dt; f.phase += v * dt / S * 0.55; };
  const bump = (reach, dmg) => { if (!f.struck && d < reach + (me.driving ? 1 : 0) && Math.abs(me.y - f.y) < 3) { f.struck = true; f.atk = BLOW; hurtMe(dmg, f.x, f.z); sound.crash(1); } };
  const at = (along, across, y) => [f.x + Math.sin(f.yaw) * along * S + Math.cos(f.yaw) * across * S, f.y + y * S, f.z + Math.cos(f.yaw) * along * S - Math.sin(f.yaw) * across * S];

  {
    const goal = f.state === 'truck' ? 0 : 1;
    if (f.morph !== goal) {                              // folding up or unfolding: sparks, noise, no moving
      f.morph += clamp(goal - f.morph, -dt / 1.3, dt / 1.3); f.st = 0; f.cool = Math.max(f.cool, 0.8);
      if (Math.random() < 0.3) puff(f.x + rand(-2, 2), f.y + rand(1, 7), f.z + rand(-2, 2), 3, 5, [1, 0.7, 0.2], 1, 0.08);
    } else if (f.state === 'truck') {
      const off = f.awake && d < 13 ? 9 : turn((f.awake ? 1.3 : 0.8) * (inTown(f.x, f.z) ? 2 : 1));
      go(inTown(f.x, f.z) && off > 0.3 && off < 9 ? 5 : f.awake ? (off < 0.8 || off === 9 ? 18 : 9) : 10);
      if (Math.random() < 0.4) puff(...at(-4, rand(-1.5, 1.5), 0.3), 2, 4, W.dust, 0, 0.14);
      if (Math.random() < 0.12) puff(...at(-4.3, rand(-1, 1), 1.8), 1, 2, T.scarf, 0.3, 0.16);
      if (f.awake) {
        bump(3.3 * S, T.dmg); if (d < 14) f.close = true;
        if (f.st > 9 || f.struck || (f.close && d > 20)) { if (d < 60) { f.close = false; set('stand'); sound.shift(); } }
      }
    } else if (!f.awake || (f.st > 20 && f.state === 'stand') || (d > 75 && f.state === 'stand')) { set('truck'); sound.shift(); }
    else if (f.state === 'stomp') {
      if (f.st > 1.05) { ring(...[at(1.5, 1, 0)].map(q => [q[0], q[2]])[0], 19 * S, T.dmg); const t = f.since; set('stand'); f.st = t; f.cool = T.rest; }
    } else if (f.state === 'spew') {
      turn(1.2);
      if ((f.next -= dt) <= 0) { f.next = 0.13; const m = at(1.7, rand(-0.8, 0.8), 7.4); lob(...m, 5, 21, rand(0.28, 0.5), 9, T.scarf); puff(...m, 3, 4, T.scarf, 0.3, 0.14); sound.flump(0.3); }
      if (f.st > 1.9) { const t = f.since; set('stand'); f.st = t; f.cool = T.rest; loadUp(f, 1.9); }
    } else {
      turn(0.9); const was = Math.floor(f.phase / Math.PI); if (d > 7 * S) go(4.6);
      if (Math.floor(f.phase / Math.PI) !== was) { hiss(300, 60, 0.3, clamp(24 / d, 0.05, 0.7)); shake = Math.max(shake, clamp(0.5 - d / 70, 0, 0.5)); }
      if (f.cool <= 0) { const t = f.st; if (d < 13 * S) { set('stomp'); f.since = t; sound.aim(); } else if (d < 70) { set('spew'); f.since = t; f.next = 0.5; sound.growl(1); } }
    }
  }
  const edge = hypot(f.x, f.z), most = W.arena - 5; if (edge > most) { f.x *= most / edge; f.z *= most / edge; }
  {               // too big for the shops, but wades through the traffic. Out of town it shoves past trees as well
    const feet = terrain(f.x, f.z) + 1.6 + (inTown(f.x, f.z) ? 2 : 0), wild = !inTown(f.x, f.z), body = unstick(f, Math.min(4, T.girth * S * 0.85), feet, W.arena, 3, wild), head = headClear(f, T.nose * S * 0.85, feet, wild);
    if ((body || head) && wild) { if (!(clock < f.skirt)) f.way = Math.sin(want - Math.atan2(f.x - f.wasX, f.z - f.wasZ)) > 0 ? -1 : 1; f.skirt = clock + 0.9; }
  }
  f.wasX = f.x; f.wasZ = f.z;
  f.y = terrain(f.x, f.z) + f.air;
  apart();
}

// Snipers: a laser swings on to you, locks where you're standing, and fires along that line a second later (`lock` in DIFFICULTY). Move once it stops.
const muzzle = f => gunAt(f);
function foxAim(f, T, dt) {
  const lead = 1 / 8;                                    // makes up for how far the laser trails behind you, so it locks right on you
  f.aim -= dt;
  if (f.aim > foeDial.lock) { const k = 1 - Math.exp(-8 * dt); f.ax += (me.x + me.vx * lead - f.ax) * k; f.ay += (me.y + chest() - f.ay) * k; f.az += (me.z + me.vz * lead - f.az) * k; }
  else if (!f.locked) { f.locked = true; sound.lock(); }
  if (f.aim > 0) return;
  const o = muzzle(f), v = [f.ax - o[0], f.ay - o[1], f.az - o[2]], l = hypot(...v), d = v.map(q => q / l), wall = rayWorld(o, d, 220);
  const c = [me.x - o[0], me.y + (me.driving ? 0.6 : chest() - 0.1) - o[1], me.z - o[2]], t = c[0] * d[0] + c[1] * d[1] + c[2] * d[2], miss = hypot(c[0] - d[0] * t, (c[1] - d[1] * t) * (me.driving ? 1 : 0.6), c[2] - d[2] * t);
  const hit = t > 0 && t < wall + 0.5 && miss < (me.driving ? 1.4 : 0.6), end = hit ? t : wall;
  tracer(o, o.map((q, i) => q + d[i] * end), ARMS.bolt, [1, 0.25, 0.16], true);
  sound.crack(clamp(60 / l, 0.35, 1)); f.shotAt = clock; f.flash = 1;
  if (hit) hurtMe(T.dmg, f.x, f.z); else puff(...o.map((q, i) => q + d[i] * end), 10, 3);
  f.aim = 0; f.locked = false;
  if (Math.random() < 0.4 && (f.again = (f.again || 0) + 1) < 3) { f.aim = foeDial.lock + foeDial.hone / 2; f.load = f.loadFor = 0.62; f.jobs = 0; f.snap = true; } else { f.again = 0; f.cool = T.rest * rand(0.35, 0.65); f.dodge = 0.7; f.side = Math.random() < 0.5 ? -1 : 1; f.snap = false; loadUp(f, 1.9, 0.95); }     // follow-up shots, then a new spot
}

// Has its turn against somebody else, who stands in for you while it does
function against(f, g, run) {
  if (!g) { run(); return; } const was = shake; own = me; victim = g; actor = f; me = standIn(g); const far = farOff(f); muffle = clamp(12 / far, 0.03, 1);
  try { run(); } finally { me = own; own = victim = actor = null; muffle = 1; shake = Math.min(shake, was + clamp(0.5 - far / 40, 0, 0.5)); }
}
function stepFoes(real) {
  stepDues(); if (!W.lab) stepWild();
  for (const f of foes) { const T = TYPES[f.type]; f.wide = T.flies || T.still || T.wet || T.air || f.air > 2.5 || f.air < -1 ? 0 : T.girth * f.scale * 1.15; }        // the room each takes up on the ground
  for (const f of [...foes]) {
    if (f.hp <= 0) continue; if (chase) chase(f); const T = TYPES[f.type];
    let dt = real; if (f.slow > 0) { f.slow -= real; dt *= T.roam ? Math.max(0.7, f.slowBy) : f.slowBy; }       // slowed: everything it does takes longer
    if (ailing(f, T, dt)) continue; choosePrey(f, T, hypot(me.x - f.x, me.z - f.z)); const was = f.on; if (f.prey) f.on = true; against(f, f.prey, () => turnOf(f, T, dt)); if (f.prey) f.on = was;
  }
}
// On fire, stopped dead, or on your side: true if that's all it's doing this turn
function ailing(f, T, dt) {
  if (f.burn > 0) {
    f.burn -= dt; if (Math.random() < 0.3) puff(f.x, f.y + T.mid * f.scale, f.z, 1, 2.5, [1, rand(0.35, 0.7), 0.1], 1, 0.1);
    if ((f.burnAt = (f.burnAt || 0) - dt) <= 0) { f.burnAt = 0.3; if (damage(f, 16 * extra(f), 'blast', [0, 0, 0])) { award(T.worth + 25, 'Roasted'); return true; } }
  }
  if (f.stalled > 0) {                                   // no moves, no fuse
    f.stalled -= dt; f.hurt = 0; f.aim = f.wind = f.dive = f.slide = f.atk = f.shots = 0; f.locked = false; f.rise = 0;
    if (!T.wet && !T.air) { const g = floorAt(f.x, f.z, f.y) + (T.flies ? 0.35 * f.scale : 0); f.y = Math.max(g, f.y - 12 * dt); f.air = T.flies ? f.y - terrain(f.x, f.z) : 0; }
    if (f.stalled <= 0) { f.spiked = false; puff(f.x, f.y + 0.6, f.z, 14, 4, [0.7, 0.9, 1], 0.3, 0.08); f.cool = 1; }
    return true;
  }
  if (f.turned > 0) { stepTurned(f, T, dt); return true; }
  return false;
}
function turnOf(f, T, dt) {
  const dx = me.x - f.x, dz = me.z - f.z, raw = hypot(dx, dz) || 0.01, d = victim ? Math.max(0.01, raw - TYPES[victim.type].girth * victim.scale * 0.9) : raw, near = (me.driving ? 1.7 : 1) + T.nose * f.scale;
  if (T.roam && !soldierly(T)) { if (T.kind === 'lorry') stepGiant(f, T, dt, d, dx, dz); else stepHeavy(f, T, dt, d, dx, dz); return; }
  f.hurt = Math.max(0, f.hurt - dt * 4); f.cool -= dt * config.temper * foeDial.rate; f.peck -= dt * config.temper * foeDial.rate; f.dodge -= dt; f.st += dt; if (!T.still) f.awake = f.on; if (T.still) { stepStill(f, T, dt, d); return; } stepLoad(f, T, dt, farOff(f));
  if (f.atk > 0) {
    f.atk += dt;
    if (!f.struck && f.atk > BLOW && f.atk < BLOW + 0.17 && d < near + 0.45 && Math.abs(me.y - f.y) < 1.6 * Math.max(0.8, f.scale) && bite(Math.ceil(T.dmg * 0.65), f)) f.struck = true;
    if (f.atk > BLOW_END) { f.atk = 0; if (!f.struck) f.peck = Math.min(f.peck, 0.1); }
  }
  if (T.kind === 'swims') { if (W.lab) f.y = terrain(f.x, f.z) + 1; else stepSwimmer(f, T, dt, d, dx, dz); return; }
  if (!victim) track(f, T, d);
  if (!W.lab && !victim && !f.on && !T.roam && !f.loose && d > (hunt.lonely ? me.driving ? 120 : 105 : me.driving ? 210 : 165)) {           // a long way off and calm: the herd turns up somewhere else, still minding its own business
    const h = f.herd; if (clock - h.moved > 4) { const a = haunt(TYPES[h.kind]); Object.assign(h, { x: a.x, z: a.z, gx: a.x, gz: a.z, rest: rand(0, 2), moved: clock }); }
    for (let t = 0; t < 8; t++) { f.x = h.x + rand(-2, 2); f.z = h.z + rand(-2, 2); if (!blocked(f.x, terrain(f.x, f.z) + 0.6, f.z)) break; }
    f.base = undefined; f.y = terrain(f.x, f.z) + f.air; f.slide = f.aim = f.dive = f.shots = 0; f.locked = false; f.post = null; puff(f.x, f.y + 0.3, f.z, 14, 3);
    return;
  }
  if (f.held > 0) { f.held -= dt; if (f.held <= 0) f.air = Math.max(0, T.flies ? f.y - terrain(f.x, f.z) : 0); return; }      // caught in a vortex
  if (f.shove > 0.3) { f.x += f.sx * f.shove * dt; f.z += f.sz * f.shove * dt; f.shove *= Math.exp(-3.5 * dt); }
  if (T.kind === 'wheels') { stepWheels(f, T, dt, d, dx, dz); return; }
  if (T.flies) { stepOwl(f, T, dt, d); return; }
  f.lx = f.x; f.lz = f.z;
  let vx = 0, vz = 0; const soldier = soldierly(T), away = soldier || f.on ? null : flee(f, T, d, dx, dz);
  if (soldier && (f.on || f.chute || f.air > 0) && !W.lab) { [vx, vz] = march(f, T, dt, d, dx, dz); if (f.turned > 0) return; }
  else if (f.fuse > 0) {                                 // about to pop: flashes, then bang
    if (Math.floor(f.fuse / 0.16) !== Math.floor((f.fuse - dt) / 0.16)) sound.lock();
    f.fuse -= dt; f.hurt = Math.sin(f.fuse * 40) > 0 ? 1 : 0; f.flap = 2.2;
    if (f.fuse <= 0) { f.hp = 0; foes.splice(foes.indexOf(f), 1); explode(f); return; }
  } else if (f.slide > 0) {                              // head down: fast and straight
    const dash = (T.body === 'bear' ? 11.5 : 13) * Math.min(1.25, foeDial.feet);
    f.slide -= dt; vx = f.dx * dash; vz = f.dz * dash;
    if (Math.random() < 0.5) puff(f.x, f.y + 0.1, f.z, 1, 2);
    if (d < (me.driving ? 1.6 : 0.8) + T.nose * f.scale && me.y - f.y < 0.9 * f.scale && me.y - f.y > -1.5) { hurtMe(Math.round(T.dmg * 1.5), f.x, f.z); f.slide = 0; f.cool = T.rest + 1; f.atk = BLOW; f.struck = true; }
    if (f.slide <= 0) f.cool = Math.max(f.cool, T.rest * rand(0.8, 1.3));
  } else if (f.air > 0) {                                // mid-leap
    f.rise -= 16 * dt; f.air += f.rise * dt; vx = f.dx * f.hopV; vz = f.dz * f.hopV; f.flap = 1.8;
    if (f.air <= 0) {
      f.air = 0; f.cool = T.rest * rand(0.8, 1.3); puff(f.x, terrain(f.x, f.z) + 0.1, f.z, 10 * f.scale, 3 + f.scale); sound.flump(0.4);
      if (d < 4 + f.scale) { f.atk = BLOW; f.struck = true; }
      if (d < 0.9 + 0.75 * f.scale && Math.abs(me.y - f.y) < 1.2) bite(Math.round(T.dmg * 1.3), f);
    }
  } else if (away) {                                     // off
    vx = away[0] * f.speed * away[2]; vz = away[1] * f.speed * away[2]; if (f.dodge > 0) [vx, vz] = [vx * 0.35 - away[1] * f.side * f.speed, vz * 0.35 + away[0] * f.side * f.speed]; const w = Math.atan2(vx, vz); f.yaw += Math.atan2(Math.sin(w - f.yaw), Math.cos(w - f.yaw)) * Math.min(1, dt * 7);
    if (f.dash && d < near && !(clock < f.ramAt)) { f.ramAt = clock + 1; hurtMe(T.dmg, f.x, f.z); } if (f.dash) { f.herd.x = f.herd.gx = f.x; f.herd.z = f.herd.gz = f.z; }
  } else if (!f.on) {                                    // strolling along with the herd
    wander(f.herd, dt); if (soldier) { f.gunup = false; f.duck = !!T.hides; f.aim = f.shots = 0; f.state = 'walk'; f.noticed = 0; }
    const a = f.phase0 * 7, o = W.lab ? 0 : 1.5 + (f.phase0 * 3) % 5, tx = f.herd.x + Math.cos(a) * o - f.x, tz = f.herd.z + Math.sin(a) * o - f.z, l = hypot(tx, tz) || 0.01;
    if (l > 1.2) f.strolling = true; else if (l < 0.4) f.strolling = false; if (T.hides && !(clock < f.herd.hunt)) f.strolling = false;
    const out = f.strolling && f.herd.x !== undefined && (padAt(f.x, f.z) || denAt(f.x, f.z) || parkAt(f.x, f.z)) && wayTo(f, { x: f.herd.x, y: terrain(f.herd.x, f.herd.z), z: f.herd.z }); f.inward = !!out;
    if (out) { vx = out[0] * 3; vz = out[1] * 3; f.yaw = Math.atan2(vx, vz); if (f.dodge > 0) { vx += -out[1] * f.side * 3; vz += out[0] * f.side * 3; } }       // wandered indoors: find the way out again
    else if (f.strolling) {
      const k = clock < f.herd.hunt ? Math.min(f.speed * (l > 6 ? 1.5 : 0.95), l > 3 ? 9 : 4.5) : Math.min(f.speed * 0.6, l > 12 ? 3.6 : 2.2), side = f.dodge > 0 ? f.side : 0, go = f.dodge > 0 ? 0.3 : 1, w = Math.atan2(tx, tz);
      vx = (tx / l * go - tz / l * side) * k; vz = (tz / l * go + tx / l * side) * k;
      f.yaw += Math.atan2(Math.sin(w - f.yaw), Math.cos(w - f.yaw)) * Math.min(1, dt * 3);
    } else if (W.lab) { const w = (f.herd.yaw ?? f.yaw) + Math.sin(clock * 0.7 + f.phase0 * 5) * 0.4 - f.yaw; f.yaw += Math.atan2(Math.sin(w), Math.cos(w)) * Math.min(1, dt * 3); }
    else f.yaw += Math.sin(clock * 0.7 + f.phase0 * 5) * 0.5 * dt;       // having a look round
  } else {
    const block = inTown(f.x, f.z) && !(f.aim > 0) && !padAt(f.x, f.z) && !byPark(f, me) ? streets(f, me.x, me.z) : null, way = block || (T.girth * f.scale > 1.7 ? null : wayTo(f, me)), wanted = way ? Math.atan2(way[0], way[1]) : Math.atan2(dx, dz), level = Math.abs(me.y - f.y) < 2.6 * Math.max(1, f.scale); f.inward = !!way && !block;
    f.yaw += Math.atan2(Math.sin(wanted - f.yaw), Math.cos(wanted - f.yaw)) * Math.min(1, dt * 6);
    let go = 1, side = 0;
    if (T.gun && !soldier) gunfire(f, T, dt, [f.x + Math.sin(f.yaw) * 0.5 * f.scale, f.y + 1.18 * f.scale, f.z + Math.cos(f.yaw) * 0.5 * f.scale], sees(f, 1.1 * f.scale) && clock > f.noticed && d > 3.5 && d < 30);
    if (T.kind === 'spitter') { go = d > 19 ? 1 : d < 9 ? -0.7 : 0; side = d <= 19 ? Math.sin(clock * 0.6 + f.phase) * 0.8 : 0; if (block === null && inTown(f.x, f.z) && f.hid && d > 5) { go = 1; side = 0; } }
    if (T.kind === 'mob') side = Math.sin(clock * 1.7 + f.phase0) * 0.4;
    if (T.wary) dogged(f, T, d); const shyly = T.wary && !(f.plan && f.plan !== 'bluff');
    if (T.kind === 'wolf' && (f.cool > 0 || shyly) && d < 13) { go = f.plan === 'bluff' && d > 4.5 ? 0.8 : d < 7 ? -0.4 : 0.15; side = (f.phase0 > Math.PI ? 1 : -1) * (f.plan === 'bluff' ? 0.3 : T.wary ? 0.7 : 1); }
    if (T.kind === 'raptor') { const behind = -(dx * Math.sin(ears().yaw || 0) + dz * Math.cos(ears().yaw || 0)) / raw, way = f.phase0 > Math.PI ? 1 : -1; if (d > 13) side = way * (d < 40 ? 0.75 : 0.25); else if (f.cool > 0) { go = d < 6 ? -0.3 : 0.2; side = way * (behind > 0.6 ? 0.25 : 1.1); } }        // wide of you, and round the back
    if (T.kind === 'boar' && f.cool > 0 && d < 9) { go = d < 5 && f.peck > 0 ? -0.35 : 0.5; side = f.phase0 > Math.PI ? 0.7 : -0.7; }
    if (T.kind === 'bomb' && !(clock < f.beepAt)) { f.beepAt = clock + clamp(d / 28, 0.1, 1); f.beeps = clock; sound.beep(clamp(9 / farOff(f), 0, 1)); }
    if (f.wind > 0) {                                    // rears back, then lets go
      f.wind -= dt; go = side = 0; f.flap = 2.4;
      if (f.wind <= 0) { for (let i = 0; i < T.shots; i++) throwBall(f, T.shots > 1 ? 0.8 + T.shots * 0.3 : 0.8); f.cool = T.rest * rand(0.8, 1.4); loadUp(f, 1.5); }
    } else if (f.cool <= 0 && !way && (!T.wary || f.plan === 'leap') && makeMove(f, T, d, dx, dz)) f.plan = null;
    if (level && d < near + (T.boom ? T.trigger || 0.8 : 0)) {
      go = 0;
      if (T.boom) { f.fuse = T.fuse || 0.7; if (T.id === 'postie') pop(pick(['Nigel: "Special delivery!"', 'Nigel: "Sign here!"', 'Nigel: "Handle with care!"'])); }
      else if (!shyly && f.peck <= 0 && Math.abs(me.y - f.y) < 1.6 * Math.max(0.8, f.scale)) { if (!(f.atk > 0)) { f.atk = 0.001; f.struck = false; f.peck = 0.9; } }
    }
    if (f.dodge > 0) { side = f.side; go *= 0.3; }       // walk around whatever is in the way
    const pace = f.speed;
    if (way && f.wind <= 0 && f.fuse <= 0) { side = f.dodge > 0 ? f.side : 0; go = side ? 0.35 : 1; vx = (way[0] * go - way[1] * side) * pace; vz = (way[1] * go + way[0] * side) * pace; }
    else { vx = (dx / raw * go - dz / raw * side) * pace; vz = (dz / raw * go + dx / raw * side) * pace; }
  }
  f.x += vx * dt; f.z += vz * dt;
  for (const g of foes) {                              // personal space
    const ex = f.x - g.x, ez = f.z - g.z, gap = f.wide + g.wide, q = ex * ex + ez * ez;
    if (q < gap * gap && g !== f && g.wide) { const e = Math.sqrt(q) || 0.01; f.x += ex / e * (gap - e) * 0.5; f.z += ez / e * (gap - e) * 0.5; }
  }
  const gx = f.x - me.x, gz = f.z - me.z, g = hypot(gx, gz) || 0.01, room = 0.55 + T.nose * f.scale;
  if (!me.driving && !victim && g < room && f.air <= 0 && me.y - f.y < 1.2 * f.scale) { const k = Math.min(room - g, 6 * dt); f.x += gx / g * k; f.z += gz / g * k; }     // keeps its face out of yours
  const atCar = pushFromCar(f, T.girth * f.scale);
  const wide = T.girth * f.scale, tight = wide <= 1.7 && (padAt(f.x, f.z) || f.inward);       // breathe in: doors and stairs are narrow
  const r0 = tight ? Math.min(0.42, wide) : wide, long = T.nose * f.scale * 0.85, bumped = long > r0 && headClear(f, long, f.inward && (f.stairs || parkAt(f.x, f.z)) ? f.y + long * 0.85 : f.y);        // on stairs, the head's over the steps ahead
  f.bumped = unstick(f, r0, f.y) || bumped; if (f.bumped || (atCar && !me.driving)) {
    if (f.slide > 0) { f.slide = 0; f.cool = T.rest; puff(f.x, f.y + 0.4, f.z, 16, 4); sound.flump(0.5); }
    else if (f.dodge <= 0) { if (clock - (f.dodgedAt ?? -9) > 3 || (tight && Math.random() < 0.3)) f.side = Math.random() < 0.5 ? -1 : 1; f.dodgedAt = clock; f.dodge = tight ? rand(0.25, 0.6) : rand(0.6, 1.2); }      // keeps going the same way round something big
  }
  const under = terrain(f.x, f.z); if (f.air > 0 && soldier) { const y = (f.base ?? under) + f.air; f.base = Math.max(under, floorAt(f.x, f.z, y)); f.air = Math.max(0.001, y - f.base); }        // over a roof is as good as over the ground
  const stand = floorAt(f.x, f.z, Math.max(f.base ?? under, under));
  f.base = Math.max(stand, (f.base ?? under) - 14 * dt); f.y = f.base + f.air;
  const moved = hypot(f.x - f.lx, f.z - f.lz); f.pace = lerp(f.pace || 0, clamp(moved / dt / Math.max(3, f.speed * 0.8), 0, 1), Math.min(1, dt * 8));
  f.phase += moved * (T.dino ? strideOf(T) : 4.2) / f.scale; f.flap = lerp(f.flap, moved > 0.005 ? 0.35 : 0.1, Math.min(1, dt * 6));
}

function damage(f, amount, how, dir) {
  if (f.hp <= 0 || (f.turned > 0 && how !== 'nuke')) return false;
  if (how === 'saber' || how === 'bat' || how === 'car') amount *= extra(f);
  if (me?.cig > 0 && (how === 'shot' || how === 'blast')) amount *= config.rush.hurt;
  if (f.owed !== undefined && !(f.stalled > 0)) delete f.owed; if (f.owed !== undefined && how !== 'nuke') { f.owed += amount * (how === 'shot' && blow?.part === 0 && TYPES[f.type].weak || 1); f.hurt = 0.6; return false; }        // time's stopped for them, so it waits: see stepFields
  const S = via, big = S && S.tier > 4, kind = proc(S, f); via = null;       // whatever the effect does mustn't set off another
  if (kind) announce(kind, f, big);
  if (kind === 'mutiny') { turnCoat(f, big); via = S; return false; }
  if (kind === 'lock') spikeUp(f, big);
  const dead = wound(f, amount, how, dir); if (CAST[kind]) CAST[kind](f, big); if (dead && S && S.fx === 'vamp') drain(f, big);
  via = S; return dead;
}
// Gone, leaving a body behind
const tipsOver = T => T.roam || T.heavy || T.kind === 'wheels';
function felled(f, how, dir) {
  foes.splice(foes.indexOf(f), 1); const T = TYPES[f.type]; if (f.swapped) return;
  const y = f.y, look = { type: f.type, scale: f.scale, yaw: f.yaw, slide: f.slide > 0, rider: f.rider, gone: true, phase0: f.phase0, n: f.n };
  const fling = how === 'saber' ? 2.5 : how === 'bat' ? 17 : how === 'sonic' || how === 'nuke' ? 24 : how === 'car' ? 4 + (car ? hypot(car.vx, car.vz) : 10) * 0.6 : soldierly(T) ? 3.5 : 7;
  const body = part => ({ ...look, part, x: f.x, y, z: f.z, vx: dir[0] * fling + rand(-1, 1), vy: part === 'low' ? 1 : how === 'shot' && soldierly(T) ? rand(1, 2.5) : rand(4, 6.5), vz: dir[2] * fling + rand(-1, 1),
    pitch: 0, spin: part === 'low' ? rand(-1, 1) : rand(5, 9) * (Math.random() < 0.5 ? -1 : 1), t: 0 });
  if (T.still) puff(f.x, y + 0.5, f.z, 10, 5, [1, 0.7, 0.3], 1, 0.06); else if (tipsOver(T) && !soldierly(T)) topple(f, how); else { if (how === 'saber') corpses.push(body('top'), body('low')); else corpses.push(body('all')); if (T.roam) prizes(f, T, how); }
  if (T.still) return; puff(f.x, y + 0.8 * f.scale, f.z, Math.min(40, 20 * f.scale), 5, T.coat); if (how !== 'rival' || farOff(f) < 30) groan(T, 1);
}
// dealt: that's what it comes to, with everything below allowed for already
function wound(f, amount, how, dir, dealt) {
  const T = TYPES[f.type], part = how === 'shot' && blow ? blow.part : undefined, along = dir[0] * Math.sin(f.yaw) + dir[2] * Math.cos(f.yaw), onTop = T.kit?.rider && f.rider !== false && part === 0;
  if (!dealt && how !== 'nuke') {
    const ping = () => { if (clock - (f.pingAt ?? -9) > 0.1) { f.pingAt = clock; sound.clank(); puff(f.x + Math.sin(f.yaw) * 0.8, f.y + T.mid * f.scale, f.z + Math.cos(f.yaw) * 0.8, 4, 4, [1, 0.8, 0.3], 1, 0.05); } };
    if (f.stalled > 0) amount *= 2;
    // Armour on the front, or all over. A shield doesn't reach the ground, and nobody's weak spot is on the front of their armour
    if (T.armour && how === 'shot' && !(f.stalled > 0) && !onTop && along < -0.35 && !(T.kit?.shield && part === 2)) { amount *= T.armour; ping(); }
    else if (T.weak && part === 0) { amount *= T.weak; f.sore = clock; }
    else if (T.plated && !onTop) { amount *= T.plated; if (how === 'shot') ping(); }
    if (T.kit?.jugger && f.hp > f.max * 0.5) { amount *= 0.65; ping(); }
    if (T.tank && how === 'shot' && part === 1 && along > 0.3) amount = 1e5;
  }
  const giant = T.roam, tanks = T.tank && how === 'shot' && amount >= 1e5; if (guest) tellHit(f, amount, how, dir, part === 0);
  if (!guest && T.kit?.rider && f.rider !== false) { if (onTop) { f.crew = (f.crew ?? f.max * 0.22) - amount; if (f.crew <= 0) unseat(f, T); amount *= 0.4; } else if (dealt && f.hp < f.max * 0.5) unseat(f, T); }
  f.hp -= amount; f.hurt = giant ? 0.3 : 1; if (part !== undefined) f.hitPart = part; upset(f); for (const g of foes) if (T.calm && g.herd === f.herd) upset(g);
  f.prey = null; f.grudge = clock + 3; f.preyAt = clock + 3; if (T.hides) f.sprung = true; if (T.shy) f.scared = clock + 5;
  if (giant && !soldierly(T)) { if (!(me.on.camo > 0)) f.awake = true; }
  else { lockOn(f); for (const g of foes) if (g.herd === f.herd && !g.on && hypot(g.x - f.x, g.z - f.z) < 12) { g.grudge = clock + 3; lockOn(g); } }
  puff(f.x, f.y + Math.max(0.3, T.mid) * f.scale, f.z, 8, 3.5, T.coat);
  if (f.hp > 0) { if (clock - (f.yelpAt ?? -9) > (giant ? 0.5 : 0.25)) { f.yelpAt = clock; groan(T, giant ? 0.4 : 0.55); } return false; }
  if (!guest) lost(f, how); felled(f, how, dir); if (!guest && !giant && !f.risen && !f.loose && !T.boom && !T.heavy && !T.flies && !T.still && !W.lab && Math.random() < foeDial.rise) grave.push({ type: f.type, x: f.x, z: f.z, at: clock + rand(12, 25) });
  stats.kills++; if (mode === 'playing' && how !== 'nuke' && !T.still) decorate(f, how); if (f.spiked && f.stalled > 0) shatter(f.x, f.y, f.z, 5, false);
  if (corpses.length > 45) corpses.splice(corpses.findIndex(c => !c.wreck), 1);
  if (mode === 'playing') {                              // every kill keeps you going a little longer
    me.hp = Math.min(100, me.hp + 2);
    for (const c of CLASSES) { const A = me.arms[c], G = A && ARMS[A.id]; if (G && G.spare && c !== 'Wonder' && c === gun.cls) A.spare = Math.min(G.spare, A.spare + Math.ceil(G.mag * 0.1 * foeDial.scrap)); }
  }
  if (!giant && !T.still && Math.random() < 0.04) dropChest(f.x + 0.8, f.z, false);
  stats.combo = clock - stats.comboAt < 4 ? Math.min(config.combo, stats.combo + 1) : 1; stats.comboAt = clock;
  if ((T.boom || tanks) && !guest) explode(f, true);
  if (T.boss) banner(`${T.name} removed`, 'This result is no longer available');
  return true;
}
// The rider's gone, and the bear never liked any of them
// What's left of them comes off the back
function thrown(f, T) {
  const type = ['officer', 'rifle'].find(id => TYPES[id]); if (!type) return; const away = Math.random() < 0.5 ? -1 : 1, s = Math.sin(f.yaw), c = Math.cos(f.yaw);
  corpses.push({ type, scale: 1.05, yaw: f.yaw, gone: true, phase0: f.phase0, part: 'all', x: f.x, y: f.y + 1.45 * f.scale, z: f.z, vx: c * away * 3.4 - s * 1.5, vy: 3.2, vz: -s * away * 3.4 - c * 1.5, pitch: 0, spin: -5, t: 0 });
}
function unseat(f, T) { f.rider = false; thrown(f, T); f.team = 'wild'; f.aim = f.shots = 0; f.preyAt = 0; pop('Rider down. The bear is its own boss now', 'gold'); sound.growl(1); }
function prizes(f, T, how) { if (how === 'rival') return; const n = W.bosses.includes(T) || T.id === 'slop' ? 2 : 1; for (let i = 0; i < n; i++) dropChest(f.x + rand(-3, 3), f.z + rand(-3, 3), true); }
// Big things don't fly off: they go over like a tree
function topple(f, how) {
  const T = TYPES[f.type], near = clamp(1.3 - farOff(f) / 60, 0, 1); corpses.push({ type: f.type, scale: f.scale, yaw: f.yaw, morph: f.morph, rider: false, tailless: f.tailless || T.kind === 'heli', lame: f.lame, wheels: f.wheels, stolen: true, gone: true, wreck: true, x: f.x, y: f.y, z: f.z, vy: 0, t: 0, phase: f.phase });
  if (T.roam) sound.horn(); if (near > 0.1) { sound.stomp(); if (!T.dino && !soldierly(T) && T.body !== 'bear' && T.body !== 'wolf') sound.boom(near); } shake = Math.max(shake, near);
  for (let i = 0; i < (T.roam ? 3 : 2); i++) puff(f.x + rand(-2, 2), f.y + rand(1, 3), f.z + rand(-2, 2), 26, 9, i ? T.coat : [1, 0.6, 0.2], i || T.dino ? 0 : 1, 0.2);
  if (T.roam) prizes(f, T, how);
}

// Darkest mode only: back up where they fell. Not right on top of anybody, and never the same one twice
let grave = [];
function rise() {
  const i = grave.findIndex(g => clock > g.at && hypot(g.x - me.x, g.z - me.z) > 9); if (i < 0) return;
  const [g] = grave.splice(i, 1); if (isSniper(g.type) && sniping() >= config.snipers) return; spawn(g.type, g); foes[foes.length - 1].risen = true;
}
// The start of a game: nothing left over from the last one, and an alarm by anywhere the army would mind you going
function clearOut() {
  blowAt = spits = 0; landing = []; grave = []; dues = []; wounded = []; clouds = []; happening = null; wildAt = clock + 0.5; let n = 0;
  for (const s of W.sites) if (/airport|bunker/.test(s.kind) && n < 4) for (let i = 0; i < 24; i++) { const a = i * 2.4, r = Math.max(s.ex || 6, s.ez || 6) * (0.75 + i * 0.03), x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r; if (blocked(x, terrain(x, z) + 1, z) || denAt(x, z) || hypot(x, z) > W.arena - 6) continue; spawn('siren', { x, z }); foes[foes.length - 1].loose = true; n++; break; }
}
function stepWave(dt) {
  stepMedals(); if (W.lab) { stepLab(dt); return; } if (!wave.set) { wave.set = true; clearOut(); } stepVolcano(dt);
  if (grave.length && foes.length < W.most) rise(); if (happening && clock > happening.at) happen(happening.what);
  const small = foes.reduce((n, f) => n + tallied(f), 0);       // mutineers, giants and wildlife don't hold a round up
  if (!small && !wave.queue.length) {
    if ((wave.rest -= dt) <= 0) { nextWave(); wave.rest = 3.2; }
    return;
  }
  direct(dt);
  // Don't make anyone mop up an empty map: once it's down to the last few of the round, the next page loads on top of what's left
  if (!wave.queue.length && small <= Math.min(Math.round((16 + Math.min(8, wave.n)) * config.pressure * more(0.4)), Math.max(3, Math.round((wave.size || 0) * 0.13)))) { if ((wave.soon = (wave.soon || 0) + dt) > 4) { wave.soon = 0; nextWave(); } } else wave.soon = 0;
  wave.next -= dt;
  if (wave.queue.length && wave.next <= 0 && clock > hunt.peace && small < Math.min(W.most, (36 + wave.n * 6) * foeDial.many) * more(0.3)) {
    const home = haunt(TYPES[wave.queue[0]]), herd = herdAt(home);         // a clump at a time, all out of the same hole
    for (let i = Math.min(wave.queue.length, 3 + Math.floor(rand(0, 5))); i > 0 && wave.queue.length; i--) {
      const scarce = q => TYPES[q].few, id = nextUp(home), most = fewOf(TYPES[id], home.x, home.z);
      if (most && wave.queue.some(q => !scarce(q)) && (isSniper(id) ? sniping() >= config.snipers : foes.reduce((n, f) => n + (f.type === id), 0) >= most)) wave.queue.push(id); else spawn(id, home, herd);
    }
    wave.next = wave.gap * rand(0.7, 1.3);
  }
}
