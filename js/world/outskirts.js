/* The outer half of the small maps: everything between the middle, in smallmaps.js, and the glass. Each is laid out for the -x end and turned
   round for the other. Panels with lit arrows are for running along, and most roofs are one boost jump up */
'use strict';

const OUTSKIRTS = {
  fishdock(k) {
    halves(k, (k, s) => {
      const c = i => BOXES[(i + (s > 0 ? 0 : 3)) % 6], OFFICE = [0.55, 0.6, 0.62];
      k.container(-22.4, -13, false, c(0)); k.container(-22.4, -13, false, c(4), { y: 2.6 }); k.container(-21.4, 6.2, false, c(1), { open: true }); k.container(-22.4, 13, false, c(2));
      k.container(-12.4, -22.6, true, c(3)); k.container(-6, -22.6, true, c(5), { open: true }); k.container(-9.4, -22.6, true, c(1), { y: 2.6 }); k.container(8, -21.8, true, c(2)); k.container(14.4, -21.8, true, c(0));
      k.room(-30, 11.4, -25, 18, 2.8, OFFICE, MAT.tin, { n: [k.DOOR(2.5)], s: [k.DOOR(2.5)], w: [k.WINDOW(3.3)], e: [k.WINDOW(3.3, 2.6)] }, { ground: [k.WOOD, MAT.planks] }); k.box(-26.4, 13.4, -25.4, 15.6, 0, 0.9, k.WOOD, MAT.planks);
      k.glide(-3, -28.4, 9, -28.4, 0.5, 4.6); k.glide(-30.4, -9, -30.4, 1, 0.5, 4.6); k.crates(-17, -28, 2); k.crates(-24.4, 23, 2); k.bags(-13, 28.4, true, 5); k.barrel(-20, 21, [0.16, 0.32, 0.5]); k.barrel(-19.2, 21.5);
    });
    k.litter(20, 33, 4, 1.8, [(x, z) => k.barrel(x, z), (x, z) => k.crates(x, z, 1)]);
  },

  derrick(k) {
    const RUST = [0.5, 0.28, 0.16], STEEL = [0.5, 0.46, 0.4];
    halves(k, (k, s) => {
      const c = s > 0 ? [0.62, 0.55, 0.45] : [0.52, 0.42, 0.34];
      // A walkway from the first floor of the tower to a platform of its own
      k.box(-20, -0.95, -4.6, 0.95, 2.88, 3.08, STEEL, MAT.metal); for (const z of [-0.95, 0.9]) k.show('box', -13, 3.6, z, 13.6, 0.06, 0.06, RUST, MAT.metal); k.deck(-24.4, -3, -20, 3, 3.08, STEEL, MAT.metal, 'wn'); k.stairs(-22.2, 9.05, 2, 1.8, 11, { c: RUST, e: MAT.metal, open: true });
      k.room(-35.6, 7, -26.6, 14, 2.8, c, MAT.tin, { n: [k.DOOR(3), k.WINDOW(6.6, 2)], s: [k.WIDE(6, 2.4)], w: [k.WINDOW(3.5)], e: [k.DOOR(3.5)] }, { ground: [k.WOOD, MAT.planks] }); k.box(-34.8, 9.4, -33.4, 12, 0, 0.9, k.WOOD, MAT.planks);
      k.tank(-31, -15, 3, 5, [0.62, 0.55, 0.45]); k.tank(-24, -24, 2.6, 4.2, [0.55, 0.4, 0.3]); k.pipe(-28.6, -17.4, -28.6, -24, 1, 0.4);
      k.glide(-27.6, -8, -27.6, 4, 0.6, 4.8, STEEL, [1, 0.6, 0.15]); k.glide(-15, 26, -2, 26, 0.6, 4.8, STEEL, [1, 0.6, 0.15]); k.glide(-14, -29, -2, -29, 0.6, 4.8, STEEL, [1, 0.6, 0.15]);
      // A pump jack
      k.box(-12, 31, -5, 34, 0, 0.4, [0.55, 0.55, 0.53], MAT.blocks); k.show('box', -8.6, 3.6, 32.5, 6.6, 0.55, 0.5, RUST, MAT.metal, 0, 0, 0.22); k.show('soft', -11.8, 2.9, 32.5, 1, 1.9, 0.6, RUST, MAT.metal, 0, 0, 0.22); for (const q of [-0.6, 0.6]) k.show('box', -8.4, 1.9, 32.5 + q, 0.3, 3.2, 0.3, k.IRON, MAT.metal, 0, q * 0.25); k.box(-7, 31.8, -5.4, 33.2, 0.4, 1.6, [0.3, 0.36, 0.3], MAT.metal); k.hard(-8.9, 31.8, -7.9, 33.2, 0, 3.2);
      k.container(-19, 29.6, true, BOXES[s > 0 ? 1 : 4], { open: true }); k.crates(-29, 19, 2); k.crates(-18, -31, 2); k.bags(-33, -5, false, 5); k.tree(-37, -10, 'cactus', 1); k.tree(-25, 32, 'cactus', 1.1);
    });
    k.litter(24, 36, 4, 2.4, [(x, z) => k.barrel(x, z), (x, z) => k.crates(x, z, 1), (x, z) => k.barrel(x, z, [0.2, 0.4, 0.35])]);
  },

  departures(k) {
    const PALE = [0.84, 0.85, 0.86], BLUE = [0.15, 0.3, 0.52], YELLOW = [0.95, 0.72, 0.1], ROAD = [0.14, 0.14, 0.155], SHEET = [0.62, 0.66, 0.7];
    // Out the back: the drop-off, with a canopy you can get up on
    k.floor(-57, -45, 57, -35, ROAD, MAT.blocks, 0.045); for (let i = -12; i <= 12; i++) k.floor(i * 4 - 0.9, -40.1, i * 4 + 0.9, -39.9, k.WHITE, 0, 0.055);
    k.box(-26, -34, 26, -29.4, 3.6, 3.85, SHEET, MAT.tin); for (let i = -3; i <= 3; i++) { k.box(i * 8 - 0.25, -33.6, i * 8 + 0.25, -33.1, 0, 3.6, PALE, MAT.blocks); k.show('box', i * 8, 3.45, -31.6, 0.3, 0.3, 4.4, BLUE, MAT.metal); }
    for (const m of [-1, 1]) {
      const X = (a, z0, b, z1) => [Math.min(a * m, b * m), z0, Math.max(a * m, b * m), z1];
      k.stairs(m * 33.7, -31.7, m > 0 ? 3 : 1, 2.2, 14, { c: SHEET, e: MAT.metal, open: true });
      k.bus(m * 13, -38, m * Math.PI / 2); k.wreck(m * 23, -37.4, 1.5, m > 0 ? YELLOW : [0.7, 0.72, 0.75]); k.glide(...X(3, -43.6, 14, -43.6), 0.7, 4.8); k.box(...X(7, -28.6, 9.4, -27.6), 0, 1, BLUE, MAT.knit); k.box(...X(17, -28.6, 20, -27.6), 0, 1, BLUE, MAT.knit);
      // Out the front: past the airliner, a hangar with stores either side
      k.tank(m * 19.4, 38, 2.4, 4.2, PALE); k.container(m * 27, 30.6, true, BOXES[m > 0 ? 1 : 3], { open: true }); k.container(m * 27, 33.2, true, BOXES[4]); k.container(m * 27, 33.2, true, BOXES[2], { y: 2.6 }); k.glide(...X(16, 27.6, 24, 27.6), 0.7, 4.8); k.barrel(m * 16.4, 42, YELLOW); k.barrel(m * 17, 41.3, YELLOW); k.crates(m * 33.6, 26, 2); k.bags(m * 8, 27, true, 5);
    }
    const doors = [k.WIDE(4, 2.6), [14, 11, 0, 4.4], k.WIDE(24, 2.6)]; k = moved(k, 0, -4.6); k.room(-14, 35, 14, 49.4, 6, SHEET, MAT.tin, { n: doors, s: [k.WIDE(6, 3), k.WIDE(22, 3)], w: [k.WIDE(7, 3)], e: [k.WIDE(7, 3)] }, { ground: [[0.4, 0.42, 0.44], MAT.blocks], roof: BLUE });
    k.deck(-13.8, 45.6, 13.8, 49.2, 3.08, SHEET, MAT.metal, 'n'); for (const m of [-1, 1]) k.stairs(m * 12.4, 39.55, 0, 1.8, 11, { c: SHEET, e: MAT.metal, open: true });
    k.show('soft', 0, 1.7, 41, 1.5, 1.5, 8, k.WHITE, MAT.gloss); k.show('box', 0, 2.5, 40, 11, 0.16, 1.7, [0.8, 0.16, 0.12], MAT.gloss); k.show('sphere', 0, 2.2, 40.6, 0.6, 0.7, 1.4, k.DARK, MAT.gloss); k.show('box', 0, 2.1, 44.2, 0.14, 1.3, 1, [0.8, 0.16, 0.12], MAT.gloss); k.show('box', 0, 1.7, 36.9, 2.6, 0.2, 0.08, k.IRON, MAT.metal, 0, 0, 0.6); k.hard(-0.8, 37, 0.8, 45, 0, 2.4); k = moved(k, 0, 4.6);
    halves(k, (k, s) => {
      k.glide(-39.4, 9, -39.4, 21, 0.7, 4.8); k.container(-40, -14, false, BOXES[s > 0 ? 0 : 5]); k.crates(-36, 23.4, 2); k.glide(-35.4, -8, -35.4, 2, 0.7, 4.8);
    });
    k.litter(30, 44, 4, 2.6, [(x, z) => k.crates(x, z, 1), (x, z) => k.barrel(x, z, YELLOW), (x, z) => k.box(x - 1.3, z - 0.35, x + 1.3, z + 0.35, 0, 1, k.WHITE, MAT.blocks)]);
  },

  scaffold(k) {
    const U = 14, L = U - 2.8, CEMENT = [0.6, 0.6, 0.58], ORANGE = [0.9, 0.45, 0.1], GLOW = [1, 0.6, 0.15], AD = [0.2, 0.24, 0.32];
    halves(k, (k, s) => {
      // More roof behind the offices, and a water tank
      k.tank(-35.6, 15.6, 2.1, 3, [0.5, 0.36, 0.25], U); k.glide(-38, 8, -30.6, 8, U + 0.5, U + 4.4, AD, GLOW, U); k.glide(-31, -21, -31, -11.6, U + 0.5, U + 4.4, AD, GLOW, U);
      for (const [x, z] of [[-36, -16], [-34.6, -5], [-30.4, 20]]) { k.box(x - 1.4, z - 0.9, x + 1.4, z + 0.9, U, U + 1.1, [0.7, 0.72, 0.74], MAT.metal); k.show('cyl', x, U + 1.15, z, 0.6, 0.12, 0.6, k.IRON, MAT.metal); }
      // A lower roof across the gap. There's a gangway, or you can take the billboards
      k.box(-12, 33, 12, 47, 0, L, CEMENT, MAT.blocks); for (let y = 2; y < L - 1; y += 3.2) k.box(-12.1, 32.9, 12.1, 47.1, y, y + 1.6, [0.12, 0.17, 0.24], MAT.gloss, false);
      k.box(-1.1, 24, 1.1, 33.2, L - 0.22, L, [0.52, 0.38, 0.24], MAT.planks); for (const x of [-1.05, 1.05]) k.show('box', x, L + 0.9, 28.7, 0.06, 0.06, 8.6, ORANGE, MAT.metal); k.glide(-13.8, 25, -13.8, 37, L + 0.6, U + 2.6, AD, GLOW); k.glide(6.4, 25.4, 6.4, 32.4, L + 0.4, L + 4.6, AD, GLOW);
      k.container(-6.6, 40, false, BOXES[s > 0 ? 0 : 2], { y: L, open: true }); k.container(4, 43.6, true, BOXES[s > 0 ? 3 : 1], { y: L }); k.box(1.4, 36.4, 3, 38.6, L, L + 1.1, k.WOOD, MAT.planks); k.tank(9, 37, 1.4, 2.2, [0.7, 0.72, 0.74], L); k.box(-2.6, 45.6, 0.4, 46.4, L, L + 1.1, CEMENT, MAT.blocks);
    });
  },

  marketday(k) {
    const MUD = [0.74, 0.55, 0.38], PALE = [0.84, 0.7, 0.52], GLOW = [1, 0.65, 0.2], cloth = [[0.75, 0.2, 0.15], [0.15, 0.4, 0.6], [0.85, 0.6, 0.15], [0.25, 0.5, 0.3]];
    halves(k, (k, s) => {
      const c = s > 0 ? PALE : [0.8, 0.62, 0.46];
      // An inn round the back, with its roof open to anybody
      k.room(-12, 34, 3, 45, 3.08, c, MAT.plaster, { n: [k.WIDE(4, 2.2), k.WINDOW(9), k.DOOR(13)], s: [k.DOOR(7)], w: [k.DOOR(4), k.WINDOW(8)], e: [k.WIDE(4, 2.2)] }, { lip: 0.7, ground: [[0.6, 0.42, 0.3], MAT.blocks], roof: MUD }); k.wall(-4.6, 34.2, -4.6, 44.8, 3.06, c, MAT.plaster, [k.WIDE(6.5, 2.2)], { t: 0.2 });
      k.stairs(-13.1, 44.6, 2, 1.8, 12, { c: MUD, e: MAT.plaster }); k.box(-14, 35, -12.1, 38, 0, 3.36, MUD, MAT.plaster); k.sofa(-9.6, 43.6, true, cloth[1]); k.box(-1.6, 37.6, 0.4, 39, 0, 0.9, k.WOOD, MAT.planks);
      k.glide(-31, 30.6, -17, 30.6, 0, 4.4, MUD, GLOW); k.glide(12, 31.4, 25, 31.4, 0, 4.4, PALE, GLOW); k.stall(-19.6, 36, true, cloth[s > 0 ? 0 : 2]);
      k.wall(10, 34.6, 10, 47, 2.4, MUD, MAT.plaster, [k.WIDE(6, 2.4)]); k.lorry(19, 36.4, 1.45); k.crates(13.4, 41, 2);
      // Home: a well, behind walls
      k.glide(-37.4, -22, -37.4, -10, 0, 4.4, MUD, GLOW); k.glide(-37.4, 9, -37.4, 21, 0, 4.4, PALE, GLOW); k.tank(-40.4, 11, 1.2, 0.95, [0.6, 0.52, 0.42], 0, false); k.wreck(-40.6, -15.6, 0.3, [0.5, 0.42, 0.3]); k.bags(-33, 26, true, 5); k.crates(-34, -2, 2); k.bags(-33, 6, false, 5); k.tree(-47, 21, 'cactus', 1.1); k.tree(-38, -29, 'cactus', 1.1); k.tree(-20, 47, 'cactus', 1);
    });
    k.litter(30, 43, 4, 2.6, [(x, z) => k.crates(x, z, 1), (x, z) => k.barrel(x, z, [0.2, 0.4, 0.5]), (x, z) => k.bags(x, z, true, 5)]);
  },

  riflerange(k) {
    const PLY = [0.72, 0.55, 0.34], TIN = [0.5, 0.52, 0.48], GREEN = [0.3, 0.38, 0.26], GLOW = [1, 0.75, 0.2];
    halves(k, (k, s) => {
      const c = s > 0 ? GREEN : TIN;
      // The assault course: a wall, a pipe, hurdles, and boards to run along
      k.box(-14, 31.8, -7, 32.2, 0, 2.6, PLY, MAT.wood); k.tube(3.4, 35.6, true, 10); for (let i = 0; i < 3; i++) { const x = -4 - i * 2.4; k.box(x - 0.12, 36, x + 0.12, 39.4, 0.7 + i * 0.12, 1 + i * 0.12, k.WOOD, MAT.wood); for (const z of [36.2, 39.2]) k.show('box', x, 0.5, z, 0.2, 1.1, 0.2, k.WOOD, MAT.wood); }
      k.glide(-13, 27.6, 1, 27.6, 0.5, 4.6, PLY, GLOW); k.glide(-31.4, -21, -31.4, -9, 0.5, 4.6, PLY, GLOW); k.glide(-31.4, 10, -31.4, 20, 0.5, 4.6, PLY, GLOW);
      // A dug-in bunker, and a second lookout
      k.room(-27, 27, -18, 35, 2.5, [0.5, 0.5, 0.46], MAT.blocks, { n: [k.WIDE(4.5, 2.2)], s: [k.DOOR(3)], w: [[4, 4, 1, 1.8]], e: [k.DOOR(4)] }, { ground: [[0.4, 0.36, 0.28], MAT.concrete] }); k.bags(-22.5, 24.8, true, 5); k.deck(12, 31, 18, 37, 3.08, k.WOOD, MAT.planks, 'new'); k.stairs(15, 43.05, 2, 1.9, 11, { c: k.WOOD, e: MAT.planks }); k.box(11.6, 30.6, 18.4, 37.4, 5.7, 5.85, TIN, MAT.tin); for (const x of [12.1, 17.9]) for (const z of [31.1, 36.9]) k.show('box', x, 4.4, z, 0.14, 2.6, 0.14, k.WOOD, MAT.wood);
      k.crates(-37, 11, 2); k.crates(-36.6, -14, 2); k.bags(-34, -3, false, 5); k.crates(-34.6, 4, 1); k.tree(-42, 13.6, 'pines', 1.1); k.tree(-38, -24.6, 'oaks', 1); k.tree(-14, 41, 'pines', 1.2); k.tree(24, 34, 'pines', 1.1); k.tree(-32, 28, 'oaks', 0.9);
    });
    k.litter(28, 43, 5, 2.4, [(x, z) => k.bags(x, z, true, 5), (x, z) => k.crates(x, z, 1), (x, z) => k.barrel(x, z, [0.24, 0.34, 0.22])]);
  },

  villa(k) {
    const RENDER = [0.93, 0.91, 0.86], SLATE = [0.25, 0.27, 0.3], TEAK = [0.5, 0.32, 0.18], LAWN = W.leaf.map(v => v * 0.8), GLOW = [0.95, 0.6, 0.2];
    halves(k, (k, s) => {
      // Raised gardens, with a summer house on top
      const G = moved(k, 2.6, -3.4);
      G.box(-27, 31, -10, 44, 0, 1.12, RENDER, MAT.plaster); G.box(-26.6, 31.4, -10.4, 43.6, 1.12, 1.16, LAWN, MAT.leaves, false); G.stairs(-18.5, 28.8, 0, 3.4, 4, { c: RENDER, e: MAT.blocks }); G.stairs(-7.8, 37.5, 3, 3, 4, { c: RENDER, e: MAT.blocks });
      for (const x of [-22, -15]) for (const z of [35, 41]) { G.show('cyl', x, 2.6, z, 0.18, 3, 0.18, k.WHITE, MAT.blocks); G.hard(x - 0.15, z - 0.15, x + 0.15, z + 0.15, 1.12, 4.1); } G.box(-22.5, 34.5, -14.5, 41.5, 4.1, 4.35, SLATE, MAT.blocks); G.box(-19.8, 37, -17.2, 39, 1.12, 1.95, TEAK, MAT.planks); G.box(-26.4, 33, -25.4, 40, 1.12, 2, LAWN, MAT.leaves); G.box(-14, 42.4, -11, 43.4, 1.12, 2, LAWN, MAT.leaves);
      // A tennis court with screens you can run along
      G.floor(7, 31, 25, 43, [0.2, 0.42, 0.34], MAT.blocks, 0.05); for (const q of [[7.6, 31.6, 24.4, 31.75], [7.6, 42.25, 24.4, 42.4], [7.6, 31.6, 7.75, 42.4], [24.25, 31.6, 24.4, 42.4], [11.4, 36.9, 20.6, 37.05]]) G.floor(...q, k.WHITE, 0, 0.06); G.box(15.92, 31.2, 16.08, 42.8, 0, 0.95, [0.85, 0.85, 0.82], MAT.knit); G.glide(8, 29.6, 21, 29.6, 0.5, 4.6, SLATE, GLOW); G.glide(27, 32, 27, 42, 0.5, 4.6, SLATE, GLOW);
      k.glide(-37.6, -23, -37.6, -11, 0.5, 4.6, RENDER, GLOW); k.glide(-37.6, 9, -37.6, 20, 0.5, 4.6, RENDER, GLOW); k.wreck(-41, 11.4, 0.5, [0.9, 0.9, 0.92]); k.wreck(-40.6, -15, -0.4, s > 0 ? [0.1, 0.25, 0.6] : [0.1, 0.4, 0.2]); k.hedge(-33, 25, 3, 0.55); k.hedge(-34, -2.4, 0.55, 2.6); k.hedge(-34, 5, 0.55, 1.6); k.hedge(-3, 31.6, 0.55, 3); k.hedge(-30, -32, 3, 0.55);
      for (const [x, z] of [[-40, 25], [-47, -13], [-33, 38], [-4, 47], [3, 28.6], [-49, 14]]) k.tree(x, z, 'palms', 1.15);
    });
    k.litter(32, 43, 5, 2.8, [(x, z) => k.box(x - 1.2, z - 0.4, x + 1.2, z + 0.4, 0, 1.05, RENDER, MAT.plaster), (x, z) => k.crates(x, z, 1), (x, z) => k.hedge(x, z, 1.4, 0.5)]);
  },

  coldfront(k) {
    const PANEL = [0.6, 0.66, 0.7], RED = [0.62, 0.16, 0.12], TOP = [0.92, 0.95, 1], CEMENT = [0.5, 0.53, 0.56], ICE = [0.6, 0.82, 0.95];
    halves(k, (k, s) => {
      const cap = (x0, z0, x1, z1, y) => k.show('soft', (x0 + x1) / 2, y + 0.05, (z0 + z1) / 2, x1 - x0, 0.16, z1 - z0, TOP);
      // A shed for the snowcat, with a store room up a flight of steps
      k.room(-13, 29, 1, 40, 4, PANEL, MAT.tin, { n: [[7, 6, 0, 3.4]], s: [k.DOOR(3), k.DOOR(11)], w: [k.WIDE(5, 2.4)], e: [k.WIDE(4, 2.4)] }, { ground: [CEMENT, MAT.blocks] }); cap(-13.2, 28.8, 1.2, 40.2, 4.25); k.box(-7.4, 32, -4.8, 36.8, 0.5, 1.5, [0.85, 0.3, 0.1], MAT.gloss); k.box(-7.2, 34.2, -5, 36.6, 1.5, 2.5, [0.85, 0.3, 0.1], MAT.gloss); k.show('box', -6.1, 2.05, 34.16, 1.9, 0.6, 0.05, k.DARK, MAT.gloss); for (const q of [-1.3, 1.3]) k.box(-6.1 + q - 0.35, 31.6, -6.1 + q + 0.35, 37.2, 0, 0.75, k.IRON, MAT.metal); k.box(-1, 37, 0.6, 39.6, 0, 1.3, k.WOOD, MAT.planks);
      // Fuel, and slabs of ice standing up out of the snow
      k.tank(-25, -29, 2.6, 4, [0.7, 0.72, 0.75]); k.tank(-18.6, -31.6, 2.2, 3.4, [0.7, 0.72, 0.75]); k.pipe(-22.4, -26.4, -16, -26.4, 0.8, 0.35, RED);
      k.glide(-31, 25.4, -17, 25.4, 0, 4.4, ICE, [0.3, 0.7, 1]); k.glide(-35.4, 9, -35.4, 20, 0, 4.4, ICE, [0.3, 0.7, 1]); k.glide(-35.4, -24, -35.4, -12, 0, 4.4, ICE, [0.3, 0.7, 1]); k.glide(-8, -28.4, 5, -28.4, 0, 4.4, ICE, [0.3, 0.7, 1]);
      k.container(12, 32, false, BOXES[1], { open: true }); k.container(18.6, 35, true, BOXES[4]); k.container(18.6, 35, true, BOXES[0], { y: 2.6 }); k.crates(-24, 32, 2); k.crates(-39.4, 11, 2); k.bags(-39, -14, true, 5); k.crates(-34, -2, 2); k.bags(-33, 5, false, 5); for (const [x, z] of [[-42, -20], [-44, 17], [-28, 39], [7, 42], [-32, -34], [26, 28]]) k.tree(x, z, 'pines', 1.15);
    });
    k.litter(33, 43, 5, 2.6, [(x, z) => k.crates(x, z, 1), (x, z) => k.barrel(x, z, [0.2, 0.35, 0.45]), (x, z) => k.box(x - 0.9, z - 0.6, x + 0.9, z + 0.6, 0, 1.2, ICE, MAT.gloss)]);
  }
};
for (const id in OUTSKIRTS) LAYOUT[id].more = OUTSKIRTS[id];
