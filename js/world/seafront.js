/* The seaside on the Four Corners map: a pier with an arcade on the end, a funfair, a trawler that missed the harbour, and the beach.
   Laid out in its own frame: u along the front, v out to sea, y up. The rides turn, so they're drawn a frame at a time */
'use strict';

const FAIR = {
  wheel: { u: -62, v: 214, y: 17.6, r: 15, cars: 14 }, merry: { u: -98, v: 208 }, helter: { u: -30, v: 211 }, lamp: { u: 146, v: 218, y: 19.4 },
  track(t) { t *= TAU; return [78 + 42 * Math.cos(t), 6.6 + 3.6 * Math.sin(t * 2 + 0.5) + 1.2 * Math.sin(t * 3), 222 + 19 * Math.sin(t) + 5 * Math.sin(t * 2)]; },
  huts: [[-124, 196], [-14, 197], [132, 198]],           // where the locals come out
  loot: [[0, 303, true, 0.36], [-30, 211, true, 12.36], [-140, 238.4, true, 2.9], [-98, 215.5], [57, 199], [140, 224], [16, 240]]
};
const fairSpot = (w, u, v) => { const [x, z] = quarter(w.mix.turn, u, v); return { x, z }; };
function planSeafront(w, keep) {
  for (const [u, v] of FAIR.huts) { const a = fairSpot(w, u, v), b = fairSpot(w, u, v + 4.6); w.dens.push({ hx: a.x, hz: a.z, x: b.x, z: b.z }); }
  for (const [u, v, golden, y] of FAIR.loot) { const p = fairSpot(w, u, v); w.loot.push({ ...p, golden, ...(y ? { pad: { ...p, ex: 3, ez: 3, y }, level: 0 } : {}) }); }
}
function buildSeafront(add, tall) {
  const M = W.mix, q = rngOf(W.key + '|seafront'), base = trs(0, 0, 0, M.turn * Math.PI / 2), night = W.stars > 0 ? 0.95 : 0.35, t = M.turn % 2;
  const RED = [0.82, 0.12, 0.1], WHITE = [0.94, 0.94, 0.9], YEL = [0.98, 0.76, 0.14], BLUE = [0.12, 0.36, 0.66], TEAL = [0.12, 0.6, 0.6], PINK = [0.95, 0.42, 0.6], WOOD = [0.5, 0.37, 0.25], IRON = [0.24, 0.27, 0.31], RUST = [0.44, 0.24, 0.15], BULB = [1, 0.86, 0.55], LOUD = [RED, YEL, BLUE, TEAL, PINK];
  const at = (u, v) => quarter(M.turn, u, v), low = (u, v) => terrain(...at(u, v)), dim = (c, k) => c.map(o => o * k), on = (mesh, m, c, e = 0) => add(mesh, mul(base, m), ...c, e);
  const bit = (u, y, v, w, h, d, c, e = 0, yaw = 0, pitch = 0, roll = 0) => on('soft', trs(u, y, v, yaw, pitch, roll, w, h, d), c, e), rod = (a, b, r, c, e = MAT.metal) => on('cyl', between(a, b, r), c, e), drum = (u, y, v, r, h, c, e = 0) => on('cyl', trs(u, y + h / 2, v, 0, 0, 0, r, h, r), c, e);
  const hard = (u, y, v, w, h, d, o) => { const [x, z] = at(u, v); return solid({ box: true, x, z, hx: (t ? d : w) / 2, hz: (t ? w : d) / 2, h: y + h, ...(y > low(u, v) + 0.3 ? { lo: y } : {}), ...o }); }, round = (u, y, v, r, h, o) => { const [x, z] = at(u, v); return solid({ x, z, r, h: y + h, ...o }); };
  const put = (u, y, v, w, h, d, c, e = 0) => { on('box', trs(u, y + h / 2, v, 0, 0, 0, w, h, d), c, e); return hard(u, y, v, w, h, d); };        // solid. y: its underside
  const loose = (kind, u, v, r, h, make) => { const [x, z] = at(u, v); if (!W.clear(x, z, r) || blocked(x, terrain(x, z) + 0.3, z)) return; const n0 = scenery.length; make(terrain(x, z)); prop(kind, n0, { x, z, r, h: terrain(x, z) + h }); };

  /* The pier */
  const D = 0.36, deck = (u0, u1, v0, v1) => { put((u0 + u1) / 2, D - 0.34, (v0 + v1) / 2, u1 - u0, 0.34, v1 - v0, WOOD, MAT.planks); for (const u of [u0 + 0.4, u1 - 0.4]) for (let v = v0 + 3; v < v1; v += 9) { const y = low(u, v); if (y < -0.5) { rod([u, y - 0.5, v], [u, D - 0.2, v], 0.22, IRON); on('cyl', between([u, y + 0.2, v], [u0 + u1 - u, D - 0.5, v], 0.07), IRON, MAT.metal); } } };
  deck(-4.5, 4.5, 185, 286); deck(-17, 17, 286, 319);
  const rail = (u0, v0, u1, v1) => { const l = hypot(u1 - u0, v1 - v0), n = Math.max(1, Math.round(l / 2.2)), along = u0 !== u1; for (let i = 0; i <= n; i++) rod([lerp(u0, u1, i / n), D, lerp(v0, v1, i / n)], [lerp(u0, u1, i / n), D + 1, lerp(v0, v1, i / n)], 0.05, WHITE); for (const y of [0.5, 1]) rod([u0, D + y, v0], [u1, D + y, v1], 0.045, WHITE); hard((u0 + u1) / 2, D, (v0 + v1) / 2, along ? l : 0.12, 1, along ? 0.12 : l); };
  for (const s of [-1, 1]) {
    rail(s * 4.4, 192, s * 4.4, 224); rail(s * 4.4, 230, s * 4.4, 286); rail(s * 4.4, 286.1, s * 16.9, 286.1); rail(s * 16.9, 286.1, s * 16.9, 299); rail(s * 16.9, 306, s * 16.9, 318.9); rail(s * 16.9, 318.9, s * 3, 318.9);
    for (let v = 196; v < 284; v += 14) { rod([s * 4.1, D, v], [s * 4.1, D + 4, v], 0.07, TEAL); on('sphere', trs(s * 4.1, D + 4.1, v, 0, 0, 0, 0.24), BULB, night); if (v < 270) for (let i = 1; i < 10; i++) on('sphereFar', trs(s * 4.1, D + 3.9 - 1.1 * Math.sin(i / 10 * Math.PI), v + i * 1.4, 0, 0, 0, 0.08), LOUD[i % 5], night); }
    // Kiosks: rock on one side, doughnuts on the other
    const c = s > 0 ? PINK : BLUE; put(s * 3, D, 244, 2.2, 1.1, 3, WHITE, MAT.planks); for (let i = 0; i < 6; i++) bit(s * 3, D + 2.7, 242.4 + i * 0.64, 2.9, 0.12, 0.64, i % 2 ? WHITE : c, MAT.knit, 0, 0, s * 0.16); for (const v of [242.6, 245.4]) rod([s * 3.9, D, v], [s * 3.9, D + 2.7, v], 0.06, WHITE); bit(s * 3, D + 3.2, 244, 0.2, 0.7, 2, c, night);
    for (const v of [210, 262]) { put(s * 3.4, D, v, 0.6, 0.48, 2.2, WOOD, MAT.wood); bit(s * 3.7, D + 0.8, v, 0.1, 0.6, 2.2, WOOD, MAT.wood); }
  }
  // The arcade: a way in at each side, rows of machines, and a dome on top
  const AW = 9.4, V0 = 292, V1 = 313, H = 4.2, wall = (u, v, w, d, y = 0, h = H) => put(u, D + y, v, w, h, d, WHITE, MAT.planks);
  for (const v of [V0, V1]) { for (const s of [-1, 1]) { wall(s * 6.3, v, 6.4, 0.35, 0, 0.9); wall(s * 6.3, v, 6.4, 0.35, 2.7, H - 2.7); wall(s * 9.2, v, 0.8, 0.35, 0.9, 1.8); wall(s * 3.3, v, 0.6, 0.35, 0.9, 1.8); } wall(0, v, 6, 0.35, 3, H - 3); }
  for (const s of [-1, 1]) { wall(s * AW, 295.6, 0.35, 7.4); wall(s * AW, 309.4, 0.35, 7.4); wall(s * AW, 302.5, 0.35, 6.6, 3, H - 3); }
  put(0, D + H, (V0 + V1) / 2, 20.4, 0.3, V1 - V0 + 1.6, TEAL, MAT.tin); drum(0, D + H + 0.3, 302.5, 4.6, 1.7, WHITE, MAT.planks); on('sphere', trs(0, D + H + 2.7, 302.5, 0, 0, 0, 4.5, 2.4, 4.5), TEAL, MAT.tin); round(0, D + H, 302.5, 4.4, 3.4, { lo: D + H }); on('cone', trs(0, D + H + 5.8, 302.5, 0, 0, 0, 0.6, 1.8, 0.6), YEL, MAT.metal);
  for (const u of [-9, 9]) for (const v of [V0, V1]) { drum(u, D + H + 0.3, v, 1.1, 1.8, WHITE, MAT.planks); on('cone', trs(u, D + H + 3, v, 0, 0, 0, 1.4, 1.8, 1.4), RED, MAT.tin); round(u, D + H, v, 1.1, 2, { lo: D + H }); }
  bit(0, D + H + 1.2, V0 - 0.5, 11, 1.5, 0.2, [0.1, 0.1, 0.16], MAT.metal); for (let i = 0; i < 13; i++) bit(-4.6 + i * 0.77, D + H + 1.2, V0 - 0.65, 0.4, 0.4 + (i * 5 % 3) * 0.24, 0.08, LOUD[i % 5], 0.95);
  for (let i = 0; i < 22; i++) for (const y of [0.5, 1.9]) on('sphereFar', trs(-5.3 + i * 0.505, D + H + y, V0 - 0.62, 0, 0, 0, 0.09), BULB, 0.95);
  for (const u of [-6.4, -3.2, 3.2, 6.4]) for (const v of [296.4, 308.6]) for (let i = -1; i <= 1; i++) { const c = LOUD[Math.abs(Math.round(u + v + i)) % 5], y = D, V = v + i * 1.15; bit(u, y + 0.9, V, 0.8, 1.8, 0.95, c, MAT.gloss); for (const k of [-1, 1]) { bit(u + k * 0.42, y + 1.35, V, 0.05, 0.5, 0.7, [0.4, 0.9, 1], 0.8); bit(u + k * 0.42, y + 0.95, V, 0.16, 0.08, 0.7, BULB, 0.6); } if (!i) hard(u, y, v, 0.85, 1.8, 3.4); }
  for (const v of [297, 302.5, 308]) for (const u of [-5, 0, 5]) bit(u, D + H - 0.12, v, 1.6, 0.1, 0.24, BULB, 1);

  /* The big wheel: its legs. The rest goes round */
  { const { u, v, y } = FAIR.wheel, G = low(u, v); put(u, G - 0.2, v, 20, 0.5, 9, [0.55, 0.55, 0.53], MAT.concrete); for (const s of [-1, 1]) for (const k of [-1, 1]) { rod([u + k * 8, G, v + s * 3], [u, y, v + s * 1.8], 0.36, WHITE); round(u + k * 7.4, G, v + s * 3, 0.6, 2.4, { tall: true }); } rod([u, y, v - 2.4], [u, y, v + 2.4], 0.6, RED); put(u + 8.2, G + 0.3, v - 1, 1.8, 2.2, 1.8, YEL, MAT.planks); bit(u + 8.2, G + 2.6, v - 1, 2.3, 0.2, 2.3, RED); }
  /* The merry-go-round: floor, middle and roof */
  { const { u, v } = FAIR.merry, G = low(u, v); drum(u, G - 0.3, v, 5.6, 0.55, RED, MAT.planks); round(u, G, v, 5.6, 0.25); drum(u, G + 0.2, v, 1.1, 4.2, YEL, MAT.metal); round(u, G, v, 1.2, 4.4, { tall: true }); for (let i = 0; i < 12; i++) on('wedge', mul(trs(u, G + 4.7, v, i / 12 * TAU), trs(0, 0, 2.95, 0, 0, 0, 3.1, 1.5, 5.6)), i % 2 ? WHITE : RED, MAT.knit); for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; on('sphereFar', trs(u + Math.sin(a) * 5.7, G + 4, v + Math.cos(a) * 5.7, 0, 0, 0, 0.13), BULB, 0.95); } }
  /* The helter-skelter. You can run up the slide */
  {
    const { u, v } = FAIR.helter, G = low(u, v), T = 12, n = 42; for (let i = 0; i < 12; i++) on('cyl', trs(u, G + i + 0.5, v, 0, 0, 0, 2.3 - i * 0.045, 1.02, 2.3 - i * 0.045), i % 2 ? WHITE : RED, MAT.planks); round(u, G, v, 2.2, T, { tall: false });
    for (let i = 0; i < n; i++) { const a = i / n * 2.4 * TAU, h = (i + 1) / n * T, U = u + Math.sin(a) * 3.5, V = v + Math.cos(a) * 3.5, k = trs(U, G + h - 0.1, V, a, 0, 0); on('box', mul(k, trs(0, 0, 0, 0, 0, 0.23, 1.62, 0.16, 1.9)), i % 2 ? YEL : [0.96, 0.62, 0.1], MAT.metal); on('box', mul(k, trs(0, 0.26, 0.98, 0, 0, 0.23, 1.72, 0.5, 0.08)), BLUE, MAT.metal); round(U, G, V, 1.45, h, { lo: G + h - 0.3 }); if (i % 6 === 3) rod([U, G, V], [U, G + h - 0.2, V], 0.08, IRON); }
    drum(u, G + T - 0.15, v, 3.1, 0.3, WOOD, MAT.planks); hard(u, G + T - 0.3, v, 4.2, 0.3, 4.2, { lo: G + T - 0.3 }); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; rod([u + Math.sin(a) * 2.8, G + T, v + Math.cos(a) * 2.8], [u + Math.sin(a) * 2.8, G + T + 2.8, v + Math.cos(a) * 2.8], 0.07, WHITE); }
    on('cone', trs(u, G + T + 3.9, v, 0, 0, 0, 3.4, 2.4, 3.4), RED, MAT.tin); on('sphere', trs(u, G + T + 5.3, v, 0, 0, 0, 0.4), YEL, 0.6); FAIR.top = G + T;
  }
  /* The roller coaster */
  for (let i = 0, n = 96; i < n; i++) {
    const a = FAIR.track(i / n), b = FAIR.track((i + 1) / n), l = hypot(b[0] - a[0], b[2] - a[2]), ox = (b[2] - a[2]) / l * 0.55, oz = -(b[0] - a[0]) / l * 0.55; for (const s of [-1, 1]) rod([a[0] + ox * s, a[1], a[2] + oz * s], [b[0] + ox * s, b[1], b[2] + oz * s], 0.07, RED); rod([a[0], a[1] - 0.35, a[2]], [b[0], b[1] - 0.35, b[2]], 0.13, YEL); rod([a[0] + ox * 1.5, a[1] - 0.1, a[2] + oz * 1.5], [a[0] - ox * 1.5, a[1] - 0.1, a[2] - oz * 1.5], 0.06, IRON);
    if (i % 4 === 0) { const G = low(a[0], a[2]); for (const s of [-1, 1]) rod([a[0] + ox * s * 3.2, G - 0.3, a[2] + oz * s * 3.2], [a[0] + ox * s * 0.6, a[1] - 0.3, a[2] + oz * s * 0.6], 0.11, WHITE); round(a[0], G, a[2], 0.5, a[1] - G - 0.4, { tall: true }); }
  }
  { const [u, , v] = FAIR.track(0.75), G = low(u, v - 5); for (let i = 0; i < 9; i++) bit(u - 5 + i * 1.25, G + 3.4, v - 5.4, 0.9, 1.2, 0.16, LOUD[i % 5], 0.7); for (const s of [-1, 1]) { drum(u + s * 6.2, G, v - 5.4, 0.18, 4.4, IRON); round(u + s * 6.2, G, v - 5.4, 0.3, 4.4, { tall: true }); } }

  /* A lighthouse on some rocks */
  { const { u, v, y } = FAIR.lamp, G = low(u, v); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, R = 6 + (i % 3), U = u + Math.sin(a) * R, V = v + Math.cos(a) * R, r = 1.7 + (i % 2) * 0.7; on('rock', trs(U, low(U, V) + 0.3, V, i, 0, 0, r, r * 0.8, r), [0.42, 0.4, 0.38], MAT.concrete); if (i % 3 !== 1) round(U, low(U, V), V, r * 0.8, r * 0.75); }
    for (let i = 0; i < 6; i++) on('cyl', trs(u, G + 1.5 + i * 3, v, 0, 0, 0, 2.9 - i * 0.22, 3.02, 2.9 - i * 0.22), i % 2 ? RED : WHITE, MAT.planks); round(u, G, v, 2.7, 18, { tall: true }); drum(u, G + 17.9, v, 2.6, 0.3, IRON, MAT.metal); on('cone', trs(u, y + 1.9, v, 0, 0, 0, 2.1, 1.4, 2.1), RED, MAT.metal); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; rod([u + Math.sin(a) * 1.5, y - 1.3, v + Math.cos(a) * 1.5], [u + Math.sin(a) * 1.5, y + 1.3, v + Math.cos(a) * 1.5], 0.06, IRON); } bit(u, G + 1.2, v - 2.85, 1.2, 2.2, 0.2, [0.1, 0.24, 0.4], MAT.planks); }

  /* The Grimsby Lass, who missed the harbour */
  {
    const u = -140, v = 238, G = low(u, v) - 0.3, HULL = [0.12, 0.26, 0.42]; put(u - 1, G, v, 17, 2.9, 5.6, HULL, MAT.metal); on('box', trs(u + 7.4, G + 1.75, v, Math.PI / 4, 0, 0, 4.05, 3.7, 4.05), HULL, MAT.metal); hard(u + 8.4, G, v, 2, 3.6, 2.6); bit(u - 1, G + 0.5, v, 17.1, 0.9, 5.7, RUST, MAT.metal); bit(u - 1, G + 2.7, v, 17.1, 0.16, 5.7, WHITE); bit(u - 1, G + 2.92, v, 16.4, 0.06, 5, WOOD, MAT.planks);
    for (const s of [-1, 1]) { put(u - 1, G + 2.9, v + s * 2.65, 17, 0.7, 0.2, HULL, MAT.metal); } put(u - 6.4, G + 2.9, v, 4.2, 2.6, 3.8, WHITE, MAT.metal); bit(u - 6.4, G + 5.65, v, 4.8, 0.2, 4.4, HULL); for (const k of [-1, 0, 1]) bit(u - 4.27, G + 4.7, v + k * 1.15, 0.06, 0.8, 0.9, [0.1, 0.2, 0.26], MAT.gloss);
    rod([u + 1, G + 2.9, v], [u + 1, G + 9.4, v], 0.14, IRON); rod([u + 1, G + 5, v], [u + 6.5, G + 7.8, v], 0.09, IRON); round(u + 1, G + 2.9, v, 0.25, 6.5, { tall: true }); for (let i = 0; i < 7; i++) on('torusFar', trs(u + 3.6 + (i % 3) * 0.5, G + 3 + (i % 2) * 0.12, v - 1.4 + (i % 4) * 0.3, i, Math.PI / 2, 0, 0.6), [0.1, 0.5, 0.36], MAT.knit);
    for (let i = 0; i < 6; i++) put(u - 2 + i * 0.9, G + 0.2, v - 3.7, 0.9, 0.35 + i * 0.42, 1.6, WOOD, MAT.planks);        // fish boxes, stacked up the side
    FAIR.hold = G + 2.9;
  }

  /* Along the front: huts, a chip shop, an ice cream van, lamps and lights */
  for (let i = 0; i < 13; i++) { const u = 38 + i * 6.6, v = 191.4, c = LOUD[i % 5], G = low(u, v); put(u, G - 0.2, v, 3, 2.6, 3, c, MAT.planks); for (let k = -2; k <= 2; k++) bit(u + k * 0.6, G + 1.2, v + 1.52, 0.28, 2.3, 0.05, WHITE, MAT.planks); for (const s of [-1, 1]) bit(u + s * 0.86, G + 2.95, v, 2.05, 0.12, 3.5, dim(c, 0.6), MAT.tin, 0, 0, s * -0.55); bit(u, G + 1.1, v + 1.56, 1.1, 2, 0.06, WHITE, MAT.planks); }
  { const u = -17, v = 191.6, G = low(u, v); put(u, G - 0.2, v, 8, 3.4, 4.6, WHITE, MAT.planks); bit(u, G + 1.55, v - 2.34, 5.6, 1.3, 0.08, [1, 0.86, 0.6], night); bit(u, G + 2.7, v - 2.9, 8.2, 0.12, 1.4, BLUE, MAT.knit, 0, -0.25); bit(u, G + 3.7, v - 2.2, 6.4, 0.9, 0.2, BLUE, MAT.metal); for (let i = 0; i < 9; i++) bit(u - 2.6 + i * 0.65, G + 3.7, v - 2.33, 0.36, 0.52, 0.06, WHITE, 0.8);
    on('sphere', trs(u, G + 4.9, v - 1.6, 0, 0, 0, 1.7, 0.6, 0.35), [0.55, 0.7, 0.8], MAT.gloss); on('cone', trs(u + 2, G + 4.9, v - 1.6, 0, 0, Math.PI / 2, 0.7, 1.1, 0.2), [0.55, 0.7, 0.8], MAT.gloss); }
  { const u = 16, v = 190.4, G = low(u, v), n0 = scenery.length; bit(u, G + 1.45, v, 4.6, 2, 2.1, PINK); bit(u + 2.6, G + 1.05, v, 1.2, 1.2, 2, WHITE); bit(u - 0.4, G + 1.9, v - 1.07, 2.2, 0.9, 0.06, [1, 0.95, 0.8], 0.6); for (const a of [-1.4, 2]) for (const s of [-1, 1]) on('cyl', trs(u + a, G + 0.42, v + s, 0, Math.PI / 2, 0, 0.42, 0.24, 0.42), [0.06, 0.06, 0.06], MAT.grip); on('cone', trs(u - 0.4, G + 3.3, v, 0, Math.PI, 0, 0.6, 1.5, 0.6), [0.86, 0.6, 0.3], MAT.knit); on('sphere', trs(u - 0.4, G + 4.2, v, 0, 0, 0, 0.72), [1, 0.96, 0.88]); prop('car', n0, hard(u + 0.4, G, v, 5.4, 2.5, 2.2)); }
  for (let u = -168; u <= 168; u += 14) if (Math.abs(u) > 8) loose('post', u, 187, 0.12, 5, y => { rod([u, y, 187], [u, y + 5, 187], 0.08, TEAL); on('sphere', trs(u, y + 5.15, 187, 0, 0, 0, 0.3), BULB, night); if (u < 160) for (let i = 1; i < 12; i++) on('sphereFar', trs(u + i * 14 / 12, y + 4.9 - 1.3 * Math.sin(i / 12 * Math.PI), 187, 0, 0, 0, 0.09), LOUD[i % 5], night); });
  for (let i = 0; i < 15; i++) { const u = -170 + i * 24, v = 171; if (Math.abs(u) < 9) continue; const [x, z] = at(u, v); if (!W.clear(x, z, 1) || blocked(x, terrain(x, z) + 0.3, z)) continue; const n0 = scenery.length, o = tall.palms(x, z, q(0.7, 0.95)); prop('tree', n0, solid({ x, z, r: o.r, h: terrain(x, z) + o.h, tall: true })); }

  /* The beach */
  for (const u of [-112, -76, -40, 30, 66, 104, 150]) for (let v = 247; v < 277; v += 2.5) { const y = low(u, v); rod([u, y - 0.4, v], [u, y + 1.1 + (v % 3) * 0.1, v], 0.14, dim(WOOD, 0.7), MAT.bark); if (v < 274) { bit(u, y + 0.45, v + 1.25, 0.14, 0.9, 2.5, dim(WOOD, 0.8), MAT.planks); hard(u, y - 0.3, v + 1.25, 0.24, 1.2, 2.5); } }
  for (let i = 0; i < 64; i++) {
    const u = q(-165, 165), v = q(197, 250), c = q.pick(LOUD), a = q(0, TAU), kind = i % 4; if (Math.abs(u) < 7) continue;
    loose('light', u, v, 0.9, 1, y => {
      if (kind === 0) for (const s of [0, 1]) { const m = mul(trs(u, y, v, a), trs(s * 1.2, 0, 0)); on('soft', mul(m, trs(0, 0.42, 0.1, 0, 0.18, 0, 0.6, 0.05, 0.8)), c, MAT.knit); on('soft', mul(m, trs(0, 0.85, -0.5, 0, -0.9, 0, 0.6, 0.05, 0.9)), WHITE, MAT.knit); for (const k of [-1, 1]) on('cyl', mul(m, trs(k * 0.32, 0.42, -0.1, 0, 0.8, 0, 0.025, 1.2, 0.025)), WOOD, MAT.wood); }
      else if (kind === 1) { rod([u, y - 0.2, v], [u + 0.15, y + 2.1, v], 0.04, WHITE); on('cone', trs(u + 0.15, y + 2.1, v, a, 0.08, 0, 1.6, 0.55, 1.6), c, MAT.knit); bit(u + 0.9, y + 0.03, v, 0.8, 0.05, 1.8, WHITE, MAT.knit, a); }
      else if (kind === 2) for (let k = 0; k < 5; k++) { const m = mul(trs(u, y, v, a), trs((k - 2) * 0.9, 0.55, Math.abs(k - 2) * -0.3, (k - 2) * 0.3)); on('soft', mul(m, trs(0, 0, 0, 0, 0, 0, 0.9, 1, 0.04)), k % 2 ? c : WHITE, MAT.knit); }
      else { const S = [0.86, 0.74, 0.5]; for (const [X, Z] of [[0, 0], [0.7, 0], [0, 0.7], [0.7, 0.7]]) { on('cyl', trs(u + X, y + 0.25, v + Z, 0, 0, 0, 0.2, 0.55, 0.2), S, -18); on('cone', trs(u + X, y + 0.65, v + Z, 0, 0, 0, 0.24, 0.3, 0.24), S, -18); } bit(u + 0.35, y + 0.15, v + 0.35, 0.8, 0.35, 0.8, S, -18); rod([u + 0.35, y + 0.3, v + 0.35], [u + 0.35, y + 1, v + 0.35], 0.02, WOOD); bit(u + 0.5, y + 0.9, v + 0.35, 0.3, 0.2, 0.02, c, MAT.knit); }
    });
  }
  for (const [u, v, a] of [[-90, 250, 0.4], [44, 252, -0.5], [122, 249, 1]]) loose('bulky', u, v, 1.7, 1, y => { const m = trs(u, y + 0.35, v, a, 0, 0.12), c = q.pick(LOUD); for (const s of [-1, 1]) on('soft', mul(m, trs(s * 0.72, 0.1, 0, 0, 0, s * -0.3, 0.1, 0.75, 3.4)), c, MAT.planks); on('soft', mul(m, trs(0, -0.2, 0, 0, 0, 0, 1.3, 0.1, 3.4)), WOOD, MAT.planks); for (const Z of [-0.8, 0.5]) on('soft', mul(m, trs(0, 0.25, Z, 0, 0, 0, 1.4, 0.07, 0.35)), WOOD, MAT.planks); on('soft', mul(m, trs(0, 0.1, -1.7, 0, 0, 0, 1.3, 0.75, 0.1)), c, MAT.planks); });
  // The chests that aren't on the ground stand on whatever's been built there
  for (const o of W.loot) if (o.pad && o.pad.y === 12.36) o.pad.y = FAIR.top; else if (o.pad && o.pad.y === 2.9) o.pad.y = FAIR.hold;
}
// The parts that move
function drawFair(L, G, inView) {
  if (!W.mix) return; const base = trs(0, 0, 0, W.mix.turn * Math.PI / 2), put = (mesh, m, c, e = 0, B = L) => B[mesh].add(mul(base, m), ...c, e), RED = [0.82, 0.12, 0.1], WHITE = [0.94, 0.94, 0.9], LOUD = [RED, [0.98, 0.76, 0.14], [0.12, 0.36, 0.66], [0.12, 0.6, 0.6], [0.95, 0.42, 0.6]], glow = W.stars > 0 ? 0.95 : 0.4;
  const near = (u, y, v, r) => { const [x, z] = quarter(W.mix.turn, u, v); return hypot(x - me.x, z - me.z) < 330 && inView(x, y, z, r); }, rod = (a, b, r, c, e) => put('cyl', between(a, b, r), c, e);
  { const { u, v, y, r, cars: n } = FAIR.wheel; if (near(u, y, v, r + 3)) for (let i = 0; i < n; i++) {
    const a = i / n * TAU + clock * 0.12, b = a + TAU / n, P = (t, R, s) => [u + Math.cos(t) * R, y + Math.sin(t) * R, v + s];
    for (const s of [-1.3, 1.3]) { rod(P(a, 0.4, s), P(a, r, s), 0.07, WHITE); rod(P(a, r, s), P(b, r, s), 0.13, i % 2 ? RED : WHITE); put('sphereFar', trs(...P(a, r, s * 1.1), 0, 0, 0, 0.22), [1, 0.86, 0.55], glow); }
    const [X, Y] = P(a, r, 0), c = LOUD[i % 5]; rod([X, Y, v - 1.3], [X, Y, v + 1.3], 0.06, WHITE); put('soft', trs(X, Y - 1.9, v, 0, 0, 0, 1.7, 0.9, 1.9), c, MAT.metal); put('soft', trs(X, Y - 0.35, v, 0, 0, 0, 1.9, 0.14, 2.1), c, MAT.metal); for (const s of [-1, 1]) rod([X + s * 0.75, Y - 1.6, v], [X + s * 0.75, Y - 0.4, v], 0.05, WHITE);
  } }
  { const { u, v } = FAIR.merry, G0 = 0.2; if (near(u, 2, v, 7)) for (let i = 0; i < 10; i++) {
    const a = i / 10 * TAU + clock * 0.45, R = i % 2 ? 4.4 : 2.9, X = u + Math.sin(a) * R, V = v + Math.cos(a) * R, y = G0 + 1.35 + Math.sin(clock * 1.6 + i * 1.9) * 0.28, m = trs(X, y, V, a + Math.PI / 2), c = [WHITE, [0.25, 0.18, 0.14], [0.75, 0.55, 0.35]][i % 3];
    put('cyl', trs(X, G0 + 2, V, 0, 0, 0, 0.045, 3.9, 0.045), [0.95, 0.78, 0.3], MAT.metal); put('sphereMid', mul(m, trs(0, 0, 0, 0, 0, 0, 0.27, 0.3, 0.62)), c); put('soft', mul(m, trs(0, 0.42, 0.62, 0, -0.5, 0, 0.18, 0.6, 0.26)), c); put('soft', mul(m, trs(0, 0.72, 0.82, 0, 0.5, 0, 0.17, 0.2, 0.44)), c); put('soft', mul(m, trs(0, 0.3, -0.02, 0, 0, 0, 0.36, 0.1, 0.46)), LOUD[i % 5]); for (const s of [-1, 1]) for (const k of [-1, 1]) put('soft', mul(m, trs(s * 0.14, -0.45, k * 0.4, 0, k * 0.5, 0, 0.09, 0.6, 0.1)), c);
  } }
  if (near(78, 6, 222, 50)) { const s = clock * 0.055 + 0.012 * Math.sin(clock * 0.055 * TAU * 2 + 2); for (let i = 0; i < 5; i++) { const t = s - i * 0.0135, a = FAIR.track(t), b = FAIR.track(t + 0.004), m = trs(...a, Math.atan2(b[0] - a[0], b[2] - a[2]), -Math.atan2(b[1] - a[1], hypot(b[0] - a[0], b[2] - a[2]))); put('soft', mul(m, trs(0, 0.42, 0, 0, 0, 0, 1.3, 0.55, 2.1)), LOUD[i], MAT.metal); put('soft', mul(m, trs(0, 0.95, -0.7, 0, -0.15, 0, 1.2, 0.8, 0.16)), [0.1, 0.1, 0.12], MAT.knit); if (!i) put('sphereMid', mul(m, trs(0, 0.45, 1.1, 0, 0, 0, 0.62, 0.3, 0.6)), LOUD[0], MAT.metal); } }
  { const { u, v, y } = FAIR.lamp; if (near(u, y, v, 6)) { put('sphereMid', trs(u, y, v, 0, 0, 0, 0.7), [1, 0.93, 0.7], 1); for (const k of [0, Math.PI]) put('box', mul(trs(u, y, v, clock * 0.8 + k), trs(0, 0, 0.9, 0, 0, 0, 0.7, 0.6, 0.12)), [1, 0.96, 0.8], 1); } }
}
