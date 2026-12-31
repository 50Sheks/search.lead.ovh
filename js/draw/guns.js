/* Draws weapons, your hands, and how both move during a reload */
'use strict';

/* ---------- What you carry ----------
   Everything points along -z with its grip about 12 cm behind the origin. The last number of a colour is what it's made of. */
const Q90 = Math.PI / 2, METAL = -4, WOOD = -5, GRIPPY = -6, KNIT = -7, GLOSS = -2, LENS = -2.1, shadeOf = (c, k) => c.map(v => v * k);
const LEAN = 0.32;          // how far a grip slopes back towards you as it goes down
const GUNMETAL = [0.2, 0.21, 0.25], COAL = [0.1, 0.105, 0.125], STEEL = [0.5, 0.52, 0.57], RUBBER = [0.07, 0.07, 0.085], BRASS = [0.85, 0.6, 0.22], COPPER = [0.8, 0.42, 0.22], VOID = [0.012, 0.012, 0.016];
// What each tier of a weapon is finished in. The dark, bare and glowing parts, and anything small, stay as they are
const CAMOS = [null, null, [0.74, 0.75, 0.78, -1.6], [1.0, 0.68, 0.2, -1.6], [0.7, 0.92, 1.1, -1.7], [0.16, 0.05, 0.32, -1.8]];
const BARE = new Set([COAL, STEEL, RUBBER, BRASS, COPPER, VOID]);
function finishOf(camo, mesh, m, c, e) {
  if (e > -2 || e === KNIT || e === LENS || BARE.has(c) || c === GUNMETAL && !/soft|pill|nose|chassis/.test(mesh)) return null;
  const v = Math.max(c[0], c[1], c[2]), [, b, a] = [0, 4, 8].map(i => hypot(m[i], m[i + 1], m[i + 2])).sort((p, q) => p - q); if (v < 0.12 || a < 0.03 || b < 0.012) return null;
  return 0.84 + 0.3 * Math.min(1, v);                     // darker parts stay a little darker
}
function toolkit(M, L, camo) {
  const Q = Math.PI / 2, k = {
    put(mesh, m, c, e = 0) { const f = camo && finishOf(camo, mesh, m, c, e); if (f) L[mesh].add(mul(M, m), camo[0] * f, camo[1] * f, camo[2] * f, camo[3]); else L[mesh].add(mul(M, m), c[0], c[1], c[2], e); },
    // Anything big enough to notice gets properly rounded, along whichever way it's longest
    box(x, y, z, w, h, l, c, e = 0, pitch = 0, yaw = 0, roll = 0) {
      const big = e <= -2 && e !== KNIT && Math.min(w, h, l) >= 0.018 && w + h + l - Math.min(w, h, l) - Math.max(w, h, l) >= 0.028;
      if (!big || l >= w && l >= h) k.put(big ? 'pill' : 'soft', trs(x, y, z, yaw, pitch, roll, w, h, l), c, e);
      else k.put('pill', mul(trs(x, y, z, yaw, pitch, roll), h >= w ? trs(0, 0, 0, 0, Q, 0, w, l, h) : trs(0, 0, 0, Q, 0, 0, l, h, w)), c, e);
    },
    pill(x, y, z, w, h, l, c, e = 0, pitch = 0, yaw = 0, roll = 0) { k.put('pill', trs(x, y, z, yaw, pitch, roll, w, h, l), c, e); },
    oval(x, y, z, w, h, l, c, e = 0, pitch = 0, yaw = 0, roll = 0) { k.put('oval', trs(x, y, z, yaw, pitch, roll, w, h, l), c, e); },
    wedge(x, y, z, w, h, l, c, e = 0, pitch = 0, yaw = 0, roll = 0) { k.put(e <= -2 && Math.min(w, h, l) >= 0.028 ? 'nose' : 'wedge', trs(x, y, z, yaw, pitch, roll, w, h, l), c, e); },
    // One of the ready-made shapes, m: moved to somewhere else
    ware(name, c, e, m, s = 1) { const { at, size } = wareBox(name), q = WARE[name].down ? trs(0, -at[2] * s, at[1], 0, 0, 0, size[0], size[2] * s, size[1]) : trs(...at, 0, 0, 0, ...size); k.put(name, m ? mul(m, q) : q, c, e); },
    ball(x, y, z, r, c, e = 0, ry = r, rz = r) { k.put('sphere', trs(x, y, z, 0, 0, 0, r, ry, rz), c, e); },
    rod(x, y, z, r, l, c, e = 0, mesh = 'cyl', ry = r) { k.put(mesh, trs(x, y, z, 0, Q, 0, r, l, ry), c, e); },          // lies front to back
    pin(x, y, z, r, l, c, e = 0, mesh = 'cyl') { k.put(mesh, trs(x, y, z, 0, 0, Q, r, l, r), c, e); },                      // lies left to right
    post(x, y, z, r, h, c, e = 0, mesh = 'cyl') { k.put(mesh, trs(x, y, z, 0, 0, 0, r, h, r), c, e); },
    hoop(x, y, z, r, c, e = 0, thick = 1) { k.put('torus', trs(x, y, z, 0, Q, 0, r, r * thick, r), c, e); },                // round the barrel
    link(a, b, r, c, e = 0, mesh = 'capsule') { k.put(mesh, between(a, b, r), c, e); },
    sub(m) { return toolkit(mul(M, m), L, camo); },          // the same tools, for parts that swing on a hinge
    both(f) { f(-1); f(1); },
    row(n, f) { for (let i = 0; i < n; i++) f(i, n > 1 ? i / (n - 1) : 0); },
    // Pins and screw heads right through a body w wide
    pins(w, ...at) { for (const [y, z, r = 0.0045] of at) { k.pin(0, y, z, r, w + 0.004, STEEL, METAL); k.pin(0, y, z, r * 0.45, w + 0.006, VOID, 0, 'hex'); } },
    rail(z0, z1, y, w = 0.02) { const l = z1 - z0; k.box(0, y, (z0 + z1) / 2, w * 0.72, 0.008, l, COAL, METAL); const n = Math.round(l / 0.017); k.row(n, i => k.box(0, y + 0.006, z0 + (i + 0.5) * l / n, w, 0.007, 0.0095, COAL, METAL)); },
    barrel(z, len, r, end = '', y = 0.012, c = GUNMETAL, x = 0) {
      k.rod(x, y, z - len / 2, r, len, c, METAL); const e = z - len;
      if (end === 'brake') { k.rod(x, y, e - 0.032, r * 1.7, 0.066, COAL, METAL); k.row(3, i => { k.box(x, y, e - 0.014 - i * 0.018, r * 3.5, r * 1.5, 0.008, VOID); }); k.rod(x, y, e - 0.064, r * 1.72, 0.012, c, METAL, 'tube'); k.rod(x, y, e - 0.066, r * 0.9, 0.003, VOID); }
      else if (end === 'flash') { k.rod(x, y, e - 0.02, r * 1.45, 0.044, COAL, METAL, 'tube'); k.row(4, i => { const a = i / 4 * TAU + 0.78; k.put('soft', trs(x + Math.cos(a) * r * 1.4, y + Math.sin(a) * r * 1.4, e - 0.026, 0, 0, a, 0.005, 0.005, 0.03), VOID); }); k.rod(x, y, e - 0.022, r * 0.95, 0.034, VOID); k.hoop(x, y, e + 0.004, r * 1.35, c, METAL); }
      else { k.rod(x, y, e - 0.005, r * 1.18, 0.024, c, METAL, 'tube'); k.rod(x, y, e - 0.004, r * 0.82, 0.02, VOID); }
    },
    grip(z = 0.13, y = -0.085, c = COAL, e = GRIPPY, h = 0.1) {
      const P = trs(0, y, z, 0, -LEAN), n = h / 0.1; k.ware('palm', c, e, P, n); k.both(s => { k.put('oval', mul(P, trs(s * 0.0168, -0.002, 0.002, 0, Q, 0, 0.0045, 0.03, h * 0.62)), shadeOf(c, 0.72), GRIPPY); k.put('cyl', mul(P, trs(s * 0.0188, -h * 0.2, 0.004, 0, 0, Q, 0.0055, 0.003, 0.0055)), STEEL, METAL); });
    },
    trigger(z = 0.075, y = -0.045, c = COAL) {
      k.put('guard', trs(0, y - 0.017, z - 0.002, 0, 0, 0, 0.0115, 0.047, 0.07), c, METAL); k.link([0, y + 0.002, z + 0.007], [0, y - 0.016, z + 0.001], 0.0033, STEEL, METAL); k.link([0, y - 0.016, z + 0.001], [0, y - 0.029, z - 0.005], 0.003, STEEL, METAL);
    },
    scope(z = -0.02, y = 0.085, tint = [0.3, 0.5, 0.95], bell = 0.032) {
      k.rod(0, y, z, 0.0175, 0.27, COAL, METAL); k.put('cyl', trs(0, y, z - 0.115, 0, Q, 0, 0.0255, 0.03, 0.0255), COAL, METAL); k.rod(0, y, z - 0.165, bell, 0.08, COAL, METAL, 'tube'); k.rod(0, y, z - 0.166, bell * 0.8, 0.066, tint, LENS); k.hoop(0, y, z - 0.203, bell * 0.86, GUNMETAL, METAL, 0.8);
      k.rod(0, y, z + 0.1, 0.0225, 0.03, COAL, METAL); k.rod(0, y, z + 0.14, 0.027, 0.062, COAL, METAL, 'tube'); k.rod(0, y, z + 0.14, 0.022, 0.05, shadeOf(tint, 0.5), LENS); k.hoop(0, y, z + 0.17, 0.0225, RUBBER, GRIPPY, 1.1);
      k.row(12, i => { const a = i / 12 * TAU; k.box(Math.cos(a) * 0.0232, y + Math.sin(a) * 0.0232, z + 0.1, 0.003, 0.003, 0.024, GUNMETAL, METAL); });          // zoom ring
      k.box(0, y, z - 0.01, 0.042, 0.032, 0.04, COAL, METAL); k.post(0, y + 0.025, z - 0.01, 0.0125, 0.024, COAL, METAL); k.post(0, y + 0.0375, z - 0.01, 0.0095, 0.004, STEEL, METAL); k.pin(0.029, y, z - 0.01, 0.0115, 0.02, COAL, METAL); k.pin(-0.029, y, z - 0.01, 0.0115, 0.02, COAL, METAL); k.pin(-0.0395, y, z - 0.01, 0.008, 0.003, STEEL, METAL);
      k.row(10, i => { const a = i / 10 * TAU; k.box(Math.cos(a) * 0.0125, y + 0.026, z - 0.01 + Math.sin(a) * 0.0125, 0.002, 0.018, 0.002, GUNMETAL, METAL); }); k.box(0, y + 0.0405, z - 0.014, 0.0015, 0.0015, 0.008, [1, 0.95, 0.8], 0.5);
      for (const d of [-0.075, 0.055]) { k.rod(0, y, z + d, 0.0215, 0.02, GUNMETAL, METAL); k.box(0, y - 0.03, z + d, 0.024, 0.034, 0.022, GUNMETAL, METAL); k.box(0, y + 0.02, z + d, 0.012, 0.006, 0.022, GUNMETAL, METAL); k.both(s => k.pin(s * 0.0165, y - 0.032, z + d, 0.0055, 0.01, STEEL, METAL, 'hex')); }
    },
    // An open sight, sat straight on top of the gun: a low body, two tall solid sides and nothing over the top. What floats in it is drawReticle's
    dot(z, y, big = 1) {
      const w = 0.0125 * (1 + (big - 1) * 0.4), low = y - 0.0125; k.pill(0, low - 0.0025, z - 0.002, w * 2 + 0.004, 0.0075, 0.036, COAL, METAL); k.box(0, low + 0.0016, z + 0.007, 0.01, 0.002, 0.009, GUNMETAL, METAL); k.pin(w + 0.0032, low - 0.002, z + 0.006, 0.003, 0.004, GUNMETAL, METAL);
      k.both(s => { let x = w + 0.0008, u = low - 0.001; for (const [lean, l, d, thick] of [[0.2, 0.0105, 0.021, 0.0023], [0, 0.0105, 0.016, 0.002], [-0.2, 0.0085, 0.0105, 0.0017]]) { const a = x + Math.sin(lean) * l / 2, b = u + Math.cos(lean) * l / 2; k.put('soft', trs(s * a, b, z - 0.0145 + d / 2, 0, 0, -s * lean, thick, l + 0.0012, d), COAL, METAL); x += Math.sin(lean) * l; u += Math.cos(lean) * l; } });
    },
    // Notch at the back, blade at the front
    irons(back, front, y, base = y - 0.02) { const h = y - base; k.box(0, base + h * 0.3, back, 0.026, h * 0.6, 0.012, COAL, METAL); k.both(s => { k.box(s * 0.0085, y - h * 0.18, back, 0.009, h * 0.62, 0.009, COAL, METAL); k.ball(s * 0.0085, y - h * 0.2, back + 0.0048, 0.0018, [0.5, 1, 0.5], 0.9); }); k.box(0, y - h * 0.48, front, 0.005, h * 0.98, 0.012, COAL, METAL); k.ball(0, y - 0.003, front + 0.0062, 0.0022, [1, 0.35, 0.15], 0.9); },
    // A box of bullets, curving forwards by `bend` as it goes down
    mag(z, y, h, w, d, bend, c = COAL, n = 5, tip = COPPER) {
      const bent = bend > 0.2, off = d * 0.75, P = bent ? trs(0, y - h / 2, z, 0, 0, 0, w, h * 1.03, d) : trs(0, y, z, 0, -bend / 2), at = t => bent ? trs(0, y - h * t, z - off * t * t, 0, -Math.atan(2 * off * t / h)) : mul(P, trs(0, -h * t, 0));
      k.put(bent ? 'curve' : 'pill', bent ? P : mul(P, trs(0, -h / 2, 0, 0, Q, 0, w, d, h * 1.06)), c, METAL); k.row(n - 1, i => k.put('pill', mul(at((i + 1.1) / (n + 0.4)), trs(0, 0, 0, 0, 0, 0, w * 1.08, 0.006, d * 0.94)), shadeOf(c, 0.7), METAL)); k.put('pill', mul(at(1), trs(0, -0.004, 0, 0, 0, 0, w * 1.24, 0.016, d * 1.14)), RUBBER, GRIPPY);
      k.rod(0, y + 0.006, z + d * 0.08, w * 0.27, d * 0.55, BRASS, METAL); k.put('cone', trs(0, y + 0.006, z - d * 0.32, 0, -Q, 0, w * 0.26, d * 0.3, w * 0.26), tip, METAL);
    },
    drum(z, y, r, w, c = COAL) { k.pin(0, y, z, r, w, c, METAL); k.both(s => { k.pin(s * w * 0.5, y, z, r * 0.8, 0.006, shadeOf(c, 1.4), METAL); k.pin(s * w * 0.53, y, z, r * 0.24, 0.008, STEEL, METAL, 'hex'); k.row(8, i => { const a = i / 8 * TAU; k.box(s * w * 0.53, y + Math.sin(a) * r * 0.55, z + Math.cos(a) * r * 0.55, 0.004, r * 0.42, 0.006, shadeOf(c, 1.9), METAL, a + Q); }); }); k.box(0, y + r, z, w * 0.75, r * 0.7, r * 0.9, c, METAL); },
    // Bottles, canisters and glowing cells
    tank(x, y, z, r, l, c, e = GLOSS) { k.rod(x, y, z, r, l, c, e, 'capsule'); for (const d of [-0.27, 0.27]) k.hoop(x, y, z + l * d, r * 0.97, STEEL, METAL, 0.6); k.rod(x, y, z + l * 0.5, r * 0.3, 0.02, BRASS, METAL); k.box(x, y + r * 0.98, z, r * 0.6, 0.002, l * 0.2, [1, 0.85, 0.2], 0.2); },
    cell(x, y, z, r, h, c) { k.post(x, y, z, r, h, c, 0.95); k.post(x, y + h * 0.5, z, r * 1.25, h * 0.14, COAL, METAL); k.post(x, y - h * 0.5, z, r * 1.25, h * 0.14, COAL, METAL); k.row(3, i => { const a = i / 3 * TAU; k.post(x + Math.cos(a) * r * 1.12, y, z + Math.sin(a) * r * 1.12, r * 0.13, h, STEEL, METAL); }); },
    dial(x, y, z, r, v, c = [0.4, 1, 0.5]) { k.pin(x, y, z, r, 0.008, STEEL, METAL); k.pin(x + Math.sign(x) * 0.004, y, z, r * 0.84, 0.003, [0.92, 0.9, 0.82]); k.box(x + Math.sign(x) * 0.0065, y + Math.cos(v) * r * 0.3, z + Math.sin(v) * r * 0.3, 0.002, r * 0.7, 0.002, [0.8, 0.1, 0.05], 0.3, v); },
    // Ribbed hose through a list of points
    hose(points, r, c = RUBBER) { for (let i = 1; i < points.length; i++) { const a = points[i - 1], b = points[i], n = 4; k.link(a, b, r, c); k.row(n, j => { const t = (j + 0.5) / n; k.put('torus', mul(between(a, b, 1), trs(0, (t - 0.5) * hypot(...a.map((v, q) => v - b[q])), 0, 0, 0, 0, r * 0.92, r * 0.7, r * 0.92)), shadeOf(c, 1.6)); }); } },
    woodStock(c) { k.ware('butt', c, WOOD); k.pill(0, -0.0655, 0.409, 0.0465, 0.12, 0.018, RUBBER, GRIPPY); k.pill(0, -0.0655, 0.3995, 0.047, 0.119, 0.005, COAL, GRIPPY); k.oval(0, 0.001, 0.31, 0.034, 0.02, 0.13, [0.13, 0.12, 0.12], GRIPPY, 0.03); k.pin(0, -0.095, 0.325, 0.0055, 0.049, STEEL, METAL); k.put('torus', trs(0, -0.113, 0.33, 0, 0, Q, 0.011, 0.012, 0.011), STEEL, METAL); },
    polyStock(c) {
      k.rod(0, 0, 0.2, 0.0145, 0.24, COAL, METAL); k.rod(0, 0, 0.102, 0.0195, 0.012, GUNMETAL, METAL); k.row(4, i => k.pill(0, -0.013, 0.12 + i * 0.018, 0.011, 0.009, 0.008, GUNMETAL, METAL)); k.ware('chassis', c, GRIPPY); k.pill(0, -0.0395, 0.375, 0.043, 0.122, 0.018, RUBBER, GRIPPY); k.row(5, i => k.box(0, -0.084 + i * 0.022, 0.3835, 0.036, 0.005, 0.004, COAL));
      k.oval(0, 0.0215, 0.28, 0.034, 0.02, 0.13, shadeOf(c, 1.15), GRIPPY); k.both(s => { k.oval(s * 0.0195, -0.018, 0.265, 0.0045, 0.018, 0.075, COAL, GRIPPY); k.pin(s * 0.0192, -0.058, 0.338, 0.008, 0.004, STEEL, METAL); k.pin(s * 0.0192, -0.058, 0.338, 0.0045, 0.0055, VOID); });
    },
    // Bolt-on extras. A box that paints a dot, a torch, a slanted hold for your other hand, and slots down both sides
    laser(x, y, z, c = COAL) { k.pill(x, y, z, 0.036, 0.024, 0.07, c, GRIPPY); k.rod(x - 0.009, y + 0.002, z - 0.035, 0.0062, 0.006, GUNMETAL, METAL); k.rod(x - 0.009, y + 0.002, z - 0.0372, 0.0042, 0.003, [0.3, 1, 0.4], 0.8); k.rod(x + 0.009, y + 0.002, z - 0.035, 0.0072, 0.006, GUNMETAL, METAL); k.rod(x + 0.009, y + 0.002, z - 0.0372, 0.0055, 0.003, [0.25, 0.05, 0.08], LENS); k.box(x, y + 0.0125, z + 0.018, 0.014, 0.003, 0.014, [0.5, 0.12, 0.08], GRIPPY); },
    torch(x, y, z, r = 0.0115) { k.rod(x, y, z + 0.012, r * 0.86, 0.075, COAL, METAL); k.rod(x, y, z - 0.035, r * 1.18, 0.03, COAL, METAL); k.rod(x, y, z - 0.0505, r * 0.98, 0.003, [0.95, 0.97, 1], 0.7); k.row(3, i => k.hoop(x, y, z + 0.022 + i * 0.008, r * 0.85, GUNMETAL, METAL, 0.8)); k.pill(x * 0.72, y, z + 0.004, Math.abs(x) * 0.55 + 0.008, 0.012, 0.022, GUNMETAL, METAL); },
    hold(z, y, c = COAL, h = 0.075) { const P = trs(0, y, z, 0, -0.22); k.ware('palm', c, GRIPPY, mul(P, trs(0, -h * 0.5, 0, Math.PI, 0, 0, 0.86, 1, 0.8)), h / 0.11); k.pill(0, y + 0.002, z, 0.024, 0.012, 0.055, COAL, METAL); },
    slots(z0, z1, w, y, h = 0.011, n = Math.round(Math.abs(z1 - z0) / 0.046)) { k.both(s => k.row(n, i => k.oval(s * w / 2, y, z0 + (z1 - z0) * (i + 0.5) / n, 0.0035, h, 0.034, VOID))); },
    shells(x, y, z, n = 5) { k.pill(x * 0.86, y, z, 0.013, 0.036, n * 0.027 + 0.012, COAL, GRIPPY); k.row(n, i => { const q = z + (i - (n - 1) / 2) * 0.0265; k.post(x, y + 0.004, q, 0.0098, 0.052, [0.72, 0.09, 0.06], GLOSS); k.post(x, y - 0.024, q, 0.0104, 0.012, BRASS, METAL); k.put('torus', trs(x, y, q, 0, 0, 0, 0.0102, 0.02, 0.0102), COAL, GRIPPY); }); }
  };
  return k;
}
// Whatever holds the ammunition: it comes off while you reload
const MAGS = {
  bolt: k => { k.mag(-0.035, -0.035, 0.07, 0.03, 0.078, 0.06); }, marksman: k => { k.mag(-0.05, -0.035, 0.11, 0.032, 0.07, 0.12, GUNMETAL); },
  rail: k => { k.box(0, -0.075, -0.05, 0.042, 0.075, 0.07, COAL, METAL); k.both(s => k.box(s * 0.0215, -0.075, -0.05, 0.003, 0.05, 0.045, [0.45, 0.8, 1], 0.95)); },
  sweeper: k => k.drum(-0.075, -0.125, 0.074, 0.064, GUNMETAL), smg: k => k.mag(-0.05, -0.045, 0.19, 0.026, 0.037, 0.3, GUNMETAL, 6), rifle: k => k.mag(-0.052, -0.045, 0.15, 0.029, 0.062, 0.19, GUNMETAL, 5),
  minigun: k => { const y = -0.125, z = 0.005; k.pin(0, y, z, 0.072, 0.1, [0.62, 0.7, 0.78], METAL); k.both(q => { k.pin(q * 0.05, y, z, 0.077, 0.014, GUNMETAL, METAL); k.pin(q * 0.058, y, z, 0.05, 0.006, COAL, METAL); k.pin(q * 0.062, y, z, 0.014, 0.006, STEEL, METAL, 'hex'); k.row(6, i => { const a = i / 6 * TAU; k.pin(q * 0.0615, y + Math.sin(a) * 0.033, z + Math.cos(a) * 0.033, 0.0095, 0.003, BRASS, METAL); }); }); k.pill(0, y + 0.074, z, 0.06, 0.03, 0.075, GUNMETAL, METAL); },
  sidearm: k => { k.box(0, -0.1, 0.137, 0.026, 0.1, 0.032, GUNMETAL, METAL, -LEAN); k.box(0, -0.147, 0.153, 0.033, 0.012, 0.046, COAL, GRIPPY, -LEAN); }, burst: k => { k.box(0, -0.122, 0.1445, 0.0245, 0.17, 0.03, COAL, METAL, -LEAN); k.row(5, i => k.box(0, -0.146 - i * 0.012, 0.1525 + i * 0.004, 0.0255, 0.0025, 0.022, GUNMETAL, METAL, -LEAN)); k.box(0, -0.205, 0.172, 0.031, 0.012, 0.042, COAL, GRIPPY, -LEAN); },
  heavy: k => { k.box(0, -0.103, 0.138, 0.028, 0.104, 0.034, GUNMETAL, METAL, -LEAN); k.box(0, -0.152, 0.1545, 0.035, 0.013, 0.049, [0.42, 0.34, 0.23], GRIPPY, -LEAN); }, enfield: k => k.mag(-0.035, -0.045, 0.06, 0.029, 0.078, 0.1, GUNMETAL, 3),
  grenade: (k, o) => { k.rod(0, -0.012, -0.06, 0.058, 0.1, [0.3, 0.32, 0.24], METAL); k.row(6, i => { const a = i / 6 * TAU + (6 - (o.ammo ?? 6)) / 6 * TAU + (o.whirl || 0); k.rod(Math.cos(a) * 0.036, -0.012 + Math.sin(a) * 0.036, -0.06, 0.0165, 0.108, [0.72, 0.62, 0.2], METAL); k.rod(Math.cos(a) * 0.036, -0.012 + Math.sin(a) * 0.036, -0.115, 0.0125, 0.012, COPPER, METAL); k.box(Math.cos(a + 0.52) * 0.056, -0.012 + Math.sin(a + 0.52) * 0.056, -0.06, 0.012, 0.012, 0.075, VOID, 0, 0, 0, a + 0.52); }); },
  foam: k => { k.tank(0, -0.105, -0.03, 0.05, 0.24, [0.55, 0.78, 0.95]); }, flame: k => { k.both(s => k.tank(s * 0.036, -0.1, 0.0, 0.034, 0.22, s < 0 ? [0.75, 0.16, 0.08] : [0.82, 0.62, 0.1])); }, stasis: k => { k.both(s => k.cell(s * 0.03, -0.085, -0.06, 0.019, 0.09, [0.45, 0.85, 1])); },
  laser: k => { k.row(3, i => k.cell(0, -0.08, -0.11 + i * 0.055, 0.018, 0.08, [1, 0.12, 0.06])); }, arc: k => k.cell(0, -0.09, -0.05, 0.03, 0.1, [0.4, 0.8, 1]), hole: k => { k.box(0, -0.085, -0.05, 0.056, 0.075, 0.09, COAL, METAL); k.both(s => k.pin(s * 0.029, -0.085, -0.05, 0.024, 0.004, [0.45, 0.15, 0.9], 0.8)); },
  sonic: k => { k.rod(0, -0.09, -0.03, 0.036, 0.16, GUNMETAL, METAL); k.row(3, i => k.hoop(0, -0.09, -0.08 + i * 0.05, 0.036, COAL, METAL, 1)); k.rod(0, -0.09, 0.052, 0.026, 0.01, [1, 0.55, 0.16], 0.7); }, swarm: k => { k.pill(0, -0.095, -0.04, 0.08, 0.075, 0.15, GUNMETAL, METAL); k.row(3, i => k.box(0, -0.075 - i * 0.02, -0.04, 0.083, 0.006, 0.13, COAL, GRIPPY)); k.box(-0.0415, -0.075, 0.015, 0.002, 0.012, 0.02, [1, 0.16, 0.08], 0.9); },
  lance: k => { k.box(0, -0.08, -0.03, 0.05, 0.06, 0.1, GUNMETAL, METAL); k.row(4, i => k.box(-0.026, -0.062 - i * 0.011, -0.03, 0.002, 0.005, 0.07, [1, 0.35, 0.25], 0.8)); }, grav: k => { k.pin(0, -0.088, -0.04, 0.042, 0.05, GUNMETAL, METAL); k.both(s => { k.pin(s * 0.027, -0.088, -0.04, 0.034, 0.004, BRASS, METAL); k.pin(s * 0.03, -0.088, -0.04, 0.01, 0.004, STEEL, METAL, 'hex'); }); }
};
const boltKnob = (lift, pull) => { const a = -0.55 + lift * 1.25, bz = 0.095 + pull * 0.09; return { bz, tip: [0.075 * Math.cos(a) + 0.004, 0.014 + 0.075 * Math.sin(a), bz + 0.018] }; };
const GUNS = {
  bolt(k, o) {                                           // a slim chassis rifle: skeleton stock, one long rail, slotted handguard
    const A = W.stock.map((v, i) => lerp(v, [0.2, 0.21, 0.23][i], 0.55)), B = shadeOf(A, 0.7), w = o.pull; k.grip(0.132, -0.085); k.trigger(0.07, -0.036);
    k.pill(0, 0.006, -0.02, 0.043, 0.056, 0.26, B, METAL); k.pill(0, -0.026, 0.045, 0.037, 0.03, 0.19, A, METAL); k.pill(0, -0.034, -0.04, 0.041, 0.034, 0.105, A, METAL); k.pill(0, 0.002, 0.13, 0.036, 0.046, 0.05, A, METAL); k.rail(-0.47, 0.1, 0.038);
    k.pill(0, 0.012, -0.315, 0.042, 0.04, 0.35, A, METAL); k.pill(0, -0.01, -0.29, 0.032, 0.026, 0.3, B, METAL); k.both(s => { k.row(4, i => k.oval(s * 0.0208, 0.011, -0.185 - i * 0.068, 0.0045, 0.016, 0.052, VOID)); k.row(3, i => k.oval(s * 0.016, -0.0125, -0.2 - i * 0.075, 0.004, 0.009, 0.045, VOID)); k.box(s * 0.0225, 0.012, -0.47, 0.006, 0.02, 0.032, COAL, METAL); });
    k.box(0.0215, 0.016, -0.03, 0.003, 0.02, 0.085, VOID); k.rod(0.006, 0.016, -0.03 + w * 0.09, 0.0125, 0.1, STEEL, METAL);
    // The stock: two struts, a cheek rest on posts and a tall butt that slides out
    k.link([0, -0.008, 0.14], [0, -0.008, 0.35], 0.0105, COAL, METAL); k.link([0, -0.022, 0.145], [0, -0.086, 0.335], 0.0085, A, METAL); k.link([0, -0.01, 0.262], [0, -0.058, 0.262], 0.006, COAL, METAL); k.pill(0, -0.036, 0.352, 0.03, 0.128, 0.034, A, METAL); k.pill(0, -0.036, 0.377, 0.036, 0.138, 0.018, RUBBER, GRIPPY);
    k.pill(0, 0.0355, 0.285, 0.033, 0.018, 0.105, A, GRIPPY); for (const z of [0.255, 0.315]) k.post(0, 0.015, z, 0.0055, 0.04, STEEL, METAL); k.pin(0, -0.008, 0.315, 0.0105, 0.032, GUNMETAL, METAL); k.pin(0, -0.004, 0.137, 0.011, 0.04, STEEL, METAL);
    // A thin fluted barrel and a big square brake
    k.barrel(-0.47, 0.4, 0.0118, '', 0.014); k.rod(0, 0.014, -0.5, 0.0155, 0.04, GUNMETAL, METAL); k.row(6, i => { const a = i / 6 * TAU; k.rod(Math.cos(a) * 0.0102, 0.014 + Math.sin(a) * 0.0102, -0.68, 0.0026, 0.27, VOID); });
    k.pill(0, 0.014, -0.905, 0.036, 0.03, 0.085, COAL, METAL); k.row(3, i => k.box(0, 0.014, -0.882 - i * 0.022, 0.038, 0.017, 0.011, VOID)); k.rod(0, 0.014, -0.947, 0.0095, 0.004, VOID); k.pins(0.044, [-0.026, 0.1], [-0.026, 0.0], [0.0, -0.13]);
    const { tip, bz } = boltKnob(o.lift, w); k.rod(0, 0.014, bz + 0.01, 0.0135, 0.06, STEEL, METAL); k.rod(0, 0.014, bz + 0.045, 0.0095, 0.02, [0.8, 0.12, 0.08], METAL); k.link([0.008, 0.014, bz], tip, 0.0055, STEEL, METAL); k.ball(...tip, 0.0125, COAL, METAL, 0.0125, 0.016);
    k.scope(); k.hoop(0, 0.085, 0.108, 0.0285, GUNMETAL, METAL, 1.4);
  },
  marksman(k, o) {
    const C = [0.36, 0.4, 0.3], D = shadeOf(C, 0.75); k.polyStock(C); k.grip(); k.trigger(0.075, -0.04); k.pill(0, 0.012, -0.02, 0.046, 0.046, 0.32, C, METAL); k.pill(0, -0.022, 0.03, 0.041, 0.038, 0.19, D, METAL); k.pill(0, -0.036, -0.05, 0.044, 0.034, 0.09, D, METAL); k.rail(-0.47, 0.14, 0.036);
    k.pill(0, 0.01, -0.325, 0.046, 0.052, 0.3, C, METAL); k.slots(-0.2, -0.46, 0.0465, 0.018); k.slots(-0.2, -0.46, 0.0455, -0.003, 0.008); k.both(s => { k.link([s * 0.0245, 0.004, 0.066], [s * 0.0245, 0.009, 0.036], 0.0038, COAL, METAL); k.pin(s * 0.024, 0.004, 0.066, 0.0065, 0.005, STEEL, METAL); });
    k.box(0.0235, 0.014, -0.03, 0.002, 0.02, 0.07, VOID); k.box(-0.028, 0.03, 0.1 + o.charge * 0.07, 0.026, 0.01, 0.02, COAL, METAL); k.box(0.0225, 0.014, -0.03 + Math.max(o.charge, o.kick) * 0.05, 0.003, 0.018, 0.066, STEEL, METAL); k.oval(0.026, 0.018, 0.012, 0.012, 0.016, 0.022, D, METAL); k.barrel(-0.45, 0.32, 0.0125, 'brake'); k.rod(0, 0.012, -0.5, 0.019, 0.04, GUNMETAL, METAL); k.pins(0.047, [-0.02, 0.1], [-0.02, -0.0], [0, 0.125]);
    k.hold(-0.3, -0.02); k.laser(-0.036, 0.012, -0.4); k.both(s => k.link([s * 0.012, -0.022, -0.45], [s * 0.017, -0.027, -0.34], 0.005, COAL, METAL)); k.scope(0, 0.085, [0.95, 0.5, 0.2], 0.029); k.torch(0.036, 0.012, -0.4, 0.0105);
  },
  rail(k, o) {
    const C = [0.2, 0.25, 0.36], X = [0.45, 0.8, 1], hot = 0.7 + 0.3 * Math.sin(clock * 5); k.polyStock(C); k.grip(); k.trigger(0.075, -0.04); k.box(0, 0, -0.03, 0.056, 0.075, 0.34, C, METAL); k.box(0, 0.03, -0.02, 0.04, 0.03, 0.3, shadeOf(C, 1.5), METAL); k.wedge(0, 0.005, -0.23, 0.05, 0.062, 0.08, C, METAL, 0, Math.PI);
    k.both(s => { k.box(s * 0.0175, 0.012, -0.56, 0.011, 0.03, 0.72, GUNMETAL, METAL); k.box(s * 0.0165, 0.012, -0.56, 0.002, 0.012, 0.72, X, hot); k.row(3, i => k.box(s * 0.029, 0.005, -0.12 + i * 0.06, 0.003, 0.045, 0.03, X, 0.5 + 0.5 * Math.max(0, Math.sin(clock * 6 - i)))); k.hose([[s * 0.026, -0.03, 0.08], [s * 0.04, -0.045, -0.05], [s * 0.028, -0.02, -0.22]], 0.006); });
    k.row(7, i => { const z = -0.3 - i * 0.095; k.box(0, 0.012, z, 0.052, 0.046, 0.026, COAL, METAL); k.box(0, 0.012, z, 0.028, 0.048, 0.016, COPPER, METAL); k.both(s => k.pin(s * 0.027, 0.012, z, 0.0055, 0.004, STEEL, METAL, 'hex')); }); k.box(0, 0.012, -0.915, 0.06, 0.054, 0.025, COAL, METAL); k.rail(-0.18, 0.13, 0.046); k.dial(-0.03, -0.012, 0.09, 0.014, clock % TAU); k.box(-0.042, 0.024, -0.02 + o.charge * 0.08, 0.032, 0.014, 0.018, STEEL, METAL); k.box(-0.0285, 0.024, 0.02, 0.003, 0.01, 0.12, o.charge > 0.1 ? [1, 0.55, 0.2] : VOID, o.charge > 0.1 ? 0.9 : 0); k.scope(-0.01, 0.092, [0.2, 0.8, 1]);
  },
  enfield(k, o) {                                        // wood right up to its blunt nose, brass-buttoned, with a stubby scope over the bolt
    const C = [0.3, 0.15, 0.07], D = shadeOf(C, 0.62), w = o.pull, Y = 0.08; k.woodStock(C); k.trigger(0.07, -0.036, GUNMETAL); k.pill(0, -0.034, 0.04, 0.03, 0.012, 0.15, GUNMETAL, METAL);
    k.pill(0, 0.01, 0.0, 0.044, 0.042, 0.23, GUNMETAL, METAL); k.oval(0, 0.012, 0.105, 0.04, 0.044, 0.05, GUNMETAL, METAL); k.box(0.0205, 0.018, -0.02, 0.006, 0.02, 0.09, VOID); k.pill(-0.0225, 0.004, 0.02, 0.006, 0.03, 0.1, GUNMETAL, METAL);
    k.oval(0, -0.02, -0.13, 0.05, 0.05, 0.36, C, WOOD); k.oval(0, -0.008, -0.38, 0.045, 0.05, 0.42, C, WOOD); k.oval(0, 0.018, -0.35, 0.038, 0.032, 0.47, C, WOOD); k.both(s => k.oval(s * 0.0235, -0.015, -0.24, 0.004, 0.012, 0.17, D, WOOD));
    k.oval(0, 0.002, -0.33, 0.0485, 0.064, 0.02, GUNMETAL, METAL); k.put('torus', trs(0, -0.041, -0.33, 0, 0, Q90, 0.0105, 0.012, 0.0105), STEEL, METAL); k.pin(0, -0.026, -0.33, 0.005, 0.034, BRASS, METAL); k.pill(0, 0.002, -0.595, 0.044, 0.054, 0.05, GUNMETAL, METAL); k.pill(0, 0.002, -0.627, 0.036, 0.042, 0.02, GUNMETAL, METAL); k.pin(0, -0.018, -0.598, 0.0055, 0.048, BRASS, METAL);
    k.barrel(-0.62, 0.075, 0.0098, '', 0.012); k.box(0, 0.036, -0.618, 0.004, 0.018, 0.009, COAL, METAL); k.both(s => k.box(s * 0.0125, 0.036, -0.618, 0.003, 0.028, 0.022, GUNMETAL, METAL, 0, 0, -s * 0.12));
    k.rod(0.004, 0.018, -0.015 + w * 0.09, 0.0115, 0.095, STEEL, METAL); const { tip, bz } = boltKnob(o.lift, w); k.rod(0, 0.014, bz + 0.006, 0.0128, 0.06, STEEL, METAL); k.rod(0, 0.014, bz + 0.042, 0.0088, 0.022, GUNMETAL, METAL); k.link([0.008, 0.014, bz], tip, 0.0052, STEEL, METAL); k.ball(...tip, 0.0118, STEEL, METAL);
    // The scope: a plain tube, half the length of the others, on two rings that stand on a side plate
    k.rod(0, Y, -0.03, 0.0148, 0.2, COAL, METAL); k.rod(0, Y, -0.135, 0.0195, 0.05, COAL, METAL, 'tube'); k.rod(0, Y, -0.134, 0.0165, 0.036, [0.35, 0.55, 0.9], LENS); k.rod(0, Y, 0.078, 0.0205, 0.045, COAL, METAL, 'tube'); k.rod(0, Y, 0.078, 0.017, 0.034, [0.18, 0.28, 0.45], LENS); k.hoop(0, Y, 0.1, 0.0172, RUBBER, GRIPPY, 1.1); k.post(0, Y + 0.018, -0.03, 0.0095, 0.016, BRASS, METAL); k.pin(0.019, Y, -0.03, 0.009, 0.014, COAL, METAL); k.box(0, Y, -0.03, 0.031, 0.026, 0.028, COAL, METAL);
    for (const z of [-0.085, 0.035]) { k.rod(0, Y, z, 0.0185, 0.016, GUNMETAL, METAL); k.link([-0.012, Y - 0.012, z], [-0.021, 0.018, z], 0.0075, GUNMETAL, METAL); k.pin(-0.0265, 0.02, z, 0.007, 0.008, STEEL, METAL, 'hex'); } k.pill(-0.0245, 0.014, -0.025, 0.007, 0.026, 0.15, GUNMETAL, METAL);
  },
  tactical(k, o) {                                       // all black: ribbed fore-end, a full-length tube under the barrel and a rail for the sight
    const C = [0.1, 0.105, 0.12], D = shadeOf(C, 0.68), b = Math.max(o.kick, o.pump) * 0.06; k.polyStock(D); k.grip(0.13, -0.085); k.trigger(0.072, -0.038, C); k.pill(0, 0.004, -0.01, 0.046, 0.062, 0.27, C, METAL); k.pill(0, -0.03, 0.045, 0.04, 0.022, 0.16, D, METAL); k.oval(0, 0.01, 0.118, 0.04, 0.046, 0.05, C, METAL); k.rail(-0.13, 0.1, 0.036);
    k.box(0.0232, 0.01, -0.035, 0.002, 0.024, 0.09, VOID); k.box(0.0236, 0.01, -0.035 + b, 0.0025, 0.022, 0.084, STEEL, METAL); k.link([0.024, 0.01, -0.062 + b], [0.043, 0.012, -0.066 + b], 0.0052, STEEL, METAL); k.ball(0.044, 0.012, -0.066 + b, 0.0072, STEEL, METAL); k.box(0, -0.0285, -0.075, 0.028, 0.004, 0.09, VOID); k.oval(0.0235, -0.014, 0.0, 0.004, 0.011, 0.024, STEEL, METAL);
    k.pill(0, -0.006, -0.255, 0.056, 0.064, 0.22, D, GRIPPY); k.row(9, i => k.both(s => k.pill(s * 0.0275, -0.008, -0.17 - i * 0.021, 0.005, 0.046, 0.009, shadeOf(C, 0.45), GRIPPY))); k.box(0, -0.0385, -0.255, 0.03, 0.004, 0.18, VOID);
    k.barrel(-0.36, 0.28, 0.0148, '', 0.014); k.rod(0, -0.02, -0.44, 0.0152, 0.2, C, METAL); k.rod(0, -0.02, -0.55, 0.0172, 0.028, STEEL, METAL); k.pill(0, -0.003, -0.5, 0.034, 0.058, 0.02, C, METAL); k.rod(0, 0.014, -0.625, 0.0205, 0.045, COAL, METAL, 'tube'); k.row(5, i => { const a = i / 5 * TAU + 0.3; k.box(Math.cos(a) * 0.0195, 0.014 + Math.sin(a) * 0.0195, -0.625, 0.005, 0.005, 0.024, VOID, 0, 0, 0, a); });
    k.box(0, 0.036, -0.6, 0.004, 0.02, 0.01, COAL, METAL); k.both(s => k.box(s * 0.009, 0.038, -0.6, 0.0028, 0.024, 0.014, COAL, METAL)); k.ball(0, 0.0465, -0.595, 0.0024, [1, 0.55, 0.15], 0.9); k.torch(0.032, -0.02, -0.46, 0.0105); k.shells(-0.032, 0, -0.02, 6); k.pins(0.047, [-0.022, 0.09], [-0.02, 0.03]);
  },
  pump(k, o) {
    const C = [0.42, 0.25, 0.14], z = -0.36 + o.pump * 0.11; k.woodStock(C); k.trigger(0.07, -0.035); k.pill(0, 0.001, -0.02, 0.046, 0.068, 0.26, GUNMETAL, METAL); k.oval(0, 0.014, 0.09, 0.04, 0.042, 0.09, GUNMETAL, METAL); k.rail(-0.13, 0.09, 0.036); k.box(0.0235, 0.006, -0.03, 0.002, 0.026, 0.09, VOID); k.box(0.0238, 0.006, -0.03 + o.pump * 0.08, 0.002, 0.024, 0.086 * (1 - o.pump * 0.7), STEEL, METAL); k.box(0, -0.034, -0.04, 0.03, 0.004, 0.09, VOID);
    k.barrel(-0.14, 0.56, 0.0175); k.rod(0, -0.026, -0.39, 0.0155, 0.45, GUNMETAL, METAL); k.rod(0, -0.026, -0.622, 0.0175, 0.022, STEEL, METAL); k.rod(0, 0.018, -0.29, 0.0235, 0.28, COAL, METAL); k.row(6, i => k.row(3, j => { const a = 0.5 + j * 1.07; k.oval(Math.cos(a) * 0.0225, 0.018 + Math.sin(a) * 0.0225, -0.18 - i * 0.043, 0.007, 0.005, 0.028, VOID, 0, 0, 0, a - Q90); }));          // heat shield
    k.oval(0, -0.026, z, 0.058, 0.052, 0.17, C, WOOD); k.row(8, i => k.oval(0, -0.026, z - 0.059 + i * 0.017, 0.0605, 0.0545, 0.0075, shadeOf(C, 0.62), WOOD)); k.both(s => k.box(s * 0.017, -0.014, z + 0.12, 0.004, 0.012, 0.12, STEEL, METAL)); k.hoop(0, -0.006, -0.6, 0.024, COAL, METAL, 0.8); k.torch(0.034, -0.02, -0.56, 0.0105);
    k.rod(0, 0.012, -0.715, 0.0235, 0.035, COAL, METAL, 'tube'); k.row(6, i => { const a = i / 6 * TAU; k.put('cone', trs(Math.cos(a) * 0.021, 0.012 + Math.sin(a) * 0.021, -0.738, 0, -Q90, 0, 0.004, 0.014, 0.004), COAL, METAL); });          // for doors
    k.shells(-0.033, 0, -0.03, 6); k.pins(0.047, [-0.018, 0.085], [-0.018, 0.02]); k.pill(0, 0.036, -0.68, 0.01, 0.018, 0.026, COAL, METAL);
  },
  double(k, o) {                                         // sawn off at both ends: two fat short barrels on a slab of steel
    const C = [0.4, 0.2, 0.09], S0 = [0.46, 0.46, 0.47], D = shadeOf(S0, 0.7), X = 0.0225; k.trigger(0.07, -0.04, S0); k.link([0, -0.04, 0.09], [0, -0.053, 0.084], 0.003, STEEL, METAL);
    const P = trs(0, -0.066, 0.145, 0, -0.62); k.ware('palm', C, WOOD, P, 1.35); k.put('oval', mul(P, trs(0, -0.072, 0.002, 0, 0, 0, 0.038, 0.014, 0.052)), S0, METAL); k.oval(0, -0.014, 0.105, 0.043, 0.055, 0.09, C, WOOD, 0.5); k.pin(0, -0.055, 0.133, 0.0055, 0.0385, BRASS, METAL);          // what's left of the stock
    k.pill(0, 0.0, 0.025, 0.074, 0.062, 0.14, S0, METAL); k.pill(0, -0.03, 0.02, 0.056, 0.034, 0.13, D, METAL); k.oval(0, 0.014, 0.09, 0.058, 0.042, 0.06, S0, METAL, 0.25);
    k.both(s => { k.pill(s * 0.0375, 0.0, 0.03, 0.006, 0.036, 0.09, D, METAL); k.pin(s * 0.041, -0.022, -0.05, 0.012, 0.007, STEEL, METAL); k.pin(s * 0.0445, -0.022, -0.05, 0.0055, 0.003, VOID, 0, 'hex'); k.row(2, i => k.pin(s * 0.0408, 0.0, 0.006 + i * 0.048, 0.0055, 0.004, STEEL, METAL, 'hex')); k.ball(s * X, 0.014, -0.035, 0.0225, S0, METAL, 0.0225, 0.024); });
    const h = k.sub(mul(trs(0, -0.022, -0.05, 0, -0.72 * o.open), trs(0, 0.022, 0.05)));
    h.both(s => { h.rod(s * X, 0.014, -0.0445, 0.0185, 0.004, VOID); h.rod(s * X, 0.014, -0.23, 0.0215, 0.37, GUNMETAL, METAL); h.rod(s * X, 0.014, -0.085, 0.0245, 0.08, GUNMETAL, METAL); h.rod(s * X, 0.014, -0.414, 0.0248, 0.045, S0, METAL, 'tube'); h.rod(s * X, 0.014, -0.413, 0.0178, 0.04, VOID); });
    h.pill(0, 0.032, -0.23, 0.017, 0.012, 0.36, D, METAL); h.oval(0, 0.013, -0.35, 0.1, 0.054, 0.02, S0, METAL); h.oval(0, 0.013, -0.125, 0.1, 0.056, 0.014, S0, METAL); h.box(0, -0.004, -0.23, 0.014, 0.024, 0.36, GUNMETAL, METAL);          // rib and bands
    h.pill(0, -0.0145, -0.237, 0.082, 0.05, 0.2, C, WOOD); h.wedge(0, -0.0135, -0.348, 0.07, 0.044, 0.05, C, WOOD, 0, Math.PI); h.row(6, i => h.box(0, -0.0145, -0.17 - i * 0.026, 0.0845, 0.03, 0.007, shadeOf(C, 0.55), WOOD));
    k.put('oval', mul(trs(0, 0.037, 0.075, -0.6 * clamp(o.open * 4, 0, 1)), trs(0, 0, 0.02, 0, 0.1, 0, 0.015, 0.009, 0.06)), STEEL, METAL); h.box(0, 0.042, -0.41, 0.006, 0.012, 0.014, COAL, METAL); h.ball(0, 0.0475, -0.41, 0.0042, [1, 0.35, 0.15], 0.9); k.both(s => k.box(s * 0.009, 0.038, 0.0, 0.008, 0.016, 0.012, COAL, METAL));
  },
  sweeper(k, o) {                                        // one long slab from butt to barrel, with a rail along the top
    const C = [0.23, 0.25, 0.27], D = shadeOf(C, 0.62); k.grip(0.13, -0.088, COAL); k.trigger(0.072, -0.044, C);
    k.pill(0, 0.012, 0.05, 0.054, 0.062, 0.64, C, METAL); k.pill(0, -0.024, 0.035, 0.05, 0.034, 0.3, D, METAL); k.pill(0, -0.038, -0.075, 0.053, 0.036, 0.1, D, METAL);
    k.pill(0, -0.03, 0.312, 0.05, 0.06, 0.12, C, METAL); k.wedge(0, -0.0275, 0.225, 0.049, 0.055, 0.09, C, METAL, 0, Math.PI); k.pill(0, -0.012, 0.377, 0.055, 0.108, 0.02, RUBBER, GRIPPY); k.both(s => { k.box(s * 0.0272, 0.012, 0.28, 0.002, 0.03, 0.14, D, METAL); k.row(3, i => k.box(s * 0.0274, 0.003 + i * 0.01, 0.28, 0.0025, 0.003, 0.13, VOID)); });
    // The fore-end, and a stub of barrel in a fat shroud
    k.pill(0, -0.016, -0.24, 0.058, 0.05, 0.2, COAL, GRIPPY); k.row(6, i => k.box(0, -0.018, -0.165 - i * 0.028, 0.061, 0.036, 0.008, RUBBER, GRIPPY)); k.barrel(-0.26, 0.28, 0.018, '', 0.014); k.rod(0, 0.014, -0.335, 0.028, 0.15, GUNMETAL, METAL); k.row(3, i => k.hoop(0, 0.014, -0.35 - i * 0.022, 0.0275, COAL, METAL, 0.7)); k.rod(0, 0.014, -0.515, 0.025, 0.07, COAL, METAL); k.both(s => k.row(2, i => k.oval(s * 0.0235, 0.014, -0.5 - i * 0.026, 0.006, 0.014, 0.017, VOID))); k.rod(0, 0.014, -0.5515, 0.0185, 0.004, VOID);
    k.rail(-0.13, 0.13, 0.042);
    k.box(0.0272, 0.016, -0.04, 0.002, 0.03, 0.095, VOID); k.box(0.0276, 0.016, -0.04 + Math.max(o.charge, o.kick) * 0.05, 0.0025, 0.026, 0.09, STEEL, METAL); k.box(-0.0272, 0.026, -0.06, 0.002, 0.009, 0.14, VOID); k.box(-0.038, 0.026, -0.1 + o.charge * 0.07, 0.024, 0.013, 0.017, STEEL, METAL); k.box(-0.0265, -0.022, 0.09, 0.003, 0.008, 0.026, [0.95, 0.5, 0.1], 0.1); k.pins(0.053, [-0.024, 0.15], [-0.024, 0.035], [-0.024, -0.02], [0.02, 0.16]);
  },
  smg(k, o) {                                            // short, square and all rails, with a collapsing wire stock
    const C = [0.17, 0.185, 0.215], D = shadeOf(C, 0.72); k.grip(0.13, -0.082); k.trigger(0.07, -0.038); k.pill(0, 0.013, -0.015, 0.041, 0.046, 0.27, C, METAL); k.pill(0, -0.02, 0.055, 0.037, 0.036, 0.17, D, METAL); k.wedge(0, -0.047, -0.048, 0.037, 0.062, 0.058, C, METAL, 0, Math.PI); k.pill(0, -0.044, -0.045, 0.035, 0.066, 0.05, C, METAL); k.rail(-0.315, 0.115, 0.038);
    k.pill(0, 0.01, -0.232, 0.044, 0.048, 0.17, D, METAL); k.both(s => { k.row(3, i => k.oval(s * 0.0218, 0.014, -0.178 - i * 0.046, 0.004, 0.011, 0.034, VOID)); k.row(4, i => k.box(s * 0.0215, -0.005, -0.18 - i * 0.034, 0.004, 0.009, 0.016, COAL, METAL)); }); k.rail(-0.315, -0.16, -0.017); k.hold(-0.255, -0.022, COAL, 0.07);
    k.barrel(-0.315, 0.05, 0.0105, 'flash'); k.rod(0, 0.012, -0.325, 0.0165, 0.02, GUNMETAL, METAL);
    k.both(s => { k.link([s * 0.0215, 0.008, 0.09], [s * 0.0215, 0.008, 0.315], 0.0048, STEEL, METAL); k.pin(s * 0.0205, -0.012, 0.09, 0.0075, 0.005, STEEL, METAL); k.link([s * 0.0218, -0.012, 0.09], [s * 0.0218, -0.007, 0.066], 0.0032, COAL, METAL); }); k.pill(0, 0.006, 0.12, 0.05, 0.034, 0.024, COAL, METAL); k.pill(0, -0.018, 0.322, 0.05, 0.088, 0.02, C, METAL, -0.12); k.pill(0, -0.018, 0.334, 0.046, 0.084, 0.012, RUBBER, GRIPPY, -0.12); k.pill(0, 0.012, 0.297, 0.047, 0.018, 0.045, COAL, GRIPPY);
    k.box(0.0205, 0.018, -0.03, 0.003, 0.02, 0.062, VOID); k.box(0.021, 0.018, -0.03 + Math.max(o.charge, o.kick) * 0.045, 0.003, 0.017, 0.058, STEEL, METAL); k.box(0, 0.029, 0.128 + o.charge * 0.07, 0.046, 0.009, 0.018, COAL, METAL); k.box(0, 0.029, 0.1 + o.charge * 0.07, 0.013, 0.007, 0.06, STEEL, METAL); k.torch(-0.034, 0.012, -0.27, 0.0098);
    k.pins(0.039, [-0.022, 0.125], [-0.022, 0.03]);
  },
  rifle(k, o) {                                          // a tall flat-sided upper under one long rail, on a stock shaped like a boot
    const T = [0.6, 0.49, 0.33], C = [0.5, 0.41, 0.28], b = Math.max(o.charge, o.kick) * 0.055; k.grip(0.13, -0.088, COAL); k.trigger(0.075, -0.045, C);
    k.pill(0, 0.013, -0.1, 0.045, 0.058, 0.47, T, METAL); k.pill(0, -0.026, 0.04, 0.04, 0.038, 0.19, C, METAL); k.pill(0, -0.042, -0.05, 0.043, 0.046, 0.085, C, METAL); k.rail(-0.335, 0.13, 0.043); k.pill(0, -0.018, -0.235, 0.036, 0.024, 0.19, C, METAL);
    k.both(s => { k.box(s * 0.0225, -0.008, -0.12, 0.003, 0.004, 0.4, shadeOf(T, 0.55), METAL); k.row(3, i => k.oval(s * 0.0222, 0.022, -0.165 - i * 0.03, 0.004, 0.01, 0.02, VOID)); k.box(s * 0.024, 0.01, -0.29, 0.007, 0.018, 0.075, COAL, METAL); k.row(4, i => k.box(s * 0.0285, 0.01, -0.262 - i * 0.018, 0.005, 0.018, 0.009, COAL, METAL)); k.pin(s * 0.0225, -0.018, 0.1, 0.0065, 0.005, STEEL, METAL); k.link([s * 0.0232, -0.018, 0.1], [s * 0.0232, -0.013, 0.075], 0.0036, COAL, METAL); });
    k.rail(-0.325, -0.17, -0.032); k.hold(-0.27, -0.036, COAL, 0.066);
    // The boot
    k.pill(0, 0.001, 0.225, 0.038, 0.058, 0.17, C, GRIPPY); k.pill(0, 0.004, 0.142, 0.043, 0.052, 0.024, COAL, METAL); k.pill(0, 0.0315, 0.262, 0.039, 0.024, 0.13, T, GRIPPY); k.pill(0, -0.036, 0.332, 0.039, 0.12, 0.082, C, GRIPPY); k.wedge(0, -0.034, 0.27, 0.037, 0.062, 0.085, C, GRIPPY, 0, Math.PI); k.pill(0, -0.036, 0.378, 0.041, 0.128, 0.018, RUBBER, GRIPPY); k.both(s => { k.oval(s * 0.0192, -0.036, 0.335, 0.003, 0.055, 0.035, shadeOf(C, 0.6), GRIPPY); k.pin(s * 0.0195, 0.032, 0.232, 0.0065, 0.003, STEEL, METAL); });
    // Bolt, with its handle on your side riding back and forth
    k.box(0.0222, 0.017, -0.03, 0.003, 0.022, 0.068, VOID); k.box(0.0228, 0.017, -0.03 + b, 0.003, 0.02, 0.064, STEEL, METAL); k.box(-0.0222, 0.028, -0.09, 0.003, 0.008, 0.13, VOID); k.link([-0.021, 0.028, -0.13 + b], [-0.042, 0.03, -0.13 + b], 0.0058, STEEL, METAL); k.ball(-0.044, 0.03, -0.13 + b, 0.0082, COAL, METAL);
    k.barrel(-0.33, 0.2, 0.0112, 'flash'); k.pill(0, 0.021, -0.385, 0.026, 0.05, 0.036, COAL, METAL); k.rod(0, 0.034, -0.41, 0.0075, 0.03, STEEL, METAL); k.torch(-0.041, 0.01, -0.3, 0.011);
    k.pins(0.042, [-0.024, 0.115], [-0.024, 0.0], [0.004, -0.135]);
  },
  // Carried low, one hand over the top handle and the other on a spade grip at the very back
  minigun(k, o) {                                        // pale armour over a big motor, and coils that heat up as it fires
    const C = [0.62, 0.72, 0.8], D = [0.24, 0.27, 0.32], X = [lerp(0.35, 1, o.kick), lerp(0.8, 0.45, o.kick), lerp(1, 0.15, o.kick)], Y = 0.012;
    k.both(s => { k.link([0, Y + s * 0.03, 0.18], [0, Y + s * 0.062, 0.235], 0.0085, COAL, METAL); k.link([0, Y + s * 0.062, 0.235], [0, Y + s * 0.062, 0.285], 0.0085, COAL, METAL); k.ball(0, Y + s * 0.062, 0.29, 0.0115, GUNMETAL, METAL); }); k.post(0, Y, 0.29, 0.0155, 0.112, RUBBER, GRIPPY); k.row(5, i => k.put('torus', trs(0, Y - 0.036 + i * 0.018, 0.29, 0, 0, 0, 0.0155, 0.012, 0.0155), COAL, GRIPPY)); k.link([0, Y + 0.036, 0.262], [0, Y + 0.012, 0.268], 0.0045, [0.75, 0.1, 0.06], METAL);          // the spade grip, and its trigger
    k.rod(0, Y, 0.02, 0.05, 0.27, D, METAL); k.rod(0, Y, 0.17, 0.044, 0.04, COAL, METAL); k.row(3, i => k.hoop(0, Y, 0.158 + i * 0.013, 0.0435, GUNMETAL, METAL, 0.6)); k.rod(0, Y, 0.193, 0.024, 0.012, STEEL, METAL, 'hex'); k.pill(0, -0.034, 0.06, 0.05, 0.04, 0.2, D, METAL);
    k.pill(0, 0.045, 0.02, 0.066, 0.034, 0.22, C, METAL); k.wedge(0, 0.044, -0.115, 0.064, 0.032, 0.07, C, METAL, 0, Math.PI); k.both(s => { k.pill(s * 0.05, Y - 0.002, 0.02, 0.016, 0.06, 0.2, C, METAL); k.wedge(s * 0.05, Y - 0.002, -0.1, 0.015, 0.056, 0.06, C, METAL, 0, Math.PI); k.row(3, i => k.box(s * 0.0585, Y, 0.075 - i * 0.026, 0.002, 0.034, 0.01, VOID, 0, 0.35)); k.box(s * 0.0585, Y, -0.03, 0.002, 0.008, 0.06, X, 0.75); k.pin(s * 0.0585, Y + 0.02, 0.105, 0.0055, 0.003, STEEL, METAL, 'hex'); k.pin(s * 0.0585, Y - 0.022, 0.105, 0.0055, 0.003, STEEL, METAL, 'hex'); });
    k.row(6, i => { const a = i / 6 * TAU + (o.turn || 0), x = Math.cos(a) * 0.0295, y = Y + Math.sin(a) * 0.0295; k.rod(x, y, -0.4, 0.0108, 0.56, GUNMETAL, METAL); k.rod(x, y, -0.677, 0.013, 0.03, STEEL, METAL, 'tube'); k.rod(x, y, -0.677, 0.0078, 0.026, VOID); }); k.rod(0, Y, -0.4, 0.013, 0.5, COAL, METAL);
    for (const [z, l, q] of [[-0.135, 0.05, D], [-0.36, 0.022, COAL], [-0.6, 0.034, D]]) k.rod(0, Y, z, 0.0465, l, q, METAL); k.row(3, i => k.hoop(0, Y, -0.176 - i * 0.02, 0.0445, X, 0.85, 0.7)); k.hoop(0, Y, -0.36, 0.0455, C, METAL, 1.1); k.hoop(0, Y, -0.585, 0.046, C, METAL, 1.1); k.hoop(0, Y, -0.617, 0.0455, X, 0.7, 0.6);
    k.pill(0, -0.049, -0.19, 0.03, 0.02, 0.25, D, METAL); k.box(0, -0.028, -0.115, 0.026, 0.034, 0.03, D, METAL);
    k.link([0, 0.128, -0.005], [0, 0.128, -0.15], 0.0135, RUBBER, GRIPPY); k.row(6, i => k.hoop(0, 0.128, -0.025 - i * 0.021, 0.0132, COAL, GRIPPY, 1)); k.link([0, 0.128, 0.005], [0, 0.056, 0.05], 0.0095, COAL, METAL); k.link([0, 0.128, -0.158], [0, 0.05, -0.135], 0.0095, COAL, METAL); k.box(0, 0.062, 0.05, 0.03, 0.012, 0.045, GUNMETAL, METAL); k.rod(0, 0.04, -0.137, 0.022, 0.03, GUNMETAL, METAL);
    k.pill(-0.063, -0.03, 0.005, 0.022, 0.045, 0.075, D, METAL, 0, 0, -0.35); k.row(4, i => { k.rod(-0.07 + i * 0.003, -0.056 + i * 0.016, 0.0, 0.0058, 0.06, BRASS, METAL); k.rod(-0.07 + i * 0.003, -0.056 + i * 0.016, -0.036, 0.0042, 0.016, COPPER, METAL, 'capsule'); });          // the feed
  },
  garand(k, o) {
    const C = [0.4, 0.2, 0.095], b = Math.max(o.charge, o.kick) * 0.075; k.woodStock(C); k.trigger(0.07, -0.036, GUNMETAL); k.pill(0, -0.034, 0.055, 0.03, 0.012, 0.13, GUNMETAL, METAL);
    k.oval(0, -0.02, -0.12, 0.052, 0.056, 0.45, C, WOOD); k.oval(0, 0.012, -0.215, 0.046, 0.044, 0.2, C, WOOD); k.oval(0, 0.0, -0.435, 0.043, 0.05, 0.2, C, WOOD); k.oval(0, -0.004, -0.332, 0.0475, 0.062, 0.018, GUNMETAL, METAL); k.oval(0, 0.0, -0.538, 0.04, 0.05, 0.016, GUNMETAL, METAL); k.both(s => k.row(5, i => k.oval(s * 0.0252, -0.024, -0.17 - i * 0.026, 0.004, 0.02, 0.011, shadeOf(C, 0.6), WOOD, 0.35)));
    k.pill(0, 0.012, 0.0, 0.046, 0.038, 0.22, GUNMETAL, METAL); k.oval(0, 0.02, 0.085, 0.044, 0.044, 0.07, GUNMETAL, METAL); k.box(0.002, 0.0292, -0.025, 0.024, 0.008, 0.115, VOID); if (o.ammo !== 0) k.row(4, i => k.rod(-0.006 + i % 2 * 0.009, 0.0285 - i % 2 * 0.002, -0.03, 0.0046, 0.07, BRASS, METAL));
    k.rod(0.003, 0.0265, -0.005 + b, 0.0098, 0.085, STEEL, METAL); k.pill(0.026, 0.017, -0.045 + b, 0.009, 0.014, 0.12, STEEL, METAL); k.link([0.026, 0.012, -0.1 + b], [0.012, -0.018, -0.33 + b * 0.4], 0.0052, STEEL, METAL); k.link([0.026, 0.02, -0.005 + b], [0.042, 0.024, -0.002 + b], 0.0055, STEEL, METAL); k.ball(0.043, 0.0245, -0.002 + b, 0.0072, STEEL, METAL);          // the rod that works it, and its handle
    k.barrel(-0.53, 0.25, 0.0098, '', 0.012); k.rod(0, -0.012, -0.625, 0.0125, 0.16, GUNMETAL, METAL); k.rod(0, -0.012, -0.712, 0.0098, 0.018, STEEL, METAL, 'hex'); k.oval(0, 0.001, -0.585, 0.026, 0.044, 0.018, GUNMETAL, METAL); k.oval(0, 0.001, -0.69, 0.026, 0.044, 0.02, GUNMETAL, METAL); k.put('torus', trs(0, -0.034, -0.585, 0, 0, Q90, 0.0105, 0.012, 0.0105), STEEL, METAL);
    k.box(0, 0.038, -0.69, 0.004, 0.038, 0.01, COAL, METAL); k.both(s => { k.link([s * 0.009, 0.026, -0.69], [s * 0.0135, 0.052, -0.69], 0.0024, COAL, METAL); k.link([s * 0.0135, 0.052, -0.69], [s * 0.019, 0.06, -0.69], 0.0022, COAL, METAL); k.pin(s * 0.025, 0.031, 0.088, 0.0105, 0.012, COAL, METAL); k.pin(s * 0.0315, 0.031, 0.088, 0.006, 0.003, STEEL, METAL); });          // winged front sight, wheels at the back
    k.box(0, 0.04, 0.088, 0.02, 0.012, 0.014, COAL, METAL); k.put('torus', trs(0, 0.057, 0.088, 0, Q90, 0, 0.0098, 0.013, 0.0098), COAL, METAL); k.pins(0.047, [-0.012, 0.06], [-0.012, -0.08]);
  },
  sidearm(k, o) {
    const C = [0.2, 0.22, 0.27], z = 0.034 * Math.max(o.kick, o.slide); k.grip(0.13, -0.082, COAL, GRIPPY, 0.105); k.trigger(0.075, -0.03); k.pill(0, -0.017, 0.045, 0.03, 0.03, 0.21, COAL, GRIPPY); k.oval(0, -0.012, 0.15, 0.024, 0.022, 0.05, COAL, GRIPPY, -0.35); k.pill(0, 0.013, 0.04 + z, 0.0335, 0.041, 0.24, C, METAL);
    k.both(s => { k.row(6, i => k.box(s * 0.0165, 0.012, 0.142 - i * 0.0085 + z, 0.002, 0.026, 0.004, VOID, 0, 0.15)); k.row(4, i => k.box(s * 0.0165, 0.012, -0.05 + i * 0.0085 + z, 0.002, 0.026, 0.004, VOID, 0, 0.15)); k.oval(s * 0.0158, -0.012, 0.09, 0.004, 0.009, 0.032, STEEL, METAL); k.oval(s * 0.0165, 0.02, 0.0 + z, 0.003, 0.012, 0.036, VOID); }); k.box(0.012, 0.025, 0.055 + z, 0.013, 0.018, 0.04, STEEL, METAL);
    k.pill(0, -0.045, -0.015, 0.028, 0.026, 0.072, COAL, GRIPPY); k.rod(-0.0, -0.045, -0.053, 0.0092, 0.012, GUNMETAL, METAL); k.rod(0, -0.045, -0.0595, 0.0075, 0.002, [0.95, 0.97, 1], 0.7); k.rod(0, 0.013, -0.09, 0.0115, 0.036, STEEL, METAL, 'tube'); k.rod(0, 0.013, -0.088, 0.0085, 0.03, VOID); k.rod(0, -0.008, -0.066, 0.006, 0.012, STEEL, METAL); k.row(3, i => k.hoop(0, 0.013, -0.09 - i * 0.006, 0.0113, GUNMETAL, METAL, 0.4)); k.link([0, 0.008, 0.16], [0, 0.026, 0.168], 0.0045, STEEL, METAL); k.box(-0.0174, 0.004, 0.03 + z, 0.001, 0.005, 0.045, [0.55, 0.85, 1], 0.5);
  },
  revolver(k, o) {
    const C = [0.66, 0.68, 0.72], turn = (o.whirl || 0) + (6 - (o.ammo ?? 6)) / 6 * TAU, H = [0.35, 0.16, 0.08]; k.grip(0.135, -0.085, H, WOOD, 0.105); k.trigger(0.075, -0.035, C); k.pill(0, 0.034, 0.05, 0.024, 0.014, 0.15, C, METAL); k.pill(0, -0.031, 0.055, 0.026, 0.016, 0.14, C, METAL); k.pill(0, 0, 0.115, 0.031, 0.072, 0.038, C, METAL); k.oval(0, 0.004, 0.135, 0.027, 0.056, 0.035, C, METAL, -0.3); k.pill(0, 0, -0.005, 0.03, 0.072, 0.024, C, METAL);
    const y = k.sub(mul(trs(-0.014 * o.swing, -0.034, 0, 0, 0, 1.45 * o.swing), trs(0, 0.034, 0))); y.link([0, -0.03, 0.005], [0, 0, 0.012], 0.007, STEEL, METAL); y.put('cyl', trs(0, 0.001, 0.052, 0, Q90, 0, 0.0305, 0.08, 0.0305), shadeOf(C, 0.85), METAL); k.row(6, i => { const a = i / 6 * TAU + turn, b = a + 0.52; y.rod(Math.cos(a) * 0.019, 0.001 + Math.sin(a) * 0.019, 0.053, 0.0078, 0.086, i < (o.ammo ?? 6) ? BRASS : VOID, i < (o.ammo ?? 6) ? METAL : 0); y.ball(Math.cos(b) * 0.0315, 0.001 + Math.sin(b) * 0.0315, 0.035, 0.0065, shadeOf(C, 0.4), METAL, 0.0065, 0.025); });
    k.rod(0, 0.016, -0.13, 0.0165, 0.25, C, METAL); k.pill(0, 0.012, -0.13, 0.031, 0.034, 0.25, C, METAL); k.box(0, 0.034, -0.13, 0.009, 0.01, 0.245, C, METAL); k.slots(-0.04, -0.23, 0.0318, 0.016, 0.007, 4); k.pill(0, -0.03, -0.17, 0.026, 0.022, 0.07, COAL, GRIPPY); k.rod(0, -0.03, -0.207, 0.0075, 0.004, [0.3, 1, 0.4], 0.8); k.row(6, i => k.box(0, 0.034, -0.05 - i * 0.034, 0.011, 0.005, 0.016, VOID)); k.pill(0, -0.008, -0.1, 0.018, 0.024, 0.19, C, METAL); k.rod(0, -0.014, -0.08, 0.006, 0.17, STEEL, METAL); k.rod(0, 0.016, -0.258, 0.0135, 0.008, STEEL, METAL, 'tube'); k.rod(0, 0.016, -0.257, 0.0095, 0.008, VOID);
    k.box(0, 0.028, 0.136, 0.01, 0.034, 0.012, STEEL, METAL, -0.55 + o.work * 0.6); k.box(0, 0.045 - o.work * 0.012, 0.148 + o.work * 0.014, 0.014, 0.006, 0.018, STEEL, GRIPPY, -0.2 + o.work * 0.5); k.both(s => { k.row(3, i => k.put('torus', trs(s * 0.0143, 0.0, -0.005 + i * 0.001, 0, 0, Q90, 0.006 + i * 0.004, 0.004, 0.006 + i * 0.004), shadeOf(C, 0.6), METAL)); k.pin(s * 0.0175, -0.075, 0.13, 0.009, 0.003, BRASS, METAL); });
  },
  burst(k, o) {                                          // square and black all over, with slots in the top and a magazine far too long for it
    const C = [0.085, 0.088, 0.097], F = [0.06, 0.061, 0.066], z = 0.034 * Math.max(o.kick * 0.7, o.slide), slab = (x, y, q, w, h, l, c, e = METAL) => k.put('soft', trs(x, y, q, 0, 0, 0, w, h, l), c, e);
    k.grip(0.13, -0.082, F, GRIPPY, 0.105); k.trigger(0.072, -0.03, F); slab(0, -0.047, 0.03, 0.0125, 0.03, 0.007, F, GRIPPY); slab(0, -0.015, 0.045, 0.0295, 0.024, 0.2, F, GRIPPY); slab(0, -0.018, -0.045, 0.0275, 0.021, 0.07, F, GRIPPY); k.row(2, i => slab(0, -0.0285, -0.035 - i * 0.018, 0.0285, 0.003, 0.007, VOID, 0)); k.oval(0, -0.012, 0.15, 0.024, 0.02, 0.05, F, GRIPPY, -0.35);
    slab(0, 0.0125, 0.035 + z, 0.0325, 0.034, 0.236, C); slab(0, 0.0305, 0.035 + z, 0.0265, 0.006, 0.234, C); k.both(s => { k.row(7, i => slab(s * 0.0163, 0.012, 0.144 - i * 0.0075 + z, 0.0014, 0.027, 0.0036, VOID, 0)); k.pin(s * 0.0152, -0.012, 0.062, 0.003, 0.003, STEEL, METAL); k.box(s * 0.0155, -0.006, 0.088, 0.003, 0.005, 0.024, GUNMETAL, METAL); });
    slab(0.0082, 0.0245, 0.035 + z, 0.0175, 0.0165, 0.04, STEEL); k.row(4, i => slab(0, 0.0332, -0.036 - i * 0.011 + z, i < 2 ? 0.019 : 0.015, 0.0022, 0.0055, VOID, 0)); k.pin(-0.0172, 0.018, 0.128 + z, 0.0052, 0.004, STEEL, METAL); slab(-0.0186, 0.021, 0.128 + z, 0.0018, 0.008, 0.0032, [0.9, 0.9, 0.88]);
    k.rod(0, 0.013, -0.088, 0.0098, 0.026, STEEL, METAL, 'tube'); k.rod(0, 0.013, -0.086, 0.0074, 0.024, VOID); k.rod(0, -0.0035, -0.0835, 0.0052, 0.008, GUNMETAL, METAL);
  },
  heavy(k, o) {                                          // a long smooth slide on a sand-coloured frame, a threaded barrel and a torch
    const C = [0.13, 0.135, 0.15], F = [0.42, 0.34, 0.23], D = shadeOf(F, 0.7), z = 0.036 * Math.max(o.kick, o.slide); k.grip(0.131, -0.084, F, GRIPPY, 0.112); k.trigger(0.07, -0.031, F); k.pill(0, -0.018, 0.035, 0.0325, 0.032, 0.235, F, GRIPPY); k.oval(0, -0.012, 0.153, 0.027, 0.024, 0.055, F, GRIPPY, -0.35); k.row(4, i => k.box(0, -0.06 - i * 0.012, 0.107 + i * 0.004, 0.02, 0.004, 0.006, D, GRIPPY, -LEAN));
    k.pill(0, 0.0135, 0.03 + z, 0.036, 0.044, 0.268, C, METAL); k.oval(0, 0.031, 0.03 + z, 0.024, 0.014, 0.25, C, METAL); k.both(s => { k.row(7, i => k.box(s * 0.0178, 0.012, 0.148 - i * 0.008 + z, 0.002, 0.028, 0.004, VOID, 0, 0.3)); k.row(5, i => k.box(s * 0.0178, 0.012, -0.085 + i * 0.008 + z, 0.002, 0.028, 0.004, VOID, 0, 0.3)); k.oval(s * 0.0168, -0.013, 0.075, 0.004, 0.011, 0.04, D, GRIPPY); k.pin(s * 0.0172, -0.006, 0.112, 0.006, 0.004, COAL, METAL); });
    k.box(0.013, 0.026, 0.045 + z, 0.0135, 0.018, 0.046, STEEL, METAL); k.rod(0, 0.014, -0.125, 0.0112, 0.05, STEEL, METAL, 'tube'); k.rod(0, 0.014, -0.122, 0.0082, 0.05, VOID); k.row(5, i => k.hoop(0, 0.014, -0.13 - i * 0.0045, 0.0108, GUNMETAL, METAL, 0.45)); k.rod(0, -0.009, -0.103, 0.006, 0.012, STEEL, METAL);
    k.pill(0, -0.046, -0.035, 0.029, 0.026, 0.07, COAL, GRIPPY); k.rod(0, -0.047, -0.074, 0.0118, 0.02, COAL, METAL); k.rod(0, -0.047, -0.0848, 0.0096, 0.002, [0.95, 0.97, 1], 0.7); k.both(s => k.pin(s * 0.0155, -0.045, -0.008, 0.005, 0.006, GUNMETAL, METAL));
  },
  rocket(k, o) {
    const C = [0.26, 0.33, 0.22]; k.grip(0.13, -0.09); k.trigger(0.075, -0.05); k.rod(0, 0.022, -0.2, 0.05, 0.86, C, METAL); for (const [z, r] of [[-0.62, 0.061], [-0.4, 0.054], [-0.05, 0.054], [0.2, 0.054]]) { k.rod(0, 0.022, z, r, 0.035, COAL, METAL); k.hoop(0, 0.022, z - 0.018, r * 0.92, GUNMETAL, METAL, 0.6); }
    k.rod(0, 0.022, -0.64, 0.058, 0.05, C, METAL, 'tube'); k.rod(0, 0.022, 0.265, 0.062, 0.08, COAL, METAL, 'tube'); k.rod(0, 0.022, 0.262, 0.04, 0.07, VOID); if (o.ammo !== 0) { k.put('cone', trs(0, 0.022, -0.72, 0, -Q90, 0, 0.042, 0.13, 0.042), [0.8, 0.2, 0.15], GLOSS); k.rod(0, 0.022, -0.65, 0.0425, 0.03, [0.9, 0.85, 0.7], GLOSS); k.rod(0, 0.022, -0.787, 0.006, 0.016, BRASS, METAL); } else k.rod(0, 0.022, -0.66, 0.043, 0.012, VOID);
    k.box(0, -0.034, 0.05, 0.035, 0.04, 0.22, COAL, METAL); k.box(0, -0.06, -0.28, 0.03, 0.09, 0.04, COAL, GRIPPY, -0.1); 
    // Its scope, on a bracket at the side: a tube you can see right through
    k.pill(-0.062, 0.05, -0.06, 0.03, 0.022, 0.07, COAL, METAL); k.rod(-0.099, 0.072, -0.045, 0.037, 0.05, C, METAL, 'tube'); k.rod(-0.099, 0.072, -0.012, 0.0385, 0.018, RUBBER, GRIPPY, 'tube'); k.rod(-0.099, 0.072, -0.076, 0.0385, 0.016, COAL, METAL, 'tube'); k.post(-0.099, 0.113, -0.045, 0.0085, 0.012, COAL, METAL); k.pin(-0.14, 0.072, -0.045, 0.0085, 0.012, COAL, METAL); k.row(2, i => k.box(-0.066, 0.05, -0.035 - i * 0.05, 0.034, 0.028, 0.01, GUNMETAL, METAL));
    k.box(0, 0.021, -0.23, 0.1035, 0.03, 0.1, [0.95, 0.78, 0.12], GRIPPY); k.row(4, i => k.box(-0.0522, 0.021, -0.265 + i * 0.024, 0.001, 0.032, 0.009, VOID, 0, 0.5)); k.rod(0, 0.022, 0.12, 0.0535, 0.09, RUBBER, GRIPPY);
    k.row(3, i => k.both(s => k.pin(s * 0.018, -0.034, -0.03 + i * 0.07, 0.005, 0.004, STEEL, METAL, 'hex')));
  },
  grenade(k, o) {
    const C = [0.33, 0.3, 0.22]; k.polyStock(C); k.grip(); k.trigger(0.075, -0.045); k.oval(0, 0.05, -0.06, 0.034, 0.02, 0.22, C, METAL); k.pill(0, -0.012, 0.025, 0.054, 0.088, 0.05, C, METAL); k.pill(0, -0.012, -0.125, 0.058, 0.094, 0.024, C, METAL); k.pill(0, 0.0, 0.09, 0.04, 0.058, 0.14, C, METAL); k.rail(-0.15, 0.06, 0.061);
    k.barrel(-0.13, 0.24, 0.032, '', 0.016, GUNMETAL); k.rod(0, 0.016, -0.18, 0.038, 0.09, COAL, METAL); k.row(5, i => k.hoop(0, 0.016, -0.24 - i * 0.026, 0.032, COAL, METAL, 0.8)); k.hold(-0.2, -0.02); k.laser(-0.052, 0.02, -0.19); k.pins(0.052, [0.01, 0.045], [-0.03, 0.045]);
    const f = trs(-0.028, 0.06, -0.02, 0, 0.1); k.put('soft', mul(f, trs(0, 0.035, 0, 0, 0, 0, 0.004, 0.07, 0.024)), STEEL, METAL); k.row(5, i => k.put('soft', mul(f, trs(0.004, 0.012 + i * 0.012, 0, 0, 0, 0, 0.008, 0.002, 0.016)), [0.95, 0.9, 0.7], 0.3));
  },
  foam(k, o) {
    const C = [0.75, 0.82, 0.92], X = [0.45, 0.85, 1]; k.grip(0.13, -0.09); k.trigger(0.075, -0.052); k.box(0, 0.004, 0.0, 0.085, 0.09, 0.28, C, GLOSS); k.wedge(0, 0.004, 0.17, 0.08, 0.085, 0.08, C, GLOSS); k.rod(0, 0.016, -0.32, 0.066, 0.4, C, GLOSS); k.rod(0, 0.016, -0.52, 0.08, 0.05, [0.3, 0.42, 0.55], METAL, 'tube'); k.rod(0, 0.016, -0.505, 0.06, 0.05, VOID); if (o.ammo !== 0) k.ball(0, 0.016, -0.5, 0.054, [0.97, 0.98, 1], 0.15);
    for (const z of [-0.18, -0.3, -0.42]) { k.rod(0, 0.016, z, 0.071, 0.022, [0.3, 0.42, 0.55], METAL); k.row(8, i => { const a = i / 8 * TAU; k.ball(Math.cos(a) * 0.071, 0.016 + Math.sin(a) * 0.071, z, 0.0045, STEEL, METAL); }); } k.both(s => { k.hose([[s * 0.045, -0.06, 0.07], [s * 0.085, -0.03, -0.02], [s * 0.07, 0.01, -0.18]], 0.01, [0.2, 0.3, 0.4]); k.row(4, i => k.box(s * 0.0435, 0.022, 0.06 - i * 0.034, 0.003, 0.045, 0.016, X, 0.45 + 0.45 * Math.max(0, Math.sin(clock * 4 - i)))); });
    k.row(7, i => k.put('cone', trs((i - 3) * 0.018, -0.052 - (i * 37 % 5) * 0.004, -0.53, 0, Math.PI, 0, 0.007, 0.05 + (i * 53 % 7) * 0.006, 0.007), [0.75, 0.92, 1], 0.25));          // drips
    k.dial(-0.046, -0.025, 0.09, 0.018, 1 + Math.sin(clock * 2) * 0.4); k.link([0, 0.085, 0.07], [0, 0.085, -0.07], 0.011, RUBBER, GRIPPY); for (const z of [0.08, -0.08]) k.link([0, 0.085, z], [0, 0.045, z], 0.009, [0.3, 0.42, 0.55], METAL);
  },
  flame(k, o) {
    const C = [0.7, 0.25, 0.12], hot = 0.7 + 0.3 * Math.sin(clock * 23); k.grip(); k.trigger(0.075, -0.045); k.box(0, 0.002, 0.01, 0.055, 0.07, 0.26, C, METAL); k.box(0, 0.04, 0.0, 0.034, 0.018, 0.22, COAL, METAL); k.barrel(-0.11, 0.44, 0.0165, '', 0.012); k.rod(0, 0.012, -0.36, 0.03, 0.26, COPPER, METAL, 'tube'); k.row(6, i => k.row(5, j => { const a = j / 5 * TAU + i * 0.6; k.ball(Math.cos(a) * 0.0295, 0.012 + Math.sin(a) * 0.0295, -0.26 - i * 0.04, 0.0065, VOID, 0, 0.0065, 0.01); }));
    k.rod(0, 0.012, -0.56, 0.032, 0.07, COAL, METAL, 'spike'); k.rod(0, 0.012, -0.6, 0.026, 0.03, STEEL, METAL, 'tube'); k.link([0, -0.036, -0.4], [0, -0.024, -0.615], 0.0055, STEEL, METAL); k.ball(0, -0.012, -0.628, 0.0085, [0.3, 0.6, 1], hot, 0.017); k.ball(0, 0.0, -0.632, 0.0055, [1, 0.8, 0.3], 1, 0.014);          // pilot light
    k.both(s => { k.hose([[s * 0.036, -0.1, -0.12], [s * 0.05, -0.06, -0.18], [s * 0.02, -0.01, -0.24]], 0.0085, [0.12, 0.1, 0.1]); k.row(5, i => k.box(s * 0.028, 0.008, 0.1 - i * 0.022, 0.002, 0.034, 0.01, VOID)); }); k.dial(-0.03, 0.03, -0.07, 0.019, 1.8 + Math.sin(clock * 3) * 0.3); k.put('torus', trs(0, 0.062, 0.05, 0, 0, 0, 0.024, 0.024, 0.024), [0.75, 0.1, 0.07], GLOSS); k.post(0, 0.056, 0.05, 0.006, 0.03, STEEL, METAL); k.box(0, -0.045, -0.25, 0.028, 0.07, 0.034, RUBBER, GRIPPY, -0.1); k.pins(0.055, [-0.02, 0.1], [0.015, -0.1]);
  },
  stasis(k) {
    const C = [0.5, 0.78, 0.95], X = [0.45, 0.85, 1], F = [0.92, 0.95, 0.98]; k.grip(0.13, -0.085, F); k.trigger(0.075, -0.045); k.box(0, 0.004, 0.02, 0.066, 0.075, 0.25, F, GLOSS); k.wedge(0, 0.012, 0.17, 0.058, 0.06, 0.07, C, GLOSS); k.rod(0, 0.014, -0.16, 0.043, 0.13, F, GLOSS, 'capsule'); k.rod(0, 0.014, -0.29, 0.02, 0.24, STEEL, METAL);
    k.row(5, i => { const r = 0.047 - i * 0.005; k.hoop(0, 0.014, -0.235 - i * 0.042, r, C, GLOSS, 1); k.hoop(0, 0.014, -0.235 - i * 0.042, r * 0.8, X, 0.4 + 0.6 * Math.max(0, Math.sin(clock * 9 - i * 1.1))); }); k.rod(0, 0.014, -0.43, 0.034, 0.05, F, GLOSS, 'spike'); k.put('spike', trs(0, 0.014, -0.485, 0, -Q90, 0, 0.018, 0.08, 0.018), X, 0.8);
    k.both(s => { k.box(s * 0.034, 0.01, 0.03, 0.004, 0.04, 0.12, C, GLOSS); k.row(3, i => k.pin(s * 0.036, 0.01, -0.01 + i * 0.04, 0.009, 0.004, X, 0.9)); k.box(s * 0.042, 0.03, -0.18, 0.006, 0.05, 0.1, C, GLOSS, 0, 0, s * -0.5); }); k.row(8, i => k.put('spike', trs(Math.cos(i * 2.4) * 0.035, 0.014 + Math.sin(i * 2.4) * 0.035, -0.41 + (i % 3) * 0.012, i, i * 0.9, 0, 0.006, 0.035, 0.006), [0.85, 0.96, 1], 0.4)); k.dial(-0.035, -0.02, 0.1, 0.014, -1);
  },
  laser(k) {
    const C = [0.16, 0.165, 0.18], X = [1, 0.1, 0.05], p = i => 0.4 + 0.6 * Math.max(0, Math.sin(clock * 8 - i * 1.2)); k.grip(); k.trigger(0.075, -0.045); k.box(0, 0.0, 0.0, 0.062, 0.07, 0.29, C, METAL); k.box(0, 0.036, 0.0, 0.04, 0.018, 0.25, COAL, METAL); k.wedge(0, 0, 0.175, 0.056, 0.064, 0.07, C, METAL); k.box(0, 0.03, -0.24, 0.042, 0.028, 0.2, C, METAL); k.box(0, -0.018, -0.24, 0.042, 0.02, 0.2, C, METAL);
    k.rod(0, 0.008, -0.25, 0.0125, 0.22, X, 0.95); k.row(6, i => { k.box(0, 0.006, -0.17 - i * 0.034, 0.05, 0.07, 0.009, COAL, METAL); }); k.rod(0, 0.008, -0.38, 0.034, 0.05, STEEL, METAL, 'tube'); k.rod(0, 0.008, -0.38, 0.026, 0.03, X, 0.8); const turn = clock * 5; k.row(3, i => { const a = i / 3 * TAU + turn; k.link([Math.cos(a) * 0.034, 0.008 + Math.sin(a) * 0.034, -0.39], [Math.cos(a) * 0.013, 0.008 + Math.sin(a) * 0.013, -0.475], 0.0065, STEEL, METAL); }); k.ball(0, 0.008, -0.478, 0.0095, X, 1);
    k.both(s => { k.row(5, i => k.box(s * 0.032, 0.004, 0.09 - i * 0.034, 0.003, 0.034, 0.014, X, p(i))); k.hose([[s * 0.02, -0.07, -0.02], [s * 0.05, -0.05, -0.12], [s * 0.022, -0.02, -0.2]], 0.007); }); k.box(0, 0.046, 0.085, 0.036, 0.003, 0.05, [0.3, 0.04, 0.03], 0.7); k.row(5, i => k.box(-0.0125 + i * 0.00625, 0.048, 0.104 - p(i) * 0.018, 0.004, 0.0016, 0.004 + p(i) * 0.036, X, 1));          // a gauge, lying flat so the sight's clear of it
    k.pins(0.062, [-0.022, 0.11], [-0.022, -0.11]);
  },
  arc(k) {                                               // two long prongs either side of a stack of windings, with a spark held at the end
    const C = [0.13, 0.15, 0.17], X = [0.4, 0.8, 1], W0 = [0.42, 0.22, 0.13], beat = i => 0.35 + 0.65 * Math.max(0, Math.sin(clock * 9 - i * 0.9)); k.grip(0.13, -0.088); k.trigger(0.075, -0.045); k.box(0, 0, 0.02, 0.06, 0.07, 0.25, C, METAL); k.wedge(0, 0, 0.175, 0.055, 0.064, 0.07, C, METAL); k.box(0, 0.036, 0.02, 0.036, 0.016, 0.22, COAL, METAL);
    k.rod(0, 0.01, -0.115, 0.043, 0.04, GUNMETAL, METAL); k.rod(0, 0.01, -0.26, 0.017, 0.28, COAL, GLOSS); k.row(8, i => { k.rod(0, 0.01, -0.15 - i * 0.026, 0.037 - i * 0.0016, 0.013, W0, METAL); k.rod(0, 0.01, -0.163 - i * 0.026, 0.039 - i * 0.0016, 0.005, COAL, METAL); });
    k.both(s => { k.link([s * 0.044, 0.01, -0.12], [s * 0.05, 0.01, -0.34], 0.0085, GUNMETAL, METAL); k.link([s * 0.05, 0.01, -0.34], [s * 0.02, 0.01, -0.49], 0.007, STEEL, METAL); k.ball(s * 0.02, 0.01, -0.49, 0.0085, STEEL, METAL); k.box(s * 0.05, 0.01, -0.24, 0.014, 0.03, 0.05, COAL, METAL); });
    k.ball(0, 0.01, -0.43, 0.019, X, 1); k.ball(0, 0.01, -0.43, 0.012, [1, 1, 1], 1);
    k.both(s => { k.box(s * 0.031, 0.002, 0.02, 0.004, 0.045, 0.19, COAL, METAL); k.row(5, i => k.box(s * 0.0335, 0.002, 0.09 - i * 0.035, 0.002, 0.032, 0.012, X, beat(i))); k.hose([[s * 0.03, -0.025, 0.06], [s * 0.052, -0.03, -0.03], [s * 0.04, -0.01, -0.11]], 0.0075); });
    const t = Math.floor(clock * 24); k.row(3, b => { let a = [b ? 0.02 : -0.02, 0.01, -0.49]; const e = b < 2 ? [b ? -0.004 : 0.004, 0.01, -0.44] : [-0.02, 0.01, -0.49]; for (let i = 1; i < 5; i++) { const w = i / 4, j = i < 4 ? 0.009 : 0, n = [lerp(a[0], e[0], w) + Math.sin(t * 7.1 + i * 3 + b) * j, 0.01 + Math.cos(t * 5.3 + i * 5 + b) * j, lerp(a[2], e[2], w)]; k.link(a, n, 0.0018, X, 1, 'cylFar'); a = n; } });          // sparks
  },
  hole(k, o) {                                           // a sphere of nothing held in a cage, in front of a heavy black breech
    const C = [0.09, 0.08, 0.13], X = [0.55, 0.2, 1], spin = clock * 1.4; k.grip(0.13, -0.09); k.trigger(0.075, -0.05); k.box(0, -0.004, 0.05, 0.072, 0.075, 0.2, C, METAL); k.wedge(0, 0, 0.185, 0.066, 0.068, 0.08, C, METAL); k.box(0, 0.037, 0.05, 0.04, 0.014, 0.18, COAL, METAL);
    k.rod(0, 0.008, -0.055, 0.05, 0.02, GUNMETAL, METAL); k.ball(0, 0.008, -0.12, 0.04, [0, 0, 0]); k.rod(0, 0.008, -0.185, 0.05, 0.02, GUNMETAL, METAL); k.row(4, i => { const a = i / 4 * TAU + 0.785; k.link([Math.cos(a) * 0.047, 0.008 + Math.sin(a) * 0.047, -0.05], [Math.cos(a) * 0.047, 0.008 + Math.sin(a) * 0.047, -0.19], 0.0065, STEEL, METAL); });
    k.put('torus', mul(trs(0, 0.008, -0.12, spin, 0.5), trs(0, 0, 0, 0, 0, 0, 0.05, 0.012, 0.05)), X, 0.9); k.put('torus', mul(trs(0, 0.008, -0.12, -spin * 0.7, 1.2), trs(0, 0, 0, 0, 0, 0, 0.046, 0.008, 0.046)), [0.85, 0.7, 1], 0.7); k.row(8, i => { const a = i * 0.785 - spin * 3, q = 0.03 + (1 - (clock * 0.5 + i / 8) % 1) * 0.02; k.ball(Math.cos(a) * q * 1.3, 0.008 + Math.sin(i * 2) * 0.01, -0.12 + Math.sin(a) * q * 1.3, 0.0022, X, 1); });
    k.rod(0, 0.008, -0.32, 0.046, 0.25, C, METAL, 'tube'); k.rod(0, 0.008, -0.3, 0.034, 0.21, VOID); k.row(5, i => k.rod(0, 0.008, -0.225 - i * 0.045, 0.051, 0.014, i % 2 ? GUNMETAL : COAL, METAL)); k.hoop(0, 0.008, -0.445, 0.044, GUNMETAL, METAL, 1.2); k.hoop(0, 0.008, -0.447, 0.036, X, 0.7, 0.5);
    k.both(s => { k.box(s * 0.037, -0.004, 0.05, 0.004, 0.03, 0.15, COAL, METAL); k.box(s * 0.0395, -0.004, 0.05, 0.002, 0.006, 0.13, X, 0.5 + 0.3 * Math.sin(clock * 2)); }); k.pins(0.074, [-0.03, 0.12], [-0.03, -0.02]); if (o.ammo !== 0) k.ball(0, 0.008, -0.4, 0.018, X, 0.9);
  },
  sonic(k, o) {                                          // plates that get wider towards the front, and shiver before each shot
    const C = [0.16, 0.15, 0.14], X = [1, 0.55, 0.16], Y = 0.004; k.grip(0.13, -0.09); k.trigger(0.075, -0.048); k.box(0, 0, 0.03, 0.062, 0.076, 0.22, C, METAL); k.wedge(0, 0, 0.175, 0.056, 0.068, 0.075, C, METAL); k.box(0, 0.038, 0.02, 0.036, 0.014, 0.2, COAL, METAL);
    k.rod(0, Y, -0.24, 0.022, 0.34, GUNMETAL, METAL); k.row(7, i => { const z = -0.1 - i * 0.052 + Math.sin(clock * 30 + i * 2) * 0.0008, w = 0.066 + i * 0.0085; k.pill(0, Y, z, w, w * 0.92, 0.02, i % 2 ? COAL : C, METAL); k.pill(0, Y, z - 0.014, w * 0.72, w * 0.66, 0.008, X, 0.25 + 0.7 * Math.max(0, Math.sin(clock * 5 - i * 0.8))); });
    k.both(s => { k.link([s * 0.03, Y - 0.028, -0.08], [s * 0.05, Y - 0.045, -0.42], 0.006, STEEL, METAL); k.link([s * 0.03, Y + 0.026, -0.08], [s * 0.05, Y + 0.04, -0.42], 0.006, STEEL, METAL); k.box(s * 0.032, 0, 0.03, 0.004, 0.042, 0.16, COAL, METAL); k.row(3, i => k.pin(s * 0.0345, 0, 0.08 - i * 0.05, 0.013, 0.004, GUNMETAL, METAL)); k.row(3, i => k.pin(s * 0.0365, 0, 0.08 - i * 0.05, 0.007, 0.003, X, 0.4)); });
    k.pill(0, Y, -0.45, 0.13, 0.12, 0.03, GUNMETAL, METAL); k.rod(0, Y, -0.467, 0.05, 0.008, VOID); k.row(3, i => k.hoop(0, Y, -0.47, 0.046 - i * 0.013, i ? X : STEEL, i ? 0.5 : METAL, 0.6)); k.ball(0, Y, -0.468, 0.009, STEEL, METAL);
  },
  swarm(k, o) {                                          // six cells in a box, with something looking out of each
    const C = [0.17, 0.18, 0.16], X = [1, 0.16, 0.08], left = o.ammo ?? 3; k.polyStock(C); k.grip(); k.trigger(0.075, -0.045); k.pill(0, -0.004, 0.04, 0.066, 0.07, 0.2, C, METAL); k.pill(0, 0.0, -0.2, 0.128, 0.094, 0.32, C, METAL); k.pill(0, 0.0, -0.075, 0.134, 0.1, 0.03, COAL, METAL); k.pill(0, 0.0, -0.345, 0.134, 0.1, 0.026, COAL, METAL); k.box(0, 0.047, -0.2, 0.05, 0.008, 0.24, COAL, GRIPPY);
    k.row(6, i => { const x = (i % 3 - 1) * 0.04, y = i < 3 ? 0.021 : -0.021; k.rod(x, y, -0.36, 0.0185, 0.012, GUNMETAL, METAL, 'tube'); k.rod(x, y, -0.358, 0.0155, 0.01, VOID); if (left) { k.put('cone', trs(x, y, -0.362, 0, -Q90, 0, 0.012, 0.022, 0.012), COAL, METAL); k.ball(x, y, -0.369, 0.0045, X, 0.4 + 0.6 * Math.max(0, Math.sin(clock * 3 + i * 1.7))); } });
    k.both(s => { k.row(5, i => k.box(s * 0.0645, 0, -0.12 - i * 0.045, 0.003, 0.055, 0.016, COAL, METAL, 0.35)); k.link([s * 0.055, -0.052, -0.09], [s * 0.055, -0.052, -0.33], 0.005, STEEL, METAL); k.row(3, i => k.box(s * 0.034, 0.012, 0.09 - i * 0.018, 0.002, 0.008, 0.01, X, i < left ? 0.9 : 0.05)); }); k.hold(-0.22, -0.05); k.pins(0.067, [-0.02, 0.11], [-0.02, -0.03]);
  },
  lance(k) {                                             // a designator: three lenses, a cooled barrel, and an aerial folded along each side
    const C = [0.2, 0.2, 0.21], X = [1, 0.35, 0.25]; k.polyStock(C); k.grip(); k.trigger(0.075, -0.045); k.pill(0, 0, 0.02, 0.066, 0.075, 0.25, C, METAL); k.box(0, 0.036, 0.0, 0.04, 0.014, 0.24, COAL, METAL); k.pill(0, 0.004, -0.17, 0.08, 0.076, 0.14, C, METAL); k.row(4, i => k.pill(0, 0.004, -0.125 - i * 0.03, 0.085, 0.08, 0.008, COAL, METAL));
    k.rod(0, 0.016, -0.3, 0.024, 0.16, GUNMETAL, METAL); k.row(4, i => k.hoop(0, 0.016, -0.26 - i * 0.03, 0.0245, COAL, METAL, 0.9)); k.rod(0, 0.016, -0.39, 0.031, 0.04, COAL, METAL, 'tube'); k.rod(0, 0.016, -0.395, 0.025, 0.02, X, 0.55); k.both(s => { k.rod(s * 0.021, -0.02, -0.25, 0.0135, 0.05, COAL, METAL, 'tube'); k.rod(s * 0.021, -0.02, -0.262, 0.0105, 0.02, s > 0 ? [0.3, 0.6, 1] : X, 0.5); });
    k.both(s => { const P = trs(s * 0.046, 0.012, -0.03, 0, 0, s * -0.25); k.put('box', mul(P, trs(0, 0, 0, 0, 0, 0, 0.005, 0.05, 0.24)), COAL, METAL); k.row(5, i => k.put('box', mul(P, trs(s * 0.0035, 0, 0.09 - i * 0.045, 0, 0, 0, 0.002, 0.038, 0.034)), [0.1, 0.11, 0.14], GLOSS)); k.row(3, i => k.box(s * 0.0335, -0.022, 0.1 - i * 0.02, 0.002, 0.007, 0.012, X, i === Math.floor(clock * 3) % 3 ? 1 : 0.15)); }); k.hold(-0.2, -0.035);
  },
  grav(k, o) {                                           // a stack of weights hanging between four rails with nothing touching them, over a heavy anvil of a front end
    const C = [0.16, 0.16, 0.18], X = [1, 0.62, 0.2], Y = 0.004, left = o.ammo ?? 2, float = i => Math.sin(clock * 1.7 + i * 1.3) * 0.0035; k.grip(0.13, -0.09); k.trigger(0.075, -0.048); k.box(0, 0, 0.04, 0.066, 0.08, 0.2, C, METAL); k.wedge(0, 0, 0.175, 0.06, 0.072, 0.075, C, METAL); k.box(0, 0.041, 0.04, 0.038, 0.014, 0.18, COAL, METAL);
    k.pill(0, Y, -0.075, 0.12, 0.112, 0.035, GUNMETAL, METAL); k.pill(0, Y, -0.36, 0.13, 0.122, 0.05, GUNMETAL, METAL); k.pill(0, Y, -0.392, 0.108, 0.1, 0.02, COAL, METAL); k.rod(0, Y, -0.404, 0.032, 0.012, VOID); k.hoop(0, Y, -0.41, 0.034, STEEL, METAL, 0.7); k.hoop(0, Y, -0.408, 0.025, X, left ? 0.9 : 0.1, 0.6);
    k.both(s => { for (const u of [-1, 1]) { k.link([s * 0.05, Y + u * 0.046, -0.07], [s * 0.05, Y + u * 0.046, -0.36], 0.0062, STEEL, METAL); k.pin(s * 0.05, Y + u * 0.046, -0.36, 0.0085, 0.012, COAL, METAL, 'hex'); } });
    k.row(4, i => { const z = -0.128 - i * 0.055 + float(i), y = Y + float(i + 2) * 0.7; k.pill(0, y, z, 0.074, 0.068, 0.034, i % 2 ? [0.23, 0.22, 0.22] : [0.11, 0.11, 0.125], METAL); k.both(s => k.box(s * 0.038, y, z, 0.002, 0.03, 0.007, X, i < left * 2 ? 0.85 : 0.08)); k.box(0, y + 0.0345, z, 0.03, 0.002, 0.007, X, i < left * 2 ? 0.85 : 0.08); }); k.rod(0, Y, -0.21, 0.007, 0.25, X, left ? 0.7 : 0.1);
    k.both(s => { k.box(s * 0.034, 0.002, 0.045, 0.004, 0.05, 0.16, COAL, METAL); k.row(3, i => k.pin(s * 0.0365, 0.002, 0.1 - i * 0.045, 0.012, 0.004, BRASS, METAL, 'hex')); k.hose([[s * 0.03, -0.03, 0.06], [s * 0.056, -0.04, 0], [s * 0.05, -0.02, -0.07]], 0.0075); }); k.pins(0.068, [-0.03, 0.12], [-0.03, -0.03]);
  }
};
// Any weapon, pointing along -z. o.tier picks its camo, o.work is the bolt being worked, o.turn the minigun's barrels; magazine: 'only' or 'off'
const kept = new Map(), LIVELY = {}, LOOSE = ['work', 'kick', 'lift', 'pull', 'pump', 'charge', 'slide', 'open', 'swing', 'whirl', 'turn'];
function drawGun(M, id, L, o = {}) {
  const lively = LIVELY[id] ??= /\bclock\b/.test(`${GUNS[id]}${MAGS[id]}`);
  if (lively || LOOSE.some(k => o[k])) { drawParts(M, id, L, o); return; }
  const key = `${id} ${o.tier ?? 1} ${o.magazine || ''} ${o.ammo} ${id === 'bolt' ? W.stock : ''}`; let list = kept.get(key);
  if (!list) {
    list = []; const S = m => Math.max(hypot(m[0], m[1], m[2]), hypot(m[4], m[5], m[6]), hypot(m[8], m[9], m[10]));
    drawParts(trs(0, 0, 0), id, new Proxy({}, { get: (_, mesh) => ({ add: (m, r, g, b, e) => list.push({ mesh, m, r, g, b, e, size: S(m) }) }) }), o); list.sort((a, b) => b.size - a.size); if (kept.size > 300) kept.clear(); kept.set(key, list);
  }
  const E = Batch.eye, least = L === R.hands || !E ? 0 : hypot(M[12] - E[0], M[13] - E[1], M[14] - E[2]) * 0.0018 / hypot(M[0], M[1], M[2]);       // biggest first, stopping at what's too small to see from here
  for (const q of list) { if (q.size < least) break; L[q.mesh].add(mul(M, q.m), q.r, q.g, q.b, q.e); }
}
function drawParts(M, id, L, o) {
  const k = toolkit(M, L, CAMOS[o.tier ?? 1]), full = { work: 0, kick: 0, lift: 0, pull: 0, pump: 0, charge: 0, slide: 0, open: 0, swing: 0, ...o };
  if (o.magazine !== 'only') GUNS[id](k, full);
  if (o.magazine !== 'only' && RETICLES[id]?.[0] !== undefined) k.dot(RETICLES[id][0] + (HANDLING[id].how === 'pistol' ? 0.034 * Math.max(full.kick, full.slide) : 0), ARMS[id].eye, RETICLES[id][3]);
  if (o.magazine !== 'off' && MAGS[id]) MAGS[id](k, full);
}
function drawThrown(M, id, L, G) {
  if (id === 'saber') { drawSaber(M, L, G); return; }
  const k = toolkit(M, L), Q = Q90;
  if (id === 'axe') {
    const ASH = [0.5, 0.31, 0.16], BLUE = [0.68, 0.76, 0.86]; k.post(0, 0.3, 0, 0.0175, 0.74, ASH, WOOD, 'capsule'); k.ball(0, -0.07, 0, 0.022, ASH, WOOD, 0.017); k.row(9, i => k.put('torus', trs(0, -0.035 + i * 0.022, 0, 0, 0.12, 0, 0.0165, 0.03, 0.0165), [0.28, 0.12, 0.07], GRIPPY)); k.hoop(0, -0.1, 0, 0.018, [0.28, 0.12, 0.07], 0, 0.5);
    k.box(0, 0.6, 0, 0.044, 0.09, 0.062, GUNMETAL, METAL); k.post(0, 0.655, 0, 0.02, 0.02, ASH, WOOD); k.box(0, 0.6, -0.085, 0.03, 0.1, 0.12, GUNMETAL, METAL); k.box(0, 0.6, -0.17, 0.02, 0.17, 0.08, BLUE, METAL); k.box(0, 0.6, -0.215, 0.009, 0.23, 0.045, [0.88, 0.93, 1], METAL); k.box(0, 0.6, -0.241, 0.003, 0.24, 0.012, [0.97, 0.99, 1], GLOSS); k.both(s => { k.box(0, 0.6 + s * 0.1, -0.19, 0.012, 0.05, 0.06, BLUE, METAL, s * 0.5); k.pin(s * 0.0225, 0.62, 0, 0.007, 0.004, STEEL, METAL, 'hex'); k.pin(s * 0.0225, 0.58, 0, 0.007, 0.004, STEEL, METAL, 'hex'); k.put('torus', trs(s * 0.0155, 0.6, -0.09, 0, 0, Q, 0.022, 0.02, 0.022), [0.45, 0.75, 1], 0.4); });
    k.put('spike', trs(0, 0.6, 0.1, 0, Q, 0, 0.026, 0.15, 0.026), GUNMETAL, METAL); k.put('spike', trs(0, 0.592, 0.19, 0, Q + 0.12, 0, 0.0135, 0.1, 0.0135), STEEL, METAL); k.row(5, i => k.put('cone', trs((i % 2 - 0.5) * 0.02, 0.53 - (i % 3) * 0.004, -0.05 - i * 0.035, 0, Math.PI, 0, 0.006, 0.045 + (i * 7 % 4) * 0.012, 0.006), [0.8, 0.94, 1], 0.2));
  } else if (id === 'katana') {                         // the edge leads (-z) and the blade sweeps back
    const WRAP = [0.1, 0.1, 0.13], SKIN = [0.86, 0.84, 0.76], RED = [0.6, 0.07, 0.09], EDGE = [0.95, 0.97, 1], N = 16, len = 0.78, bend = t => 0.1 * t * t;
    k.put('capsule', trs(0, -0.01, 0, 0, 0, 0, 0.0145, 0.27, 0.019), SKIN, 0); k.row(9, i => { for (const s of [-1, 1]) k.put('torus', trs(0, -0.115 + i * 0.026, 0, 0, s * 0.42, 0, 0.0155, 0.026, 0.0205), i % 2 ? WRAP : shadeOf(WRAP, 1.5), GRIPPY); });
    k.post(0, -0.146, 0, 0.0175, 0.018, BRASS, METAL); k.post(0, 0.112, 0, 0.0175, 0.014, BRASS, METAL); k.put('cyl', trs(0, 0.127, 0, 0, 0, 0, 0.041, 0.0085, 0.046), COAL, METAL); k.put('torus', trs(0, 0.127, 0, 0, 0, 0, 0.041, 0.05, 0.046), BRASS, METAL); k.put('soft', trs(0, 0.148, -0.001, 0, 0, 0, 0.0125, 0.036, 0.036), BRASS, METAL);
    for (let i = 0; i < N; i++) { const t = (i + 0.5) / N, y = 0.155 + len * t, a = Math.atan(0.2 * t / len), w = 0.031 * (1 - t * 0.22), h = len / N * 1.12; k.put('box', trs(0, y, bend(t), 0, a, 0, 0.0085 * (1 - t * 0.3), h, w), [0.6, 0.64, 0.7], METAL); k.put('box', trs(0, y, bend(t) - w * 0.44, 0, a, 0, 0.0035, h, w * 0.42), EDGE, GLOSS); if (i < N - 3) k.put('box', trs(0, y, bend(t) + w * 0.24, 0, a, 0, 0.0092, h, 0.004), [0.3, 0.32, 0.36], METAL); }
    for (let i = 0; i < 8; i++) { const v = (i + 0.5) / 8, w = 0.0242 * Math.sqrt(1 - v * v), y = 0.155 + len + v * 0.05, z = bend(1 + v * 0.064) + (0.0242 - w) / 2; k.put('box', trs(0, y, z, 0, 0.25, 0, 0.006 * (1 - v * 0.5), 0.0078, w), [0.6, 0.64, 0.7], METAL); k.put('box', trs(0, y, z - w * 0.44, 0, 0.25, 0, 0.0035 * (1 - v * 0.4), 0.0078, w * 0.42), EDGE, GLOSS); }        // the edge curves up to the point
    k.link([0.012, -0.142, 0.01], [0.022, -0.2, 0.034], 0.0035, RED); k.link([0.012, -0.142, 0.01], [0.004, -0.215, 0.026], 0.0035, RED); k.ball(0.022, -0.206, 0.034, 0.0075, RED, 0, 0.016); k.ball(0.004, -0.221, 0.026, 0.0075, RED, 0, 0.016);      // a cord and tassels
  } else {                                               // a baseball bat with nails and barbed wire
    const ASH = [0.72, 0.5, 0.28], TAPE = [0.1, 0.1, 0.12], RUST = [0.45, 0.3, 0.22], at = (y, a, l, c = STEEL) => k.put('cyl', mul(trs(0, y, 0, a), trs(0, 0, 0.036 + l / 2, 0, Q, 0, 0.0036, l, 0.0036)), c, METAL);
    k.post(0, 0.12, 0, 0.0155, 0.5, ASH, WOOD, 'capsule'); k.ball(0, 0.34, 0, 0.0265, ASH, WOOD, 0.24); k.ball(0, 0.56, 0, 0.0405, ASH, WOOD, 0.24); k.post(0, 0.67, 0, 0.0385, 0.25, ASH, WOOD); k.ball(0, 0.795, 0, 0.0385, ASH, WOOD, 0.021); k.ball(0, -0.135, 0, 0.026, ASH, WOOD, 0.014);
    k.row(12, i => k.put('torus', trs(0, -0.105 + i * 0.019, 0, 0, 0.16, 0, 0.0165, 0.03, 0.0165), TAPE, GRIPPY)); k.post(0, 0.45, 0, 0.0388, 0.012, [0.7, 0.1, 0.1], 0); k.post(0, 0.47, 0, 0.0398, 0.006, [0.92, 0.9, 0.84], 0);
    k.row(11, i => { const y = 0.52 + (i % 4) * 0.078 + (i % 3) * 0.012, a = i * 2.4; at(y, a, 0.05, i % 3 ? STEEL : RUST); k.put('spike', mul(trs(0, y, 0, a), trs(0, 0, 0.096, 0, Q, 0, 0.0036, 0.03, 0.0036)), [0.85, 0.87, 0.9], METAL); if (i % 2) k.put('cyl', mul(trs(0, y, 0, a), trs(0, 0, -0.041, 0, Q, 0, 0.009, 0.004, 0.009)), RUST, METAL); });
    k.row(5, i => { const y = 0.55 + i * 0.058, m = trs(0, y, 0, i, i % 2 ? 0.3 : -0.26, 0, 0.0455, 0.018, 0.0455); k.put('torus', m, RUST, METAL); for (let j = 0; j < 5; j++) { const a = j / 5 * TAU + i; k.put('box', mul(trs(0, y, 0, i, i % 2 ? 0.3 : -0.26, 0), trs(Math.cos(a) * 0.0455, 0, Math.sin(a) * 0.0455, a, 0.8, 0.6, 0.003, 0.028, 0.003)), STEEL, METAL); } });
  }
}

function drawSaber(M, L, G) {
  const k = toolkit(M, L), CHROME = [0.68, 0.71, 0.77], BLADE = W.saber.map(v => 0.82 + v * 0.18);
  k.post(0, 0, 0, 0.0185, 0.25, CHROME, METAL); k.post(0, -0.128, 0, 0.0225, 0.022, COAL, METAL); k.post(0, -0.143, 0, 0.0165, 0.012, CHROME, METAL); k.put('torus', trs(0, -0.158, 0, 0, Q90, 0, 0.0115, 0.012, 0.0115), CHROME, METAL);
  k.row(7, i => { const a = i / 7 * TAU; k.put('soft', trs(Math.cos(a) * 0.0195, -0.062, Math.sin(a) * 0.0195, -a, 0, 0, 0.0085, 0.1, 0.0095), RUBBER, GRIPPY); }); for (const y of [-0.112, -0.008, 0.055]) k.post(0, y, 0, 0.0222, 0.008, BRASS, METAL);
  k.put('soft', trs(0, 0.028, 0.02, 0, 0, 0, 0.018, 0.045, 0.014), COAL, METAL); k.put('sphere', trs(0, 0.04, 0.0285, 0, 0, 0, 0.0055), [0.9, 0.1, 0.08], 0.7); k.put('sphere', trs(0, 0.024, 0.0285, 0, 0, 0, 0.004), W.saber, 1); k.row(3, i => k.put('soft', trs(-0.0195, 0.014 + i * 0.012, 0, 0, 0, 0, 0.003, 0.006, 0.014), W.saber, 0.8));
  k.post(0, 0.085, 0, 0.0225, 0.045, CHROME, METAL); k.row(3, i => k.post(0, 0.073 + i * 0.012, 0, 0.0238, 0.0035, COAL, METAL)); k.put('tube', trs(0, 0.12, 0, 0, 0, 0, 0.0245, 0.03, 0.0245), CHROME, METAL); k.row(4, i => { const a = i / 4 * TAU; k.put('wedge', trs(Math.cos(a) * 0.0235, 0.135, Math.sin(a) * 0.0235, -a + Q90, 0, 0, 0.012, 0.03, 0.008), BRASS, METAL); });
  k.post(0, 0.61, 0, 0.0135, 0.96, BLADE, 1, 'capsule');
  const put = (l, mesh, m, ...c) => l[mesh].add(mul(M, m), ...c);
  for (const [r, a] of [[0.03, 0.75], [0.055, 0.35], [0.1, 0.16]]) put(G, 'sphere', trs(0, 0.6, 0, 0, 0, 0, r, 0.53 + r * 0.6, r), ...W.saber, a);
}

// A gloved hand round a handle that stands along y and is r thick. s: 1 for the right hand, -1 for the left. elbow: where the sleeve goes
const GLOVE = [0.74, 0.03, 0.035], PALM = [0.2, 0.13, 0.1], SLEEVE = [0.13, 0.22, 0.39];
function drawFist(M, L, s, r, elbow, trigger) {
  const k = toolkit(M, L), f = 0.0108;
  // Each bone runs on a little past the joint, so they overlap and the knuckles need nothing extra
  const bone = (a, b, w) => { const l = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1, d = b.map((v, i) => (v - a[i]) / l * w * 0.8); k.link(a.map((v, i) => v - d[i]), b.map((v, i) => v + d[i]), w, GLOVE, 0, 'finger'); };
  k.ball(s * (r + 0.01), 0, 0.012, 0.02, GLOVE, 0, 0.045, 0.036); k.box(s * (r * 0.6), 0.002, r + 0.012, 0.04, 0.078, 0.03, GLOVE);
  k.row(4, i => {
    const y = 0.032 - i * 0.0215, w = f * (i === 3 ? 0.88 : 1), far = r + w;
    const P = trigger && !i ? [[s * (r + 0.012), y + 0.006, -0.004], [s * (r + 0.01), y + 0.008, -0.036], [s * 0.012, y + 0.008, -0.058], [s * -0.004, y + 0.007, -0.052]] : [[s * far, y, 0.002], [s * (far - 0.003), y - 0.001, -far], [s * -(r - 0.004), y - 0.003, -far - 0.002], [s * -far, y - 0.004, 0.006]];
    for (let j = 1; j < 4; j++) bone(P[j - 1], P[j], w * (1.06 - j * 0.04));
  });
  const T = [[s * 0.006, 0.036, r + 0.024], [s * -(r + 0.007), 0.047, 0.014], [s * -(r + 0.01), 0.044, -0.022]]; bone(T[0], T[1], 0.0135); bone(T[1], T[2], 0.0125);
  const w0 = [s * (r * 0.5 + 0.006), -0.012, r + 0.026], at = t => w0.map((v, i) => lerp(v, elbow[i], t)), ring = (t, rad, c, e, thick = 1) => { const a = at(t), b = at(t + 0.02); k.put('torus', mul(between(a, b, 1), trs(0, 0, 0, 0, 0, 0, rad, rad * thick, rad)), c, e); };
  k.link(at(-0.06), at(0.24), 0.034, GLOVE, 0, 'cyl');
  k.link(at(0.22), at(1.1), 0.047, SLEEVE, 0, 'cyl'); ring(0.23, 0.044, shadeOf(SLEEVE, 0.6), GRIPPY, 1.1); for (const t of [0.4, 0.58, 0.77, 0.96]) ring(t, 0.0465, shadeOf(SLEEVE, 1.25), 0, 1.3); ring(0.31, 0.0475, [0.95, 0.8, 0.25], 0.15, 0.5);
  if (s < 0) { const m = between(at(0.13), at(0.17), 1), q = (mesh, t, c, e) => k.put(mesh, mul(m, t), c, e); q('cyl', trs(0, 0, 0, 0, 0, 0, 0.0365, 0.017, 0.0365), PALM, GRIPPY); const F = trs(-0.0385, 0, -0.004, 0, 0, Q90), g = (mesh, t, c, e) => q(mesh, mul(F, t), c, e); g('cyl', trs(0, 0, 0, 0, 0, 0, 0.0185, 0.011, 0.0185), BRASS, METAL); g('cyl', trs(0, 0.0055, 0, 0, 0, 0, 0.0155, 0.003, 0.0155), [0.04, 0.06, 0.1], GLOSS); g('soft', trs(0, 0.008, 0, clock * 0.5, 0, 0, 0.0015, 0.0015, 0.024), [1, 0.95, 0.8], 0.8); g('soft', trs(0, 0.008, 0, clock * 0.05, 0, 0, 0.002, 0.0015, 0.016), [1, 0.95, 0.8], 0.8); }          // a watch
}

// Where the gun, its parts and your hands are, part way through (0 to 1) a reload or between two shots.
// pose: [x, y, z, yaw, pitch, roll] of gun and hands together. turn, flip, roll: the gun alone, spinning about its grip.
const IDLE = { pose: [0, 0, 0, 0, 0, 0], turn: 0, flip: 0, roll: 0, part: { pump: 0 }, left: 1, right: 0 };
const span = (p, a, b) => { const k = clamp((p - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }, there = (p, a, b, c, d) => span(p, a, b) * (1 - span(p, c, d));
const along = (p, rows) => { let i = 1; while (i < rows.length - 1 && p > rows[i][0]) i++; const [a, ...u] = rows[i - 1], [b, ...v] = rows[i], k = span(p, a, b); return u.map((q, j) => lerp(q, v[j], k)); };
function handle(S, id, p) {
  const H = HANDLING[id], way = gun.flair || 1, more = gun.extra > 1, h = { ...IDLE, part: { pump: 0 } };
  if (H.how === 'clip' && !slot().ammo) h.part.charge = 1;       // stays open once it's empty
  const finish = (a, b, times = 1) => {                  // the flourish. Long guns go out at arm's length to clear your nose
    const f = span(p, a, b), out = Math.sin(clamp((p - a) / (b - a), 0, 1) * Math.PI);
    if (H.end === 'roll') { h.roll = TAU * f * way; h.pose = h.pose.map((v, i) => v + out * [-0.02, 0.05, -0.05, 0.12 * way, 0.12, 0][i]); }
    else if (H.end === 'flip') { h.flip = TAU * f * times; h.pose = h.pose.map((v, i) => v + out * [0.02, 0.07, -S.tip * 0.72, 0, 0.1, 0.2 * way][i]); }
    else if (H.end === 'turn') { h.turn = TAU * f * way; h.pose = h.pose.map((v, i) => v + out * [0.02, 0.14, -S.tip * 0.7, 0, 0.12, 0.25][i]); }
    else { h.part.whirl = TAU * 3 * f; h.pose = h.pose.map((v, i) => v + out * [0, 0.03 + Math.sin(p * 90) * 0.004, 0.02, 0, 0.22, 0.12][i]); }
  };
  if (gun.reload > 0 && H.how === 'shells') {            // rolled on its side, shells thumbed in one by one, then flipped round to rack it
    const T = gun.reloadFor, t = p * T, n = Math.round((T - LEAD - TAIL) / EACH), u = (t - LEAD) / EACH, i = Math.floor(u), q = u - i, on = t > LEAD * 0.4 && u < n, tail = (t - T + TAIL) / TAIL, side = there(t, 0, LEAD, T - TAIL * 1.1, T - TAIL * 0.7);
    const push = on && u > 0 ? Math.sin(clamp((q - 0.4) / 0.5, 0, 1) * Math.PI) : 0; h.pose = [-0.07 * side, 0.09 * side + push * 0.008, 0.02 * side - push * 0.012, 0.3 * side, 0.2 * side, -1.35 * side]; h.left = Math.max(1 - span(t, 0, LEAD * 0.6), span(tail, 0.8, 1));
    if (on) h.feed = { k: span(t, LEAD * 0.4, LEAD), gone: u > 0 && q > 0.78, to: trs(0, -0.05 - 0.09 * (u > 0 ? 1 - there(q, 0, 0.4, 0.8, 1) : 1), 0.05 - 0.05 * push), grip: trs(0, -0.035, 0.02, 0, 0.3), draw: k => { k.rod(0, 0, -0.04, 0.0125, 0.05, [0.78, 0.1, 0.07], GLOSS); k.rod(0, 0, -0.012, 0.0132, 0.012, BRASS, METAL); } };
    if (tail > 0) { p = tail; finish(0.12, 0.88); h.part.pump = there(tail, 0.2, 0.42, 0.62, 0.84); }
  } else if (gun.reload > 0 && H.how === 'break') {      // snapped open, empties over the shoulder, two in, flicked shut
    h.pose = along(p, [[0, 0, 0, 0, 0, 0, 0], [0.16, -0.06, 0.05, 0.03, 0.3, 0.42, -0.22], [0.24, -0.06, 0.035, 0.05, 0.3, 0.3, -0.25], [0.6, -0.07, 0.04, 0.03, 0.32, 0.34, -0.3], [0.69, -0.03, 0.09, 0, 0.1, -0.1, 0.1], [0.76, 0, 0, 0, 0, 0, 0], [1, 0, 0, 0, 0, 0, 0]]);
    h.part.open = there(p, 0.08, 0.2, 0.61, 0.7); h.left = Math.max(1 - span(p, 0.05, 0.2), span(p, 0.9, 1));
    const hinge = mul(trs(0, -0.022, -0.05, 0, -0.72 * h.part.open), trs(0, 0.022, 0.05)); if (p > 0.22 && p < 0.64) h.feed = { k: there(p, 0.24, 0.42, 0.56, 0.64), gone: p > 0.55, to: mul(hinge, trs(0, 0.014, 0.09 - 0.1 * span(p, 0.42, 0.54))), grip: trs(0, -0.03, 0.045, 0, 0.5), draw: k => k.both(s => { k.rod(s * 0.0225, 0, -0.025, 0.0165, 0.055, [0.78, 0.1, 0.07], GLOSS); k.rod(s * 0.0225, 0, 0.006, 0.0175, 0.012, BRASS, METAL); }) };
    finish(0.72, 1);
  } else if (gun.reload > 0 && H.how === 'wheel') {      // cylinder out, muzzle up to tip out the brass, speedloader in, spun and flicked shut
    h.pose = along(p, [[0, 0, 0, 0, 0, 0, 0], [0.12, -0.08, 0.06, -0.04, 0.1, 0.5, -0.3], [0.24, -0.1, 0.09, -0.03, 0.15, 1.05, -0.35], [0.3, -0.1, 0.12, -0.03, 0.15, 1.1, -0.35], [0.42, -0.1, 0.06, 0, 0.35, 0.1, 0.35], [0.6, -0.1, 0.06, 0, 0.35, 0.12, 0.4], [0.68, -0.02, 0.07, -0.04, -0.1, 0.15, -0.45], [0.76, 0, 0, 0, 0, 0, 0], [1, 0, 0, 0, 0, 0, 0]]);
    h.part.swing = there(p, 0.08, 0.17, 0.61, 0.68); h.part.whirl = TAU * 4 * span(p, 0.53, 0.95); h.ammo = p < 0.25 ? slot().ammo : p < 0.5 ? 0 : null;
    if (p > 0.26 && p < 0.6) h.feed = { k: there(p, 0.28, 0.42, 0.53, 0.6), gone: false, to: trs(-0.055, -0.022, 0.12 - 0.06 * span(p, 0.42, 0.5)), grip: trs(-0.01, 0, 0.055, 0, 0.9), draw: k => { k.rod(0, 0, 0.045, 0.024, 0.022, COAL, METAL); k.rod(0, 0, 0.065, 0.01, 0.02, STEEL, METAL, 'hex'); if (p < 0.5) k.row(6, i => { const a = i / 6 * TAU; k.rod(Math.cos(a) * 0.019, Math.sin(a) * 0.019, 0.015, 0.0075, 0.05, BRASS, METAL); }); } };
    finish(0.7, 1, more ? 2 : 1);
  } else if (gun.reload > 0 && H.how === 'clip') {       // rod back, a clip of eight pressed in from above, and mind your thumb
    h.pose = along(p, [[0, 0, 0, 0, 0, 0, 0], [0.14, -0.07, 0.06, 0.06, 0.22, 0.16, 0.42], [0.4, -0.08, 0.065, 0.06, 0.24, 0.14, 0.46], [0.47, -0.08, 0.045, 0.06, 0.24, 0.09, 0.46], [0.56, -0.07, 0.06, 0.05, 0.2, 0.16, 0.36], [0.6, -0.06, 0.055, 0.03, 0.18, 0.1, 0.3], [0.7, 0, 0, 0, 0, 0, 0], [1, 0, 0, 0, 0, 0, 0]]);
    const back = gun.dry ? 1 : span(p, 0.1, 0.16); h.part.charge = back * (1 - span(p, 0.55, 0.585)); h.ammo = p > 0.46 ? null : gun.dry || p > 0.17 ? 0 : undefined; h.left = Math.max(1 - span(p, 0.06, 0.2), span(p, 0.9, 1));
    if (!gun.dry) { h.right = there(p, 0.02, 0.09, 0.17, 0.26); h.knob = [0.045, 0.026, 0.005 + h.part.charge * 0.075]; }
    if (p > 0.18 && p < 0.62) h.feed = { k: there(p, 0.2, 0.36, 0.52, 0.62), gone: p > 0.47, to: trs(0, 0.13 - 0.095 * span(p, 0.38, 0.46) + 0.05 * span(p, 0.48, 0.54), -0.025), grip: trs(-0.036, 0.012, 0.004, -0.85, 0.1), draw: k => { k.row(8, i => { const x = (i % 2 - 0.5) * 0.0105, y = -0.014 + (i >> 1) * 0.0085 + i % 2 * 0.004; k.rod(x, y, 0, 0.0048, 0.055, BRASS, METAL); k.put('cone', trs(x, y, -0.036, 0, -Q90, 0, 0.0042, 0.018, 0.0042), COPPER, METAL); }); k.both(s => k.box(s * 0.0115, -0.001, 0.012, 0.0025, 0.034, 0.034, STEEL, METAL)); k.box(0, -0.001, 0.0285, 0.024, 0.034, 0.0025, STEEL, METAL); } };
    finish(0.64, 1);
  } else if (gun.reload > 0 && H.how === 'front') {      // a rocket down the front, a slap to seat it, and round it goes
    h.pose = along(p, [[0, 0, 0, 0, 0, 0, 0], [0.2, -0.04, 0.0, 0.2, 0.42, 0.34, -0.2], [0.42, -0.04, 0.0, 0.2, 0.42, 0.32, -0.2], [0.47, -0.04, 0.01, 0.24, 0.42, 0.36, -0.2], [0.58, -0.02, 0.05, 0.1, 0.2, 0.2, 0], [0.62, -0.02, 0.02, 0.08, 0.15, 0.1, 0], [0.7, 0, 0, 0, 0, 0, 0], [1, 0, 0, 0, 0, 0, 0]]);
    h.ammo = p < 0.45 ? 0 : null; h.left = Math.max(1 - span(p, 0, 0.12), span(p, 0.92, 1));
    if (p > 0.08 && p < 0.58) h.feed = { k: there(p, 0.1, 0.3, 0.48, 0.58), gone: p > 0.45, to: trs(0, 0.022, -0.72 - 0.16 * (1 - span(p, 0.3, 0.44))), grip: trs(0, -0.045, 0.02, 0, 0.2), draw: k => { k.put('cone', trs(0, 0, 0, 0, -Q90, 0, 0.042, 0.13, 0.042), [0.8, 0.2, 0.15], GLOSS); k.rod(0, 0, 0.09, 0.0425, 0.06, [0.9, 0.85, 0.7], GLOSS); k.rod(0, 0, 0.18, 0.022, 0.14, STEEL, METAL); k.rod(0, 0, -0.067, 0.006, 0.016, BRASS, METAL); } };
    finish(0.64, 1);
  } else if (gun.reload > 0) {                           // everything with a magazine: whip the old one out, slap a new one in, rack it if it ran dry
    const small = S.cls === 'Pistol', heavy = id === 'minigun' ? 0.45 : 1, z = small ? -0.03 : 0.04;
    h.pose = along(p, [[0, 0, 0, 0, 0, 0, 0], [0.11, -0.03, 0.05, z, 0.2, 0.3, -0.5], [0.18, -0.06, 0.08, z, 0.32, 0.36, 0.42], [0.32, -0.07, 0.06, z, 0.3, 0.3, -0.42], [0.48, -0.07, 0.05, z, 0.3, 0.28, -0.42], [0.54, -0.06, 0.085, z, 0.28, 0.4, -0.38], [0.6, -0.05, 0.05, z, 0.2, 0.2, -0.3], [0.7, -0.03, 0.04, z + 0.02, 0.1, 0.16, 0.1], [0.78, 0, 0, 0, 0, 0, 0], [1, 0, 0, 0, 0, 0, 0]]).map((v, i) => v * heavy + (i === 1 ? there(p, 0.02, 0.14, 0.64, 0.78) * (small ? 0.13 : S.tip < 0.6 ? 0.06 : 0.02) : 0));       // held up where you can see it
    h.off = p > 0.14 && p < 0.5; if (h.off && p < 0.46) h.old = (p - 0.14) / 0.32; h.left = Math.max(1 - span(p, 0.04, 0.16), span(p, 0.9, 1)); h.ammo = p > 0.5 ? null : gun.dry ? 0 : undefined;
    if (p > 0.2 && p < 0.6) h.mag = { k: span(p, 0.22, 0.42), seat: span(p, 0.42, 0.5), spin: more ? span(p, 0.24, 0.42) : 0 }; if (h.mag && p > 0.52) h.mag.seat = 1 - span(p, 0.52, 0.56) * 0.6 * (1 - span(p, 0.56, 0.6));
    if (gun.dry && H.how === 'bolt') { const fwd = 1 - span(p, 0.62, 0.69); h.part.pull = fwd; h.part.lift = 1 - span(p, 0.69, 0.75); h.right = there(p, 0.5, 0.6, 0.75, 0.84); h.knob = boltKnob(h.part.lift, fwd).tip; h.left = Math.max(h.left, span(p, 0.6, 0.66) * (1 - span(p, 0.74, 0.78))); }
    if (gun.dry && H.pull && p >= 0.56 && p < 0.8) { h.mag = null; h.part.charge = there(p, 0.61, 0.67, 0.68, 0.71); h.pull = [H.pull[0], H.pull[1], H.pull[2] + h.part.charge * 0.07]; h.reach = there(p, 0.54, 0.6, 0.72, 0.8); }
    if (gun.dry && H.how === 'pistol') h.part.slide = 1 - span(p, 0.61, 0.64);
    if (H.whirl) h.part.whirl = TAU * 2 * span(p, 0.52, 0.9);
    finish(H.how === 'pistol' ? 0.68 : 0.74, 1, 1);
  } else if (gun.bolt > 0 && S.rate > 0.4) {             // between shots
    p = 1 - gun.bolt / gun.pace;
    if (H.how === 'bolt') {                              // up, back, forward, down. The last round leaves it open for the reload
      const shut = slot().ammo > 0, lean = there(p, 0.1, 0.3, 0.74, 0.95), yank = there(p, 0.36, 0.48, 0.55, 0.68); h.part.lift = span(p, 0.25, 0.35) * (shut ? 1 - span(p, 0.69, 0.76) : 1); h.part.pull = span(p, 0.35, 0.47) * (shut ? 1 - span(p, 0.55, 0.68) : 1);
      h.pose = [-0.05 * lean, 0.045 * lean, 0.02 * lean + yank * 0.03, 0.14 * lean, 0.1 * lean + yank * 0.09, 0.42 * lean - yank * 0.1]; h.right = there(p, 0.08, 0.24, 0.76, 0.95); h.knob = boltKnob(h.part.lift, h.part.pull).tip; if (more && shut) finish(0.74, 1);
    } else if (id === 'pump') {
      h.part.pump = there(p, 0.22, 0.38, 0.5, 0.66); if (more) { h.left = 1 - there(p, 0.08, 0.18, 0.8, 0.98); finish(0.14, 0.86); }        // one-handed, now and then
      else { const b = h.part.pump, jolt = there(p, 0.6, 0.68, 0.7, 0.9); h.pose = [-0.03 * b, 0.05 * b - jolt * 0.012, 0.05 * b - jolt * 0.02, 0.1 * b, 0.3 * b - jolt * 0.05, (0.3 * b - jolt * 0.06) * way]; }
    } else if (id === 'rail') { const b = there(p, 0.1, 0.22, 0.5, 0.66); h.part.charge = there(p, 0.22, 0.32, 0.38, 0.44); h.pose = [-0.03 * b, 0.05 * b, 0.02 * b, 0.12 * b, 0.22 * b, -0.35 * b]; if (p < 0.6) { h.pull = [H.pull[0], H.pull[1], H.pull[2] + h.part.charge * 0.08]; h.reach = there(p, 0.05, 0.2, 0.46, 0.6); } else h.left = span(p, 0.9, 1); if (p < 0.05) h.pull = null; finish(0.62, 0.95); }
    else if (id === 'revolver' && gun.pace < S.rate) { h.part.work = there(p, 0.15, 0.7, 0.8, 1); h.pull = [-0.012, 0.062, 0.135 + h.part.work * 0.03]; h.reach = 1; h.pose = [-0.02, -0.02, 0.02, 0, 0, 0.12 * way]; }        // the other hand slapping the hammer back
    else if (id === 'revolver') { h.part.work = there(p, 0.35, 0.65, 0.85, 1); const b = there(p, 0, 0.12, 0.3, 0.8); h.pose = [0, 0.03 * b, 0.03 * b, 0, 0.4 * b, 0.12 * b * way]; }
    else if (id === 'grenade') h.part.whirl = TAU / 6 * (span(p, 0.2, 0.7) - 1);
  }
  return h;
}
function drawHands(cam, H, G) {
  const s = gun.scope, ease = s * s * (3 - 2 * s), v = hypot(me.vx, me.vz), bob = me.ground ? Math.min(1, v / 6) * (1 - ease) : 0;
  const bx = Math.sin(me.step * Math.PI) * 0.012 * bob, by = -Math.abs(Math.cos(me.step * Math.PI)) * 0.014 * bob;
  const S = spec(), id = slot().id;
  // Running: the gun hangs low across you, muzzle to the left, and swings with each stride
  const tote = me.tote * me.tote * (3 - 2 * me.tote) * (1 - ease), beat = Math.sin(me.step * Math.PI), short = S.cls === 'Pistol', swing = tote * Math.min(1, v / 9), one = short ? 0.55 : 1;
  const p = gun.reload > 0 ? 1 - gun.reload / gun.reloadFor : gun.show > 0 ? 1 - gun.show / SHOW : 0, busy = me.climb ? Math.sin(Math.min(1, me.climb.t / me.climb.time) * Math.PI) ** 0.7 : 0, dip = gun.draw / (gun.drawFor || 0.28) + busy * 0.45, loose = 1 - ease;
  if (me.cig > 0 && !scoped()) {                          // hanging out of the corner of your mouth
    const len = 0.03 + 0.05 * me.cig / config.rush.time, C = mul(cam, trs(-0.035, -0.112 + by * 0.4, -0.17, 0.22, 0.12, 0)), at = (m, z, rad, l, c, e) => H.cyl.add(mul(C, m(trs(0, 0, z, 0, Math.PI / 2, 0, rad, l, rad))), ...c, e), same = m => m;
    at(same, 0, 0.0052, 0.03, [0.93, 0.6, 0.3], 0.1); at(same, -0.015 - len / 2, 0.005, len, [0.97, 0.97, 0.95], 0.15);
    const drag = 0.6 + 0.4 * Math.sin(clock * 1.6); at(same, -0.018 - len, 0.0053, 0.008, [1, 0.35 + drag * 0.2, 0.1], 1);
    G.sphere.add(mul(C, trs(0, 0, -0.02 - len, 0, 0, 0, 0.012)), 1, 0.4, 0.1, 0.5 * drag);
    for (let i = 0; i < 44; i++) { const k = (clock * 0.3 + i / 44) % 1, w = 0.0011 + 0.0034 * k * (1 - k * k); H.sphereFar.add(mul(C, trs(Math.sin(k * 9 - clock * 1.5) * 0.013 * k, k * 0.13, -0.022 - len - k * 0.03, 0, 0, 0, w, w * 1.9, w)), 0.8, 0.82, 0.87, 0.6); }
  }
  if (me.sip > 0 && !scoped()) {
    const k = Math.sin(clamp(1 - me.sip, 0, 1) * Math.PI), B = mul(cam, trs(-0.03, lerp(-0.5, -0.1, k), -0.36, 0, lerp(0.2, 1.75, k), 0, 0.42));
    drawSupply(B, 'drink', H); drawFist(mul(B, trs(0, -0.1, 0, 0, 0, 0, 2.6)), H, -1, 0.042, [-0.1, -0.2, 0.22]);
  }
  if (!scoped()) {
    const mini = id === 'minigun', M = mul(cam, trs(lerp(mini ? 0.2 : 0.24, -(S.eyeX || 0), ease) + bx + me.lagX * loose - tote * (short ? 0.08 : 0.07) + beat * swing * 0.035, lerp(mini ? -0.33 : -0.23, -(S.eye || 0.1), ease) + by - dip * 0.3 - me.lagY * loose + Math.sin(clock * 1.6) * 0.003 * loose - tote * (short ? 0.03 : 0.085) - Math.abs(beat) * swing * 0.028, lerp(mini ? -0.78 : -0.66, -0.3, ease) + me.jolt * 1.6 + tote * 0.1,
      lerp(0.045, 0, ease) + me.lagX * 1.6 * loose + tote * 0.85 * one + beat * swing * 0.07, me.jolt * lerp(1.9, 0.35, ease) - dip * 0.8 - me.lagY * 1.5 * loose - tote * (short ? 0.62 : 0.42) + Math.abs(beat) * swing * 0.05, tote * 0.3 * one + me.lagX * 2.4 * loose + me.low * 0.4 * loose + me.twist * lerp(1, 0.4, ease)));
    const h = gun.show > 0 ? { ...IDLE, pose: swag(S, p), left: 0, loose: true } : handle(S, id, p), twirl = dip * dip * 2.2 * (S.cls === 'Pistol' ? 2.5 : 1), about = m => mul(trs(0, -0.06, 0.1), mul(m, trs(0, 0.06, -0.1)));
    const calmer = 1 - ease * 0.8, [ax, ay, az, yw, pt, rl] = h.pose.map(v => v * calmer), P = mul(M, about(trs(ax, ay, az, yw, pt, rl + twirl))), spun = mul(P, about(trs(0, 0, 0, h.turn, h.flip, h.roll))), hand = h.loose ? M : P;       // your hands go with the gun, but not round with its spins
    const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t)), LEFT = [-0.16, -0.24, 0.32], fist = (m, s, ...a) => drawFist(m, H, s, 0.021, s < 0 ? LEFT : [0.12, -0.2, 0.25], ...a);
    gun.port = mul(M, trs(0, 0, 0));
    const tier = slot().tier || slot().gild || 1; drawGun(spun, id, H, { tier, ...h.part, turn: (gun.turn || 0) + (h.part.whirl || 0), ammo: h.ammo === undefined ? slot().ammo : h.ammo ?? undefined, kick: Math.exp(-(clock - me.shotAt) / clamp(S.rate * 0.5, 0.03, 0.14)), magazine: h.off ? 'off' : '' });
    if (h.old >= 0) { const q = h.old; drawGun(mul(P, HANDLING[id].how === 'pistol' ? trs(0, -q * 0.25 - q * q * 0.7, 0, 0, q * 0.9) : trs(-q * 0.5, -q * 0.12 - q * q * 0.8, -q * 0.1, q * 2, 0, q * -4)), id, H, { tier, magazine: 'only' }); }       // the empty one, slung out sideways
    // The working hand leaves the grip only to throw the bolt
    const grip = mul(hand, mini ? trs(0, 0.008, 0.29) : trs(0, -0.083, 0.133, 0, -LEAN)); fist(h.right ? mix(grip, mul(P, trs(...h.knob, 0, 0.1, -0.5)), h.right) : grip, 1, !mini && (!h.right || h.right < 0.3));
    const low = mul(M, trs(-0.17, -0.5, 0.02, 0.3, -0.4, 0.5)), fore = mini ? mul(P, trs(0, 0.128, -0.078, 0, -Q90)) : mul(P, trs(0, S.shell === 'rocket' ? -0.075 : -0.062, id === 'pump' ? -0.35 + h.part.pump * 0.11 : -0.27, 0, -0.12));
    const fling = saber.state === 'out' && saber.t < 0.24 ? Math.sin(saber.t / 0.24 * Math.PI) : 0;
    const cut = clamp((clock - (saber.slashAt ?? -9)) / 0.42, 0, 1), swing2 = 1 - (1 - Math.min(1, cut * 1.7)) ** 3;
    if (net?.calls) drawCalling(cam, H, G);
    else if (cut < 1) {                                  // the katana, across you and out to the left
      const down = Math.max(0, cut - 0.65) / 0.35, B = mul(mul(trs(lerp(0.14, -0.34, swing2), lerp(-0.3, -0.21, swing2) - down * 0.45, -0.55, lerp(-0.9, 0.7, swing2), 0.12, 0), trs(0, 0, 0, 0, -Q90, 0)), trs(0, 0, 0, Q90));
      const K = mul(cam, B), e = [-0.3 - B[12], -0.62 - B[13], 0.05 - B[14]]; drawThrown(K, 'katana', H, G); drawFist(K, H, -1, 0.02, [0, 4, 8].map(k => (e[0] * B[k] + e[1] * B[k + 1] + e[2] * B[k + 2]) * 0.8));        // the elbow stays down by your side
    }
    else if (fling) drawFist(mul(cam, trs(-0.34 + fling * 0.16, -0.5 + fling * 0.3, -0.45 - fling * 0.3, -0.2, -0.5, 0.3)), H, -1, 0.024, [-0.09, -0.24, 0.2]);       // the other hand flings whatever you throw
    else if (me.climb) {                                 // a hand on the ledge, going down past you as you rise
      const q = me.climb.t / me.climb.time, y = clamp(me.climb.h - cam[13], -0.2, 0.08) - q * q * 0.3; drawFist(mul(cam, trs(-0.16, y, -0.5 + q * 0.12, -0.25, -1.1, 0.15)), H, -1, 0.024, [-0.1, -0.2, 0.24]);
    } else if (me.wall && !h.mag && !h.feed && !h.pull && me.lean < -0.06) {      // or on the wall beside you
      const pat = Math.sin(me.step * Math.PI); drawFist(mul(cam, trs(-0.42, -0.12 + pat * 0.02, -0.55 + pat * 0.05, 0.5, 0.5, 0.5)), H, -1, 0.024, [-0.02, -0.28, 0.2]);
    } else if (h.mag) {                                    // brings up a fresh magazine
      const { k, seat, spin } = h.mag, m = mix(low, mul(P, trs(0, -0.13 * (1 - seat), 0)), k), [y, z] = HANDLING[id].hold; if (k > 0.02 && h.off) drawGun(mul(m, mul(trs(0, y / 2, z), mul(trs(0, spin * (1 - spin) * 0.5, 0, 0, spin * TAU), trs(0, -y / 2, -z)))), id, H, { tier, magazine: 'only' });
      if (k > 0.02) fist(mul(m, trs(0, y - (spin * (1 - spin)) * 0.35, z)), -1);
    } else if (h.feed) {                                 // or loose rounds
      const m = mix(low, mul(P, h.feed.to), h.feed.k); if (!h.feed.gone) h.feed.draw(toolkit(m, H)); fist(mul(m, h.feed.grip), -1);
    } else if (h.pull) fist(mix(low, mul(P, trs(h.pull[0], h.pull[1], h.pull[2])), h.reach), -1);
    else if (S.cls !== 'Pistol' && h.left > 0.02 && !(me.sip > 0)) drawFist(h.left < 1 ? mix(low, fore, h.left) : fore, H, -1, 0.021, mini ? [-0.27, -0.34, -0.2] : LEFT);       // and otherwise steadies the gun
    gun.out = asSeen(cam, M); if (flash > 0) for (const r of (S.spray === 'laser' ? [0.03] : [0.05, 0.12]).map(r => r * narrow)) G.sphere.add(mul(gun.out, trs(0, 0.012, -S.tip, 0, 0, 0, r * flash, r * flash, r * 1.7 * flash)), ...(S.glow || [1, 0.75, 0.35]), 0.9);
  }
}

/* Red dot sights: how far back each sits, what it stands on, the shape floating in it, its colour, and how much bigger it is than usual. Everything that hits the moment
   you fire has one, apart from the M1 Garand and the double barrel, and the snipers, which have scopes */
const RED = [1, 0.14, 0.08], GREEN = [0.2, 1, 0.3], AMBER = [1, 0.55, 0.08], CYAN = [0.25, 0.85, 1];
const RETICLES = {
  sidearm: [0.1, 'dot', RED], revolver: [0.06, 'chevron', RED], burst: [0.1, 'corners', RED], heavy: [0.1, 'dot', AMBER], tactical: [0.02, 'ring', RED, 1.25], smg: [0.02, 'ticks', RED], rifle: [0.02, 'cross', GREEN], pump: [0.02, 'ring', AMBER, 1.25], sweeper: [0.05, 'notched', AMBER, 1.4],
  laser: [-0.03, 'dot', GREEN], rocket: [, 'cross', AMBER]                             // in its own scope
};
/* What you see in the sight. Its size is where the shots can really go, so it opens up as the gun gets hot. narrow: how much bigger
   the world looks than your hands do */
function drawReticle(cam, G, narrow) {
  const id = slot().id, Z = RETICLES[id], on = clamp((gun.scope - 0.55) / 0.35, 0, 1); if (!Z || on <= 0 || gun.reload > 0 || gun.draw > 0 || me.climb || gun.show > 0) return;
  const S = spec(), D = 0.5, u = 0.00055, R = Math.max(u * 6, Math.tan(looseness(S, gun.scope, heatNow(S, id))) * narrow * D), c = Z[2], glow = 0.85 * on, faint = 0.5 * on;
  const bar = (x, y, w, h, roll = 0, g = glow) => G.box.add(mul(cam, trs(x, y, -D, 0, 0, roll, w, h, 0.0002)), ...c, g), dot = r => G.sphere.add(mul(cam, trs(0, 0, -D, 0, 0, 0, r, r, 0.0002)), ...c, glow);
  // Hairlines: a fine point to aim with, and fainter marks for where shots can stray to
  const ring = (r, from = 0, to = TAU) => { const n = Math.max(6, Math.round(36 * (to - from) / TAU)), step = (to - from) / n; for (let i = 0; i < n; i++) { const a = from + (i + 0.5) * step; bar(Math.cos(a) * r, Math.sin(a) * r, u, r * step * 1.08, a, faint); } };
  const spokes = (r, l) => { for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, m = r + l / 2; bar(Math.cos(a) * m, Math.sin(a) * m, l, u, a, faint); } };
  dot(u * 1.25);
  switch (Z[1]) {
    case 'dot': if (R > u * 9) ring(R); break;
    case 'chevron': for (const s of [-1, 1]) bar(s * u * 2.6, -R - u, u * 7, u, s * -0.8); break;
    case 'corners': for (const x of [-1, 1]) for (const y of [-1, 1]) { bar(x * (R - u * 1.5), y * R, u * 3.5, u, 0, faint); bar(x * R, y * (R - u * 1.5), u, u * 3.5, 0, faint); } break;
    case 'ticks': for (const s of [-1, 1]) bar(s * (R + u * 3), 0, u * 5, u); bar(0, -R - u * 3, u, u * 5); break;
    case 'cross': spokes(R, u * 6); break;
    case 'wide': ring(R); spokes(R + u * 2, u * 4); break;
    case 'ring': ring(R); break;
    case 'notched': for (let i = 0; i < 4; i++) ring(R, i * Math.PI / 2 + 0.35, (i + 1) * Math.PI / 2 - 0.35); break;
    case 'diamond': for (const x of [-1, 1]) for (const y of [-1, 1]) bar(x * u * 3, y * u * 3, u * 6, u, x * y * -Math.PI / 4, faint); break;
  }
}
