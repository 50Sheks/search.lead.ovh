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
  const box = (x0, z0, x1, z1, y0, y1, c, e = 0, solidly = true) => { show('box', (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0), y1 - y0, Math.abs(z1 - z0), c, e); if (solidly) hard(x0, z0, x1, z1, y0, y1); };
  const floor = (x0, z0, x1, z1, c, e = -15, y = 0.03) => box(x0, z0, x1, z1, y - 0.08, y, c, e, false);
  // gaps: [how far along from the low end, how wide, bottom, top], in order
  const wall = (x0, z0, x1, z1, h, c, e = -10, gaps = [], { y = 0, t = 0.3, trim = dim(c, 0.55) } = {}) => {
    const along = Math.abs(x1 - x0) >= Math.abs(z1 - z0), a = along ? Math.min(x0, x1) : Math.min(z0, z1), b = along ? Math.max(x0, x1) : Math.max(z0, z1), at = along ? z0 : x0;
    const part = (u, v, lo, hi) => { if (v - u > 0.02 && hi - lo > 0.02) along ? box(u, at - t / 2, v, at + t / 2, y + lo, y + hi, c, e) : box(at - t / 2, u, at + t / 2, v, y + lo, y + hi, c, e); };
    const edge = (u, v, lo, hi) => along ? box(u, at - t / 2 - 0.05, v, at + t / 2 + 0.05, y + lo, y + hi, trim, -4, false) : box(at - t / 2 - 0.05, u, at + t / 2 + 0.05, v, y + lo, y + hi, trim, -4, false);
    let from = a;
    for (const [m, w, lo, hi] of gaps) {
      const u = a + m - w / 2, v = a + m + w / 2; part(from, u, 0, h); part(u, v, 0, lo); part(u, v, hi, h); from = v;
      edge(u - 0.1, u, lo, Math.min(hi + 0.1, h)); edge(v, v + 0.1, lo, Math.min(hi + 0.1, h)); if (hi < h) edge(u, v, hi, Math.min(hi + 0.1, h)); if (lo > 0) edge(u - 0.1, v + 0.1, lo - 0.06, lo + 0.02);
    }
    part(from, b, 0, h);
  };
  // Four walls and a flat roof you can stand on. gaps: n (low z), s (high z), w (low x), e (high x)
  const room = (x0, z0, x1, z1, h, c, e = -10, gaps = {}, { y = 0, roof = dim(c, 0.6), t = 0.3, ground = null, lip = 0 } = {}) => {
    wall(x0, z0, x1, z0, h, c, e, gaps.n, { y, t }); wall(x0, z1, x1, z1, h, c, e, gaps.s, { y, t }); wall(x0, z0 + t / 2, x0, z1 - t / 2, h, c, e, gaps.w, { y, t }); wall(x1, z0 + t / 2, x1, z1 - t / 2, h, c, e, gaps.e, { y, t });
    if (roof) { box(x0 - 0.25, z0 - 0.25, x1 + 0.25, z1 + 0.25, y + h, y + h + 0.25, roof, -15); if (lip) { for (const [a, b, m, n] of [[x0, z0, x1, z0], [x0, z1, x1, z1], [x0, z0, x0, z1], [x1, z0, x1, z1]]) wall(a, b, m, n, lip, c, e, [], { y: y + h + 0.25, t: 0.2 }); } }
    if (ground) floor(x0, z0, x1, z1, ground[0], ground[1], y + 0.03);
  };
  const DOOR = at => [at, 1.6, 0, 2.3], WIDE = (at, w = 3) => [at, w, 0, 2.5], WINDOW = (at, w = 1.8) => [at, w, 1, 2.1];
  // x, z: the middle of the bottom edge. dir: which way is up: 0 +z, 1 +x, 2 -z, 3 -x
  const RISE = 0.28, TREAD = 0.55, stairs = (x, z, dir, w, n, { y = 0, c = [0.55, 0.55, 0.53], e = -15, open = false } = {}) => {
    const [dx, dz] = [[0, 1], [1, 0], [0, -1], [-1, 0]][dir];
    for (let i = 0; i < n; i++) { const u = i * TREAD, v = u + TREAD, a = dz ? [x - w / 2, z + dz * u, x + w / 2, z + dz * v] : [x + dx * u, z - w / 2, x + dx * v, z + w / 2], top = y + (i + 1) * RISE; box(...a, open ? Math.max(y, top - 0.3) : y, top, dim(c, i % 2 ? 0.92 : 1), e); }
    if (open) for (const s of [-1, 1]) { const l = n * TREAD, h = n * RISE; add('box', mul(trs(x + dx * l / 2, y + h / 2 - 0.06, z + dz * l / 2, Math.atan2(dx, dz)), trs(s * (w / 2 + 0.03), 0, 0, 0, -Math.atan2(h, l), 0, 0.09, 0.34, hypot(l, h) + 0.1)), ...dim(c, 0.7), -4); }       // what holds the steps up
    return { x: x + dx * n * TREAD, z: z + dz * n * TREAD, y: y + n * RISE };
  };
  // A platform. rails: any of 'nsew', as solid boards you can crouch behind. Leave out the side with the way up
  const deck = (x0, z0, x1, z1, y, c = WOOD, e = -11, rails = '', legs = true) => {
    box(x0, z0, x1, z1, y - 0.2, y, c, e); if (legs) for (const x of [x0 + 0.12, x1 - 0.12]) for (const z of [z0 + 0.12, z1 - 0.12]) { show('box', x, (y - 0.2) / 2, z, 0.16, y - 0.2, 0.16, IRON, -4); solid({ x, z, r: 0.1, h: y - 0.2, tall: true }); }
    for (const [s, a] of [['n', [x0, z0, x1, z0 + 0.1]], ['s', [x0, z1 - 0.1, x1, z1]], ['w', [x0, z0, x0 + 0.1, z1]], ['e', [x1 - 0.1, z0, x1, z1]]]) if (rails.includes(s)) box(...a, y, y + 0.95, dim(c, 0.8), e);
  };
  // A shipping container. along: lies along x. open: you can walk through it. Its roof is 2.6 up
  const container = (x, z, along, c, { y = 0, open = false, half = 3.05 } = {}) => {
    const a = along ? half : 1.22, b = along ? 1.22 : half, D = dim(c, 0.6), t = 0.1;
    if (open) { box(x - a, z - b, x + a, z + b, y + 2.45, y + 2.6, c, -12); for (const s of [-1, 1]) along ? box(x - a, z + s * (b - t / 2) - t / 2, x + a, z + s * (b - t / 2) + t / 2, y, y + 2.45, c, -12) : box(x + s * (a - t / 2) - t / 2, z - b, x + s * (a - t / 2) + t / 2, z + b, y, y + 2.45, c, -12); floor(x - a, z - b, x + a, z + b, [0.36, 0.27, 0.19], -11, y + 0.05); }
    else { box(x - a, z - b, x + a, z + b, y, y + 2.6, c, -12); for (const q of [-0.55, 0.55]) for (const r of [-0.12, 0.12]) along ? show('cylFar', x + a + 0.05, y + 1.3, z + (q + r) * b, 0.03, 2.3, 0.03, [0.7, 0.72, 0.75], -4) : show('cylFar', x + (q + r) * a, y + 1.3, z + b + 0.05, 0.03, 2.3, 0.03, [0.7, 0.72, 0.75], -4); }
    for (const Y of [y + 0.08, y + 2.52]) for (const s of [-1, 1]) { show('soft', x, Y, z + s * b, a * 2 + 0.08, 0.16, 0.1, D, -4); show('soft', x + s * a, Y, z, 0.1, 0.16, b * 2 + 0.08, D, -4); if (Y < y + 1) for (const q of [-1, 1]) show('soft', x + s * a, y + 1.3, z + q * b, 0.14, 2.6, 0.14, D, -4); }
  };
  const rod = (a, b, r, c, e = -4) => add('cyl', between(a, b, r), ...c, e);
  const barrel = (x, z, c = [0.7, 0.25, 0.12], y = 0) => { show('cyl', x, y + 0.5, z, 0.32, 1, 0.32, c, -4); for (const h of [0.04, 0.34, 0.67, 0.98]) show('cyl', x, y + h, z, 0.34, 0.05, 0.34, dim(c, 0.65), -4); solid({ x, z, r: 0.34, h: y + 1.02, lo: y ? y : -3 }); };
  const bags = (x, z, along, n = 5, rows = 4) => { for (let j = 0; j < rows; j++) for (let i = 0; i < n - (j & 1); i++) { const u = (i - (n - 1 - (j & 1)) / 2) * 0.62; show('sphere', x + (along ? u : 0), 0.13 + j * 0.24, z + (along ? 0 : u), 0.36, 0.16, 0.25, dim([0.62, 0.53, 0.37], 0.9 + (i * 3 + j) % 4 * 0.05), -7, along ? 0 : Math.PI / 2); } const h = n * 0.31; along ? hard(x - h, z - 0.28, x + h, z + 0.28, 0, rows * 0.24 + 0.06) : hard(x - 0.28, z - h, x + 0.28, z + h, 0, rows * 0.24 + 0.06); };
  const tank = (x, z, r, h, c, y = 0, lid = true) => { show('cyl', x, y + h / 2, z, r, h, r, c, -12); if (lid) show('sphere', x, y + h, z, r, r * 0.22, r, dim(c, 0.9), -4); for (const q of [0.08, 0.5, 0.94]) show('cyl', x, y + h * q, z, r + 0.05, 0.12, r + 0.05, dim(c, 0.6), -4); solid({ x, z, r, h: y + h + 0.1, lo: y ? y : -3 }); };
  const pipe = (x0, z0, x1, z1, y, r, c = [0.55, 0.3, 0.18]) => { add('cyl', between([x0, y, z0], [x1, y, z1], r), ...c, -4); const n = Math.max(1, Math.round(hypot(x1 - x0, z1 - z0) / 2)); for (let i = 0; i <= n; i++) { const t = i / n; add('cyl', between([lerp(x0, x1, Math.max(0, t - 0.02)), y, lerp(z0, z1, Math.max(0, t - 0.02))], [lerp(x0, x1, Math.min(1, t + 0.02)), y, lerp(z0, z1, Math.min(1, t + 0.02))], r * 1.18), ...dim(c, 0.7), -4); } const a = Math.abs(x1 - x0) > Math.abs(z1 - z0); hard(Math.min(x0, x1) - (a ? 0 : r), Math.min(z0, z1) - (a ? r : 0), Math.max(x0, x1) + (a ? 0 : r), Math.max(z0, z1) + (a ? r : 0), y - r, y + r * 0.9); };
  // A curved ramp, for skating. dir: which way it climbs. w: how wide. You climb it as shallow steps, though it looks smooth
  const curve = (x, z, dir, w, R = 2.4, c = [0.74, 0.72, 0.68], top = 1.2) => {
    const [dx, dz] = [[0, 1], [1, 0], [0, -1], [-1, 0]][dir], n = 9, H = t => R - Math.sqrt(Math.max(0, R * R - (t * R * 0.985) ** 2)), at = (u, v) => dz ? [x - w / 2, z + dz * u, x + w / 2, z + dz * v] : [x + dx * u, z - w / 2, x + dx * v, z + w / 2];
    for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, h0 = H(a), h1 = H(b), u = a * R, v = b * R, l = hypot(v - u, h1 - h0), m = (u + v) / 2, lean = Math.atan2(h1 - h0, v - u); hard(...at(u, v), 0, Math.max(0.04, (h0 + h1) / 2)); add('box', mul(trs(x + dx * m, (h0 + h1) / 2 - 0.05, z + dz * m, Math.atan2(dx, dz)), trs(0, 0, 0, 0, -lean, 0, w, 0.12, l + 0.04)), ...dim(c, i % 2 ? 1 : 0.985), -15); box(...at(u, v), 0, Math.max(0.03, h0 - 0.02), dim(c, 0.72), -15, false); }
    const h = H(1); box(...at(R, R + top), 0, h, dim(c, 0.9), -15); const e = at(R - 0.02, R + 0.02); add('cyl', between([e[0], h + 0.02, e[1]], [e[2], h + 0.02, dz ? e[1] : e[3]], 0.05), 0.75, 0.77, 0.8, -4); return h;
  };
  const tree = (x, z, kind = 'pines', s = 1) => { const o = tall[kind](x, z, s); fix({ x, z, r: o.r, h: terrain(x, z) + o.h, tall: true }); };
  const stall = (x, z, along, c) => {                    // a market stall under a striped awning
    const a = along ? 1.6 : 0.8, b = along ? 0.8 : 1.6; box(x - a, z - b, x + a, z + b, 0, 0.95, WOOD, -11); for (const s of [-1, 1]) for (const q of [-1, 1]) show('box', x + s * (a + 0.05), 1.3, z + q * (b + 0.05), 0.09, 2.6, 0.09, dim(WOOD, 0.7), -5);
    for (let i = 0; i < 7; i++) { const u = (i - 3) * 0.5; show('box', x + (along ? u : 0), 2.62, z + (along ? 0 : u), along ? 0.5 : 2.5, 0.07, along ? 2.5 : 0.5, i % 2 ? WHITE : c, -7, 0, along ? 0.12 : 0, along ? 0 : 0.12); }
    for (let i = 0; i < 6; i++) show('sphere', x + (along ? (i - 2.5) * 0.48 : (i % 2 - 0.5) * 0.6), 1.05, z + (along ? (i % 2 - 0.5) * 0.6 : (i - 2.5) * 0.48), 0.2, 0.13, 0.2, hsl((i * 0.17 + c[0]) % 1, 0.65, 0.5));
  };
  const skyscraper = (x, z, hx, hz, h, c = [0.3, 0.33, 0.4]) => {        // only to look at
    show('box', x, h / 2, z, hx * 2, h, hz * 2, c, -15); for (let y = 2.2; y < h - 1.5; y += 3.4) { show('box', x, y, z, hx * 2 + 0.12, 1.7, hz * 2 + 0.12, W.stars > 0.1 && (y * 7 + x | 0) % 3 ? [0.95, 0.75, 0.42] : [0.1, 0.14, 0.2], W.stars > 0.1 && (y * 7 + x | 0) % 3 ? 0.55 : -2); }
    for (let i = -2; i <= 2; i++) for (const s of [-1, 1]) { show('box', x + i * hx * 0.45, h / 2, z + s * (hz + 0.07), 0.35, h, 0.14, c, -15); show('box', x + s * (hx + 0.07), h / 2, z + i * hz * 0.45, 0.14, h, 0.35, c, -15); } show('box', x, h + 0.6, z, hx * 0.9, 1.6, hz * 0.8, dim(c, 0.7), -15); solid({ box: true, x, z, hx, hz, h, tall: true });
  };
  // A crag, built up in layers. White on top if it's somewhere cold
  const rock = (x, z, r, h, c = W.B.rock) => {
    const cold = W.biome === 'arctic', n = cold ? 5 : 4, turn = Math.sin(x * 3.1 + z) * 3;
    for (let j = 0; j < n; j++) { const f = j / n, w = r * (cold ? 1.15 - f * 0.95 : 1.05 - f * 0.28 + (j % 2) * 0.06), m = j > 2 && cold ? 3 : 6; for (let i = 0; i < m; i++) { const a = turn + i / m * TAU + j * 0.5, k = 0.86 + ((i * 7 + j * 5) % 6) * 0.05; show('rock', x + Math.cos(a) * w * 0.5, h * (f + 0.45 / n), z + Math.sin(a) * w * 0.5, w * 0.62, h / n * (cold ? 1.9 : 0.85), w * 0.58, cold && f > 0.5 ? [0.9 * k, 0.94 * k, 0.99 * k] : dim(c, k * (j % 2 ? 1.12 : 0.92)), -18, a * 1.7 + j); } }
    solid({ x, z, r: r * 0.85, h: h * 0.85 });
  };
  const sofa = (x, z, along, c) => { const a = along ? 1.1 : 0.45, b = along ? 0.45 : 1.1; box(x - a, z - b, x + a, z + b, 0, 0.45, c, -7); along ? box(x - a, z - b, x + a, z - b + 0.22, 0.45, 0.95, dim(c, 0.9), -7) : box(x - a, z - b, x - a + 0.22, z + b, 0.45, 0.95, dim(c, 0.9), -7); };
  const lamp = (x, y, z) => { show('cone', x, y + 0.14, z, 0.3, 0.2, 0.3, IRON, -4); show('sphere', x, y, z, 0.13, 0.1, 0.13, [1, 0.9, 0.7], 1); };
  // An invisible wall, for the edges of things you shouldn't fall off
  const glass = (x0, z0, x1, z1, y0 = -3) => hard(x0, z0, x1, z1, y0, 60, { tall: true });
  const ring = (w, d, h, c, e = -12) => { for (const s of [-1, 1]) { box(-w - 0.7, s * (d + 0.55) - 0.15, w + 0.7, s * (d + 0.55) + 0.15, 0, h, c, e); box(s * (w + 0.55) - 0.15, -d - 0.7, s * (w + 0.55) + 0.15, d + 0.7, 0, h, c, e); } };        // round the edge of play
  // A freight wagon, 9 m long. kind: box (open doors both sides, so you can go through), flat, tank or coal
  const wagon = (x, z, along, c, kind = 'box') => {
    const H = 4.5, W0 = 1.35, fl = 0.95, D = dim(c, 0.6), at = (u0, v0, u1, v1) => along ? [x + u0, z + v0, x + u1, z + v1] : [x + v0, z + u0, x + v1, z + u1], slab = (u0, v0, u1, v1, y0, y1, col, e = -12, s = true) => box(...at(u0, v0, u1, v1), y0, y1, col, e, s);
    slab(-H, -W0, H, W0, fl - 0.2, fl, D, -4); slab(-H + 0.2, -0.5, H - 0.2, 0.5, 0.45, fl - 0.2, IRON, -4, false); hard(...at(-H, -W0 + 0.2, H, W0 - 0.2), 0, fl - 0.2);
    for (const a of [-3.2, -2.1, 2.1, 3.2]) for (const s of [-1, 1]) { const p = at(a, s * 0.72 - 0.06, a, s * 0.72 + 0.06); add('cyl', between([p[0], 0.45, p[1]], [p[2], 0.45, p[3]], 0.42), ...IRON, -4); }
    if (kind === 'box') { slab(-H, -W0, H, W0, 3.35, 3.55, D); for (const s of [-1, 1]) { const v0 = s * W0, v1 = s * (W0 - 0.12); slab(-H, v0, -1.1, v1, fl, 3.35, c); slab(1.1, v0, H, v1, fl, 3.35, c); slab(s * H, -W0, s * (H - 0.12), W0, fl, 3.35, c); slab(-1.1, v0, 1.1, v1, 3.1, 3.35, D); slab(1.1, v0 + s * 0.06, 3.3, v0, 1.05, 3.2, D, -11, false); for (let i = 0; i < 2; i++) slab(-1, s * (W0 + 0.05 + i * 0.4), 1, s * (W0 + 0.45 + i * 0.4), 0, fl - 0.31 * (i + 1), [0.42, 0.42, 0.44], -4); } }
    else if (kind === 'tank') { const a = at(-H + 0.3, 0, H - 0.3, 0); add('cyl', between([a[0], fl + 1.15, a[1]], [a[2], fl + 1.15, a[3]], 1.15), ...c, -4); for (const q of [-0.9, 0, 0.9]) { const b = at(q * H * 0.9 - 0.1, 0, q * H * 0.9 + 0.1, 0); add('cyl', between([b[0], fl + 1.15, b[1]], [b[2], fl + 1.15, b[3]], 1.2), ...D, -4); } show('cyl', x, fl + 2.4, z, 0.4, 0.3, 0.4, D, -4); hard(...at(-H + 0.3, -1, H - 0.3, 1), fl, fl + 2.25); }
    else if (kind === 'coal') { for (const s of [-1, 1]) { slab(-H, s * W0, H, s * (W0 - 0.12), fl, 2.3, c); slab(s * H, -W0, s * (H - 0.12), W0, fl, 2.3, c); } slab(-H + 0.12, -W0 + 0.12, H - 0.12, W0 - 0.12, fl, 2, [0.07, 0.07, 0.08], -18); }
    else { for (const u of [-2.6, 0.4]) slab(u, -0.8, u + 1.9, 0.8, fl, fl + 1, WOOD, -5); }
  };
  const rails = (x0, x1, z) => { box(x0, z - 1.7, x1, z + 1.7, -0.02, 0.05, [0.36, 0.34, 0.33], -18, false); for (let x = x0 + 0.5; x < x1; x += 1.3) show('box', x, 0.09, z, 0.28, 0.1, 2.5, [0.27, 0.2, 0.15], -5); for (const s of [-0.72, 0.72]) box(x0, z + s - 0.05, x1, z + s + 0.05, 0.05, 0.22, [0.55, 0.52, 0.5], -4, false); };
  // Somewhere to buy a gun out in the open: a board under a little roof. turn: which way it faces, as quarter turns from +z
  const rack = (x, z, turn = 0) => {
    const y = lift || terrain(x, z), a = turn % 2 ? 0.1 : 1.3, b = turn % 2 ? 1.3 : 0.1, [dx, dz] = quarter(turn, 0, 1), was = lift; lift = y; box(x - a, z - b, x + a, z + b, 0, 2.3, [0.3, 0.33, 0.3], -11); show('box', x + dx * 0.3, 2.4, z + dz * 0.3, turn % 2 ? 1.1 : 2.9, 0.1, turn % 2 ? 2.9 : 1.1, [0.42, 0.2, 0.14], -12);
    for (const s of [-1, 1]) show('box', x + (turn % 2 ? 0 : s * 1.32), 1.2, z + (turn % 2 ? s * 1.32 : 0), 0.14, 2.4, 0.14, WOOD, -5); lift = was; W.racks.push({ x: x + dx * 0.12, y, z: z + dz * 0.12, yaw: Math.atan2(dx, dz) });
  };
  /* A wall for running along, straight along x or z: whatever that place would have, footed on the ground, or braced off the
     buildings if it's up between them. base: the ground or roof it stands on */
  const SKIN = { culdesac: [-10, [0.8, 0.74, 0.64], [0.52, 0.3, 0.24]], fishdock: [-12, [0.36, 0.5, 0.56], [0.2, 0.24, 0.28]], derrick: [-12, [0.52, 0.35, 0.24], [0.3, 0.2, 0.15]], departures: [-15, [0.68, 0.69, 0.7], [0.15, 0.3, 0.52]], scaffold: [-9, [0.52, 0.32, 0.26], [0.6, 0.58, 0.54]], marketday: [-10, [0.74, 0.58, 0.41], [0.58, 0.42, 0.28]], riflerange: [-11, [0.45, 0.33, 0.22], [0.3, 0.22, 0.15]], villa: [-10, [0.92, 0.88, 0.8], [0.66, 0.34, 0.22]], coldfront: [-12, [0.5, 0.6, 0.66], [0.9, 0.94, 0.98]], party: [-2, [0.93, 0.94, 0.95], [0.75, 0.6, 0.28]] };
  const glide = (x0, z0, x1, z1, y0, y1, c, glow, base = 0) => {
    const along = Math.abs(x1 - x0) > Math.abs(z1 - z0), a = along ? Math.min(x0, x1) : Math.min(z0, z1), b = along ? Math.max(x0, x1) : Math.max(z0, z1), q = along ? z0 : x0, at = (u, v, d, lo, hi, col, e, s = false) => along ? box(u, q - d, v, q + d, lo, hi, col, e, s) : box(q - d, u, q + d, v, lo, hi, col, e, s);
    const [e, own, top] = SKIN[W.mp.id] || [-15, c, dim(c, 0.6)], up = y0 - base > 2, low = up ? y0 : base, n = Math.max(2, Math.round((b - a) / 3.4));
    at(a, b, 0.16, low, y1, own, e, true); at(a - 0.08, b + 0.08, 0.27, y1 - 0.02, y1 + 0.12, top, e === -9 || e === -10 ? -18 : -4);        // and a coping
    if (!up) at(a - 0.03, b + 0.03, 0.2, low, low + 0.42, dim(own, 0.68), e === -12 ? -15 : -18);
    for (let i = 0; i <= n; i++) { const u = a + (b - a) * i / n; at(u - 0.17, u + 0.17, 0.23, low, y1, dim(own, 0.86), e === -12 || e === -11 ? -4 : e); if (up) for (const Y of [y0 + 0.3, y1 - 0.4]) at(u - 0.05, u + 0.05, 0.5, Y, Y + 0.1, IRON, -4); }
    for (let i = 0; i < n * 2; i++) { const u = a + (b - a) * (i + 0.5) / (n * 2), y = low + (y1 - low) * (0.4 + (i * 5 % 3) * 0.05); at(u - 0.34, u + 0.34, 0.168, y, y + 0.05, dim(own, 0.6), 0); }        // scuffed by everybody who's run along it
  };
  // A bowl for skating in, let into a deck of height h. hx, hz: half the flat part at the bottom. rim: how wide the deck round it is
  const bowl = (x, z, hx, hz, h, c, rim = 2) => {
    const R = h / 0.8275, X = hx + R, Z = hz + R; curve(x, z + hz, 0, hx * 2, R, c, rim); curve(x, z - hz, 2, hx * 2, R, c, rim); curve(x + hx, z, 1, hz * 2, R, c, rim); curve(x - hx, z, 3, hz * 2, R, c, rim); floor(x - hx, z - hz, x + hx, z + hz, dim(c, 0.86), -15, 0.045);
    for (const s of [-1, 1]) for (const t of [-1, 1]) {   // the corners, rounded off as well as steps can
      box(x + s * X, z + t * hz, x + s * (X + rim), z + t * (Z + rim), 0, h, dim(c, 0.9), -15); box(x + s * hx, z + t * Z, x + s * X, z + t * (Z + rim), 0, h, dim(c, 0.9), -15);
      const n = 6, l = R / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const d = Math.min(1, hypot(i + 0.5, j + 0.5) / n), y = Math.max(0.04, R - Math.sqrt(Math.max(0, R * R - (d * R * 0.985) ** 2))); box(x + s * (hx + i * l), z + t * (hz + j * l), x + s * (hx + (i + 1) * l), z + t * (hz + (j + 1) * l), 0, Math.min(h, y), dim(c, 0.97 - (i + j) % 2 * 0.02), -15); }
    }
  };
  // A concrete pipe you can run through, lying along x or z. Inside it's 2.3 high
  const tube = (x, z, along, l, c = [0.74, 0.72, 0.68]) => {
    const r = 1.75, n = 12, put = (u0, v0, u1, v1, y0, y1) => along ? hard(x + u0, z + v0, x + u1, z + v1, y0, y1) : hard(x + v0, z + u0, x + v1, z + u1, y0, y1);
    for (const s of [-1, 1]) put(-l / 2, s * 1.4, l / 2, s * 1.85, 0, 2.9); put(-l / 2, -1.85, l / 2, 1.85, 2.45, 2.95);
    for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * TAU, v = Math.sin(a) * r, y = 1.15 + Math.cos(a) * r; if (y < -0.2) continue; along ? show('box', x, y, z + v, l, 0.2, 0.96, dim(c, 1 - i % 2 * 0.06), -15, 0, a) : show('box', x + v, y, z, 0.96, 0.2, l, dim(c, 1 - i % 2 * 0.06), -15, 0, 0, -a); }
    for (const q of [-1, 1]) for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * TAU, v = Math.sin(a) * (r + 0.1), y = 1.15 + Math.cos(a) * (r + 0.1); if (y > -0.2) along ? show('box', x + q * l / 2, y, z + v, 0.25, 0.3, 1.02, dim(c, 0.6), -4, 0, a) : show('box', x + v, y, z + q * l / 2, 1.02, 0.3, 0.25, dim(c, 0.6), -4, 0, 0, -a); }
  };
  // A round patch of ground, a shop dummy, and a lamp post
  const disc = (x, z, r, c, y = 0.03) => show('cyl', x, y - 0.04, z, r, 0.08, r, c, -15);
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
