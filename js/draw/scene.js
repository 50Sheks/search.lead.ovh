/* Everything in the world that moves, or glows, put in the lists that render in frame.js hands to the graphics card. F is the frame being
   drawn: where it's seen from, the lists, and whether something's in view */
'use strict';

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
function drawScene(F) {
  const { moving, simple, glow, inView, VP, eye } = F;
  drawFoes(F);
  if (guest) { drawOthers(moving, simple, inView, VP, eye, glow); drawBlades(moving, glow); }
  if (fighting() && net.fallen) { drawOthers(moving, simple, inView, VP, eye, glow); drawObjectives(moving, glow, VP); }
  drawProps(moving, inView); drawFair(moving, glow, inView); drawCars(moving, glow, simple, inView);
  for (const c of chests) { const d = hypot(c.x - me.x, c.z - me.z); if (d < 130 && inView(c.x, c.y + 7, c.z, 8)) drawChest(c, d > 28 ? simple : moving, glow, d); }
  drawLoot(F); drawRings(F);
  drawShops(moving, simple, inView, glow); drawSpells(moving, glow); drawVolcano(moving, glow, inView);
  for (const q of fields) (FIELDS[q.kind] || skyBeam)(F, q);
  for (const b of shells) drawShell(F, b);
  drawAuras(F); drawDriverSmoke(F);
  for (const c of corpses) drawCorpse(F, c);
  drawBallsAndBits(F); drawSlashes(moving, glow); if (saber.state !== 'held') drawBlade(F); drawTrails(F);
}
// Nearest first, so what's behind them needn't be painted. Only the first few get every hair
function posed(f, d, M, L, draw) {                        // d: how far off it looks, allowing for a scope
  const gap = d < 14 ? 0 : d < 28 ? 0.025 : d < 50 ? 0.045 : 0.06, P = f.pose ||= new Pose(), old = clock - P.at;
  if (gap && P.n && old >= 0 && old < gap && P.L === L && P.type === f.type && P.lead === f.lead && P.hurt === f.hurt > 0) { P.again(M); return; }
  const first = P.at < 0; if (gap) P.take(M, draw); else { P.n = 0; draw(); }
  P.at = first ? clock - Math.random() * gap : clock; P.L = L; P.type = f.type; P.lead = f.lead; P.hurt = f.hurt > 0;       // they start out of step, so they aren't all posed in the same frame
}
function drawFoes({ eye, moving, glow, simple, inView }) {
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
}
function drawLoot({ moving, glow, simple, inView }) {
  for (const o of loot) {
    const d = hypot(o.x - me.x, o.z - me.z); if (d > 120 || !inView(o.x, o.y + 1.5, o.z, 2)) continue;
    const C = tierOf(o.id).color; showItem(o.id, o.x, o.y + 0.85 + Math.sin(clock * 2 + o.z) * 0.08, o.z, d > 25 ? simple : moving, glow, o.tier);
    glow.cylFar.add(trs(o.x, o.y + 1.5, o.z, 0, 0, 0, 0.06, 3.4, 0.06), ...C, 0.4); if (!o.chest) glow.sphereFar.add(trs(o.x, o.y + 0.08, o.z, 0, 0, 0, 0.8, 0.05, 0.8), ...C, 0.5);
  }
}
function drawRings({ moving, glow }) {
  for (const q of rings) {
    if (q.color && !q.dmg) {                             // only for show: a bright line along the ground, with a faint wall of light behind it
      const k = 1 - q.r / q.max, n = clamp(Math.ceil(q.r * 5), 14, 72), l = q.r * TAU / n, wall = 0.25 + 0.55 * k; for (let i = 0; i < n; i++) { const a = i / n * TAU, x = q.x + Math.cos(a) * q.r, z = q.z + Math.sin(a) * q.r, y = terrain(x, z); glow.box.add(trs(x, y + 0.05, z, -a, 0, 0, 0.1 + 0.12 * k, 0.03, l * 1.02), ...q.color, 0.3 + 0.7 * k); glow.box.add(trs(x, y + wall / 2, z, -a, 0, 0, 0.02, wall, l), ...q.color, 0.28 * k); }
      continue;
    }
    const n = Math.min(90, Math.ceil(q.r * 5)), h = 0.75 * (1 - q.r / q.max) + 0.15;
    for (let i = 0; i < n; i++) { const a = i / n * TAU, x = q.x + Math.cos(a) * q.r, z = q.z + Math.sin(a) * q.r; moving.sphereFar.add(trs(x, terrain(x, z), z, -a, 0, 0, 0.45, h, 0.8), ...(q.color || (q.spiked ? [0.6, 0.9, 1] : W.dust)), q.color ? 0.85 : 0.25); }
  }
}
// What weapons leave behind, by kind
const FIELDS = {
  hole({ moving, glow }, q) {
    const k = Math.min(1, q.t * 3, (q.life - q.t) * 5) * (q.size || 1), R0 = 1.15 * k * (1 + Math.sin(clock * 11) * 0.05), z = q.size || 1; glim(q.x, q.y, q.z, (q.C ? 3 : 7) * k, [0.55, 0.25, 1]); glow.sphere.add(trs(q.x, q.y, q.z, 0, 0, 0, R0 * 2.6), 0.42, 0.16, 0.9, 0.22); for (const s of [1, 1.12, 1.28]) glow.torus.add(trs(q.x, q.y, q.z, clock * 4 * s, 0.35, 0.2, R0 * 1.35 * s), 1, 0.75 - (s - 1) * 1.6, 0.95, 1.2); for (const s of [-1, 1]) glow.cyl.add(trs(q.x, q.y + s * R0 * 4, q.z, 0, 0, 0, R0 * 0.2, R0 * 7, R0 * 0.2), 0.8, 0.6, 1, (0.8 + 0.2 * Math.sin(clock * 40)) * (q.C ? 0.3 : 1)); moving.sphere.add(trs(q.x, q.y, q.z, 0, 0, 0, R0), 0.01, 0, 0.03, 0);
    for (let i = 0; i < 5; i++) glow.sphere.add(trs(q.x, q.y, q.z, clock * (3 + i), 0.3, 0.15, R0 * (1.5 + i * 0.55), 0.05, R0 * (1.5 + i * 0.55)), 0.7 - i * 0.08, 0.26, 1, 0.3 - i * 0.05);
    const motes = q.C ? 36 : 90; for (let i = 0; i < motes; i++) { const a = i * 2.4 + clock * 6, l = (1 - (clock * 0.8 + i / motes) % 1) * 7 * Math.max(1, z * 0.75); moving.sphereFar.add(trs(q.x + Math.cos(a) * l * k, q.y + Math.sin(i * 7) * l * 0.12, q.z + Math.sin(a) * l * k, 0, 0, 0, 0.09 + (i % 3) * 0.05), ...(i % 4 ? [0.55, 0.2, 1] : [1, 0.75, 1]), 0.9); }
  },
  storm({ glow }, q) {
    const k = Math.min(1, q.t * 6, (q.life - q.t) * 4), f = 0.8 + Math.random() * 0.4, C = q.S.glow; glim(q.x, q.y, q.z, 6 * k * f, C); glow.sphere.add(trs(q.x, q.y, q.z, 0, 0, 0, 0.34 * k * f), 1, 1, 1, 1.2); glow.sphere.add(trs(q.x, q.y, q.z, 0, 0, 0, 0.75 * k * f), ...C, 0.4); glow.sphere.add(trs(q.x, q.y, q.z, 0, 0, 0, 1.7 * k), ...C, 0.12);
    for (let i = 0; i < 3; i++) glow.torus.add(trs(q.x, q.y, q.z, clock * (5 + i * 2), clock * 3 + i * 2.1, i, 0.95 * k * f), ...C, 0.9);
  },
  pulse({ glow }, q) {                                         // tight rings of pressure, thinning as they spread
    const yaw = Math.atan2(q.d[0], q.d[2]), tip = Math.PI / 2 - Math.asin(clamp(q.d[1], -1, 1)), gone = 1 - q.t / q.life, C = q.S.glow;
    for (let j = 0; j < 9; j++) { const l = (q.t / q.life * 1.15 - j * 0.045) * q.range; if (l < 0.6 || l > q.range) continue; const w = l * 0.5; glow.torus.add(trs(q.x + q.d[0] * l, q.y + q.d[1] * l, q.z + q.d[2] * l, yaw, tip, 0, w, w * (j % 3 ? 0.05 : 0.11), w), ...C, gone * (j % 3 ? 0.13 : 0.32)); }
  },
  shatter({ glow }, q) {
    glow.sphere.add(trs(q.x, q.y, q.z, 0, 0, 0, 0.6 + q.t * 14), ...q.S.glow, 0.5 * (1 - q.t / q.life));
  },
  scorch({ moving, glow }, q) {                                        // glowing cracks, cooling
    const k = clamp((q.life - q.t) / q.life, 0, 1); moving.cylFar.add(trs(q.x, q.y + 0.02, q.z, 0, 0, 0, 2.1 * Math.min(1, k * 4), 0.03, 2.1 * Math.min(1, k * 4)), 0.07, 0.05, 0.05, 0); glow.cylFar.add(trs(q.x, q.y + 0.05, q.z, 0, 0, 0, 2.3, 0.02, 2.3), 1, 0.2, 0.04, 0.3 * k);
    for (let i = 0; i < 7; i++) { const a = q.turn + i * 0.9, l = 0.9 + (i * 37 % 10) / 10; glow.box.add(trs(q.x + Math.cos(a) * l * 0.6, q.y + 0.08, q.z + Math.sin(a) * l * 0.6, -a + (i % 3 - 1) * 0.5, 0, 0, l * 1.1, 0.02, 0.07), 1, 0.45 * k + 0.1, 0.08, k); }
  },
  grav({ moving }, q) {                                          // a ring that marks how far it reaches, and the ground coming up in lumps
    const C = q.S.glow, k = Math.min(1, q.t * 5), r = q.far * k, up = lifted(q.t, 0), on = (x, z) => Math.max(terrain(x, z), q.y - 1.5); glim(q.x, q.y + 2, q.z, 7 * k, C);
    for (let i = 0; i < 56; i++) { const a = i / 56 * TAU, x = q.x + Math.cos(a) * r, z = q.z + Math.sin(a) * r; moving.box.add(trs(x, on(x, z) + 0.05, z, -a, 0, 0, 0.1, 0.05, r * TAU / 54), ...C, 0.9); }
    for (let i = 0; i < 70; i++) { const a = i * 2.4, l = r * Math.sqrt((i * 37 % 70 + 0.5) / 70), x = q.x + Math.cos(a) * l, z = q.z + Math.sin(a) * l, s = 0.1 + (i * 53 % 17) / 17 * 0.34, h = up * (0.8 + (i * 29 % 23) / 23 * 4.6); moving.box.add(trs(x, on(x, z) + h - s * 0.4 * (1 - up), z, i + q.t * 0.7, i * 2 + q.t * (0.5 + i % 3 * 0.4), i, s, s * 0.75, s * 0.9), ...(i % 4 ? W.dust.map(v => v * 0.55) : [0.2, 0.19, 0.19]), 0); }
  },
  crack({ moving, glow }, q) {                                         // what it did to the ground, glowing at first
    const k = clamp(q.life - q.t, 0, 1), hot = Math.max(0, 1 - q.t / 1.6), C = q.S.glow, out = Math.min(1, q.t * 14);
    for (let i = 0; i < 13; i++) { let a = q.turn + i / 13 * TAU, x = q.x, z = q.z; const n = 4 + i % 3; for (let j = 0; j < n; j++) { if (j / n > out) break; const l = q.far * (0.13 + (i * 7 + j * 5) % 6 * 0.012), b = a + ((i * 13 + j * 17) % 7 - 3) * 0.13, x1 = x + Math.cos(b) * l, z1 = z + Math.sin(b) * l, mx = (x + x1) / 2, mz = (z + z1) / 2, y0 = Math.max(terrain(x, z), q.y - 1.5), y1 = Math.max(terrain(x1, z1), q.y - 1.5), w = 0.5 * (1 - j / n) * k + 0.04, tip = Math.atan2(y1 - y0, l);
      moving.box.add(mul(trs(mx, (y0 + y1) / 2 + 0.02, mz, -b), trs(0, 0, 0, 0, 0, tip, l * 1.05, 0.03, w)), 0.04, 0.035, 0.035, 0); if (hot > 0) glow.box.add(mul(trs(mx, (y0 + y1) / 2 + 0.05, mz, -b), trs(0, 0, 0, 0, 0, tip, l * 1.05, 0.02, w * 0.6)), ...C, hot); x = x1; z = z1; a = b * 0.5 + a * 0.5; } }
  }
};
function skyBeam({ glow }, q) {
  const y = terrain(q.x, q.z), k = q.t < 0 ? 0.06 : Math.min(1, (q.life - q.t) * 3) * (0.92 + Math.sin(clock * 50) * 0.08) * (q.wide || 1);
  for (const [w, a] of [[1, 0.9], [2, 0.35], [3.2, 0.18]]) glow.cyl.add(trs(q.x, y + 90, q.z, 0, 0, 0, w * k, 180, w * k), 1, 0.5 + 0.35 / w, 0.3, a);
  glow.cylFar.add(trs(q.x, y + 0.15, q.z, 0, 0, 0, 3.6 * (q.wide || 1), 0.05, 3.6 * (q.wide || 1)), 1, 0.35, 0.2, 0.5);
}
function drawShell({ moving, glow }, b) {
  const M = trs(b.x, b.y, b.z, Math.atan2(b.vx, b.vz), Math.PI / 2 - Math.atan2(b.vy, hypot(b.vx, b.vz)));
  if (b.kind === 'drone') {                            // a dark dart: four swept fins, one red eye, and a hot tail
    const G = trs(b.x, b.y, b.z, Math.atan2(b.vx, b.vz), -Math.atan2(b.vy, hypot(b.vx, b.vz)) * 0.8, b.t * 7 + b.n), put = (mesh, m, ...c) => moving[mesh].add(mul(G, m), ...c), C = b.S.glow;
    put('capsule', trs(0, 0, 0, 0, Math.PI / 2, 0, 0.075, 0.5, 0.075), 0.09, 0.1, 0.11, MAT.metal); put('cone', trs(0, 0, 0.36, 0, Math.PI / 2, 0, 0.066, 0.24, 0.066), 0.2, 0.21, 0.23, MAT.metal); put('cyl', trs(0, 0, -0.06, 0, Math.PI / 2, 0, 0.082, 0.05, 0.082), 0.32, 0.33, 0.35, MAT.metal);
    for (let i = 0; i < 4; i++) { const f = trs(0, 0, 0, 0, 0, i * Math.PI / 2 + 0.78); put('box', mul(f, trs(0.15, 0, -0.14, 0.55, 0, 0, 0.2, 0.012, 0.11)), 0.13, 0.14, 0.15, MAT.metal); glow.box.add(mul(mul(G, f), trs(0.235, 0, -0.2, 0, 0, 0, 0.012, 0.016, 0.09)), ...C, 0.9); }
    glow.sphere.add(mul(G, trs(0, 0, 0.3, 0, 0, 0, 0.055)), ...C, 1); glow.sphere.add(mul(G, trs(0, 0, -0.34, 0, 0, 0, 0.07, 0.07, 0.2)), 1, 0.6, 0.3, 0.9);
  } else if (b.kind === 'hole') { moving.sphere.add(trs(b.x, b.y, b.z, 0, 0, 0, 0.26), 0.02, 0, 0.05, 0); glow.sphere.add(trs(b.x, b.y, b.z, clock * 9, 0.4, 0, 0.62, 0.08, 0.62), 0.6, 0.25, 1, 0.9); }
  else if (b.kind === 'foam') moving.sphere.add(trs(b.x, b.y, b.z, 0, 0, 0, 0.42), 0.95, 0.97, 1, 0.1);
  else if (b.kind === 'grenade') moving.sphere.add(trs(b.x, b.y, b.z, 0, 0, 0, 0.12), 0.2, 0.35, 0.15, Math.sin(b.t * b.t * 30) > 0.3 ? 0.9 : 0);
  else { moving.cyl.add(mul(M, trs(0, 0, 0, 0, 0, 0, 0.08, 0.5, 0.08)), 0.3, 0.36, 0.26, 0); moving.cone.add(mul(M, trs(0, 0.34, 0, 0, 0, 0, 0.09, 0.2, 0.09)), 0.85, 0.2, 0.15, 0); glow.sphere.add(trs(b.x, b.y, b.z, 0, 0, 0, 0.4), 1, 0.55, 0.2, 0.8); }
}
function drawAuras({ glow, inView }) {
  for (const f of foes) if (f.primed > clock) {          // humming, and ready to come apart
    const F = TYPES[f.type], h = heart(f), w = F.girth * f.scale * 1.25, k = 0.45 + 0.35 * Math.sin(clock * 22 + f.phase0); if (!inView(...h, 4)) continue;
    for (const s of [-1, 1]) glow.torus.add(trs(h[0], h[1] + s * Math.max(0.3, F.mid * 0.45) * f.scale * Math.sin(clock * 5 + f.phase0), h[2], 0, 0, 0, w, 0.12, w), ...ARMS.sonic.glow, k);
  }
  const halts = fields.filter(q => q.kind === 'grav');
  for (const f of foes) if (f.stalled > 0 && !halts.some(q => hypot(f.x - q.x, f.z - q.z) < q.far + 4)) {
    const F = TYPES[f.type], h = Math.max(1.5, F.mid * 2) * f.scale;
    glow.box.add(trs(f.x, F.mid ? f.y + h / 2 : f.y, f.z, f.yaw, 0, 0, F.girth * 2.5 * f.scale, F.mid ? h : f.scale, F.girth * 2.5 * f.scale + (F.nose > 0.8 ? f.scale * 1.4 : 0)), 0.02, 0.2, 0.4, 0.5);
  }
}
function drawDriverSmoke({ moving }) {
  if (atWheel() && me.cig > 0) for (let i = 0; i < 7; i++) {        // smoke out of the driver's window
    const k = (clock * 0.7 + i / 7) % 1, a = Math.cos(car.yaw), b = Math.sin(car.yaw);
    moving.sphereFar.add(trs(car.x + a * (0.75 + k * 0.5) - car.vx * k * 0.12, car.y + 1 + k * 1.3, car.z - b * (0.75 + k * 0.5) - car.vz * k * 0.12, 0, 0, 0, 0.05 + k * 0.14 * (1 - k * 0.6)), 0.66, 0.68, 0.73, 0.4);
  }
}
function drawCorpse({ moving, simple, inView }, c) {
  if (c.wreck) {
    if (!inView(c.x, c.y + 5 * c.scale, c.z, 18 * c.scale)) return;
    const over = Math.min(1, c.t / 1.5) ** 2.4 * Math.PI / 2 * (c.morph > 0.5 ? 1 : 0), roll = Math.min(1, c.t / 1.5) ** 2 * (over ? 0 : /^(truck|tank|train|gunboat|mole|heli|bomber|racer|sidecar)$/.test(TYPES[c.type].body) ? 0.16 : 1.4);
    drawFoe(trs(c.x, c.y + (over ? 0.8 * c.scale * Math.min(1, c.t / 1.5) : 0) - Math.max(0, c.t - 5) * 0.8, c.z, c.yaw, over, roll, c.scale), c, moving); return;
  }
  if (!inView(c.x, c.y + 0.5, c.z, 2.2 * c.scale)) return;
  const sink = Math.max(0, c.t - 2.5) * 1.1, mid = TYPES[c.type].mid;
  if (TYPES[c.type].body === 'soldier') { drawFoe(trs(c.x, c.y - sink, c.z, c.yaw, 0, 0, c.scale), c, hypot(c.x - me.x, c.z - me.z) > 40 ? simple : moving); return; }       // people fall over on their own
  drawFoe(mul(trs(c.x, c.y + (c.part === 'low' ? mid : 0.4) * c.scale - sink, c.z, c.yaw, c.pitch, 0, c.scale), trs(0, -mid, 0)), c, hypot(c.x - me.x, c.z - me.z) > 14 ? simple : moving);
}
function drawBallsAndBits({ moving, glow }) {
  for (const b of balls) if (b.bomb) { const k = b.t / b.bomb.time, y = terrain(b.bomb.x, b.bomb.z) + 0.12; glow.cylFar.add(trs(b.bomb.x, y, b.bomb.z, 0, 0, 0, 3.2, 0.03, 3.2), 1, 0.2, 0.08, 0.25 + 0.35 * (Math.sin(clock * 24) > 0)); glow.cylFar.add(trs(b.bomb.x, y, b.bomb.z, 0, 0, 0, 3.2 * Math.min(1, k), 0.05, 3.2 * Math.min(1, k)), 1, 0.4, 0.1, 0.5); }
  for (const b of balls) moving.sphere.add(trs(b.x, b.y, b.z, 0, 0, 0, b.r), ...(b.color || W.B.ball), b.color ? 0.25 : 0.15);
  for (const p of bits) if (p.case) {
    const small = Math.min(1, (p.life - p.t) * 4), P = trs(p.x, p.y + 0.012, p.z, p.yaw, p.spin ? p.t * p.spin : Math.PI / 2, 0, small), [r0, l, c, e] = p.case === 'shell' ? [0.0125, 0.055, [0.78, 0.1, 0.07], MAT.gloss] : p.case === 'cell' ? [0.014, 0.05, [0.45, 0.8, 1], 0.9] : p.case === 'rifle' ? [0.0085, 0.055, [0.86, 0.62, 0.24], MAT.metal] : [0.007, 0.028, [0.86, 0.62, 0.24], MAT.metal];
    if (p.case === 'clip') { for (const q of [-1, 1]) moving.soft.add(mul(P, trs(q * 0.0105, 0, 0, 0, 0, 0, 0.0025, 0.034, 0.044)), 0.5, 0.52, 0.57, MAT.metal); moving.soft.add(mul(P, trs(0, 0, 0.021, 0, 0, 0, 0.022, 0.034, 0.0025)), 0.5, 0.52, 0.57, MAT.metal); } else moving.cyl.add(mul(P, trs(0, 0, 0, 0, 0, 0, r0, l, r0)), ...c, e); if (p.case !== 'case' && p.case !== 'clip') moving.cyl.add(mul(P, trs(0, -l * 0.42, 0, 0, 0, 0, r0 * 1.08, l * 0.2, r0 * 1.08)), 0.86, 0.62, 0.24, MAT.metal);
  } else moving.sphereFar.ball(p.x, p.y, p.z, p.r * (1 - p.t / p.life * 0.7), p.color, p.glow);
}
function drawBlade({ moving, glow }) {                                 // spinning, tipped towards you, inside its own blur
  const tilt = trs(saber.x, saber.y, saber.z, me.yaw, 0.5, 0.2);
  drawThrown(mul(tilt, mul(trs(0, 0, 0, saber.spin, 0, 0, 1.9), trs(0, 0, -0.45, 0, Math.PI / 2, 0))), me.arms.Thrown.id, moving, glow);
  if (me.arms.Thrown.id === 'saber') for (const [r, a] of [[1.25, 0.3], [1, 0.25]]) glow.sphere.add(mul(tilt, trs(0, 0, 0, 0, 0, 0, r, 0.09, r)), ...W.saber, a);
  if (saber.state === 'spin') { const w = SPIN.reach * Math.min(1, saber.t * 8); for (const [r, a] of [[w, 0.4], [w * 0.8, 0.3]]) glow.sphere.add(trs(saber.x, saber.y, saber.z, 0, 0, 0, r, 0.1, r), ...W.saber, a); }
}
function drawTrails({ eye, moving, glow }) {
  for (const t of trails) { if (t.own) continue; if (t.v || t.wisp || t.laser || t.ray) { drawShot(t, eye, glow, moving); continue; } const k = (1 - t.t / (t.life || 0.35)) * (t.life ? 0.6 + 0.4 * Math.sin(clock * 90 + t.a[0] * 9) : 1); if (t.core) moving.cylFar.add(between(t.a, t.b, 0.045 * k), t.color[0] * 0.4, t.color[1] * 0.75, t.color[2] * 0.9, 0.8); glow.cyl.add(between(t.a, t.b, 0.035 * k * (t.wide || 1)), ...(t.color ? t.color : t.red ? [1, 0.25, 0.2] : t.gold ? [1, 0.75, 0.3] : [0.7, 0.85, 1]), 0.8 * k); }
}
// Your arms either side of the view, and the wings hanging off them
function drawWings({ eye, moving }) {
  const k = me.spread * me.spread * (3 - 2 * me.spread), flap = Math.sin(clock * 31) * 0.012 + Math.sin(clock * 47) * 0.007, B = mul(trs(...eye, me.yaw, aimPitch(), me.bank + me.lean), trs(0, 0, 0)), at = (x, y, z) => [B[0] * x + B[4] * y + B[8] * z + B[12], B[1] * x + B[5] * y + B[9] * z + B[13], B[2] * x + B[6] * y + B[10] * z + B[14]];
  for (const q of [-1, 1]) {
    const sh = at(q * 0.34, lerp(-0.9, -0.52, k), -0.45), el = at(q * lerp(0.4, 0.86, k), lerp(-1.2, -0.44, k), -0.84), ha = at(q * lerp(0.4, 1.4, k), lerp(-1.5, -0.3, k) + flap, -1.12), mid = at(q * lerp(0.4, 0.5, k), lerp(-1.6, -0.66, k) + flap * 2, -0.98), hip = at(q * 0.3, -1.3, -0.6), SUIT = [0.13, 0.14, 0.16], RED = [0.62, 0.07, 0.06];
    moving.cylMid.add(between(sh, el, 0.056), ...SUIT, MAT.cloth); moving.sphereMid.add(trs(...el, 0, 0, 0, 0.057), ...SUIT, MAT.cloth); moving.cylMid.add(between(el, ha, 0.046), ...SUIT, MAT.cloth); moving.sphereMid.add(trs(...ha, 0, 0, 0, 0.056, 0.044, 0.06), 0.62, 0.05, 0.05, MAT.cloth);
    for (const [a, b, c, col] of [[sh, el, mid, SUIT], [el, ha, mid, RED], [sh, mid, hip, SUIT]]) moving.sail.add(cloth(a, b, c), ...col, MAT.cloth); moving.cylFar.add(between(ha, mid, 0.012), 0.06, 0.06, 0.07, 0);
  }
  if (Math.random() < 0.5 && hypot(me.vx, me.vy, me.vz) > 24) for (const q of [-1, 1]) { const p = at(q * 1.45, -0.3, -1.2); puff(p[0], p[1], p[2], 1, 0.1, [0.9, 0.93, 0.96], 0, 0.02); }        // streaks off the wingtips
}
// The line from the grappling hook, and the claw on the end of it
function drawRope({ eye, moving }) {
  const f = facing(me.yaw, me.pitch), h = [eye[0] - Math.cos(me.yaw) * 0.34 + f[0] * 0.5, eye[1] - 0.42 + f[1] * 0.5, eye[2] + Math.sin(me.yaw) * 0.34 + f[2] * 0.5], k = hook.on ? 1 : Math.min(1, hook.t / hook.time), e = h.map((v, i) => lerp(v, [hook.x, hook.y, hook.z][i], k));
  const long = hypot(e[0] - h[0], e[1] - h[1], e[2] - h[2]), slack = hook.on ? Math.max(0, 0.05 - hook.t * 0.16) * long + Math.max(0, (hook.len ?? long) - long) * 0.5 : 0.045 * long * k, side = [Math.cos(me.yaw), -Math.sin(me.yaw)], n = slack > 0.02 ? 12 : 1; let a = h;       // it snakes out, then snaps tight
  for (let i = 1; i <= n; i++) { const u = i / n, w = Math.sin(u * Math.PI) * slack, s = Math.sin(u * 15 - clock * 34) * w * 0.55, b = [lerp(h[0], e[0], u) + side[0] * s, lerp(h[1], e[1], u) - w * 0.7 + Math.cos(u * 11 - clock * 29) * w * 0.3, lerp(h[2], e[2], u) + side[1] * s]; moving.cylFar.add(between(a, b, 0.013), 0.16, 0.17, 0.2, 0); a = b; } moving.sphere.add(trs(...e, 0, 0, 0, 0.13), 0.75, 0.78, 0.82, 0.1);
  for (let i = 0; i < 3; i++) moving.box.add(trs(...e, i * 2.1, 0.7, 0, 0.05, 0.05, 0.5), 0.75, 0.78, 0.82, 0.1);
}
