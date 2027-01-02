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
  const K = kitOf(here), { add, tall, crate } = K;
  for (const p of W.pads) block(p, add);
  buildSites(add, tall, crate); buildPeaks(add, here);
  if (!W.mp && here(0, W.sign)) monument(K);
  if (W.lab) { labWalls(K); return; }
  for (const door of dens) den(K, door);
  const joiner = rngOf(W.key + '|ramps'); for (const k of W.ramps) rampBoards(K, k, joiner); for (const k of W.ramps) rampFlags(K, k);
  Object.assign(K, { wall: wallOf(K) }, { plant: plantOf(K), house: houseOf(K), tower: towerOf(K) });
  bendSigns(K);
  if (W.mp) { buildArena(W.mp.id, add, K); if (!W.mp.bare) greenery(K); return; }
  if (W.city) { downtown(K); greenery(K); return; }
  if (W.land === 'coast') buildSeafront(add, tall);
  for (const zone of W.zones) if (zone.layout === 'town') town(K, zone); else district(K, zone);
  countryside(K); greenery(K);
}
// What everything that furnishes a map works with: its dice, its colours, and the ways to add things and find room for them
function kitOf(here) {
  const rnd = rngOf(W.key + '|scenery' + (W.land || '')), part = W.mix ? 0.27 : 1, A = W.arena, B = W.B, TOP = B.top.map((v, i) => v * W.tint[i]), CAP = W.biome === 'arctic' ? TOP : W.leaf.map(v => v * 1.35), BARK = [0.3, 0.21, 0.15];
  const add = (mesh, m, r, g, b, e = 0) => scenery.push([mesh, m, r, g, b, e]);
  const free = (x, z, r) => hypot(x, z) < A - 5 - r && W.clear(x, z, r) &&
    around(x, z).every(s => (s.box ? hypot(Math.max(0, Math.abs(s.x - x) - s.hx), Math.max(0, Math.abs(s.z - z) - s.hz)) : hypot(s.x - x, s.z - z) - s.r) > r + 1.3);
  const inside = R => { const q = rnd(0, TAU), d = Math.sqrt(rnd(0.001, 1)) * R; return [Math.cos(q) * d, Math.sin(q) * d, rnd.chance(0.5)]; };
  const fill = (count, make, tries = count * 14) => { while (count > 0 && tries-- > 0) if (make()) count--; };
  const K = { here, rnd, part, A, B, TOP, CAP, BARK, add, free, inside, fill }; K.tall = tallThings(K); K.crate = crateOf(K);
  return K;
}
// The search box itself
function monument({ rnd, TOP, add }) {
  const by = terrain(0, W.sign), sz = W.sign;
  add('box', trs(0, by + 1.7, sz, 0, 0, 0, 20, 2.6, 1.6), 0.96, 0.98, 1, 0.92);
  for (const s of [-1, 1]) add('cyl', trs(s * 10, by + 1.7, sz, 0, Math.PI / 2, 0, 1.3, 1.6, 1.3), 0.96, 0.98, 1, 0.92);
  for (let i = 0; i < 15; i++) add('sphere', trs(-10 + i * 1.43, by + 3, sz, 0, 0, 0, 1.5, rnd(0.35, 0.65), 1), ...TOP);
  solid({ box: true, x: 0, z: sz, hx: 11.3, hz: 0.8, h: by + 3 });
}
// The test map: walls for the guns and nothing else
function labWalls({ add }) {
  for (const [x, z, hx, hz] of W.lab.walls) {
    const y = terrain(x, z); add('box', trs(x, y + 1.3, z, 0, 0, 0, hx * 2, 2.8, hz * 2), 0.46, 0.49, 0.55, MAT.blocks); add('box', trs(x, y + 2.75, z, 0, 0, 0, hx * 2 + 0.16, 0.12, hz * 2 + 0.16), 0.2, 0.22, 0.26);
    solid({ box: true, x, z, hx, hz, h: y + 2.8 });
  }
}
// Where the enemies come from: igloos in the Arctic
function den({ rnd, TOP, add }, door) {
  const x = door.hx, z = door.hz;
  const y = terrain(x, z), face = Math.atan2(door.x - x, door.z - z), at = (px, py, pz, ...rest) => mul(trs(x, y, z, face), trs(px, py, pz, ...rest)), c = TOP.map((v, i) => lerp(v, W.block[i], 0.25));
  if (W.biome !== 'arctic') {
    const k = W.block, dark = k.map(v => v * 0.7), night = W.stars > 0 ? 0.9 : 0.15, wood = [0.36, 0.25, 0.17];
    if (W.biome === 'desert') {
      add('box', at(0, 1, 0, 0, 0, 0, 4.7, 3.6, 4.5), ...k, MAT.plaster); add('box', at(0, 2.85, 0, 0, 0, 0, 4.95, 0.3, 4.75), ...dark, MAT.plaster); add('box', at(0, 0, 0, 0, 0, 0, 4.9, 0.9, 4.7), ...k.map(v => v * 0.7), MAT.blocks); for (const s of [-1, 1]) for (let i = -2; i <= 2; i++) { add('soft', at(i * 1.05, 3.1, s * 2.2, 0, 0, 0, 0.6, 0.36, 0.3), ...k, MAT.plaster); add('soft', at(s * 2.3, 3.1, i * 1, 0, 0, 0, 0.3, 0.36, 0.56), ...k, MAT.plaster); } add('sphere', at(2, 0.4, 2.9, 0, 0, 0, 0.36, 0.45, 0.36), 0.72, 0.4, 0.26, MAT.plaster); add('tube', at(2, 0.88, 2.9, 0, 0, 0, 0.2, 0.16, 0.2), 0.62, 0.33, 0.21);
      for (let i = -2; i <= 2; i++) add('cyl', at(i * 0.95, 2.35, 2.3, 0, Math.PI / 2, 0, 0.1, 0.8, 0.1), ...wood, MAT.bark);
    } else if (W.city) {                               // stairs down to the subway, under a glass roof
      for (const q of [-1, 1]) { add('box', at(q * 1.75, 1, 0, 0, 0, 0, 0.2, 2.4, 4.2), ...k); add('box', at(q * 1.75, 1.75, 0, 0, 0, 0, 0.26, 0.7, 3.6), 0.3, 0.4, 0.45, MAT.gloss); add('box', at(q * 1.75, 1.3, 2.1, 0, 0, 0, 0.3, 3.2, 0.3), ...dark); }
      add('box', at(0, 1, -2, 0, 0, 0, 3.6, 2.4, 0.2), ...k); add('box', at(0, 2.75, 0, 0, 0.06, 0, 4.3, 0.16, 4.8), ...dark); add('box', at(0, 2.2, 2.15, 0, 0, 0, 3.6, 0.5, 0.2), ...k); add('box', at(0, 2.2, 2.27, 0, 0, 0, 2.9, 0.12, 0.04), 1, 1, 0.95, 0.8);
      for (let i = 0; i < 4; i++) add('box', at(0, 0.02 - i * 0.004, 1.7 - i * 0.55, 0, 0, 0, 3.3, 0.08, 0.3), 0.3 - i * 0.07, 0.3 - i * 0.07, 0.32 - i * 0.07);
      add('box', at(0, 1, -0.4, 0, 0, 0, 3.3, 2.5, 0.1), 0.02, 0.02, 0.03); add('cyl', at(1.75, 3.7, 2.1, 0, 0, 0, 0.06, 1.8, 0.06), ...dark); add('sphere', at(1.75, 4.8, 2.1, 0, 0, 0, 0.42), ...W.glass.map(v => 0.3 + v * 0.7), 0.9);
      solid({ x, z, r: 2.6, h: y + 2.8 }); return;
    } else if (W.biome === 'forest') {
      add('box', at(0, 0.8, 0, 0, 0, 0, 4.5, 3, 4.3), ...dark);
      for (let i = 0; i < 6; i++) { for (const q of [-1, 1]) { add('cyl', at(0, 0.2 + i * 0.4, q * 2.17, 0, 0, Math.PI / 2, 0.2, 5, 0.2), ...k, MAT.bark); add('cyl', at(q * 2.27, 0.4 + i * 0.4, 0, 0, Math.PI / 2, 0, 0.2, 4.8, 0.2), ...k, MAT.bark); for (const e of [-1, 1]) add('cyl', at(e * 2.5, 0.2 + i * 0.4, q * 2.17, 0, 0, Math.PI / 2, 0.16, 0.03, 0.16), 0.74, 0.58, 0.38); } }
      for (const q of [-1, 1]) add('wedge', at(q * 1.12, 3.2, 0, q * Math.PI / 2, 0, 0, 4.1, 1.9, 2.24), ...k, MAT.planks);
      for (const q of [-1, 1]) { add('box', at(q * 1.35, 3.25, 0, 0, 0, q * -0.72, 3.7, 0.16, 5.4), 0.34, 0.23, 0.16, MAT.tiles); add('box', at(q * 1.35, 3.36, 0, 0, 0, q * -0.72, 3.5, 0.08, 5.2), ...TOP); }
      add('box', at(1.4, 3.8, -1, 0, 0, 0, 0.6, 2, 0.6), 0.5, 0.48, 0.45, MAT.blocks);
    } else {
      add('box', at(0, 1.3, 0, 0, 0, 0.04, 4.3, 2.4, 4.1), ...k, MAT.planks); for (const [w, Y, h] of [[3.9, 3.1, 1.5], [3, 3.8, 1.5]]) add('cone', at(0, Y, 0, 0.78, 0, 0, w, h, w), 0.84 - Y * 0.03, 0.66, 0.36, MAT.knit); for (let i = 0; i < 34; i++) { const q = i / 34 * TAU; add('grass', at(Math.sin(q) * 3.2, 2.8, Math.cos(q) * 3.2, q, 2.5, 0, 0.9, 0.95, 0.9), 0.8, 0.64, 0.34); }
      for (let i = -4; i <= 4; i++) add('box', at(i * 0.48, 1.3, 2.07, 0, 0, 0.04, 0.05, 2.3, 0.05), ...dark);
      for (const q of [-1, 1]) for (const j of [-1, 1]) add('cyl', at(q * 1.9, 0, j * 1.9, 0, 0, 0, 0.13, 2.4, 0.13), ...wood);
    }
    const front = W.biome === 'tropics' ? 2.1 : W.biome === 'forest' ? 2.4 : 2.27;
    add('box', at(0, 0.95, front, 0, 0, 0, 1.3, 2.1, 0.08), 0.05, 0.04, 0.04); for (const q of [-1, 1]) { add('box', at(q * 1.5, 1.5, front, 0, 0, 0, 0.7, 0.6, 0.08), 1, 0.72, 0.32, night); add('box', at(q * 0.72, 1, front + 0.03, 0, 0, 0, 0.14, 2.2, 0.12), ...wood); }
    solid({ x, z, r: 3, h: y + 2.8 }); return;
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
function rampBoards({ add }, k, joiner) {
  k.from = scenery.length; const { m } = k, yaw = Math.atan2(k.dx, k.dz), side = RAMP * m, roll = Math.atan(k.tilt), wood = joiner.pick([[0.6, 0.43, 0.26], [0.52, 0.36, 0.22], [0.66, 0.5, 0.32], [0.46, 0.35, 0.26]]), dark = wood.map(v => v * 0.66), trim = joiner.pick([[0.85, 0.3, 0.12], [0.9, 0.68, 0.14], [0.86, 0.86, 0.82]]);
  const spot = (u, v) => [k.x + (k.dx * u + k.dz * v) * m, k.z + (k.dz * u - k.dx * v) * m], tint = c => { const q = joiner(0.84, 1.12); return c.map(v => v * q); };
  const wide = (u, v, y, w, h, d, c, pitch = 0, tip = 0) => { const [x, z] = spot(u, v); add('box', trs(x, y, z, yaw, pitch, tip, w, h, d), ...c, MAT.wood); };
  const beam = (u0, v0, y0, u1, v1, y1, t, c) => { const l = hypot(u1 - u0, v1 - v0) * m, a = Math.atan2(u1 - u0, v0 - v1), [x, z] = spot((u0 + u1) / 2, (v0 + v1) / 2); add('box', trs(x, (y0 + y1) / 2, z, yaw + (Math.abs(u1 - u0) > Math.abs(v1 - v0) ? 0 : Math.PI / 2), -Math.atan2(u1 > u0 || v1 > v0 ? y1 - y0 : y0 - y1, l), 0, t, t, hypot(l, y1 - y0)), ...c, MAT.wood); };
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
function rampFlags({ add }, k) {                              // either side of the lip
  for (const s of [-1, 1]) {
    const x = k.x - k.dz * (RAMP * k.m + 0.35) * s, z = k.z + k.dx * (RAMP * k.m + 0.35) * s, y = terrain(x, z);
    const n0 = scenery.length; add('cyl', trs(x, y + 1, z, 0, 0, 0, 0.04, 2.4, 0.04), 0.2, 0.22, 0.28);
    add('box', trs(x - k.dx * 0.35, y + 1.95, z - k.dz * 0.35, Math.atan2(k.dx, k.dz), 0, 0, 0.03, 0.4, 0.7), 1, 0.45, 0.12, 0.3);
    prop('light', n0, { x, z, r: 0.1, h: y + 2.2 });
  }
}
// Something low to hide behind
const wallOf = ({ rnd, B, TOP, add, free }) => {
  const solidH = rnd(0.9, 1.5);
  return (x, z, alongX) => {
    if (!free(x, z, 2)) return false;
    const long = rnd(1.5, 2.6), thin = rnd(0.5, 0.9), h = solidH * rnd(0.8, 1.6), hx = alongX ? long : thin, hz = alongX ? thin : long, y = terrain(x, z), n0 = scenery.length;
    if (B.wall === 'log') {                              // a stack of felled trunks
      const n = Math.max(1, Math.round(h / (thin * 1.7))), top = y + (n * 1.7 + 0.2) * thin, lie = alongX ? [0, 0, Math.PI / 2] : [0, Math.PI / 2, 0];
      for (let i = 0; i < n; i++) { const k = rnd(0.85, 1.15), len = long * 2 + rnd(-0.3, 0.3), Y = y + (0.9 + i * 1.7) * thin; add('cyl', trs(x, Y, z, ...lie, thin * 0.97, len, thin * 0.97), ...W.block.map(v => v * k), MAT.bark); add('cyl', trs(x, Y, z, ...lie, thin * 0.86, len + 0.03, thin * 0.86), 0.74, 0.58, 0.38); for (const [q, g] of [[0.62, 0.78], [0.4, 1.05], [0.16, 0.7]]) add('cyl', trs(x, Y, z, ...lie, thin * q, len + 0.06 - q * 0.02, thin * q), 0.74 * g, 0.56 * g, 0.36 * g); }
      for (let i = 0; i < 3; i++) { const t = rnd(-0.8, 0.8) * long, s = i % 2 ? 1 : -1; add('leafyFar', trs(x + (alongX ? t : s * thin * 0.7), y + rnd(0.3, 0.9) * thin, z + (alongX ? s * thin * 0.7 : t), i, 0, 0, 0.3, 0.16, 0.3), ...TOP.map(v => v * 0.85), MAT.leaves); }
      add('sphere', trs(x, top - 0.06, z, 0, 0, 0, alongX ? hx * 0.6 : hx * 0.7, 0.14, alongX ? hz * 0.7 : hz * 0.6), ...TOP);
      prop('wall', n0, solid({ box: true, x, z, hx, hz, h: top })); return true;
    }
    const u = (t, Y, out, l, H0, w, ...c) => add('soft', trs(x + (alongX ? t : out), y + Y, z + (alongX ? out : t), 0, 0, 0, alongX ? l : w, H0, alongX ? w : l), ...c), L2 = long * 2, T2 = thin * 2;
    if (B.wall === 'adobe') {
      const c = W.block, brick = rnd.chance(0.35), m = brick ? MAT.brick : MAT.plaster; add('box', trs(x, y + h / 2 - 1, z, 0, 0, 0, hx * 2, h + 2, hz * 2), ...(brick ? c.map((v, i) => v * [0.95, 0.75, 0.68][i]) : c), m);
      u(0, h, 0, L2 + 0.16, 0.16, T2 + 0.16, ...c.map(v => v * 0.72), brick ? MAT.blocks : MAT.plaster); u(0, 0.12, 0, L2 + 0.14, 0.34, T2 + 0.14, ...c.map(v => v * 0.62), MAT.blocks);
      if (!brick) { for (const s of [-1, 1]) u(s * long * rnd(0.3, 0.6), h * rnd(0.35, 0.65), (rnd.chance(0.5) ? 1 : -1) * (thin + 0.002), rnd(0.5, 0.9), rnd(0.3, 0.55), 0.02, ...c.map((v, i) => v * [0.85, 0.62, 0.52][i]), MAT.brick); for (let i = -1; i < 2; i++) add('cyl', trs(x + (alongX ? i * long * 0.6 : 0), y + h - 0.32, z + (alongX ? 0 : i * long * 0.6), 0, alongX ? Math.PI / 2 : 0, alongX ? 0 : Math.PI / 2, 0.07, T2 + 0.35, 0.07), 0.36, 0.25, 0.17, MAT.bark); }      // plaster off the bricks, beam ends
      else for (let i = -3; i <= 3; i++) if (i & 1) u(i * long / 3.6, h + 0.18, 0, long * 0.3, 0.22, T2, ...c.map((v, j) => v * [0.95, 0.75, 0.68][j]), MAT.brick);
      prop('wall', n0, solid({ box: true, x, z, hx, hz, h: y + h + 0.08 })); return true;
    }
    const make = rnd(0, 1);
    if (make < 0.25) {                                   // half a shipping container, ribs and all
      const c = rnd.pick([[0.72, 0.24, 0.14], [0.14, 0.34, 0.56], [0.2, 0.46, 0.34], [0.85, 0.6, 0.16]]); add('box', trs(x, y + h / 2 - 1, z, 0, 0, 0, hx * 2, h + 2, hz * 2), ...c, MAT.tin); for (const Y of [0.08, h - 0.07]) u(0, Y, 0, L2 + 0.08, 0.16, T2 + 0.08, ...c.map(v => v * 0.6), MAT.metal); for (const s of [-1, 1]) for (const q of [-1, 1]) u(s * long, h / 2, q * thin, 0.14, h, 0.14, ...c.map(v => v * 0.6), MAT.metal);
      for (const q of [-0.5, 0.5]) add('cyl', trs(x + (alongX ? long + 0.04 : q * thin), y + h / 2, z + (alongX ? q * thin : long + 0.04), 0, 0, 0, 0.03, h * 0.9, 0.03), 0.7, 0.72, 0.75, MAT.metal); u(long + 0.06, h * 0.45, 0, 0.05, 0.06, thin, 0.7, 0.72, 0.75, -4);
    } else if (make < 0.45) {                            // crates and drums under a tarpaulin's worth of snow
      const n = Math.max(2, Math.round(long * 1.4)); for (let i = 0; i < n; i++) { const w = L2 / n, t = -long + (i + 0.5) * w, H0 = h * (i % 2 ? 1 : 0.92), c = rnd.pick([[0.5, 0.35, 0.22], [0.56, 0.41, 0.27], [0.3, 0.38, 0.3]]); u(t, H0 / 2, 0, w * 0.97, H0, T2, ...c, MAT.wood); for (const Y of [0.09, H0 - 0.08]) u(t, Y, 0, w, 0.12, T2 + 0.06, ...c.map(v => v * 0.7), MAT.wood); for (const s of [-1, 1]) u(t + s * w * 0.42, H0 / 2, 0, 0.1, H0, T2 + 0.06, ...c.map(v => v * 0.7), MAT.wood); }
    } else {                                             // cut blocks of ice, in courses, with a few missing or knocked askew
      const k = make < 0.75 ? 1 : 0.8; add('box', trs(x, y + h / 2 - 1, z, 0, 0, 0, hx * 2 - 0.12, h + 1.9, hz * 2 - 0.12), ...W.block.map(v => v * 0.82), MAT.concrete); const rows = Math.max(2, Math.round(h / 0.62)), n = Math.max(2, Math.round(long * 1.5)), H0 = h / rows;
      for (let j = 0; j < rows; j++) for (let i = 0; i < n + (j & 1); i++) { const w = L2 / n, a = Math.max(-long, -long + (i - (j & 1) * 0.5) * w), b = Math.min(long, -long + (i + 1 - (j & 1) * 0.5) * w), q = rnd(0.86, 1.12); if (b - a > 0.1) u((a + b) / 2, (j + 0.5) * H0, rnd(-0.03, 0.03), b - a - 0.035, H0 - 0.03, T2, ...W.block.map(v => v * q * k), MAT.gloss); }
    }
    for (let i = 0; i < 5; i++) {
      const q = (i / 4 - 0.5) * 1.6;
      add('sphere', trs(x + (alongX ? q * hx : 0), y + h, z + (alongX ? 0 : q * hz), 0, 0, 0, alongX ? hx * 0.36 : hx * 1.1, rnd(0.14, 0.28), alongX ? hz * 1.1 : hz * 0.36), ...TOP);
    }
    for (let i = 0; i < 6; i++) { const t = rnd(-0.95, 0.95) * long, o = (i % 2 ? 1 : -1) * (thin + 0.03), l = rnd(0.15, 0.42); add('coneFar', trs(x + (alongX ? t : o), y + h - l / 2, z + (alongX ? o : t), 0, Math.PI, 0, 0.045, l, 0.045), 0.85, 0.94, 1, 0.12); }        // icicles
    prop('wall', n0, solid({ box: true, x, z, hx, hz, h: y + h }));
    return true;
  };
};
const plantOf = ({ rnd, B, free, tall }) => (x, z, sort) => {
  const s = rnd(0.85, 1.6);
  if (!free(x, z, 0.9) || (Math.abs(x) < 7 && z < W.start.z - 4 && z > W.sign)) return false;       // keep the monument in view
  const n0 = scenery.length, kind = sort || (rnd.chance(W.flora === 'toadstools' ? 0.35 : 0.8) ? W.flora : B.second), o = tall[kind](x, z, s);
  prop({ hoodoo: 'rock', stones: 'rock', crystals: 'rock', snowmen: 'bulky', ferns: 'light', reeds: 'light' }[kind] || 'tree', n0, solid({ x, z, r: o.r, h: terrain(x, z) + o.h, tall: true }));
  return true;
};
// Arrows on the outside of sharp bends
function bendSigns({ here, A, add }) {
  for (const { P, bend, meets } of W.roads.lines) for (let i = 0, last = -9; i < P.length - 1; i++) {
    if (Math.abs(bend[i]) < 0.62 || meets[i] || i - last < 5) continue; last = i;
    const [x0, z0] = P[i], [x1, z1] = P[i + 1], l = hypot(x1 - x0, z1 - z0) || 1, s = -Math.sign(bend[i]), x = x0 + (z1 - z0) / l * s * (ROAD + 1.5), z = z0 - (x1 - x0) / l * s * (ROAD + 1.5);
    if (hypot(x, z) > A - 3 || !here(x, z) || W.roads.gap(x, z) < ROAD + 1 || around(x, z).some(o => hypot(Math.max(0, Math.abs(o.x - x) - (o.hx || o.r)), Math.max(0, Math.abs(o.z - z) - (o.hz || o.r))) < 1)) continue;
    const n0 = scenery.length, y = terrain(x, z), M = trs(x, y, z, Math.atan2(-(z1 - z0) * s, (x1 - x0) * s));
    add('cyl', mul(M, trs(0, 0.5, -0.05, 0, 0, 0, 0.04, 1.1, 0.04)), 0.4, 0.42, 0.45); add('box', mul(M, trs(0, 1.05, 0, 0, 0, 0, 1.1, 0.62, 0.05)), 0.05, 0.05, 0.06);
    for (const k of [-0.24, 0.24]) for (const u of [-1, 1]) add('box', mul(M, trs(k, 1.05 + u * 0.12, 0.03, 0, 0, u * s * 0.75, 0.13, 0.36, 0.03)), 0.98, 0.75, 0.1, 0.25);
    prop('light', n0, { x, z, r: 0.35, h: y + 1.4 });
  }
}
// Fill in a district to its own plan. The last value lays a wall along x instead of z
function district({ rnd, inside, fill, wall, plant }, zone) {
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
function countryside({ here, rnd, part, A, B, inside, fill, tall, wall, plant, house }) {
  fill(Math.round(A * A * 0.0036 * part * ({ coast: 0, forest: 2.1 }[W.land] ?? 1) * B.trees * rnd(0.5, 1.5)), () => { const [x, z] = inside(A); return !(W.townAt(x, z) && rnd.chance(0.85)) && plant(x, z); });
  if (W.land !== 'coast') fill(Math.round(A * A * 0.0006 * part), () => { const [x, z, along] = inside(A); return !W.townAt(x, z) && wall(x, z, along); });
  for (let i = 0; i < A; i++) { const q = rnd(0, TAU), d = A + rnd(4.5, 44); if (!here(Math.cos(q) * d, Math.sin(q) * d) || W.land === 'coast') continue; (rnd.chance(0.85) || W.flora === 'snowmen' ? tall[B.edge] : tall[W.flora])(Math.cos(q) * d, Math.sin(q) * d, rnd(1.4, 3.4)); }
  // A few homes looking out over the roads
  if (W.biome !== 'desert' && W.land !== 'coast') fill(rnd.int(2, 5), () => {
    const { P } = rnd.pick(W.roads.lines), i = rnd.int(0, P.length - 2), s = rnd.pick([-1, 1]), [x0, z0] = P[i], [x1, z1] = P[i + 1], l = hypot(x1 - x0, z1 - z0) || 1, nx = (z1 - z0) / l * s, nz = -(x1 - x0) / l * s, d = ROAD + rnd(7.5, 11);
    return house(x0 + nx * d, z0 + nz * d, Math.abs(nx) > Math.abs(nz) ? (nx > 0 ? 3 : 1) : nz > 0 ? 2 : 0);
  }, 500);
}

// A building: doors front and back, stairs up one side to every floor and the roof, windows big enough to leap through
const STYLES = {
  arctic: { wall: [[0.82, 0.86, 0.9], [0.62, 0.72, 0.8], [0.86, 0.62, 0.36]], skin: [MAT.tin, MAT.planks, MAT.planks], boards: MAT.plaster, trim: [0.86, 0.32, 0.12], floor: [0.42, 0.47, 0.54], names: 'RESEARCH' },
  desert: { wall: [[0.88, 0.7, 0.5], [0.78, 0.46, 0.32], [0.9, 0.82, 0.66]], skin: [MAT.plaster, MAT.brick, MAT.plaster], boards: MAT.planks, trim: [0.42, 0.26, 0.16], floor: [0.55, 0.4, 0.27] },
  forest: { wall: [[0.5, 0.33, 0.21], [0.42, 0.36, 0.28], [0.36, 0.42, 0.32]], skin: [MAT.planks, MAT.blocks, MAT.planks], boards: MAT.planks, trim: [0.24, 0.16, 0.1], floor: [0.52, 0.38, 0.25] },
  city: { wall: [[0.55, 0.3, 0.23], [0.5, 0.51, 0.54], [0.74, 0.64, 0.5], [0.3, 0.35, 0.42]], skin: [MAT.brick, MAT.blocks, MAT.blocks, MAT.brick], boards: MAT.planks, trim: [0.15, 0.16, 0.19], floor: [0.44, 0.41, 0.4] },
  tropics: { wall: [[0.98, 0.72, 0.68], [0.6, 0.87, 0.85], [1, 0.9, 0.6], [0.95, 0.95, 0.92]], skin: [MAT.plaster, MAT.planks, MAT.plaster, MAT.planks], boards: MAT.planks, trim: [1, 1, 0.97], floor: [0.8, 0.68, 0.5] }
};
function block(p, add) {
  const { a, b, storeys: N, turn } = p, look = STYLES[W.biome], of = (c, k = 1, m = c.m) => Object.assign(c.map(v => v * k), { m }), pickAt = Math.floor(p.look * look.wall.length), C = of(look.wall[pickAt], 1, look.skin[pickAt]), TRIM = of(look.trim, 1, MAT.wood), FLOOR = of(look.floor, 1, look.boards), t = 0.3, H = STOREY, rnd = rngOf(`${W.key}|block ${Math.round(p.x)},${Math.round(p.z)}`), sign = hsl(p.look, 0.7, 0.5);
  // px, py, pz: middle of the underside. w, h, d: size.
  const put = (px, py, pz, w, h, d, c, hard = true, e = c.m || 0) => {
    const [x, z] = quarter(turn, px, pz), X = turn % 2 ? d : w, Z = turn % 2 ? w : d;
    add('box', trs(p.x + x, p.y + py + h / 2, p.z + z, 0, 0, 0, X, h, Z), ...c, e);
    if (hard) solid({ box: true, x: p.x + x, z: p.z + z, hx: X / 2, hz: Z / 2, h: p.y + py + h, lo: p.y + py - (py ? 0 : 3) });
  };
  const side = -a + t + STAIR, shade = of(C, 0.86), dark = of(C, 0.5, MAT.wood), night = W.stars > 0 ? 0.9 : 0.25, STONE = of(W.B.rock.map(v => v * 1.1 + 0.08), 1, MAT.blocks), IRON = of([0.2, 0.21, 0.24], 1, MAT.metal);
  // The same frame, for parts that are only for show and can lie at an angle
  const [ax, az] = quarter(turn, 0, 1), base = trs(p.x, p.y, p.z, Math.atan2(ax, az)), on = (mesh, m, c, e = c.m || 0) => add(mesh, mul(base, m), ...c, e), bit = (px, py, pz, w, h, d, c, e) => on('soft', trs(px, py, pz, 0, 0, 0, w, h, d), c, e);
  // Dress a wall. face: 0 front, 1 the a side, 2 back, 3 the stairs side. u runs along it, out is away from the building
  const face = (f, u, Y, out = 0) => mul([trs(0, 0, b), trs(a, 0, 0, Math.PI / 2), trs(0, 0, -b, Math.PI), trs(-a, 0, 0, -Math.PI / 2)][f], trs(u, Y, out)), stick = (P, px, py, pz, w, h, d, c, e, roll = 0, mesh = 'soft') => on(mesh, mul(P, trs(px, py, pz, 0, 0, roll, w, h, d)), c, e);
  const awn = hsl((p.look * 3.7) % 1, 0.55, 0.45), leafy = W.biome === 'tropics' || W.biome === 'forest', shutters = W.biome !== 'arctic' && W.biome !== 'city';
  const opening = (f, u, y0, w, low, high) => {          // frame, sill, lintel, and whatever hangs round it
    const P = face(f, u, y0), mid = (low + high) / 2, H0 = high - low, ply = W.biome === 'city' || W.biome === 'arctic' ? IRON : TRIM;
    for (const s of [-1, 1]) stick(P, s * (w + 0.06), mid, 0.02, 0.14, H0 + 0.24, 0.42, ply); stick(P, 0, high + 0.08, 0.02, w * 2 + 0.36, 0.18, 0.42, ply); stick(P, 0, low - 0.06, 0.1, w * 2 + 0.5, 0.12, 0.5, STONE);
    if (shutters) for (const s of [-1, 1]) { stick(P, s * (w + 0.56), mid, 0.05, 0.84, H0, 0.07, of(awn, 0.8, MAT.wood)); for (let i = -4; i < 5; i++) stick(P, s * (w + 0.56), mid + i * H0 * 0.1, 0.1, 0.66, 0.06, 0.04, of(awn, 0.55)); }
    if (leafy) { stick(P, 0, low + 0.05, 0.42, w * 1.9, 0.26, 0.3, of([0.4, 0.27, 0.17], 1, MAT.wood)); for (let i = 0; i < 6; i++) { on('leafy', mul(P, trs((i - 2.5) * w * 0.33, low + 0.24, 0.44, i, 0, 0, 0.27, 0.2, 0.2)), W.leaf, MAT.leaves); on('daisy', mul(P, trs((i - 2.5) * w * 0.33, low + 0.42, 0.52, i, 0.4, 0, 0.11, 0.16, 0.11)), hsl((p.look + i * 0.07) % 1, 0.85, 0.62)); } }
    else if (rnd.chance(0.4)) { on('soft', mul(P, trs(0, high + 0.1, 0.55, 0, 0.5, 0, w * 2 + 0.3, 0.06, 1)), of(awn, 1)); for (let i = -2; i < 3; i++) if (i & 1) on('soft', mul(P, trs(i * w * 0.45, high + 0.105, 0.55, 0, 0.5, 0, w * 0.3, 0.07, 1.01)), [0.95, 0.94, 0.9]); }
    else if (W.biome === 'city' && rnd.chance(0.35)) { stick(P, w * 0.35, low + 0.32, 0.3, 0.9, 0.55, 0.6, [0.66, 0.68, 0.7]); for (let i = 0; i < 5; i++) stick(P, w * 0.35, low + 0.14 + i * 0.09, 0.61, 0.76, 0.03, 0.02, IRON); }
  };
  put(0, -0.6, 0, a * 2 + 0.5, 0.64, b * 2 + 0.5, of(FLOOR, 0.8), false);
  for (let k = 0; k <= N; k++) {
    const y = k * H;
    if (k) {                                             // the floor, with a hole over the stairs
      const c = k === N ? of(FLOOR, 0.85, MAT.plaster) : FLOOR;
      put((side + a - 0.05) / 2, y - 0.25, 0, a - 0.05 - side, 0.25, b * 2 - 0.1, c);
      for (const s of [-1, 1]) put((side - a + 0.05) / 2, y - 0.25, s * (RUN + b - 0.05) / 2, side + a - 0.05, 0.25, b - 0.05 - RUN, c);
      put(side + 0.05, y, 0, 0.1, 0.95, RUN * 2, TRIM);
    }
    if (k === N) break;
    for (let i = 0; i < 11; i++) put(-a + t + STAIR / 2, y + (i + 1) * H / 11 - 0.3, -RUN + (i + 0.5) * RUN * 2 / 11, STAIR, 0.3, RUN * 2 / 11 + 0.02, of(FLOOR, i % 2 ? 0.75 : 0.9, MAT.wood));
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
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let i = 0; i < 6; i++) { const j = i % 2, q = (i + 0.5) * H / 6; if (C.m === MAT.planks || C.m === MAT.tin) { if (!i) bit(sx * a, y + H / 2, sz * b, 0.34, H, 0.34, TRIM); } else bit(sx * (a - (j ? 0.12 : 0.26)), y + q, sz * (b - (j ? 0.26 : 0.12)), j ? 0.36 : 0.64, H / 6 - 0.04, j ? 0.64 : 0.36, of(STONE, 1.12 + (i % 3) * 0.05, MAT.concrete)); }      // cornerstones
    // The blank side, up the stairs: pipes, a vent, creeper or a painted sign
    for (const u of [-b * 0.7, b * 0.72]) stick(face(3, u, y), 0, H / 2, 0.12, 0.05, H, 0.05, IRON, undefined, 0, 'cyl'); for (const q of [0.4, H - 0.4]) stick(face(3, b * 0.72, y), 0, q, 0.12, 0.2, 0.08, 0.16, IRON);
    for (const s of [-1, 1]) { stick(face(3, 0, y), s * (b * 0.5 + 0.06), 1.6, 0.03, 0.14, 1.44, 0.16, TRIM); stick(face(3, 0, y), 0, 1.6 + s * 0.66, 0.03, b + 0.26, 0.14, 0.16, TRIM); } for (let i = -2; i < 3; i++) stick(face(3, 0, y), i * b / 5, 1.6, 0.05, 0.07, 1.2, 0.08, TRIM);
    if (leafy || rnd.chance(0.3)) { const u0 = rnd.pick([-1, 1]) * b * 0.8; for (let i = 0; i < 9; i++) on('leafyFar', mul(face(3, u0 + rnd(-0.6, 0.6), y + i * H / 9 + 0.2, 0.05), trs(0, 0, 0, 0, 0, 0, rnd(0.35, 0.6), rnd(0.3, 0.5), 0.16)), W.leaf.map(v => v * rnd(0.8, 1.2)), MAT.leaves); }
    // Indoors: skirting, a rug, shelves, pictures and a proper light fitting
    put(a - t - 0.04, y + 0.02, 0, 0.08, 0.18, b * 2 - t * 2, TRIM, false); for (const s of [-1, 1]) if (k) put((side + a - t) / 2, y + 0.02, s * (b - t - 0.04), a - t - side, 0.18, 0.08, TRIM, false);
    { const rc = hsl((p.look + k * 0.23) % 1, 0.45, 0.36), rx = a * 0.36; bit(rx, y + 0.015, 0, 3.4, 0.03, 2.3, of(rc, 1, MAT.knit)); for (const q of [0.88, 0.62]) bit(rx, y + 0.02 + (1 - q) * 0.02, 0, 3.4 * q, 0.03, 2.3 * q, of(rc, q > 0.7 ? 1.7 : 0.7, MAT.knit)); }
    { const z0 = 0, X = a - t - 0.18; for (const s of [-1, 1]) bit(X, y + 1.05, z0 + s * 0.8, 0.34, 2.1, 0.06, of(dark, 1.2, MAT.wood)); for (let j = 0; j < 5; j++) { bit(X, y + 0.1 + j * 0.49, z0, 0.34, 0.05, 1.6, of(dark, 1.2, MAT.wood)); if (j < 4) for (let i = 0; i < 9; i++) if (rnd.chance(0.75)) { const bh = rnd(0.22, 0.38); bit(X, y + 0.13 + j * 0.49 + bh / 2, z0 - 0.66 + i * 0.165, 0.24, bh, rnd(0.07, 0.13), hsl(rnd(0, 1), 0.45, rnd(0.25, 0.5))); } } }
    if (k) for (const s of [-1, 1]) { const X = a * 0.25, Z = s * (b - t - 0.03); bit(X, y + 1.8, Z, 0.95, 0.7, 0.05, of([0.6, 0.45, 0.2], 1, MAT.wood)); bit(X, y + 1.8, Z - s * 0.02, 0.8, 0.55, 0.05, hsl(rnd(0, 1), 0.4, 0.45)); bit(X, y + 1.68, Z - s * 0.025, 0.8, 0.3, 0.05, W.B.top.map(v => v * 0.8)); }
    on('cylFar', trs(a * 0.4, y + H - 0.4, 0, 0, 0, 0, 0.015, 0.3, 0.015), IRON); on('cone', trs(a * 0.4, y + H - 0.62, 0, 0, 0, 0, 0.42, 0.26, 0.42), of(awn, 0.8), -4); on('sphere', trs(a * 0.4, y + H - 0.73, 0, 0, 0, 0, 0.12), [1, 0.93, 0.75], 0.95);
    wall(false, -a + t / 2, b - t, []);
    put(-a - 0.02, y + 1, 0, 0.06, 1.2, b, [1, 0.8, 0.45], false, W.stars > 0 ? 0.9 : 0.25);
    if (k) for (const s of [-1, 1]) put(0, y - 0.18, s * b, a * 2 + 0.14, 0.24, 0.16, TRIM, false);
    if (k) for (const s of [-1, 1]) put(s * a, y - 0.18, 0, 0.16, 0.24, b * 2, TRIM, false);
    for (let i = rnd.int(2, 3), tries = 0; i > 0 && tries < 20; tries++) {        // crates and counters to duck behind
      const x = rnd(1.2, a - 2.9), z = rnd(-b + 2.6, b - 2.6), wide = rnd(0.8, 2), deep = rnd(0.8, 1.2); if (!k && Math.abs(x) < 2 + wide / 2) continue;
      const tall = rnd(0.8, 1.15), what = rnd(0, 1), c = what < 0.5 ? dark : of([0.55, 0.42, 0.28], 1, MAT.wood); put(x, y, z, wide, tall, deep, c);
      if (what < 0.5) { bit(x, y + tall, z, wide + 0.14, 0.08, deep + 0.14, of(TRIM, 0.9)); for (const s of [-1, 1]) for (let q = 0; q < 3; q++) { bit(x, y + 0.2 + q * tall * 0.3, z + s * deep / 2, wide - 0.14, tall * 0.25, 0.04, of(c, 1.35, MAT.wood)); on('sphere', trs(x, y + 0.2 + q * tall * 0.3, z + s * (deep / 2 + 0.04), 0, 0, 0, 0.035), [0.85, 0.7, 0.3], MAT.metal); } on('cyl', trs(x + wide * 0.25, y + tall + 0.14, z, 0, 0, 0, 0.06, 0.16, 0.06), [0.85, 0.3, 0.2], MAT.gloss); bit(x - wide * 0.15, y + tall + 0.055, z + 0.05, 0.32, 0.02, 0.24, [0.95, 0.94, 0.9]); }      // drawers, with a mug and some paperwork
      else for (const s of [-1, 1]) { for (const q of [-1, 1]) { bit(x + s * wide * 0.46, y + tall / 2, z + q * deep * 0.46, 0.14, tall + 0.04, 0.14, of(c, 0.7, MAT.wood)); } for (const Y of [0.07, tall - 0.06]) { bit(x, y + Y, z + s * deep * 0.48, wide, 0.12, 0.1, of(c, 0.7, MAT.wood)); bit(x + s * wide * 0.48, y + Y, z, 0.1, 0.12, deep, of(c, 0.7, MAT.wood)); } } i--;
    }
  }
  // The roof: a parapet, something to hide behind, and a light to find it by
  const top = N * H;
  for (const s of [-1, 1]) { put(0, top, s * (b - t / 2), a * 2, 0.75, t, C); put(0, top + 0.75, s * (b - t / 2), a * 2 + 0.1, 0.1, t + 0.14, TRIM, false); put(s * (a - t / 2), top, 0, t, 0.75, b * 2 - t * 2, C); put(s * (a - t / 2), top + 0.75, 0, t + 0.14, 0.1, b * 2, TRIM, false); }
  put(a * 0.55, top, -b * 0.45, 1.8, 1.5, 1.8, of(IRON, 2.2)); put(a * 0.2, top, b * 0.5, 2.4, 1, 0.9, shade);
  for (const [q, dx, dz] of [[0, 0, 1], [1, 1, 0], [2, 0, -1], [3, -1, 0]]) { const P = mul(trs(a * 0.55 + dx * 0.9, top + 0.75, -b * 0.45 + dz * 0.9, [0, 1, 2, -1][q] * Math.PI / 2), trs(0, 0, 0.02)); for (let i = -3; i < 4; i++) stick(P, 0, i * 0.18, 0.02, 1.5, 0.05, 0.05, IRON); }
  on('cyl', trs(a * 0.55, top + 1.54, -b * 0.45, 0, 0, 0, 0.7, 0.12, 0.7), IRON); for (let i = 0; i < 4; i++) on('soft', trs(a * 0.55, top + 1.6, -b * 0.45, i * 0.785, 0, 0, 1.2, 0.03, 0.12), of(IRON, 2.6)); bit(a * 0.2, top + 1.03, b * 0.5, 2.6, 0.08, 1.1, TRIM);
  if (W.biome === 'desert') for (const s of [-1, 1]) { for (let i = -3; i <= 3; i++) { bit(i * a * 0.3, top + 0.95, s * (b - t / 2), a * 0.16, 0.36, t, C); on('cyl', trs(i * a * 0.3, top - 0.5, s * b, 0, Math.PI / 2, 0, 0.11, 0.8, 0.11), of([0.36, 0.25, 0.17], 1, MAT.bark)); } }
  else if (leafy) for (const s of [-1, 1]) for (let i = -4; i <= 4; i++) { on('leafyFar', trs(i * a * 0.22, top + 0.85 - Math.abs(i % 2) * 0.35, s * (b + 0.05), i, 0, 0, 0.55, 0.4, 0.28), W.leaf.map(v => v * rnd(0.85, 1.2)), MAT.leaves); }
  else for (const s of [-1, 1]) for (let i = -6; i <= 6; i++) bit(i * a * 0.15, top + 0.52, s * (b + 0.06), a * 0.07, 0.24, 0.2, TRIM);       // dentils under the coping
  { const X = a * 0.75, Z = b * 0.05; on('cylFar', trs(X, top + 0.6, Z, 0, 0, 0, 0.05, 1.2, 0.05), IRON); on('sphere', trs(X, top + 1.35, Z, 0.7, -0.6, 0, 0.62, 0.62, 0.14), [0.85, 0.86, 0.88], MAT.metal); on('sphere', trs(X + 0.3, top + 1.65, Z + 0.35, 0, 0, 0, 0.08), [0.8, 0.15, 0.1]); }
  for (const f of [0, 2]) {                              // each doorway: frame, step, lanterns, pots, a striped awning on brackets
    const P = face(f, 0, 0); for (const s of [-1, 1]) { stick(P, s * 1.72, 1.4, 0.04, 0.26, 2.8, 0.46, STONE); stick(P, s * 2.15, 2.1, 0.12, 0.16, 0.3, 0.2, IRON); on('sphere', mul(P, trs(s * 2.15, 2.05, 0.28, 0, 0, 0, 0.11, 0.15, 0.11)), [1, 0.85, 0.5], 0.35 + night * 0.6); on('cylFar', mul(P, trs(s * 1.9, 2.8, 0.75, 0, 1.15, 0, 0.035, 1.5, 0.035)), IRON);
      on('spike', mul(P, trs(s * 2.4, 0.3, 0.55, 0, Math.PI, 0, 0.42, 0.62, 0.42)), of([0.62, 0.34, 0.24], 1)); if (W.biome === 'desert') { on('sphere', mul(P, trs(s * 2.4, 0.85, 0.55, 0, 0, 0, 0.26, 0.4, 0.26)), W.leaf); on('daisy', mul(P, trs(s * 2.4, 1.24, 0.55, 0, 0, 0, 0.16)), [0.98, 0.42, 0.5]); } else { on('leafy', mul(P, trs(s * 2.4, 0.95, 0.55, s, 0, 0, 0.42, 0.45, 0.42)), W.leaf, MAT.leaves); if (W.biome === 'arctic') on('sphere', mul(P, trs(s * 2.4, 1.35, 0.55, 0, 0, 0, 0.34, 0.14, 0.34)), W.B.top); } }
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
