/* How enemies arrive, spot you, and come in rounds. What each does with its turn is in turns.js and giants.js, and how they and you get hurt is in hurt.js */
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
let hunt = { wait: 0, calm: 0, peace: -9 };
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
   after you, the nearest herd picks up your trail and comes looking, from beyond the haze if need be (see garrison.js). After a clean getaway you're owed a few seconds' peace. */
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
  for (const m of faraway) if (!m.loose) { total += m.men.length; if (clock < m.hunt && m.after === me) after += m.men.length; }        // already on their way
  if (near < 15 && (hunt.quiet = (hunt.quiet || 0) + 0.5) > 1) { hunt.quiet = 0; gather(); }
  const want = Math.min(total, Math.round((4 + Math.min(6, wave.n * 0.8)) * config.pressure * foeDial.keen * (wave.rush ? 1.6 : 1)));
  if (after >= want) { hunt.calm = 0; return; }
  if ((hunt.calm += 0.5) < (after ? 1.5 : 3.5) / Math.max(0.2, config.pressure * foeDial.keen)) return;
  const next = [...herds].sort((a, b) => a[1] - b[1])[0]; if (!next || next[1] > 95 && Math.random() < 0.5) { if (summon() || !next) { hunt.calm = 0; return; } }
  next[0].hunt = clock + (W.city ? 18 : 11); next[0].aimAt = 0; hunt.calm = 0;
}
function wander(h, dt) {
  if (h.t === clock || W.lab) return;                             // once a frame, whoever asks first
  h.t = clock; const hunting = clock < h.hunt;
  const x = h.gx - h.x, z = h.gz - h.z, l = hypot(x, z), called = clock < h.called;
  if (l > 1 && !(hunting && !inTown(h.x, h.z) && clock > h.aimAt)) { const v = (hunting ? 12 : TYPES[h.kind]?.kind === 'wheels' ? 7 : called ? 5.5 : 2.4) * dt; h.x += x / l * Math.min(l, v); h.z += z / l * Math.min(l, v); return; }
  if (!hunting && (h.rest -= dt) > 0) return;
  h.aimAt = clock + 0.7;
  // Mostly anywhere nearby, sometimes over towards you. The last few of a round come looking.
  const few = wave.left < 9, near = hunting || few || called || Math.random() < 0.35, a = rand(0, TAU), q = hunting ? rand(0, 8) : near ? rand(10, few ? 22 : 45) : rand(20, 55);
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
  if (!T.still && !T.roam && !hushed) puff(f.x, f.y + 0.3, f.z, 14, 3);
  if (T.brings && !W.lab && !veterans) { const [id, n] = T.brings; for (let i = 0; i < n && TYPES[id]; i++) { spawn(id, home, herd); foes[foes.length - 1].boss = f; } foes.push(foes.splice(foes.indexOf(f), 1)[0]); }
}

function nextWave() { polish();
  if (wave.n && !stats.hit && stats.kills > stats.pageKills + 9) medal('flawless'); stats.hit = false; stats.pageKills = stats.kills;
  const q = W.round(++wave.n); const had = q.list.length, want = Math.round(had * more(0.6) * foeDial.many / Math.sqrt(tougher()));
  for (let i = 0; had + i < want; i++) if (!TYPES[q.list[i % had]].boss) q.list.push(q.list[i % had]);
  for (let i = q.list.length - 1; i >= 0 && q.list.length > want; i -= 2) if (!TYPES[q.list[i]].boss) q.list.splice(i, 1);
  const n = wave.size = wave.left = q.list.length; wave.spare = headcount(); wave.rush = q.gap < 0.3; billet(q.list);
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
  stepMedals(); if (W.lab) { stepLab(dt); return; } if (!wave.set) { wave.set = true; clearOut(); moveIn(); } stepVolcano(dt); stepMarks(dt);
  if (grave.length && foes.length < W.most) rise(); if (happening && clock > happening.at) happen(happening.what);
  // The map always has more on it than the round asks for, so nobody has to hunt for the last few: any that many of them will do
  if ((wave.left = wave.n ? Math.max(0, headcount() - wave.spare) : 0) <= 0) { if ((wave.rest -= dt) <= 0) { nextWave(); wave.rest = 3.2; } return; }
  if (clock > hunt.peace) direct(dt);
}
