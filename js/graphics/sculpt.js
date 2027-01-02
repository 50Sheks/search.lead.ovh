/* Enemy models, sculpted like clay on a background thread */
'use strict';

/* ================= Sculpting ================= */
/* Animals are modelled in clay: balls, limbs and slabs melted into each other, then covered in a smooth skin. Each shape is a function
   giving the distance to its surface, less than 0 inside. x is always positive, as both sides are the same.
   A model has: o, the point it turns about; add, shapes blended over a distance k; tight, ones that keep more of an edge; cut, ones taken away;
   bump, how far the surface is raised; paint, [colour number, where] for markings (first come, first served); fur, [tufts, length, width, which way it lies];
   long, if it runs front to back; fine, how many cells across; make, for things that aren't clay at all */
// All of it is in one function that uses nothing but what it's handed, as its text is also sent to a background thread (see refine)
function pottery(hypot, TAU, rngOf, indexed, menagerie, armoury) {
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

  const CLAW = (fat, long) => ({ hand: { solo: true, k: 0.05, fine: 32, add: [limb(0, 0, -0.14, 0, 0, 0, 0.07 * fat, 0.1 * fat), ball(0, 0, 0.12, 0.17 * fat, 0.14 * fat, 0.22), limb(0.07 * fat, 0.01, 0.24, 0.1 * fat, 0.01, 0.24 + long * 0.6, 0.085 * fat, 0.055 * fat), limb(0.1 * fat, 0.01, 0.24 + long * 0.6, 0.015, 0, 0.24 + long, 0.052 * fat, 0.014)], tight: [0, 1, 2, 3].map(i => ball(0.045 * fat, 0.01, 0.3 + i * long * 0.17, 0.022, 0.02, 0.022)), bump: (x, y, z) => Math.max(0, Math.sin(x * 55) * Math.sin(y * 55 + 1) * Math.sin(z * 50)) * 0.012 * fat, paint: [[1, (x, y, z) => 0.24 + long * 0.62 - z]] }, nip: { solo: true, k: 0.04, fine: 26, add: [ball(0, 0, 0, 0.055 * fat), limb(0, 0, 0, -0.03 * fat, 0, long * 0.5, 0.06 * fat, 0.045 * fat), limb(-0.03 * fat, 0, long * 0.5, 0.04 * fat, 0, long * 0.9, 0.045 * fat, 0.012)], paint: [[1, (x, y, z) => long * 0.5 - z]] } });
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
    scorpion: {
      body: { o: [0, 0.38, 0], long: 1, k: 0.05, fine: 48, add: [ball(0, 0.38, 0.22, 0.27, 0.14, 0.26), ball(0, 0.42, 0.3, 0.15, 0.12, 0.17), ...[0, 1, 2, 3, 4, 5].map(i => ball(0, 0.38, -0.03 - i * 0.115, 0.3 - i * 0.03 - (i === 0 ? 0.02 : 0), 0.155 - i * 0.008, 0.085))], tight: [limb(0.06, 0.52, 0.36, 0.09, 0.53, 0.16, 0.03, 0.02)], paint: [[1, (x, y, z) => Math.max(y - 0.33, -1)], [1, (x, y, z) => Math.max(0.55 - Math.sin((z + 0.03) * 54.6 - 1.2), z - 0.06)]] },
      ...CLAW(0.74, 0.36), leg: LIMB2([0.26, 0.13, 0], [0.45, -0.36, 0.02], 0.042, 0.034, 0.008, { fine: 32, paint: [[1, (x, y) => y + 0.1]] }),
      bead: { solo: true, k: 0.03, fine: 22, add: [limb(0, -0.45, 0, 0, 0.4, 0, 0.62, 0.86), ball(0, 0.42, 0, 0.98, 0.3, 0.98)], paint: [[1, (x, y) => 0.22 - y]] }, sting: { solo: true, k: 0.05, fine: 30, add: [ball(0, 0, 0, 0.13, 0.12, 0.15), limb(0, 0, 0.08, 0, 0.0, 0.22, 0.07, 0.035), limb(0, 0, 0.22, 0, -0.12, 0.33, 0.035, 0.006)], paint: [[1, (x, y, z) => 0.19 - z]] }
    },
    gator: {
      body: { o: [0, 0.36, 0], long: 1, k: 0.11, fine: 54, add: [ball(0, 0.36, 0, 0.38, 0.2, 0.68), ball(0.24, 0.34, 0.4, 0.17, 0.15, 0.17), ball(0.24, 0.34, -0.45, 0.17, 0.15, 0.18), limb(0, 0.36, 0.5, 0, 0.4, 0.82, 0.25, 0.22), limb(0, 0.34, -0.5, 0, 0.32, -0.86, 0.25, 0.2)], tight: [0, 1, 2, 3, 4, 5, 6, 7].flatMap(i => { const z = 0.62 - i * 0.18, h = 0.045 * Math.sin((i + 1) / 9 * Math.PI) + (i > 6 ? -0.02 : 0); return [limb(0.08, 0.5 + h, z, 0.1, 0.62 + h, z - 0.06, 0.055, 0.012), limb(0.23, 0.47 + h, z - 0.08, 0.26, 0.55 + h, z - 0.13, 0.045, 0.01)]; }), paint: [[1, under(0.27)], [2, (x, y, z) => Math.max(0.35 - Math.sin(z * 13 + x * 5), 0.42 - y)]] },
      head: { o: [0, 0.44, 0.85], long: 1, k: 0.07, fine: 50, add: [ball(0, 0.47, 0.88, 0.235, 0.115, 0.2), limb(0.1, 0.46, 1, 0.075, 0.46, 1.48, 0.1, 0.078), ball(0, 0.46, 1.54, 0.13, 0.075, 0.09)], tight: [ball(0.14, 0.575, 0.86, 0.075, 0.06, 0.1), ball(0.05, 0.535, 1.55, 0.045, 0.035, 0.05), ...[0, 1, 2, 3].map(i => ball(0.05, 0.535, 1.06 + i * 0.1, 0.03, 0.022, 0.035))], cut: [ball(0.05, 0.57, 1.56, 0.016)], paint: [[1, (x, y) => y - 0.41]] },
      jaw: { o: [0, 0.36, 0.85], long: 1, k: 0.06, fine: 40, add: [limb(0.1, 0.345, 0.86, 0.06, 0.345, 1.5, 0.088, 0.055)], paint: [[1, (x, y) => y - 0.345]] }, ...LEGS(0.088, 0.32, { thigh: 1.25, paw: 1.1, fur: [1, 0.001, 0.001, 'down'] })
    },
    walrus: {
      body: { o: [0, 0.8, 0], k: 0.14, fine: 44, add: [ball(0, 0.62, 0, 0.51, 0.46, 0.45), ball(0, 1.05, 0, 0.44, 0.5, 0.4), limb(0.2, 1.36, 0, 0.36, 1.26, 0.02, 0.15, 0.13)], tight: [ball(0, 0.33, 0, 0.5, 0.05, 0.445), limb(0, 1.45, 0.06, 0.2, 1.46, 0, 0.1, 0.09)], bump: (x, y, z) => y < 0.75 ? Math.sin(Math.atan2(x, z) * 13) * 0.014 * (0.75 - y) * 2 : 0, paint: [[1, (x, y) => y - 0.345], [1, (x, y, z) => Math.abs(y - 1.48) - 0.03]] },
      head: { o: [0, 1.45, 0.03], k: 0.1, fine: 42, fur: [140, 0.03, 0.01, 'down'], add: [ball(0, 1.6, 0.02, 0.32, 0.3, 0.31), ball(0, 1.42, 0.02, 0.3, 0.16, 0.28), ball(0.115, 1.5, 0.3, 0.145, 0.115, 0.12), limb(0, 1.6, 0.25, 0, 1.58, 0.36, 0.13, 0.08)], tight: [ball(0.13, 1.745, 0.27, 0.07, 0.03, 0.05)], bump: (x, y, z) => z < 0.1 ? Math.max(0, Math.sin(y * 48)) * 0.012 : 0, paint: [[1, ball(0.115, 1.49, 0.36, 0.15, 0.115, 0.1)]] },
      tusk: { solo: true, k: 0.03, fine: 30, add: [limb(0, 0, 0, 0, -0.18, 0.05, 0.042, 0.034), limb(0, -0.18, 0.05, 0, -0.36, 0.03, 0.034, 0.008)] },
      arm: { solo: true, k: 0.07, fine: 34, add: [limb(0, 0.02, 0, 0, -0.26, 0.02, 0.13, 0.1), ball(0, -0.46, 0.06, 0.085, 0.17, 0.13)], tight: [-1, 0, 1].map(i => limb(0, -0.58, 0.06 + i * 0.07, 0, -0.64, 0.07 + i * 0.085, 0.036, 0.02)), paint: [[1, (x, y) => -0.27 - y], [2, (x, y) => -0.32 - y]] }, foot: { solo: true, k: 0.05, fine: 26, add: [ball(0, 0, 0, 0.15, 0.085, 0.25), ...[-1, 0, 1].map(i => limb(i * 0.07, -0.02, 0.18, i * 0.11, -0.03, 0.3, 0.05, 0.035))] }
    },
    'owl.vulture': { ...BIRD({ add: [ball(0, 0, 0, 0.215, 0.21, 0.42), limb(0, 0.06, 0.3, 0, 0.05, 0.36, 0.17, 0.12)] }, TAIL_OF(0.5, 7, 0.12, 0.24)), ...WINGS(0.95, 0.5, 1.25), ruff: { o: [0, 0.07, 0.34], k: 0.05, fine: 30, fur: [260, 0.09, 0.02, 'out'], add: [ball(0, 0.07, 0.34, 0.17, 0.14, 0.09)] }, head: { o: [0, 0.08, 0.36], k: 0.05, fine: 38, add: [limb(0, 0.07, 0.36, 0, 0.15, 0.52, 0.068, 0.06), ball(0, 0.19, 0.61, 0.095, 0.085, 0.12)], tight: [ball(0.055, 0.235, 0.66, 0.035, 0.018, 0.04)], bump: (x, y, z) => z < 0.52 ? Math.sin(z * 90) * 0.005 : 0 }, beak: { o: [0, 0.16, 0.7], k: 0.03, fine: 30, add: [limb(0, 0.17, 0.7, 0, 0.16, 0.82, 0.052, 0.036), limb(0, 0.16, 0.82, 0, 0.06, 0.88, 0.036, 0.007)] } },
    snake: { head: { o: [0, 0, 0], long: 1, k: 0.05, fine: 44, add: [ball(0, 0.03, 0, 0.125, 0.075, 0.13), ball(0.075, 0.02, -0.04, 0.07, 0.062, 0.09), limb(0, 0.035, 0.08, 0, 0.02, 0.2, 0.08, 0.055)], tight: [limb(0.055, 0.105, -0.02, 0.07, 0.1, 0.1, 0.026, 0.02), ball(0.03, 0.045, 0.24, 0.012)], paint: [[1, (x, y) => y - 0.0], [2, (x, y, z) => Math.max(0.35 - Math.cos(x * 55), 0.07 - y)]] }, jaw: { o: [0, 0, 0], long: 1, k: 0.04, fine: 30, add: [limb(0, -0.015, -0.02, 0, -0.01, 0.2, 0.075, 0.045)], cut: [slab(0, 0.06, 0.1, 0.2, 0.06, 0.3, 0.01)] } },
  };
  CLAY.eye = { lid: { make: () => {                         // a cap over the top of the eye, turned in at the edge
    const out = [], N = 20, ring = (i, j) => { const a = i / N * TAU, [w, y, u, v] = [[0, 1.16, 0, 1], [0.6, 0.99, 0.52, 0.85], [0.99, 0.6, 0.85, 0.52], [1.14, 0.27, 0.98, 0.18], [1.15, 0.19, 0.9, -0.4], [1.1, 0.14, 0.3, -0.95], [0.9, 0.16, 0, -1]][j]; return [Math.cos(a) * w, y, Math.sin(a) * w, Math.cos(a) * u, v, Math.sin(a) * u]; };
    for (let j = 0; j < 6; j++) for (let i = 0; i < N; i++) { const a = ring(i, j), b = ring(i + 1, j), c = ring(i + 1, j + 1), d = ring(i, j + 1); out.push(...a, ...b, ...c, ...a, ...c, ...d); }
    return [new Float32Array(out)];
  } } };
  const more = { hypot, TAU, ball, limb, slab, melt, LEGS, PRONG, ROUND_EAR, LIMB2, BIRD, TAIL_OF, WINGS, within, under }; Object.assign(CLAY, menagerie(more), armoury(more));
  // What the army puts on its animals: a dog's vest, and plate for the bears and boars
  const { over } = more, banded = (z, a, b, w) => Math.max(z - b, a - z, 0.012 - Math.abs((((z - a) / w) % 1 + 1) % 1 - 0.5) * w); const shell = (body, fat, where, extra = {}) => ({ o: body.o, long: 1, k: 0.02, fine: 54, add: [over(body.add, body.k, fat, where)], ...extra }), trim = [1, x => x - 0.03];
  CLAY.wolf.vest = shell(CLAY.wolf.body, 0.022, (x, y, z) => Math.max(z - 0.34, -0.2 - z, 0.7 - y - Math.max(0, z) * 0.3), { paint: [[1, (x, y, z) => Math.max(Math.abs(z - 0.2) - 0.02, -1)], [1, (x, y, z) => Math.max(Math.abs(y - 0.9) - 0.018, 0.1 - x)], [2, (x, y, z) => Math.max(Math.abs(y - 0.82) - 0.025, Math.abs(z + 0.02) - 0.08, 0.1 - x)]] });
  CLAY.bear.mail = shell(CLAY.bear.body, 0.05, (x, y, z) => Math.max(0.95 - y, banded(z, -0.95, 0.75, 0.34)), { fine: 60, paint: [[1, (x, y, z) => Math.max(Math.abs(x) - 0.05, 1 - y)], [2, (x, y, z) => Math.max(Math.abs(y - 1.05) - 0.035, Math.sin((y + z) * 44) * 0.02)]] }); CLAY.bear.helm = shell(CLAY.bear.head, 0.03, (x, y, z) => Math.max(1.16 - y - Math.max(0, z - 1.3) * 0.2, z - 1.5, 1.0 - z), { cut: [ball(0.12, 1.235, 1.385, 0.065, 0.05, 0.08), ball(0.19, 1.41, 1.05, 0.1, 0.1, 0.06)], paint: [trim] });
  CLAY.boar.mail = shell(CLAY.boar.body, 0.03, (x, y, z) => Math.max(0.62 - y, banded(z, -0.52, 0.4, 0.23)), { paint: [[1, (x, y, z) => Math.max(Math.abs(x) - 0.035, 0.7 - y)], [2, (x, y, z) => Math.max(Math.abs(y - 0.68) - 0.025, Math.sin((y + z) * 60) * 0.02)]] }); CLAY.boar.helm = shell(CLAY.boar.head, 0.018, (x, y, z) => Math.max(0.02 - y, z - 0.4, -0.02 - z), { cut: [ball(0.12, 0.065, 0.2, 0.045, 0.035, 0.05)], paint: [trim] });
  // Big ones, whose bodies a lightsaber doesn't cut in two
  const HEAVY = /^(eye|kit|mount|wheel|rex|spino|carno|theri|trike|stego|anky|brachio|mosa|heli|tank|mech|train|gunboat|bomber|mole|haddock|kraken|truck|sidecar|siren|mine|drone|robodog)$/;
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
      if (part === 'body' && !HEAVY.test(name)) { const o = M.o || [0, 0, 0], two = []; for (let g = 0; g < skin.length; g++) { const f = skin[g]; two[g] = f && f.length ? name === 'penguin' ? halve(f, 1, 0.64 - o[1]) : halve(f, 2, -o[2]) : []; yield; } made.low = yield* pack(two.map(t => t[0])); made.top = yield* pack(two.map(t => t[1])); } else made[part] = yield* pack(skin);
      yield;
    }
    return made;
  }
  return { CLAY, HEAVY, sculpt, clay: { carve, ball, limb, slab } };
}
const { CLAY, HEAVY, sculpt, clay } = pottery(hypot, TAU, rngOf, indexed, menagerie, armoury);
const kin = T => T.body === 'soldier' ? 'kit' : T.skin && CLAY[T.body + '.' + T.skin] ? T.body + '.' + T.skin : T.body;
// Each kind of body on this map has a plain set of parts, made while it loads. Three more are made as you play: one for far off, one for a few metres away and one for close up
const MANY = /wool|bead|wart|lid/, models = {};
// Every model this map uses: what each enemy's made of, and what it carries or rides about on
const extras = T => [T.kit || T.war ? 'kit' : '', T.mounts || T.kit?.rider || /^(truck|sidecar|heli|tank|gunboat)$/.test(T.body) ? 'mount' : '', /^(truck|sidecar)$/.test(T.body) ? 'wheel' : '', T.body === 'mole' ? 'tank' : '', T.drops || T.kit?.bomb ? 'drone' : ''];
const wanted = (types = Object.values(TYPES)) => [...new Set(['man', 'eye', ...types.flatMap(T => [kin(T), ...extras(T)])])].filter(k => CLAY[k]);
// Onto the graphics card
function cast(name, kind, made, set = {}, last = true) {  // last: false while there are more parts to come
  const send = (type, data) => { const b = gl.createBuffer(); gl.bindBuffer(type, b); gl.bufferData(type, data, gl.STATIC_DRAW); return b; };
  for (const part in made) set[part] = made[part].map((m, g) => { if (!m || !m.list.length) return null; gl.bindVertexArray(null); const mesh = { vbo: send(gl.ARRAY_BUFFER, m.corners), ibo: send(gl.ELEMENT_ARRAY_BUFFER, m.list), count: m.list.length, closed: false }, b = R.moving[`${name}~${kind}~${part}${g}`] = new Batch(mesh, MANY.test(part) ? 600 : name === 'man' ? 160 : HEAVY.test(name) ? 40 : 260); b.mesh = mesh; return b; });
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
      const { sculpt } = (${pottery})(${hypot}, ${TAU}, ${rngOf}, ${indexed}, ${menagerie}, ${armoury});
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
    let name = todo[0], least = 1e9; for (const f of foes) { const d = hypot(f.x - me.x, f.z - me.z); if (d < least) for (const k of [kin(TYPES[f.type]), ...extras(TYPES[f.type])]) if (todo.includes(k)) { least = d; name = k; break; } }
    if (me.driving && me.gunner && todo.includes('mount')) name = 'mount';        // the gun right in front of you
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
