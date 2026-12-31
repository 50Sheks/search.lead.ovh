/* The three sides, and how soldiers and their vehicles fight */
'use strict';

/* ---------- Sides ---------- */
/* The army and the wildlife are after you, and after each other. Whoever an enemy is after stands in for you while it has its turn, so
   everything that works on you works on them. own: the real you, while somebody else is standing in. victim: who that is. actor: whose turn it is */
let own = null, victim = null, actor = null, dues = [], wounded = [], clouds = [];
const campOf = f => f.team ?? TYPES[f.type].side, ears = () => own || me, farOff = f => hypot(f.x - ears().x, f.z - ears().z);
const rivals = (f, g) => { const a = campOf(f), b = campOf(g); return a !== b && !!a && !!b; };
const tallied = f => { const T = TYPES[f.type]; return !(T.roam || T.still || f.loose || f.turned > 0); };       // does the round wait for this one?
const mild = f => { const T = TYPES[f.type]; return T.shy || T.calm && !f.angry; };
const soldierly = T => T.body === 'soldier';
function standIn(g) {
  const T = TYPES[g.type], q = g.as ||= { on: { camo: 0 }, arms: {}, driving: false, ground: true, drunk: 0, safe: -9, hurtAt: -9, vx: 0, vy: 0, vz: 0, hp: 100, x: g.x, z: g.z, t: clock }, dt = clock - q.t;
  if (dt > 0.3) q.vx = q.vz = 0; else if (dt > 0.004) { q.vx = clamp((g.x - q.x) / dt, -15, 15); q.vz = clamp((g.z - q.z) / dt, -15, 15); }
  if (dt > 0.004) { q.t = clock; q.x = g.x; q.z = g.z; } q.y = g.y; q.low = (1.1 - Math.max(0.35, (T.mid || 0.2) * g.scale)) / 0.65; q.p = own?.p; return q;
}
// Every so often, look round for something nearer than you are to fight
function choosePrey(f, T, d) {
  if (f.prey && (f.prey.hp <= 0 || f.prey.turned > 0 || f.prey.gone || !foes.includes(f.prey))) { f.prey = null; f.preyAt = 0; }
  if (clock < f.preyAt) return; f.preyAt = clock + rand(0.5, 0.9);
  if (W.lab || !campOf(f) || T.still || mild(f) || isSniper(f.type) || clock < f.grudge) { f.prey = null; return; }
  const most = Math.min(T.roam ? 48 : 26, d * (f.on || f.awake ? campOf(f) === 'wild' ? 0.95 : 0.7 : 4)), g = nearest(f.x, f.z, most, g => rivals(f, g) && !TYPES[g.type].still && !mild(g) && !TYPES[g.type].wet && (T.gun || T.flies || !(g.air > 3)));
  if (g && g !== f.prey) { const v = [g.x - f.x, g.y - f.y, g.z - f.z], l = hypot(...v) || 1; if (l > 6 && rayWorld([f.x, f.y + 1.2, f.z], v.map(k => k / l), l) < l - 1.5) { f.prey = null; return; } }
  f.prey = g;
}
// One of them hurting another. amount is in what it would have cost you
function maul(g, amount, x, z, by) {
  if (g.hp <= 0 || g.turned > 0) return; const T = TYPES[g.type], dx = g.x - x, dz = g.z - z, l = hypot(dx, dz) || 1;
  g.hp -= amount * 2.4 / Math.max(0.4, foeDial.hurt) * (T.plated || 1) * (T.roam && by && TYPES[by.type].roam ? 2.5 : 1); g.hurt = Math.max(g.hurt, T.roam ? 0.3 : 0.7); upset(g);
  puff(g.x, g.y + (T.mid || 0.3) * g.scale, g.z, 5, 3, T.coat); if (by && !(clock < g.grudge) && !T.shy) { g.prey = by; g.preyAt = clock + 2; }
  if (g.hp > 0) return; felled(g, 'rival', [dx / l, 0, dz / l]); lost(g, 'rival'); if (T.boom) explode(g);
}
const upset = f => { if (TYPES[f.type].calm) { f.angry = true; f.angryAt = clock; } };
// Things that land a while after they were let go, on somebody who isn't you
function landLater(time, x, z, reach, dmg) { if (victim) dues.push({ at: clock + time, x, z, reach, dmg, by: actor }); }
function stepDues() {
  if (!dues.length) return; const due = dues.filter(q => clock >= q.at); if (!due.length) return; dues = dues.filter(q => clock < q.at);
  for (const q of due) for (const g of [...foes]) { const l = hypot(g.x - q.x, g.z - q.z); if (l < q.reach + TYPES[g.type].girth * g.scale && q.by && rivals(q.by, g) && !(g.air > 4)) maul(g, q.dmg * (1 - Math.min(1, l / q.reach) * 0.5), q.x, q.z, q.by); }
}
// What happens to everyone else when one of them dies. Not in browsers when playing together: the server sees to it
function lost(f, how) {
  const T = TYPES[f.type]; if (guest) return;
  for (const g of foes) if (g.boss === f) { g.boss = null; g.team = 'wild'; g.preyAt = 0; g.grudge = 0; }
  if (soldierly(T) && !T.roam && how !== 'nuke' && !f.risen) { wounded.push({ type: f.type, x: f.x, z: f.z, at: clock }); if (wounded.length > 8) wounded.shift(); }
  if (T.steals && (f.hitPart === 0 && how === 'shot' || how === 'rival')) captured(f);
}
// Without its driver a gun truck's anybody's
function captured(f) {
  const id = truckOf(f), c = makeCar({ id, x: f.x, z: f.z, yaw: f.yaw, paint: truckPaint(TYPES[f.type]) });
  cars.push(c); pop(`${MODELS[id].name} going spare`, 'gold'); f.swapped = true; return c;
}
// Which pickup it is. Everybody in a co-op match goes by its number, so they all see the same one
const truckOf = f => ['f150', 'ram'][(f.n ?? (f.make ??= Math.floor(Math.random() * 2))) % 2], truckPaint = T => ['army green', ...T.camo[2]];

/* ---------- Guns ---------- */
const panOf = f => { const e = ears(), a = Math.atan2(f.x - e.x, f.z - e.z) - (e.yaw || 0); return Math.sin(a); };
// Can it see who it's after? Looked at a few times a second. noticed: when it'll have had time to react
function sees(f, y = 1.35 * f.scale) {
  if (clock < f.seeAt) return f.clear; f.seeAt = clock + rand(0.14, 0.24);
  const v = [me.x - f.x, me.y + chest() - f.y - y, me.z - f.z], l = hypot(...v) || 1; f.clear = !(me.on.camo > 0) && l < 1.15 / W.haze && rayWorld([f.x, f.y + y, f.z], v.map(k => k / l), l) > l - 0.9;
  if (f.clear) { f.kx = me.x; f.kz = me.z; f.seenAt = clock; f.noticed ||= clock + rand(0.45, 0.85) / Math.sqrt(foeDial.rate) * (clock < f.bold ? 0.7 : 1); } else if (clock - (f.seenAt ?? -9) > 1.2) f.noticed = 0;
  return f.clear;
}
// Only so many shoot at you at once, more as the rounds go on
const tokens = () => Math.round((2 + Math.min(3, wave.n * 0.35)) * foeDial.keen + (more(1) - 1) * 2), shooting = () => foes.reduce((n, g) => n + (g.shots > 0 && !g.prey), 0);
function shotFrom(f, o, id, spread, dmg, loud = true) {
  const S = ARMS[id], v = [f.ax - o[0], f.ay - o[1], f.az - o[2]], l0 = hypot(...v) || 1, a = rand(0, TAU), r = Math.sqrt(Math.random()) * spread, d = v.map(k => k / l0), up = Math.sin(a) * r, over = Math.cos(a) * r, m = hypot(d[0], d[2]) || 1;
  d[0] += over * -d[2] / m; d[2] += over * d[0] / m; d[1] += up; const n = hypot(...d); for (let i = 0; i < 3; i++) d[i] /= n;
  const wall = rayWorld(o, d, 200), c = [me.x - o[0], me.y + (me.driving ? 0.6 : chest() - 0.1) - o[1], me.z - o[2]], t = c[0] * d[0] + c[1] * d[1] + c[2] * d[2], fat = victim ? Math.max(0.45, TYPES[victim.type].girth * victim.scale) : me.driving ? 1.4 : 0.42, miss = hypot(c[0] - d[0] * t, (c[1] - d[1] * t) * (me.driving || victim ? 1 : 0.55), c[2] - d[2] * t), hit = t > 0 && t < wall + 0.4 && miss < fat, end = o.map((q, i) => q + d[i] * (hit ? t : wall));
  if (loud && (S.pellets || !(f.shots & 1) || spread < 0.02)) tracer(o, end, S, [1, 0.36, 0.2], true); f.flash = 1; f.shotAt = clock;
  sound.foeGun(id, farOff(f), panOf(f)); if (hit) hurtMe(Math.max(1, Math.round(dmg * (S.pellets ? clamp(1.25 - t / 13, 0.12, 1) : t > 30 ? 0.7 : 1))), f.x, f.z); else if (Math.random() < 0.5) puff(...end, 4, 2.5);
}
// Bursts with a rest in between. o: where the gun is. ready: whether it may start another
function gunfire(f, T, dt, o, ready, [id, n, gap, rest, spread, dmg = T.dmg] = T.gun) {
  f.flash = Math.max(0, (f.flash || 0) - dt * 14); f.wait = (f.wait ?? rand(0.2, 0.9)) - dt * foeDial.rate; if (!n) return;
  // The aim trails behind, so running across it is worth doing
  if (f.clear) { if (!(f.aim > 0)) { f.ax = me.x + rand(-2.5, 2.5); f.ay = me.y + rand(0.3, 2); f.az = me.z + rand(-2.5, 2.5); } const k = 1 - Math.exp(-(T.roam ? 3.4 : 5) * (foeDial.toss ** 0.7) * dt); f.ax += (me.x + me.vx * 0.06 - f.ax) * k; f.ay += (me.y + (me.driving ? 0.7 : chest() - 0.05) - f.ay) * k; f.az += (me.z + me.vz * 0.06 - f.az) * k; f.aim = 0.5; }
  else if (!(f.shots > 0)) f.aim = 0;
  if (!(f.shots > 0)) { if (!ready || f.wait > 0 || !f.clear || !victim && shooting() >= tokens()) return; f.shots = Math.max(1, Math.round(n * rand(0.7, 1.2))); f.next = 0; f.wide = 2.3; }
  f.next -= dt; for (let i = 0; i < 4 && f.shots > 0 && f.next <= 0; i++) { f.next += gap || 0.1; shotFrom(f, o, id, spread * (f.opened || 1.9) * (clock < f.bold ? 0.75 : 1), dmg); f.opened = Math.max(1, (f.opened || 1.9) - 0.3); f.shots--; }
  if (f.shots <= 0) { f.shots = 0; f.opened = 1.9; f.wait = rest * rand(0.8, 1.35) / (clock < f.bold ? 1.35 : 1); if (soldierly(T)) { f.load = f.loadFor = Math.max(0.4, f.wait * 0.85); f.jobs = 0; } }
}
const gunAt = f => { const c = Math.cos(f.yaw), s = Math.sin(f.yaw), k = f.scale; return [f.x + s * 0.62 * k - c * 0.12 * k, f.y + (f.duck ? 0.95 : 1.36) * k, f.z + c * 0.62 * k + s * 0.12 * k]; };
// A grenade, to where you're heading. The ring on the ground shows where. gas: hangs about and stings instead
function grenade(f, T, { time = clamp(hypot(me.x - f.x, me.z - f.z) / 17, 0.9, 1.9) / foeDial.toss ** 0.6, spread = 1.6, dmg = T.dmg, from, gas = false, color, r = 0.13 } = {}) {
  const o = from || [f.x, f.y + 1.5 * f.scale, f.z], x = clamp(me.x + me.vx * time * 0.5 + rand(-spread, spread), -W.arena, W.arena), z = clamp(me.z + me.vz * time * 0.5 + rand(-spread, spread), -W.arena, W.arena), y = victim ? me.y : Math.max(terrain(x, z), Math.min(floorAt(x, z, me.y + 0.5), me.y + 0.5));
  balls.push({ x: o[0], y: o[1], z: o[2], vx: (x - o[0]) / time, vz: (z - o[2]) / time, vy: (y - o[1]) / time + 4.5 * time, r, dmg, t: 0, color: color || (gas ? [0.55, 0.6, 0.3] : [0.16, 0.2, 0.12]), bomb: { x, z, time, gas } }); landLater(time, x, z, 3.4, dmg); f.threw = 0.7;
}
// Tear gas: a cloud that lingers where it landed
function stepClouds(dt) {
  for (const q of clouds) { q.t += dt; if (Math.random() < dt * 22) puff(q.x + rand(-2.4, 2.4), q.y + rand(0.2, 1.6), q.z + rand(-2.4, 2.4), 1, 0.7, [0.66, 0.7, 0.45], 0, 0.5); if (!me.driving && hypot(me.x - q.x, me.z - q.z) < 3.3 && Math.abs(me.y - q.y) < 2.5 && (q.next = (q.next || 0) - dt) <= 0) { q.next = 0.5; hurtMe(q.dmg, me.x, me.z); } }
  clouds = clouds.filter(q => q.t < 5.5);
}
// Fire along a line: what it looks like, and whether you're in it
function torchAt(f, o, reach, dmg, wide = 0.9) {
  const s = Math.sin(f.yaw), c = Math.cos(f.yaw), dy = clamp((me.y + 0.9 - o[1]) / Math.max(3, hypot(me.x - o[0], me.z - o[2])), -0.6, 0.4); for (let i = 0; i < 3; i++) { const l = rand(0.6, reach); puff(o[0] + s * l + rand(-0.1, 0.1) * l, o[1] + dy * l, o[2] + c * l + rand(-0.1, 0.1) * l, 1, 1.4, [1, rand(0.35, 0.75), 0.1], 1, 0.12 + l * 0.045); }
  sound.flame('foe', clamp(5 / farOff(f), 0, 0.6), panOf(f)); if (clock < f.scorch) return; f.scorch = clock + 0.2;
  const x = me.x - o[0], z = me.z - o[2], l = hypot(x, z) || 1; if (l < reach && (x * s + z * c) / l > wide && Math.abs(me.y - o[1]) < reach * 0.6 && rayWorld([o[0], o[1], o[2]], [x / l, dy, z / l], l) > l - 0.8) hurtMe(dmg, f.x, f.z);
}

/* ---------- Soldiers ---------- */
// Somewhere to fight from: about the right distance away, near enough to walk to, and behind something low if they can find it
function findPost(f, T, d, near, far) {
  const here = Math.atan2(f.x - me.x, f.z - me.z), E = me.y + 1.4; let best = null, most = -1e9;
  for (let i = 0; i < 8; i++) {
    const a = here + rand(-0.8, 0.8) * (i ? 1 : 0.15), r = clamp(d + rand(-7, 5), near, far), x = me.x + Math.sin(a) * r, z = me.z + Math.cos(a) * r, walk = hypot(x - f.x, z - f.z); if (walk > 18 || hypot(x, z) > W.arena - 3) continue;
    const y = terrain(x, z); if (blocked(x, y + 0.6, z) || W.sites.length && wetAt(x, z) > 0.5 || foes.some(g => g !== f && g.post && hypot(g.post.x - x, g.post.z - z) < 2.2)) continue;
    let low = false, open = true; { const v = [me.x - x, E - y - 1.45, me.z - z], l = hypot(...v); open = rayWorld([x, y + 1.45, z], v.map(k => k / l), l) > l - 1; if (T.cover && open) { const u = [me.x - x, me.y + 1 - y - 0.6, me.z - z], m = hypot(...u); low = rayWorld([x, y + 0.6, z], u.map(k => k / m), 3) < 2.6; } }
    const worth = (open ? 3 : 0) + (low ? 7 : 0) - walk * 0.2 + rand(0, 2); if (worth > most) { most = worth; best = { x, z, low }; }
  }
  return best;
}
/* What a soldier does about you: where to go, and whether to shoot. Hands back how fast to go each way */
function march(f, T, dt, d, dx, dz) {
  const S = f.scale, K = T.kind, [near, far] = T.stay || [6, 20], pace = f.speed * (clock < f.bold ? 1.12 : 1); f.threw = Math.max(0, (f.threw || 0) - dt); f.gunup = false; f.duck = false; f.state = 'walk';
  if (f.chute) {                                         // on the way down, legs dangling
    f.air -= 4.8 * dt; f.yaw = Math.atan2(dx, dz); f.gunup = sees(f); gunfire(f, T, dt, gunAt(f), d < 45);
    if (f.air <= 0) { f.air = 0; f.chute = false; puff(f.x, terrain(f.x, f.z) + 0.1, f.z, 14, 3); sound.flump(0.5); } return [Math.sin(clock * 0.7 + f.phase0) * 1.2, Math.cos(clock * 0.6 + f.phase0) * 1.2];
  }
  if (f.air > 0 && K !== 'jet' && !T.roam) {             // knocked off its feet: up, over and down
    f.rise = (f.rise || 0) - 16 * dt; f.air += f.rise * dt; f.phase += dt * 9; f.aim = f.shots = 0; if (f.air <= 0) { f.air = 0; f.rise = 0; f.held = Math.max(f.held || 0, 0.7); puff(f.x, f.y + 0.1, f.z, 14, 4); sound.flump(0.5); } return [(f.dx || 0) * (f.hopV || 0), (f.dz || 0) * (f.hopV || 0)];
  }
  if (T.hides && !f.sprung) { if (d < T.hides || f.hp < f.max) { f.sprung = true; f.noticed = clock + 0.35; } else { f.duck = true; return [0, 0]; } }
  if (K === 'defector' && surrender(f, T, dt)) return [0, 0];
  const clear = sees(f), hasty = K === 'baton' || K === 'flamer' || near < 3;
  // Which way to face, and how quickly it can
  let gx, gz, to = null;
  // The medic has somebody to see to
  if (T.kit.medic && wounded.length) { const w = wounded.find(w => clock - w.at < 18 && clock - w.at > 1.5 && hypot(w.x - f.x, w.z - f.z) < 32); if (w) { to = w; if (hypot(w.x - f.x, w.z - f.z) < 1.3) { f.duck = true; f.tend = (f.tend || 0) + dt; if (f.tend > 1.7) { f.tend = 0; wounded.splice(wounded.indexOf(w), 1); if (foes.length < W.most + 12) { spawn(w.type, w); const g = foes[foes.length - 1]; g.risen = true; g.hp = TYPES[g.type].hp * 0.6; g.on = f.on; g.herd = f.herd; } } return [0, 0]; } } }
  if (!to && clear) {
    if (!(clock < f.postAt) || !f.post) { f.post = findPost(f, T, d, near, far) || f.post; f.postAt = clock + rand(2.2, 4.5) * (f.post?.low ? 1.7 : 1) * (T.turn ? 2 : 1); } to = hasty ? me : f.post;
  } else if (!to) {                                      // lost sight of you: last known place, and then have a look about
    if (f.kx === undefined || hypot(f.kx - f.x, f.kz - f.z) < 2.5 && !(clock < f.askAt)) { const r = f.kx === undefined ? 14 : 10; f.kx = me.x + rand(-r, r); f.kz = me.z + rand(-r, r); f.askAt = clock + rand(2, 4); } to = d < 9 && Math.abs(me.y - f.y) > 2 ? me : { x: f.kx, y: me.y, z: f.kz };
  }
  let vx = 0, vz = 0; const tx = to ? to.x - f.x : 0, tz = to ? to.z - f.z : 0, l = hypot(tx, tz), stop = to === me ? hasty ? near < 1 ? 1.1 + T.nose * S : near : 1 : 0.6;
  const way = to && l > stop ? inTown(f.x, f.z) && !padAt(f.x, f.z) && l > 16 ? streets(f, to.x, to.z) || wayTo(f, { x: to.x, y: to.y ?? me.y, z: to.z }) : wayTo(f, { x: to.x, y: to.y ?? (clear ? me.y : f.y), z: to.z }) : null; f.inward = !!way;
  const still = !to || l <= stop || f.aim > 0 && isSniper(f.type) || K === 'jugger' && f.shots > 0 && d < far; if (!still) { const a = way ? way[0] : tx / (l || 1), b = way ? way[1] : tz / (l || 1), side = f.dodge > 0 ? f.side : 0, go = side ? 0.35 : 1, v = pace * (T.turn && f.shots > 0 ? 0.3 : f.shots > 0 ? 0.55 : clear || !hasty ? 0.95 : 1.1) * (clear ? 1 : 1.12); vx = (a * go - b * side) * v; vz = (b * go + a * side) * v; gx = vx; gz = vz; }
  const facing = clear || clock - (f.seenAt ?? -9) < 1.4, want = facing || gx === undefined ? Math.atan2(dx, dz) : Math.atan2(gx, gz), turn = Math.atan2(Math.sin(want - f.yaw), Math.cos(want - f.yaw)), rate = T.turn ? T.turn * Math.sqrt(foeDial.rate) : T.kit.shield ? 2.1 : 8; f.yaw += clamp(turn, -rate * dt, rate * dt);
  const ready = clear && clock > f.noticed && Math.abs(turn) < 0.3; f.gunup = facing && d < far + 30;
  if (still && f.post?.low && clear) f.duck = !(f.shots > 0) && f.wait > 0.35;

  if (K === 'fox' || K === 'twin') {                     // see foxAim
    if (f.aim > 0) foxAim(f, T, dt); else if (f.cool <= 0 && ready && d < 130 && foes.reduce((n, g) => n + (g !== f && isSniper(g.type) && g.aim > 0), 0) < (K === 'twin' ? 1 : 2)) { f.aim = foeDial.lock + foeDial.hone; f.ax = me.x + rand(-6, 6); f.ay = me.y + rand(0, 3); f.az = me.z + rand(-6, 6); sound.aim(); }
  } else if (K === 'mortar') { f.gunup = false; f.duck = f.cool > 0.6; if (f.cool <= 0 && d < 130 && d > 12) { for (let i = 0; i < 2; i++) grenade(f, T, { time: rand(1.8, 2.5), spread: 5, from: [f.x + Math.cos(f.yaw) * 0.75 * S, f.y + 1.3 * S, f.z - Math.sin(f.yaw) * 0.75 * S] }); sound.flump(1); sound.farBoom(farOff(f)); f.cool = T.rest * rand(1, 1.5); } }
  else if (K === 'flamer') { const o = gunAt(f); if (clear && d < T.reach && Math.abs(turn) < 0.5 && clock > f.noticed) torchAt(f, o, T.reach, T.dmg); }
  else if (K === 'baton') { if (d < 1.7 + T.nose * S && f.peck <= 0 && !(f.atk > 0) && Math.abs(me.y - f.y) < 1.7) { f.atk = 0.001; f.struck = false; f.peck = 1; f.threw = 0.6; } }
  else if (K === 'trawler') harpoon(f, T, dt, d, clear && clock > f.noticed && Math.abs(turn) < 0.3);
  else if (T.gun?.[1]) gunfire(f, T, dt, gunAt(f), ready && d < far + 25);
  if (T.lobs && f.cool <= 0 && clear && clock > f.noticed && d > 7 && d < 36) { grenade(f, T, { gas: !!T.gas, dmg: T.gas ? Math.max(2, T.dmg * 0.3) : T.dmg }); f.cool = T.rest * rand(0.9, 1.4); if (!T.gas) sound.foeGun('grenade', farOff(f), panOf(f)); }

  // What only some of them do
  if (T.kit.sash && !T.roam && !(clock < f.rally)) { f.rally = clock + 0.5; for (const g of foes) if (g !== f && soldierly(TYPES[g.type]) && hypot(g.x - f.x, g.z - f.z) < 18) g.bold = clock + 1; }
  if (T.calls) { f.calling = (f.calling || 0) + dt * (d < 6 ? 0 : 1); if (f.calling > T.calls - 3) { f.state = 'call'; f.gunup = false; f.duck = true; if (!f.warned) { f.warned = true; pop('Radio operator calling for backup'); sound.aim(); } vx *= 0.2; vz *= 0.2; } if (f.calling > T.calls) { f.calling = -14; f.warned = false; paradrop(3, me.x, me.z); } }
  if (T.mines) { if (!victim && !(clock < f.layAt) && d > 9) { f.layAt = clock + rand(6, 9); if (foes.reduce((n, g) => n + (g.type === 'mine'), 0) < T.mines * 2 && !padAt(f.x, f.z)) { spawn('mine', { x: f.x, z: f.z }); foes[foes.length - 1].loose = true; } } const m = foes.find(g => g !== f && (TYPES[g.type].heavy || TYPES[g.type].roam && !TYPES[g.type].dino && TYPES[g.type].side === 'army') && g.hp < TYPES[g.type].hp && hypot(g.x - f.x, g.z - f.z) < 10); if (m) { m.hp = Math.min(TYPES[m.type].hp, m.hp + 70 * dt); if (Math.random() < dt * 5) puff(m.x, m.y + 1, m.z, 4, 4, [1, 0.8, 0.3], 1, 0.05); } }
  if (K === 'jet') { const [jx, jz] = jets(f, T, dt, d, dx, dz, vx, vz); vx = jx; vz = jz; }
  return [vx, vz];
}
// Up on the boosters, along walls, and shooting all the way
function jets(f, T, dt, d, dx, dz, vx, vz) {
  if (f.air > 0) {
    f.jets = f.rise > -2 || f.cling > 0; f.rise -= (f.cling > 0 ? 1 : 15) * dt; f.air += f.rise * dt; f.cling = Math.max(0, (f.cling || 0) - dt);
    if (f.bumped && !f.clung && f.air > 0.8) { f.clung = true; f.cling = 0.9; f.rise = 1.2; const s = f.side; [f.dx, f.dz] = [-f.dz * s, f.dx * s]; sound.jet?.(clamp(9 / farOff(f), 0, 0.5)); }
    else if (f.rise < -1 && !f.again && f.air > 1.2) { f.again = 1; f.rise = 7.5; puff(f.x, f.y + 0.7, f.z, 10, 5, [1, 0.7, 0.3], 1, 0.08); }
    if (f.air <= 0) { f.air = 0; f.rise = 0; f.jets = false; f.jumpAt = clock + rand(1.6, 3.4); sound.flump(0.3); } return [f.dx * 9.5, f.dz * 9.5];
  }
  f.jets = false; if (clock > (f.jumpAt ?? 0) && d < 40 && !padAt(f.x, f.z) && !blocked(f.x, f.y + 4, f.z)) { const a = Math.atan2(dx, dz) + (d < 10 ? 2.4 : d > 18 ? 0.3 : 1.3) * (Math.random() < 0.5 ? 1 : -1); f.dx = Math.sin(a); f.dz = Math.cos(a); f.rise = 9.5; f.air = 0.02; f.again = 0; f.clung = false; f.jets = true; puff(f.x, f.y + 0.3, f.z, 14, 5, [1, 0.7, 0.3], 1, 0.08); sound.jet?.(clamp(9 / farOff(f), 0, 0.5)); }
  return [vx, vz];
}
// The trawlerman's harpoon: a pause, a line, and in you come
function harpoon(f, T, dt, d, ready) {
  if (f.reach_ > 0) { f.reach_ -= dt; f.state = 'harpoon'; if (f.reach_ > 0) { const k = 1 - Math.exp(-6 * dt); if (f.reach_ > 0.3) { f.ax += (me.x - f.ax) * k; f.ay += (me.y + 1 - f.ay) * k; f.az += (me.z - f.az) * k; } f.aim = 0.5; return; }
    const o = gunAt(f), v = [f.ax - o[0], f.ay - o[1], f.az - o[2]], l = hypot(...v) || 1, n = v.map(k => k / l), wall = rayWorld(o, n, 34), c = [me.x - o[0], me.y + 1 - o[1], me.z - o[2]], t = c[0] * n[0] + c[1] * n[1] + c[2] * n[2], hit = t > 0 && t < Math.min(wall + 0.4, 34) && hypot(c[0] - n[0] * t, (c[1] - n[1] * t) * 0.6, c[2] - n[2] * t) < 0.8;
    trails.push({ a: o, b: o.map((q, i) => q + n[i] * (hit ? t : Math.min(wall, 34))), t: 0, life: 0.6, color: [0.8, 0.7, 0.5], wide: 1.5, red: true }); sound.clank(); sound.foeGun('grenade', farOff(f), panOf(f)); f.cool = T.rest * rand(1.3, 2); if (hit) { hurtMe(Math.round(T.dmg * 0.7), f.x, f.z); yank(f); f.wait = 0.5; } return; }
  if (f.cool <= 0 && ready && d > 7 && d < 30) { f.reach_ = 0.85; f.ax = me.x; f.ay = me.y + 1; f.az = me.z; sound.lock(); return; } gunfire(f, T, dt, gunAt(f), ready && d < 13);
}
function yank(f) { if (victim) return; const dx = f.x - me.x, dz = f.z - me.z, l = hypot(dx, dz) || 1, v = Math.min(26, 8 + l * 0.9); if (me.driving) return; me.vx = dx / l * v; me.vz = dz / l * v; me.vy = Math.max(me.vy || 0, 4.5); me.ground = false; pop('Reeled in'); }
// At half health the defector drops the gun and thinks it over. Leave them be and they're yours
function surrender(f, T, dt) {
  if (f.hp > f.max * 0.5 || f.refused) return false; if (!f.plea) { f.plea = 4; f.pleaHp = f.hp; pop(`${T.name}: "Don\u2019t shoot! I\u2019m done with this lot"`); }
  if (f.hp < f.pleaHp - 60) { f.refused = true; pop(`${T.name} has changed their mind back`); return false; }
  f.state = 'spared'; f.duck = true; f.gunup = false; f.aim = 0; f.shots = 0; f.plea -= dt; if (f.plea > 0) return true;
  Object.assign(f, { turned: 1e4, prey: null, preyAt: 0, on: false, awake: false, duck: false, team: 'yours', hp: Math.max(f.hp, f.max * 0.8), herd: herdAt(f) }); f.lookX = f.x; pop(`${T.name} has joined you`, 'gold'); sound.prize(1); return true;
}
// Out of the sky, a few at a time
function paradrop(n, x, z) {
  for (let i = 0; i < n && foes.length < W.most + 16; i++) { const a = rand(0, TAU), r = rand(9, 22), at = { x: clamp(x + Math.cos(a) * r, -W.arena * 0.7, W.arena * 0.7), z: clamp(z + Math.sin(a) * r, -W.arena * 0.7, W.arena * 0.7) }; spawn('para', at); const f = foes[foes.length - 1]; f.chute = true; f.air = rand(26, 38); f.y = terrain(f.x, f.z) + f.air; lockOn(f); f.on = true; }
}

/* ---------- Trucks, motorbikes and things that stay put ---------- */
function stepWheels(f, T, dt, d, dx, dz) {
  const [near, far] = T.stay, clear = sees(f, 1.9), x0 = f.x, z0 = f.z; if (!f.on) wander(f.herd, dt);
  const R = (near + far) / 2, a = Math.atan2(f.x - me.x, f.z - me.z) + 0.75 * f.side, tx = f.on ? me.x + Math.sin(a) * R - f.x : f.herd.x - f.x, tz = f.on ? me.z + Math.cos(a) * R - f.z : f.herd.z - f.z, l = hypot(tx, tz), round = inTown(f.x, f.z) && f.on ? streets(f, f.x + tx, f.z + tz) : null, want = round ? Math.atan2(round[0], round[1]) : Math.atan2(tx, tz), off = Math.atan2(Math.sin(want - f.yaw), Math.cos(want - f.yaw));
  const back = clock < f.backing, top = f.on ? f.speed * (Math.abs(off) > 1 ? 0.45 : 1) : l > 4 ? 8 : 0; f.v = lerp(f.v || 0, back ? -5 : top, 1 - Math.exp(-1.8 * dt)); const steer = clamp(back ? -off : off, -1, 1) * Math.min(1, Math.abs(f.v) / 4); f.yaw += steer * 1.7 * dt; f.sway = lerp(f.sway || 0, -steer * 0.12 * Math.min(1, f.v / 10), Math.min(1, dt * 5));
  f.x += Math.sin(f.yaw) * f.v * dt; f.z += Math.cos(f.yaw) * f.v * dt; if (Math.abs(f.v) > 6 && Math.random() < dt * 14) puff(f.x - Math.sin(f.yaw) * 2, f.y + 0.2, f.z - Math.cos(f.yaw) * 2, 1, 2, W.dust, 0, 0.16);
  if (d < 1.4 + T.nose * f.scale * 0.8 && Math.abs(me.y - f.y) < 1.6 && Math.abs(f.v) > 5 && f.on && !(clock < f.ramAt)) { f.ramAt = clock + 1.2; hurtMe(T.dmg * 4, f.x, f.z); sound.crash(0.8); }
  const s = Math.sin(f.yaw), c = Math.cos(f.yaw), bike = T.body === 'sidecar', o = bike ? [f.x + c * 0.55 + s * 0.8, f.y + 1.0, f.z - s * 0.55 + c * 0.8] : [f.x - s * 1.1, f.y + 1.95, f.z - c * 1.1]; if (!f.on) { f.aim = f.shots = 0; f.flash = Math.max(0, (f.flash || 0) - dt * 14); }        // minding its own business, gun and all
  else gunfire(f, T, dt, o, clear && clock > f.noticed && d < far + 25 && (!bike || dx * s + dz * c > 0));
  const n = clock - (f.puttAt ?? -9); if (n > 0.16 && farOff(f) < 45) { f.puttAt = clock; sound.putt(clamp(7 / farOff(f), 0, 0.4), bike ? 1.7 : 1, Math.abs(f.v) / 14); }
  let hit = pushFromCar(f, T.girth); for (let i = 0; i < 2; i++) hit = unstick(f, T.girth * 0.95, f.y) || hit; if (headClear(f, 2.4, f.y)) hit = true;
  if (hit && !back && hypot(f.x - x0, f.z - z0) < Math.abs(f.v) * dt * 0.5) { f.backing = clock + rand(0.6, 1); f.side = Math.random() < 0.5 ? -1 : 1; f.v *= 0.2; }
  const y = Math.max(terrain(f.x, f.z), floorAt(f.x, f.z, f.y)), fore = terrain(f.x + s * 1.5, f.z + c * 1.5), aft = terrain(f.x - s * 1.5, f.z - c * 1.5); f.y = lerp(f.y, y, Math.min(1, dt * 14)); f.tilt = lerp(f.tilt || 0, Math.atan2(aft - fore, 3), Math.min(1, dt * 8)); f.phase += f.v * dt * 2.2;
}
function stepStill(f, T, dt, d) {
  f.y = terrain(f.x, f.z); f.on = false;
  if (T.kind === 'mine') { if (f.fuse > 0) { f.fuse -= dt; if (f.fuse <= 0) { f.hp = 0; foes.splice(foes.indexOf(f), 1); explode(f); } } else if (d < T.trigger + (me.driving ? 1.4 : 0) && Math.abs(me.y - f.y) < 1.6 && !(f.age < 1.2)) { f.fuse = T.fuse; sound.lock(); } f.age = (f.age || 0) + dt; return; }
  // The alarm: goes off when you're seen near it, and brings a helicopter unless it's cut off: a worn one, and only one a game
  if (!f.awake && !f.spent && !(me.on.camo > 0) && (d < 24 || d < 70 && foes.some(g => g.on && campOf(g) === 'army' && hypot(g.x - f.x, g.z - f.z) < 40))) { f.awake = true; f.rings = 14; pop('Alarm! Shoot it to stop the helicopter'); }
  if (f.awake) { f.rings -= dt; if (!(clock < f.wail)) { f.wail = clock + 1.1; sound.wail(clamp(26 / farOff(f), 0, 0.7)); } if (f.rings <= 0) { for (const g of foes) if (g.type === f.type) { g.awake = false; g.spent = true; } if (!foes.some(g => g.type === 'chopper')) { const g = arrive('chopper'); g.hp = g.max * 0.45; } } }
}
