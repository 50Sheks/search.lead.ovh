/* Draws each frame, and picks the picture quality this computer can keep up with */
'use strict';

// Pixels are what slow graphics cards run out of, so if frames take too long the picture is made smaller and stretched to fit, which
// hardly shows. After that the finishing touches go: 1 loses the soft shade and moving reflections, 0 the glare too. Once it has run
// smoothly for a while it tries the next one up. The level that suits this computer is remembered
// Last of all, how much sooner things switch to their simpler shapes as they get further off
// The last number is samples for each dot, which smooth the edges. Four cost a quarter of the whole frame and barely look better than two, so that goes first
const LEVELS = [[1, 2, 1, 4], [1, 2, 1.1, 2], [0.9, 2, 1.15, 2], [0.8, 2, 1.25, 2], [0.7, 2, 1.45, 2], [0.68, 1, 1.6, 2], [0.6, 1, 1.8, 2], [0.52, 0, 2.1, 2]];
let samples = 4, better = false;                          // better: it's running well enough to try the next level up
let level = 0, rough = 1, fancy = 2, sharp = 1, pace = 16, paceN = 0, paceAt = 0, easyFor = 0, wait = 8000, before = null, rising = false, slowFor = 0;
function setLevel(n) { level = clamp(n, 0, LEVELS.length - 1); [sharp, fancy, rough, samples] = LEVELS[level]; better = false; paceN = easyFor = slowFor = 0; pace = 16.7; try { localStorage.setItem('grimsby-looks', level); } catch { /* no storage here */ } }
let tried = false;                                       // whether this computer has a level that suits it yet
try { tried = localStorage.getItem('grimsby-looks') !== null; setLevel(Math.round(+localStorage.getItem('grimsby-looks')) || 0); } catch { /* no storage here */ }
function keepPace() {
  const now = performance.now(), ms = now - paceAt; paceAt = now;
  if (ms > 400 || mode !== 'playing') return;            // paused or in the background
  pace += (Math.min(ms, 50) - pace) * 0.03; paceN++;     // one long pause says nothing about how fast it usually goes
  slowFor = pace > 18.8 ? slowFor + ms : 0;
  easyFor = pace < 17.8 ? easyFor + ms : 0;
  if (paceN > 50 && slowFor > (pace > 27 ? 400 : 1500)) {
    if (!before) before = { level, pace }; const was = rising; rising = false;
    if (level < LEVELS.length - 1) { if (was) wait = Math.min(120000, wait * 2.5); setLevel(level + (pace > 27 && !was ? 2 : 1)); }       // a step up that didn't work out: longer before the next try
    else if (before.level < level && pace > before.pace * 0.9) { setLevel(before.level); paceN = -3600; }         // it made no difference, so something else is holding it up: have the good looks back
  } else if (easyFor > 3000) { before = null; if (rising && easyFor > 8000) { wait = 8000; rising = false; } better = level > 0 && easyFor > wait; }
}
// Changing the picture's size holds everything up for a moment, so it's only made better when nobody will notice: coming back from a
// menu, between rounds, or on respawning
function polish() { if (better) { setLevel(level - 1); rising = true; } }

const aimFov = () => Math.min(spec().zoom || 58, config.fov * 0.725);       // aiming always brings things closer, however narrow the view is set
function render() {
  up();
  keepPace();
  const dpr = Math.min(devicePixelRatio || 1, 1.5) * sharp, w = Math.round(ui.clientWidth * dpr), h = Math.round(ui.clientHeight * dpr);
  if (view.width !== w || view.height !== h) { view.width = w; view.height = h; paceN = easyFor = 0; pace = 16.7; }        // the canvas shrinks too: a big one is slow just to put on screen
  if (!w || !h) return;
  const eye = eyePos(), s = gun.scope, ease = s * s * (3 - 2 * s), fov = lerp(config.fov, aimFov(), ease), aspect = w / h;
  const slim = lens => aspect > 1.5 ? lens : Math.atan(Math.tan(lens * Math.PI / 360) * 1.5 / aspect) * 360 / Math.PI;       // tall windows see more up and down, so the sides aren't lost
  const j = calm ? 0 : shake * 0.03 * (1 - ease);         // the scope picture never shakes away from where the bullet goes
  if (mode === 'dead') eye[1] -= Math.min(1.2, (clock - stats.end) * 2);
  let lens = fov + me.wide;
  if (onGun()) { gunEye().forEach((v, i) => { eye[i] = v; }); lens *= 1 - 0.45 * (me.zoom || 0); }
  else if (me.driving) {                                 // chase camera, pulled in if something is in the way
    const v = hypot(car.vx, car.vz), d = facing(me.yaw, me.pitch), back = d.map(k => -k), mid = [car.x, car.camY + 1.5, car.z];
    const far = Math.max(1.5, Math.min(6 + v * 0.05, rayWorld(mid, back, 9) - 0.4));
    for (let i = 0; i < 3; i++) eye[i] = mid[i] + back[i] * far;
    eye[1] = Math.max(eye[1], terrain(eye[0], eye[2]) + 0.4);
    lens = fov + v * 0.55;
  }
  const ship = shipView(), haze = W.haze; if (ship) { ship.eye.forEach((v, i) => { eye[i] = v; }); lens = ship.lens; W.haze *= 0.25; }        // through the AC-130's camera, which sees further
  const cam = trs(...eye, (ship ? ship.yaw : aimYaw()) + Math.sin(clock * 61) * j, (ship ? ship.pitch : aimPitch()) + Math.sin(clock * 53) * j, mode === 'dead' ? Math.min(0.5, clock - stats.end) : calm || ship ? 0 : me.bank + me.lean + me.drunk * me.drunk * Math.sin(clock * 0.8) * 0.13);
  lens = slim(Math.min(lens, 125));
  const V = rigidInverse(cam), VP = mul(perspective(lens, aspect, 0.12, 1600), V), LP = lightMatrix(me.x, me.z); sights.eye = eye; sights.lens = VP;
  Batch.eye = [...eye, Math.tan(lens * Math.PI / 360) / 0.767 * rough];

  if (!restock(me.x, me.z)) detail(me.x, me.z);
  const { still, moving, hands, glow, simple } = R;
  // What can be seen: the four sides of the view. Close things get slack, as their shadows can still reach in
  const sides = [[0, 1], [0, -1], [1, 1], [1, -1]].map(([i, q]) => { const p = [0, 4, 8, 12].map(k => VP[k + 3] + q * VP[k + i]), l = hypot(p[0], p[1], p[2]); return p.map(v => v / l); }), lost = THICK / W.haze;
  const inView = (x, y, z, r) => { const d = hypot(x - eye[0], z - eye[2]); if (d < 62) r += 7; else if (d - r > lost) return false; for (const p of sides) if (p[0] * x + p[1] * y + p[2] * z + p[3] < -r) return false; return true; };
  for (const l of [moving, hands, glow]) for (const k in l) l[k].n = 0;
  // Nearest first, so what's behind them needn't be painted. Only the first few get every hair
  const posed = (f, d, M, L, draw) => {                   // d: how far off it looks, allowing for a scope
    const gap = d < 14 ? 0 : d < 28 ? 0.025 : d < 50 ? 0.045 : 0.06, P = f.pose ||= new Pose(), old = clock - P.at;
    if (gap && P.n && old >= 0 && old < gap && P.L === L && P.type === f.type && P.lead === f.lead && P.hurt === f.hurt > 0) { P.again(M); return; }
    const first = P.at < 0; if (gap) P.take(M, draw); else { P.n = 0; draw(); }
    P.at = first ? clock - Math.random() * gap : clock; P.L = L; P.type = f.type; P.lead = f.lead; P.hurt = f.hurt > 0;       // they start out of step, so they aren't all posed in the same frame
  };
  let leads = 0; const queue = foes.map(f => [f, hypot(f.x - eye[0], f.z - eye[2])]).sort((a, b) => a[1] - b[1]);
  for (const [f, away] of queue) {
    const seems = away * Batch.eye[3] / f.scale;
    if (TYPES[f.type].roam) {
      if (f.air < -2.4 || !inView(f.x, f.y + 5 * f.scale, f.z, 14 * f.scale)) continue;       // deep under the ground, or behind you
      drawFoe(trs(f.x, f.y, f.z, f.yaw, f.tilt || 0, f.bank || 0, f.scale), f, hypot(f.x - me.x, f.z - me.z) > 90 && !scoped() ? simple : moving); continue;
    }
    const L = hypot(f.x - me.x, f.z - me.z) > (foes.length > 30 ? 15 : 24) * f.scale / rough && !scoped() ? simple : moving;
    const shown = inView(f.x, f.y + f.scale, f.z, 2.2 * f.scale + (f.air > 0 ? f.air : 0));
    if (shown) f.lead = leads++ < 4;
      const run = f.slide > 0 ? Math.sin(clock * 22) * 0.1 : 0;
      if (shown) { const M = trs(f.x, f.y, f.z, f.yaw, (f.tilt || 0) + run - (f.grab || 0) * 0.55, 0, f.scale); posed(f, seems, M, L, () => drawFoe(M, f.slide > 0 ? { ...f, phase: clock * 22 } : f, L)); }
      if (f.aim > 0 && isSniper(f.type)) {                                   // the laser: thin while it hunts, solid once it locks, and thicker until it fires
        const o = muzzle(f), v = [f.ax - o[0], f.ay - o[1], f.az - o[2]], l = hypot(...v), n = v.map(k => k / l), end = rayWorld(o, n, 130);
        glow.cyl.add(between(o, o.map((k, i) => k + n[i] * end), f.locked ? lerp(0.05, 0.02, clamp(f.aim / foeDial.lock, 0, 1)) : 0.016), 1, 0.12, 0.1, f.locked ? 1 : 0.7);
        glow.sphere.add(trs(...o, 0, 0, 0, f.locked ? 0.4 : 0.16), 1, 0.25, 0.2, 1);
      }
  }
  if (guest) { drawOthers(moving, simple, inView, VP, eye); drawBlades(moving, glow); }
  if (fighting() && net.fallen) { drawOthers(moving, simple, inView, VP, eye); drawObjectives(moving, glow, VP); }
  drawProps(moving, inView); drawFair(moving, glow, inView); drawCars(moving, glow, simple, inView);
  for (const c of chests) { const d = hypot(c.x - me.x, c.z - me.z); if (d < 130 && inView(c.x, c.y + 7, c.z, 8)) drawChest(c, d > 28 ? simple : moving, glow, d); }
  for (const o of loot) {
    const d = hypot(o.x - me.x, o.z - me.z); if (d > 120 || !inView(o.x, o.y + 1.5, o.z, 2)) continue;
    const C = tierOf(o.id).color; showItem(o.id, o.x, o.y + 0.85 + Math.sin(clock * 2 + o.z) * 0.08, o.z, d > 25 ? simple : moving, glow, o.tier);
    glow.cylFar.add(trs(o.x, o.y + 1.5, o.z, 0, 0, 0, 0.06, 3.4, 0.06), ...C, 0.4); if (!o.chest) glow.sphereFar.add(trs(o.x, o.y + 0.08, o.z, 0, 0, 0, 0.8, 0.05, 0.8), ...C, 0.5);
  }
  for (const q of rings) {
    const n = Math.min(90, Math.ceil(q.r * 5)), h = 0.75 * (1 - q.r / q.max) + 0.15;
    for (let i = 0; i < n; i++) { const a = i / n * TAU, x = q.x + Math.cos(a) * q.r, z = q.z + Math.sin(a) * q.r; moving.sphereFar.add(trs(x, terrain(x, z), z, -a, 0, 0, 0.45, h, 0.8), ...(q.color || (q.spiked ? [0.6, 0.9, 1] : W.dust)), q.color ? 0.85 : 0.25); }
  }
  drawShops(moving, simple, inView, glow); drawSpells(moving, glow); drawVolcano(moving, glow, inView);
  for (const q of fields) {
    if (q.kind === 'hole') {
      const k = Math.min(1, q.t * 3, (q.life - q.t) * 5) * (q.size || 1), R0 = 1.15 * k * (1 + Math.sin(clock * 11) * 0.05), z = q.size || 1; glim(q.x, q.y, q.z, (q.C ? 3 : 7) * k, [0.55, 0.25, 1]); glow.sphere.add(trs(q.x, q.y, q.z, 0, 0, 0, R0 * 2.6), 0.42, 0.16, 0.9, 0.22); for (const s of [1, 1.12, 1.28]) glow.torus.add(trs(q.x, q.y, q.z, clock * 4 * s, 0.35, 0.2, R0 * 1.35 * s), 1, 0.75 - (s - 1) * 1.6, 0.95, 1.2); for (const s of [-1, 1]) glow.cyl.add(trs(q.x, q.y + s * R0 * 4, q.z, 0, 0, 0, R0 * 0.2, R0 * 7, R0 * 0.2), 0.8, 0.6, 1, (0.8 + 0.2 * Math.sin(clock * 40)) * (q.C ? 0.3 : 1)); moving.sphere.add(trs(q.x, q.y, q.z, 0, 0, 0, R0), 0.01, 0, 0.03, 0);
      for (let i = 0; i < 5; i++) glow.sphere.add(trs(q.x, q.y, q.z, clock * (3 + i), 0.3, 0.15, R0 * (1.5 + i * 0.55), 0.05, R0 * (1.5 + i * 0.55)), 0.7 - i * 0.08, 0.26, 1, 0.3 - i * 0.05);
      const motes = q.C ? 36 : 90; for (let i = 0; i < motes; i++) { const a = i * 2.4 + clock * 6, l = (1 - (clock * 0.8 + i / motes) % 1) * 7 * Math.max(1, z * 0.75); moving.sphereFar.add(trs(q.x + Math.cos(a) * l * k, q.y + Math.sin(i * 7) * l * 0.12, q.z + Math.sin(a) * l * k, 0, 0, 0, 0.09 + (i % 3) * 0.05), ...(i % 4 ? [0.55, 0.2, 1] : [1, 0.75, 1]), 0.9); }
    } else if (q.kind === 'horn') {
      for (let j = 0; j < 4; j++) { const l = (q.t / q.life - j * 0.12) * q.range, w = l * 0.6; if (l < 0) continue; const c = [q.x + q.d[0] * l, q.y + q.d[1] * l, q.z + q.d[2] * l], u = [q.d[2], 0, -q.d[0]], n = hypot(...u) || 1;
        for (let i = 0; i < 28; i++) { const a = i / 28 * TAU, x = Math.cos(a) * w / n; moving.sphereFar.add(trs(c[0] + u[0] * x, Math.max(terrain(c[0] + u[0] * x, c[2] + u[2] * x) + 0.1, c[1] + Math.sin(a) * w), c[2] + u[2] * x, 0, 0, 0, 0.3 * (1 - q.t / q.life) + 0.06), 1, 0.93, 0.75, 0.7); } }
    } else {
      const y = terrain(q.x, q.z), k = q.t < 0 ? 0.06 : Math.min(1, (q.life - q.t) * 3) * (0.92 + Math.sin(clock * 50) * 0.08);
      for (const [w, a] of [[1, 0.9], [2, 0.35], [3.2, 0.18]]) glow.cyl.add(trs(q.x, y + 90, q.z, 0, 0, 0, w * k, 180, w * k), 1, 0.5 + 0.35 / w, 0.3, a);
      glow.cylFar.add(trs(q.x, y + 0.15, q.z, 0, 0, 0, 3.8, 0.05, 3.8), 1, 0.35, 0.2, 0.5);
    }
  }
  for (const b of shells) {
    const M = trs(b.x, b.y, b.z, Math.atan2(b.vx, b.vz), Math.PI / 2 - Math.atan2(b.vy, hypot(b.vx, b.vz)));
    if (b.kind === 'goose') {
      const G = trs(b.x, b.y, b.z, Math.atan2(b.vx, b.vz), -Math.atan2(b.vy, hypot(b.vx, b.vz)) * 0.6, 0, 1.25), put = (mesh, m, ...c) => moving[mesh].add(mul(G, m), ...c, 0.1), beat = Math.sin(b.t * 26 + b.n) * 0.8;
      put('sphere', trs(0, 0, 0, 0, 0, 0, 0.2, 0.18, 0.36), 0.96, 0.97, 1); put('cyl', trs(0, 0.1, 0.42, 0, 1.2, 0, 0.055, 0.4, 0.055), 0.96, 0.97, 1); put('sphere', trs(0, 0.19, 0.64, 0, 0, 0, 0.09, 0.085, 0.11), 0.96, 0.97, 1); put('cone', trs(0, 0.17, 0.81, 0, Math.PI / 2, 0, 0.045, 0.18, 0.035), 1, 0.5, 0.1); put('cone', trs(0, 0.04, -0.42, 0, -1.4, 0, 0.12, 0.24, 0.05), 0.9, 0.92, 0.95);
      for (const s of [-1, 1]) { put('sphere', trs(s * 0.06, 0.23, 0.7, 0, 0, 0, 0.022), 0.9, 0.05, 0.05); put('box', mul(trs(s * 0.12, 0.08, 0, 0, 0, s * beat), trs(s * 0.34, 0, -0.02, 0, 0, 0, 0.68, 0.035, 0.28)), 0.93, 0.95, 0.98); }
    } else if (b.kind === 'hole') { moving.sphere.add(trs(b.x, b.y, b.z, 0, 0, 0, 0.26), 0.02, 0, 0.05, 0); glow.sphere.add(trs(b.x, b.y, b.z, clock * 9, 0.4, 0, 0.62, 0.08, 0.62), 0.6, 0.25, 1, 0.9); }
    else if (b.kind === 'foam') moving.sphere.add(trs(b.x, b.y, b.z, 0, 0, 0, 0.42), 0.95, 0.97, 1, 0.1);
    else if (b.kind === 'grenade') moving.sphere.add(trs(b.x, b.y, b.z, 0, 0, 0, 0.12), 0.2, 0.35, 0.15, Math.sin(b.t * b.t * 30) > 0.3 ? 0.9 : 0);
    else { moving.cyl.add(mul(M, trs(0, 0, 0, 0, 0, 0, 0.08, 0.5, 0.08)), 0.3, 0.36, 0.26, 0); moving.cone.add(mul(M, trs(0, 0.34, 0, 0, 0, 0, 0.09, 0.2, 0.09)), 0.85, 0.2, 0.15, 0); glow.sphere.add(trs(b.x, b.y, b.z, 0, 0, 0, 0.4), 1, 0.55, 0.2, 0.8); }
  }
  for (const f of foes) if (f.stalled > 0) {
    const F = TYPES[f.type], h = Math.max(1.5, F.mid * 2) * f.scale;
    glow.box.add(trs(f.x, F.mid ? f.y + h / 2 : f.y, f.z, f.yaw, 0, 0, F.girth * 2.5 * f.scale, F.mid ? h : f.scale, F.girth * 2.5 * f.scale + (F.nose > 0.8 ? f.scale * 1.4 : 0)), 0.02, 0.2, 0.4, 0.5);
  }
  if (atWheel() && me.cig > 0) for (let i = 0; i < 7; i++) {        // smoke out of the driver's window
    const k = (clock * 0.7 + i / 7) % 1, a = Math.cos(car.yaw), b = Math.sin(car.yaw);
    moving.sphereFar.add(trs(car.x + a * (0.75 + k * 0.5) - car.vx * k * 0.12, car.y + 1 + k * 1.3, car.z - b * (0.75 + k * 0.5) - car.vz * k * 0.12, 0, 0, 0, 0.05 + k * 0.14 * (1 - k * 0.6)), 0.66, 0.68, 0.73, 0.4);
  }
  for (const c of corpses) {
    if (c.wreck) {
      if (!inView(c.x, c.y + 5 * c.scale, c.z, 18 * c.scale)) continue;
      const over = Math.min(1, c.t / 1.5) ** 2.4 * Math.PI / 2 * (c.morph > 0.5 ? 1 : 0), roll = Math.min(1, c.t / 1.5) ** 2 * (over ? 0 : /^(truck|tank|train|gunboat|mole|heli|bomber|racer|sidecar)$/.test(TYPES[c.type].body) ? 0.16 : 1.4);
      drawFoe(trs(c.x, c.y + (over ? 0.8 * c.scale * Math.min(1, c.t / 1.5) : 0) - Math.max(0, c.t - 5) * 0.8, c.z, c.yaw, over, roll, c.scale), c, moving); continue;
    }
    if (!inView(c.x, c.y + 0.5, c.z, 2.2 * c.scale)) continue;
    const sink = Math.max(0, c.t - 2.5) * 1.1, mid = TYPES[c.type].mid;
    if (TYPES[c.type].body === 'soldier') { drawFoe(trs(c.x, c.y - sink, c.z, c.yaw, 0, 0, c.scale), c, hypot(c.x - me.x, c.z - me.z) > 40 ? simple : moving); continue; }       // people fall over on their own
    drawFoe(mul(trs(c.x, c.y + (c.part === 'low' ? mid : 0.4) * c.scale - sink, c.z, c.yaw, c.pitch, 0, c.scale), trs(0, -mid, 0)), c, hypot(c.x - me.x, c.z - me.z) > 14 ? simple : moving);
  }
  for (const b of balls) if (b.bomb) { const k = b.t / b.bomb.time, y = terrain(b.bomb.x, b.bomb.z) + 0.12; glow.cylFar.add(trs(b.bomb.x, y, b.bomb.z, 0, 0, 0, 3.2, 0.03, 3.2), 1, 0.2, 0.08, 0.25 + 0.35 * (Math.sin(clock * 24) > 0)); glow.cylFar.add(trs(b.bomb.x, y, b.bomb.z, 0, 0, 0, 3.2 * Math.min(1, k), 0.05, 3.2 * Math.min(1, k)), 1, 0.4, 0.1, 0.5); }
  for (const b of balls) moving.sphere.add(trs(b.x, b.y, b.z, 0, 0, 0, b.r), ...(b.color || W.B.ball), b.color ? 0.25 : 0.15);
  for (const p of bits) if (p.case) {
    const small = Math.min(1, (p.life - p.t) * 4), P = trs(p.x, p.y + 0.012, p.z, p.yaw, p.spin ? p.t * p.spin : Math.PI / 2, 0, small), [r0, l, c, e] = p.case === 'shell' ? [0.0125, 0.055, [0.78, 0.1, 0.07], -2] : p.case === 'cell' ? [0.014, 0.05, [0.45, 0.8, 1], 0.9] : p.case === 'rifle' ? [0.0085, 0.055, [0.86, 0.62, 0.24], -4] : [0.007, 0.028, [0.86, 0.62, 0.24], -4];
    if (p.case === 'clip') { for (const q of [-1, 1]) moving.soft.add(mul(P, trs(q * 0.0105, 0, 0, 0, 0, 0, 0.0025, 0.034, 0.044)), 0.5, 0.52, 0.57, -4); moving.soft.add(mul(P, trs(0, 0, 0.021, 0, 0, 0, 0.022, 0.034, 0.0025)), 0.5, 0.52, 0.57, -4); } else moving.cyl.add(mul(P, trs(0, 0, 0, 0, 0, 0, r0, l, r0)), ...c, e); if (p.case !== 'case' && p.case !== 'clip') moving.cyl.add(mul(P, trs(0, -l * 0.42, 0, 0, 0, 0, r0 * 1.08, l * 0.2, r0 * 1.08)), 0.86, 0.62, 0.24, -4);
  } else moving.sphereFar.ball(p.x, p.y, p.z, p.r * (1 - p.t / p.life * 0.7), p.color, p.glow);
  if (saber.state !== 'held') {                          // spinning blade, tipped towards you, inside its own blur
    const tilt = trs(saber.x, saber.y, saber.z, me.yaw, 0.5, 0.2);
    drawThrown(mul(tilt, mul(trs(0, 0, 0, saber.spin, 0, 0, 1.9), trs(0, 0, -0.45, 0, Math.PI / 2, 0))), me.arms.Thrown.id, moving, glow);
    if (me.arms.Thrown.id === 'saber') for (const [r, a] of [[1.25, 0.3], [1, 0.25]]) glow.sphere.add(mul(tilt, trs(0, 0, 0, 0, 0, 0, r, 0.09, r)), ...W.saber, a);
  }
  for (const t of trails) { const k = (1 - t.t / (t.life || 0.35)) * (t.life ? 0.6 + 0.4 * Math.sin(clock * 90 + t.a[0] * 9) : 1); if (t.core) moving.cylFar.add(between(t.a, t.b, 0.045 * k), t.color[0] * 0.4, t.color[1] * 0.75, t.color[2] * 0.9, 0.8); glow.cyl.add(between(t.a, t.b, 0.035 * k * (t.wide || 1)), ...(t.color ? t.color : t.red ? [1, 0.25, 0.2] : t.gold ? [1, 0.75, 0.3] : [0.7, 0.85, 1]), 0.8 * k); }
  // The world's glow goes in first; the weapon's glow is drawn on its own pass.
  const worldGlow = {}; for (const k in glow) worldGlow[k] = glow[k].n;
  const armed = !ship && mode !== 'dead' && !me.driving && mpAlive();
  if (hook && armed) {                                   // the line, and the claw on the end of it
    const f = facing(me.yaw, me.pitch), h = [eye[0] - Math.cos(me.yaw) * 0.34 + f[0] * 0.5, eye[1] - 0.42 + f[1] * 0.5, eye[2] + Math.sin(me.yaw) * 0.34 + f[2] * 0.5], k = hook.on ? 1 : Math.min(1, hook.t / hook.time), e = h.map((v, i) => lerp(v, [hook.x, hook.y, hook.z][i], k));
    moving.cylFar.add(between(h, e, 0.022), 0.16, 0.17, 0.2, 0); moving.sphere.add(trs(...e, 0, 0, 0, 0.13), 0.75, 0.78, 0.82, 0.1);
    for (let i = 0; i < 3; i++) moving.box.add(trs(...e, i * 2.1, 0.7, 0, 0.05, 0.05, 0.5), 0.75, 0.78, 0.82, 0.1);
  }
  if (armed) { drawHands(cam, hands, glow); drawReticle(cam, glow, Math.tan(lerp(62, slim(62), 0.4) * Math.PI / 360) / Math.tan(lens * Math.PI / 360)); }
  for (const l of [moving, hands, glow]) for (const k in l) l[k].upload();
  const drawAll = l => { for (const k in l) if (!/Glass$/.test(k)) l[k].draw(); }, N = canvases(w, h);        // see-through glass comes later

  gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true);
  gl.bindFramebuffer(gl.FRAMEBUFFER, R.fbo); gl.viewport(0, 0, SHADOW, SHADOW); gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.useProgram(R.shadow.p); gl.uniformMatrix4fv(R.shadow.u.VP, false, LP); gl.uniform3fv(R.shadow.u.eye, eye);
  for (const k in still) { still[k].shade(still[k].close || 0); }
  const near = onGun();                                  // the gun you're stood behind is too thin to shade itself cleanly up close
  for (const k in moving) if (!(near && /^(mount~\w+~gun|truck~\w+~mount)/.test(k)) && !/Glass$|Trim$|Dot$|Bit$|^rim|^eye~|~tiny~(ear|jaw|beak|hand|glove)/.test(k) && moving[k].n && moving[k].lands(LP)) moving[k].shade();       // eyes and other specks cast nothing you'd notice

  const t = Math.tan(lens * Math.PI / 360);
  const side = [Math.cos(me.yaw), -Math.sin(me.yaw)], fw = facing(me.yaw, me.pitch), away = saber.state !== 'held' && me.arms.Thrown.id === 'saber';
  const lit = away ? [saber.x, saber.y, saber.z, 1.1] : [eye[0] - side[0] * 0.5 + fw[0] * 0.6, eye[1] - 0.1, eye[2] - side[1] * 0.5 + fw[2] * 0.6, 0];
  // Whichever effects matter most from here borrow the lights that aren't in use, and light up the ground around them
  const lc = [...W.saber, 1, 0.75, 0.4]; glims.sort((a, b) => b[3] / (9 + (b[0] - me.x) ** 2 + (b[2] - me.z) ** 2) - a[3] / (9 + (a[0] - me.x) ** 2 + (a[2] - me.z) ** 2));
  const beam = car && [car.x + Math.sin(car.yaw) * 4.2, car.y + 1, car.z + Math.cos(car.yaw) * 4.2, 0.28], lamps = [...lit, ...(me.driving ? beam : [eye[0] + fw[0], eye[1], eye[2] + fw[2], flash * 1.6])];
  for (const i of [away ? -1 : 0, me.driving || flash > 0.05 ? -1 : 1]) { const q = i < 0 ? null : glims.shift(); if (q) { for (let j = 0; j < 4; j++) lamps[i * 4 + j] = q[j]; for (let j = 0; j < 3; j++) lc[i * 3 + j] = q[4][j]; } }
  glims.length = 0;
  const air = u => { gl.uniform3fv(u.fog, W.fog); gl.uniform3fv(u.hor, W.hor); gl.uniform3fv(u.zen, W.zen); gl.uniform3fv(u.sun, W.sun); gl.uniform3fv(u.sunlight, W.sunlight); gl.uniform1f(u.haze, W.haze); };
  const use = ({ p, u }, VP1 = VP, eye1 = eye, mirror = R.roundOf === W ? 1 : 0) => {
    gl.useProgram(p); gl.uniform1i(u.sm, 0); gl.uniform1i(u.roads, 1); gl.uniform1i(u.grains, 2); gl.uniform1i(u.skins, 3); gl.uniform1i(u.around, 4); gl.uniform1i(u.lands, 5); gl.uniform3fv(u.pave, W.ground); gl.uniform1f(u.mirror, mirror); gl.uniform4fv(u.how, R.how); gl.uniform2f(u.road, W.roads.size, ROAD);
    air(u); gl.uniform1f(u.now, clock); gl.uniform1f(u.mist, W.mist); gl.uniform3fv(u.low, W.low); gl.uniform3fv(u.high, W.high);
    gl.uniform3fv(u.rock, W.B.rock); gl.uniform3fv(u.alt, W.alt); gl.uniform3fv(u.bounce, W.B.bounce); gl.uniform1f(u.grain, W.B.grain); gl.uniform1f(u.wet, W.wet); gl.uniform2f(u.tops, ...W.tops); gl.uniform3fv(u.crags, W.crag); { const p = volcano(); if (p) { gl.uniform4f(u.cone, p.x, p.z, p.r, p.crater); gl.uniform4f(u.vent, p.lake ??= terrain(p.x, p.z), p.p, fury, p.run); } else gl.uniform4f(u.cone, 0, 0, 0, 0); } gl.uniform4f(u.city, W.city ? W.city.every : 0, W.city ? W.city.half : 0, W.mix ? -CORNERS.city : W.arena, W.stars > 0.3 ? 0.45 : W.stars > 0 ? 0.25 : 0.05);
    gl.uniformMatrix4fv(u.VP, false, VP1); gl.uniformMatrix4fv(u.LP, false, LP); gl.uniform3fv(u.eye, eye1);
    gl.uniform4fv(u.lp, lamps); gl.uniform3fv(u.lc, lc);
  };
  gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, R.landTex); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D_ARRAY, R.skins); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, R.grains); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, R.roadTex); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, R.depth);
  const ground = (from, look, reach, slack) => {
    Batch.oneSided(false); [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1], [...W.ground, 0]].forEach((q, i) => gl.vertexAttrib4f(2 + i, ...q));
    for (const c of R.chunks) {
      const x = c.mx - from[0], z = c.mz - from[2];
      if (x * look[0] + z * look[2] < -slack || x * x + z * z > reach * reach) continue;       // behind you, or lost in the haze
      const near = c.near && c.d < 90, l = R.lod[near ? 0 : 1];
      gl.bindVertexArray((near ? c.near : c.far).vao); gl.drawElements(gl.TRIANGLES, l.count, gl.UNSIGNED_SHORT, 0);
    }
  };
  const heavens = (inv, kx, ky) => {
    gl.useProgram(R.sky.p); gl.depthFunc(gl.LEQUAL); gl.bindVertexArray(R.empty); Batch.oneSided(false);
    gl.uniformMatrix4fv(R.sky.u.inv, false, inv); gl.uniform2f(R.sky.u.k, kx, ky); gl.uniform1f(R.sky.u.t, clock);
    air(R.sky.u); gl.uniform1i(R.sky.u.grains, 2); gl.uniform1f(R.sky.u.clouds, W.clouds); gl.uniform3fv(R.sky.u.aurora, W.aurora); gl.uniform1f(R.sky.u.stars, W.stars);
    gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthFunc(gl.LESS);
  };
  // One side of the surroundings each frame, for shiny things to reflect. All of them at once on the first frame of a map
  const lookRound = i => {
    const F = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]][i], U = i === 2 ? [0, 0, 1] : i === 3 ? [0, 0, -1] : [0, -1, 0], S = [F[1] * U[2] - F[2] * U[1], F[2] * U[0] - F[0] * U[2], F[0] * U[1] - F[1] * U[0]];
    const p = R.roundAt = i && R.roundAt || [me.driving ? car.x : me.x, (me.driving ? car.y : me.y) + 1.3, me.driving ? car.z : me.z], C = new Float32Array([...S, 0, ...U, 0, -F[0], -F[1], -F[2], 0, ...p, 1]), Q = mul(perspective(90, 1, 0.3, 1600), rigidInverse(C)), to = R.around[1];
    gl.bindFramebuffer(gl.FRAMEBUFFER, R.roundFbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, to, 0); gl.viewport(0, 0, ROUND, ROUND); gl.clear(gl.DEPTH_BUFFER_BIT);
    const flat = i === 2 || i === 3, yaw = Math.atan2(F[0], F[2]);
    use(R.main, Q, p, 0); if (i !== 3) { drawStill(yaw, flat ? Math.PI : 0.9, false, Q); if (!flat) drawStill(yaw, 0.9, true); }
    if (i !== 2) { use(W.city ? R.city : R.land, Q, p, 0); ground(p, flat ? [0, 0, 0] : F, flat ? 60 : 300, 34); }
    heavens(C, 1, 1);
  };
  gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_CUBE_MAP, R.around[0]); gl.activeTexture(gl.TEXTURE0);
  const swapRound = () => { gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_CUBE_MAP, R.around[1]); gl.generateMipmap(gl.TEXTURE_CUBE_MAP); gl.activeTexture(gl.TEXTURE0); R.around.reverse(); R.roundOf = W; R.face = 0; };
  // Nothing in the reflections moves, so they only need doing again once you have
  if (R.roundOf !== W) { for (let i = 0; i < 6; i++) lookRound(i); swapRound(); } else if (fancy > 1 && (R.turn = (R.turn || 0) + 1) % 3 === 0 && (R.face || hypot((me.driving ? car.x : me.x) - R.roundAt[0], (me.driving ? car.z : me.z) - R.roundAt[2], (me.driving ? car.y : me.y) + 1.3 - R.roundAt[1]) > 1)) { lookRound(R.face++); if (R.face === 6) swapRound(); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, N.scene); gl.viewport(0, 0, w, h); gl.clear(gl.DEPTH_BUFFER_BIT);
  use(R.main);
  // Solid things first, then the ground, then the sky, so nothing that's covered up gets painted
  const look = ship ? facing(ship.yaw, ship.pitch) : facing(aimYaw(), aimPitch()), reach = THICK / W.haze + 30;
  const way = Math.atan2(look[0], look[2]), wide = Math.abs(look[1]) > 0.75 ? Math.PI : Math.atan(t * aspect * (1 + Math.abs(look[1]))) + Math.abs(me.bank) * 0.7;
  const lensVP = mul(perspective(lerp(62, slim(62), 0.4), aspect, 0.02, 10), V), drawn = armed && !scoped();
  if (drawn) {                                           // the weapon goes first, in a sliver of depth of its own: it never clips into walls, and nothing behind it needs painting
    gl.uniformMatrix4fv(R.main.u.VP, false, lensVP); gl.depthRange(0, 0.02); drawAll(hands); gl.depthRange(0, 1); gl.uniformMatrix4fv(R.main.u.VP, false, VP);
  }
  drawAll(moving); drawStill(way, wide, false, VP); drawStill(way, wide, true); if (fancy) { lawn(eye[0], eye[2]); for (const b of R.lawn.sets) b.draw(); } use(W.city ? R.city : R.land);
  R.chunks.sort((a, b) => a.d - b.d); ground(eye, look, reach, 34); heavens(cam, t * aspect, t);
  if (fancy > 1 && N.nook) shadeNooks(N, t, aspect);

  gl.enable(gl.BLEND); gl.depthMask(false);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  if (!ship) { const u = R.dome.u; gl.useProgram(R.dome.p); gl.uniformMatrix4fv(u.VP, false, VP); gl.uniform3fv(u.eye, eye); air(u); gl.uniform3f(u.size, W.dome.r, W.dome.h, R.dome.tall); gl.bindVertexArray(R.dome.vao); gl.drawArrays(gl.TRIANGLES, 0, R.dome.count); }
  gl.useProgram(R.sign.p); gl.bindVertexArray(R.quadVao); gl.bindTexture(gl.TEXTURE_2D, R.signTex); gl.uniform1i(R.sign.u.tx, 0);
  gl.uniformMatrix4fv(R.sign.u.VP, false, VP); air(R.sign.u); gl.uniform3fv(R.sign.u.eye, eye);
  gl.uniform4f(R.sign.u.rect, 0, terrain(0, W.sign) + 3.55, 22, 6.875); gl.uniform1f(R.sign.u.z, W.sign + 0.83); gl.drawArrays(gl.TRIANGLES, 0, 6);
  gl.bindTexture(gl.TEXTURE_2D, R.depth); use(R.main); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); for (const k in moving) if (/Glass$/.test(k)) moving[k].draw();        // car windows
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); Batch.oneSided(false);
  gl.useProgram(R.motes.p); gl.bindVertexArray(R.moteVao); gl.uniformMatrix4fv(R.motes.u.VP, false, VP); gl.uniform3fv(R.motes.u.eye, eye);
  gl.uniform1f(R.motes.u.t, clock); gl.uniform1f(R.motes.u.wind, W.wind); gl.uniform1f(R.motes.u.fall, W.B.motes[2]); gl.uniform3fv(R.motes.u.color, W.B.motes[1]); gl.uniform1f(R.motes.u.size, h * 0.035 / Math.min(1, t * 1.2)); gl.drawArrays(gl.POINTS, 0, W.motes);

  const glowPass = own => {                              // own: what drawHands added, otherwise the world's
    Batch.allow = false; use(R.glowing); if (own) gl.uniformMatrix4fv(R.glowing.u.VP, false, lensVP); gl.blendFunc(gl.ONE, gl.ONE);
    for (const k in glow) glow[k].range(own ? worldGlow[k] : 0, own ? glow[k].n : worldGlow[k]);
    Batch.allow = true;
  };
  gl.bindTexture(gl.TEXTURE_2D, R.depth);
  glowPass(false);
  if (drawn) { gl.depthRange(0, 0.02); glowPass(true); gl.depthRange(0, 1); }
  gl.depthMask(true); gl.disable(gl.BLEND);
  Batch.oneSided(false); { const p = [0, 1, 3].map(k => VP[k] * W.sun[0] + VP[k + 4] * W.sun[1] + VP[k + 8] * W.sun[2]), x = p[0] / p[2] / 2 + 0.5, y = p[1] / p[2] / 2 + 0.5, k = clamp(1.5 - Math.max(Math.abs(x - 0.5), Math.abs(y - 0.5)) * 1.4, 0, 1); finish(N, fancy ? 0.075 : 0, fancy > 1 && N.nook && p[2] > 0 && k > 0 ? [x, y, 0.34 * k] : null); }; seeDouble(w, h);
  W.haze = haze;
}

// Double vision: a copy of the picture that drifts about on top of the real one
const ghost = $.ghost.getContext('2d', { alpha: false });
function seeDouble(w, h) {
  const k = clamp((me.drunk - 0.08) * 1.3, 0, 1);
  $.ghost.hidden = k <= 0 || mode === 'dead';
  if ($.ghost.hidden) return;
  const gw = w >> 1, gh = h >> 1; if ($.ghost.width !== gw || $.ghost.height !== gh) { $.ghost.width = gw; $.ghost.height = gh; }
  ghost.drawImage(view, 0, 0, gw, gh);
  const x = calm ? 1 : Math.sin(clock * 0.7), y = calm ? 0 : Math.sin(clock * 1.1);
  $.ghost.style.opacity = 0.42 * k; $.ghost.style.transform = `translate(${x * 3.2 * k}%, ${y * 1.2 * k}%) scale(${1 + 0.03 * k})`;
}
