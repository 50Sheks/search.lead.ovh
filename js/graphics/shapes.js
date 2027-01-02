/* Basic shapes, detailed car bodies and smooth gun parts, as triangles */
'use strict';

let bodywork = null;
function* meshes() {
  const quad = (out, a, b, c, d, na, nb, nc, nd) => out.push(...a, ...na, ...b, ...nb, ...c, ...nc, ...a, ...na, ...c, ...nc, ...d, ...nd);
  const lathe = (profile, seg) => {
    const out = [];
    for (let i = 0; i < profile.length - 1; i++) {
      const [r0, y0] = profile[i], [r1, y1] = profile[i + 1], l = hypot(r1 - r0, y1 - y0), nr = (y1 - y0) / l, ny = (r0 - r1) / l;
      for (let k = 0; k < seg; k++) {
        const a = k / seg * TAU, b = (k + 1) / seg * TAU, P = (r, y, q) => [Math.cos(q) * r, y, Math.sin(q) * r], N = q => [Math.cos(q) * nr, ny, Math.sin(q) * nr];
        quad(out, P(r0, y0, a), P(r1, y1, a), P(r1, y1, b), P(r0, y0, b), N(a), N(a), N(b), N(b));
      }
    }
    return out;
  };
  const ball = (U, V) => {
    const out = [], S = (i, j) => { const a = i / U * TAU, b = j / V * Math.PI; return [Math.cos(a) * Math.sin(b), Math.cos(b), Math.sin(a) * Math.sin(b)]; };
    for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) { const q = [S(i, j), S(i, j + 1), S(i + 1, j + 1), S(i + 1, j)]; quad(out, ...q, ...q); }
    return out;
  }, sphere = ball(24, 16);
  const box = [];
  for (let ax = 0; ax < 3; ax++) for (const s of [-0.5, 0.5]) {
    const v = (a, b) => { const p = [0, 0, 0]; p[ax] = s; p[(ax + 1) % 3] = a; p[(ax + 2) % 3] = b; return p; }, n = [0, 0, 0];
    n[ax] = s * 2;
    quad(box, v(-0.5, -0.5), v(0.5, -0.5), v(0.5, 0.5), v(-0.5, 0.5), n, n, n, n);
  }
  // A box with its edges taken off, so they catch the light
  const soft = [], cut = (k, u, v, w) => { const p = [0, 0, 0]; p[k] = u; p[(k + 1) % 3] = v; p[(k + 2) % 3] = w; return p; }, H = 0.5, I = 0.43;
  for (let ax = 0; ax < 3; ax++) for (const t of [-1, 1]) { const N = cut(ax, t, 0, 0); quad(soft, cut(ax, t * H, -I, -I), cut(ax, t * H, I, -I), cut(ax, t * H, I, I), cut(ax, t * H, -I, I), N, N, N, N);
    for (const u of [-1, 1]) { const E = cut(ax, 0, t, u).map(q => q * 0.7071); quad(soft, cut(ax, -I, t * H, u * I), cut(ax, I, t * H, u * I), cut(ax, I, t * I, u * H), cut(ax, -I, t * I, u * H), E, E, E, E); } }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) for (const q of [[x * H, y * I, z * I], [x * I, y * H, z * I], [x * I, y * I, z * H]]) soft.push(...q, x * 0.577, y * 0.577, z * 0.577);
  const flatSides = (n, top = 1) => { const out = []; for (let i = 0; i < n; i++) { const a = (i - 0.5) / n * TAU, b = (i + 0.5) / n * TAU, m = i / n * TAU, N = [Math.cos(m), 0, Math.sin(m)], P = (q, r, y) => [Math.cos(q) * r, y, Math.sin(q) * r]; quad(out, P(a, 1, -0.5), P(b, 1, -0.5), P(b, top, 0.5), P(a, top, 0.5), N, N, N, N); for (const y of [-0.5, 0.5]) for (const c of [[0, y, 0], P(a, y > 0 ? top : 1, y), P(b, y > 0 ? top : 1, y)]) out.push(...c, 0, y * 2, 0); } return out; };
  const torus = (U, V, r) => { const out = [], P = (i, j) => { const a = i / U * TAU, b = j / V * TAU; return [[Math.cos(a) * (1 + r * Math.cos(b)), r * Math.sin(b), Math.sin(a) * (1 + r * Math.cos(b))], [Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)]]; }; for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) { const q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]; quad(out, ...q.map(v => v[0]), ...q.map(v => v[1])); } return out; };
  // Lumps of leaf and rock: a ball pushed in and out. Rocks keep hard faces
  const lump = (U, V, deep, hard, flat = 1) => {
    const wob = (x, y, z) => 1 + deep * (Math.sin(x * 5.1 + y * 3.3) * 0.5 + Math.sin(y * 6.7 - z * 4.1 + 1) * 0.35 + Math.sin(z * 8.3 + x * 7.7 + 2) * 0.3), src = ball(U, V), out = [];
    for (let i = 0; i < src.length; i += 18) {
      const q = [0, 1, 2].map(j => { const [x, y, z] = src.slice(i + j * 6, i + j * 6 + 3), k = wob(x, y, z); return [x * k, y * k * flat, z * k]; }), u = q[1].map((v, j) => v - q[0][j]), w = q[2].map((v, j) => v - q[0][j]);
      let N = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const l = hypot(...N); if (l < 1e-9) continue; const way = N[0] * q[0][0] + N[1] * q[0][1] + N[2] * q[0][2] < 0 ? -1 : 1; N = N.map(v => v / l * way);
      for (const p of q) { const m = hypot(...p); out.push(...p, ...(hard ? N : N.map((v, j) => v * 0.45 + p[j] / m * 0.55))); }
    }
    return out;
  };
  // Leaves on their own: flat, seen from both sides, and lit from above
  const blade = (out, base, dir, side, long, wide, droop, up = [0, 1, 0], steps = 2) => { let a = base; for (let i = 0; i < steps; i++) { const w0 = wide * (1 - i / steps), w1 = wide * (1 - (i + 1) / steps), t = (i + 1) / steps, b = base.map((v, j) => v + dir[j] * long * t - (j === 1 ? droop * t * t : 0)), S = (p, w) => p.map((v, j) => v + side[j] * w); quad(out, S(a, -w0), S(a, w0), S(b, w1), S(b, -w1), up, up, up, up); a = b; } };
  const grass = [], grassFar = [], frond = [], frondFar = [], fir = [], daisy = [];
  for (let i = 0; i < 7; i++) { const P = (u, out, drop) => [out, 0.42 * u - 0.75 * u * u - drop, u], a = i / 7, b = (i + 1) / 7, w = 0.3 * Math.sin(Math.PI * Math.min(1, 0.16 + a * 0.9)) + 0.04; for (const q of [-1, 1]) for (const c of [P(a, 0, 0), P(b, 0, 0), P(b + 0.05, q * w, w * 0.35)]) frondFar.push(...c, q * -0.25, 0.95, 0.1); }        // from further off: a saw-edged leaf
  for (let i = 0; i < 15; i++) { const a = i * 2.4, d = 0.07 + 0.3 * ((i * 0.37) % 1), lean = 0.35 + (i % 4) * 0.12; blade(grass, [Math.cos(a) * d, 0, Math.sin(a) * d], [Math.cos(a) * lean, 1, Math.sin(a) * lean], [-Math.sin(a), 0, Math.cos(a)], 0.6 + 0.4 * ((i * 0.61) % 1), 0.05, 0.16, [Math.cos(a) * 0.3, 0.95, Math.sin(a) * 0.3]); }
  for (let i = 0; i < 7; i++) { const a = i * 2.4, d = 0.07 + 0.3 * ((i * 0.37) % 1), lean = 0.35 + (i % 4) * 0.12; blade(grassFar, [Math.cos(a) * d, 0, Math.sin(a) * d], [Math.cos(a) * lean, 1, Math.sin(a) * lean], [-Math.sin(a), 0, Math.cos(a)], 0.6 + 0.4 * ((i * 0.61) % 1), 0.095, 0.16, [Math.cos(a) * 0.3, 0.95, Math.sin(a) * 0.3], 1); }
  for (let i = 0; i < 17; i++) { const t = i / 16, P = u => [0, 0.42 * u - 0.75 * u * u, u], w = 0.34 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.95)) + 0.03; for (const q of [-1, 1]) blade(frond, P(t), [q * 0.86, 0.12, 0.5], [0, 0, 1], w, 0.034, w * 0.4, [q * -0.25, 0.95, 0.1], 1); if (i < 16) blade(frond, P(t), P(t + 1 / 16).map((v, j) => (v - P(t)[j]) * 16), [1, 0, 0], 1 / 16, 0.014, 0, undefined, 1); }
  for (let i = 0; i < 11; i++) { const a = i / 11 * TAU, b = (i + 0.5) / 11 * TAU, r = i % 2 ? 0.94 : 1.06, tip = [Math.cos(a) * r, -0.5 - (i % 3) * 0.04, Math.sin(a) * r], in0 = (q, y) => [Math.cos(q) * 0.6, y, Math.sin(q) * 0.6], N = [Math.cos(a) * 0.75, 0.66, Math.sin(a) * 0.75], p = b - TAU / 11; for (const c of [[0, 0.5, 0], in0(p, -0.27), tip, [0, 0.5, 0], tip, in0(b, -0.27)]) fir.push(...c, ...N); for (const c of [[0, -0.1, 0], tip, in0(p, -0.27), [0, -0.1, 0], in0(b, -0.27), tip]) fir.push(...c, N[0] * 0.5, -0.4, N[2] * 0.5); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; blade(daisy, [0, 0, 0], [Math.cos(a), 0.3, Math.sin(a)], [-Math.sin(a), 0, Math.cos(a)], 1, 0.42, 0.1, undefined, 2); }
  // A ball of foliage: a rough core, thickly covered in separate leaves that catch the light differently
  const foliage = (count, wide, long) => { const leaves = []; for (let i = 0; i < count; i++) {
    const y = 1 - (i + 0.5) / count * 1.85, a = i * 2.39996, r0 = Math.sqrt(1 - y * y), N = [Math.cos(a) * r0, y, Math.sin(a) * r0], wob = k => ((i * k) % 1) - 0.5, d = [N[0] + wob(0.371) * 1.5, N[1] * 0.4 + 0.25 + wob(0.733), N[2] + wob(0.557) * 1.5], l = hypot(...d), D = d.map(v => v / l);
    let S = [N[1] * D[2] - N[2] * D[1], N[2] * D[0] - N[0] * D[2], N[0] * D[1] - N[1] * D[0]]; const m = hypot(...S) || 1; S = S.map(v => v / m);
    const o = 0.76 + 0.1 * wob(0.219), len = (0.36 + 0.14 * wob(0.619)) * long, P = (k, w) => N.map((v, j) => v * o + D[j] * len * k + S[j] * w), n = N.map((v, j) => v * 0.75 + S[j] * wob(0.443) * 0.9 + (j === 1 ? 0.25 : 0)), q = hypot(...n), up = n.map(v => v / q);
    quad(leaves, P(0, 0), P(0.45, 0.115 * wide), P(1, 0), P(0.45, -0.115 * wide), up, up, up, up);
  } return leaves; };
  const wedge = []; { const A = [-0.5, -0.5, 0.5], B0 = [0.5, -0.5, 0.5], C = [-0.5, -0.5, -0.5], D = [0.5, -0.5, -0.5], E = [-0.5, 0.5, -0.5], F0 = [0.5, 0.5, -0.5], up = [0, 0.7071, 0.7071]; quad(wedge, A, B0, F0, E, up, up, up, up); quad(wedge, C, D, F0, E, ...Array(4).fill([0, 0, -1])); quad(wedge, A, B0, D, C, ...Array(4).fill([0, -1, 0])); for (const [x, ...t] of [[-1, A, C, E], [1, B0, D, F0]]) for (const p of t) wedge.push(...p, x, 0, 0); }
  // A smooth skin over a row of cross-sections; each is half a section, bottom centre to top centre
  const loft = sections => {
    const out = [], rows = sections.map(({ z, pts }) => [...pts, ...pts.slice(1, -1).reverse().map(([x, y]) => [-x, y])].map(([x, y]) => [x, y, z]));
    const n = rows[0].length, sub = (a, b) => a.map((v, i) => v - b[i]);
    const mids = rows.map(q => [0, (Math.min(...q.map(v => v[1])) + Math.max(...q.map(v => v[1]))) / 2, q[0][2]]);
    const normal = rows.map((q, i) => q.map((v, j) => {
      const a = sub(rows[Math.min(i + 1, rows.length - 1)][j], rows[Math.max(i - 1, 0)][j]), b = sub(q[(j + 1) % n], q[(j + n - 1) % n]);
      let c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      const l = hypot(...c) || 1, o = sub(v, mids[i]), f = c[0] * o[0] + c[1] * o[1] < 0 ? -1 : 1;
      return c.map(k => k / l * f);
    }));
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n; j++) {
      const k = (j + 1) % n;
      quad(out, rows[i][j], rows[i + 1][j], rows[i + 1][k], rows[i][k], normal[i][j], normal[i + 1][j], normal[i + 1][k], normal[i][k]);
    }
    for (const [i, d] of [[0, -1], [rows.length - 1, 1]]) for (let j = 0; j < n; j++) out.push(...mids[i], 0, 0, d, ...rows[i][j], 0, 0, d, ...rows[i][(j + 1) % n], 0, 0, d);
    return out;
  };
  // Gun parts: rounded cross-sections, all one skin. Each fits a box one across
  const sweep = (rows, sides = 10) => loft(rows.map(([z, top, low, w, n = 3]) => ({ z, pts: Array.from({ length: sides + 1 }, (_, i) => { const a = (i / sides - 0.5) * Math.PI, c = i % sides ? Math.cos(a) : 0, s = Math.sin(a), e = 2 / n; return [w * c ** e, (top + low) / 2 + (top - low) / 2 * Math.sign(s) * Math.abs(s) ** e]; }) })));
  const upright = list => { for (let i = 0; i < list.length; i += 3) { const y = list[i + 1]; list[i + 1] = -list[i + 2]; list[i + 2] = y; } return list; };       // swept downwards, not backwards
  const ware = {}; for (const k in WARE) { const { rows, down } = WARE[k], { at: [, y, z], size: [w, h, l] } = wareBox(k), m = sweep(rows.map(q => [(q[0] - z) / l, (q[1] - y) / h, (q[2] - y) / h, q[3] / w, q[4]])); ware[k] = down ? upright(m) : m; }
  const ends = n => [[-0.5, 0.42, -0.42, 0.42, n], [-0.492, 0.468, -0.468, 0.468, n], [-0.47, 0.5, -0.5, 0.5, n], [0.47, 0.5, -0.5, 0.5, n], [0.492, 0.468, -0.468, 0.468, n], [0.5, 0.42, -0.42, 0.42, n]];
  ware.pill = sweep(ends(5)); ware.oval = sweep(ends(2.4)); ware.nose = sweep([[-0.5, 0.5, -0.5, 0.5, 5], [-0.2, 0.46, -0.5, 0.49, 4.5], [0.1, 0.34, -0.49, 0.46, 4], [0.36, 0.14, -0.46, 0.4, 3.6], [0.47, 0.0, -0.42, 0.34, 3.4], [0.5, -0.08, -0.38, 0.28, 3.2]]);
  const few = n => [[-0.5, 0.43, -0.43, 0.43, n], [-0.475, 0.5, -0.5, 0.5, n], [0.475, 0.5, -0.5, 0.5, n], [0.5, 0.43, -0.43, 0.43, n]], small = { finePill: sweep(few(5), 6), fineOval: sweep(few(2.4), 6) };        // the same for ribs, slots and catches
  ware.curve = upright(sweep(Array.from({ length: 10 }, (_, i) => { const t = i / 9, c = -0.75 * t * t; return [t - 0.5, 0.5 + c, -0.5 + c, 0.5, 5]; })));
  { const out = ware.guard = [], P = (i, j) => { const a = i / 24 * TAU, b = j / 6 * TAU, f = v => Math.sign(v) * Math.abs(v) ** 0.62, y = f(Math.sin(a)), z = f(Math.cos(a)), l = hypot(y, z), q = 0.46 + 0.04 * Math.cos(b); return [[0.5 * Math.sin(b), y * q, z * q], [Math.sin(b), Math.cos(b) * y / l, Math.cos(b) * z / l]]; }; for (let i = 0; i < 24; i++) for (let j = 0; j < 6; j++) { const q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]; quad(out, ...q.map(v => v[0]), ...q.map(v => v[1])); } }
  /* The bodies you see up close. A fine grid is stretched over each car: rows across it, columns along it. Each cell goes to
     the paint, the glass or the dark trim, so wheel arches are real holes and pillars run up into the roof. */
  const coachwork = function* (M, outline) {               // outline: only work out its curves, which is quick. It pauses often, so it can be spread over several frames
    const paint = [], glass = [], dark = [], put = { paint, glass, dark, Lens: [], Lamp: [], Tail: [], Chrome: [], Amber: [] }, [SQ, CREASE, DEEP, ...SWEEP] = M.look.cut, DOME = SWEEP[4];
    const skin = function* (rows, pick, whole) {                       // rows: from tail to nose, each running from the bottom, round the +x side and back
      const n = rows[0].length, F = [], unit = v => { const l = hypot(...v); return l > 1e-9 ? v.map(k => k / l) : null; };
      for (let i = 0; i < rows.length - 1; i++) { yield; F.push([]); for (let j = 0; j < n; j++) { const a = rows[i][j], b = rows[i + 1][j], c = rows[i + 1][(j + 1) % n], d = rows[i][(j + 1) % n], p = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], q = [d[0] - b[0], d[1] - b[1], d[2] - b[2]]; F[i].push(unit([q[1] * p[2] - q[2] * p[1], q[2] * p[0] - q[0] * p[2], q[0] * p[1] - q[1] * p[0]])); } }
      const N = (i, j, f) => { const s = [0, 0, 0]; for (const a of [i - 1, i]) for (const b of [(j + n - 1) % n, j % n]) { const g = F[a] && F[a][b]; if (g && g[0] * f[0] + g[1] * f[1] + g[2] * f[2] > 0.72) for (let k = 0; k < 3; k++) s[k] += g[k]; } return unit(s) || f; };       // rounded, but edges stay edges
      for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n; j++) {
        if (!j) yield; const f = F[i][j], to = f && pick(i, Math.min(j, n - 1 - j)); if (!to) continue;
        quad(put[to], rows[i][j], rows[i + 1][j], rows[i + 1][(j + 1) % n], rows[i][(j + 1) % n], N(i, j, f), N(i + 1, j, f), N(i + 1, j + 1, f), N(i, j + 1, f));
      }
      for (const [i, d] of [[0, -1], [rows.length - 1, 1]]) if (pick(-1, 0)) {        // capped, in rings so that it can bow
        const y = rows[i].reduce((t, q) => t + q[1], 0) / n, z = rows[i][0][2], nosy = whole, P = (j, k) => { const q = rows[i][j % n], x = q[0] * k, h = lerp(y, q[1], k); return [x, h, nosy ? bend(x, h, d > 0 ? ends[1] : ends[0]) : z]; }, normal = p => { if (!nosy) return [0, 0, d]; const E = d > 0 ? ends[1] : ends[0], a = (bend(p[0] + 0.01, p[1], E) - bend(p[0] - 0.01, p[1], E)) / 0.02, b = (bend(p[0], p[1] + 0.01, E) - bend(p[0], p[1] - 0.01, E)) / 0.02, l = hypot(a, b, 1); return [-a / l * d, -b / l * d, d / l]; };
        for (let r = 0; r < 4; r++) for (let j = 0; j < n; j++) { const q = [P(j, r / 4), P(j, (r + 1) / 4), P(j + 1, (r + 1) / 4), P(j + 1, r / 4)]; quad(put[pick(-1, 0)], ...q, ...q.map(normal)); }
      }
    };
    const round = (half, z) => [...half, ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y])].map(([x, y]) => [x, y, z]), spread = (list, gap) => list.sort((a, b) => a - b).filter((z, i, l) => !i || z - l[i - 1] > gap);
    // --- the body. Arches: R0 across, centred CY up, lower where the body sits higher over its wheels, with a lip flared out round them
    const [R0, CY] = M.cls === 'super' ? [0.38, 0.478] : [0.392, M.cls === 'rally' ? 0.46 : 0.5], FLARE = M.arch ?? (M.cls === 'super' ? 0.045 : M.wide ? 0.07 : 0.032), ends = [M.shell[0][0], M.shell[M.shell.length - 1][0]];
    // The side, from the sill (0) to the top of the wing (1): somewhere between a pebble and a brick, with a crease along it
    const SIDE = [[0, 0.915, 0.968], [0.08, 0.95, 0.984], [0.2, 0.978, 0.992], [0.34, 0.995, 0.997], [0.5, 1.003, 1], [0.66, 0.996, 1], [0.8, 0.973, 0.994], [0.9, 0.944, 0.982], [0.96, 0.915, 0.964]], plainSide = flowing(SIDE.map(([t, a, b]) => [t, lerp(a, b, SQ)])), round1 = t => [plainSide(t)[0] + DEEP * (t < CREASE ? 0.009 * Math.max(0, 1 - (CREASE - t) / 0.13) ** 2 : -0.007 * clamp((t - CREASE) / 0.022, 0, 1) * Math.max(0, 1 - (t - CREASE) / 0.3))];
    const LEVELS = [0, 0.04, 0.08, 0.16, 0.28, CREASE - 0.12, CREASE - 0.05, CREASE, CREASE + 0.022, (CREASE + 0.84) / 2, 0.84, 0.9, 0.935, 0.96].sort((a, b) => a - b), TOPS = [0.9, 0.875, 0.835, 0.78, 0.72, 0.65, 0.58, 0.52, 0.465, 0.45, 0.3, 0.15, 0];
    const form = z => {
      let [w, lo, wing, mid] = M.at(z); for (const a of M.axles) { const k = clamp(1 - Math.abs(z - a) / 0.62, 0, 1); wing += Math.max(0, CY + R0 + 0.038 - M.at(a)[2]) * k * k * (3 - 2 * k); }        // low noses bulge up over the wheels
      const e = 1 - Math.min(z - ends[0], ends[1] - z) / 0.08; if (e > 0) { const s = lerp(0.1, 0.035, SQ) * (1 - Math.sqrt(Math.max(0, 1 - e * e))); w -= s; wing -= s * 0.6; mid -= s * 0.6; lo += s * 0.4; }
      const dz = Math.min(...M.axles.map(a => Math.abs(z - a)));
      const flare = y => { const r = y > CY ? hypot(dz, y - CY) : dz, k = clamp(1 - (r - R0) / 0.16, 0, 1); return FLARE * k * k * (3 - 2 * k); };
      const x = y => { const t = clamp((y - lo) / (wing - lo), 0, 1); return w * round1(t)[0] + flare(y); };
      const deck = M.bed && z > M.bed[0] && z < M.bed[1], over = f => { if (deck && f < 0.88) return M.bed[2]; const k = clamp((f - 0.45) / 0.42, 0, 1); return lerp(mid, wing, k * k * (3 - 2 * k)) + 0.012 * Math.max(0, 1 - (f / 0.5) ** 2) + (f < 0.46 ? 0.007 : 0) + (z > 0 && f < 0.3 ? DOME * 0.014 * Math.min(1, (0.3 - f) / 0.05) : 0) - (1 - SQ) * 0.03 * Math.max(0, (f - 0.6) / 0.4) ** 2; };
      return { w, lo, wing, dz, x, over, flare };
    };
    M.form = form;
    // Noses and tails are swept back towards their corners, and lean. bend() says where a point that far along really goes
    const REACH = [ends[1] - M.axles[0] - 0.45, M.axles[1] - 0.45 - ends[0]];
    const bend = (x, y, z) => {
      const d = z > 0 ? 1 : -1, L = REACH[d > 0 ? 0 : 1], k = clamp(1 - (d > 0 ? ends[1] - z : z - ends[0]) / L, 0, 1); if (!k) return z; const [w, lo, wing] = M.at(z), [sweep, lean] = d > 0 ? SWEEP : SWEEP.slice(2);
      return z - d * Math.min(0.6 * L, sweep * Math.min(1, Math.abs(x) / w) ** 2.5) * k * k * (3 - 2 * k) - d * clamp(lean * ((y - lo) / (wing - lo) - 0.45), -0.3 * L, 0.3 * L) * k * k * (3 - 2 * k);
    };
    // How far along the front (1) or back (-1) is, so far across and so high up
    const cutAt = {}, face = (x, y, d) => {
      const Q = cutAt[d] ||= [0, 0.003, 0.01, 0.022, 0.038, 0.058, 0.08, ...Array.from({ length: 36 }, (_, i) => 0.1 + i * 0.02)].map(e => { const z = d > 0 ? ends[1] - e : ends[0] + e; return [z, form(z)]; }); x = Math.abs(x);
      const gap = q => Math.min(q.x(y) - x, q.over(Math.min(1, x / q.w)) - y); let was = 0;
      for (let i = 0; i < Q.length; i++) { const g = gap(Q[i][1]); if (g >= 0) return bend(x, y, i ? lerp(Q[i - 1][0], Q[i][0], was / (was - g)) : Q[0][0]); was = g; }
      return bend(x, y, Q[Q.length - 1][0]);
    };
    M.bend = bend; M.face = face; if (outline) return;                  // whatever's fitted later follows the same curves
    const bodyRow = (z, open) => {
      const q = form(z), ay = open ? Math.max(q.lo, Math.min(q.wing - 0.045, CY + Math.sqrt(Math.max(0, R0 * R0 - q.dz * q.dz)))) : q.lo, xi = q.w - 0.33, half = [[0, q.lo], [xi, q.lo], [xi, Math.min(ay, Math.max(q.lo, q.over(xi / q.w) - 0.03))]];        // the lining stays under the bonnet
      for (const t of LEVELS) { const y = Math.max(ay, lerp(q.lo, q.wing, t)); half.push([q.x(y), y]); }
      const f = q.flare(q.wing); for (const k of TOPS) half.push([q.w * k + f * clamp((k - 0.7) * 4, 0, 1), q.over(k) - (k > 0.87 ? 0.004 : 0)]);
      return round(half, z).map(([x, y, z]) => [x, y, bend(x, y, z)]);
    };
    const plan = []; for (let z = ends[0]; z < ends[1]; z += 0.1) plan.push([z, 0]);
    for (const e of [0, 0.003, 0.01, 0.022, 0.038, 0.058, 0.08]) plan.push([ends[0] + e, 0], [ends[1] - e, 0]);
    if (M.bed) for (const e of [-0.0008, 0.0008]) plan.push([M.bed[0] + e, 0], [M.bed[1] + e, 0]);
    const load = z => M.bed && z > M.bed[0] - 0.002 && z < M.bed[1] + 0.002;
    let rowsAt = plan.map(q => q[0]).filter(z => M.axles.every(a => Math.abs(z - a) > R0 + 0.03)); for (const a of M.axles) for (const d of [0.04, 0.075, 0.115, 0.16]) for (const s of [-1, 1]) rowsAt.push(a + s * (R0 + d));
    const stops = spread(rowsAt, 0.0012).map(z => [z, 0]); for (const a of M.axles) { stops.push([a - R0 - 0.0008, 0], [a + R0 + 0.0008, 0]); for (let i = 0; i <= 18; i++) stops.push([a - Math.cos(i / 18 * Math.PI) * R0, 1]); }
    stops.sort((a, b) => a[0] - b[0]);
    // The body's open under the cabin, so you can see in: a tub with a floor and sides, for the seats to sit in
    const inside = [M.cabin[0][0] - 0.16, M.cabin[M.cabin.length - 1][0] + 0.12], hole = z => { const k = (M.roofAt(z)[0] - 0.035) / form(z).w; return TOPS.find(q => q <= k) ?? 0; }, first = 3 + LEVELS.length, open = z => z < inside[0] && z > inside[1];
    yield* skin(stops.map(q => bodyRow(...q)), (i, j) => i >= 0 && j >= first && open((stops[i][0] + stops[i + 1][0]) / 2) && TOPS[j - first] <= Math.min(hole(stops[i][0]), hole(stops[i + 1][0])) ? null : i >= 0 && (j < 5 || stops[i][1] !== stops[i + 1][1] || j >= first && TOPS[j - first] < 0.91 && load(stops[i][0]) && load(stops[i + 1][0])) ? 'dark' : 'paint', true);
    { const Z = stops.map(q => q[0]).filter((z, i, l) => (z > inside[1] - 0.07 && z < inside[0] + 0.07) && (!i || z - l[i - 1] > 0.002)), F = 0.34, X = 0.53, edge = z => { const q = form(z), k = hole(z); return [q.w * k, q.over(k) - 0.004]; };
      for (let i = 1; i < Z.length; i++) { const a = Z[i - 1], b = Z[i], [p, h] = edge(a), [q, g] = edge(b), U = [0, 1, 0]; quad(dark, [-X, F, a], [X, F, a], [X, F, b], [-X, F, b], U, U, U, U); for (const s of [-1, 1]) { const N = [-s * 0.9, 0.44, 0]; quad(dark, [s * X, F, a], [s * X, F, b], [s * q, g, b], [s * p, h, a], N, N, N, N); } }
      for (const [z, d] of [[Z[0], 1], [Z[Z.length - 1], -1]]) { const [p, h] = edge(z), N = [0, 0.3, d]; quad(dark, [-X, F, z], [X, F, z], [p, h, z], [-p, h, z], N, N, N, N); } }
    // --- the cabin
    const zs = M.cabin.map(q => q[0]), front = zs[0], back = zs[zs.length - 1], [r0, r1] = M.roof, S = M.sides, four = M.doors === 4, post = four || (!S || S[0] < -0.9) && M.kit !== 'muscle' ? M.post : null, light = (M.hatch || M.diesel) && !['golf', 'mk4r32', 'delta'].includes(M.id) ? M.quarter || [S[0] - 0.13, S[0] - 0.45] : null, UP = [0, 0.05, 0.18, 0.31, 0.44, 0.57, 0.7, 0.83, 0.93, 1], J = UP.length;
    const cabinRow = (z, g) => {
      const [a, b, h] = M.roofAt(z), y0 = M.base - 0.02, y1 = h - 0.06, m = (a + b) / 2 + 0.022, half = [[0, y0]];
      for (const u of UP) half.push([(1 - u) * (1 - 2 * u) * a + 4 * u * (1 - u) * m + u * (2 * u - 1) * b + g, lerp(y0, y1, u)]);
      half.push([b - 0.008 + g * 0.8, h - 0.034 + g * 0.6], [b - 0.03 + g * 0.6, h - 0.015 + g * 0.8]); for (const k of [0.95, 0.88, 0.78, 0.65, 0.5, 0.33, 0.16, 0]) half.push([(b - 0.008) * k, h + 0.022 * (1 - k * k) + g]);
      return round(half, z);
    };
    const cuts = [r0, r1, ...(S || []), ...(M.band || []), ...(light || []), ...(post ? [post + 0.045, post - 0.045] : []), front, back], cz = spread([...cuts, ...Array.from({ length: 56 }, (_, i) => back + (i + 0.5) * 0.09).filter(z => z < front && cuts.every(c => Math.abs(c - z) > 0.02))], 0.004), within = (z, q) => q && z < Math.max(...q) && z > Math.min(...q);
    yield* skin(cz.map(z => cabinRow(z, 0)), (i, j) => i < 0 ? M.bed ? null : 'dark' : j ? 'glass' : null);
    yield* skin(cz.map(z => cabinRow(z, 0.012)), (i, j) => {
      if (i < 0) return M.bed ? 'paint' : 'dark'; const z = (cz[i] + cz[i + 1]) / 2;
      if (!j) return null; if (j === 1) return within(z, S) || within(z, M.band) ? 'paint' : 'dark';       // rubber along the bottom of the glass
      if (j >= J && j <= J + 2) return 'paint';                // pillars and gutters, one line from the bonnet to the boot
      if (j > J + 2) return z < r0 && z > r1 || within(z, M.band) ? 'paint' : null;
      if (within(z, S)) return within(z, light) && j > 1 && j < J ? 'glass' : 'paint';
      return within(z, M.band) ? 'paint' : post && Math.abs(z - post) < 0.045 ? 'dark' : null;
    });
    // --- shut lines: thin strips laid just proud of the paint
    const seam = (pts, N, across, wide = 0.011) => { pts = pts.map(([x, y, z]) => [x, y, bend(x, y, z)]); for (let i = 1; i < pts.length; i++) { const at = (p, k) => p.map((v, c) => v + N[c] * 0.0055 + across[c] * k * wide / 2); quad(dark, at(pts[i - 1], -1), at(pts[i], -1), at(pts[i], 1), at(pts[i - 1], 1), N, N, N, N); } };
    const run = (a, b, n, f) => Array.from({ length: n + 1 }, (_, i) => f(lerp(a, b, i / n))), [zf, zb] = M.doorway, bonnet = [Math.max(front - 0.05, 0.7), ends[1] - 0.2];
    for (const s of [-1, 1]) {
      const N = [s, 0, 0], side = (z, t) => { const q = form(z), y = lerp(q.lo, q.wing, t); return [s * q.x(y), y, z]; };
      seam(run(0.17, 0.955, 14, t => side(zf + 0.05 * (1 - t), t)), N, [0, 0, 1]); seam(run(0.17, 0.955, 14, t => side(zb - 0.03 * t, t)), N, [0, 0, 1]); seam(run(zf + 0.04, zb, 10, z => side(z, 0.17)), N, [0, 1, 0]); if (four) seam(run(0.17, 0.955, 14, t => side(M.post + 0.02 - 0.02 * t, t)), N, [0, 0, 1]);
      if (M.wide || M.modern) for (const [a, b] of [[ends[1] - 0.09, M.axles[0] + 0.44], [ends[0] + 0.09, M.axles[1] - 0.44]]) seam(run(a, b, 8, z => { const q = form(z); return [s * q.x(0.58), 0.58, z]; }), N, [0, 1, 0]);        // where the bumpers meet the wings
      const lid = f => z => { const q = form(z); return [s * q.w * f, q.over(f), z]; }; seam(run(...bonnet, 16, lid(0.77)), [0, 1, 0], [1, 0, 0]);
      if (back - ends[0] > 0.3 && !M.bed) seam(run(ends[0] + 0.1, back + 0.02, 6, lid(0.75)), [0, 1, 0], [1, 0, 0]);
    }
    const acrossAt = (z, f, wide) => seam(run(-f, f, 18, x => { const q = form(z); return [q.w * x, q.over(Math.abs(x)), z]; }), [0, 1, 0], [0, 0, 1], wide);
    acrossAt(bonnet[1], 0.77); if (back - ends[0] > 0.3 && !M.bed) acrossAt(ends[0] + 0.1, 0.75); acrossAt(front + 0.05, 0.68, 0.07);        // and the vent under the wipers
    // --- lights, grilles and bumpers, let into the ends and following their curves. See faces.js
    const KIND = { G: 'dark', K: 'dark', L: 'Lens', l: 'Lamp', T: 'Tail', H: 'Chrome', A: 'Amber', P: 'paint', I: 'Chrome' };
    const inlay = (out, line, d, lift, { x0 = -9, x1 = 9, y0 = -9, y1 = 9, sides = [-1, 1] } = {}) => {
      const V = (x, y) => { const a = (face(x + 0.008, y, d) - face(Math.max(0, x - 0.008), y, d)) / (x > 0.008 ? 0.016 : x + 0.008), b = (face(x, y + 0.008, d) - face(x, y - 0.008, d)) / 0.016, l = hypot(a, b, 1), N = [-a * d / l, -b * d / l, 1 / l * d]; return [[x + N[0] * lift, y + N[1] * lift, face(x, y, d) + N[2] * lift], N]; };
      const n = line.length, xs = [...new Set([...line.map(p => p[0]), x0, x1].filter(x => x >= x0 && x <= x1 && x > -1 && x < 2).map(x => +x.toFixed(4)))].sort((a, b) => a - b), X = []; for (let i = 0; i < xs.length; i++) { if (i) { const k = Math.ceil((xs[i] - xs[i - 1]) / 0.05); for (let q = 1; q < k; q++) X.push(lerp(xs[i - 1], xs[i], q / k)); } X.push(xs[i]); }
      for (let i = 1; i < X.length; i++) {
        const a = X[i - 1], b = X[i], m = (a + b) / 2, hit = []; if (b - a < 1e-4) continue;
        for (let j = 0; j < n; j++) { const p = line[j], q = line[(j + 1) % n]; if ((p[0] - m) * (q[0] - m) < 0) { const at = x => clamp(lerp(p[1], q[1], (x - p[0]) / (q[0] - p[0])), y0, y1); hit.push([at(m), at]); } } hit.sort((p, q) => p[0] - q[0]);
        for (let j = 0; j + 1 < hit.length; j += 2) { const [l, f] = hit[j], [h, g] = hit[j + 1]; if (h - l < 1e-4) continue; const k = Math.ceil((h - l) / 0.06); for (let q = 0; q < k; q++) { const P = [V(a, lerp(f(a), g(a), q / k)), V(b, lerp(f(b), g(b), q / k)), V(b, lerp(f(b), g(b), (q + 1) / k)), V(a, lerp(f(a), g(a), (q + 1) / k))]; for (const s of sides) { const F = ([x, y, z]) => [x * s, y, z]; quad(out, ...P.map(p => F(p[0])), ...P.map(p => F(p[1]))); } } }
      }
    };
    const edging = (out, line, d, lift, wide, skirt) => {  // round the outside of a panel, or, as a skirt, from its edge back to the body
      for (let j = 0; j < line.length; j++) {
        const p = line[j], q = line[(j + 1) % line.length], l = hypot(q[0] - p[0], q[1] - p[1]); if (p[0] < 1e-3 && q[0] < 1e-3 || l < 1e-4) continue; const N = [(p[1] - q[1]) / -l, (q[0] - p[0]) / -l].map(v => v * line.turn), k = Math.ceil(l / 0.07);
        for (let i = 0; i < k; i++) { const A = [lerp(p[0], q[0], i / k), lerp(p[1], q[1], i / k)], C = [lerp(p[0], q[0], (i + 1) / k), lerp(p[1], q[1], (i + 1) / k)], on = (v, e, h) => [Math.max(0, v[0] + N[0] * e), v[1] + N[1] * e, face(Math.max(0, v[0]), v[1], d) + d * h], F = skirt ? [on(A, 0, 0), on(C, 0, 0), on(C, 0, lift), on(A, 0, lift)] : [on(A, -0.002, lift), on(C, -0.002, lift), on(C, wide, lift), on(A, wide, lift)], U = skirt ? [N[0], N[1], 0] : [N[0] * 0.5, N[1] * 0.5, 0.85 * d]; for (const s of [-1, 1]) { const m = ([x, y, z]) => [x * s, y, z]; quad(out, ...F.map(m), ...Array(4).fill(m(U))); } }
      }
    };
    for (const [list, d] of [[M.look.front, 1], [M.look.back, -1]]) for (const [kind, points, { h, v, rim, up = 0, out = 0, at, whole, chrome } = {}] of list) {
      yield; const line = roundedOff(points.map(([x, y, r = 0.01]) => [x, y, r || 1e-5])), lift = 0.004 + up * 0.004 + out, X = line.map(p => p[0]), Y = line.map(p => p[1]), box4 = [Math.min(...X), Math.max(...X), Math.min(...Y), Math.max(...Y)], bar = chrome ? put.Chrome : kind === 'I' || kind === 'T' ? dark : put.Lens;
      let turn = 0; for (let j = 0; j < line.length; j++) { const p = line[j], q = line[(j + 1) % line.length]; turn += p[0] * q[1] - q[0] * p[1]; } line.turn = Math.sign(turn) * -1;
      if (whole) { inlay(put[KIND[kind]], line.map(([x, y]) => [Math.max(0, x), y]), d, lift); continue; }
      inlay(put[KIND[kind]], line, d, lift); if (out) edging(put[KIND[kind]], line, d, lift, 0, true); const E = rim ?? (kind === 'T' && !out ? 'K' : 0); if (E) edging(put[KIND[E]], line, d, lift + 0.002, rim === 'H' ? 0.011 : rim ? 0.013 : 0.007);
      if (h) for (let i = 0; i < h; i++) { const y = lerp(box4[2], box4[3], (i + 1) / (h + 1)); inlay(bar, line, d, lift + 0.003, { y0: y - 0.0045, y1: y + 0.0045 }); }
      if (v) for (let i = 0; i < v; i++) { const x = lerp(box4[0], box4[1], (i + (box4[0] ? 1 : 0.5)) / (v + (box4[0] ? 1 : 0))); inlay(bar, line, d, lift + 0.003, { x0: x - 0.004, x1: x + 0.004 }); }
      for (const [x, y, r] of at || []) for (const [k, q, e] of [['Chrome', 1.25, 0.003], ['Lamp', 1, 0.006]]) inlay(put[k], Array.from({ length: 16 }, (_, i) => [x + Math.cos((i + 0.5) / 8 * Math.PI) * r * q, y + Math.sin((i + 0.5) / 8 * Math.PI) * r * q]), d, lift + e);
    }
    return put;
  };
  bodywork = coachwork; for (const k in MODELS) coachwork(MODELS[k], true).next();
  // Car bodies, nose towards +z, in metres. These are the simple ones for a distance; the detailed ones are made for the cars on the map
  const cars = {};
  for (const [id, m] of Object.entries(MODELS)) {
    const base = m.base, shell = m.shell.map(([z, w, lo, wing, mid]) => [z, w, lo, wing, m.bed && z > m.bed[0] && z < m.bed[1] ? m.bed[2] : mid]).map(([z, w, lo, wing, mid]) => ({ z, pts: [[0, lo], [w * 0.86, lo], [w * 0.97, lo + 0.08], [w, lerp(lo, wing, 0.55)], [w * 0.985, wing - 0.09], [w * 0.9, wing - 0.01], [w * 0.74, lerp(wing, mid, 0.35)], [w * 0.45, mid], [0, mid + 0.01]] }));
    const glassAt = ([z, a, b, h], g = 0) => ({ z, pts: [[0, base], [a + g, base], [lerp(a, b, 0.5) + g + 0.02, lerp(base + 0.04, h, 0.5)], [b + g, h - 0.05], [b * 0.72, h + g], [0, h + 0.02 + g]] });
    const roofAt = ([z, , b, h]) => ({ z, pts: [[0, h - 0.07], [b + 0.022, h - 0.075], [b + 0.016, h - 0.035], [b * 0.74, h + 0.014], [0, h + 0.034]] });
    // Painted sides around a rear window: proud of the glass at the edges, sunk beneath it in the middle
    const sideAt = ([z, a, b, h]) => ({ z, pts: [[0, base - 0.02], [a + 0.014, base - 0.02], [lerp(a, b, 0.5) + 0.034, lerp(base + 0.04, h, 0.5)], [b + 0.014, h - 0.045], [b * 0.86, h + 0.012], [b * 0.8, h - 0.06], [0, h - 0.07]] });
    const stretch = ([from, to]) => {                    // cabin sections between two points, with cut ones at each end
      const at = z => { const i = Math.max(1, m.cabin.findIndex(q => q[0] <= z)), p = m.cabin[i - 1], q = m.cabin[i], t = (p[0] - z) / (p[0] - q[0]); return p.map((v, k) => lerp(v, q[k], t)); };
      return [at(from), ...m.cabin.filter(q => q[0] < from - 0.02 && q[0] > to + 0.02), at(to)];
    };
    const ends = loft(shell); for (let i = 0; i < ends.length; i += 6) ends[i + 2] = m.bend(ends[i], ends[i + 1], ends[i + 2]);
    cars[id + 'PaintFar'] = [...ends, ...loft(stretch(m.roof).map(roofAt)), ...(m.band ? loft(stretch(m.band).map(q => glassAt(q, 0.014))) : []), ...(m.sides ? loft(stretch(m.sides).map(sideAt)) : [])];
    cars[id + 'GlassFar'] = loft(m.cabin.map(q => glassAt(q)));
    yield;
  }
  /* Wheels. Outside faces +y, sizes in metres: a turned lip and barrel, a hub, and spokes swept in towards the middle.
     wide(t), t from hub to lip: half the width of a spoke there. Pairs lean apart by `split` */
  const wheel = (n, wideAt, { split = 0, thick = 0.034, dish = 0.036, pow = 1.6 } = {}, plain = false) => {        // plain: for a few cars' lengths away
    const SEG = plain ? 18 : 36, ROWS = plain ? 4 : 7;
    const out = lathe(plain ? [[0.276, -0.02], [0.2755, 0], [0.262, -0.008], [0.246, -0.032], [0.238, -0.2]] : [[0.27, -0.2], [0.276, -0.02], [0.279, -0.005], [0.2755, 0], [0.268, -0.001], [0.262, -0.008], [0.257, -0.022], [0.246, -0.032], [0.241, -0.05], [0.238, -0.2]], SEG);
    out.push(...lathe([[0.058, -0.1], [0.058, -0.012 - dish - 0.004], [0.053, -0.012 - dish + 0.002], [0.026, -0.012 - dish + 0.002], [0.024, -0.012 - dish - 0.006], [0, -0.012 - dish - 0.006]].slice(plain ? 1 : 0), plain ? 8 : 16));
    for (let i = 0; i < n; i++) for (const q of split ? [-1, 1] : [0]) {
      const a = i / n * TAU, rows = Array.from({ length: ROWS }, (_, k) => { const t = k / (ROWS - 1), r = lerp(0.04, 0.256, t), b = a + q * split * t, w = wideAt(t), y = -0.012 - dish * (1 - t ** pow), c = Math.min(0.007, w * 0.45), S = [-Math.sin(b), Math.cos(b)], R = [Math.cos(b), Math.sin(b)]; return [[-w, -thick], [-w, -c], [-w + c, 0], [w - c, 0], [w, -c], [w, -thick]].map(([u, v]) => [R[0] * r + S[0] * u, y + v, R[1] * r + S[1] * u]); });
      for (let k = 1; k < rows.length; k++) for (let j = 1; j < 6; j++) { const A = rows[k - 1][j - 1], B = rows[k][j - 1], C = rows[k][j], D = rows[k - 1][j], p = C.map((v, m) => v - A[m]), o = D.map((v, m) => v - B[m]); let N = [p[1] * o[2] - p[2] * o[1], p[2] * o[0] - p[0] * o[2], p[0] * o[1] - p[1] * o[0]]; const l = hypot(...N) || 1, side = j === 3 ? N[1] : (N[0] * -Math.sin(a) + N[2] * Math.cos(a)) * (j < 3 ? -1 : 1); N = N.map(v => v / l * (side < 0 ? -1 : 1)); quad(out, A, B, C, D, N, N, N, N); }
    }
    return out;
  };
  const TREAD = [[1, -0.34], [1, -0.21], [0.972, -0.2], [0.972, -0.15], [1, -0.14], [1, -0.03], [0.972, -0.022], [0.972, 0.022], [1, 0.03], [1, 0.14], [0.972, 0.15], [0.972, 0.2], [1, 0.21], [1, 0.34]], tyre = (r, plain) => plain ? lathe([[r, 0.4], [r, -0.4], [lerp(r, 1, 0.3), -0.497], [lerp(r, 1, 0.75), -0.48], [1, -0.36], [1, 0.36], [lerp(r, 1, 0.75), 0.48], [lerp(r, 1, 0.3), 0.497], [r, 0.4]], 20) : lathe([[r, 0.4], [r, -0.4], [r + 0.012, -0.46], [lerp(r, 1, 0.3), -0.497], [lerp(r, 1, 0.42), -0.505], [lerp(r, 1, 0.46), -0.499], [lerp(r, 1, 0.75), -0.48], [0.975, -0.43], ...TREAD, [0.975, 0.43], [lerp(r, 1, 0.75), 0.48], [lerp(r, 1, 0.46), 0.499], [lerp(r, 1, 0.42), 0.505], [lerp(r, 1, 0.3), 0.497], [r + 0.012, 0.46], [r, 0.4]], 36);
  const RIMS = {
    rim5: [5, t => 0.013 + 0.004 * t, { split: 0.2, dish: 0.04 }],
    rim5w: [5, t => 0.04 - 0.012 * Math.sin(t * Math.PI) + 0.004 * t, { dish: 0.024, pow: 2.4, thick: 0.045 }],
    rim6: [6, t => 0.021 - 0.004 * Math.sin(t * Math.PI) + 0.01 * t ** 3, { dish: 0.042 }],
    rim7: [7, t => 0.02 - 0.004 * t, { dish: 0.03 }],
    rim8: [8, t => 0.017 + 0.008 * t ** 2, { dish: 0.05, pow: 1.2 }],
    rim10: [10, t => 0.0095 + 0.003 * (1 - t), { dish: 0.046, pow: 1.9 }],
    rim10w: [10, t => 0.017 + 0.006 * t, { dish: 0.022, pow: 2.4 }],
  }, rims = {}; for (const k in RIMS) { rims[k] = wheel(...RIMS[k]); rims[k + 'Mid'] = wheel(...RIMS[k], true); }
  const more = {
    ...rims, tyreMid: tyre(0.815, true), tyreTallMid: tyre(0.7, true), tyreTall: tyre(0.7), tyreThin: tyre(0.9), tyreThinMid: tyre(0.9, true),
    sail: [0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, -1, 0, 1, 0, 0, 0, -1, 1, 0, 0, 0, 0, -1],       // one corner of cloth, seen from both sides: see cloth()
    soft, wedge, grass, frond, frondFar, fir, daisy, hex: flatSides(6), spike: flatSides(6, 0.25), torus: torus(30, 8, 0.2), leafy: [...lump(7, 5, 0.12).map((v, i) => i % 6 < 3 ? v * 0.84 : v), ...foliage(150, 1, 1)], leafyMid: [...lump(6, 4, 0.12).map((v, i) => i % 6 < 3 ? v * 0.88 : v), ...foliage(48, 1.75, 1.1)], leafyTiny: lump(5, 4, 0.18), grassFar, rock: lump(8, 6, 0.2, true, 0.8),
    tube: lathe([[0.72, -0.5], [1, -0.5], [1, 0.5], [0.72, 0.5], [0.72, -0.5]], 20), capsule: lathe([[0, -0.5], [0.55, -0.46], [0.9, -0.36], [1, -0.24], [1, 0.24], [0.9, 0.36], [0.55, 0.46], [0, 0.5]], 16),
    fender: (() => { const out = [], P = [[0.392, 0], [0.392, 0.098], [0.4, 0.108], [0.414, 0.106], [0.432, 0.078], [0.468, 0.056], [0.476, -0.02]], n = 24, at = (i, [r, x]) => { const a = lerp(-0.42, Math.PI + 0.42, i / n); return [x, Math.sin(a) * r, Math.cos(a) * r]; };
      for (let i = 0; i < n; i++) for (let j = 0; j < P.length - 1; j++) { const [r0, x0] = P[j], [r1, x1] = P[j + 1], l = hypot(r1 - r0, x1 - x0), nr = -(x1 - x0) / l, nx = (r1 - r0) / l, N = k => { const a = lerp(-0.42, Math.PI + 0.42, k / n); return [nx, Math.sin(a) * nr, Math.cos(a) * nr]; }; quad(out, at(i, P[j]), at(i + 1, P[j]), at(i + 1, P[j + 1]), at(i, P[j + 1]), N(i), N(i + 1), N(i + 1), N(i)); }
      return out; })(),
    tyre: tyre(0.815), sphereMid: ball(14, 9), leafyFar: lump(7, 5, 0.18), torusFar: torus(10, 4, 0.2), fineRing: torus(18, 6, 0.2), fineFinger: lathe([[0, -0.5], [0.72, -0.43], [1, -0.27], [1, 0.27], [0.72, 0.43], [0, 0.5]], 10), ...small, sphereDot: ball(5, 3), sphereOk: ball(20, 13), cylMid: lathe([[0, -0.5], [1, -0.5], [1, 0.5], [0, 0.5]], 14), torusMid: torus(18, 6, 0.2), fineBall: ball(36, 24), fineCyl: lathe([[0, -0.5], [0.95, -0.5], [1, -0.485], [1, 0.485], [0.95, 0.5], [0, 0.5]], 40)
  };
  return { ...cars, ...more, ...ware, ...(yield* cutAll()), sphere, box, cone: lathe([[0, -0.5], [1, -0.5], [0, 0.5]], 20), cyl: lathe([[0, -0.5], [1, -0.5], [1, 0.5], [0, 0.5]], 32),
    sphereFar: ball(9, 6), coneFar: lathe([[1, -0.5], [0, 0.5]], 7), cylFar: lathe([[1, -0.5], [1, 0.5]], 8) };      // plain stand-ins for distant things
}
// Stretches the sail between three points
function cloth(a, b, c) { const u = [0, 1, 2].map(i => b[i] - a[i]), v = [0, 1, 2].map(i => c[i] - a[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = hypot(...n) || 1; return [...u, 0, ...v, 0, ...n.map(k => k / l), 0, ...a, 1]; }
const FAR = { sail: 'sail', soft: 'box', wedge: 'wedge', hex: 'cylFar', spike: 'coneFar', torus: 'torusFar', torusFar: 'torusFar', leafy: 'leafyFar', leafyMid: 'leafyFar', leafyFar: 'leafyTiny', leafyTiny: 'leafyTiny', rock: 'rock', tube: 'cylFar', capsule: 'cylFar', grass: 'grassFar', grassFar: 'grassFar', frond: 'frondFar', frondFar: 'frondFar', fir: 'fir', daisy: 'daisy', sphere: 'sphereFar', cone: 'coneFar', cyl: 'cylFar', box: 'box', sphereMid: 'sphereFar', sphereFar: 'sphereFar', coneFar: 'coneFar', cylFar: 'cylFar', sphereOk: 'sphereFar', cylMid: 'cylFar' };

// Smooth gun parts, in metres, as [how far back, top, bottom, half width, squareness]. down: runs from top to bottom instead, with rear and front edges
const WARE = {
  butt: { rows: [[0.085, 0.022, -0.026, 0.021, 3], [0.105, 0.0195, -0.038, 0.0205, 2.7], [0.122, 0.016, -0.06, 0.0195, 2.5], [0.138, 0.0125, -0.083, 0.019, 2.5], [0.155, 0.009, -0.098, 0.0185, 2.5], [0.17, 0.006, -0.099, 0.018, 2.5], [0.184, 0.004, -0.088, 0.0175, 2.4], [0.2, 0.003, -0.074, 0.0175, 2.4], [0.22, 0.003, -0.069, 0.0185, 2.5], [0.25, 0.003, -0.075, 0.02, 2.6], [0.29, 0.0015, -0.088, 0.0215, 2.7], [0.34, -0.002, -0.106, 0.023, 2.8], [0.385, -0.006, -0.121, 0.0235, 3], [0.398, -0.0075, -0.1235, 0.023, 3], [0.402, -0.01, -0.121, 0.0215, 3]] },
  palm: { down: true, rows: [[-0.056, 0.03, -0.019, 0.0145, 3], [-0.046, 0.0285, -0.02, 0.016, 2.8], [-0.03, 0.024, -0.0205, 0.0168, 2.6], [-0.016, 0.0225, -0.0235, 0.0178, 2.6], [-0.004, 0.0225, -0.0215, 0.0185, 2.6], [0.01, 0.0235, -0.024, 0.0185, 2.6], [0.024, 0.0245, -0.0215, 0.018, 2.6], [0.038, 0.0255, -0.0225, 0.0172, 2.7], [0.05, 0.027, -0.023, 0.0172, 3], [0.054, 0.025, -0.021, 0.0155, 3]] }
};
// Military stocks are one piece of wood from nose to butt. The pump's is ribbed
WARE.enfieldWood = { rows: [[-0.598, 0.019, -0.018, 0.0165, 2.6], [-0.594, 0.024, -0.024, 0.02, 2.6], [-0.5, 0.025, -0.027, 0.0215, 2.6], [-0.36, 0.026, -0.031, 0.0232, 2.7], [-0.345, 0.026, -0.032, 0.0236, 2.7], [-0.2, 0.024, -0.0355, 0.0243, 2.8], [-0.14, 0.016, -0.038, 0.0246, 2.9], [-0.115, 0.004, -0.0395, 0.0248, 3], [0.0, 0.002, -0.0405, 0.0238, 3], [0.06, 0.004, -0.039, 0.0225, 3], ...WARE.butt.rows.slice(1, -2)] };
WARE.garandWood = { rows: [[-0.548, 0.014, -0.016, 0.0165, 2.6], [-0.543, 0.019, -0.023, 0.0195, 2.6], [-0.43, 0.02, -0.027, 0.0213, 2.6], [-0.34, 0.019, -0.031, 0.023, 2.7], [-0.325, 0.018, -0.033, 0.0236, 2.7], [-0.2, 0.014, -0.039, 0.0248, 2.8], [-0.12, 0.008, -0.0435, 0.0255, 3], [0.03, 0.006, -0.0435, 0.0246, 3], [0.07, 0.01, -0.039, 0.0225, 3], ...WARE.butt.rows.slice(1, -2)] };
WARE.pumpWood = { rows: [[-0.088, 0.019, -0.019, 0.022, 2.4], [-0.084, 0.0235, -0.0235, 0.0265, 2.4], ...Array.from({ length: 11 }, (_, i) => [[0, 0], [0.0055, 0], [0.0065, 1], [0.0105, 1]].map(([d, cut]) => [-0.066 + i * 0.0117 + d, 0.0255 - cut * 0.0022, -0.0262 + cut * 0.0022, 0.0292 - cut * 0.0022, 2.4])).flat(), [0.081, 0.0235, -0.0235, 0.0265, 2.4], [0.085, 0.019, -0.019, 0.022, 2.4]] };
const wareBox = k => WARE[k].box ||= (() => { const R = WARE[k].rows, col = i => R.map(q => q[i]), top = Math.max(...col(1)), low = Math.min(...col(2)), a = R[0][0], b = R[R.length - 1][0]; return { at: [0, (top + low) / 2, (a + b) / 2], size: [Math.max(...col(3)) * 2, top - low, b - a] }; })();
const GUNWARE = [...Object.keys(WARE), ...CUT_NAMES, 'pill', 'oval', 'nose', 'curve', 'guard'];

// A list of loose triangles (six numbers a corner: place, then normal) turned into one where shared corners are only stored once.
// Slivers with no area are dropped, and unless it's an open shape every triangle is wound the same way round, going by its normals
function indexed(flat, open) {
  const all = new Float32Array(flat.length), list = new Uint16Array(flat.length / 6); let kept = 0;
  const same = (a, b) => flat[a] === flat[b] && flat[a + 1] === flat[b + 1] && flat[a + 2] === flat[b + 2];
  for (let i = 0; i < flat.length; i += 18) {
    let a = i, b = i + 6, c = i + 12; if (same(a, b) || same(b, c) || same(c, a)) continue;
    if (!open) {
      const ux = flat[b] - flat[a], uy = flat[b + 1] - flat[a + 1], uz = flat[b + 2] - flat[a + 2], wx = flat[c] - flat[a], wy = flat[c + 1] - flat[a + 1], wz = flat[c + 2] - flat[a + 2];
      const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; let t = 0; for (const q of [a, b, c]) t += nx * flat[q + 3] + ny * flat[q + 4] + nz * flat[q + 5]; if (t < 0) { const q = b; b = c; c = q; }
    }
    for (const q of [a, b, c]) { for (let k = 0; k < 6; k++) all[kept * 6 + k] = flat[q + k] + 0; kept++; }
  }
  const bits = new Int32Array(all.buffer), size = 2 ** Math.ceil(Math.log2(kept * 2 + 2)), table = new Int32Array(size).fill(-1); let n = 0;
  for (let i = 0; i < kept; i++) {
    const o = i * 6; let h = 0; for (let k = 0; k < 6; k++) h = Math.imul(h ^ bits[o + k], 0x9E3779B1) ^ (h >>> 15);
    for (h = (h ^ (h >>> 16)) & (size - 1); ; h = (h + 1) & (size - 1)) {
      const at = table[h]; if (at < 0) { table[h] = n; all.copyWithin(n * 6, o, o + 6); list[i] = n++; break; }
      const q = at * 6; if (all[q] === all[o] && all[q + 1] === all[o + 1] && all[q + 2] === all[o + 2] && all[q + 3] === all[o + 3] && all[q + 4] === all[o + 4] && all[q + 5] === all[o + 5]) { list[i] = at; break; }
    }
  }
  return { corners: all.subarray(0, n * 6), list: list.subarray(0, kept) };
}
