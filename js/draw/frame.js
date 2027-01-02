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
// The level, on top of what's been picked in the graphics settings. With that turned off there, they're always just as picked
function quality() {
  const [s, f, r, m] = LEVELS[looks.auto ? level : 0]; sharp = s * looks.size; fancy = f; rough = r * looks.detail; samples = Math.min(looks.edges, looks.auto && level ? m : 8);
}
function setLevel(n) { level = clamp(n, 0, LEVELS.length - 1); quality(); better = false; paceN = easyFor = slowFor = 0; pace = 16.7; try { localStorage.setItem('grimsby-looks', level); } catch { /* no storage here */ } }
let tried = false;                                       // whether this computer has a level that suits it yet
try { tried = localStorage.getItem('grimsby-looks') !== null; setLevel(Math.round(+localStorage.getItem('grimsby-looks')) || 0); } catch { /* no storage here */ }
const rate = { n: 0, ms: 0, el: document.createElement('div') }; rate.el.id = 'rate'; rate.el.hidden = true; ui.append(rate.el);
function keepPace() {
  const now = performance.now(), ms = now - paceAt; paceAt = now;
  if (looks.count && mode === 'playing' && ms < 1000) { rate.n++; rate.ms += ms; if (rate.ms > 500) { rate.el.textContent = `${Math.round(rate.n * 1000 / rate.ms)} fps`; rate.n = rate.ms = 0; } } rate.el.hidden = !looks.count;
  if (!looks.auto || ms > 400 || mode !== 'playing') return;            // paused or in the background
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

// Shots, however far off, are never thinner than about a pixel. glow adds light, so a streak is a white-hot middle inside a soft coloured one
// What's in your hands is drawn through a lens of its own, so anything out in the world that should line up with it has to allow for that.
// Where something held at M looks to be, for drawing through the world's lens. narrow: how much bigger the hands' lens is
let narrow = 1;
function asSeen(cam, M) { const m = mul(rigidInverse(cam), M); for (let i = 0; i < 16; i += 4) { m[i] /= narrow; m[i + 1] /= narrow; } return mul(cam, m); }
function drawShot(t, eye, G, L) {
  const at = q => t.a.map((v, i) => lerp(v, t.b[i], q)), thick = (p, r) => Math.max(r, hypot(p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]) * 0.0011), old = clamp(t.t / t.life, 0, 1);
  if (t.v) {
    const head = t.t * t.v + t.long * 0.6, h = Math.min(1, head / t.l), z = clamp((head - t.long) / t.l, 0, 1); if (z >= h) return; const A = at(z), M = at(lerp(z, h, 0.55)), H = at(h), r = thick(H, 0.011) * t.fat, C = t.color;
    L.cylFar.add(between(A, M, r * 0.4), C[0], C[1] * 0.8, C[2] * 0.6, 1); L.cylFar.add(between(M, H, r * 0.75), C[0], C[1] * 0.8, C[2] * 0.6, 1); G.cylFar.add(between(A, M, r * 0.55), ...C, 0.4); G.cylFar.add(between(M, H, r), ...C, 0.8); G.cylFar.add(between(M, H, r * 0.45), 1, 0.92, 0.78, 1); G.cylFar.add(between(M, H, r * 2.6), ...C, 0.13);
  } else if (t.wisp) {                                   // thins out from the gun's end first
    const n = 6, k = (1 - old) ** 2; for (let i = 0; i < n; i++) { const p = at(i / n), q = at((i + 1) / n), up = old * 0.1; p[1] += up; q[1] += up; G.cylFar.add(between(p, q, thick(q, 0.008 + old * 0.02)), 0.72, 0.8, 0.9, 0.17 * k * (0.5 + 0.5 * (i + 1) / n)); }
  } else if (t.laser) {
    let a = t.a, b = t.b; if (t.own) { const o = eyePos(), d = facing(aimYaw(), aimPitch()); a = gun.out ? spotOn(gun.out, 0, 0.008, -0.486) : muzzleAt(o, d); b = o.map((v, i) => v + d[i] * t.far); if (t.far < hypot(a[0] - o[0], a[1] - o[1], a[2] - o[2])) a = b.map((v, i) => v - d[i] * 0.01); }
    const buzz = 0.85 + 0.15 * Math.sin(clock * 70), m = a.map((v, i) => lerp(v, b[i], 0.5)), r = Math.max(0.011, Math.min(thick(m, 0), 0.03));
    const l = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), far = t.own && gun.scope > 0.3 ? a.map((v, i) => lerp(v, b[i], Math.min(0.9, 9 / (l || 1)))) : a;       // aiming, you look straight down it: up close the glow would cover the sight
    L.cylFar.add(between(a, b, r), 1, 0.05, 0.03, 1); G.cyl.add(between(a, b, r * 0.45), 1, 0.72, 0.62, 0.8); G.cyl.add(between(far, b, r * 1.5), 1, 0.08, 0.04, 0.95 * buzz); G.cyl.add(between(far, b, r * 4), 1, 0.05, 0.02, 0.2 * buzz);
    G.sphere.add(trs(...b, 0, 0, 0, 0.09 * buzz + r), 1, 0.45, 0.3, 1); G.sphere.add(trs(...b, 0, 0, 0, 0.3 * buzz), 1, 0.1, 0.05, 0.35); glim(...b, 3.5 * buzz, [1, 0.15, 0.08]);
  } else { const k = 1 - old; G.cyl.add(between(t.a, t.b, 0.014 + 0.012 * k), 0.9, 0.97, 1, k); G.cyl.add(between(t.a, t.b, 0.05 * t.wide * (0.5 + old)), ...t.color, 0.5 * k); }
}
const aimFov = () => Math.min(spec().zoom || 58, config.fov * 0.725);       // aiming always brings things closer, however narrow the view is set
function render() {
  up();
  keepPace();
  // Smaller than the screen, the canvas is stretched to fit. Bigger, the picture's shrunk on to a canvas of the usual size, which smooths it
  const most = (R.most ||= gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)) / Math.max(ui.clientWidth, ui.clientHeight, 1), dpr = Math.min((looks.auto ? Math.min(devicePixelRatio || 1, 1.5) : devicePixelRatio || 1) * sharp, most), flat = dpr / Math.max(1, sharp), w = Math.round(ui.clientWidth * dpr), h = Math.round(ui.clientHeight * dpr), vw = Math.round(ui.clientWidth * flat), vh = Math.round(ui.clientHeight * flat);
  if (view.width !== vw || view.height !== vh) { view.width = vw; view.height = vh; paceN = easyFor = 0; pace = 16.7; }        // the canvas shrinks too: a big one is slow just to put on screen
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
  const ship = shipView(), haze = W.haze; if (ship) { ship.eye.forEach((v, i) => { eye[i] = v; }); lens = ship.lens; W.haze *= 0.25; } W.haze /= looks.far;        // through the AC-130's camera, which sees further
  const cam = trs(...eye, (ship ? ship.yaw : aimYaw()) + Math.sin(clock * 61) * j, (ship ? ship.pitch : aimPitch()) + Math.sin(clock * 53) * j, mode === 'dead' ? Math.min(0.5, clock - stats.end) : calm || ship ? 0 : me.bank + me.lean + me.drunk * me.drunk * Math.sin(clock * 0.8) * 0.13);
  lens = slim(Math.min(lens, 125));
  const V = rigidInverse(cam), VP = mul(perspective(lens, aspect, 0.12, 1600), V), LP = lightMatrix(me.x, me.z), LP2 = looks.reach ? lightMatrix(me.x, me.z, looks.reach, 320) : null; sights.eye = eye; sights.lens = VP;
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
  let leads = 0, sharpen = scoped() ? 12 : 0; const queue = foes.map(f => [f, hypot(f.x - eye[0], f.z - eye[2])]).sort((a, b) => a[1] - b[1]);
  for (const [f, away] of queue) {
    const seems = away * Batch.eye[3] / f.scale;
    if (TYPES[f.type].roam) {
      if (f.air < -2.4 || !inView(f.x, f.y + 5 * f.scale, f.z, 14 * f.scale)) continue;       // deep under the ground, or behind you
      drawFoe(trs(f.x, f.y, f.z, f.yaw, f.tilt || 0, f.bank || 0, f.scale), f, hypot(f.x - me.x, f.z - me.z) > 90 && !scoped() ? simple : moving); continue;
    }
    const shown = inView(f.x, f.y + f.scale, f.z, 2.2 * f.scale + (f.air > 0 ? f.air : 0));
    const L = hypot(f.x - me.x, f.z - me.z) > (foes.length > 30 ? 15 : 24) * f.scale / rough && !(shown && sharpen-- > 0) ? simple : moving;       // through a scope, the nearest dozen in view get everything
    if (shown) f.lead = leads++ < 4;
      const run = f.slide > 0 ? Math.sin(clock * 22) * 0.1 : 0;
      if (shown) { const M = trs(f.x, f.y, f.z, f.yaw, (f.tilt || 0) + run - (f.grab || 0) * 0.55, 0, f.scale); posed(f, seems, M, L, () => drawFoe(M, f.slide > 0 ? { ...f, phase: clock * 22 } : f, L)); }
      if (f.aim > 0 && isSniper(f.type)) {                                   // the laser: thin while it hunts, solid once it locks, and thicker until it fires
        const o = muzzle(f), v = [f.ax - o[0], f.ay - o[1], f.az - o[2]], l = hypot(...v), n = v.map(k => k / l), end = rayWorld(o, n, 130);
        glow.cyl.add(between(o, o.map((k, i) => k + n[i] * end), f.locked ? lerp(0.05, 0.02, clamp(f.aim / foeDial.lock, 0, 1)) : 0.016), 1, 0.12, 0.1, f.locked ? 1 : 0.7);
        glow.sphere.add(trs(...o, 0, 0, 0, f.locked ? 0.4 : 0.16), 1, 0.25, 0.2, 1);
      }
  }
  if (guest) { drawOthers(moving, simple, inView, VP, eye, glow); drawBlades(moving, glow); }
  if (fighting() && net.fallen) { drawOthers(moving, simple, inView, VP, eye, glow); drawObjectives(moving, glow, VP); }
  drawProps(moving, inView); drawFair(moving, glow, inView); drawCars(moving, glow, simple, inView);
  for (const c of chests) { const d = hypot(c.x - me.x, c.z - me.z); if (d < 130 && inView(c.x, c.y + 7, c.z, 8)) drawChest(c, d > 28 ? simple : moving, glow, d); }
  for (const o of loot) {
    const d = hypot(o.x - me.x, o.z - me.z); if (d > 120 || !inView(o.x, o.y + 1.5, o.z, 2)) continue;
    const C = tierOf(o.id).color; showItem(o.id, o.x, o.y + 0.85 + Math.sin(clock * 2 + o.z) * 0.08, o.z, d > 25 ? simple : moving, glow, o.tier);
    glow.cylFar.add(trs(o.x, o.y + 1.5, o.z, 0, 0, 0, 0.06, 3.4, 0.06), ...C, 0.4); if (!o.chest) glow.sphereFar.add(trs(o.x, o.y + 0.08, o.z, 0, 0, 0, 0.8, 0.05, 0.8), ...C, 0.5);
  }
  for (const q of rings) {
    if (q.color && !q.dmg) {                             // only for show: a bright line along the ground, with a faint wall of light behind it
      const k = 1 - q.r / q.max, n = clamp(Math.ceil(q.r * 5), 14, 72), l = q.r * TAU / n, wall = 0.25 + 0.55 * k; for (let i = 0; i < n; i++) { const a = i / n * TAU, x = q.x + Math.cos(a) * q.r, z = q.z + Math.sin(a) * q.r, y = terrain(x, z); glow.box.add(trs(x, y + 0.05, z, -a, 0, 0, 0.1 + 0.12 * k, 0.03, l * 1.02), ...q.color, 0.3 + 0.7 * k); glow.box.add(trs(x, y + wall / 2, z, -a, 0, 0, 0.02, wall, l), ...q.color, 0.28 * k); }
      continue;
    }
    const n = Math.min(90, Math.ceil(q.r * 5)), h = 0.75 * (1 - q.r / q.max) + 0.15;
    for (let i = 0; i < n; i++) { const a = i / n * TAU, x = q.x + Math.cos(a) * q.r, z = q.z + Math.sin(a) * q.r; moving.sphereFar.add(trs(x, terrain(x, z), z, -a, 0, 0, 0.45, h, 0.8), ...(q.color || (q.spiked ? [0.6, 0.9, 1] : W.dust)), q.color ? 0.85 : 0.25); }
  }
  drawShops(moving, simple, inView, glow); drawSpells(moving, glow); drawVolcano(moving, glow, inView);
  for (const q of fields) {
    if (q.kind === 'hole') {
      const k = Math.min(1, q.t * 3, (q.life - q.t) * 5) * (q.size || 1), R0 = 1.15 * k * (1 + Math.sin(clock * 11) * 0.05), z = q.size || 1; glim(q.x, q.y, q.z, (q.C ? 3 : 7) * k, [0.55, 0.25, 1]); glow.sphere.add(trs(q.x, q.y, q.z, 0, 0, 0, R0 * 2.6), 0.42, 0.16, 0.9, 0.22); for (const s of [1, 1.12, 1.28]) glow.torus.add(trs(q.x, q.y, q.z, clock * 4 * s, 0.35, 0.2, R0 * 1.35 * s), 1, 0.75 - (s - 1) * 1.6, 0.95, 1.2); for (const s of [-1, 1]) glow.cyl.add(trs(q.x, q.y + s * R0 * 4, q.z, 0, 0, 0, R0 * 0.2, R0 * 7, R0 * 0.2), 0.8, 0.6, 1, (0.8 + 0.2 * Math.sin(clock * 40)) * (q.C ? 0.3 : 1)); moving.sphere.add(trs(q.x, q.y, q.z, 0, 0, 0, R0), 0.01, 0, 0.03, 0);
      for (let i = 0; i < 5; i++) glow.sphere.add(trs(q.x, q.y, q.z, clock * (3 + i), 0.3, 0.15, R0 * (1.5 + i * 0.55), 0.05, R0 * (1.5 + i * 0.55)), 0.7 - i * 0.08, 0.26, 1, 0.3 - i * 0.05);
      const motes = q.C ? 36 : 90; for (let i = 0; i < motes; i++) { const a = i * 2.4 + clock * 6, l = (1 - (clock * 0.8 + i / motes) % 1) * 7 * Math.max(1, z * 0.75); moving.sphereFar.add(trs(q.x + Math.cos(a) * l * k, q.y + Math.sin(i * 7) * l * 0.12, q.z + Math.sin(a) * l * k, 0, 0, 0, 0.09 + (i % 3) * 0.05), ...(i % 4 ? [0.55, 0.2, 1] : [1, 0.75, 1]), 0.9); }
    } else if (q.kind === 'storm') {
      const k = Math.min(1, q.t * 6, (q.life - q.t) * 4), f = 0.8 + Math.random() * 0.4, C = q.S.glow; glim(q.x, q.y, q.z, 6 * k * f, C); glow.sphere.add(trs(q.x, q.y, q.z, 0, 0, 0, 0.34 * k * f), 1, 1, 1, 1.2); glow.sphere.add(trs(q.x, q.y, q.z, 0, 0, 0, 0.75 * k * f), ...C, 0.4); glow.sphere.add(trs(q.x, q.y, q.z, 0, 0, 0, 1.7 * k), ...C, 0.12);
      for (let i = 0; i < 3; i++) glow.torus.add(trs(q.x, q.y, q.z, clock * (5 + i * 2), clock * 3 + i * 2.1, i, 0.95 * k * f), ...C, 0.9);
    } else if (q.kind === 'pulse') {                     // tight rings of pressure, thinning as they spread
      const yaw = Math.atan2(q.d[0], q.d[2]), tip = Math.PI / 2 - Math.asin(clamp(q.d[1], -1, 1)), gone = 1 - q.t / q.life, C = q.S.glow;
      for (let j = 0; j < 9; j++) { const l = (q.t / q.life * 1.15 - j * 0.045) * q.range; if (l < 0.6 || l > q.range) continue; const w = l * 0.5; glow.torus.add(trs(q.x + q.d[0] * l, q.y + q.d[1] * l, q.z + q.d[2] * l, yaw, tip, 0, w, w * (j % 3 ? 0.05 : 0.11), w), ...C, gone * (j % 3 ? 0.13 : 0.32)); }
    } else if (q.kind === 'shatter') { glow.sphere.add(trs(q.x, q.y, q.z, 0, 0, 0, 0.6 + q.t * 14), ...q.S.glow, 0.5 * (1 - q.t / q.life));
    } else if (q.kind === 'scorch') {                    // glowing cracks, cooling
      const k = clamp((q.life - q.t) / q.life, 0, 1); moving.cylFar.add(trs(q.x, q.y + 0.02, q.z, 0, 0, 0, 2.1 * Math.min(1, k * 4), 0.03, 2.1 * Math.min(1, k * 4)), 0.07, 0.05, 0.05, 0); glow.cylFar.add(trs(q.x, q.y + 0.05, q.z, 0, 0, 0, 2.3, 0.02, 2.3), 1, 0.2, 0.04, 0.3 * k);
      for (let i = 0; i < 7; i++) { const a = q.turn + i * 0.9, l = 0.9 + (i * 37 % 10) / 10; glow.box.add(trs(q.x + Math.cos(a) * l * 0.6, q.y + 0.08, q.z + Math.sin(a) * l * 0.6, -a + (i % 3 - 1) * 0.5, 0, 0, l * 1.1, 0.02, 0.07), 1, 0.45 * k + 0.1, 0.08, k); }
    } else if (q.kind === 'grav') {                      // a ring that marks how far it reaches, and the ground coming up in lumps
      const C = q.S.glow, k = Math.min(1, q.t * 5), r = q.far * k, up = lifted(q.t, 0), on = (x, z) => Math.max(terrain(x, z), q.y - 1.5); glim(q.x, q.y + 2, q.z, 7 * k, C);
      for (let i = 0; i < 56; i++) { const a = i / 56 * TAU, x = q.x + Math.cos(a) * r, z = q.z + Math.sin(a) * r; moving.box.add(trs(x, on(x, z) + 0.05, z, -a, 0, 0, 0.1, 0.05, r * TAU / 54), ...C, 0.9); }
      for (let i = 0; i < 70; i++) { const a = i * 2.4, l = r * Math.sqrt((i * 37 % 70 + 0.5) / 70), x = q.x + Math.cos(a) * l, z = q.z + Math.sin(a) * l, s = 0.1 + (i * 53 % 17) / 17 * 0.34, h = up * (0.8 + (i * 29 % 23) / 23 * 4.6); moving.box.add(trs(x, on(x, z) + h - s * 0.4 * (1 - up), z, i + q.t * 0.7, i * 2 + q.t * (0.5 + i % 3 * 0.4), i, s, s * 0.75, s * 0.9), ...(i % 4 ? W.dust.map(v => v * 0.55) : [0.2, 0.19, 0.19]), 0); }
    } else if (q.kind === 'crack') {                     // what it did to the ground, glowing at first
      const k = clamp(q.life - q.t, 0, 1), hot = Math.max(0, 1 - q.t / 1.6), C = q.S.glow, out = Math.min(1, q.t * 14);
      for (let i = 0; i < 13; i++) { let a = q.turn + i / 13 * TAU, x = q.x, z = q.z; const n = 4 + i % 3; for (let j = 0; j < n; j++) { if (j / n > out) break; const l = q.far * (0.13 + (i * 7 + j * 5) % 6 * 0.012), b = a + ((i * 13 + j * 17) % 7 - 3) * 0.13, x1 = x + Math.cos(b) * l, z1 = z + Math.sin(b) * l, mx = (x + x1) / 2, mz = (z + z1) / 2, y0 = Math.max(terrain(x, z), q.y - 1.5), y1 = Math.max(terrain(x1, z1), q.y - 1.5), w = 0.5 * (1 - j / n) * k + 0.04, tip = Math.atan2(y1 - y0, l);
        moving.box.add(mul(trs(mx, (y0 + y1) / 2 + 0.02, mz, -b), trs(0, 0, 0, 0, 0, tip, l * 1.05, 0.03, w)), 0.04, 0.035, 0.035, 0); if (hot > 0) glow.box.add(mul(trs(mx, (y0 + y1) / 2 + 0.05, mz, -b), trs(0, 0, 0, 0, 0, tip, l * 1.05, 0.02, w * 0.6)), ...C, hot); x = x1; z = z1; a = b * 0.5 + a * 0.5; } }
    } else {
      const y = terrain(q.x, q.z), k = q.t < 0 ? 0.06 : Math.min(1, (q.life - q.t) * 3) * (0.92 + Math.sin(clock * 50) * 0.08) * (q.wide || 1);
      for (const [w, a] of [[1, 0.9], [2, 0.35], [3.2, 0.18]]) glow.cyl.add(trs(q.x, y + 90, q.z, 0, 0, 0, w * k, 180, w * k), 1, 0.5 + 0.35 / w, 0.3, a);
      glow.cylFar.add(trs(q.x, y + 0.15, q.z, 0, 0, 0, 3.6 * (q.wide || 1), 0.05, 3.6 * (q.wide || 1)), 1, 0.35, 0.2, 0.5);
    }
  }
  for (const b of shells) {
    const M = trs(b.x, b.y, b.z, Math.atan2(b.vx, b.vz), Math.PI / 2 - Math.atan2(b.vy, hypot(b.vx, b.vz)));
    if (b.kind === 'drone') {                            // a dark dart: four swept fins, one red eye, and a hot tail
      const G = trs(b.x, b.y, b.z, Math.atan2(b.vx, b.vz), -Math.atan2(b.vy, hypot(b.vx, b.vz)) * 0.8, b.t * 7 + b.n), put = (mesh, m, ...c) => moving[mesh].add(mul(G, m), ...c), C = b.S.glow;
      put('capsule', trs(0, 0, 0, 0, Math.PI / 2, 0, 0.075, 0.5, 0.075), 0.09, 0.1, 0.11, -4); put('cone', trs(0, 0, 0.36, 0, Math.PI / 2, 0, 0.066, 0.24, 0.066), 0.2, 0.21, 0.23, -4); put('cyl', trs(0, 0, -0.06, 0, Math.PI / 2, 0, 0.082, 0.05, 0.082), 0.32, 0.33, 0.35, -4);
      for (let i = 0; i < 4; i++) { const f = trs(0, 0, 0, 0, 0, i * Math.PI / 2 + 0.78); put('box', mul(f, trs(0.15, 0, -0.14, 0.55, 0, 0, 0.2, 0.012, 0.11)), 0.13, 0.14, 0.15, -4); glow.box.add(mul(mul(G, f), trs(0.235, 0, -0.2, 0, 0, 0, 0.012, 0.016, 0.09)), ...C, 0.9); }
      glow.sphere.add(mul(G, trs(0, 0, 0.3, 0, 0, 0, 0.055)), ...C, 1); glow.sphere.add(mul(G, trs(0, 0, -0.34, 0, 0, 0, 0.07, 0.07, 0.2)), 1, 0.6, 0.3, 0.9);
    } else if (b.kind === 'hole') { moving.sphere.add(trs(b.x, b.y, b.z, 0, 0, 0, 0.26), 0.02, 0, 0.05, 0); glow.sphere.add(trs(b.x, b.y, b.z, clock * 9, 0.4, 0, 0.62, 0.08, 0.62), 0.6, 0.25, 1, 0.9); }
    else if (b.kind === 'foam') moving.sphere.add(trs(b.x, b.y, b.z, 0, 0, 0, 0.42), 0.95, 0.97, 1, 0.1);
    else if (b.kind === 'grenade') moving.sphere.add(trs(b.x, b.y, b.z, 0, 0, 0, 0.12), 0.2, 0.35, 0.15, Math.sin(b.t * b.t * 30) > 0.3 ? 0.9 : 0);
    else { moving.cyl.add(mul(M, trs(0, 0, 0, 0, 0, 0, 0.08, 0.5, 0.08)), 0.3, 0.36, 0.26, 0); moving.cone.add(mul(M, trs(0, 0.34, 0, 0, 0, 0, 0.09, 0.2, 0.09)), 0.85, 0.2, 0.15, 0); glow.sphere.add(trs(b.x, b.y, b.z, 0, 0, 0, 0.4), 1, 0.55, 0.2, 0.8); }
  }
  for (const f of foes) if (f.primed > clock) {          // humming, and ready to come apart
    const F = TYPES[f.type], h = heart(f), w = F.girth * f.scale * 1.25, k = 0.45 + 0.35 * Math.sin(clock * 22 + f.phase0); if (!inView(...h, 4)) continue;
    for (const s of [-1, 1]) glow.torus.add(trs(h[0], h[1] + s * Math.max(0.3, F.mid * 0.45) * f.scale * Math.sin(clock * 5 + f.phase0), h[2], 0, 0, 0, w, 0.12, w), ...ARMS.sonic.glow, k);
  }
  const halts = fields.filter(q => q.kind === 'grav');
  for (const f of foes) if (f.stalled > 0 && !halts.some(q => hypot(f.x - q.x, f.z - q.z) < q.far + 4)) {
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
  drawSlashes(moving, glow);
  if (saber.state !== 'held') {                          // spinning blade, tipped towards you, inside its own blur
    const tilt = trs(saber.x, saber.y, saber.z, me.yaw, 0.5, 0.2);
    drawThrown(mul(tilt, mul(trs(0, 0, 0, saber.spin, 0, 0, 1.9), trs(0, 0, -0.45, 0, Math.PI / 2, 0))), me.arms.Thrown.id, moving, glow);
    if (me.arms.Thrown.id === 'saber') for (const [r, a] of [[1.25, 0.3], [1, 0.25]]) glow.sphere.add(mul(tilt, trs(0, 0, 0, 0, 0, 0, r, 0.09, r)), ...W.saber, a);
    if (saber.state === 'spin') { const w = SPIN.reach * Math.min(1, saber.t * 8); for (const [r, a] of [[w, 0.4], [w * 0.8, 0.3]]) glow.sphere.add(trs(saber.x, saber.y, saber.z, 0, 0, 0, r, 0.1, r), ...W.saber, a); }
  }
  for (const t of trails) { if (t.own) continue; if (t.v || t.wisp || t.laser || t.ray) { drawShot(t, eye, glow, moving); continue; } const k = (1 - t.t / (t.life || 0.35)) * (t.life ? 0.6 + 0.4 * Math.sin(clock * 90 + t.a[0] * 9) : 1); if (t.core) moving.cylFar.add(between(t.a, t.b, 0.045 * k), t.color[0] * 0.4, t.color[1] * 0.75, t.color[2] * 0.9, 0.8); glow.cyl.add(between(t.a, t.b, 0.035 * k * (t.wide || 1)), ...(t.color ? t.color : t.red ? [1, 0.25, 0.2] : t.gold ? [1, 0.75, 0.3] : [0.7, 0.85, 1]), 0.8 * k); }
  // The world's glow goes in first; the weapon's glow is drawn on its own pass.
  const worldGlow = {}; for (const k in glow) worldGlow[k] = glow[k].n;
  const armed = !ship && mode !== 'dead' && !me.driving && mpAlive();
  if (armed && me.spread > 0.03) {                       // your arms either side of the view, and the wings hanging off them
    const k = me.spread * me.spread * (3 - 2 * me.spread), flap = Math.sin(clock * 31) * 0.012 + Math.sin(clock * 47) * 0.007, B = mul(trs(...eye, me.yaw, aimPitch(), me.bank + me.lean), trs(0, 0, 0)), at = (x, y, z) => [B[0] * x + B[4] * y + B[8] * z + B[12], B[1] * x + B[5] * y + B[9] * z + B[13], B[2] * x + B[6] * y + B[10] * z + B[14]];
    for (const q of [-1, 1]) {
      const sh = at(q * 0.34, lerp(-0.9, -0.52, k), -0.45), el = at(q * lerp(0.4, 0.86, k), lerp(-1.2, -0.44, k), -0.84), ha = at(q * lerp(0.4, 1.4, k), lerp(-1.5, -0.3, k) + flap, -1.12), mid = at(q * lerp(0.4, 0.5, k), lerp(-1.6, -0.66, k) + flap * 2, -0.98), hip = at(q * 0.3, -1.3, -0.6), SUIT = [0.13, 0.14, 0.16], RED = [0.62, 0.07, 0.06];
      moving.cylMid.add(between(sh, el, 0.056), ...SUIT, -7.3); moving.sphereMid.add(trs(...el, 0, 0, 0, 0.057), ...SUIT, -7.3); moving.cylMid.add(between(el, ha, 0.046), ...SUIT, -7.3); moving.sphereMid.add(trs(...ha, 0, 0, 0, 0.056, 0.044, 0.06), 0.62, 0.05, 0.05, -7.3);
      for (const [a, b, c, col] of [[sh, el, mid, SUIT], [el, ha, mid, RED], [sh, mid, hip, SUIT]]) moving.sail.add(cloth(a, b, c), ...col, -7.3); moving.cylFar.add(between(ha, mid, 0.012), 0.06, 0.06, 0.07, 0);
    }
    if (Math.random() < 0.5 && hypot(me.vx, me.vy, me.vz) > 24) for (const q of [-1, 1]) { const p = at(q * 1.45, -0.3, -1.2); puff(p[0], p[1], p[2], 1, 0.1, [0.9, 0.93, 0.96], 0, 0.02); }        // streaks off the wingtips
  }
  if (hook && armed) {                                   // the line, and the claw on the end of it
    const f = facing(me.yaw, me.pitch), h = [eye[0] - Math.cos(me.yaw) * 0.34 + f[0] * 0.5, eye[1] - 0.42 + f[1] * 0.5, eye[2] + Math.sin(me.yaw) * 0.34 + f[2] * 0.5], k = hook.on ? 1 : Math.min(1, hook.t / hook.time), e = h.map((v, i) => lerp(v, [hook.x, hook.y, hook.z][i], k));
    const long = hypot(e[0] - h[0], e[1] - h[1], e[2] - h[2]), slack = hook.on ? Math.max(0, 0.05 - hook.t * 0.16) * long + Math.max(0, (hook.len ?? long) - long) * 0.5 : 0.045 * long * k, side = [Math.cos(me.yaw), -Math.sin(me.yaw)], n = slack > 0.02 ? 12 : 1; let a = h;       // it snakes out, then snaps tight
    for (let i = 1; i <= n; i++) { const u = i / n, w = Math.sin(u * Math.PI) * slack, s = Math.sin(u * 15 - clock * 34) * w * 0.55, b = [lerp(h[0], e[0], u) + side[0] * s, lerp(h[1], e[1], u) - w * 0.7 + Math.cos(u * 11 - clock * 29) * w * 0.3, lerp(h[2], e[2], u) + side[1] * s]; moving.cylFar.add(between(a, b, 0.013), 0.16, 0.17, 0.2, 0); a = b; } moving.sphere.add(trs(...e, 0, 0, 0, 0.13), 0.75, 0.78, 0.82, 0.1);
    for (let i = 0; i < 3; i++) moving.box.add(trs(...e, i * 2.1, 0.7, 0, 0.05, 0.05, 0.5), 0.75, 0.78, 0.82, 0.1);
  }
  narrow = Math.tan(lerp(62, slim(62), 0.4) * Math.PI / 360) / Math.tan(lens * Math.PI / 360); gun.out = null; if (armed) { drawHands(cam, hands, glow); drawReticle(cam, glow, narrow); }
  for (const t of trails) if (t.own) drawShot(t, eye, glow, moving);        // your own beam comes out of the gun, wherever that's just been drawn
  for (const l of [moving, hands, glow]) for (const k in l) l[k].upload();
  const drawAll = l => { for (const k in l) if (!/Glass$/.test(k)) l[k].draw(); }, N = canvases(w, h);        // see-through glass comes later

  gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true);
  gl.bindFramebuffer(gl.FRAMEBUFFER, R.fbo); gl.viewport(0, 0, SHADOW, SHADOW); gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.useProgram(R.shadow.p); gl.uniformMatrix4fv(R.shadow.u.VP, false, LP); gl.uniform3fv(R.shadow.u.eye, eye);
  for (const k in still) { still[k].shade(still[k].close || 0); }
  const near = onGun();                                  // the gun you're stood behind is too thin to shade itself cleanly up close
  for (const k in moving) if (!(near && /^(mount~\w+~gun|truck~\w+~mount)/.test(k)) && !/Glass$|Trim$|Dot$|Bit$|^rim|^eye~|~tiny~(ear|jaw|beak|hand|glove)/.test(k) && moving[k].n && moving[k].lands(LP)) moving[k].shade();       // eyes and other specks cast nothing you'd notice

  if (LP2) {                                             // further out, in less detail
    gl.bindFramebuffer(gl.FRAMEBUFFER, R.wide.on); gl.viewport(0, 0, R.wide.size, R.wide.size); gl.clear(gl.DEPTH_BUFFER_BIT); gl.uniformMatrix4fv(R.shadow.u.VP, false, LP2);
    for (const k in still) if (still[k].n) still[k].shade(still[k].cuts[SLICES * 2 + 1]);
    for (const k in moving) if (!/Glass$|Trim$|Dot$|Bit$|^rim|^eye~|~tiny~(ear|jaw|beak|hand|glove)/.test(k) && moving[k].n && moving[k].lands(LP2)) moving[k].shade();
  }

  const t = Math.tan(lens * Math.PI / 360);
  const side = [Math.cos(me.yaw), -Math.sin(me.yaw)], fw = facing(me.yaw, me.pitch), away = saber.state !== 'held' && me.arms.Thrown.id === 'saber';
  const lit = away ? [saber.x, saber.y, saber.z, 1.1] : [eye[0] - side[0] * 0.5 + fw[0] * 0.6, eye[1] - 0.1, eye[2] - side[1] * 0.5 + fw[2] * 0.6, 0];
  // Whichever effects matter most from here borrow the lights that aren't in use, and light up the ground around them
  const lc = [...W.saber, 1, 0.75, 0.4]; glims.sort((a, b) => b[3] / (9 + (b[0] - me.x) ** 2 + (b[2] - me.z) ** 2) - a[3] / (9 + (a[0] - me.x) ** 2 + (a[2] - me.z) ** 2));
  const beam = car && [car.x + Math.sin(car.yaw) * 4.2, car.y + 1, car.z + Math.cos(car.yaw) * 4.2, 0.28], lamps = [...lit, ...(me.driving ? beam : [eye[0] + fw[0], eye[1], eye[2] + fw[2], flash * 1.6])];
  for (const i of [away ? -1 : 0, me.driving || flash > 0.05 ? -1 : 1]) { const q = i < 0 ? null : glims.shift(); if (q) { for (let j = 0; j < 4; j++) lamps[i * 4 + j] = q[j]; for (let j = 0; j < 3; j++) lc[i * 3 + j] = q[4][j]; } }
  for (let i = 2; i < looks.lamps; i++) { const q = glims.shift(); lamps.push(...(q ? q.slice(0, 4) : [0, 0, 0, 0])); lc.push(...(q ? q[4] : [0, 0, 0])); }
  glims.length = 0; const lanterns = looks.lanterns ? lanternsNear(eye[0], eye[2]) : null;
  const air = u => { gl.uniform3fv(u.fog, W.fog); gl.uniform3fv(u.hor, W.hor); gl.uniform3fv(u.zen, W.zen); gl.uniform3fv(u.sun, W.sun); gl.uniform3fv(u.sunlight, W.sunlight); gl.uniform1f(u.haze, W.haze); };
  const use = ({ p, u }, VP1 = VP, eye1 = eye, mirror = R.roundOf === W ? 1 : 0) => {
    gl.useProgram(p); gl.uniform1i(u.sm, 0); gl.uniform1i(u.roads, 1); gl.uniform1i(u.grains, 2); gl.uniform1i(u.skins, 3); gl.uniform1i(u.around, 4); gl.uniform1i(u.lands, 5); gl.uniform1i(u.before, 6); gl.uniform1i(u.beforeFar, 7); gl.uniform1i(u.bare, 8); gl.uniform1i(u.sm2, 9); if (LP2) gl.uniformMatrix4fv(u.LP2, false, LP2); if (u.was) { gl.uniformMatrix4fv(u.was, false, N.was || VP); gl.uniform1f(u.had, mirror && N.was ? 1 : 0); } gl.uniform3fv(u.pave, W.ground); gl.uniform1f(u.mirror, mirror); gl.uniform4fv(u.how, R.how); gl.uniform2f(u.road, W.roads.size, ROAD);
    air(u); gl.uniform1f(u.now, clock); gl.uniform1f(u.mist, W.mist); gl.uniform3fv(u.low, W.low); gl.uniform3fv(u.high, W.high);
    gl.uniform3fv(u.rock, W.B.rock); gl.uniform3fv(u.alt, W.alt); gl.uniform3fv(u.bounce, W.B.bounce); gl.uniform1f(u.grain, W.B.grain); gl.uniform1f(u.wet, W.wet); gl.uniform2f(u.tops, ...W.tops); gl.uniform3fv(u.crags, W.crag); { const p = volcano(); if (p) { gl.uniform4f(u.cone, p.x, p.z, p.r, p.crater); gl.uniform4f(u.vent, p.lake ??= terrain(p.x, p.z), p.p, fury, p.run); } else gl.uniform4f(u.cone, 0, 0, 0, 0); } gl.uniform4f(u.city, W.city ? W.city.every : 0, W.city ? W.city.half : 0, W.mix ? -CORNERS.city : W.arena, W.stars > 0.3 ? 0.45 : W.stars > 0 ? 0.25 : 0.05);
    gl.uniformMatrix4fv(u.VP, false, VP1); gl.uniformMatrix4fv(u.LP, false, LP); gl.uniform3fv(u.eye, eye1);
    gl.uniform4fv(u.lp, lamps); gl.uniform3fv(u.lc, lc); if (lanterns && u.posts) { gl.uniform4fv(u.posts, lanterns.posts); gl.uniform3fv(u.shines, lanterns.shines); }
  };
  gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, R.wide.x); gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, R.depth); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, N.far || null); gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, N.flat);
  gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, R.landTex); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D_ARRAY, R.skins); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, R.grains); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, R.roadTex); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, R.depth);
  const ground = (from, look, reach, slack) => {
    Batch.oneSided(false); [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1], [...W.ground, 0]].forEach((q, i) => gl.vertexAttrib4f(2 + i, ...q));
    for (const c of R.chunks) {
      const x = c.mx - from[0], z = c.mz - from[2];
      if (x * look[0] + z * look[2] < -slack || x * x + z * z > reach * reach) continue;       // behind you, or lost in the haze
      const near = c.near && c.d < 90 * finer(), l = R.lod[near ? 0 : 1];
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
  if (R.roundOf !== W) { for (let i = 0; i < 6; i++) lookRound(i); swapRound(); } else if (fancy > 1 && (looks.mirror > 1 || (R.turn = (R.turn || 0) + 1) % 3 === 0) && (R.face || hypot((me.driving ? car.x : me.x) - R.roundAt[0], (me.driving ? car.z : me.z) - R.roundAt[2], (me.driving ? car.y : me.y) + 1.3 - R.roundAt[1]) > 1)) { lookRound(R.face++); if (R.face === 6) swapRound(); }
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
  const nooks = looks.nooks && fancy > 1 && N.nook, shafts = looks.shafts && fancy > 1 && N.nook; if (nooks || shafts || N.far && (looks.mirror > 2 || N.other)) measure(N); if (nooks) shadeNooks(N, t, aspect);
  gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, R.landTex); gl.activeTexture(gl.TEXTURE0); gl.bindFramebuffer(gl.FRAMEBUFFER, N.scene); gl.viewport(0, 0, w, h);

  gl.enable(gl.BLEND); gl.depthMask(false);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  if (!ship) { const u = R.dome.u; gl.useProgram(R.dome.p); gl.uniformMatrix4fv(u.VP, false, VP); gl.uniform3fv(u.eye, eye); air(u); gl.uniform3f(u.size, W.dome.r, W.dome.h, R.dome.tall); gl.bindVertexArray(R.dome.vao); gl.drawArrays(gl.TRIANGLES, 0, R.dome.count); }
  gl.useProgram(R.sign.p); gl.bindVertexArray(R.quadVao); gl.bindTexture(gl.TEXTURE_2D, R.signTex); gl.uniform1i(R.sign.u.tx, 0);
  gl.uniformMatrix4fv(R.sign.u.VP, false, VP); air(R.sign.u); gl.uniform3fv(R.sign.u.eye, eye);
  gl.uniform4f(R.sign.u.rect, 0, terrain(0, W.sign) + 3.55, 22, 6.875); gl.uniform1f(R.sign.u.z, W.sign + 0.83); gl.drawArrays(gl.TRIANGLES, 0, 6);
  gl.bindTexture(gl.TEXTURE_2D, R.depth); use(R.main); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); for (const k in moving) if (/Glass$/.test(k)) moving[k].draw();        // car windows
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); Batch.oneSided(false);
  gl.useProgram(R.motes.p); gl.bindVertexArray(R.moteVao); gl.uniformMatrix4fv(R.motes.u.VP, false, VP); gl.uniform3fv(R.motes.u.eye, eye);
  gl.uniform1f(R.motes.u.t, clock); gl.uniform1f(R.motes.u.wind, W.wind); gl.uniform1f(R.motes.u.fall, W.B.motes[2]); gl.uniform3fv(R.motes.u.color, W.B.motes[1]); gl.uniform1f(R.motes.u.size, h * 0.035 / Math.min(1, t * 1.2)); gl.drawArrays(gl.POINTS, 0, Math.min(2600, W.motes * looks.dust | 0));

  const glowPass = own => {                              // own: what drawHands added, otherwise the world's
    Batch.allow = false; use(R.glowing); if (own) gl.uniformMatrix4fv(R.glowing.u.VP, false, lensVP); gl.blendFunc(gl.ONE, gl.ONE);
    for (const k in glow) glow[k].range(own ? worldGlow[k] : 0, own ? glow[k].n : worldGlow[k]);
    Batch.allow = true;
  };
  gl.bindTexture(gl.TEXTURE_2D, R.depth);
  glowPass(false);
  if (drawn) { gl.depthRange(0, 0.02); glowPass(true); gl.depthRange(0, 1); }
  gl.depthMask(true); gl.disable(gl.BLEND);
  Batch.oneSided(false); { const p = [0, 1, 3].map(k => VP[k] * W.sun[0] + VP[k + 4] * W.sun[1] + VP[k + 8] * W.sun[2]), x = p[0] / p[2] / 2 + 0.5, y = p[1] / p[2] / 2 + 0.5, k = clamp(1.5 - Math.max(Math.abs(x - 0.5), Math.abs(y - 0.5)) * 1.4, 0, 1); const air = looks.shafts > 1 && !ship, lens2 = { cam, eye, t, aspect, LP, LP2, was: N.was, aim: ship ? 0 : ease, at: looks.focus && ease > 0.05 ? Math.min(250, rayWorld(eye, look, 250)) : 0 };
    finish(N, fancy ? 0.075 * looks.glow : 0, shafts && (air || p[2] > 0 && k > 0) ? [x, y, air ? 1 : 0.34 * k] : null, lens2); N.was = VP; }; seeDouble(vw, vh);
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
