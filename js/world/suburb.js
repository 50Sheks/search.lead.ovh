/* Cul-de-Sac: two show homes facing each other across a turning circle, on a test site that hasn't been tested yet.
   Everything is laid out for the -x end, facing +x, and turned round for the other */
'use strict';

LAYOUT.culdesac = {
  roads: () => [straight(0, -76, 0, 76)], pads: [],
  spawns: [[-43, -14], [-46.4, -6], [-46.6, 4], [-44, 14], [-41, 21], [-41, -21], [-37, 28], [-34, -31], [-42.4, 8], [-43, -9.6]],
  build(k, add, { house }) {
    const CYAN = [0.2, 0.8, 0.95], CEMENT = [0.62, 0.62, 0.6], TAR = [0.13, 0.13, 0.145], LAWN = W.leaf.map(v => v * 0.75);
    // The neighbours, looking in through the glass
    for (let i = 0; i < 14; i++) { const a = (i + 0.5) / 14 * TAU, x = Math.sin(a) * 68, z = Math.cos(a) * 68; if (Math.abs(x) > 14) house(x, z, Math.abs(x) > Math.abs(z) ? (x > 0 ? 3 : 1) : z > 0 ? 2 : 0); }
    // The turning circle, with a kerb round it, and a bus and a removal trailer parked either side of the sales office
    k.disc(0, 0, 15.6, CEMENT, 0.05); k.disc(0, 0, 14.6, TAR, 0.065); for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; if (Math.abs(Math.sin(a)) > 0.35) k.show('box', Math.sin(a) * 10.5, 0.07, Math.cos(a) * 10.5, 0.16, 0.02, 1.7, [0.85, 0.85, 0.8], 0, a + Math.PI / 2); }
    k.bus(-11.6, -13.4, 0.1); trailer(11.6, 13.4);
    k.wreck(13.4, -9.4, 0.7, [0.72, 0.2, 0.16]); k.wreck(-13.4, 9.4, 0.6, [0.2, 0.45, 0.62]); k.crates(-0.4, -13.6, 1); k.crates(0.4, 14.6, 1);
    function trailer(x, z) {                             // you can run right through it
      const C = [0.88, 0.9, 0.92], F = 0.5, w = 1.45, l = 4.6; k.box(x - w, z - l, x + w, z + l, F - 0.2, F, k.IRON, MAT.metal); for (const s of [-1, 1]) { k.box(x + s * w - 0.06, z - l, x + s * w + 0.06, z + l, F, F + 2.5, C, MAT.tin); k.show('box', x + s * (w + 0.08), F + 1.25, z, 0.03, 0.5, l * 2, [0.9, 0.45, 0.12], MAT.metal); k.box(x - w, z + s * (l + 0.35) - 0.35, x + w, z + s * (l + 0.35) + 0.35, 0, 0.25, k.IRON, MAT.metal); for (const q of [-3, -2]) k.show('cyl', x + s * (w - 0.1), 0.42, z + q, 0.42, 0.3, 0.42, k.RUBBER, 0, 0, 0, Math.PI / 2); }
      k.box(x - w - 0.06, z - l, x + w + 0.06, z + l, F + 2.5, F + 2.62, C, MAT.tin); k.box(x - 1.2, z - 3, x - 0.3, z - 1.6, F, F + 0.95, k.WOOD, MAT.planks); k.box(x + 0.3, z + 1.4, x + 1.2, z + 2.8, F, F + 0.95, k.WOOD, MAT.planks);
    }
    for (const s of [-1, 1]) {                           // both ends of the road: a barrier, and hoardings to run along
      k.barrier(-5.4, s * 44, 5.4, s * 44); k.glide(-7, s * 32, 7, s * 32, 0.7, 4.4); k.wreck(s * 4, s * 27.4, s * 1.3, [0.86, 0.66, 0.2]);
      k.box(-3.4, s * 36 - 0.7, 3.4, s * 36 + 0.7, 0, 1.15, CEMENT, MAT.blocks); k.show('box', 0, 0.75, s * 35.27, 6.4, 0.25, 0.04, [0.95, 0.75, 0.15]); k.show('box', 0, 0.75, s * 36.73, 6.4, 0.25, 0.04, [0.95, 0.75, 0.15]);
    }
    halves(k, (k, s) => {
      const SKIN = s > 0 ? [0.86, 0.72, 0.34] : [0.38, 0.62, 0.58], PALE = [0.9, 0.91, 0.9], FLOORS = [0.55, 0.38, 0.24], ROOF = [0.3, 0.32, 0.36], H = 3.08, T = { t: 0.26, trim: PALE };
      /* The house: 13 m deep and 16 wide. Living room at the front, kitchen at the back, two bedrooms over them */
      k.floor(-33, -6, -20, 10, FLOORS, MAT.planks, 0.07); k.floor(-20, -8, -13.6, -5.2, CEMENT, MAT.blocks, 0.045); k.floor(-20, -2.6, -14.6, 0.6, CEMENT, MAT.blocks, 0.045);
      k.wall(-20, -6, -20, 10, 2.88, SKIN, MAT.plaster, [k.WIDE(5, 2.2), [11, 4, 0.8, 2.3]], T); k.wall(-33, -6, -33, 10, 2.88, SKIN, MAT.plaster, [k.WINDOW(5, 2), k.WIDE(11.5, 2.4)], T); k.wall(-33, 10, -20, 10, 2.88, SKIN, MAT.plaster, [k.WINDOW(3, 2), k.WIDE(8, 2)], T); k.wall(-33, -6, -20, -6, 2.88, SKIN, MAT.plaster, [k.DOOR(10)], T);
      k.wall(-26.6, -3.9, -26.6, 10, 2.88, PALE, MAT.plaster, [k.WIDE(4.2, 2.6), k.DOOR(11.4)], { t: 0.18 });
      k.stairs(-32.6, -4.95, 1, 1.7, 11, { c: FLOORS, e: MAT.planks });
      // Upstairs, with the stairs coming up through the corner
      k.box(-33, -4.05, -20, 10, 2.88, H, FLOORS, MAT.planks); k.box(-26.55, -6, -20, -4.05, 2.88, H, FLOORS, MAT.planks); k.box(-32.8, -4.12, -27.6, -4, H, H + 0.9, PALE, MAT.metal);
      k.wall(-20, -6, -20, 10, 2.7, SKIN, MAT.plaster, [k.WINDOW(3.4, 2), [10, 5, 0.75, 2.3]], { ...T, y: H }); k.wall(-33, -6, -33, 10, 2.7, SKIN, MAT.plaster, [k.WIDE(10, 3)], { ...T, y: H }); k.wall(-33, 10, -20, 10, 2.7, SKIN, MAT.plaster, [k.WINDOW(9, 2.6)], { ...T, y: H }); k.wall(-33, -6, -20, -6, 2.7, SKIN, MAT.plaster, [k.WINDOW(9.6, 2.4)], { ...T, y: H });
      k.wall(-26.6, -4, -26.6, 10, 2.7, PALE, MAT.plaster, [k.DOOR(2.4), k.WIDE(10, 2.6)], { t: 0.18, y: H });
      k.box(-33.7, -6.7, -19, 10.7, H + 2.7, H + 2.95, PALE, MAT.plaster); k.box(-33.2, -6.2, -19.6, 10.2, H + 2.95, H + 3.05, ROOF, MAT.blocks); k.show('box', -19, H + 2.82, 2, 0.06, 0.12, 17.4, CYAN, 0.8); k.box(-29.4, 1, -28, 2.6, H + 3.05, H + 4.2, [0.55, 0.3, 0.24], MAT.concrete);
      k.box(-20, 1.4, -18.4, 9.2, 2.72, 2.9, PALE, MAT.plaster); for (const z of [1.7, 8.9]) { k.show('box', -18.6, 1.36, z, 0.18, 2.72, 0.18, PALE); k.hard(-18.72, z - 0.12, -18.48, z + 0.12, 0, 2.72); }       // a porch to hop up on, under the big window
      // A balcony over the garden, with steps down
      k.box(-36.6, -2, -33, 8.6, H - 0.2, H, PALE, MAT.plaster); k.box(-36.6, -2, -36.45, 6.2, H, H + 0.9, SKIN, MAT.plaster); k.box(-36.6, -2, -33.2, -1.85, H, H + 0.9, SKIN, MAT.plaster); for (const z of [-1.7, 3, 8.2]) { k.show('box', -36.4, 1.44, z, 0.18, 2.88, 0.18, PALE); k.hard(-36.5, z - 0.1, -36.3, z + 0.1, 0, 2.88); }
      k.stairs(-35.4, 14.6, 2, 1.9, 11, { c: PALE, e: MAT.planks, open: true });
      // Furniture
      k.box(-32.7, 0.2, -32, 4.2, 0, 0.95, PALE, MAT.gloss); k.box(-30, 1, -28.4, 3, 0, 0.92, [0.3, 0.32, 0.35], MAT.gloss); k.show('box', -32.55, 1.75, 2, 0.35, 0.7, 3.4, SKIN, MAT.knit); k.box(-32.7, 8.4, -31.8, 9.7, 0, 1.9, [0.8, 0.83, 0.86], MAT.metal);
      k.sofa(-24.4, 8.9, true, [0.28, 0.42, 0.5]); k.box(-25.2, 5.6, -23.6, 6.5, 0, 0.42, k.WOOD, MAT.planks); k.box(-26.4, -3, -26, -0.9, 0, 0.6, k.WOOD, MAT.planks); k.show('box', -26.2, 1.1, -1.95, 0.1, 0.85, 1.6, k.DARK, MAT.gloss); k.dummy(-22, 8.6, [0.75, 0.3, 0.25]); k.dummy(-29.4, 7.8, [0.3, 0.45, 0.7]);
      k.box(-24.8, 6.8, -22.6, 9.6, H, H + 0.55, [0.75, 0.78, 0.82], MAT.knit); k.box(-24.8, 9.4, -22.6, 9.7, H, H + 1.1, k.WOOD, MAT.planks); k.box(-31.8, -2.8, -29.6, 0, H, H + 0.55, [0.7, 0.45, 0.4], MAT.knit); k.box(-32.6, 8.6, -30.4, 9.7, H, H + 1.9, k.WOOD, MAT.planks);
      /* The garage, joined on. Its flat roof is under a bedroom window */
      const G = s > 0 ? [0.8, 0.78, 0.72] : [0.62, 0.68, 0.7]; k.floor(-32, -16, -21, -6.1, [0.42, 0.42, 0.43], MAT.blocks, 0.06); k.wall(-21, -16, -21, -6.1, 2.88, G, MAT.plaster, [k.WIDE(5, 5.6)], T); k.wall(-32, -16, -32, -6.1, 2.88, G, MAT.plaster, [k.DOOR(6.8)], T); k.wall(-32, -16, -21, -16, 2.88, G, MAT.plaster, [k.WINDOW(3, 2), k.DOOR(8)], T); k.box(-32.3, -16.3, -20.6, -6.1, 2.88, H, ROOF, MAT.blocks); k.show('box', -20.6, 2.76, -11, 0.08, 0.14, 9, CYAN, 0.8);
      k.box(-31.7, -15.6, -30.8, -11.4, 0, 0.95, k.WOOD, MAT.planks); for (let i = 0; i < 4; i++) k.show('box', -31.6, 1.7, -14.9 + i, 0.16, 0.5, 0.3, hsl(i * 0.27, 0.5, 0.45)); k.wreck(-25, -13.6, Math.PI / 2, s > 0 ? [0.55, 0.12, 0.1] : [0.12, 0.2, 0.42]); k.floor(-20.6, -14.6, -13.6, -7.8, CEMENT, MAT.blocks, 0.045);
      /* The front garden, open to the road */
      k.hedge(-17.4, 13.4, 0.5, 2.6); k.fence(-15.4, -19.6, -15.4, -26.4, 1.05, PALE, true); k.fence(-15.4, 18.6, -15.4, 26, 1.05, PALE, true); k.postbox(-14.4, -4.2); k.lamp(-9, 17.4); k.lamp(-9, -18.4); k.dummy(-17, -5, [0.85, 0.7, 0.3]); k.tree(-13.6, 30, 'oaks', 0.9); k.tree(-14, -31, 'oaks', 0.95);
      k.box(-16.2, 4, -15, 6.8, 0, 1.1, CEMENT, MAT.blocks); k.box(-16, 4.2, -15.2, 6.6, 1.1, 1.35, LAWN, MAT.leaves, false);
      /* The back garden: a hot tub, a shelter that didn't get finished, a greenhouse, and a tall screen to run along on each side */
      k.fence(-33.4, -8.6, -42, -8.6, 1.25, PALE); k.fence(-39.6, 18, -48, 18, 1.25, PALE); k.shed(-43, -16.6); k.table(-41.4, 3.4); k.tank(-41.6, 12.6, 1.5, 0.85, k.WOOD, 0, false); k.disc(-41.6, 12.6, 1.3, [0.25, 0.7, 0.82], 0.92);
      k.box(-47.6, -3.6, -43.8, -3.2, 0, 1.5, CEMENT, MAT.blocks); k.box(-47.6, 0.6, -43.8, 1, 0, 1.5, CEMENT, MAT.blocks); k.box(-47.6, -3.6, -43.8, 1, 1.5, 1.75, CEMENT, MAT.blocks); k.show('cyl', -45.7, 1.85, -1.3, 0.6, 0.2, 0.6, k.IRON, MAT.metal);
      k.glide(-40, -18.4, -27, -18.4, 0.6, 4.6); k.glide(-31, 20.4, -18, 20.4, 0.6, 4.6); k.glide(-26, -25.6, -14, -25.6, 0.6, 4.6);
      const F = [0.75, 0.85, 0.85]; k.room(-31, 25, -22, 32, 2.7, F, -2, { n: [k.WIDE(4.5, 2.4)], s: [k.WIDE(4.5, 2.4)], w: [k.WINDOW(3.5, 3)], e: [k.WINDOW(3.5, 3)] }, { t: 0.14, roof: F.map(v => v * 0.8), ground: [[0.4, 0.3, 0.2], MAT.concrete] }); for (const z of [26.2, 30.8]) for (const x of [-29.6, -23.4]) { k.box(x - 1, z - 0.4, x + 1, z + 0.4, 0, 0.8, k.WOOD, MAT.planks); k.box(x - 0.9, z - 0.3, x + 0.9, z + 0.3, 0.8, 1.15, LAWN, MAT.leaves, false); }
      k.crates(-37, 23.4, 2); k.crates(-36.6, -30, 2); k.tree(-46, 27, 'oaks', 1); k.tree(-50.6, -11, 'oaks', 1.05); k.tree(-37.4, 40, 'oaks', 1); k.tree(-22, -45, 'oaks', 1); k.tree(-23, 46, 'oaks', 1);
      k.room(-29.4, -38, -20.4, -30, 2.8, [0.5, 0.36, 0.26], MAT.planks, { n: [k.DOOR(3)], s: [k.WIDE(6, 2.4)], w: [k.DOOR(4)], e: [k.WINDOW(4, 2)] }, { ground: [CEMENT, MAT.blocks] }); k.box(-28.6, -37.2, -26, -36.2, 0, 0.95, k.WOOD, MAT.planks); k.bags(-18, 38, true, 5);
    });
    k.litter(36, 47, 5, 2.6, [(x, z) => k.crates(x, z, 1), (x, z) => k.barrel(x, z, [0.25, 0.4, 0.5]), (x, z) => k.dummy(x, z, hsl((x * 0.07 + 5) % 1, 0.45, 0.5)), (x, z) => k.table(x, z)]);
  }
};
