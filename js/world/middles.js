/* What's in the middle of each small multiplayer map: a building with rooms and corners to fight round up close. The ground either side of it
   is left open, for longer shots, so there are always three ways through. Each is laid out for the -x end and turned round for the other */
'use strict';

const MIDDLES = {
  /* The sales office. Nobody has bought anything yet */
  culdesac(k) {
    const CEMENT = [0.62, 0.62, 0.6], PALE = [0.9, 0.91, 0.9], SKIN = [0.3, 0.42, 0.5], FLOORS = [0.55, 0.38, 0.24], CYAN = [0.2, 0.8, 0.95], ROOF = [0.3, 0.32, 0.36], T = { t: 0.26, trim: PALE };
    k.floor(-8.6, -6.2, 8.6, 6.2, FLOORS, MAT.planks, 0.085); k.box(-9, -6.6, 9, 6.6, 2.88, 3.1, PALE, MAT.plaster); k.floor(-8.7, -6.3, 8.7, 6.3, ROOF, MAT.blocks, 3.12);
    halves(k, (k, s) => {
      k.wall(-8.6, -6.2, 8.6, -6.2, 2.88, SKIN, MAT.plaster, [k.DOOR(3), k.WINDOW(8.6, 2.6), [13.6, 3, 0.8, 2.3]], T); k.wall(-8.6, -6.2, -8.6, 6.2, 2.88, SKIN, MAT.plaster, [k.WINDOW(2.6, 2), k.WIDE(7.6, 2.8)], T);
      k.wall(-2.9, -6.1, -2.9, 6.1, 2.88, PALE, MAT.plaster, [k.WINDOW(2.8, 2), k.WIDE(9.4, 2.2)], { t: 0.18 });
      k.box(-6.8, -2.6, -4.4, -1.8, 0, 1.05, k.WOOD, MAT.planks); k.show('box', -5.6, 1.3, -2.2, 0.7, 0.42, 0.06, k.DARK, MAT.gloss); k.sofa(-7.6, 4.9, true, [0.75, 0.3, 0.2]); k.box(-2.7, -5.9, -1.5, -5.1, 0, 1.9, PALE, MAT.knit); k.lampAt(-5.6, 2.7, 1); k.dummy(-3.8, -5.2, [0.85, 0.7, 0.3]);
      k.show('box', 0, 3.75, -6.5, 6.4, 1.1, 0.14, k.DARK, MAT.gloss); for (let i = 0; i < 9; i++) k.show('box', -2.6 + i * 0.65, 3.75, -6.6, 0.34, 0.6, 0.05, CYAN, 0.9);        // the sign
      k.box(-9, -6.6, -4, -6.45, 3.1, 3.95, PALE, MAT.plaster); k.box(-9, -2, -8.85, 6.6, 3.1, 3.95, PALE, MAT.plaster); k.box(-5.4, 0.6, -3.6, 2.2, 3.1, 4.2, [0.7, 0.72, 0.74], MAT.metal); k.stairs(-10, 0.05, 2, 1.9, 11, { c: CEMENT }); k.box(-10.95, -8, -9.05, -6, 0, 3.1, CEMENT, MAT.blocks);
    });
    // A scale model of the street, on a table
    k.box(-1.1, -0.8, 1.1, 0.8, 0, 0.9, k.WOOD, MAT.planks); k.show('box', 0, 0.93, 0, 2, 0.05, 1.4, [0.3, 0.5, 0.25], MAT.leaves); for (const s of [-1, 1]) k.show('box', s * 0.65, 1.06, 0, 0.32, 0.2, 0.4, s > 0 ? [0.86, 0.72, 0.34] : [0.38, 0.62, 0.58]);
  },

  /* The fish market. You can smell it from here */
  fishdock(k) {
    const TIN = [0.3, 0.44, 0.5], STEEL = [0.72, 0.76, 0.78], ICE = [0.9, 0.95, 1];
    k.box(-8.7, -6.7, 8.7, 6.7, 2.9, 3.1, TIN.map(v => v * 0.7), MAT.tin); k.floor(-8.4, -6.4, 8.4, 6.4, [0.55, 0.6, 0.62], MAT.gloss, 0.05);
    halves(k, k => {
      k.wall(-8.4, -6.4, 8.4, -6.4, 2.9, TIN, MAT.tin, [k.WIDE(3, 2.4), k.WINDOW(8.4, 2.4), k.DOOR(14)]); k.wall(-8.4, -6.4, -8.4, 6.4, 2.9, TIN, MAT.tin, [k.WINDOW(2.8, 2), k.WIDE(8.4, 3)]); k.wall(-3, -6.2, -3, 1.4, 2.9, STEEL, MAT.tin, [k.DOOR(1.6)], { t: 0.2 });
      for (const [x, z] of [[-6, -2.4], [-6, 1.6], [0.2, -2.6]]) { k.box(x - 1.1, z - 0.55, x + 1.1, z + 0.55, 0, 0.9, STEEL, MAT.gloss); for (let i = 0; i < 4; i++) k.show('sphere', x - 0.75 + i * 0.5, 0.92, z, 0.2, 0.05, 0.34, ICE, MAT.gloss); for (let i = 0; i < 3; i++) k.show('sphere', x - 0.6 + i * 0.6, 0.99, z, 0.05, 0.035, 0.2, [0.5, 0.58, 0.66], MAT.gloss, i * 0.4); }
      k.lampAt(-5.6, 2.7, 0); k.lampAt(0, 2.7, -4); k.box(-7.9, 4.6, -6.7, 5.8, 0, 1.5, [0.85, 0.88, 0.9], MAT.gloss); k.crates(-0.8, 4.9, 1);
    });
  },

  /* The drill floor, closed in round the bottom of the tower */
  derrick(k) {
    const TIN = [0.56, 0.4, 0.28], STEEL = [0.5, 0.46, 0.4], RUST = [0.5, 0.28, 0.16];
    k.floor(-9.2, -7.6, 9.2, 7.6, [0.42, 0.38, 0.33], MAT.metal, 0.04);
    halves(k, k => {
      // Its roof is the first floor, round two holes for the stairs
      for (const a of [[-9.4, -7.8, -6.35, -0.95], [-9.4, 0.95, -6.35, 7.8], [-6.35, -7.8, -4.6, -6.05], [-6.35, 1.8, -4.6, 7.8], [-4.6, -7.8, 4.6, -4.6]]) k.box(...a, 2.88, 3.08, STEEL, MAT.metal);
      k.wall(-9.2, -7.6, 9.2, -7.6, 2.88, TIN, MAT.tin, [k.WIDE(6.9, 2.4), k.WINDOW(11, 2.4), k.DOOR(16.4)]); k.wall(-9.2, -7.6, -9.2, 7.6, 2.88, TIN, MAT.tin, [k.DOOR(2.4), k.WINDOW(7.6, 2.4), k.WIDE(12.4, 2.4)]);
      k.wall(-4, -2.4, 2.2, -2.4, 2.88, TIN, MAT.tin, [], { t: 0.2 }); k.box(-8.6, 3, -7.4, 5, 0, 1.2, RUST, MAT.metal); k.box(0.6, -6.8, 3, -5.8, 0, 1.1, [0.3, 0.36, 0.3], MAT.metal); k.lampAt(-7.6, 2.6, 0.4); k.lampAt(0, 2.6, -5); k.barrel(-7.9, -6.4); k.box(-9.4, -7.8, -4.6, -7.65, 3.08, 3.95, RUST, MAT.metal); k.box(-9.4, 2.4, -9.25, 7.8, 3.08, 3.95, RUST, MAT.metal);
    });
  },

  /* Security, splitting the hall into three */
  departures(k) {
    const PALE = [0.84, 0.85, 0.86], BLUE = [0.15, 0.3, 0.52];
    for (const s of [-1, 1]) { k.wall(s * 14.6, -25.4, s * 14.6, -2.2, 3.1, PALE, MAT.blocks, [k.WIDE(4.6, 2.6), k.WINDOW(11.6, 3), k.WIDE(18.4, 2.8)], { trim: BLUE }); k.box(s * 14.6 - 0.8, -17.6, s * 14.6 + 0.8, -10, 3.1, 3.3, BLUE, MAT.metal); k.wall(Math.min(s * 4.6, s * 8.6), -15, Math.max(s * 4.6, s * 8.6), -15, 2.4, PALE, MAT.blocks, [], { trim: BLUE }); }
  },

  /* A floor that's only just been closed in, under the way across. Its roof is level with the other two */
  scaffold(k) {
    const U = 14, L = U - 2.8, BLOCK = [0.62, 0.6, 0.57], BOARD = [0.7, 0.56, 0.38];
    halves(k, k => {
      for (const a of [[-12, -8.5, -6.2, -1.8], [-12, 1.8, -6.2, 8.5], [-6.2, -8.5, 0, 8.5]]) k.box(...a, U - 0.25, U, BLOCK, MAT.blocks); k.box(-6.4, -1.8, -6.2, 1.8, U, U + 0.9, BOARD, MAT.planks);
      k.wall(-12, -8.4, 12, -8.4, 2.55, BLOCK, MAT.plaster, [k.WINDOW(3, 2), k.DOOR(7), k.WINDOW(12, 3), k.WIDE(17.6, 2.4)], { y: L });
      k.wall(-3, -8.2, -3, 2.6, 2.55, BOARD, MAT.planks, [k.WINDOW(3.4, 2)], { y: L, t: 0.16 }); k.box(-10.6, -6.6, -8.4, -5.4, L, L + 1.1, [0.72, 0.7, 0.64], MAT.knit); k.box(-8.6, 5, -6.6, 6.4, L, L + 1.1, k.WOOD, MAT.planks); k.box(-1.8, -6.6, -0.4, -5.4, L, L + 1.2, k.WOOD, MAT.planks); k.lampAt(-5, U - 0.45, 3); k.lampAt(0, U - 0.45, -4);
      k.box(-3, -5.4, -1, -4, U, U + 1.2, [0.7, 0.72, 0.74], MAT.metal); k.box(-9.6, -7.6, -7.4, -7, U, U + 1.1, BLOCK, MAT.blocks);
    });
  },

  /* The covered bazaar, and a helicopter that came in through the roof */
  marketday(k) {
    const MUD = [0.74, 0.55, 0.38], PALE = [0.84, 0.7, 0.52], H = 3.6;
    for (const a of [[-11.8, -7.7, -4.6, 7.7], [4.2, -7.7, 11.8, 7.7], [-4.6, 4.2, 4.2, 7.7], [-1.4, -7.7, 4.2, -4]]) k.box(...a, H, H + 0.25, MUD, MAT.plaster); k.floor(-11.5, -7.4, 11.5, 7.4, [0.6, 0.42, 0.3], MAT.blocks, 0.05);
    for (const [x, z, y, a] of [[-4.4, 1.4, 3.3, 0.4], [4, -2.6, 3.4, -0.5], [1.6, 4.1, 3.4, 1.2]]) k.show('box', x, y, z, 0.2, 0.2, 2.6, k.WOOD, MAT.wood, a, 0.5);        // what's left of the beams
    halves(k, (k, s) => {
      k.wall(-11.5, -7.4, 11.5, -7.4, H, PALE, MAT.plaster, s > 0 ? [k.WIDE(2.6, 2.4), k.WINDOW(6), k.WIDE(12.6, 2.6), k.DOOR(20)] : [k.WIDE(2.6, 2.4), k.WINDOW(7), k.WIDE(12, 2.6), k.DOOR(20)]); k.wall(-11.5, -7.4, -11.5, 7.4, H, PALE, MAT.plaster, [k.DOOR(2.6), k.WIDE(8.6, 3)]);
      k.wall(-5.6, -7.2, -5.6, -0.6, H, MUD, MAT.plaster, [k.WINDOW(2.8, 2)], { t: 0.24 }); k.box(-5.8, 3.6, -5, 4.4, 0, H, MUD, MAT.plaster); k.stall(-8.4, -4, false, s > 0 ? [0.6, 0.25, 0.5] : [0.25, 0.5, 0.3]); k.stall(-8.2, 5.6, true, s > 0 ? [0.75, 0.2, 0.15] : [0.15, 0.4, 0.6]); k.lampAt(-8.4, H - 0.4, 1); k.barrel(-6.4, -6.6, [0.2, 0.4, 0.5]);
      k.box(-11.8, 1.6, -11.6, 7.7, H + 0.25, H + 1, PALE, MAT.plaster); k.box(-11.8, -7.7, -6, -7.5, H + 0.25, H + 1, PALE, MAT.plaster); k.crates(-13.1, 6.2, 2);
    });
  },

  /* The indoor range: three long booths to shoot down, or get shot in */
  riflerange(k) {
    const TIN = [0.5, 0.52, 0.48], PLY = [0.72, 0.55, 0.34], GREEN = [0.3, 0.38, 0.26];
    k.box(-12.3, -8.3, 12.3, 8.3, 3, 3.25, TIN, MAT.tin); k.floor(-12, -8, 12, 8, [0.5, 0.42, 0.3], MAT.blocks, 0.045);
    halves(k, k => {
      k.wall(-12, -8, 12, -8, 3, GREEN, MAT.tin, [k.WIDE(4, 2.4), k.WINDOW(9.4, 2.6), k.WINDOW(14.6, 2.6), k.DOOR(20.6)]); k.wall(-12, -8, -12, 8, 3, GREEN, MAT.tin, [k.DOOR(2.6), k.WINDOW(8, 2.4), k.WIDE(13, 2.4)]);
      k.wall(-9, -2.7, 5, -2.7, 3, PLY, MAT.planks, [k.WINDOW(4, 2.4), k.DOOR(9.6)], { t: 0.18 }); k.box(-8.6, -5.8, -7.8, -3.4, 0, 1, k.WOOD, MAT.planks);
      for (const [x, z] of [[8.6, -5.4], [-6, 0.9]]) { k.box(x - 0.05, z - 0.55, x + 0.05, z + 0.55, 0.45, 1.9, PLY, MAT.wood); k.show('sphere', x, 2.1, z, 0.06, 0.32, 0.28, PLY, MAT.wood); k.show('cyl', x - 0.06, 1.35, z, 0.36, 0.04, 0.36, k.WHITE, 0, 0, 0, Math.PI / 2); k.show('cyl', x - 0.08, 1.35, z, 0.2, 0.04, 0.2, [0.85, 0.15, 0.1], 0, 0, 0, Math.PI / 2); }
      k.lampAt(-6, 2.7, -5.4); k.lampAt(4, 2.7, 0); k.box(-1, -7.2, 0.4, -6, 0, 1.2, k.WOOD, MAT.planks); k.barrel(-11.2, 0.4, [0.24, 0.34, 0.22]); k.box(-12.3, -8.3, -5, -8.15, 3.25, 4.1, GREEN, MAT.tin); k.box(-12.3, 0, -12.15, 8.3, 3.25, 4.1, GREEN, MAT.tin); k.box(-7, -1, -5, 0.4, 3.25, 4.4, [0.7, 0.72, 0.74], MAT.metal);
    });
  },

  /* A pool house, with a balcony all the way round the water */
  villa(k) {
    const RENDER = [0.93, 0.91, 0.86], SLATE = [0.25, 0.27, 0.3], TEAK = [0.5, 0.32, 0.18], GLASS = [0.55, 0.75, 0.8], Y = 3.08;
    k.floor(-11, -8.4, 11, 8.4, [0.8, 0.77, 0.7], MAT.blocks, 0.045); k.box(-11.3, -8.7, 11.3, 8.7, 5.8, 6.05, SLATE, MAT.blocks); for (let i = -2; i <= 2; i++) k.show('box', i * 4, 5.76, 0, 1.6, 0.06, 11, [0.9, 0.97, 1], 0.8);        // skylights
    halves(k, k => {
      k.wall(-11, -8.4, 11, -8.4, 2.88, RENDER, MAT.plaster, [k.WIDE(3.4, 2.6), [8.4, 3.4, 0.7, 2.5], k.WIDE(14, 2.6), [18.8, 3, 0.7, 2.5]]); k.wall(-11, -8.4, -11, 8.4, 2.88, RENDER, MAT.plaster, [k.DOOR(3), [8, 3, 0.7, 2.5], k.WIDE(13.4, 2.6)]);
      k.wall(-11, -8.4, 11, -8.4, 2.72, RENDER, MAT.plaster, [[4, 4, 0.8, 2.4], [11, 4, 0.8, 2.4], k.DOOR(17)], { y: Y }); k.wall(-11, -8.4, -11, 8.4, 2.72, RENDER, MAT.plaster, [k.DOOR(3), [9.6, 5, 0.8, 2.4]], { y: Y });
      k.box(-11, -8.4, 11, -6.4, Y - 0.2, Y, TEAK, MAT.planks); k.box(-11, -6.4, -9, 6.4, Y - 0.2, Y, TEAK, MAT.planks); k.box(-5.8, -6.5, 7.4, -6.38, Y, Y + 0.85, GLASS, MAT.gloss); k.box(-9.1, -3.6, -8.98, 5, Y, Y + 0.85, GLASS, MAT.gloss); for (const x of [-8.9, 0, 8.9]) k.box(x - 0.15, -6.55, x + 0.15, -6.25, 0, Y - 0.2, k.WHITE, MAT.blocks);
      k.stairs(0.2, -5.62, 3, 1.4, 11, { c: TEAK, e: MAT.planks, open: true }); k.box(-8.9, -6.4, -5.8, -4.9, Y - 0.2, Y, TEAK, MAT.planks);
      for (const x of [-9.8]) for (const z of [-1.4, 2]) { k.box(x - 0.4, z - 1, x + 0.4, z + 1, 0, 0.42, k.WHITE, MAT.knit); k.show('box', x, 0.7, z - 0.8, 0.8, 0.7, 0.12, k.WHITE, MAT.knit, 0, 0.4); } k.box(6, -8, 9.4, -7.3, 0, 1.1, TEAK, MAT.planks); k.box(3, -8.1, 5.4, -7.5, Y, Y + 1, SLATE, MAT.blocks); k.lampAt(-10, 2.6, 0); k.lampAt(-4, 2.6, -7.4);
    });
  }
};
for (const id in MIDDLES) LAYOUT[id].middle = MIDDLES[id];
// How far each one's floor goes, from the middle to the walls, so nothing grows through it
for (const [id, half] of Object.entries({ culdesac: [8.9, 6.5], derrick: [9.4, 7.8], marketday: [11.7, 7.6], riflerange: [12.2, 8.2] })) LAYOUT[id].inside = half;
