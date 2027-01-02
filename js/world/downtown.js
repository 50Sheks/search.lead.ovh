/* The city: a grid of blocks. The ground shader paints the streets, and glow -3 gives a box its windows. Given the kit from dress in
   buildings.js, to which cityKit adds what only a city needs */
'use strict';

function downtown(K) {
  W.parks = []; const C = cityKit(K); C.rise = riseOf(C); Object.assign(C, smallThings(C)); C.kerb = kerbside(C); C.plots = plotsOf(C);
  for (let i = -C.n; i < C.n; i++) for (let j = -C.n; j < C.n; j++) cityBlock(C, i, j);
  gridlock(C); if (!W.mix) skyline(C);
}
function cityKit(K) {
  const { rnd, A, add } = K;
  const { every: E, half, path } = W.city, L = E / 2 - half - path, U = 2.4, FLOOR = 3.2, night = W.stars > 0 ? 0.95 : 0.2, lamps = W.stars > 0 ? 1 : 0.15, STEEL = [0.2, 0.21, 0.24], n = W.mix ? 3 : Math.ceil(A / E);
  const cube = (x, y, z, w, h, d, c, e) => add('box', trs(x, y + h / 2, z, 0, 0, 0, w, h, d), ...c, e), neon = () => hsl(rnd(0, 1), 0.85, 0.58);
  const paint = () => { const k = rnd(0.85, 1.12); return rnd.pick([[0.5, 0.27, 0.21], [0.62, 0.55, 0.46], [0.42, 0.44, 0.48], [0.27, 0.31, 0.38], [0.72, 0.7, 0.66], [0.36, 0.25, 0.22], [0.24, 0.36, 0.42]]).map(v => v * k); };
  return { ...K, E, half, path, L, U, FLOOR, night, lamps, STEEL, n, cube, neon, paint };
}
// A building. Corners in metres, `sides` the ones with shops on: [[x, z] outward directions]
const riseOf = ({ rnd, add, U, FLOOR, night, STEEL, cube, neon, paint }) => (x0, x1, z0, z1, floors, sides) => {
  x0 = Math.ceil(x0 / U - 0.01) * U; z0 = Math.ceil(z0 / U - 0.01) * U; x1 = Math.floor(x1 / U + 0.01) * U; z1 = Math.floor(z1 / U + 0.01) * U;      // whole windows only
  { const lid = (W.lid(Math.max(Math.abs(x0), Math.abs(x1)), Math.max(Math.abs(z0), Math.abs(z1))) - 9) / FLOOR; floors = Math.max(2, Math.min(floors, Math.floor(lid > 14 ? lid - 6 : Math.min(8, lid)))); }       // nothing pokes through the glass
  let hx = (x1 - x0) / 2, hz = (z1 - z0) / 2; const x = (x0 + x1) / 2, z = (z0 + z1) / 2; if (hx < 2 || hz < 2 || !W.fits(x, z, hx + 0.4, hz + 0.4)) return false;
  const y = terrain(x, z), c = paint(), dark = c.map(v => v * 0.55), h = floors * FLOOR + 0.8, shop = rnd.pick([STEEL, dark, c.map(v => v * 0.8)]);
  cube(x, y - 1, z, hx * 2, h + 1, hz * 2, c, MAT.windows); cube(x, y - 1, z, hx * 2 + 0.3, 4.6, hz * 2 + 0.3, shop, rnd.pick([MAT.blocks, MAT.brick, MAT.metal, MAT.concrete])); cube(x, y + h - 0.2, z, hx * 2 + 0.5, 0.5, hz * 2 + 0.5, dark, MAT.concrete);
  // No two fronts alike: piers, string courses, balconies, a fire escape, air-conditioning, a heavy cornice, corner turrets
  const look = rnd(0, 1), pale = rnd.pick([c.map(v => Math.min(1, v * 1.3)), [0.74, 0.71, 0.64], dark]), walls = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([sx, sz]) => ({ s: [sx, sz], w: sx ? hz : hx, at: (u, Y, out, ...q) => mul(trs(x + sx * hx, y, z + sz * hz, Math.atan2(sx, sz)), trs(u, Y, out, ...q)) })), slab = (M, w, H0, d, col, e = 0, mesh = 'box') => add(mesh, mul(M, trs(0, 0, 0, 0, 0, 0, w, H0, d)), ...col, e);
  cube(x, y + 3.62, z, hx * 2 + 0.6, 0.22, hz * 2 + 0.6, pale, MAT.concrete);
  for (const { s, w, at } of walls) {
    if (look < 0.38) for (let u = -w; u <= w + 0.01; u += U * 2) slab(at(u, 3.8 + (h - 3.8) / 2, 0.08), 0.5, h - 3.8, 0.36, pale, MAT.concrete);
    if (look > 0.3 && look < 0.75) for (let k = 2; k < floors; k += look < 0.5 ? 3 : 2) slab(at(0, k * FLOOR + 0.55, 0.06), w * 2 + 0.3, 0.2, 0.3, pale, MAT.concrete);
    if (look > 0.55 && w > 3.5) for (let k = 1; k < Math.min(floors, 9); k++) for (let u = -w + U * 1.5; u < w - U; u += U * 2) if (rnd.chance(0.55)) { const Y = k * FLOOR + 1.02; slab(at(u, Y, 0.55), U * 0.94, 0.12, 1.1, pale, MAT.concrete); slab(at(u, Y + 0.9, 1.06), U * 0.94, 0.06, 0.06, STEEL, MAT.metal); for (const q of [-1, 1]) { slab(at(u + q * U * 0.45, Y + 0.45, 1.06), 0.05, 0.9, 0.05, STEEL, MAT.metal); slab(at(u + q * U * 0.45, Y + 0.9, 0.55), 0.05, 0.05, 1.1, STEEL, MAT.metal); } slab(at(u, Y + 0.45, 1.06), U * 0.86, 0.72, 0.02, look > 0.8 ? [0.5, 0.62, 0.68] : STEEL, look > 0.8 ? MAT.gloss : MAT.metal); if (rnd.chance(0.35)) for (let i = -1; i < 2; i++) add('leafyFar', at(u + i * 0.55, Y + 0.35, 0.8, i, 0, 0, 0.32, 0.36, 0.24), ...W.leaf, MAT.leaves); }
    for (let i = Math.round(w * 0.6); i > 0; i--) if (rnd.chance(0.45)) { const u = (Math.floor(rnd(-w / U, w / U)) + 0.5) * U, Y = rnd.int(1, Math.min(floors - 1, 8)) * FLOOR + 1.1; if (Math.abs(u) < w - 0.6) { slab(at(u, Y, 0.22), 0.9, 0.55, 0.5, [0.66, 0.68, 0.7]); slab(at(u, Y, 0.48), 0.74, 0.4, 0.03, [0.3, 0.31, 0.34]); } }
    // At street level, where there's no shop: shutters, grilles, doors out the back, posters and pipes
    if (w > 2.2 && !sides.some(q => q[0] === s[0] && q[1] === s[1])) { const m = Math.max(1, Math.floor(w * 2 / 3.4)); for (let i = 0; i < m; i++) { const u = (i + 0.5) / m * w * 2 - w, j = Math.abs(Math.round(x * 3 + z * 7 + u * 5)) % 6, GREY = [0.56, 0.58, 0.6], put = (du, Y, o, a, b, d, col, e, mesh) => slab(at(u + du, Y, 0.15 + o), a, b, d, col, e, mesh);
      if (j < 2) { put(0, 1.35, 0.03, 2.5, 2.5, 0.06, j ? GREY : dark, MAT.metal); for (let q = 0; q < 9; q++) put(0, 0.3 + q * 0.27, 0.07, 2.4, 0.05, 0.03, j ? GREY.map(v => v * 0.7) : STEEL, MAT.metal); put(0, 2.68, 0.1, 2.7, 0.26, 0.22, STEEL, MAT.metal); }
      else if (j === 2) { put(0, 1.12, 0.03, 1.05, 2.2, 0.06, [0.2, 0.28, 0.26], MAT.metal); put(0, 2.28, 0.05, 1.3, 0.12, 0.14, pale, MAT.concrete); put(0.36, 1.1, 0.09, 0.05, 0.16, 0.06, GREY, MAT.metal); put(0, 2.55, 0.12, 0.3, 0.1, 0.2, STEEL, MAT.metal); put(0, 2.5, 0.12, 0.24, 0.03, 0.14, [1, 0.86, 0.6], night); put(0, 0.05, 0.25, 1.4, 0.1, 0.5, [0.5, 0.5, 0.5], MAT.concrete); }
      else if (j === 3) { put(0, 1.75, 0.01, 1.7, 1.1, 0.04, [0.05, 0.07, 0.09], MAT.gloss); put(0, 1.14, 0.08, 1.95, 0.1, 0.2, pale, MAT.concrete); for (let q = -3; q <= 3; q++) put(q * 0.25, 1.75, 0.07, 0.04, 1.15, 0.04, STEEL, MAT.metal); }
      else if (j === 4) for (let q = 0; q < 3; q++) { put(q * 0.72 - 0.72, 1.6 + (q % 2) * 0.1, 0.01, 0.62, 0.9, 0.02, [0.88, 0.85, 0.78]); put(q * 0.72 - 0.72, 1.68 + (q % 2) * 0.1, 0.02, 0.52, 0.56, 0.02, [[0.75, 0.2, 0.15], [0.14, 0.33, 0.52], [0.9, 0.62, 0.15]][(q + i) % 3]); }
      else { for (const q of [-0.1, 0.1]) put(q, 1.8, 0.07, 0.1, 3.6, 0.1, STEEL, MAT.metal); put(0.8, 0.5, 0.05, 0.8, 0.5, 0.06, STEEL, MAT.metal); for (let q = 0; q < 4; q++) put(0.8, 0.34 + q * 0.11, 0.09, 0.7, 0.05, 0.03, GREY, MAT.metal); } } }
    slab(at(0, h - 0.6, 0.2), w * 2 + 0.7, 0.34, 0.5, pale, MAT.concrete); if (look < 0.6) for (let u = -w + 0.4; u < w; u += 0.95) slab(at(u, h - 0.95, 0.18), 0.3, 0.42, 0.42, pale, MAT.concrete);
  }
  if (floors > 3 && floors < 12 && rnd.chance(0.5)) {              // a zigzag of iron stairs down one side
    const { w, at } = rnd.pick(walls), u = rnd(-0.4, 0.4) * w, RUST = rnd.pick([[0.3, 0.17, 0.12], STEEL, [0.16, 0.24, 0.2]]);
    for (let k = 1; k < floors; k++) { const Y = k * FLOOR + 1, s = k % 2 ? 1 : -1; slab(at(u, Y, 0.65), 3.8, 0.07, 1.15, RUST, MAT.metal); slab(at(u, Y + 0.95, 1.2), 3.8, 0.05, 0.05, RUST, MAT.metal); slab(at(u, Y + 0.5, 1.2), 3.8, 0.04, 0.04, RUST, MAT.metal); for (let i = -2; i <= 2; i++) slab(at(u + i * 0.94, Y + 0.48, 1.2), 0.045, 0.95, 0.045, RUST, MAT.metal); if (k < floors - 1) for (const o of [0.35, 0.95]) add('box', at(u, Y + FLOOR / 2, o, 0, 0, s * 0.86, 4.1, 0.12, 0.06), ...RUST, MAT.metal); if (k < floors - 1) for (let i = -4; i <= 4; i++) slab(at(u + i * 0.29, Y + FLOOR / 2 + i * s * 0.335, 0.65), 0.28, 0.04, 0.6, RUST, MAT.metal); }
  }
  if (floors < 9 && rnd.chance(0.22)) for (const a of [-1, 1]) { add('cyl', trs(x + a * hx, y + h * 0.55 + 1.9, z + hz, 0, 0, 0, 1.15, h * 0.9 - 3.4, 1.15), ...pale, MAT.concrete); for (let k = 1; k < floors; k++) add('cyl', trs(x + a * hx, y + k * FLOOR + 2, z + hz, 0, 0, 0, 1.17, 1.3, 1.17), 0.07, 0.1, 0.14, MAT.gloss); add('cone', trs(x + a * hx, y + h + 1.15, z + hz, 0, 0, 0, 1.4, 2.3, 1.4), ...rnd.pick([[0.3, 0.5, 0.42], [0.32, 0.2, 0.18]]), MAT.metal); }      // turrets with copper hats
  solid({ box: true, x, z, hx: hx + 0.1, hz: hz + 0.1, h: y + h + 0.3 });
  for (const [sx, sz] of sides) {
    const w = sx ? hz : hx, at = (u, Y, out, ...q) => mul(trs(x + sx * hx, y, z + sz * hz, Math.atan2(sx, sz)), trs(u, Y, out, ...q)), sign = neon(), door = rnd.pick([-1, 1]) * w * 0.55;
    add('box', at(-Math.sign(door) * w * 0.28, 1.45, 0.15, 0, 0, 0, w * 1.1, 1.9, 0.1), 1, 0.86, 0.6, night * 0.85); add('box', at(door, 1.2, 0.15, 0, 0, 0, 1.5, 2.4, 0.12), 0.05, 0.06, 0.08, MAT.gloss);
    { const u0 = -Math.sign(door) * w * 0.28, sw = w * 1.1, n = Math.max(2, Math.round(sw / 1.5)); for (let i = 0; i <= n; i++) slab(at(u0 + (i / n - 0.5) * sw, 1.45, 0.22), 0.09, 2.05, 0.1, STEEL, MAT.metal); for (const Y of [0.45, 2.42]) slab(at(u0, Y, 0.22), sw + 0.1, 0.1, 0.12, STEEL, MAT.metal); slab(at(u0, 0.2, 0.2), sw + 0.1, 0.45, 0.16, sign, MAT.concrete); for (let i = 0; i < n; i++) { const X = u0 + ((i + 0.5) / n - 0.5) * sw, q = rnd.int(0, 2); if (q === 0) { add('capsule', at(X, 1.15, 0.22, 0, 0, 0, 0.2, 1, 0.08), ...neon()); add('sphereFar', at(X, 1.78, 0.22, 0, 0, 0, 0.12, 0.15, 0.06), 0.85, 0.68, 0.55); } else for (let j = 0; j < 3; j++) add(q > 1 ? 'soft' : 'sphereFar', at(X + (j - 1) * 0.36, 0.72 + (j % 2) * 0.12, 0.22, 0, 0, 0, 0.24, 0.3, 0.06), ...hsl(rnd(0, 1), 0.6, 0.5)); }
      for (const q of [-1, 1]) { slab(at(door + q * 0.82, 1.25, 0.2), 0.14, 2.55, 0.2, pale, MAT.concrete); slab(at(door + q * 0.08, 1.15, 0.24), 0.04, 0.7, 0.05, [0.8, 0.8, 0.84], MAT.metal); } slab(at(door, 2.52, 0.2), 1.8, 0.14, 0.2, pale, MAT.concrete); slab(at(door, 0.06, 0.5), 1.9, 0.12, 0.7, [0.5, 0.5, 0.5], MAT.concrete); }
    add('box', at(0, 3.05, 0.2, 0, 0, 0, w * rnd(1, 1.7), 0.7, 0.16), ...sign, night * 0.8); if (rnd.chance(0.6)) add('box', at(-Math.sign(door) * w * 0.28, 2.6, 0.75, 0, 0.22, 0, w * 1.15, 0.1, 1.3), ...hsl(rnd(0, 1), 0.6, 0.4));
    if (floors > 3 && rnd.chance(0.4)) { const t = rnd(3, Math.min(9, h - 6)); add('box', at(rnd.pick([-1, 1]) * (w - 0.5), 4.6 + t / 2, 0.75, 0, 0, 0, 0.22, t, 1.1), ...STEEL); const m = scenery[scenery.length - 1][1]; add('box', mul(m, trs(0, 0, 0, 0, 0, 0, 1.25, 0.94, 0.8)), ...sign, night); }
  }
  let top = y + h + 0.3;
  if (floors > 8 && Math.min(hx, hz) > U * 2.4 && rnd.chance(0.7)) {                // steps in towards the top
    const up = rnd.int(2, 5) * FLOOR; hx -= U; hz -= U;
    cube(x, top - 0.3, z, hx * 2, up, hz * 2, c, MAT.windows); cube(x, top - 0.3 + up, z, hx * 2 + 0.4, 0.4, hz * 2 + 0.4, dark); top += up + 0.1; solid({ box: true, x, z, hx: hx + 0.1, hz: hz + 0.1, h: top });
    const crown = rnd(0, 1); if (crown < 0.3) { const q = Math.min(hx, hz); for (const s of [0, 1, 2, 3]) add('wedge', trs(x + [0, 1, 0, -1][s] * q * 0.45, top + q * 0.5, z + [1, 0, -1, 0][s] * q * 0.45, s * Math.PI / 2, 0, 0, q * 0.9, q, q * 0.9), ...rnd.pick([[0.3, 0.5, 0.42], dark]), MAT.metal); add('spike', trs(x, top + q * 1.3, z, 0, 0, 0, 0.4, q * 1.4, 0.4), ...STEEL, MAT.metal); } else if (crown < 0.5) { const q = Math.min(hx, hz) * 0.8; add('cyl', trs(x, top + 0.6, z, 0, 0, 0, q * 1.04, 1.2, q * 1.04), ...pale, MAT.concrete); add('sphere', trs(x, top + 1.2, z, 0, 0, 0, q, q * 0.75, q), 0.3, 0.5, 0.42, MAT.metal); add('spike', trs(x, top + 1.4 + q * 0.75, z, 0, 0, 0, 0.2, 1.8, 0.2), 0.8, 0.65, 0.25, MAT.metal); }
  } else if (rnd.chance(0.4)) {                      // a roof garden
    for (const a of [-1, 1]) for (const b of [-1, 1]) if (rnd.chance(0.7)) { const X = x + a * hx * 0.62, Z = z + b * hz * 0.62; cube(X, top - 0.1, Z, hx * 0.5, 0.5, hz * 0.5, [0.45, 0.32, 0.2], MAT.planks); for (let i = 0; i < 4; i++) add('leafy', trs(X + rnd(-0.18, 0.18) * hx, top + 0.65, Z + rnd(-0.18, 0.18) * hz, i, 0, 0, 0.7, 0.6, 0.7), ...W.leaf.map(v => v * rnd(0.8, 1.25)), MAT.leaves); }
  } else if (rnd.chance(0.3)) { const s = rnd.pick([-1, 1]), col = neon(); for (const q of [-1, 0, 1]) cube(x + q * hx * 0.6, top - 0.2, z + s * hz * 0.6, 0.14, 3.6, 0.14, STEEL, MAT.metal); cube(x, top + 1.2, z + s * hz * 0.6, hx * 1.5, 2.3, 0.2, [0.1, 0.1, 0.12]); cube(x, top + 1.32, z + s * hz * 0.6, hx * 1.42, 2.06, 0.26, col, night * 0.7); for (let i = 0; i < 5; i++) cube(x + (i - 2) * hx * 0.24, top + 1.9, z + s * hz * 0.6, hx * 0.14, 0.9 - (i * 7 % 3) * 0.2, 0.32, [1, 1, 0.96], night); }
  const kit = rnd(0, 1), X = x + rnd(-0.4, 0.4) * hx, Z = z + rnd(-0.4, 0.4) * hz;
  if (kit < 0.35) { for (const a of [-1, 1]) for (const b of [-1, 1]) cube(X + a * 0.8, top, Z + b * 0.8, 0.14, 1.6, 0.14, STEEL); add('cyl', trs(X, top + 2.7, Z, 0, 0, 0, 1.3, 2.3, 1.3), 0.44, 0.31, 0.21); add('cone', trs(X, top + 4.3, Z, 0, 0, 0, 1.45, 0.9, 1.45), 0.3, 0.2, 0.14); solid({ x: X, z: Z, r: 1.3, h: top + 3.85 }); }
  else if (kit < 0.75) { cube(X, top, Z, 2.2, 1.1, 1.6, [0.62, 0.64, 0.67]); add('cyl', trs(X, top + 1.15, Z, 0, 0, 0, 0.6, 0.12, 0.6), ...STEEL); solid({ box: true, x: X, z: Z, hx: 1.1, hz: 0.8, h: top + 1.1 }); }
  if (floors > 9) { add('cyl', trs(x, top + 3.5, z, 0, 0, 0, 0.09, 7, 0.09), ...STEEL); add('sphere', trs(x, top + 7, z, 0, 0, 0, 0.25), 1, 0.15, 0.1, 1); }
  return true;
};
function smallThings({ rnd, B, add, tall, STEEL }) {
  const small = (x, z, hx, hz, h, make, kind, H) => { if (!W.fits(x, z, hx, hz) || blocked(x, terrain(x, z) + 0.3, z)) return false; const y = terrain(x, z), n0 = scenery.length; make(y); const o = { box: true, x, z, hx, hz, h: y + (h || H) }; if (h) solid(o); if (kind) prop(kind, n0, o); return true; };
  const bench = (x, z, q) => small(x, z, 0.8, 0.8, 0, y => { const M = trs(x, y, z, q); add('box', mul(M, trs(0, 0.48, 0, 0, 0, 0, 1.9, 0.08, 0.5)), 0.45, 0.3, 0.18); add('box', mul(M, trs(0, 0.82, -0.25, 0, -0.15, 0, 1.9, 0.4, 0.07)), 0.45, 0.3, 0.18); for (const s of [-1, 1]) add('box', mul(M, trs(s * 0.75, 0.22, 0, 0, 0, 0, 0.1, 0.46, 0.46)), ...STEEL); }, 'light', 1);
  const tree = (x, z, s = rnd(0.75, 1.05)) => { if (!W.fits(x, z, 0.6, 0.6)) return; const n0 = scenery.length, o = tall[rnd.chance(0.6) ? W.flora : B.second](x, z, s); prop('tree', n0, solid({ x, z, r: o.r, h: terrain(x, z) + o.h, tall: true })); };
  return { small, bench, tree };
}
// Things on the pavement. q turns them to face the road
const kerbside = ({ rnd, add, night, STEEL, cube, neon, small, bench, tree }) => [
  (x, z) => small(x, z, 0.3, 0.3, 0.95, y => { add('cyl', trs(x, y + 0.4, z, 0, 0, 0, 0.2, 0.8, 0.2), 0.85, 0.12, 0.08); add('sphere', trs(x, y + 0.82, z, 0, 0, 0, 0.21), 0.85, 0.12, 0.08); add('cyl', trs(x, y + 0.56, z, 0, 0, Math.PI / 2, 0.1, 0.6, 0.1), 0.9, 0.75, 0.2); }, 'hydrant'),
  (x, z) => small(x, z, 0.36, 0.36, 1.05, y => { cube(x, y, z, 0.66, 0.95, 0.66, [0.14, 0.24, 0.2]); cube(x, y + 0.95, z, 0.74, 0.1, 0.74, STEEL); add('sphereFar', trs(x + 0.5, y + 0.2, z + 0.3, 0, 0, 0, 0.32, 0.28, 0.3), 0.08, 0.08, 0.1); }, 'light'),
  (x, z, q) => bench(x, z, q),
  (x, z, q) => small(x, z, 0.55, 0.55, 2.6, y => { const c = [0.78, 0.07, 0.07], M = trs(x, y, z, q); add('box', mul(M, trs(0, 1.25, 0, 0, 0, 0, 1.05, 2.5, 1.05)), ...c); for (const [a, b, r] of [[0.5, 0, 1], [-0.5, 0, 1], [0, 0.5, 0]]) add('box', mul(M, trs(a * 1.06, 1.25, b * 1.06, 0, 0, 0, r ? 0.04 : 0.78, 1.8, r ? 0.78 : 0.04)), 0.6, 0.72, 0.75, MAT.gloss); add('box', mul(M, trs(0, 2.35, 0.54, 0, 0, 0, 0.8, 0.18, 0.04)), 1, 0.96, 0.85, night); add('sphere', mul(M, trs(0, 2.5, 0, 0, 0, 0, 0.5, 0.16, 0.5)), ...c); }, 'bulky'),
  (x, z, q) => small(x, z, 0.4, 0.4, 1.4, y => { const M = trs(x, y, z, q); add('cyl', mul(M, trs(0, 0.65, 0, 0, 0, 0, 0.34, 1.3, 0.34)), 0.1, 0.2, 0.5); add('sphere', mul(M, trs(0, 1.3, 0, 0, 0, 0, 0.38, 0.16, 0.38)), 0.1, 0.2, 0.5); add('box', mul(M, trs(0, 1.05, 0.33, 0, 0, 0, 0.36, 0.06, 0.06)), 0.02, 0.02, 0.03); }, 'light'),
  (x, z) => tree(x, z, rnd(0.6, 0.8)), (x, z) => tree(x, z, rnd(0.6, 0.8)),
  (x, z, q) => small(x, z, 1.2, 1.2, 0, y => { const M = trs(x, y, z, q); add('box', mul(M, trs(0, 1.25, -0.7, 0, 0, 0, 3.6, 2.1, 0.06)), 0.55, 0.68, 0.74, MAT.gloss); add('box', mul(M, trs(0, 2.45, -0.1, 0, 0, 0, 3.9, 0.12, 1.6)), ...STEEL); for (const s of [-1, 1]) add('box', mul(M, trs(s * 1.8, 1.2, -0.7, 0, 0, 0, 0.1, 2.5, 0.1)), ...STEEL); add('box', mul(M, trs(1.8, 1.3, 0, 0, 0, 0, 0.12, 1.8, 1.1)), ...neon(), night); add('box', mul(M, trs(-0.3, 0.5, -0.4, 0, 0, 0, 2.2, 0.07, 0.4)), 0.8, 0.2, 0.15); }, 'bulky', 2.5)
];
// What can fill a block
const plotsOf = ({ rnd, TOP, add, L, STEEL, cube, rise, small, bench, tree }) => {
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
      small(x, z, 3, 3, 0, Y => { add('cyl', trs(x, Y + 0.3, z, 0, 0, 0, 3, 0.7, 3), 0.62, 0.6, 0.57); add('cyl', trs(x, Y + 0.62, z, 0, 0, 0, 2.7, 0.1, 2.7), 0.2, 0.5, 0.62, MAT.gloss); add('cyl', trs(x, Y + 1.2, z, 0, 0, 0, 0.35, 1.8, 0.35), 0.62, 0.6, 0.57); add('cyl', trs(x, Y + 2, z, 0, 0, 0, 1.2, 0.18, 1.2), 0.62, 0.6, 0.57); add('sphere', trs(x, Y + 2.6, z, 0, 0, 0, 0.42, 0.6, 0.38), 0.3, 0.5, 0.42); add('sphere', trs(x, Y + 3.3, z, 0, 0, 0, 0.27), 0.3, 0.5, 0.42); add('cone', trs(x, Y + 3.28, z + 0.33, 0, Math.PI / 2, 0, 0.08, 0.3, 0.08), 0.3, 0.5, 0.42); for (const s of [-1, 1]) add('sphere', trs(x + s * 0.45, Y + 2.6, z, 0, 0, s * 0.5, 0.1, 0.42, 0.2), 0.3, 0.5, 0.42); solid({ x, z, r: 3, h: Y + 0.66 }); solid({ x, z, r: 0.5, h: Y + 3.5, tall: true }); });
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
  return plots;
};
function cityBlock({ rnd, A, add, E, path, L, lamps, STEEL, cube, kerb, plots }, i, j) {
  const x = (i + 0.5) * E, z = (j + 0.5) * E, far = hypot(x, z) / (W.mix ? 185 : A); if (far > 1.02) return;
  const kind = rnd(0, 1), on = W.sites.find(s => s.grand ? siteGap(s, x, z) < 0 : s.x === x && s.z === z), Y0 = on && terrain(x, z); if (on?.grand) return;
  if (on) { const mud = on.kind === 'crane', c = mud ? [0.4, 0.33, 0.25] : [0.44, 0.44, 0.43]; cube(x, Y0 - 1, z, L * 2, 1.05, L * 2, c, mud ? MAT.concrete : MAT.blocks); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) cube(x + a * (L - 0.15), Y0 - 1, z + b * (L - 0.15), a ? 0.3 : L * 2, 1.13, a ? L * 2 : 0.3, [0.6, 0.6, 0.58], MAT.blocks); }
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
function gridlock({ rnd, A, add, fill, E, n }) {
  fill(Math.round(A * A / 5200), () => {
    const lane = rnd.pick([-1, 1]), upright = rnd.chance(0.5), line = rnd.int(-n, n) * E + lane * 2.6, u = rnd(-A, A), x = upright ? line : u, z = upright ? u : line, kind = rnd(0, 1), [w, h, l] = kind < 0.3 ? [1.25, 3.5, 5] : kind < 0.55 ? [1.05, 2.5, 2.7] : [0.95, 1.5, 2.25];
    if (hypot(x, z - W.start.z) < 16 || !W.fits(x, z, upright ? w + 0.8 : l + 0.8, upright ? l + 0.8 : w + 0.8) || around(x, z).some(s => hypot(s.x - x, s.z - z) < l + (s.box ? Math.max(s.hx, s.hz) : s.r) + 1)) return false;
    const n0 = scenery.length, y = terrain(x, z), M = trs(x, y, z, upright ? (lane > 0 ? 0 : Math.PI) : (lane > 0 ? -1 : 1) * Math.PI / 2), put = (px, py, pz, a, b, d, c, e) => add('box', mul(M, trs(px, py, pz, 0, 0, 0, a, b, d)), ...c, e), GLASS = [0.05, 0.07, 0.1];
    for (const s of [-1, 1]) { for (const q of [-0.6, 0.6]) add('cyl', mul(M, trs(s * (w - 0.12), 0.38, q * l, 0, 0, Math.PI / 2, 0.38, 0.26, 0.38)), 0.05, 0.05, 0.06); put(s * w * 0.7, 0.75, l, 0.3, 0.2, 0.06, [1, 0.95, 0.8], 0.9); put(s * w * 0.7, 0.75, -l, 0.3, 0.2, 0.06, [1, 0.1, 0.08], 0.7); }
    if (h > 3) { const c = rnd.pick([[0.78, 0.08, 0.07], [0.1, 0.36, 0.6], [0.92, 0.72, 0.12]]); put(0, 1.9, 0, w * 2, 3.1, l * 2, c); put(0, 2.35, 0, w * 2 + 0.04, 1, l * 1.8, GLASS, MAT.gloss); put(0, 2.1, l, w * 1.8, 1.5, 0.06, GLASS, MAT.gloss); put(0, 3.2, l + 0.02, w * 1.2, 0.3, 0.06, [1, 0.65, 0.15], 0.9); put(0, 3.48, 0, w * 1.9, 0.1, l * 1.96, c.map(v => v * 0.7)); }
    else if (h > 2) { const c = rnd.pick([[0.9, 0.9, 0.9], [0.45, 0.3, 0.16], [0.2, 0.24, 0.3]]); put(0, 1.4, -0.5, w * 2, 2.1, l * 2 - 1, c); put(0, 0.9, l - 0.55, w * 1.96, 1.1, 1.1, c); put(0, 1.85, l - 1, w * 1.8, 0.85, 0.7, GLASS, MAT.gloss); }
    else { const c = [0.95, 0.68, 0.06]; put(0, 0.68, 0, w * 2, 0.68, l * 2, c); put(0, 1.2, -0.2, w * 1.7, 0.5, l * 1.05, GLASS, MAT.gloss); put(0, 1.46, -0.2, w * 1.6, 0.08, l * 0.95, c); put(0, 1.6, -0.1, 0.7, 0.22, 0.26, [1, 0.95, 0.75], 0.9); for (let i = -4; i < 4; i++) for (const s of [-1, 1]) put(s * w, 0.8 + (i & 1) * 0.12, i * 0.24, 0.03, 0.12, 0.24, [0.05, 0.05, 0.05]); }
    prop(h > 3 ? 'bus' : 'car', n0, solid({ box: true, x, z, hx: upright ? w : l, hz: upright ? l : w, h: y + h })); return true;
  });
}
// The rest of the city, out of reach
function skyline({ rnd, A, U, FLOOR, STEEL, cube, paint }) {
  for (let k = 0; k < 3; k++) for (let i = 0, m = Math.round(A * 0.5); i < m; i++) {
    const q = (i + rnd(-0.3, 0.3) + k * 0.4) / m * TAU, d = A + 13 + k * 15 + rnd(0, 6), x = Math.cos(q) * d, z = Math.sin(q) * d, h = rnd(4, 9 + k * 5) * FLOOR, w = rnd.int(4, 7) * U, y = terrain(x, z) - 4;
    cube(x, y, z, w, h + 4, w, paint(), MAT.windows); if (k && rnd.chance(0.4)) { cube(x, y + h + 4, z, w * 0.6, rnd(3, 9), w * 0.6, STEEL); }
  }
}
