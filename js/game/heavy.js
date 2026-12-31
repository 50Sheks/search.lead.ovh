/* Mini bosses, bosses and the big dinosaurs: everything that roams the map on its own. Slopulus is still in enemies.js (stepGiant) */
'use strict';

const crossed = (f, dt, t) => f.st >= t && f.st - dt < t, spotFrom = (f, along, across, y) => { const s = Math.sin(f.yaw), c = Math.cos(f.yaw), S = f.scale; return [f.x + (s * along + c * across) * S, f.y + y * S, f.z + (c * along - s * across) * S]; };
const begins = (f, state) => { f.state = state; f.st = 0; f.struck = false; };
const rests = (f, T, k = 1) => { begins(f, 'walk'); f.cool = T.rest * rand(0.7, 1.25) * k / Math.sqrt(foeDial.rate); };
// How far off the front you are, and turning towards something
const awry = (f, tx, tz) => { const a = Math.atan2(tx, tz) - f.yaw; return Math.atan2(Math.sin(a), Math.cos(a)); };
const swing = (f, a, rate, dt) => { f.yaw += clamp(a, -rate * dt, rate * dt); };
const push = (f, v, dt) => { f.x += Math.sin(f.yaw) * v * dt; f.z += Math.cos(f.yaw) * v * dt; };
// Hits you if you're within reach and inside the arc
function lands(f, T, d, dx, dz, reach, arc, dmg = T.dmg, tall = 3.2) { if (f.struck || d > reach + (me.driving ? 1.2 : 0) || Math.abs(awry(f, dx, dz)) > arc || me.y - f.y > tall * Math.max(1, f.scale * 0.6)) return false; f.struck = true; hurtMe(Math.round(dmg), f.x, f.z); sound.crash(0.8); return true; }
function boomFrom(f, T, o, { spread = 1.4, time = clamp(hypot(me.x - f.x, me.z - f.z) / 36, 0.6, 1.8), dmg = T.dmg * 0.9, r = 0.2, color = [0.25, 0.25, 0.22] } = {}) { grenade(f, T, { from: o, time: time / foeDial.toss ** 0.5, spread, dmg, r, color }); }
// How far things that walk get on a turn of their legs
const strideOf = T => T.body === 'robot' ? 0.55 : T.dino || T.body === 'bear' || T.body === 'wolf' ? T.body === 'mosa' ? 0.6 : 3.3 : 1.8;

/* What they can do. good: when it makes sense. time: how long it takes. go: each step of it, with st counting up. The timings match the poses in draw/dinos.js */
const ACTS = {
  bite: { good: (f, T, d, a) => d < f.reach + 1.2 && a < 0.7, time: 1.1, go(f, T, dt, d, dx, dz) { swing(f, awry(f, dx, dz), f.st < 0.4 ? T.turn * 1.2 : 0.3, dt); if (f.st > 0.35 && f.st < 0.6) push(f, T.run * 0.55, dt); if (f.st > 0.48 && f.st < 0.66) lands(f, T, d, dx, dz, f.reach + 0.9, 0.65); if (crossed(f, dt, 0.42)) sound.growl(clamp(14 / farOff(f), 0, 1)); } },
  gore: { good: (f, T, d, a) => d < f.reach + 1.2 && a < 0.7, time: 1, go(f, T, dt, d, dx, dz) { if (f.st < 0.35) swing(f, awry(f, dx, dz), T.turn, dt); if (f.st > 0.35 && f.st < 0.6) { push(f, T.run * 0.5, dt); lands(f, T, d, dx, dz, f.reach + 0.9, 0.8); } } },
  swipe: { good: (f, T, d, a) => d < f.reach + 1.8 && a < 1.1, time: 1.15, go(f, T, dt, d, dx, dz) { if (crossed(f, dt, dt * 0.5)) f.side = Math.random() < 0.5 ? -1 : 1; swing(f, awry(f, dx, dz), T.turn, dt); if (f.st > 0.4 && f.st < 0.6) push(f, T.run * 0.45, dt); if (f.st > 0.48 && f.st < 0.8) lands(f, T, d, dx, dz, f.reach + 1.4, 1.15); if (crossed(f, dt, 0.45)) sound.flump(clamp(12 / farOff(f), 0, 1)); } },
  tail: { good: (f, T, d) => d < 1.75 * f.scale + 1.5, time: 1.4, go(f, T, dt, d, dx, dz) { if (crossed(f, dt, dt * 0.5)) f.side = Math.random() < 0.5 ? -1 : 1; if (f.st > 0.5 && f.st < 1) { f.yaw += 2.2 * f.side * dt; if (!f.struck && d < 1.9 * f.scale + 1 && me.y - f.y < 1.4 * f.scale && Math.abs(awry(f, dx, dz)) > 0.9) { f.struck = true; hurtMe(T.dmg, f.x, f.z); sound.crash(1); } } if (crossed(f, dt, 0.5)) sound.flump(clamp(14 / farOff(f), 0, 1)); } },
  charge: { good: (f, T, d, a) => d > f.reach + 4 && d < 42 && a < 0.45, first: 'ready', time: 2.3, go(f, T, dt, d, dx, dz) { swing(f, awry(f, dx, dz), T.turn * 0.42, dt); push(f, T.run * 1.45, dt); if (Math.random() < 0.6) puff(f.x, f.y + 0.2, f.z, 2, 4, W.dust, 0, 0.17); lands(f, T, d, dx, dz, f.reach + 0.5, 0.75, T.dmg * 1.1); if (f.bumped && f.st > 0.3) { sound.crash(1); shake = Math.max(shake, 0.6); rests(f, T, 1.4); } else if (f.struck && f.st < 1.9) f.st = 1.9; } },
  roar: { good: (f, T, d) => d < 45 && !(clock < f.roarAt), time: 1.9, go(f, T, dt, d) { if (crossed(f, dt, 0.3)) { f.roarAt = clock + rand(14, 24); sound.roar(clamp(30 / farOff(f), 0.05, 1), f.scale); shake = Math.max(shake, clamp(0.9 - d / 45, 0, 0.8)); for (const g of foes) if (g !== f && campOf(g) === campOf(f)) g.bold = clock + 5; } } },
  stomp: { good: (f, T, d) => d < 4 * Math.max(1, f.scale * 0.8), time: 1.2, go(f, T, dt) { if (crossed(f, dt, 0.64)) ring(f.x, f.z, 6 + 3 * f.scale, T.dmg * 0.7); } },
  pounce: { good: (f, T, d, a) => d > 7 && d < 20 && a < 0.6, time: 3, go(f, T, dt, d, dx, dz) { if (f.st < 0.35) { swing(f, awry(f, dx, dz), 5, dt); return; } if (crossed(f, dt, 0.35)) { const time = 0.85, l = hypot(dx, dz) || 1; f.rise = 7; f.air = 0.02; f.hopV = Math.min(22, l) / time; f.dx = dx / l; f.dz = dz / l; } if (f.air > 0) { f.rise -= 16.5 * dt; f.air = Math.max(0, f.air + f.rise * dt); f.x += f.dx * f.hopV * dt; f.z += f.dz * f.hopV * dt; lands(f, T, d, dx, dz, f.reach + 0.4, 1.4); if (f.air <= 0) { shake = Math.max(shake, clamp(0.8 - d / 30, 0, 0.6)); puff(f.x, f.y + 0.1, f.z, 20, 5); sound.flump(0.8); rests(f, T); } } } },
  howl: { good: (f, T, d) => d < 60 && !(clock < f.howlAt), time: 2, go(f, T, dt) { if (crossed(f, dt, 0.3)) { sound.howl(clamp(30 / farOff(f), 0.1, 1)); f.howlAt = clock + 22; pop(`${T.name} calls the pack`); } if (crossed(f, dt, 1.2) && foes.length < W.most + 14) { const id = ['wolf', 'stray'].find(q => TYPES[q]) || 'alpha'; if (id !== 'alpha') for (const g of turnUp(id, { x: f.x + rand(-9, 9), z: f.z + rand(-9, 9) }, 4)) { lockOn(g); g.on = true; } } } },
  call: { good: (f, T, d) => d < 80 && !(clock < f.callAt), time: 1.6, go(f, T, dt) { if (crossed(f, dt, 0.5)) { f.callAt = clock + 26; pop(`${T.name} calls in paratroopers`); sound.horn(); paradrop(4, me.x, me.z); } } },
  shell: { good: (f, T, d) => d > 9 && f.clear, time: 1.5, go(f, T, dt, d, dx, dz) { swing(f, awry(f, dx, dz), T.turn * 0.7, dt); const n = Math.min(3, T.shells || 1); for (let i = 0; i < n; i++) if (crossed(f, dt, 0.55 + i * 0.3)) { const m = T.mounts?.filter(q => q[3] === 'cannon'), q = m?.[i % m.length], o = T.body === 'tank' ? [f.x + (dx / d) * 3.6, f.y + 1.75, f.z + (dz / d) * 3.6] : q ? spotFrom(f, q[2] + 0.75, q[0], q[1]) : spotFrom(f, T.nose, 0, (T.mid || 1) * 1.4); boomFrom(f, T, o); f.boomed = 1; f.shotAt = clock; sound.farBoom(farOff(f)); puff(...o, 14, 6, [1, 0.7, 0.3], 1, 0.12); shake = Math.max(shake, clamp(0.4 - d / 90, 0, 0.4)); } } },
  salvo: { good: (f, T, d) => d > 8, time: 2.2, go(f, T, dt, d, dx, dz) { swing(f, awry(f, dx, dz), T.turn * 0.5, dt); const n = T.shells || 6; if (crossed(f, dt, 0.1)) sound.lock(); for (let i = 0; i < n; i++) if (crossed(f, dt, 0.5 + i * 0.17)) { const o = spotFrom(f, T.air ? 0.5 : 0, i & 1 ? 0.4 : -0.4, (T.mid || 1) * 1.35 + 0.2); boomFrom(f, T, o, { spread: 5, time: rand(1.1, 1.7), dmg: T.dmg * 0.55, r: 0.15, color: [0.75, 0.2, 0.12] }); puff(...o, 6, 4, [0.8, 0.8, 0.8], 0, 0.16); sound.foeGun('grenade', farOff(f), panOf(f)); } } },
  fire: { good: (f, T, d, a) => d < 15 && a < 0.6, time: 2.6, go(f, T, dt, d, dx, dz) { swing(f, awry(f, dx, dz), T.turn * 0.5, dt); if (f.st > 0.4 && f.st < 2.2) torchAt(f, spotFrom(f, T.nose * 0.9, 0, (T.mid || 1) * 1.35), 14, Math.max(3, T.dmg * 0.16), 0.87); } }
};
function act(f, T, dt, d, dx, dz) {
  if (f.state === 'ready') { swing(f, awry(f, dx, dz), T.turn * 1.3, dt); if (Math.random() < 0.3) puff(f.x, f.y + 0.1, f.z, 1, 2); if (f.st > 0.65) { begins(f, 'charge'); sound.growl(clamp(16 / farOff(f), 0, 1)); } return true; }
  const A = ACTS[f.state]; if (!A) return false; A.go(f, T, dt, d, dx, dz); if (f.state !== 'walk' && f.st > A.time) rests(f, T); return true;
}
function choose(f, T, d, dx, dz) {
  if (f.cool > 0 || !f.awake) return; const a = Math.abs(awry(f, dx, dz)), can = T.moves.filter(m => ACTS[m]?.good(f, T, d, a)); if (!can.length) return;
  const m = pick(can); begins(f, ACTS[m].first || m); if (ACTS[m].first) sound.aim();
}
// Bosses' guns: from one of the mounts, or wherever `o` says
function heavyGun(f, T, dt, d, o, clear = sees(f, (T.mid || 1) * f.scale * 1.3)) { if (!T.gun || f.rider === false && !T.mounts) return; const G = o || (T.mounts ? (q => spotFrom(f, q[2] + 0.5, q[0], q[1]))(T.mounts.find(q => q[3] === 'gun') || [0, (T.mid || 1) * 1.5, 0.2]) : spotFrom(f, 0.35, 0, 1.75)); gunfire(f, T, dt, G, clear && clock > f.noticed && d < T.sight && !ACTS[f.state]?.first); }

const BRAINS = {
  // Dinosaurs, bears with riders and the alpha: walk up, and do something about you
  saurian(f, T, dt, d, dx, dz) {
    f.reach = (T.nose || 1) * f.scale; f.look = clamp(awry(f, dx, dz), -0.7, 0.7) * (f.awake ? 1 : 0); if (T.gun && f.awake) heavyGun(f, T, dt, d); else if (T.moves.includes('shell')) sees(f, 2);
    if (act(f, T, dt, d, dx, dz)) return;
    const w = bound(f, T, dt, d, dx, dz), a = awry(f, w[0], w[1]); swing(f, a, T.turn * (f.awake ? 1 : 0.6), dt);
    const stand = T.shells && T.mounts && f.clear ? 14 : f.reach + 0.6, v = !f.awake ? T.walk : d > stand ? T.run * (Math.abs(a) > 1 ? 0.35 : d > stand + 6 ? 1 : 0.6) : Math.abs(a) > 0.6 ? T.walk * 0.4 : 0; push(f, v * foeDial.feet ** 0.5, dt); f.steps = (f.steps || 0) + v * dt / f.scale; if (f.steps > 0.95 && f.scale > 1.8) { f.steps = 0; if (farOff(f) < 40) { sound.tread(clamp(9 / farOff(f), 0, 0.8)); shake = Math.max(shake, clamp(0.28 * f.scale / 3 - d / 90, 0, 0.3)); } }
    choose(f, T, d, dx, dz);
  },
  racer(f, T, dt, d, dx, dz) {
    if (f.state === 'crash') { if (Math.random() < dt * 12) puff(...spotFrom(f, 1.6, 0, 0.9), 1, 2, [0.2, 0.2, 0.2], 0, 0.3); if (f.st > 1.8) begins(f, 'walk'); f.v = 0; return; }
    const lead = clamp(d / 30, 0, 0.8), w = f.awake && !(clock < f.pass) ? [dx + me.vx * lead, dz + me.vz * lead] : f.awake ? [Math.sin(f.yaw), Math.cos(f.yaw)] : bound(f, T, dt, d, dx, dz), way = f.awake && !(clock < f.pass) && (inTown(f.x, f.z) || clock < f.skirt) ? bound(f, T, dt, d, dx, dz) : w, a = awry(f, way[0], way[1]); f.v = lerp(f.v || 0, f.awake ? T.run * (Math.abs(a) > 0.9 ? 0.4 : inTown(f.x, f.z) ? 0.7 : 1) : T.walk, 1 - Math.exp(-1.3 * dt)); swing(f, a, T.turn * clamp(f.v / 12, 0.3, 1), dt); f.sway = lerp(f.sway || 0, clamp(a, -0.6, 0.6), Math.min(1, dt * 5)); push(f, f.v, dt);
    if (Math.abs(a) > 0.35 && f.v > 10 && Math.random() < dt * 30) puff(...spotFrom(f, -1.8, rand(-0.8, 0.8), 0.2), 2, 2, W.dust, 0, 0.22); if (f.awake && d < 2.4 + (me.driving ? 1 : 0) && Math.abs(me.y - f.y) < 1.3 && f.v > 7 && !(clock < f.pass)) { hurtMe(Math.round(T.dmg * clamp(f.v / T.run, 0.4, 1)), f.x, f.z); if (!me.driving && !victim) { me.vy = 7; me.ground = false; } sound.crash(1); f.pass = clock + 1.1; } else if (f.awake && d < 6 && !(clock < f.pass) && dx * Math.sin(f.yaw) + dz * Math.cos(f.yaw) < 0) f.pass = clock + 0.8;        // missed: carries on past, then comes round again
    if (f.bumped && f.v > 17) { begins(f, 'crash'); sound.crash(1); puff(f.x, f.y + 0.8, f.z, 24, 7, [1, 0.8, 0.4], 1, 0.06); f.hp -= 60; f.yaw += rand(2, 4); } if (!(clock < f.puttAt)) { f.puttAt = clock + 0.13; if (farOff(f) < 70) sound.putt(clamp(10 / farOff(f), 0, 0.6), 1.5, f.v / T.run); }
  },
  heli(f, T, dt, d, dx, dz) {
    const a0 = Math.atan2(f.x - me.x, f.z - me.z) + 0.6 * (f.way ||= 1), R = f.awake ? 25 : 0, tx = f.awake ? me.x + Math.sin(a0) * R - f.x : f.gx - f.x, tz = f.awake ? me.z + Math.cos(a0) * R - f.z : f.gz - f.z, l = hypot(tx, tz) || 1, v = Math.min(f.awake ? T.run : T.walk, l * 1.5), k = 1 - Math.exp(-1.6 * dt);
    f.vx = lerp(f.vx || 0, tx / l * v, k); f.vz = lerp(f.vz || 0, tz / l * v, k); f.x += f.vx * dt; f.z += f.vz * dt; const w = f.awake ? [dx, dz] : [f.vx, f.vz], off = awry(f, ...w); swing(f, off, T.turn, dt); if (Math.random() < dt * 0.06) f.way *= -1;
    const s = Math.sin(f.yaw), c = Math.cos(f.yaw); f.tilt = lerp(f.tilt || 0, (f.vx * s + f.vz * c) * 0.02 + 0.03, k); f.bank = lerp(f.bank || 0, (f.vx * c - f.vz * s) * -0.022, k);
    let high = Math.max(terrain(f.x, f.z), f.awake ? me.y - 3 : -99) + 13 + Math.sin(clock * 0.7) * 1.2; if (blocked(f.x, f.air0 + terrain(f.x, f.z), f.z) || blocked(f.x + f.vx * 0.8, f.y, f.z + f.vz * 0.8)) f.climb = clock + 1.5; if (clock < f.climb) high += 14; f.air0 = clamp(high - terrain(f.x, f.z), (f.air0 ?? 40) - 6 * dt, (f.air0 ?? 40) + 7 * dt); f.air = f.air0;
    if (f.state === 'salvo') act(f, T, dt, d, dx, dz); else { if (f.awake) gunfire(f, T, dt, spotFrom(f, 3.1, 0, 0.8), sees(f, 0.8) && clock > f.noticed && Math.abs(off) < 0.7 && d < 60); choose(f, T, d, dx, dz); }
    if (!(clock < f.chopAt)) { f.chopAt = clock + 0.105; if (farOff(f) < 90) sound.chop(clamp(13 / farOff(f), 0, 0.6)); } if (f.hp < f.max * 0.3) f.yaw += Math.sin(clock * 3) * 0.6 * dt;
  },
  tank(f, T, dt, d, dx, dz) {
    const w = bound(f, T, dt, d, dx, dz), a = awry(f, w[0], w[1]), clear = f.awake && sees(f, 2); swing(f, a, T.turn, dt); f.v = lerp(f.v || 0, Math.abs(a) > 0.8 ? 0.6 : f.awake ? d > 16 || !clear ? T.run : 0 : T.walk, 1 - Math.exp(-1.5 * dt)); push(f, f.v, dt);
    if (f.awake) { if (T.gun) gunfire(f, T, dt, [f.x, f.y + 2.4, f.z], clear && clock > f.noticed && d < 60); lands(f, T, d, dx, dz, 3.3, 0.6, T.dmg, 1.3); if (f.struck && d > 6 && !ACTS[f.state]) f.struck = false; if (!act(f, T, dt, d, dx, dz)) choose(f, T, d, dx, dz); }
    rumble(f, 0.6, f.v / T.run); if (f.v > 1 && Math.random() < dt * 20) puff(...spotFrom(f, -2.6, rand(-1.5, 1.5), 0.2), 1, 2, W.dust, 0, 0.2);
  },
  train(f, T, dt, d, dx, dz) {
    if (!(clock < f.pass)) { f.pass = clock + rand(3, 6); f.off = rand(-0.5, 0.5); } const w = f.awake ? [dx, dz] : bound(f, T, dt, d, dx, dz), a = awry(f, w[0], w[1]) + (d < 14 && f.awake ? Math.PI * 0.5 * Math.sign(f.off) : f.off * 0.5); f.v = lerp(f.v || 0, f.awake ? T.run : T.walk, 1 - Math.exp(-0.8 * dt)); swing(f, a, T.turn * (clock < f.skirt ? 2 : 1), dt); push(f, f.v, dt);
    if (f.awake) { gunfire(f, T, dt, spotFrom(f, -10, 0, 3.4), sees(f, 3.4) && clock > f.noticed && d < 70); if (d < 9 && f.v > 4) { const s = Math.sin(f.yaw), c = Math.cos(f.yaw); if (Math.abs(dx * c - dz * s) < 1.9 && Math.abs(dx * s + dz * c) < 6.8 && me.y - f.y < 3 && !(clock < f.ramAt)) { f.ramAt = clock + 1.4; hurtMe(T.dmg, f.x, f.z); sound.crash(1); } } if (!act(f, T, dt, d, dx, dz)) choose(f, T, d, dx, dz); }
    if (!(clock < f.chuffAt)) { f.chuffAt = clock + clamp(2.4 / (f.v + 0.1), 0.14, 0.6); if (farOff(f) < 90) sound.chuff(clamp(14 / farOff(f), 0, 0.7)); } if (Math.random() < dt * 0.07) sound.horn();
  },
  mech(f, T, dt, d, dx, dz) {
    const lame = f.hp < f.max * 0.45; f.morph = clamp((f.morph || 0) + (lame ? dt * 0.8 : -dt), 0, 1); if (lame && !f.buckled) { f.buckled = true; pop('Its legs have gone. Go for the cockpit'); sound.stomp(); shake = 1; ring(f.x, f.z, 16, T.dmg * 0.5); begins(f, 'walk'); }
    const w = bound(f, T, dt, d, dx, dz), a = awry(f, w[0], w[1]); swing(f, a, T.turn * (lame ? 0.6 : 1), dt); if (f.awake) { gunfire(f, T, dt, spotFrom(f, 2, (f.shots || 0) & 1 ? 1.5 : -1.5, lame ? 2 : 3.2), sees(f, lame ? 2 : 3.2) && clock > f.noticed && Math.abs(awry(f, dx, dz)) < 1 && d < 70); if (act(f, T, dt, d, dx, dz)) return; if (!lame || d > 9) choose(f, T, d, dx, dz); }
    const v = lame ? 0 : !f.awake ? T.walk : d > 15 || !f.clear ? T.run : d < 8 ? 0 : 1.5; push(f, v, dt); f.steps = (f.steps || 0) + v * dt; if (f.steps > 1.85) { f.steps = 0; sound.tread(clamp(12 / farOff(f), 0, 0.9)); shake = Math.max(shake, clamp(0.35 - d / 70, 0, 0.3)); }
  },
  boat(f, T, dt, d, dx, dz) {
    const s = f.lake ||= lakeAt(f.x, f.z) || lakes()[0]; if (!s) return; const l = hypot(f.x - s.x, f.z - s.z) || 1, r = s.R * 0.66, u = Math.atan2(f.x - s.x, f.z - s.z) + 0.45 * (f.way ||= 1), tx = s.x + Math.sin(u) * r - f.x, tz = s.z + Math.cos(u) * r - f.z; swing(f, awry(f, tx, tz), T.turn, dt); const v = f.awake ? T.run : T.walk, x = f.x + Math.sin(f.yaw) * v * dt, z = f.z + Math.cos(f.yaw) * v * dt; if (wetAt(x, z) > 0.5) { f.x = x; f.z = z; } else { f.yaw += 1.4 * dt; f.x += (s.x + Math.sin(u) * r - f.x) * dt * 0.4; f.z += (s.z + Math.cos(u) * r - f.z) * dt * 0.4; }
    f.y = levelOf(s) - 0.1; if (Math.random() < dt * 20) puff(...spotFrom(f, -5, rand(-1, 1), 0.2), 2, 3, [0.88, 0.95, 1], 0.1, 0.16); if (!f.awake) return; gunfire(f, T, dt, spotFrom(f, -3.6, 0, 1.7), sees(f, 2) && clock > f.noticed && d < 85); if (!act(f, T, dt, d, dx, dz)) choose(f, T, d, dx, dz); rumble(f, 0.8, 0.6);
  },
  // Over it goes, dropping things, three times. Then it has to land for fuel, and that's when to get it
  bomber(f, T, dt, d, dx, dz) {
    const high = 30; f.morph ??= 0;
    if (f.state === 'fuel') { const g = terrain(f.x, f.z) + 2.7; f.air = lerp(f.air, 2.7, 1 - Math.exp(-1.1 * dt)); f.morph = Math.min(1, f.morph + dt * 0.7); f.v = lerp(f.v, 0, 1 - Math.exp(-0.8 * dt)); push(f, f.v, dt); f.tilt = lerp(f.tilt || 0, f.v > 6 ? 0.12 : 0, dt * 2); f.bank = lerp(f.bank || 0, 0, dt * 2); if (crossed(f, dt, 1)) pop(`${T.name} has landed to refuel. Now\u2019s your chance`, 'gold'); if (f.st > 4 && crossed(f, dt, 5)) { spawn('engineer' in TYPES ? 'engineer' : 'rifle', { x: f.x + 4, z: f.z }); spawn('rifle', { x: f.x - 4, z: f.z }); } if (f.st > 19) { begins(f, 'walk'); f.runs = 0; sound.horn(); } f.y = g; return; }
    f.v = lerp(f.v || T.walk, T.walk, dt); f.morph = Math.max(0, f.morph - dt * 0.6); if (d > 95 || !f.awake && !f.aimed) f.aimed = true; const past = dx * Math.sin(f.yaw) + dz * Math.cos(f.yaw) < -6, a = f.awake && (!past || d > 80) ? awry(f, dx + me.vx, dz + me.vz) : f.awake ? 0 : awry(f, f.gx - f.x, f.gz - f.z), out = hypot(f.x, f.z) > W.arena * 0.9; swing(f, out ? awry(f, -f.x, -f.z) : a, T.turn * (out ? 1.6 : 1), dt); f.bank = lerp(f.bank || 0, clamp(-(out ? 1 : a), -0.6, 0.6), dt * 1.5); push(f, f.v, dt); f.tilt = 0;
    f.air = clamp(high, (f.air || high) - 6 * dt, (f.air || high) + 7 * dt); f.vx = Math.sin(f.yaw) * f.v; f.vz = Math.cos(f.yaw) * f.v; const ahead = hypot(me.x - f.x - f.vx * 1.5, me.z - f.z - f.vz * 1.5);
    if (f.awake && ahead < 24 && !(clock < f.dropAt)) { f.dropAt = clock + 0.24; f.near = true; bombAway(f, T.dmg, 1.3, f.y - 1.5); sound.whine(clamp(16 / farOff(f), 0, 0.5)); } else if (f.near && ahead > 45) { f.near = false; if ((f.runs = (f.runs || 0) + 1) >= 3 && !inTown(f.x, f.z) && hypot(f.x, f.z) < W.arena * 0.75 && !padAt(f.x, f.z)) begins(f, 'fuel'); } rumble(f, 0.5, 1, 95);
  },
  mole(f, T, dt, d, dx, dz) {
    const dust = (n, v) => puff(f.x + rand(-1.5, 1.5), terrain(f.x, f.z) + 0.2, f.z + rand(-1.5, 1.5), n, v, W.dust, 0, 0.2); if (f.state === 'walk' || f.state === 'dig') {
      f.state = 'dig'; f.air = Math.max(-5, (f.air || 0) - 3 * dt); f.tilt = lerp(f.tilt || 0, 0.25, dt * 3); if (f.air > -4) { dust(3, 5); push(f, 1.5, dt); return; } const w = bound(f, T, dt, d, dx, dz); swing(f, awry(f, w[0], w[1]), T.turn, dt); if (!f.awake || d > 9) push(f, f.awake ? T.run : T.walk, dt); if (Math.random() < 0.6) dust(2, 3); if (!(clock < f.grindAt)) { f.grindAt = clock + 0.3; if (farOff(f) < 45) sound.tread(clamp(8 / farOff(f), 0, 0.5)); shake = Math.max(shake, clamp(0.25 - d / 80, 0, 0.2)); }
      if (f.awake && d < 11 && f.cool <= 0 && !padAt(me.x, me.z) && f.st > 2) { begins(f, 'warn'); f.gx = me.x + me.vx * 0.3; f.gz = me.z + me.vz * 0.3; sound.aim(); }
    } else if (f.state === 'warn') { f.x = lerp(f.x, f.gx, dt * 5); f.z = lerp(f.z, f.gz, dt * 5); dust(5, 7); shake = Math.max(shake, clamp(0.6 - d / 30, 0, 0.5)); if (f.st > 1.1) { begins(f, 'breach'); f.rise = 13; ring(f.x, f.z, 12, T.dmg * 0.6); dust(40, 11); if (d < 3.6) { f.struck = true; hurtMe(T.dmg, f.x, f.z); if (!victim) { me.vy = 9; me.ground = false; } } } }
    else if (f.state === 'breach') { f.rise -= 17 * dt; f.air += f.rise * dt; f.tilt = clamp(-f.rise * 0.07, -0.9, 0.35); push(f, 4, dt); if (f.air <= 0 && f.rise < 0) { f.air = 0; f.tilt = 0; begins(f, 'open'); sound.stomp(); shake = Math.max(shake, 0.6); } }
    else { f.tilt = 0; for (let i = 0; i < 4; i++) if (crossed(f, dt, 0.8 + i * 0.5) && foes.length < W.most + 14) { spawn(pick(W.species.filter(o => soldierly(o) && !o.few && o.from <= Math.max(2, wave.n))).id, { x: f.x - Math.sin(f.yaw) * 5.5, z: f.z - Math.cos(f.yaw) * 5.5 }); const g = foes[foes.length - 1]; g.on = true; g.yaw = f.yaw + Math.PI; } if (f.st > 11) { begins(f, 'dig'); f.cool = T.rest; } }
  },
  kraken(f, T, dt, d, dx, dz) {
    const s = f.lake ||= lakeAt(f.x, f.z) || lakes()[0]; if (!s) return; f.y = levelOf(s) - 0.9; swing(f, awry(f, dx, dz), T.turn, dt); if (Math.random() < dt * 9) puff(f.x + rand(-4, 4), f.y + 1, f.z + rand(-4, 4), 2, 3, [0.85, 0.93, 1], 0.1, 0.16);
    if (f.state === 'slam') { if (f.st < 0.7) { const k = 1 - Math.exp(-5 * dt); f.ax += (me.x - f.ax) * k; f.az += (me.z - f.az) * k; f.ay = me.y; } f.aim = 0.5; if (crossed(f, dt, 1.02)) { const l = hypot(f.ax - me.x, f.az - me.z); ring(f.ax, f.az, 8, T.dmg * 0.5); if (l < 2.8) hurtMe(T.dmg, f.ax, f.az); puff(f.ax, terrain(f.ax, f.az) + 0.3, f.az, 30, 8, W.dust, 0, 0.2); } if (f.st > 2.2) { f.aim = 0; f.arm = ((f.arm || 0) + 1) % 8; rests(f, T, 0.7); } return; }
    if (f.state === 'throw') { for (let i = 0; i < 4; i++) if (crossed(f, dt, 0.5 + i * 0.3)) { boomFrom(f, T, [f.x, f.y + 6, f.z], { spread: 4, time: rand(1.2, 1.7), dmg: T.dmg * 0.6, r: 0.42, color: [0.4, 0.38, 0.35] }); sound.flump(0.7); } if (f.st > 2) rests(f, T); return; }
    if (f.awake && f.cool <= 0) { if (d < 14 * f.scale) { begins(f, 'slam'); f.ax = me.x; f.ay = me.y; f.az = me.z; sound.aim(); } else if (d < 65) begins(f, 'throw'); } const l = hypot(dx, dz) || 1, x = f.x + dx / l * T.run * dt, z = f.z + dz / l * T.run * dt; if (f.awake && d > 8 && wetAt(x, z) > 1) { f.x = x; f.z = z; }
  },
  haddock(f, T, dt, d, dx, dz) {
    if (f.state === 'leapfish') { if (f.st < 0.6) { swing(f, awry(f, dx, dz), 3, dt); return; } if (crossed(f, dt, 0.6)) { const time = 1.15, tx = dx + me.vx * 0.5, tz = dz + me.vz * 0.5, l = hypot(tx, tz) || 1; f.rise = 9.5; f.air = 0.05; f.hopV = Math.min(24, l) / time; f.dx = tx / l; f.dz = tz / l; sound.clank(); } if (f.air > 0) { f.rise -= 16.5 * dt; f.air = Math.max(0, f.air + f.rise * dt); f.x += f.dx * f.hopV * dt; f.z += f.dz * f.hopV * dt; f.tilt = clamp(-f.rise * 0.06, -0.6, 0.6); if (f.air <= 0) { f.tilt = 0; ring(f.x, f.z, 13, T.dmg * 0.7); if (d < 3.4) hurtMe(T.dmg, f.x, f.z); rests(f, T); } } return; }
    if (f.state === 'spit') { swing(f, awry(f, dx, dz), T.turn, dt); for (let i = 0; i < T.shells; i++) if (crossed(f, dt, 0.4 + i * 0.16)) { boomFrom(f, T, spotFrom(f, 3.4, 0, 1.3), { spread: 4, time: rand(0.9, 1.4), dmg: T.dmg * 0.5, r: 0.2, color: [0.6, 0.65, 0.72] }); sound.flump(0.6); } if (f.st > 2) rests(f, T); return; }
    const w = bound(f, T, dt, d, dx, dz), a = awry(f, w[0], w[1]); swing(f, a, T.turn, dt); push(f, f.awake ? d > 7 ? T.run : 0 : T.walk, dt); lands(f, T, d, dx, dz, 4.6, 0.7); if (f.struck && d > 8) f.struck = false; if (f.awake && f.cool <= 0) begins(f, d < 24 && Math.random() < 0.6 ? 'leapfish' : 'spit'); if (!(clock < f.clank)) { f.clank = clock + 0.55; if (farOff(f) < 40) sound.tread(clamp(8 / farOff(f), 0, 0.6)); }
  },
  // Up out of the lake at anybody near the shore, and then back in
  swimmer(f, T, dt, d, dx, dz) {
    const s = f.lake ||= lakeAt(f.x, f.z) || lakes()[0]; if (!s) return; const y = levelOf(s), spray = (n, v) => puff(f.x + rand(-2, 2), Math.max(y, terrain(f.x, f.z)) + 0.2, f.z + rand(-2, 2), n, v, [0.82, 0.92, 1], 0.1, 0.18), off = hypot(me.x - s.x, me.z - s.z) - s.R; f.base = Math.max(y, terrain(f.x, f.z)); const go = (x, z) => { const lx = x - f.x, lz = z - f.z, l = hypot(lx, lz) || 1, time = clamp(l / 16, 0.9, 1.5); begins(f, 'breach'); f.rise = 8.25 * time; f.hopV = l / time; f.dx = lx / l; f.dz = lz / l; f.yaw = Math.atan2(lx, lz); f.air = 0.02; spray(40, 10); sound.stomp(); };
    if (f.state === 'warn') { f.air = -1.2; spray(4, 5); swing(f, awry(f, dx, dz), 4, dt); if (f.st > 0.9) { if (!f.homeward) { f.gx = f.x; f.gz = f.z; } go(me.x + me.vx * 0.5, me.z + me.vz * 0.5); } }
    else if (f.state === 'breach') { f.rise -= 16.5 * dt; f.air += f.rise * dt; f.x += f.dx * f.hopV * dt; f.z += f.dz * f.hopV * dt; f.tilt = clamp(-f.rise * 0.075, -0.8, 0.8); if (!f.struck && !f.homeward && hypot(dx, me.y + 0.8 - f.y, dz) < 1.1 * f.scale) { f.struck = true; hurtMe(T.dmg, f.x, f.z); } if (f.air <= 0 && f.rise < 0) { const wet = wetAt(f.x, f.z) > 0.5; f.air = 0; f.tilt = 0; f.homeward = false; if (wet) { spray(40, 9); rests(f, T); } else { ring(f.x, f.z, 10, T.dmg * 0.4); begins(f, 'beached'); } } }
    else if (f.state === 'beached') { f.tilt = Math.sin(clock * 9) * 0.05; if (f.st > 2.6) { f.homeward = true; const p = inLake(s, 0.2, 0.6) || s; go(p.x, p.z); } }
    else { f.state = 'walk'; f.air = lerp(f.air || 0, f.awake ? -0.55 : -1.0, dt * 2); f.tilt = 0; if (!(clock < f.goalAt) || hypot(f.gx - f.x, f.gz - f.z) < 5) { const p = inLake(s, 0.2, 0.75) || s; f.gx = p.x; f.gz = p.z; f.goalAt = clock + 20; } const near = f.awake && off < 16, a = awry(f, near ? dx : f.gx - f.x, near ? dz : f.gz - f.z); swing(f, a, T.turn, dt); const v = near ? T.run : T.walk, x = f.x + Math.sin(f.yaw) * v * dt, z = f.z + Math.cos(f.yaw) * v * dt; if (wetAt(x, z) > 0.7) { f.x = x; f.z = z; } else f.yaw += 1.6 * dt; if (Math.random() < dt * 8) spray(1, 2); if (near && f.cool <= 0 && d < 30) { begins(f, 'warn'); sound.aim(); } }
  }
};
BRAINS.rider = BRAINS.alpha = BRAINS.saurian;
const rumble = (f, pitch, v, far = 60) => { if (clock < f.puttAt) return; f.puttAt = clock + 0.15; if (farOff(f) < far) sound.putt(clamp(11 / farOff(f), 0, 0.55), pitch, v); };
// Which way to go: round the block in town, round whatever it's just walked into, and off somewhere else when there's nobody about
function bound(f, T, dt, d, dx, dz) {
  if (!f.awake && (!(clock < f.goalAt) || hypot(f.gx - f.x, f.gz - f.z) < 8)) { for (let i = 0; i < 8; i++) { const a = rand(0, TAU), q = Math.sqrt(Math.random()) * (W.arena - 25); f.gx = Math.cos(a) * q; f.gz = Math.sin(a) * q; if (!(wetAt(f.gx, f.gz) > 0.6) && Math.random() < taste(T, f.gx, f.gz) + 0.02) break; } f.goalAt = clock + 60; }
  const tx = f.awake ? dx : f.gx - f.x, tz = f.awake ? dz : f.gz - f.z, round = inTown(f.x, f.z) ? streets(f, f.x + tx, f.z + tz) : null, w = (round ? Math.atan2(round[0], round[1]) : Math.atan2(tx, tz)) + (clock < f.skirt ? (f.round || 1) * 1.35 : 0); return [Math.sin(w), Math.cos(w)];
}
function stepHeavy(f, T, dt, d, dx, dz) {
  const S = f.scale; f.hurt = Math.max(0, f.hurt - dt * 3); f.st += dt; f.cool -= dt * Math.sqrt(foeDial.rate) * (clock < f.bold ? 1.3 : 1); f.boomed = Math.max(0, (f.boomed || 0) - dt * 2.5);
  if (W.lab) { f.awake = false; f.y = T.wet || T.air ? terrain(f.x, f.z) + (T.air ? 5 : 0) : terrain(f.x, f.z); f.phase = 0; f.pace = 0; roomFor(f, T, S); return; }
  if (T.calm && f.angry && clock - f.angryAt > 16 && d > 28) f.angry = false;
  const keen = !(T.calm && !f.angry) && !(me.on.camo > 0); if (!f.awake && keen && (d < T.sight * foeDial.sight ** 0.5 || victim)) { f.awake = true; f.cool = Math.max(f.cool, 1); if (T.dino) sound.roar(clamp(30 / farOff(f), 0.05, 1), S); else sound.horn(); }
  if (f.awake && !victim && (d > T.sight * 1.5 || !keen)) { f.awake = false; f.goalAt = -1; f.aim = 0; }
  const x0 = f.x, z0 = f.z; (BRAINS[T.kind] || BRAINS.saurian)(f, T, dt, d, dx, dz); if (f.hp <= 0) return;
  const edge = hypot(f.x, f.z), most = W.arena - 5; if (edge > most && !T.air) { f.x *= most / edge; f.z *= most / edge; } f.bumped = false;
  if (!T.air && !T.wet && !(f.air < -1)) {               // too big for the shops, but wades through the traffic. Out of town it shoves past trees as well
    const feet = terrain(f.x, f.z) + 1.6 + (inTown(f.x, f.z) ? 2 : 0) + Math.max(0, f.air), wild = !inTown(f.x, f.z), body = unstick(f, Math.min(4, T.girth * S * 0.95), feet, W.arena, 3, wild), head = headClear(f, Math.min(9, T.nose * S * 0.85), feet, wild);
    if (body || head) { const lost_ = hypot(f.x - x0, f.z - z0), meant = (f.v || T.run) * dt; f.bumped = lost_ < meant * 0.5; if (!(clock < f.skirt)) f.round = Math.random() < 0.5 ? -1 : 1; f.skirt = clock + 0.9; }
    if (W.sites.length && wetAt(f.x, f.z) > (T.id === 'spino' || T.id === 'warspino' ? 2.6 : 1.6)) { f.x = x0; f.z = z0; f.skirt = clock + 1; }
  }
  if (!(T.wet && !(T.kind === 'swimmer'))) f.y = (T.kind === 'swimmer' ? f.base ?? terrain(f.x, f.z) : terrain(f.x, f.z)) + (T.kind === 'swimmer' ? f.air * (f.air < 0 ? S * 0.6 : 1) : f.air || 0);
  const v = hypot(f.x - x0, f.z - z0) / Math.max(dt, 1e-3); f.phase += Math.min(v, 40) * dt / S * strideOf(T); if (T.kind === 'mech') f.lame = f.morph; if (T.kind === 'bomber') f.wheels = f.morph; f.pace = lerp(f.pace || 0, clamp(v / ((T.run || 8) * 0.55), 0, 1), Math.min(1, dt * 6)); roomFor(f, T, S);
}
// You can't stand inside one. On top of a tank's fine
function roomFor(f, T, S) {
  if (victim || T.wet && T.kind !== 'boat') return; const px = me.x - f.x, pz = me.z - f.z, l = hypot(px, pz) || 0.01, room = T.girth * S * 0.95 + 0.35; if (me.driving || l > room || Math.abs(f.air || 0) > 1.5) return;
  if (T.kind === 'tank' && me.y > f.y + 1.1) { if (me.y < f.y + 1.5 && me.vy <= 0) { me.y = f.y + 1.5; me.vy = 0; me.ground = true; } return; }
  if (me.y - f.y < T.mid * 2 * S) { me.x += px / l * (room - l); me.z += pz / l * (room - l); }
}
