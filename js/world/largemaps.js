/* The large multiplayer maps: hills, roads, landmarks and cars, with room for 64. Each half is the other one turned round, near enough.
   Bases and flags are in data/arenas.js, and [x, z] here is always in metres from the middle */
'use strict';

// Both halves of a list of things that face somewhere: pads and landmarks by quarter turns, cars by angle
const faced = list => list.flatMap(o => [o, { ...o, x: -o.x, z: -o.z, turn: ((o.turn || 0) + 2) % 4, ...(o.look === undefined ? {} : { look: (o.look + 0.43) % 1 }) }]);
const parked = list => list.flatMap(([x, z, yaw]) => [[x, z, yaw], [-x, -z, yaw + Math.PI]]);
const pad = (x, z, turn, storeys, look, a = 8, b = 7.2) => ({ x, z, a, b, turn, storeys, look });
// Things scattered about: [x, z, how far out, how many]
function strew(places, make) { const q = rngOf(W.key + '|strew'); for (const [x, z, r, n, ...more] of places) for (let left = n, t = 0; left > 0 && t < n * 12; t++) { const a = q(0, TAU), d = Math.sqrt(q(0, 1)) * r; if (make(x + Math.cos(a) * d, z + Math.sin(a) * d, ...more)) left--; } }
const clearOf = (x, z, r) => W.clear(x, z, r) && around(x, z).every(s => hypot(Math.max(0, Math.abs(s.x - x) - (s.hx || s.r)), Math.max(0, Math.abs(s.z - z) - (s.hz || s.r))) > r + 1);
// A bit of cover behind every flag and in front of every base: sandbags, crates and barrels
function outposts(k) {
  const q = rngOf(W.key + '|outposts');
  for (const [i, s] of W.spawns.entries()) for (let j = 0, a = q(0, TAU); j < (i < 2 ? 4 : 8); j++, a += q(0.8, 1.4)) {
    const d = i < 2 ? q(19, 25) : q(6.5, 12), x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d; if (hypot(x, z) > W.arena - 8 || W.roads.gap(x, z) < ROAD + 2 || around(x, z).some(o => hypot(Math.max(0, Math.abs(o.x - x) - (o.hx || o.r)), Math.max(0, Math.abs(o.z - z) - (o.hz || o.r))) < 2.6)) continue;
    const y = terrain(x, z); if (wetAt(x, z) > 0) continue; k.on({ x, z, y, turn: 0 }, () => { if (j % 3 === 2) k.barrel(x, z, q.pick([[0.7, 0.25, 0.12], [0.16, 0.32, 0.5], [0.3, 0.4, 0.25]])); else if (j % 3) k.bags(x, z, Math.abs(Math.sin(a)) > 0.7, 6, 4); }); if (!(j % 3)) k.crates(x, z, 1 + j % 2);
  }
}
// A lattice mast on four legs, with a red light at the top
function mast(k, x, z, h, wide = 3.4) {
  const RED = [0.75, 0.13, 0.1], WHITE = [0.9, 0.9, 0.88], w = v => lerp(wide, 0.5, v / h), n = Math.round(h / 4.5);
  for (let i = 0; i < n; i++) { const a = i / n * h, b = (i + 1) / n * h, p = w(a), q = w(b), c = i % 2 ? WHITE : RED; for (const s of [-1, 1]) for (const t of [-1, 1]) { k.rod([x + s * p, a, z + t * p], [x + s * q, b, z + t * q], 0.16, c); k.rod([x + s * p, a, z + t * p], [x + (t > 0 ? -s : s) * q, b, z + (t > 0 ? t : -t) * q], 0.07, c); } for (const s of [-1, 1]) { k.rod([x - q, b, z + s * q], [x + q, b, z + s * q], 0.08, c); k.rod([x + s * q, b, z - q], [x + s * q, b, z + q], 0.08, c); } }
  for (const s of [-1, 1]) for (const t of [-1, 1]) k.box(x + s * wide - 0.55, z + t * wide - 0.55, x + s * wide + 0.55, z + t * wide + 0.55, 0, 1.3, [0.55, 0.55, 0.53], MAT.blocks);
  k.show('sphere', x, h + 0.6, z, 0.5, 0.5, 0.5, [1, 0.2, 0.12], 1); for (const [y, a] of [[h * 0.62, 0.4], [h * 0.74, 2.6], [h * 0.84, 4.4]]) k.show('sphere', x + Math.sin(a) * w(y), y, z + Math.cos(a) * w(y), 1.3, 1.3, 0.5, WHITE, MAT.metal, a);
}

/* Strongpoints: what the lanes are fought over and from. Each stands on level ground of its own, half this wide and half this deep, and
   is built in directions of its own: u along it, v across. Turned by quarter turns, 0 and 2 lying along x */
const POSTS = { fort: [10, 8.4], terrace: [16.4, 5], gantry: [17, 2.4], yard: [11, 9], lookout: [6, 5.2], ruin: [8, 6] };
const post = (name, x, z, turn = 0) => ({ kind: 'plot', post: name, x, z, turn, a: POSTS[name][0], b: POSTS[name][1] });
const TINTS = { tropics: [[0.86, 0.72, 0.52], [0.36, 0.56, 0.56]], desert: [[0.74, 0.6, 0.42], [0.52, 0.32, 0.2]], forest: [[0.52, 0.5, 0.44], [0.3, 0.38, 0.28]], city: [[0.56, 0.54, 0.5], [0.3, 0.34, 0.38]], arctic: [[0.5, 0.56, 0.6], [0.58, 0.24, 0.16]] };
function framed(k, s) {
  const long = s.turn % 2 === 0, g = s.turn < 2 ? 1 : -1, P = (u, v) => long ? [s.x + u * g, s.z + v * g] : [s.x + v * g, s.z + u * g];
  const box = (u0, v0, u1, v1, ...more) => { const a = P(u0, v0), b = P(u1, v1); k.box(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]), ...more); };
  return {
    P, box, wall(u0, v0, u1, v1, h, c, gaps = [], more) { const a = P(u0, v0), b = P(u1, v1), l = hypot(u1 - u0, v1 - v0); k.wall(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]), h, c, MAT.plaster, g > 0 ? gaps : gaps.map(([m, ...o]) => [l - m, ...o]).reverse(), more); },
    stairs(u, v, way, w, n, more) { const [a, b] = [[1, 0], [0, 1], [-1, 0], [0, -1]][way].map(q => q * g), [dx, dz] = long ? [a, b] : [b, a]; k.stairs(...P(u, v), dz > 0 ? 0 : dx > 0 ? 1 : dz < 0 ? 2 : 3, w, n, { open: true, ...more }); },
    // A chest-high edge to a roof, in lengths [from, to] with gaps to shoot and jump through
    edge(v, y, c, ...runs) { for (const [a, b] of runs) box(a, v - 0.12, b, v + 0.12, y, y + 0.9, c, MAT.plaster); }, side(u, y, c, ...runs) { for (const [a, b] of runs) box(u - 0.12, a, u + 0.12, b, y, y + 0.9, c, MAT.plaster); },
    container(u, v, along, c, more) { k.container(...P(u, v), along === long, c, more); }, crates(u, v, n = 2) { k.crates(...P(u, v), n); }, barrel(u, v, c, y) { k.barrel(...P(u, v), c, y); }, tank(u, v, ...more) { k.tank(...P(u, v), ...more); }, bags(u, v, along) { k.bags(...P(u, v), along === long, 5, 4); }
  };
}
const POST = {
  // A blockhouse open on every side, two ways up on to the roof, and a hut on top of that
  fort(k, f, [C, T]) {
    const { WIDE, WINDOW, DOOR, dim } = k, D = dim(T, 0.8), ends = [WIDE(4), WINDOW(8), WIDE(12)]; k.on(f.s, () => {
      f.box(-8, -6, 8, 6, -0.05, 0.04, dim(C, 0.6), MAT.blocks, false); f.wall(-8, -6, 8, -6, 3, C, ends); f.wall(-8, 6, 8, 6, 3, C, ends); f.wall(-8, -6, -8, 6, 3, C, [WIDE(6)]); f.wall(8, -6, 8, 6, 3, C, [WIDE(6)]); f.box(-8.2, -6.2, 8.2, 6.2, 3, 3.25, dim(C, 0.7), MAT.blocks);
      f.box(-2.6, -2.4, -2.3, 2.4, 0, 3, C, MAT.plaster); f.box(-2.3, -2.4, 0.4, -2.1, 0, 1.2, T, MAT.planks); f.box(2.6, 1, 5, 1.5, 0, 1.1, T, MAT.planks); f.box(3.4, -3.4, 3.8, -1.2, 0, 1.1, T, MAT.planks);
      for (const s of [-1, 1]) { f.stairs(s * -8, s * 7.2, s > 0 ? 0 : 2, 1.8, 12, { c: T, e: MAT.metal }); f.box(s * -1.4, s * 6.2, s * 0.8, s * 8.1, 3.05, 3.25, D, MAT.metal); f.edge(s * 6, 3.25, C, ...(s > 0 ? [[-8, -4.4], [-3, -1.7], [1.2, 3.6], [5, 8]] : [[-8, -5], [-3.6, -1.2], [1.7, 3], [4.4, 8]])); f.side(s * 8, 3.25, C, [-6, -2.6], [-1, 1], [2.6, 6]); }
      f.wall(1.4, -3.2, 1.4, 3.2, 2.7, T, [DOOR(3.2)], { y: 3.25, t: 0.22 }); f.wall(6.4, -3.2, 6.4, 3.2, 2.7, T, [WINDOW(3.2, 2.6)], { y: 3.25, t: 0.22 }); f.wall(1.4, -3.2, 6.4, -3.2, 2.7, T, [DOOR(2.5)], { y: 3.25, t: 0.22 }); f.wall(1.4, 3.2, 6.4, 3.2, 2.7, T, [DOOR(2.5)], { y: 3.25, t: 0.22 }); f.box(1.1, -3.5, 6.7, 3.5, 5.95, 6.15, D, MAT.metal);
      f.box(-5.4, -1.2, -3.8, 1.2, 3.25, 4.45, k.WOOD, MAT.wood); f.box(-1.6, 2.4, -0.4, 3.6, 3.25, 4.3, k.WOOD, MAT.wood);
    });
  },
  // Two shops with an alley between, under one long flat roof
  terrace(k, f, [C, T]) {
    const { WIDE, WINDOW, DOOR, dim } = k, D = dim(T, 0.8), front = [WINDOW(2.4), WIDE(6), WINDOW(9.6)]; k.on(f.s, () => {
      for (const [a, b, c] of [[-14, -2, C], [2, 14, dim(C, 0.86)]]) { f.box(a, -4, b, 4, -0.05, 0.04, dim(C, 0.6), MAT.blocks, false); f.wall(a, -4, b, -4, 3, c, front); f.wall(a, 4, b, 4, 3, c, front); f.wall(a, -4, a, 4, 3, c, [DOOR(4)]); f.wall(b, -4, b, 4, 3, c, [DOOR(4)]); f.box(a + 2.4, -1.4, a + 2.9, 1.6, 0, 1.1, k.WOOD, MAT.planks); f.box(b - 3.6, -0.3, b - 1.6, 0.3, 0, 1.1, k.WOOD, MAT.planks); f.box(a + 0.6, 4.05, b - 0.6, 5.1, 2.55, 2.68, T, MAT.knit, false); }
      f.box(-14.2, -4.2, 14.2, 4.2, 3, 3.25, dim(C, 0.7), MAT.blocks);
      for (const s of [-1, 1]) { f.stairs(s * -15.2, s * 4.2, s > 0 ? 3 : 1, 1.8, 12, { c: T, e: MAT.metal }); f.box(s * -16.1, s * -2.4, s * -14.2, s * -4.2, 3.05, 3.25, D, MAT.metal); f.side(s * -14.1, 3.25, C, s > 0 ? [-1.6, 4.1] : [-4.1, 1.6]); }
      f.edge(4.1, 3.25, C, [-14, -10.6], [-9, -5.6], [-3.8, -1.6], [1.6, 3.8], [5.6, 9], [10.6, 14]); f.edge(-4.1, 3.25, C, [-9.6, -6], [-4, -1.4], [1.4, 4], [6, 9.6]);
      f.tank(-11.6, 1.6, 1, 1.9, T, 3.25); f.box(-6.6, -1.4, -4.4, 0.4, 3.25, 4.45, [0.62, 0.64, 0.66], MAT.metal); f.box(-0.5, 0.4, 0.5, 2.6, 3.25, 5, C, MAT.plaster); f.box(4.6, 0, 6.8, 1.8, 3.25, 4.4, [0.62, 0.64, 0.66], MAT.metal); f.box(10, -2.4, 11.2, -1.2, 3.25, 4.5, k.WOOD, MAT.wood);
    });
  },
  // A footbridge, for getting over a road or a railway with a view up and down it
  gantry(k, f, [, T]) {
    const D = k.dim(T, 0.75); k.on(f.s, () => {
      f.box(-9, -1.6, 9, 1.6, 3.72, 3.92, T, MAT.metal); for (const s of [-1, 1]) { f.stairs(s * 16.7, 0, s > 0 ? 2 : 0, 2.6, 14, { c: T, e: MAT.metal }); for (const u of [6.6, 8.8]) for (const v of [-1.45, 1.45]) f.box(s * u - 0.14, v - 0.14, s * u + 0.14, v + 0.14, 0, 3.72, D, MAT.metal); f.edge(s * 1.5, 3.92, D, [-9, -4.8], [-3.4, 3.4], [4.8, 9]); }
      f.box(-0.5, -0.7, 0.5, 0.7, 3.92, 5, k.WOOD, MAT.wood); for (const s of [-1, 1]) f.box(s * 0.2, -1.6, s * 0.35, 1.6, 6.1, 6.3, D, MAT.metal); for (const v of [-1.5, 1.5]) f.box(-0.1, v - 0.1, 0.1, v + 0.1, 3.92, 6.3, D, MAT.metal); f.box(-1.8, -1.9, 1.8, 1.9, 6.3, 6.45, D, MAT.metal);
    });
    f.bags(-8, -3.4, true); f.bags(8, 3.4, true);
  },
  // Containers, with planks between their roofs, so there's a way round on top as well as below
  yard(k, f) {
    k.on(f.s, () => {
      const plank = (...q) => f.box(...q, 2.42, 2.6, k.WOOD, MAT.planks), Y = BOXES, n = Math.abs(Math.round(f.s.x + f.s.z)) % 6, c = i => Y[(n + i) % 6];
      f.container(-5, -6, true, c(0), { open: true }); f.container(5.2, -6, true, c(1)); f.container(5.2, -6, true, c(3), { y: 2.6, open: true }); f.container(-8.4, 2.4, false, c(2)); f.container(0, 0, false, c(4)); f.container(8, 3.4, false, c(5), { open: true });
      plank(-7.2, 1, -1.2, 2.6); plank(-1.95, -6.8, 2.15, -4.7); plank(-0.8, -4.7, 0.8, -3); plank(1.2, 1.2, 6.8, 2.6); f.stairs(0, 8.1, 3, 1.8, 9, { c: [0.5, 0.46, 0.4], e: MAT.metal }); f.box(-0.6, -1, 0.6, 0.2, 2.6, 3.7, k.WOOD, MAT.wood); f.box(-9.2, 3.4, -7.8, 4.6, 2.6, 3.7, k.WOOD, MAT.wood);
    });
    f.crates(-4, 6.2); f.crates(4, 7.2, 1); f.barrel(3.6, -2.6); f.barrel(4.3, -2.2, [0.16, 0.32, 0.5]); f.barrel(-4.6, -1.6, [0.3, 0.4, 0.25]);
  },
  // Two floors up, with a roof over your head and not much round your feet
  lookout(k, f, [, T]) {
    const D = k.dim(T, 0.75), B = k.WOOD; k.on(f.s, () => {
      f.box(-3.6, -3.2, 3.6, 3, 2.88, 3.08, B, MAT.planks); for (const u of [-3.4, 3.4]) for (const v of [-3, 2.8]) f.box(u - 0.15, v - 0.15, u + 0.15, v + 0.15, 0, 2.88, D, MAT.metal); f.stairs(-5.6, 3.9, 0, 1.7, 11, { c: T, e: MAT.metal }); f.box(0.45, 3, 2.6, 4.75, 2.88, 3.08, T, MAT.metal);
      f.side(-3.5, 3.08, T, [-3.2, 3]); f.side(3.5, 3.08, T, [-1.4, 3]); f.edge(2.9, 3.08, T, [-3.6, 0.3]); f.stairs(-2.95, -2.45, 0, 1.4, 11, { y: 3.08, c: T, e: MAT.metal }); f.box(3.1, -3.2, 4.6, -1.5, 5.96, 6.16, T, MAT.metal);
      f.box(-2.4, -1.6, 4.6, 2.4, 5.96, 6.16, B, MAT.planks); for (const u of [-2.2, 4.4]) for (const v of [-1.4, 2.2]) f.box(u - 0.1, v - 0.1, u + 0.1, v + 0.1, u < 0 && v < 0 ? 3.08 : v < 0 ? 6.16 : 0, 8.9, D, MAT.metal); f.edge(2.3, 6.16, T, [-2.4, 0.4], [1.8, 4.6]); f.side(-2.3, 6.16, T, [-1.6, 2.4]); f.side(4.5, 6.16, T, [-3.2, 2.4]); f.edge(-1.5, 6.16, T, [-2.4, 1.6]); f.box(-2.9, -2, 5.1, 2.9, 8.9, 9.08, D, MAT.tin);
    });
    f.crates(0.6, -0.4); f.barrel(-2.4, 1.4);
  },
  // What's left of a house: broken walls, and half an upstairs
  ruin(k, f, [C]) {
    const q = rngOf(W.key + f.s.x + '|' + f.s.z), W1 = k.dim(C, 0.9); k.on(f.s, () => {
      f.box(-7, -5, 7, 5, -0.05, 0.03, k.dim(C, 0.55), MAT.blocks, false); const run = (a, b, put, hs) => { const n = hs.length, w = (b - a) / n; hs.forEach((h, i) => h && put(a + i * w, a + (i + 1) * w, h * q(0.9, 1.1))); };
      run(-7, 7, (a, b, h) => f.box(a, -5.15, b, -4.85, 0, h, C, MAT.plaster), [4.4, 4.6, 0, 3.8, 3, 1.1, 0, 1.2, 2, 2.6]); run(-7, 7, (a, b, h) => f.box(a, 4.85, b, 5.15, 0, h, C, MAT.plaster), [3, 1.1, 0, 0, 1.2, 2.4, 1.1, 0, 1, 0.8]); run(-4.7, 4.7, (a, b, h) => f.box(-7.15, a, -6.85, b, 0, h, W1, MAT.plaster), [4.6, 4.2, 0, 1.2, 2.8]); run(-4.7, 4.7, (a, b, h) => f.box(6.85, a, 7.15, b, 0, h, W1, MAT.plaster), [2.6, 0, 1.2, 0, 1]);
      f.box(-7, -5, -1, 0.6, 2.88, 3.08, k.WOOD, MAT.planks); f.box(-1.4, 0.2, -1, 0.6, 0, 2.88, C, MAT.plaster); f.stairs(5.05, -3.9, 2, 1.7, 11, { c: k.dim(C, 0.8), e: MAT.blocks }); f.box(-3.4, -0.2, -1.6, 0.5, 3.08, 4, C, MAT.plaster); f.box(1.4, 1, 1.8, 3.4, 0, 1.2, C, MAT.plaster); f.box(-4.6, 2.2, -2.4, 2.6, 0, 1.1, C, MAT.plaster);
    });
    f.barrel(4.6, 3.4);
  }
};
function strongpoints(k) { for (const s of W.sites) if (s.post) POST[s.post](k, Object.assign(framed(k, s), { s }), TINTS[W.biome] || TINTS.city); }
// Wherever there's still nothing to get behind for a good way round, something's put there. Roads are left alone for driving on
function noGaps(k, plant, trees, step = 11, room = 5.6) {
  const q = rngOf(W.key + '|gaps'), A = W.arena - 7, C = (TINTS[W.biome] || TINTS.city)[0], n = Math.ceil(A / step);
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
    const x = (i + (j & 1) / 2) * step + q(-2, 2), z = j * step + q(-2, 2), what = q(0, 1), along = q.chance(0.5); if (hypot(x, z) > A || W.roads.gap(x, z) < ROAD + 2.4 || wetAt(x, z) > 0.05 || W.spawns.some((s, i) => hypot(s.x - x, s.z - z) < (i < 2 ? 9 : 5)) || W.garage.some(c => hypot(c.x - x, c.z - z) < 5)) continue;
    if (around(x, z).some(s => hypot(Math.max(0, Math.abs(s.x - x) - (s.hx || s.r)), Math.max(0, Math.abs(s.z - z) - (s.hz || s.r))) < room)) continue;
    const y = Math.min(terrain(x - 1.5, z), terrain(x + 1.5, z), terrain(x, z - 1.5), terrain(x, z + 1.5)), at = { x, z, y, turn: 0 };
    if (what < 0.2) k.on(at, () => k.container(x, z, along, q.pick(BOXES), { open: q.chance(0.5) })); else if (what < 0.36) k.on(at, () => k.rock(x, z, q(1.5, 2.6), q(1.8, 3.6)));
    else if (what < 0.54) k.on(at, () => { const h = q.pick([1.15, 1.15, 2.3]), s = q.pick([-1, 1]), u = along ? 2.4 : 0.17, v = along ? 0.17 : 2.4; k.box(x - u, z - v, x + u, z + v, 0, h, C, MAT.plaster); if (along) k.box(x + s * 2.4 - 0.17, z, x + s * 2.4 + 0.17, z + 2.2, 0, 1.15, C, MAT.plaster); else k.box(x, z + s * 2.4 - 0.17, x + 2.2, z + s * 2.4 + 0.17, 0, 1.15, C, MAT.plaster); });
    else if (what < 0.68) k.crates(x, z, 2); else if (what < 0.8) k.on(at, () => k.bags(x, z, along, 6, 4)); else if (what < 0.86) k.wreck(x, z, q(0, 6), q.pick([[0.5, 0.3, 0.2], [0.3, 0.4, 0.3], [0.2, 0.42, 0.62]])); else if (!plant?.(x, z, q.pick(trees))) k.crates(x, z, 1);
  }
}

Object.assign(LAYOUT, {
  /* A bent strip of land round a lagoon, with an airstrip along the bottom */
  horseshoe: {
    roads: () => [winding(true, [0, 116], [-60, 104], [-86, 62], [-88, 12], [-82, -34], [-50, -66], [0, -74], [50, -66], [82, -34], [88, 12], [86, 62], [60, 104]), straight(-50, -66, -57, -92), straight(50, -66, 57, -92)],
    // North by the road, straight over the lagoon by the boardwalk, or south past the airstrip
    sites: [{ kind: 'greatlake', grand: true, k: 0.8, x: 0, z: 24, R: 50, deep: 1.1, isle: { x: 0, z: -14.5, r: 13.8 } }, { kind: 'plot', strip: true, x: 0, z: -114, a: 48, b: 13 }, { kind: 'bunker', x: -98, z: -68, turn: 1 }, { kind: 'bunker', x: 98, z: -68, turn: 1 }, { kind: 'petrol', x: -115, z: 42, turn: 1 }, { kind: 'petrol', x: 115, z: 42, turn: 3 },
      post('terrace', -71.5, 6, 1), post('terrace', 71.5, 6, 3), post('gantry', -87, 35), post('gantry', 87, 35, 2), post('fort', 0, -53), post('fort', 0, 133, 2), post('yard', 0, 97), post('ruin', -33, -51), post('ruin', 33, -51, 2), post('lookout', -17, -92, 2), post('lookout', 17, -92)],
    hills: [[-126, -24, 4, 22], [126, -24, 4, 22], [-42, 138, 3, 20], [42, 138, 3, 20]],
    pads: [pad(-112, -8, 1, 2, 0.2), pad(112, -8, 3, 2, 0.7), pad(-54, 82, 2, 3, 0.55), pad(54, 82, 2, 3, 0.85), pad(-35, -88.5, 2, 2, 0.4), pad(35, -88.5, 2, 2, 0.1)],
    cars: [[-91, 52, 0], [91, 52, 0], [-74, 96, 0.6], [74, 96, -0.6], [-82, 78, 0.3], [82, 78, -0.3], [-93, 16, 0], [93, 16, 0], [-72, -54, 2], [72, -54, -2], [-10, -79, 1.6], [10, -79, -1.6]],
    loot: [[-36, -114, true], [36, -114, true], [-100, 12], [100, 12], [-78, -78], [78, -78], [0, 121], [-46, 122], [46, 122]],
    build(k, add, { house, plant }) {
      const plot = W.sites.find(s => s.strip), TIN = [0.55, 0.6, 0.58];
      k.on(plot, () => {
        k.floor(-48, -120, 48, -107, [0.27, 0.28, 0.3]); for (let i = -7; i <= 7; i++) k.box(i * 6 - 1.6, -113.7, i * 6 + 1.6, -113.3, 0.02, 0.045, k.WHITE, 0, false);
        for (const s of [-1, 1]) {                       // hangars at either end, open at both sides
          const a = s * 22, b = s * 38, x0 = Math.min(a, b), x1 = Math.max(a, b); for (const x of [x0, x1]) k.wall(x, -126, x, -114.5, 5, TIN, MAT.tin, [[5.6, 2, 0, 2.4]]); k.box(x0 - 0.4, -126.4, x1 + 0.4, -114, 5, 5.3, k.dim(TIN, 0.7), MAT.tin); k.wall(x0, -126, x1, -126, 5, TIN, MAT.tin, [[8, 5, 0, 3.6]]);
          k.crates(x0 + 2, -124, 2); k.barrel(x1 - 1.4, -124.4); k.barrel(x1 - 2.2, -124.6); k.container(s * 43, -123, true, BOXES[s > 0 ? 1 : 3], { open: true });
        }
        k.room(-5, -125.6, 5, -118.6, 3, [0.85, 0.82, 0.7], MAT.plaster, { s: [k.DOOR(5)], n: [k.WINDOW(3), k.WINDOW(7)], w: [k.WINDOW(3.5)], e: [k.WINDOW(3.5)] }, { roof: [0.4, 0.45, 0.42], lip: 0.9 }); k.stairs(6.05, -118.6, 2, 1.8, 11, { open: true }); k.box(5, -125.6, 6.9, -124.6, 2.98, 3.2, [0.5, 0.5, 0.48], MAT.blocks);
        k.show('cyl', 0, 8, -125, 0.12, 10, 0.12, k.IRON, MAT.metal); k.show('cone', 0.9, 12.4, -125, 0.35, 1.8, 0.35, [1, 0.45, 0.1], MAT.knit, 0, 0, Math.PI / 2);
      });
      for (const s of [-1, 1]) { k.rack(s * 106, 92, s > 0 ? 3 : 1); k.rack(s * 104, 78, s > 0 ? 3 : 1); k.rack(s * 14, -105.4, 0); }
      strongpoints(k);
      // The boardwalk: out from either shore to the island, with something to duck behind on the way
      const lake = W.sites.find(s => s.R), Z = lake.z + lake.isle.z, PLANK = [0.56, 0.42, 0.28]; for (const s of [-1, 1]) k.on({ x: 0, z: 0, y: lake.y, turn: 0 }, () => {
        const X = (a, b, z0, z1, ...more) => k.box(s > 0 ? a : -b, z0, s > 0 ? b : -a, z1, ...more); X(10, 60, Z - 1.9, Z + 1.9, 0.62, 0.84, PLANK, -11); for (let i = 0; i < 3; i++) X(60 + i * 0.55, 60.55 + i * 0.55, Z - 1.9, Z + 1.9, 0, 0.62 - i * 0.24, PLANK, -5); for (let x = 12; x < 60; x += 6) for (const q of [-1, 1]) X(x - 0.14, x + 0.14, Z + q * 1.8 - 0.14, Z + q * 1.8 + 0.14, -2.4, 1.7, k.dim(PLANK, 0.7), -5);
        X(30, 40, Z - 6.4, Z + 6.4, 0.6, 0.84, PLANK, -11); X(31, 33.4, Z + 3, Z + 5.4, 0.84, 2.2, k.WOOD, -5); X(36.6, 39, Z - 5.4, Z - 3, 0.84, 2.2, k.WOOD, -5); X(34.6, 35.4, Z - 1.2, Z + 1.2, 0.84, 1.95, k.WOOD, -5); for (const [x, q] of [[20, 1.2], [25, -1.2], [46, 1.2], [52, -1.2]]) X(x - 0.6, x + 0.6, Z + q - 0.6, Z + q + 0.6, 0.84, 1.95, k.WOOD, -5);
      });
      strew([[-108, 16, 26, 7], [108, 16, 26, 7], [-92, 96, 32, 6], [92, 96, 32, 6], [0, -92, 50, 5], [-86, -70, 34, 5], [86, -70, 34, 5], [0, 128, 60, 7]], (x, z) => hypot(x, z) < W.arena - 12 && house(x, z)); outposts(k); noGaps(k, plant, ['palms', 'oaks']);
      strew([[0, 0, 146, 120, 'palms'], [0, 0, 146, 60, 'ferns'], [0, 0, 146, 20, 'oaks']], (x, z, kind) => plant(x, z, kind));
    }
  },

  /* Streets, squares and flat roofs, and a wide road down the middle that nobody crosses twice */
  oldtown: {
    roads: () => [straight(-134, 0, 134, 0), straight(-96, 50, 96, 50), straight(-96, -50, 96, -50), straight(-70, -92, -70, 92), straight(-24, -116, -24, 116), straight(24, -116, 24, 116), straight(70, -92, 70, 92)],
    // The main road, and a back street each side of it. The roofs in between are joined up over the top
    sites: faced([{ kind: 'carpark', x: 47, z: 75, turn: 0 }, { kind: 'petrol', x: 47, z: 31, turn: 2 }, { kind: 'bunker', x: -99, z: 30, turn: 0 }, post('terrace', -47, 11.7), post('terrace', 47, 11.7), post('gantry', -10.5, 0, 1), post('lookout', 0, 12.6, 2), post('ruin', -90, 66), post('yard', 92, 72)]), hills: twice([[-98, 84, 3, 22]]),
    pads: faced([pad(-47, 30, 0, 3, 0.2), pad(0, 30, 1, 3, 0.62), pad(-47, 76, 2, 2, 0.8), pad(0, 74, 1, 2, 0.15), pad(-97, -28, 1, 2, 0.45)]),
    cars: parked([[-112, 14, 1.57], [-112, -14, 1.57], [-102, 9, 1.57], [-66, 2.5, 1.57], [-21, 44, 0], [-67, -40, 0]]),
    loot: twice([[-15, 8, true], [-80, 14], [-34, 42], [-84, 56], [-14, 92], [33, 24]]),
    build(k, add, { house, plant }) {
      const SAND = [0.74, 0.6, 0.42];
      strongpoints(k);
      const deck = (x, y) => k.on({ x: 0, z: 0, y, turn: 0 }, () => { k.box(x - 1.7, -7.9, x + 1.7, 7.9, 3.02, 3.24, k.WOOD, MAT.planks); for (const q of [-1, 1]) { k.box(x + q * 1.6 - 0.1, -7.2, x + q * 1.6 + 0.1, -2.6, 3.24, 4.15, SAND, MAT.plaster); k.box(x + q * 1.6 - 0.1, 2.6, x + q * 1.6 + 0.1, 7.2, 3.24, 4.15, SAND, MAT.plaster); k.box(x + q * 1.4 - 0.2, q * 6 - 0.2, x + q * 1.4 + 0.2, q * 6 + 0.2, 0, 3.02, k.dim(SAND, 0.8), MAT.plaster); } k.box(x - 0.6, -0.6, x + 0.6, 0.6, 3.24, 4.3, k.WOOD, MAT.wood); });
      for (const x of [-47, 47]) deck(x, Math.max(...W.sites.filter(s => s.post === 'terrace' && s.x === x).map(s => s.y)));
      for (const s of [-1, 1]) {
        for (const [x, z, c] of [[-16, 9, [0.7, 0.2, 0.15]], [-15.6, 14, [0.2, 0.4, 0.55]], [15.6, 15, [0.75, 0.55, 0.15]], [16, 9.6, [0.3, 0.5, 0.3]]]) if (clearOf(x * s, z * s, 0.8)) k.on({ x: 0, z: 0, y: terrain(x * s, z * s), turn: 0 }, () => k.stall(x * s, z * s, true, c));
        k.rack(s * -106, s * 20, s > 0 ? 1 : 3); k.rack(s * -106, s * -14, s > 0 ? 1 : 3); k.rack(s * 18, s * 18, s > 0 ? 3 : 1);
        // Low walls to get across the main road by
        for (const x of [-90, -58, -34, 30]) k.on({ x: 0, z: 0, y: terrain(x, 0), turn: 0 }, () => k.bags(x, s * 3.2, false, 5, 4)); k.on({ x: 0, z: 0, y: terrain(s * 82, 0), turn: 0 }, () => { k.container(s * 82, s * 2.4, true, BOXES[0], { open: true }); });
      }
      k.bus(-40, -2.2, 1.45); k.lorry(56, 2, -1.5); k.wreck(-25, 28, 0.4, [0.5, 0.3, 0.2]); k.wreck(25, -28, 2.8, [0.3, 0.4, 0.3]);
      strew([[-47, 30, 26, 5], [47, -30, 26, 5], [0, 74, 30, 5], [0, -74, 30, 5], [47, 76, 34, 6], [-47, -76, 34, 6], [-96, 40, 32, 7], [96, -40, 32, 7], [-96, -44, 34, 8], [96, 44, 34, 8], [0, 0, 128, 60]], (x, z) => hypot(x, z) < W.arena - 12 && W.roads.gap(x, z) < 22 && house(x, z)); outposts(k); noGaps(k, plant, ['palms', 'cactus', 'stones']);
      strew([[0, 0, 134, 36, 'palms'], [0, 0, 134, 36, 'cactus'], [0, 0, 134, 20, 'stones']], (x, z, kind) => plant(x, z, kind));
    }
  },

  /* A hill in the woods with a mast on it that can be seen from everywhere */
  radiomast: {
    roads: () => [winding(true, [-74, 3], [-66, 45], [-34, 63], [6, 60], [45, 45], [74, -3], [66, -45], [34, -63], [-6, -60], [-45, -45]), winding(false, [-150, 34], [-122, 22], [-98, 8], [-74, 3]), winding(false, [150, -34], [122, -22], [98, -8], [74, -3]), winding(false, [-34, 63], [-26, 31], [-12, 9], [12, -9], [26, -31], [34, -63])],
    // Round either side of the hill by road, or over the top past the mast
    sites: faced([{ kind: 'petrol', x: -50, z: 85, turn: 0 }, { kind: 'bunker', x: 25, z: 27, turn: 1 }, { kind: 'lake', x: -58, z: -104, R: 18 }, { kind: 'grove', x: -94, z: 78 }, { kind: 'tower', x: -13, z: 118, turn: 0 }, { kind: 'castle', x: 27, z: 102, turn: 0 }, post('fort', -82, -34), post('terrace', -48, 23, 1), post('yard', -39, -5), post('gantry', 8, 60.5, 1), post('ruin', -5, 36), post('lookout', -56, -72)]),
    hills: [[0, 0, 9, 62], ...twice([[-118, -70, 5, 34], [66, 122, 5, 32]])],
    pads: faced([pad(-102, -13, 1, 2, 0.3), pad(-90, -58, 0, 2, 0.75), pad(-23, 88, 2, 3, 0.55)]),
    cars: parked([[-130, 38, 1.6], [-128, 14, 1.4], [-138, 22, 1.5], [-78, -14, 0], [-40, 52, 1.2], [-16, 20, 0.6]]),
    loot: twice([[-7, -9, true], [-104, -34], [-70, -20], [-34, 98], [-112, 46], [-46, -28], [44, 78]]),
    build(k, add, { house, plant }) {
      const y = terrain(0, 0), GREY = [0.5, 0.53, 0.5];
      k.on({ x: 0, z: 0, y: y - 0.3, turn: 0 }, () => mast(k, 0, 0, 58));
      for (const s of [-1, 1]) {
        const x = s * -12, z = s * -8, Y = Math.max(...[[-3, -3], [3, 3], [-3, 3], [3, -3]].map(([a, b]) => terrain(x + a, z + b))); k.on({ x: 0, z: 0, y: Y, turn: 0 }, () => { k.box(x - 3.4, z - 3, x + 3.4, z + 3, -1.6, 0.05, GREY, MAT.blocks); k.room(x - 3.2, z - 2.8, x + 3.2, z + 2.8, 2.7, GREY, MAT.tin, { n: [k.DOOR(3.2)], s: [k.DOOR(3.2)], e: [k.WINDOW(2.6)], w: [k.WINDOW(2.6)] }, { y: 0.05 }); });
        k.rack(s * -132, s * 46, s > 0 ? 1 : 3); k.rack(s * -142, s * 12, s > 0 ? 1 : 3); k.rack(s * 14, s * 12, s > 0 ? 0 : 2);
      }
      strongpoints(k); strew([[-90, -30, 36, 9], [90, 30, 36, 9], [-40, 84, 36, 6], [40, -84, 36, 6], [-100, 30, 34, 6], [100, -30, 34, 6]], (x, z) => hypot(x, z) < W.arena - 12 && house(x, z)); outposts(k); noGaps(k, plant, ['pines', 'pines', 'oaks', 'birches']);
      strew([[-24, 0, 44, 20, 'pines'], [24, 0, 44, 20, 'pines'], [-100, 46, 46, 55, 'pines'], [100, -46, 46, 55, 'pines'], [0, 112, 46, 34, 'oaks'], [0, -112, 46, 34, 'oaks'], [0, 0, 152, 60, 'birches'], [0, 0, 152, 40, 'oaks']], (x, z, kind) => hypot(x, z) > 20 && plant(x, z, kind));
    }
  },

  /* One long station hall with a park at one end and offices at the other. Close quarters, by the standards of these */
  underground: {
    roads: () => [straight(-98, 40, 98, 40), straight(-98, -40, 98, -40), straight(-98, -40, -98, 40), straight(98, -40, 98, 40)],
    // A street either side, and the hall between, which has a roof you can get on to
    sites: faced([{ kind: 'crane', x: -40, z: 74, turn: 0 }, { kind: 'carpark', x: 40, z: 74, turn: 0 }, post('terrace', -24, 25.4), post('gantry', 4, 40, 1), post('fort', 80, 18, 1)]), pads: faced([pad(-82, 62, 2, 4, 0.3), pad(0, 68, 2, 3, 0.7), pad(-80, 19, 1, 3, 0.5), pad(84, 68, 2, 3, 0.1)]),
    cars: parked([[-105, 16, 0], [-105, -16, 0], [-112, 28, 1.6], [-56, 36, 1.57], [20, 44, 1.57]]),
    loot: twice([[-30, 9.8, true], [-54, -10], [-88, 4], [-62, 28], [20, 30], [-106, 50]]),
    build(k, add, { tall }) {
      const TILE = [0.82, 0.84, 0.82], GREEN = [0.12, 0.32, 0.26], STEEL = [0.34, 0.37, 0.4], L = 62, D = 14, H = 7.2, A = W.arena;
      k.floor(-L - 0.2, -D - 0.2, L + 0.2, D + 0.2, [0.46, 0.46, 0.45]);
      strongpoints(k);
      // The hall. Ways in at the ends and all along the sides
      const side = [[10, 4, 0, 3], [31, 3, 0, 2.6], [52, 5, 0, 3], [72, 5, 0, 3], [93, 3, 0, 2.6], [114, 4, 0, 3]]; for (const s of [-1, 1]) { k.wall(-L, s * D, L, s * D, H, TILE, MAT.brick, side); k.wall(s * L, -D, s * L, D, H, TILE, MAT.brick, [[4.6, 3.4, 0, 3], [14, 6, 0, 3.6], [23.4, 3.4, 0, 3]]); }
      for (let i = -5; i < 5; i++) { const x0 = i * L / 5, x1 = x0 + L / 5; k.box(x0, -D - 0.4, x1, -3.4, H, H + 0.3, k.dim(STEEL, 0.8), MAT.tin); k.box(x0, 3.4, x1, D + 0.4, H, H + 0.3, k.dim(STEEL, 0.8), MAT.tin); k.box(x0 + 0.3, -3.4, x1 - 0.3, 3.4, H + 0.9, H + 1.1, [0.5, 0.66, 0.72], MAT.gloss); for (const s of [-1, 1]) k.box(x0, s * 3.4 - 0.12, x1, s * 3.4 + 0.12, H, H + 1, STEEL, MAT.metal); k.box(x0 - 0.15, -3.4, x0 + 0.15, 3.4, H + 0.6, H + 1.15, STEEL, MAT.metal); }
      // A platform up the middle, tracks either side, and a train in each
      k.box(-52, -3.6, 52, 3.6, 0, 0.56, [0.62, 0.6, 0.56], MAT.blocks); for (const s of [-1, 1]) { k.box(-52, s * 3.6 - 0.15, 52, s * 3.6 + 0.15, 0.5, 0.58, [0.95, 0.75, 0.15], 0, false); k.box(s * 52, -3.6, s * 52.6, 3.6, 0, 0.28, [0.6, 0.6, 0.58], MAT.blocks); for (const x of [-34, 0, 34]) k.box(x - 2, s * 3.6, x + 2, s * 4.2, 0, 0.28, [0.6, 0.6, 0.58], MAT.blocks); k.rails(-L, L, s * 7.4); }
      for (let i = -4; i <= 4; i++) for (const s of [-1, 1]) if (i) { k.box(i * 11 - 0.35, s * 2.5 - 0.35, i * 11 + 0.35, s * 2.5 + 0.35, 0.56, H, GREEN, MAT.metal); k.lampAt(i * 11, 4.6, s * 1.2); }
      both((at, s) => {
        for (const [x, c] of [[-41, [0.7, 0.72, 0.75]], [-31.6, [0.75, 0.14, 0.12]], [-8, [0.7, 0.72, 0.75]], [17, [0.75, 0.14, 0.12]]]) k.wagon(...at(x, 7.4), true, c, 'box');
        // A bridge over the lot, with stairs up from both walls
        const X = at(-22, 0)[0]; k.deck(X - 1.6, -9.6, X + 1.6, 9.6, 3.92, STEEL, MAT.metal, 'we', false); for (const t of [-1, 1]) { k.stairs(X + s * -1.6 - s * 7.7, t * 11.4, s > 0 ? 1 : 3, 2.4, 14, { open: true, c: STEEL, e: MAT.metal }); k.box(X - 1.6, Math.min(t * 9.6, t * 12.6), X + 1.6, Math.max(t * 9.6, t * 12.6), 3.72, 3.92, STEEL, MAT.metal); }
        for (const [x, z] of [[-47, 0], [-27, 0], [-5.5, 0]]) { const [a, b] = at(x, z); k.box(a - 1.5, b - 0.35, a + 1.5, b + 0.35, 0.56, 1.02, k.WOOD, MAT.wood); } k.box(...flip(s, -39, -1, -36, 1), 0.56, 3.1, GREEN, MAT.planks);        // benches and a kiosk
        k.crates(...at(-56, 6), 2); k.barrel(...at(-57, -5)); k.barrel(...at(-56.3, -5.4)); k.bags(...at(-46, 11.6), false, 5, 4); k.bags(...at(-12, 11.6), false, 5, 4); k.rack(...at(-107, 8), s > 0 ? 1 : 3); k.rack(...at(-107, -8), s > 0 ? 1 : 3); k.rack(...at(-59.5, 11), s > 0 ? 2 : 0);
        k.show('box', ...[at(-L - 0.35, 0)[0], 5.4, 0], 0.2, 1.4, 11, GREEN, 0.15); k.show('box', at(-L - 0.5, 0)[0], 5.4, 0, 0.1, 0.5, 8, k.WHITE, 0.5);
        // Outside: shops along the back of both streets, things in the road
        for (const [x, w, c] of [[-20, 9, [0.6, 0.32, 0.24]], [20, 9, [0.52, 0.5, 0.46]], [60, 8, [0.7, 0.66, 0.56]], [-62, 8, [0.42, 0.44, 0.48]]]) { const [a, b] = at(x, 53.2); k.room(a - w, b - 5, a + w, b + 5, 3.6, c, MAT.brick, { n: [k.WIDE(w - 3), k.DOOR(w + 5)], s: [k.DOOR(w - 5), k.WIDE(w + 3)], w: [k.WINDOW(5)], e: [k.WINDOW(5)] }, { roof: [0.3, 0.31, 0.33], lip: 0.8, ground: [[0.4, 0.38, 0.36], MAT.blocks] }); for (const t of [-1, 1]) k.box(a + t * 3 - 1.3, b + 1, a + t * 3 + 1.3, b + 1.7, 0, 1, k.WOOD, MAT.planks); }
        k.bus(...at(-34, 38.4), s > 0 ? 1.57 : -1.57); k.wreck(...at(42, 41), 1.4, [0.2, 0.42, 0.62]); k.lorry(...at(-97, -20), 0.1); k.container(...at(18, 24), false, BOXES[3], { open: true }); k.container(...at(30, 21.4), true, BOXES[1]); k.container(...at(30, 21.4), true, BOXES[4], { y: 2.6 }); k.container(...at(46, 28), true, BOXES[2], { open: true }); k.crates(...at(25, 23.2), 2); k.barrier(...((a, b) => a[0] < b[0] ? [...a, b[0]] : [...b, a[0]])(at(-70, 40), at(-64, 40)));
        // From the roof of the shops up on to the roof of the hall, and something to hide behind once you're there
        { const x = q => at(-24 + q, 0)[0], X = (a, z0, b, z1, ...more) => k.box(...flip(s, -24 + a, z0, -24 + b, z1), ...more); X(-13.4, 19.3, -12, 21.4, 3.05, 3.25, STEEL, -4); k.stairs(x(-12), s * 20.2, s > 0 ? 1 : 3, 1.8, 16, { y: 3.25, c: STEEL, e: MAT.metal, open: true }); X(-3.2, 13.8, -1, 21.1, 7.35, 7.55, STEEL, -4); for (const q of [-1.2, -3]) X(q - 0.12, 20.8, q + 0.12, 21.04, 3.25, 7.35, STEEL, -4); }
        for (const [x, z] of [[-52, 8], [-40, 11], [-33, 6], [-12, 9.6], [-2, 6], [10, 11], [22, 7], [36, 10], [50, 6.4]]) { const [a, b] = at(x, z); k.box(a - 1.3, b - 0.9, a + 1.3, b + 0.9, H + 0.3, H + 1.5, [0.62, 0.64, 0.66], MAT.metal); }
        for (const [x, z] of [[-70, 31], [-82, 4], [-90, -4], [-68, -8], [-64, -31], [-106, 40], [-120, 30], [-122, -28], [-50, 22], [-104, 58], [-68, 8], [-112, -46]]) { const [a, b] = at(x, z); if (!clearOf(a, b, 1.5)) continue; const n0 = scenery.length, o = tall.oaks(a, b, 1 + (x * 7 + z & 3) * 0.15); prop('tree', n0, solid({ x: a, z: b, r: o.r, h: terrain(a, b) + o.h, tall: true })); }
        for (const [x, z] of [[-90, 34], [-50, 34], [-6, 34], [30, 34], [70, 34], [-92, 12], [-92, -26]]) { const [a, b] = at(x, z); if (clearOf(a, b, 0.4)) k.lamp(a, b); }
      });
      // Offices all the way round, up against the glass
      const q = rngOf(W.key + '|offices'); for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, w = q(5, 7.5), d = A - 8 - w * 0.3, x = Math.cos(a) * d, z = Math.sin(a) * d; if (Math.abs(z) < 34 && Math.abs(x) > 90 || !clearOf(x, z, w * 0.9)) continue; k.skyscraper(x, z, w, w, q(14, 34), q.pick([[0.3, 0.33, 0.4], [0.42, 0.4, 0.38], [0.5, 0.36, 0.3], [0.26, 0.3, 0.34]])); }
      strew([[-82, 0, 18, 7], [82, 0, 18, 7]], (x, z) => { if (!clearOf(x, z, 1.6)) return false; k.hedge(x, z, 1.8, 0.55); return true; }); outposts(k); noGaps(k, null, []);
    }
  },

  /* A goods train standing across the snow, with a village each side of it */
  branchline: {
    roads: () => [winding(false, [-156, 5], [-120, 11], [-90, 11], [-63, 30], [-30, 39], [3, 35], [39, 45], [78, 32], [112, 18], [120, 11], [156, 11]), winding(false, [156, -5], [120, -11], [90, -11], [63, -30], [30, -39], [-3, -35], [-39, -45], [-78, -32], [-112, -18], [-120, -11], [-156, -11]), straight(-69, 26, -69, -34), straight(69, -26, 69, 34)],
    // A village street each side, and the train down the middle: along it, under it or over it
    sites: [...faced([{ kind: 'lake', x: -58, z: -98, R: 20 }, { kind: 'bunker', x: -17, z: 68, turn: 0 }, { kind: 'petrol', x: -106, z: 34, turn: 0 }, { kind: 'wreck', x: 11, z: 100, turn: 1 }, { kind: 'grove', x: -64, z: 98 }, { kind: 'tower', x: -112, z: -40, turn: 0 }, post('gantry', -35, 0, 1), post('fort', -19, 17.4), post('terrace', -46, -22.6), post('yard', -44, 61), post('ruin', -11, -20), post('lookout', -62.4, 62)])],
    hills: twice([[-104, -82, 5, 34], [-28, 134, 5, 28]]), pads: faced([pad(-83, 50, 2, 2, 0.4), pad(-49, 17, 0, 2, 0.2), pad(-26, -66, 0, 3, 0.65)]),
    cars: parked([[-134, 14, 1.6], [-134, -14, 1.6], [-124, 21, 1.6], [-80, 24, 0.4], [-46, -40, 1.4], [5, 30, 1.5]]),
    loot: twice([[-26, 4.2, true], [-94, 22], [-76, 36], [-44, -66], [-34, -48], [-6, 50], [-120, 52]]),
    build(k, add, { house, plant }) {
      // The line runs right across, on a bank of its own
      const COL = [[0.5, 0.2, 0.14], [0.2, 0.3, 0.42], [0.36, 0.38, 0.34], [0.55, 0.42, 0.18]], y = x => terrain(x, 0);
      for (let i = -13; i < 13; i++) { const x = i * 16; if (Math.abs(x) > 140) continue; k.on({ x: 0, z: 0, y: (y(x) + y(x + 16)) / 2 + 0.02, turn: 0 }, () => { if (![-6, -5, 5, 4].includes(i)) k.rails(x, x + 16.1, 0); }); }
      // Two trains with gaps between the wagons to get through
      [[-76, 'coal'], [-66, 'box'], [-56, 'tank'], [-42, 'flat'], [-32, 'box'], [-22, 'box'], [-8, 'coal'], [2, 'box'], [16, 'flat'], [26, 'box'], [36, 'tank'], [50, 'box'], [60, 'coal'], [70, 'box']].forEach(([x, kind], i) => k.on({ x: 0, z: 0, y: terrain(x, 0) + 0.05, turn: 0 }, () => k.wagon(x, 0, true, COL[i * 3 % 4], kind)));
      k.on({ x: 0, z: 0, y: terrain(80, 0) + 0.05, turn: 0 }, () => { const C = [0.16, 0.3, 0.2]; k.box(76, -1.4, 86, 1.4, 0.7, 2.6, C, MAT.metal); k.box(76, -1.4, 79, 1.4, 2.6, 4, C, MAT.metal); k.box(77, -1.45, 78.4, 1.45, 2.8, 3.6, [0.07, 0.09, 0.12], MAT.gloss, false); k.box(75.6, -1.2, 86.4, 1.2, 0.35, 0.7, k.IRON, MAT.metal); for (const x of [77.6, 79.4, 82.6, 84.4]) for (const s of [-1, 1]) add('cyl', trs(x, terrain(80, 0) + 0.55, s * 0.75, 0, Math.PI / 2, 0, 0.5, 0.14, 0.5), ...k.IRON, MAT.metal); k.show('sphere', 86.05, 2.1, 0, 0.12, 0.3, 0.3, [1, 0.95, 0.8], 0.8); });
      for (const s of [-1, 1]) { k.rack(s * -132, s * 24, s > 0 ? 1 : 3); k.rack(s * -132, s * -24, s > 0 ? 1 : 3); k.rack(s * -12, s * 6, s > 0 ? 0 : 2); }
      strongpoints(k); strew([[-92, 32, 34, 9], [92, -32, 34, 9], [-40, -54, 32, 7], [40, 54, 32, 7], [-92, -34, 34, 7], [92, 34, 34, 7], [0, 60, 40, 5], [0, -60, 40, 5]], (x, z) => Math.abs(z) > 9 && hypot(x, z) < W.arena - 12 && house(x, z)); outposts(k); noGaps(k, (x, z, kind) => Math.abs(z) > 5 && plant(x, z, kind), ['pines', 'pines', 'dead']);
      strew([[-98, 68, 46, 44, 'pines'], [98, -68, 46, 44, 'pines'], [0, 0, 158, 110, 'pines'], [0, 0, 158, 16, 'dead'], [0, 0, 158, 10, 'snowmen']], (x, z, kind) => Math.abs(z) > 5 && plant(x, z, kind));
    }
  }
});
