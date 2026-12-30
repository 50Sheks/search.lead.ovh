/* Enemy models, sculpted like clay on a background thread */
'use strict';

/* ================= Sculpting ================= */
/* Animals are modelled in clay: balls, limbs and slabs melted into each other, then covered in a smooth skin. Each shape is a function
   giving the distance to its surface, less than 0 inside. x is always positive, as both sides are the same.
   A model has: o, the point it turns about; add, shapes blended over a distance k; tight, ones that keep more of an edge; cut, ones taken away;
   bump, how far the surface is raised; paint, [colour number, where] for markings (first come, first served); fur, [tufts, length, width, which way it lies];
   long, if it runs front to back; fine, how many cells across; make, for things that aren't clay at all */
// All of it is in one function that uses nothing but what it's handed, as its text is also sent to a background thread (see refine)
function pottery(hypot, TAU, rngOf, indexed) {
  const ball = (x0, y0, z0, a, b = a, c = a, pitch = 0, roll = 0) => {
    const cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll), least = Math.min(a, b, c);
    const f = (X, Y, Z) => {
      const p = X - x0, y = Y - y0, z = Z - z0, q = y * cp + z * sp, w = (-y * sp + z * cp) / c, u = (p * cr + q * sr) / a, v = (-p * sr + q * cr) / b, k = Math.sqrt(u * u + v * v + w * w), l = Math.sqrt(u * u / (a * a) + v * v / (b * b) + w * w / (c * c));
      return l > 1e-9 ? k * (k - 1) / l : -least;
    };
    const r = Math.max(a, b, c); f.reach = [[x0, y0, z0, r]]; return f;
  };
  const limb = (x0, y0, z0, x1, y1, z1, r0, r1 = r0) => {
    const a = x1 - x0, b = y1 - y0, c = z1 - z0, l = a * a + b * b + c * c || 1;
    const f = (X, Y, Z) => { const x = X - x0, y = Y - y0, z = Z - z0, t = Math.max(0, Math.min(1, (x * a + y * b + z * c) / l)), p = x - a * t, q = y - b * t, w = z - c * t; return Math.sqrt(p * p + q * q + w * w) - r0 - (r1 - r0) * t; };
    f.reach = [[x0, y0, z0, r0], [x1, y1, z1, r1]]; return f;
  };
  const slab = (x0, y0, z0, a, b, c, r = 0.03, taper = 0) => {      // half-sizes, how rounded, and how much narrower it is at the bottom
    const f = (X, Y, Z) => { const n = 1 + taper * (Y - y0) / b, x = Math.abs(X - x0) - a * n + r, y = Math.abs(Y - y0) - b + r, z = Math.abs(Z - z0) - c * n + r, p = Math.max(x, 0), q = Math.max(y, 0), w = Math.max(z, 0); return Math.sqrt(p * p + q * q + w * w) + Math.min(Math.max(x, y, z), 0) - r; };
    f.reach = [[x0, y0, z0, Math.hypot(a, b, c) * (1 + Math.abs(taper))]]; return f;
  };
  const melt = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
  const LIE = { back: [0, -0.3, -1], down: [0, -1, -0.12], out: null };
  // Puts the skin on. Gives back corners for each colour, as position and normal
  function* carve(M) {
    const { add, tight = [], cut = [], bump, paint = [], k = 0.08, o = [0, 0, 0] } = M;
    const field = (X, y, z) => { const x = X < 0 && !M.solo ? -X : X; let d = 1e3; for (const f of add) d = melt(d, f(x, y, z), k); for (const f of tight) d = melt(d, f(x, y, z), k * 0.22); for (const f of cut) d = -melt(-d, f(x, y, z), k * 0.3); return bump ? d - bump(x, y, z) : d; };
    const lo = [1e3, 1e3, 1e3], hi = [-1e3, -1e3, -1e3];
    for (const f of [...add, ...tight]) for (const [x, y, z, r] of f.reach) for (const s of M.solo ? [1] : [1, -1]) [x * s, y, z].forEach((v, i) => { lo[i] = Math.min(lo[i], v - r); hi[i] = Math.max(hi[i], v + r); });
    const s = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / (M.fine || 36), n = lo.map((v, i) => Math.ceil((hi[i] - v) / s / 4 + 0.6) * 4 + 1); for (let i = 0; i < 3; i++) lo[i] -= ((n[i] - 1) * s - (hi[i] - lo[i])) / 2;
    const [nx, ny, nz] = n, row = nx, layer = nx * ny, D = new Float32Array(layer * nz), far = s * 6.5;
    for (let c = 0; c < nz; c += 4) {                      // only the squares near the surface are looked at closely
      for (let b = 0; b < ny; b += 4) for (let a = 0; a < nx; a += 4) {
        const m = field(lo[0] + (a + 1.5) * s, lo[1] + (b + 1.5) * s, lo[2] + (c + 1.5) * s), near = Math.abs(m) < far;
        for (let z = c; z < Math.min(nz, c + 4); z++) for (let y = b; y < Math.min(ny, b + 4); y++) for (let x = a; x < Math.min(nx, a + 4); x++) D[z * layer + y * row + x] = near ? field(lo[0] + x * s, lo[1] + y * s, lo[2] + z * s) : m;
      }
      yield;
    }
    const at = new Int32Array(layer * nz).fill(-1), P = [], e = s * 0.4;
    for (let z = 0; z < nz - 1; z++) {
      for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
        const i = z * layer + y * row + x; let c = 0, px = 0, py = 0, pz = 0, neg = 0; for (let j = 0; j < 8; j++) if (D[i + (j & 1) + (j >> 1 & 1) * row + (j >> 2) * layer] < 0) neg++; if (!neg || neg === 8) continue;
        for (let j = 0; j < 8; j++) for (let b = 1; b < 8; b <<= 1) if (!(j & b)) { const h = j | b, u = D[i + (j & 1) + (j >> 1 & 1) * row + (j >> 2) * layer], v = D[i + (h & 1) + (h >> 1 & 1) * row + (h >> 2) * layer]; if (u < 0 !== v < 0) { const t = u / (u - v); px += (j & 1) + (b === 1 ? t : 0); py += (j >> 1 & 1) + (b === 2 ? t : 0); pz += (j >> 2) + (b === 4 ? t : 0); c++; } }
        let X = lo[0] + (x + px / c) * s, Y = lo[1] + (y + py / c) * s, Z = lo[2] + (z + pz / c) * s, gx, gy, gz, l;
        for (let r = 0; r < 2; r++) { gx = field(X + e, Y, Z) - field(X - e, Y, Z); gy = field(X, Y + e, Z) - field(X, Y - e, Z); gz = field(X, Y, Z + e) - field(X, Y, Z - e); l = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1; if (!r) { const d = Math.max(-s * 0.6, Math.min(s * 0.6, field(X, Y, Z) * 2 * e / l)) / l; X -= gx * d; Y -= gy * d; Z -= gz * d; } }
        at[i] = P.length; P.push([X, Y, Z, gx / l, gy / l, gz / l]);
      }
      if (z % 4 === 3) yield;
    }
    const tris = [];
    for (let z = 1; z < nz - 1; z++) { if (z % 6 === 5) yield; for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
      const i = z * layer + y * row + x, u = D[i] < 0; for (const [d, p, q] of [[1, row, layer], [row, layer, 1], [layer, 1, row]]) { if (D[i + d] < 0 === u) continue; const a = at[i - p - q], b = at[i - q], c = at[i], g = at[i - p]; if (a < 0 || b < 0 || c < 0 || g < 0) continue; if (u) tris.push([P[a], P[b], P[c]], [P[a], P[c], P[g]]); else tris.push([P[a], P[c], P[b]], [P[a], P[g], P[c]]); }
    } }
    yield;
    // Markings: triangles that cross the edge of one are cut along it
    const parts = [], give = (g, t) => (parts[g] ||= []).push(t), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t); let left = tris;
    for (const [g, where] of paint) {
      const seen = new Map(), val = p => { let v = seen.get(p); if (v === undefined) seen.set(p, v = where(M.solo ? p[0] : Math.abs(p[0]), p[1], p[2]) || 1e-9); return v; }, rest = []; let nth = 0;
      for (const t of left) {
        if (++nth % 3000 === 0) yield;
        const v = t.map(val), inside = v.filter(q => q < 0).length; if (inside === 3) { give(g, t); continue; } if (!inside) { rest.push(t); continue; }
        const j = v.findIndex(q => q < 0 === (inside === 1)), a = t[j], b = t[(j + 1) % 3], c = t[(j + 2) % 3], ab = mix(a, b, v[j] / (v[j] - v[(j + 1) % 3])), ac = mix(a, c, v[j] / (v[j] - v[(j + 2) % 3])), one = [[a, ab, ac]], two = [[ab, b, c], [ab, c, ac]];
        for (const q of one) inside === 1 ? give(g, q) : rest.push(q); for (const q of two) inside === 1 ? rest.push(q) : give(g, q);
      }
      left = rest; yield;
    }
    for (const t of left) give(0, t);
    // Tufts, scattered over it and combed one way
    if (M.fur) {
      const [many, long, wide, way] = M.fur, lie = LIE[way], g0 = rngOf('fur' + many + long), all = parts.flatMap((l, g) => (l || []).map(t => [g, t])); yield; const size = all.map(([, t]) => { const u = t[1].map((v, i) => v - t[0][i]), v = t[2].map((q, i) => q - t[0][i]); return hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]); }), total = size.reduce((a, b) => a + b, 0);
      for (let i = 0, j = 0, run = size[0]; i < many; i++) {
        if (i % 400 === 399) yield;
        const aim = (i + g0(0, 1)) / many * total; while (run < aim && j < all.length - 1) run += size[++j];
        const [g, t] = all[j], u = g0(0, 1), v = g0(0, 1 - u), p = t[0].map((q, c) => q + (t[1][c] - q) * u + (t[2][c] - q) * v); if (M.only !== undefined && g !== M.only || M.bare && hypot(Math.abs(p[0]) - M.bare[0], p[1] - M.bare[1], p[2] - M.bare[2]) < M.bare[3]) continue; const N = p.slice(3), d = lie ? lie.map((q, c) => q + g0(-0.3, 0.3) - 0) : N.map(q => q + g0(-0.3, 0.3)), up = d[0] * N[0] + d[1] * N[1] + d[2] * N[2];
        let T = lie ? d.map((q, c) => q - N[c] * up) : d; const tl = hypot(...T) || 1; if (lie && tl < 0.25) continue; T = T.map(q => q / tl); const S = [T[1] * N[2] - T[2] * N[1], T[2] * N[0] - T[0] * N[2], T[0] * N[1] - T[1] * N[0]], L = long * g0(0.6, 1.25), w = wide * g0(0.7, 1.2), rise = lie ? 0.34 : 0, tilt = g0(-0.3, 0.3);
        const n1 = N.map((q, c) => q + S[c] * tilt - T[c] * 0.18), l = hypot(...n1), F = n1.map(q => q / l), spot = (a, b, c) => [...[0, 1, 2].map(q => p[q] + S[q] * a + T[q] * b + N[q] * c), ...F]; give(g, [spot(-w, 0, -wide * 0.25), spot(w, 0, -wide * 0.25), spot(0, L, L * rise)]);
      }
      yield;
    }
    const done = []; for (let g = 0; g < parts.length; g++) { const l = parts[g]; if (!l) continue; const out = done[g] = new Float32Array(l.length * 18); let j = 0; for (const t of l) for (const p of t) { out[j++] = p[0] - o[0]; out[j++] = p[1] - o[1]; out[j++] = p[2] - o[2]; out[j++] = p[3]; out[j++] = p[4]; out[j++] = p[5]; } yield; }
    return done;
  }
  // A profile, as [radius, height] going up, spun round
  function turned(line, N = 28) {
    const out = [], face = line.slice(1).map(([r, y], i) => { const a = y - line[i][1], b = line[i][0] - r, l = hypot(a, b) || 1; return [a / l, b / l]; });
    for (let j = 0; j < face.length; j++) for (let i = 0; i < N; i++) { const at = (i, [r, y]) => { const a = i / N * TAU, c = Math.cos(a), s = Math.sin(a); return [c * r, y, s * r, c * face[j][0], face[j][1], s * face[j][0]]; }, a = at(i, line[j]), b = at(i + 1, line[j]), c = at(i + 1, line[j + 1]), d = at(i, line[j + 1]); out.push(...a, ...b, ...c, ...a, ...c, ...d); }
    return [new Float32Array(out)];
  }
  // Wings and tails: rows of overlapping feathers, each [root x, z, how far it reaches out in x and z, width, colour, height]
  function plumes(list) {
    const parts = [];
    for (const [x, z, dx, dz, w, g, y = 0] of list) {
      const out = parts[g] ||= [], l = hypot(dx, dz), sx = dz / l, sz = -dx / l, N = 7, at = (i, s) => { const t = i / N, a = Math.pow(Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.72)), 0.7) * (t > 0.86 ? Math.sqrt(Math.max(0, 1 - ((t - 0.86) / 0.14) ** 2)) : 1) * w / 2, h = y - 0.05 * l * t * t - Math.abs(s) * 0.12 * w, n = [sx * s * 0.45, 1, sz * s * 0.45], q = hypot(...n); return [x + dx * t + sx * s * a, h, z + dz * t + sz * s * a, ...n.map(v => v / q)]; };
      for (let i = 0; i < N; i++) for (const s of [-1, 1]) { const a = at(i, 0), b = at(i + 1, 0), c = at(i + 1, s), d = at(i, s); out.push(...a, ...b, ...c, ...a, ...c, ...d); }
    }
    return Array.from(parts, l => new Float32Array(l || []));
  }
  // Four-legged animals' legs, each in two parts from a hip L above the ground: f front, h hind, u upper, l lower
  const LEGS = (w, L, { thigh = 1.5, paw = 1.15, toes = 0.42, fur = [170, 0.07, 0.014, 'down'], sock = null } = {}) => {
    const foot = (y, z) => [ball(0, y + w * 0.5, z + w * 0.25, w * paw, w * 0.52, w * paw * 1.25), ball(w * 0.55, y + w * 0.36, z + w * 1.35, w * toes, w * 0.36, w * 0.55), ball(0, y + w * 0.38, z + w * 1.5, w * toes, w * 0.38, w * 0.55)], paint = sock ? [[2, (x, y) => y + L * sock]] : [];
    return {
      fu: { k: w * 0.7, fine: 20, fur, add: [limb(0, 0.02, 0, 0, -L * 0.5, -L * 0.04, w * thigh, w * 0.92)] },
      fl: { k: w * 0.4, fine: 26, fur: [fur[0] * 0.5, fur[1] * 0.6, fur[2], 'down'], paint, add: [limb(0, 0, 0, 0, -L * 0.5 + w * 0.6, L * 0.04, w * 0.94, w * 0.74), ...foot(-L * 0.5, L * 0.04)] },
      hu: { k: w * 0.7, fine: 20, fur, add: [limb(0, 0.02, 0, 0, -L * 0.4, L * 0.13, w * thigh * 1.25, w * 0.95)] },
      hl: { k: w * 0.4, fine: 28, fur: [fur[0] * 0.5, fur[1] * 0.6, fur[2], 'down'], paint, add: [limb(0, 0, 0, 0, -L * 0.28, -L * 0.17, w * 0.95, w * 0.66), limb(0, -L * 0.28, -L * 0.17, 0, -L * 0.6 + w * 0.6, -L * 0.1, w * 0.66, w * 0.7), ...foot(-L * 0.6, -L * 0.1)] }
    };
  };
  const under = y0 => (x, y, z) => y - y0 - Math.sin(z * 31 + x * 17) * 0.012, within = f => (x, y, z) => f(x, y, z) + Math.sin(x * 60 + y * 47 + z * 53) * 0.006;
  const PRONG = (r, l) => ({ solo: true, k: 0.02, fine: 26, add: [limb(0, -0.02, 0, 0, l * 0.55, 0, r, r * 0.75), limb(0, l * 0.55, 0, 0, l, -l * 0.08, r * 0.72, r * 0.16)], cut: [ball(0, l * 0.42, r * 0.95, r * 0.55, l * 0.42, r * 0.6)], paint: [[1, (x, y, z) => Math.max(Math.abs(x) - r * 0.55, r * 0.05 - z, y - l * 0.82)]] });       // a pointed ear, hollow in front
  const ROUND_EAR = (r, d = 0.4) => ({ solo: true, k: 0.02, fine: 24, add: [ball(0, r * 0.6, 0, r, r, r * d)], cut: [ball(0, r * 0.62, r * d * 1.1, r * 0.66, r * 0.66, r * d * 0.8)], paint: [[1, (x, y, z) => Math.max(hypot(x, y - r * 0.62) - r * 0.66, -z)]] });
  const WINGS = (long, wide, fat = 1) => {
    const inner = [], outer = [], near = 9;
    for (let i = 0; i < near; i++) inner.push([i / near * long * 1.02, wide * 0.2, 0.05, -wide * 0.85, long * 0.17, 1, 0]);
    for (let j = 0; j < 2; j++) for (let i = 0; i < near + 1; i++) inner.push([(i - 0.3 + j * 0.5) / near * long, wide * (0.36 + j * 0.1), 0.04, -wide * (0.5 - j * 0.18), long * 0.16, j ? 0 : 2, 0.014 + j * 0.012]);
    for (let i = 0; i < 9; i++) { const k = i / 8; outer.push([long * (0.02 + k * 0.5), wide * (0.18 + k * 0.05), long * (0.06 + k * k * 0.62), -wide * (0.86 - k * 0.42), long * 0.15 * fat, i > 3 ? 3 : 1, 0.002 * i]); }
    for (let i = 0; i < 8; i++) { const k = i / 7; outer.push([long * k * 0.52, wide * 0.34, long * (0.05 + k * 0.2), -wide * (0.46 - k * 0.2), long * 0.14, i % 2 ? 0 : 2, 0.018 + i * 0.001]); }
    return { wing: { make: () => plumes(inner) }, tip: { make: () => plumes(outer) }, bone: { solo: true, fine: 24, k: 0.04, add: [limb(0, 0, 0, long, 0, 0.02, 0.05 * fat, 0.034 * fat)] }, bone2: { solo: true, fine: 20, k: 0.04, add: [limb(0, 0, 0, long * 0.52, 0, 0.02, 0.034 * fat, 0.012)] } };
  };
  const TAIL_OF = (long, n, wide, spread) => ({ make: () => plumes(Array.from({ length: n * 2 - 1 }, (_, i) => { const under = i >= n, k = under ? (i - n + 0.5) / (n - 1) * 2 - 1 : i / (n - 1) * 2 - 1; return [k * 0.05, 0, k * spread, -long * (under ? 0.62 : 1 - k * k * 0.12), wide, under ? 0 : i % 2 ? 1 : 3, (under ? 0.02 : 0) + (1 - Math.abs(k)) * 0.012]; })) });
  const LIMB2 = (a, b, r0, r1, r2, extra = {}) => ({ solo: true, k: 0.03, fine: 26, add: [limb(0, 0, 0, ...a, r0, r1), limb(...a, ...b, r1, r2)], ...extra });
  const BIRD = (x, tail) => ({ body: { o: [0, 0, 0], long: 1, k: 0.1, fine: 44, bare: [0.093, 0.135, 0.53, 0.1], fur: [620, 0.075, 0.026, 'back'], ...x }, tail, foot: { solo: true, k: 0.012, fine: 26, add: [limb(0, 0, 0, 0, -0.1, 0.02, 0.026, 0.016), ...[-0.5, 0, 0.5].map(a => limb(0, -0.1, 0.02, Math.sin(a) * 0.1, -0.12, 0.02 + Math.cos(a) * 0.1, 0.015, 0.008)), limb(0, -0.1, 0.02, 0, -0.12, -0.05, 0.015, 0.008)] } });

  const CRITTER = (snout, nose, ears, masks = [], lean = 1) => ({
    body: { o: [0, 0.5, 0], k: 0.11, fine: 38, fur: [620, 0.075, 0.015, 'down'], add: [ball(0, 0.41, 0, 0.225 * lean, 0.3, 0.21), ball(0, 0.68, 0.02, 0.165 * lean, 0.22, 0.155), limb(0, 0.78, 0.02, 0, 0.94, 0.05, 0.125 * lean, 0.12), ball(0.14 * lean, 0.23, 0.05, 0.1, 0.17, 0.155), ball(0.13 * lean, 0.76, 0.04, 0.07, 0.09, 0.08)], paint: [[1, within(ball(0, 0.52, 0.22, 0.15 * lean, 0.36, 0.14))]] },
    head: { o: [0, 0.88, 0.02], k: 0.075, fine: 42, bare: [0.078, 1.062, 0.205, 0.07], fur: [520, 0.05, 0.011, 'back'], add: [ball(0, 1.03, 0.04, 0.178, 0.162, 0.168), ball(0.075, 0.965, 0.13, 0.1, 0.08, 0.1), limb(0, 1, 0.16, 0, 0.97, snout, nose, nose * 0.55)], tight: [ball(0.07, 1.115, 0.17, 0.05, 0.026, 0.045)], paint: masks },
    jaw: { o: [0, 0.94, 0.14], k: 0.03, fine: 20, add: [limb(0, 0.925, 0.13, 0, 0.92, snout - 0.06, nose * 0.8, nose * 0.4)] }, ear: ears,
    arm: LIMB2([0.0, -0.17, 0.02], [0, -0.31, 0.09], 0.066, 0.05, 0.036, { k: 0.035, only: 0, fur: [130, 0.05, 0.012, 'down'], tight: [ball(0, -0.33, 0.12, 0.045, 0.03, 0.05), limb(-0.022, -0.34, 0.15, -0.03, -0.355, 0.19, 0.013, 0.007), limb(0.022, -0.34, 0.15, 0.03, -0.355, 0.19, 0.013, 0.007), limb(0, -0.34, 0.15, 0, -0.36, 0.2, 0.013, 0.007)], paint: [[2, (x, y) => y + 0.3]] }),
    foot: { solo: true, k: 0.03, fine: 24, add: [ball(0, 0, 0, 0.068, 0.045, 0.14), ball(-0.045, -0.008, 0.125, 0.026, 0.026, 0.045), ball(0, -0.008, 0.14, 0.026, 0.026, 0.045), ball(0.045, -0.008, 0.125, 0.026, 0.026, 0.045)] }
  });
  const PLUME = paint => ({ solo: true, o: [0, 0.3, -0.2], k: 0.12, fine: 36, fur: [900, 0.15, 0.02, 'out'], paint, add: [limb(0, 0.26, -0.18, 0, 0.42, -0.38, 0.07, 0.13), limb(0, 0.42, -0.38, 0, 0.88, -0.44, 0.13, 0.17), limb(0, 0.88, -0.44, 0, 1.12, -0.3, 0.17, 0.12), limb(0, 1.12, -0.3, 0, 1.13, -0.17, 0.12, 0.05)] });
  const MASK = [2, within(ball(0.1, 1.035, 0.19, 0.095, 0.05, 0.1))];
  const CLAW = (fat, long) => ({ hand: { solo: true, k: 0.05, fine: 32, add: [limb(0, 0, -0.14, 0, 0, 0, 0.07 * fat, 0.1 * fat), ball(0, 0, 0.12, 0.17 * fat, 0.14 * fat, 0.22), limb(0.07 * fat, 0.01, 0.24, 0.1 * fat, 0.01, 0.24 + long * 0.6, 0.085 * fat, 0.055 * fat), limb(0.1 * fat, 0.01, 0.24 + long * 0.6, 0.015, 0, 0.24 + long, 0.052 * fat, 0.014)], tight: [0, 1, 2, 3].map(i => ball(0.045 * fat, 0.01, 0.3 + i * long * 0.17, 0.022, 0.02, 0.022)), bump: (x, y, z) => Math.max(0, Math.sin(x * 55) * Math.sin(y * 55 + 1) * Math.sin(z * 50)) * 0.012 * fat, paint: [[1, (x, y, z) => 0.24 + long * 0.62 - z]] }, nip: { solo: true, k: 0.04, fine: 26, add: [ball(0, 0, 0, 0.055 * fat), limb(0, 0, 0, -0.03 * fat, 0, long * 0.5, 0.06 * fat, 0.045 * fat), limb(-0.03 * fat, 0, long * 0.5, 0.04 * fat, 0, long * 0.9, 0.045 * fat, 0.012)], paint: [[1, (x, y, z) => long * 0.5 - z]] } });
  const HEXES = [[0, 0], [0, 0.31], [0, -0.33], [0.27, 0.15], [0.27, -0.17], [0.24, 0.45], [0.25, -0.48], [0.49, 0.0], [0.47, 0.32], [0.47, -0.34], [0, 0.58], [0, -0.62]], groove = (x, z) => { let a = 9, b = 9; for (const [p, q] of HEXES) for (const s of p ? [1, -1] : [1]) { const d = hypot(x - p * s, z - q); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return b - a; };
  const LUMPY = r => (x, y, z) => (Math.sin(x * 9 / r + 1) * Math.sin(y * 8 / r) * Math.sin(z * 9 / r + 2)) * 0.02 + Math.sin(x * 31 + y * 17) * Math.sin(z * 29 - y * 13) * 0.004;

  const CLAY = {
    bear: {
      body: { o: [0, 1, 0], long: 1, k: 0.2, fine: 44, fur: [2500, 0.13, 0.017, 'back'], add: [ball(0, 0.96, -0.1, 0.44, 0.42, 0.72), ball(0, 1, -0.6, 0.44, 0.45, 0.46), ball(0, 1.2, 0.42, 0.38, 0.4, 0.42), ball(0, 0.78, -0.12, 0.38, 0.3, 0.6), limb(0, 1.12, 0.6, 0, 1.14, 1.02, 0.34, 0.24), ball(0.27, 0.86, -0.6, 0.19, 0.36, 0.32), ball(0.28, 0.92, 0.46, 0.17, 0.34, 0.24), ball(0, 1.08, -1.06, 0.1)] },
      head: { o: [0, 1.1, 0.95], long: 1, k: 0.12, fine: 46, bare: [0.1, 1.232, 1.38, 0.085], fur: [1100, 0.07, 0.012, 'back'], add: [ball(0, 1.18, 1.13, 0.25, 0.23, 0.26), ball(0.13, 1.09, 1.14, 0.15, 0.16, 0.17), limb(0, 1.1, 1.3, 0, 1.085, 1.52, 0.135, 0.098)], tight: [ball(0.1, 1.275, 1.31, 0.08, 0.036, 0.06), ball(0.19, 1.39, 1.05, 0.085, 0.092, 0.042), ball(0.05, 1.055, 1.52, 0.055, 0.045, 0.06)], cut: [ball(0.19, 1.395, 1.1, 0.05, 0.056, 0.036)], paint: [[1, within(ball(0, 1.05, 1.52, 0.2, 0.15, 0.2))], [2, ball(0.19, 1.395, 1.09, 0.054, 0.06, 0.04)]] },
      jaw: { o: [0, 1.03, 1.22], k: 0.05, fine: 24, add: [limb(0, 1, 1.24, 0, 0.985, 1.48, 0.085, 0.06)] }, ...LEGS(0.155, 0.8, { thigh: 1.35, fur: [430, 0.11, 0.016, 'down'] })
    },
    fox: {
      body: { o: [0, 0.66, 0], long: 1, k: 0.1, fine: 44, fur: [900, 0.085, 0.014, 'back'], add: [ball(0, 0.68, 0.24, 0.14, 0.18, 0.2), ball(0, 0.66, -0.05, 0.125, 0.14, 0.32), ball(0, 0.66, -0.3, 0.13, 0.155, 0.18), limb(0, 0.76, 0.3, 0, 0.93, 0.45, 0.125, 0.1), ball(0, 0.75, 0.36, 0.14, 0.17, 0.12), ball(0.09, 0.6, -0.31, 0.065, 0.14, 0.12), ball(0.09, 0.62, 0.27, 0.06, 0.14, 0.09)], paint: [[1, within(ball(0, 0.7, 0.5, 0.12, 0.24, 0.16))], [1, under(0.555)]] },
      head: { o: [0, 0.86, 0.38], long: 1, k: 0.07, fine: 44, fur: [560, 0.05, 0.011, 'back'], add: [ball(0, 0.97, 0.49, 0.145, 0.128, 0.14), ball(0.1, 0.915, 0.52, 0.1, 0.08, 0.095), limb(0, 0.945, 0.6, 0, 0.915, 0.84, 0.072, 0.031)], paint: [[1, (x, y, z) => y - 0.93 + (z - 0.5) * 0.06 + Math.sin(z * 50) * 0.006]] },
      jaw: { o: [0, 0.89, 0.62], k: 0.02, fine: 20, add: [limb(0, 0.885, 0.62, 0, 0.88, 0.79, 0.045, 0.02)] }, ear: PRONG(0.066, 0.25), ...LEGS(0.054, 0.5, { fur: [130, 0.055, 0.011, 'down'], sock: 0.12 }),
      tail: { o: [0, 0.72, -0.42], long: 1, solo: true, k: 0.1, fine: 36, fur: [700, 0.13, 0.018, 'back'], add: [limb(0, 0.71, -0.4, 0, 0.76, -0.68, 0.055, 0.12), limb(0, 0.76, -0.68, 0, 0.88, -0.98, 0.135, 0.1), limb(0, 0.88, -0.98, 0, 0.96, -1.14, 0.1, 0.03)], paint: [[1, (x, y, z) => z + 0.96 + Math.sin(x * 60) * 0.02]] }
    },
    wolf: {
      body: { o: [0, 0.8, 0], long: 1, k: 0.14, fine: 46, fur: [1300, 0.12, 0.017, 'back'], add: [ball(0, 0.83, 0.28, 0.2, 0.26, 0.3), ball(0, 0.81, -0.1, 0.18, 0.2, 0.44), ball(0, 0.82, -0.47, 0.175, 0.2, 0.24), limb(0, 0.92, 0.34, 0, 1.03, 0.56, 0.2, 0.15), ball(0, 0.92, 0.42, 0.2, 0.22, 0.17), ball(0.12, 0.73, -0.45, 0.09, 0.2, 0.16), ball(0.14, 0.76, 0.34, 0.08, 0.2, 0.13)], paint: [[2, (x, y, z) => 0.95 + x * 0.35 - y + Math.sin(z * 34 + x * 21) * 0.018], [1, under(0.68)]] },
      head: { o: [0, 0.98, 0.45], long: 1, k: 0.08, fine: 46, bare: [0.073, 1.106, 0.77, 0.07], fur: [900, 0.06, 0.011, 'back'], add: [ball(0, 1.07, 0.59, 0.15, 0.142, 0.17), ball(0.115, 1.01, 0.54, 0.11, 0.115, 0.1), limb(0, 1.05, 0.72, 0, 1.015, 0.98, 0.09, 0.054)], tight: [ball(0.072, 1.135, 0.715, 0.055, 0.026, 0.055), ball(0.03, 0.985, 0.96, 0.035, 0.032, 0.045)], paint: [[1, (x, y, z) => y - 1.02 + (z - 0.6) * 0.07 + Math.sin(z * 47) * 0.007], [2, (x, y, z) => 1.13 + Math.max(0, z - 0.7) * -0.25 + x * 0.3 - y]] },
      jaw: { o: [0, 0.965, 0.68], long: 1, k: 0.03, fine: 24, add: [limb(0, 0.945, 0.66, 0, 0.94, 0.93, 0.062, 0.036)] }, ear: PRONG(0.066, 0.23), ...LEGS(0.074, 0.62, { fur: [190, 0.08, 0.014, 'down'] }),
      tail: { o: [0, 0.86, -0.64], long: 1, solo: true, k: 0.1, fine: 34, fur: [620, 0.15, 0.018, 'back'], add: [limb(0, 0.85, -0.6, 0, 0.72, -0.92, 0.06, 0.105), limb(0, 0.72, -0.92, 0, 0.52, -1.16, 0.105, 0.03)], paint: [[2, (x, y, z) => 0.64 - y + (z + 1) * -0.4 - 0.06]] }
    },
    cat: {
      body: { o: [0, 0.76, 0], long: 1, k: 0.13, fine: 46, fur: [1000, 0.06, 0.013, 'back'], add: [ball(0, 0.75, -0.05, 0.17, 0.18, 0.5), ball(0, 0.79, 0.38, 0.185, 0.22, 0.24), ball(0, 0.77, -0.47, 0.175, 0.205, 0.23), limb(0, 0.86, 0.42, 0, 0.97, 0.62, 0.155, 0.13), ball(0.125, 0.82, 0.38, 0.075, 0.21, 0.13), ball(0.12, 0.72, -0.47, 0.085, 0.2, 0.18)], paint: [[1, under(0.63)], [2, (x, y, z) => Math.max(0.5 - Math.sin(z * 27 + Math.sin(y * 14) * 0.9), (0.72 - y) * 6)]] },
      head: { o: [0, 0.88, 0.55], long: 1, k: 0.07, fine: 46, bare: [0.076, 1.045, 0.81, 0.07], fur: [620, 0.042, 0.01, 'back'], add: [ball(0, 1.01, 0.66, 0.165, 0.148, 0.155), ball(0.085, 0.95, 0.74, 0.085, 0.078, 0.085), limb(0, 0.985, 0.78, 0, 0.965, 0.88, 0.07, 0.05)], tight: [ball(0.042, 0.932, 0.882, 0.052, 0.042, 0.05), ball(0.08, 1.085, 0.785, 0.052, 0.024, 0.045)], paint: [[1, within(ball(0, 0.905, 0.88, 0.12, 0.075, 0.12))], [2, (x, y, z) => Math.max(0.3 - Math.sin(x * 62), 1.08 - y, z - 0.76)]] },
      jaw: { o: [0, 0.9, 0.74], k: 0.03, fine: 20, add: [limb(0, 0.885, 0.75, 0, 0.88, 0.86, 0.055, 0.038)] }, ear: ROUND_EAR(0.07), sharp: PRONG(0.06, 0.17), ...LEGS(0.076, 0.62, { fur: [130, 0.045, 0.011, 'down'] })
    },
    hare: {
      body: { o: [0, 0.45, 0], k: 0.13, fine: 40, fur: [760, 0.075, 0.014, 'down'], add: [ball(0, 0.4, 0, 0.23, 0.31, 0.24), ball(0, 0.63, 0.04, 0.17, 0.2, 0.16), limb(0, 0.72, 0.05, 0, 0.88, 0.1, 0.12, 0.11), ball(0.16, 0.25, -0.01, 0.12, 0.19, 0.2), ball(0, 0.32, -0.29, 0.1)], paint: [[1, within(ball(0, 0.5, 0.22, 0.16, 0.32, 0.14))], [1, (x, y, z) => z + 0.27]] },
      head: { o: [0, 0.85, 0.08], k: 0.07, fine: 40, bare: [0.098, 1, 0.255, 0.075], fur: [430, 0.045, 0.011, 'back'], add: [ball(0, 0.98, 0.11, 0.17, 0.162, 0.17), ball(0.07, 0.9, 0.21, 0.09, 0.075, 0.08), limb(0, 0.97, 0.2, 0, 0.925, 0.29, 0.085, 0.05)], paint: [[1, within(ball(0, 0.87, 0.27, 0.13, 0.065, 0.12))]] },
      ear: { solo: true, k: 0.03, fine: 34, add: [ball(0, 0.27, 0, 0.066, 0.28, 0.034), limb(0, -0.03, 0, 0, 0.1, 0, 0.045, 0.05)], cut: [ball(0, 0.28, 0.034, 0.036, 0.22, 0.024)], paint: [[1, (x, y, z) => Math.max(Math.abs(x) - 0.038, 0.002 - z, 0.06 - y)]] },
      foot: { solo: true, k: 0.05, fine: 30, fur: [90, 0.04, 0.011, 'back'], add: [ball(0, 0, 0.02, 0.075, 0.055, 0.2), ball(0, 0.03, -0.12, 0.07, 0.08, 0.08), ball(-0.04, -0.008, 0.2, 0.034, 0.034, 0.06), ball(0.04, -0.008, 0.2, 0.034, 0.034, 0.06)] },
      glove: { solo: true, k: 0.045, fine: 32, add: [ball(0, 0, 0.02, 0.125, 0.115, 0.13), limb(0, 0, -0.06, 0, 0, -0.17, 0.085, 0.075), limb(-0.07, 0.06, -0.02, -0.02, 0.09, 0.08, 0.044, 0.04)], paint: [[1, (x, y, z) => z + 0.115]] }
    },
    snowman: {
      base: { o: [0, 0.45, 0], fine: 34, k: 0.1, bump: LUMPY(1), add: [ball(0, 0.45, 0, 0.55), ball(0.25, 0.2, 0.1, 0.35, 0.18, 0.35)] }, chest: { o: [0, 1.12, 0], fine: 32, k: 0.1, bump: LUMPY(0.8), add: [ball(0, 1.12, 0, 0.41, 0.4, 0.4), ball(0.2, 1, 0.12, 0.2)] },
      head: { o: [0, 1.62, 0], fine: 32, k: 0.06, bump: LUMPY(0.7), add: [ball(0, 1.62, 0, 0.29), ball(0.13, 1.55, 0.14, 0.13, 0.1, 0.12)], tight: [ball(0.1, 1.75, 0.23, 0.08, 0.03, 0.05)], cut: [ball(0.1, 1.695, 0.29, 0.055, 0.05, 0.05)] }
    },
    crab: {
      body: { o: [0, 0.5, 0], k: 0.1, fine: 48, add: [ball(0, 0.5, -0.02, 0.68, 0.25, 0.44), ball(0, 0.6, -0.06, 0.48, 0.2, 0.34), limb(0, 0.52, 0.32, 0.48, 0.53, 0.2, 0.12, 0.1)], tight: [0, 1, 2, 3].map(i => limb(0.42 + i * 0.075, 0.54, 0.24 - i * 0.11, 0.52 + i * 0.08, 0.58, 0.32 - i * 0.14, 0.05, 0.01)).concat([limb(0.12, 0.76, 0.1, 0.12, 0.76, -0.3, 0.05, 0.04), limb(0.33, 0.7, 0.08, 0.36, 0.7, -0.2, 0.05, 0.03)]), bump: (x, y, z) => y > 0.5 ? Math.max(0, Math.sin(x * 32) * Math.sin(z * 30 + 1)) * 0.016 : 0, paint: [[1, (x, y) => y - 0.42], [2, (x, y, z) => 0.62 - Math.sin(x * 32) * Math.sin(z * 30 + 1) - (y > 0.6 ? 0 : 1)]] },
      ...CLAW(1.12, 0.44), leg: LIMB2([0.3, 0.15, 0], [0.47, -0.34, 0.03], 0.065, 0.05, 0.012, { fine: 32, paint: [[2, (x, y) => y + 0.12]] })
    },
    scorpion: {
      body: { o: [0, 0.38, 0], long: 1, k: 0.05, fine: 48, add: [ball(0, 0.38, 0.22, 0.27, 0.14, 0.26), ball(0, 0.42, 0.3, 0.15, 0.12, 0.17), ...[0, 1, 2, 3, 4, 5].map(i => ball(0, 0.38, -0.03 - i * 0.115, 0.3 - i * 0.03 - (i === 0 ? 0.02 : 0), 0.155 - i * 0.008, 0.085))], tight: [limb(0.06, 0.52, 0.36, 0.09, 0.53, 0.16, 0.03, 0.02)], paint: [[1, (x, y, z) => Math.max(y - 0.33, -1)], [1, (x, y, z) => Math.max(0.55 - Math.sin((z + 0.03) * 54.6 - 1.2), z - 0.06)]] },
      ...CLAW(0.74, 0.36), leg: LIMB2([0.26, 0.13, 0], [0.45, -0.36, 0.02], 0.042, 0.034, 0.008, { fine: 32, paint: [[1, (x, y) => y + 0.1]] }),
      bead: { solo: true, k: 0.03, fine: 22, add: [limb(0, -0.45, 0, 0, 0.4, 0, 0.62, 0.86), ball(0, 0.42, 0, 0.98, 0.3, 0.98)], paint: [[1, (x, y) => 0.22 - y]] }, sting: { solo: true, k: 0.05, fine: 30, add: [ball(0, 0, 0, 0.13, 0.12, 0.15), limb(0, 0, 0.08, 0, 0.0, 0.22, 0.07, 0.035), limb(0, 0, 0.22, 0, -0.12, 0.33, 0.035, 0.006)], paint: [[1, (x, y, z) => 0.19 - z]] }
    },
    dillo: {
      body: { o: [0, 0.42, 0], long: 1, k: 0.07, fine: 50, add: [ball(0, 0.43, -0.04, 0.35, 0.32, 0.54), ball(0, 0.45, 0.24, 0.33, 0.29, 0.26), ball(0, 0.45, -0.32, 0.33, 0.29, 0.26), limb(0, 0.42, 0.42, 0, 0.45, 0.58, 0.14, 0.12)], bump: (x, y, z) => y > 0.26 && z < 0.46 ? (Math.abs(z + 0.02) < 0.26 ? Math.max(0, Math.sin(z * 52)) * 0.022 : Math.max(0, Math.sin(Math.atan2(x, y - 0.3) * 13) * Math.sin(z * 62)) * 0.014) : 0, paint: [[1, (x, y, z) => Math.min(y - 0.26, 0.5 - z)], [2, (x, y, z) => Math.max(Math.abs(z + 0.02) - 0.26, 0.1 - Math.sin(z * 52) * -1)]] },
      head: { o: [0, 0.42, 0.45], long: 1, k: 0.06, fine: 38, add: [ball(0, 0.47, 0.57, 0.135, 0.125, 0.17), limb(0, 0.45, 0.66, 0, 0.385, 0.95, 0.09, 0.032)], tight: [slab(0, 0.565, 0.56, 0.1, 0.025, 0.12, 0.022)], bump: (x, y, z) => y > 0.55 ? Math.max(0, Math.sin(x * 60) * Math.sin(z * 55)) * 0.01 : 0, paint: [[2, (x, y) => 0.552 - y]] },
      ear: PRONG(0.056, 0.2), roll: { solo: true, fine: 42, k: 0.05, add: [ball(0, 0, 0, 0.44, 0.47, 0.47)], bump: (x, y, z) => Math.max(0, Math.sin(Math.atan2(y, z) * 11)) * 0.022 * (1 - Math.min(1, Math.abs(x) * 1.8)) + Math.max(0, Math.sin(Math.atan2(y, z) * 18) * Math.sin(x * 38)) * 0.012, paint: [[2, (x, y, z) => 0.2 - Math.sin(Math.atan2(y, z) * 11)]] },
      tail: { o: [0, 0.34, -0.5], long: 1, solo: true, k: 0.04, fine: 40, add: [limb(0, 0.36, -0.5, 0, 0.2, -1.02, 0.1, 0.014)], bump: (x, y, z) => Math.max(0, Math.sin(z * 62)) * 0.012, paint: [[2, (x, y, z) => 0.3 - Math.sin(z * 62)]] }, ...LEGS(0.072, 0.32, { thigh: 1.2, fur: [50, 0.03, 0.01, 'down'] })
    },
    gator: {
      body: { o: [0, 0.36, 0], long: 1, k: 0.11, fine: 54, add: [ball(0, 0.36, 0, 0.38, 0.2, 0.68), ball(0.24, 0.34, 0.4, 0.17, 0.15, 0.17), ball(0.24, 0.34, -0.45, 0.17, 0.15, 0.18), limb(0, 0.36, 0.5, 0, 0.4, 0.82, 0.25, 0.22), limb(0, 0.34, -0.5, 0, 0.32, -0.86, 0.25, 0.2)], tight: [0, 1, 2, 3, 4, 5, 6, 7].flatMap(i => { const z = 0.62 - i * 0.18, h = 0.045 * Math.sin((i + 1) / 9 * Math.PI) + (i > 6 ? -0.02 : 0); return [limb(0.08, 0.5 + h, z, 0.1, 0.62 + h, z - 0.06, 0.055, 0.012), limb(0.23, 0.47 + h, z - 0.08, 0.26, 0.55 + h, z - 0.13, 0.045, 0.01)]; }), paint: [[1, under(0.27)], [2, (x, y, z) => Math.max(0.35 - Math.sin(z * 13 + x * 5), 0.42 - y)]] },
      head: { o: [0, 0.44, 0.85], long: 1, k: 0.07, fine: 50, add: [ball(0, 0.47, 0.88, 0.235, 0.115, 0.2), limb(0.1, 0.46, 1, 0.075, 0.46, 1.48, 0.1, 0.078), ball(0, 0.46, 1.54, 0.13, 0.075, 0.09)], tight: [ball(0.14, 0.575, 0.86, 0.075, 0.06, 0.1), ball(0.05, 0.535, 1.55, 0.045, 0.035, 0.05), ...[0, 1, 2, 3].map(i => ball(0.05, 0.535, 1.06 + i * 0.1, 0.03, 0.022, 0.035))], cut: [ball(0.05, 0.57, 1.56, 0.016)], paint: [[1, (x, y) => y - 0.41]] },
      jaw: { o: [0, 0.36, 0.85], long: 1, k: 0.06, fine: 40, add: [limb(0.1, 0.345, 0.86, 0.06, 0.345, 1.5, 0.088, 0.055)], paint: [[1, (x, y) => y - 0.345]] }, ...LEGS(0.088, 0.32, { thigh: 1.25, paw: 1.1, fur: [1, 0.001, 0.001, 'down'] })
    },
    turtle: {
      body: { o: [0, 0.42, 0], k: 0.05, fine: 56, add: [ball(0, 0.36, -0.02, 0.6, 0.46, 0.69)], cut: [slab(0, 0.02, 0, 0.9, 0.27, 0.95)], tight: [ball(0, 0.33, 0, 0.68, 0.06, 0.77)], bump: (x, y, z) => { if (y < 0.37) return Math.sin(Math.atan2(x, z) * 22) * 0.01; const g = groove(x, z + 0.02); return Math.min(1, g / 0.06) * 0.035 + Math.min(1, g / 0.3) * 0.03; }, paint: [[1, (x, y) => y - 0.275], [2, (x, y, z) => Math.min(y - 0.37, groove(x, z + 0.02) - 0.045)]] },
      head: { o: [0, 0.47, 0.6], long: 1, k: 0.07, fine: 40, add: [limb(0, 0.44, 0.52, 0, 0.53, 0.86, 0.12, 0.115), ball(0, 0.57, 0.96, 0.155, 0.135, 0.18)], tight: [limb(0, 0.55, 1.08, 0, 0.47, 1.19, 0.075, 0.018), ball(0.1, 0.645, 1.03, 0.055, 0.025, 0.06)], cut: [slab(0, 0.485, 1.12, 0.2, 0.006, 0.1, 0.004)], paint: [[1, (x, y, z) => 1.085 - z], [2, (x, y, z) => 0.45 - Math.sin(x * 48) * Math.sin(z * 44) * Math.sin(y * 45 + 1.3)]] },
      leg: { solo: true, k: 0.07, fine: 34, add: [limb(0, 0, 0, 0.17, -0.08, 0.04, 0.12, 0.11), limb(0.17, -0.08, 0.04, 0.36, -0.19, -0.05, 0.1, 0.045)], tight: [0, 1, 2].map(i => limb(0.34, -0.2, i * 0.05 - 0.06, 0.4, -0.22, i * 0.055 - 0.07, 0.026, 0.006)), paint: [[2, (x, y, z) => 0.4 - Math.sin(x * 52) * Math.sin(z * 46 + 1)]] }
    },
    frog: {
      body: { o: [0, 0.37, 0], k: 0.11, fine: 48, add: [ball(0, 0.36, -0.03, 0.33, 0.25, 0.42, -0.3), ball(0, 0.47, 0.23, 0.29, 0.17, 0.22), ball(0, 0.36, 0.22, 0.24, 0.16, 0.2)], tight: [ball(0.18, 0.645, 0.2, 0.108), limb(0.2, 0.56, 0.05, 0.12, 0.46, -0.36, 0.035, 0.02)], paint: [[3, (x, y, z) => Math.max(Math.abs(y - 0.492 - x * x * 0.35) - 0.012, 0.2 - z)], [1, (x, y, z) => y - 0.47 + (0.4 - z) * 0.32], [2, (x, y, z) => Math.max(0.55 - Math.sin(x * 21 + 0.5) * Math.sin(z * 17), 0.46 - y)]] },
      wart: { solo: true, fine: 16, add: [ball(0, 0, 0, 0.05, 0.035, 0.05)] },
      thigh: LIMB2([0.19, 0.04, 0.27], [0.12, -0.17, -0.1], 0.14, 0.1, 0.06, { k: 0.05, fine: 34, paint: [[2, (x, y, z) => Math.max(0.5 - Math.sin(z * 30), 0.02 - y)]] }),
      foot: { solo: true, k: 0.02, fine: 34, add: [limb(0, 0.03, -0.12, 0, 0.0, 0.04, 0.05, 0.034), ...[-0.55, -0.18, 0.18, 0.55].map(a => limb(0, 0, 0.02, Math.sin(a) * 0.2, -0.012, 0.02 + Math.cos(a) * 0.22, 0.024, 0.014)), ...[-0.55, -0.18, 0.18, 0.55].map(a => ball(Math.sin(a) * 0.21, -0.008, 0.02 + Math.cos(a) * 0.23, 0.03, 0.018, 0.03))] },
      arm: LIMB2([0.07, -0.15, -0.03], [0.04, -0.3, 0.08], 0.07, 0.052, 0.036, { fine: 30, tight: [-0.6, 0, 0.6].map(a => limb(0.04, -0.31, 0.09, 0.04 + Math.sin(a) * 0.1, -0.325, 0.09 + Math.cos(a) * 0.1, 0.02, 0.022)) })
    },
    seal: {
      body: { o: [0, 0.45, 0], long: 1, k: 0.18, fine: 46, add: [ball(0, 0.5, 0.02, 0.41, 0.42, 0.58, -0.35), limb(0, 0.4, -0.3, 0, 0.2, -1.12, 0.32, 0.1), limb(0, 0.72, 0.2, 0, 0.98, 0.33, 0.29, 0.22)], paint: [[1, within(ball(0, 0.5, 0.36, 0.28, 0.44, 0.42, -0.3))], [2, (x, y, z) => Math.max(0.62 - Math.sin(x * 15 + 1) * Math.sin(z * 14) - Math.sin(y * 21) * 0.2, 0.5 - y, z - 0.1)]] },
      head: { o: [0, 0.9, 0.2], long: 1, k: 0.1, fine: 40, add: [ball(0, 1.01, 0.36, 0.255, 0.24, 0.27), ball(0.065, 0.925, 0.59, 0.095, 0.08, 0.09), limb(0, 1, 0.5, 0, 0.97, 0.66, 0.12, 0.05)], tight: [ball(0.12, 1.095, 0.57, 0.06, 0.03, 0.05)], paint: [[1, within(ball(0, 0.89, 0.62, 0.2, 0.09, 0.16))]] },
      fin: { solo: true, k: 0.05, fine: 34, add: [limb(0, 0, 0, 0.18, -0.08, 0.02, 0.09, 0.07), ball(0.32, -0.16, 0.02, 0.22, 0.035, 0.13, 0, -0.35)], bump: (x, y, z) => x > 0.2 ? Math.sin(z * 60) * 0.007 : 0 }
    },
    walrus: {
      body: { o: [0, 0.8, 0], k: 0.14, fine: 44, add: [ball(0, 0.62, 0, 0.51, 0.46, 0.45), ball(0, 1.05, 0, 0.44, 0.5, 0.4), limb(0.2, 1.36, 0, 0.36, 1.26, 0.02, 0.15, 0.13)], tight: [ball(0, 0.33, 0, 0.5, 0.05, 0.445), limb(0, 1.45, 0.06, 0.2, 1.46, 0, 0.1, 0.09)], bump: (x, y, z) => y < 0.75 ? Math.sin(Math.atan2(x, z) * 13) * 0.014 * (0.75 - y) * 2 : 0, paint: [[1, (x, y) => y - 0.345], [1, (x, y, z) => Math.abs(y - 1.48) - 0.03]] },
      head: { o: [0, 1.45, 0.03], k: 0.1, fine: 42, fur: [140, 0.03, 0.01, 'down'], add: [ball(0, 1.6, 0.02, 0.32, 0.3, 0.31), ball(0, 1.42, 0.02, 0.3, 0.16, 0.28), ball(0.115, 1.5, 0.3, 0.145, 0.115, 0.12), limb(0, 1.6, 0.25, 0, 1.58, 0.36, 0.13, 0.08)], tight: [ball(0.13, 1.745, 0.27, 0.07, 0.03, 0.05)], bump: (x, y, z) => z < 0.1 ? Math.max(0, Math.sin(y * 48)) * 0.012 : 0, paint: [[1, ball(0.115, 1.49, 0.36, 0.15, 0.115, 0.1)]] },
      tusk: { solo: true, k: 0.03, fine: 30, add: [limb(0, 0, 0, 0, -0.18, 0.05, 0.042, 0.034), limb(0, -0.18, 0.05, 0, -0.36, 0.03, 0.034, 0.008)] },
      arm: { solo: true, k: 0.07, fine: 34, add: [limb(0, 0.02, 0, 0, -0.26, 0.02, 0.13, 0.1), ball(0, -0.46, 0.06, 0.085, 0.17, 0.13)], tight: [-1, 0, 1].map(i => limb(0, -0.58, 0.06 + i * 0.07, 0, -0.64, 0.07 + i * 0.085, 0.036, 0.02)), paint: [[1, (x, y) => -0.27 - y], [2, (x, y) => -0.32 - y]] }, foot: { solo: true, k: 0.05, fine: 26, add: [ball(0, 0, 0, 0.15, 0.085, 0.25), ...[-1, 0, 1].map(i => limb(i * 0.07, -0.02, 0.18, i * 0.11, -0.03, 0.3, 0.05, 0.035))] }
    },
    cactus: {
      body: { o: [0, 0.4, 0], k: 0.08, fine: 54, fur: [620, 0.055, 0.004, 'out'], add: [limb(0, 0.45, 0, 0, 1.62, 0, 0.27, 0.255), ball(0, 0.95, 0, 0.285, 0.45, 0.285)], bump: (x, y, z) => Math.cos(Math.atan2(z, x) * 12) * 0.024 * Math.min(1, (1.92 - y) * 4), paint: [[1, (x, y, z) => Math.cos(Math.atan2(z, x) * 12) * -1 + 0.72]] },
      arm: { solo: true, k: 0.06, fine: 42, fur: [200, 0.045, 0.004, 'out'], add: [limb(0, 0, 0, 0.34, 0, 0, 0.11, 0.115), limb(0.36, 0.02, 0, 0.36, 0.44, 0, 0.12, 0.105)], bump: (x, y, z) => x > 0.24 && y > 0.02 ? Math.cos(Math.atan2(z, x - 0.36) * 9) * 0.014 : 0, paint: [[1, (x, y, z) => Math.max(0.72 - Math.cos(Math.atan2(z, x - 0.36) * 9), 0.06 - y)]] },
      pot: { make: () => turned([[0, -0.2], [0.22, -0.2], [0.235, -0.18], [0.3, 0.14], [0.355, 0.145], [0.37, 0.16], [0.375, 0.25], [0.36, 0.27], [0.335, 0.265], [0.325, 0.22]]) }
    },
    'critter.meerkat': { ...CRITTER(0.36, 0.068, ROUND_EAR(0.055), [[2, within(ball(0.095, 1.045, 0.19, 0.06, 0.045, 0.09))], [1, within(ball(0, 0.94, 0.26, 0.13, 0.07, 0.14))]], 0.84), tail: { solo: true, o: [0, 0.28, -0.16], long: 1, k: 0.04, fine: 34, fur: [120, 0.05, 0.012, 'back'], add: [limb(0, 0.28, -0.14, 0, 0.1, -0.42, 0.05, 0.034), limb(0, 0.1, -0.42, 0, 0.05, -0.72, 0.034, 0.016)], paint: [[2, (x, y, z) => z + 0.6]] } },
    'critter.squirrel': { ...CRITTER(0.3, 0.085, PRONG(0.058, 0.23), [[1, within(ball(0, 0.92, 0.24, 0.15, 0.07, 0.14))]]), tail: PLUME([[1, (x, y, z) => -0.53 - z]]) },
    'critter.skunk': { ...CRITTER(0.34, 0.075, ROUND_EAR(0.05), [[1, (x, y, z) => Math.max(x - 0.035, 1.02 - y)]]), tail: PLUME([[1, (x, y, z) => Math.max(Math.abs(x) - 0.075, z + 0.3 + (y > 1 ? -0.1 : 0))], [1, (x, y) => 1.14 - y]]) },
    'critter.rat': { ...CRITTER(0.4, 0.074, { solo: true, k: 0.02, fine: 26, add: [ball(0, 0.09, 0, 0.122, 0.125, 0.026)], cut: [ball(0, 0.095, 0.03, 0.09, 0.092, 0.02)], paint: [[1, (x, y, z) => Math.max(hypot(x, y - 0.095) - 0.09, -z)]] }) },
    'critter.raccoon': { ...CRITTER(0.36, 0.076, ROUND_EAR(0.068), [MASK, [1, within(ball(0.1, 1.085, 0.17, 0.12, 0.06, 0.11))], [1, within(ball(0, 0.95, 0.3, 0.09, 0.075, 0.12))]]), tail: { solo: true, o: [0, 0.28, -0.18], k: 0.09, fine: 36, fur: [620, 0.12, 0.018, 'out'], add: [limb(0, 0.26, -0.18, 0, 0.42, -0.42, 0.075, 0.12), limb(0, 0.42, -0.42, 0, 0.86, -0.5, 0.125, 0.12), limb(0, 0.86, -0.5, 0, 1.02, -0.44, 0.11, 0.04)], paint: [[2, (x, y, z) => 0.05 - Math.sin((y - z * 0.6) * 33)]] } },
    owl: { ...BIRD({ add: [ball(0, 0, 0.02, 0.215, 0.215, 0.38), ball(0, 0.12, 0.36, 0.205, 0.195, 0.18), ball(0, -0.05, 0.12, 0.19, 0.19, 0.26)], tight: [limb(0.1, 0.27, 0.36, 0.16, 0.42, 0.32, 0.05, 0.01), limb(0.02, 0.18, 0.53, 0.17, 0.255, 0.47, 0.03, 0.02)], cut: [ball(0.095, 0.12, 0.6, 0.09, 0.09, 0.05)], paint: [[2, (x, y, z) => Math.max(Math.abs(hypot(x - 0.095, y - 0.13) - 0.115) - 0.012, 0.42 - z)], [1, (x, y, z) => Math.max(hypot(x - 0.095, y - 0.13) - 0.11, 0.42 - z)], [1, within(ball(0, -0.14, 0.12, 0.17, 0.15, 0.34))]] }, TAIL_OF(0.42, 7, 0.09, 0.2)), ...WINGS(0.8, 0.44) },
    'owl.parrot': { ...BIRD({ add: [ball(0, 0, 0, 0.18, 0.19, 0.36), ball(0, 0.1, 0.36, 0.155, 0.165, 0.16), limb(0, 0.02, 0.2, 0, 0.08, 0.34, 0.16, 0.15)], paint: [[1, within(ball(0.1, 0.1, 0.45, 0.075, 0.085, 0.08))]] }, TAIL_OF(0.85, 7, 0.085, 0.13)), ...WINGS(0.74, 0.4), beak: { o: [0, 0.1, 0.46], k: 0.04, fine: 34, add: [limb(0, 0.13, 0.47, 0, 0.08, 0.63, 0.078, 0.045), limb(0, 0.08, 0.63, 0, -0.03, 0.62, 0.045, 0.01)], tight: [limb(0, 0.02, 0.48, 0, 0.0, 0.55, 0.045, 0.025)], paint: [[2, (x, y) => y - 0.045]] } },
    'owl.pigeon': { ...BIRD({ add: [ball(0, 0, 0, 0.205, 0.205, 0.38), ball(0, 0.0, 0.18, 0.19, 0.19, 0.2), limb(0, 0.05, 0.25, 0, 0.25, 0.38, 0.16, 0.115), ball(0, 0.285, 0.41, 0.125, 0.12, 0.135)], paint: [[2, (x, y, z) => Math.max(Math.abs(y - 0.14 + (z - 0.3) * 0.4) - 0.075, 0.05 - z)], [3, (x, y, z) => Math.max(Math.abs(y - 0.02 + (z - 0.3) * 0.4) - 0.05, 0.12 - z)], [1, (x, y) => y + 0.06]] }, TAIL_OF(0.42, 7, 0.085, 0.13)), ...WINGS(0.7, 0.38) },
    'owl.vulture': { ...BIRD({ add: [ball(0, 0, 0, 0.215, 0.21, 0.42), limb(0, 0.06, 0.3, 0, 0.05, 0.36, 0.17, 0.12)] }, TAIL_OF(0.5, 7, 0.12, 0.24)), ...WINGS(0.95, 0.5, 1.25), ruff: { o: [0, 0.07, 0.34], k: 0.05, fine: 30, fur: [260, 0.09, 0.02, 'out'], add: [ball(0, 0.07, 0.34, 0.17, 0.14, 0.09)] }, head: { o: [0, 0.08, 0.36], k: 0.05, fine: 38, add: [limb(0, 0.07, 0.36, 0, 0.15, 0.52, 0.068, 0.06), ball(0, 0.19, 0.61, 0.095, 0.085, 0.12)], tight: [ball(0.055, 0.235, 0.66, 0.035, 0.018, 0.04)], bump: (x, y, z) => z < 0.52 ? Math.sin(z * 90) * 0.005 : 0 }, beak: { o: [0, 0.16, 0.7], k: 0.03, fine: 30, add: [limb(0, 0.17, 0.7, 0, 0.16, 0.82, 0.052, 0.036), limb(0, 0.16, 0.82, 0, 0.06, 0.88, 0.036, 0.007)] } },
    penguin: {
      body: { o: [0, 0.6, 0], k: 0.13, fine: 44, fur: [520, 0.06, 0.016, 'down'], add: [ball(0, 0.54, 0, 0.375, 0.47, 0.335), ball(0, 0.8, 0.01, 0.295, 0.3, 0.27), limb(0, 0.92, 0, 0, 1.1, 0.01, 0.245, 0.215), limb(0, 0.24, -0.25, 0, 0.1, -0.47, 0.1, 0.03), ball(0.16, 0.2, 0.06, 0.13, 0.13, 0.16)], paint: [[1, within(ball(0, 0.56, 0.3, 0.295, 0.53, 0.26))]] },
      head: { o: [0, 1.1, 0], k: 0.08, fine: 42, bare: [0.112, 1.278, 0.243, 0.1], fur: [360, 0.035, 0.012, 'back'], add: [ball(0, 1.25, 0.015, 0.262, 0.25, 0.255), ball(0.09, 1.2, 0.12, 0.13, 0.12, 0.12)], tight: [ball(0.115, 1.355, 0.215, 0.085, 0.03, 0.05, 0, 0.35)], paint: [[1, within(ball(0.115, 1.235, 0.21, 0.125, 0.115, 0.15))]] },
      beak: { o: [0, 1.2, 0.22], k: 0.03, fine: 34, add: [limb(0, 1.225, 0.23, 0, 1.2, 0.42, 0.076, 0.03), limb(0, 1.2, 0.42, 0, 1.165, 0.465, 0.028, 0.008)], tight: [limb(0, 1.165, 0.24, 0, 1.155, 0.4, 0.05, 0.018)], cut: [slab(0, 1.18, 0.4, 0.12, 0.004, 0.16, 0.003)], paint: [[1, (x, y) => y - 1.172]] },
      wing: { solo: true, k: 0.05, fine: 36, fur: [150, 0.05, 0.014, 'down'], add: [limb(0, 0.01, 0, 0, -0.1, 0, 0.075, 0.07), ball(0, -0.3, 0, 0.05, 0.31, 0.14)], bump: (x, y, z) => z < -0.04 ? Math.sin(y * 70) * 0.006 : 0 },
      foot: { solo: true, k: 0.035, fine: 34, add: [ball(0, 0, -0.03, 0.09, 0.05, 0.11), ...[-0.42, 0, 0.42].map(a => limb(0, 0, 0, Math.sin(a) * 0.2, -0.016, Math.cos(a) * 0.21, 0.046, 0.026)), ball(0, -0.02, 0.09, 0.1, 0.018, 0.1)] }
    },
    bin: { body: { o: [0, 0.52, 0.32], k: 0.03, fine: 46, add: [slab(0, 0.52, 0.32, 0.35, 0.5, 0.38, 0.06, 0.09)], tight: [slab(0, 0.98, 0.32, 0.4, 0.055, 0.43, 0.03)], bump: (x, y, z) => Math.abs(y - 0.45) < 0.36 && (x > 0.25 || z < 0.05) ? Math.max(0, Math.sin((x > 0.25 ? z : x) * 42)) * 0.018 : 0, paint: [[1, (x, y) => 0.935 - y]] }, lid: { o: [0, 0, 0], k: 0.05, fine: 44, add: [slab(0, 0.035, 0.42, 0.4, 0.05, 0.45, 0.045), ball(0, 0.06, 0.42, 0.33, 0.07, 0.36)], tight: [limb(0, 0.05, 0.88, 0.22, 0.05, 0.88, 0.035)], bump: (x, y) => y > 0.05 && x > 0.05 && x < 0.32 ? Math.max(0, Math.sin(x * 48)) * 0.012 : 0 } },
    meter: { body: { o: [0, 1.3, 0], k: 0.04, fine: 46, add: [slab(0, 1.27, 0, 0.26, 0.23, 0.15, 0.06), limb(0, 1.5, -0.03, 0, 1.5, 0.03, 0.262, 0.262)], cut: [slab(0, 1.9, 0.27, 0.6, 0.9, 0.1, 0.03), slab(0, 1.9, -0.27, 0.6, 0.9, 0.1, 0.03)], tight: [slab(0, 1.05, 0, 0.29, 0.035, 0.18, 0.02), slab(0, 1.58, 0.15, 0.19, 0.1, 0.03, 0.02)], paint: [[1, (x, y) => y - 1.085]] } },
    snake: { head: { o: [0, 0, 0], long: 1, k: 0.05, fine: 44, add: [ball(0, 0.03, 0, 0.125, 0.075, 0.13), ball(0.075, 0.02, -0.04, 0.07, 0.062, 0.09), limb(0, 0.035, 0.08, 0, 0.02, 0.2, 0.08, 0.055)], tight: [limb(0.055, 0.105, -0.02, 0.07, 0.1, 0.1, 0.026, 0.02), ball(0.03, 0.045, 0.24, 0.012)], paint: [[1, (x, y) => y - 0.0], [2, (x, y, z) => Math.max(0.35 - Math.cos(x * 55), 0.07 - y)]] }, jaw: { o: [0, 0, 0], long: 1, k: 0.04, fine: 30, add: [limb(0, -0.015, -0.02, 0, -0.01, 0.2, 0.075, 0.045)], cut: [slab(0, 0.06, 0.1, 0.2, 0.06, 0.3, 0.01)] } },
    // The giants
    mammoth: {
      body: { o: [0, 2.7, 0], long: 1, k: 0.6, fine: 46, fur: [3400, 0.62, 0.075, 'down'], add: [ball(0, 2.65, -0.5, 1.3, 1.2, 1.9), ball(0, 3.45, 0.5, 0.95, 0.95, 1.05), ball(0, 2.55, -1.6, 1.08, 1.15, 0.95), limb(0, 3.2, 1, 0, 3.3, 1.75, 0.98, 0.78), ball(0.75, 2.2, 1.1, 0.5, 0.75, 0.6), ball(0.72, 2.1, -1.3, 0.52, 0.8, 0.65)], paint: [[1, (x, y) => y - 2.05 - Math.sin(x * 9) * 0.1]] },
      head: { o: [0, 3.4, 2], k: 0.3, fine: 46, bare: [0.5, 3.62, 2.56, 0.3], fur: [1500, 0.36, 0.045, 'down'], add: [ball(0, 3.4, 2, 0.78, 0.86, 0.74), ball(0, 4.02, 1.9, 0.52, 0.55, 0.5), limb(0, 3.2, 2.45, 0, 2.95, 2.82, 0.44, 0.35), limb(0.36, 2.98, 2.35, 0.48, 2.82, 2.6, 0.26, 0.21)], tight: [ball(0.46, 3.74, 2.6, 0.26, 0.1, 0.18)], paint: [[1, ball(0, 4.2, 1.85, 0.62, 0.42, 0.62)]] },
      leg: { solo: true, k: 0.18, fine: 34, only: 0, fur: [520, 0.34, 0.045, 'down'], add: [limb(0, 0.1, 0, 0, -0.85, 0.02, 0.55, 0.42), limb(0, -0.85, 0.02, 0, -1.6, 0.03, 0.42, 0.42), ball(0, -1.72, 0.06, 0.48, 0.18, 0.5)], paint: [[2, (x, y) => y + 1.62]] },
      ear: { solo: true, k: 0.12, fine: 34, fur: [260, 0.2, 0.035, 'down'], add: [ball(0.18, -0.22, -0.05, 0.34, 0.56, 0.1), limb(0, 0.05, 0, 0.12, 0, 0, 0.16, 0.12)] }
    },
    yeti: {
      body: { o: [0, 2.6, 0], k: 0.45, fine: 48, fur: [3200, 0.42, 0.055, 'down'], add: [ball(0, 2.5, 0, 0.95, 1.05, 0.78), ball(0, 3.05, 0, 1.05, 0.75, 0.78), ball(0.42, 3.05, 0.42, 0.45, 0.42, 0.36), ball(0, 2.1, 0.18, 0.8, 0.65, 0.7), ball(0.95, 3.4, 0.05, 0.42, 0.42, 0.42), limb(0, 3.5, 0, 0, 3.95, 0.12, 0.5, 0.42), ball(0.42, 1.6, 0, 0.45, 0.45, 0.45)], paint: [[1, within(ball(0, 2.6, 0.75, 0.55, 0.85, 0.5))]] },
      head: { o: [0, 3.9, 0.15], k: 0.22, fine: 50, bare: [0.2, 4.1, 0.78, 0.3], fur: [1300, 0.24, 0.035, 'back'], add: [ball(0, 4.15, 0.16, 0.66, 0.64, 0.6), ball(0, 3.92, 0.48, 0.42, 0.34, 0.36), ball(0.3, 3.95, 0.3, 0.28, 0.32, 0.28)], tight: [limb(0, 4.31, 0.74, 0.34, 4.27, 0.6, 0.12, 0.1), ball(0, 4.06, 0.86, 0.13, 0.09, 0.08), ball(0.55, 4.12, 0.1, 0.09, 0.16, 0.12)], cut: [ball(0.2, 4.15, 0.84, 0.12, 0.09, 0.09)], paint: [[1, within(ball(0, 4.0, 0.8, 0.46, 0.36, 0.42))]] },
      jaw: { o: [0, 3.82, 0.4], k: 0.12, fine: 32, fur: [240, 0.28, 0.03, 'down'], add: [limb(0, 3.7, 0.62, 0.24, 3.72, 0.5, 0.15, 0.14)], paint: [[1, (x, y) => 3.75 - y]] },
      horn: { solo: true, k: 0.08, fine: 36, add: [limb(0, -0.05, 0, 0.22, 0.25, 0, 0.17, 0.13), limb(0.22, 0.25, 0, 0.24, 0.6, 0.05, 0.13, 0.08), limb(0.24, 0.6, 0.05, 0.1, 0.9, 0.12, 0.08, 0.015)], bump: (x, y) => Math.max(0, Math.sin(y * 42)) * 0.018 },
      arm: { solo: true, k: 0.2, fine: 32, fur: [640, 0.34, 0.045, 'down'], add: [limb(0, 0, 0, 0, -1.25, 0, 0.42, 0.33), ball(0, -0.45, 0.06, 0.38, 0.45, 0.36)] },
      fore: { solo: true, k: 0.16, fine: 40, fur: [420, 0.36, 0.045, 'down'], add: [limb(0, 0, 0, 0, -0.75, 0.05, 0.37, 0.34), limb(0, -0.75, 0.05, 0, -1.25, 0.08, 0.34, 0.24)] },
      hand: { solo: true, k: 0.09, fine: 40, add: [ball(0, -0.08, 0.04, 0.27, 0.28, 0.17), ...[-0.2, -0.07, 0.07, 0.2].flatMap(x => [limb(x, -0.24, 0.05, x * 1.15, -0.5, 0.12, 0.085, 0.075), limb(x * 1.15, -0.5, 0.12, x * 1.1, -0.68, 0.26, 0.075, 0.055)]), limb(-0.22, -0.02, 0.1, -0.3, -0.24, 0.26, 0.085, 0.06)] },
      leg: { solo: true, k: 0.18, fine: 34, fur: [620, 0.34, 0.045, 'down'], add: [limb(0, 0.1, 0, 0, -0.7, 0.08, 0.5, 0.38), limb(0, -0.7, 0.08, 0, -1.3, 0, 0.38, 0.32)] }, foot: { solo: true, k: 0.1, fine: 34, add: [ball(0, 0, 0, 0.32, 0.2, 0.52), ...[-0.24, -0.08, 0.08, 0.24].map(x => ball(x, -0.03, 0.52 - Math.abs(x) * 0.4, 0.105, 0.105, 0.15))] }
    },
    narwhal: {
      body: { o: [0, 0.95, 0], long: 1, k: 0.5, fine: 80, add: [ball(0, 0.95, 0.5, 1.02, 0.95, 2.1), ball(0, 1.05, 2.25, 0.82, 0.8, 0.88), ball(0, 1.32, 2.55, 0.55, 0.5, 0.6), limb(0, 0.95, -1, 0, 0.98, -2.9, 0.72, 0.2)], tight: [limb(0, 1.86, 0.4, 0, 1.6, -1.2, 0.13, 0.06), limb(0, 0.76, 3.08, 0.5, 0.86, 2.75, 0.1, 0.06)], paint: [[3, (x, y, z) => Math.max(Math.abs(y - 0.84 - x * x * 0.35) - 0.05, 2.35 - z)], [1, (x, y, z) => y - 0.72 - Math.sin(z * 3.1) * 0.05], [2, (x, y, z) => 0.62 - Math.sin(x * 9 + z * 2) * Math.sin(z * 6.5 + y) - Math.sin(x * 21 + z * 17) * 0.25 + Math.max(0, 1.2 - y)]] },
      fin: { solo: true, k: 0.16, fine: 38, add: [limb(0, 0, 0, 0.35, -0.12, -0.05, 0.22, 0.17), ball(0.62, -0.24, -0.18, 0.42, 0.075, 0.27, 0, -0.3)] },
      fluke: { solo: true, k: 0.16, fine: 40, add: [limb(0, 0, 0.1, 0.3, 0, -0.1, 0.16, 0.13), limb(0.3, 0, -0.1, 0.95, 0, -0.5, 0.13, 0.03), ball(0.45, 0, -0.3, 0.45, 0.06, 0.26)] },
      tusk: { solo: true, long: 1, k: 0.02, fine: 110, add: [limb(0, 0, 0, 0, 0, 3, 0.14, 0.012)], bump: (x, y, z) => Math.sin(Math.atan2(y, x) * 2 + z * 17) * 0.016 * (1 - z / 3.3), paint: [[1, (x, y, z) => Math.sin(Math.atan2(y, x) * 2 + z * 17) + 0.55]] }
    },
    ram: {
      body: { o: [0, 2.2, 0], k: 0.3, fine: 52, add: [ball(0, 2.4, 0, 0.98, 0.98, 0.76), ball(0, 2.9, 0, 0.85, 0.5, 0.65), limb(0.6, 3.05, 0, 0.95, 2.95, 0.03, 0.4, 0.34), limb(0, 1.9, 0, 0, 1.1, 0, 0.86, 0.9)], cut: [slab(0, 0.2, 0, 2, 0.62, 2, 0.02)], tight: [limb(0.1, 2.75, 0.68, 0.5, 3.1, 0.45, 0.1, 0.13), limb(0.42, 1.55, 0.74, 0.66, 1.62, 0.6, 0.09, 0.08)], bump: (x, y, z) => (y < 1.9 ? Math.sin(Math.atan2(x, z) * 9) * 0.035 * (1.9 - y) : 0) + Math.max(0, Math.sin(y * 13 + x * 3) - 0.75) * 0.03 },
      head: { o: [0, 3.72, 0.35], k: 0.14, fine: 48, bare: [0.21, 3.85, 0.76, 0.18], fur: [500, 0.09, 0.018, 'back'], add: [ball(0, 3.78, 0.33, 0.42, 0.44, 0.44), limb(0, 3.7, 0.6, 0, 3.52, 1.02, 0.31, 0.2), ball(0.2, 3.62, 0.5, 0.2, 0.2, 0.22)], tight: [ball(0.2, 3.94, 0.68, 0.17, 0.06, 0.1), ball(0.07, 3.56, 1.16, 0.1, 0.085, 0.09)], cut: [ball(0.085, 3.585, 1.25, 0.03, 0.022, 0.04)], paint: [[1, within(ball(0, 3.48, 1.12, 0.3, 0.17, 0.25))]] },
      ear: { solo: true, k: 0.05, fine: 28, fur: [90, 0.07, 0.018, 'out'], add: [ball(0.2, -0.03, 0, 0.22, 0.09, 0.05, 0, -0.25), limb(0, 0, 0, 0.1, 0, 0, 0.06, 0.07)] },
      wool: { solo: true, k: 0.06, fine: 20, fur: [170, 0.5, 0.16, 'out'], bump: (x, y, z) => (Math.sin(x * 9) * Math.sin(y * 8 + 1) + Math.sin(z * 9 + y * 4)) * 0.06, add: [ball(0, 0, 0, 0.86)] },
      arm: { solo: true, k: 0.16, fine: 34, add: [limb(0, 0, 0, 0, -0.75, 0, 0.36, 0.3), limb(0, -0.75, 0, 0, -1.3, 0.02, 0.3, 0.27)], bump: (x, y) => Math.max(0, Math.sin(y * 19) - 0.3) * 0.03 }, hand: { solo: true, k: 0.05, fine: 34, add: [ball(0, 0.02, 0, 0.19, 0.2, 0.13), limb(-0.16, 0.05, 0.05, -0.2, -0.1, 0.17, 0.055, 0.045)] },
      leg: { solo: true, k: 0.12, fine: 28, add: [limb(0, 0.05, 0, 0, -0.95, 0, 0.27, 0.22)], bump: (x, y) => Math.max(0, Math.sin(y * 22)) * 0.012 }, shoe: { solo: true, k: 0.07, fine: 32, add: [ball(0, 0, 0, 0.19, 0.12, 0.22), ball(0, -0.03, 0.2, 0.18, 0.1, 0.22)], tight: [slab(0, -0.12, 0.09, 0.19, 0.03, 0.4, 0.03)], paint: [[1, (x, y) => y + 0.09]] }
    }
  };
  CLAY.eye = { lid: { make: () => {                         // a cap over the top of the eye, turned in at the edge
    const out = [], N = 20, ring = (i, j) => { const a = i / N * TAU, [w, y, u, v] = [[0, 1.16, 0, 1], [0.6, 0.99, 0.52, 0.85], [0.99, 0.6, 0.85, 0.52], [1.14, 0.27, 0.98, 0.18], [1.15, 0.19, 0.9, -0.4], [1.1, 0.14, 0.3, -0.95], [0.9, 0.16, 0, -1]][j]; return [Math.cos(a) * w, y, Math.sin(a) * w, Math.cos(a) * u, v, Math.sin(a) * u]; };
    for (let j = 0; j < 6; j++) for (let i = 0; i < N; i++) { const a = ring(i, j), b = ring(i + 1, j), c = ring(i + 1, j + 1), d = ring(i, j + 1); out.push(...a, ...b, ...c, ...a, ...c, ...d); }
    return [new Float32Array(out)];
  } } };
  const HEAVY = /^(mammoth|yeti|narwhal|ram|eye)$/;
  function halve(flat, axis, at) {                         // cuts a skin in two, for the lightsaber
    const out = [[], []], mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
    for (let i = 0; i < flat.length; i += 18) {
      const t = [0, 6, 12].map(o => Array.from(flat.subarray(i + o, i + o + 6))), v = t.map(p => p[axis] - at), n = v.filter(q => q < 0).length;
      if (!n || n === 3) { out[n ? 0 : 1].push(...t[0], ...t[1], ...t[2]); continue; }
      const j = v.findIndex(q => q < 0 === (n === 1)), k = (j + 1) % 3, l = (j + 2) % 3, b = mix(t[j], t[k], v[j] / (v[j] - v[k])), c = mix(t[j], t[l], v[j] / (v[j] - v[l]));
      out[n === 1 ? 0 : 1].push(...t[j], ...b, ...c); out[n === 1 ? 1 : 0].push(...b, ...t[k], ...t[l], ...b, ...t[l], ...c);
    }
    return out.map(l => new Float32Array(l));
  }
  // How finely each level is made, the fewest cells it may have, and its fur: how much of it, how long and how wide
  const LEVEL = { close: [1, 0, 1, 1, 1], half: [0.66, 16, 0.5, 1.04, 1.7], plain: [0.44, 13, 1 / 8, 1.1, 2.8], tiny: [0.21, 8, 1 / 32, 1.2, 5] };
  function* sculpt(name, level) {
    const made = {};
    for (const part in CLAY[name]) {
      const M = CLAY[name][part], [fine, least, many, long, wide] = LEVEL[level], fur = M.fur && [Math.floor(M.fur[0] * many), M.fur[1] * long, M.fur[2] * wide, M.fur[3]], skin = M.make ? M.make() : yield* carve(level === 'close' ? M : { ...M, fine: Math.max(least, (M.fine || 36) * fine), fur }); yield;
      const pack = function* (list) { const out = []; for (let g = 0; g < list.length; g++) { const f = list[g]; out[g] = f && f.length ? indexed(f, true) : null; yield; } return out; };
      if (part === 'body' && !HEAVY.test(name)) { const o = M.o, two = []; for (let g = 0; g < skin.length; g++) { const f = skin[g]; two[g] = f && f.length ? name === 'penguin' ? halve(f, 1, 0.64 - o[1]) : halve(f, 2, -o[2]) : []; yield; } made.low = yield* pack(two.map(t => t[0])); made.top = yield* pack(two.map(t => t[1])); } else made[part] = yield* pack(skin);
      yield;
    }
    return made;
  }
  return { CLAY, HEAVY, sculpt };
}
const { CLAY, HEAVY, sculpt } = pottery(hypot, TAU, rngOf, indexed);
const kin = T => T.body === 'critter' ? 'critter.' + T.skin : T.body === 'owl' ? T.skin ? 'owl.' + T.skin : T.noun === 'Parrot' || T.id === 'parrot' ? 'owl.parrot' : 'owl' : T.body;
// Each kind of body on this map has a plain set of parts, made while it loads. Three more are made as you play: one for far off, one for a few metres away and one for close up
const MANY = /wool|bead|wart|lid/, models = {};
const wanted = () => ['eye', ...new Set(Object.values(TYPES).map(kin))].filter(k => CLAY[k]);
// Onto the graphics card
function cast(name, kind, made, set = {}, last = true) {  // last: false while there are more parts to come
  const send = (type, data) => { const b = gl.createBuffer(); gl.bindBuffer(type, b); gl.bufferData(type, data, gl.STATIC_DRAW); return b; };
  for (const part in made) set[part] = made[part].map((m, g) => { if (!m || !m.list.length) return null; gl.bindVertexArray(null); const mesh = { vbo: send(gl.ARRAY_BUFFER, m.corners), ibo: send(gl.ELEMENT_ARRAY_BUFFER, m.list), count: m.list.length, closed: false }, b = R.moving[`${name}~${kind}~${part}${g}`] = new Batch(mesh, MANY.test(part) ? 600 : HEAVY.test(name) ? 40 : 260); b.mesh = mesh; return b; });
  gl.bindVertexArray(null); if (!last) return;
  const all = models[name] ||= {}; all[kind] = set;
  for (const [a, b] of [['close', 'plain'], ['half', 'plain'], ['plain', 'tiny']]) for (const part in all[a] || {}) all[a][part].forEach((x, g) => { const y = all[b]?.[part]?.[g]; if (x && y && !x.dim) x.shadeWith(y); });
  gl.bindVertexArray(null);
}
function uncast(name) {
  for (const k in R.moving) if (k.startsWith(name + '~')) { const b = R.moving[k]; for (const v of [b.mesh.vbo, b.mesh.ibo, b.buf]) gl.deleteBuffer(v); gl.deleteVertexArray(b.vao); if (b.dim) gl.deleteVertexArray(b.dim.vao); delete R.moving[k]; }
  delete models[name]; if (bench?.name === name) bench = null;
}
// The detailed ones are made on a background thread, starting with whatever's closest, so the game only has to hand them to the
// graphics card. If the browser won't allow that, they're made here instead, a few milliseconds a frame
let bench = null, potter;
function hire() {
  const quitting = () => { potter?.terminate(); potter = null; if (bench && !bench.made) bench = null; };
  try {
    potter = new Worker(URL.createObjectURL(new Blob([`'use strict';
      const { sculpt } = (${pottery})(${hypot}, ${TAU}, ${rngOf}, ${indexed});
      onmessage = ({ data: { name, level, id } }) => {
        const work = sculpt(name, level), send = []; let step; while (!(step = work.next()).done);
        for (const part of Object.values(step.value)) for (const m of part) if (m) { m.corners = m.corners.slice(); m.list = m.list.slice(); send.push(m.corners.buffer, m.list.buffer); }
        postMessage({ id, made: step.value }, send);
      };`], { type: 'text/javascript' })));
    potter.onmessage = ({ data }) => { if (bench?.id === data.id) finished(data.made); };       // not if the map has changed since
    potter.onerror = e => { e.preventDefault(); quitting(); };
    potter.quitting = quitting;
  } catch { potter = null; }
}
const finished = made => { bench.made = made; bench.left = Object.keys(made); bench.set = {}; };
let jobs = 0;
function refine() {
  if (!W || mode === 'menu' || mode === 'loading') return;
  if (!bench || !models[bench.name]) {
    const all = wanted().filter(k => models[k]), kind = ['tiny', 'plain', 'half', 'close'].find(l => all.some(k => !models[k][l])) || 'close', todo = all.filter(k => !models[k][kind]); if (!todo.length) return;
    let name = todo[0], least = 1e9; for (const f of foes) { const k = kin(TYPES[f.type]), d = hypot(f.x - me.x, f.z - me.z); if (d < least && todo.includes(k)) { least = d; name = k; } }
    if (potter === undefined) hire();
    bench = { name, kind, id: ++jobs, from: performance.now() }; if (potter) potter.postMessage({ name, level: kind, id: jobs }); else bench.work = sculpt(name, kind);
  }
  const until = performance.now() + (mode === 'playing' ? 1.5 : 12); let step;
  if (bench.made) {                                      // finished: onto the graphics card, one part a frame while you play, as several at once can be felt
    do { const part = bench.left.pop(), last = !bench.left.length; cast(bench.name, bench.kind, { [part]: bench.made[part] }, bench.set, last); if (last) { bench = null; return; } } while (mode !== 'playing' && performance.now() < until);
    return;
  }
  if (!bench.work) { if (performance.now() - bench.from > 20000) potter?.quitting(); return; }       // never answered: do it here
  do step = bench.work.next(); while (!step.done && performance.now() < until);
  if (step.done) finished(step.value);
}
