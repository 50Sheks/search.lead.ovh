/* Trees, rocks and undergrowth. Everything here is given the kit from dress in buildings.js: the map's dice and colours, and the ways
   to add things to it */
'use strict';

// Everything tall that stands about in the open, by name. Each is told where and how big, and says how wide and high it is to bump into
const tallThings = ({ rnd, B, TOP, CAP, BARK, add }) => ({
  pines(x, z, s) {
    const y = terrain(x, z) - 0.2, thin = rnd(0.78, 1.08), n = 5, snowy = W.biome === 'arctic', k = rnd(0.85, 1.12);
    add('cyl', trs(x, y + 0.7 * s, z, 0, 0, 0, 0.16 * s, 1.7 * s, 0.16 * s), 0.29, 0.2, 0.16, MAT.bark); add('spike', trs(x, y + 0.25 * s, z, rnd(0, 6), 0, 0, 0.3 * s, 0.6 * s, 0.3 * s), 0.26, 0.18, 0.14, MAT.bark);
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), w = lerp(1.55, 0.5, t) * s * thin, h = lerp(1.35, 1.15, t) * s, cy = y + (1.45 + i * 0.72) * s, turn = rnd(0, 6), q = k * lerp(0.82, 1.12, t);
      add('fir', trs(x, cy, z, turn, rnd(-0.03, 0.03), 0, w, h, w), ...W.leaf.map(v => v * q), MAT.leaves);
      if (snowy) add('fir', trs(x, cy + 0.1 * s, z, turn, 0, 0, w * 0.86, h * 0.9, w * 0.86), ...CAP); else if (i % 2) add('fir', trs(x, cy + 0.07 * s, z, turn + 0.3, 0, 0, w * 0.84, h * 0.92, w * 0.84), ...W.leaf.map(v => v * q * 1.3), MAT.leaves);
    }
    return { r: 0.45 * s, h: 4.5 * s };
  },
  crystals(x, z, s) {
    const y = terrain(x, z), c = W.block.map(v => v * 0.9);
    for (let i = 0; i < 7; i++) {
      const q = i ? rnd(0, TAU) : 0, lean = i ? rnd(0.3, 0.75) : 0, h = (i ? rnd(1, 2.4) : 3.6) * s, w = (i ? rnd(0.16, 0.3) : 0.36) * s, k = rnd(0.85, 1.15), M = trs(x, y - 0.3, z, q, lean, 0);
      add('hex', mul(M, trs(0, h * 0.36, 0, 0, 0, 0, w, h * 0.72, w)), ...c.map(v => v * k), 0.3); add('spike', mul(M, trs(0, h * 0.86, 0, 0, 0, 0, w, h * 0.28, w)), ...c.map(v => v * k * 1.15), 0.45);
    }
    for (let i = 0; i < 3; i++) { const q = rnd(0, TAU); add('rock', trs(x + Math.cos(q) * 0.6 * s, y, z + Math.sin(q) * 0.6 * s, q, 0, 0, 0.42 * s, 0.35 * s, 0.4 * s), ...B.rock, MAT.concrete); }
    add('sphere', trs(x, y, z, 0, 0, 0, 0.95 * s, 0.22 * s, 0.95 * s), ...TOP);
    return { r: 0.5 * s, h: 3.2 * s };
  },
  snowmen(x, z, s) {
    const y = terrain(x, z), face = Math.atan2(W.start.x - x, W.start.z - z), M = trs(x, y, z, face, 0, 0, s);
    const put = (mesh, m, ...c) => add(mesh, mul(M, m), ...c);
    for (const [h, q] of [[0.6, 0.85], [1.65, 0.62], [2.45, 0.42]]) put('sphere', trs(0, h, 0, 0, 0, 0, q), ...TOP);
    put('cone', trs(0, 2.45, 0.55, 0, Math.PI / 2, 0, 0.07, 0.4, 0.07), 1, 0.5, 0.12);
    for (const q of [-1, 1]) { put('sphere', trs(q * 0.15, 2.58, 0.37, 0, 0, 0, 0.05), 0.05, 0.05, 0.07); put('cyl', trs(q * 0.85, 1.9, 0, 0, 0, q * -1.1, 0.03, 0.9, 0.03), 0.25, 0.18, 0.15); }
    put('cyl', trs(0, 2.1, 0, 0, 0, 0, 0.46, 0.14, 0.46), ...W.species[0].scarf, MAT.knit); put('soft', trs(0.22, 1.86, 0.44, 0, -0.2, 0.15, 0.14, 0.46, 0.06), ...W.species[0].scarf, MAT.knit);
    for (const Y of [1.4, 1.65, 1.9]) put('sphere', trs(0, Y, 0.58 + (Y > 1.8 ? -0.04 : 0), 0, 0, 0, 0.05), 0.06, 0.06, 0.07); for (let i = -2; i <= 2; i++) put('sphere', trs(i * 0.07, 2.27 + Math.abs(i) * 0.02, 0.385, 0, 0, 0, 0.026), 0.06, 0.06, 0.07);
    put('cyl', trs(0, 2.8, 0, 0, 0, 0, 0.44, 0.04, 0.44), 0.07, 0.07, 0.08); put('cyl', trs(0, 3.02, 0, 0, 0, 0, 0.28, 0.44, 0.28), 0.07, 0.07, 0.08); put('cyl', trs(0, 2.88, 0, 0, 0, 0, 0.287, 0.1, 0.287), ...W.species[0].scarf);
    for (const q of [-1, 1]) for (const k of [-1, 1]) put('cylFar', trs(q * 1.28, 2.13, k * 0.07, 0, k * 0.6, q * -0.9, 0.018, 0.26, 0.018), 0.25, 0.18, 0.15);
    return { r: 0.8 * s, h: 2.8 * s };
  },
  stones(x, z, s) {
    const y = terrain(x, z), q = rnd(0, TAU), h = rnd(2.2, 3.6) * s, c = [0.34, 0.38, 0.47];
    add('soft', trs(x, y + h * 0.36 - 0.4, z, q, rnd(-0.08, 0.08), rnd(-0.08, 0.08), 1.04 * s, h * 0.72, 0.66 * s), ...c, MAT.concrete); add('soft', trs(x, y + h * 0.7 - 0.4, z, q + rnd(-0.1, 0.1), rnd(-0.1, 0.1), rnd(-0.08, 0.08), 0.9 * s, h * 0.62, 0.56 * s), ...c.map(v => v * 1.08), MAT.concrete);
    add('sphere', trs(x, y + h - 0.4, z, q, 0, 0, 0.5 * s, 0.2, 0.34 * s), ...TOP); add('torus', mul(trs(x, y + h * 0.5 - 0.3, z, q), trs(0, 0, 0.33 * s, 0, Math.PI / 2, 0, 0.17 * s, 0.1 * s, 0.17 * s)), ...W.block, 0.5);      // something carved on it, still glowing
    for (let i = 0; i < 3; i++) { const a = rnd(0, TAU), k = rnd(0.2, 0.42) * s; add('rock', trs(x + Math.cos(a) * 0.8 * s, y + k * 0.2, z + Math.sin(a) * 0.8 * s, a, 0, 0, k), ...c, MAT.concrete); }
    return { r: 0.6 * s, h: h - 0.4 };
  },
  cactus(x, z, s) {
    const y = terrain(x, z) - 0.2, c = W.leaf, h = rnd(2.4, 3.8) * s, r = 0.32 * s;
    add('cyl', trs(x, y + h / 2, z, 0, 0, 0, r, h, r), ...c); add('sphere', trs(x, y + h, z, 0, 0, 0, r, r * 0.9, r), ...c);
    for (let i = 0; i < 6; i++) { const q = i / 6 * TAU; add('box', trs(x + Math.cos(q) * r, y + h / 2, z + Math.sin(q) * r, -q, 0, 0, 0.05 * s, h, 0.03 * s), ...c.map(v => v * 1.45)); }       // ribs
    const turn = rnd(0, TAU);
    for (let i = rnd.int(0, 3); i > 0; i--) {
      const q = turn + i * 2.3, ax = Math.cos(q), az = Math.sin(q), ay = y + h * rnd(0.35, 0.6), out = 0.75 * s, up = rnd(0.6, 1.3) * s, a = 0.2 * s;
      add('cyl', between([x, ay, z], [x + ax * out, ay, z + az * out], a), ...c); add('sphere', trs(x + ax * out, ay, z + az * out, 0, 0, 0, a), ...c); add('cyl', trs(x + ax * out, ay + up / 2, z + az * out, 0, 0, 0, a, up, a), ...c); add('sphere', trs(x + ax * out, ay + up, z + az * out, 0, 0, 0, a), ...c);
    }
    if (rnd.chance(0.5)) for (let i = 0; i < 3; i++) add('daisy', trs(x + Math.cos(i * 2.1) * r * 0.5, y + h + r * 0.75, z + Math.sin(i * 2.1) * r * 0.5, i, 0, 0, 0.17 * s, 0.2 * s, 0.17 * s), 0.95, 0.3, 0.5);
    for (let i = 0; i < 14; i++) { const q = i * 2.4, Y = y + h * (0.2 + 0.78 * ((i * 0.37) % 1)), o = [x + Math.cos(q) * r, Y, z + Math.sin(q) * r]; for (const k of [-1, 1]) add('cylFar', between(o, [o[0] + Math.cos(q + k * 0.5) * 0.13 * s, Y + 0.03 * s, o[2] + Math.sin(q + k * 0.5) * 0.13 * s], 0.008 * s), 0.95, 0.9, 0.72); }        // spines
    return { r: 0.4 * s, h };
  },
  hoodoo(x, z, s) {                                    // a stack of banded red rock
    const y = terrain(x, z) - 0.6; let h = 0; const n = rnd.int(4, 6);
    for (let i = 0; i < n; i++) {
      const t = rnd(0.5, 1) * s, w = (i === n - 1 ? 1.15 : 1.25 - i * 0.13) * s * rnd(0.85, 1.1), k = i % 2 ? 1.18 : 0.9;
      const X = x + rnd(-0.1, 0.1) * s, Z = z + rnd(-0.1, 0.1) * s, turn = rnd(0, 6), lean = rnd(-0.06, 0.06), deep = w * rnd(0.85, 1.1);
      add('rock', trs(X, y + h + t / 2, Z, turn, lean, 0, w * 1.12, t * 0.85, deep * 1.12), 0.66 * k, 0.35 * k, 0.21 * k, MAT.concrete); if (i % 2) add('rock', trs(x, y + h + t * 0.4, z, turn + 1.3, 0, 0, w * 1.08, t * 0.5, w * 1.08), 0.8, 0.52, 0.34, MAT.concrete); h += t;
    }
    add('cyl', trs(x, y + h * 0.46, z, 0, 0, 0, s * 0.7, h * 0.92, s * 0.7), 0.56, 0.3, 0.18, MAT.concrete);        // solid right through, however far off
    for (let i = 0; i < 4; i++) { const q = rnd(0, TAU), k = rnd(0.25, 0.6) * s; add('rock', trs(x + Math.cos(q) * 1.35 * s, y + 0.55, z + Math.sin(q) * 1.35 * s, q, 0, 0, k), 0.6, 0.33, 0.21, MAT.concrete); }
    return { r: 1.05 * s, h: h - 0.6 };
  },
  dead(x, z, s) {
    const y = terrain(x, z) - 0.2, c = [0.42, 0.34, 0.27], h = 2.6 * s, lx = rnd(-0.4, 0.4) * s, lz = rnd(-0.4, 0.4) * s, top = [x + lx, y + h, z + lz];
    const mid = [x + lx * 0.2 + rnd(-0.15, 0.15) * s, y + h * 0.5, z + lz * 0.2 + rnd(-0.15, 0.15) * s]; add('cyl', between([x, y, z], mid, 0.17 * s), ...c, MAT.bark); add('spike', between(mid, top, 0.15 * s), ...c, MAT.bark); add('spike', trs(x, y + 0.2 * s, z, 0, 0, 0, 0.36 * s, 0.7 * s, 0.36 * s), ...c, MAT.bark);
    for (let i = 0; i < 6; i++) {
      const k = rnd(0.5, 1), q = i * 1.9 + rnd(-0.4, 0.4), l = rnd(0.7, 1.4) * s, a = mid.map((v, j) => lerp(v, top[j], (k - 0.5) * 2)), e = [a[0] + Math.cos(q) * l, a[1] + l * 0.7, a[2] + Math.sin(q) * l]; add('spike', between(a, e, 0.07 * s), ...c, MAT.bark);
      for (const f of [0.45, 0.75]) { const u = a.map((v, j) => lerp(v, e[j], f)), g = q + (f < 0.6 ? 0.9 : -0.8); add('coneFar', between(u, [u[0] + Math.cos(g) * l * 0.45, u[1] + l * 0.3, u[2] + Math.sin(g) * l * 0.45], 0.025 * s), ...c); }
    }
    return { r: 0.3 * s, h };
  },
  oaks(x, z, s) {
    const y = terrain(x, z) - 0.2; s *= 1.25;
    const turn = rnd(0, TAU), lean = rnd(-0.12, 0.12) * s, hue = rnd(0.85, 1.12), limbs = 4;
    add('cyl', between([x, y, z], [x + lean, y + 2.1 * s, z], 0.23 * s), ...BARK, MAT.bark); add('spike', trs(x, y + 0.45 * s, z, turn, 0, 0, 0.5 * s, 1.1 * s, 0.5 * s), ...BARK, MAT.bark);
    for (let i = 0; i <= limbs; i++) {
      const q = turn + i * TAU / limbs, d = i < limbs ? rnd(0.75, 1) * s : 0, w = rnd(0.95, 1.25) * s, top = [x + Math.cos(q) * d, y + (i < limbs ? rnd(2.65, 3.3) : 3.95) * s, z + Math.sin(q) * d], k = hue * rnd(0.82, 1.15);
      add('spike', between([x + lean, y + 1.75 * s, z], top, 0.14 * s), ...BARK, MAT.bark); add('leafy', trs(...top, q, 0, 0, w, w * 0.82, w), ...W.leaf.map(v => v * k), MAT.leaves);
      for (let j = 0; j < 2; j++) { const a = q + (j ? 1.1 : -0.7), u = w * rnd(0.42, 0.6); add('leafy', trs(top[0] + Math.cos(a) * w * 0.75, top[1] + (j ? 0.25 : -0.2) * w, top[2] + Math.sin(a) * w * 0.75, a, 0, 0, u, u * 0.8, u), ...W.leaf.map(v => v * k * (j ? 1.18 : 0.9)), MAT.leaves); }
    }
    return { r: 0.36 * s, h: 4 * s };
  },
  birches(x, z, s) {
    const y = terrain(x, z) - 0.2, h = 4.4 * s;
    const LEAF = [W.leaf[0] * 1.5, W.leaf[1] * 1.4, W.leaf[2]], two = rnd.chance(0.4), q0 = rnd(0, TAU);
    for (let t = 0; t <= +two; t++) {
      const H0 = h * (t ? 0.82 : 1), off = t ? 0.75 * s : rnd(-0.2, 0.2) * s, top = [x + Math.cos(q0) * off, y + H0, z + Math.sin(q0) * off], at = k => [lerp(x, top[0], k), lerp(y, top[1], k), lerp(z, top[2], k)];
      add('cyl', between([x, y, z], top, 0.12 * s), 0.88, 0.87, 0.82); for (let i = 0; i < 9; i++) { const p = at(0.08 + i * 0.085); add('soft', trs(...p, rnd(0, 6), 0, 0, 0.17 * s, rnd(0.03, 0.08), 0.21 * s), 0.12, 0.12, 0.12); }
      for (let i = 0; i < 5; i++) { const k = 0.58 + i * 0.095, w = (1.0 - i * 0.14) * s * (t ? 0.8 : 1), a = q0 + i * 2.4, p = at(k), e = [p[0] + Math.cos(a) * 0.55 * s, p[1] + 0.35 * s, p[2] + Math.sin(a) * 0.55 * s], g = rnd(0.85, 1.15); add('coneFar', between(p, e, 0.04 * s), 0.5, 0.47, 0.42); add('leafy', trs(...e, a, 0, 0, w * 0.8, w * 0.72, w * 0.8), ...LEAF.map(v => v * g), MAT.leaves); }
    }
    return { r: 0.22 * s, h };
  },
  toadstools(x, z, s) {
    const y = terrain(x, z) - 0.1;
    for (let i = 0; i < 3; i++) {
      const k = (i ? rnd(0.25, 0.45) : 1) * s, q = rnd(0, TAU), d = i ? 0.9 * s : 0, X = x + Math.cos(q) * d, Z = z + Math.sin(q) * d;
      add('capsule', trs(X, y + 0.8 * k, Z, 0, 0, 0, 0.27 * k, 1.8 * k, 0.27 * k), 0.92, 0.88, 0.78); add('torus', trs(X, y + 1.15 * k, Z, 0, 0.1, 0, 0.3 * k, 0.3 * k, 0.3 * k), 0.85, 0.8, 0.68); add('spike', trs(X, y + 1.53 * k, Z, 0, Math.PI, 0, 0.95 * k, 0.24 * k, 0.95 * k), 0.8, 0.7, 0.58); add('sphere', trs(X, y + 1.68 * k, Z, 0, rnd(-0.08, 0.08), 0, 1.05 * k, 0.55 * k, 1.05 * k), 0.8, 0.1, 0.08, MAT.gloss);
      for (let j = 0; j < (i ? 4 : 11); j++) { const a = j * 2.4 + q, d1 = 0.25 + 0.6 * ((j * 0.37) % 1); add('sphere', trs(X + Math.cos(a) * d1 * k, y + (1.68 + 0.55 * Math.sqrt(1 - (d1 / 1.05) ** 2)) * k, Z + Math.sin(a) * d1 * k, 0, 0, 0, 0.14 * k, 0.06 * k, 0.14 * k), 0.96, 0.95, 0.9); }
    }
    return { r: 0.4 * s, h: 1.9 * s };
  },
  palms(x, z, s) {
    const y = terrain(x, z) - 0.2, h = rnd(3.8, 5.6) * s, q = rnd(0, TAU), bend = rnd(0.4, 1.3) * s, bark = [0.62, 0.47, 0.3], at = k => [x + Math.cos(q) * bend * k * k, y + h * k, z + Math.sin(q) * bend * k * k];
    const N = 9; for (let i = 0; i < N; i++) { const w = lerp(0.21, 0.12, i / N) * s; add('spike', between(at((i + 1.15) / N), at(i / N), w * 1.12), ...bark.map(v => v * (i % 2 ? 0.86 : 1.04)), MAT.bark); add('cylFar', between(at(i / N), at((i + 1) / N), w * 0.8), ...bark.map(v => v * 0.8)); }
    const top = at(1), turn = rnd(0, TAU);
    for (let i = 0; i < 12; i++) { const low = i > 7, a = turn + i * (low ? 1.57 : TAU / 8) + (low ? 0.4 : 0), l = rnd(1.75, 2.3) * s * (low ? 0.8 : 1), g = W.leaf.map(v => v * rnd(0.85, 1.3)); add('frond', mul(trs(...top, a), trs(0, 0, 0, 0, low ? 0.55 : rnd(-0.5, -0.15), rnd(-0.2, 0.2), l * 0.95, l, l)), ...(low ? [g[0] * 1.5, g[1] * 1.05, g[2]] : g), MAT.leaves); }
    add('sphere', trs(...top, 0, 0, 0, 0.2 * s, 0.22 * s, 0.2 * s), ...bark.map(v => v * 0.75), MAT.bark);
    for (let i = 0; i < 5; i++) add('sphere', trs(top[0] + Math.cos(turn + i * 1.26) * 0.2 * s, top[1] - 0.17 * s, top[2] + Math.sin(turn + i * 1.26) * 0.2 * s, 0, 0, 0, 0.12 * s, 0.14 * s, 0.12 * s), 0.4, 0.25, 0.13, MAT.bark);
    for (let i = 0; i < 3; i++) add('grass', trs(x + Math.cos(i * 2.1) * 0.25 * s, y + 0.18, z + Math.sin(i * 2.1) * 0.25 * s, i, 0, 0, 0.9 * s), ...W.leaf.map(v => v * 1.2), MAT.leaves);
    return { r: 0.26 * s, h };
  },
  ferns(x, z, s) {                                     // a jungle bush with big flowers
    const y = terrain(x, z) - 0.1, turn = rnd(0, TAU), bloom = hsl(rnd.pick([0.93, 0.02, 0.12, 0.8]), 0.85, 0.6);
    for (let i = 0; i < 14; i++) { const a = turn + i * 2.4, l = rnd(1, 1.6) * s; add('frond', mul(trs(x, y + 0.05, z, a), trs(0, 0, 0, 0, -1.15 + (i % 4) * 0.24, rnd(-0.2, 0.2), l * 0.9, l, l)), ...W.leaf.map(v => v * rnd(0.8, 1.35)), MAT.leaves); }
    for (let i = 0; i < 4; i++) { const a = turn + i * 1.6, d = 0.4 * s, Y = y + rnd(0.75, 1.1) * s, p = [x + Math.cos(a) * d, Y, z + Math.sin(a) * d]; add('cylFar', between([x, y, z], p, 0.022 * s), 0.3, 0.45, 0.15); add('daisy', trs(...p, a, 0.3, 0, 0.27 * s, 0.4 * s, 0.27 * s), ...bloom); add('spike', trs(p[0], Y + 0.12 * s, p[2], 0, 0, 0, 0.03 * s, 0.2 * s, 0.03 * s), 1, 0.8, 0.2); }
    return { r: 0.35 * s, h: 1.1 * s };
  },
  reeds(x, z, s) {
    const y = terrain(x, z) - 0.1; for (let i = 0; i < 4; i++) add('grass', trs(x + rnd(-0.5, 0.5) * s, y, z + rnd(-0.5, 0.5) * s, rnd(0, 6), 0, 0, 1.2 * s, 1.3 * s, 1.2 * s), 0.42, 0.55, 0.2, MAT.leaves);
    for (let i = 0; i < 9; i++) { const q = rnd(0, TAU), d = rnd(0, 0.75) * s, h = rnd(1.1, 2.2) * s, X = x + Math.cos(q) * d, Z = z + Math.sin(q) * d; add('cylFar', trs(X, y + h / 2, Z, 0, rnd(-0.1, 0.1), rnd(-0.1, 0.1), 0.035 * s, h, 0.035 * s), 0.42, 0.52, 0.2); if (i % 2) add('cylFar', trs(X, y + h, Z, 0, 0, 0, 0.075 * s, 0.4 * s, 0.075 * s), 0.32, 0.18, 0.09); }
    return { r: 0.2 * s, h: 1.2 * s };
  }
});

/* Undergrowth: everything here can be walked, driven and shot through. It has its own dice, so it never moves the rest of the map */
const SPROUTS = { arctic: ['bush', 'bush', 'bush', 'tuft', 'tuft', 'rocks', 'rocks', 'log', 'stump'], desert: ['sage', 'sage', 'sage', 'agave', 'agave', 'barrel', 'pear', 'pear', 'rocks', 'rocks', 'bones', 'tuft'], forest: ['bush', 'bush', 'bush', 'fern', 'fern', 'fern', 'flowers', 'flowers', 'log', 'stump', 'mushrooms', 'rocks'], tropics: ['bush', 'bush', 'fern', 'fern', 'banana', 'banana', 'flowers', 'flowers', 'rocks', 'log'], city: ['bush', 'flowers', 'flowers', 'hedge', 'bush'], coast: ['tuft', 'tuft', 'rocks'] };
function greenery(K) {
  const { here, A, add, plant } = K;
  const g = rngOf(W.key + '|green'), { make, clump, flower, LEAF, PETALS } = undergrowth(K, g), MIX = SPROUTS[W.land === 'coast' ? 'coast' : W.biome];
  const lawn = { arctic: 0.25, desert: 0.5, forest: 1.3, tropics: W.mix ? 0.25 : 1.1 }[W.biome];
  const at = (x, z, r0) => hypot(x, z) < A + 6 && here(x, z) && !bareAt(x, z) && terrain(x, z) > W.wet + 0.15 && !(Math.abs(x) < 8 && z < W.start.z + 1 && z > W.sign - 2) && W.roads.gap(x, z) > ROAD + 0.7 + r0 && !W.pads.some(p => hypot(p.x - x, p.z - z) < hypot(p.a, p.b) + 2) && !around(x, z).some(o => hypot(Math.max(0, Math.abs(o.x - x) - (o.hx || o.r)), Math.max(0, Math.abs(o.z - z) - (o.hz || o.r))) < r0 * 0.6) && !W.ramps.some(k => hypot(k.x - x, k.z - z) < 9 * k.m);
  const sow = (kind, x, z, s) => {
    const big = { bush: 0.9, banana: 0.8, log: 1.2, hedge: 1.2, sage: 0.6, rocks: 0.6 }[kind] || 0.4; if (!at(x, z, big * s)) return false;
    const n0 = scenery.length; make[kind](x, terrain(x, z) - 0.04, z, s); if (kind !== 'tuft' && kind !== 'flowers') prop('light', n0, { x, z, r: big * s * 0.6, h: terrain(x, z) + s }); return true;
  };
  if (W.city) {                                        // parks get beds, bushes and hedges; pavements get planters
    for (const p of W.parks) { for (let i = 0; i < 30; i++) { const a = g.pick([-1, 1]) * g(2.4, p.r - 1), b = g.pick([-1, 1]) * g(2.4, p.r - 1), n0 = scenery.length, kind = g.pick(['bush', 'flowers', 'flowers', 'tuft', 'tuft', 'rocks']), X = p.x + a, Z = p.z + b; if (hypot(a, b) < 4 || around(X, Z).some(o => hypot(o.x - X, o.z - Z) < 1.2 + (o.r || 1))) continue; make[kind](X, terrain(X, Z) + 0.04, Z, g(0.7, 1.05)); if (kind === 'bush') prop('light', n0, { x: X, z: Z, r: 0.6, h: terrain(X, Z) + 1 }); }
      for (const [dx, dz, q] of [[1, 0, Math.PI / 2], [-1, 0, Math.PI / 2], [0, 1, 0], [0, -1, 0]]) for (let i = -p.r + 1.4; i < p.r - 1; i += 2.5) if (Math.abs(i) > 2.4) { const X = p.x + dx * (p.r - 0.5) + dz * i, Z = p.z + dz * (p.r - 0.5) + dx * i; if (W.fits(X, Z, 0.5, 0.5)) { const n0 = scenery.length; make.hedge(X, terrain(X, Z) + 0.03, Z, 1, q); prop('light', n0, { x: X, z: Z, r: 0.5, h: terrain(X, Z) + 0.9 }); } } }
    const { every: E, half, path } = W.city, R1 = E / 2 - half - 0.75, n = W.mix ? 3 : Math.ceil(A / E);
    for (let i = -n; i < n; i++) for (let j = -n; j < n; j++) for (let k = 0; k < 5; k++) {
      const x = (i + 0.5) * E, z = (j + 0.5) * E, on = g.chance(0.5), s = g.pick([-1, 1]), u = g(-R1 + 3, R1 - 3), X = x + (on ? s * R1 : u), Z = z + (on ? u : s * R1), hx = on ? 0.4 : 1, hz = on ? 1 : 0.4; if (hypot(X, Z) > A || !W.fits(X, Z, hx, hz) || blocked(X, terrain(X, Z) + 0.3, Z) || around(X, Z).some(o => Math.abs(o.x - X) < hx + (o.hx || o.r) + 0.3 && Math.abs(o.z - Z) < hz + (o.hz || o.r) + 0.3)) continue;
      const n0 = scenery.length, y = terrain(X, Z); add('soft', trs(X, y + 0.24, Z, 0, 0, 0, hx * 2, 0.5, hz * 2), 0.6, 0.58, 0.55, MAT.concrete); add('soft', trs(X, y + 0.47, Z, 0, 0, 0, hx * 2 + 0.08, 0.08, hz * 2 + 0.08), 0.68, 0.66, 0.62, MAT.concrete); for (const t of [-0.62, 0, 0.62]) clump(X + (on ? 0 : t), y + 0.45, Z + (on ? t : 0), 0.34, 0.5, LEAF, 3); const c = g.pick(PETALS); for (let q = 0; q < 6; q++) { const t = g(-0.85, 0.85); flower(X + (on ? g(-0.28, 0.28) : t), y + g(0.78, 0.95), Z + (on ? t : g(-0.28, 0.28)), 0.09, c); }
      prop('light', n0, solid({ box: true, x: X, z: Z, hx, hz, h: y + 0.55 }));
    }
    return;
  }
  // Copses: a few trees standing together
  for (let i = Math.round(A * A * { arctic: 0.0011, desert: 0.0006, forest: 0.0016, tropics: W.mix ? 0 : 0.0012 }[W.biome]); i > 0; i--) {
    const q = g(0, TAU), d = Math.sqrt(g(0, 1)) * (A - 12), x = Math.cos(q) * d, z = Math.sin(q) * d, sort = g.chance(0.6) ? { arctic: 'pines', desert: 'cactus', forest: g.pick(['oaks', 'birches', 'pines']), tropics: 'palms' }[W.biome] : W.B.second;
    for (let k = g.int(1, 4); k > 0; k--) plant(x + g(-7, 7), z + g(-7, 7), sort);
  }
  // Drifts of the same thing, thicker in some places than others, then grass everywhere
  for (let i = Math.round(A * A * 0.0085); i > 0; i--) { const q = g(0, TAU), d = Math.sqrt(g(0, 1)) * (A + 4), x = Math.cos(q) * d, z = Math.sin(q) * d, kind = g.pick(MIX), n = { log: 1, stump: 1, bones: 1, rocks: 2, barrel: 3 }[kind] || g.int(2, 5); for (let k = 0; k < n; k++) sow(kind, x + (k ? g(-4.5, 4.5) : 0), z + (k ? g(-4.5, 4.5) : 0), g(0.75, 1.3)); }
  for (let i = Math.round(A * A * 0.05 * lawn); i > 0; i--) { const q = g(0, TAU), d = Math.sqrt(g(0, 1)) * A; sow('tuft', Math.cos(q) * d, Math.sin(q) * d, g(0.6, 1.15)); }
}
function undergrowth({ B, TOP, BARK, add }, g) {
  const LEAF = W.biome === 'arctic' ? [0.17, 0.33, 0.22] : W.leaf, tint = (c, a = 0.8, b = 1.25) => { const k = g(a, b); return c.map(v => v * k); }, arctic = W.biome === 'arctic', DRY = W.biome === 'desert' ? [0.78, 0.62, 0.34] : arctic ? [0.7, 0.64, 0.46] : LEAF.map((v, i) => v * [1.3, 1.25, 1][i]), PETALS = [[0.96, 0.3, 0.36], [1, 0.8, 0.2], [0.96, 0.95, 0.92], [0.62, 0.36, 0.85], [1, 0.52, 0.18], [0.95, 0.5, 0.72], [0.35, 0.5, 0.95]];
  const flower = (x, y, z, r, c, h = 0) => { if (h) { add('cylFar', trs(x, y + h / 2, z, 0, 0, 0, 0.014, h, 0.014), ...LEAF); } add('daisy', trs(x, y + h, z, g(0, 6), g(-0.25, 0.25), 0, r, r * 1.2, r), ...c); add('sphereFar', trs(x, y + h + r * 0.12, z, 0, 0, 0, r * 0.28, r * 0.2, r * 0.28), 1, 0.78, 0.2); };
  const clump = (x, y, z, w, h, c, n = 5, m = 'leafy') => { for (let i = 0; i < n; i++) { const q = g(0, TAU) + i * 2.4, d = i ? w * g(0.4, 0.72) : 0, k = w * (i ? g(0.42, 0.62) : 0.72); add(m, trs(x + Math.cos(q) * d, y + h * (i ? g(0.28, 0.5) : 0.55), z + Math.sin(q) * d, q, 0, 0, k, h * (i ? 0.42 : 0.55), k), ...tint(c, 0.8, 1.2), MAT.leaves); }
    for (let i = 0; i < n * 2; i++) { const q = i * 2.4, d = w * 0.95 * Math.sqrt((i + 0.5) / n / 2); add('grass', trs(x + Math.cos(q) * d, y + h * (0.86 - 0.62 * (d / w) ** 2), z + Math.sin(q) * d, q, 0.5 * d / w * 1.6, 0, w * 0.75, w * g(0.38, 0.6), w * 0.75), ...tint(c, 0.95, 1.45), MAT.leaves); } };
  const make = {
    bush(x, y, z, s) {
      clump(x, y, z, 0.95 * s, 1.25 * s, LEAF, 6); for (let i = 0; i < 3; i++) { const q = g(0, TAU); add('cylFar', between([x, y, z], [x + Math.cos(q) * 0.5 * s, y + 0.6 * s, z + Math.sin(q) * 0.5 * s], 0.03 * s), ...BARK); }
      const what = g(0, 1), c = g.pick(arctic ? [[0.85, 0.08, 0.1]] : PETALS); if (what < 0.55) for (let i = 0; i < 9; i++) { const q = i * 2.4, k = g(0.35, 0.95), p = [x + Math.cos(q) * 0.92 * s * k, y + (1.22 - 0.72 * k * k) * s, z + Math.sin(q) * 0.92 * s * k]; if (arctic || what < 0.15) add('sphereFar', trs(...p, 0, 0, 0, 0.055 * s), ...c); else flower(...p, 0.12 * s, c); }
      if (arctic) for (let i = 0; i < 3; i++) add('sphere', trs(x + g(-0.4, 0.4) * s, y + g(0.95, 1.15) * s, z + g(-0.4, 0.4) * s, 0, 0, 0, g(0.35, 0.6) * s, 0.16 * s, g(0.35, 0.6) * s), ...TOP);
    },
    tuft(x, y, z, s) { const c = tint(arctic ? DRY : g.chance(0.6) ? LEAF.map(v => v * 1.15) : DRY); for (let i = 0; i < 2; i++) add('grass', trs(x + g(-0.5, 0.5) * s, y - 0.03, z + g(-0.5, 0.5) * s, g(0, 6), 0, 0, g(0.7, 1.3) * s, g(0.5, 0.9) * s, g(0.7, 1.3) * s), ...c, MAT.leaves); },
    flowers(x, y, z, s) { const c = g.pick(PETALS); add('grass', trs(x, y, z, g(0, 6), 0, 0, s, 0.55 * s, s), ...tint(LEAF), MAT.leaves); for (let i = 0; i < 7; i++) { const q = i * 2.4, d = 0.16 * i * s; const X = x + Math.cos(q) * d, Z = z + Math.sin(q) * d; flower(X, terrain(X, Z), Z, g(0.07, 0.11) * s, g.chance(0.8) ? c : g.pick(PETALS), g(0.25, 0.5) * s); } },
    fern(x, y, z, s) { const c = tint(LEAF, 0.9, 1.3); for (let i = 0; i < 8; i++) add('frond', trs(x, y, z, i * 2.4, -0.95 + (i % 3) * 0.25, 0, 0.8 * s, 0.85 * s, g(0.7, 0.95) * s), ...tint(c), MAT.leaves); },
    rocks(x, y, z, s) { for (let i = 0; i < 4; i++) { const q = g(0, TAU), k = (i ? g(0.14, 0.32) : 0.42) * s, d = i ? g(0.4, 0.8) * s : 0, X = x + Math.cos(q) * d, Z = z + Math.sin(q) * d; add('rock', trs(X, y + k * 0.25, Z, q, g(-0.2, 0.2), 0, k * g(0.9, 1.3), k, k), ...tint(B.rock, 0.95, 1.35), MAT.concrete); if (!i) add(arctic ? 'sphere' : 'leafyFar', trs(X, y + k * 0.85, Z, q, 0, 0, k * 0.8, k * 0.24, k * 0.7), ...(arctic ? TOP : W.biome === 'desert' ? B.rock : LEAF), arctic ? 0 : MAT.leaves); } add('grass', trs(x + 0.4 * s, y, z, 0, 0, 0, 0.6 * s), ...tint(DRY), MAT.leaves); },
    log(x, y, z, s) {
      const q = g(0, TAU), l = g(1.1, 1.9) * s, w = 0.26 * s, M = trs(x, y + w * 0.7, z, q), end = [0.72, 0.56, 0.38]; add('cyl', mul(M, trs(0, 0, 0, 0, Math.PI / 2, 0, w, l * 2, w)), ...BARK.map(v => v * 1.15), MAT.bark); for (const [k, d] of [[0.85, 1], [0.55, 0.75], [0.25, 1.05]]) add('cyl', mul(M, trs(0, 0, 0, 0, Math.PI / 2, 0, w * k, l * 2 + 0.05 - k * 0.03, w * k)), ...end.map(v => v * d));
      add('spike', mul(M, trs(w, w * 0.8, l * 0.3, 0, 0, -0.8, 0.09 * s, 0.6 * s, 0.09 * s)), ...BARK, MAT.bark); for (let i = 0; i < 3; i++) add(arctic ? 'sphere' : 'leafy', mul(M, trs(g(-0.1, 0.1) * s, w * 0.8, (i - 1) * l * 0.6, i, 0, 0, w * 0.9, w * 0.4, l * 0.26)), ...(arctic ? TOP : tint(LEAF)), arctic ? 0 : MAT.leaves); if (!arctic) for (let i = 0; i < 4; i++) add('cone', mul(M, trs(w * 0.95, w * 0.2 + (i % 2) * 0.1, (i - 1.5) * 0.24 * s, 0, 0, 0, 0.12 * s, 0.07 * s, 0.12 * s)), 0.9, 0.66, 0.4);
    },
    stump(x, y, z, s) { add('cyl', trs(x, y + 0.24 * s, z, 0, 0, 0, 0.34 * s, 0.56 * s, 0.34 * s), ...BARK, MAT.bark); add('spike', trs(x, y + 0.12 * s, z, g(0, 6), 0, 0, 0.58 * s, 0.4 * s, 0.58 * s), ...BARK, MAT.bark); for (const [k, d] of [[0.9, 1], [0.62, 0.76], [0.34, 1.05], [0.12, 0.7]]) add('cyl', trs(x, y + (0.545 - k * 0.012) * s, z, 0, 0, 0, 0.34 * k * s, 0.02, 0.34 * k * s), 0.74 * d, 0.57 * d, 0.38 * d); if (arctic) add('sphere', trs(x, y + 0.55 * s, z, 0, 0, 0, 0.36 * s, 0.13 * s, 0.36 * s), ...TOP); else add('grass', trs(x + 0.4 * s, y, z, 0, 0, 0, 0.8 * s), ...tint(LEAF), MAT.leaves); },
    mushrooms(x, y, z, s) { const c = g.pick([[0.8, 0.12, 0.08], [0.72, 0.46, 0.24], [0.9, 0.82, 0.62], [0.5, 0.3, 0.62]]); for (let i = 0; i < 6; i++) { const q = i * 2.4, d = 0.13 * i * s, k = g(0.1, 0.24) * s, X = x + Math.cos(q) * d, Z = z + Math.sin(q) * d; add('cylFar', trs(X, y + k * 0.6, Z, 0, 0, 0, k * 0.28, k * 1.4, k * 0.28), 0.92, 0.88, 0.78); add('sphere', trs(X, y + k * 1.25, Z, 0, 0, 0, k, k * 0.6, k), ...c, MAT.gloss); } },
    sage(x, y, z, s) { clump(x, y, z, 0.7 * s, 0.75 * s, [0.44, 0.48, 0.36], 5); for (let i = 0; i < 6; i++) { const q = i * 2.4; add('coneFar', between([x, y, z], [x + Math.cos(q) * 0.7 * s, y + g(0.5, 0.85) * s, z + Math.sin(q) * 0.7 * s], 0.03 * s), 0.46, 0.38, 0.3); } },
    agave(x, y, z, s) { const c = tint([0.36, 0.52, 0.42]); for (let i = 0; i < 15; i++) { const lean = 0.25 + (i % 3) * 0.42, l = g(0.65, 0.95) * s; add('coneFar', mul(trs(x, y, z, i * 2.4, lean), trs(0, l / 2, 0, 0, 0, 0, 0.1 * s, l, 0.035 * s)), ...tint(c, 0.85, 1.2)); } if (g.chance(0.25)) { add('cylFar', trs(x, y + 1.3 * s, z, 0, 0, 0, 0.05 * s, 2.6 * s, 0.05 * s), 0.5, 0.42, 0.26); for (let i = 0; i < 6; i++) add('leafyFar', trs(x + Math.cos(i * 2.4) * 0.28 * s, y + (1.7 + i * 0.16) * s, z + Math.sin(i * 2.4) * 0.28 * s, 0, 0, 0, 0.22 * s, 0.1 * s, 0.22 * s), 0.9, 0.76, 0.3, MAT.leaves); } },
    barrel(x, y, z, s) { const r0 = 0.36 * s; add('sphere', trs(x, y + r0 * 0.9, z, 0, 0, 0, r0, r0 * 1.1, r0), ...LEAF); for (let i = 0; i < 12; i++) { const q = i / 12 * TAU; for (const [e, k] of [[0.45, 0.89], [-0.25, 0.97], [0.85, 0.5]]) add('coneFar', mul(trs(x + Math.cos(q) * r0 * k, y + r0 * (0.9 + e), z + Math.sin(q) * r0 * k, -q, 0, -1.2), trs(0, 0.05, 0, 0, 0, 0, 0.014, 0.15 * s, 0.014)), 0.96, 0.9, 0.7); } for (let i = 0; i < 4; i++) flower(x + Math.cos(i * 1.6) * r0 * 0.35, y + r0 * 1.95, z + Math.sin(i * 1.6) * r0 * 0.35, 0.09 * s, [0.98, 0.42, 0.5]); },
    pear(x, y, z, s) { const c = tint([0.32, 0.5, 0.26]), pad0 = (X, Y, Z, q, r0) => { add('sphere', trs(X, Y, Z, q, 0, 0, r0 * 0.85, r0, r0 * 0.24), ...tint(c)); if (g.chance(0.6)) add('sphereFar', trs(X, Y + r0, Z, 0, 0, 0, 0.055 * s, 0.09 * s, 0.055 * s), 0.8, 0.14, 0.3); }; for (let i = 0; i < 4; i++) { const q = g(0, TAU), X = x + Math.cos(q) * i * 0.18 * s, Z = z + Math.sin(q) * i * 0.18 * s, a = g(0, 3), r0 = 0.3 * s; pad0(X, y + r0 * 0.9, Z, a, r0); for (const k of [-1, 1]) if (g.chance(0.75)) pad0(X + Math.cos(a) * k * 0.2 * s, y + r0 * 2.3, Z - Math.sin(a) * k * 0.2 * s, a + k * 0.4, r0 * 0.78); } },
    bones(x, y, z, s) { const M = trs(x, y, z, g(0, 6), 0, 0, s), B0 = [0.93, 0.89, 0.78], p = (m, t, c = B0) => add(m, mul(M, t), ...c); p('sphere', trs(0, 0.17, 0, 0, 0.2, 0, 0.17, 0.15, 0.2)); p('soft', trs(0, 0.1, 0.24, 0, 0.2, 0, 0.15, 0.13, 0.3)); for (const q of [-1, 1]) { p('sphere', trs(q * 0.09, 0.2, 0.14, 0, 0, 0, 0.045), [0.08, 0.06, 0.05]); p('spike', trs(q * 0.27, 0.26, -0.02, 0, 0, q * -1.15, 0.045, 0.32, 0.045)); p('cone', trs(q * 0.46, 0.41, -0.02, 0, 0, q * -0.35, 0.03, 0.26, 0.03)); for (let i = 0; i < 4; i++) p('torusFar', trs(q * 0.03, 0.02, -0.6 - i * 0.17, 0, Math.PI / 2, 0, 0.28 - i * 0.03, 0.12, 0.28 - i * 0.03)); } p('cylFar', trs(0, 0.27, -0.85, 0, Math.PI / 2, 0, 0.04, 0.9, 0.04)); },
    banana(x, y, z, s) { const h = g(0.9, 1.6) * s, c = [LEAF[0] * 1.15, LEAF[1] * 1.2, LEAF[2]]; add('spike', trs(x, y + h / 2, z, 0, 0, 0, 0.15 * s, h, 0.15 * s), 0.5, 0.56, 0.28, MAT.bark); for (let i = 0; i < 8; i++) { const M = trs(x, y + h * 0.95, z, i * 2.4), l = g(1.2, 1.7) * s, up = -0.95 + (i % 4) * 0.27; add('leafyFar', mul(M, mul(trs(0, 0, 0, 0, up), trs(0, -0.02, l * 0.48, 0, 0, 0, 0.24 * s, 0.025, l * 0.52))), ...tint(c), MAT.leaves); add('coneFar', mul(M, mul(trs(0, 0, 0, 0, up + Math.PI / 2), trs(0, l * 0.48, 0, 0, 0, 0, 0.022, l, 0.022))), 0.72, 0.78, 0.4); } if (g.chance(0.6)) for (let i = 0; i < 8; i++) add('capsule', trs(x + 0.24 * s + Math.cos(i * 1.6) * 0.09 * s, y + h * 0.8 - Math.floor(i / 4) * 0.16 * s, z + Math.sin(i * 1.6) * 0.09 * s, i * 1.6, 0.35, 0, 0.038 * s, 0.22 * s, 0.038 * s), 0.98, 0.82, 0.2); },
    hedge(x, y, z, s, q = g(0, TAU)) { const M = trs(x, y, z, q), l = 1.2 * s; add('box', mul(M, trs(0, 0.42, 0, 0, 0, 0, l * 2, 0.86, 0.62)), ...tint(LEAF), MAT.leaves); for (let i = 0; i < 6; i++) add('leafy', mul(M, trs((i - 2.5) * l * 0.38, 0.72 + g(-0.05, 0.08), g(-0.08, 0.08), i, 0, 0, 0.36, 0.26, 0.38)), ...tint(LEAF, 0.9, 1.2), MAT.leaves); }
  };
  return { make, clump, flower, LEAF, PETALS };
}
