/* Landmarks: lakes, woods, an oasis, bunkers, stations, ruins and so on. Which ones a map gets, where they stand, and how they're built */
'use strict';

// r: metres round the middle kept clear of everything else. a and b: half the size of the levelled ground, before turning.
// Lakes have neither, and get their size from the map.
const SITES = {
  plot: {}, lake: {}, oasis: {}, grove: { r: 24, a: 0, b: 0 }, bunker: { r: 15, a: 8.5, b: 13 }, station: { r: 25, a: 24, b: 8.5 }, petrol: { r: 14, a: 11, b: 9 }, temple: { r: 16, a: 11.5, b: 14 },
  wreck: { r: 24, a: 19, b: 13 }, tower: { r: 9.5, a: 5, b: 8 }, castle: { r: 26, a: 20, b: 20 }, crane: { r: 13, a: 12, b: 12 }, carpark: { r: 13, a: 12, b: 12 }, court: { r: 13, a: 12, b: 12 }
};
// Out in the country: the first is on every map of its kind and the rest are dealt out in any order. The city's all go on its blocks
const SIGHTS = {
  arctic: ['lake', 'bunker', 'grove', 'wreck', 'tower'], desert: ['oasis', 'bunker', 'temple', 'wreck'], forest: ['grove', 'lake', 'bunker', 'castle', 'tower'],
  tropics: ['lake', 'temple', 'bunker', 'grove', 'wreck', 'tower'], city: ['carpark', 'station', 'crane', 'petrol', 'court']
};
// In the towns: the main one gets the first two, and any others share out the rest
const CIVIC = { arctic: ['carpark', 'station', 'petrol'], desert: ['carpark', 'petrol', 'station'], forest: ['carpark', 'station', 'petrol'], tropics: ['carpark', 'petrol'] };
// What belongs beside what: lookouts, ruins and lakes by the woods, bunkers and wrecks up by the mountains
const BESIDE = { tower: 'range', castle: 'grove', bunker: 'range', wreck: 'range', temple: 'grove', grove: 'lake', lake: 'range' };
const DUG = 1.3, HALL = { x: 5, z: 6.5, way: 1.5, ramp: 4.2 };           // bunkers: how deep the floor is, half the size of the room, half the width of the way in, and its length

/* Towns come after the big things in wonders.js: everything else is put in one or kept out of them. The main town is a short walk
   from the start. */
function planTowns(w, q) {
  const A = w.arena, n = A < 210 ? 1 : A < 340 ? 2 : 3, each = Math.max(4, Math.round(A * A / 7000)) / n;
  for (let i = 0; i < n; i++) {
    const r = clamp(Math.sqrt((each + (i ? 1.5 : 4)) * 2000 / Math.PI), 50, 96) * (i ? 0.92 : 1);
    for (let t = 0; t < 400; t++) {
      const o = q(0, TAU), d = i ? Math.sqrt(q(0, 1)) * A : r + q(4, 22), x = (i ? 0 : w.start.x) + Math.cos(o) * d, z = (i ? 0 : w.start.z) + Math.sin(o) * d;
      if (hypot(x, z) > A - r * (t < 200 ? 0.95 : 0.7) || (!i && Math.abs(x) < r * 0.75 && z < w.start.z) || w.towns.some(p => hypot(p.x - x, p.z - z) < p.r + r + (t < 200 ? 60 : 25)) || grandGap(w, x, z) < r * (t < 200 ? 0.95 : 0.6) || (i && hypot(x - w.start.x, z - w.start.z) < r + 40)) continue;
      w.towns.push({ x, z, r }); break;
    }
  }
}
function planSites(w, q, inner) {
  if (w.mix) return cornerSites(w, q, inner);
  const A = w.arena, list = SIGHTS[w.biome].filter(k => k !== 'lake' || !w.sites.some(s => s.R)), bag = [list[0], ...shuffled(list.slice(1), q)], out = [], todo = [], n = clamp(Math.round(A * A / 13000) + 2, 3, 17);
  if (!w.city) { const c = CIVIC[w.biome]; w.towns.forEach((t, i) => { for (const kind of i ? [c[1 + i % (c.length - 1)]] : A < 170 ? c.slice(0, 1) : c.slice(0, 2)) todo.push([kind, t]); }); }
  for (let i = 0, m = w.city ? n : Math.max(3, Math.round(n * 0.95)); i < m; i++) todo.push([bag[i % bag.length], null, i >= bag.length || !i]);
  for (const [kind, town, apart] of todo) {
    const K = SITES[kind], s = { kind, turn: q.int(0, 3), y: null, a: K.a || 0, b: K.b || 0, r: K.r, ease: 6, seed: q(0, TAU) };
    if (kind === 'lake' || kind === 'oasis') {           // the shore wanders, so R is only its average
      s.R = kind === 'oasis' ? q(11, 14) : clamp(A * q(0.1, 0.13), 20, 40); s.flat = s.R * 1.16 + 2; s.r = s.flat + (kind === 'oasis' ? 5 : 3); s.ease = 9; s.frozen = w.biome === 'arctic'; s.deep = kind === 'oasis' ? 0.7 : 1;
    }
    if (w.city) { s.a = s.b = 12; s.r = 13; }
    s.ex = s.turn % 2 ? s.b : s.a; s.ez = s.turn % 2 ? s.a : s.b;
    // Of the first few places it would fit: the one nearest whatever it belongs beside, or for a second helping, the one furthest from everything else
    const mates = w.city || town || apart ? [] : BESIDE[kind] === 'range' ? w.ranges : out.filter(p => p.kind === BESIDE[kind]), want = mates.length ? 9 : apart && !w.city ? 14 : 1; let best = null, low = 1e9, found = 0;
    for (let t = 0; t < 500 && found < want; t++) {
      const d = Math.sqrt(q(0, 1)) * (town ? town.r * (t < 300 ? 0.9 : 1.15) : A), o = q(0, TAU), room = t < 300 ? 14 : 5; let x = (town ? town.x : 0) + Math.cos(o) * d, z = (town ? town.z : 0) + Math.sin(o) * d; if (w.city) { x = inner(x); z = inner(z); }
      if (hypot(x, z) > A - s.r - 16 || hypot(x - w.start.x, z - w.start.z) < s.r + 28 || hypot(x - w.parked.x, z - w.parked.z) < s.r + 26 || (Math.abs(x) < s.r + 10 && z < w.start.z && z > w.sign - s.r - 12)) continue;
      if (out.some(p => hypot(p.x - x, p.z - z) < p.r + s.r + (w.city ? 21 : p.kind === kind && t < 300 ? 60 : 22))) continue;
      if (!town && w.towns.some(p => hypot(p.x - x, p.z - z) < p.r + s.r + room)) continue;
      if (grandGap(w, x, z) < s.r + (w.city ? 6 : 15) || (w.peaks || NONE).some(p => hypot(p.x - x, p.z - z) < p.r * 0.8 + s.r)) continue;
      const near = l => l.reduce((m, p) => Math.min(m, hypot(p.x - x, p.z - z) - p.r), 1e8), far = mates.length ? near(mates) : apart ? -near([...out, ...w.towns]) : 0; found++; if (!best || far < low) { best = { x, z }; low = far; }
    }
    if (best) out.push(Object.assign(s, best));
  }
  return out;
}
// The same for the map with everything on it: so many of each, in their own part of it
const CORNER_SITES = { city: ['carpark', 'station', 'crane', 'petrol', 'court'], forest: ['greatlake', 'grove', 'castle', 'tower', 'bunker'], desert: ['mesas', 'oasis', 'temple', 'wreck', 'petrol', 'bunker'] };
function cornerSites(w, q, inner) {
  const A = w.arena, out = [];
  for (const [land, kinds] of Object.entries(CORNER_SITES)) for (const kind of kinds) for (let t = 0; t < 900; t++) {
    const K = SITES[kind] || { r: 44, a: 30, b: 32 }, s = { kind, turn: q.int(0, 3), y: null, a: K.a || 0, b: K.b || 0, r: K.r, ease: 6, seed: q(0, TAU) }, o = q(0, TAU), d = Math.sqrt(q(0, 1)) * A; let x = Math.cos(o) * d, z = Math.sin(o) * d; if (landAt(x, z, w) !== land) continue;
    if (kind === 'lake' || kind === 'oasis') { s.R = kind === 'oasis' ? 13 : 24; s.flat = s.R * 1.16 + 2; s.r = s.flat + (kind === 'oasis' ? 5 : 3); s.ease = 9; s.deep = kind === 'oasis' ? 0.7 : 1; }
    if (kind === 'greatlake') Object.assign(s, { R: 32, flat: 39.1, r: 43, a: 0, b: 0, ease: 10, deep: 1.25, isle: { x: 0, z: -9.6, r: 8.6 } }); if (GRAND[kind]) { s.grand = true; s.k = 0.62; }
    if (land === 'city') { x = inner(x); z = inner(z); if (landAt(x, z, w) !== 'city') continue; s.a = s.b = 12; s.r = 13; } else if (Math.max(Math.abs(x), Math.abs(z)) < CORNERS.city + s.r + 8 || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => landAt(x + a * (s.r + 8), z + b * (s.r + 8), w) !== land)) continue;
    if (hypot(x, z) > A - s.r - 14 || hypot(x - w.start.x, z - w.start.z) < s.r + 28 || hypot(x - w.parked.x, z - w.parked.z) < s.r + 26 || Math.abs(x) < s.r + 10 && z < w.start.z && z > w.sign - s.r - 12) continue;
    if (land !== 'city' && (w.roads.gap(x, z) < s.r + ROAD + 2 || w.towns.some(p => hypot(p.x - x, p.z - z) < p.r + s.r + 5) || w.ranges.some(p => hypot(p.x - x, p.z - z) < p.r * 0.6 + s.r)) || out.some(p => hypot(p.x - x, p.z - z) < p.r + s.r + (t < 500 ? 16 : 6))) continue;
    s.ex = s.turn % 2 ? s.b : s.a; s.ez = s.turn % 2 ? s.a : s.b; out.push(Object.assign(s, { x, z })); break;
  }
  return out;
}
function shuffled(list, q) { const bag = [...list], out = []; while (bag.length) out.push(q.take(bag)); return out; }
// Something worth the trip at each: [across, along, golden]. Turned to match, and `up` puts it on a deck instead of the ground
function siteLoot(s, q) {
  const at = { lake: s.frozen ? [[0, 0, true], [s.R * 0.55, 2]] : [[0, s.R * 1.16 + 2.4, true]], oasis: [[0, s.R * 1.16 + 3, true], [-(s.R * 1.16 + 3), 0]], grove: [[4.2, 0, true], [-9, 6]], bunker: [[3.6, 0, true], [-3.6, 3]], station: [[-s.a * 0.72, 5.4, true], [s.a * 0.6, 5.4]], petrol: [[-9, 6]], temple: [[0, 0, true, 'up']],
    airport: [[s.a * -0.42 + Math.min(19, s.a * 0.24) + 20.3, s.b - 9, true, 'up'], [s.a * 0.34 - 5, s.b - 14, true], [s.a * -0.42 - 4, s.b - 6], [s.a * 0.05, s.b - 14]], greatlake: s.frozen ? [[-s.R * 0.12 - 1, -s.R * 0.1 + 1.8, true, 'up'], [s.R * 0.5, s.R * 0.45], [-s.R * 0.4, s.R * 0.6]] : [[s.R * 0.13, -s.R * 0.22, true], [0, s.R * 1.16 + 2.4], [-(s.R * 1.16 + 2.4), 0]], glacier: [[1, s.b * 0.14, true], [s.a * 0.1, crevasse(s, 0, s.a * 0.1), true], [-s.a * 0.35, crevasse(s, 1, -s.a * 0.35)]],
    mesas: [[-0.66 * (s.a - 6), -0.62 * (s.b - 6), true, 'up'], [0, 0, true], [s.a * 0.45, s.b * 0.05]], oilfield: [[-s.a * 0.34 - 3.4, s.b * 0.72 + 1.6, true], [s.a * 0.24, s.b * 0.8], [s.a * 0.72, -s.b * 0.35]], dishes: [[s.a * 0.2 - 7, s.b * 0.52, true], [-s.a * 0.32, -s.b * 0.1], [s.a * 0.72, s.b * 0.72]], stadium: [[0, 0, true], [-s.a + 7, s.b - 9], [s.a - 7, -s.b + 9]], bigpark: [[s.a * 0.62, -s.b * 0.6, true, 'up'], [-17, 0], [0, 17]],
    wreck: [[2.2, 7.2, true], [-10, -7.2]], tower: [[0, -1.6, true, 'up']], castle: [[0, 6, true], [9, -9]], crane: [[-3, -2, true, 'up'], [7, 9]], court: [[0, 0]], carpark: [[-8.5, 8.5, true, 'up'], [-3, 0]] }[s.kind];
  if (at[0][3]) { const [x, z] = s.grand ? quarter(s.turn, at[0][0], at[0][1]) : [0, 0]; s.deck = { x: s.x + x, z: s.z + z, ex: s.grand ? 3 : 9, ez: s.grand ? 3 : 9, y: 0 }; }
  return at.map(([a, b, golden, up]) => { const [x, z] = quarter(s.turn, a, b); return { x: s.x + x, z: s.z + z, golden, ...(up ? { pad: s.deck, level: 0 } : {}) }; });
}

/* The lie of the land. Lakes are bowls, bunkers are pits, and everything else stands on the level. */
const siteFrame = (s, x, z) => quarter((4 - s.turn) % 4, x - s.x, z - s.z);
const shoreOf = (s, x, z) => { const a = Math.atan2(z - s.z, x - s.x); return s.R * (1 + 0.1 * Math.sin(a * 3 + s.seed) + 0.05 * Math.sin(a * 5 + s.seed * 2)); };
const levelOf = s => s.y - 0.28;                         // the water, or the top of the ice
// How far down the pit goes at a spot, 0 to 1. `more` widens it: the drawn ground is cut back further than the real edge, out of sight under the concrete
function pitAt(s, u, v, more = 0) {
  const x = Math.abs(u), z = Math.abs(v); if (x < HALL.x + more && z < HALL.z + 0.5 + more) return 1;
  return x < HALL.way + more && z < HALL.z + HALL.ramp + 0.5 ? clamp((HALL.z + HALL.ramp + 0.5 - z) / HALL.ramp, 0, 1) : 0;
}
let fineLand = true;                                     // the coarse ground, for far away, leaves the pits out
function siteGround(s, x, z, y) {                        // the height there, or null if it's none of this site's business
  if (s.R) {
    const d = hypot(x - s.x, z - s.z), t = (d - s.flat) / s.ease; if (t >= 1) return null;
    const R0 = shoreOf(s, x, z), k = d / R0, h = k < 1 ? levelOf(s) - s.deep * (1 - k * k) : Math.min(s.y, levelOf(s) + (d - R0) * 0.14); let h1 = h; if (s.isle) { const [u, v] = siteFrame(s, x, z), e = hypot(u - s.isle.x, v - s.isle.z) / s.isle.r; if (e < 1.5) h1 = Math.max(h, levelOf(s) + 1.5 * (1 - e * e)); }
    return t <= 0 ? h1 : lerp(s.y, y, t * t * (3 - 2 * t));
  }
  if (!s.a) return null;                                 // woods grow on whatever's there
  const d = hypot(Math.max(0, Math.abs(x - s.x) - s.ex), Math.max(0, Math.abs(z - s.z) - s.ez)) / s.ease; if (d >= 1) return null;
  if (d > 0) return lerp(s.y, y, d * d * (3 - 2 * d));
  if (s.kind === 'glacier') return s.y + iceAtop(s, ...siteFrame(s, x, z));
  return s.kind === 'bunker' && fineLand ? s.y - DUG * pitAt(s, ...siteFrame(s, x, z), 1.3) : s.y;
}
const sitesBy = (x, z) => { const here = W.cells.get(Math.floor(x / 32) * 4096 + Math.floor(z / 32)); return here ? here.sites : NONE; };
// Underfoot, where that isn't the drawn ground: on the ice, and the true edge of a pit
function siteFloor(x, z) {
  for (const s of sitesBy(x, z)) {
    if (s.y === null) continue;
    if (s.frozen && hypot(x - s.x, z - s.z) < s.flat) return Math.max(ground(x, z), levelOf(s));
    if (s.kind === 'bunker' && Math.abs(x - s.x) < s.ex && Math.abs(z - s.z) < s.ez) return s.y - DUG * pitAt(s, ...siteFrame(s, x, z));
  }
  return null;
}
const lakeAt = (x, z) => sitesBy(x, z).find(s => s.R && hypot(x - s.x, z - s.z) < shoreOf(s, x, z));
const iceAt = (x, z) => !!lakeAt(x, z)?.frozen;
const wetAt = (x, z) => { const s = lakeAt(x, z); return s && !s.frozen ? levelOf(s) - ground(x, z) : 0; };         // metres of water
const bareAt = (x, z) => { const m = W.mp && LAYOUT[W.mp.id]?.inside; const G = W.mp?.grow || 1; return m && Math.abs(x) < m[0] * G && Math.abs(z) < m[1] * G || ashen(x, z) || sitesBy(x, z).some(s => s.R ? hypot(x - s.x, z - s.z) < shoreOf(s, x, z) + 0.4 : s.a && Math.abs(x - s.x) < s.ex && Math.abs(z - s.z) < s.ez); };       // nothing grows here
const pumpsAt = (x, z) => sitesBy(x, z).some(s => { if (s.kind !== 'petrol') return false; const [u, v] = siteFrame(s, x, z); return Math.abs(u) < 6.5 && Math.abs(v + 3.2) < 4.5; });
function seatSites() {
  for (const s of W.sites) s.y = null;
  for (const s of W.sites) {
    const h = [terrain(s.x, s.z)], reach = s.R ? s.flat + 4 : Math.max(4, s.grand ? Math.min(s.a, s.b) : s.a); for (let i = 0; i < 12; i++) h.push(terrain(s.x + Math.cos(i / 12 * TAU) * reach, s.z + Math.sin(i / 12 * TAU) * reach));
    s.y = Math.max(s.R ? Math.min(...h.slice(1)) : h.reduce((a, b) => a + b) / h.length, W.wet + 0.6);
  }
}
// Finding the way into and out of bunkers: a direction to walk in, or null for straight there
const denAt = (x, z) => sitesBy(x, z).find(s => { if (s.kind !== 'bunker') return false; const [u, v] = siteFrame(s, x, z); return pitAt(s, u, v) > 0; });
function wayDen(f, to3) {
  const P = denAt(to3.x, to3.z), Q = denAt(f.x, f.z), s = Q || P; if (!s) return null;
  const [x, z] = siteFrame(s, f.x, f.z), [mx, mz] = siteFrame(s, to3.x, to3.z), end = HALL.z + HALL.ramp + 0.5, room = v => Math.abs(v) < HALL.z; let g;
  if (P === Q) {
    if (room(z) && room(mz)) return null;
    const e = room(z) ? Math.sign(mz) : Math.sign(z); if (!room(z) && !room(mz) && e === Math.sign(mz)) return null;
    g = room(z) && Math.abs(x) > 0.8 ? [0, e * (HALL.z - 1)] : [0, e * (room(z) ? HALL.z + 2 : HALL.z - 1.5)];
  } else if (Q) { const e = room(z) ? Math.sign(mz) || 1 : Math.sign(z); g = room(z) && Math.abs(x) > 0.8 ? [0, e * (HALL.z - 1)] : [0, e * (end + 2.5)]; }
  else {
    const e = Math.sign(z) || 1;
    if (Math.abs(x) < 1 && Math.abs(z) < end + 3.5) g = [0, e * (HALL.z - 1.5)]; else if (Math.abs(z) < end + 0.6) g = [(Math.sign(x) || 1) * (HALL.x + 3.4), e * (end + 2.6)]; else g = [0, e * (end + 2)];
  }
  const [dx, dz] = quarter(s.turn, g[0] - x, g[1] - z), l = hypot(dx, dz) || 1; return [dx / l, dz / l];
}

/* The multi-storey: three decks over the ground floor. The way up is a straight ramp at the +x side, one above another,
   climbing from -z to +z, so you drive round each deck to reach the next. */
const PARK = { floor: 2.9, side: 6.2, mid: 8.85, run: 6.4, decks: 3, half: 11.5 };
const parkAt = (x, z) => sitesBy(x, z).find(s => s.kind === 'carpark' && Math.abs(x - s.x) < PARK.half && Math.abs(z - s.z) < PARK.half);
const byPark = (f, to3) => { const s = parkAt(f.x, f.z) || parkAt(to3.x, to3.z) || stairsAt(to3.x, to3.z); return !!s && hypot(f.x - s.x, f.z - s.z) < 27; };        // close enough to stop following the streets
function wayPark(f, to3) {
  const P = parkAt(to3.x, to3.z), Q = parkAt(f.x, f.z), s = Q || P; if (!s) return null;
  const [x, z] = siteFrame(s, f.x, f.z), up = y => clamp(Math.floor((y - s.y + 0.4) / PARK.floor), 0, PARK.decks), from = Q ? up(f.y) : 0, to = P === s ? up(to3.y) : 0, on = x > PARK.side && Math.abs(z) < PARK.run + 0.3, climbing = on && f.y - s.y - from * PARK.floor > 0.3; let g;
  const inX = clamp(x, -9, 4), H = PARK.half, low = PARK.side - 1.6;
  if (!Q) {                                              // the ground floor's open front and back, and walled at the sides
    const e = Math.sign(z) || 1; g = Math.abs(x) > H - 0.6 && Math.abs(z) < H + 0.8 ? [Math.sign(x) * (H + 2), e * (H + 2.5)] : Math.abs(x) > H - 1 ? [inX, e * (H + 2)] : [inX, e * (H - 2)];
  } else if (from === to && !climbing) { if (P) return null; g = [inX, (Math.sign(siteFrame(s, to3.x, to3.z)[1]) || 1) * (H + 2)]; }
  else if (from < to) g = on ? [PARK.mid, PARK.run + 2] : z > PARK.run && x > PARK.side - 0.8 ? [low, PARK.run + 2.2] : x > PARK.mid - 1.2 && z < -PARK.run ? [PARK.mid, PARK.run + 2] : z > -PARK.run - 0.8 ? [low, -PARK.run - 2.2] : [PARK.mid, -PARK.run - 2];
  else g = on ? [PARK.mid, -PARK.run - 2] : z < -PARK.run && x > PARK.side - 0.8 ? [low, -PARK.run - 2.2] : x > PARK.mid - 1.2 && z > PARK.run ? [PARK.mid, -PARK.run - 2] : z < PARK.run + 0.8 ? [low, PARK.run + 2.2] : [PARK.mid, PARK.run + 2];
  const [dx, dz] = quarter(s.turn, g[0] - x, g[1] - z), l = hypot(dx, dz) || 1; return [dx / l, dz / l];
}

/* Places with a way up on foot: the spots to walk through, [across, along, height], from the ground to the top. Where there
   are two ways up, the nearer one's taken. */
const UPSTAIRS = {
  temple: { a: 11, b: 11, ways: [[[0, 14.6, 0], [0, 10, 2.7], [0, 5, 5.4]], [[0, -14.6, 0], [0, -10, 2.7], [0, -5, 5.4]]] },
  tower: { a: 3, b: 5.6, ways: [[[0, 8.4, 0], [0, 4, 2.8], [0, -0.6, 5.4]]] },
  crane: { a: 7.5, b: 7, beside: 5.6, ways: [[[3.3, -5.6, 0], [3.3, 0.4, 3.2], [1.8, 0.4, 3.2], [1.8, -5.6, 3.2], [3.3, -5.6, 3.2], [3.3, 0.4, 6.4], [1.8, 0.4, 6.4], [1.8, -5.6, 6.4], [3.3, -5.6, 6.4], [3.3, 0.4, 9.6], [1.8, 0.4, 9.6]]] }
};
const stairsAt = (x, z) => sitesBy(x, z).find(s => { const U = UPSTAIRS[s.kind]; if (!U) return false; const [u, v] = siteFrame(s, x, z); return Math.abs(u) < U.a && Math.abs(v) < U.b; });
function wayStairs(f, to3) {
  const P = stairsAt(to3.x, to3.z), Q = stairsAt(f.x, f.z), s = Q || P; if (!s) return null;
  const y = f.y - s.y, goal = P === s ? to3.y - s.y : 0; if (Math.abs(goal - y) < 1 || (y < 1 && goal < 1)) { f.stairs = null; return null; }
  const U = UPSTAIRS[s.kind], [x, z] = siteFrame(s, f.x, f.z), up = goal > y; let c = f.stairs;
  if (!c || c.s !== s || (c.i > 0 && (y < c.path[c.i - 1][2] - 1.3 || (y < c.path[c.i][2] - 1.3 && hypot(c.path[c.i][0] - x, c.path[c.i][1] - z) < 1.5)))) {
    const path = U.ways.length > 1 && z < 0 ? U.ways[1] : U.ways[0]; let i = 0, best = 1e9;
    if (y > 0.6) path.forEach((p, k) => { const d = hypot(p[0] - x, p[1] - z, (p[2] - y) * 3); if (d < best) { best = d; i = k; } });
    c = f.stairs = { s, path, i };
  }
  const p = c.path[c.i]; if (hypot(p[0] - x, p[1] - z) < 0.7 && Math.abs(p[2] - y) < 1.1) c.i = clamp(c.i + (up ? 1 : -1), 0, c.path.length - 1);
  let [gx, gz] = c.path[c.i]; const end = Math.sign(gz) || 1;
  if (!c.i && up && end * z < Math.abs(gz) - 1.5 && (U.beside ? x > 1.8 && x < 7 : Math.abs(x) < U.a + 4)) { const out = U.beside || U.a + 2.6; gx = (Math.sign(x) || 1) * out; if (Math.abs(x) > out - 0.8) gz = end * (Math.abs(gz) + 1); else gz = z; }       // round the outside to the bottom step
  const [dx, dz] = quarter(s.turn, gx - x, gz - z), l = hypot(dx, dz) || 1; return [dx / l, dz / l];
}

/* Building them. Everything is laid out in the site's own frame: x across, z along, y up from the levelled ground.
   add, tall, crate and prop come from the map being built. */
function buildSites(add, tall, crate) {
  const arctic = W.biome === 'arctic', night = W.stars > 0 ? 0.95 : 0.3, TOP = W.B.top.map((v, i) => v * W.tint[i]), STONE = W.B.rock.map(v => v * 1.1 + 0.08), IRON = [0.2, 0.21, 0.24], WOOD = [0.42, 0.29, 0.19], CEMENT = [0.55, 0.55, 0.53], RUST = [0.42, 0.24, 0.15], WHITE = [0.92, 0.92, 0.9], DARK = [0.05, 0.05, 0.06], LAMP = [1, 0.85, 0.55];
  for (const s of W.sites) {
    const q = rngOf(`${W.key}|${s.kind} ${Math.round(s.x)},${Math.round(s.z)}`), K = { castle: 1.5, wreck: 1.45 }[s.kind] || 1, base = trs(s.x, s.y, s.z, s.turn * Math.PI / 2, 0, 0, K),       // these two are laid out small, and built bigger
      dim = (c, k) => c.map(v => v * k), shade = (c, a = 0.88, b = 1.1) => dim(c, q(a, b));
    const on = (mesh, m, c, e = 0) => add(mesh, mul(base, m), ...c, e);
    const bit = (x, y, z, w, h, d, c, e = 0, yaw = 0, pitch = 0, roll = 0) => on('soft', trs(x, y, z, yaw, pitch, roll, w, h, d), c, e);      // only for show. y: its middle
    const rod = (a, b, r, c, e = -4) => on('cyl', between(a, b, r), c, e);
    const hard = (x, y, z, w, h, d) => { x *= K; y *= K; z *= K; w *= K; h *= K; d *= K; const [X, Z] = quarter(s.turn, x, z), t = s.turn % 2; return solid({ box: true, x: s.x + X, z: s.z + Z, hx: (t ? d : w) / 2, hz: (t ? w : d) / 2, h: s.y + y + h, lo: s.y + y - (y <= 0 ? 3 : 0) }); };
    const put = (x, y, z, w, h, d, c, e = 0, mesh = 'box') => { on(mesh, trs(x, y + h / 2, z, 0, 0, 0, w, h, d), c, e); return hard(x, y, z, w, h, d); };        // solid. y: its underside
    const cap = (x, y, z, w, d) => { if (arctic) on('soft', trs(x, y + 0.06, z, 0, 0, 0, w, 0.16, d), TOP); };
    const world = (x, z) => { const [X, Z] = quarter(s.turn, x * K, z * K); return [s.x + X, s.z + Z]; };
    const drum = (x, y, z, r, h, c, e = 0) => on('cyl', trs(x, y + h / 2, z, 0, 0, 0, r, h, r), c, e);
    const loose = (kind, x, z, r, h, make) => { const [X, Z] = world(x, z), n0 = scenery.length; make(); prop(kind, n0, solid({ x: X, z: Z, r, h: s.y + h })); };       // something you can knock over
    const box = (x, z, k = 0.55, y = 0) => { const [X, Z] = world(x, z), n0 = scenery.length; crate(X, s.y + y, Z, k); prop('light', n0, solid({ box: true, x: X, z: Z, hx: k, hz: k, h: s.y + y + k * 2.05 }), s.y + y); };
    const barrel = (x, z, c = [0.25, 0.4, 0.32]) => loose('light', x, z, 0.36, 1.05, () => { drum(x, 0, z, 0.34 / K, 1.02 / K, c, -4); for (const Y of [0.05, 0.36, 0.68, 0.98]) drum(x, (Y - 0.03) / K, z, 0.36 / K, 0.06 / K, dim(c, 0.7), -4); });
    const bags = (x, z, n, along = true, rows = 3) => {  // a wall of sandbags
      const c = arctic ? [0.62, 0.6, 0.52] : [0.62, 0.52, 0.36]; for (let j = 0; j < rows; j++) for (let i = 0; i < n - (j & 1); i++) { const u = (i - (n - 1 - (j & 1)) / 2) * 0.62; on('sphere', trs(x + (along ? u : 0), 0.14 + j * 0.24, z + (along ? 0 : u), along ? 0 : Math.PI / 2, 0, 0, 0.36, 0.16, 0.24), shade(c), -7); }
      hard(x, 0, z, along ? n * 0.62 : 0.5, rows * 0.24 + 0.08, along ? 0.5 : n * 0.62);
    };
    const lamp = (x, y, z, h = 0) => { if (h) drum(x, y - h, z, 0.05, h, IRON, -4); on('cone', trs(x, y + 0.18, z, 0, 0, 0, 0.24, 0.16, 0.24), IRON, -4); on('sphere', trs(x, y, z, 0, 0, 0, 0.13, 0.16, 0.13), LAMP, 0.4 + night * 0.55); };
    const tree = (x, z, kind, k) => { const [X, Z] = world(x, z), n0 = scenery.length, o = tall[kind](X, Z, k), S = solid({ x: X, z: Z, r: o.r, h: terrain(X, Z) + o.h, tall: true }); if (k < 2) prop(kind === 'ferns' || kind === 'reeds' ? 'light' : 'tree', n0, S); };
    const fire = (x, z, Y = 0) => { for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; on('rock', trs(x + Math.cos(a) * 0.7, Y + 0.06, z + Math.sin(a) * 0.7, a, 0, 0, 0.2), shade(STONE), -18); } for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; rod([x + Math.cos(a) * 0.5, Y + 0.05, z + Math.sin(a) * 0.5], [x, Y + 0.5, z], 0.07, dim(WOOD, 0.6), -14); on('spike', trs(x + Math.cos(a) * 0.16, Y + 0.45, z + Math.sin(a) * 0.16, a, 0, 0, 0.15, 0.7 + (i % 3) * 0.18, 0.15), i % 2 ? [1, 0.75, 0.2] : [1, 0.42, 0.08], 0.95); } };
    const tent = (x, z, yaw, c) => {
      const M = trs(x, 0, z, yaw), T = (m, col, e, mesh = 'soft') => on(mesh, mul(M, m), col, e); for (const k of [-1, 1]) { T(trs(k * 0.72, 0.88, 0, 0, 0, k * -0.87, 0.05, 2.26, 2.9), c, -7); T(trs(k * 0.72, 0.9, 0, 0, 0, k * -0.87, 0.06, 2.28, 0.35), dim(c, 0.65), -7); T(trs(k * 0.02, 0.8, 1.42 * k, 0, 0, 0, 0.05, 1.7, 0.05), WOOD, -5); }
      T(trs(0, 0.02, 0, 0, 0, 0, 2.6, 0.04, 2.7), dim(c, 0.5), -7); T(trs(-0.35, 0.16, 0, 0, 0, 0, 0.7, 0.2, 2), [0.3, 0.38, 0.5], -7); const [X, Z] = world(x, z); solid({ x: X, z: Z, r: 1.15, h: s.y + 1.5 });
    };

    const make = {
      plot() {},                                         // a level bit of ground, for a multiplayer map to build on
      /* ---- water ---- */
      lake() {
        const L = levelOf(s) - s.y, wide = s.flat * 1.06, ice = W.block.map((v, i) => lerp(v, [0.42, 0.7, 0.86][i], 0.85) * 0.86); on('cyl', trs(0, L - 0.1, 0, 0, 0, 0, wide, 0.2, wide), s.frozen ? ice : W.biome === 'tropics' ? [0.1, 0.6, 0.66] : W.biome === 'desert' ? [0.12, 0.5, 0.54] : [0.09, 0.3, 0.36], -2);
        const shore = (a, more = 0) => { const [X, Z] = [Math.cos(a), Math.sin(a)], [wx, wz] = quarter(s.turn, X, Z), R0 = shoreOf(s, s.x + wx, s.z + wz) + more; return [X * R0, Z * R0]; };
        if (s.frozen) {
          for (let i = 0; i < 11; i++) {                 // cracks, wandering off across the ice
            let [x, z] = shore(q(0, TAU), -q(2, s.R * 0.7)), a = q(0, TAU); for (let k = q.int(3, 6); k > 0; k--) { const l = q(1, 2.8), X = x + Math.sin(a) * l, Z = z + Math.cos(a) * l; if (hypot(X, Z) > s.R * 0.84) break; on('box', trs((x + X) / 2, L + 0.004, (z + Z) / 2, a, 0, 0, q(0.03, 0.07), 0.014, l + 0.04), [0.95, 0.99, 1], 0.1); x = X; z = Z; a += q(-0.8, 0.8); }
          }
          for (let i = 0; i < 16; i++) { const [x, z] = shore(q(0, TAU), -q(0, s.R * 0.4)), w = q(1.6, 4.2); for (let j = 0; j < 3; j++) on('sphere', trs(x + q(-1, 1) * w * 0.7, L - 0.01, z + q(-1, 1) * w * 0.4, 0.5 + q(-0.2, 0.2), 0, 0, w * q(0.5, 1), 0.04, w * q(0.16, 0.34)), TOP); }        // snow blown into long drifts
          // Somebody's marked out a hockey pitch
          const hx = Math.min(14, s.R * 0.5), hz = hx * 0.5, line = (x, z, w, d, c) => on('box', trs(x, L + 0.004, z, 0, 0, 0, w, 0.012, d), c); for (const k of [-1, 1]) { line(0, k * hz, hx * 2, 0.1, [0.75, 0.12, 0.12]); line(k * hx, 0, 0.1, hz * 2, [0.75, 0.12, 0.12]); line(k * hx * 0.36, 0, 0.22, hz * 2, [0.14, 0.26, 0.7]); }
          line(0, 0, 0.16, hz * 2, [0.75, 0.12, 0.12]); on('torus', trs(0, L, 0, 0, Math.PI / 2, 0, 1.7, 1.7, 0.03), [0.14, 0.26, 0.7]);
          for (const k of [-1, 1]) loose('light', k * (hx - 0.6), 0, 0.7, 1, () => { const X = k * (hx - 0.6), c = [0.85, 0.12, 0.1]; for (const e of [-1, 1]) { rod([X, L, e * 0.95], [X, L + 1.25, e * 0.95], 0.05, c); rod([X, L + 1.25, e * 0.95], [X + k * 0.8, L + 0.05, e * 0.95], 0.03, c); for (let i = 0; i < 6; i++) rod([X, L + 1.25, e * i * 0.17], [X + k * 0.8, L, e * i * 0.17], 0.012, WHITE, 0); } rod([X, L + 1.25, -0.95], [X, L + 1.25, 0.95], 0.05, c); for (let i = 1; i < 5; i++) rod([X + k * i * 0.16, L + 1.25 - i * 0.25, -0.95], [X + k * i * 0.16, L + 1.25 - i * 0.25, 0.95], 0.012, WHITE, 0); });
          for (const [i, k] of [[0, -1], [1, 1]]) {      // fishing huts, each with its hole
            const x = k * s.R * 0.42, z = k * s.R * 0.58, c = q.pick([[0.66, 0.13, 0.11], [0.16, 0.3, 0.45], [0.82, 0.6, 0.18]]); put(x, L, z, 2.4, 2.1, 2.4, c, -11); for (const e of [-1, 1]) { bit(x + e * 0.66, L + 2.42, z, 1.55, 0.12, 2.8, dim(IRON, 1.3), -12, 0, 0, e * -0.5); bit(x + e * 0.66, L + 2.53, z, 1.45, 0.14, 2.7, TOP, 0, 0, 0, e * -0.5); }
            bit(x, L + 0.95, z - k * 1.22, 0.9, 1.8, 0.06, dim(c, 0.55), -5); bit(x + 1.22, L + 1.25, z, 0.05, 0.6, 0.6, LAMP, night); drum(x + 0.7, L + 2.2, z + 0.6, 0.1, 1.1, IRON, -4); for (const e of [-1, 1]) bit(x + e * 0.8, L + 0.05, z, 0.12, 0.1, 3.1, WOOD, -5);
            const X = x + 3, Z = z - k * 2.2; drum(X, L - 0.015, Z, 0.42, 0.03, [0.03, 0.12, 0.2], -2); on('torus', trs(X, L + 0.01, Z, 0, Math.PI / 2, 0, 0.46, 0.46, 0.2), TOP); bit(X + 1, L + 0.4, Z, 0.4, 0.06, 0.4, WOOD, -5); for (const e of [-1, 1]) for (const f of [-1, 1]) rod([X + 1 + e * 0.15, L, Z + f * 0.15], [X + 1 + e * 0.1, L + 0.4, Z + f * 0.1], 0.025, WOOD, -5); rod([X + 0.75, L + 0.45, Z], [X + 0.05, L + 1.1, Z], 0.02, WOOD, -5); rod([X + 0.05, L + 1.1, Z], [X, L, Z], 0.005, WHITE, 0);
          }
          for (let i = 0; i < 9; i++) { const [x, z] = shore(i * 2.4 + s.seed, q(0.8, 2)); on('rock', trs(x, -0.05, z, q(0, 6), 0, 0, q(0.4, 0.9)), shade(STONE), -18); }
          return;
        }
        for (let i = 0; i < 46; i++) { const [x, z] = shore(i * 2.4 + q(-0.2, 0.2), q(-0.7, 0.5)); if (Math.abs(x) < 2.4 && z > 0) continue; if (i % 3 === 0) { on('rock', trs(x, L, z, q(0, 6), 0, 0, q(0.25, 0.65)), shade(STONE), -18); continue; } for (let k = 0; k < 3; k++) on('grass', trs(x + q(-0.5, 0.5), L - 0.12, z + q(-0.5, 0.5), q(0, 6), 0, 0, 1, q(1, 1.6), 1), shade([0.4, 0.55, 0.2]), -13); if (i % 2) for (let k = 0; k < 3; k++) { const X = x + q(-0.6, 0.6), Z = z + q(-0.6, 0.6), h = q(1.1, 1.9); on('cylFar', trs(X, L + h / 2, Z, 0, q(-0.08, 0.08), 0, 0.02, h, 0.02), [0.42, 0.52, 0.2]); on('cylFar', trs(X, L + h, Z, 0, 0, 0, 0.06, 0.32, 0.06), [0.32, 0.18, 0.09]); } }
        for (let i = 0; i < 26; i++) { const [x, z] = shore(q(0, TAU), -q(1.2, s.R * 0.45)), r = q(0.22, 0.5); if (Math.abs(x) < 2.2 && z > 0) continue; on('cyl', trs(x, L + 0.012, z, 0, 0, 0, r, 0.024, r), shade([0.22, 0.48, 0.2], 0.8, 1.2)); if (i % 4 === 0) on('daisy', trs(x, L + 0.06, z, i, 0, 0, 0.2, 0.3, 0.2), q.pick([[1, 0.75, 0.88], [1, 1, 0.95]])); }       // lily pads
        if (s.kind === 'oasis') return;
        // A jetty out over the water, and a boat tied up to it
        const z1 = shore(Math.PI / 2, 2)[1], z0 = z1 - Math.min(13, s.R * 0.65), n = Math.round((z1 - z0) / 0.42); for (let i = 0; i < n; i++) bit(0, 0.2, z0 + (i + 0.5) * (z1 - z0) / n, 2.4, 0.1, 0.37, shade([0.58, 0.44, 0.29]), -5);
        hard(0, 0.1, (z0 + z1) / 2, 2.4, 0.15, z1 - z0); for (let z = z0 + 0.3; z < z1; z += 2.6) for (const k of [-1, 1]) { rod([k * 1.12, -1.6, z], [k * 1.12, 0.75, z], 0.1, dim(WOOD, 0.9), -14); on('sphere', trs(k * 1.12, 0.76, z, 0, 0, 0, 0.12, 0.05, 0.12), WHITE); } lamp(-1.12, 1.9, z0 + 0.3, 1.3);
        const boat = (x, z, yaw, c) => { const M = trs(x, L + 0.1, z, yaw), B = (mesh, m, col, e = -5) => on(mesh, mul(M, m), col, e); for (const k of [-1, 1]) { B('soft', trs(k * 0.62, 0.2, -0.2, 0, 0, k * -0.25, 0.08, 0.55, 2.7), c); B('soft', trs(k * 0.34, 0.2, 1.5, k * -0.62, 0, k * -0.2, 0.08, 0.55, 1.1), c); B('soft', trs(k * 0.7, 0.47, -0.2, 0, 0, 0, 0.12, 0.06, 2.7), WHITE); } B('soft', trs(0, 0, 0, 0, 0, 0, 1.15, 0.08, 3), dim(c, 0.6)); B('soft', trs(0, 0.2, -1.52, 0, 0, 0, 1.25, 0.55, 0.08), c); for (const Z of [-0.8, 0.5]) B('soft', trs(0, 0.32, Z, 0, 0, 0, 1.2, 0.06, 0.32), WOOD); for (const k of [-1, 1]) B('cyl', trs(k * 0.25, 0.42, 0, 0, Math.PI / 2, 0, 0.03, 2.4, 0.03), [0.7, 0.55, 0.35]); };
        boat(2.2, z0 + 3, 0.12, [0.7, 0.2, 0.14]); boat(-2.4, z0 + 5.5, Math.PI - 0.2, [0.18, 0.38, 0.5]);
        const camp = shore(Math.PI / 2 + 0.55, 4.5); if (W.biome === 'forest') { fire(...camp); tent(camp[0] - 3.2, camp[1] + 0.6, 0.6, [0.85, 0.5, 0.14]); tent(camp[0] + 0.4, camp[1] + 3.4, 2.4, [0.2, 0.42, 0.34]); } else { fire(...camp); for (let i = 0; i < 7; i++) { const [x, z] = shore(i * 0.9 + 2.4, q(2.4, 3.6)); tree(x, z, 'palms', q(0.9, 1.4)); } }
        for (const a of [0.7, 2.7]) { const [x, z] = shore(Math.PI / 2 + a - 1.7, 3); rod([x - 0.9, 0.45, z], [x + 0.9, 0.45, z], 0.24, WOOD, -14); }
      },
      oasis() {
        make.lake(); const far = s.R * 1.16 + 1.6, green = [0.36, 0.56, 0.22];
        for (let i = 0; i < 15; i++) { const a = i / 15 * TAU + q(-0.12, 0.12), d = far + q(-0.8, 2.4), x = Math.cos(a) * d, z = Math.sin(a) * d; if ((Math.abs(x) < 3 && z > 0) || (Math.abs(z) < 2.6 && x < 0)) continue; tree(x, z, i % 5 === 4 ? 'ferns' : 'palms', q(1, 1.7)); }
        for (let i = 0; i < 90; i++) { const a = q(0, TAU), d = far + q(-1.6, 3.4), x = Math.cos(a) * d, z = Math.sin(a) * d, [X, Z] = world(x, z), y = terrain(X, Z); if (y < levelOf(s) + 0.05) continue; on('grass', trs(x, y - s.y - 0.03, z, q(0, 6), 0, 0, q(0.9, 1.5), q(0.5, 1), q(0.9, 1.5)), shade(green, 0.8, 1.3), -13); if (i % 9 === 0) { on('cylFar', trs(x, y - s.y + 0.2, z, 0, 0, 0, 0.014, 0.4, 0.014), green); on('daisy', trs(x, y - s.y + 0.4, z, i, 0, 0, 0.13, 0.18, 0.13), q.pick([[0.98, 0.35, 0.5], [1, 0.7, 0.2], [0.95, 0.95, 0.9]])); } }
        for (const [k, c] of [[-1, [0.75, 0.2, 0.16]], [1, [0.2, 0.34, 0.55]]]) {              // striped awnings for the traders
          const x = k * 4.8, z = far + 2.6; for (const a of [-1, 1]) for (const b of [-1, 1]) { rod([x + a * 1.5, 0, z + b * 1.1], [x + a * 1.5, b > 0 ? 2.1 : 2.6, z + b * 1.1], 0.05, WOOD, -5); const [X, Z] = world(x + a * 1.5, z + b * 1.1); solid({ x: X, z: Z, r: 0.08, h: s.y + 2.1 }); } for (let i = 0; i < 6; i++) bit(x + (i - 2.5) * 0.58, 2.36, z, 0.58, 0.05, 2.7, i % 2 ? WHITE : c, -7, 0, 0.21);
          bit(x, 0.03, z, 2.6, 0.05, 1.9, dim(c, 0.8), -7); bit(x, 0.045, z, 2.1, 0.05, 1.4, [0.85, 0.7, 0.45], -7); on('sphere', trs(x - 0.7, 0.28, z - 0.4, 0, 0, 0, 0.26, 0.34, 0.26), [0.72, 0.4, 0.26], -10); on('sphere', trs(x + 0.7, 0.16, z, 0, 0, 0, 0.42, 0.16, 0.3), [0.9, 0.62, 0.2], -7); box(x + k * 1, z - 0.3, 0.32);
        }
      },
      /* ---- woods ---- */
      grove() {
        const kinds = { arctic: ['pines', 'pines', 'pines', 'pines', 'dead'], forest: ['oaks', 'oaks', 'pines', 'birches'], tropics: ['palms', 'palms', 'ferns', 'oaks'] }[W.biome], old = { arctic: 'pines', forest: 'oaks', tropics: 'oaks' }[W.biome], Y = (x, z) => { const [X, Z] = world(x, z); return terrain(X, Z) - s.y; };
        tree(0, 0, old, arctic ? 3.4 : 2.9);             // one giant in the middle, and paths in from four sides
        for (let i = 6; i < 78; i++) { const a = i * 2.4 + s.seed, d = 2.62 * Math.sqrt(i) + q(-0.6, 0.6), x = Math.cos(a) * d, z = Math.sin(a) * d; if (d > 23 || d < 6.4 || Math.abs(x) < 1.9 || Math.abs(z) < 1.9 || (hypot(x + 9, z - 6) < 2.4)) continue; const k = kinds[i % kinds.length]; tree(x, z, k, k === 'ferns' ? q(1, 1.5) : q(1.15, 1.9)); }
        for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, x = Math.cos(a) * 5.6, z = Math.sin(a) * 5.6; if (Math.abs(x) < 1.6 || Math.abs(z) < 1.6) continue; on('rock', trs(x, Y(x, z) + 0.1, z, a, 0, 0, q(0.4, 0.7)), shade(STONE), -18); on(arctic ? 'sphere' : 'leafyFar', trs(x, Y(x, z) + 0.45, z, 0, 0, 0, 0.4, 0.14, 0.4), arctic ? TOP : W.leaf, arctic ? 0 : -13); }
        fire(-4, -4, Y(-4, -4)); for (const [x, z, a] of [[-6, -4, 0], [-4, -6, Math.PI / 2]]) on('cyl', trs(x, Y(x, z) + 0.26, z, a, Math.PI / 2, 0, 0.27, 2, 0.27), WOOD, -14);
      },
      /* ---- concrete ---- */
      bunker() {
        const { x: hx, z: hz, way, ramp } = HALL, T = 0.7, c = arctic ? [0.6, 0.62, 0.64] : W.biome === 'desert' ? [0.66, 0.58, 0.46] : W.biome === 'tropics' ? [0.52, 0.53, 0.46] : [0.47, 0.49, 0.45], roof = 1.32, D = DUG, M = -18, green = [0.28, 0.33, 0.22], end = hz + 0.5 + ramp;
        const wall = (x, y, z, w, h, d, k = 1) => put(x, y, z, w, h, d, dim(c, k), M);
        bit(0, -D - 0.02, 0, hx * 2 + 0.6, 0.1, hz * 2 + 1.4, dim(c, 0.72), M);
        // Walls with a slot to shoot out of, just above the ground outside
        for (const k of [-1, 1]) {
          const X = k * (hx + T / 2); wall(X, -D, 0, T, D + 0.22, hz * 2 + T * 2); wall(X, 0.86, 0, T, roof - 0.86, hz * 2 + T * 2); for (const z of [-hz - 0.1, -2.15, 2.15, hz + 0.1]) wall(X, 0.2, z, T, 0.7, 1.1, 0.94); bit(X + k * 0.2, 0.2, 0, 0.8, 0.12, hz * 2, dim(c, 0.8), M);
          const Z = k * (hz + T / 2); for (const e of [-1, 1]) { const w = hx - way; wall(e * (way + w / 2), -D, Z, w, D + 0.22, T); wall(e * (way + w / 2), 0.86, Z, w, roof - 0.86, T); for (const o of [0.35, w - 0.3]) wall(e * (way + o), 0.2, Z, 0.7, 0.7, T, 0.94); }
          bit(0, 1.16, Z + k * 0.1, way * 2 + 0.7, 0.34, T + 0.3, dim(c, 0.85), M); for (const e of [-1, 1]) bit(e * (way + 0.02), 0, Z, 0.12, 2.3, T + 0.1, RUST, -4); bit(0, 1.17, Z + k * 0.27, 1.5, 0.2, 0.04, [0.85, 0.7, 0.16]);
          // The way down, between two retaining walls. The floor is the ground itself with concrete on it
          const a = Math.atan2(D, ramp), l = hypot(D, ramp), zm = k * (hz + 0.5 + ramp / 2); on('box', trs(0, -D / 2 - 0.04, zm, 0, k * -a, 0, way * 2 + 0.3, 0.1, l), dim(c, 0.75), M); for (let i = 0; i < 9; i++) { const t = (i + 0.5) / 9; on('box', trs(0, -D * (1 - t) + 0.02, k * (hz + 0.5 + ramp * t), 0, k * -a, 0, way * 2 - 0.2, 0.03, 0.09), dim(c, 0.55)); }
          for (const e of [-1, 1]) { put(e * (way + 0.28), -D, zm + k * 0.1, 0.5, D + 0.42, ramp - 0.35, dim(c, 0.9), M); cap(e * (way + 0.28), 0.42, zm + k * 0.1, 0.5, ramp - 0.35); }
          for (const e of [-1, 1]) { const w = 2.6; on('box', trs(e * (way + 0.5 + w / 2), -0.04, zm - k * 0.3, 0, 0, 0, w, 0.14, ramp + 0.9), dim(c, 0.68), M); }        // aprons, over where the ground's cut back
          on('box', trs(k * (hx + T + 1.05), -0.04, 0, 0, 0, 0, 2.5, 0.14, hz * 2 + 4), dim(c, 0.68), M); bags(k * (hx + 1.9), k * -3, 5, false); bags(k * (way + 2.4), k * (end - 0.6), 4);
        }
        put(0, roof, 0, hx * 2 + 2, 0.5, hz * 2 + 2, c, M, 'soft'); bit(0, roof + 0.6, 0, hx * 2 - 0.6, 0.3, hz * 2 - 0.8, arctic ? TOP : W.biome === 'desert' ? W.ground : dim(W.leaf, 1.1), arctic ? 0 : -15); hard(0, roof + 0.5, 0, hx * 2 - 0.6, 0.25, hz * 2 - 0.8);
        for (let i = 0; i < 26; i++) { const x = q(-hx + 0.8, hx - 0.8), z = q(-hz + 0.8, hz - 0.8); if (arctic) { if (i < 8) on('sphere', trs(x, roof + 0.74, z, 0, 0, 0, q(0.6, 1.3), 0.16, q(0.6, 1.3)), TOP); } else on('grass', trs(x, roof + 0.7, z, q(0, 6), 0, 0, 1.1, q(0.5, 0.9), 1.1), W.biome === 'desert' ? [0.7, 0.58, 0.32] : shade(W.leaf, 0.9, 1.4), -13); }
        put(-2.4, roof + 0.7, 3, 1.5, 0.7, 1.5, IRON, -4, 'soft'); drum(-2.4, roof + 1.4, 3, 0.55, 0.14, dim(green, 1.2), -4); rod([-2.4, roof + 1.5, 2.7], [-2.4, roof + 1.5, 3.3], 0.05, RUST);       // hatch
        rod([3, roof + 0.7, -3.6], [3, roof + 5.4, -3.6], 0.05, IRON); for (let i = 0; i < 4; i++) rod([2.4 + i * 0.1, roof + 3.4 + i * 0.5, -3.6], [3.6 - i * 0.1, roof + 3.4 + i * 0.5, -3.6], 0.025, IRON); on('sphere', trs(3, roof + 5.45, -3.6, 0, 0, 0, 0.1), [1, 0.2, 0.12], 0.9);
        for (const [x, z] of [[2.6, 2.4], [0, -4.4]]) { drum(x, roof + 0.7, z, 0.24, 0.6, IRON, -4); on('cone', trs(x, roof + 1.45, z, 0, 0, 0, 0.42, 0.26, 0.42), IRON, -4); }
        // Inside: pillars, lamps on conduit, bunks, a map table, a radio, crates and drums
        for (const x of [-2.2, 2.2]) for (const z of [-2.6, 2.6]) put(x, -D, z, 0.5, D + roof, 0.5, dim(c, 0.8), M, 'soft'); for (const x of [-2.2, 2.2]) bit(x, roof - 0.14, 0, 0.4, 0.28, hz * 2, dim(c, 0.7), M);
        for (const z of [-4.4, 0, 4.4]) { lamp(0, roof - 0.42, z); rod([0, roof - 0.2, z], [0, roof, z], 0.02, IRON); } rod([0.3, roof - 0.05, -hz], [0.3, roof - 0.05, hz], 0.03, IRON);
        const F = -D; for (const Y of [0.45, 1.35]) { bit(-hx + 0.55, F + Y, -4.5, 0.95, 0.08, 2.1, IRON, -4); bit(-hx + 0.55, F + Y + 0.12, -4.5, 0.85, 0.16, 2, green, -7); bit(-hx + 0.55, F + Y + 0.24, -5.2, 0.6, 0.12, 0.4, [0.75, 0.74, 0.68], -7); } for (const a of [0.1, 1]) for (const b of [-5.5, -3.5]) rod([-hx + a, F, b], [-hx + a, F + 1.8, b], 0.04, IRON); hard(-hx + 0.55, F, -4.5, 0.95, 1.5, 2.1);
        put(hx - 0.8, F, -4.4, 1.3, 0.85, 2.4, WOOD, -5); bit(hx - 0.8, F + 0.87, -4.4, 1.1, 0.02, 1.9, [0.85, 0.8, 0.62]); for (let i = 0; i < 4; i++) bit(hx - 0.8 + q(-0.4, 0.4), F + 0.89, -4.4 + q(-0.7, 0.7), q(0.1, 0.3), 0.02, q(0.1, 0.4), hsl(q(0, 1), 0.5, 0.45)); lamp(hx - 0.5, F + 1.32, -3.5, 0.4);
        put(hx - 0.45, F, 4.6, 0.8, 1.75, 1.9, dim(green, 0.9), -4); for (let j = 0; j < 3; j++) for (let i = 0; i < 5; i++) on('sphere', trs(hx - 0.86, F + 0.5 + j * 0.42, 3.9 + i * 0.34, 0, 0, 0, 0.05), i % 3 ? [0.75, 0.75, 0.7] : j % 2 ? [0.3, 1, 0.4] : [1, 0.5, 0.15], i % 3 ? -4 : 0.8);
        for (const [x, z, k] of [[-4.2, 5.2, 0.5], [-3.1, 5.5, 0.42]]) { put(x, F, z, k * 2, k * 1.7, k * 2, shade([0.36, 0.4, 0.26]), -5, 'soft'); for (const e of [-1, 1]) bit(x, F + k * 0.85 + e * k * 0.6, z, k * 2.06, 0.08, k * 2.06, IRON, -4); }
        barrel(-hx - 2.4, end - 1); barrel(-hx - 1.6, end - 1.6, RUST); barrel(hx + 2.6, -end + 1.2, RUST); box(hx + 2, 4.6); box(-hx - 2, -5, 0.45);
      },
      /* ---- railways ---- */
      station() {
        const L = s.a, city = !!W.city, tz = -3.7, brick = { arctic: [0.62, 0.18, 0.14], desert: [0.74, 0.5, 0.32], forest: [0.56, 0.3, 0.23], city: [0.4, 0.42, 0.46] }[W.biome] || [0.6, 0.35, 0.28], trim = city ? [0.16, 0.4, 0.62] : [0.2, 0.34, 0.26], P = 0.32, edge = tz + 1.5;
        // Track: ballast, sleepers, rails, buffers at one end and a tunnel at the other
        on('box', trs(0, 0.02, tz, 0, 0, 0, L * 2, 0.16, 3), dim(STONE, 0.9), -15); for (let x = -L + 0.6; x < L; x += 0.8) bit(x, 0.12, tz, 0.26, 0.1, 2.3, shade([0.3, 0.22, 0.16]), -5); for (const k of [-1, 1]) { on('box', trs(0, 0.23, tz + k * 0.72, 0, 0, 0, L * 2, 0.12, 0.07), [0.6, 0.6, 0.63], -4); on('box', trs(0, 0.17, tz + k * 0.72, 0, 0, 0, L * 2, 0.04, 0.16), RUST, -4); }
        for (const k of [-1, 1]) { rod([-L + 0.4, 0.1, tz + k * 0.72], [-L + 1.3, 1.1, tz + k * 0.72], 0.09, [0.72, 0.14, 0.1]); drum(-L + 1.45, 0.9, tz + k * 0.72, 0.01, 0.01, IRON); on('cyl', trs(-L + 1.4, 1.05, tz + k * 0.72, 0, 0, Math.PI / 2, 0.2, 0.3, 0.2), IRON, -4); } put(-L + 1.15, 0.2, tz, 0.3, 1.1, 2.4, [0.8, 0.16, 0.12], -5, 'soft'); for (const k of [-0.6, 0, 0.6]) bit(-L + 1.31, 0.95, tz + k, 0.02, 0.24, 0.3, WHITE);
        // The platform, low enough to step on to, with a painted edge
        put(0, 0, (edge + s.b - 0.3) / 2, L * 2 - 1, P, s.b - 0.3 - edge, city ? CEMENT : dim(CEMENT, 1.05), -18); bit(0, P + 0.005, edge + 0.5, L * 2 - 1.2, 0.02, 0.12, [0.95, 0.85, 0.3]); on('box', trs(0, P - 0.06, edge + 0.08, 0, 0, 0, L * 2 - 0.9, 0.16, 0.3), dim(CEMENT, 1.3), -18);
        // A canopy on iron posts
        const cw = L * 0.86, posts = Math.max(3, Math.round(cw * 2 / 5.5)); for (let i = 0; i <= posts; i++) { const x = -cw + i * cw * 2 / posts; for (const z of [0.4]) { drum(x, P, z, 0.11, 3.35, trim, -4); drum(x, P, z, 0.2, 0.5, trim, -4); const [X, Z] = world(x, z); solid({ x: X, z: Z, r: 0.16, h: s.y + 3.4, tall: true }); for (const k of [-1, 1]) { rod([x, P + 2.6, z], [x, P + 3.3, z + k * 0.9], 0.05, trim); on('torus', trs(x, P + 3, z + k * 0.32, Math.PI / 2, 0, 0, 0.2, 0.2, 0.12), trim, -4); } } if (i < posts) lamp(x + cw / posts, P + 2.75, 0.4); }
        const roofC = city ? [0.3, 0.33, 0.37] : W.biome === 'desert' ? [0.5, 0.3, 0.22] : [0.28, 0.32, 0.34]; bit(0, P + 3.42, 0.4, cw * 2 + 1.2, 0.12, 4.3, roofC, -12); bit(0, P + 3.55, 0.4, cw * 2 + 1.3, 0.16, 0.5, trim, -4); hard(0, P + 3.36, 0.4, cw * 2 + 1.2, 0.2, 4.3); cap(0, P + 3.5, 0.4, cw * 2 + 1.1, 4.2);
        for (const k of [-1, 1]) for (let i = 0; i < cw * 2; i++) bit(-cw + 0.5 + i, P + 3.2, 0.4 + k * 2.12, 0.86, i % 2 ? 0.26 : 0.36, 0.05, i % 2 ? WHITE : trim, -5);        // the frilly edge
        // Ticket office
        const ow = city ? 3.4 : 4.4, oz = 5.6, od = 2.3, oh = 3.7, front = oz - od; put(0, 0, oz, ow * 2, oh, od * 2, brick, W.biome === 'arctic' ? -11 : W.biome === 'desert' ? -10 : -9); bit(0, 0.5, oz, ow * 2 + 0.16, 0.5, od * 2 + 0.16, STONE, -15); for (const a of [-1, 1]) for (const b of [-1, 1]) bit(a * ow, oh / 2, oz + b * od, 0.36, oh, 0.36, dim(STONE, 1.2), -18); bit(0, oh, oz, ow * 2 + 0.7, 0.24, od * 2 + 0.7, trim, -5);
        const pitch = Math.atan2(1.5, od + 0.5), run = hypot(1.5, od + 0.5); for (const k of [-1, 1]) { on('box', trs(0, oh + 0.85, oz + k * (od + 0.5) / 2, 0, k * pitch, 0, ow * 2 + 0.9, 0.16, run + 0.1), roofC, -16); if (arctic) on('soft', trs(0, oh + 1, oz + k * (od + 0.5) / 2, 0, k * pitch, 0, ow * 2 + 0.8, 0.18, run), TOP); for (const e of [-1, 1]) on('wedge', trs(e * (ow - 0.1), oh + 0.75, oz + k * od / 2, k > 0 ? 0 : Math.PI, 0, 0, 0.2, 1.4, od), brick, -10); } for (let i = 1; i < 4; i++) hard(0, oh, oz, ow * 2 + 0.4, 1.5 * i / 4, (od + 0.4) * 2 * (1 - i / 4));
        for (const [x, w] of [[-ow * 0.62, 1.3], [ow * 0.62, 1.3]]) { bit(x, 1.95, front - 0.02, w, 1.3, 0.1, LAMP, night * 0.8); for (const k of [-1, 0, 1]) bit(x + k * w / 2, 1.95, front - 0.08, 0.09, 1.4, 0.08, WHITE, -5); for (const k of [-1, 0, 1]) bit(x, 1.95 + k * 0.66, front - 0.08, w + 0.1, 0.09, 0.08, WHITE, -5); bit(x, 1.18, front - 0.18, w + 0.4, 0.1, 0.36, trim, -5); }
        bit(0, 1.5, front - 0.03, 1.5, 2.4, 0.1, dim(trim, 0.8), -5); for (const k of [-1, 1]) { bit(k * 0.36, 1.9, front - 0.1, 0.5, 0.9, 0.04, LAMP, night * 0.6); bit(k * 0.84, 1.55, front - 0.06, 0.16, 2.6, 0.16, WHITE, -5); } bit(0, 2.86, front - 0.06, 1.9, 0.18, 0.2, WHITE, -5);
        on('cyl', trs(0, 3.28, front - 0.14, 0, Math.PI / 2, 0, 0.42, 0.16, 0.42), trim, -4); on('cyl', trs(0, 3.28, front - 0.2, 0, Math.PI / 2, 0, 0.35, 0.1, 0.35), WHITE, 0.5); bit(0, 3.38, front - 0.27, 0.04, 0.24, 0.02, DARK); bit(0.08, 3.28, front - 0.27, 0.18, 0.04, 0.02, DARK);
        // Benches, luggage, bins, and name boards
        for (const x of [-L * 0.45, L * 0.38]) { for (let i = 0; i < 3; i++) bit(x, P + 0.45, 3 + i * 0.16, 2, 0.05, 0.13, WOOD, -5); for (let i = 0; i < 3; i++) bit(x, P + 0.62 + i * 0.16, 3.46 + i * 0.03, 2, 0.12, 0.05, WOOD, -5); for (const k of [-1, 1]) bit(x + k * 0.85, P + 0.3, 3.2, 0.07, 0.6, 0.5, trim, -4); hard(x, P, 3.2, 2, 0.5, 0.55); }
        for (const [x, z, k] of [[-L * 0.3, 2.6, 0.34], [-L * 0.3 + 0.8, 2.8, 0.26], [L * 0.7, 2.7, 0.36]]) box(x, z, k, P);
        for (const x of [-L * 0.62, L * 0.62]) { for (const k of [-1, 1]) drum(x + k * 1.2, P, 7.4, 0.06, 2.2, trim, -4); bit(x, P + 1.9, 7.4, 2.9, 0.62, 0.08, trim, -4); bit(x, P + 1.9, 7.34, 2.7, 0.46, 0.06, WHITE, 0.25); for (let i = 0; i < 6; i++) bit(x + (i - 2.5) * 0.4, P + 1.9, 7.3, 0.24, 0.24 - (i * 7 % 3) * 0.05, 0.03, DARK); }
        // The train: an engine and as many carriages as there's room for. The carriages are open, so you can go straight through
        const paint = q.pick([[0.55, 0.1, 0.1], [0.1, 0.28, 0.2], [0.12, 0.2, 0.42]]), wheels = (x, r = 0.42) => { for (const k of [-1, 1]) { on('cyl', trs(x, 0.28 + r, tz + k * 0.75, 0, Math.PI / 2, 0, r, 0.14, r), IRON, -4); on('cyl', trs(x, 0.28 + r, tz + k * 0.83, 0, Math.PI / 2, 0, r * 0.4, 0.06, r * 0.4), RUST, -4); } };
        const car = (x, len) => {
          const W0 = 2.5, fl = 0.64, H0 = 2.3, half = len / 2, c = paint, cream = [0.86, 0.8, 0.64]; for (const k of [-1, 1]) for (const e of [-0.55, 0.55]) wheels(x + k * (half - 1.7) + e, 0.36); put(x, 0.42, tz, len, fl - 0.42, W0, IRON, -4); bit(x, fl + 0.02, tz, len - 0.1, 0.05, W0 - 0.1, WOOD, -11);
          for (const k of [-1, 1]) {                     // sides, with a wide door in the middle of each, and windows either side
            const z = tz + k * (W0 / 2 - 0.05); for (const e of [-1, 1]) { const a = 1.05, w = half - a, X = x + e * (a + w / 2); put(X, fl, z, w, 0.85, 0.1, c, -12); bit(X, fl + 0.9, z, w, 0.08, 0.15, cream); put(X, fl + 1.75, z, w, H0 - 1.75, 0.1, cream, -11); const n = Math.max(2, Math.round(w / 1.3)); for (let i = 0; i <= n; i++) bit(x + e * (a + i * w / n), fl + 1.32, z, 0.13, 0.9, 0.12, i % n ? cream : c, -5); }
            bit(x, fl + H0 - 0.12, z, 2.1, 0.24, 0.12, cream); for (const e of [-1, 1]) rod([x + e * 1.05, fl, z + k * 0.09], [x + e * 1.05, fl + 1.6, z + k * 0.09], 0.03, [0.85, 0.7, 0.3]); bit(x, 0.42, z + k * 0.2, 1.8, 0.07, 0.36, IRON, -4); if (k < 0) hard(x, 0, z + k * 0.3, 1.8, 0.38, 0.5);
          }
          for (const k of [-1, 1]) for (const e of [-1, 1]) put(x + k * (half - 0.05), fl, tz + e * 0.86, 0.1, H0, 0.7, c, -11); for (const k of [-1, 1]) bit(x + k * (half - 0.05), fl + H0 - 0.15, tz, 0.1, 0.3, 1.1, c);
          on('box', trs(x, fl + H0 + 0.06, tz, 0, 0, 0, len + 0.3, 0.14, W0 + 0.2), dim(roofC, 0.9), -12); on('cyl', trs(x, fl + H0 + 0.02, tz, 0, 0, Math.PI / 2, 0.42, len + 0.1, 1.24), dim(roofC, 0.9), -12); hard(x, fl + H0, tz, len + 0.2, 0.42, W0); cap(x, fl + H0 + 0.36, tz, len - 0.4, 1.2);
          for (const e of [-1, 1]) for (let i = 0; i < 2; i++) { const X = x + e * (2.2 + i * 1.7); if (Math.abs(X - x) > half - 0.8) continue; for (const k of [-1, 1]) { bit(X, fl + 0.45, tz + k * 0.78, 0.9, 0.12, 0.72, [0.2, 0.36, 0.28], -7); bit(X + e * 0.42, fl + 0.75, tz + k * 0.78, 0.12, 0.7, 0.72, [0.2, 0.36, 0.28], -7); hard(X, fl, tz + k * 0.8, 0.9, 0.5, 0.66); } } for (const e of [-1, 0, 1]) on('sphere', trs(x + e * half * 0.6, fl + H0 - 0.1, tz, 0, 0, 0, 0.14, 0.08, 0.14), LAMP, 0.5 + night * 0.45);
        };
        const engine = x => {
          if (city) { const c = paint; put(x, 0.3, tz, 8, 2.85, 2.5, c, -4, 'soft'); bit(x, 1.95, tz, 7.2, 0.9, 2.56, [0.1, 0.14, 0.18], -2); bit(x, 1.1, tz, 8.04, 0.2, 2.56, WHITE); on('soft', trs(x + 4, 1.7, tz, 0, 0, 0.18, 0.5, 2.2, 2.4), c, -4); on('soft', trs(x + 4.24, 2.1, tz, 0, 0, 0.18, 0.1, 0.9, 2.1), [0.08, 0.1, 0.14], -2); for (const k of [-1, 1]) { on('sphere', trs(x + 4.3, 0.95, tz + k * 0.8, 0, 0, 0, 0.12, 0.16, 0.2), WHITE, 0.95); for (const e of [-3, -2.2, 2.2, 3]) wheels(x + e, 0.36); } bit(x, 3.25, tz, 6, 0.24, 1.5, IRON, -4); return; }
          const c = paint, BRASS = [0.85, 0.66, 0.28]; hard(x, 0, tz, 9, 2.6, 2.4); hard(x - 3.2, 2.6, tz, 2.6, 1.1, 2.4);
          on('cyl', trs(x + 1, 1.95, tz, 0, 0, Math.PI / 2, 0.86, 5.6, 0.86), c, -4); for (let i = 0; i < 5; i++) on('cyl', trs(x - 1.2 + i * 1.15, 1.95, tz, 0, 0, Math.PI / 2, 0.885, 0.09, 0.885), BRASS, -4); on('cyl', trs(x + 4, 1.95, tz, 0, 0, Math.PI / 2, 0.92, 0.6, 0.92), IRON, -4); on('cyl', trs(x + 4.32, 1.95, tz, 0, 0, Math.PI / 2, 0.62, 0.1, 0.62), dim(IRON, 1.5), -4);
          drum(x + 3.4, 2.7, tz, 0.26, 1.1, IRON, -4); on('spike', trs(x + 3.4, 4, tz, 0, Math.PI, 0, 0.5, 0.6, 0.5), IRON, -4); on('sphere', trs(x + 1.7, 2.8, tz, 0, 0, 0, 0.4, 0.42, 0.4), BRASS, -4); on('sphere', trs(x + 0.2, 2.78, tz, 0, 0, 0, 0.34, 0.34, 0.34), IRON, -4); on('cyl', trs(x + 4.35, 3, tz, 0, 0, Math.PI / 2, 0.24, 0.3, 0.24), BRASS, -4); on('sphere', trs(x + 4.5, 3, tz, 0, 0, 0, 0.08, 0.2, 0.2), [1, 0.95, 0.8], 0.95);
          bit(x, 0.95, tz, 9, 0.22, 2.1, IRON, -4); bit(x - 3.1, 1.7, tz, 2.5, 1.3, 2.4, c, -4); for (const a of [-1, 1]) for (const b of [-1, 1]) bit(x - 3.1 + a * 1.15, 2.85, tz + b * 1.1, 0.16, 1.2, 0.16, c, -4); bit(x - 3.1, 3.52, tz, 3, 0.16, 2.7, dim(IRON, 1.1), -4); cap(x - 3.1, 3.58, tz, 2.9, 2.6); bit(x - 3.1, 2.42, tz, 2.52, 0.08, 2.44, BRASS, -4);
          for (const e of [-0.9, 0.75, 2.4]) wheels(x + e, 0.68); wheels(x + 3.8, 0.4); wheels(x - 3.2, 0.42); for (const k of [-1, 1]) { rod([x - 0.9, 0.85, tz + k * 0.95], [x + 2.4, 0.85, tz + k * 0.95], 0.06, [0.75, 0.75, 0.78]); on('cyl', trs(x + 3.5, 0.95, tz + k * 1, 0, 0, Math.PI / 2, 0.26, 1, 0.26), c, -4); } for (let i = -3; i <= 3; i++) rod([x + 4.4, 0.95, tz + i * 0.3], [x + 5.3 - Math.abs(i) * 0.16, 0.22, tz + i * 0.2], 0.05, [0.72, 0.14, 0.1]);
        };
        if (city) { car(-5, 11); engine(5.2); } else { car(-15.4, 11.5); car(-3.4, 11.5); engine(7.8); }
        if (!city) {
          const X = L - 2.2, c = dim(STONE, 1.05); for (const k of [-1, 1]) put(X, 0, tz + k * 2.45, 4, 4.6, 1.2, c, -15); put(X, 4, tz, 4, 1.4, 6.1, c, -15); hard(X + 1.6, 0, tz, 0.4, 4, 3.8); on('box', trs(X - 0.4, 2, tz, 0, 0, 0, 0.1, 4, 3.8), [0.012, 0.012, 0.016]); for (let i = 0; i <= 10; i++) { const a = (i / 10 - 0.5) * 2.5; on('soft', trs(X - 2.04, 2.4 + Math.cos(a) * 1.95, tz + Math.sin(a) * 1.95, 0, a, 0, 0.3, 0.55, 0.46), dim(c, i % 2 ? 1.2 : 1.05), -18); } bit(X, 5.45, tz, 4.4, 0.24, 6.6, dim(c, 1.15), -18); cap(X, 5.55, tz, 4.3, 6.5);
          rod([L - 6, 0, tz + 2.5 - 5.2], [L - 6, 5.2, tz + 2.5 - 5.2], 0.09, WHITE); on('soft', trs(L - 6, 4.6, tz - 2.1, 0, 0.5, 0, 0.08, 0.26, 1.3), [0.85, 0.14, 0.1]); on('sphere', trs(L - 6, 4.7, tz - 2.8, 0, 0, 0, 0.13), [1, 0.15, 0.1], 0.95);        // signal
          const w = -L + 5, z = -7.2; for (const a of [-1, 1]) for (const b of [-1, 1]) rod([w + a, 0, z + b], [w + a * 0.8, 3.2, z + b * 0.8], 0.09, WOOD, -5); drum(w, 3.2, z, 1.35, 1.9, WOOD, -11); for (const Y of [3.4, 4.1, 4.8]) drum(w, Y, z, 1.39, 0.08, IRON, -4); on('cone', trs(w, 5.5, z, 0, 0, 0, 1.5, 0.8, 1.5), roofC, -16); rod([w, 3.5, z + 1.2], [w, 3.3, z + 2.6], 0.09, IRON); { const [X1, Z1] = world(w, z); solid({ x: X1, z: Z1, r: 1.1, h: s.y + 5, tall: true }); }
        } else { drum(-10.8, 0, 9.6, 0.09, 4.4, IRON, -4); on('cyl', trs(-10.8, 4.6, 9.6, 0, Math.PI / 2, 0, 0.8, 0.14, 0.8), [0.85, 0.12, 0.12], 0.6); bit(-10.8, 4.6, 9.6, 2.1, 0.36, 0.2, [0.1, 0.2, 0.55], 0.5); for (const x of [6, 9.5]) box(x, 9.8, 0.45); }
      },
      /* ---- out on the road ---- */
      petrol() {
        const c = q.pick([[0.8, 0.14, 0.1], [0.1, 0.42, 0.34], [0.92, 0.55, 0.08]]), old = W.biome === 'desert', G = 4.1; on('box', trs(0, -0.03, 0, 0, 0, 0, s.a * 2, 0.12, s.b * 2), CEMENT.map(v => v * 0.8), -18);
        put(0, G, -3.2, 13, 0.6, 8, WHITE, -18, 'soft'); bit(0, G + 0.3, -3.2, 13.1, 0.3, 8.1, c, 0.15 + night * 0.4); bit(0, G + 0.62, -3.2, 12.4, 0.08, 7.4, dim(CEMENT, 0.8), -10); cap(0, G + 0.6, -3.2, 12.8, 7.8); for (const x of [-4, 0, 4]) for (const z of [-5, -1.6]) bit(x, G - 0.02, z, 1.6, 0.05, 0.5, [1, 0.98, 0.9], 0.45 + night * 0.5);
        for (const x of [-3.6, 3.6]) {                   // two islands, with pumps you can knock over
          put(x, 0, -3.2, 1.2, 0.18, 5, dim(CEMENT, 1.2), -18, 'soft'); for (const z of [-5.2, -1.2]) put(x, 0.1, z, 0.36, G, 0.36, c, -4, 'soft');
          for (const z of [-3.95, -2.45]) loose('light', x, z, 0.45, 1.9, () => { bit(x, 1, z, 0.75, 1.65, 0.6, c, -4); for (const k of [-1, 1]) { bit(x + k * 0.38, 1.35, z, 0.03, 0.5, 0.44, WHITE, 0.25); bit(x + k * 0.4, 1.42, z, 0.03, 0.16, 0.34, DARK); bit(x + k * 0.4, 0.85, z + 0.2, 0.08, 0.3, 0.1, IRON, -4); rod([x + k * 0.42, 0.95, z + 0.2], [x + k * 0.5, 0.35, z], 0.03, DARK, 0); rod([x + k * 0.5, 0.35, z], [x + k * 0.4, 0.6, z - 0.2], 0.03, DARK, 0); } bit(x, 1.95, z, 0.6, 0.3, 0.5, WHITE, 0.3 + night * 0.4); if (old) on('sphere', trs(x, 2.3, z, 0, 0, 0, 0.24), WHITE, 0.7); });
        }
        const z = 5.4, w = 6, h = 3.5; put(0, 0, z, w * 2, h, 5, old ? [0.86, 0.74, 0.56] : WHITE, old ? -10 : -15); bit(0, h - 0.4, z, w * 2 + 0.2, 0.6, 5.2, c, 0.1 + night * 0.35); bit(0, h + 0.1, z, w * 2 + 0.4, 0.2, 5.4, dim(c, 0.6), -5); cap(0, h + 0.15, z, w * 2 + 0.2, 5.2); for (let i = 0; i < 7; i++) bit((i - 3) * 0.6, h - 0.4, z - 2.64, 0.36, 0.34 - (i * 7 % 3) * 0.06, 0.06, WHITE, 0.6);
        bit(-1.6, 1.5, z - 2.52, 7, 1.9, 0.08, [1, 0.9, 0.7], 0.2 + night * 0.65); for (let i = 0; i <= 5; i++) bit(-5.1 + i * 1.4, 1.5, z - 2.57, 0.1, 2, 0.1, IRON, -4); for (const Y of [0.5, 2.5]) bit(-1.6, Y, z - 2.57, 7.1, 0.1, 0.1, IRON, -4); for (let i = 0; i < 12; i++) bit(-4.8 + i * 0.58, 0.95 + (i % 2) * 0.55, z - 2.58, 0.34, 0.4, 0.02, hsl(q(0, 1), 0.7, 0.5)); bit(3.4, 1.25, z - 2.53, 1.4, 2.4, 0.1, [0.1, 0.13, 0.16], -2); for (const k of [-1, 1]) bit(3.4 + k * 0.74, 1.25, z - 2.56, 0.12, 2.5, 0.14, IRON, -4);
        put(5, 0, z - 3.1, 0.9, 1.9, 0.8, [0.75, 0.1, 0.12], -4, 'soft'); bit(5, 1.1, z - 3.52, 0.7, 1.2, 0.04, [1, 0.9, 0.85], 0.7); for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) on('cyl', trs(-5.3 + i * 0.75, 0.15 + j * 0.2, z - 3.2, 0, 0, 0, 0.34, 0.18, 0.34), DARK, -7);       // drinks machine, and tyres
        for (const k of [-1, 1]) drum(s.a - 1.6 + k * 0.7, 0, -s.b + 1, 0.09, 6.2, IRON, -4); bit(s.a - 1.6, 6.4, -s.b + 1, 2.6, 1.5, 0.3, c, 0.3 + night * 0.5); for (let i = 0; i < 3; i++) { bit(s.a - 1.6, 5.2 - i * 0.5, -s.b + 1, 2.2, 0.42, 0.24, WHITE, 0.35); for (let k = 0; k < 4; k++) for (const e of [-1, 1]) bit(s.a - 1.6 + (k - 1.5) * 0.4, 5.2 - i * 0.5, -s.b + 1 + e * 0.13, 0.2, 0.26, 0.02, DARK); } on('sphere', trs(s.a - 1.6, 6.4, -s.b + 1, 0, 0, 0, 0.55, 0.55, 0.24), WHITE, 0.7); { const [X, Z] = world(s.a - 1.6, -s.b + 1); solid({ x: X, z: Z, r: 0.8, h: s.y + 6.5, tall: true }); }
        barrel(-8.5, 3.4, c); barrel(-7.7, 3.8, RUST); box(8.6, 4.4, 0.5); if (old) { const [x, y] = [9.4, 0]; for (let i = 0; i < 5; i++) bit(x, y + 0.9, 7 - i * 0.5, 0.1, 1.8, 0.1, WOOD, -5); }
      },
      /* ---- old stones ---- */
      temple() {
        const c = W.biome === 'desert' ? [0.84, 0.64, 0.42] : [0.52, 0.54, 0.44], green = W.biome !== 'desert', T = [[11, 1.8], [8.6, 1.8], [6.2, 1.8]], glow = green ? [0.3, 1, 0.6] : [1, 0.65, 0.2]; let y = 0;
        T.forEach(([h, t], j) => { put(0, y, 0, h * 2, t, h * 2, shade(c, 0.94, 1.04), -15); bit(0, y + t - 0.12, 0, h * 2 + 0.3, 0.3, h * 2 + 0.3, dim(c, 1.12), -18); bit(0, y + 0.2, 0, h * 2 + 0.24, 0.4, h * 2 + 0.24, dim(c, 0.8), -18);
          for (const [f, o] of [[0, 0], [1, 0], [2, 0], [3, 0]]) for (let i = -3; i <= 3; i++) { const P = mul(trs(0, y + t * 0.52, 0, f * Math.PI / 2), trs(i * h * 0.27, 0, h + 0.03)); if (Math.abs(i) < 2 && !(f % 2)) continue; on('soft', mul(P, trs(0, 0, 0, 0, 0, 0, h * 0.2, 0.85, 0.1)), dim(c, 0.86), -18); on('soft', mul(P, trs(0, 0, 0.06, 0, 0, 0.785, 0.36, 0.36, 0.06)), (i + j) % 3 ? dim(c, 1.2) : glow, (i + j) % 3 ? -18 : 0.6); } y += t; });
        const steps = 18, rise = y / steps, deep = 7.4 / steps; for (const k of [-1, 1]) { for (let i = 0; i < steps; i++) { const z = k * (6.2 + 7.4 - (i + 0.5) * deep); put(0, 0, z, 3.8, (i + 1) * rise, deep + 0.02, shade(c, 0.95, 1.1), -18); } for (const e of [-1, 1]) for (let i = 0; i < 3; i++) { const z = k * (6.2 + 7.4 * (1 - (i + 0.5) / 3)); put(e * 2.2, 0, z, 0.7, (i + 1) * y / 3 + 0.35, 7.4 / 3, dim(c, 0.92), -15, 'soft'); on('sphere', trs(e * 2.2, (i + 1) * y / 3 + 0.62, z, 0, 0, 0, 0.26), glow, 0.35 + night * 0.4); } }
        for (const a of [-1, 1]) for (const b of [-1, 1]) { put(a * 3.4, y, b * 3.4, 1, 0.4, 1, c, -18, 'soft'); drum(a * 3.4, y + 0.4, b * 3.4, 0.36, 3, dim(c, 1.08), -15); hard(a * 3.4, y, b * 3.4, 0.74, 3.4, 0.74); bit(a * 3.4, y + 3.5, b * 3.4, 1, 0.3, 1, c, -18); } put(0, y + 3.6, 0, 8.4, 0.55, 8.4, c, -15); put(0, y + 4.15, 0, 5.8, 0.7, 5.8, dim(c, 1.06), -15); on('spike', trs(0, y + 5.6, 0, 0, 0, 0, 0.7, 1.6, 0.7), glow, 0.8); cap(0, y + 4.85, 0, 5.4, 5.4);
        for (const a of [-1, 1]) { put(a * 1.9, y, 0, 0.7, 0.9, 1.6, dim(c, 0.85), -18, 'soft'); on('sphere', trs(a * 1.9, y + 1.1, 0, 0, 0, 0, 0.3, 0.36, 0.3), glow, 0.85); } s.deck.y = s.y + y; s.deck.ex = s.deck.ez = 5.4;
        if (green) for (let i = 0; i < 34; i++) { const f = q.int(0, 3), j = q.int(0, 2), h = T[j][0], M = mul(trs(0, (j + 1) * 1.8, 0, f * Math.PI / 2), trs(q(-0.95, 0.95) * h, q(-0.6, 0.1), h + 0.05)); on('leafyFar', mul(M, trs(0, 0, 0, i, 0, 0, q(0.4, 0.9), q(0.3, 0.7), 0.24)), shade(W.leaf, 0.7, 1.2), -13); }
        for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + 0.35, x = Math.cos(a) * 13, z = Math.sin(a) * 13; if (Math.abs(x) < 3 || Math.abs(x) > 11.6) continue; on('rock', trs(x, 0.1, z, i, 0.2, 0, q(0.4, 0.8)), shade(c), -18); }
      },
      castle() {
        const c = dim(STONE, 1.05), H = 11, block = (x, z, w, d, h) => { put(x, 0, z, w, h, d, shade(c, 0.93, 1.05), -15); const along = w > d, l = Math.max(w, d); for (let i = 0; i < l / 1.1 - 0.5; i++) { const u = -l / 2 + 0.55 + i * 1.1; if (i % 2 && q.chance(0.85)) bit(x + (along ? u : 0), h + 0.25, z + (along ? 0 : u), along ? 0.8 : d, 0.6, along ? d : 0.8, shade(c), -18); if (q.chance(0.5)) bit(x + (along ? u : 0), q(0.4, h - 0.4), z + (along ? 0 : u), along ? 0.9 : d + 0.12, 0.4, along ? d + 0.12 : 0.9, shade(c, 0.8, 1.2), -18); } for (let i = 0; i < 4; i++) on('leafyFar', trs(x + (along ? q(-0.45, 0.45) * w : (i % 2 ? 1 : -1) * w * 0.55), q(0.2, h), z + (along ? (i % 2 ? 1 : -1) * d * 0.55 : q(-0.45, 0.45) * d), i, 0, 0, q(0.4, 0.8), q(0.4, 0.9), along ? 0.25 : 0.5), shade(W.leaf, 0.7, 1.1), -13); };
        for (const k of [-1, 1]) for (const e of [-1, 1]) { block(e * 6.2, k * H, 6.6, 1.1, k < 0 ? 3.4 : q(1.6, 4)); block(k * H, e * 6.2, 1.1, 6.6, q(1.4, 4)); }
        for (const a of [-1, 1]) for (const b of [-1, 1]) {                  // corner towers, some of them half down
          const h = a > 0 && b < 0 ? 7.4 : q(3, 6), x = a * H, z = b * H; drum(x, 0, z, 2.1, h, c, -15); drum(x, 0, z, 2.35, 0.7, dim(c, 0.85), -18); drum(x, h - 0.3, z, 2.3, 0.4, dim(c, 1.12), -18); for (let i = 0; i < 9; i++) if (h > 7 || q.chance(0.55)) { const t = i / 9 * TAU; on('soft', trs(x + Math.sin(t) * 1.95, h + 0.4, z + Math.cos(t) * 1.95, t, 0, 0, 0.75, 0.75, 0.5), shade(c), -18); }
          const [X, Z] = world(x, z); solid({ x: X, z: Z, r: 2.15 * K, h: s.y + (h + 0.1) * K }); for (let i = 0; i < 3; i++) { const t = Math.atan2(-a, -b) + (i - 1) * 0.9; on('soft', trs(x + Math.sin(t) * 2.08, h * 0.55, z + Math.cos(t) * 2.08, t, 0, 0, 0.22, 1, 0.12), DARK); } if (h > 7) { rod([x, h, z], [x, h + 3.4, z], 0.06, WOOD, -5); bit(x + 0.75, h + 2.9, z, 1.4, 0.8, 0.04, [0.6, 0.1, 0.12], -7); }
        }
        // Along the back wall, steps up to a walkway
        for (const e of [-1, 1]) { put(e * 6.2, 2.3, -H + 1.25, 6.6, 0.28, 1.4, WOOD, -11); for (const u of [3.6, 6.2, 8.8]) put(e * u, 0, -H + 1.8, 0.24, 2.3, 0.24, WOOD, -5); } put(0, 2.3, -H + 1.25, 5.8, 0.28, 1.4, WOOD, -11); for (let i = 0; i < 13; i++) put(-2.4 - (12 - i) * 0.34, 0, -H + 2.7, 0.36, (i + 1) * 0.198, 1.3, shade(c), -18);
        block(0, -H, 5.8, 1.1, 3.4); block(-H, 0, 1.1, 5.8, 2.6); for (let i = 0; i < 9; i++) { const z = q(-2.8, 2.8), r = q(0.35, 0.75), x = H + q(-0.7, 0.7), [X, Z] = world(x, z); on('rock', trs(x, r * 0.3, z, i, 0, 0, r), shade(c), -18); solid({ x: X, z: Z, r: r * 0.8 * K, h: s.y + r * 0.95 * K }); }       // one side's come down altogether
        // Gate arch at the front, a well in the yard, fallen stones
        for (const e of [-1, 1]) put(e * 2.55, 0, H, 0.9, 4.3, 1.5, c, -15, 'soft'); put(0, 4.1, H, 6, 0.9, 1.4, dim(c, 1.05), -15, 'soft'); for (let i = -2; i <= 2; i++) if (i & 1 || !i) bit(i * 1.1, 5.25, H, 0.7, 0.6, 1.4, shade(c), -18); for (let i = -4; i <= 4; i++) on('coneFar', trs(i * 0.44, 3.7, H, 0, Math.PI, 0, 0.07, 0.8, 0.07), IRON, -4);
        for (let i = 0; i < 12; i++) { const t = i / 12 * TAU; on('soft', trs(-4.5 + Math.sin(t) * 1.05, 0.4, 1 + Math.cos(t) * 1.05, t, 0, 0, 0.55, 0.85, 0.32), shade(c), -18); } drum(-4.5, 0.05, 1, 0.9, 0.3, [0.04, 0.1, 0.13], -2); for (const k of [-1, 1]) rod([-4.5 + k * 1.05, 0.7, 1], [-4.5 + k * 1.05, 2.1, 1], 0.06, WOOD, -5); for (const k of [-1, 1]) bit(-4.5, 2.35, 1 + k * 0.42, 2.7, 0.08, 1.05, dim(WOOD, 0.8), -16, 0, k * 0.55); { const [X, Z] = world(-4.5, 1); solid({ x: X, z: Z, r: 1.2 * K, h: s.y + 0.85 * K }); }
        for (let i = 0; i < 14; i++) { const x = q(-9, 9), z = q(-7, 9); on('soft', trs(x, 0.1, z, q(0, 3), q(-0.3, 0.3), q(-0.3, 0.3), q(0.4, 0.9), q(0.3, 0.5), q(0.4, 0.7)), shade(c), -18); } for (let i = 0; i < 44; i++) on('grass', trs(q(-9.5, 9.5), -0.03, q(-7, 9.5), q(0, 6), 0, 0, 1, q(0.4, 0.8), 1), shade(W.leaf, 0.9, 1.4), -13); fire(5, 3.5);
      },
      /* ---- one careful owner ---- */
      wreck() {
        const c = [0.72, 0.74, 0.76], stripe = q.pick([[0.8, 0.16, 0.1], [0.14, 0.32, 0.6], [0.9, 0.6, 0.1]]), R0 = 1.55, tube = (M, l, r1 = R0) => { on('cyl', mul(M, trs(0, 0, 0, 0, 0, Math.PI / 2, r1, l, r1)), c, -4); for (let i = 0; i <= Math.round(l / 1.2); i++) on('cyl', mul(M, trs(-l / 2 + i * l / Math.round(l / 1.2), 0, 0, 0, 0, Math.PI / 2, r1 * 1.012, 0.05, r1 * 1.012)), dim(c, 0.72), -4); for (const k of [-1, 1]) { on('soft', mul(M, trs(0, -0.1, k * r1, 0, 0, 0, l * 0.98, 0.26, 0.05)), stripe, -4); for (let i = 0; i < l / 0.95 - 1; i++) on('soft', mul(M, trs(-l / 2 + 0.8 + i * 0.95, 0.42, k * r1 * 0.965, 0, 0, 0, 0.36, 0.44, 0.08)), DARK, -2); } };
        const A1 = trs(5.4, 1.25, 0, 0.1, 0, -0.05); tube(A1, 8); on('sphere', mul(A1, trs(4, 0, 0, 0, 0, 0, 1.7, R0, R0)), c, -4); for (const k of [-1, 1]) on('soft', mul(A1, trs(4.6, 0.72, k * 0.5, k * -0.35, 0, -0.5, 0.9, 0.5, 0.8)), DARK, -2); on('cyl', mul(A1, trs(-4.02, 0, 0, 0, 0, Math.PI / 2, R0 * 0.93, 0.06, R0 * 0.93)), DARK); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; on('coneFar', mul(A1, trs(-4.2, Math.sin(a) * R0 * 0.96, Math.cos(a) * R0 * 0.96, 0, 0, Math.PI / 2, 0.16, q(0.4, 1.1), 0.05)), dim(c, 0.6), -4); }
        const B1 = trs(-7.6, 1.3, 1.6, -0.35, 0, 0.13); tube(B1, 6, R0 * 0.94); on('spike', mul(B1, trs(-4.6, 0.25, 0, 0, 0, Math.PI / 2, R0 * 0.94, 3.4, R0 * 0.94)), c, -4); on('soft', mul(B1, trs(-5, 2.2, 0, 0, 0, 0.35, 1.6, 3.2, 0.16)), stripe, -4); on('soft', mul(B1, trs(-5.2, 0.8, 0, 0, 0, 0, 1.3, 0.12, 5.6)), c, -4); on('cyl', mul(B1, trs(3.02, 0, 0, 0, 0, Math.PI / 2, R0 * 0.88, 0.06, R0 * 0.88)), DARK);
        hard(5.6, 0, 0, 10.4, 2.5, 2.7); hard(-7.4, 0, 1.6, 6.6, 2.4, 3); hard(-11.6, 0, 3, 2.6, 2.2, 1.6);
        const wing = (M, l) => { on('soft', mul(M, trs(0, 0, 0, 0, 0, 0, 2.7, 0.3, l)), c, -4); on('soft', mul(M, trs(1.2, 0, 0, 0, 0, 0, 0.5, 0.36, l)), dim(c, 0.8), -4); on('soft', mul(M, trs(0, 0.02, l * 0.36, 0, 0, 0, 2.74, 0.32, 0.7)), stripe, -4); on('cyl', mul(M, trs(1.3, -0.15, 0.4, 0, 0, Math.PI / 2, 0.6, 2.2, 0.6)), dim(c, 0.9), -4); on('sphere', mul(M, trs(2.5, -0.15, 0.4, 0, 0, 0, 0.5, 0.35, 0.35)), stripe, -4); for (let i = 0; i < 3; i++) on('soft', mul(M, mul(trs(2.55, -0.15, 0.4, 0, i * TAU / 3), trs(0, 0.75, 0, 0.5, 0, i === 1 ? 0.7 : 0, 0.06, 1.4, 0.2))), IRON, -4); };
        wing(trs(5, 0.75, 5, 0.06, 0.1, 0), 7); hard(5, 0, 5, 2.9, 0.95, 6.8); wing(mul(trs(-1.5, 0.9, -5.6, Math.PI + 0.5, -0.12, 0.1), trs(0, 0, 0)), 5.6); { const [X, Z] = world(-1.5, -5.6); solid({ x: X, z: Z, r: 1.9 * K, h: s.y + 1.05 * K }); }
        for (let i = 0; i < 16; i++) on('soft', trs(q(-10, 10), 0.06, q(-7, 7), q(0, 6), q(-0.3, 0.3), q(-0.3, 0.3), q(0.4, 1.3), 0.04, q(0.3, 0.9)), shade(c, 0.6, 1), -4); for (let i = 0; i < 5; i++) { const x = -4.6 + i * 1.5; on('sphere', trs(x, 0, 0.6, 0, 0, 0, 1.5, 0.07, 0.9), [0.16, 0.14, 0.13]); } for (const x of [-2.4, -1.4]) { bit(x, 0.45, 2.2, 0.5, 0.14, 0.5, [0.2, 0.32, 0.5], -7, x); bit(x - 0.24, 0.8, 2.2, 0.12, 0.8, 0.5, [0.2, 0.32, 0.5], -7, x); }
        box(-3, 3.8, 0.5); box(1, -3.4, 0.45); box(0, 6.8, 0.55); barrel(-4.4, -3.2, [0.7, 0.16, 0.1]); if (arctic) { for (const [x, y, z, w, d] of [[5.4, 2.75, 0, 3.6, 0.9], [-7.4, 2.7, 1.5, 2.8, 0.8], [5, 0.95, 5, 1.2, 2.8]]) on('sphere', trs(x, y, z, 0, 0, 0, w, 0.16, d), TOP); for (let i = 0; i < 8; i++) on('sphere', trs(q(-9, 10), 0, q(-1.8, 1.8), 0, 0, 0, q(1.2, 2.2), 0.35, q(1, 1.6)), TOP); } else for (let i = 0; i < 14; i++) on('grass', trs(q(-11, 11), -0.03, q(-7, 7), i, 0, 0, 1.1, 0.7, 1.1), W.biome === 'desert' ? [0.78, 0.62, 0.34] : shade(W.leaf, 0.9, 1.4), -13);
      },
      tower() {
        const H = 5.4, c = { arctic: [0.5, 0.38, 0.28], tropics: [0.66, 0.52, 0.34] }[W.biome] || [0.4, 0.28, 0.19], hw = 2.7, zc = -2.6, roofC = W.biome === 'tropics' ? [0.72, 0.58, 0.32] : arctic ? [0.3, 0.3, 0.34] : [0.3, 0.42, 0.28];
        for (const a of [-1, 1]) for (const b of [-1, 1]) { rod([a * 3, -0.4, zc + b * 3], [a * hw * 0.9, H + 3, zc + b * hw * 0.9], 0.16, c, -14); const [X, Z] = world(a * 2.9, zc + b * 2.9); solid({ x: X, z: Z, r: 0.25, h: s.y + H }); drum(a * 3, -0.2, zc + b * 3, 0.45, 0.5, STONE, -18); }
        for (const Y of [0.3, 2.7]) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { if (b > 0) continue; const w = 2.95 - Y * 0.04; for (const k of [-1, 1]) rod(a ? [a * w, Y, zc + k * w] : [k * w, Y, zc + b * w], a ? [a * w * 0.97, Y + 2.3, zc - k * w] : [-k * w, Y + 2.3, zc + b * w * 0.97], 0.07, dim(c, 0.85), -5); }
        put(0, H - 0.26, zc, hw * 2 + 0.4, 0.26, hw * 2 + 0.4, c, -11); for (let i = -7; i <= 7; i++) bit(i * 0.38, H + 0.01, zc, 0.34, 0.05, hw * 2 + 0.3, shade(c, 1, 1.25), -5);
        for (const [x, z, w, d] of [[-hw, 0, 0.1, hw * 2], [hw, 0, 0.1, hw * 2], [0, -hw, hw * 2, 0.1], [-hw * 0.65, hw, hw * 0.7, 0.1], [hw * 0.65, hw, hw * 0.7, 0.1]]) { hard(x, H, zc + z, w, 1, d); for (const Y of [0.5, 1]) bit(x, H + Y, zc + z, w, 0.09, d, c, -5); const l = Math.max(w, d), n = Math.round(l / 0.45); for (let i = 0; i <= n; i++) bit(x + (w > d ? (i / n - 0.5) * l : 0), H + 0.5, zc + z + (w > d ? 0 : (i / n - 0.5) * l), 0.06, 1, 0.06, c, -5); }
        for (const k of [-1, 1]) { on('box', trs(0, H + 3.45, zc + k * 1.6, 0, k * 0.5, 0, hw * 2 + 1.3, 0.16, 3.8), roofC, W.biome === 'tropics' ? -7 : -16); if (arctic) on('soft', trs(0, H + 3.6, zc + k * 1.6, 0, k * 0.5, 0, hw * 2 + 1.2, 0.2, 3.7), TOP); } hard(0, H + 2.75, zc, hw * 2 + 1, 0.5, hw * 2 + 0.8); hard(0, H + 3.25, zc, hw * 2 + 1, 0.8, 2); lamp(0, H + 2.3, zc); rod([0, H + 2.4, zc], [0, H + 4, zc], 0.02, IRON);
        const n = 18, l = 0.41, z1 = zc + hw + 0.2; for (let i = 0; i < n; i++) { const Y = (i + 1) * H / n, z = z1 + (n - i - 0.5) * l; put(0, Y - 0.16, z, 1.7, 0.16, l + 0.02, shade(c, 1, 1.2), -5); } const za = z1 + n * l; for (const k of [-1, 1]) { rod([k * 0.88, 0, za], [k * 0.88, H - 0.1, z1], 0.1, c, -5); rod([k * 0.88, 1, za], [k * 0.88, H + 1, z1], 0.05, c, -5); for (let i = 0; i < 6; i++) { const t = i / 5; rod([k * 0.88, H * (1 - t), lerp(z1, za, t)], [k * 0.88, H * (1 - t) + 1, lerp(z1, za, t)], 0.05, c, -5); } }
        s.deck.y = s.y + H + 0.04; { const [x, z] = world(0, zc); Object.assign(s.deck, { x, z, ex: hw + 0.9, ez: hw + 0.9 }); }
        box(1.6, -0.8, 0.5); barrel(-1.4, -1.4); put(1.8, H, zc - 1.8, 0.9, 0.9, 0.9, WOOD, -5, 'soft'); on('cyl', trs(1.8, H + 1.1, zc - 1.8, 0.6, 1.2, 0, 0.12, 0.7, 0.12), [0.85, 0.66, 0.28], -4);
      },
      /* ---- city blocks ---- */
      crane() {
        const F = 3.2, c = CEMENT, w = 5, YEL = [0.95, 0.68, 0.08], cx = -2.5, cz = -2; on('box', trs(0, -0.02, 0, 0, 0, 0, 24, 0.12, 24), [0.42, 0.35, 0.27], -15);
        for (let k = 1; k <= 3; k++) { put(cx, k * F - 0.28, cz, w * 2, 0.28, w * 2, shade(c), -18); for (const a of [-1, 1]) for (const b of [-1, 1]) if (k < 3 || a * b < 0) for (let i = 0; i < 4; i++) rod([cx + a * 4.5 + (i % 2) * 0.16, k * F, cz + b * 4.5 + (i >> 1) * 0.16], [cx + a * 4.5 + (i % 2) * 0.16, k * F + (k === 3 ? 1 : 0.2), cz + b * 4.5 + (i >> 1) * 0.16], 0.02, RUST); }
        for (let k = 0; k < 3; k++) for (const a of [-1, 0, 1]) for (const b of [-1, 1]) put(cx + a * 4.5, k * F, cz + b * 4.5, 0.5, F - 0.28, 0.5, shade(c, 0.9, 1), -18);
        for (let k = 0; k < 3; k++) for (let i = 0; i < 11; i++) put(cx + w + 0.75, k * F + (i + 1) * F / 11 - 0.24, cz - 2.6 + i * 0.38, 1.5, 0.24, 0.4, dim(c, i % 2 ? 0.8 : 0.92), -18);      // a flight up the side to each floor
        for (let k = 1; k <= 3; k++) { put(cx + w + 0.75, k * F - 0.24, cz + 2.4, 1.5, 0.24, 1.6, dim(c, 0.86), -18); if (k < 3) put(cx + w + 0.75, k * F - 0.24, cz - 3.55, 1.5, 0.24, 1.52, dim(c, 0.86), -18); for (const [x, z, a, d] of [[0, -w, w * 2, 0.05], [-w, 0, 0.05, w * 2]]) { for (const Y of [0.5, 1]) bit(cx + x, k * F + Y, cz + z, a, 0.05, d, YEL, -4); hard(cx + x, k * F, cz + z, a, 0.9, d); for (let i = 0; i <= 4; i++) bit(cx + (d < a ? -w + i * w / 2 : x), k * F + 0.5, cz + (d < a ? z : -w + i * w / 2), 0.05, 1, 0.05, YEL, -4); } }
        // Scaffolding and netting on the front
        for (let i = 0; i <= 5; i++) { const x = cx - w + i * 2; for (const z of [cz + w + 0.3, cz + w + 1.4]) rod([x, 0, z], [x, 9.8, z], 0.05, [0.6, 0.62, 0.65]); for (const Y of [2.1, 4.2, 6.3, 8.4]) rod([x, Y, cz + w + 0.3], [x, Y, cz + w + 1.4], 0.04, [0.6, 0.62, 0.65]); } for (const Y of [2.1, 5.3, 8.5]) { put(cx, Y, cz + w + 0.85, w * 2 + 0.2, 0.08, 1.2, WOOD, -11); rod([cx - w, Y + 1, cz + w + 1.4], [cx + w, Y + 1, cz + w + 1.4], 0.04, [0.6, 0.62, 0.65]); } on('box', trs(cx - 2, 6.9, cz + w + 1.46, 0, 0, 0, 5.6, 3, 0.02), [0.15, 0.5, 0.3], -7);
        // The crane itself
        const mx = 9.5, mz = -9, top = Math.min(27, W.lid(s.x, s.z) - 14); put(mx, 0, mz, 3, 0.7, 3, dim(c, 0.8), -18, 'soft'); hard(mx, 0, mz, 1.5, top, 1.5); for (const a of [-1, 1]) for (const b of [-1, 1]) on('box', trs(mx + a * 0.65, top / 2, mz + b * 0.65, 0, 0, 0, 0.16, top, 0.16), YEL, -4);
        for (let i = 0, n = Math.round(top / 1.4); i < n; i++) { const y0 = 0.7 + i * (top - 0.7) / n, y1 = 0.7 + (i + 1) * (top - 0.7) / n, k = i % 2 ? 1 : -1; for (const e of [-1, 1]) { rod([mx + k * 0.65, y0, mz + e * 0.65], [mx - k * 0.65, y1, mz + e * 0.65], 0.05, YEL); rod([mx + e * 0.65, y0, mz + k * 0.65], [mx + e * 0.65, y1, mz - k * 0.65], 0.05, YEL); } }
        const M = trs(mx, top, mz, Math.atan2(cx - mx, cz - mz)), J = (mesh, m, col, e = -4) => on(mesh, mul(M, m), col, e); J('soft', trs(0, 0.9, 0.9, 0, 0, 0, 1.5, 1.8, 1.5), YEL); J('soft', trs(0, 1.1, 1.5, 0, 0, 0, 1.3, 1, 0.4), [0.1, 0.14, 0.2], -2); for (const k of [-1, 1]) J('box', trs(k * 0.5, 2, 6, 0, 0, 0, 0.14, 0.14, 24), YEL); J('box', trs(0, 3, 6, 0, 0, 0, 0.14, 0.14, 24), YEL); for (let i = 0; i < 17; i++) for (const k of [-1, 1]) J('cyl', between([k * 0.5, 2, -6 + i * 1.41], [0, 3, -5.3 + i * 1.41], 0.04), YEL);
        J('soft', trs(0, 1.4, -5, 0, 0, 0, 1.6, 2, 1.8), dim(c, 0.8), -18); J('cyl', between([0, 2, 0], [0, 5.6, 0], 0.12), YEL); J('cyl', between([0, 5.6, 0], [0, 3, 12], 0.03), IRON); J('cyl', between([0, 5.6, 0], [0, 3, -5.4], 0.03), IRON); J('cyl', between([0, 2, 13], [0, -7, 13], 0.03), IRON); J('soft', trs(0, -7.5, 13, 0.3, 0, 0, 0.5, 0.3, 3.6), RUST); J('sphere', trs(0, 5.7, 0, 0, 0, 0, 0.16), [1, 0.2, 0.12], 0.95); s.deck.y = s.y + F * 3; Object.assign(s.deck, { ex: 6.4, ez: 6.4 });
        put(8.6, 0, 6.6, 2.6, 2.6, 6, [0.16, 0.36, 0.55], -12); for (const z of [5, 8]) bit(7.28, 1.6, z, 0.05, 0.8, 1.1, LAMP, night * 0.8); bit(7.27, 1.1, 6.6, 0.05, 2, 0.9, dim(IRON, 1.3), -4);        // site office
        for (let i = 0; i < 4; i++) rod([-9 + (i % 2) * 0.7, 0.3 + (i >> 1) * 0.55, 6.5], [-9 + (i % 2) * 0.7, 0.3 + (i >> 1) * 0.55, 11], 0.3, dim(c, 0.9), -18); hard(-8.65, 0, 8.75, 1.4, 1.1, 4.5); box(2, 9.4, 0.6); box(3.6, 9, 0.5); barrel(0.4, 8.6, YEL);
        for (let i = 0; i < 6; i++) for (const k of [-1, 1]) if (i !== 2 && i !== 3) loose('light', -10 + i * 4, k * 11.6, 0.6, 1.1, () => { const x = -10 + i * 4, z = k * 11.6; bit(x, 0.85, z, 1.9, 0.3, 0.08, WHITE); for (let j = -2; j <= 2; j++) bit(x + j * 0.4, 0.85, z, 0.2, 0.31, 0.09, [0.85, 0.14, 0.1], 0, 0, 0, 0.3); for (const e of [-1, 1]) bit(x + e * 0.8, 0.45, z, 0.08, 0.9, 0.4, IRON, -4); });
      },
      carpark() {
        const { floor: F, side, mid, run, decks, half: H } = PARK, c = [0.6, 0.6, 0.58], YEL = [0.95, 0.72, 0.1], BLUE = [0.1, 0.28, 0.6], lane = H - side, end = H - run, tar = [0.3, 0.31, 0.33];
        on('box', trs(0, -0.02, 0, 0, 0, 0, 24, 0.12, 24), tar, -18);
        for (let k = 1; k <= decks; k++) {               // each deck: the parking side, and a landing at either end of the ramp
          const y = k * F - 0.3; put((side - H) / 2, y, 0, side + H, 0.3, H * 2, c, -18); for (const e of [-1, 1]) put(side + lane / 2, y, e * (run + end / 2), lane, 0.3, end, c, -18); on('box', trs((side - H) / 2, k * F + 0.004, 0, 0, 0, 0, side + H - 0.5, 0.012, H * 2 - 0.5), tar, -18);
        }
        for (let k = 0; k < decks; k++) {                // ramps: one smooth slab to look at, made of steps too small to feel
          const n = 48, a = Math.atan2(F, run * 2), y = k * F; for (let i = 0; i < n; i++) hard(side + lane / 2, y + (i + 1) * F / n - 0.3, -run + (i + 0.5) * run * 2 / n, lane, 0.3, run * 2 / n + 0.02);
          on('box', trs(side + lane / 2, y + F / 2 - 0.13, 0, 0, -a, 0, lane, 0.3, hypot(F, run * 2) + 0.1), dim(c, 0.86), -18); for (let i = 0; i < 6; i++) { const t = (i + 0.5) / 6, z = -run + t * run * 2; for (const e of [-1, 1]) on('soft', trs(mid + e * 0.36, y + t * F + 0.045, z, e * -0.7, -a, 0, 0.16, 0.03, 1.1), YEL); }
        }
        for (let k = 0; k <= decks; k++) {
          const y = k * F, rail = (x, z, w, d) => { put(x, y, z, w, 0.95, d, dim(c, 1.1), -18); bit(x, y + 1, z, w + 0.06, 0.1, d + 0.06, k ? BLUE : IRON, -4); };
          if (k) { rail(0, -H + 0.12, H * 2, 0.24); rail(0, H - 0.12, H * 2, 0.24); } rail(-H + 0.12, 0, 0.24, H * 2 - 0.5); rail(H - 0.12, 0, 0.24, H * 2 - 0.5);
          if (k) put(side - 0.1, y, 0, 0.2, 0.8, run * 2, dim(c, 1.05), -18);
          for (let i = 0; i < 7; i++) for (const e of [-1, 1]) bit(e < 0 ? -H + 2.7 : side - 2.9, y + (k ? 0.02 : 0.05), -7.8 + i * 2.6, 4.6, 0.014, 0.1, WHITE);        // bays
          for (const e of [-1, 1]) bit(-2.6, y + (k ? 0.02 : 0.05), e * 4, 0.16, 0.014, 2, WHITE);
          if (k === decks) break;
          for (const x of [-H + 0.4, -2.6, side - 0.35, H - 0.4]) for (const z of [-H + 0.4, -3.7, 3.7, H - 0.4]) { if (x === -2.6 && Math.abs(z) > 5) continue; put(x, y, z, 0.55, F - 0.3, 0.55, dim(c, 0.95), -18); bit(x, y + 0.7, z, 0.58, 0.5, 0.58, YEL, -4); }
          for (const x of [-7, 1.6]) for (const z of [-5.6, 0, 5.6]) { bit(x, y + F - 0.36, z, 0.24, 0.1, 1.7, [0.95, 1, 1], 0.55 + night * 0.4); } if (!k) for (const e of [-1, 1]) { bit(-3, F - 0.05, e * (H + 0.12), 9, 0.7, 0.14, BLUE, 0.12 + night * 0.3); for (let i = 0; i < 8; i++) bit(-6 + i * 0.85, F - 0.05, e * (H + 0.2), 0.5, 0.36 - (i * 5 % 3) * 0.05, 0.05, WHITE, 0.6); bit(0, 2.35, e * (H - 0.6), 8, 0.16, 0.1, YEL, -4); }
        }
        on('soft', trs(-H - 0.15, F * 2.2, 0, 0, 0, 0, 0.3, 3.4, 3.4), BLUE, 0.25 + night * 0.4); { const X = -H - 0.33; bit(X, F * 2.2, -0.6, 0.06, 2.4, 0.5, WHITE, 0.8); bit(X, F * 2.2 + 0.95, 0.15, 0.06, 0.5, 1.2, WHITE, 0.8); bit(X, F * 2.2 + 0.05, 0.15, 0.06, 0.5, 1.2, WHITE, 0.8); bit(X, F * 2.2 + 0.5, 0.65, 0.06, 1.2, 0.5, WHITE, 0.8); }       // the big P
        for (const e of [-1, 1]) loose('light', 5.2 * e - 3, -H - 0.9, 0.35, 1.2, () => { const x = 5.2 * e - 3, z = -H - 0.9; bit(x, 0.6, z, 0.4, 1.15, 0.36, YEL, -4); bit(x, 0.95, z - 0.2, 0.26, 0.26, 0.03, [0.5, 0.9, 1], 0.7); });
        for (const [x, z] of [[-9, 0], [3, 0]]) { const X = x, Y = decks * F; drum(X, Y, z, 0.07, 3.6, IRON, -4); for (const k of [-1, 1]) { bit(X + k * 0.6, Y + 3.6, z, 1, 0.12, 0.3, IRON, -4); bit(X + k * 0.7, Y + 3.52, z, 0.7, 0.06, 0.24, LAMP, 0.4 + night * 0.55); } const [wx, wz] = world(X, z); solid({ x: wx, z: wz, r: 0.12, h: s.y + Y + 3.6, lo: s.y + Y }); }
        s.deck.y = s.y + decks * F; Object.assign(s.deck, { ex: H, ez: H });
      },
      court() {
        const g = q.pick([[0.2, 0.42, 0.5], [0.5, 0.24, 0.2], [0.24, 0.4, 0.28]]), hx = 10.4, hz = 6.2, zc = -3; on('box', trs(0, -0.02, zc, 0, 0, 0, hx * 2 + 2.4, 0.12, hz * 2 + 2.4), dim(g, 0.7), -18); on('box', trs(0, 0, zc, 0, 0, 0, hx * 2, 0.12, hz * 2), g, -18); const line = (x, z, w, d) => on('box', trs(x, 0.062, zc + z, 0, 0, 0, w, 0.014, d), WHITE);
        for (const k of [-1, 1]) { line(0, k * (hz - 0.3), hx * 2 - 0.5, 0.09); line(k * (hx - 0.3), 0, 0.09, hz * 2 - 0.5); line(k * (hx - 4.6), 0, 0.09, 3.6); for (const e of [-1, 1]) line(k * (hx - 2.45), e * 1.8, 4.3, 0.09); on('torus', trs(k * (hx - 4.6), 0.06, zc, 0, Math.PI / 2, 0, 1.6, 1.6, 0.04), WHITE); } line(0, 0, 0.09, hz * 2 - 0.5); on('torus', trs(0, 0.06, zc, 0, Math.PI / 2, 0, 1.7, 1.7, 0.04), WHITE);
        for (const k of [-1, 1]) loose('post', k * (hx + 0.3), zc, 0.2, 3.6, () => { const x = k * (hx + 0.3); rod([x, 0, zc], [x, 3.1, zc], 0.11, IRON); rod([x, 3, zc], [x - k * 1, 3.4, zc], 0.08, IRON); bit(x - k * 1.05, 3.5, zc, 0.07, 1.1, 1.8, WHITE); bit(x - k * 1.1, 3.35, zc, 0.03, 0.5, 0.65, [0.85, 0.2, 0.1]); on('torus', trs(x - k * 1.4, 3.05, zc, 0, Math.PI / 2, 0, 0.27, 0.27, 0.1), [0.95, 0.4, 0.08], -4); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; rod([x - k * 1.4 + Math.cos(a) * 0.26, 3.04, zc + Math.sin(a) * 0.26], [x - k * 1.4 + Math.cos(a + 0.4) * 0.16, 2.6, zc + Math.sin(a + 0.4) * 0.16], 0.01, WHITE, 0); } });
        // A fence to keep the ball in, open at both ends, and floodlights at the corners
        for (const [x, z, w, d] of [[0, -hz - 1.1, hx * 2 + 2, 0.08], [-6.6, hz + 1.1, 9, 0.08], [6.6, hz + 1.1, 9, 0.08]]) { hard(x, 0, zc + z, w, 0.9, d); bit(x, 0.45, zc + z, w, 0.9, 0.1, dim(g, 0.9), -4); const n = Math.round(w / 2.2); for (let i = 0; i <= n; i++) rod([x + (i / n - 0.5) * w, 0, zc + z], [x + (i / n - 0.5) * w, 3, zc + z], 0.05, IRON); for (const Y of [1.7, 2.35, 3]) rod([x - w / 2, Y, zc + z], [x + w / 2, Y, zc + z], 0.03, IRON); }
        for (const a of [-1, 1]) for (const b of [-1, 1]) { const x = a * (hx + 1.1), z = zc + b * (hz + 1.1); drum(x, 0, z, 0.1, 6.6, IRON, -4); bit(x - a * 0.2, 6.7, z - b * 0.2, 1, 0.3, 0.3, IRON, -4, a * b * 0.8); bit(x - a * 0.3, 6.6, z - b * 0.3, 0.9, 0.2, 0.2, [1, 0.98, 0.9], 0.3 + night * 0.7, a * b * 0.8); const [X, Z] = world(x, z); solid({ x: X, z: Z, r: 0.14, h: s.y + 6.6, tall: true }); }
        // Stands: three rows of seats
        for (let i = 0; i < 3; i++) { put(0, 0, 7.4 + i * 1.1, 15, 0.38 * (i + 1), 1.1, dim(CEMENT, 0.95), -18); for (let k = -8; k <= 8; k++) if (k) bit(k * 0.84, 0.38 * (i + 1) + 0.12, 7.6 + i * 1.1, 0.5, 0.1, 0.42, (k + i) % 4 ? [0.14, 0.32, 0.58] : [0.9, 0.7, 0.14], -4); } for (const x of [-9.6, 9.6]) { box(x, 8, 0.45); loose('light', x, 10, 0.4, 1, () => { drum(x, 0, 10, 0.36, 0.95, [0.16, 0.36, 0.26], -4); drum(x, 0.95, 10, 0.4, 0.1, IRON, -4); }); }
        on('sphere', trs(2.4, 0.18, zc + 1.2, 0, 0, 0, 0.13), [0.9, 0.42, 0.12], -7);
      }
    };
    if (s.grand && s.R) { const wide = s.flat * 1.06; on('cyl', trs(0, levelOf(s) - s.y - 0.1, 0, 0, 0, 0, wide, 0.2, wide), s.frozen ? W.block.map((v, i) => lerp(v, [0.42, 0.7, 0.86][i], 0.85) * 0.86) : W.biome === 'tropics' ? [0.1, 0.6, 0.66] : W.biome === 'desert' ? [0.12, 0.5, 0.54] : [0.09, 0.3, 0.36], -2); }
    if (s.grand) Object.assign(make, buildGrand(s, q, { on, bit, rod, hard, put, cap, drum, world, dim, shade, loose, box, barrel, bags, lamp, tree, fire, solid, TOP, STONE, IRON, WOOD, CEMENT, RUST, WHITE, DARK, LAMP, night, arctic }));
    s.from = scenery.length; make[s.kind](); s.to = scenery.length;
  }
}
