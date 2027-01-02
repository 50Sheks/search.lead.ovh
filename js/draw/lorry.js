/* Draws Slopulus Maximus, folding up into a bin lorry and back */
'use strict';

// Slopulus: a bin lorry that stands up
function drawLorry(M, q, L) {
  const T = TYPES[q.type], flat = Math.PI / 2, walk = q.phase || 0, st = q.st || 0, { p: lp, hit, dip, fresh } = motion(q), { put, clay, eye, rope, near, close } = dressed(M, q, L, T, m => m, 1), BLACK = [0.06, 0.06, 0.08], CHROME = [0.75, 0.77, 0.8];
  // Every panel has a place on the lorry and a place on the robot, and slides between the two
  const k0 = q.morph ?? 1, k = k0 * k0 * (3 - 2 * k0), MUD = T.coat, CREAM = [0.86, 0.8, 0.62], RUST = [0.62, 0.3, 0.12], SLIME = T.scarf, STEEL = [0.34, 0.36, 0.38], HAZARD = [0.95, 0.65, 0.08], SEAM = dim(MUD, 0.55);
  const mix = (a, b) => a.map((v, i) => lerp(v, b[i], k)), pose = (a, b) => { const v = mix(a, b); return trs(v[0], v[1], v[2], 0, v[3] || 0, v[4] || 0); };
  const box = (P, x, y, z, w, h, l, c, e) => put('box', mul(P, trs(x, y, z, 0, 0, 0, w, h, l)), c, e), pipe = (P, a, b, r, c = CHROME, e = MAT.metal) => put('cyl', mul(P, between(a, b, r)), c, near ? e : 0);
  const stride = k * Math.sin(walk), lift = s => q.state === 'stomp' && s > 0 ? Math.sin(Math.min(1, st / 1.05) * Math.PI) * 2.6 : k * Math.max(0, Math.cos(walk) * s) * 0.7;
  const hop = pose([0, 2.45, -1.4, 0], [0, 7.3, 0, -flat]);                                  // the hopper becomes the chest
  const bolts = (P, w, h, z, n) => { if (near) for (const s of [-1, 1]) for (let i = 0; i < n; i++) { put('hex', mul(P, trs(s * w, (i / (n - 1) - 0.5) * h, z, 0, flat, 0, 0.05, 0.05, 0.05)), STEEL, MAT.metal); put('hex', mul(P, trs((i / (n - 1) - 0.5) * w * 2, s * h / 2, z, 0, flat, 0, 0.05, 0.05, 0.05)), STEEL, MAT.metal); } };
  // An armour plate with its corners cut off, a seam round it and a raised middle
  const plate = (P, x, y, z, w, h, d, c, inner = dim(c, 0.82)) => { if (!near) { box(P, x, y, z, w, h, d, c); return; } box(P, x, y, z, w, h * 0.78, d, c); box(P, x, y, z, w * 0.8, h, d, c); box(P, x, y, z + d * 0.12, w * 0.74, h * 0.7, d, inner); box(P, x, y, z, w * 0.99, 0.05, d * 1.03, SEAM); };
  if (near) {                                          // rams, hoses, grilles, rust streaks and a number plate
    for (const s of [-1, 1]) {
      for (let i = 0; i < 6; i++) box(hop, s * 1.71, -0.35, -1.65 + i * 0.66, 0.09, 1.7, 0.1, STEEL, MAT.metal);
      for (const z of [-1, 1.1]) { pipe(hop, [s * 1.3, 1.62, z - 0.75], [s * 1.3, 1.62, z + 0.75], 0.12); pipe(hop, [s * 1.3, 1.62, z + 0.15], [s * 1.3, 1.62, z + 0.85], 0.18, RUST); put('sphere', mul(hop, trs(s * 1.3, 1.62, z - 0.78, 0, 0, 0, 0.19)), STEEL, MAT.metal); }
      for (let i = 0; i < 5; i++) box(hop, s * 1.735, -0.9 + (i * 0.37) % 0.6, -1.5 + i * 0.72, 0.02, 0.5 + (i % 3) * 0.2, 0.12, RUST);
      for (let i = 0; i < 9; i++) { const a = i / 8 * Math.PI, b = (i + 1) / 8 * Math.PI; if (i < 8) pipe(hop, [s * (0.9 + Math.sin(a) * 0.35), -1.6 - Math.sin(a) * 0.14, -1.5 + i * 0.3], [s * (0.9 + Math.sin(b) * 0.35), -1.6 - Math.sin(b) * 0.14, -1.2 + i * 0.3], 0.07, BLACK, MAT.wet); }
    }
    for (let i = 0; i < 7; i++) box(hop, 0, 1.55, -1.7 + i * 0.55, 2.2, 0.08, 0.16, STEEL, MAT.metal); bolts(hop, 1.62, 2.8, 2.1, 7);
    for (const x of [-1.62, 1.62]) for (const y of [-1.42, 1.42]) pipe(hop, [x, y, -2.05], [x, y, 2.05], 0.12, SEAM, 0);
    for (let i = 0; i < 8; i++) put('box', mul(hop, trs(-1.2 + i * 0.34, -1.55, 1.45, 0, 0, 0.6, 0.14, 0.05, 0.5)), i % 2 ? BLACK : HAZARD);
  }
  box(hop, 0, 0, 0, 3.4, 3, 4.2, MUD); for (const z of [-1.4, 0, 1.4]) box(hop, 0, 0, z, 3.55, 3.12, 0.18, RUST);
  box(hop, 0, -1.52, -0.3, 2.2, 0.1, 2.4, BLACK); for (let i = 0; i < 5; i++) put('sphere', mul(hop, trs(-0.8 + i * 0.4, -1.55, -0.9 + (i * 0.37) % 0.8, 0, 0, 0, ...[0.36, 0.2, 0.45].map(v => v * (0.25 + 0.75 * fresh)))), SLIME, 0.2 + dip * 0.6);        // brewing more
  if (near) for (let i = 0; i < 10; i++) put('sphere', mul(hop, trs(-0.95 + (i * 0.73) % 1.9, -1.62 - Math.max(0, Math.sin(clock * 2 + i * 1.7)) * 0.08, -1.25 + (i * 0.47) % 1.9, 0, 0, 0, 0.09 + (i % 3) * 0.04)), SLIME, 0.45);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) box(hop, s * 1.72, 0.9, -1.5 + i, 0.06, 0.3, 0.5, i % 2 ? BLACK : HAZARD);
  const cab = pose([0, 1.95, 2.6, 0], [0, 4.6, 0.1, 0]);                                    // the cab becomes the hips
  if (near) { for (let i = 0; i < 6; i++) box(cab, 0, -0.18 - i * 0.075, 0.965, 1.5, 0.035, 0.05, BLACK); box(cab, 0, -0.76, 1.08, 0.9, 0.2, 0.03, [0.95, 0.8, 0.15]); for (let i = 0; i < 6; i++) box(cab, -0.3 + i * 0.12, -0.76, 1.1, 0.05, 0.12, 0.02, BLACK); for (const s of [-1, 1]) { put('capsule', mul(cab, trs(s * 0.55, 0.32, 1, 0, 0, s * 0.9, 0.022, 0.9, 0.022)), BLACK); pipe(cab, [s * 1.45, 0.75, 0.8], [s * 1.62, 0.5, 0.85], 0.035, BLACK); box(cab, s * 1.64, 0.4, 0.82, 0.26, 0.55, 0.12, BLACK, MAT.wet); box(cab, s * 1.46, -0.05, 0, 0.03, 1.6, 1.1, dim(CREAM, 0.85)); box(cab, s * 1.475, 0.45, 0, 0.02, 0.6, 0.85, [0.1, 0.14, 0.18], MAT.wet); box(cab, s * 1.48, -0.1, -0.35, 0.05, 0.06, 0.25, CHROME, MAT.metal); put('cyl', mul(cab, trs(s * 0.8, 1.08, 0.4, 0, 0, 0, 0.19, 0.08, 0.19)), BLACK); put('sphere', mul(cab, trs(s * 0.8, 1.14, 0.4, 0, 0, 0, 0.16, 0.2, 0.16)), [1, 0.5, 0.05], Math.sin(clock * 9 + s) > 0 ? 1 : 0.2); pipe(cab, [s * 1.35, 0.05, -1], [s * 1.35, 1.6, -1], 0.12); pipe(cab, [s * 1.35, 1.6, -1], [s * 1.35, 1.85, -1.18], 0.12); for (let i = 0; i < 5; i++) put('torus', mul(cab, trs(s * 1.35, 0.3 + i * 0.22, -1, 0, 0, 0, 0.14, 0.16, 0.14)), STEEL, MAT.metal); } }
  box(cab, 0, 0, 0, 2.9, 2.1, 1.9, CREAM); box(cab, 0, 0.4, 0.93, 2.5, 0.8, 0.1, [0.12, 0.16, 0.2], near ? MAT.wet : 0); box(cab, 0, -0.75, 0.97, 3, 0.35, 0.2, STEEL, near ? MAT.metal : 0);
  for (const s of [-1, 1]) { put('sphere', mul(cab, trs(s * 1.05, -0.35, 0.96, 0, 0, 0, 0.24, 0.24, 0.12)), [1, 0.9, 0.6], 0.9); if (near) put('torus', mul(cab, trs(s * 1.05, -0.35, 0.98, 0, flat, 0, 0.26, 0.3, 0.26)), CHROME, MAT.metal); }
  const wheel = (P, x, y, z) => {
    const at = (mesh, a, c, e) => put(mesh, mul(P, a), c, e); at('cyl', trs(x, y, z, 0, 0, flat, near ? 0.68 : 0.72, 0.5, near ? 0.68 : 0.72), BLACK); at('cyl', trs(x, y, z, 0, 0, flat, 0.34, 0.54, 0.34), CREAM); if (!near) return;
    for (const i of [-1, 1]) { at('torus', trs(x + i * 0.17, y, z, 0, 0, flat, 0.64, 0.62, 0.64), BLACK); at('torus', trs(x + i * 0.26, y, z, 0, 0, flat, 0.36, 0.3, 0.36), CHROME, -4); at('sphere', trs(x + i * 0.27, y, z, 0, 0, 0, 0.07, 0.13, 0.13), CHROME, -4); }
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; for (const n of [-1, 1]) at('box', mul(trs(x + n * 0.12, y + Math.cos(a + n * 0.1) * 0.71, z + Math.sin(a + n * 0.1) * 0.71, 0, a, 0), trs(0, 0, 0, n * 0.4, 0, 0, 0.26, 0.09, 0.12)), BLACK); if (i < 8) for (const n of [-1, 1]) at('hex', trs(x + n * 0.275, y + Math.cos(i * 0.785) * 0.22, z + Math.sin(i * 0.785) * 0.22, 0, 0, flat, 0.04, 0.05, 0.04), STEEL, -4); }
  };
  for (const s of [-1, 1]) {
    const up = lift(s), step = stride * s * 1.1;
    const thigh = pose([s * 0.95, 1.1, -2.6, flat], [s * 1.05, 3.2 + up * 0.8, step * 0.4 + up * 0.35, -stride * s * 0.3 - up * 0.2]); box(thigh, 0, 0, 0, 1.05, 2.3, 1.15, STEEL, near ? MAT.metal : 0); box(thigh, 0, -0.9, 0.1, 1.2, 0.5, 1.3, RUST); plate(thigh, 0, 0.25, 0.55, 0.85, 1.2, 0.16, MUD);
    const shin = pose([s * 0.95, 1.1, -0.4, flat], [s * 1.1, 1.3 + up, step + up * 0.5, 0]); bolts(shin, 0.6, 1.8, 0.76, 5);
    if (near) { pipe(thigh, [s * 0.62, -1.1, -0.2], [s * 0.62, 0.55, -0.2], 0.1); pipe(thigh, [s * 0.62, -0.2, -0.2], [s * 0.62, 0.7, -0.2], 0.15, RUST); for (let i = 0; i < 4; i++) put('torus', mul(thigh, trs(0, 0.9 - i * 0.12, 0, 0, 0, 0, 0.62, 0.7, 0.66)), BLACK); put('cyl', mul(shin, trs(0, 1.1, 0.1, 0, 0, flat, 0.42, 1.3, 0.42)), STEEL, MAT.metal); for (const n of [-1, 1]) put('hex', mul(shin, trs(n * 0.68, 1.1, 0.1, 0, 0, flat, 0.24, 0.1, 0.24)), CHROME, MAT.metal); box(shin, 0, 0.35, 0.78, 0.8, 0.9, 0.06, RUST); for (let i = 0; i < 4; i++) box(shin, 0, 0.05 + i * 0.2, 0.82, 0.6, 0.06, 0.04, BLACK); for (let i = -1; i < 2; i++) box(shin, i * 0.5, -1.12, 1.52, 0.42, 0.36, 0.14, STEEL, MAT.metal); }
    box(shin, 0, 0.1, 0, 1.45, 2.1, 1.5, MUD); box(shin, 0, -1.05, 0.35, 1.6, 0.5, 2.3, CREAM); wheel(shin, s * 0.75, 0.1, -0.55);
    const reach = q.state === 'spew' ? -1.1 : dip * -1.5, swing = -stride * s * 0.35 + reach;
    const arm = pose([s * 1.8, 2.7, -2.1, flat], [s * 2.35, 7.7, swing * -0.5, swing]); box(arm, 0, 0, 0, 0.95, 2.4, 1.05, STEEL, near ? MAT.metal : 0); plate(arm, s * 0.36, 0.2, 0, 0.4, 1.6, 0.9, MUD);
    const shoulder = pose([s * 1.6, 0.75, -2.9, 0], [s * 2.3, 9, 0, 0]); box(shoulder, 0, 0, 0, 0.6, 0.6, 0.6, RUST); wheel(shoulder, s * 0.35, 0, 0);
    const fore = pose([s * 1.8, 2.7, 0.4, flat], [s * 2.5, 5.5 - reach * 0.9, 0.7 - reach * 1.1, swing - 0.45]); bolts(fore, 0.48, 2.1, 0.61, 5); if (near) { for (const x of [-0.3, 0.3]) pipe(arm, [x, -0.9, 0.56], [x, 1.1, 0.56], 0.08); put('cyl', mul(fore, trs(0, 1.2, 0, 0, 0, flat, 0.4, 1.1, 0.4)), STEEL, MAT.metal); for (let i = 0; i < 3; i++) box(fore, 0, 0.15 + i * 0.28, 0.63, 0.7, 0.12, 0.06, BLACK); } box(fore, 0, 0, 0, 1.15, 2.4, 1.2, MUD); box(fore, 0, -0.6, 0, 1.25, 0.25, 1.3, HAZARD); if (near) for (let i = 0; i < 4; i++) put('box', mul(fore, trs(-0.45 + i * 0.3, -0.6, 0.645, 0, 0, 0.5, 0.12, 0.27, 0.03)), BLACK);
    if (k > 0.5) for (let i = 0; i < 7; i++) { const F = mul(fore, trs(-0.5 + i * 0.165, -1.2, 0.1 + (i % 2) * 0.25, 0, -0.15 - Math.sin(clock * 3 + i) * 0.12)); if (near) { box(F, 0, -0.2, 0, 0.13, 0.4, 0.17, CREAM); put('cyl', mul(F, trs(0, -0.42, 0, 0, 0, flat, 0.08, 0.14, 0.08)), STEEL, MAT.metal); const E = mul(F, trs(0, -0.42, 0, 0, 0.45)); box(E, 0, -0.2, 0, 0.12, 0.36, 0.15, CREAM); box(E, 0, -0.4, 0, 0.09, 0.1, 0.11, STEEL, MAT.metal); } else box(F, 0, -0.35, 0, 0.12, 0.75, 0.16, CREAM); }     // seven fingers. it's fine
    wheel(pose([s * 1.6, 0.75, 2.6, 0], [s * 1.65, 4.3, -0.5, 0]), 0, 0, 0);
  }
  const head = pose([0, 2.7, -0.4, 0], [0, 10.1, 0.15, 0]), out = clamp(k * 2 - 1, 0, 1);      // an old telly
  if (out > 0) {
    put('cyl', trs(0, 9.35, 0, 0, 0, 0, 0.4, 0.6, 0.4), STEEL, near ? MAT.metal : 0); if (near) for (let i = 0; i < 4; i++) put('torus', trs(0, 9.12 + i * 0.13, 0, 0, 0, 0, 0.42, 0.3, 0.42), BLACK);
    box(head, 0, 0, 0, 2, 1.65, 1.4, CREAM); box(head, 0, 0, -0.85, 1.4, 1.1, 0.5, STEEL); box(head, -0.12, 0.05, 0.7, 1.5, 1.2, 0.08, [0.05, 0.13, 0.06], 0.5);
    if (near) { for (const n of [-1, 1]) { put('capsule', mul(head, trs(-0.12 + n * 0.76, 0.05, 0.72, 0, 0, 0, 0.07, 1.3, 0.07)), dim(CREAM, 0.6)); put('capsule', mul(head, trs(-0.12, 0.05 + n * 0.61, 0.72, 0, 0, flat, 0.07, 1.6, 0.07)), dim(CREAM, 0.6)); for (let i = 0; i < 5; i++) box(head, n * 1.01, 0.3 - i * 0.13, -0.1, 0.03, 0.05, 0.8, BLACK); } for (let i = 0; i < 9; i++) box(head, -0.12, -0.48 + i * 0.133, 0.745, 1.42, 0.012, 0.006, [0.02, 0.06, 0.03]); for (let i = 0; i < 4; i++) box(head, 0.82, -0.2 - i * 0.09, 0.71, 0.16, 0.03, 0.02, BLACK); box(head, 0, -0.76, 0.71, 0.5, 0.06, 0.02, GOLD, MAT.metal); }
    const cross = q.awake ? 0.45 : 0, blink = Math.sin(clock * 1.7) > 0.97 ? 0.1 : 1;
    for (const s of [-1, 1]) { put('box', mul(head, trs(-0.12 + s * 0.36, 0.22, 0.76, 0, 0, -s * cross, 0.34, 0.2 * blink, 0.04)), SLIME, 1); put('cyl', mul(head, trs(s * 0.4, 1.15, 0, 0, 0, -s * 0.5, 0.03, 0.9, 0.03)), CHROME, near ? MAT.metal : 0); put('sphere', mul(head, trs(s * 0.62, 1.55, 0, 0, 0, 0, 0.09)), RUST); }
    for (let i = 0; i < 5; i++) box(head, -0.52 + i * 0.2, -0.27 + (q.state === 'spew' ? Math.sin(clock * 30 + i) * 0.08 : i % 2 * 0.07), 0.76, 0.17, 0.1, 0.04, SLIME, 1);
    for (const y of [0.35, 0.05]) { put('cyl', mul(head, trs(0.82, y, 0.72, 0, flat, 0, 0.09, 0.08, 0.09)), BLACK); if (near) box(head, 0.82, y + 0.03, 0.765, 0.02, 0.08, 0.02, CREAM); }
  }
}
