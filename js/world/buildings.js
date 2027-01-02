/* Puts the map up: scenery, buildings and props, and everything about bumping into them */
'use strict';

// Obstacles are filed by 16 m square, so nothing ever has to look at all of them
const squares = new Map(), NONE = [];
const around = (x, z) => squares.get(Math.floor(x / 16) * 4096 + Math.floor(z / 16)) || NONE;
let swell = null;                                        // while a multiplayer map's being stretched: [across, up]. See buildArena
function solid(s) {
  if (swell) { const [k, v] = swell; s.x *= k; s.z *= k; if (s.box) { s.hx *= k; s.hz *= k; } else s.r *= k; s.h *= v; if (s.lo > 0) s.lo *= v; }
  const rx = (s.box ? s.hx : s.r) + 4, rz = (s.box ? s.hz : s.r) + 4;
  solids.push(s);
  for (let i = Math.floor((s.x - rx) / 16); i <= Math.floor((s.x + rx) / 16); i++) for (let j = Math.floor((s.z - rz) / 16); j <= Math.floor((s.z + rz) / 16); j++) {
    const id = i * 4096 + j; if (!squares.has(id)) squares.set(id, []);
    squares.get(id).push(s);
  }
  return s;
}
const solids = [];           // {box, x, z, hx, hz} or {x, z, r}, with h = absolute top, and lo = absolute bottom if you can get beneath
const scenery = [];          // [mesh, matrix, r, g, b, glow], uploaded once per world
let dens = [];
// Things a car can knock flying. need: how fast you must be going (m/s). weight: how much of your speed it takes.
// go: how much of your speed it gets. up: how much it hops. drag: how quickly it slides to a stop.
const PROPS = {
  light: { need: 2.5, weight: 0.03, go: 1.05, up: 3.2, drag: 5 }, post: { need: 4, weight: 0.07, go: 0.5, up: 1.5, drag: 7 }, hydrant: { need: 4, weight: 0.08, go: 0.9, up: 4, drag: 5, jet: true },
  tree: { need: 6, weight: 0.16, go: 0.5, up: 1, drag: 8 }, bulky: { need: 5, weight: 0.2, go: 0.8, up: 1.8, drag: 7 }, rock: { need: 10, weight: 0.38, go: 0.5, up: 1, drag: 10 },
  wall: { need: 11, weight: 0.34, go: 0.6, up: 1.6, drag: 9 }, car: { need: 6, weight: 0.4, go: 0.75, up: 1.6, drag: 8 }, bus: { need: 10, weight: 0.68, go: 0.42, up: 0.6, drag: 9 }
};
const props = [], propCells = new Map(); let tumbling = [], spouts = [];
const propCell = (x, z) => Math.floor(x / 16) * 4096 + Math.floor(z / 16);
function file(p) { const id = p.cell = propCell(p.x, p.z); if (!propCells.has(id)) propCells.set(id, new Set()); propCells.get(id).add(p); }
// Everything added to the scenery since number `from` is one object. shape: its solid, or the same fields if you can walk through it
function prop(kind, from, shape, y = terrain(shape.x, shape.z)) {
  const { x, z, box, hx, hz } = shape, p = { kind, from, to: scenery.length, x, z, y, box, hx, hz, r: shape.r || Math.max(hx, hz), h: Math.max(0.4, shape.h - y), solid: solids.includes(shape, solids.length - 1) ? shape : null };
  if (p.solid) shape.loose = p;                          // a car goes straight through
  props.push(p); file(p);
}
function build() {
  props.length = 0; propCells.clear(); tumbling = []; spouts = [];
  solids.length = scenery.length = 0; squares.clear(); dens = W.dens;
  W.roads.high = null; for (const p of W.pads) p.y = null; for (const k of W.ramps) k.set = false;
  for (const p of W.pads) p.y = Math.max(terrain(p.x, p.z), W.wet + 0.6);
  seatSites(); levelRoads(); seatRamps(); W.homes = [];
  for (const here of eachLand()) dress(here);
}
// Everything on it. here: whether a spot is in the part being built, for the map that's made of several
function dress(here) {
  const rnd = rngOf(W.key + '|scenery' + (W.land || '')), part = W.mix ? 0.27 : 1, A = W.arena, B = W.B, TOP = B.top.map((v, i) => v * W.tint[i]), CAP = W.biome === 'arctic' ? TOP : W.leaf.map(v => v * 1.35), BARK = [0.3, 0.21, 0.15];
  const add = (mesh, m, r, g, b, e = 0) => scenery.push([mesh, m, r, g, b, e]);
  const tall = {
    pines(x, z, s) {
      const y = terrain(x, z) - 0.2, thin = rnd(0.78, 1.08), n = 5, snowy = W.biome === 'arctic', k = rnd(0.85, 1.12);
      add('cyl', trs(x, y + 0.7 * s, z, 0, 0, 0, 0.16 * s, 1.7 * s, 0.16 * s), 0.29, 0.2, 0.16, -14); add('spike', trs(x, y + 0.25 * s, z, rnd(0, 6), 0, 0, 0.3 * s, 0.6 * s, 0.3 * s), 0.26, 0.18, 0.14, -14);
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1), w = lerp(1.55, 0.5, t) * s * thin, h = lerp(1.35, 1.15, t) * s, cy = y + (1.45 + i * 0.72) * s, turn = rnd(0, 6), q = k * lerp(0.82, 1.12, t);
        add('fir', trs(x, cy, z, turn, rnd(-0.03, 0.03), 0, w, h, w), ...W.leaf.map(v => v * q), -13);
        if (snowy) add('fir', trs(x, cy + 0.1 * s, z, turn, 0, 0, w * 0.86, h * 0.9, w * 0.86), ...CAP); else if (i % 2) add('fir', trs(x, cy + 0.07 * s, z, turn + 0.3, 0, 0, w * 0.84, h * 0.92, w * 0.84), ...W.leaf.map(v => v * q * 1.3), -13);
      }
      return { r: 0.45 * s, h: 4.5 * s };
    },
    crystals(x, z, s) {
      const y = terrain(x, z), c = W.block.map(v => v * 0.9);
      for (let i = 0; i < 7; i++) {
        const q = i ? rnd(0, TAU) : 0, lean = i ? rnd(0.3, 0.75) : 0, h = (i ? rnd(1, 2.4) : 3.6) * s, w = (i ? rnd(0.16, 0.3) : 0.36) * s, k = rnd(0.85, 1.15), M = trs(x, y - 0.3, z, q, lean, 0);
        add('hex', mul(M, trs(0, h * 0.36, 0, 0, 0, 0, w, h * 0.72, w)), ...c.map(v => v * k), 0.3); add('spike', mul(M, trs(0, h * 0.86, 0, 0, 0, 0, w, h * 0.28, w)), ...c.map(v => v * k * 1.15), 0.45);
      }
      for (let i = 0; i < 3; i++) { const q = rnd(0, TAU); add('rock', trs(x + Math.cos(q) * 0.6 * s, y, z + Math.sin(q) * 0.6 * s, q, 0, 0, 0.42 * s, 0.35 * s, 0.4 * s), ...B.rock, -18); }
      add('sphere', trs(x, y, z, 0, 0, 0, 0.95 * s, 0.22 * s, 0.95 * s), ...TOP);
      return { r: 0.5 * s, h: 3.2 * s };
    },
    snowmen(x, z, s) {
      const y = terrain(x, z), face = Math.atan2(W.start.x - x, W.start.z - z), M = trs(x, y, z, face, 0, 0, s);
      const put = (mesh, m, ...c) => add(mesh, mul(M, m), ...c);
      for (const [h, q] of [[0.6, 0.85], [1.65, 0.62], [2.45, 0.42]]) put('sphere', trs(0, h, 0, 0, 0, 0, q), ...TOP);
      put('cone', trs(0, 2.45, 0.55, 0, Math.PI / 2, 0, 0.07, 0.4, 0.07), 1, 0.5, 0.12);
      for (const q of [-1, 1]) { put('sphere', trs(q * 0.15, 2.58, 0.37, 0, 0, 0, 0.05), 0.05, 0.05, 0.07); put('cyl', trs(q * 0.85, 1.9, 0, 0, 0, q * -1.1, 0.03, 0.9, 0.03), 0.25, 0.18, 0.15); }
      put('cyl', trs(0, 2.1, 0, 0, 0, 0, 0.46, 0.14, 0.46), ...W.species[0].scarf, -7); put('soft', trs(0.22, 1.86, 0.44, 0, -0.2, 0.15, 0.14, 0.46, 0.06), ...W.species[0].scarf, -7);
      for (const Y of [1.4, 1.65, 1.9]) put('sphere', trs(0, Y, 0.58 + (Y > 1.8 ? -0.04 : 0), 0, 0, 0, 0.05), 0.06, 0.06, 0.07); for (let i = -2; i <= 2; i++) put('sphere', trs(i * 0.07, 2.27 + Math.abs(i) * 0.02, 0.385, 0, 0, 0, 0.026), 0.06, 0.06, 0.07);
      put('cyl', trs(0, 2.8, 0, 0, 0, 0, 0.44, 0.04, 0.44), 0.07, 0.07, 0.08); put('cyl', trs(0, 3.02, 0, 0, 0, 0, 0.28, 0.44, 0.28), 0.07, 0.07, 0.08); put('cyl', trs(0, 2.88, 0, 0, 0, 0, 0.287, 0.1, 0.287), ...W.species[0].scarf);
      for (const q of [-1, 1]) for (const k of [-1, 1]) put('cylFar', trs(q * 1.28, 2.13, k * 0.07, 0, k * 0.6, q * -0.9, 0.018, 0.26, 0.018), 0.25, 0.18, 0.15);
      return { r: 0.8 * s, h: 2.8 * s };
    },
    stones(x, z, s) {
      const y = terrain(x, z), q = rnd(0, TAU), h = rnd(2.2, 3.6) * s, c = [0.34, 0.38, 0.47];
      add('soft', trs(x, y + h * 0.36 - 0.4, z, q, rnd(-0.08, 0.08), rnd(-0.08, 0.08), 1.04 * s, h * 0.72, 0.66 * s), ...c, -18); add('soft', trs(x, y + h * 0.7 - 0.4, z, q + rnd(-0.1, 0.1), rnd(-0.1, 0.1), rnd(-0.08, 0.08), 0.9 * s, h * 0.62, 0.56 * s), ...c.map(v => v * 1.08), -18);
      add('sphere', trs(x, y + h - 0.4, z, q, 0, 0, 0.5 * s, 0.2, 0.34 * s), ...TOP); add('torus', mul(trs(x, y + h * 0.5 - 0.3, z, q), trs(0, 0, 0.33 * s, 0, Math.PI / 2, 0, 0.17 * s, 0.1 * s, 0.17 * s)), ...W.block, 0.5);      // something carved on it, still glowing
      for (let i = 0; i < 3; i++) { const a = rnd(0, TAU), k = rnd(0.2, 0.42) * s; add('rock', trs(x + Math.cos(a) * 0.8 * s, y + k * 0.2, z + Math.sin(a) * 0.8 * s, a, 0, 0, k), ...c, -18); }
      return { r: 0.6 * s, h: h - 0.4 };
    }
  };
  Object.assign(tall, {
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
        add('rock', trs(X, y + h + t / 2, Z, turn, lean, 0, w * 1.12, t * 0.85, deep * 1.12), 0.66 * k, 0.35 * k, 0.21 * k, -18); if (i % 2) add('rock', trs(x, y + h + t * 0.4, z, turn + 1.3, 0, 0, w * 1.08, t * 0.5, w * 1.08), 0.8, 0.52, 0.34, -18); h += t;
      }
      add('cyl', trs(x, y + h * 0.46, z, 0, 0, 0, s * 0.7, h * 0.92, s * 0.7), 0.56, 0.3, 0.18, -18);        // solid right through, however far off
      for (let i = 0; i < 4; i++) { const q = rnd(0, TAU), k = rnd(0.25, 0.6) * s; add('rock', trs(x + Math.cos(q) * 1.35 * s, y + 0.55, z + Math.sin(q) * 1.35 * s, q, 0, 0, k), 0.6, 0.33, 0.21, -18); }
      return { r: 1.05 * s, h: h - 0.6 };
    },
    dead(x, z, s) {
      const y = terrain(x, z) - 0.2, c = [0.42, 0.34, 0.27], h = 2.6 * s, lx = rnd(-0.4, 0.4) * s, lz = rnd(-0.4, 0.4) * s, top = [x + lx, y + h, z + lz];
      const mid = [x + lx * 0.2 + rnd(-0.15, 0.15) * s, y + h * 0.5, z + lz * 0.2 + rnd(-0.15, 0.15) * s]; add('cyl', between([x, y, z], mid, 0.17 * s), ...c, -14); add('spike', between(mid, top, 0.15 * s), ...c, -14); add('spike', trs(x, y + 0.2 * s, z, 0, 0, 0, 0.36 * s, 0.7 * s, 0.36 * s), ...c, -14);
      for (let i = 0; i < 6; i++) {
        const k = rnd(0.5, 1), q = i * 1.9 + rnd(-0.4, 0.4), l = rnd(0.7, 1.4) * s, a = mid.map((v, j) => lerp(v, top[j], (k - 0.5) * 2)), e = [a[0] + Math.cos(q) * l, a[1] + l * 0.7, a[2] + Math.sin(q) * l]; add('spike', between(a, e, 0.07 * s), ...c, -14);
        for (const f of [0.45, 0.75]) { const u = a.map((v, j) => lerp(v, e[j], f)), g = q + (f < 0.6 ? 0.9 : -0.8); add('coneFar', between(u, [u[0] + Math.cos(g) * l * 0.45, u[1] + l * 0.3, u[2] + Math.sin(g) * l * 0.45], 0.025 * s), ...c); }
      }
      return { r: 0.3 * s, h };
    },
    oaks(x, z, s) {
      const y = terrain(x, z) - 0.2; s *= 1.25;
      const turn = rnd(0, TAU), lean = rnd(-0.12, 0.12) * s, hue = rnd(0.85, 1.12), limbs = 4;
      add('cyl', between([x, y, z], [x + lean, y + 2.1 * s, z], 0.23 * s), ...BARK, -14); add('spike', trs(x, y + 0.45 * s, z, turn, 0, 0, 0.5 * s, 1.1 * s, 0.5 * s), ...BARK, -14);
      for (let i = 0; i <= limbs; i++) {
        const q = turn + i * TAU / limbs, d = i < limbs ? rnd(0.75, 1) * s : 0, w = rnd(0.95, 1.25) * s, top = [x + Math.cos(q) * d, y + (i < limbs ? rnd(2.65, 3.3) : 3.95) * s, z + Math.sin(q) * d], k = hue * rnd(0.82, 1.15);
        add('spike', between([x + lean, y + 1.75 * s, z], top, 0.14 * s), ...BARK, -14); add('leafy', trs(...top, q, 0, 0, w, w * 0.82, w), ...W.leaf.map(v => v * k), -13);
        for (let j = 0; j < 2; j++) { const a = q + (j ? 1.1 : -0.7), u = w * rnd(0.42, 0.6); add('leafy', trs(top[0] + Math.cos(a) * w * 0.75, top[1] + (j ? 0.25 : -0.2) * w, top[2] + Math.sin(a) * w * 0.75, a, 0, 0, u, u * 0.8, u), ...W.leaf.map(v => v * k * (j ? 1.18 : 0.9)), -13); }
      }
      return { r: 0.36 * s, h: 4 * s };
    },
    birches(x, z, s) {
      const y = terrain(x, z) - 0.2, h = 4.4 * s;
      const LEAF = [W.leaf[0] * 1.5, W.leaf[1] * 1.4, W.leaf[2]], two = rnd.chance(0.4), q0 = rnd(0, TAU);
      for (let t = 0; t <= +two; t++) {
        const H0 = h * (t ? 0.82 : 1), off = t ? 0.75 * s : rnd(-0.2, 0.2) * s, top = [x + Math.cos(q0) * off, y + H0, z + Math.sin(q0) * off], at = k => [lerp(x, top[0], k), lerp(y, top[1], k), lerp(z, top[2], k)];
        add('cyl', between([x, y, z], top, 0.12 * s), 0.88, 0.87, 0.82); for (let i = 0; i < 9; i++) { const p = at(0.08 + i * 0.085); add('soft', trs(...p, rnd(0, 6), 0, 0, 0.17 * s, rnd(0.03, 0.08), 0.21 * s), 0.12, 0.12, 0.12); }
        for (let i = 0; i < 5; i++) { const k = 0.58 + i * 0.095, w = (1.0 - i * 0.14) * s * (t ? 0.8 : 1), a = q0 + i * 2.4, p = at(k), e = [p[0] + Math.cos(a) * 0.55 * s, p[1] + 0.35 * s, p[2] + Math.sin(a) * 0.55 * s], g = rnd(0.85, 1.15); add('coneFar', between(p, e, 0.04 * s), 0.5, 0.47, 0.42); add('leafy', trs(...e, a, 0, 0, w * 0.8, w * 0.72, w * 0.8), ...LEAF.map(v => v * g), -13); }
      }
      return { r: 0.22 * s, h };
    },
    toadstools(x, z, s) {
      const y = terrain(x, z) - 0.1;
      for (let i = 0; i < 3; i++) {
        const k = (i ? rnd(0.25, 0.45) : 1) * s, q = rnd(0, TAU), d = i ? 0.9 * s : 0, X = x + Math.cos(q) * d, Z = z + Math.sin(q) * d;
        add('capsule', trs(X, y + 0.8 * k, Z, 0, 0, 0, 0.27 * k, 1.8 * k, 0.27 * k), 0.92, 0.88, 0.78); add('torus', trs(X, y + 1.15 * k, Z, 0, 0.1, 0, 0.3 * k, 0.3 * k, 0.3 * k), 0.85, 0.8, 0.68); add('spike', trs(X, y + 1.53 * k, Z, 0, Math.PI, 0, 0.95 * k, 0.24 * k, 0.95 * k), 0.8, 0.7, 0.58); add('sphere', trs(X, y + 1.68 * k, Z, 0, rnd(-0.08, 0.08), 0, 1.05 * k, 0.55 * k, 1.05 * k), 0.8, 0.1, 0.08, -2);
        for (let j = 0; j < (i ? 4 : 11); j++) { const a = j * 2.4 + q, d1 = 0.25 + 0.6 * ((j * 0.37) % 1); add('sphere', trs(X + Math.cos(a) * d1 * k, y + (1.68 + 0.55 * Math.sqrt(1 - (d1 / 1.05) ** 2)) * k, Z + Math.sin(a) * d1 * k, 0, 0, 0, 0.14 * k, 0.06 * k, 0.14 * k), 0.96, 0.95, 0.9); }
      }
      return { r: 0.4 * s, h: 1.9 * s };
    },
    palms(x, z, s) {
      const y = terrain(x, z) - 0.2, h = rnd(3.8, 5.6) * s, q = rnd(0, TAU), bend = rnd(0.4, 1.3) * s, bark = [0.62, 0.47, 0.3], at = k => [x + Math.cos(q) * bend * k * k, y + h * k, z + Math.sin(q) * bend * k * k];
      const N = 9; for (let i = 0; i < N; i++) { const w = lerp(0.21, 0.12, i / N) * s; add('spike', between(at((i + 1.15) / N), at(i / N), w * 1.12), ...bark.map(v => v * (i % 2 ? 0.86 : 1.04)), -14); add('cylFar', between(at(i / N), at((i + 1) / N), w * 0.8), ...bark.map(v => v * 0.8)); }
      const top = at(1), turn = rnd(0, TAU);
      for (let i = 0; i < 12; i++) { const low = i > 7, a = turn + i * (low ? 1.57 : TAU / 8) + (low ? 0.4 : 0), l = rnd(1.75, 2.3) * s * (low ? 0.8 : 1), g = W.leaf.map(v => v * rnd(0.85, 1.3)); add('frond', mul(trs(...top, a), trs(0, 0, 0, 0, low ? 0.55 : rnd(-0.5, -0.15), rnd(-0.2, 0.2), l * 0.95, l, l)), ...(low ? [g[0] * 1.5, g[1] * 1.05, g[2]] : g), -13); }
      add('sphere', trs(...top, 0, 0, 0, 0.2 * s, 0.22 * s, 0.2 * s), ...bark.map(v => v * 0.75), -14);
      for (let i = 0; i < 5; i++) add('sphere', trs(top[0] + Math.cos(turn + i * 1.26) * 0.2 * s, top[1] - 0.17 * s, top[2] + Math.sin(turn + i * 1.26) * 0.2 * s, 0, 0, 0, 0.12 * s, 0.14 * s, 0.12 * s), 0.4, 0.25, 0.13, -14);
      for (let i = 0; i < 3; i++) add('grass', trs(x + Math.cos(i * 2.1) * 0.25 * s, y + 0.18, z + Math.sin(i * 2.1) * 0.25 * s, i, 0, 0, 0.9 * s), ...W.leaf.map(v => v * 1.2), -13);
      return { r: 0.26 * s, h };
    },
    ferns(x, z, s) {                                     // a jungle bush with big flowers
      const y = terrain(x, z) - 0.1, turn = rnd(0, TAU), bloom = hsl(rnd.pick([0.93, 0.02, 0.12, 0.8]), 0.85, 0.6);
      for (let i = 0; i < 14; i++) { const a = turn + i * 2.4, l = rnd(1, 1.6) * s; add('frond', mul(trs(x, y + 0.05, z, a), trs(0, 0, 0, 0, -1.15 + (i % 4) * 0.24, rnd(-0.2, 0.2), l * 0.9, l, l)), ...W.leaf.map(v => v * rnd(0.8, 1.35)), -13); }
      for (let i = 0; i < 4; i++) { const a = turn + i * 1.6, d = 0.4 * s, Y = y + rnd(0.75, 1.1) * s, p = [x + Math.cos(a) * d, Y, z + Math.sin(a) * d]; add('cylFar', between([x, y, z], p, 0.022 * s), 0.3, 0.45, 0.15); add('daisy', trs(...p, a, 0.3, 0, 0.27 * s, 0.4 * s, 0.27 * s), ...bloom); add('spike', trs(p[0], Y + 0.12 * s, p[2], 0, 0, 0, 0.03 * s, 0.2 * s, 0.03 * s), 1, 0.8, 0.2); }
      return { r: 0.35 * s, h: 1.1 * s };
    },
    reeds(x, z, s) {
      const y = terrain(x, z) - 0.1; for (let i = 0; i < 4; i++) add('grass', trs(x + rnd(-0.5, 0.5) * s, y, z + rnd(-0.5, 0.5) * s, rnd(0, 6), 0, 0, 1.2 * s, 1.3 * s, 1.2 * s), 0.42, 0.55, 0.2, -13);
      for (let i = 0; i < 9; i++) { const q = rnd(0, TAU), d = rnd(0, 0.75) * s, h = rnd(1.1, 2.2) * s, X = x + Math.cos(q) * d, Z = z + Math.sin(q) * d; add('cylFar', trs(X, y + h / 2, Z, 0, rnd(-0.1, 0.1), rnd(-0.1, 0.1), 0.035 * s, h, 0.035 * s), 0.42, 0.52, 0.2); if (i % 2) add('cylFar', trs(X, y + h, Z, 0, 0, 0, 0.075 * s, 0.4 * s, 0.075 * s), 0.32, 0.18, 0.09); }
      return { r: 0.2 * s, h: 1.2 * s };
    }
  });
  for (const p of W.pads) block(p, add);
  buildSites(add, tall, crate); buildPeaks(add, here);
  // The search box itself, as a monument
  if (!W.mp && here(0, W.sign)) {
  const by = terrain(0, W.sign), sz = W.sign;
  add('box', trs(0, by + 1.7, sz, 0, 0, 0, 20, 2.6, 1.6), 0.96, 0.98, 1, 0.92);
  for (const s of [-1, 1]) add('cyl', trs(s * 10, by + 1.7, sz, 0, Math.PI / 2, 0, 1.3, 1.6, 1.3), 0.96, 0.98, 1, 0.92);
  for (let i = 0; i < 15; i++) add('sphere', trs(-10 + i * 1.43, by + 3, sz, 0, 0, 0, 1.5, rnd(0.35, 0.65), 1), ...TOP);
  solid({ box: true, x: 0, z: sz, hx: 11.3, hz: 0.8, h: by + 3 });
  }
  if (W.lab) {                                           // the test map: walls for the guns and nothing else
    for (const [x, z, hx, hz] of W.lab.walls) {
      const y = terrain(x, z); add('box', trs(x, y + 1.3, z, 0, 0, 0, hx * 2, 2.8, hz * 2), 0.46, 0.49, 0.55, -15); add('box', trs(x, y + 2.75, z, 0, 0, 0, hx * 2 + 0.16, 0.12, hz * 2 + 0.16), 0.2, 0.22, 0.26);
      solid({ box: true, x, z, hx, hz, h: y + 2.8 });
    }
    return;
  }
  // Dens, where the enemies come from: igloos in the Arctic
  for (const door of dens) {
    const x = door.hx, z = door.hz;
    const y = terrain(x, z), face = Math.atan2(door.x - x, door.z - z), at = (px, py, pz, ...rest) => mul(trs(x, y, z, face), trs(px, py, pz, ...rest)), c = TOP.map((v, i) => lerp(v, W.block[i], 0.25));
    if (W.biome !== 'arctic') {
      const k = W.block, dark = k.map(v => v * 0.7), night = W.stars > 0 ? 0.9 : 0.15, wood = [0.36, 0.25, 0.17];
      if (W.biome === 'desert') {
        add('box', at(0, 1, 0, 0, 0, 0, 4.7, 3.6, 4.5), ...k, -10); add('box', at(0, 2.85, 0, 0, 0, 0, 4.95, 0.3, 4.75), ...dark, -10); add('box', at(0, 0, 0, 0, 0, 0, 4.9, 0.9, 4.7), ...k.map(v => v * 0.7), -15); for (const s of [-1, 1]) for (let i = -2; i <= 2; i++) { add('soft', at(i * 1.05, 3.1, s * 2.2, 0, 0, 0, 0.6, 0.36, 0.3), ...k, -10); add('soft', at(s * 2.3, 3.1, i * 1, 0, 0, 0, 0.3, 0.36, 0.56), ...k, -10); } add('sphere', at(2, 0.4, 2.9, 0, 0, 0, 0.36, 0.45, 0.36), 0.72, 0.4, 0.26, -10); add('tube', at(2, 0.88, 2.9, 0, 0, 0, 0.2, 0.16, 0.2), 0.62, 0.33, 0.21);
        for (let i = -2; i <= 2; i++) add('cyl', at(i * 0.95, 2.35, 2.3, 0, Math.PI / 2, 0, 0.1, 0.8, 0.1), ...wood, -14);
      } else if (W.city) {                               // stairs down to the subway, under a glass roof
        for (const q of [-1, 1]) { add('box', at(q * 1.75, 1, 0, 0, 0, 0, 0.2, 2.4, 4.2), ...k); add('box', at(q * 1.75, 1.75, 0, 0, 0, 0, 0.26, 0.7, 3.6), 0.3, 0.4, 0.45, -2); add('box', at(q * 1.75, 1.3, 2.1, 0, 0, 0, 0.3, 3.2, 0.3), ...dark); }
        add('box', at(0, 1, -2, 0, 0, 0, 3.6, 2.4, 0.2), ...k); add('box', at(0, 2.75, 0, 0, 0.06, 0, 4.3, 0.16, 4.8), ...dark); add('box', at(0, 2.2, 2.15, 0, 0, 0, 3.6, 0.5, 0.2), ...k); add('box', at(0, 2.2, 2.27, 0, 0, 0, 2.9, 0.12, 0.04), 1, 1, 0.95, 0.8);
        for (let i = 0; i < 4; i++) add('box', at(0, 0.02 - i * 0.004, 1.7 - i * 0.55, 0, 0, 0, 3.3, 0.08, 0.3), 0.3 - i * 0.07, 0.3 - i * 0.07, 0.32 - i * 0.07);
        add('box', at(0, 1, -0.4, 0, 0, 0, 3.3, 2.5, 0.1), 0.02, 0.02, 0.03); add('cyl', at(1.75, 3.7, 2.1, 0, 0, 0, 0.06, 1.8, 0.06), ...dark); add('sphere', at(1.75, 4.8, 2.1, 0, 0, 0, 0.42), ...W.glass.map(v => 0.3 + v * 0.7), 0.9);
        solid({ x, z, r: 2.6, h: y + 2.8 }); continue;
      } else if (W.biome === 'forest') {
        add('box', at(0, 0.8, 0, 0, 0, 0, 4.5, 3, 4.3), ...dark);
        for (let i = 0; i < 6; i++) { for (const q of [-1, 1]) { add('cyl', at(0, 0.2 + i * 0.4, q * 2.17, 0, 0, Math.PI / 2, 0.2, 5, 0.2), ...k, -14); add('cyl', at(q * 2.27, 0.4 + i * 0.4, 0, 0, Math.PI / 2, 0, 0.2, 4.8, 0.2), ...k, -14); for (const e of [-1, 1]) add('cyl', at(e * 2.5, 0.2 + i * 0.4, q * 2.17, 0, 0, Math.PI / 2, 0.16, 0.03, 0.16), 0.74, 0.58, 0.38); } }
        for (const q of [-1, 1]) add('wedge', at(q * 1.12, 3.2, 0, q * Math.PI / 2, 0, 0, 4.1, 1.9, 2.24), ...k, -11);
        for (const q of [-1, 1]) { add('box', at(q * 1.35, 3.25, 0, 0, 0, q * -0.72, 3.7, 0.16, 5.4), 0.34, 0.23, 0.16, -16); add('box', at(q * 1.35, 3.36, 0, 0, 0, q * -0.72, 3.5, 0.08, 5.2), ...TOP); }
        add('box', at(1.4, 3.8, -1, 0, 0, 0, 0.6, 2, 0.6), 0.5, 0.48, 0.45, -15);
      } else {
        add('box', at(0, 1.3, 0, 0, 0, 0.04, 4.3, 2.4, 4.1), ...k, -11); for (const [w, Y, h] of [[3.9, 3.1, 1.5], [3, 3.8, 1.5]]) add('cone', at(0, Y, 0, 0.78, 0, 0, w, h, w), 0.84 - Y * 0.03, 0.66, 0.36, -7); for (let i = 0; i < 34; i++) { const q = i / 34 * TAU; add('grass', at(Math.sin(q) * 3.2, 2.8, Math.cos(q) * 3.2, q, 2.5, 0, 0.9, 0.95, 0.9), 0.8, 0.64, 0.34); }
        for (let i = -4; i <= 4; i++) add('box', at(i * 0.48, 1.3, 2.07, 0, 0, 0.04, 0.05, 2.3, 0.05), ...dark);
        for (const q of [-1, 1]) for (const j of [-1, 1]) add('cyl', at(q * 1.9, 0, j * 1.9, 0, 0, 0, 0.13, 2.4, 0.13), ...wood);
      }
      const front = W.biome === 'tropics' ? 2.1 : W.biome === 'forest' ? 2.4 : 2.27;
      add('box', at(0, 0.95, front, 0, 0, 0, 1.3, 2.1, 0.08), 0.05, 0.04, 0.04); for (const q of [-1, 1]) { add('box', at(q * 1.5, 1.5, front, 0, 0, 0, 0.7, 0.6, 0.08), 1, 0.72, 0.32, night); add('box', at(q * 0.72, 1, front + 0.03, 0, 0, 0, 0.14, 2.2, 0.12), ...wood); }
      solid({ x, z, r: 3, h: y + 2.8 }); continue;
    }
    add('sphere', at(0, 0, 0, 0, 0, 0, 2.93, 2.63, 2.93), ...c.map(v => v * 0.72));
    for (let j = 0; j < 7; j++) {                        // blocks of snow in shrinking rings, joints staggered
      const a = (j + 0.5) / 7.4 * Math.PI / 2, R0 = Math.cos(a) * 2.94, Y = Math.sin(a) * 2.64, n = Math.max(5, Math.round(R0 * 5));
      for (let i = 0; i < n; i++) { const q = (i + (j % 2) / 2) / n * TAU, k = rnd(0.9, 1.08); if (Math.cos(q) * R0 > 2 && Math.abs(Math.sin(q) * R0) < 1.2 && Y < 1.7) continue; add('soft', mul(at(Math.sin(q) * R0, Y, Math.cos(q) * R0, q), trs(0, 0, 0, 0, -a, 0, R0 * TAU / n - 0.05, 0.57, 0.26)), ...c.map(v => v * k)); }
    }
    add('sphere', at(0, 2.5, 0, 0, 0, 0, 0.75, 0.32, 0.75), ...c); add('cyl', at(0, 0.35, 3, 0, Math.PI / 2, 0, 1.2, 1.76, 1.2), ...c.map(v => v * 0.75));
    for (let j = 0; j < 3; j++) for (let i = 0; i < 9; i++) { const q = (i / 8 - 0.5) * 3.7; add('soft', mul(at(Math.sin(q) * 1.17, 0.35 + Math.cos(q) * 1.17, 2.42 + j * 0.6), trs(0, 0, 0, 0, 0, -q, 0.5, 0.2, 0.57)), ...c.map(v => v * rnd(0.9, 1.08))); }
    for (const q of [-1, 1]) { add('cylFar', at(q * 1.6, 0.8, 3.7, 0, 0, 0, 0.05, 2, 0.05), 0.35, 0.24, 0.16); add('sphere', at(q * 1.6, 1.85, 3.7, 0, 0, 0, 0.14, 0.18, 0.14), 1, 0.7, 0.3, 0.9); } for (const q of [-1, 1]) add('soft', at(2.3 + q * 0.16, 0.8, 3.1, 0, -0.2, q * 0.05, 0.13, 2.1, 0.04), ...[0.8, 0.25, 0.15]);        // lanterns, and somebody's skis
    add('cyl', at(0, 0.35, 3.05, 0, Math.PI / 2, 0, 0.95, 1.82, 0.95), 0.04, 0.07, 0.14);
    solid({ x, z, r: 3, h: y + 2.7 });
  }
  const joiner = rngOf(W.key + '|ramps');
  for (const k of W.ramps) {
    k.from = scenery.length; const { m } = k, yaw = Math.atan2(k.dx, k.dz), side = RAMP * m, roll = Math.atan(k.tilt), wood = joiner.pick([[0.6, 0.43, 0.26], [0.52, 0.36, 0.22], [0.66, 0.5, 0.32], [0.46, 0.35, 0.26]]), dark = wood.map(v => v * 0.66), trim = joiner.pick([[0.85, 0.3, 0.12], [0.9, 0.68, 0.14], [0.86, 0.86, 0.82]]);
    const spot = (u, v) => [k.x + (k.dx * u + k.dz * v) * m, k.z + (k.dz * u - k.dx * v) * m], tint = c => { const q = joiner(0.84, 1.12); return c.map(v => v * q); };
    const wide = (u, v, y, w, h, d, c, pitch = 0, tip = 0) => { const [x, z] = spot(u, v); add('box', trs(x, y, z, yaw, pitch, tip, w, h, d), ...c, -5); };
    const beam = (u0, v0, y0, u1, v1, y1, t, c) => { const l = hypot(u1 - u0, v1 - v0) * m, a = Math.atan2(u1 - u0, v0 - v1), [x, z] = spot((u0 + u1) / 2, (v0 + v1) / 2); add('box', trs(x, (y0 + y1) / 2, z, yaw + (Math.abs(u1 - u0) > Math.abs(v1 - v0) ? 0 : Math.PI / 2), -Math.atan2(u1 > u0 || v1 > v0 ? y1 - y0 : y0 - y1, l), 0, t, t, hypot(l, y1 - y0)), ...c, -5); };
    const low = (u, v) => { const [x, z] = spot(u, v); return ground(x, z) - 0.25; };
    const n = clamp(Math.round(7 * m / 0.36), 18, 32), step = 7 / n, slope = u => Math.atan((deck(k, u + step / 2, 0) - deck(k, u - step / 2, 0)) / (step * m));
    for (let i = 0; i < n; i++) {                        // the boards you drive on, the last one painted
      const u = -7 + (i + 0.5) * step, a = slope(u); wide(u, joiner(-0.015, 0.015), deck(k, u, 0) - 0.05, side * 2 + joiner(0.02, 0.14), 0.1, step * m / Math.cos(a) * 0.95, i === n - 1 ? trim : tint(wood), -a, roll);
    }
    for (const s of [-1, 1]) {
      const v = s * (RAMP - 0.05), edge = u => deck(k, u, v), boards = Math.round(n * 0.7), w = 7 / boards;
      for (let i = 0; i < boards; i++) { const u = -7 + (i + 0.5) * w, y1 = edge(u - w / 2) - 0.08, y0 = low(u, v); if (y1 - y0 > 0.3) wide(u, v, (y0 + y1) / 2, 0.05, y1 - y0, w * m * 0.93, tint(wood.map(q => q * 0.86))); }
      for (let i = 0; i < 6; i++) { const a = -7 + i * 7 / 6, b = a + 7 / 6; beam(a, v + s * 0.05 / m, edge(a) - 0.12, b, v + s * 0.05 / m, edge(b) - 0.12, 0.15, dark); }       // the curve down the edge
      const o = s * (RAMP + 0.04 / m); for (const u of [-3.2, -1.6, -0.06]) { const y0 = low(u, o), y1 = edge(u) - 0.1; wide(u, o, (y0 + y1) / 2, 0.14, y1 - y0, 0.16, dark); }
      beam(-3.2, o, low(-3.2, o) + 0.35, -1.6, o, edge(-1.6) - 0.25, 0.1, dark); beam(-1.6, o, low(-1.6, o) + 0.35, -0.06, o, edge(-0.06) - 0.25, 0.1, dark);
    }
    const bottom = Math.min(low(0, -RAMP), low(0, RAMP)), top = deck(k, 0, 0) - 0.1 - Math.abs(k.tilt) * side, rows = Math.max(3, Math.round((top - bottom) / 0.34)), tall = (top - bottom) / rows;
    for (let i = 0; i < rows; i++) wide(-0.03 / m, 0, bottom + (i + 0.5) * tall, side * 2 - 0.06, tall * 0.92, 0.05, tint(wood.map(q => q * 0.8)));        // boarded up behind
    for (const s of [-1, 1]) beam(0.02 / m, -s * RAMP * 0.95, bottom + 0.35, 0.02 / m, s * RAMP * 0.95, top - 0.1, 0.12, dark);
    k.to = scenery.length;
  }
  for (const k of W.ramps) for (const s of [-1, 1]) {    // flags either side of each lip
    const x = k.x - k.dz * (RAMP * k.m + 0.35) * s, z = k.z + k.dx * (RAMP * k.m + 0.35) * s, y = terrain(x, z);
    const n0 = scenery.length; add('cyl', trs(x, y + 1, z, 0, 0, 0, 0.04, 2.4, 0.04), 0.2, 0.22, 0.28);
    add('box', trs(x - k.dx * 0.35, y + 1.95, z - k.dz * 0.35, Math.atan2(k.dx, k.dz), 0, 0, 0.03, 0.4, 0.7), 1, 0.45, 0.12, 0.3);
    prop('light', n0, { x, z, r: 0.1, h: y + 2.2 });
  }

  const free = (x, z, r) => hypot(x, z) < A - 5 - r && W.clear(x, z, r) &&
    around(x, z).every(s => (s.box ? hypot(Math.max(0, Math.abs(s.x - x) - s.hx), Math.max(0, Math.abs(s.z - z) - s.hz)) : hypot(s.x - x, s.z - z) - s.r) > r + 1.3);
  const inside = R => { const q = rnd(0, TAU), d = Math.sqrt(rnd(0.001, 1)) * R; return [Math.cos(q) * d, Math.sin(q) * d, rnd.chance(0.5)]; };
  const solidH = rnd(0.9, 1.5);
  const wall = (x, z, alongX) => {
    if (!free(x, z, 2)) return false;
    const long = rnd(1.5, 2.6), thin = rnd(0.5, 0.9), h = solidH * rnd(0.8, 1.6), hx = alongX ? long : thin, hz = alongX ? thin : long, y = terrain(x, z), n0 = scenery.length;
    if (B.wall === 'log') {                              // a stack of felled trunks
      const n = Math.max(1, Math.round(h / (thin * 1.7))), top = y + (n * 1.7 + 0.2) * thin, lie = alongX ? [0, 0, Math.PI / 2] : [0, Math.PI / 2, 0];
      for (let i = 0; i < n; i++) { const k = rnd(0.85, 1.15), len = long * 2 + rnd(-0.3, 0.3), Y = y + (0.9 + i * 1.7) * thin; add('cyl', trs(x, Y, z, ...lie, thin * 0.97, len, thin * 0.97), ...W.block.map(v => v * k), -14); add('cyl', trs(x, Y, z, ...lie, thin * 0.86, len + 0.03, thin * 0.86), 0.74, 0.58, 0.38); for (const [q, g] of [[0.62, 0.78], [0.4, 1.05], [0.16, 0.7]]) add('cyl', trs(x, Y, z, ...lie, thin * q, len + 0.06 - q * 0.02, thin * q), 0.74 * g, 0.56 * g, 0.36 * g); }
      for (let i = 0; i < 3; i++) { const t = rnd(-0.8, 0.8) * long, s = i % 2 ? 1 : -1; add('leafyFar', trs(x + (alongX ? t : s * thin * 0.7), y + rnd(0.3, 0.9) * thin, z + (alongX ? s * thin * 0.7 : t), i, 0, 0, 0.3, 0.16, 0.3), ...TOP.map(v => v * 0.85), -13); }
      add('sphere', trs(x, top - 0.06, z, 0, 0, 0, alongX ? hx * 0.6 : hx * 0.7, 0.14, alongX ? hz * 0.7 : hz * 0.6), ...TOP);
      prop('wall', n0, solid({ box: true, x, z, hx, hz, h: top })); return true;
    }
    const u = (t, Y, out, l, H0, w, ...c) => add('soft', trs(x + (alongX ? t : out), y + Y, z + (alongX ? out : t), 0, 0, 0, alongX ? l : w, H0, alongX ? w : l), ...c), L2 = long * 2, T2 = thin * 2;
    if (B.wall === 'adobe') {
      const c = W.block, brick = rnd.chance(0.35), m = brick ? -9 : -10; add('box', trs(x, y + h / 2 - 1, z, 0, 0, 0, hx * 2, h + 2, hz * 2), ...(brick ? c.map((v, i) => v * [0.95, 0.75, 0.68][i]) : c), m);
      u(0, h, 0, L2 + 0.16, 0.16, T2 + 0.16, ...c.map(v => v * 0.72), brick ? -15 : -10); u(0, 0.12, 0, L2 + 0.14, 0.34, T2 + 0.14, ...c.map(v => v * 0.62), -15);
      if (!brick) { for (const s of [-1, 1]) u(s * long * rnd(0.3, 0.6), h * rnd(0.35, 0.65), (rnd.chance(0.5) ? 1 : -1) * (thin + 0.002), rnd(0.5, 0.9), rnd(0.3, 0.55), 0.02, ...c.map((v, i) => v * [0.85, 0.62, 0.52][i]), -9); for (let i = -1; i < 2; i++) add('cyl', trs(x + (alongX ? i * long * 0.6 : 0), y + h - 0.32, z + (alongX ? 0 : i * long * 0.6), 0, alongX ? Math.PI / 2 : 0, alongX ? 0 : Math.PI / 2, 0.07, T2 + 0.35, 0.07), 0.36, 0.25, 0.17, -14); }      // plaster off the bricks, beam ends
      else for (let i = -3; i <= 3; i++) if (i & 1) u(i * long / 3.6, h + 0.18, 0, long * 0.3, 0.22, T2, ...c.map((v, j) => v * [0.95, 0.75, 0.68][j]), -9);
      prop('wall', n0, solid({ box: true, x, z, hx, hz, h: y + h + 0.08 })); return true;
    }
    const make = rnd(0, 1);
    if (make < 0.25) {                                   // half a shipping container, ribs and all
      const c = rnd.pick([[0.72, 0.24, 0.14], [0.14, 0.34, 0.56], [0.2, 0.46, 0.34], [0.85, 0.6, 0.16]]); add('box', trs(x, y + h / 2 - 1, z, 0, 0, 0, hx * 2, h + 2, hz * 2), ...c, -12); for (const Y of [0.08, h - 0.07]) u(0, Y, 0, L2 + 0.08, 0.16, T2 + 0.08, ...c.map(v => v * 0.6), -4); for (const s of [-1, 1]) for (const q of [-1, 1]) u(s * long, h / 2, q * thin, 0.14, h, 0.14, ...c.map(v => v * 0.6), -4);
      for (const q of [-0.5, 0.5]) add('cyl', trs(x + (alongX ? long + 0.04 : q * thin), y + h / 2, z + (alongX ? q * thin : long + 0.04), 0, 0, 0, 0.03, h * 0.9, 0.03), 0.7, 0.72, 0.75, -4); u(long + 0.06, h * 0.45, 0, 0.05, 0.06, thin, 0.7, 0.72, 0.75, -4);
    } else if (make < 0.45) {                            // crates and drums under a tarpaulin's worth of snow
      const n = Math.max(2, Math.round(long * 1.4)); for (let i = 0; i < n; i++) { const w = L2 / n, t = -long + (i + 0.5) * w, H0 = h * (i % 2 ? 1 : 0.92), c = rnd.pick([[0.5, 0.35, 0.22], [0.56, 0.41, 0.27], [0.3, 0.38, 0.3]]); u(t, H0 / 2, 0, w * 0.97, H0, T2, ...c, -5); for (const Y of [0.09, H0 - 0.08]) u(t, Y, 0, w, 0.12, T2 + 0.06, ...c.map(v => v * 0.7), -5); for (const s of [-1, 1]) u(t + s * w * 0.42, H0 / 2, 0, 0.1, H0, T2 + 0.06, ...c.map(v => v * 0.7), -5); }
    } else {                                             // cut blocks of ice, in courses, with a few missing or knocked askew
      const k = make < 0.75 ? 1 : 0.8; add('box', trs(x, y + h / 2 - 1, z, 0, 0, 0, hx * 2 - 0.12, h + 1.9, hz * 2 - 0.12), ...W.block.map(v => v * 0.82), -18); const rows = Math.max(2, Math.round(h / 0.62)), n = Math.max(2, Math.round(long * 1.5)), H0 = h / rows;
      for (let j = 0; j < rows; j++) for (let i = 0; i < n + (j & 1); i++) { const w = L2 / n, a = Math.max(-long, -long + (i - (j & 1) * 0.5) * w), b = Math.min(long, -long + (i + 1 - (j & 1) * 0.5) * w), q = rnd(0.86, 1.12); if (b - a > 0.1) u((a + b) / 2, (j + 0.5) * H0, rnd(-0.03, 0.03), b - a - 0.035, H0 - 0.03, T2, ...W.block.map(v => v * q * k), -2); }
    }
    for (let i = 0; i < 5; i++) {
      const q = (i / 4 - 0.5) * 1.6;
      add('sphere', trs(x + (alongX ? q * hx : 0), y + h, z + (alongX ? 0 : q * hz), 0, 0, 0, alongX ? hx * 0.36 : hx * 1.1, rnd(0.14, 0.28), alongX ? hz * 1.1 : hz * 0.36), ...TOP);
    }
    for (let i = 0; i < 6; i++) { const t = rnd(-0.95, 0.95) * long, o = (i % 2 ? 1 : -1) * (thin + 0.03), l = rnd(0.15, 0.42); add('coneFar', trs(x + (alongX ? t : o), y + h - l / 2, z + (alongX ? o : t), 0, Math.PI, 0, 0.045, l, 0.045), 0.85, 0.94, 1, 0.12); }        // icicles
    prop('wall', n0, solid({ box: true, x, z, hx, hz, h: y + h }));
    return true;
  };
  const plant = (x, z, sort) => {
    const s = rnd(0.85, 1.6);
    if (!free(x, z, 0.9) || (Math.abs(x) < 7 && z < W.start.z - 4 && z > W.sign)) return false;       // keep the monument in view
    const n0 = scenery.length, kind = sort || (rnd.chance(W.flora === 'toadstools' ? 0.35 : 0.8) ? W.flora : B.second), o = tall[kind](x, z, s);
    prop({ hoodoo: 'rock', stones: 'rock', crystals: 'rock', snowmen: 'bulky', ferns: 'light', reeds: 'light' }[kind] || 'tree', n0, solid({ x, z, r: o.r, h: terrain(x, z) + o.h, tall: true }));
    return true;
  };
  const fill = (count, make, tries = count * 14) => { while (count > 0 && tries-- > 0) if (make()) count--; };

  // A building on a street or beside a road. Each map has its own kinds: adobe, brick and false-fronted saloons in the
  // desert, painted cabins in the snow, cottages in the woods, beach huts on the coast
  const facing = (x, z) => { let best = rnd.int(0, 3), low = W.roads.gap(x, z) - 1; for (const i of [0, 1, 2, 3]) { const g = W.roads.gap(x + Math.sin(i * Math.PI / 2) * 7, z + Math.cos(i * Math.PI / 2) * 7); if (g < low) { low = g; best = i; } } return best; };        // the nearest road, if there's one about
  const house = (x, z, toward) => {
    const hx = rnd(3, 4.8), hz = rnd(3, 4.8), y = terrain(x, z), n = toward === undefined ? facing(x, z) : toward, night = W.stars > 0 ? 0.95 : 0.12, desert = W.biome === 'desert';
    if (!free(x, z, Math.max(hx, hz) + 0.6)) return false;
    W.homes.push({ x, z, hx, hz, n });
    const kind = desert ? rnd.pick(['adobe', 'adobe', 'saloon', 'saloon', 'brick', 'barn']) : { arctic: 'cabin', forest: rnd.pick(['cottage', 'cottage', 'barn']), tropics: 'hut' }[W.biome], gable = !desert || kind === 'barn', h = gable ? rnd.pick([2.9, 3.2, 3.2, 5.4]) : rnd.pick([3.4, 3.8, 4.4, 6.4]);
    const skin = { adobe: [B.blocks || [[0.8, 0.6, 0.4]], -10], saloon: [[[0.5, 0.33, 0.22], [0.62, 0.5, 0.38], [0.44, 0.24, 0.2], [0.38, 0.46, 0.44]], -11], brick: [[[0.6, 0.32, 0.24], [0.68, 0.42, 0.3], [0.52, 0.3, 0.26]], -9], barn: [[[0.55, 0.14, 0.1], [0.4, 0.27, 0.19], [0.32, 0.36, 0.3]], -11], cabin: [[[0.66, 0.13, 0.11], [0.82, 0.6, 0.18], [0.16, 0.3, 0.45], [0.2, 0.38, 0.28], [0.85, 0.85, 0.82]], -11], cottage: [[[0.8, 0.74, 0.6], [0.5, 0.48, 0.44], [0.62, 0.36, 0.26], [0.86, 0.84, 0.78]], rnd.pick([-10, -15, -9])], hut: [[[0.98, 0.66, 0.6], [0.5, 0.82, 0.82], [1, 0.86, 0.5], [0.94, 0.94, 0.9], [0.62, 0.8, 0.5]], -11] }[kind];
    const c = rnd.pick(skin[0]).map(v => v * rnd(0.92, 1.08)), mat = skin[1], dark = c.map(v => v * 0.6), wood = [0.36, 0.25, 0.17], trim = kind === 'cabin' || kind === 'hut' ? [0.93, 0.93, 0.9] : kind === 'cottage' ? [0.3, 0.2, 0.13] : wood, sign = hsl(rnd(0, 1), 0.55, 0.42), glass = [1, 0.74, 0.36, night], STONE = B.rock.map(v => v * 1.15 + 0.06);
    const F = n % 2 ? hx : hz, wide = n % 2 ? hz : hx, at = (px, py, pz, ...q) => mul(trs(x, y, z, n * Math.PI / 2), trs(px, py, pz, ...q)), box = (px, py, pz, w, H0, d, col, e = 0, mesh = 'soft') => add(mesh, at(px, py, pz, 0, 0, 0, w, H0, d), ...col, e);       // +z is the street side
    box(0, h / 2 - 1, 0, wide * 2, h + 2, F * 2, c, mat, 'box'); box(0, -0.2, 0, wide * 2 + 0.25, 1.1, F * 2 + 0.25, STONE, -15, 'box');
    if (kind !== 'adobe') for (const s of [-1, 1]) for (const k of [-1, 1]) { if (mat === -9 || mat === -15) for (let i = 0; i < h / 0.5 - 1; i++) box(s * (wide - (i % 2 ? 0.16 : 0.26)), 0.6 + i * 0.5, k * (F - (i % 2 ? 0.26 : 0.16)), i % 2 ? 0.38 : 0.58, 0.44, i % 2 ? 0.58 : 0.38, STONE.map(v => v * (1.1 + (i % 3) * 0.06)), -18); else box(s * wide, h / 2 + 0.2, k * F, 0.2, h - 0.4, 0.2, trim, -5); }
    // A window in the wall q quarter turns round from the front
    const lamp = rnd.chance(0.75), shut = kind === 'cottage' || kind === 'cabin' || kind === 'hut' || (kind === 'adobe' && rnd.chance(0.5)), shutter = hsl(rnd(0, 1), 0.4, 0.34), flowers = !desert && W.biome !== 'arctic';
    const win = (q, u, Y, w = 1.05, H0 = 1.05) => {
      const P = mul(at(0, 0, 0, q * Math.PI / 2), trs(u, Y, q % 2 ? wide : F)), p = (px, py, pz, a, b, d, col, e = 0, pitch = 0, yaw = 0) => add('soft', mul(P, trs(px, py, pz, yaw, pitch, 0, a, b, d)), ...col, e);
      add('box', mul(P, trs(0, 0, 0.01, 0, 0, 0, w, H0, 0.06)), ...(lamp || rnd.chance(0.5) ? glass : [0.08, 0.11, 0.15, -2]));
      for (const s of [-1, 1]) { p(s * w * 0.53, 0, 0.05, 0.11, H0 + 0.2, 0.12, trim, -5); p(0, s * H0 * 0.53, 0.05, w + 0.2, 0.11, 0.12, trim, -5); if (shut) { p(s * (w * 0.5 + 0.34), 0, 0.05, 0.5, H0 + 0.08, 0.05, shutter, -5, 0, s * 0.12); for (let i = -2; i < 3; i++) p(s * (w * 0.5 + 0.34), i * H0 * 0.18, 0.085, 0.4, 0.05, 0.03, shutter.map(v => v * 0.7), 0, 0, s * 0.12); } }
      p(0, 0, 0.045, 0.05, H0, 0.05, trim); p(0, H0 * 0.1, 0.045, w, 0.05, 0.05, trim); p(0, -H0 * 0.53 - 0.08, 0.13, w + 0.34, 0.09, 0.3, mat === -10 ? dark : trim, -5);
      if (flowers && rnd.chance(0.6)) { p(0, -H0 * 0.53 + 0.04, 0.24, w + 0.1, 0.2, 0.24, wood, -5); for (let i = 0; i < 5; i++) { add('leafy', mul(P, trs((i - 2) * w * 0.22, -H0 * 0.53 + 0.2, 0.26, i, 0, 0, 0.16, 0.13, 0.14)), ...W.leaf, -13); add('daisy', mul(P, trs((i - 2) * w * 0.22 + 0.04, -H0 * 0.53 + 0.31, 0.3, i, 0.3, 0, 0.08, 0.12, 0.08)), ...hsl((i * 0.13 + 0.92) % 1, 0.85, 0.62)); } }
      if (kind === 'adobe' || kind === 'brick') p(0, H0 * 0.53 + 0.16, 0.04, w + 0.5, 0.2, 0.14, kind === 'brick' ? STONE : wood, kind === 'brick' ? -18 : -5);
    };
    const levels = h > 5 ? [1.55, h - 1.55] : [1.55];
    for (const Y of levels) { for (const s of [-1, 1]) { win(0, s * wide * 0.6, Y); win(2, s * wide * 0.5, Y, 0.9, 0.95); } for (const q of [1, 3]) if (rnd.chance(0.7)) win(q, rnd(-0.4, 0.4) * F, Y, 0.95, 0.95); } if (levels.length > 1) win(0, 0, levels[1]);
    // The way in
    box(0, 1.05, F + 0.02, 1.4, 2.3, 0.08, [0.06, 0.05, 0.05], 0, 'box'); for (const q of [-1, 1]) box(q * 0.78, 1.1, F + 0.07, 0.18, 2.4, 0.16, trim, -5); box(0, 2.33, F + 0.07, 1.86, 0.2, 0.18, trim, -5);
    if (kind === 'saloon' || kind === 'adobe') for (const q of [-1, 1]) { add('soft', at(q * 0.34, 1.1, F + 0.1, q * 0.3, 0, 0, 0.6, 1.1, 0.06), ...wood, -5); for (let i = -2; i < 3; i++) add('box', at(q * 0.34, 1.1 + i * 0.18, F + 0.14, q * 0.3, 0, 0, 0.44, 0.06, 0.03), ...wood.map(v => v * 1.5)); }
    else { box(0, 1.08, F + 0.06, 1.28, 2.2, 0.08, kind === 'barn' ? dark : sign, -5); for (const q of [-1, 1]) for (const Y of [0.62, 1.55]) box(q * 0.3, Y, F + 0.11, 0.44, 0.7, 0.03, (kind === 'barn' ? dark : sign).map(v => v * 0.75), -5); add('sphere', at(0.5, 1.05, F + 0.15, 0, 0, 0, 0.05), 0.9, 0.7, 0.25, -4); }
    add('cylFar', at(1.12, 2.05, F + 0.14, 0, 0, 0, 0.09, 0.05, 0.09), 0.12, 0.12, 0.14); add('sphere', at(1.12, 1.92, F + 0.16, 0, 0, 0, 0.08, 0.11, 0.08), 1, 0.82, 0.5, 0.35 + night * 0.6); box(0, 0.03, F + 0.75, 1.9, 0.16, 0.5, STONE, -15);
    // The roof
    let top = h;
    if (gable) {
      const R0 = kind === 'hut' ? F * 0.62 : F * 0.78, out = 0.55, run = F + out, up = R0 * run / F, l = hypot(run, up), a = Math.atan2(up, run), snowy = W.biome === 'arctic', tin = kind === 'barn' || (kind === 'hut' && rnd.chance(0.5)), thatch = kind === 'hut' && !tin, rc = snowy ? [0.24, 0.22, 0.24] : tin ? rnd.pick([[0.55, 0.56, 0.58], [0.5, 0.3, 0.22], [0.36, 0.48, 0.44]]) : thatch ? [0.72, 0.58, 0.32] : rnd.pick([[0.5, 0.24, 0.17], [0.3, 0.3, 0.34], [0.42, 0.3, 0.22]]);
      top = h + R0 + 0.15; for (const s of [-1, 1]) {
        add('wedge', at(0, h + R0 / 2, s * F / 2, s > 0 ? 0 : Math.PI, 0, 0, wide * 2 - 0.02, R0, F), ...c, mat); add('box', at(0, h + R0 - up / 2 + 0.1, s * run / 2, 0, s * a, 0, wide * 2 + 0.9, thatch ? 0.34 : 0.16, l + 0.1), ...rc, tin ? -12 : thatch ? -7 : -16);
        if (snowy) { add('soft', at(0, h + R0 - up / 2 + 0.26, s * run / 2, 0, s * a, 0, wide * 2 + 0.8, 0.2, l * 0.96), ...TOP); for (let i = 0; i < 7; i++) { const I = rnd(0.15, 0.45); add('coneFar', at((i - 3) * wide * 0.3, h + R0 - up - I / 2 + 0.02, s * run, 0, Math.PI, 0, 0.045, I, 0.045), 0.85, 0.94, 1, 0.12); } }
        for (const e of [-1, 1]) add('soft', at(e * (wide + 0.44), h + R0 - up / 2 + 0.06, s * run / 2, 0, s * a, 0, 0.09, 0.3, l + 0.12), ...trim, -5); if (!thatch) add('cyl', at(0, h + R0 - up - 0.02, s * (run + 0.04), 0, 0, Math.PI / 2, 0.08, wide * 2 + 0.9, 0.08), ...(tin ? rc : dark), -4);
        for (let i = 1; i < 4; i++) { const w = F * (1 - i / 4), sx = n % 2 ? w : wide, sz = n % 2 ? wide : w; if (s > 0) solid({ box: true, x, z, hx: sx, hz: sz, h: y + h + R0 * i / 4 + 0.15 }); }
      }
      add('cyl', at(0, h + R0 + 0.2, 0, 0, 0, Math.PI / 2, thatch ? 0.26 : 0.13, wide * 2 + 0.95, thatch ? 0.26 : 0.13), ...(snowy ? TOP : rc.map(v => v * 0.8)), thatch ? -7 : 0);
      for (const s of [-1, 1]) { const P = mul(at(0, 0, 0, s * Math.PI / 2), trs(0, h + R0 * 0.36, wide)); add('cyl', mul(P, trs(0, 0, 0, 0, Math.PI / 2, 0, 0.38, 0.1, 0.38)), ...trim, -5); add('cyl', mul(P, trs(0, 0, 0.02, 0, Math.PI / 2, 0, 0.29, 0.1, 0.29)), ...glass); for (const [w, H0] of [[0.05, 0.6], [0.6, 0.05]]) add('box', mul(P, trs(0, 0, 0.08, 0, 0, 0, w, H0, 0.03)), ...trim); }      // round window under the ridge
      if (!thatch) { const u = rnd.pick([-1, 1]) * wide * 0.55, v = -F * 0.4; box(u, h + R0 * 0.75, v, 0.75, R0 + 1.3, 0.75, kind === 'cottage' ? STONE : [0.52, 0.3, 0.24], kind === 'cottage' ? -15 : -9, 'box'); box(u, h + R0 * 1.25 + 0.7, v, 0.95, 0.16, 0.95, STONE, -15); add('tube', at(u, h + R0 * 1.25 + 0.95, v, 0, 0, 0, 0.18, 0.4, 0.18), 0.6, 0.34, 0.24); if (snowy) add('sphere', at(u, h + R0 * 1.25 + 0.8, v, 0, 0, 0, 0.5, 0.12, 0.5), ...TOP); }
      if (kind === 'barn') { box(0, h - 0.4, F + 0.06, 1.5, 1.3, 0.1, dark, -11); for (const s of [-1, 1]) add('soft', at(0, h - 0.4, F + 0.13, 0, 0, s * 0.72, 1.85, 0.12, 0.05), ...trim, -5); add('cyl', at(0, h + 0.75, F + 0.7, 0, Math.PI / 2, 0, 0.07, 1.5, 0.07), ...wood, -5); }
    } else {
      box(0, h, 0, wide * 2 + 0.3, 0.3, F * 2 + 0.3, dark, mat === -11 ? -5 : -10); box(0, h + 0.13, 0, wide * 2 - 0.5, 0.1, F * 2 - 0.5, c.map(v => v * 0.75), -10);
      for (const s of [-1, 1]) { box(s * (wide - 0.05), h + 0.35, 0, 0.3, 0.5, F * 2 + 0.1, c, mat); box(0, h + 0.35, s * (F - 0.05), wide * 2 + 0.1, 0.5, 0.3, c, mat); if (kind === 'adobe') for (let i = -2; i <= 2; i++) if (rnd.chance(0.7)) box(i * wide * 0.45, h + 0.72, s * (F - 0.05), wide * 0.24, 0.3, 0.3, c, -10); }
      if (kind === 'saloon') { box(0, h + 0.85, F, wide * 2 + 0.3, 1.7, 0.25, c.map(v => v * 1.12), -11); box(0, h + 1.75, F, wide * 1.1, 0.4, 0.27, c.map(v => v * 1.12), -11); for (const [w, Y] of [[wide * 2 + 0.6, 1.62], [wide * 1.1 + 0.3, 1.98]]) box(0, h + Y, F + 0.04, w, 0.14, 0.42, trim, -5); box(0, h + 0.8, F + 0.16, wide * 1.45, 0.86, 0.08, trim, -5); box(0, h + 0.8, F + 0.19, wide * 1.35, 0.72, 0.08, sign); for (let i = 0; i < 6; i++) box((i - 2.5) * wide * 0.19, h + 0.8, F + 0.25, wide * 0.11, 0.34 - (i * 7 % 3) * 0.05, 0.03, [0.95, 0.9, 0.75]); for (let i = -4; i <= 4; i++) box(i * wide * 0.24, h - 0.2, F + 0.14, 0.1, 0.32, 0.22, trim, -5); }
      else if (kind === 'brick') for (let i = -5; i <= 5; i++) box(i * wide * 0.18, h - 0.26, F + 0.1, wide * 0.09, 0.24, 0.16, STONE, -18); else for (let i = -2; i <= 2; i++) add('cyl', at(i * wide * 0.4, h - 0.45, F, 0, Math.PI / 2, 0, 0.11, 0.9, 0.11), ...wood, -14);
      if (rnd.chance(0.5)) { const u = rnd(-0.5, 0.5) * wide; add('cyl', at(u, h + 0.75, -F * 0.4, 0, 0, 0, 0.55, 1.1, 0.55), 0.46, 0.3, 0.18, -5); for (const k of [0.45, 1.05]) add('cyl', at(u, h + k, -F * 0.4, 0, 0, 0, 0.57, 0.07, 0.57), 0.25, 0.25, 0.28, -4); }
    }
    // Porch, if there's one: decking, posts with braces, a rail, a rocking chair
    if (kind === 'saloon' || kind === 'barn' ? rnd.chance(0.9) : kind === 'hut' || rnd.chance(0.55)) {
      const pc = kind === 'saloon' || gable ? (W.biome === 'arctic' ? [0.24, 0.22, 0.24] : dark) : sign; add('soft', at(0, 2.75, F + 0.78, 0, 0.14, 0, wide * 2, 0.1, 1.7), ...pc, gable ? -16 : -11); if (W.biome === 'arctic') add('soft', at(0, 2.86, F + 0.78, 0, 0.14, 0, wide * 1.96, 0.14, 1.6), ...TOP); box(0, 0.06, F + 0.85, wide * 2, 0.2, 1.6, wood, -11);
      for (const q of [-1, 1]) { box(q * (wide - 0.15), 1.35, F + 1.5, 0.15, 2.6, 0.15, trim, -5); add('soft', at(q * (wide - 0.42), 2.36, F + 1.5, 0, 0, q * 0.78, 0.08, 0.75, 0.08), ...trim, -5); box(q * (wide * 0.5 + 0.55), 0.95, F + 1.5, wide - 1.25, 0.08, 0.1, trim, -5); for (let i = 0; i < 5; i++) box(q * (1.2 + i * (wide - 1.45) / 4), 0.55, F + 1.5, 0.05, 0.78, 0.05, trim); }
      const u = rnd.pick([-1, 1]) * wide * 0.55; box(u, 0.55, F + 0.6, 0.55, 0.07, 0.5, wood, -5); add('soft', at(u, 0.95, F + 0.38, 0, -0.2, 0, 0.55, 0.8, 0.06), ...wood, -5); for (const q of [-1, 1]) add('soft', at(u + q * 0.25, 0.32, F + 0.6, 0, 0, 0, 0.05, 0.5, 0.5), ...wood, -5);
    }
    const back = rnd(0, 1); if (back < 0.4) { for (let i = 0; i < 12; i++) add('cyl', at((i % 4 - 1.5) * 0.3 + (Math.floor(i / 4) % 2) * 0.12 + wide * 0.35, 0.25 + Math.floor(i / 4) * 0.26, -F - 0.4, 0, Math.PI / 2, 0, 0.14, 0.7, 0.14), 0.46 + (i % 3) * 0.05, 0.33, 0.21, -14); }      // firewood
    else if (back < 0.7) { add('cyl', at(-wide * 0.7, 0.6, -F - 0.45, 0, 0, 0, 0.36, 1.1, 0.36), 0.42, 0.29, 0.18, -5); for (const k of [0.3, 0.9]) add('cyl', at(-wide * 0.7, k, -F - 0.45, 0, 0, 0, 0.375, 0.06, 0.375), 0.25, 0.25, 0.28, -4); add('cyl', at(-wide * 0.7, h / 2 + 0.6, -F - 0.12, 0, 0, 0, 0.05, h - 1.2, 0.05), 0.4, 0.42, 0.45, -4); }
    solid({ box: true, x, z, hx, hz, h: y + h + 0.15 });
    for (let i = rnd.int(0, 3); i > 0; i--) {             // barrels and crates to hide behind
      const s = rnd(0.4, 0.6), P = at(rnd(-wide, wide), 0, F + rnd(2.2, 3.4)), X = P[12], Z = P[14], Y = terrain(X, Z), n0 = scenery.length; if (!free(X, Z, 0.7)) continue;
      if (rnd.chance(0.5)) { add('cyl', trs(X, Y + s, Z, 0, 0, 0, s * 0.74, s * 2.1, s * 0.74), 0.46, 0.3, 0.18, -5); add('cyl', trs(X, Y + s, Z, 0, 0, 0, s * 0.81, s * 1.1, s * 0.81), 0.46, 0.3, 0.18, -5); for (const k of [0.2, 0.62, 1.38, 1.82]) add('cyl', trs(X, Y + s * k, Z, 0, 0, 0, s * (k > 0.5 && k < 1.5 ? 0.84 : 0.77), 0.07, s * (k > 0.5 && k < 1.5 ? 0.84 : 0.77)), 0.24, 0.24, 0.27, -4); prop('light', n0, solid({ x: X, z: Z, r: s * 0.8, h: Y + s * 2 })); }
      else { crate(X, Y, Z, s); prop('light', n0, solid({ box: true, x: X, z: Z, hx: s, hz: s, h: Y + s * 2.05 })); }
    }
    return true;
  };
  function crate(X, Y, Z, s, c = [0.6, 0.44, 0.27]) {
    add('box', trs(X, Y + s, Z, 0, 0, 0, s * 1.94, s * 2, s * 1.94), ...c, -11); const d = c.map(v => v * 0.68), w = s * 0.26;
    for (const a of [-1, 1]) { for (const b of [-1, 1]) { add('soft', trs(X + a * s * 0.9, Y + s, Z + b * s * 0.9, 0, 0, 0, w, s * 2.05, w), ...d, -5); add('soft', trs(X, Y + s + a * s * 0.9, Z + b * s * 0.93, 0, 0, 0, s * 2, w, w * 0.8), ...d, -5); add('soft', trs(X + b * s * 0.93, Y + s + a * s * 0.9, Z, 0, 0, 0, w * 0.8, w, s * 2), ...d, -5); } add('soft', trs(X, Y + s, Z + a * s * 0.96, 0, 0, a * 0.78, s * 2.3, w * 0.8, w * 0.4), ...d, -5); add('soft', trs(X + a * s * 0.96, Y + s, Z, 0, a * 0.78, 0, w * 0.4, w * 0.8, s * 2.3), ...d, -5); }
  }
  const tower = (x, z) => {
    if (!free(x, z, 2)) return false;
    const y = terrain(x, z), wood = [0.4, 0.28, 0.19], mill = rnd.chance(0.5), q = rnd(0, TAU), top = mill ? 8 : 5.4, n0 = scenery.length;
    for (const a of [-1, 1]) for (const b of [-1, 1]) add('cyl', between([x + a * 1.4, y - 0.4, z + b * 1.4], [x + a * (mill ? 0.25 : 1.05), y + top, z + b * (mill ? 0.25 : 1.05)], 0.11), ...wood);
    for (const k of [1.6, 3.4]) add('box', trs(x, y + k, z, 0, 0, 0, 2.3 - k * (mill ? 0.27 : 0.1), 0.12, 2.3 - k * (mill ? 0.27 : 0.1)), ...wood);
    if (mill) { const M = trs(x, y + top, z, q); for (let i = 0; i < 10; i++) add('box', mul(M, mul(trs(0, 0, 0.5, 0, 0, i / 10 * TAU), trs(0, 0.85, 0, 0.4, 0, 0, 0.34, 1.3, 0.04))), 0.75, 0.74, 0.7); add('sphere', mul(M, trs(0, 0, 0.5, 0, 0, 0, 0.2)), 0.5, 0.2, 0.15); add('box', mul(M, trs(0, 0, -0.9, 0, 0, 0, 0.05, 0.8, 1)), 0.7, 0.2, 0.15); }
    else { add('cyl', trs(x, y + 6.7, z, 0, 0, 0, 1.6, 2.6, 1.6), 0.5, 0.36, 0.25); for (const k of [5.8, 7.5]) add('cyl', trs(x, y + k, z, 0, 0, 0, 1.64, 0.1, 1.64), 0.22, 0.22, 0.24); add('cone', trs(x, y + 8.5, z, 0, 0, 0, 1.8, 1.1, 1.8), 0.4, 0.2, 0.15); }
    prop('rock', n0, solid({ x, z, r: 1.5, h: y + top, tall: true })); return true;
  };
  // The city: a grid of blocks. The ground shader paints the streets, and glow -3 gives a box its windows.
  const downtown = () => {
    W.parks = [];
    const { every: E, half, path } = W.city, L = E / 2 - half - path, U = 2.4, FLOOR = 3.2, night = W.stars > 0 ? 0.95 : 0.2, lamps = W.stars > 0 ? 1 : 0.15, STEEL = [0.2, 0.21, 0.24], n = W.mix ? 3 : Math.ceil(A / E);
    const cube = (x, y, z, w, h, d, c, e) => add('box', trs(x, y + h / 2, z, 0, 0, 0, w, h, d), ...c, e), neon = () => hsl(rnd(0, 1), 0.85, 0.58);
    const paint = () => { const k = rnd(0.85, 1.12); return rnd.pick([[0.5, 0.27, 0.21], [0.62, 0.55, 0.46], [0.42, 0.44, 0.48], [0.27, 0.31, 0.38], [0.72, 0.7, 0.66], [0.36, 0.25, 0.22], [0.24, 0.36, 0.42]]).map(v => v * k); };
    // Corners in metres, `sides` the ones with shops on: [[x, z] outward directions]
    const rise = (x0, x1, z0, z1, floors, sides) => {
      x0 = Math.ceil(x0 / U - 0.01) * U; z0 = Math.ceil(z0 / U - 0.01) * U; x1 = Math.floor(x1 / U + 0.01) * U; z1 = Math.floor(z1 / U + 0.01) * U;      // whole windows only
      { const lid = (W.lid(Math.max(Math.abs(x0), Math.abs(x1)), Math.max(Math.abs(z0), Math.abs(z1))) - 9) / FLOOR; floors = Math.max(2, Math.min(floors, Math.floor(lid > 14 ? lid - 6 : Math.min(8, lid)))); }       // nothing pokes through the glass
      let hx = (x1 - x0) / 2, hz = (z1 - z0) / 2; const x = (x0 + x1) / 2, z = (z0 + z1) / 2; if (hx < 2 || hz < 2 || !W.fits(x, z, hx + 0.4, hz + 0.4)) return false;
      const y = terrain(x, z), c = paint(), dark = c.map(v => v * 0.55), h = floors * FLOOR + 0.8, shop = rnd.pick([STEEL, dark, c.map(v => v * 0.8)]);
      cube(x, y - 1, z, hx * 2, h + 1, hz * 2, c, -3); cube(x, y - 1, z, hx * 2 + 0.3, 4.6, hz * 2 + 0.3, shop, rnd.pick([-15, -9, -4, -18])); cube(x, y + h - 0.2, z, hx * 2 + 0.5, 0.5, hz * 2 + 0.5, dark, -18);
      // No two fronts alike: piers, string courses, balconies, a fire escape, air-conditioning, a heavy cornice, corner turrets
      const look = rnd(0, 1), pale = rnd.pick([c.map(v => Math.min(1, v * 1.3)), [0.74, 0.71, 0.64], dark]), walls = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([sx, sz]) => ({ s: [sx, sz], w: sx ? hz : hx, at: (u, Y, out, ...q) => mul(trs(x + sx * hx, y, z + sz * hz, Math.atan2(sx, sz)), trs(u, Y, out, ...q)) })), slab = (M, w, H0, d, col, e = 0, mesh = 'box') => add(mesh, mul(M, trs(0, 0, 0, 0, 0, 0, w, H0, d)), ...col, e);
      cube(x, y + 3.62, z, hx * 2 + 0.6, 0.22, hz * 2 + 0.6, pale, -18);
      for (const { s, w, at } of walls) {
        if (look < 0.38) for (let u = -w; u <= w + 0.01; u += U * 2) slab(at(u, 3.8 + (h - 3.8) / 2, 0.08), 0.5, h - 3.8, 0.36, pale, -18);
        if (look > 0.3 && look < 0.75) for (let k = 2; k < floors; k += look < 0.5 ? 3 : 2) slab(at(0, k * FLOOR + 0.55, 0.06), w * 2 + 0.3, 0.2, 0.3, pale, -18);
        if (look > 0.55 && w > 3.5) for (let k = 1; k < Math.min(floors, 9); k++) for (let u = -w + U * 1.5; u < w - U; u += U * 2) if (rnd.chance(0.55)) { const Y = k * FLOOR + 1.02; slab(at(u, Y, 0.55), U * 0.94, 0.12, 1.1, pale, -18); slab(at(u, Y + 0.9, 1.06), U * 0.94, 0.06, 0.06, STEEL, -4); for (const q of [-1, 1]) { slab(at(u + q * U * 0.45, Y + 0.45, 1.06), 0.05, 0.9, 0.05, STEEL, -4); slab(at(u + q * U * 0.45, Y + 0.9, 0.55), 0.05, 0.05, 1.1, STEEL, -4); } slab(at(u, Y + 0.45, 1.06), U * 0.86, 0.72, 0.02, look > 0.8 ? [0.5, 0.62, 0.68] : STEEL, look > 0.8 ? -2 : -4); if (rnd.chance(0.35)) for (let i = -1; i < 2; i++) add('leafyFar', at(u + i * 0.55, Y + 0.35, 0.8, i, 0, 0, 0.32, 0.36, 0.24), ...W.leaf, -13); }
        for (let i = Math.round(w * 0.6); i > 0; i--) if (rnd.chance(0.45)) { const u = (Math.floor(rnd(-w / U, w / U)) + 0.5) * U, Y = rnd.int(1, Math.min(floors - 1, 8)) * FLOOR + 1.1; if (Math.abs(u) < w - 0.6) { slab(at(u, Y, 0.22), 0.9, 0.55, 0.5, [0.66, 0.68, 0.7]); slab(at(u, Y, 0.48), 0.74, 0.4, 0.03, [0.3, 0.31, 0.34]); } }
        // At street level, where there's no shop: shutters, grilles, doors out the back, posters and pipes
        if (w > 2.2 && !sides.some(q => q[0] === s[0] && q[1] === s[1])) { const m = Math.max(1, Math.floor(w * 2 / 3.4)); for (let i = 0; i < m; i++) { const u = (i + 0.5) / m * w * 2 - w, j = Math.abs(Math.round(x * 3 + z * 7 + u * 5)) % 6, GREY = [0.56, 0.58, 0.6], put = (du, Y, o, a, b, d, col, e, mesh) => slab(at(u + du, Y, 0.15 + o), a, b, d, col, e, mesh);
          if (j < 2) { put(0, 1.35, 0.03, 2.5, 2.5, 0.06, j ? GREY : dark, -4); for (let q = 0; q < 9; q++) put(0, 0.3 + q * 0.27, 0.07, 2.4, 0.05, 0.03, j ? GREY.map(v => v * 0.7) : STEEL, -4); put(0, 2.68, 0.1, 2.7, 0.26, 0.22, STEEL, -4); }
          else if (j === 2) { put(0, 1.12, 0.03, 1.05, 2.2, 0.06, [0.2, 0.28, 0.26], -4); put(0, 2.28, 0.05, 1.3, 0.12, 0.14, pale, -18); put(0.36, 1.1, 0.09, 0.05, 0.16, 0.06, GREY, -4); put(0, 2.55, 0.12, 0.3, 0.1, 0.2, STEEL, -4); put(0, 2.5, 0.12, 0.24, 0.03, 0.14, [1, 0.86, 0.6], night); put(0, 0.05, 0.25, 1.4, 0.1, 0.5, [0.5, 0.5, 0.5], -18); }
          else if (j === 3) { put(0, 1.75, 0.01, 1.7, 1.1, 0.04, [0.05, 0.07, 0.09], -2); put(0, 1.14, 0.08, 1.95, 0.1, 0.2, pale, -18); for (let q = -3; q <= 3; q++) put(q * 0.25, 1.75, 0.07, 0.04, 1.15, 0.04, STEEL, -4); }
          else if (j === 4) for (let q = 0; q < 3; q++) { put(q * 0.72 - 0.72, 1.6 + (q % 2) * 0.1, 0.01, 0.62, 0.9, 0.02, [0.88, 0.85, 0.78]); put(q * 0.72 - 0.72, 1.68 + (q % 2) * 0.1, 0.02, 0.52, 0.56, 0.02, [[0.75, 0.2, 0.15], [0.14, 0.33, 0.52], [0.9, 0.62, 0.15]][(q + i) % 3]); }
          else { for (const q of [-0.1, 0.1]) put(q, 1.8, 0.07, 0.1, 3.6, 0.1, STEEL, -4); put(0.8, 0.5, 0.05, 0.8, 0.5, 0.06, STEEL, -4); for (let q = 0; q < 4; q++) put(0.8, 0.34 + q * 0.11, 0.09, 0.7, 0.05, 0.03, GREY, -4); } } }
        slab(at(0, h - 0.6, 0.2), w * 2 + 0.7, 0.34, 0.5, pale, -18); if (look < 0.6) for (let u = -w + 0.4; u < w; u += 0.95) slab(at(u, h - 0.95, 0.18), 0.3, 0.42, 0.42, pale, -18);
      }
      if (floors > 3 && floors < 12 && rnd.chance(0.5)) {              // a zigzag of iron stairs down one side
        const { w, at } = rnd.pick(walls), u = rnd(-0.4, 0.4) * w, RUST = rnd.pick([[0.3, 0.17, 0.12], STEEL, [0.16, 0.24, 0.2]]);
        for (let k = 1; k < floors; k++) { const Y = k * FLOOR + 1, s = k % 2 ? 1 : -1; slab(at(u, Y, 0.65), 3.8, 0.07, 1.15, RUST, -4); slab(at(u, Y + 0.95, 1.2), 3.8, 0.05, 0.05, RUST, -4); slab(at(u, Y + 0.5, 1.2), 3.8, 0.04, 0.04, RUST, -4); for (let i = -2; i <= 2; i++) slab(at(u + i * 0.94, Y + 0.48, 1.2), 0.045, 0.95, 0.045, RUST, -4); if (k < floors - 1) for (const o of [0.35, 0.95]) add('box', at(u, Y + FLOOR / 2, o, 0, 0, s * 0.86, 4.1, 0.12, 0.06), ...RUST, -4); if (k < floors - 1) for (let i = -4; i <= 4; i++) slab(at(u + i * 0.29, Y + FLOOR / 2 + i * s * 0.335, 0.65), 0.28, 0.04, 0.6, RUST, -4); }
      }
      if (floors < 9 && rnd.chance(0.22)) for (const a of [-1, 1]) { add('cyl', trs(x + a * hx, y + h * 0.55 + 1.9, z + hz, 0, 0, 0, 1.15, h * 0.9 - 3.4, 1.15), ...pale, -18); for (let k = 1; k < floors; k++) add('cyl', trs(x + a * hx, y + k * FLOOR + 2, z + hz, 0, 0, 0, 1.17, 1.3, 1.17), 0.07, 0.1, 0.14, -2); add('cone', trs(x + a * hx, y + h + 1.15, z + hz, 0, 0, 0, 1.4, 2.3, 1.4), ...rnd.pick([[0.3, 0.5, 0.42], [0.32, 0.2, 0.18]]), -4); }      // turrets with copper hats
      solid({ box: true, x, z, hx: hx + 0.1, hz: hz + 0.1, h: y + h + 0.3 });
      for (const [sx, sz] of sides) {
        const w = sx ? hz : hx, at = (u, Y, out, ...q) => mul(trs(x + sx * hx, y, z + sz * hz, Math.atan2(sx, sz)), trs(u, Y, out, ...q)), sign = neon(), door = rnd.pick([-1, 1]) * w * 0.55;
        add('box', at(-Math.sign(door) * w * 0.28, 1.45, 0.15, 0, 0, 0, w * 1.1, 1.9, 0.1), 1, 0.86, 0.6, night * 0.85); add('box', at(door, 1.2, 0.15, 0, 0, 0, 1.5, 2.4, 0.12), 0.05, 0.06, 0.08, -2);
        { const u0 = -Math.sign(door) * w * 0.28, sw = w * 1.1, n = Math.max(2, Math.round(sw / 1.5)); for (let i = 0; i <= n; i++) slab(at(u0 + (i / n - 0.5) * sw, 1.45, 0.22), 0.09, 2.05, 0.1, STEEL, -4); for (const Y of [0.45, 2.42]) slab(at(u0, Y, 0.22), sw + 0.1, 0.1, 0.12, STEEL, -4); slab(at(u0, 0.2, 0.2), sw + 0.1, 0.45, 0.16, sign, -18); for (let i = 0; i < n; i++) { const X = u0 + ((i + 0.5) / n - 0.5) * sw, q = rnd.int(0, 2); if (q === 0) { add('capsule', at(X, 1.15, 0.22, 0, 0, 0, 0.2, 1, 0.08), ...neon()); add('sphereFar', at(X, 1.78, 0.22, 0, 0, 0, 0.12, 0.15, 0.06), 0.85, 0.68, 0.55); } else for (let j = 0; j < 3; j++) add(q > 1 ? 'soft' : 'sphereFar', at(X + (j - 1) * 0.36, 0.72 + (j % 2) * 0.12, 0.22, 0, 0, 0, 0.24, 0.3, 0.06), ...hsl(rnd(0, 1), 0.6, 0.5)); }
          for (const q of [-1, 1]) { slab(at(door + q * 0.82, 1.25, 0.2), 0.14, 2.55, 0.2, pale, -18); slab(at(door + q * 0.08, 1.15, 0.24), 0.04, 0.7, 0.05, [0.8, 0.8, 0.84], -4); } slab(at(door, 2.52, 0.2), 1.8, 0.14, 0.2, pale, -18); slab(at(door, 0.06, 0.5), 1.9, 0.12, 0.7, [0.5, 0.5, 0.5], -18); }
        add('box', at(0, 3.05, 0.2, 0, 0, 0, w * rnd(1, 1.7), 0.7, 0.16), ...sign, night * 0.8); if (rnd.chance(0.6)) add('box', at(-Math.sign(door) * w * 0.28, 2.6, 0.75, 0, 0.22, 0, w * 1.15, 0.1, 1.3), ...hsl(rnd(0, 1), 0.6, 0.4));
        if (floors > 3 && rnd.chance(0.4)) { const t = rnd(3, Math.min(9, h - 6)); add('box', at(rnd.pick([-1, 1]) * (w - 0.5), 4.6 + t / 2, 0.75, 0, 0, 0, 0.22, t, 1.1), ...STEEL); const m = scenery[scenery.length - 1][1]; add('box', mul(m, trs(0, 0, 0, 0, 0, 0, 1.25, 0.94, 0.8)), ...sign, night); }
      }
      let top = y + h + 0.3;
      if (floors > 8 && Math.min(hx, hz) > U * 2.4 && rnd.chance(0.7)) {                // steps in towards the top
        const up = rnd.int(2, 5) * FLOOR; hx -= U; hz -= U;
        cube(x, top - 0.3, z, hx * 2, up, hz * 2, c, -3); cube(x, top - 0.3 + up, z, hx * 2 + 0.4, 0.4, hz * 2 + 0.4, dark); top += up + 0.1; solid({ box: true, x, z, hx: hx + 0.1, hz: hz + 0.1, h: top });
        const crown = rnd(0, 1); if (crown < 0.3) { const q = Math.min(hx, hz); for (const s of [0, 1, 2, 3]) add('wedge', trs(x + [0, 1, 0, -1][s] * q * 0.45, top + q * 0.5, z + [1, 0, -1, 0][s] * q * 0.45, s * Math.PI / 2, 0, 0, q * 0.9, q, q * 0.9), ...rnd.pick([[0.3, 0.5, 0.42], dark]), -4); add('spike', trs(x, top + q * 1.3, z, 0, 0, 0, 0.4, q * 1.4, 0.4), ...STEEL, -4); } else if (crown < 0.5) { const q = Math.min(hx, hz) * 0.8; add('cyl', trs(x, top + 0.6, z, 0, 0, 0, q * 1.04, 1.2, q * 1.04), ...pale, -18); add('sphere', trs(x, top + 1.2, z, 0, 0, 0, q, q * 0.75, q), 0.3, 0.5, 0.42, -4); add('spike', trs(x, top + 1.4 + q * 0.75, z, 0, 0, 0, 0.2, 1.8, 0.2), 0.8, 0.65, 0.25, -4); }
      } else if (rnd.chance(0.4)) {                      // a roof garden
        for (const a of [-1, 1]) for (const b of [-1, 1]) if (rnd.chance(0.7)) { const X = x + a * hx * 0.62, Z = z + b * hz * 0.62; cube(X, top - 0.1, Z, hx * 0.5, 0.5, hz * 0.5, [0.45, 0.32, 0.2], -11); for (let i = 0; i < 4; i++) add('leafy', trs(X + rnd(-0.18, 0.18) * hx, top + 0.65, Z + rnd(-0.18, 0.18) * hz, i, 0, 0, 0.7, 0.6, 0.7), ...W.leaf.map(v => v * rnd(0.8, 1.25)), -13); }
      } else if (rnd.chance(0.3)) { const s = rnd.pick([-1, 1]), col = neon(); for (const q of [-1, 0, 1]) cube(x + q * hx * 0.6, top - 0.2, z + s * hz * 0.6, 0.14, 3.6, 0.14, STEEL, -4); cube(x, top + 1.2, z + s * hz * 0.6, hx * 1.5, 2.3, 0.2, [0.1, 0.1, 0.12]); cube(x, top + 1.32, z + s * hz * 0.6, hx * 1.42, 2.06, 0.26, col, night * 0.7); for (let i = 0; i < 5; i++) cube(x + (i - 2) * hx * 0.24, top + 1.9, z + s * hz * 0.6, hx * 0.14, 0.9 - (i * 7 % 3) * 0.2, 0.32, [1, 1, 0.96], night); }
      const kit = rnd(0, 1), X = x + rnd(-0.4, 0.4) * hx, Z = z + rnd(-0.4, 0.4) * hz;
      if (kit < 0.35) { for (const a of [-1, 1]) for (const b of [-1, 1]) cube(X + a * 0.8, top, Z + b * 0.8, 0.14, 1.6, 0.14, STEEL); add('cyl', trs(X, top + 2.7, Z, 0, 0, 0, 1.3, 2.3, 1.3), 0.44, 0.31, 0.21); add('cone', trs(X, top + 4.3, Z, 0, 0, 0, 1.45, 0.9, 1.45), 0.3, 0.2, 0.14); solid({ x: X, z: Z, r: 1.3, h: top + 3.85 }); }
      else if (kit < 0.75) { cube(X, top, Z, 2.2, 1.1, 1.6, [0.62, 0.64, 0.67]); add('cyl', trs(X, top + 1.15, Z, 0, 0, 0, 0.6, 0.12, 0.6), ...STEEL); solid({ box: true, x: X, z: Z, hx: 1.1, hz: 0.8, h: top + 1.1 }); }
      if (floors > 9) { add('cyl', trs(x, top + 3.5, z, 0, 0, 0, 0.09, 7, 0.09), ...STEEL); add('sphere', trs(x, top + 7, z, 0, 0, 0, 0.25), 1, 0.15, 0.1, 1); }
      return true;
    };
    const small = (x, z, hx, hz, h, make, kind, H) => { if (!W.fits(x, z, hx, hz) || blocked(x, terrain(x, z) + 0.3, z)) return false; const y = terrain(x, z), n0 = scenery.length; make(y); const o = { box: true, x, z, hx, hz, h: y + (h || H) }; if (h) solid(o); if (kind) prop(kind, n0, o); return true; };
    const bench = (x, z, q) => small(x, z, 0.8, 0.8, 0, y => { const M = trs(x, y, z, q); add('box', mul(M, trs(0, 0.48, 0, 0, 0, 0, 1.9, 0.08, 0.5)), 0.45, 0.3, 0.18); add('box', mul(M, trs(0, 0.82, -0.25, 0, -0.15, 0, 1.9, 0.4, 0.07)), 0.45, 0.3, 0.18); for (const s of [-1, 1]) add('box', mul(M, trs(s * 0.75, 0.22, 0, 0, 0, 0, 0.1, 0.46, 0.46)), ...STEEL); }, 'light', 1);
    const tree = (x, z, s = rnd(0.75, 1.05)) => { if (!W.fits(x, z, 0.6, 0.6)) return; const n0 = scenery.length, o = tall[rnd.chance(0.6) ? W.flora : B.second](x, z, s); prop('tree', n0, solid({ x, z, r: o.r, h: terrain(x, z) + o.h, tall: true })); };
    // Things on the pavement. q turns them to face the road.
    const kerb = [
      (x, z) => small(x, z, 0.3, 0.3, 0.95, y => { add('cyl', trs(x, y + 0.4, z, 0, 0, 0, 0.2, 0.8, 0.2), 0.85, 0.12, 0.08); add('sphere', trs(x, y + 0.82, z, 0, 0, 0, 0.21), 0.85, 0.12, 0.08); add('cyl', trs(x, y + 0.56, z, 0, 0, Math.PI / 2, 0.1, 0.6, 0.1), 0.9, 0.75, 0.2); }, 'hydrant'),
      (x, z) => small(x, z, 0.36, 0.36, 1.05, y => { cube(x, y, z, 0.66, 0.95, 0.66, [0.14, 0.24, 0.2]); cube(x, y + 0.95, z, 0.74, 0.1, 0.74, STEEL); add('sphereFar', trs(x + 0.5, y + 0.2, z + 0.3, 0, 0, 0, 0.32, 0.28, 0.3), 0.08, 0.08, 0.1); }, 'light'),
      (x, z, q) => bench(x, z, q),
      (x, z, q) => small(x, z, 0.55, 0.55, 2.6, y => { const c = [0.78, 0.07, 0.07], M = trs(x, y, z, q); add('box', mul(M, trs(0, 1.25, 0, 0, 0, 0, 1.05, 2.5, 1.05)), ...c); for (const [a, b, r] of [[0.5, 0, 1], [-0.5, 0, 1], [0, 0.5, 0]]) add('box', mul(M, trs(a * 1.06, 1.25, b * 1.06, 0, 0, 0, r ? 0.04 : 0.78, 1.8, r ? 0.78 : 0.04)), 0.6, 0.72, 0.75, -2); add('box', mul(M, trs(0, 2.35, 0.54, 0, 0, 0, 0.8, 0.18, 0.04)), 1, 0.96, 0.85, night); add('sphere', mul(M, trs(0, 2.5, 0, 0, 0, 0, 0.5, 0.16, 0.5)), ...c); }, 'bulky'),
      (x, z, q) => small(x, z, 0.4, 0.4, 1.4, y => { const M = trs(x, y, z, q); add('cyl', mul(M, trs(0, 0.65, 0, 0, 0, 0, 0.34, 1.3, 0.34)), 0.1, 0.2, 0.5); add('sphere', mul(M, trs(0, 1.3, 0, 0, 0, 0, 0.38, 0.16, 0.38)), 0.1, 0.2, 0.5); add('box', mul(M, trs(0, 1.05, 0.33, 0, 0, 0, 0.36, 0.06, 0.06)), 0.02, 0.02, 0.03); }, 'light'),
      (x, z) => tree(x, z, rnd(0.6, 0.8)), (x, z) => tree(x, z, rnd(0.6, 0.8)),
      (x, z, q) => small(x, z, 1.2, 1.2, 0, y => { const M = trs(x, y, z, q); add('box', mul(M, trs(0, 1.25, -0.7, 0, 0, 0, 3.6, 2.1, 0.06)), 0.55, 0.68, 0.74, -2); add('box', mul(M, trs(0, 2.45, -0.1, 0, 0, 0, 3.9, 0.12, 1.6)), ...STEEL); for (const s of [-1, 1]) add('box', mul(M, trs(s * 1.8, 1.2, -0.7, 0, 0, 0, 0.1, 2.5, 0.1)), ...STEEL); add('box', mul(M, trs(1.8, 1.3, 0, 0, 0, 0, 0.12, 1.8, 1.1)), ...neon(), night); add('box', mul(M, trs(-0.3, 0.5, -0.4, 0, 0, 0, 2.2, 0.07, 0.4)), 0.8, 0.2, 0.15); }, 'bulky', 2.5)
    ];
    const plots = {
      tower(x, z, far) { const k = Math.round(rnd(9, 18) * (1.25 - far * 0.6)); return rise(x - L, x + L, z - L, z + L, k, [[1, 0], [-1, 0], [0, 1], [0, -1]]) || plots.row(x, z, far); },
      row(x, z, far) {                                   // four corners, with alleys between them
        let any = false; const cut = () => rnd(1.4, 2.4);
        for (const a of [-1, 1]) for (const b of [-1, 1]) {
          const g = cut(), k = cut(), floors = Math.max(2, Math.round(rnd(2.6, 8) * (1.2 - far * 0.4)));
          any = rise(Math.min(x + a * g, x + a * L), Math.max(x + a * g, x + a * L), Math.min(z + b * k, z + b * L), Math.max(z + b * k, z + b * L), floors, [[a, 0], [0, b]]) || any;
        }
        for (let i = rnd.int(0, 2); i > 0; i--) { const q = rnd(-L + 3, L - 3), along = rnd.chance(0.5), X = x + (along ? q : 0), Z = z + (along ? 0 : q), c = rnd.pick([[0.14, 0.36, 0.22], [0.2, 0.28, 0.42], [0.45, 0.24, 0.14]]); small(X, Z, 0.9, 0.9, 1.3, y => { cube(X, y, Z, 1.7, 1.15, 1.7, c); cube(X, y + 1.15, Z, 1.8, 0.12, 1.8, STEEL); add('sphereFar', trs(X + 0.3, y + 1.35, Z, 0, 0, 0, 0.45, 0.35, 0.4), 0.08, 0.08, 0.1); }, 'bulky'); }
        return any;
      },
      park(x, z) {
        const y = terrain(x, z); if (!W.pads.some(p => hypot(p.x - x, p.z - z) < 5)) { W.parks.push({ x, z, r: L }); cube(x, y - 1, z, L * 2, 1.07, L * 2, TOP); for (const a of [0, 1]) cube(x, y - 1, z, a ? 2.4 : L * 2, 1.1, a ? L * 2 : 2.4, [0.6, 0.53, 0.42]); }
        small(x, z, 3, 3, 0, Y => { add('cyl', trs(x, Y + 0.3, z, 0, 0, 0, 3, 0.7, 3), 0.62, 0.6, 0.57); add('cyl', trs(x, Y + 0.62, z, 0, 0, 0, 2.7, 0.1, 2.7), 0.2, 0.5, 0.62, -2); add('cyl', trs(x, Y + 1.2, z, 0, 0, 0, 0.35, 1.8, 0.35), 0.62, 0.6, 0.57); add('cyl', trs(x, Y + 2, z, 0, 0, 0, 1.2, 0.18, 1.2), 0.62, 0.6, 0.57); add('sphere', trs(x, Y + 2.6, z, 0, 0, 0, 0.42, 0.6, 0.38), 0.3, 0.5, 0.42); add('sphere', trs(x, Y + 3.3, z, 0, 0, 0, 0.27), 0.3, 0.5, 0.42); add('cone', trs(x, Y + 3.28, z + 0.33, 0, Math.PI / 2, 0, 0.08, 0.3, 0.08), 0.3, 0.5, 0.42); for (const s of [-1, 1]) add('sphere', trs(x + s * 0.45, Y + 2.6, z, 0, 0, s * 0.5, 0.1, 0.42, 0.2), 0.3, 0.5, 0.42); solid({ x, z, r: 3, h: Y + 0.66 }); solid({ x, z, r: 0.5, h: Y + 3.5, tall: true }); });
        for (let i = 0; i < 8; i++) { const a = rnd.pick([-1, 1]) * rnd(4.5, L - 1.5), b = rnd.pick([-1, 1]) * rnd(4.5, L - 1.5); if (!around(x + a, z + b).some(s => hypot(s.x - x - a, s.z - z - b) < 3)) tree(x + a, z + b, rnd(0.8, 1.3)); }
        for (const a of [-1, 1]) { bench(x + a * 6, z + 1.9, Math.PI); bench(x - 1.9, z + a * 6, Math.PI / 2); } return true;
      },
      yard(x, z) {                                       // shipping containers, some of them stacked
        for (let i = 0; i < 7; i++) {
          const along = rnd.chance(0.5), X = x + rnd(-L + 3.2, L - 3.2), Z = z + rnd(-L + 3.2, L - 3.2), hx = along ? 3 : 1.25, hz = along ? 1.25 : 3; if (around(X, Z).some(s => Math.abs(s.x - X) < hx + (s.hx || s.r) + 1.3 && Math.abs(s.z - Z) < hz + (s.hz || s.r) + 1.3)) continue;
          const two = rnd.chance(0.35); small(X, Z, hx, hz, two ? 5.2 : 2.6, y => { for (let k = 0; k <= +two; k++) { const c = rnd.pick([[0.72, 0.24, 0.14], [0.14, 0.34, 0.56], [0.2, 0.46, 0.34], [0.85, 0.6, 0.16], [0.6, 0.6, 0.62]]); cube(X, y + k * 2.6, Z, hx * 2, 2.6, hz * 2, c); for (const Y of [0, 2.42]) cube(X, y + k * 2.6 + Y, Z, hx * 2 + 0.1, 0.18, hz * 2 + 0.1, c.map(v => v * 0.6)); for (const s of [-0.6, 0, 0.6]) cube(X + (along ? s * hx : 0), y + k * 2.6 + 0.2, Z + (along ? 0 : s * hz), along ? 0.14 : hx * 2 + 0.08, 2.2, along ? hz * 2 + 0.08 : 0.14, c.map(v => v * 0.8)); } });
        } return true;
      }
    };
    for (let i = -n; i < n; i++) for (let j = -n; j < n; j++) {
      const x = (i + 0.5) * E, z = (j + 0.5) * E, far = hypot(x, z) / (W.mix ? 185 : A); if (far > 1.02) continue;
      const kind = rnd(0, 1), on = W.sites.find(s => s.grand ? siteGap(s, x, z) < 0 : s.x === x && s.z === z), Y0 = on && terrain(x, z); if (on?.grand) continue;
      if (on) { const mud = on.kind === 'crane', c = mud ? [0.4, 0.33, 0.25] : [0.44, 0.44, 0.43]; cube(x, Y0 - 1, z, L * 2, 1.05, L * 2, c, mud ? -18 : -15); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) cube(x + a * (L - 0.15), Y0 - 1, z + b * (L - 0.15), a ? 0.3 : L * 2, 1.13, a ? L * 2 : 0.3, [0.6, 0.6, 0.58], -15); }
      else if (!W.pads.some(p => p.x === x && p.z === z)) plots[kind < 0.36 ? 'tower' : kind < 0.76 ? 'row' : kind < 0.89 ? 'park' : 'yard'](x, z, far);
      const R = L + path - 0.7;
      for (const s of [-1, 1]) {                          // street lamps on two corners, traffic lights on the others
        const X = x + s * R, Z = z + s * (R - 3), y = terrain(X, Z); if (!W.fits(X, Z, 0.2, 0.2)) continue;
        let n0 = scenery.length; add('cylFar', trs(X, y + 3, Z, 0, 0, 0, 0.09, 6, 0.09), ...STEEL); cube(X + s * 0.8, y + 5.95, Z, 1.8, 0.1, 0.12, STEEL); cube(X + s * 1.4, y + 5.82, Z, 0.8, 0.12, 0.3, [1, 0.86, 0.6], lamps); prop('post', n0, { x: X, z: Z, r: 0.12, h: y + 6 });
        const TX = x + s * R, TZ = z - s * R, Y = terrain(TX, TZ), go = rnd.int(0, 2); if (!W.fits(TX, TZ, 0.2, 0.2)) continue;
        n0 = scenery.length; add('cylFar', trs(TX, Y + 1.8, TZ, 0, 0, 0, 0.08, 3.6, 0.08), ...STEEL); cube(TX, Y + 2.9, TZ, 0.36, 1, 0.36, [0.06, 0.06, 0.07]); const c = [[0.2, 1, 0.4], [1, 0.7, 0.1], [1, 0.15, 0.1]][go]; cube(TX, Y + 3 + go * 0.29, TZ, 0.4, 0.2, 0.4, c, 1); prop('post', n0, { x: TX, z: TZ, r: 0.12, h: Y + 3.9 });
      }
      for (let k = rnd.int(3, 5); k > 0; k--) { const u = rnd(-R + 4, R - 4), s = rnd.pick([-1, 1]), on = rnd.chance(0.5); rnd.pick(kerb)(x + (on ? s * (R - 0.4) : u), z + (on ? u : s * (R - 0.4)), on ? s * Math.PI / 2 : s > 0 ? 0 : Math.PI); }
    }
    // Gridlock: taxis, vans and buses going nowhere, handy to hide behind or land on
    fill(Math.round(A * A / 5200), () => {
      const lane = rnd.pick([-1, 1]), upright = rnd.chance(0.5), line = rnd.int(-n, n) * E + lane * 2.6, u = rnd(-A, A), x = upright ? line : u, z = upright ? u : line, kind = rnd(0, 1), [w, h, l] = kind < 0.3 ? [1.25, 3.5, 5] : kind < 0.55 ? [1.05, 2.5, 2.7] : [0.95, 1.5, 2.25];
      if (hypot(x, z - W.start.z) < 16 || !W.fits(x, z, upright ? w + 0.8 : l + 0.8, upright ? l + 0.8 : w + 0.8) || around(x, z).some(s => hypot(s.x - x, s.z - z) < l + (s.box ? Math.max(s.hx, s.hz) : s.r) + 1)) return false;
      const n0 = scenery.length, y = terrain(x, z), M = trs(x, y, z, upright ? (lane > 0 ? 0 : Math.PI) : (lane > 0 ? -1 : 1) * Math.PI / 2), put = (px, py, pz, a, b, d, c, e) => add('box', mul(M, trs(px, py, pz, 0, 0, 0, a, b, d)), ...c, e), GLASS = [0.05, 0.07, 0.1];
      for (const s of [-1, 1]) { for (const q of [-0.6, 0.6]) add('cyl', mul(M, trs(s * (w - 0.12), 0.38, q * l, 0, 0, Math.PI / 2, 0.38, 0.26, 0.38)), 0.05, 0.05, 0.06); put(s * w * 0.7, 0.75, l, 0.3, 0.2, 0.06, [1, 0.95, 0.8], 0.9); put(s * w * 0.7, 0.75, -l, 0.3, 0.2, 0.06, [1, 0.1, 0.08], 0.7); }
      if (h > 3) { const c = rnd.pick([[0.78, 0.08, 0.07], [0.1, 0.36, 0.6], [0.92, 0.72, 0.12]]); put(0, 1.9, 0, w * 2, 3.1, l * 2, c); put(0, 2.35, 0, w * 2 + 0.04, 1, l * 1.8, GLASS, -2); put(0, 2.1, l, w * 1.8, 1.5, 0.06, GLASS, -2); put(0, 3.2, l + 0.02, w * 1.2, 0.3, 0.06, [1, 0.65, 0.15], 0.9); put(0, 3.48, 0, w * 1.9, 0.1, l * 1.96, c.map(v => v * 0.7)); }
      else if (h > 2) { const c = rnd.pick([[0.9, 0.9, 0.9], [0.45, 0.3, 0.16], [0.2, 0.24, 0.3]]); put(0, 1.4, -0.5, w * 2, 2.1, l * 2 - 1, c); put(0, 0.9, l - 0.55, w * 1.96, 1.1, 1.1, c); put(0, 1.85, l - 1, w * 1.8, 0.85, 0.7, GLASS, -2); }
      else { const c = [0.95, 0.68, 0.06]; put(0, 0.68, 0, w * 2, 0.68, l * 2, c); put(0, 1.2, -0.2, w * 1.7, 0.5, l * 1.05, GLASS, -2); put(0, 1.46, -0.2, w * 1.6, 0.08, l * 0.95, c); put(0, 1.6, -0.1, 0.7, 0.22, 0.26, [1, 0.95, 0.75], 0.9); for (let i = -4; i < 4; i++) for (const s of [-1, 1]) put(s * w, 0.8 + (i & 1) * 0.12, i * 0.24, 0.03, 0.12, 0.24, [0.05, 0.05, 0.05]); }
      prop(h > 3 ? 'bus' : 'car', n0, solid({ box: true, x, z, hx: upright ? w : l, hz: upright ? l : w, h: y + h })); return true;
    });
    // The rest of the city, out of reach
    if (!W.mix) for (let k = 0; k < 3; k++) for (let i = 0, m = Math.round(A * 0.5); i < m; i++) {
      const q = (i + rnd(-0.3, 0.3) + k * 0.4) / m * TAU, d = A + 13 + k * 15 + rnd(0, 6), x = Math.cos(q) * d, z = Math.sin(q) * d, h = rnd(4, 9 + k * 5) * FLOOR, w = rnd.int(4, 7) * U, y = terrain(x, z) - 4;
      cube(x, y, z, w, h + 4, w, paint(), -3); if (k && rnd.chance(0.4)) { cube(x, y + h + 4, z, w * 0.6, rnd(3, 9), w * 0.6, STEEL); }
    }
  };
  const town = zone => {
    const n = Math.floor((zone.r - 6) / 14.5);
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) if (hypot(i, j) * 14.5 < zone.r && rnd.chance(0.85)) for (let t = 0; t < 4; t++) if (house(zone.x + i * 14.5 + rnd(-1.5, 1.5), zone.z + j * 14.5 + rnd(-1.5, 1.5))) break;
    fill(Math.round(zone.r * zone.r / 240), () => { const [x, z] = inside(zone.r * 1.08); return house(zone.x + x, zone.z + z); }, 700);
    fill(2, () => { const [x, z] = inside(zone.r); return tower(zone.x + x, zone.z + z); }); fill(5, () => { const [x, z] = inside(zone.r); return plant(zone.x + x, zone.z + z); });
  };
  for (const { P, bend, meets } of W.roads.lines) for (let i = 0, last = -9; i < P.length - 1; i++) {
    if (Math.abs(bend[i]) < 0.62 || meets[i] || i - last < 5) continue; last = i;
    const [x0, z0] = P[i], [x1, z1] = P[i + 1], l = hypot(x1 - x0, z1 - z0) || 1, s = -Math.sign(bend[i]), x = x0 + (z1 - z0) / l * s * (ROAD + 1.5), z = z0 - (x1 - x0) / l * s * (ROAD + 1.5);
    if (hypot(x, z) > A - 3 || !here(x, z) || W.roads.gap(x, z) < ROAD + 1 || around(x, z).some(o => hypot(Math.max(0, Math.abs(o.x - x) - (o.hx || o.r)), Math.max(0, Math.abs(o.z - z) - (o.hz || o.r))) < 1)) continue;
    const n0 = scenery.length, y = terrain(x, z), M = trs(x, y, z, Math.atan2(-(z1 - z0) * s, (x1 - x0) * s));
    add('cyl', mul(M, trs(0, 0.5, -0.05, 0, 0, 0, 0.04, 1.1, 0.04)), 0.4, 0.42, 0.45); add('box', mul(M, trs(0, 1.05, 0, 0, 0, 0, 1.1, 0.62, 0.05)), 0.05, 0.05, 0.06);
    for (const k of [-0.24, 0.24]) for (const u of [-1, 1]) add('box', mul(M, trs(k, 1.05 + u * 0.12, 0.03, 0, 0, u * s * 0.75, 0.13, 0.36, 0.03)), 0.98, 0.75, 0.1, 0.25);
    prop('light', n0, { x, z, r: 0.35, h: y + 1.4 });
  }
  if (W.mp) { buildArena(W.mp.id, add, { tall, house, plant, wall }); if (!W.mp.bare) greenery(); return; }
  if (W.city) { downtown(); greenery(); return; }
  if (W.land === 'coast') buildSeafront(add, tall);
  // Fill in each district to its own plan. The last value lays a wall along x instead of z.
  for (const zone of W.zones) {
    if (zone.layout === 'town') { town(zone); continue; }
    const Z = zone.r, across = rnd.chance(0.5), half = Z * rnd(0.36, 0.6), size = (Z / 45) ** 2;
    const suggest = {
      scatter: () => inside(Z), forest: () => inside(Z),
      rings() { const q = rnd(0, TAU), d = Z * rnd.pick([0.28, 0.55, 0.82]), x = Math.cos(q) * d, z = Math.sin(q) * d; return [x, z, Math.abs(x) < Math.abs(z)]; },
      grid() { const n = Math.floor(Z / 10); return [rnd.int(-n, n) * 10 + rnd(-1, 1), rnd.int(-n, n) * 10 + rnd(-1, 1), rnd.chance(0.5)]; },
      lanes() { const n = Math.floor(Z / 9), row = rnd.int(-n, n) * 9, along = rnd(-Z, Z); return across ? [along, row, true] : [row, along, false]; },
      fort() { if (rnd.chance(0.2)) return inside(Z); const t = rnd.pick([-0.68, -0.42, 0.42, 0.68]) * half, s = rnd.pick([-half, half]); return rnd.chance(0.5) ? [t, s, true] : [s, t, false]; }
    }[zone.layout];
    const walls = { scatter: [10, 18], forest: [2, 6], rings: [14, 22], grid: [14, 24], lanes: [14, 22], fort: [14, 19] }[zone.layout];
    fill(Math.round(rnd.int(...walls) * size), () => { const [x, z, along] = suggest(); return !W.townAt(zone.x + x, zone.z + z) && wall(zone.x + x, zone.z + z, along); });
    fill(Math.round((zone.layout === 'forest' ? rnd.int(38, 56) : rnd.int(4, 14)) * size), () => { const [x, z] = inside(Z); return !W.townAt(zone.x + x, zone.z + z) && plant(zone.x + x, zone.z + z); });
  }
  // Open country between them
  fill(Math.round(A * A * 0.0036 * part * ({ coast: 0, forest: 2.1 }[W.land] ?? 1) * B.trees * rnd(0.5, 1.5)), () => { const [x, z] = inside(A); return !(W.townAt(x, z) && rnd.chance(0.85)) && plant(x, z); });
  if (W.land !== 'coast') fill(Math.round(A * A * 0.0006 * part), () => { const [x, z, along] = inside(A); return !W.townAt(x, z) && wall(x, z, along); });
  for (let i = 0; i < A; i++) { const q = rnd(0, TAU), d = A + rnd(4.5, 44); if (!here(Math.cos(q) * d, Math.sin(q) * d) || W.land === 'coast') continue; (rnd.chance(0.85) || W.flora === 'snowmen' ? tall[B.edge] : tall[W.flora])(Math.cos(q) * d, Math.sin(q) * d, rnd(1.4, 3.4)); }
  // A few homes looking out over the roads
  if (W.biome !== 'desert' && W.land !== 'coast') fill(rnd.int(2, 5), () => {
    const { P } = rnd.pick(W.roads.lines), i = rnd.int(0, P.length - 2), s = rnd.pick([-1, 1]), [x0, z0] = P[i], [x1, z1] = P[i + 1], l = hypot(x1 - x0, z1 - z0) || 1, nx = (z1 - z0) / l * s, nz = -(x1 - x0) / l * s, d = ROAD + rnd(7.5, 11);
    return house(x0 + nx * d, z0 + nz * d, Math.abs(nx) > Math.abs(nz) ? (nx > 0 ? 3 : 1) : nz > 0 ? 2 : 0);
  }, 500);
  greenery();

  // Undergrowth: everything here can be walked, driven and shot through. It has its own dice, so it never moves the rest of the map
  function greenery() {
    const g = rngOf(W.key + '|green'), LEAF = W.biome === 'arctic' ? [0.17, 0.33, 0.22] : W.leaf, tint = (c, a = 0.8, b = 1.25) => { const k = g(a, b); return c.map(v => v * k); }, arctic = W.biome === 'arctic', DRY = W.biome === 'desert' ? [0.78, 0.62, 0.34] : arctic ? [0.7, 0.64, 0.46] : LEAF.map((v, i) => v * [1.3, 1.25, 1][i]), PETALS = [[0.96, 0.3, 0.36], [1, 0.8, 0.2], [0.96, 0.95, 0.92], [0.62, 0.36, 0.85], [1, 0.52, 0.18], [0.95, 0.5, 0.72], [0.35, 0.5, 0.95]];
    const flower = (x, y, z, r, c, h = 0) => { if (h) { add('cylFar', trs(x, y + h / 2, z, 0, 0, 0, 0.014, h, 0.014), ...LEAF); } add('daisy', trs(x, y + h, z, g(0, 6), g(-0.25, 0.25), 0, r, r * 1.2, r), ...c); add('sphereFar', trs(x, y + h + r * 0.12, z, 0, 0, 0, r * 0.28, r * 0.2, r * 0.28), 1, 0.78, 0.2); };
    const clump = (x, y, z, w, h, c, n = 5, m = 'leafy') => { for (let i = 0; i < n; i++) { const q = g(0, TAU) + i * 2.4, d = i ? w * g(0.4, 0.72) : 0, k = w * (i ? g(0.42, 0.62) : 0.72); add(m, trs(x + Math.cos(q) * d, y + h * (i ? g(0.28, 0.5) : 0.55), z + Math.sin(q) * d, q, 0, 0, k, h * (i ? 0.42 : 0.55), k), ...tint(c, 0.8, 1.2), -13); }
      for (let i = 0; i < n * 2; i++) { const q = i * 2.4, d = w * 0.95 * Math.sqrt((i + 0.5) / n / 2); add('grass', trs(x + Math.cos(q) * d, y + h * (0.86 - 0.62 * (d / w) ** 2), z + Math.sin(q) * d, q, 0.5 * d / w * 1.6, 0, w * 0.75, w * g(0.38, 0.6), w * 0.75), ...tint(c, 0.95, 1.45), -13); } };
    const make = {
      bush(x, y, z, s) {
        clump(x, y, z, 0.95 * s, 1.25 * s, LEAF, 6); for (let i = 0; i < 3; i++) { const q = g(0, TAU); add('cylFar', between([x, y, z], [x + Math.cos(q) * 0.5 * s, y + 0.6 * s, z + Math.sin(q) * 0.5 * s], 0.03 * s), ...BARK); }
        const what = g(0, 1), c = g.pick(arctic ? [[0.85, 0.08, 0.1]] : PETALS); if (what < 0.55) for (let i = 0; i < 9; i++) { const q = i * 2.4, k = g(0.35, 0.95), p = [x + Math.cos(q) * 0.92 * s * k, y + (1.22 - 0.72 * k * k) * s, z + Math.sin(q) * 0.92 * s * k]; if (arctic || what < 0.15) add('sphereFar', trs(...p, 0, 0, 0, 0.055 * s), ...c); else flower(...p, 0.12 * s, c); }
        if (arctic) for (let i = 0; i < 3; i++) add('sphere', trs(x + g(-0.4, 0.4) * s, y + g(0.95, 1.15) * s, z + g(-0.4, 0.4) * s, 0, 0, 0, g(0.35, 0.6) * s, 0.16 * s, g(0.35, 0.6) * s), ...TOP);
      },
      tuft(x, y, z, s) { const c = tint(arctic ? DRY : g.chance(0.6) ? LEAF.map(v => v * 1.15) : DRY); for (let i = 0; i < 2; i++) add('grass', trs(x + g(-0.5, 0.5) * s, y - 0.03, z + g(-0.5, 0.5) * s, g(0, 6), 0, 0, g(0.7, 1.3) * s, g(0.5, 0.9) * s, g(0.7, 1.3) * s), ...c, -13); },
      flowers(x, y, z, s) { const c = g.pick(PETALS); add('grass', trs(x, y, z, g(0, 6), 0, 0, s, 0.55 * s, s), ...tint(LEAF), -13); for (let i = 0; i < 7; i++) { const q = i * 2.4, d = 0.16 * i * s; const X = x + Math.cos(q) * d, Z = z + Math.sin(q) * d; flower(X, terrain(X, Z), Z, g(0.07, 0.11) * s, g.chance(0.8) ? c : g.pick(PETALS), g(0.25, 0.5) * s); } },
      fern(x, y, z, s) { const c = tint(LEAF, 0.9, 1.3); for (let i = 0; i < 8; i++) add('frond', trs(x, y, z, i * 2.4, -0.95 + (i % 3) * 0.25, 0, 0.8 * s, 0.85 * s, g(0.7, 0.95) * s), ...tint(c), -13); },
      rocks(x, y, z, s) { for (let i = 0; i < 4; i++) { const q = g(0, TAU), k = (i ? g(0.14, 0.32) : 0.42) * s, d = i ? g(0.4, 0.8) * s : 0, X = x + Math.cos(q) * d, Z = z + Math.sin(q) * d; add('rock', trs(X, y + k * 0.25, Z, q, g(-0.2, 0.2), 0, k * g(0.9, 1.3), k, k), ...tint(B.rock, 0.95, 1.35), -18); if (!i) add(arctic ? 'sphere' : 'leafyFar', trs(X, y + k * 0.85, Z, q, 0, 0, k * 0.8, k * 0.24, k * 0.7), ...(arctic ? TOP : W.biome === 'desert' ? B.rock : LEAF), arctic ? 0 : -13); } add('grass', trs(x + 0.4 * s, y, z, 0, 0, 0, 0.6 * s), ...tint(DRY), -13); },
      log(x, y, z, s) {
        const q = g(0, TAU), l = g(1.1, 1.9) * s, w = 0.26 * s, M = trs(x, y + w * 0.7, z, q), end = [0.72, 0.56, 0.38]; add('cyl', mul(M, trs(0, 0, 0, 0, Math.PI / 2, 0, w, l * 2, w)), ...BARK.map(v => v * 1.15), -14); for (const [k, d] of [[0.85, 1], [0.55, 0.75], [0.25, 1.05]]) add('cyl', mul(M, trs(0, 0, 0, 0, Math.PI / 2, 0, w * k, l * 2 + 0.05 - k * 0.03, w * k)), ...end.map(v => v * d));
        add('spike', mul(M, trs(w, w * 0.8, l * 0.3, 0, 0, -0.8, 0.09 * s, 0.6 * s, 0.09 * s)), ...BARK, -14); for (let i = 0; i < 3; i++) add(arctic ? 'sphere' : 'leafy', mul(M, trs(g(-0.1, 0.1) * s, w * 0.8, (i - 1) * l * 0.6, i, 0, 0, w * 0.9, w * 0.4, l * 0.26)), ...(arctic ? TOP : tint(LEAF)), arctic ? 0 : -13); if (!arctic) for (let i = 0; i < 4; i++) add('cone', mul(M, trs(w * 0.95, w * 0.2 + (i % 2) * 0.1, (i - 1.5) * 0.24 * s, 0, 0, 0, 0.12 * s, 0.07 * s, 0.12 * s)), 0.9, 0.66, 0.4);
      },
      stump(x, y, z, s) { add('cyl', trs(x, y + 0.24 * s, z, 0, 0, 0, 0.34 * s, 0.56 * s, 0.34 * s), ...BARK, -14); add('spike', trs(x, y + 0.12 * s, z, g(0, 6), 0, 0, 0.58 * s, 0.4 * s, 0.58 * s), ...BARK, -14); for (const [k, d] of [[0.9, 1], [0.62, 0.76], [0.34, 1.05], [0.12, 0.7]]) add('cyl', trs(x, y + (0.545 - k * 0.012) * s, z, 0, 0, 0, 0.34 * k * s, 0.02, 0.34 * k * s), 0.74 * d, 0.57 * d, 0.38 * d); if (arctic) add('sphere', trs(x, y + 0.55 * s, z, 0, 0, 0, 0.36 * s, 0.13 * s, 0.36 * s), ...TOP); else add('grass', trs(x + 0.4 * s, y, z, 0, 0, 0, 0.8 * s), ...tint(LEAF), -13); },
      mushrooms(x, y, z, s) { const c = g.pick([[0.8, 0.12, 0.08], [0.72, 0.46, 0.24], [0.9, 0.82, 0.62], [0.5, 0.3, 0.62]]); for (let i = 0; i < 6; i++) { const q = i * 2.4, d = 0.13 * i * s, k = g(0.1, 0.24) * s, X = x + Math.cos(q) * d, Z = z + Math.sin(q) * d; add('cylFar', trs(X, y + k * 0.6, Z, 0, 0, 0, k * 0.28, k * 1.4, k * 0.28), 0.92, 0.88, 0.78); add('sphere', trs(X, y + k * 1.25, Z, 0, 0, 0, k, k * 0.6, k), ...c, -2); } },
      sage(x, y, z, s) { clump(x, y, z, 0.7 * s, 0.75 * s, [0.44, 0.48, 0.36], 5); for (let i = 0; i < 6; i++) { const q = i * 2.4; add('coneFar', between([x, y, z], [x + Math.cos(q) * 0.7 * s, y + g(0.5, 0.85) * s, z + Math.sin(q) * 0.7 * s], 0.03 * s), 0.46, 0.38, 0.3); } },
      agave(x, y, z, s) { const c = tint([0.36, 0.52, 0.42]); for (let i = 0; i < 15; i++) { const lean = 0.25 + (i % 3) * 0.42, l = g(0.65, 0.95) * s; add('coneFar', mul(trs(x, y, z, i * 2.4, lean), trs(0, l / 2, 0, 0, 0, 0, 0.1 * s, l, 0.035 * s)), ...tint(c, 0.85, 1.2)); } if (g.chance(0.25)) { add('cylFar', trs(x, y + 1.3 * s, z, 0, 0, 0, 0.05 * s, 2.6 * s, 0.05 * s), 0.5, 0.42, 0.26); for (let i = 0; i < 6; i++) add('leafyFar', trs(x + Math.cos(i * 2.4) * 0.28 * s, y + (1.7 + i * 0.16) * s, z + Math.sin(i * 2.4) * 0.28 * s, 0, 0, 0, 0.22 * s, 0.1 * s, 0.22 * s), 0.9, 0.76, 0.3, -13); } },
      barrel(x, y, z, s) { const r0 = 0.36 * s; add('sphere', trs(x, y + r0 * 0.9, z, 0, 0, 0, r0, r0 * 1.1, r0), ...LEAF); for (let i = 0; i < 12; i++) { const q = i / 12 * TAU; for (const [e, k] of [[0.45, 0.89], [-0.25, 0.97], [0.85, 0.5]]) add('coneFar', mul(trs(x + Math.cos(q) * r0 * k, y + r0 * (0.9 + e), z + Math.sin(q) * r0 * k, -q, 0, -1.2), trs(0, 0.05, 0, 0, 0, 0, 0.014, 0.15 * s, 0.014)), 0.96, 0.9, 0.7); } for (let i = 0; i < 4; i++) flower(x + Math.cos(i * 1.6) * r0 * 0.35, y + r0 * 1.95, z + Math.sin(i * 1.6) * r0 * 0.35, 0.09 * s, [0.98, 0.42, 0.5]); },
      pear(x, y, z, s) { const c = tint([0.32, 0.5, 0.26]), pad0 = (X, Y, Z, q, r0) => { add('sphere', trs(X, Y, Z, q, 0, 0, r0 * 0.85, r0, r0 * 0.24), ...tint(c)); if (g.chance(0.6)) add('sphereFar', trs(X, Y + r0, Z, 0, 0, 0, 0.055 * s, 0.09 * s, 0.055 * s), 0.8, 0.14, 0.3); }; for (let i = 0; i < 4; i++) { const q = g(0, TAU), X = x + Math.cos(q) * i * 0.18 * s, Z = z + Math.sin(q) * i * 0.18 * s, a = g(0, 3), r0 = 0.3 * s; pad0(X, y + r0 * 0.9, Z, a, r0); for (const k of [-1, 1]) if (g.chance(0.75)) pad0(X + Math.cos(a) * k * 0.2 * s, y + r0 * 2.3, Z - Math.sin(a) * k * 0.2 * s, a + k * 0.4, r0 * 0.78); } },
      bones(x, y, z, s) { const M = trs(x, y, z, g(0, 6), 0, 0, s), B0 = [0.93, 0.89, 0.78], p = (m, t, c = B0) => add(m, mul(M, t), ...c); p('sphere', trs(0, 0.17, 0, 0, 0.2, 0, 0.17, 0.15, 0.2)); p('soft', trs(0, 0.1, 0.24, 0, 0.2, 0, 0.15, 0.13, 0.3)); for (const q of [-1, 1]) { p('sphere', trs(q * 0.09, 0.2, 0.14, 0, 0, 0, 0.045), [0.08, 0.06, 0.05]); p('spike', trs(q * 0.27, 0.26, -0.02, 0, 0, q * -1.15, 0.045, 0.32, 0.045)); p('cone', trs(q * 0.46, 0.41, -0.02, 0, 0, q * -0.35, 0.03, 0.26, 0.03)); for (let i = 0; i < 4; i++) p('torusFar', trs(q * 0.03, 0.02, -0.6 - i * 0.17, 0, Math.PI / 2, 0, 0.28 - i * 0.03, 0.12, 0.28 - i * 0.03)); } p('cylFar', trs(0, 0.27, -0.85, 0, Math.PI / 2, 0, 0.04, 0.9, 0.04)); },
      banana(x, y, z, s) { const h = g(0.9, 1.6) * s, c = [LEAF[0] * 1.15, LEAF[1] * 1.2, LEAF[2]]; add('spike', trs(x, y + h / 2, z, 0, 0, 0, 0.15 * s, h, 0.15 * s), 0.5, 0.56, 0.28, -14); for (let i = 0; i < 8; i++) { const M = trs(x, y + h * 0.95, z, i * 2.4), l = g(1.2, 1.7) * s, up = -0.95 + (i % 4) * 0.27; add('leafyFar', mul(M, mul(trs(0, 0, 0, 0, up), trs(0, -0.02, l * 0.48, 0, 0, 0, 0.24 * s, 0.025, l * 0.52))), ...tint(c), -13); add('coneFar', mul(M, mul(trs(0, 0, 0, 0, up + Math.PI / 2), trs(0, l * 0.48, 0, 0, 0, 0, 0.022, l, 0.022))), 0.72, 0.78, 0.4); } if (g.chance(0.6)) for (let i = 0; i < 8; i++) add('capsule', trs(x + 0.24 * s + Math.cos(i * 1.6) * 0.09 * s, y + h * 0.8 - Math.floor(i / 4) * 0.16 * s, z + Math.sin(i * 1.6) * 0.09 * s, i * 1.6, 0.35, 0, 0.038 * s, 0.22 * s, 0.038 * s), 0.98, 0.82, 0.2); },
      hedge(x, y, z, s, q = g(0, TAU)) { const M = trs(x, y, z, q), l = 1.2 * s; add('box', mul(M, trs(0, 0.42, 0, 0, 0, 0, l * 2, 0.86, 0.62)), ...tint(LEAF), -13); for (let i = 0; i < 6; i++) add('leafy', mul(M, trs((i - 2.5) * l * 0.38, 0.72 + g(-0.05, 0.08), g(-0.08, 0.08), i, 0, 0, 0.36, 0.26, 0.38)), ...tint(LEAF, 0.9, 1.2), -13); }
    };
    const MIX = { arctic: ['bush', 'bush', 'bush', 'tuft', 'tuft', 'rocks', 'rocks', 'log', 'stump'], desert: ['sage', 'sage', 'sage', 'agave', 'agave', 'barrel', 'pear', 'pear', 'rocks', 'rocks', 'bones', 'tuft'], forest: ['bush', 'bush', 'bush', 'fern', 'fern', 'fern', 'flowers', 'flowers', 'log', 'stump', 'mushrooms', 'rocks'], tropics: ['bush', 'bush', 'fern', 'fern', 'banana', 'banana', 'flowers', 'flowers', 'rocks', 'log'], city: ['bush', 'flowers', 'flowers', 'hedge', 'bush'], coast: ['tuft', 'tuft', 'rocks'] }[W.land === 'coast' ? 'coast' : W.biome];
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
        const n0 = scenery.length, y = terrain(X, Z); add('soft', trs(X, y + 0.24, Z, 0, 0, 0, hx * 2, 0.5, hz * 2), 0.6, 0.58, 0.55, -18); add('soft', trs(X, y + 0.47, Z, 0, 0, 0, hx * 2 + 0.08, 0.08, hz * 2 + 0.08), 0.68, 0.66, 0.62, -18); for (const t of [-0.62, 0, 0.62]) clump(X + (on ? 0 : t), y + 0.45, Z + (on ? t : 0), 0.34, 0.5, LEAF, 3); const c = g.pick(PETALS); for (let q = 0; q < 6; q++) { const t = g(-0.85, 0.85); flower(X + (on ? g(-0.28, 0.28) : t), y + g(0.78, 0.95), Z + (on ? t : g(-0.28, 0.28)), 0.09, c); }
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
}

// A building: doors front and back, stairs up one side to every floor and the roof, windows big enough to leap through
const STYLES = {
  arctic: { wall: [[0.82, 0.86, 0.9], [0.62, 0.72, 0.8], [0.86, 0.62, 0.36]], skin: [-12, -11, -11], boards: -10, trim: [0.86, 0.32, 0.12], floor: [0.42, 0.47, 0.54], names: 'RESEARCH' },
  desert: { wall: [[0.88, 0.7, 0.5], [0.78, 0.46, 0.32], [0.9, 0.82, 0.66]], skin: [-10, -9, -10], boards: -11, trim: [0.42, 0.26, 0.16], floor: [0.55, 0.4, 0.27] },
  forest: { wall: [[0.5, 0.33, 0.21], [0.42, 0.36, 0.28], [0.36, 0.42, 0.32]], skin: [-11, -15, -11], boards: -11, trim: [0.24, 0.16, 0.1], floor: [0.52, 0.38, 0.25] },
  city: { wall: [[0.55, 0.3, 0.23], [0.5, 0.51, 0.54], [0.74, 0.64, 0.5], [0.3, 0.35, 0.42]], skin: [-9, -15, -15, -9], boards: -11, trim: [0.15, 0.16, 0.19], floor: [0.44, 0.41, 0.4] },
  tropics: { wall: [[0.98, 0.72, 0.68], [0.6, 0.87, 0.85], [1, 0.9, 0.6], [0.95, 0.95, 0.92]], skin: [-10, -11, -10, -11], boards: -11, trim: [1, 1, 0.97], floor: [0.8, 0.68, 0.5] }
};
function block(p, add) {
  const { a, b, storeys: N, turn } = p, look = STYLES[W.biome], of = (c, k = 1, m = c.m) => Object.assign(c.map(v => v * k), { m }), pickAt = Math.floor(p.look * look.wall.length), C = of(look.wall[pickAt], 1, look.skin[pickAt]), TRIM = of(look.trim, 1, -5), FLOOR = of(look.floor, 1, look.boards), t = 0.3, H = STOREY, rnd = rngOf(`${W.key}|block ${Math.round(p.x)},${Math.round(p.z)}`), sign = hsl(p.look, 0.7, 0.5);
  // px, py, pz: middle of the underside. w, h, d: size.
  const put = (px, py, pz, w, h, d, c, hard = true, e = c.m || 0) => {
    const [x, z] = quarter(turn, px, pz), X = turn % 2 ? d : w, Z = turn % 2 ? w : d;
    add('box', trs(p.x + x, p.y + py + h / 2, p.z + z, 0, 0, 0, X, h, Z), ...c, e);
    if (hard) solid({ box: true, x: p.x + x, z: p.z + z, hx: X / 2, hz: Z / 2, h: p.y + py + h, lo: p.y + py - (py ? 0 : 3) });
  };
  const side = -a + t + STAIR, shade = of(C, 0.86), dark = of(C, 0.5, -5), night = W.stars > 0 ? 0.9 : 0.25, STONE = of(W.B.rock.map(v => v * 1.1 + 0.08), 1, -15), IRON = of([0.2, 0.21, 0.24], 1, -4);
  // The same frame, for parts that are only for show and can lie at an angle
  const [ax, az] = quarter(turn, 0, 1), base = trs(p.x, p.y, p.z, Math.atan2(ax, az)), on = (mesh, m, c, e = c.m || 0) => add(mesh, mul(base, m), ...c, e), bit = (px, py, pz, w, h, d, c, e) => on('soft', trs(px, py, pz, 0, 0, 0, w, h, d), c, e);
  // Dress a wall. face: 0 front, 1 the a side, 2 back, 3 the stairs side. u runs along it, out is away from the building
  const face = (f, u, Y, out = 0) => mul([trs(0, 0, b), trs(a, 0, 0, Math.PI / 2), trs(0, 0, -b, Math.PI), trs(-a, 0, 0, -Math.PI / 2)][f], trs(u, Y, out)), stick = (P, px, py, pz, w, h, d, c, e, roll = 0, mesh = 'soft') => on(mesh, mul(P, trs(px, py, pz, 0, 0, roll, w, h, d)), c, e);
  const awn = hsl((p.look * 3.7) % 1, 0.55, 0.45), leafy = W.biome === 'tropics' || W.biome === 'forest', shutters = W.biome !== 'arctic' && W.biome !== 'city';
  const opening = (f, u, y0, w, low, high) => {          // frame, sill, lintel, and whatever hangs round it
    const P = face(f, u, y0), mid = (low + high) / 2, H0 = high - low, ply = W.biome === 'city' || W.biome === 'arctic' ? IRON : TRIM;
    for (const s of [-1, 1]) stick(P, s * (w + 0.06), mid, 0.02, 0.14, H0 + 0.24, 0.42, ply); stick(P, 0, high + 0.08, 0.02, w * 2 + 0.36, 0.18, 0.42, ply); stick(P, 0, low - 0.06, 0.1, w * 2 + 0.5, 0.12, 0.5, STONE);
    if (shutters) for (const s of [-1, 1]) { stick(P, s * (w + 0.56), mid, 0.05, 0.84, H0, 0.07, of(awn, 0.8, -5)); for (let i = -4; i < 5; i++) stick(P, s * (w + 0.56), mid + i * H0 * 0.1, 0.1, 0.66, 0.06, 0.04, of(awn, 0.55)); }
    if (leafy) { stick(P, 0, low + 0.05, 0.42, w * 1.9, 0.26, 0.3, of([0.4, 0.27, 0.17], 1, -5)); for (let i = 0; i < 6; i++) { on('leafy', mul(P, trs((i - 2.5) * w * 0.33, low + 0.24, 0.44, i, 0, 0, 0.27, 0.2, 0.2)), W.leaf, -13); on('daisy', mul(P, trs((i - 2.5) * w * 0.33, low + 0.42, 0.52, i, 0.4, 0, 0.11, 0.16, 0.11)), hsl((p.look + i * 0.07) % 1, 0.85, 0.62)); } }
    else if (rnd.chance(0.4)) { on('soft', mul(P, trs(0, high + 0.1, 0.55, 0, 0.5, 0, w * 2 + 0.3, 0.06, 1)), of(awn, 1)); for (let i = -2; i < 3; i++) if (i & 1) on('soft', mul(P, trs(i * w * 0.45, high + 0.105, 0.55, 0, 0.5, 0, w * 0.3, 0.07, 1.01)), [0.95, 0.94, 0.9]); }
    else if (W.biome === 'city' && rnd.chance(0.35)) { stick(P, w * 0.35, low + 0.32, 0.3, 0.9, 0.55, 0.6, [0.66, 0.68, 0.7]); for (let i = 0; i < 5; i++) stick(P, w * 0.35, low + 0.14 + i * 0.09, 0.61, 0.76, 0.03, 0.02, IRON); }
  };
  put(0, -0.6, 0, a * 2 + 0.5, 0.64, b * 2 + 0.5, of(FLOOR, 0.8), false);
  for (let k = 0; k <= N; k++) {
    const y = k * H;
    if (k) {                                             // the floor, with a hole over the stairs
      const c = k === N ? of(FLOOR, 0.85, -10) : FLOOR;
      put((side + a - 0.05) / 2, y - 0.25, 0, a - 0.05 - side, 0.25, b * 2 - 0.1, c);
      for (const s of [-1, 1]) put((side - a + 0.05) / 2, y - 0.25, s * (RUN + b - 0.05) / 2, side + a - 0.05, 0.25, b - 0.05 - RUN, c);
      put(side + 0.05, y, 0, 0.1, 0.95, RUN * 2, TRIM);
    }
    if (k === N) break;
    for (let i = 0; i < 11; i++) put(-a + t + STAIR / 2, y + (i + 1) * H / 11 - 0.3, -RUN + (i + 0.5) * RUN * 2 / 11, STAIR, 0.3, RUN * 2 / 11 + 0.02, of(FLOOR, i % 2 ? 0.75 : 0.9, -5));
    // Outside walls. `u` runs along the wall; gaps are [from, to, bottom, top]
    const wall = (along, at, half, gaps) => {
      const piece = (u0, u1, y0, y1, c = C) => { if (u1 - u0 < 0.02 || y1 - y0 < 0.02) return; const u = (u0 + u1) / 2, l = u1 - u0; along ? put(u, y + y0, at, l, y1 - y0, t, c) : put(at, y + y0, u, t, y1 - y0, l, c); };
      let from = -half;
      for (const [g0, g1, lo, hi] of gaps) { piece(from, g0, 0, H); piece(g0, g1, 0, lo, shade); piece(g0, g1, hi, H, shade); from = g1; }
      piece(from, half, 0, H);
    };
    const w = 1.15, low = 0.85, high = 2.75;
    for (const s of [-1, 1]) wall(true, s * (b - t / 2), a, k ? [[-a * 0.05 - w, -a * 0.05 + w, low, high], [a * 0.55 - w, a * 0.55 + w, low, high]] : [[-1.6, 1.6, 0, 2.7]]);
    wall(false, a - t / 2, b - t, [[-b * 0.45 - w, -b * 0.45 + w, low, high], [b * 0.45 - w, b * 0.45 + w, low, high]]);
    if (k) for (const f of [0, 2]) for (const u of [-a * 0.05, a * 0.55]) opening(f, f ? -u : u, y, w, low, high); for (const u of [-1, 1]) opening(1, u * b * 0.45, y, w, low, high);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let i = 0; i < 6; i++) { const j = i % 2, q = (i + 0.5) * H / 6; if (C.m === -11 || C.m === -12) { if (!i) bit(sx * a, y + H / 2, sz * b, 0.34, H, 0.34, TRIM); } else bit(sx * (a - (j ? 0.12 : 0.26)), y + q, sz * (b - (j ? 0.26 : 0.12)), j ? 0.36 : 0.64, H / 6 - 0.04, j ? 0.64 : 0.36, of(STONE, 1.12 + (i % 3) * 0.05, -18)); }      // cornerstones
    // The blank side, up the stairs: pipes, a vent, creeper or a painted sign
    for (const u of [-b * 0.7, b * 0.72]) stick(face(3, u, y), 0, H / 2, 0.12, 0.05, H, 0.05, IRON, undefined, 0, 'cyl'); for (const q of [0.4, H - 0.4]) stick(face(3, b * 0.72, y), 0, q, 0.12, 0.2, 0.08, 0.16, IRON);
    for (const s of [-1, 1]) { stick(face(3, 0, y), s * (b * 0.5 + 0.06), 1.6, 0.03, 0.14, 1.44, 0.16, TRIM); stick(face(3, 0, y), 0, 1.6 + s * 0.66, 0.03, b + 0.26, 0.14, 0.16, TRIM); } for (let i = -2; i < 3; i++) stick(face(3, 0, y), i * b / 5, 1.6, 0.05, 0.07, 1.2, 0.08, TRIM);
    if (leafy || rnd.chance(0.3)) { const u0 = rnd.pick([-1, 1]) * b * 0.8; for (let i = 0; i < 9; i++) on('leafyFar', mul(face(3, u0 + rnd(-0.6, 0.6), y + i * H / 9 + 0.2, 0.05), trs(0, 0, 0, 0, 0, 0, rnd(0.35, 0.6), rnd(0.3, 0.5), 0.16)), W.leaf.map(v => v * rnd(0.8, 1.2)), -13); }
    // Indoors: skirting, a rug, shelves, pictures and a proper light fitting
    put(a - t - 0.04, y + 0.02, 0, 0.08, 0.18, b * 2 - t * 2, TRIM, false); for (const s of [-1, 1]) if (k) put((side + a - t) / 2, y + 0.02, s * (b - t - 0.04), a - t - side, 0.18, 0.08, TRIM, false);
    { const rc = hsl((p.look + k * 0.23) % 1, 0.45, 0.36), rx = a * 0.36; bit(rx, y + 0.015, 0, 3.4, 0.03, 2.3, of(rc, 1, -7)); for (const q of [0.88, 0.62]) bit(rx, y + 0.02 + (1 - q) * 0.02, 0, 3.4 * q, 0.03, 2.3 * q, of(rc, q > 0.7 ? 1.7 : 0.7, -7)); }
    { const z0 = 0, X = a - t - 0.18; for (const s of [-1, 1]) bit(X, y + 1.05, z0 + s * 0.8, 0.34, 2.1, 0.06, of(dark, 1.2, -5)); for (let j = 0; j < 5; j++) { bit(X, y + 0.1 + j * 0.49, z0, 0.34, 0.05, 1.6, of(dark, 1.2, -5)); if (j < 4) for (let i = 0; i < 9; i++) if (rnd.chance(0.75)) { const bh = rnd(0.22, 0.38); bit(X, y + 0.13 + j * 0.49 + bh / 2, z0 - 0.66 + i * 0.165, 0.24, bh, rnd(0.07, 0.13), hsl(rnd(0, 1), 0.45, rnd(0.25, 0.5))); } } }
    if (k) for (const s of [-1, 1]) { const X = a * 0.25, Z = s * (b - t - 0.03); bit(X, y + 1.8, Z, 0.95, 0.7, 0.05, of([0.6, 0.45, 0.2], 1, -5)); bit(X, y + 1.8, Z - s * 0.02, 0.8, 0.55, 0.05, hsl(rnd(0, 1), 0.4, 0.45)); bit(X, y + 1.68, Z - s * 0.025, 0.8, 0.3, 0.05, W.B.top.map(v => v * 0.8)); }
    on('cylFar', trs(a * 0.4, y + H - 0.4, 0, 0, 0, 0, 0.015, 0.3, 0.015), IRON); on('cone', trs(a * 0.4, y + H - 0.62, 0, 0, 0, 0, 0.42, 0.26, 0.42), of(awn, 0.8), -4); on('sphere', trs(a * 0.4, y + H - 0.73, 0, 0, 0, 0, 0.12), [1, 0.93, 0.75], 0.95);
    wall(false, -a + t / 2, b - t, []);
    put(-a - 0.02, y + 1, 0, 0.06, 1.2, b, [1, 0.8, 0.45], false, W.stars > 0 ? 0.9 : 0.25);
    if (k) for (const s of [-1, 1]) put(0, y - 0.18, s * b, a * 2 + 0.14, 0.24, 0.16, TRIM, false);
    if (k) for (const s of [-1, 1]) put(s * a, y - 0.18, 0, 0.16, 0.24, b * 2, TRIM, false);
    for (let i = rnd.int(2, 3), tries = 0; i > 0 && tries < 20; tries++) {        // crates and counters to duck behind
      const x = rnd(1.2, a - 2.9), z = rnd(-b + 2.6, b - 2.6), wide = rnd(0.8, 2), deep = rnd(0.8, 1.2); if (!k && Math.abs(x) < 2 + wide / 2) continue;
      const tall = rnd(0.8, 1.15), what = rnd(0, 1), c = what < 0.5 ? dark : of([0.55, 0.42, 0.28], 1, -5); put(x, y, z, wide, tall, deep, c);
      if (what < 0.5) { bit(x, y + tall, z, wide + 0.14, 0.08, deep + 0.14, of(TRIM, 0.9)); for (const s of [-1, 1]) for (let q = 0; q < 3; q++) { bit(x, y + 0.2 + q * tall * 0.3, z + s * deep / 2, wide - 0.14, tall * 0.25, 0.04, of(c, 1.35, -5)); on('sphere', trs(x, y + 0.2 + q * tall * 0.3, z + s * (deep / 2 + 0.04), 0, 0, 0, 0.035), [0.85, 0.7, 0.3], -4); } on('cyl', trs(x + wide * 0.25, y + tall + 0.14, z, 0, 0, 0, 0.06, 0.16, 0.06), [0.85, 0.3, 0.2], -2); bit(x - wide * 0.15, y + tall + 0.055, z + 0.05, 0.32, 0.02, 0.24, [0.95, 0.94, 0.9]); }      // drawers, with a mug and some paperwork
      else for (const s of [-1, 1]) { for (const q of [-1, 1]) { bit(x + s * wide * 0.46, y + tall / 2, z + q * deep * 0.46, 0.14, tall + 0.04, 0.14, of(c, 0.7, -5)); } for (const Y of [0.07, tall - 0.06]) { bit(x, y + Y, z + s * deep * 0.48, wide, 0.12, 0.1, of(c, 0.7, -5)); bit(x + s * wide * 0.48, y + Y, z, 0.1, 0.12, deep, of(c, 0.7, -5)); } } i--;
    }
  }
  // The roof: a parapet, something to hide behind, and a light to find it by
  const top = N * H;
  for (const s of [-1, 1]) { put(0, top, s * (b - t / 2), a * 2, 0.75, t, C); put(0, top + 0.75, s * (b - t / 2), a * 2 + 0.1, 0.1, t + 0.14, TRIM, false); put(s * (a - t / 2), top, 0, t, 0.75, b * 2 - t * 2, C); put(s * (a - t / 2), top + 0.75, 0, t + 0.14, 0.1, b * 2, TRIM, false); }
  put(a * 0.55, top, -b * 0.45, 1.8, 1.5, 1.8, of(IRON, 2.2)); put(a * 0.2, top, b * 0.5, 2.4, 1, 0.9, shade);
  for (const [q, dx, dz] of [[0, 0, 1], [1, 1, 0], [2, 0, -1], [3, -1, 0]]) { const P = mul(trs(a * 0.55 + dx * 0.9, top + 0.75, -b * 0.45 + dz * 0.9, [0, 1, 2, -1][q] * Math.PI / 2), trs(0, 0, 0.02)); for (let i = -3; i < 4; i++) stick(P, 0, i * 0.18, 0.02, 1.5, 0.05, 0.05, IRON); }
  on('cyl', trs(a * 0.55, top + 1.54, -b * 0.45, 0, 0, 0, 0.7, 0.12, 0.7), IRON); for (let i = 0; i < 4; i++) on('soft', trs(a * 0.55, top + 1.6, -b * 0.45, i * 0.785, 0, 0, 1.2, 0.03, 0.12), of(IRON, 2.6)); bit(a * 0.2, top + 1.03, b * 0.5, 2.6, 0.08, 1.1, TRIM);
  if (W.biome === 'desert') for (const s of [-1, 1]) { for (let i = -3; i <= 3; i++) { bit(i * a * 0.3, top + 0.95, s * (b - t / 2), a * 0.16, 0.36, t, C); on('cyl', trs(i * a * 0.3, top - 0.5, s * b, 0, Math.PI / 2, 0, 0.11, 0.8, 0.11), of([0.36, 0.25, 0.17], 1, -14)); } }
  else if (leafy) for (const s of [-1, 1]) for (let i = -4; i <= 4; i++) { on('leafyFar', trs(i * a * 0.22, top + 0.85 - Math.abs(i % 2) * 0.35, s * (b + 0.05), i, 0, 0, 0.55, 0.4, 0.28), W.leaf.map(v => v * rnd(0.85, 1.2)), -13); }
  else for (const s of [-1, 1]) for (let i = -6; i <= 6; i++) bit(i * a * 0.15, top + 0.52, s * (b + 0.06), a * 0.07, 0.24, 0.2, TRIM);       // dentils under the coping
  { const X = a * 0.75, Z = b * 0.05; on('cylFar', trs(X, top + 0.6, Z, 0, 0, 0, 0.05, 1.2, 0.05), IRON); on('sphere', trs(X, top + 1.35, Z, 0.7, -0.6, 0, 0.62, 0.62, 0.14), [0.85, 0.86, 0.88], -4); on('sphere', trs(X + 0.3, top + 1.65, Z + 0.35, 0, 0, 0, 0.08), [0.8, 0.15, 0.1]); }
  for (const f of [0, 2]) {                              // each doorway: frame, step, lanterns, pots, a striped awning on brackets
    const P = face(f, 0, 0); for (const s of [-1, 1]) { stick(P, s * 1.72, 1.4, 0.04, 0.26, 2.8, 0.46, STONE); stick(P, s * 2.15, 2.1, 0.12, 0.16, 0.3, 0.2, IRON); on('sphere', mul(P, trs(s * 2.15, 2.05, 0.28, 0, 0, 0, 0.11, 0.15, 0.11)), [1, 0.85, 0.5], 0.35 + night * 0.6); on('cylFar', mul(P, trs(s * 1.9, 2.8, 0.75, 0, 1.15, 0, 0.035, 1.5, 0.035)), IRON);
      on('spike', mul(P, trs(s * 2.4, 0.3, 0.55, 0, Math.PI, 0, 0.42, 0.62, 0.42)), of([0.62, 0.34, 0.24], 1)); if (W.biome === 'desert') { on('sphere', mul(P, trs(s * 2.4, 0.85, 0.55, 0, 0, 0, 0.26, 0.4, 0.26)), W.leaf); on('daisy', mul(P, trs(s * 2.4, 1.24, 0.55, 0, 0, 0, 0.16)), [0.98, 0.42, 0.5]); } else { on('leafy', mul(P, trs(s * 2.4, 0.95, 0.55, s, 0, 0, 0.42, 0.45, 0.42)), W.leaf, -13); if (W.biome === 'arctic') on('sphere', mul(P, trs(s * 2.4, 1.35, 0.55, 0, 0, 0, 0.34, 0.14, 0.34)), W.B.top); } }
    stick(P, 0, 0.03, 0.5, 3.9, 0.12, 0.95, STONE); for (let i = -4; i <= 4; i++) if (i & 1) stick(P, i * 0.49, 2.92, 0.7, 0.48, 0.14, 1.54, [0.95, 0.94, 0.9]);
    for (let i = 0; i < 6; i++) stick(P, (i - 2.5) * 0.5, 3.52, 0.2, 0.3, 0.34 - (i * 7 % 3) * 0.06, 0.05, [1, 1, 0.95], 0.9);
  }
  const [mx, mz] = quarter(turn, a - 0.8, b - 0.8); add('cyl', trs(p.x + mx, p.y + top + 2, p.z + mz, 0, 0, 0, 0.06, 4, 0.06), 0.3, 0.3, 0.34); add('sphere', trs(p.x + mx, p.y + top + 4.1, p.z + mz, 0, 0, 0, 0.2), 1, 0.25, 0.15, 1);
  for (const s of [-1, 1]) { put(0, 2.85, s * (b + 0.7), 4.4, 0.12, 1.5, sign, false); put(0, 3.1, s * (b + 0.08), 5.4, 0.7, 0.16, sign, false, 0.35); }
}
// Which way a hunter should walk when stairs or doors stand between it and you: a direction, or null for straight there
const storeyOf = (p, y) => clamp(Math.floor((y - p.y + 0.35) / STOREY), 0, p.storeys);
function wayTo(f, to3 = me) {
  const P = padAt(to3.x, to3.z), Q = padAt(f.x, f.z), p = Q || P;
  if (W.sites.length && !Q) { const way = wayDen(f, to3) || wayPark(f, to3) || wayStairs(f, to3); if (way) return way; }
  if (!p) return null;
  const back = (4 - p.turn) % 4, [x, z] = quarter(back, f.x - p.x, f.z - p.z), [mx, mz] = quarter(back, to3.x - p.x, to3.z - p.z), { a, b } = p, sx = -a + 0.3 + STAIR / 2, edge = -a + 0.3 + STAIR;
  let g;
  if (!Q) {                                              // outside, and you're in: round to the nearest door, then through it
    const s = z > 0 ? 1 : -1;
    if (Math.abs(x) < 1.3 && Math.abs(z) < b + 3.2) g = [0, s * (b - 1.6)];
    else if (Math.abs(z) < b + 1) g = [(x > 0 ? 1 : -1) * (a + 1.6), s * (b + 2.4)]; else g = [0, s * (b + 2)];
  } else {
    const door = z > 0 ? 1 : -1, from = storeyOf(p, f.y), to = P === Q ? storeyOf(p, to3.y) : 0, flight = x < edge && Math.abs(z) < RUN + 0.1;
    if (P === Q && !from && Math.abs(z) > b - 1.2 && Math.abs(x) < 1.7) g = [x * 0.5, door * (b - 1.8)];       // clear the door frame first
    else if (from < to) g = flight || (x < edge && z < -RUN) ? [sx, z < -RUN - 0.7 && Math.abs(x - sx) > 0.4 ? -RUN - 1.2 : RUN + 0.9] : z > RUN + 0.1 && x < edge + 0.7 ? [edge + 1, RUN + 0.9] : z > -RUN - 0.7 ? [edge + 1, -RUN - 1.4] : [sx, -RUN - 1.2];
    else if (x < edge + 0.6 && z < -RUN - 0.1 && z > -RUN - 2 && (P !== Q || from > to)) g = [edge + 1.2, -RUN - 1.3];       // just off the bottom step: get clear of the stairs
    else if (from > to || (flight && f.y - p.y - from * STOREY > 0.25)) g = flight || (x < edge && z > RUN) ? [sx, -RUN - 0.9] : z < RUN + 0.7 ? [edge + 1, RUN + 1.4] : [sx, RUN + 1.2];
    else if (P === Q) {                                  // same floor: only the railing round the stairs to think about
      const strip = x < edge + 0.1, yours = mx < edge + 0.1;
      if (flight && f.y - p.y - from * STOREY < -0.05) g = [sx, RUN + 0.9];
      else if (from && strip !== yours && Math.abs(strip ? mz : z) < RUN + 0.6 && Math.abs(x - edge) < 3) g = strip && Math.abs(z) < RUN + 0.6 ? [sx, (z > 0 ? 1 : -1) * (RUN + 1)] : [edge + (strip || Math.abs(z) < RUN + 0.6 ? 1 : -1), (strip ? z : mz) > 0 ? RUN + 1 : -RUN - 1];
      else return null;
    }
    else { const s = mz > 0 ? 1 : -1; g = Math.abs(x) > 1.1 ? [0, s * (b - 1.6)] : [0, s * (b + 3.4)]; }
  }
  const [dx, dz] = quarter(p.turn, g[0] - x, g[1] - z), l = hypot(dx, dz) || 1;
  return [dx / l, dz / l];
}

// Push something round out of every obstacle; true if it was touching one. Solids with a `lo` have a gap beneath.
function unstick(o, r, feet, limit = W.arena, tall = 1.7, giant = false) {        // giant: only buildings count, not trees and posts
  let touched = false;
  for (const s of around(o.x, o.z)) {
    if (giant && !s.box) continue;
    if ((feet > s.h - 0.39 && !s.tall) || feet + tall <= s.lo) continue;
    const dx = o.x - s.x, dz = o.z - s.z;
    if (s.box) {
      const px = s.hx + r - Math.abs(dx), pz = s.hz + r - Math.abs(dz);
      if (px <= 0 || pz <= 0) continue;
      if (px < pz) o.x += px * (Math.sign(dx) || 1); else o.z += pz * (Math.sign(dz) || 1);
      touched = true;
    } else {
      const d = hypot(dx, dz) || 0.01;
      if (d >= s.r + r) continue;
      o.x = s.x + dx / d * (s.r + r); o.z = s.z + dz / d * (s.r + r);
      touched = true;
    }
  }
  if (!giant) {                                          // the sides and back of a ramp, unless you're on it (or `o.on` it) already
    const here = W.cells.get(Math.floor(o.x / 32) * 4096 + Math.floor(o.z / 32));
    if (here) for (const k of here.ramps) {
      const [u, v] = onRamp(k, o.x, o.z), R = r / k.m, side = RAMP + R - Math.abs(v), back = R - u;
      if (k === o.on || u < -7 || side <= 0 || back <= 0 || deck(k, Math.min(u, 0), clamp(v, -RAMP, RAMP)) - feet < 0.5) continue;
      const p = (side < back ? side * (Math.sign(v) || 1) : back) * k.m; touched = true;
      if (side < back) { o.x += k.dz * p; o.z -= k.dx * p; } else { o.x += k.dx * p; o.z += k.dz * p; }
    }
  }
  const far = hypot(o.x, o.z);
  if (far > limit) { o.x *= limit / far; o.z *= limit / far; touched = touched || limit > W.arena; }
  return touched;
}
// Keeps an animal's head on the same side of the wall as the rest of it
function headClear(f, reach, feet, giant) {
  const x = f.x + Math.sin(f.yaw) * reach, z = f.z + Math.cos(f.yaw) * reach, q = { x, z }; if (!unstick(q, 0.12, feet, 1e9, 1.7, giant)) return false;
  f.x += clamp(q.x - x, -reach, reach); f.z += clamp(q.z - z, -reach, reach); return true;
}
function floorAt(x, z, feet) {
  let y = terrain(x, z);
  for (const s of around(x, z)) {
    if (s.tall || feet < s.h - 0.4) continue;
    if (s.box ? Math.abs(x - s.x) < s.hx + 0.2 && Math.abs(z - s.z) < s.hz + 0.2 : hypot(x - s.x, z - s.z) < s.r * 0.6) y = Math.max(y, s.h);
  }
  return y;
}
function blocked(x, y, z) {
  const list = around(x, z);
  for (let i = 0; i < list.length; i++) { const s = list[i]; if (y < s.h && !(y < s.lo) && (s.box ? Math.abs(x - s.x) < s.hx && Math.abs(z - s.z) < s.hz : hypot(x - s.x, z - s.z) < s.r)) return true; }
  return y < terrain(x, z);
}

// Distance along a ray to the first wall, tree or hill
let rays = 0;                                            // counts rays, so each thing is only tried once for each
function rayWorld(o, d, max = 420) {
  const [ox, oy, oz] = o, [dx, dy, dz] = d, flat = hypot(dx, dz), a = dx * dx + dz * dz, ray = ++rays, ix = Math.abs(dx) < 1e-6 ? 0 : 1 / dx, iy = Math.abs(dy) < 1e-6 ? 0 : 1 / dy, iz = Math.abs(dz) < 1e-6 ? 0 : 1 / dz;        // 0: runs level with that side
  let best = max, list = null;
  for (let q = 0; q <= best + 4; q += 4 / Math.max(flat, 0.05)) {
    const next = around(ox + dx * q, oz + dz * q); if (next === list) continue; list = next;
    for (let n = 0; n < list.length; n++) {
      const s = list[n]; if (s.ray === ray) continue; s.ray = ray;
      let t0 = 0, t1 = best, u, v;
      // The two sides first, as that's what most things are ruled out by, then top and bottom
      if (s.box) {
        if (ix) { u = (s.x - s.hx - ox) * ix; v = (s.x + s.hx - ox) * ix; if (u > v) { const w = u; u = v; v = w; } if (u > t0) t0 = u; if (v < t1) t1 = v; if (t0 > t1) continue; } else if (Math.abs(ox - s.x) > s.hx) continue;
        if (iz) { u = (s.z - s.hz - oz) * iz; v = (s.z + s.hz - oz) * iz; if (u > v) { const w = u; u = v; v = w; } if (u > t0) t0 = u; if (v < t1) t1 = v; if (t0 > t1) continue; } else if (Math.abs(oz - s.z) > s.hz) continue;
      } else {
        const x = ox - s.x, z = oz - s.z, b = x * dx + z * dz, q = b * b - a * (x * x + z * z - s.r * s.r); if (q < 0 || a < 1e-9) continue;
        const r = Math.sqrt(q); u = (-b - r) / a; v = (r - b) / a; if (u > t0) t0 = u; if (v < t1) t1 = v; if (t0 > t1) continue;
      }
      const lo = s.lo ?? -20;
      if (iy) { u = (lo - oy) * iy; v = (s.h - oy) * iy; if (u > v) { const w = u; u = v; v = w; } if (u > t0) t0 = u; if (v < t1) t1 = v; } else if (oy < lo || oy > s.h) continue;
      if (t0 <= t1) best = t0;
    }
  }
  for (let t = 0.5; t < best; t += t < 40 ? 0.5 : 1.2) {
    if (o[1] + d[1] * t < terrain(o[0] + d[0] * t, o[2] + d[2] * t)) return t;
  }
  return best;
}
