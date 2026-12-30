/* The multiplayer maps, laid out by hand. Their names, sizes and moods are in data/arenas.js */
'use strict';

// Roads have to be known before anything else on the map. P: points two metres apart
const straight = (x0, z0, x1, z1) => { const n = Math.round(hypot(x1 - x0, z1 - z0) / 2); return { loop: false, P: Array.from({ length: n + 1 }, (_, i) => [lerp(x0, x1, i / n), lerp(z0, z1, i / n)]) }; };
const LAYOUT = {
  culdesac: {
    roads: () => [straight(0, -76, 0, 76)],
    // The two houses you can go in, facing each other over the road
    pads: [{ x: -21, z: 3, a: 8.4, b: 7.4, turn: 1, storeys: 2, look: 0.2 }, { x: 21, z: -3, a: 8.4, b: 7.4, turn: 3, storeys: 2, look: 0.75 }],
    spawns: [[-38, -22], [-38, -4], [-38, 11], [-38, 25], [-24, -25], [-24, 26], [38, 22], [38, 4], [38, -11], [38, -25], [24, 25], [24, -26], [-10, 27], [10, -27]],
    build(k, add, { tall, house }) {
      const FENCE = [0.86, 0.85, 0.8], [w, d] = W.mp.edge;
      // The edge of the map: a tall garden fence, with the neighbours' houses looking over it
      for (const s of [-1, 1]) {
        k.fence(-w, s * (d + 0.6), w, s * (d + 0.6), 3, [0.5, 0.36, 0.25]); k.fence(s * (w + 0.6), -d, s * (w + 0.6), d, 3, [0.5, 0.36, 0.25]);
        for (const x of [-30, -15, 15, 30]) house(x + s * 2, s * (d + 11), s > 0 ? 2 : 0); for (const z of [-20, 0, 20]) house(s * (w + 11), z, s > 0 ? 3 : 1);
        k.barrier(-5.6, s * (d - 0.4), 5.6, s * (d - 0.4));
      }
      for (const s of [-1, 1]) {                         // each half is the other one turned round
        const at = (x, z) => [x * s, z * s];
        k.garage(...at(-20, -14), s > 0 ? 1 : 3, s > 0 ? [0.78, 0.76, 0.7] : [0.55, 0.65, 0.7]);
        k.fence(...at(-10.5, 16), ...at(-10.5, 26), 1.05, FENCE, true); k.fence(...at(-10.5, -26), ...at(-10.5, -19.5), 1.05, FENCE, true);
        k.fence(...at(-31, -8.5), ...at(-41, -8.5), 1.3, FENCE); k.fence(...at(-31, 15), ...at(-36, 15), 1.3, FENCE);
        k.shed(...at(-35, 21)); k.crates(...at(-33.5, -1), 2); k.crates(...at(-13, 21), 1); k.crates(...at(-28.5, -24), 2); k.table(...at(-35, 5)); k.hedge(...at(-11.5, -3.5), 0.55, 1.6); k.hedge(...at(-16, 13.5), 2.6, 0.5); k.hedge(...at(-25, 18.5), 1.8, 0.5);
        for (const [x, z] of [[-37, -15], [-29, 24], [-14, -24.5]]) { const [X, Z] = at(x, z), n0 = scenery.length, o = tall.oaks(X, Z, 0.95); solid({ x: X, z: Z, r: o.r, h: terrain(X, Z) + o.h, tall: true }); }
        k.lamp(...at(-7, 14)); k.lamp(...at(-7, -17)); k.postbox(...at(-7.2, 5));
      }
      k.bus(1.2, -7.5, 0.12); k.lorry(-1.4, 9.5, -0.1); k.wreck(3.2, 21, 0.5, [0.75, 0.2, 0.16]); k.wreck(-3.2, -20.5, -0.35, [0.2, 0.42, 0.62]); k.crates(-4.4, -1.5, 1); k.crates(4.6, 2.2, 1);
    }
  }
};
// The same with bends in it: a smooth line through all of these, joined up at the ends if it's a loop
const winding = (loop, ...V) => {
  const m = V.length, at = i => loop ? V[(i + m) % m] : V[clamp(i, 0, m - 1)], P = [];
  for (let i = 0; i < (loop ? m : m - 1); i++) { const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), k = Math.max(2, Math.round(hypot(c[0] - b[0], c[1] - b[1]) / 2)); for (let j = 0; j < k; j++) { const t = j / k; P.push([0, 1].map(e => 0.5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t * t + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t * t * t))); } }
  if (!loop) P.push([...V[m - 1]]); return { loop, P };
};
const arenaRoads = id => LAYOUT[id].roads?.() || [];

// Clears away everything the search came up with, and puts this map's own things in
function layArena(w, plan) {
  const L = LAYOUT[plan.id];
  Object.assign(w, { mp: plan, query: plan.name, hills: [], ramps: [], igloos: [], zones: [], sites: [], towns: [], ranges: [], cars: [], loot: [], cells: new Map(), flakes: 0, layout: 'scatter', sign: 1e6, clear: () => true });
  w.pads = L.pads.map(p => ({ ...p, ex: p.turn % 2 ? p.b : p.a, ez: p.turn % 2 ? p.a : p.b, y: null })); w.wave[0] = plan.flat ? 0 : 0.1; w.haze *= 0.75; if (plan.flat) w.wet = -1e6; if (plan.flat && !plan.plain) w.rim = [plan.sea || plan.biome === 'city' ? 0 : w.rim[0] * 0.6, ...w.rim.slice(1)];
  for (const p of w.pads) for (let i = Math.floor((p.x - 18) / 32); i <= Math.floor((p.x + 18) / 32); i++) for (let j = Math.floor((p.z - 18) / 32); j <= Math.floor((p.z + 18) / 32); j++) {
    const id = i * 4096 + j; if (!w.cells.has(id)) w.cells.set(id, { hills: [], ramps: [], pads: [], sites: [] }); w.cells.get(id).pads.push(p);
  }
  if (plan.big) return layBig(w, plan, L);
  w.spawns = L.spawns.map(([x, z, y = L.up]) => ({ x, z, y, yaw: Math.atan2(x, z) })); w.start = { ...w.spawns[0] };
  return w;
}
/* The large ones have hills and landmarks too, given as [x, z, height, radius] and { kind, x, z, turn }. A plot is level ground to
   build on, a and b being half its size. Then the chests, two to a building or so, and where cars are parked, [x, z, yaw] */
function layBig(w, plan, L) {
  const q = rngOf(w.key + '|big'), note = (o, r, list) => { for (let i = Math.floor((o.x - r) / 32); i <= Math.floor((o.x + r) / 32); i++) for (let j = Math.floor((o.z - r) / 32); j <= Math.floor((o.z + r) / 32); j++) { const id = i * 4096 + j; if (!w.cells.has(id)) w.cells.set(id, { hills: [], ramps: [], pads: [], sites: [] }); w.cells.get(id)[list].push(o); } };
  w.wave[0] = plan.flat ? 0 : plan.wave; w.wet = -1e6; w.hills = (L.hills || []).map(([x, z, h, r]) => ({ x, z, h, r })); for (const h of w.hills) note(h, h.r, 'hills');
  w.sites = (L.sites || []).map(o => { const K = SITES[o.kind], s = { a: K.a || 0, b: K.b || 0, r: K.r, turn: 0, ease: 6, seed: q(0, TAU), y: null, ...o }; if (s.R) { s.flat = s.R * 1.16 + 2; s.r = s.flat + 3; s.ease = 9; s.frozen = w.biome === 'arctic'; s.deep ||= 1; } s.r ||= hypot(s.a, s.b); s.ex = s.turn % 2 ? s.b : s.a; s.ez = s.turn % 2 ? s.a : s.b; return s; });
  for (const s of w.sites) { note(s, (s.R ? s.r : hypot(s.a, s.b)) + s.ease + 2, 'sites'); if (s.kind !== 'plot') w.loot.push(...siteLoot(s, q)); }
  for (const p of w.pads) for (let k = 1; k <= p.storeys; k++) { const [x, z] = quarter(p.turn, q(0.5, p.a - 1.8), q(-p.b + 1.9, p.b - 1.9)); w.loot.push({ x: p.x + x, z: p.z + z, pad: p, level: k, golden: k === p.storeys }); }
  for (const [x, z, golden] of L.loot || []) w.loot.push({ x, z, golden: !!golden }); w.garage = L.cars.map(([x, z, yaw]) => ({ x, z, yaw })); w.racks = [];
  w.spawns = [...plan.bases, ...plan.flags].map(([x, z]) => ({ x, z, yaw: Math.atan2(x, z) })); w.start = { ...w.spawns[0] };
  // Anything put down at random keeps off all of this
  const keep = [...w.spawns.map((s, i) => [s.x, s.z, i < 2 ? 16 : 8]), ...w.garage.map(c => [c.x, c.z, 4.5]), ...w.sites.map(s => [s.x, s.z, s.a ? hypot(s.a, s.b) + 1 : s.r]), ...w.pads.map(p => [p.x, p.z, hypot(p.a, p.b) + 3]), ...(L.keep || [])];
  w.clear = (x, z, r) => w.roads.gap(x, z) > r + ROAD + 0.8 && keep.every(([a, b, R]) => hypot(a - x, b - z) > R + r); return w;
}
function buildArena(id, add, tools) {
  const L = LAYOUT[id], [w, d] = ARENAS[id].edge; L.size = { w, d }; L.build(morePieces(add, arenaKit(add), tools.tall), add, tools);
  if (!W.mp.big) return;
  // Guns for sale: either side of the way into each building, and wherever the map has put a rack
  for (const p of W.pads) for (const s of [1, -1]) { const [ax, az] = quarter(p.turn, 0, 1), [x, z] = quarter(p.turn, (p.a + 1.7) / 2, s * (p.b - 0.34)); W.racks.push({ x: p.x + x, y: p.y, z: p.z + z, yaw: Math.atan2(ax, az) + (s > 0 ? Math.PI : 0) }); }
  W.racks.forEach((o, i) => { o.id = FIND.walls[i % FIND.walls.length]; });
}

/* Things to put on a map. Each one is drawn, and can be bumped into. Angles are only for looks: what you bump into is always square on */
function arenaKit(add) {
  const WOOD = [0.52, 0.38, 0.25], IRON = [0.22, 0.23, 0.26], WHITE = [0.92, 0.92, 0.88], RUBBER = [0.05, 0.05, 0.06];
  const block = (x, y, z, hx, hz, h, c, e = 0, hard = true, more = {}) => { add('box', trs(x, y + h / 2, z, 0, 0, 0, hx * 2, h, hz * 2), ...c, e); if (hard) solid({ box: true, x, z, hx, hz, h: y + h, lo: y - (y - terrain(x, z) > 0.4 ? 0 : 3), ...more }); };
  // Three circles, or one box, near enough to the outline of something long that's been left at an angle
  const long = (x, z, yaw, hx, hz, h) => { const y = terrain(x, z), n = Math.ceil(hz / hx); for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * (hz * 2 / n); solid({ box: true, x: x + Math.sin(yaw) * o, z: z + Math.cos(yaw) * o, hx, hz: hz / n + 0.05, h: y + h }); } };
  const wheels = (M, hx, rows, r) => { for (const z of rows) for (const s of [-1, 1]) { add('cyl', mul(M, trs(s * (hx - 0.12), r, z, 0, 0, Math.PI / 2, r, 0.34, r)), ...RUBBER); add('cyl', mul(M, trs(s * (hx + 0.03), r, z, 0, 0, Math.PI / 2, r * 0.55, 0.1, r * 0.55)), 0.6, 0.62, 0.66); } };
  const part = (M, e = 0) => (x, y, z, w, h, d, c, glow = e, mesh = 'soft') => add(mesh, mul(M, trs(x, y, z, 0, 0, 0, w, h, d)), ...c, glow);
  return {
    fence(x0, z0, x1, z1, h, c, picket) {
      const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0), l = alongX ? Math.abs(x1 - x0) : Math.abs(z1 - z0), x = (x0 + x1) / 2, z = (z0 + z1) / 2, n = Math.round(l / 2.4);
      for (let i = 0; i <= n; i++) { const t = -l / 2 + l * i / n, X = x + (alongX ? t : 0), Z = z + (alongX ? 0 : t), y = terrain(X, Z); add('soft', trs(X, y + h / 2, Z, 0, 0, 0, 0.13, h + 0.12, 0.13), ...c.map(v => v * 0.85), -5); }
      for (let i = 0, m = Math.round(l / (picket ? 0.3 : 0.42)); i < m; i++) { const t = -l / 2 + l * (i + 0.5) / m, X = x + (alongX ? t : 0), Z = z + (alongX ? 0 : t), y = terrain(X, Z), k = 0.92 + (i * 7 % 5) * 0.035, wide = picket ? 0.16 : 0.4; add('box', trs(X, y + h / 2, Z, 0, 0, 0, alongX ? wide : 0.05, h - (i * 3 % 4) * 0.02, alongX ? 0.05 : wide), ...c.map(v => v * k), -5); }
      for (const q of [0.25, 0.8]) add('box', trs(x, terrain(x, z) + h * q, z, 0, 0, 0, alongX ? l : 0.1, 0.1, alongX ? 0.1 : l), ...c.map(v => v * 0.8), -5);
      solid({ box: true, x, z, hx: alongX ? l / 2 : 0.12, hz: alongX ? 0.12 : l / 2, h: terrain(x, z) + h, ...(h > 2.5 ? { tall: true } : {}) });
    },
    barrier(x0, z, x1) {                                 // striped roadworks boards across the road
      const n = Math.round((x1 - x0) / 2.2), w = (x1 - x0) / n; for (let i = 0; i < n; i++) { const x = x0 + (i + 0.5) * w, y = terrain(x, z); for (const q of [0.45, 0.95]) for (let j = 0; j < 6; j++) add('box', trs(x + (j - 2.5) * w / 6, y + q, z, 0, 0, 0, w / 6, 0.26, 0.08), ...(j % 2 ? WHITE : [0.85, 0.15, 0.1])); for (const s of [-1, 1]) add('box', trs(x + s * w * 0.42, y + 0.55, z, 0, 0, 0, 0.08, 1.1, 0.4), ...IRON); add('sphere', trs(x, y + 1.22, z, 0, 0, 0, 0.12), 1, 0.6, 0.15, 0.9); }
      solid({ box: true, x: (x0 + x1) / 2, z, hx: (x1 - x0) / 2, hz: 0.25, h: terrain(0, z) + 1.15 });
    },
    // Open at the front (+z, before turning), with a flat roof you can get up on
    garage(x, z, turn, c) {
      const y = terrain(x, z), hw = 3.6, hd = 4, h = 2.9, t = 0.25, dark = c.map(v => v * 0.6), put = (u, v, y0, a, b, H, col, e, hard = true) => { const [X, Z] = quarter(turn, u, v); block(x + X, y + y0, z + Z, turn % 2 ? b : a, turn % 2 ? a : b, H, col, e, hard); };
      put(-hw + t / 2, 0, 0, t / 2, hd, h, c, -11); put(hw - t / 2, 0, 0, t / 2, hd, h, c, -11); put(-1.9, -hd + t / 2, 0, 1.5, t / 2, h, c, -11); put(2.3, -hd + t / 2, 0, 1.1, t / 2, h, c, -11); put(0.4, -hd + t / 2, 2.2, 0.85, t / 2, h - 2.2, c, -11);      // with a back door
      put(0, 0, h, hw + 0.25, hd + 0.25, 0.22, dark); put(0, hd - 0.1, 2.45, hw, 0.12, 0.45, WHITE, 0); put(-hw + 0.9, -1.2, 0, 0.45, 1.5, 0.95, WOOD, -5); put(0, 0, -0.16, hw, hd, 0.2, [0.5, 0.5, 0.5], -15, false);
      for (let i = 0; i < 4; i++) put(-hw + 0.9, -2.3 + i * 0.7, 0.95, 0.14, 0.14, 0.2 + i % 2 * 0.12, hsl(i * 0.27, 0.5, 0.45), 0, false);
    },
    shed(x, z) { const y = terrain(x, z), c = [0.42, 0.52, 0.4]; block(x, y, z, 1.7, 1.5, 2.3, c, -11); for (const s of [-1, 1]) add('box', trs(x + s * 0.95, y + 2.62, z, 0, 0, s * -0.34, 2.15, 0.1, 3.4), 0.3, 0.24, 0.2, -5); add('box', trs(x, y + 1, z + 1.52, 0, 0, 0, 0.9, 1.9, 0.06), ...c.map(v => v * 0.6), -5); add('sphere', trs(x + 0.32, y + 1, z + 1.58, 0, 0, 0, 0.05), 0.8, 0.7, 0.3); },
    crates(x, z, n) { const y = terrain(x, z), one = (X, Y, Z, s) => { block(X, Y, Z, s, s, s * 2, WOOD, -5); for (const a of [-1, 1]) for (const q of [0.06, s * 2 - 0.06]) { add('box', trs(X, Y + q, Z + a * s, 0, 0, 0, s * 2 + 0.06, 0.13, 0.06), 0.4, 0.28, 0.18, -5); add('box', trs(X + a * s, Y + q, Z, 0, 0, 0, 0.06, 0.13, s * 2 + 0.06), 0.4, 0.28, 0.18, -5); } }; one(x, y, z, 0.62); if (n > 1) { one(x + 1.35, y, z + 0.2, 0.55); one(x + 0.5, y + 1.24, z + 0.05, 0.45); } },
    table(x, z) { const y = terrain(x, z); block(x, y + 0.7, z, 1, 0.55, 0.1, WOOD, -5, false); for (const s of [-1, 1]) { block(x, y + 0.42, z + s * 0.95, 1, 0.17, 0.08, WOOD, -5, false); add('box', trs(x + s * 0.75, y + 0.36, z, 0, 0, 0, 0.1, 0.72, 1.9), 0.4, 0.28, 0.18, -5); } solid({ box: true, x, z, hx: 1, hz: 0.6, h: y + 0.8 }); },
    hedge(x, z, hx, hz) { const y = terrain(x, z), n = Math.round(Math.max(hx, hz) * 4); block(x, y, z, hx * 0.85, hz * 0.85, 1.1, W.leaf.map(v => v * 0.6), -13, false); for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const t = (i + 0.5) / n * 2 - 1, a = hx > hz; add('leafy', trs(x + (a ? t * hx : s * hx * 0.5), y + 0.62 + (i % 3) * 0.06, z + (a ? s * hz * 0.5 : t * hz), i, 0, 0, 0.42, 0.66, 0.42), ...W.leaf.map(v => v * (0.9 + i % 4 * 0.08)), -13); } solid({ box: true, x, z, hx, hz, h: y + 1.2 }); },
    lamp(x, z) { const y = terrain(x, z), s = x > 0 ? -1 : 1; add('cyl', trs(x, y + 2.4, z, 0, 0, 0, 0.07, 4.8, 0.07), ...IRON); add('cyl', between([x, y + 4.7, z], [x + s * 1.3, y + 5, z], 0.045), ...IRON); add('soft', trs(x + s * 1.4, y + 4.95, z, 0, 0, 0, 0.6, 0.14, 0.28), ...IRON); add('soft', trs(x + s * 1.4, y + 4.87, z, 0, 0, 0, 0.46, 0.05, 0.2), 1, 0.85, 0.55, 1); solid({ x, z, r: 0.12, h: y + 4.8, tall: true }); },
    postbox(x, z) { const y = terrain(x, z); add('cyl', trs(x, y + 0.7, z, 0, 0, 0, 0.27, 1.4, 0.27), 0.78, 0.08, 0.07); add('sphere', trs(x, y + 1.4, z, 0, 0, 0, 0.3, 0.13, 0.3), 0.78, 0.08, 0.07); add('box', trs(x + (x > 0 ? -0.25 : 0.25), y + 1.12, z, 0, 0, 0, 0.06, 0.05, 0.28), ...RUBBER); solid({ x, z, r: 0.3, h: y + 1.5 }); },
    bus(x, z, yaw) {
      const y = terrain(x, z), M = trs(x, y, z, yaw), p = part(M), C = [0.92, 0.66, 0.1]; long(x, z, yaw, 1.3, 5, 3.05);
      p(0, 1.6, 0, 2.5, 2.4, 10, C, 0); p(0, 2.86, 0, 2.3, 0.24, 9.6, WHITE); p(0, 0.55, 0, 2.54, 0.12, 10.04, IRON); p(0, 1.42, 0, 2.54, 0.1, 10.04, IRON); wheels(M, 1.2, [-3.2, 3.2], 0.5);
      for (const s of [-1, 1]) { for (let i = 0; i < 7; i++) p(s * 1.25, 2.1, -3.9 + i * 1.3, 0.05, 0.85, 1.08, [0.07, 0.09, 0.12], -2); p(0, 2.1, s * 5, 2.1, 0.95, 0.05, [0.07, 0.09, 0.12], -2); for (const q of [-1, 1]) { p(q * 0.95, 0.95, s * 5.01, 0.3, 0.3, 0.06, s > 0 ? [1, 0.95, 0.8] : [0.8, 0.08, 0.06], 0.4); } p(0, 0.6, s * 5.06, 2.4, 0.22, 0.14, IRON); }
    },
    lorry(x, z, yaw) {
      const y = terrain(x, z), M = trs(x, y, z, yaw), p = part(M), C = [0.3, 0.42, 0.55]; long(x, z, yaw, 1.3, 4.4, 3.2);
      p(0, 1.95, 1, 2.5, 2.5, 6.6, WHITE); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) p(s * 1.26, 1.95, -1.9 + i * 0.72, 0.04, 2.4, 0.07, [0.7, 0.72, 0.72]); p(0, 0.66, 0, 2.2, 0.16, 8.6, IRON);
      p(0, 1.55, -3.45, 2.3, 1.7, 1.9, C, 0); p(0, 2, -4.38, 2, 0.7, 0.08, [0.07, 0.09, 0.12], -2); for (const s of [-1, 1]) { p(s * 1.16, 2, -3.5, 0.05, 0.6, 1, [0.07, 0.09, 0.12], -2); p(s * 0.85, 1, -4.42, 0.3, 0.22, 0.06, [1, 0.95, 0.8], 0.4); p(s * 0.62, 1.9, 4.31, 1.2, 2.3, 0.05, [0.8, 0.82, 0.82]); p(s * 0.1, 1.7, 4.36, 0.05, 0.5, 0.05, IRON); } p(0, 0.75, -4.45, 2.3, 0.26, 0.14, IRON); wheels(M, 1.2, [-3.1, 2.2, 3.4], 0.48);
    },
    wreck(x, z, yaw, c) {                                // somebody's car, going nowhere
      const y = terrain(x, z), M = trs(x, y, z, yaw), p = part(M), GLASS = [0.07, 0.09, 0.12]; long(x, z, yaw, 0.95, 2.1, 1.35);
      p(0, 0.62, 0, 1.8, 0.56, 4.2, c, -2); p(0, 1.06, 0.15, 1.5, 0.5, 2.1, GLASS, -2); p(0, 1.32, 0.15, 1.4, 0.08, 1.7, c, -2); for (const s of [-1, 1]) for (const q of [-0.85, 0.15, 1.15]) p(s * 0.74, 1.08, q, 0.07, 0.5, 0.1, c, -2);
      for (const s of [-1, 1]) { p(s * 0.65, 0.68, -2.1, 0.32, 0.18, 0.06, [1, 0.95, 0.8], 0.3); p(s * 0.65, 0.7, 2.1, 0.36, 0.14, 0.06, [0.75, 0.05, 0.04], 0.3); p(0, 0.42, s * 2.12, 1.8, 0.2, 0.14, IRON); } wheels(M, 0.9, [-1.3, 1.3], 0.33);
    }
  };
}
