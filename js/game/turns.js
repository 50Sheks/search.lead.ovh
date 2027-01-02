/* What enemies do with their turns: biting, throwing, pouncing, sliding, swooping, sniping, or just wandering about */
'use strict';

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

// Whatever flies circles overhead, then swoops, or does whatever else it's there for. With a bomb ready, it comes right over you to drop it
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
    const c = f.on ? me : f.herd, a = Math.atan2(f.z - c.z, f.x - c.x) + 0.5 * (f.phase0 ??= Math.random() < 0.5 ? -1 : 1), R = !f.on ? 11 : T.drops && f.cool <= 0 ? 0 : 17, x = c.x + Math.cos(a) * R - f.x, z = c.z + Math.sin(a) * R - f.z, l = hypot(x, z) || 1;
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

// One enemy's go: whatever state it's in decides which way it moves, then it's kept out of walls, cars and everybody else
function turnOf(f, T, dt) {
  const dx = me.x - f.x, dz = me.z - f.z, raw = hypot(dx, dz) || 0.01, d = victim ? Math.max(0.01, raw - TYPES[victim.type].girth * victim.scale * 0.9) : raw, near = (me.driving ? 1.7 : 1) + T.nose * f.scale;
  if (T.roam && !soldierly(T)) { if (T.kind === 'lorry') stepGiant(f, T, dt, d, dx, dz); else stepHeavy(f, T, dt, d, dx, dz); return; }
  f.hurt = Math.max(0, f.hurt - dt * 4); f.cool -= dt * config.temper * foeDial.rate; f.peck -= dt * config.temper * foeDial.rate; f.dodge -= dt; f.st += dt; if (!T.still) f.awake = f.on; if (T.still) { stepStill(f, T, dt, d); return; } stepLoad(f, T, dt, farOff(f));
  stepBite(f, T, dt, d, near);
  if (T.kind === 'swims') { if (W.lab) f.y = terrain(f.x, f.z) + 1; else stepSwimmer(f, T, dt, d, dx, dz); return; }
  if (!victim) track(f, T, d);
  if (f.held > 0) { f.held -= dt; if (f.held <= 0) f.air = Math.max(0, T.flies ? f.y - terrain(f.x, f.z) : 0); return; }      // caught in a vortex
  if (f.shove > 0.3) { f.x += f.sx * f.shove * dt; f.z += f.sz * f.shove * dt; f.shove *= Math.exp(-3.5 * dt); }
  if (T.kind === 'wheels') { stepWheels(f, T, dt, d, dx, dz); return; }
  if (T.flies) { stepOwl(f, T, dt, d); return; }
  f.lx = f.x; f.lz = f.z;
  const soldier = soldierly(T), away = soldier || f.on ? null : flee(f, T, d, dx, dz);
  let go;
  if (soldier && (f.on || f.chute || f.air > 0) && !W.lab) { go = march(f, T, dt, d, dx, dz); if (f.turned > 0) return; }
  else if (f.fuse > 0) go = fizz(f, dt);
  else if (f.slide > 0) go = slideOn(f, T, dt, d);
  else if (f.air > 0) go = leap(f, T, dt, d);
  else if (away) go = bolt(f, T, dt, d, near, away);
  else if (!f.on) go = amble(f, T, dt, soldier);
  else go = closeIn(f, T, dt, { dx, dz, raw, d, near, soldier });
  if (!go) return;
  f.x += go[0] * dt; f.z += go[1] * dt;
  makeRoom(f, T, dt); standOn(f, T, dt, soldier);
}
// Halfway through a close-up attack: whether it lands
function stepBite(f, T, dt, d, near) {
  if (!(f.atk > 0)) return;
  f.atk += dt;
  if (!f.struck && f.atk > BLOW && f.atk < BLOW + 0.17 && d < near + 0.45 && Math.abs(me.y - f.y) < 1.6 * Math.max(0.8, f.scale) && bite(Math.ceil(T.dmg * 0.65), f)) f.struck = true;
  if (f.atk > BLOW_END) { f.atk = 0; if (!f.struck) f.peck = Math.min(f.peck, 0.1); }
}
/* Each of these is one thing it can be doing, and gives back how fast it's going: [x, z] */
function fizz(f, dt) {                                    // about to pop: flashes, then bang. Null once it has
  if (Math.floor(f.fuse / 0.16) !== Math.floor((f.fuse - dt) / 0.16)) sound.lock();
  f.fuse -= dt; f.hurt = Math.sin(f.fuse * 40) > 0 ? 1 : 0; f.flap = 2.2;
  if (f.fuse <= 0) { f.hp = 0; foes.splice(foes.indexOf(f), 1); explode(f); return null; }
  return [0, 0];
}
function slideOn(f, T, dt, d) {                              // head down: fast and straight
  const dash = (T.body === 'bear' ? 11.5 : 13) * Math.min(1.25, foeDial.feet);
  f.slide -= dt; const go = [f.dx * dash, f.dz * dash];
  if (Math.random() < 0.5) puff(f.x, f.y + 0.1, f.z, 1, 2);
  if (d < (me.driving ? 1.6 : 0.8) + T.nose * f.scale && me.y - f.y < 0.9 * f.scale && me.y - f.y > -1.5) { hurtMe(Math.round(T.dmg * 1.5), f.x, f.z); f.slide = 0; f.cool = T.rest + 1; f.atk = BLOW; f.struck = true; }
  if (f.slide <= 0) f.cool = Math.max(f.cool, T.rest * rand(0.8, 1.3));
  return go;
}
function leap(f, T, dt, d) {                              // mid-leap
  f.rise -= 16 * dt; f.air += f.rise * dt; const go = [f.dx * f.hopV, f.dz * f.hopV]; f.flap = 1.8;
  if (f.air <= 0) {
    f.air = 0; f.cool = T.rest * rand(0.8, 1.3); puff(f.x, terrain(f.x, f.z) + 0.1, f.z, 10 * f.scale, 3 + f.scale); sound.flump(0.4);
    if (d < 4 + f.scale) { f.atk = BLOW; f.struck = true; }
    if (d < 0.9 + 0.75 * f.scale && Math.abs(me.y - f.y) < 1.2) bite(Math.round(T.dmg * 1.3), f);
  }
  return go;
}
function bolt(f, T, dt, d, near, away) {                  // off, away from you
  let vx = away[0] * f.speed * away[2], vz = away[1] * f.speed * away[2]; if (f.dodge > 0) [vx, vz] = [vx * 0.35 - away[1] * f.side * f.speed, vz * 0.35 + away[0] * f.side * f.speed]; const w = Math.atan2(vx, vz); f.yaw += Math.atan2(Math.sin(w - f.yaw), Math.cos(w - f.yaw)) * Math.min(1, dt * 7);
  if (f.dash && d < near && !(clock < f.ramAt)) { f.ramAt = clock + 1; hurtMe(T.dmg, f.x, f.z); } if (f.dash) { f.herd.x = f.herd.gx = f.x; f.herd.z = f.herd.gz = f.z; }
  return [vx, vz];
}
function amble(f, T, dt, soldier) {                      // along with the herd
  let vx = 0, vz = 0;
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
  return [vx, vz];
}
function closeIn(f, T, dt, { dx, dz, raw, d, near, soldier }) {        // on to you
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
  if (way && f.wind <= 0 && f.fuse <= 0) { side = f.dodge > 0 ? f.side : 0; go = side ? 0.35 : 1; return [(way[0] * go - way[1] * side) * pace, (way[1] * go + way[0] * side) * pace]; }
  return [(dx / raw * go - dz / raw * side) * pace, (dz / raw * go + dx / raw * side) * pace];
}
// Out of each other's way, and out of your face
function makeRoom(f, T, dt) {
  for (const g of foes) {                              // personal space
    const ex = f.x - g.x, ez = f.z - g.z, gap = f.wide + g.wide, q = ex * ex + ez * ez;
    if (q < gap * gap && g !== f && g.wide) { const e = Math.sqrt(q) || 0.01; f.x += ex / e * (gap - e) * 0.5; f.z += ez / e * (gap - e) * 0.5; }
  }
  const gx = f.x - me.x, gz = f.z - me.z, g = hypot(gx, gz) || 0.01, room = 0.55 + T.nose * f.scale;
  if (!me.driving && !victim && g < room && f.air <= 0 && me.y - f.y < 1.2 * f.scale) { const k = Math.min(room - g, 6 * dt); f.x += gx / g * k; f.z += gz / g * k; }     // keeps its face out of yours
}
// Not through walls or cars, and standing on whatever's under it
function standOn(f, T, dt, soldier) {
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
