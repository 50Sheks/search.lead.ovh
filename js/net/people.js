/* How the other people in a match are drawn, and how they move: a skeleton worked out afresh each frame from what they're up to.
   Elbows and knees bend to wherever the hands and feet have to be, and hands take a moment to get there, so one thing runs into the next */
'use strict';

const WORKS = { smoke: 1.3, drink: 1.15, throw: 0.42 };           // seconds a hand's busy with each
const easeIn = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
// Where a knee or an elbow goes, between a and b. one, two: how long each half is. The rest: which way it sticks out
function crook(a, b, one, two, px, py, pz) {
  let x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2]; const l = hypot(x, y, z) || 0.001, k = Math.min(l, (one + two) * 0.999), at = (one * one - two * two + k * k) / (2 * k), out = Math.sqrt(Math.max(0, one * one - at * at)), s = l / k;
  x /= l; y /= l; z /= l; const q = px * x + py * y + pz * z; px -= x * q; py -= y * q; pz -= z * q; const m = hypot(px, py, pz) || 1;
  return [a[0] + x * at * s + px / m * out, a[1] + y * at * s + py / m * out, a[2] + z * at * s + pz / m * out];
}
function heardAct(o) {
  if (o.id === net.id && o.k === 'burn') me.alight = o.s; const p = net.others.get(o.id); if (!p) return;
  if (o.k === 'burn') p.alight = clock + o.s; else if (o.k === 'numb') p.numb = clock + o.s; else if (o.k === 'hurt') { p.hurtAt = clock; p.jerk = Math.random() < 0.5 ? -1 : 1; } else if (Object.hasOwn(WORKS, o.k)) { p.work = o.k; p.workAt = clock; if (o.k === 'smoke') p.litAt = clock; }
}
/* What somebody's body is doing, from one frame to the next. Whether they're on a wall or climbing isn't sent: it's plain enough from how they're moving
   and what's next to them */
function limber(p, dt, vy) {
  if (!(dt > 0)) return; const to = (k, v, rate) => { p[k] = (p[k] || 0) + (v - (p[k] || 0)) * (1 - Math.exp(-rate * dt)); };
  const s = Math.sin(p.yaw), c = Math.cos(p.yaw), v = hypot(p.vx, p.vz), f = -(p.vx * s + p.vz * c), r = p.vx * c - p.vz * s, on = (p.flags & 1) > 0, wings = (p.flags & 130) === 130, slid = sliding(p.flags) && !wings, was = p.vy || 0;
  to('surge', clamp((f - (p.f ?? f)) / dt / 45, -1, 1), 9); to('sway', clamp((r - (p.r ?? r)) / dt / 45, -1, 1), 9); p.f = f; p.r = r; to('vy', vy, 22);
  to('fwd', v > 0.8 ? f / v : 0, 12); to('aside', v > 0.8 ? r / v : 0, 12); to('go', clamp((v - 0.4) / 2, 0, 1), 12); to('pace', Math.min(1, v / 11), 10);
  p.phase = (p.phase + v * dt * lerp(2.1, 1.15, p.pace)) % (TAU * 64);
  to('slid', slid ? 1 : 0, 11); to('wings', wings ? 1 : 0, 9); to('duck', p.flags & 32 && !slid ? 1 : 0, 11); to('flat', lowness(p.flags) === 2 ? 1 : 0, 8); to('sights', p.flags & 4 ? 1 : 0, 13); to('tote', !(p.flags & 68) && on && !slid && v > 9.5 && p.fwd > 0.4 && clock - (p.shotAt ?? -9) > 0.3 ? 1 : 0, 9);
  // Off the ground: jumping, on a wall, or going up one
  p.offFor = on ? 0 : (p.offFor || 0) + dt; let wall = 0, climb = 0;
  if (p.offFor > 0.07) {
    if (!wings && v > 6 && p.vy > -4 && p.vy < 5) for (const q of [-1, 1]) if (blocked(p.x + c * 0.8 * q, p.y + 1, p.z - s * 0.8 * q)) wall = q;
    if (!wall && p.vy > 1 && !(p.flags & 128) && blocked(p.x - s * 0.75, p.y + 0.9, p.z - c * 0.75)) climb = 1;
  }
  to('wall', wall, 12); to('climb', climb, 14); to('air', on || wall ? 0 : 1, 13); to('jets', p.flags & 128 && !wings ? 1 : 0, 16);
  if (on && p.lofted) p.dipV = (p.dipV || 0) - clamp(-Math.min(was, p.fell_ || 0) * 0.17, 0.25, 1.9); p.fell_ = on ? 0 : Math.min(p.fell_ || 0, p.vy); p.lofted = !on;       // knees give as they land
  const h = Math.min(dt, 0.03); p.dipV = (p.dipV || 0) + (-(p.dip || 0) * 170 - (p.dipV || 0) * 17) * h; p.dip = clamp((p.dip || 0) + p.dipV * h, -0.2, 0.05);
  // Turning on the spot: the feet stay put until they have to catch up
  const off = q => Math.atan2(Math.sin(p.yaw - q), Math.cos(p.yaw - q)); p.feet ??= p.yaw; const d = off(p.feet); if (v > 1.2 || !on) { p.feet += d * (1 - Math.exp(-14 * dt)); p.steps = false; } else if (Math.abs(d) > 0.65) p.steps = true;
  if (p.steps) { p.feet += clamp(d, -7 * dt, 7 * dt); if (Math.abs(off(p.feet)) < 0.06) p.steps = false; } if (Math.abs(off(p.feet)) > 1) p.feet = p.yaw - Math.sign(d); to('shuffle', p.steps ? 1 : 0, 14);
  if (p.flags & 64) { if (!p.loading) { p.loading = true; p.loadAt = clock; } } else p.loading = false;
  if (p.held === undefined) p.held = p.gun; else if (p.held !== p.gun) { p.old = p.held; p.held = p.gun; p.swapAt = clock; }
}

// Someone in a tracksuit and vest, flashing pale while they can't be hurt yet
const SUITS = [[0.16, 0.34, 0.62], [0.7, 0.16, 0.14], [0.16, 0.46, 0.3], [0.78, 0.5, 0.1], [0.45, 0.24, 0.6], [0.12, 0.5, 0.55], [0.72, 0.3, 0.46], [0.42, 0.34, 0.22], [0.3, 0.34, 0.4], [0.55, 0.62, 0.16], [0.2, 0.22, 0.5], [0.5, 0.14, 0.24]];
const VEST = [0.13, 0.14, 0.16], POUCH = VEST.map(k => k * 1.7), SKINS = [[0.86, 0.66, 0.53], [0.55, 0.36, 0.25], [0.72, 0.5, 0.36], [0.36, 0.23, 0.16]], BOOT = [0.07, 0.07, 0.08], STRIPE = [0.9, 0.9, 0.88], MITT = [0.62, 0.05, 0.05];
// A gun from too far off to make out: a dark body, a barrel and a stock, as long as the real one
const LONG = { Pistol: 0.26, Automatic: 0.62, Shotgun: 0.8, Sniper: 1, Special: 0.75, Wonder: 0.7 };
function roughGun(G, id, L) { const l = LONG[ARMS[id].cls] || 0.6, put = (m, c) => L.box.add(mul(G, m), c, c, c * 1.1, MAT.metal); put(trs(0, 0, -l * 0.25, 0, 0, 0, 0.055, 0.085, l * 0.55), 0.13); if (l > 0.3) { put(trs(0, 0.01, -l * 0.7, 0, 0, 0, 0.028, 0.03, l * 0.5), 0.09); put(trs(0, -0.03, l * 0.12, 0, 0, 0, 0.045, 0.1, l * 0.24), 0.16); } }
// Where the left hand goes to change a magazine: [how far through, where]. g: on the gun, b: on the body
const RELOAD = [[0, 'g', 0, -0.1, -0.12], [0.14, 'g', 0, -0.24, -0.1], [0.3, 'b', -0.24, 0.12, -0.1], [0.42, 'b', -0.2, 0.08, -0.14], [0.6, 'g', 0, -0.26, -0.1], [0.68, 'g', 0, -0.11, -0.12], [0.8, 'g', -0.04, 0.05, 0], [0.9, 'g', -0.05, 0.06, 0.13], [1, 'g', -0.01, -0.04, -0.27]];
// A frame for a bone from a down to b, as long as `long` when it isn't stretched. Its front, -z, goes the way the joint (at) sticks out from the line between ends p and q. side: -1 for the left one
function boned(a, b, long, at, p, q, side = 1, wide = 1) {
  let Y = [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; const l = hypot(...Y) || 1e-3; Y = Y.map(v => v / l); let Z = [0, 1, 2].map(i => (p[i] + q[i]) / 2 - at[i]); const d = Z[0] * Y[0] + Z[1] * Y[1] + Z[2] * Y[2]; Z = Z.map((v, i) => v - Y[i] * d); const m = hypot(...Z) || 1; Z = Z.map(v => v / m);
  const X = [Y[1] * Z[2] - Y[2] * Z[1], Y[2] * Z[0] - Y[0] * Z[2], Y[0] * Z[1] - Y[1] * Z[0]], k = side * wide, s = l / long; return [X[0] * k, X[1] * k, X[2] * k, 0, Y[0] * s, Y[1] * s, Y[2] * s, 0, Z[0] * wide, Z[1] * wide, Z[2] * wide, 0, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, 1];
}
const HAIR = [[0.09, 0.06, 0.04, MAT.fur], [0.2, 0.12, 0.06, MAT.fur], [0.05, 0.045, 0.045, MAT.fur], [0.34, 0.24, 0.13, MAT.fur], [0.3, 0.29, 0.28, MAT.fur]];
const spotOn = (m, x, y, z) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
const blend = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// tiny: someone a long way off, in as few pieces as will still look like somebody running
function drawPerson(p, L, near, tiny) {
  const safe = p.flags & 8 && !p.fell ? 0.45 + 0.35 * Math.sin(clock * 14) : 0, suit = (p.suit ? p.suit : solo() || guest ? SUITS[(p.id - 1) % SUITS.length] : TEAMS[teamOf(p.id)].color.map((v, i) => v * (0.62 + (p.id * 7 + i * 3) % 5 * 0.05))).map(v => v + (1 - v) * safe), dark = suit.map(v => v * 0.5), SKIN = SKINS[p.id % 4];
  const gap = clamp(clock - (p.drewAt ?? clock), 0, 0.1); p.drewAt = clock; const toward = (k, v, rate) => p[k] = p[k] === undefined ? v : p[k] + (v - p[k]) * (1 - Math.exp(-rate * gap));
  const n = k => p[k] || 0, since = k => clock - (p[k] ?? -99), dead = p.fell ? clock - p.fell : -1, limp = p.fell ? easeIn(dead / 0.22) : 0, alive = 1 - limp;
  // Going down: the knees go, then the rest follows, whichever way it was already heading
  if (p.fell && !p.die) p.die = n('flat') > 0.5 ? 'flat' : p.blown ? 'back' : n('fwd') * n('pace') > 0.45 ? 'front' : ['back', 'back', 'front', 'side'][Math.random() * 4 | 0];
  const drop = p.fell ? clamp((dead - 0.07) / (p.blown ? 0.38 : 0.52), 0, 1) ** 2 : 0, late = dead - (p.blown ? 0.45 : 0.59), over = drop * 1.5 - (late > 0 ? 0.16 * Math.exp(-8 * late) * Math.abs(Math.sin(13 * late)) : 0), hop = p.blown ? Math.max(0, Math.sin(Math.min(1, dead / 0.45) * Math.PI)) * 0.7 : 0;
  const slid = n('slid') * alive, duck = n('duck') * alive, air = n('air') * alive * (1 - n('climb')), climb = n('climb') * alive, wall = n('wall') * alive, go = n('go') * alive * (1 - slid) * (1 - air) * (1 - climb), pace = n('pace') * (1 - slid) * alive, F = n('fwd'), R = n('aside'), aim = n('sights') * alive, tote = n('tote') * alive, jets = n('jets') * alive, wings = n('wings') * alive;
  const flat = p.fell && p.die !== 'flat' ? n('flat') * alive : n('flat');       // on their belly, head where they'd stand and the rest behind
  const S0 = Math.sin(p.phase), C0 = Math.cos(p.phase), breath = Math.sin(clock * 1.8 + p.id * 2), hit = Math.exp(-since('hurtAt') / 0.13) * alive, shot = Math.exp(-since('shotAt') / 0.06) * alive;
  const lean = slid * 0.75 - pace * F * 0.1 * (1 - slid) - n('surge') * 0.07 * alive * (1 - slid), tilt = -n('sway') * 0.08 * alive * (1 - slid) + wall * 0.27;
  let M = trs(p.x, p.y + (p.fell ? drop * 0.14 + hop - Math.max(0, dead - 3.2) * 0.6 : 0), p.z, p.yaw, 0, 0, p.size || 1); if (wall || Math.abs(tilt) > 0.002) M = mul(M, mul(trs(0, 1.1, 0, 0, 0, tilt), trs(0, -1.1, 0)));
  const nod = lean * (1 - wings) - wings * clamp(1.5 - Math.atan2(n('vy'), Math.max(4, hypot(p.vx || 0, p.vz || 0))), 0.9, 2.6) + (p.die === 'back' ? over : p.die === 'front' ? -over : 0); if (wings > 0.01) M = mul(M, mul(trs(0, 1, 0, 0, nod), trs(0, -1, 0))); else M = mul(M, trs(0, 0, 0, 0, nod, p.die === 'side' ? over * (p.way || 1) : 0));
  const far = near ? '' : 'Far', add = (mesh, m, col, e = 0) => L[mesh].add(mul(M, m), col[0], col[1], col[2], e), limb = (a, b, r, col) => add('cyl' + far, between(a, b, r), col), ball = (at, r, col) => add('sphere' + far, trs(at[0], at[1], at[2], 0, 0, 0, r), col);

  /* Hips and shoulders. They turn against each other as they run, and the hips face more the way they're going */
  const id = GUN_IDS[p.gun], mini = id === 'minigun', S = ARMS[id], two = S?.cls !== 'Pistol', heads = Math.atan2(R, Math.abs(F) + 0.05) * (F < -0.2 ? -1 : 1), stay = Math.atan2(Math.sin((p.feet ?? p.yaw) - p.yaw), Math.cos((p.feet ?? p.yaw) - p.yaw)) * (1 - go) * alive, hipYaw = -heads * 0.6 * go + stay * 0.6;
  const hip = lerp(lerp(lerp(0.9, 0.42, slid), 0.43, duck) + n('dip') * (1 - slid) + go * (0.025 - 0.05 * pace * C0 * C0) + breath * 0.004 * (1 - go), lerp(0.52, 0.88, drop), limp) * (1 - flat) + 0.17 * flat;
  const T = trs(0.02 * go * C0, hip, 0.7 * flat, (two ? -0.24 : -0.08) * (1 - slid * 0.6) * alive + hipYaw * 0.25 - 0.17 * go * pace * C0 + p.jerk * 0.3 * hit || 0, (1 - flat) * (((-0.05 - 0.05 * aim - 0.09 * tote - 0.13 * duck + 0.08 * climb - 0.16 * jets) * (1 - slid) + 0.13 * hit + 0.035 * shot + breath * 0.008) * alive + (p.fell ? (p.die === 'back' ? -0.45 : 0.3) * limp * (1 - drop) : 0)) - flat * (1.27 + 0.2 * limp), 0.045 * go * S0 - 0.05 * go * R);
  const neck = spotOn(T, 0, 0.56, 0), skull = spotOn(T, 0, 0.75, -0.015), pelvis = trs(0, hip, 0.7 * flat, hipYaw * (1 - flat), -1.45 * flat, 0.05 * go * C0);

  /* Feet: a run, a stance, or whatever else they're at */
  const legs = [];
  for (const q of [-1, 1]) {
    const c = q * C0, s = q * S0, behind = (1 - c) / 2, lift = Math.max(0, -s) * lerp(0.08, 0.3, pace) * (0.7 + 0.8 * behind), reach = lerp(0.2, 0.47, pace);
    const turn_ = stay, ca = Math.cos(turn_), sa = Math.sin(turn_), sx = q * 0.16, sz = q > 0 ? 0.15 : -0.14, up = n('shuffle') * (1 - go) * Math.max(0, Math.sin(clock * 15 + q * 1.57)) * 0.1;
    let foot = blend([sx * ca + sz * sa, 0.09 + up, sz * ca - sx * sa], [q * 0.1 + reach * 0.55 * c * R, 0.09 + lift, -reach * c * F], go), toe = -lift * 2.4 * behind * go + 0.35 * go * pace * Math.max(0, c) * Math.max(0, -s);
    if (duck > 0.01) foot = blend(foot, [q * 0.15 + 0.12 * c * R * go, 0.09 + lift * 0.4 * go, (q < 0 ? -0.33 : 0.36) - 0.16 * c * F * go], duck);
    if (air > 0.01) { const rise = clamp(n('vy') / 7 + 0.45, 0, 1), tuck = q < 0 ? [-0.12, hip - 0.46, -0.24] : [0.13, hip - 0.62, 0.27], hang = [q * 0.17, hip - 0.77, q * 0.13 - 0.03]; foot = blend(foot, blend(blend(hang, tuck, rise), [q * 0.1, hip - 0.74, 0.27 + q * 0.05], jets), air); toe = lerp(toe, -0.55, air); }
    if (wings > 0.01) { foot = blend(foot, [q * 0.34, hip - 0.76, 0.06], wings); toe = lerp(toe, -1, wings); }
    if (climb > 0.01) { foot = blend(foot, [q * 0.14, hip - 0.52 + 0.24 * Math.sin(clock * 11 + q * 1.57), -0.24], climb); toe = lerp(toe, 0.2, climb); }
    if (slid > 0.01) { foot = blend(foot, q < 0 ? [-0.12, 0.1, -0.86] : [0.17, 0.14, -0.5], slid); toe = lerp(toe, 0.35, slid); }
    if (limp) { foot = blend(foot, blend([q * 0.15, 0.09, q > 0 ? 0.1 : -0.06], p.die === 'front' ? [q * 0.2, 0.1, 0] : q > 0 ? [0.27, 0.27, 0.02] : [-0.16, 0.06, 0.04], drop), limp); toe = lerp(toe, -0.5 * drop, limp); }
    if (flat > 0.01) { foot = blend(foot, [q * (0.2 + 0.05 * go * (1 - c)), 0.1, 1.5 - 0.14 * go * (1 - c * F)], flat); toe = lerp(toe, -1.25, flat); }
    const a = hipYaw * 0.8, top = spotOn(pelvis, q * 0.11, 0, 0), knee = crook(top, foot, 0.45, 0.43, (-Math.sin(a) + q * (0.16 + 0.15 * duck)) * (1 - flat) + q * flat, -0.2 * flat, -Math.cos(a) * (1 - flat)); legs.push([q, top, knee, foot, a, toe]);
  }

  /* Hands. The gun's held out from the chest and points where they look; the left hand comes off it when there's something else to do */
  const gp = toward('gp', tote ? -tote * (two ? 0.5 : 0.85) : 0, 14), loadK = p.loading && !p.fell ? clamp((clock - p.loadAt) / ((S?.reload || 1.6) * config.reloadPace), 0, 1) : -1, busy = loadK >= 0 ? Math.min(1, loadK * 9, (1 - loadK) * 7) : 0, swap = since('swapAt') < 0.36 ? Math.sin(since('swapAt') / 0.36 * Math.PI) : 0, reloads = toward('reloads', busy, 14);
  const chest = spotOn(T, 0.1, lerp(0.43, 0.555, aim) - 0.06 * tote - swap * 0.22 - reloads * 0.03 - (mini ? 0.2 : 0), -0.05), jog = tote * go * S0; if (flat > 0.01) for (const [i, v] of [[0, 0.1], [1, 0.3 - reloads * 0.04], [2, 0.2]]) chest[i] = lerp(chest[i], v, flat);
  const G = mul(trs(chest[0], chest[1] + 0.012 * go * Math.abs(S0), chest[2], tote * (two ? 0.75 : 0.25) + jog * 0.12 + reloads * 0.22, clamp(p.pitch, -1.4, 1.4) * (1 - tote * 0.8) - nod + gp + 0.09 * shot - swap * 0.9 + reloads * 0.28 + jog * 0.05, reloads * 0.4 + tote * (two ? 0.25 : 0) - jets * 0.1), trs(lerp(0.05, 0, aim), 0, -0.3 + 0.055 * shot + tote * 0.07 + swap * 0.1));
  const work = p.work && since('workAt') < WORKS[p.work] && !p.fell ? p.work : null, wk = work ? since('workAt') / WORKS[work] : 0, calls = p.callAt > clock - 1.1 && !p.fell, tablet = !p.fell && !p.foe && net.skies?.some(s => s.id === 'ac130' && s.by === p.id), mouth = spotOn(trs(skull[0], skull[1], skull[2], 0, clamp(p.pitch - nod, -0.8, 0.8)), -0.03, -0.07, -0.16);
  if (wings > 0.01 && !p.loading) { const w = wings * (1 - aim), at = spotOn(T, 0.62, 0.2, -0.12); G[12] = lerp(G[12], at[0], w); G[13] = lerp(G[13], at[1], w); G[14] = lerp(G[14], at[2], w); }
  const grip = mini ? [0, 0.13, -0.1] : two ? id === 'pump' && since('shotAt') > 0.12 && since('shotAt') < 0.5 ? [-0.01, -0.04, -0.27 + 0.13 * Math.sin((since('shotAt') - 0.12) / 0.38 * Math.PI)] : [-0.01, -0.04, -0.27] : [-0.03, -0.06, 0.03]; let left = spotOn(G, ...grip), right = spotOn(G, 0, mini ? 0 : -0.05, mini ? 0.22 : 0.03), quick = 26;
  if (S?.bolt && since('shotAt') > 0.14 && since('shotAt') < 0.62 && !p.fell) { const k = (since('shotAt') - 0.14) / 0.48; right = spotOn(G, 0.05, 0.035 + 0.03 * Math.sin(k * Math.PI), 0.02 + 0.13 * Math.sin(k * Math.PI)); }        // working the bolt
  if (loadK >= 0) { let i = 1; while (i < RELOAD.length - 1 && RELOAD[i][0] < loadK) i++; const spot = q => q[1] === 'g' ? spotOn(G, q[2], q[3], q[4]) : spotOn(T, q[2], q[3], q[4]), a = RELOAD[i - 1], b = RELOAD[i]; left = blend(spot(a), spot(b), easeIn((loadK - a[0]) / (b[0] - a[0]))); }
  else if (tote > 0.3 && !two) left = [-0.27, hip + 0.27 + 0.1 * S0 * pace, -0.12 - 0.3 * S0 * pace];        // one-handed: the other arm pumps
  if (wings > 0.4 && loadK < 0) left = spotOn(T, -0.66, 0.2, 0.02); else if (wall < -0.3) left = spotOn(T, -0.5, 0.5, -0.12); else if (climb > 0.3) left = [-0.16, hip + 0.98 + 0.12 * Math.sin(clock * 11), -0.42]; else if (slid > 0.4 && aim < 0.5 && loadK < 0) left = [-0.42, hip + 0.02, 0.32]; else if (air > 0.5 && n('vy') < -4.5 && aim < 0.5 && loadK < 0) left = spotOn(T, -0.55, 0.5 + 0.08 * Math.sin(clock * 9), -0.16);
  if (tablet) left = [-0.22, neck[1] - 0.16, -0.4]; else if (calls) left = [-0.3, neck[1] + 0.42, -0.2];
  if (work === 'throw') { left = wk < 0.4 ? blend(left, spotOn(T, -0.36, 0.72, 0.26), easeIn(wk / 0.4)) : blend(spotOn(T, -0.36, 0.72, 0.26), spotOn(T, -0.02, 0.38, -0.66), easeIn((wk - 0.4) / 0.35)); quick = 60; } else if (work) left = wk < 0.82 ? mouth : left;
  if (p.fell && p.die !== 'flat') { const out = drop < 1 ? 1 : 0.9, back_ = p.die === 'back', where = q => p.die === 'side' ? [q * 0.16, hip + 0.42, -0.42] : back_ ? [q * 0.62 * out, hip + (q > 0 ? 0.72 : 0.3), 0.06 - 0.35 * (1 - drop)] : [q * 0.46, hip + (q > 0 ? 0.86 : 0.3), -0.06 - 0.3 * (1 - drop)]; left = blend(left, where(-1), limp); right = blend(right, where(1), limp); quick = 15; }
  if (p.lh) { const k = 1 - Math.exp(-quick * gap); p.lh = blend(p.lh, left, k); p.rh = blend(p.rh, right, p.fell ? k : 1); } else { p.lh = left; p.rh = right; } left = p.lh; right = p.rh;

  /* And now draw it all */
  const man = models.man || {}, away = hypot(M[12] - Batch.eye[0], M[13] + 1 - Batch.eye[1], M[14] - Batch.eye[2]) * Batch.eye[3] / (p.size || 1), body = (away < 5 ? man.close || man.half : away < 13 ? man.half || man.close : away < 30 ? null : man.tiny) || man.plain || man.tiny;
  if (tiny || !body) {
    for (const [q, top, , foot] of legs) L.cylFar.add(mul(M, between(top, foot, 0.085)), dark[0], dark[1], dark[2], 0);
    const put = (x, y, z, sx, sy, sz, col) => L.box.add(mul(M, mul(T, trs(x, y, z, 0, 0, 0, sx, sy, sz))), col[0], col[1], col[2], 0); put(0, 0.32, 0, 0.44, 0.6, 0.28, suit); put(0, 0.33, -0.03, 0.36, 0.4, 0.3, p.vest || VEST); const hat = p.hat || suit.map(v => v * 0.85); L.sphereFar.add(mul(M, trs(skull[0], skull[1], skull[2], 0, 0, 0, 0.13, 0.15, 0.14)), hat[0], hat[1], hat[2], 0); if (p.foe && TYPES[p.foe.type].kit.shield && !p.fell) put(-0.07, 0.17, -0.42, 0.54, 1.02, 0.04, p.hat.map(v => v * 0.55));
    L.cylFar.add(mul(M, between(spotOn(T, 0.24, 0.49, 0), right, 0.055)), suit[0], suit[1], suit[2], 0); L.cylFar.add(mul(M, between(spotOn(T, -0.24, 0.49, 0), left, 0.055)), suit[0], suit[1], suit[2], 0);
  } else {
    const part = (name, m, ...cols) => { const set = body[name], W0 = mul(M, m); if (set) for (let i = 0; i < set.length; i++) if (set[i]) { const c = cols[i] || cols[0]; set[i].add(W0, c[0], c[1], c[2], c[3] ?? 0); } };
    const K_ = p.foe && TYPES[p.foe.type].kit, weave = K_ && !(K_.oilskin || K_.riot || K_.scuba || K_.gold) ? MAT.camouflage : MAT.cloth, CLOTH_ = [...suit, K_?.oilskin ? MAT.wet : weave], LEGS_ = [...(weave < -7.35 ? suit.map(v => v * 0.82) : dark), weave], PAD = [0.075, 0.078, 0.085, MAT.wet], SOLE = [0.035, 0.035, 0.035], BOOT_ = p.foe ? [0.085, 0.07, 0.055, MAT.wet] : [...BOOT, MAT.wet], STRIPE_ = p.foe ? LEGS_ : STRIPE;
    for (const [q, top, knee, foot, a, toe] of legs) {
      const fat = p.foe && TYPES[p.foe.type].kit.suit ? 1.18 : 1; part('thigh', boned(top, knee, 0.45, knee, top, foot, q, fat), LEGS_, LEGS_, LEGS_, STRIPE_); part('shin', boned(knee, foot, 0.43, knee, top, foot, q, fat), LEGS_, PAD, BOOT_, STRIPE_); part('boot', mul(trs(foot[0], foot[1], foot[2], a, toe), trs(0, 0, 0, 0, 0, 0, q * fat, 1, 1)), BOOT_, p.foe ? SOLE : STRIPE);
    }
    part('hips', pelvis, LEGS_, PAD, BRASSY); part('torso', T, CLOTH_, [...suit.map(v => v * 0.8), MAT.cloth]); if (!p.foe) { part('vest', T, [...VEST, MAT.cloth], [...POUCH, MAT.cloth]); if (near) part('pack', T, LEGS_, PAD); }
    const drinks = work === 'drink' && wk < 0.82 ? 0.45 : 0, HL = trs(skull[0], skull[1], skull[2], toward('peek', -hipYaw * 0.1, 8) - hit * 0.2 * (p.jerk || 0), (clamp(p.pitch, -0.8, 0.8) - lean * 0.95) * alive * (1 - wings) + wings * 0.5 + drinks + 0.25 * limp * (p.die === 'front' ? 1 : -1) + 0.1 * hit, -0.1 * aim * (two ? 1 : 0.3)), H = mul(M, HL), head = (mesh, m, col, e = 0) => L[mesh].add(mul(H, m), col[0], col[1], col[2], e);
    part('head', HL, ...faceOf(SKIN, p.id)); if (!p.foe) { const hat = [...suit.map(k => k * 0.85), MAT.grip]; part('helmet', HL, hat, PAD, LEGS_); if (near) { part('strap', HL, PAD); part('shades', HL, PAD, [0.03, 0.04, 0.06, MAT.wet]); } }
    const GLOVE = [...(p.foe ? BOOT : MITT), MAT.cloth];
    for (const [q, hand] of [[1, right], [-1, left]]) { const sh = spotOn(T, q * 0.24, 0.49, 0), el = crook(sh, hand, 0.31, 0.3, q * (0.55 + 0.4 * flat), -0.8 + 0.45 * flat, 0.25), F_ = boned(el, hand, 0.3, el, sh, hand, q), fist = F_.slice(); for (let i = 0; i < 3; i++) fist[12 + i] = hand[i]; part('upper', boned(sh, el, 0.31, el, sh, hand, q), CLOTH_, LEGS_); part('fore', F_, CLOTH_, GLOVE, p.foe ? PAD : CLOTH_); part('hand', fist, GLOVE, PAD); }
    if (p.foe) kitOut(p, M, T, HL, G, legs, left, L);
    // A light in the hand to call something in, the AC-130's tablet, a bottle, a ciggie
    if (calls && !tablet) { add('cyl' + far, trs(left[0], left[1] + 0.08, left[2], 0, 0, 0.15, 0.025, 0.2, 0.025), VEST); add('sphere' + far, trs(left[0] - 0.015, left[1] + 0.2, left[2], 0, 0, 0, 0.05), [1, 0.4, 0.2], 1); } else if (tablet) { add('soft', trs(-0.08, neck[1] - 0.12, -0.42, 0, -0.7, 0, 0.3, 0.2, 0.03), VEST); add('soft', trs(-0.08, neck[1] - 0.108, -0.405, 0, -0.7, 0, 0.26, 0.16, 0.02), [0.35, 0.8, 0.5], 0.8); }
    if (near && work === 'drink') { const up = wk < 0.82 ? 1 : 0; add('cyl', mul(trs(left[0], left[1], left[2], 0, up * 1.9), trs(0, 0.02, 0, 0, 0, 0, 0.035, 0.17, 0.035)), [0.16, 0.42, 0.2]); add('cyl', mul(trs(left[0], left[1], left[2], 0, up * 1.9), trs(0, 0.14, 0, 0, 0, 0, 0.014, 0.09, 0.014)), [0.16, 0.42, 0.2]); }
    if (near && !p.fell && since('litAt') < config.rush.time && since('litAt') > 0.5) { head('cylFar', trs(0.03, -0.075, -0.15, 0.2, Math.PI / 2, 0, 0.008, 0.08, 0.008), STRIPE); head('sphereFar', trs(0.022, -0.075, -0.195, 0, 0, 0, 0.011), [1, 0.35, 0.08], 1); if (clock > (p.puffAt || 0)) { p.puffAt = clock + 0.35; const at = spotOn(H, 0.02, -0.05, -0.24); puff(at[0], at[1], at[2], 1, 0.35, [0.82, 0.83, 0.85], 0, 0.05); } }
  }
  if (wings > 0.25) for (const [q, hand] of [[1, right], [-1, left]]) {        // cloth from wrist to hip, and between the legs
    const sh = spotOn(T, q * 0.2, 0.44, 0.05), hp = spotOn(T, q * 0.16, -0.05, 0.05), leg = legs.find(l => l[0] === q), foot = leg[3], knee = leg[2], tip = [hand[0], hand[1] - 0.03, hand[2] + 0.03];
    for (const [a, b, c, col] of [[sh, tip, hp, suit], [hp, tip, knee, dark], [hp, knee, [0, hip - 0.1, 0.04], dark], [knee, foot, [0, hip - 0.1, 0.04], suit], [foot, [0, foot[1] + 0.08, foot[2]], [0, hip - 0.1, 0.04], dark]]) L.sail.add(mul(M, cloth(a, b, c)), col[0], col[1], col[2], MAT.cloth);
  }
  if (jets > 0.3) { const f = 0.7 + 0.3 * Math.sin(clock * 90); for (const q of [-1, 1]) add('sphereFar', mul(T, trs(q * 0.09, 0.1 - 0.06 * f, 0.2, 0, 0, 0, 0.05 * f, 0.15 * f, 0.05 * f)), [1, 0.7, 0.35], 1); if (!tiny && clock > (p.puffAt || 0)) { p.puffAt = clock + 0.04; const at = spotOn(M, 0, hip, 0.28); puff(at[0], at[1], at[2], 1, 1.4, [0.8, 0.82, 0.86], 0, 0.08); } }
  const shown = swap && since('swapAt') < 0.17 && ARMS[GUN_IDS[p.old]] ? GUN_IDS[p.old] : id; if (!shown || dead > 5) return;
  // Let go of, it drops where it was, spinning a bit
  const W_ = p.fell ? trs(p.x + Math.cos(p.yaw) * 0.35 * Math.min(1, dead * 2), p.y + Math.max(0.05, 1.15 + 0.6 * dead - 7 * dead * dead) - Math.max(0, dead - 3.2) * 0.6, p.z - Math.sin(p.yaw) * 0.35 * Math.min(1, dead * 2), p.yaw + 0.5 * easeIn(dead * 2) * (p.way || 1), 0, 1.5 * easeIn(dead * 2.4), p.size || 1) : mul(M, G);
  p.tip = spotOn(W_, 0, 0.01, -ARMS[shown].tip); p.tipAt = clock;        // where their shots are drawn from
  if (near) drawGun(W_, shown, L, p.tier > 1 ? { ammo: 9, tier: p.tier, fx: p.fx } : { ammo: 9 }); else roughGun(W_, shown, L);
}
