/* Four Corners: one map with a city in the middle, and round it a forest, a desert with a town in it, and the seaside.
   This is where each of them is, how the land lies, and its roads. seafront.js builds the seaside; the rest borrow from the other maps */
'use strict';

const CORNERS = { arena: 330, city: 148, front: 186, sea: 260, edge: 0.87 };       // metres: the map's radius, from the middle to the city's edge, and to where the beach and the sea start. edge: half the angle the seaside takes up
function planCorners(w, q) {
  const turn = q.int(0, 3), [dx, dz] = quarter(turn, 0, 1), M = w.mix = { turn, dx, dz, way: Math.atan2(dz, dx), flip: q.pick([-1, 1]), seed: q(0, TAU), lands: {} };
  for (const [land, biome] of Object.entries({ city: 'city', forest: 'forest', desert: 'desert', coast: 'tropics' })) {
    const B = BIOMES[biome], tint = land === 'city' ? w.tint : [1, 1, 1];
    M.lands[land] = { biome, B, tint, ground: B.ground.map((v, i) => v * tint[i]), alt: B.alt, block: q.pick(B.blocks), leaf: hsl(q(B.leaf[0], B.leaf[1]), B.leaf[2], B.leaf[3]), flora: land === 'coast' ? 'ferns' : q.pick(B.flora), city: null };
  }
  M.lands.coast.ground = [0.93, 0.83, 0.6]; M.lands.city.city = w.city; Object.assign(w, { leaf: M.lands.city.leaf, ground: M.lands.city.ground, flora: M.lands.city.flora, block: M.lands.city.block });
  w.wet = -1.7; w.townMid = cornerSpot(w, -Math.PI / 2, 200); w.towns = [{ ...w.townMid, r: 47 }]; w.ranges = [{ ...cornerSpot(w, 1.95, 288), r: 52 }]; w.peaks = [{ ...cornerSpot(w, 1.95, 292), h: 21, r: 62, up: true, peak: true, n: 5, p: 0, crater: 11 }]; { const p = w.peaks[0]; p.p = Math.atan2(-p.z, -p.x); q(0, TAU); };
}
// A place by its angle from the way to the sea (the forest's side is positive) and its distance out
const cornerSpot = (w, a, d) => { const o = w.mix.way + a * w.mix.flip; return { x: Math.cos(o) * d, z: Math.sin(o) * d }; };
const seaward = (x, z, M = W.mix) => x * M.dx + z * M.dz;
function bearing(M, x, z) { const a = (Math.atan2(z, x) - M.way) * M.flip; return Math.atan2(Math.sin(a), Math.cos(a)) + 0.07 * Math.sin(hypot(x, z) * 0.045 + M.seed); }
function landAt(x, z, w = W) {
  if (Math.max(Math.abs(x), Math.abs(z)) < CORNERS.city) return 'city'; const a = bearing(w.mix, x, z);
  return Math.abs(a) < CORNERS.edge ? 'coast' : a > 0 && a < Math.PI ? 'forest' : 'desert';
}
const inTown = (x, z, w = W) => !!w.city && (!w.mix || Math.max(Math.abs(x), Math.abs(z)) < CORNERS.city);       // on the street grid?
const ease01 = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
// How much of a spot belongs to each of the three round the outside, so one runs into the next
function landShares(x, z) {
  const a = bearing(W.mix, x, z), r = hypot(x, z), coast = ease01((CORNERS.edge - Math.abs(a)) * r / 24 + 0.5), woods = ease01((Math.PI - Math.abs(a)) * r / 24 * Math.sign(a) + 0.5);
  const forest = Math.abs(a) < 1.6 ? +(a > 0) : woods; return { coast, forest: (1 - coast) * forest, desert: (1 - coast) * (1 - forest) };
}
function cornerGround(x, z) {                            // the height, before any hills and roads
  const out = ease01((Math.max(Math.abs(x), Math.abs(z)) - CORNERS.city - 3) / 40), small = Math.sin(x * 0.23 + z * 0.17) * 0.04; if (!out) return small;
  const S = landShares(x, z), [, f1, f2, p1, p2] = W.wave, v = seaward(x, z);
  const dune = 0.5 + 0.5 * Math.sin(x * 0.052 + Math.sin(z * 0.03 + p1) * 1.6 + p2), beach = Math.sin(x * 0.3) * Math.sin(z * 0.27) * 0.1 - 2.7 * ease01((v - 226) / 58);
  return small + out * (S.forest * (Math.sin(x * f1 + p1) * Math.cos(z * f2 + p2) * 0.9 + 0.3) + S.desert * dune * dune * 1.7) + S.coast * beach;
}
const rimShare = (x, z) => 1 - ease01((seaward(x, z) - 190) / 60);           // no hills out at sea
function landColor(x, z) {
  const S = landShares(x, z), L = W.mix.lands, v = seaward(x, z), sand = v < CORNERS.front - 1 ? [0.6, 0.59, 0.56] : L.coast.ground.map(k => k * (1 - 0.3 * ease01((v - 246) / 12)));       // paving, then sand, wet by the water
  return [0, 1, 2].map(i => S.coast * sand[i] + S.forest * L.forest.ground[i] + S.desert * L.desert.ground[i]);
}
// A road right round, out along the front by the sea, and four more joining it to the ends of the city's main streets
function cornerRoads(w, q) {
  const M = w.mix, p = q(0, TAU), O = CORNERS.front - 9, even = (P, loop) => {
    const src = loop ? [...P, P[0]] : P, out = [src[0]]; let need = 2;
    for (let i = 1; i < src.length; i++) { let a = src[i - 1]; const b = src[i]; let l = hypot(b[0] - a[0], b[1] - a[1]); while (l >= need) { a = [lerp(a[0], b[0], need / l), lerp(a[1], b[1], need / l)]; out.push(a); l = hypot(b[0] - a[0], b[1] - a[1]); need = 2; } need -= l; }
    if (loop && hypot(out[out.length - 1][0] - out[0][0], out[out.length - 1][1] - out[0][1]) < 1) out.pop(); return out;
  };
  let P = Array.from({ length: 700 }, (_, i) => { const a = i / 700 * TAU, off = Math.atan2(Math.sin(a - M.way), Math.cos(a - M.way)), far = 250 + 13 * Math.sin(a * 4 + p) + 7 * Math.sin(a * 7 + p * 2), d = Math.abs(off) < 1.2 ? Math.min(far, O / Math.cos(off)) : far; return [Math.cos(a) * d, Math.sin(a) * d]; });
  P = even(P, true); for (let k = 0; k < 160; k++) { const n = P.length; P = P.map((o, i) => { const a = P[(i + n - 2) % n], b = P[(i + 2) % n]; return [o[0] + ((a[0] + b[0]) / 2 - o[0]) * 0.5, o[1] + ((a[1] + b[1]) / 2 - o[1]) * 0.5]; }); }
  P = even(P, true); const lines = [{ loop: true, P }];
  for (let i = 0; i < 4; i++) {
    const [ux, uz] = quarter(i, 0, 1), from = CORNERS.city - 3, end = P.reduce((b, o) => o[0] * ux + o[1] * uz > 0 && Math.abs(o[0] * uz - o[1] * ux) < Math.abs(b[0] * uz - b[1] * ux) + (b[0] * ux + b[1] * uz > 0 ? 0 : 1e9) ? o : b, [0, 0]), l = end[0] * ux + end[1] * uz, S = [], sway = i === M.turn ? 0 : q.pick([-1, 1]) * q(4, 7);
    for (let d = from; d < l; d += 2) { const t = (d - from) / (l - from), o = Math.sin(t * TAU) * sway * Math.sin(t * Math.PI); S.push([ux * d - uz * o, uz * d + ux * o]); } S.push([...end]); lines.push({ P: S });
  }
  return lines;
}
/* Who's in charge of a stretch of land while it's being built: the map takes on that place's kind, colours and share of what's there */
function* eachLand() {
  if (!W.mix) { yield () => true; return; }
  const was = { ...W }, doors = dens;
  for (const land in W.mix.lands) {
    const mine = o => landAt(o.x, o.z, was) === land, here = (x, z) => landAt(x, z, was) === land;
    Object.assign(W, W.mix.lands[land], { land, pads: was.pads.filter(mine), sites: was.sites.filter(mine), zones: was.zones.filter(mine), ramps: was.ramps.filter(mine), clear: (x, z, r) => here(x, z) && was.clear(x, z, r), fits: (x, z, a, b) => here(x, z) && was.fits(x, z, a, b) });
    dens = doors.filter(o => landAt(o.hx, o.hz, was) === land); yield here;
  }
  for (const k of ['biome', 'B', 'leaf', 'ground', 'alt', 'tint', 'block', 'flora', 'city', 'pads', 'sites', 'zones', 'ramps', 'clear', 'fits']) W[k] = was[k]; W.land = undefined; dens = doors;
}
// On this map the locals keep to their own patch: whoever was due to turn up is swapped for somebody who lives there
function localTo(type, home, herd) {
  const T = TYPES[type]; if (!W.mix || T.boss || !W.species.includes(T) || homely(T, home.x, home.z)) return type;
  const swap = herd.swap ||= {}; if (swap[type]) return swap[type];
  const list = W.species.filter(o => homely(o, home.x, home.z) && o.from <= Math.max(1, wave.n) && !(o.few && foes.reduce((n, f) => n + (f.type === o.id), 0) >= o.few)), all = list.reduce((n, o) => n + o.share, 0); let at = Math.random() * all;
  return swap[type] = (list.find(o => (at -= o.share) <= 0) || T).id;
}
