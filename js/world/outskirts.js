/* The outer half of the small maps: everything between the middle, in smallmaps.js, and the glass. Each is laid out for the -x end and turned
   round for the other. Panels with lit arrows are for running along, and most roofs are one boost jump up */
'use strict';

const OUTSKIRTS = {
  fishdock(k) {
    halves(k, (k, s) => {
      const c = i => BOXES[(i + (s > 0 ? 0 : 3)) % 6], OFFICE = [0.55, 0.6, 0.62];
      k.container(-22.4, -13, false, c(0)); k.container(-22.4, -13, false, c(4), { y: 2.6 }); k.container(-21.4, 6.2, false, c(1), { open: true }); k.container(-22.4, 13, false, c(2));
      k.container(-12.4, -22.6, true, c(3)); k.container(-6, -22.6, true, c(5), { open: true }); k.container(-9.4, -22.6, true, c(1), { y: 2.6 }); k.container(8, -21.8, true, c(2)); k.container(14.4, -21.8, true, c(0));
      k.room(-30, 11.4, -25, 18, 2.8, OFFICE, -12, { n: [k.DOOR(2.5)], s: [k.DOOR(2.5)], w: [k.WINDOW(3.3)], e: [k.WINDOW(3.3, 2.6)] }, { ground: [k.WOOD, -11] }); k.box(-26.4, 13.4, -25.4, 15.6, 0, 0.9, k.WOOD, -11);
      k.glide(-3, -28.4, 9, -28.4, 0.5, 4.6); k.glide(-30.4, -9, -30.4, 1, 0.5, 4.6); k.crates(-17, -28, 2); k.crates(-24.4, 23, 2); k.bags(-13, 28.4, true, 5); k.barrel(-20, 21, [0.16, 0.32, 0.5]); k.barrel(-19.2, 21.5);
    });
    k.litter(20, 33, 4, 1.8, [(x, z) => k.barrel(x, z), (x, z) => k.crates(x, z, 1)]);
  },

  derrick(k) {
    const RUST = [0.5, 0.28, 0.16], STEEL = [0.5, 0.46, 0.4];
    halves(k, (k, s) => {
      const c = s > 0 ? [0.62, 0.55, 0.45] : [0.52, 0.42, 0.34];
      // A walkway from the first floor of the tower to a platform of its own
      k.box(-20, -0.95, -4.6, 0.95, 2.88, 3.08, STEEL, -4); for (const z of [-0.95, 0.9]) k.show('box', -13, 3.6, z, 13.6, 0.06, 0.06, RUST, -4); k.deck(-24.4, -3, -20, 3, 3.08, STEEL, -4, 'wn'); k.stairs(-22.2, 9.05, 2, 1.8, 11, { c: RUST, e: -4, open: true });
      k.room(-38, 7, -29, 14, 2.8, c, -12, { n: [k.DOOR(3), k.WINDOW(6.6, 2)], s: [k.WIDE(6, 2.4)], w: [k.WINDOW(3.5)], e: [k.DOOR(3.5)] }, { ground: [k.WOOD, -11] }); k.box(-37, 9.4, -35.6, 12, 0, 0.9, k.WOOD, -11);
      k.tank(-31, -15, 3, 5, [0.62, 0.55, 0.45]); k.tank(-24, -24, 2.6, 4.2, [0.55, 0.4, 0.3]); k.pipe(-28.6, -17.4, -28.6, -24, 1, 0.4);
      k.glide(-27.6, -8, -27.6, 4, 0.6, 4.8, STEEL, [1, 0.6, 0.15]); k.glide(-15, 26, -2, 26, 0.6, 4.8, STEEL, [1, 0.6, 0.15]); k.glide(-14, -29, -2, -29, 0.6, 4.8, STEEL, [1, 0.6, 0.15]);
      // A pump jack
      k.box(-12, 31, -5, 34, 0, 0.4, [0.55, 0.55, 0.53], -15); k.show('box', -8.6, 3.6, 32.5, 6.6, 0.55, 0.5, RUST, -4, 0, 0, 0.22); k.show('soft', -11.8, 2.9, 32.5, 1, 1.9, 0.6, RUST, -4, 0, 0, 0.22); for (const q of [-0.6, 0.6]) k.show('box', -8.4, 1.9, 32.5 + q, 0.3, 3.2, 0.3, k.IRON, -4, 0, q * 0.25); k.box(-7, 31.8, -5.4, 33.2, 0.4, 1.6, [0.3, 0.36, 0.3], -4); k.hard(-8.9, 31.8, -7.9, 33.2, 0, 3.2);
      k.container(-20, 31, true, BOXES[s > 0 ? 1 : 4], { open: true }); k.crates(-30, 21, 2); k.crates(-19, -34, 2); k.bags(-34, -5, false, 5); k.tree(-37, -10, 'cactus', 1); k.tree(-25, 32, 'cactus', 1.1);
    });
    k.litter(24, 39, 5, 2.4, [(x, z) => k.barrel(x, z), (x, z) => k.crates(x, z, 1), (x, z) => k.barrel(x, z, [0.2, 0.4, 0.35])]);
  },

  departures(k) {
    const PALE = [0.84, 0.85, 0.86], BLUE = [0.15, 0.3, 0.52], YELLOW = [0.95, 0.72, 0.1], ROAD = [0.14, 0.14, 0.155], SHEET = [0.62, 0.66, 0.7];
    // Out the back: the drop-off, with a canopy you can get up on and a footbridge over the road
    k.floor(-57, -45, 57, -35, ROAD, -15, 0.045); for (let i = -12; i <= 12; i++) k.floor(i * 4 - 0.9, -40.1, i * 4 + 0.9, -39.9, k.WHITE, 0, 0.055);
    k.box(-26, -34, 26, -29.4, 3.6, 3.85, SHEET, -12); for (let i = -3; i <= 3; i++) { k.box(i * 8 - 0.25, -33.6, i * 8 + 0.25, -33.1, 0, 3.6, PALE, -15); k.show('box', i * 8, 3.45, -31.6, 0.3, 0.3, 4.4, BLUE, -4); } k.box(-1.6, -50, 1.6, -34, 3.65, 3.85, SHEET, -12); for (const x of [-1.6, 1.55]) k.box(x, -46.4, x + 0.05, -34.2, 3.85, 4.7, BLUE, -4); for (const x of [-1.3, 1.3]) k.box(x - 0.2, -49.6, x + 0.2, -49.2, 0, 3.65, PALE, -15);
    for (const m of [-1, 1]) {
      const X = (a, z0, b, z1) => [Math.min(a * m, b * m), z0, Math.max(a * m, b * m), z1];
      k.stairs(m * 9.3, -48.6, m > 0 ? 3 : 1, 2.2, 14, { c: SHEET, e: -4, open: true }); k.stairs(m * 33.7, -31.7, m > 0 ? 3 : 1, 2.2, 14, { c: SHEET, e: -4, open: true });
      k.bus(m * 13, -38, m * Math.PI / 2); k.wreck(m * 23, -42, 1.5, YELLOW); k.wreck(m * 30, -37.8, 1.6, m > 0 ? [0.1, 0.1, 0.12] : [0.7, 0.72, 0.75]); k.glide(...X(18, -47.6, 32, -47.6), 0.7, 4.8); k.crates(m * 14, -47, 2); k.box(...X(7, -28.6, 9.4, -27.6), 0, 1, BLUE, -7); k.box(...X(17, -28.6, 20, -27.6), 0, 1, BLUE, -7);
      // Out the front: past the airliner, a hangar with stores either side
      k.tank(m * 23.6, 41.6, 2.6, 4.2, PALE); k.container(m * 31, 32.6, true, BOXES[m > 0 ? 1 : 3], { open: true }); k.container(m * 31, 35.2, true, BOXES[4]); k.container(m * 31, 35.2, true, BOXES[2], { y: 2.6 }); k.glide(...X(17, 28.6, 27, 28.6), 0.7, 4.8); k.barrel(m * 20, 45, YELLOW); k.barrel(m * 19.4, 45.8, YELLOW); k.crates(m * 34, 41, 2); k.bags(m * 8, 30, true, 5);
    }
    const doors = [k.WIDE(4, 2.6), [14, 11, 0, 4.4], k.WIDE(24, 2.6)]; k.room(-14, 35, 14, 50, 6, SHEET, -12, { n: doors, s: [k.WIDE(6, 3), k.WIDE(22, 3)], w: [k.WIDE(7, 3)], e: [k.WIDE(7, 3)] }, { ground: [[0.4, 0.42, 0.44], -15], roof: BLUE });
    k.deck(-13.8, 45.6, 13.8, 49.8, 3.08, SHEET, -4, 'n'); for (const m of [-1, 1]) k.stairs(m * 12.4, 39.55, 0, 1.8, 11, { c: SHEET, e: -4, open: true });
    k.show('soft', 0, 1.7, 41, 1.5, 1.5, 8, k.WHITE, -2); k.show('box', 0, 2.5, 40, 11, 0.16, 1.7, [0.8, 0.16, 0.12], -2); k.show('sphere', 0, 2.2, 40.6, 0.6, 0.7, 1.4, k.DARK, -2); k.show('box', 0, 2.6, 44.6, 0.14, 1.5, 1, [0.8, 0.16, 0.12], -2); k.show('box', 0, 1.7, 36.9, 2.6, 0.2, 0.08, k.IRON, -4, 0, 0, 0.6); k.hard(-0.8, 37, 0.8, 45, 0, 2.4);
    halves(k, (k, s) => {                                // a cargo shed at each end
      k.room(-54, -7, -43, 7, 3.6, s > 0 ? [0.55, 0.62, 0.68] : [0.68, 0.6, 0.5], -12, { n: [k.WIDE(5.5, 3)], s: [k.WIDE(5.5, 3)], e: [k.WIDE(3, 2.6), [7, 2.6, 0.9, 2.4], k.WIDE(11, 2.6)] }, { ground: [[0.42, 0.42, 0.43], -15] }); for (const z of [-4, 4]) k.box(-52.6, z - 0.7, -50.4, z + 0.7, 0, 1.2, k.WOOD, -11); k.box(-49, 2.4, -47.4, 4.4, 0, 1.2, k.WOOD, -11);
      k.glide(-39.4, 9, -39.4, 21, 0.7, 4.8); k.container(-40, -14, false, BOXES[s > 0 ? 0 : 5]); k.container(-46, 17, true, BOXES[s > 0 ? 2 : 1], { open: true }); k.crates(-36, 24.6, 2); k.crates(-46.6, -15, 2);
    });
    k.litter(30, 54, 7, 2.6, [(x, z) => k.crates(x, z, 1), (x, z) => k.barrel(x, z, YELLOW), (x, z) => k.box(x - 1.3, z - 0.35, x + 1.3, z + 0.35, 0, 1, k.WHITE, -15)]);
  },

  scaffold(k) {
    const U = 14, L = U - 2.8, CEMENT = [0.6, 0.6, 0.58], ORANGE = [0.9, 0.45, 0.1], GLOW = [1, 0.6, 0.15], AD = [0.2, 0.24, 0.32];
    halves(k, (k, s) => {
      // More roof behind the offices: a stairwell, a greenhouse, a water tank
      k.room(-42, -9, -34.6, -1, 2.8, [0.64, 0.6, 0.55], -10, { n: [k.DOOR(3.7)], s: [k.DOOR(3.7)], w: [k.WINDOW(4, 2.4)], e: [k.WIDE(4, 2.6)] }, { y: U, ground: [[0.36, 0.4, 0.46], -7] }); k.tank(-38.6, 14.4, 2.1, 3, [0.5, 0.36, 0.25], U); k.glide(-44, 6.6, -33, 6.6, U + 0.5, U + 4.4, AD, GLOW, U); k.glide(-31.6, -21, -31.6, -11.6, U + 0.5, U + 4.4, AD, GLOW, U);
      for (const [x, z] of [[-42, -17], [-37, -15], [-30.4, 20], [-43, 20.6]]) { k.box(x - 1.4, z - 0.9, x + 1.4, z + 0.9, U, U + 1.1, [0.7, 0.72, 0.74], -4); k.show('cyl', x, U + 1.15, z, 0.6, 0.12, 0.6, k.IRON, -4); }
      // A lower roof across the gap. There's a gangway, or you can take the billboards
      k.box(-12, 33, 12, 47, 0, L, CEMENT, -15); for (let y = 2; y < L - 1; y += 3.2) k.box(-12.1, 32.9, 12.1, 47.1, y, y + 1.6, [0.12, 0.17, 0.24], -2, false);
      k.box(-1.1, 24, 1.1, 33.2, L - 0.22, L, [0.52, 0.38, 0.24], -11); for (const x of [-1.05, 1.05]) k.show('box', x, L + 0.9, 28.7, 0.06, 0.06, 8.6, ORANGE, -4); k.glide(-13.8, 25, -13.8, 37, L + 0.6, U + 2.6, AD, GLOW); k.glide(6.4, 25.4, 6.4, 32.4, L + 0.4, L + 4.6, AD, GLOW);
      k.container(-6.6, 40, false, BOXES[s > 0 ? 0 : 2], { y: L, open: true }); k.container(4, 43.6, true, BOXES[s > 0 ? 3 : 1], { y: L }); k.box(1.4, 36.4, 3, 38.6, L, L + 1.1, k.WOOD, -11); k.tank(9, 37, 1.4, 2.2, [0.7, 0.72, 0.74], L); k.box(-2.6, 45.6, 0.4, 46.4, L, L + 1.1, CEMENT, -15);
    });
  },

  marketday(k) {
    const MUD = [0.74, 0.55, 0.38], PALE = [0.84, 0.7, 0.52], GLOW = [1, 0.65, 0.2], cloth = [[0.75, 0.2, 0.15], [0.15, 0.4, 0.6], [0.85, 0.6, 0.15], [0.25, 0.5, 0.3]];
    halves(k, (k, s) => {
      const c = s > 0 ? PALE : [0.8, 0.62, 0.46];
      // An inn round the back, with its roof open to anybody
      k.room(-12, 34, 3, 45, 3.08, c, -10, { n: [k.WIDE(4, 2.2), k.WINDOW(9), k.DOOR(13)], s: [k.DOOR(7)], w: [k.DOOR(4), k.WINDOW(8)], e: [k.WIDE(4, 2.2)] }, { lip: 0.7, ground: [[0.6, 0.42, 0.3], -15], roof: MUD }); k.wall(-4.6, 34.2, -4.6, 44.8, 3.06, c, -10, [k.WIDE(6.5, 2.2)], { t: 0.2 });
      k.stairs(-13.1, 44.6, 2, 1.8, 12, { c: MUD, e: -10 }); k.box(-14, 35, -12.1, 38, 0, 3.36, MUD, -10); k.sofa(-9.6, 43.6, true, cloth[1]); k.box(-1.6, 37.6, 0.4, 39, 0, 0.9, k.WOOD, -11);
      k.room(-33, 34, -25, 41, 2.9, MUD, -10, { n: [k.DOOR(4)], s: [k.WINDOW(4)], w: [k.WINDOW(3.5)], e: [k.WIDE(3.5, 2.2)] }, { ground: [[0.6, 0.42, 0.3], -15] });
      k.glide(-31, 30.6, -17, 30.6, 0, 4.4, MUD, GLOW); k.glide(12, 31.4, 25, 31.4, 0, 4.4, PALE, GLOW); k.stall(-19.6, 36, true, cloth[s > 0 ? 0 : 2]); k.stall(-19.6, 41, true, cloth[s > 0 ? 3 : 1]);
      k.wall(10, 34.6, 10, 47, 2.4, MUD, -10, [k.WIDE(6, 2.4)]); k.lorry(20.4, 38.6, 1.45); k.crates(14, 44, 2); k.crates(28, 41, 1);
      // Home: a guardhouse and a well, behind walls
      k.room(-50, -8, -41, 5, 3.08, c, -10, { n: [k.DOOR(4.5)], s: [k.WIDE(4.5, 2.4)], w: [k.WINDOW(4)], e: [k.WIDE(3.4, 2.4), k.WINDOW(9.4)] }, { lip: 0.7, ground: [[0.6, 0.42, 0.3], -15], roof: MUD }); k.box(-49, -7, -47, -5.6, 0, 0.95, k.WOOD, -11);
      k.glide(-37.4, -22, -37.4, -10, 0, 4.4, MUD, GLOW); k.glide(-37.4, 9, -37.4, 21, 0, 4.4, PALE, GLOW); k.tank(-43.4, 13, 1.2, 0.95, [0.6, 0.52, 0.42], 0, false); k.wreck(-43, -15.6, 0.4, [0.5, 0.42, 0.3]); k.bags(-40.4, 27, true, 5); k.tree(-47, 21, 'cactus', 1.1); k.tree(-38, -29, 'cactus', 1.1); k.tree(-20, 47, 'cactus', 1);
    });
    k.litter(36, 52, 6, 2.6, [(x, z) => k.crates(x, z, 1), (x, z) => k.barrel(x, z, [0.2, 0.4, 0.5]), (x, z) => k.bags(x, z, true, 5)]);
  },

  riflerange(k) {
    const PLY = [0.72, 0.55, 0.34], TIN = [0.5, 0.52, 0.48], GREEN = [0.3, 0.38, 0.26], GLOW = [1, 0.75, 0.2];
    halves(k, (k, s) => {
      const c = s > 0 ? GREEN : TIN;
      k.room(-44, -8, -35, 6, 2.9, c, -12, { n: [k.DOOR(4.5)], s: [k.WIDE(4.5, 2.2)], w: [k.WINDOW(4), k.WINDOW(10)], e: [k.DOOR(3), k.WINDOW(7, 2.4), k.DOOR(11.4)] }, { ground: [PLY, -11] }); for (const z of [-6, -2.6]) { k.box(-43.6, z - 0.5, -41.6, z + 0.5, 0, 0.5, GREEN, -7); k.box(-43.6, z - 0.5, -41.6, z + 0.5, 1.3, 1.5, GREEN, -7); }
      // The assault course: a wall, a pipe, hurdles, and boards to run along
      k.box(-14, 31.8, -7, 32.2, 0, 2.6, PLY, -5); k.tube(3.4, 35.6, true, 10); for (let i = 0; i < 3; i++) { const x = -4 - i * 2.4; k.box(x - 0.12, 36, x + 0.12, 39.4, 0.7 + i * 0.12, 1 + i * 0.12, k.WOOD, -5); for (const z of [36.2, 39.2]) k.show('box', x, 0.5, z, 0.2, 1.1, 0.2, k.WOOD, -5); }
      k.glide(-13, 27.6, 1, 27.6, 0.5, 4.6, PLY, GLOW); k.glide(-31.4, -21, -31.4, -9, 0.5, 4.6, PLY, GLOW); k.glide(-31.4, 10, -31.4, 20, 0.5, 4.6, PLY, GLOW);
      // A dug-in bunker, and a second lookout
      k.room(-27, 27, -18, 35, 2.5, [0.5, 0.5, 0.46], -15, { n: [k.WIDE(4.5, 2.2)], s: [k.DOOR(3)], w: [[4, 4, 1, 1.8]], e: [k.DOOR(4)] }, { ground: [[0.4, 0.36, 0.28], -18] }); k.bags(-22.5, 24.8, true, 5); k.deck(12, 31, 18, 37, 3.08, k.WOOD, -11, 'new'); k.stairs(15, 43.05, 2, 1.9, 11, { c: k.WOOD, e: -11 }); k.box(11.6, 30.6, 18.4, 37.4, 5.7, 5.85, TIN, -12); for (const x of [12.1, 17.9]) for (const z of [31.1, 36.9]) k.show('box', x, 4.4, z, 0.14, 2.6, 0.14, k.WOOD, -5);
      k.crates(-37, 12, 2); k.crates(-36.6, -15, 2); k.tree(-42, 13.6, 'pines', 1.1); k.tree(-38, -24.6, 'oaks', 1); k.tree(-14, 41, 'pines', 1.2); k.tree(24, 34, 'pines', 1.1); k.tree(-32, 28, 'oaks', 0.9);
    });
    k.litter(28, 47, 7, 2.4, [(x, z) => k.bags(x, z, true, 5), (x, z) => k.crates(x, z, 1), (x, z) => k.barrel(x, z, [0.24, 0.34, 0.22])]);
  },

  villa(k) {
    const RENDER = [0.93, 0.91, 0.86], SLATE = [0.25, 0.27, 0.3], TEAK = [0.5, 0.32, 0.18], LAWN = W.leaf.map(v => v * 0.8), GLOW = [0.95, 0.6, 0.2];
    halves(k, (k, s) => {
      // The gatehouse
      k.room(-50, -8, -41, 5, 3.08, RENDER, -10, { n: [k.DOOR(4.5)], s: [k.WIDE(4.5, 2.6)], w: [k.WINDOW(6.5, 4)], e: [k.WIDE(3.4, 2.6), [9, 4, 0.7, 2.6]] }, { roof: SLATE, ground: [TEAK, -11] }); k.sofa(-47.4, -6.6, true, [0.3, 0.4, 0.45]); k.box(-48.6, 1.4, -46.8, 3, 0, 0.9, TEAK, -11);
      // Raised gardens, with a summer house on top
      k.box(-27, 31, -10, 44, 0, 1.12, RENDER, -10); k.box(-26.6, 31.4, -10.4, 43.6, 1.12, 1.16, LAWN, -13, false); k.stairs(-18.5, 28.8, 0, 3.4, 4, { c: RENDER, e: -15 }); k.stairs(-7.8, 37.5, 3, 3, 4, { c: RENDER, e: -15 });
      for (const x of [-22, -15]) for (const z of [35, 41]) { k.show('cyl', x, 2.6, z, 0.18, 3, 0.18, k.WHITE, -15); k.hard(x - 0.15, z - 0.15, x + 0.15, z + 0.15, 1.12, 4.1); } k.box(-22.5, 34.5, -14.5, 41.5, 4.1, 4.35, SLATE, -15); k.box(-19.8, 37, -17.2, 39, 1.12, 1.95, TEAK, -11); k.box(-26.4, 33, -25.4, 40, 1.12, 2, LAWN, -13); k.box(-14, 42.4, -11, 43.4, 1.12, 2, LAWN, -13);
      // A tennis court with screens you can run along
      k.floor(7, 31, 25, 43, [0.2, 0.42, 0.34], -15, 0.05); for (const q of [[7.6, 31.6, 24.4, 31.75], [7.6, 42.25, 24.4, 42.4], [7.6, 31.6, 7.75, 42.4], [24.25, 31.6, 24.4, 42.4], [11.4, 36.9, 20.6, 37.05]]) k.floor(...q, k.WHITE, 0, 0.06); k.box(15.92, 31.2, 16.08, 42.8, 0, 0.95, [0.85, 0.85, 0.82], -7); k.glide(8, 29.6, 21, 29.6, 0.5, 4.6, SLATE, GLOW); k.glide(27, 32, 27, 42, 0.5, 4.6, SLATE, GLOW);
      k.glide(-37.6, -23, -37.6, -11, 0.5, 4.6, RENDER, GLOW); k.glide(-37.6, 9, -37.6, 20, 0.5, 4.6, RENDER, GLOW); k.wreck(-44, 11.4, 0.5, [0.9, 0.9, 0.92]); k.wreck(-43.4, -16, -0.4, s > 0 ? [0.1, 0.25, 0.6] : [0.1, 0.4, 0.2]); k.hedge(-33, 27, 3, 0.55); k.hedge(-3, 31.6, 0.55, 3); k.hedge(-30, -32, 3, 0.55);
      for (const [x, z] of [[-40, 25], [-47, -13], [-33, 38], [-4, 47], [3, 28.6], [-49, 14]]) k.tree(x, z, 'palms', 1.15);
    });
    k.litter(36, 52, 6, 2.8, [(x, z) => k.box(x - 1.2, z - 0.4, x + 1.2, z + 0.4, 0, 1.05, RENDER, -10), (x, z) => k.crates(x, z, 1), (x, z) => k.hedge(x, z, 1.4, 0.5)]);
  },

  coldfront(k) {
    const PANEL = [0.6, 0.66, 0.7], RED = [0.62, 0.16, 0.12], SNOW = [0.92, 0.95, 1], CEMENT = [0.5, 0.53, 0.56], ICE = [0.6, 0.82, 0.95];
    halves(k, (k, s) => {
      const cap = (x0, z0, x1, z1, y) => k.show('soft', (x0 + x1) / 2, y + 0.05, (z0 + z1) / 2, x1 - x0, 0.16, z1 - z0, SNOW);
      k.room(-48, -8, -39, 5, 2.9, s > 0 ? PANEL : RED, -12, { n: [k.DOOR(4.5)], s: [k.WIDE(4.5, 2.2)], w: [k.WINDOW(6.5, 2.4)], e: [k.DOOR(3), k.WINDOW(6.6, 2.4), k.DOOR(10.4)] }, { ground: [k.WOOD, -11] }); cap(-48.2, -8.2, -38.8, 5.2, 3.15); for (const z of [-6, -2.6]) k.box(-47.6, z - 0.5, -45.6, z + 0.5, 0, 0.5, RED, -7);
      // A shed for the snowcat, with a store room up a flight of steps
      k.room(-13, 29, 1, 40, 4, PANEL, -12, { n: [[7, 6, 0, 3.4]], s: [k.DOOR(3), k.DOOR(11)], w: [k.WIDE(5, 2.4)], e: [k.WIDE(4, 2.4)] }, { ground: [CEMENT, -15] }); cap(-13.2, 28.8, 1.2, 40.2, 4.25); k.box(-7.4, 32, -4.8, 36.8, 0.5, 1.5, [0.85, 0.3, 0.1], -2); k.box(-7.2, 34.2, -5, 36.6, 1.5, 2.5, [0.85, 0.3, 0.1], -2); k.show('box', -6.1, 2.05, 34.16, 1.9, 0.6, 0.05, k.DARK, -2); for (const q of [-1.3, 1.3]) k.box(-6.1 + q - 0.35, 31.6, -6.1 + q + 0.35, 37.2, 0, 0.75, k.IRON, -4); k.box(-1, 37, 0.6, 39.6, 0, 1.3, k.WOOD, -11);
      // Fuel, and slabs of ice standing up out of the snow
      k.tank(-25, -29, 2.6, 4, [0.7, 0.72, 0.75]); k.tank(-18.6, -31.6, 2.2, 3.4, [0.7, 0.72, 0.75]); k.pipe(-22.4, -26.4, -16, -26.4, 0.8, 0.35, RED);
      k.glide(-31, 25.4, -17, 25.4, 0, 4.4, ICE, [0.3, 0.7, 1]); k.glide(-35.4, 9, -35.4, 20, 0, 4.4, ICE, [0.3, 0.7, 1]); k.glide(-35.4, -24, -35.4, -12, 0, 4.4, ICE, [0.3, 0.7, 1]); k.glide(-8, -28.4, 5, -28.4, 0, 4.4, ICE, [0.3, 0.7, 1]);
      k.container(12, 32, false, BOXES[1], { open: true }); k.container(18.6, 35, true, BOXES[4]); k.container(18.6, 35, true, BOXES[0], { y: 2.6 }); k.crates(-24, 32, 2); k.crates(-41, 12, 2); k.bags(-39, -15.6, true, 5); for (const [x, z] of [[-42, -20], [-44, 17], [-28, 39], [7, 42], [-32, -34], [26, 28]]) k.tree(x, z, 'pines', 1.15);
    });
    k.litter(33, 50, 7, 2.6, [(x, z) => k.crates(x, z, 1), (x, z) => k.barrel(x, z, [0.2, 0.35, 0.45]), (x, z) => k.box(x - 0.9, z - 0.6, x + 0.9, z + 0.6, 0, 1.2, ICE, -2)]);
  },

  party(k) {
    const M = 3.08, TEAK = [0.62, 0.43, 0.26], HULL = [0.22, 0.27, 0.32], STEEL = [0.5, 0.52, 0.54], ORANGE = [0.95, 0.45, 0.1];
    halves(k, (k, s) => {
      const afloat = (x0, z0, x1, z1, c, top = M) => { k.box(x0, z0, x1, z1, 0.2, top - 0.12, c, -12); k.box(x0 - 0.1, z0 - 0.1, x1 + 0.1, z1 + 0.1, top - 0.12, top, k.dim(c, 1.5), -4); };
      const crate = (x, z, r = 0.7, h = 1.15) => k.box(x - r, z - r, x + r, z + r, M, M + h, TEAK, -11);
      // A supply barge tied up alongside, and a trawler beyond it
      afloat(-19, 17, 13, 27, HULL); k.box(-11, 6.4, -9, 17.2, M - 0.18, M, TEAK, -11); k.container(-3, 24.6, true, BOXES[s > 0 ? 0 : 3], { y: M }); k.container(5, 19.4, true, BOXES[s > 0 ? 1 : 4], { y: M, open: true }); k.glide(-13, 19.4, -3, 19.4, M + 0.5, M + 4.4, STEEL, ORANGE, M);
      k.room(-18, 21, -11.6, 26.4, 2.7, k.WHITE, -4, { n: [k.DOOR(3.2)], s: [k.WINDOW(3.2, 2.4)], w: [k.WINDOW(2.7)], e: [k.DOOR(2.7)] }, { y: M, t: 0.2, ground: [TEAK, -11] }); crate(-16, 18.6); crate(9.4, 25.4); crate(10.4, 22.4, 0.6, 0.9); k.barrel(3, 25.6, ORANGE, M); k.barrel(3.8, 25.9, ORANGE, M);
      afloat(-9, 33.4, 15, 41.6, s > 0 ? [0.12, 0.3, 0.44] : [0.44, 0.14, 0.12]); k.box(-1, 26.8, 1, 33.6, M - 0.18, M, TEAK, -11); k.room(6, 35, 12.6, 40, 2.6, k.WHITE, -4, { n: [k.WINDOW(3.3, 2.6)], s: [k.WINDOW(3.3, 2.6)], w: [k.DOOR(2.5)], e: [k.DOOR(2.5)] }, { y: M, t: 0.2, ground: [TEAK, -11] }); k.show('cyl', -3, M + 4, 37.4, 0.12, 8, 0.12, k.IRON, -4); k.rod([-3, M + 6, 37.4], [-8, M + 7.4, 37.4], 0.08, k.IRON); crate(-5.6, 35, 0.8, 1.2); crate(-6.4, 39.6, 0.7, 0.8); crate(2.4, 39.8, 0.8, 1.2); k.glide(-6, 41, 4, 41, M + 0.4, M + 3.8, STEEL, ORANGE, M);
      // A tender off the bow
      afloat(19.6, 15.6, 31.4, 22.6, [0.86, 0.88, 0.9]); k.box(24.5, 6.4, 26.5, 15.8, M - 0.18, M, TEAK, -11); crate(21, 21.4); crate(30, 17, 0.7, 0.9); k.box(27.4, 19.6, 30, 21.4, M, M + 1.6, [0.86, 0.88, 0.9], -2); k.show('box', 27.36, M + 1.2, 20.5, 0.05, 0.5, 1.6, k.DARK, -2);
      // Floats and sails between them, for anybody in a hurry
      for (const [x, z] of [[-24.6, 12.4], [16.4, 12.4], [16.4, 24.6], [-14, 31.4], [21, 30]]) { afloat(x - 1.4, z - 1.4, x + 1.4, z + 1.4, ORANGE, 2.3); } k.glide(-4, 11.6, 10, 11.6, M - 0.4, M + 3.6, k.WHITE, ORANGE); k.glide(18, 24, 18, 34, M - 0.4, M + 3.4, k.WHITE, ORANGE);
    });
  }
};
for (const id in OUTSKIRTS) LAYOUT[id].more = OUTSKIRTS[id];
