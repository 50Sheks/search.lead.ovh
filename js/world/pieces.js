/* Parts for building multiplayer maps: walls with doorways, stairs, decks, containers, ramps and so on. Everything here is square on, and
   heights are measured from the level ground, which is at 0 on these maps */
'use strict';

function morePieces(raw, k, tall, fix = solid) {
  // Everything here goes up by this much: see on()
  let lift = 0; const add = (mesh, m, ...c) => { if (lift) { m = [...m]; m[13] += lift; } raw(mesh, m, ...c); }, solid = s => fix(lift ? { ...s, h: s.h + lift, ...(s.lo === undefined ? {} : { lo: s.lo + lift }) } : s);
  const on = (s, make) => { lift = s.y; make((x, z) => { const [X, Z] = quarter(s.turn, x, z); return [s.x + X, s.z + Z]; }); lift = 0; };        // building on a plot, a pad or anything else that's been levelled
  const dim = (c, v) => c.map(q => q * v), WOOD = [0.5, 0.36, 0.23], IRON = [0.22, 0.23, 0.26], DARK = [0.06, 0.07, 0.09], WHITE = [0.92, 0.92, 0.9], RUBBER = [0.05, 0.05, 0.06];
  const show = (mesh, x, y, z, w, h, d, c, e = 0, yaw = 0, pitch = 0, roll = 0) => add(mesh, trs(x, y, z, yaw, pitch, roll, w, h, d), ...c, e);
  const hard = (x0, z0, x1, z1, y0, y1, more = {}) => solid({ box: true, x: (x0 + x1) / 2, z: (z0 + z1) / 2, hx: Math.abs(x1 - x0) / 2, hz: Math.abs(z1 - z0) / 2, h: y1, lo: y0 <= 0.01 ? -3 : y0, ...more });
  // From one corner to the other. The workhorse
  const box = (x0, z0, x1, z1, y0, y1, c, e = 0, solidly = true) => {
    // A yard that size is poured concrete, in bays
    if (e === MAT.blocks && W.mp?.id !== 'villa' && Math.abs((x1 - x0) * (z1 - z0)) > 220) { e = MAT.concrete; const a = Math.min(x0, x1), b = Math.max(x0, x1), m = Math.min(z0, z1), n = Math.max(z0, z1); for (let x = a + 5; x < b - 1; x += 5) show('box', x, y1, (m + n) / 2, 0.045, 0.012, n - m, dim(c, 0.62), MAT.concrete); for (let z = m + 5; z < n - 1; z += 5) show('box', (a + b) / 2, y1, z, b - a, 0.012, 0.045, dim(c, 0.62), MAT.concrete); }
    show('box', (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0), y1 - y0, Math.abs(z1 - z0), c, e); if (solidly) hard(x0, z0, x1, z1, y0, y1); };
  const floor = (x0, z0, x1, z1, c, e = MAT.blocks, y = 0.03) => box(x0, z0, x1, z1, y - 0.08, y, c, e, false);
  // gaps: [how far along from the low end, how wide, bottom, top], in order
  const wall = (x0, z0, x1, z1, h, c, e = MAT.plaster, gaps = [], { y = 0, t = 0.3, trim = dim(c, 0.55) } = {}) => {
    const along = Math.abs(x1 - x0) >= Math.abs(z1 - z0), a = along ? Math.min(x0, x1) : Math.min(z0, z1), b = along ? Math.max(x0, x1) : Math.max(z0, z1), at = along ? z0 : x0;
    const part = (u, v, lo, hi) => { if (v - u > 0.02 && hi - lo > 0.02) along ? box(u, at - t / 2, v, at + t / 2, y + lo, y + hi, c, e) : box(at - t / 2, u, at + t / 2, v, y + lo, y + hi, c, e); };
    const edge = (u, v, lo, hi) => along ? box(u, at - t / 2 - 0.05, v, at + t / 2 + 0.05, y + lo, y + hi, trim, MAT.metal, false) : box(at - t / 2 - 0.05, u, at + t / 2 + 0.05, v, y + lo, y + hi, trim, MAT.metal, false);
    // Only for looks: a footing, a sill under each window, a band along the top. Thin enough that nobody catches on them
    const strip = (u, v, lo, hi, out, col, kind) => { if (v - u > 0.05) along ? box(u, at - t / 2 - out, v, at + t / 2 + out, y + lo, y + hi, col, kind, false) : box(at - t / 2 - out, u, at + t / 2 + out, v, y + lo, y + hi, col, kind, false); }, solidly = h > 2 && t > 0.25;
    if (solidly) { const foot = e === MAT.tin ? IRON : dim(c, 0.62), kind = e === MAT.tin || e === MAT.planks ? MAT.metal : MAT.concrete; let u = a; for (const [m, w, lo] of gaps) if (lo < 0.35) { strip(u, a + m - w / 2 - 0.1, 0, 0.3, 0.035, foot, kind); u = a + m + w / 2 + 0.1; } strip(u, b, 0, 0.3, 0.035, foot, kind);
      if (e === MAT.tin) for (let q = a + 2.4; q < b - 1; q += 2.4) { if (gaps.every(([m, w]) => Math.abs(a + m - q) > w / 2 + 0.25)) strip(q - 0.05, q + 0.05, 0.3, h, 0.045, dim(c, 0.72), MAT.metal); }        // the posts behind the sheeting
      if (e === MAT.brick || e === MAT.blocks) for (const q of gaps) if (q[3] < h - 0.3) strip(a + q[0] - q[1] / 2 - 0.22, a + q[0] + q[1] / 2 + 0.22, q[3] + 0.1, Math.min(h, q[3] + 0.3), 0.03, dim([0.78, 0.76, 0.72], 0.9), MAT.concrete);        // lintels
      for (const q of gaps) if (q[2] > 0.35) strip(a + q[0] - q[1] / 2 - 0.16, a + q[0] + q[1] / 2 + 0.16, q[2] - 0.14, q[2] - 0.05, 0.11, e === MAT.tin ? IRON : dim([0.8, 0.78, 0.74], 0.9), e === MAT.tin ? MAT.metal : MAT.concrete); }
    let from = a;
    for (const [m, w, lo, hi] of gaps) {
      const u = a + m - w / 2, v = a + m + w / 2; part(from, u, 0, h); part(u, v, 0, lo); part(u, v, hi, h); from = v;
      edge(u - 0.1, u, lo, Math.min(hi + 0.1, h)); edge(v, v + 0.1, lo, Math.min(hi + 0.1, h)); if (hi < h) edge(u, v, hi, Math.min(hi + 0.1, h)); if (lo > 0) edge(u - 0.1, v + 0.1, lo - 0.06, lo + 0.02);
    }
    part(from, b, 0, h);
  };
  // Four walls and a flat roof you can stand on. gaps: n (low z), s (high z), w (low x), e (high x)
  const room = (x0, z0, x1, z1, h, c, e = MAT.plaster, gaps = {}, { y = 0, roof = dim(c, 0.6), t = 0.3, ground = null, lip = 0 } = {}) => {
    wall(x0, z0, x1, z0, h, c, e, gaps.n, { y, t }); wall(x0, z1, x1, z1, h, c, e, gaps.s, { y, t }); wall(x0, z0 + t / 2, x0, z1 - t / 2, h, c, e, gaps.w, { y, t }); wall(x1, z0 + t / 2, x1, z1 - t / 2, h, c, e, gaps.e, { y, t });
    if (roof) { box(x0 - 0.25, z0 - 0.25, x1 + 0.25, z1 + 0.25, y + h, y + h + 0.25, roof, MAT.blocks); if (lip) { for (const [a, b, m, n] of [[x0, z0, x1, z0], [x0, z1, x1, z1], [x0, z0, x0, z1], [x1, z0, x1, z1]]) wall(a, b, m, n, lip, c, e, [], { y: y + h + 0.25, t: 0.2 }); } }
    if (ground) floor(x0, z0, x1, z1, ground[0], ground[1], y + 0.03);
    if (roof && h > 2.2 && x1 - x0 > 3 && z1 - z0 > 3) outsides(x0, z0, x1, z1, h, c, e, gaps, y, roof, lip);
  };
  /* What hangs on the outside of a building: a roof edge with a gutter, drainpipes, a lamp over each door, and a box or two that hums.
     None of it can be bumped into. n: how far into the list of odds and ends this building starts, so neighbours differ */
  const outsides = (x0, z0, x1, z1, h, c, e, gaps, y, roof, lip) => {
    const top = y + h, n = Math.abs(Math.round(x0 * 7 + z0 * 13 + h * 5)), METAL = dim([0.5, 0.52, 0.55], 0.9), T = e === MAT.tin ? dim(c, 0.6) : dim(roof, 0.8), o = 0.25;
    for (const s of [0, 1]) { const Z = s ? z1 + o : z0 - o, X = s ? x1 + o : x0 - o, q = s ? 1 : -1; show('box', (x0 + x1) / 2, top + 0.1, Z + q * 0.03, x1 - x0 + o * 2 + 0.12, 0.36, 0.07, T, MAT.metal); show('box', X + q * 0.03, top + 0.1, (z0 + z1) / 2, 0.07, 0.36, z1 - z0 + o * 2 + 0.12, T, MAT.metal); show('box', (x0 + x1) / 2, top - 0.045, Z - q * 0.11, x1 - x0 + 0.2, 0.09, 0.14, dim(c, 0.72), MAT.concrete); show('box', X - q * 0.11, top - 0.045, (z0 + z1) / 2, 0.14, 0.09, z1 - z0 + 0.2, dim(c, 0.72), MAT.concrete); }
    // sides: outward, then along. len: how long that side is
    const sides = [['n', x0, z0, 1, 0, 0, -1, x1 - x0], ['s', x0, z1, 1, 0, 0, 1, x1 - x0], ['w', x0, z0, 0, 1, -1, 0, z1 - z0], ['e', x1, z0, 0, 1, 1, 0, z1 - z0]], low = y < 0.3 ? 0 : y;
    sides.forEach(([k, X, Z, ux, uz, ox, oz, len], i) => {
      const G = gaps[k] || [], free = (u, w) => u - w > 0.25 && u + w < len - 0.25 && G.every(([m, g]) => Math.abs(m - u) > g / 2 + w + 0.16), at = (u, out) => [X + ux * u + ox * (0.15 + out), Z + uz * u + oz * (0.15 + out)];
      const put = (mesh, u, out, Y, along, tall_, deep, col, kind = 0) => { const [px, pz] = at(u, out); show(mesh, px, Y, pz, ux ? along : deep, tall_, ux ? deep : along, col, kind); };
      for (const u of [0.32, len - 0.32]) if ((n + i + (u > 1)) % 2 && free(u, 0.06)) { put('cylFar', u, 0.075, (top + low) / 2 - 0.05, 0.045, top - low - 0.1, 0.045, METAL, MAT.metal); for (const Y of [low + 0.5, low + (top - low) * 0.55, top - 0.35]) put('box', u, 0.05, Y, 0.16, 0.05, 0.1, dim(METAL, 0.7), MAT.metal); put('box', u, 0.1, top - 0.12, 0.2, 0.16, 0.16, METAL, MAT.metal); }
      for (const [m, g, lo, hi] of G) if (lo < 0.35 && hi < h - 0.35 && g < 3.4) { put('box', m, 0.08, y + hi + 0.24, 0.07, 0.07, 0.16, IRON, MAT.metal); put('soft', m, 0.17, y + hi + 0.22, 0.26, 0.1, 0.16, IRON, MAT.metal); put('soft', m, 0.17, y + hi + 0.165, 0.2, 0.03, 0.11, [1, 0.86, 0.6], 0.8); }
      const spots = [0.22, 0.5, 0.78].map(f => f * len).filter(u => free(u, 0.5)), u = spots[(n + i) % Math.max(1, spots.length)]; if (u === undefined) return; const what = (n + i * 3) % 5;
      if (what === 0 && h > 2.7) { put('soft', u, 0.14, y + h - 0.62, 0.92, 0.6, 0.3, [0.78, 0.78, 0.75], MAT.metal); put('cylFar', u, 0.29, y + h - 0.62, 0, 0, 0, IRON); for (let j = 0; j < 5; j++) put('box', u, 0.295, y + h - 0.82 + j * 0.1, 0.76, 0.035, 0.02, [0.3, 0.31, 0.32], MAT.metal); put('box', u, 0.1, y + h - 0.95, 0.7, 0.05, 0.22, IRON, MAT.metal); put('cylFar', u + 0.38, 0.03, (y + h - 0.9 + low) / 2, 0.02, y + h - 0.9 - low, 0.02, [0.85, 0.85, 0.82]); }        // air conditioning
      else if (what === 1) { put('soft', u, 0.06, y + 1.35, 0.44, 0.62, 0.14, [0.42, 0.46, 0.47], MAT.metal); put('box', u, 0.135, y + 1.35, 0.36, 0.52, 0.015, [0.36, 0.4, 0.41], MAT.metal); put('box', u, 0.145, y + 1.42, 0.13, 0.13, 0.012, HAZ, 0); put('cylFar', u - 0.1, 0.03, (y + 1.6 + top) / 2, 0.022, top - y - 1.7, 0.022, METAL, MAT.metal); }        // fuses, and where the cable goes
      else if (what === 2) { put('box', u, 0.02, y + h * 0.72, 0.62, 0.42, 0.05, IRON, MAT.metal); for (let j = 0; j < 5; j++) put('box', u, 0.05, y + h * 0.72 - 0.15 + j * 0.075, 0.54, 0.045, 0.03, METAL, MAT.metal); }        // a vent
      else if (what === 3) for (const j of [-0.09, 0.09]) { put('cylFar', u + j, 0.06, (top + low) / 2, 0.035, top - low, 0.035, j > 0 ? METAL : [0.55, 0.38, 0.22], MAT.metal); put('box', u + j, 0.05, low + 1.1, 0.12, 0.05, 0.1, IRON, MAT.metal); }        // pipes
    });
    // And what's on top, flat enough to walk over
    if (!lip || h < 9) { const W0 = x1 - x0, D = z1 - z0, long_ = W0 > D; for (let i = 1; i * 2.6 < (long_ ? W0 : D); i++) { const p = i * 2.6; long_ ? show('box', x0 + p, top + 0.257, (z0 + z1) / 2, 0.12, 0.02, D + 0.4, dim(roof, 0.84), MAT.metal) : show('box', (x0 + x1) / 2, top + 0.257, z0 + p, W0 + 0.4, 0.02, 0.12, dim(roof, 0.84), MAT.metal); } }
  }, HAZ = [0.95, 0.72, 0.1];
  const DOOR = at => [at, 1.6, 0, 2.3], WIDE = (at, w = 3) => [at, w, 0, 2.5], WINDOW = (at, w = 1.8) => [at, w, 1, 2.1];
  // x, z: the middle of the bottom edge. dir: which way is up: 0 +z, 1 +x, 2 -z, 3 -x
  const RISE = 0.28, TREAD = 0.55, stairs = (x, z, dir, w, n, { y = 0, c = [0.55, 0.55, 0.53], e = MAT.blocks, open = false } = {}) => {
    const [dx, dz] = [[0, 1], [1, 0], [0, -1], [-1, 0]][dir];
    for (let i = 0; i < n; i++) { const u = i * TREAD, v = u + TREAD, a = dz ? [x - w / 2, z + dz * u, x + w / 2, z + dz * v] : [x + dx * u, z - w / 2, x + dx * v, z + w / 2], top = y + (i + 1) * RISE; box(...a, open ? Math.max(y, top - 0.3) : y, top, dim(c, i % 2 ? 0.92 : 1), e); }
    if (open) for (const s of [-1, 1]) { const l = n * TREAD, h = n * RISE; add('box', mul(trs(x + dx * l / 2, y + h / 2 - 0.06, z + dz * l / 2, Math.atan2(dx, dz)), trs(s * (w / 2 + 0.03), 0, 0, 0, -Math.atan2(h, l), 0, 0.09, 0.34, hypot(l, h) + 0.1)), ...dim(c, 0.7), MAT.metal); }       // what holds the steps up
    return { x: x + dx * n * TREAD, z: z + dz * n * TREAD, y: y + n * RISE };
  };
  // A platform. rails: any of 'nsew', as solid boards you can crouch behind. Leave out the side with the way up
  const deck = (x0, z0, x1, z1, y, c = WOOD, e = MAT.planks, rails = '', legs = true) => {
    box(x0, z0, x1, z1, y - 0.2, y, c, e); if (legs) for (const x of [x0 + 0.12, x1 - 0.12]) for (const z of [z0 + 0.12, z1 - 0.12]) { show('box', x, (y - 0.2) / 2, z, 0.16, y - 0.2, 0.16, IRON, MAT.metal); solid({ x, z, r: 0.1, h: y - 0.2, tall: true }); }
    for (const [s, a] of [['n', [x0, z0, x1, z0 + 0.1]], ['s', [x0, z1 - 0.1, x1, z1]], ['w', [x0, z0, x0 + 0.1, z1]], ['e', [x1 - 0.1, z0, x1, z1]]]) if (rails.includes(s)) box(...a, y, y + 0.95, dim(c, 0.8), e);
  };
  // A shipping container. along: lies along x. open: you can walk through it. Its roof is 2.6 up
  const container = (x, z, along, c, { y = 0, open = false, half = 3.05 } = {}) => {
    const a = along ? half : 1.22, b = along ? 1.22 : half, D = dim(c, 0.6), t = 0.1;
    if (open) { box(x - a, z - b, x + a, z + b, y + 2.45, y + 2.6, c, MAT.tin); for (const s of [-1, 1]) along ? box(x - a, z + s * (b - t / 2) - t / 2, x + a, z + s * (b - t / 2) + t / 2, y, y + 2.45, c, MAT.tin) : box(x + s * (a - t / 2) - t / 2, z - b, x + s * (a - t / 2) + t / 2, z + b, y, y + 2.45, c, MAT.tin); floor(x - a, z - b, x + a, z + b, [0.36, 0.27, 0.19], MAT.planks, y + 0.05); }
    else { box(x - a, z - b, x + a, z + b, y, y + 2.6, c, MAT.tin); for (const q of [-0.55, 0.55]) for (const r of [-0.12, 0.12]) along ? show('cylFar', x + a + 0.05, y + 1.3, z + (q + r) * b, 0.03, 2.3, 0.03, [0.7, 0.72, 0.75], MAT.metal) : show('cylFar', x + (q + r) * a, y + 1.3, z + b + 0.05, 0.03, 2.3, 0.03, [0.7, 0.72, 0.75], MAT.metal); }
    for (const Y of [y + 0.08, y + 2.52]) for (const s of [-1, 1]) { show('soft', x, Y, z + s * b, a * 2 + 0.08, 0.16, 0.1, D, MAT.metal); show('soft', x + s * a, Y, z, 0.1, 0.16, b * 2 + 0.08, D, MAT.metal); if (Y < y + 1) for (const q of [-1, 1]) show('soft', x + s * a, y + 1.3, z + q * b, 0.14, 2.6, 0.14, D, MAT.metal); }
  };
  const rod = (a, b, r, c, e = MAT.metal) => add('cyl', between(a, b, r), ...c, e);
  const barrel = (x, z, c = [0.7, 0.25, 0.12], y = 0) => { show('cyl', x, y + 0.5, z, 0.32, 1, 0.32, c, MAT.metal); for (const h of [0.04, 0.34, 0.67, 0.98]) show('cyl', x, y + h, z, 0.34, 0.05, 0.34, dim(c, 0.65), MAT.metal); solid({ x, z, r: 0.34, h: y + 1.02, lo: y ? y : -3 }); };
  const bags = (x, z, along, n = 5, rows = 4) => { for (let j = 0; j < rows; j++) for (let i = 0; i < n - (j & 1); i++) { const u = (i - (n - 1 - (j & 1)) / 2) * 0.62; show('sphere', x + (along ? u : 0), 0.13 + j * 0.24, z + (along ? 0 : u), 0.36, 0.16, 0.25, dim([0.62, 0.53, 0.37], 0.9 + (i * 3 + j) % 4 * 0.05), MAT.knit, along ? 0 : Math.PI / 2); } const h = n * 0.31; along ? hard(x - h, z - 0.28, x + h, z + 0.28, 0, rows * 0.24 + 0.06) : hard(x - 0.28, z - h, x + 0.28, z + h, 0, rows * 0.24 + 0.06); };
  const tank = (x, z, r, h, c, y = 0, lid = true) => { show('cyl', x, y + h / 2, z, r, h, r, c, MAT.tin); if (lid) show('sphere', x, y + h, z, r, r * 0.22, r, dim(c, 0.9), MAT.metal); for (const q of [0.08, 0.5, 0.94]) show('cyl', x, y + h * q, z, r + 0.05, 0.12, r + 0.05, dim(c, 0.6), MAT.metal); solid({ x, z, r, h: y + h + 0.1, lo: y ? y : -3 }); };
  const pipe = (x0, z0, x1, z1, y, r, c = [0.55, 0.3, 0.18]) => { add('cyl', between([x0, y, z0], [x1, y, z1], r), ...c, MAT.metal); const n = Math.max(1, Math.round(hypot(x1 - x0, z1 - z0) / 2)); for (let i = 0; i <= n; i++) { const t = i / n; add('cyl', between([lerp(x0, x1, Math.max(0, t - 0.02)), y, lerp(z0, z1, Math.max(0, t - 0.02))], [lerp(x0, x1, Math.min(1, t + 0.02)), y, lerp(z0, z1, Math.min(1, t + 0.02))], r * 1.18), ...dim(c, 0.7), MAT.metal); } const a = Math.abs(x1 - x0) > Math.abs(z1 - z0); hard(Math.min(x0, x1) - (a ? 0 : r), Math.min(z0, z1) - (a ? r : 0), Math.max(x0, x1) + (a ? 0 : r), Math.max(z0, z1) + (a ? r : 0), y - r, y + r * 0.9); };
  // A curved ramp, for skating. dir: which way it climbs. w: how wide. You climb it as shallow steps, though it looks smooth
  const curve = (x, z, dir, w, R = 2.4, c = [0.74, 0.72, 0.68], top = 1.2) => {        // smooth concrete, apart from the steps hidden in it
    const [dx, dz] = [[0, 1], [1, 0], [0, -1], [-1, 0]][dir], n = 9, H = t => R - Math.sqrt(Math.max(0, R * R - (t * R * 0.985) ** 2)), at = (u, v) => dz ? [x - w / 2, z + dz * u, x + w / 2, z + dz * v] : [x + dx * u, z - w / 2, x + dx * v, z + w / 2];
    for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, h0 = H(a), h1 = H(b), u = a * R, v = b * R, l = hypot(v - u, h1 - h0), m = (u + v) / 2, lean = Math.atan2(h1 - h0, v - u); hard(...at(u, v), 0, Math.max(0.04, (h0 + h1) / 2)); add('box', mul(trs(x + dx * m, (h0 + h1) / 2 - 0.05, z + dz * m, Math.atan2(dx, dz)), trs(0, 0, 0, 0, -lean, 0, w, 0.12, l + 0.04)), ...dim(c, i % 2 ? 1 : 0.985), MAT.concrete); box(...at(u, v), 0, Math.max(0.03, h0 - 0.02), dim(c, 0.72), MAT.concrete, false); }
    const h = H(1); box(...at(R, R + top), 0, h, dim(c, 0.9), MAT.concrete); const e = at(R - 0.02, R + 0.02); add('cyl', between([e[0], h + 0.02, e[1]], [e[2], h + 0.02, dz ? e[1] : e[3]], 0.05), 0.75, 0.77, 0.8, MAT.metal); return h;
  };
  const tree = (x, z, kind = 'pines', s = 1) => { const o = tall[kind](x, z, s); fix({ x, z, r: o.r, h: terrain(x, z) + o.h, tall: true }); };
  const stall = (x, z, along, c) => {                    // a market stall under a striped awning
    const a = along ? 1.6 : 0.8, b = along ? 0.8 : 1.6; box(x - a, z - b, x + a, z + b, 0, 0.95, WOOD, MAT.planks); for (const s of [-1, 1]) for (const q of [-1, 1]) show('box', x + s * (a + 0.05), 1.3, z + q * (b + 0.05), 0.09, 2.6, 0.09, dim(WOOD, 0.7), MAT.wood);
    for (let i = 0; i < 7; i++) { const u = (i - 3) * 0.5; show('box', x + (along ? u : 0), 2.62, z + (along ? 0 : u), along ? 0.5 : 2.5, 0.07, along ? 2.5 : 0.5, i % 2 ? WHITE : c, MAT.knit, 0, along ? 0.12 : 0, along ? 0 : 0.12); }
    for (let i = 0; i < 6; i++) show('sphere', x + (along ? (i - 2.5) * 0.48 : (i % 2 - 0.5) * 0.6), 1.05, z + (along ? (i % 2 - 0.5) * 0.6 : (i - 2.5) * 0.48), 0.2, 0.13, 0.2, hsl((i * 0.17 + c[0]) % 1, 0.65, 0.5));
  };
  const skyscraper = (x, z, hx, hz, h, c = [0.3, 0.33, 0.4]) => {        // only to look at
    show('box', x, h / 2, z, hx * 2, h, hz * 2, c, MAT.blocks); for (let y = 2.2; y < h - 1.5; y += 3.4) { show('box', x, y, z, hx * 2 + 0.12, 1.7, hz * 2 + 0.12, W.stars > 0.1 && (y * 7 + x | 0) % 3 ? [0.95, 0.75, 0.42] : [0.1, 0.14, 0.2], W.stars > 0.1 && (y * 7 + x | 0) % 3 ? 0.55 : MAT.gloss); }
    for (let i = -2; i <= 2; i++) for (const s of [-1, 1]) { show('box', x + i * hx * 0.45, h / 2, z + s * (hz + 0.07), 0.35, h, 0.14, c, MAT.blocks); show('box', x + s * (hx + 0.07), h / 2, z + i * hz * 0.45, 0.14, h, 0.35, c, MAT.blocks); } show('box', x, h + 0.6, z, hx * 0.9, 1.6, hz * 0.8, dim(c, 0.7), MAT.blocks); solid({ box: true, x, z, hx, hz, h, tall: true });
  };
  // A crag, built up in layers. White on top if it's somewhere cold
  const rock = (x, z, r, h, c = W.B.rock) => {
    const cold = W.biome === 'arctic', n = cold ? 5 : 4, turn = Math.sin(x * 3.1 + z) * 3;
    for (let j = 0; j < n; j++) { const f = j / n, w = r * (cold ? 1.15 - f * 0.95 : 1.05 - f * 0.28 + (j % 2) * 0.06), m = j > 2 && cold ? 3 : 6; for (let i = 0; i < m; i++) { const a = turn + i / m * TAU + j * 0.5, k = 0.86 + ((i * 7 + j * 5) % 6) * 0.05; show('rock', x + Math.cos(a) * w * 0.5, h * (f + 0.45 / n), z + Math.sin(a) * w * 0.5, w * 0.62, h / n * (cold ? 1.9 : 0.85), w * 0.58, cold && f > 0.5 ? [0.9 * k, 0.94 * k, 0.99 * k] : dim(c, k * (j % 2 ? 1.12 : 0.92)), MAT.concrete, a * 1.7 + j); } }
    solid({ x, z, r: r * 0.85, h: h * 0.85 });
  };
  const sofa = (x, z, along, c) => { const a = along ? 1.1 : 0.45, b = along ? 0.45 : 1.1; box(x - a, z - b, x + a, z + b, 0, 0.45, c, MAT.knit); along ? box(x - a, z - b, x + a, z - b + 0.22, 0.45, 0.95, dim(c, 0.9), MAT.knit) : box(x - a, z - b, x - a + 0.22, z + b, 0.45, 0.95, dim(c, 0.9), MAT.knit); };
  const lamp = (x, y, z) => { show('cone', x, y + 0.14, z, 0.3, 0.2, 0.3, IRON, MAT.metal); show('sphere', x, y, z, 0.13, 0.1, 0.13, [1, 0.9, 0.7], 1); };
  // An invisible wall, for the edges of things you shouldn't fall off
  const glass = (x0, z0, x1, z1, y0 = -3) => hard(x0, z0, x1, z1, y0, 60, { tall: true });
  const ring = (w, d, h, c, e = MAT.tin) => { for (const s of [-1, 1]) { box(-w - 0.7, s * (d + 0.55) - 0.15, w + 0.7, s * (d + 0.55) + 0.15, 0, h, c, e); box(s * (w + 0.55) - 0.15, -d - 0.7, s * (w + 0.55) + 0.15, d + 0.7, 0, h, c, e); } };        // round the edge of play
  // A freight wagon, 9 m long. kind: box (open doors both sides, so you can go through), flat, tank or coal
  const wagon = (x, z, along, c, kind = 'box') => {
    const H = 4.5, W0 = 1.35, fl = 0.95, D = dim(c, 0.6), at = (u0, v0, u1, v1) => along ? [x + u0, z + v0, x + u1, z + v1] : [x + v0, z + u0, x + v1, z + u1], slab = (u0, v0, u1, v1, y0, y1, col, e = MAT.tin, s = true) => box(...at(u0, v0, u1, v1), y0, y1, col, e, s);
    slab(-H, -W0, H, W0, fl - 0.2, fl, D, MAT.metal); slab(-H + 0.2, -0.5, H - 0.2, 0.5, 0.45, fl - 0.2, IRON, MAT.metal, false); hard(...at(-H, -W0 + 0.2, H, W0 - 0.2), 0, fl - 0.2);
    for (const a of [-3.2, -2.1, 2.1, 3.2]) for (const s of [-1, 1]) { const p = at(a, s * 0.72 - 0.06, a, s * 0.72 + 0.06); add('cyl', between([p[0], 0.45, p[1]], [p[2], 0.45, p[3]], 0.42), ...IRON, MAT.metal); }
    if (kind === 'box') { slab(-H, -W0, H, W0, 3.35, 3.55, D); for (const s of [-1, 1]) { const v0 = s * W0, v1 = s * (W0 - 0.12); slab(-H, v0, -1.1, v1, fl, 3.35, c); slab(1.1, v0, H, v1, fl, 3.35, c); slab(s * H, -W0, s * (H - 0.12), W0, fl, 3.35, c); slab(-1.1, v0, 1.1, v1, 3.1, 3.35, D); slab(1.1, v0 + s * 0.06, 3.3, v0, 1.05, 3.2, D, MAT.planks, false); for (let i = 0; i < 2; i++) slab(-1, s * (W0 + 0.05 + i * 0.4), 1, s * (W0 + 0.45 + i * 0.4), 0, fl - 0.31 * (i + 1), [0.42, 0.42, 0.44], MAT.metal); } }
    else if (kind === 'tank') { const a = at(-H + 0.3, 0, H - 0.3, 0); add('cyl', between([a[0], fl + 1.15, a[1]], [a[2], fl + 1.15, a[3]], 1.15), ...c, MAT.metal); for (const q of [-0.9, 0, 0.9]) { const b = at(q * H * 0.9 - 0.1, 0, q * H * 0.9 + 0.1, 0); add('cyl', between([b[0], fl + 1.15, b[1]], [b[2], fl + 1.15, b[3]], 1.2), ...D, MAT.metal); } show('cyl', x, fl + 2.4, z, 0.4, 0.3, 0.4, D, MAT.metal); hard(...at(-H + 0.3, -1, H - 0.3, 1), fl, fl + 2.25); }
    else if (kind === 'coal') { for (const s of [-1, 1]) { slab(-H, s * W0, H, s * (W0 - 0.12), fl, 2.3, c); slab(s * H, -W0, s * (H - 0.12), W0, fl, 2.3, c); } slab(-H + 0.12, -W0 + 0.12, H - 0.12, W0 - 0.12, fl, 2, [0.07, 0.07, 0.08], MAT.concrete); }
    else { for (const u of [-2.6, 0.4]) slab(u, -0.8, u + 1.9, 0.8, fl, fl + 1, WOOD, MAT.wood); }
  };
  const rails = (x0, x1, z) => { box(x0, z - 1.7, x1, z + 1.7, -0.02, 0.05, [0.36, 0.34, 0.33], MAT.concrete, false); for (let x = x0 + 0.5; x < x1; x += 1.3) show('box', x, 0.09, z, 0.28, 0.1, 2.5, [0.27, 0.2, 0.15], MAT.wood); for (const s of [-0.72, 0.72]) box(x0, z + s - 0.05, x1, z + s + 0.05, 0.05, 0.22, [0.55, 0.52, 0.5], MAT.metal, false); };
  // Somewhere to buy a gun out in the open: a board under a little roof. turn: which way it faces, as quarter turns from +z
  const rack = (x, z, turn = 0) => {
    const y = lift || terrain(x, z), a = turn % 2 ? 0.1 : 1.3, b = turn % 2 ? 1.3 : 0.1, [dx, dz] = quarter(turn, 0, 1), was = lift; lift = y; box(x - a, z - b, x + a, z + b, 0, 2.3, [0.3, 0.33, 0.3], MAT.planks); show('box', x + dx * 0.3, 2.4, z + dz * 0.3, turn % 2 ? 1.1 : 2.9, 0.1, turn % 2 ? 2.9 : 1.1, [0.42, 0.2, 0.14], MAT.tin);
    for (const s of [-1, 1]) show('box', x + (turn % 2 ? 0 : s * 1.32), 1.2, z + (turn % 2 ? s * 1.32 : 0), 0.14, 2.4, 0.14, WOOD, MAT.wood); lift = was; W.racks.push({ x: x + dx * 0.12, y, z: z + dz * 0.12, yaw: Math.atan2(dx, dz) });
  };
  /* A wall for running along, straight along x or z: whatever that place would have, footed on the ground, or braced off the
     buildings if it's up between them. base: the ground or roof it stands on */
  const SKIN = { culdesac: [-10, [0.8, 0.74, 0.64], [0.52, 0.3, 0.24]], fishdock: [-12, [0.36, 0.5, 0.56], [0.2, 0.24, 0.28]], derrick: [-12, [0.52, 0.35, 0.24], [0.3, 0.2, 0.15]], departures: [-15, [0.68, 0.69, 0.7], [0.15, 0.3, 0.52]], scaffold: [-9, [0.52, 0.32, 0.26], [0.6, 0.58, 0.54]], marketday: [-10, [0.74, 0.58, 0.41], [0.58, 0.42, 0.28]], riflerange: [-11, [0.45, 0.33, 0.22], [0.3, 0.22, 0.15]], villa: [-10, [0.92, 0.88, 0.8], [0.66, 0.34, 0.22]], coldfront: [-12, [0.5, 0.6, 0.66], [0.9, 0.94, 0.98]], party: [-2, [0.93, 0.94, 0.95], [0.75, 0.6, 0.28]] };
  // at(mesh, u, y, w, h, colour, ...): u from -0.5 to 0.5 and y from 0 to 1 across one panel, which is w by h metres. n: a number that differs from panel to panel
  const LEAFY = (at, w, h, n) => { for (let i = 0; i < 9; i++) { const u = ((i * 37 + n * 11) % 20) / 20 - 0.475, y = i < 6 ? 0.98 - ((i * 7 + n) % 5) * 0.09 : 0.05 + (i % 3) * 0.07; at('leafyFar', u, y, 0.34 + (i + n) % 3 * 0.1, 0.34 + (i * 3 + n) % 4 * 0.07, W.leaf.map(v => v * (0.75 + (i * 5 + n) % 4 * 0.1)), -13, 0, 0.17, 0.12); } };
  const STRIPED = (at, w, y = 0.06) => { const m = Math.round(w / 0.3); for (let i = 0; i < m; i++) at('box', (i + 0.5) / m - 0.5, y, w / m * 0.98, 0.16, i % 2 ? [0.08, 0.08, 0.09] : HAZ, -4, 0, 0.172); };
  const BOARDS = [[0.8, 0.2, 0.16], [0.12, 0.34, 0.6], [0.93, 0.66, 0.12], [0.1, 0.45, 0.4], [0.86, 0.84, 0.78]], FACING = {
    plain(at, w, h, n, own) { at('box', 0, 0.5, w * 0.94, h * 0.86, dim(own, 0.93), -10, 0, 0.158); },
    culdesac(at, w, h, n) { if (n % 2) { for (let i = 0; i < 7; i++) at('box', (i - 3) * 0.13, 0.5, 0.05, h * 0.8, dim(WOOD, 1.1), -5, 0, 0.185); for (let i = 0; i < 4; i++) at('box', 0, 0.16 + i * 0.22, w * 0.84, 0.05, WOOD, -5, 0, 0.17); } LEAFY(at, w, h, n); },
    villa(at, w, h, n, own) { at('soft', 0, 0.48, w * 0.8, h * 0.66, dim(own, 0.9), -10, 0, 0.16); if (n % 3 === 0) { at('soft', 0, 0.66, 0.16, 0.34, IRON, -4, 0, 0.2, 0.08); at('soft', 0, 0.66, 0.1, 0.24, [1, 0.84, 0.55], 0.9, 0, 0.215, 0.08); } else LEAFY(at, w, h, n); },
    fishdock(at, w, h, n) { for (let i = 0; i < 12; i++) at('box', 0, 0.16 + i * 0.066, w * 0.9, h * 0.052, dim([0.62, 0.66, 0.68], 0.9 + i % 2 * 0.1), -4, 0, 0.17); at('box', 0, 0.94, w * 0.98, 0.2, IRON, -4, 0, 0.18); at('box', 0, 0.2, 0.5, 0.07, IRON, -4, 0, 0.19); STRIPED(at, w); },
    derrick(at, w, h, n) { for (const s of [-1, 1]) at('box', 0, 0.52, hypot(w, h * 0.86), 0.11, [0.34, 0.21, 0.14], -4, s * Math.atan2(h * 0.86, w), 0.185); at('soft', 0, 0.52, 0.34, 0.34, [0.3, 0.18, 0.12], -4, 0, 0.195); STRIPED(at, w); },
    coldfront(at, w, h, n) { for (let i = -3; i <= 3; i++) at('box', i * 0.14, 0.5, 0.07, h * 0.9, [0.42, 0.5, 0.55], -4, 0, 0.175); at('box', 0, 0.72, w * 0.98, 0.3, n % 2 ? [0.78, 0.2, 0.14] : [0.9, 0.9, 0.88], -4, 0, 0.19); STRIPED(at, w); },
    departures(at, w, h, n) { const c = [[0.13, 0.28, 0.5], [0.93, 0.7, 0.1]][n % 2], d = n % 2 ? [0.08, 0.08, 0.09] : [0.95, 0.95, 0.93]; at('box', 0, 0.56, w * 0.9, h * 0.6, c, -2, 0, 0.17); at('box', 0, 0.56, w * 0.94, h * 0.63, [0.7, 0.72, 0.74], -4, 0, 0.162); for (let j = 0; j < 2; j++) for (const s of [-1, 1]) at('box', (j - 0.5) * 0.24 + 0.03, 0.56 + s * 0.082, 0.74, 0.15, d, 0, s * -0.785, 0.187); STRIPED(at, w); },
    scaffold(at, w, h, n) { for (let i = 0; i < 4; i++) { const c = BOARDS[(n + i * 2) % 5], u = (i - 1.5) * 0.23, y = 0.5 + ((i * 3 + n) % 4 - 1.5) * 0.06, r = ((i * 5 + n) % 3 - 1) * 0.03; at('box', u, y, w * 0.24, 1.05, [0.9, 0.88, 0.82], 0, r, 0.164 + i * 0.002, 0.012); at('box', u, y + 0.03, w * 0.2, 0.68, c, 0, r, 0.169 + i * 0.002, 0.012); at('box', u, y - 0.11, w * 0.17, 0.07, [0.12, 0.12, 0.13], 0, r, 0.169 + i * 0.002, 0.012); at('sphereFar', u, y + 0.05, 0.16, 0.16, [0.95, 0.93, 0.86], 0, 0, 0.173 + i * 0.002, 0.008); } },
    marketday(at, w, h, n, own) {                        // rugs hung out to sell, and bricked-up arches
      if (n % 2) { const c = [[0.62, 0.14, 0.12], [0.16, 0.26, 0.44], [0.12, 0.36, 0.33], [0.66, 0.4, 0.1]][(n >> 1) % 4]; at('box', 0, 0.92, w * 0.78, 0.07, WOOD, -5, 0, 0.19); at('box', 0, 0.58, w * 0.66, h * 0.62, c, -7.3, 0, 0.175); for (const y of [0.34, 0.44, 0.72, 0.82]) at('box', 0, y, w * 0.66, 0.1, [0.88, 0.74, 0.5], -7.3, 0, 0.18); for (let i = -2; i <= 2; i++) at('box', i * 0.12, 0.58, 0.24, 0.24, i % 2 ? [0.9, 0.78, 0.55] : [0.14, 0.1, 0.1], -7.3, 0.785, 0.182); for (let i = -6; i <= 6; i++) at('box', i * 0.05, 0.255, 0.03, 0.12, [0.9, 0.8, 0.6], -7.3, 0, 0.175); }
      else { at('box', 0, 0.38, w * 0.56, h * 0.6, dim(own, 0.74), -9, 0, 0.158); at('cyl', 0, 0.68, 0, 0, own); for (let i = 0; i < 7; i++) { const t = Math.PI * i / 6; at('soft', Math.cos(t) * 0.3, 0.68 + Math.sin(t) * 0.2, 0.3, 0.2, dim(own, 1.12), -18, t + Math.PI / 2, 0.172); } }
    },
    riflerange(at, w, h, n) { for (let i = 0; i < 3; i++) at('box', 0, 0.14 + i * 0.36, w, 0.16, dim(WOOD, 0.8), -5, 0, 0.18); if (n % 2) for (const [r, c, o] of [[0.62, [0.9, 0.88, 0.82], 0], [0.47, [0.1, 0.1, 0.11], 1], [0.32, [0.9, 0.88, 0.82], 2], [0.17, [0.78, 0.14, 0.1], 3]]) at('sphere', 0, 0.56, r, r, c, 0, 0, 0.19 + o * 0.006, 0.02); else at('box', 0, 0.5, hypot(w * 0.9, h * 0.7), 0.15, dim(WOOD, 0.75), -5, Math.atan2(h * 0.7, w * 0.9), 0.172); },
    halfpipe(at, w, h, n) {                              // letters nobody can read, fat and outlined, over a couple of bursts of colour
      const P = [[0.1, 0.72, 0.68], [0.98, 0.34, 0.5], [1, 0.72, 0.15], [0.5, 0.25, 0.75]], c = P[n % 4], d = P[(n + 1) % 4], f = P[(n + 2) % 4]; for (let i = 0; i < 3; i++) at('sphere', (i - 1) * 0.3, 0.45 + (i * 3 + n) % 3 * 0.08, 0.72, 0.55, i % 2 ? d : f, 0, 0, 0.16, 0.012);
      for (const [o, grow, col] of [[0, 0.13, [0.06, 0.05, 0.08]], [1, 0, c]]) for (let j = 0; j < 3; j++) { const u = (j - 1) * 0.3, k = (n + j) % 4, bar = (x, y, l, t, r = 0) => at('soft', u + x / w, 0.5 + y / h, l + grow, t + grow, col, 0, r, 0.168 + o * 0.006, 0.02); bar(-0.22, 0, 0.24, 1.3, 0.08); if (k < 3) bar(0.05, 0.5, 0.66, 0.24, -0.12); if (k !== 1) bar(0.24, 0.16, 0.24, 0.8, -0.1); if (k > 0) bar(0.06, -0.06, 0.6, 0.22, 0.2); if (k === 1 || k === 3) bar(0.26, -0.38, 0.24, 0.62, 0.35); if (k === 2) bar(0.05, -0.52, 0.66, 0.24, 0.06); }
      for (let j = 0; j < 3; j++) at('soft', (j - 1) * 0.3 - 0.24 / w, 0.5 + 0.34 / h, 0.07, 0.4, [1, 1, 0.96], 0, 0.08, 0.182, 0.012);
    }
  };
  const glide = (x0, z0, x1, z1, y0, y1, c, glow, base = 0) => {
    const along = Math.abs(x1 - x0) > Math.abs(z1 - z0), a = along ? Math.min(x0, x1) : Math.min(z0, z1), b = along ? Math.max(x0, x1) : Math.max(z0, z1), q = along ? z0 : x0, at = (u, v, d, lo, hi, col, e, s = false) => along ? box(u, q - d, v, q + d, lo, hi, col, e, s) : box(q - d, u, q + d, v, lo, hi, col, e, s);
    const [e, own, top] = SKIN[W.mp.id] || [-15, c, dim(c, 0.6)], up = y0 - base > 2, low = up ? y0 : base, n = Math.max(2, Math.round((b - a) / 3.4));
    at(a, b, 0.16, low, y1, own, e, true); at(a - 0.08, b + 0.08, 0.27, y1 - 0.02, y1 + 0.12, top, e === MAT.brick || e === MAT.plaster ? -18 : -4);        // and a coping
    if (!up) at(a - 0.03, b + 0.03, 0.2, low, low + 0.42, dim(own, 0.68), e === MAT.tin ? -15 : -18);
    for (let i = 0; i <= n; i++) { const u = a + (b - a) * i / n; at(u - 0.17, u + 0.17, 0.23, low, y1, dim(own, 0.86), e === MAT.tin || e === MAT.planks ? -4 : e); if (up) for (const Y of [y0 + 0.3, y1 - 0.4]) at(u - 0.05, u + 0.05, 0.5, Y, Y + 0.1, IRON, -4); }
    // What's on each panel between the posts. u: along, s: which side, then middle height, size, colour
    const wide = (b - a) / n - 0.36, tall_ = y1 - low, spot = (mesh, u, y, s, w, hh, col, kind = 0, roll = 0, off = 0.17, d = 0.03) => along ? show(mesh, u, y, q + s * off, w, hh, d, col, kind, 0, 0, roll) : show(mesh, q + s * off, y, u, d, hh, w, col, kind, 0, -roll), look = FACING[W.mp.id] || FACING.plain;
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) look((mesh, u, y, ...more) => spot(mesh, a + (b - a) * (i + 0.5) / n + u * wide, low + 0.42 + y * (tall_ - 0.5), s, ...more), wide, tall_ - 0.5, Math.abs(Math.round(a * 3 + q * 5)) + i * 3 + (s > 0 ? 1 : 0), own, e);
  };
  // A bowl for skating in, let into a deck of height h. hx, hz: half the flat part at the bottom. rim: how wide the deck round it is
  const bowl = (x, z, hx, hz, h, c, rim = 2) => {
    const R = h / 0.8275, X = hx + R, Z = hz + R; curve(x, z + hz, 0, hx * 2, R, c, rim); curve(x, z - hz, 2, hx * 2, R, c, rim); curve(x + hx, z, 1, hz * 2, R, c, rim); curve(x - hx, z, 3, hz * 2, R, c, rim); floor(x - hx, z - hz, x + hx, z + hz, dim(c, 0.86), MAT.concrete, 0.045);
    for (const s of [-1, 1]) for (const t of [-1, 1]) {   // the corners, rounded off as well as steps can
      box(x + s * X, z + t * hz, x + s * (X + rim), z + t * (Z + rim), 0, h, dim(c, 0.9), MAT.concrete); box(x + s * hx, z + t * Z, x + s * X, z + t * (Z + rim), 0, h, dim(c, 0.9), MAT.concrete);
      const n = 6, l = R / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const d = Math.min(1, hypot(i + 0.5, j + 0.5) / n), y = Math.max(0.04, R - Math.sqrt(Math.max(0, R * R - (d * R * 0.985) ** 2))); box(x + s * (hx + i * l), z + t * (hz + j * l), x + s * (hx + (i + 1) * l), z + t * (hz + (j + 1) * l), 0, Math.min(h, y), dim(c, 0.97 - (i + j) % 2 * 0.02), MAT.concrete); }
    }
  };
  // A concrete pipe you can run through, lying along x or z. Inside it's 2.3 high
  const tube = (x, z, along, l, c = [0.74, 0.72, 0.68]) => {
    const r = 1.75, n = 12, put = (u0, v0, u1, v1, y0, y1) => along ? hard(x + u0, z + v0, x + u1, z + v1, y0, y1) : hard(x + v0, z + u0, x + v1, z + u1, y0, y1);
    for (const s of [-1, 1]) put(-l / 2, s * 1.4, l / 2, s * 1.85, 0, 2.9); put(-l / 2, -1.85, l / 2, 1.85, 2.45, 2.95);
    for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * TAU, v = Math.sin(a) * r, y = 1.15 + Math.cos(a) * r; if (y < -0.2) continue; along ? show('box', x, y, z + v, l, 0.2, 0.96, dim(c, 1 - i % 2 * 0.06), MAT.concrete, 0, a) : show('box', x + v, y, z, 0.96, 0.2, l, dim(c, 1 - i % 2 * 0.06), MAT.concrete, 0, 0, -a); }
    for (const q of [-1, 1]) for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * TAU, v = Math.sin(a) * (r + 0.1), y = 1.15 + Math.cos(a) * (r + 0.1); if (y > -0.2) along ? show('box', x + q * l / 2, y, z + v, 0.25, 0.3, 1.02, dim(c, 0.6), MAT.metal, 0, a) : show('box', x + v, y, z + q * l / 2, 1.02, 0.3, 0.25, dim(c, 0.6), MAT.metal, 0, 0, -a); }
  };
  // A round patch of ground, a shop dummy, and a lamp post
  const disc = (x, z, r, c, y = 0.03) => show('cyl', x, y - 0.04, z, r, 0.08, r, c, MAT.concrete);
  const dummy = (x, z, c = [0.85, 0.62, 0.5], y = 0) => { const W0 = [0.9, 0.86, 0.8]; show('cyl', x, y + 0.03, z, 0.28, 0.06, 0.28, IRON); for (const s of [-1, 1]) { show('cyl', x + s * 0.1, y + 0.45, z, 0.075, 0.8, 0.075, dim(c, 0.6)); show('cyl', x + s * 0.27, y + 1.08, z, 0.05, 0.6, 0.05, W0, 0, 0, 0, s * 0.18); } show('soft', x, y + 1.14, z, 0.42, 0.62, 0.24, c); show('sphere', x, y + 1.62, z, 0.12, 0.16, 0.13, W0); solid({ x, z, r: 0.26, h: y + 1.75, lo: y || -3 }); };
  // Bits of cover dotted about wherever there's room, the same on both sides. make: things that take (x, z), used in turn
  const litter = (from, to, n, room, make) => {
    const q = rngOf(W.key + '|litter' + from), clear = (x, z) => around(x, z).every(s => hypot(Math.max(0, Math.abs(s.x - x) - (s.hx || s.r)), Math.max(0, Math.abs(s.z - z) - (s.hz || s.r))) > room) && W.spawns.every(s => hypot(s.x - x, s.z - z) > 3.2) && [...W.mp.flags, ...W.mp.sites].every(f => hypot(f[0] - x, f[1] - z) > 3.5);
    for (let i = 0, t = 0; i < n && t < n * 60; t++) { const a = q(0, TAU), r = Math.sqrt(q(from * from, to * to)), x = Math.cos(a) * r, z = Math.sin(a) * r; if (!clear(x, z) || !clear(-x, -z)) continue; make[i % make.length](x, z, 1); make[i % make.length](-x, -z, -1); i++; }
  };
  return { ...k, glide, bowl, tube, disc, dummy, litter, on, rod, wagon, rails, rack, dim, show, hard, box, floor, wall, room, DOOR, WIDE, WINDOW, stairs, deck, container, barrel, bags, tank, pipe, curve, tree, stall, skyscraper, rock, sofa, lampAt: lamp, glass, ring, WOOD, IRON, DARK, WHITE, RUBBER };
}

/* The same parts for the other team's half: everything lands on the far side of the middle, turned round, so a half only has to be laid out once */
function mirrored(k) {
  const flip = f => (x0, z0, x1, z1, ...more) => f(-x1, -z1, -x0, -z0, ...more), spot = f => (x, z, ...more) => f(-x, -z, ...more), half = f => (x, z, dir, ...more) => f(-x, -z, (dir + 2) % 4, ...more), angled = f => (x, z, yaw, ...more) => f(-x, -z, yaw + Math.PI, ...more), back = (gaps = [], l) => gaps.map(([m, ...g]) => [l - m, ...g]).reverse(), K = { ...k };
  for (const n of ['box', 'hard', 'floor', 'pipe', 'glide', 'fence']) K[n] = flip(k[n]); for (const n of ['container', 'barrel', 'bags', 'tank', 'tree', 'stall', 'rock', 'sofa', 'skyscraper', 'wagon', 'crates', 'table', 'hedge', 'lamp', 'postbox', 'shed', 'bowl', 'tube', 'disc', 'dummy']) K[n] = spot(k[n]);
  for (const n of ['stairs', 'curve']) K[n] = half(k[n]); for (const n of ['bus', 'lorry', 'wreck']) K[n] = angled(k[n]); K.lampAt = (x, y, z) => k.lampAt(-x, y, -z);
  K.show = (mesh, x, y, z, w, h, d, c, e = 0, yaw = 0, pitch = 0, roll = 0) => k.show(mesh, -x, y, -z, w, h, d, c, e, yaw + Math.PI, pitch, roll);
  K.wall = (x0, z0, x1, z1, h, c, e, gaps, o) => k.wall(-x1, -z1, -x0, -z0, h, c, e, back(gaps, Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0))), o);
  K.room = (x0, z0, x1, z1, h, c, e, g = {}, o) => k.room(-x1, -z1, -x0, -z0, h, c, e, { n: back(g.s, x1 - x0), s: back(g.n, x1 - x0), w: back(g.e, z1 - z0), e: back(g.w, z1 - z0) }, o);
  K.deck = (x0, z0, x1, z1, y, c, e, rails = '', legs) => k.deck(-x1, -z1, -x0, -z0, y, c, e, [...rails].map(r => ({ n: 's', s: 'n', e: 'w', w: 'e' })[r]).join(''), legs);
  return K;
}
// And the same parts again, a little way over
function moved(k, dx, dz) {
  const K = { ...k }; for (const n of ['box', 'hard', 'floor', 'pipe', 'glide', 'fence', 'wall', 'room', 'deck']) K[n] = (x0, z0, x1, z1, ...more) => k[n](x0 + dx, z0 + dz, x1 + dx, z1 + dz, ...more);
  for (const n of ['container', 'barrel', 'bags', 'tank', 'tree', 'sofa', 'crates', 'hedge', 'stairs', 'bus', 'lorry', 'wreck']) K[n] = (x, z, ...more) => k[n](x + dx, z + dz, ...more); K.show = (mesh, x, y, z, ...more) => k.show(mesh, x + dx, y, z + dz, ...more); return K;
}
const halves = (k, make) => { make(k, 1); make(mirrored(k), -1); };
