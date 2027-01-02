/* Landmarks: lakes, woods, an oasis, bunkers, stations, ruins and so on. Which ones a map gets, and where they stand. How each is built is in sights.js, and the biggest are in wonders.js */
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
