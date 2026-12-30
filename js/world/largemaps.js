/* The large multiplayer maps: hills, roads, landmarks and cars, with room for 64. Each half is the other one turned round, near enough.
   Bases and flags are in data/arenas.js, and [x, z] here is always in metres from the middle */
'use strict';

const twice = list => list.flatMap(([x, z, ...more]) => [[x, z, ...more], [-x, -z, ...more]]);
// The same for things that face somewhere: pads and landmarks by quarter turns, cars by angle
const faced = list => list.flatMap(o => [o, { ...o, x: -o.x, z: -o.z, turn: ((o.turn || 0) + 2) % 4, ...(o.look === undefined ? {} : { look: (o.look + 0.43) % 1 }) }]);
const parked = list => list.flatMap(([x, z, yaw]) => [[x, z, yaw], [-x, -z, yaw + Math.PI]]);
const pad = (x, z, turn, storeys, look, a = 8, b = 7.2) => ({ x, z, a, b, turn, storeys, look });
// Things scattered about: [x, z, how far out, how many]
function strew(places, make) { const q = rngOf(W.key + '|strew'); for (const [x, z, r, n, ...more] of places) for (let left = n, t = 0; left > 0 && t < n * 12; t++) { const a = q(0, TAU), d = Math.sqrt(q(0, 1)) * r; if (make(x + Math.cos(a) * d, z + Math.sin(a) * d, ...more)) left--; } }
const clearOf = (x, z, r) => W.clear(x, z, r) && around(x, z).every(s => hypot(Math.max(0, Math.abs(s.x - x) - (s.hx || s.r)), Math.max(0, Math.abs(s.z - z) - (s.hz || s.r))) > r + 1);
// A bit of cover behind every flag and in front of every base: sandbags, crates and barrels
function outposts(k) {
  const q = rngOf(W.key + '|outposts');
  for (const [i, s] of W.spawns.entries()) for (let j = 0, a = q(0, TAU); j < (i < 2 ? 4 : 6); j++, a += q(0.8, 1.4)) {
    const d = i < 2 ? q(19, 25) : q(6.5, 12), x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d; if (hypot(x, z) > W.arena - 8 || W.roads.gap(x, z) < ROAD + 2 || around(x, z).some(o => hypot(Math.max(0, Math.abs(o.x - x) - (o.hx || o.r)), Math.max(0, Math.abs(o.z - z) - (o.hz || o.r))) < 2.6)) continue;
    const y = terrain(x, z); if (wetAt(x, z) > 0) continue; k.on({ x, z, y, turn: 0 }, () => { if (j % 3 === 2) k.barrel(x, z, q.pick([[0.7, 0.25, 0.12], [0.16, 0.32, 0.5], [0.3, 0.4, 0.25]])); else if (j % 3) k.bags(x, z, Math.abs(Math.sin(a)) > 0.7, 6, 4); }); if (!(j % 3)) k.crates(x, z, 1 + j % 2);
  }
}
// A lattice mast on four legs, with a red light at the top
function mast(k, x, z, h, wide = 3.4) {
  const RED = [0.75, 0.13, 0.1], WHITE = [0.9, 0.9, 0.88], w = v => lerp(wide, 0.5, v / h), n = Math.round(h / 4.5);
  for (let i = 0; i < n; i++) { const a = i / n * h, b = (i + 1) / n * h, p = w(a), q = w(b), c = i % 2 ? WHITE : RED; for (const s of [-1, 1]) for (const t of [-1, 1]) { k.rod([x + s * p, a, z + t * p], [x + s * q, b, z + t * q], 0.16, c); k.rod([x + s * p, a, z + t * p], [x + (t > 0 ? -s : s) * q, b, z + (t > 0 ? t : -t) * q], 0.07, c); } for (const s of [-1, 1]) { k.rod([x - q, b, z + s * q], [x + q, b, z + s * q], 0.08, c); k.rod([x + s * q, b, z - q], [x + s * q, b, z + q], 0.08, c); } }
  for (const s of [-1, 1]) for (const t of [-1, 1]) k.box(x + s * wide - 0.55, z + t * wide - 0.55, x + s * wide + 0.55, z + t * wide + 0.55, 0, 1.3, [0.55, 0.55, 0.53], -15);
  k.show('sphere', x, h + 0.6, z, 0.5, 0.5, 0.5, [1, 0.2, 0.12], 1); for (const [y, a] of [[h * 0.62, 0.4], [h * 0.74, 2.6], [h * 0.84, 4.4]]) k.show('sphere', x + Math.sin(a) * w(y), y, z + Math.cos(a) * w(y), 1.3, 1.3, 0.5, WHITE, -4, a);
}

Object.assign(LAYOUT, {
  /* A bent strip of land round a lagoon, with an airstrip along the bottom */
  horseshoe: {
    roads: () => [winding(true, [0, 160], [-82, 138], [-112, 78], [-116, 14], [-108, -46], [-66, -88], [0, -102], [66, -88], [108, -46], [116, 14], [112, 78], [82, 138]), straight(-66, -88, -76, -112), straight(66, -88, 76, -112)],
    sites: [{ kind: 'lake', x: 0, z: 36, R: 76, deep: 1.1 }, { kind: 'plot', x: 0, z: -146, a: 58, b: 13 }, { kind: 'bunker', x: -118, z: -88, turn: 1 }, { kind: 'bunker', x: 118, z: -88, turn: 1 }, { kind: 'petrol', x: -141, z: 56, turn: 1 }, { kind: 'petrol', x: 141, z: 56, turn: 3 }],
    hills: [[-150, -30, 5, 34], [150, -30, 5, 34], [-46, 172, 4, 30], [46, 172, 4, 30]],
    pads: [pad(-138, -4, 1, 2, 0.2), pad(138, -4, 3, 2, 0.7), pad(-98, 154, 2, 3, 0.55), pad(98, 154, 2, 3, 0.85), pad(-40, -122, 2, 2, 0.4), pad(40, -122, 2, 2, 0.1)],
    cars: [[-122, 100, 0], [122, 100, 0], [-112, 128, 0.5], [112, 128, -0.5], [-106, 114, 0.3], [106, 114, -0.3], [-125, 34, 0], [125, 34, 0], [-84, -84, 2], [84, -84, -2], [-14, -112, 1.6], [14, -112, -1.6]],
    loot: [[-46, -146, true], [46, -146, true], [-124, 8], [124, 8], [-100, -104], [100, -104], [0, 148], [-60, 158], [60, 158]],
    build(k, add, { house, plant }) {
      const plot = W.sites.find(s => s.kind === 'plot'), TIN = [0.55, 0.6, 0.58];
      k.on(plot, () => {
        k.floor(-58, -152, 58, -139, [0.27, 0.28, 0.3]); for (let i = -9; i <= 9; i++) k.box(i * 6 - 1.6, -145.7, i * 6 + 1.6, -145.3, 0.02, 0.045, k.WHITE, 0, false);
        for (const s of [-1, 1]) {                       // hangars at either end, open at both sides
          const a = s * 26, b = s * 42, x0 = Math.min(a, b), x1 = Math.max(a, b); for (const x of [x0, x1]) k.wall(x, -158, x, -146.5, 5, TIN, -12, [[5.6, 2, 0, 2.4]]); k.box(x0 - 0.4, -158.4, x1 + 0.4, -146, 5, 5.3, k.dim(TIN, 0.7), -12); k.wall(x0, -158, x1, -158, 5, TIN, -12, [[8, 5, 0, 3.6]]);
          k.crates(x0 + 2, -156, 2); k.barrel(x1 - 1.4, -156.4); k.barrel(x1 - 2.2, -156.6); k.container(s * 52, -156.5, true, BOXES[s > 0 ? 1 : 3], { open: true });
        }
        k.room(-5, -157.6, 5, -150.6, 3, [0.85, 0.82, 0.7], -10, { s: [k.DOOR(5)], n: [k.WINDOW(3), k.WINDOW(7)], w: [k.WINDOW(3.5)], e: [k.WINDOW(3.5)] }, { roof: [0.4, 0.45, 0.42], lip: 0.9 }); k.stairs(6.05, -150.6, 2, 1.8, 11, { open: true }); k.box(5, -157.6, 6.9, -156.6, 2.98, 3.2, [0.5, 0.5, 0.48], -15);
        k.show('cyl', 0, 8, -157, 0.12, 10, 0.12, k.IRON, -4); k.show('cone', 0.9, 12.4, -157, 0.35, 1.8, 0.35, [1, 0.45, 0.1], -7, 0, 0, Math.PI / 2);
      });
      for (const s of [-1, 1]) { k.rack(s * 128, 128, s > 0 ? 3 : 1); k.rack(s * 128, 110, s > 0 ? 3 : 1); k.rack(s * 18, -137.5, 0); }
      strew([[-140, 20, 30, 7], [140, 20, 30, 7], [-116, 130, 34, 5], [116, 130, 34, 5], [0, -124, 60, 5], [-100, -100, 34, 4], [100, -100, 34, 4], [0, 172, 50, 3]], (x, z) => hypot(x, z) < W.arena - 12 && house(x, z)); outposts(k);
      strew([[0, 0, 184, 210, 'palms'], [0, 0, 184, 70, 'ferns'], [0, 0, 184, 26, 'oaks']], (x, z, kind) => plant(x, z, kind));
    }
  },

  /* Streets, squares and flat roofs, and a wide road down the middle that nobody crosses twice */
  oldtown: {
    roads: () => [straight(-160, 0, 160, 0), straight(-112, 66, 112, 66), straight(-112, -66, 112, -66), straight(-84, -112, -84, 112), straight(-30, -140, -30, 140), straight(30, -140, 30, 140), straight(84, -112, 84, 112)],
    sites: faced([{ kind: 'carpark', x: 57, z: 88, turn: 0 }, { kind: 'petrol', x: 57, z: 22, turn: 2 }, { kind: 'bunker', x: -126, z: 40, turn: 0 }]), hills: twice([[-120, 98, 5, 36]]),
    pads: faced([pad(-57, 36, 0, 3, 0.2), pad(0, 33, 1, 3, 0.62), pad(-57, 92, 2, 2, 0.8), pad(0, 92, 1, 2, 0.15), pad(-108, -36, 1, 2, 0.45)]),
    cars: parked([[-140, 12, 1.57], [-140, -12, 1.57], [-128, 12, 1.57], [-72, 8, 1.57], [-22, 50, 0], [-76, -50, 0]]),
    loot: twice([[-14, 14, true], [-70, 20], [-44, 58], [-98, 84], [-14, 118], [44, 42]]),
    build(k, add, { house, plant }) {
      const SAND = [0.74, 0.6, 0.42];
      // The square in the middle: an arch over the road each side, and a market
      for (const s of [-1, 1]) {
        k.on({ x: s * 17, z: 0, y: terrain(s * 17, 0), turn: 0 }, () => { for (const t of [-1, 1]) k.box(s * 17 - 1.2, t * 7 - 1.1, s * 17 + 1.2, t * 7 + 1.1, 0, 6, SAND, -10); k.box(s * 17 - 1.2, -8.1, s * 17 + 1.2, 8.1, 6, 7.6, SAND, -10); for (const z of [-6, -2, 2, 6]) k.box(s * 17 - 1.2, z - 0.8, s * 17 + 1.2, z + 0.8, 7.6, 8.4, k.dim(SAND, 0.9), -10); });
        for (const [x, z, c] of [[-9, 11, [0.7, 0.2, 0.15]], [-3, 12, [0.2, 0.4, 0.55]], [4, 11, [0.75, 0.55, 0.15]], [10, 12, [0.3, 0.5, 0.3]]]) if (clearOf(x * s, z * s, 1.4)) k.on({ x: 0, z: 0, y: terrain(x * s, z * s), turn: 0 }, () => k.stall(x * s, z * s, true, c));
        k.rack(s * -132, s * 22, s > 0 ? 1 : 3); k.rack(s * -132, s * -22, s > 0 ? 1 : 3); k.rack(s * 20, s * 14, s > 0 ? 3 : 1);
        // Low walls to get across the main road by
        for (const x of [-112, -62, -44, 48]) k.on({ x: 0, z: 0, y: terrain(x, 0), turn: 0 }, () => k.bags(x, s * 3.2, false, 5, 4)); k.on({ x: 0, z: 0, y: terrain(s * 100, 0), turn: 0 }, () => { k.container(s * 100, s * 2.4, true, BOXES[0], { open: true }); });
      }
      k.bus(-52, -1.8, 1.45); k.lorry(66, 1.6, -1.5); k.wreck(-31, 34, 0.4, [0.5, 0.3, 0.2]); k.wreck(31, -34, 2.8, [0.3, 0.4, 0.3]);
      strew([[-57, 33, 34, 7], [57, -33, 34, 7], [0, 60, 30, 5], [0, -60, 30, 5], [57, 40, 40, 6], [-57, -40, 40, 6], [-112, 30, 40, 8], [112, -30, 40, 8], [-110, -50, 46, 9], [110, 50, 46, 9], [0, 0, 158, 60]], (x, z) => hypot(x, z) < W.arena - 12 && W.roads.gap(x, z) < 22 && house(x, z)); outposts(k);
      strew([[0, 0, 160, 55, 'palms'], [0, 0, 160, 50, 'cactus'], [0, 0, 160, 24, 'stones']], (x, z, kind) => plant(x, z, kind));
    }
  },

  /* A hill in the woods with a mast on it that can be seen from everywhere */
  radiomast: {
    roads: () => [winding(true, [-96, 4], [-86, 58], [-44, 82], [8, 78], [58, 58], [96, -4], [86, -58], [44, -82], [-8, -78], [-58, -58]), winding(false, [-196, 44], [-160, 28], [-128, 10], [-96, 4]), winding(false, [196, -44], [160, -28], [128, -10], [96, -4]), winding(false, [-44, 82], [-34, 40], [-16, 12], [16, -12], [34, -40], [44, -82])],
    sites: faced([{ kind: 'petrol', x: -62, z: 106, turn: 0 }, { kind: 'bunker', x: 26, z: 28, turn: 1 }, { kind: 'lake', x: -84, z: -124, R: 23 }, { kind: 'grove', x: -118, z: 96 }, { kind: 'tower', x: -20, z: 142, turn: 0 }, { kind: 'castle', x: 24, z: 124, turn: 0 }]),
    hills: [[0, 0, 9, 80], ...twice([[-150, -74, 8, 52], [70, 164, 7, 46]])],
    pads: faced([pad(-120, -12, 1, 2, 0.3), pad(-110, -62, 0, 2, 0.75), pad(-30, 112, 2, 3, 0.55)]),
    cars: parked([[-168, 50, 1.6], [-162, 18, 1.4], [-180, 28, 1.5], [-96, -24, 0], [-52, 64, 1.2], [-14, 26, 0.6]]),
    loot: twice([[-7, -9, true], [-128, -40], [-92, -44], [-40, 118], [-146, 60], [-60, -24], [52, 96]]),
    build(k, add, { house, plant }) {
      const y = terrain(0, 0), GREY = [0.5, 0.53, 0.5];
      k.on({ x: 0, z: 0, y: y - 0.3, turn: 0 }, () => mast(k, 0, 0, 58));
      for (const s of [-1, 1]) {
        const x = s * -12, z = s * -8, Y = Math.max(...[[-3, -3], [3, 3], [-3, 3], [3, -3]].map(([a, b]) => terrain(x + a, z + b))); k.on({ x: 0, z: 0, y: Y, turn: 0 }, () => { k.box(x - 3.4, z - 3, x + 3.4, z + 3, -1.6, 0.05, GREY, -15); k.room(x - 3.2, z - 2.8, x + 3.2, z + 2.8, 2.7, GREY, -12, { n: [k.DOOR(3.2)], s: [k.DOOR(3.2)], e: [k.WINDOW(2.6)], w: [k.WINDOW(2.6)] }, { y: 0.05 }); });
        k.rack(s * -170, s * 60, s > 0 ? 1 : 3); k.rack(s * -186, s * 14, s > 0 ? 1 : 3); k.rack(s * 14, s * 12, s > 0 ? 0 : 2);
      }
      strew([[-108, -34, 40, 8], [108, 34, 40, 8], [-46, 104, 40, 4], [46, -104, 40, 4]], (x, z) => hypot(x, z) < W.arena - 12 && house(x, z)); outposts(k);
      strew([[-30, 0, 58, 26, 'pines'], [30, 0, 58, 26, 'pines'], [-130, 60, 60, 75, 'pines'], [130, -60, 60, 75, 'pines'], [0, 150, 60, 50, 'oaks'], [0, -150, 60, 50, 'oaks'], [0, 0, 200, 90, 'birches'], [0, 0, 200, 60, 'oaks']], (x, z, kind) => hypot(x, z) > 20 && plant(x, z, kind));
    }
  },

  /* One long station hall with a park at one end and offices at the other. Close quarters, by the standards of these */
  underground: {
    roads: () => [straight(-118, 46, 118, 46), straight(-118, -46, 118, -46), straight(-118, -46, -118, 46), straight(118, -46, 118, 46)],
    sites: faced([{ kind: 'crane', x: -40, z: 80, turn: 0 }, { kind: 'carpark', x: 40, z: 80, turn: 0 }]), pads: faced([pad(-84, 74, 2, 4, 0.3), pad(0, 74, 2, 3, 0.7), pad(-86, -20, 1, 3, 0.5), pad(84, 78, 2, 3, 0.1)]),
    cars: parked([[-126, 20, 0], [-126, -20, 0], [-132, 34, 1.6], [-60, 40, 1.57], [20, 52, 1.57]]),
    loot: twice([[-30, 9.8, true], [-54, -10], [-102, 8], [-72, 30], [-20, 34], [-128, 60]]),
    build(k, add, { tall }) {
      const TILE = [0.82, 0.84, 0.82], GREEN = [0.12, 0.32, 0.26], STEEL = [0.34, 0.37, 0.4], L = 62, D = 14, H = 7.2, A = W.arena;
      k.floor(-L - 0.2, -D - 0.2, L + 0.2, D + 0.2, [0.46, 0.46, 0.45]);
      // The hall. Ways in at the ends and all along the sides
      const side = [[10, 4, 0, 3], [31, 3, 0, 2.6], [52, 5, 0, 3], [72, 5, 0, 3], [93, 3, 0, 2.6], [114, 4, 0, 3]]; for (const s of [-1, 1]) { k.wall(-L, s * D, L, s * D, H, TILE, -9, side); k.wall(s * L, -D, s * L, D, H, TILE, -9, [[4.6, 3.4, 0, 3], [14, 6, 0, 3.6], [23.4, 3.4, 0, 3]]); }
      for (let i = -5; i < 5; i++) { const x0 = i * L / 5, x1 = x0 + L / 5; k.box(x0, -D - 0.4, x1, -3.4, H, H + 0.3, k.dim(STEEL, 0.8), -12); k.box(x0, 3.4, x1, D + 0.4, H, H + 0.3, k.dim(STEEL, 0.8), -12); k.box(x0 + 0.3, -3.4, x1 - 0.3, 3.4, H + 0.9, H + 1.1, [0.5, 0.66, 0.72], -2); for (const s of [-1, 1]) k.box(x0, s * 3.4 - 0.12, x1, s * 3.4 + 0.12, H, H + 1, STEEL, -4); k.box(x0 - 0.15, -3.4, x0 + 0.15, 3.4, H + 0.6, H + 1.15, STEEL, -4); }
      // A platform up the middle, tracks either side, and a train in each
      k.box(-52, -3.6, 52, 3.6, 0, 0.56, [0.62, 0.6, 0.56], -15); for (const s of [-1, 1]) { k.box(-52, s * 3.6 - 0.15, 52, s * 3.6 + 0.15, 0.5, 0.58, [0.95, 0.75, 0.15], 0, false); k.box(s * 52, -3.6, s * 52.6, 3.6, 0, 0.28, [0.6, 0.6, 0.58], -15); for (const x of [-34, 0, 34]) k.box(x - 2, s * 3.6, x + 2, s * 4.2, 0, 0.28, [0.6, 0.6, 0.58], -15); k.rails(-L, L, s * 7.4); }
      for (let i = -4; i <= 4; i++) for (const s of [-1, 1]) if (i) { k.box(i * 11 - 0.35, s * 2.5 - 0.35, i * 11 + 0.35, s * 2.5 + 0.35, 0.56, H, GREEN, -4); k.lampAt(i * 11, 4.6, s * 1.2); }
      both((at, s) => {
        for (const [x, c] of [[-41, [0.7, 0.72, 0.75]], [-31.6, [0.75, 0.14, 0.12]], [-8, [0.7, 0.72, 0.75]], [17, [0.75, 0.14, 0.12]]]) k.wagon(...at(x, 7.4), true, c, 'box');
        // A bridge over the lot, with stairs up from both walls
        const X = at(-22, 0)[0]; k.deck(X - 1.6, -9.6, X + 1.6, 9.6, 3.92, STEEL, -4, 'we', false); for (const t of [-1, 1]) { k.stairs(X + s * -1.6 - s * 7.7, t * 11.4, s > 0 ? 1 : 3, 2.4, 14, { open: true, c: STEEL, e: -4 }); k.box(X - 1.6, Math.min(t * 9.6, t * 12.6), X + 1.6, Math.max(t * 9.6, t * 12.6), 3.72, 3.92, STEEL, -4); }
        for (const [x, z] of [[-47, 0], [-27, 0], [-5.5, 0]]) { const [a, b] = at(x, z); k.box(a - 1.5, b - 0.35, a + 1.5, b + 0.35, 0.56, 1.02, k.WOOD, -5); } k.box(...flip(s, -39, -1, -36, 1), 0.56, 3.1, GREEN, -11);        // benches and a kiosk
        k.crates(...at(-56, 6), 2); k.barrel(...at(-57, -5)); k.barrel(...at(-56.3, -5.4)); k.bags(...at(-46, 11.6), false, 5, 4); k.bags(...at(-12, 11.6), false, 5, 4); k.rack(...at(-124, 8), s > 0 ? 1 : 3); k.rack(...at(-124, -8), s > 0 ? 1 : 3); k.rack(...at(-59.5, 11), s > 0 ? 2 : 0);
        k.show('box', ...[at(-L - 0.35, 0)[0], 5.4, 0], 0.2, 1.4, 11, GREEN, 0.15); k.show('box', at(-L - 0.5, 0)[0], 5.4, 0, 0.1, 0.5, 8, k.WHITE, 0.5);
        // Outside: shops along the back of both streets, things in the road
        for (const [x, w, c] of [[-20, 9, [0.6, 0.32, 0.24]], [20, 9, [0.52, 0.5, 0.46]], [60, 8, [0.7, 0.66, 0.56]], [-62, 8, [0.42, 0.44, 0.48]]]) { const [a, b] = at(x, 60); k.room(a - w, b - 5, a + w, b + 5, 3.6, c, -9, { n: [k.WIDE(w - 3), k.DOOR(w + 5)], s: [k.DOOR(w - 5), k.WIDE(w + 3)], w: [k.WINDOW(5)], e: [k.WINDOW(5)] }, { roof: [0.3, 0.31, 0.33], lip: 0.8, ground: [[0.4, 0.38, 0.36], -15] }); for (const t of [-1, 1]) k.box(a + t * 3 - 1.3, b + 1, a + t * 3 + 1.3, b + 1.7, 0, 1, k.WOOD, -11); }
        k.bus(...at(-34, 44.4), s > 0 ? 1.57 : -1.57); k.wreck(...at(42, 47), 1.4, [0.2, 0.42, 0.62]); k.lorry(...at(-117, -20), 0.1); k.container(...at(-20, 26), true, BOXES[1]); k.container(...at(16, 24), false, BOXES[3], { open: true }); k.container(...at(48, 28), true, BOXES[2], { open: true }); k.crates(...at(-4, 27), 2); k.barrier(...((a, b) => a[0] < b[0] ? [...a, b[0]] : [...b, a[0]])(at(-76, 46), at(-70, 46)));
        for (const [x, z] of [[-76, 34], [-84, 8], [-100, 20], [-108, 34], [-104, -6], [-76, -8], [-70, -30], [-100, -34], [-140, 40], [-142, -34], [-60, 24], [-108, 64]]) { const [a, b] = at(x, z); if (!clearOf(a, b, 1.5)) continue; const n0 = scenery.length, o = tall.oaks(a, b, 1 + (x * 7 + z & 3) * 0.15); prop('tree', n0, solid({ x: a, z: b, r: o.r, h: terrain(a, b) + o.h, tall: true })); }
        for (const [x, z] of [[-90, 40], [-50, 40], [-10, 40], [30, 40], [70, 40], [-112, 14], [-112, -26]]) { const [a, b] = at(x, z); if (clearOf(a, b, 0.4)) k.lamp(a, b); }
      });
      // Offices all the way round, up against the glass
      const q = rngOf(W.key + '|offices'); for (let i = 0; i < 46; i++) { const a = i / 46 * TAU, w = q(5, 7.5), d = A - 8 - w * 0.3, x = Math.cos(a) * d, z = Math.sin(a) * d; if (Math.abs(z) < 30 && Math.abs(x) > 120 || !clearOf(x, z, w * 0.9)) continue; k.skyscraper(x, z, w, w, q(14, 34), q.pick([[0.3, 0.33, 0.4], [0.42, 0.4, 0.38], [0.5, 0.36, 0.3], [0.26, 0.3, 0.34]])); }
      strew([[-94, 0, 22, 9], [94, 0, 22, 9]], (x, z) => { if (!clearOf(x, z, 1.6)) return false; k.hedge(x, z, 1.8, 0.55); return true; }); outposts(k);
    }
  },

  /* A goods train standing across the snow, with a village each side of it */
  branchline: {
    roads: () => [winding(false, [-206, 6], [-160, 14], [-120, 14], [-84, 40], [-40, 52], [4, 46], [52, 60], [104, 42], [150, 24], [160, 14], [206, 14]), winding(false, [206, -6], [160, -14], [120, -14], [84, -40], [40, -52], [-4, -46], [-52, -60], [-104, -42], [-150, -24], [-160, -14], [-206, -14]), straight(-92, 34, -92, -46), straight(92, -34, 92, 46)],
    sites: [...faced([{ kind: 'lake', x: -78, z: -114, R: 28 }, { kind: 'bunker', x: -22, z: 86, turn: 0 }, { kind: 'petrol', x: -140, z: 46, turn: 0 }, { kind: 'wreck', x: 10, z: 122, turn: 1 }, { kind: 'grove', x: -84, z: 124 }, { kind: 'tower', x: -148, z: -48, turn: 0 }])],
    hills: twice([[-138, -104, 8, 56], [-34, 164, 8, 48], [26, 28, 2, 22]]), pads: faced([pad(-108, 60, 2, 2, 0.4), pad(-66, 18, 0, 2, 0.2), pad(-34, -86, 0, 3, 0.65)]),
    cars: parked([[-178, 16, 1.6], [-178, -16, 1.6], [-166, 26, 1.6], [-104, 26, 0.4], [-62, -50, 1.4], [6, 38, 1.5]]),
    loot: twice([[-26, 4.2, true], [-128, 26], [-104, 40], [-60, -88], [-44, -62], [-12, 60], [-160, 70]]),
    build(k, add, { house, plant }) {
      // The line runs right across, on a bank of its own
      const COL = [[0.5, 0.2, 0.14], [0.2, 0.3, 0.42], [0.36, 0.38, 0.34], [0.55, 0.42, 0.18]], y = x => terrain(x, 0);
      for (let i = -13; i < 13; i++) { const x = i * 16; if (Math.abs(x) > 184) continue; k.on({ x: 0, z: 0, y: (y(x) + y(x + 16)) / 2 + 0.02, turn: 0 }, () => { if (![-6, -5, 5, 4].includes(i)) k.rails(x, x + 16.1, 0); }); }
      // Two trains with gaps between the wagons to get through
      [[-76, 'coal'], [-66, 'box'], [-56, 'tank'], [-42, 'flat'], [-32, 'box'], [-22, 'box'], [-8, 'coal'], [2, 'box'], [16, 'flat'], [26, 'box'], [36, 'tank'], [50, 'box'], [60, 'coal'], [70, 'box']].forEach(([x, kind], i) => k.on({ x: 0, z: 0, y: terrain(x, 0) + 0.05, turn: 0 }, () => k.wagon(x, 0, true, COL[i * 3 % 4], kind)));
      k.on({ x: 0, z: 0, y: terrain(80, 0) + 0.05, turn: 0 }, () => { const C = [0.16, 0.3, 0.2]; k.box(76, -1.4, 86, 1.4, 0.7, 2.6, C, -4); k.box(76, -1.4, 79, 1.4, 2.6, 4, C, -4); k.box(77, -1.45, 78.4, 1.45, 2.8, 3.6, [0.07, 0.09, 0.12], -2, false); k.box(75.6, -1.2, 86.4, 1.2, 0.35, 0.7, k.IRON, -4); for (const x of [77.6, 79.4, 82.6, 84.4]) for (const s of [-1, 1]) add('cyl', trs(x, terrain(80, 0) + 0.55, s * 0.75, 0, Math.PI / 2, 0, 0.5, 0.14, 0.5), ...k.IRON, -4); k.show('sphere', 86.05, 2.1, 0, 0.12, 0.3, 0.3, [1, 0.95, 0.8], 0.8); });
      for (const s of [-1, 1]) { k.rack(s * -170, s * 32, s > 0 ? 1 : 3); k.rack(s * -170, s * -32, s > 0 ? 1 : 3); k.rack(s * -12, s * 6, s > 0 ? 0 : 2); }
      strew([[-118, 34, 38, 9], [118, -34, 38, 9], [-52, -72, 36, 7], [52, 72, 36, 7], [0, 26, 34, 3], [0, -26, 34, 3]], (x, z) => Math.abs(z) > 9 && hypot(x, z) < W.arena - 12 && house(x, z)); outposts(k);
      strew([[-130, 90, 60, 60, 'pines'], [130, -90, 60, 60, 'pines'], [0, 0, 210, 170, 'pines'], [0, 0, 210, 22, 'dead'], [0, 0, 210, 12, 'snowmen']], (x, z, kind) => Math.abs(z) > 5 && plant(x, z, kind));
    }
  }
});
