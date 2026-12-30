/* Half Pipe: a skate park by the sea. Bowls, banks and a big half-pipe, with as few straight walls as it can get away with */
'use strict';

LAYOUT.halfpipe = {
  pads: [], spawns: [[-46, -12], [-47, -8], [-46.4, 10.6], [-45, 15], [-41, -23], [-40, 22], [-43, -18], [-38, -7], [-31, -38], [-24, 41]],
  build(k) {
    const PINK = [0.9, 0.36, 0.5], TEAL = [0.12, 0.62, 0.62], SUN = [0.98, 0.7, 0.16], VIOLET = [0.44, 0.28, 0.66], PALE = [0.78, 0.76, 0.72], DUSK = [0.7, 0.68, 0.64], SAND = [0.86, 0.76, 0.56], paints = [PINK, TEAL, SUN, VIOLET];
    k.disc(0, 0, 90, SAND, 0.02); k.disc(0, 0, 53, [0.66, 0.65, 0.62], 0.035);
    // A painted wall: a panel to run along, covered in blobs and stripes
    const mural = (k, x0, z0, x1, z1, n = 0, y0 = 0, y1 = 4.2) => { const along = Math.abs(x1 - x0) > Math.abs(z1 - z0), l = along ? x1 - x0 : z1 - z0; k.glide(x0, z0, x1, z1, y0, y1, paints[n % 4], paints[(n + 2) % 4]); for (let i = 0, m = Math.round(Math.abs(l) / 1.9); i < m; i++) for (const s of [-1, 1]) { const u = (i + 0.5) / m * l, y = lerp(y0, y1, 0.28 + (i * 5 % 4) * 0.15), c = paints[(i + n + 1) % 4]; along ? k.show('sphere', x0 + u, y, z0 + s * 0.15, 0.85, 0.6, 0.05, c) : k.show('sphere', x0 + s * 0.15, y, z0 + u, 0.05, 0.6, 0.85, c); } };
    /* The big half-pipe down the middle, with a bridge over it and steps up the back */
    for (const s of [-1, 1]) { k.curve(0, s * 4.4, s > 0 ? 0 : 2, 24, 3.1, PALE, 2.2); for (const q of [-1, 1]) k.stairs(q * 8, s * (9.7 + 9 * 0.55), s > 0 ? 2 : 0, 2.6, 9, { c: DUSK }); }
    // All of it indoors: a painted shed, with ways in at both ends and at the top of the steps
    k.box(-13.6, -10.3, 13.6, 10.3, 6.6, 6.85, VIOLET.map(v => v * 0.6), -12); for (let i = -2; i <= 2; i++) k.show('box', i * 5, 6.55, 0, 0.5, 0.08, 15, paints[(i + 4) % 4], 0.85);
    halves(k, (k, s) => { k.wall(-13.4, -9.9, 13.4, -9.9, 4, s > 0 ? TEAL : PINK, -12, [k.WIDE(5.4, 2.6), k.WINDOW(13.4, 4), k.WIDE(21.4, 2.6)], { y: 2.6 }); k.wall(-13.3, -9.9, -13.3, 9.9, 6.6, s > 0 ? TEAL : PINK, -12, [k.DOOR(1.2), [9.9, 7, 0, 3.4]]); k.box(-13.4, -9.9, 13.4, -9.7, 0, 2.6, DUSK, -15); });
    k.floor(-12, -4.4, 12, 4.4, [0.7, 0.69, 0.66], -15, 0.05); k.box(-1.3, -7.6, 1.3, 7.6, 2.42, 2.6, k.WOOD, -11); for (const s of [-1, 1]) k.box(s * 1.3 - 0.05, -7.4, s * 1.3 + 0.05, 7.4, 2.6, 3.3, VIOLET, -4);
    k.box(-6.6, -0.6, -4, 0.6, 0, 0.9, TEAL, -10); k.box(4, -0.6, 6.6, 0.6, 0, 0.9, PINK, -10);
    halves(k, (k, s) => {
      const c = s > 0 ? TEAL : PINK, o = s > 0 ? SUN : VIOLET;
      /* Two bowls let into one long deck */
      k.bowl(-29, 25, 5, 5, 1.4, PALE); k.bowl(-12.12, 27, 3.5, 4, 1.4, DUSK, 2); k.stairs(-29, 13.56, 0, 4, 5, { c: DUSK }); k.stairs(-12.12, 16.55, 0, 3, 5, { c: DUSK }); k.stairs(-40.44, 25, 1, 4, 5, { c: DUSK });
      k.box(-23.2, 32.7, -19.4, 33.5, 0, 2.3, o, -10); k.box(-37, 16.4, -36.2, 20, 1.4, 2.2, c, -10); k.box(-20.4, 17, -19.6, 20, 0, 2.3, c, -10);
      /* The skate shop: open front, a snack bar on its roof */
      const SHOP = { lip: 0, ground: [k.WOOD, -11], roof: DUSK }; k.room(-37, -34, -20, -20, 3.08, c, -10, { n: [k.WINDOW(4, 2.6), k.WIDE(12, 2.4)], s: [k.WIDE(4, 3), [9, 3, 0.8, 2.4], k.WIDE(14, 2.6)], w: [k.WIDE(4, 2.4), k.WINDOW(10, 2)], e: [k.WIDE(7, 3.4)] }, SHOP);
      k.box(-31, -28, -26, -27, 0, 1.05, k.WOOD, -11); k.box(-36.7, -33, -36.2, -26.6, 0, 2.1, k.WOOD, -11); for (let i = 0; i < 6; i++) k.show('box', -36.1, 1.45, -32.5 + i, 0.08, 1.3, 0.34, paints[i % 4], -2); k.box(-24, -33.6, -21, -32.6, 0, 1.5, o, -10); k.box(-24.6, -24.4, -23.4, -22.4, 0, 1.2, k.WOOD, -11); for (const [x, z] of [[-33.4, -22.6], [-28.4, -32.4]]) k.dummy(x, z, o);
      k.stairs(-18.9, -33.4, 0, 1.9, 12, { c: DUSK }); k.box(-20, -26.8, -17.9, -24, 0, 3.36, DUSK, -15);
      k.room(-36, -33, -28, -26, 2.6, o, -10, { n: [k.WINDOW(4, 2.6)], s: [[4, 4.4, 1, 2.2]], w: [k.WINDOW(3.5, 2.4)], e: [k.WIDE(3.5, 2.4)] }, { y: 3.33, roof: c.map(v => v * 0.7) }); k.box(-35.4, -26.9, -29.6, -26.3, 3.33, 4.3, k.WOOD, -11); k.box(-27, -22.4, -22, -20.2, 3.33, 4.2, DUSK, -15); k.show('torus', -32, 6.9, -25.7, 1, 1.4, 1, [0.95, 0.6, 0.3], 0, 0, Math.PI / 2); k.show('torus', -32, 6.9, -25.6, 1, 0.9, 1, PINK, 0.25, 0, Math.PI / 2);
      /* The pipe you can run through, and murals either side of it */
      k.tube(-8.4, -23, true, 13); mural(k, -14, -17.4, -3, -17.4, s > 0 ? 0 : 1, 0.6, 4.6); mural(k, -15, -30.6, 1, -30.6, s > 0 ? 2 : 3, 0, 4.6);
      /* Home: a wall of quarter-pipe, a spine, a funbox and rails */
      k.curve(-41.4, 1, 3, 13, 2.3, PALE, 1.6); k.curve(-19.6, 0.4, 3, 9, 1.9, DUSK, 0.5); k.curve(-20.6, 0.4, 1, 9, 1.9, DUSK, 0.5);
      k.box(-34, -5, -29, -0.4, 0, 0.72, PALE, -15); for (let i = 0; i < 3; i++) { k.box(-34.6 - i * 0.6, -5, -34 - i * 0.6, -0.4, 0, 0.54 - i * 0.18, PALE, -15); k.box(-29 + i * 0.6, -5, -28.4 + i * 0.6, -0.4, 0, 0.54 - i * 0.18, PALE, -15); } k.box(-32.4, -3.4, -30.6, -2, 0.72, 1.75, SUN, -10);
      k.box(-34, 6, -27, 6.18, 0.4, 0.55, [0.8, 0.82, 0.85], -4); for (const x of [-33.6, -27.4]) k.show('box', x, 0.2, 6.09, 0.1, 0.4, 0.1, k.IRON, -4); k.box(-25, 9.4, -19.6, 10.4, 0, 1.05, VIOLET, -10); k.box(-26.4, -13.4, -21, -12.4, 0, 1.05, SUN, -10); k.box(-15.4, -10.8, -14.2, -6.4, 0, 1.1, c, -10); k.box(-15.4, 5.4, -14.2, 9.2, 0, 1.1, o, -10);
      mural(k, -42, -14.8, -30, -14.8, s > 0 ? 3 : 0, 0.6, 4.6); mural(k, -41.6, 10, -41.6, 18, s > 0 ? 1 : 2, 0.6, 4.6);
      /* The far edge: beach huts, lifeguard's chair, palms */
      for (let i = 0; i < 3; i++) { const x = -8 + i * 6; k.room(x - 1.6, 41, x + 1.6, 44.6, 2.4, paints[(i + (s > 0 ? 0 : 2)) % 4], -11, { n: [k.DOOR(1.6)], s: [k.DOOR(1.6)] }, { roof: k.WHITE, t: 0.2 }); } mural(k, -21, 38.6, -11, 38.6, s > 0 ? 2 : 1, 0.6, 4.4);
      for (const [x, z] of [[-39, -10], [-17, 12.8], [-48.6, 10], [-3, 36], [-24, 42], [-26, -42], [-10, -46], [-42, 34]]) k.tree(x, z, 'palms', 1.1);
      k.crates(-16.6, -42, 2); k.crates(-41, -20, 1); k.barrel(-14, -36, c); k.barrel(-13.2, -36.5, o);
    });
    for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; k.tree(Math.sin(a) * (62 + i % 3 * 4), Math.cos(a) * (62 + i % 3 * 4), 'palms', 1.5); }
    k.litter(34, 46, 4, 2.8, [(x, z) => k.box(x - 1.4, z - 0.4, x + 1.4, z + 0.4, 0, 0.5, k.WOOD, -11), (x, z) => k.barrel(x, z, TEAL), (x, z) => k.box(x - 0.5, z - 1.6, x + 0.5, z + 1.6, 0, 1.05, SUN, -10)]);
  }
};
