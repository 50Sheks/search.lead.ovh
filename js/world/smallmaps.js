/* The middles of the small multiplayer maps, apart from Cul-de-Sac and Half Pipe. The rest of each is in outskirts.js. +x is the defenders' end. Each half is mostly the other one turned round, so it's fair */
'use strict';

const BOXES = [[0.62, 0.2, 0.13], [0.14, 0.32, 0.52], [0.2, 0.42, 0.3], [0.78, 0.52, 0.14], [0.5, 0.52, 0.55], [0.44, 0.24, 0.42]];        // container colours
const both = make => { for (const s of [-1, 1]) make((x, z) => [x * s, z * s], s); };
// Four corners into a box, whichever way round they come out
const flip = (s, x0, z0, x1, z1) => s > 0 ? [x0, z0, x1, z1] : [-x1, -z1, -x0, -z0];

Object.assign(LAYOUT, {
  /* Containers on a quay: tiny, and never quiet */
  fishdock: {
    pads: [], spawns: [[-31, -4], [-31, 5], [-28, -17], [-33, 1], [-28, 22], [-19, 29], [-15, -30], [-23, -21], [-13, 32], [-33, 8]],
    build(k) {
      const { w, d } = this.size; k.floor(-w - 1, -d - 1, w + 1, d + 1, [0.42, 0.43, 0.44]);
      both((at, s) => {
        k.container(...at(-7.2, -9.4), true, BOXES[0], { open: true }); k.container(...at(-12.2, 6.2), false, BOXES[1]); k.container(...at(-12.2, 6.2), false, BOXES[4], { y: 2.6 }); k.container(...at(-3.4, 9.2), true, BOXES[s > 0 ? 2 : 3], { open: true });
        k.crates(...at(-12.6, -2.2), 2); k.crates(...at(-2.6, -13.2), 2); k.barrel(...at(-12.9, 11.4), [0.16, 0.32, 0.5]); k.barrel(...at(-12.2, 12), [0.16, 0.32, 0.5]);
        for (let i = 0; i < 3; i++) { const [x, z] = at(-5.8 + i * 0.95, 2.1); k.box(x - 0.42, z - 0.55, x + 0.42, z + 0.55, 0, 0.5 + i % 2 * 0.45, [0.85, 0.88, 0.9], MAT.gloss); k.show('sphere', x, 0.52 + i % 2 * 0.45, z, 0.36, 0.1, 0.46, [0.9, 0.95, 1], MAT.gloss); }       // boxes of ice
      });
      k.lorry(-26.4, 1.4, 0); k.lorry(26.4, -1.4, Math.PI);
      for (const s of [-1, 1]) { const x = s * 27; for (const z of [-9, 9]) k.box(x - 0.5, z - 0.5, x + 0.5, z + 0.5, 0, 26, [0.75, 0.42, 0.1], MAT.metal); k.show('box', 0, 26, s * 9, 58, 1.4, 1, [0.75, 0.42, 0.1], MAT.metal); } k.show('box', 6, 24.6, 0, 3, 2, 19, [0.3, 0.32, 0.36], MAT.metal); k.show('cylFar', 6, 19, 0, 0.06, 10, 0.06, k.IRON); k.container(6, 0, true, BOXES[3], { y: 12 });
    }
  },

  /* A drilling tower in the sand. Whoever has the top is popular */
  derrick: {
    pads: [], spawns: [[-37, -3], [-37, 2], [-35, -12], [-31, 19], [-25, 26], [-14, 34], [-30, -20], [-24, -28], [-34, 14.6], [-11, -34]],
    build(k) {
      const RUST = [0.5, 0.28, 0.16], STEEL = [0.5, 0.46, 0.4];
      // Three floors, each with its own stairs, round and round
      k.floor(-5.4, -5.4, 5.4, 5.4, [0.45, 0.4, 0.34]); k.deck(-4.6, -4.6, 4.6, 4.6, 3.08, STEEL, MAT.metal, 'n'); k.deck(-3.4, -3.4, 3.4, 3.4, 6.16, STEEL, MAT.metal, 's'); k.deck(-2.4, -2.4, 2.4, 2.4, 9.24, STEEL, MAT.metal, 'nw');
      k.stairs(-5.5, -6.05, 0, 1.7, 11, { c: RUST, e: MAT.metal, open: true }); k.box(-6.35, 0, -4.6, 1.8, 2.88, 3.08, RUST, MAT.metal); k.stairs(5.5, 6.05, 2, 1.7, 11, { c: RUST, e: MAT.metal, open: true }); k.box(4.6, -1.8, 6.35, 0, 2.88, 3.08, RUST, MAT.metal);
      k.stairs(-2.6, 4.25, 1, 1.4, 11, { y: 3.08, c: RUST, e: MAT.metal, open: true }); k.box(3.45, 3.4, 4.9, 4.95, 5.96, 6.16, RUST, MAT.metal); k.box(3.4, 2, 4.9, 3.4, 5.96, 6.16, RUST, MAT.metal); k.stairs(2.6, -3.05, 3, 1.2, 11, { y: 6.16, c: RUST, e: MAT.metal, open: true }); k.box(-4.8, -3.6, -3.45, -2.1, 9.04, 9.24, RUST, MAT.metal); k.box(-3.45, -3.6, -2.4, -2.1, 9.04, 9.24, RUST, MAT.metal);
      for (const x of [-3.2, 3.2]) for (const z of [-3.2, 3.2]) { add4(x, z); } function add4(x, z) { k.show('box', x * 0.7, 11.5, z * 0.7, 0.3, 14, 0.3, RUST, MAT.metal, 0, z > 0 ? -0.09 : 0.09, x > 0 ? 0.09 : -0.09); }
      for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { k.show('box', 0, 11 + i * 1.8, s * (2 - i * 0.18), 4 - i * 0.4, 0.12, 0.12, RUST, MAT.metal, 0, 0, 0.35 * (i % 2 ? 1 : -1)); k.show('box', s * (2 - i * 0.18), 11 + i * 1.8, 0, 0.12, 0.12, 4 - i * 0.4, RUST, MAT.metal, 0, 0.35 * (i % 2 ? 1 : -1)); } k.show('cyl', 0, 10, 0, 0.25, 17, 0.25, [0.3, 0.3, 0.32], MAT.metal); k.show('sphere', 0, 18.8, 0, 0.35, 0.35, 0.35, [1, 0.25, 0.15], 1);
      k.crates(1.6, 1, 2); k.barrel(-1.8, -1.4); k.barrel(-1.1, -1.9);
      both((at, s) => {
        k.tank(...at(-13, -8.5), 2.3, 4.2, [0.62, 0.55, 0.45]); k.tank(...at(-13, -13.8), 2.1, 3.4, [0.55, 0.4, 0.3]); k.container(...at(-8.6, 10.6), true, BOXES[s > 0 ? 0 : 3], { open: true }); k.container(...at(-13.8, 13.6), false, BOXES[4]);
        const [a, b] = at(-7.6, 16.4), [c, e] = at(6.4, 16.4); k.pipe(Math.min(a, c), b, Math.max(a, c), e, 0.75, 0.55); const [f, g] = at(-15.2, 2.6), [m, n] = at(-15.2, -3.6); k.pipe(f, Math.min(g, n), m, Math.max(g, n), 0.6, 0.45, [0.6, 0.5, 0.3]);
        k.crates(...at(-6.4, 13.6), 2); k.crates(...at(-3.4, -12.6), 2); k.bags(...at(-11.6, -1.6), false, 5); k.barrel(...at(-8.4, -15.6)); k.barrel(...at(-7.7, -16.1), [0.2, 0.4, 0.35]); k.barrel(...at(-16.8, 6)); k.tree(...at(-17.4, -5.4), 'cactus', 0.9);
      });
      for (const [x, z, r, h] of [[-30, -22, 7, 13], [28, -30, 9, 16], [33, 18, 7, 12], [-26, 31, 8, 14], [2, 38, 8, 11], [-4, -39, 9, 12]]) k.rock(x * 1.6, z * 1.6, r, h * 1.3);
    }
  },

  /* A departure hall on one side and the tarmac on the other, with an airliner you can fight through */
  departures: {
    pads: [], spawns: [[-44, -3], [-44, 4], [-42.6, 12], [-41, 18], [-43.4, -10], [-39, -21], [-35, -27], [-36, 26], [-37, -8], [-37, -14]],
    build(k, add) {
      const { w, d } = this.size, PALE = [0.84, 0.85, 0.86], TILE = [0.7, 0.7, 0.69], BLUE = [0.15, 0.3, 0.52], YELLOW = [0.95, 0.72, 0.1], H = 5.2;
      k.floor(-w - 1, -d - 1, w + 1, d + 1, [0.36, 0.37, 0.39]); k.floor(-31, -25.4, 31, -2, TILE, MAT.gloss, 0.05); for (let i = -7; i <= 7; i++) k.floor(i * 4 - 0.04, -25.4, i * 4 + 0.04, -2, [0.55, 0.55, 0.55], 0, 0.056);
      // The hall: glass front on to the tarmac, open at both ends
      const front = [k.WIDE(4, 3), [10, 5, 0.8, 4], [17, 5, 0.8, 4], k.WIDE(23, 3), [31, 5, 0.8, 4], k.WIDE(39, 3), [45, 5, 0.8, 4], [52, 5, 0.8, 4], k.WIDE(58, 3)]; k.wall(-31, -2, 31, -2, H, PALE, MAT.blocks, front, { trim: BLUE });
      k.wall(-31, -25.6, 31, -25.6, H, PALE, MAT.blocks, [k.WIDE(25, 3), k.WIDE(37, 3)], { trim: BLUE }); for (const s of [-1, 1]) k.wall(s * 31, -25.6, s * 31, -2, H, PALE, MAT.blocks, [k.WIDE(5, 3.4), [11.8, 4, 1, 3.5], k.WIDE(19, 3.4)], { trim: BLUE });
      for (let i = 0; i < 6; i++) { const x = -26 + i * 10.4; k.box(x - 0.35, -14.2, x + 0.35, -13.5, 0, H, PALE, MAT.blocks); k.show('box', x, H + 0.1, -13.8, 0.5, 0.5, 24, dim3(BLUE), -4); } function dim3(c) { return c.map(v => v * 0.8); }
      k.box(-31.4, -26, 31.4, -1.6, H + 0.3, H + 0.6, [0.72, 0.74, 0.78], MAT.tin); for (let i = 0; i < 8; i++) k.show('box', -26.5 + i * 7.6, H - 0.05, -9 - (i % 2) * 9, 3.4, 0.08, 0.5, [1, 0.98, 0.92], 1);
      both((at, s) => {                                 // shops, check-in desks and seats
        const X = (x0, z0, x1, z1) => s > 0 ? [x0, z0, x1, z1] : [-x1, z0, -x0, z1], c = s > 0 ? [0.6, 0.2, 0.18] : [0.2, 0.44, 0.34], [a, b, m, n] = X(-28, -25.4, -19, -19.6);
        k.wall(a, n, m, n, 3, c, MAT.plaster, [s > 0 ? k.WIDE(2.4, 2.4) : k.WIDE(6.6, 2.4), s > 0 ? k.WINDOW(6.4, 3) : k.WINDOW(2.6, 3)]); k.wall(s > 0 ? m : a, b, s > 0 ? m : a, n, 3, c, MAT.plaster, [k.DOOR(3)]); k.wall(s > 0 ? a : m, b, s > 0 ? a : m, n, 3, c, MAT.plaster); k.box(a, b, m, n, 3, 3.2, c.map(v => v * 0.6), MAT.metal); k.show('box', (a + m) / 2, 3.6, n + 0.1, 5, 0.7, 0.2, s > 0 ? [1, 0.8, 0.3] : [0.6, 1, 0.8], 0.85);
        k.box(...X(-24, -24.6, -21.6, -23.9), 0, 1.1, k.WOOD, MAT.planks); for (const z of [-17.4, -11, -6.2]) for (const x of [-22.5, -17.2]) k.sofa(x * s, z, true, BLUE);
        k.box(...X(-11.6, -21.8, -5.4, -20.8), 0, 1.15, [0.85, 0.86, 0.88], MAT.gloss); k.box(...X(-11.6, -9.4, -5.6, -8.4), 0, 1.15, [0.85, 0.86, 0.88], MAT.gloss); for (let i = 0; i < 3; i++) { k.show('box', s * (-10.4 + i * 2), 1.4, -21.4, 0.5, 0.4, 0.08, k.DARK, MAT.gloss); k.show('box', s * (-10.4 + i * 2), 1.4, -9, 0.5, 0.4, 0.08, k.DARK, MAT.gloss); }
      });
      k.box(-2, -18, 2, -16.6, 0, 1.3, [0.3, 0.32, 0.36], MAT.metal); k.box(-3.4, -12.2, -2.6, -9.4, 0, 2.3, [0.75, 0.77, 0.8], MAT.metal); k.box(2.6, -12.2, 3.4, -9.4, 0, 2.3, [0.75, 0.77, 0.8], MAT.metal); k.box(-3.4, -12.2, 3.4, -9.4, 2.3, 2.6, [0.75, 0.77, 0.8], MAT.metal); k.show('box', 0, 3.6, -14, 7, 1.6, 0.2, [0.1, 0.12, 0.16], 0); for (let i = 0; i < 5; i++) k.show('box', 0, 3 + i * 0.28, -13.87, 6, 0.1, 0.04, i % 2 ? [1, 0.75, 0.2] : [0.4, 1, 0.6], 1);
      // The airliner: floor 2.52 up, steps at the back and front, and a bridge from the hall
      const F = 2.52, A = [0.94, 0.95, 0.96], z0 = 8.2, z1 = 12, x0 = -17, x1 = 15;
      k.box(x0, z0, x1, z1, F - 0.5, F, [0.3, 0.32, 0.36], MAT.metal); const doors = [[4.5, 1.7, 0, 2.2], ...[8, 11, 14, 17, 20, 23].map(u => [u, 1, 1, 1.7]), [27.5, 1.7, 0, 2.2]];
      k.wall(x0, z0, x1, z0, 2.5, A, MAT.gloss, doors, { y: F, t: 0.16, trim: BLUE }); k.wall(x0, z1, x1, z1, 2.5, A, MAT.gloss, doors.map(q => q[0] > 25 ? [q[0], 1, 1, 1.7] : q), { y: F, t: 0.16, trim: BLUE }); for (const x of [x0, x1]) k.wall(x, z0, x, z1, 2.5, A, MAT.gloss, [], { y: F, t: 0.2 }); k.box(x0, z0, x1, z1, F + 2.5, F + 2.66, A, 0);
      const mid = (z0 + z1) / 2; k.show('cyl', -1, F + 1.1, mid, 2.35, 31.8, 2.35, A, MAT.gloss, 0, 0, Math.PI / 2) ; scenery.pop();
      const hoop = (Y, tall, way, col) => { for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI, b = (i + 1) / 8 * Math.PI, u0 = -Math.cos(a) * 1.97, u1 = -Math.cos(b) * 1.97, v0 = Math.sin(a) * tall * way, v1 = Math.sin(b) * tall * way; k.show('box', -1, Y + (v0 + v1) / 2, mid + (u0 + u1) / 2, 32.1, 0.07, hypot(u1 - u0, v1 - v0) + 0.04, col, MAT.gloss, 0, -Math.atan2(v1 - v0, u1 - u0)); } }; hoop(F + 2.64, 0.55, 1, A); hoop(F - 0.48, 0.62, -1, [0.7, 0.73, 0.77]); for (const x of [x0 + 0.02, x1 - 0.02]) { k.show('cyl', x, F + 2.64, mid, 0.55, 0.06, 1.95, A, MAT.gloss, 0, 0, Math.PI / 2); k.show('cyl', x, F - 0.48, mid, 0.62, 0.06, 1.95, [0.7, 0.73, 0.77], MAT.gloss, 0, 0, Math.PI / 2); } k.hard(x0, mid - 1.15, x1, mid + 1.15, F + 2.6, F + 3.05); k.show('sphere', x1, F + 1.02, mid, 5.6, 2.16, 1.98, A, MAT.gloss);        // rounded off, top and bottom
      k.show('box', x1 + 3.4, F + 1.75, mid, 1.2, 0.5, 2.2, k.DARK, MAT.gloss, 0, 0, -0.5); k.show('cone', x0 - 3.9, F + 1.25, mid, 2.05, 7.9, 1.96, A, MAT.gloss, 0, 0, Math.PI / 2 - 0.06); add('soft', finned(x0 - 2.6, F + 5.3, mid, 3.6, 5.4, 0.28, -0.62), ...BLUE, MAT.gloss); add('soft', finned(x0 - 0.4, F + 3.4, mid, 4.4, 1.3, 0.24, -1.6), ...BLUE, MAT.gloss); for (const s of [-1, 1]) { add('soft', swept(x0 - 3.6, F + 1.9, mid + s * 3.2, 2.1, 0.18, 5, s * -0.5, s * 0.06), ...A, MAT.gloss); add('soft', swept(-2.4, F - 0.15, mid + s * 5, 5.4, 0.36, 6.6, s * -0.5, s * 0.07), 0.72, 0.75, 0.79, MAT.gloss); add('soft', swept(-5.6, F + 0.32, mid + s * 11.3, 3.4, 0.25, 6.4, s * -0.55, s * 0.07), 0.72, 0.75, 0.79, MAT.gloss); add('soft', finned(-7.9, F + 1.3, mid + s * 14.5, 1.7, 1.5, 0.14, -0.6), ...BLUE, MAT.gloss); k.hard(-5, mid + s * 5 - 3.1, 0.4, mid + s * 5 + 3.1, F - 0.36, F + 0.05); k.show('cyl', -0.6, F - 1.1, mid + s * 6.6, 0.85, 3, 0.85, BLUE, MAT.gloss, 0, 0, Math.PI / 2); solid({ box: true, x: -0.6, z: mid + s * 6.6, hx: 1.5, hz: 0.8, h: F - 0.3, lo: 0.4 }); k.show('box', 0, F + 0.35, mid + s * 1.99, 32, 0.22, 0.03, BLUE, MAT.gloss); }
      for (const [x, z] of [[11, mid], [-4, mid - 1.5], [-4, mid + 1.5]]) { k.show('cyl', x, 1, z, 0.12, 2, 0.12, k.IRON, MAT.metal); for (const q of [-0.3, 0.3]) k.show('cyl', x, 0.5, z + q, 0.5, 0.3, 0.5, k.RUBBER, 0, 0, Math.PI / 2); solid({ x, z, r: 0.5, h: 2 }); }
      for (let i = 0; i < 6; i++) for (const s of [-1, 1]) if (i !== 3 || s < 0) { const x = -9.4 + i * 3; k.box(x - 0.3, mid + s * 1.2 - 0.5, x + 0.3, mid + s * 1.2 + 0.5, F, F + 0.45, BLUE, MAT.knit); k.box(x - 0.42, mid + s * 1.2 - 0.5, x - 0.24, mid + s * 1.2 + 0.5, F + 0.45, F + 1.15, BLUE, MAT.knit); }
      const steps = (x, z, dir) => { k.stairs(x, z, dir, 2, 9, { c: [0.8, 0.82, 0.84], e: MAT.metal }); }; steps(-12.5, 12.1 + 4.95, 2); steps(-12.5, 8.1 - 4.95, 0); steps(10.5, 8.1 - 4.95, 0);
      // Out on the tarmac
      k.lorry(24, 14, 1.3); k.container(-27, 9, false, BOXES[1], { open: true }); k.container(24.5, 5, true, BOXES[3], { half: 2 }); k.crates(18, 20, 2); k.crates(-22, 19, 2); k.crates(2, 21.5, 2); k.crates(-31, 1, 1); k.bags(6, 2.2, true, 5); k.barrel(29, 9, YELLOW); k.barrel(29.7, 9.5, YELLOW);
      for (let i = 0; i < 3; i++) { const x = -3.4 + i * 2.6; k.box(x - 1.1, 2 - 0.7, x + 1.1, 2 + 0.7, 0.35, 0.5, k.IRON, MAT.metal); k.box(x - 0.9, 1.5, x + 0.9, 2.5, 0.5, 1.1, hsl(i * 0.3, 0.4, 0.35), -7); } for (let i = -8; i <= 8; i++) k.floor(i * 4 - 1, 24, i * 4 + 1, 24.25, YELLOW, 0, 0.04); k.floor(-34, 9.98, 20, 10.12, YELLOW, 0, 0.038);
      k.skyscraper(-66, -50, 7, 6, 18, [0.6, 0.62, 0.66]); k.show('cyl', 62, 13, -46, 2, 26, 2, [0.7, 0.72, 0.75], MAT.blocks); k.show('hex', 62, 27, -46, 4, 4, 4, [0.12, 0.16, 0.2], MAT.gloss); k.show('hex', 62, 29.5, -46, 4.6, 0.6, 4.6, k.WHITE, MAT.metal);
    }
  },

  /* Two half-built roofs, fourteen metres up, with a works platform slung between them */
  scaffold: {
    pads: [], up: 14, size: { w: 40, d: 24 }, spawns: [[-38, -20], [-38.6, -12], [-38.6, 2], [-37, 11], [-38, 22], [-33, 21], [-34, -21.6], [-32, 13], [-34, 2], [-32, -7]],
    build(k) {
      const U = this.up, { w, d } = this.size, CEMENT = [0.6, 0.6, 0.58], ORANGE = [0.9, 0.45, 0.1], L = U - 2.8;
      both((at, s) => {
        const X = (...q) => flip(s, ...q), dir = q => s > 0 ? q : (q + 2) % 4;
        k.box(...X(-w - 0.5, -d - 0.5, -12, d + 0.5), 0, U, CEMENT, MAT.blocks); for (let y = 2; y < U - 1.2; y += 3.2) k.box(...X(-w - 0.6, -d - 0.6, -11.95, d + 0.6), y, y + 1.6, [0.12, 0.17, 0.24], MAT.gloss, false);
        // Offices on the roof, with a door each side and a way up on top
        const g = s > 0 ? { n: [k.DOOR(3), k.WINDOW(7, 2)], s: [k.WINDOW(3, 2), k.DOOR(7)], w: [k.WINDOW(2.5, 1.6), k.WINDOW(6.5, 1.6)], e: [k.DOOR(2.2), k.WINDOW(6.4, 2.4)] } : { s: [k.WINDOW(3, 2), k.DOOR(7)], n: [k.DOOR(3), k.WINDOW(7, 2)], e: [k.WINDOW(2.5, 1.6), k.WINDOW(6.5, 1.6)], w: [k.WINDOW(2.6, 2.4), k.DOOR(6.8)] };
        k.room(...X(-28, -4.5, -18, 4.5), 2.8, [0.76, 0.74, 0.68], MAT.plaster, g, { y: U, lip: 0.6, ground: [[0.36, 0.4, 0.46], MAT.knit] });
        { const [x, z] = at(-17, 6.6); k.stairs(x, z, dir(3), 1.8, 10, { y: U, c: [0.7, 0.5, 0.2], e: MAT.metal }); const q = X(-24.6, 4.65, -22.5, 7.5); k.box(...q, U + 2.6, U + 2.8, [0.7, 0.5, 0.2], MAT.metal); }
        const desk = X(-26.4, -1.2, -24.6, 0.2); k.box(...desk, U, U + 0.8, k.WOOD, MAT.planks); k.box(...X(-21.6, 1, -20.2, 3), U, U + 0.8, k.WOOD, MAT.planks);
        // Air conditioning, cement, pipes
        for (const [x, z] of [[-15.4, -12], [-23, -13.5], [-24, 13.4]]) { const [a, b] = at(x, z); k.box(a - 1.3, b - 0.9, a + 1.3, b + 0.9, U, U + 1.5, [0.7, 0.72, 0.74], MAT.metal); k.show('cyl', a, U + 1.55, b, 0.6, 0.12, 0.6, k.IRON, MAT.metal); for (let i = -2; i < 3; i++) k.show('box', a + i * 0.4, U + 0.75, b + 0.92, 0.28, 1.1, 0.04, k.IRON, MAT.metal); }
        for (const [x, z] of [[-15, 11.5], [-29, -11], [-29.4, 10]]) { const [a, b] = at(x, z); for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) k.show('sphere', a + (i - 0.5) * 0.8, U + 0.15 + j * 0.25, b, 0.45, 0.17, 0.35, [0.72, 0.7, 0.64], MAT.knit); k.hard(a - 0.85, b - 0.4, a + 0.85, b + 0.4, U, U + 0.85); }
        // The parapet, with gaps over the platform, and steps down to it
        for (const [a, b, m, n] of [[-12.2, -d, -12, -13.4], [-12.2, -9.8, -12, -8.5], [-12.2, 8.5, -12, 9.8], [-12.2, 13.4, -12, d]]) k.box(...X(a, b, m, n), U, U + 0.9, CEMENT, MAT.blocks); for (const [a, b, m, n] of [[-w, -d - 0.3, -12, -d], [-w, d, -12, d + 0.3], [-w - 0.3, -d, -w, d]]) k.box(...X(a, b, m, n), U, U + 0.9, CEMENT, MAT.blocks);
        for (const z of [-11.6, 0, 11.6]) { const [x, Z] = at(-6.5, z); k.stairs(x, Z, dir(3), 3.4, 10, { y: L, c: [0.55, 0.4, 0.26], e: MAT.planks }); }
      });
      // The platform between them, on scaffolding
      k.box(-12, -d - 0.4, 12, d + 0.4, L - 0.25, L, [0.52, 0.38, 0.24], MAT.planks); for (const z of [-d, -6, 6, d]) for (const x of [-9, -3, 3, 9]) k.show('cylFar', x, L / 2, z, 0.08, L, 0.08, [0.7, 0.72, 0.75], MAT.metal); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { k.show('cylFar', 0, 2 + i * 3, s * d, 0.05, 24, 0.05, [0.7, 0.72, 0.75], MAT.metal, 0, 0, Math.PI / 2); for (const q of [-1, 1]) k.box(q > 0 ? 1.1 : -12, s * (d + 0.2) - 0.1, q > 0 ? 12 : -1.1, s * (d + 0.2) + 0.1, L, L + 1.1, ORANGE, MAT.knit); }
      for (const [x, z] of [[-1.6, -13.4], [1.6, 13.4], [-7, -20], [7, 20]]) k.box(x - 0.7, z - 0.7, x + 0.7, z + 0.7, L, L + 1.2, k.WOOD, MAT.planks);
      for (const q of [-30, 30]) { k.floor(-90, q - 5, 90, q + 5, [0.12, 0.12, 0.13]); k.floor(q * 1.3 - 5, -90, q * 1.3 + 5, 90, [0.12, 0.12, 0.13], MAT.blocks, 0.035); for (let i = -12; i <= 12; i++) k.floor(i * 6 - 1.2, q - 0.1, i * 6 + 1.2, q + 0.1, [0.85, 0.85, 0.8], 0, 0.045); }       // streets, a long way down
      // The tower crane, and the rest of the skyline
      k.show('box', 0, 21, -72, 1.6, 42, 1.6, ORANGE, MAT.metal); k.show('box', 6, 41, -72, 46, 1.3, 1.3, ORANGE, MAT.metal); k.show('box', -14, 39.6, -72, 4, 2.6, 2.4, [0.5, 0.5, 0.5], MAT.blocks); k.show('cylFar', 14, 34, -72, 0.05, 14, 0.05, k.IRON); k.show('box', 14, 27, -72, 5, 0.4, 0.4, ORANGE, MAT.metal);
      for (const [x, z, a, b, h] of [[-46, -36, 8, 7, 34], [-22, -46, 8, 7, 26], [22, -48, 9, 7, 40], [46, -34, 7, 8, 30], [52, 0, 7, 9, 22], [46, 34, 8, 7, 38], [20, 46, 9, 7, 24], [-20, 47, 8, 7, 36], [-46, 33, 7, 8, 28], [-53, 0, 7, 9, 44]]) k.skyscraper(x * 1.55, z * 1.55, a, b, h, hsl(0.58 + x % 7 * 0.01, 0.1, 0.3 + (z % 5) * 0.02));
    }
  },

  /* A dusty town square with a helicopter in it that didn't quite make it home */
  marketday: {
    pads: [{ x: -20, z: -12, a: 7, b: 6.4, turn: 1, storeys: 3, look: 0.15 }, { x: 19, z: 12, a: 7, b: 6.4, turn: 3, storeys: 3, look: 0.6 }, { x: 17, z: -15, a: 6.8, b: 6.4, turn: 0, storeys: 2, look: 0.9 }],
    spawns: [[-43.6, 0], [-43, 8], [-42, -12], [-39, -20], [-41, 16], [-36, 24], [-35, -26], [-43.6, -6], [-30, -31], [-29, 32]],
    build(k, add, { house }) {
      const MUD = [0.74, 0.55, 0.38], PALE = [0.84, 0.7, 0.52]; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, x = Math.sin(a) * 64, z = Math.cos(a) * 64; house(x, z, Math.abs(x) > Math.abs(z) ? (x > 0 ? 3 : 1) : z > 0 ? 2 : 0); }
      // The helicopter, nose down
      const G = [0.3, 0.34, 0.26]; k.show('sphere', 0, 1.2, 0.4, 1.4, 1.3, 3, G, MAT.metal, 0.5, 0.12); k.show('sphere', 1.15, 1.25, 2.4, 0.95, 0.8, 1.1, k.DARK, MAT.gloss, 0.5); add('cyl', between([-0.6, 1.7, -1.4], [-3.4, 2.6, -6.4], 0.32), ...G, MAT.metal); k.show('box', -3.5, 3.4, -6.5, 0.14, 1.8, 0.9, G, MAT.metal, 0.5, 0.3); k.show('box', 0.1, 2.75, 0.3, 11, 0.07, 0.36, k.IRON, MAT.metal, 0.9, 0, 0.08); k.show('box', 0.1, 2.72, 0.3, 0.36, 0.07, 9, k.IRON, MAT.metal, 0.9, 0.1); k.show('cyl', 0.1, 2.5, 0.3, 0.2, 0.6, 0.2, k.IRON, MAT.metal); solid({ x: 0, z: 0.4, r: 1.75, h: 2.4 }); solid({ x: 0.9, z: 2.1, r: 1.1, h: 2 }); solid({ x: -1.3, z: -2.6, r: 0.5, h: 2.3 }); for (let i = 0; i < 7; i++) k.show('rock', Math.sin(i * 1.9) * 2.6, 0.1, Math.cos(i * 1.9) * 2.8, 0.5, 0.3, 0.6, [0.2, 0.17, 0.14], MAT.concrete, i);
      k.stall(-4.2, 10.4, true, [0.15, 0.4, 0.6]); k.stall(4.2, -10.4, true, [0.85, 0.6, 0.15]);
      // Two flat-roofed shops with steps up, and garden walls making alleys between
      k.room(-27, 8, -16, 17, 3.08, PALE, MAT.plaster, { n: [k.DOOR(3), k.WINDOW(7.6)], s: [k.DOOR(8)], w: [k.WINDOW(4.5)], e: [k.DOOR(5)] }, { lip: 0.7, ground: [[0.6, 0.42, 0.3], MAT.blocks], roof: MUD }); k.stairs(-14.9, 16.6, 2, 1.7, 12, { c: MUD, e: MAT.plaster }); k.box(-15.85, 8.2, -14.05, 10, 0, 3.36, MUD, MAT.plaster);
      k.box(-25.4, 11, -23.6, 13.4, 0, 0.95, k.WOOD, MAT.planks); k.box(-19.6, 13.6, -18, 15.6, 0, 0.95, k.WOOD, MAT.planks);
      k.wall(-9, -27, -9, -22, 1.2, MUD, MAT.plaster); k.wall(9, 22, 9, 27, 1.2, MUD, MAT.plaster); k.wall(-31, 4.6, -24, 4.6, 1.5, MUD, MAT.plaster); k.wall(24, -4.2, 31, -4.2, 1.5, MUD, MAT.plaster); k.wall(-3, -15, 5, -15, 1.2, MUD, MAT.plaster); k.wall(-5, 15, 3, 15, 1.2, MUD, MAT.plaster);
      k.wreck(-5, -12.6, 1.4, [0.6, 0.56, 0.48]); k.wreck(5, 12.6, 1.4, [0.35, 0.42, 0.5]); k.lorry(30.4, 5.4, 0.05); k.crates(-30, -8.5, 2); k.crates(29, 16.6, 2); k.crates(-2, 18.4, 2); k.crates(2, -18.4, 2); k.barrel(-13.6, -3.4, [0.2, 0.4, 0.5]); k.barrel(24.6, -8, [0.2, 0.4, 0.5]); k.barrel(-14.4, -21); k.bags(-27.4, -20.6, true, 5); k.bags(26.6, 21.6, true, 5);
      for (const [x, z] of [[-30.6, 18.4], [28.4, -14]]) k.tree(x, z, 'cactus', 1);
    }
  },

  /* A practice ground in the woods: tin huts, plywood targets, a lookout */
  riflerange: {
    pads: [], spawns: [[-43.6, -2], [-42.6, 8], [-40, 16], [-42.4, -10], [-36, 22], [-39, -18], [-31, 30], [-32, -27], [-43.6, 3], [-26, -34]],
    build(k) {
      const TIN = [0.5, 0.52, 0.48], PLY = [0.72, 0.55, 0.34], GREEN = [0.3, 0.38, 0.26];
      for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2, r = 50 + (i % 3) * 4; k.tree(Math.sin(a) * r, Math.cos(a) * r, i % 3 ? 'pines' : 'oaks', 1.3 + (i % 4) * 0.12); }
      // Lookout, in the middle of one side, with steps
      k.deck(-3, -22.6, 3, -17.6, 3.36, k.WOOD, MAT.planks, 'nw'); k.stairs(9.6, -20.1, 3, 1.8, 12, { c: k.WOOD, e: MAT.planks }); k.box(-3.4, -23, 3.4, -17.2, 6, 6.15, TIN, MAT.tin); for (const x of [-2.9, 2.9]) for (const z of [-22.5, -17.7]) k.show('box', x, 4.7, z, 0.14, 2.6, 0.14, k.WOOD, MAT.wood);
      both((at, s) => {
        const X = (...q) => flip(s, ...q), side = q => s > 0 ? q : { n: q.s?.map(rev), s: q.n?.map(rev), e: q.w?.map(rev2), w: q.e?.map(rev2) }, rev = g => [9 - g[0], ...g.slice(1)], rev2 = g => [8 - g[0], ...g.slice(1)];
        k.room(...X(-23, -14, -14, -6), 2.8, s > 0 ? TIN : GREEN, MAT.tin, side({ n: [k.WINDOW(3), k.DOOR(7)], s: [k.DOOR(2.4), k.WINDOW(6.6)], w: [k.DOOR(4)], e: [k.WINDOW(2.4), k.WINDOW(5.8)] }), { ground: [PLY, MAT.planks] });
        k.room(...X(-24, 4, -15, 12), 2.8, s > 0 ? GREEN : TIN, MAT.tin, side({ n: [k.DOOR(4.5)], s: [k.WINDOW(2.4), k.DOOR(6.6)], w: [k.WINDOW(4, 2.4)], e: [k.DOOR(3)] }), { ground: [PLY, MAT.planks] });
        k.box(...X(-21.6, -11, -19.4, -9.6), 0, 0.9, k.WOOD, MAT.planks); k.box(...X(-22, 6, -20.6, 8), 0, 0.9, k.WOOD, MAT.planks); k.container(...at(-13.4, 17.6), true, BOXES[2], { open: true }); k.crates(...at(-11.6, 1.2), 2); k.crates(...at(-26, -1), 2); k.crates(...at(-12, -18), 2); k.bags(...at(-25.6, 14.8), true, 4); k.bags(...at(-3, -13.4), true, 5); k.crates(...at(6, -14.4), 1); k.barrel(...at(-13, -4), [0.24, 0.34, 0.22]); k.barrel(...at(-12.4, 7.4), [0.24, 0.34, 0.22]); k.barrel(...at(-18.4, 1.4)); k.tree(...at(-26, 17.6), 'pines', 0.9);
      });
      k.lorry(4.6, 19.4, 1.5); k.wreck(-3.4, 19.4, 1.7, GREEN);
    }
  },

  /* A mansion in the sun, with a pool and more cars than sense */
  villa: {
    pads: [], spawns: [[-43.6, -2], [-42.6, 8], [-40, 17], [-42.4, -9], [-39, -20], [-36, 23], [-31, 28], [-32, -29], [-43.6, 3], [-27, -33]],
    build(k) {
      const RENDER = [0.93, 0.91, 0.86], SLATE = [0.25, 0.27, 0.3], TEAK = [0.5, 0.32, 0.18], WATER = [0.12, 0.6, 0.78], { w, d } = this.size; k.floor(-w - 1, -d - 1, w + 1, d + 1, [0.72, 0.68, 0.6]);
      // The pool, with a statue of a haddock on an island
      k.floor(-6.4, -4.4, 6.4, 4.4, WATER, MAT.gloss, 0.05); for (const a of [[-6.8, -4.8, 6.8, -4.4], [-6.8, 4.4, 6.8, 4.8], [-6.8, -4.4, -6.4, 4.4], [6.4, -4.4, 6.8, 4.4]]) k.box(...a, 0, 0.28, k.WHITE, MAT.blocks); k.tank(0, 0, 1.3, 0.8, k.WHITE, 0, false); k.show('sphere', 0, 2.5, 0, 0.5, 1.5, 0.85, [0.85, 0.65, 0.2], MAT.metal, 0.4, 0.25); k.show('wedge', 0.1, 1.2, -0.6, 0.2, 1, 1.2, [0.85, 0.65, 0.2], MAT.metal, 0.4, 2.6); solid({ x: 0, z: 0, r: 0.7, h: 3.6 });
      both((at, s) => {
        const X = (...q) => flip(s, ...q), sw = (W0, D, g) => s > 0 ? g : { n: g.s?.map(q => [W0 - q[0], ...q.slice(1)]).reverse(), s: g.n?.map(q => [W0 - q[0], ...q.slice(1)]).reverse(), e: g.w?.map(q => [D - q[0], ...q.slice(1)]).reverse(), w: g.e?.map(q => [D - q[0], ...q.slice(1)]).reverse() };
        // A wing each: a lounge with a balcony over it, and a garage
        k.room(...X(-28, -17, -13, -5), 3.08, RENDER, MAT.plaster, sw(15, 12, { n: [k.WINDOW(3.4, 3), k.WIDE(10, 2.4)], s: [k.WIDE(4, 2.6), [10.4, 4, 0.7, 2.6]], w: [k.DOOR(6)], e: [k.WIDE(3, 2.4), [8.4, 3.4, 0.7, 2.6]] }), { lip: 0.75, roof: SLATE, ground: [TEAK, MAT.planks] });
        { const [x, z] = at(-19, -3.9); k.stairs(x, z, s > 0 ? 3 : 1, 1.8, 12, { c: k.WHITE, e: MAT.blocks }); k.box(...X(-27.6, -5.2, -25.6, -3), 0, 3.36, k.WHITE, MAT.blocks); }
        k.box(...X(-20.6, -13.6, -20.3, -8.6), 0, 3, SLATE, MAT.blocks); for (const [x, z, a] of [[-24.6, -9, true], [-17, -11, false], [-24.4, -14.4, true]]) k.sofa(...at(x, z), a, s > 0 ? [0.7, 0.3, 0.2] : [0.2, 0.35, 0.45]); k.box(...X(-25.4, -11.6, -23.8, -10.8), 0, 0.4, TEAK, MAT.planks);
        k.room(...X(-26, 7, -15, 16), 2.9, [0.82, 0.8, 0.75], MAT.plaster, sw(11, 9, { n: [k.WIDE(5.5, 5)], s: [k.DOOR(3), k.WINDOW(8)], w: [k.WINDOW(4.5)], e: [k.DOOR(6)] }), { roof: SLATE, ground: [[0.4, 0.41, 0.43], MAT.blocks] }); k.wreck(...at(-20.5, 12), s > 0 ? 0.05 : Math.PI, s > 0 ? [0.85, 0.12, 0.08] : [0.95, 0.75, 0.05]);
        k.wreck(...at(-29.4, 2.6), 0.4, [0.08, 0.08, 0.1]); k.hedge(...at(-7, 11.4), 2.6, 0.55); k.hedge(...at(-9.4, -13.4), 2.4, 0.55); k.hedge(...at(-29.6, -11), 0.55, 2); k.hedge(...at(-12, 20), 3, 0.55); k.box(...X(-10.6, 14.4, -9.4, 17.4), 0, 1.1, RENDER, MAT.plaster);
        for (const x of [2.4, 5]) { const [a, b] = at(x, 11.4); k.box(a - 0.4, b - 1, a + 0.4, b + 1, 0, 0.42, k.WHITE, MAT.knit); k.show('box', a, 0.7, b - 0.9 * s, 0.8, 0.7, 0.12, k.WHITE, MAT.knit, 0, 0.4 * s); } for (const [x, z] of [[-8.4, 23.6], [-31, 15.6]]) k.tree(...at(x, z), 'palms', 1.1);
        { const [x, z] = at(-2, 19); k.show('cyl', x, 2, z, 0.08, 4, 0.08, k.IRON, MAT.metal); solid({ x, z, r: 0.12, h: 4, tall: true }); k.show('box', x, 3.7, z + s * 0.2, 1.7, 1.1, 0.08, k.WHITE); k.show('torus', x, 3.3, z + s * 0.6, 0.25, 0.2, 0.25, [0.95, 0.4, 0.1]); }
        k.crates(...at(-5, 15.6), 1);
      });
      for (const [x, z] of [[-46, 20], [46, -20], [44, 26], [-44, -26], [10, -42], [-12, 42], [26, 42], [-28, -42]]) k.tree(x * 1.35, z * 1.35, 'palms', 1.5);
    }
  },

  /* A listening post on a mountain top, with a control room in the middle and cable cars going nowhere */
  coldfront: {
    pads: [], spawns: [[-43.6, -2], [-42.6, 8], [-39.6, 17], [-42.4, -10], [-39, -19], [-35, 25], [-29, 32], [-34, -26], [-43.6, 3], [-24, -36]],
    build(k) {
      const PANEL = [0.6, 0.66, 0.7], RED = [0.62, 0.16, 0.12], TOP = [0.92, 0.95, 1], CEMENT = [0.5, 0.53, 0.56], cap = (x0, z0, x1, z1, y) => k.show('soft', (x0 + x1) / 2, y + 0.05, (z0 + z1) / 2, x1 - x0, 0.16, z1 - z0, TOP);
      // The control room: raised, windows all round, two ways in and one over the roof
      k.box(-9.5, -7, 9.5, 7, 0, 0.56, CEMENT, MAT.blocks); k.room(-9.5, -7, 9.5, 7, 2.9, PANEL, MAT.tin, { n: [k.DOOR(2.5), [7.4, 4, 0.9, 2.2], k.DOOR(12.5)], s: [k.DOOR(6.5), [11.6, 4, 0.9, 2.2], k.DOOR(16.5)], w: [[3.4, 3, 0.9, 2.2], k.WIDE(9.5, 2.2)], e: [k.WIDE(4.5, 2.2), [10.6, 3, 0.9, 2.2]] }, { y: 0.56, lip: 0.7, ground: [[0.32, 0.35, 0.4], MAT.blocks] });
      for (const [x, z, q] of [[3, -7.15, 0], [-3, 7.15, 2], [-7, -7.15, 0], [7, 7.15, 2], [-9.65, 2.5, 1], [9.65, -2.5, 3]]) { const o = [[0, -1.1], [-1.1, 0], [0, 1.1], [1.1, 0]][q]; k.stairs(x + o[0], z + o[1], q, 2, 2, { c: CEMENT }); }
      halves(k, k => { k.wall(-4.8, -6.8, -4.8, 2.4, 2.9, PANEL.map(v => v * 0.8), MAT.tin, [k.WINDOW(2.6, 2), k.DOOR(6.6)], { y: 0.56, t: 0.2 }); for (const z of [-5.6, -3.2]) k.box(-8.9, z - 0.5, -7.6, z + 0.5, 0.56, 2.4, [0.24, 0.28, 0.32], MAT.metal); k.lampAt(-7, 3.1, 1); k.lampAt(0, 3.1, -4); k.crates(-11, -5.4, 1); });
      k.box(-3.8, -1.2, 3.8, 0, 0.56, 1.5, [0.3, 0.34, 0.38], MAT.metal); for (let i = 0; i < 8; i++) { k.show('box', -3.3 + i * 0.94, 1.8, -0.4, 0.7, 0.55, 0.1, k.DARK, MAT.gloss); k.show('box', -3.3 + i * 0.94, 1.8, -0.46, 0.58, 0.42, 0.04, i % 3 ? [0.3, 0.9, 0.6] : [1, 0.6, 0.2], 0.8); } k.show('cyl', 0, 7, 0, 0.12, 6, 0.12, k.IRON, MAT.metal); k.show('sphere', 0, 10.4, 0, 1.6, 1.6, 0.4, k.WHITE, MAT.metal, 0.6, -0.5);
      both((at, s) => {
        const X = (...q) => flip(s, ...q), sw = (W0, D, g) => s > 0 ? g : { n: g.s?.map(q => [W0 - q[0], ...q.slice(1)]).reverse(), s: g.n?.map(q => [W0 - q[0], ...q.slice(1)]).reverse(), e: g.w?.map(q => [D - q[0], ...q.slice(1)]).reverse(), w: g.e?.map(q => [D - q[0], ...q.slice(1)]).reverse() };
        k.room(...X(-25, -16, -14, -8), 2.8, RED, MAT.planks, sw(11, 8, { n: [k.WINDOW(3.4), k.DOOR(8)], s: [k.DOOR(3.4), k.WINDOW(8)], w: [k.DOOR(4)], e: [k.DOOR(4)] }), { ground: [k.WOOD, MAT.planks] }); cap(...X(-25.2, -16.2, -13.8, -7.8), 3.05);
        k.room(...X(-24, 6, -14, 14), 2.8, PANEL, MAT.tin, sw(10, 8, { n: [k.DOOR(7)], s: [k.WINDOW(3), k.DOOR(7)], w: [k.WINDOW(4)], e: [k.DOOR(3)] }), { ground: [CEMENT, MAT.blocks] }); cap(...X(-24.2, 5.8, -13.8, 14.2), 3.05); for (const x of [-22, -19]) k.box(...X(x - 0.5, 9.4, x + 0.5, 12.2), 0, 2, [0.24, 0.28, 0.32], MAT.metal);
        { const [x, z] = at(-12.8, 7.1); k.stairs(x, z, s > 0 ? 2 : 0, 1.7, 11, { c: k.IRON, e: MAT.metal, open: true }); k.deck(...X(-13.65, -1, -11.95, 1.05), 3.08, k.IRON, MAT.metal); const [a, b] = at(-9.6, 0); k.box(a - 2.4, b - 0.8, a + 0.6, b + 0.8, 3.3, 3.5, k.IRON, MAT.metal); }
        // A cable car, half out over the drop
        { const [x, z] = at(-9.5, 19); k.room(x - 2.2, z - 1.6, x + 2.2, z + 1.6, 2.4, [0.8, 0.62, 0.1], MAT.metal, { n: [k.WIDE(2.2, 2.2)], s: [[2.2, 3, 0.9, 1.9]], w: [k.WINDOW(1.6)], e: [k.WINDOW(1.6)] }, { roof: k.IRON, ground: [k.IRON, MAT.metal] }); k.show('cyl', x, 4, z, 0.1, 3, 0.1, k.IRON, MAT.metal); add2(x, z); function add2(X0, Z0) { k.show('cylFar', X0, 5.5, Z0 + s * 30, 0.05, 80, 0.05, k.IRON, 0, 0, Math.PI / 2); } }
        k.container(...at(-9.8, -13.6), false, BOXES[4], { open: true }); cap(...X(-11, -16.6, -8.6, -10.6), 2.6); k.crates(...at(-27.6, -3), 2); k.crates(...at(-20, 1.4), 2); k.crates(...at(-3.4, 12.6), 2); k.bags(...at(-7, 11.4), true, 4); k.bags(...at(-27.4, 9.4), true, 4); k.barrel(...at(-12, -18.6)); k.barrel(...at(-3, -10.4), [0.2, 0.35, 0.45]); k.barrel(...at(-2.3, -10.9), [0.2, 0.35, 0.45]); k.tree(...at(-28, 14.6), 'pines', 1); k.tree(...at(-15.6, 19.6), 'pines', 1);
      });
      for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; if (Math.abs(Math.sin(a)) > 0.25) k.rock(Math.sin(a) * 58, Math.cos(a) * 57, 6 + i % 3 * 1.5, 7 + i % 4 * 3, [0.6, 0.66, 0.76]); }
    }
  },

  /* One big yacht: a cabin at each end of an open middle with a hot tub, a balcony over each, and the engine room underneath to sneak through.
     Below deck is at 0, the main deck at 3.08 and the top deck at 6.16. The bow is at +x */
  party: {
    pads: [], up: 3.08, spawns: [[-37.2, -3], [-37.2, 3], [-31.4, -1.6], [-30.8, -7.4], [-31, 8], [-26.4, 4, 0], [-19, -8.4], [-10.6, 8.4], [-15.6, 0.6, 6.16], [-4.6, -8.6]],
    build(k) {
      const HULL = [0.94, 0.95, 0.96], TEAK = [0.62, 0.43, 0.26], NAVY = [0.08, 0.14, 0.28], GOLD = [0.78, 0.6, 0.28], CREAM = [0.88, 0.84, 0.76], GREY = [0.5, 0.46, 0.4], M = 3.08, T = 6.16, D = 10, IN = 29.4, SEA = [0.05, 0.36, 0.48];
      for (const s of [-1, 1]) { k.box(-80, s > 0 ? D - 0.1 : -80, 80, s > 0 ? 80 : -D + 0.1, 0.3, 1.1, SEA, MAT.gloss, false); k.box(s > 0 ? IN + 0.3 : -80, -D, s > 0 ? 80 : -IN - 0.3, D, 0.3, 1.1, SEA, MAT.gloss, false); }
      halves(k, (k, s) => {
        const bench = (x0, z0, x1, z1, c = CREAM, y = M) => { k.box(x0, z0, x1, z1, y, y + 0.45, c, MAT.knit); }, crate = (x, z, r = 0.65, h = 1.1, y = M) => { k.box(x - r, z - r, x + r, z + r, y, y + h, TEAK, MAT.planks); k.show('soft', x, y + h, z, r * 2 + 0.08, 0.1, r * 2 + 0.08, k.dim(TEAK, 0.6), MAT.metal); };
        // The side of the hull, with gaps in the rail, portholes and a stripe
        k.wall(0, D, 30, D, M + 0.95, HULL, MAT.gloss, [[4, 2.4, M, M + 0.95], [20, 2.4, M, M + 0.95]], { t: 0.4 }); k.wall(0, -D, 30, -D, M + 0.95, HULL, MAT.gloss, [[12, 2.4, M, M + 0.95], [25, 2.4, M, M + 0.95]], { t: 0.4 });
        for (const q of [-1, 1]) { k.show('box', 15, 2.75, q * (D + 0.21), 30, 0.36, 0.06, NAVY, MAT.gloss); k.show('box', 15, 2.48, q * (D + 0.21), 30, 0.07, 0.06, GOLD, MAT.gloss); for (let i = 0; i < 9; i++) { k.show('cyl', 2 + i * 3.3, 1.75, q * (D + 0.2), 0.36, 0.1, 0.36, GOLD, MAT.gloss, 0, Math.PI / 2); k.show('cyl', 2 + i * 3.3, 1.75, q * (D + 0.23), 0.27, 0.1, 0.27, [0.1, 0.16, 0.22], MAT.gloss, 0, Math.PI / 2); } }
        // The main deck, round two ways down: one out in the open, one inside the cabin
        for (const [x0, z0, x1, z1] of [[0, -D, 11, D], [11, -D, 17.05, 3.7], [11, 5.6, 17.05, D], [17.05, -D, 23, D], [23, -D, 29.05, -4.5], [23, -2.5, 29.05, D], [29.05, -D, 30, D]]) k.box(x0, z0, x1, z1, M - 0.2, M, TEAK, MAT.planks);
        k.stairs(23, -3.5, 1, 2, 11, { c: TEAK, e: MAT.planks }); k.stairs(11, 4.65, 1, 1.9, 11, { c: TEAK, e: MAT.planks }); for (const z of [-4.58, -2.42]) k.box(22.9, z - 0.07, 28.4, z + 0.07, M, M + 0.85, HULL, MAT.gloss); k.box(22.85, -4.6, 22.99, -2.4, M, M + 0.85, HULL, MAT.gloss); k.box(10.9, 3.56, 16.6, 3.7, M, M + 0.85, GOLD, MAT.metal); k.box(10.85, 3.6, 10.99, 5.7, M, M + 0.85, GOLD, MAT.metal);
        // Below: bunks one side, stores the other, and half the engine room
        k.floor(0, -D, IN, D, GREY, MAT.blocks); k.wall(IN + 0.1, -D + 0.2, IN + 0.1, D - 0.2, M - 0.2, HULL, MAT.metal); k.wall(8, -D + 0.2, 8, D - 0.2, 2.88, [0.8, 0.82, 0.84], MAT.metal, [[5, 1.8, 0, 2.3], [11.4, 2.4, 0, 2.4]], { t: 0.2 }); k.wall(21.2, -D + 0.2, 21.2, D - 0.2, 2.88, [0.8, 0.82, 0.84], MAT.metal, [[3, 1.8, 0, 2.3], [10.6, 2.6, 0, 2.4]], { t: 0.2 }); k.wall(8.1, -2.2, 21.1, -2.2, 2.88, CREAM, MAT.knit, [[3, 1.8, 0, 2.3], [10, 1.8, 0, 2.3]], { t: 0.2 });
        for (const x of [9.4, 13.4, 17.4]) { k.box(x, -9.6, x + 2.1, -8.6, 0, 0.55, NAVY, MAT.knit); k.box(x, -9.6, x + 2.1, -8.6, 1.5, 1.62, k.WHITE, MAT.knit); k.show('soft', x + 0.35, 0.62, -9.1, 0.5, 0.16, 0.7, k.WHITE, MAT.knit); } k.box(14.7, -7.4, 14.9, -4.4, 0, 2.88, CREAM, MAT.knit);
        crate(10, 8.4, 0.8, 1.3, 0); crate(18.6, 7.6, 0.8, 1.6, 0); crate(19.2, 3, 0.6, 1, 0); k.barrel(12, 8.9, [0.16, 0.32, 0.5]); k.barrel(12.8, 9.1, [0.16, 0.32, 0.5]); k.box(26, 6.4, 28.6, 8.6, 0, 1.2, [0.7, 0.5, 0.15], MAT.metal);
        k.box(1.4, 3.2, 6.4, 5.4, 0, 1.5, [0.2, 0.42, 0.32], MAT.metal); k.box(1.9, 3.6, 5.9, 5, 1.5, 2.1, [0.25, 0.27, 0.3], MAT.metal); for (let i = 0; i < 5; i++) k.show('cyl', 2.3 + i * 0.8, 2.2, 4.3, 0.24, 0.3, 0.24, GOLD, MAT.metal); k.tank(4, -7.6, 1.1, 2.2, [0.62, 0.2, 0.13]); k.pipe(0, 8.6, 7.8, 8.6, 2.3, 0.18, GOLD); for (const [x, z] of [[4, 0], [14.6, 0.8], [14.6, -5.6], [25.4, 2]]) k.lampAt(x, 2.6, z);
        // The cabin: bar on one side, lounge on the other
        k.room(8, -6, 22, 6, 2.88, HULL, MAT.gloss, { n: [[3, 3, 0.9, 2.2], k.DOOR(7), [11, 3.4, 0.9, 2.2]], s: [[3.4, 3, 0.9, 2.2], [8, 3, 0.9, 2.2], k.DOOR(12)], w: [k.WIDE(6.2, 4)], e: [k.WIDE(5, 3)] }, { y: M, roof: null, t: 0.2 }); k.floor(8.1, -5.9, 11, 5.9, NAVY, MAT.knit, M + 0.03); k.floor(17.05, -5.9, 21.9, 5.9, NAVY, MAT.knit, M + 0.03); k.floor(11, -5.9, 17.05, 3.5, NAVY, MAT.knit, M + 0.03);
        k.box(12, -3.4, 17, -2.6, M, M + 1.1, [0.3, 0.2, 0.14], MAT.planks); k.show('box', 14.5, M + 1.13, -3, 5.2, 0.07, 1, [0.9, 0.9, 0.92], MAT.gloss); for (let i = 0; i < 7; i++) k.show('cyl', 12.5 + i * 0.6, M + 1.34, -3.1, 0.055, 0.36, 0.055, hsl(i * 0.17, 0.7, 0.45), -2); for (let i = 0; i < 4; i++) { k.show('cyl', 12.8 + i * 1.2, M + 0.4, -1.9, 0.05, 0.8, 0.05, GOLD, MAT.metal); k.show('cyl', 12.8 + i * 1.2, M + 0.8, -1.9, 0.24, 0.1, 0.24, [0.6, 0.12, 0.14], MAT.knit); }
        bench(19.4, 3.6, 21.4, 5.4); bench(18, 0.2, 19.2, 2.4, [0.6, 0.12, 0.14]); k.lampAt(11.4, T - 0.5, 0); k.lampAt(18.6, T - 0.5, 0);
        // On top of it, a balcony over the middle, and the owner's suite or the bridge behind that
        k.box(8, -6.7, 22, 6.7, T - 0.2, T, TEAK, MAT.planks); k.show('box', 15, T - 0.1, 6.74, 14.1, 0.26, 0.08, GOLD, MAT.gloss); k.show('box', 15, T - 0.1, -6.74, 14.1, 0.26, 0.08, GOLD, MAT.gloss);
        for (const [x0, z0, x1, z1] of [[8, -4.1, 8.12, -0.8], [8, 1.2, 8.12, 6.7], [21.88, -6.7, 22, -1.4], [21.88, 1, 22, 4.1], [8, 6.58, 13, 6.7], [15.4, 6.58, 22, 6.7], [8, -6.7, 14.6, -6.58], [17, -6.7, 22, -6.58]]) { k.box(x0, z0, x1, z1, T, T + 0.85, HULL, MAT.gloss); k.show('soft', (x0 + x1) / 2, T + 0.88, (z0 + z1) / 2, x1 - x0 + 0.1, 0.08, z1 - z0 + 0.1, GOLD, MAT.gloss); }
        k.room(12.4, -4, 19, 4, 2.7, HULL, MAT.gloss, { n: [k.WINDOW(1.8, 2.2), k.DOOR(5)], s: [k.DOOR(1.8), k.WINDOW(4.6, 2.2)], w: [[1.7, 2.4, 0.9, 2.1], k.DOOR(4.4), [6.6, 1.8, 0.9, 2.1]], e: [k.DOOR(2), [5.4, 3, 0.9, 2.1]] }, { y: T, roof: HULL, t: 0.2, ground: [[0.5, 0.12, 0.16], MAT.knit] });
        if (s > 0) { k.box(15.6, 0.4, 16.8, 3, T, T + 1, [0.24, 0.28, 0.34], MAT.metal); for (let i = 0; i < 3; i++) k.show('box', 16, T + 1.12, 0.9 + i * 0.8, 0.08, 0.4, 0.6, [0.3, 0.9, 0.7], 0.7); } else { k.box(15, 0.6, 17.4, 3, T, T + 0.55, [0.5, 0.12, 0.2], MAT.knit); k.show('soft', 17.1, T + 0.62, 1.8, 0.5, 0.18, 1.8, k.WHITE, MAT.knit); }
        // A mast with a radar on it
        k.box(15, -0.7, 16.8, 0.7, T + 2.95, T + 4, HULL, MAT.gloss); k.rod([15.9, T + 4, 0], [15.4, T + 8, 0], 0.12, k.WHITE); k.show('sphere', 15.9, T + 4.5, 0.2, 0.7, 0.7, 0.7, k.WHITE, MAT.metal); k.show('box', 15.6, T + 6.4, 0, 0.16, 0.2, 2.6, k.WHITE, MAT.metal); k.show('sphere', 15.4, T + 8.1, 0, 0.12, 0.12, 0.12, [1, 0.2, 0.15], 1);
        // Two ways up: from the middle, and from the end
        k.stairs(1.95, -5.15, 1, 1.8, 11, { y: M, c: HULL, e: MAT.gloss }); k.stairs(28.05, 5.15, 3, 1.8, 11, { y: M, c: HULL, e: MAT.gloss });
        // The middle: sun loungers, a bar out in the open, and glass to run along from one balcony to the other
        k.glide(-4.8, 7, 4.8, 7, T - 0.5, T + 2, HULL, GOLD, M); k.box(4.4, 1.4, 5.3, 4.6, M, M + 1.1, [0.3, 0.2, 0.14], MAT.planks); k.show('box', 4.85, M + 1.13, 3, 1.1, 0.07, 3.4, [0.9, 0.9, 0.92], MAT.gloss); for (const z of [2, 3, 4]) k.show('cyl', 4.8, M + 1.32, z, 0.055, 0.34, 0.055, hsl(z * 0.21, 0.7, 0.45), -2);
        for (const x of [1.4, 3.6]) { k.box(x - 0.45, 8, x + 0.45, 9.6, M, M + 0.38, k.WHITE, MAT.knit); k.show('box', x, M + 0.62, 9.4, 0.9, 0.08, 0.8, [0.2, 0.55, 0.65], MAT.knit, 0, -0.7); } k.show('cyl', 2.5, M + 1.3, 9, 0.04, 2.6, 0.04, k.WHITE, MAT.metal); k.show('cone', 2.5, M + 2.7, 9, 1.5, 0.5, 1.5, [0.85, 0.3, 0.2], MAT.knit);
        // Life rafts and boxes along the sides, and cover out on the deck at the end
        for (const [x, z] of [[9.6, 9.1], [16.6, -9.1], [24.4, 9]]) { k.box(x - 0.9, z - 0.5, x + 0.9, z + 0.5, M, M + 0.9, k.WHITE, MAT.metal); for (const q of [-0.5, 0.5]) k.show('box', x + q, M + 0.45, z, 0.1, 0.94, 1.06, [0.95, 0.45, 0.1], MAT.metal); }
        crate(12.6, -8.9, 0.6, 1.1); crate(29.4, 6.6, 0.7, 1.15); crate(30.8, 6.1, 0.55, 0.8); crate(27.4, -8.2, 0.7, 1.15); k.box(24.6, 0, 25.6, 3, M, M + 1.1, CREAM, MAT.knit); k.show('soft', 25.1, M + 1.1, 1.5, 1.1, 0.12, 3.1, TEAK, MAT.planks);
      });
      // Right in the middle, a hot tub
      k.tank(0, 0, 2, 0.8, k.WHITE, M, false); k.show('cyl', 0, M + 0.81, 0, 1.75, 0.08, 1.75, [0.3, 0.8, 0.9], 0.15); k.show('torus', 0, M + 0.82, 0, 1.9, 1.2, 1.9, TEAK, MAT.planks);
      // The bow comes to a point: solid slices to stand on, with smooth sides over them
      const bow = [[30, 10], [32, 9.8], [34, 9.35], [36, 8.6], [38, 7.5], [40, 6.05], [42, 4.3], [44, 2.35], [46, 0.35]];
      for (let i = 1; i < bow.length; i++) {
        const [x0, a] = bow[i - 1], [x1, b] = bow[i], w = (a + b) / 2, l = hypot(x1 - x0, b - a), turn = Math.atan2(a - b, x1 - x0); k.box(x0, -b, x1, b, 0, M, TEAK, MAT.planks);
        for (const s of [-1, 1]) { k.hard(x0, s * b, x1, s * (a + 0.1), 0, M + 0.95); for (const [y, h, t, c] of [[(M + 0.95) / 2, M + 0.95, 0.4, HULL], [2.75, 0.36, 0.5, NAVY], [2.48, 0.07, 0.5, GOLD], [M + 0.98, 0.08, 0.52, TEAK]]) k.show('box', (x0 + x1) / 2, y, s * w, l + 0.12, h, t, c, MAT.gloss, s * turn); k.show('box', (x0 + x1) / 2 - Math.sin(turn) * 0.75, M - 0.04, s * (w - Math.cos(turn) * 0.75), l, 0.05, 1.5, TEAK, MAT.planks, s * turn); }
      }
      // A helipad with somebody's helicopter on it
      const HX = 36, RED = [0.7, 0.12, 0.12]; k.show('cyl', HX, M + 0.02, 0, 4.6, 0.06, 4.6, GREY, MAT.blocks); k.show('torus', HX, M + 0.05, 0, 4.2, 0.4, 4.2, k.WHITE);
      k.show('sphere', HX - 0.4, M + 1.5, 0, 1.7, 1.05, 1, RED, MAT.gloss); k.show('sphere', HX - 1.2, M + 1.6, 0, 1.15, 0.85, 0.88, [0.07, 0.1, 0.14], MAT.gloss); k.show('box', HX + 2.9, M + 1.85, 0, 4, 0.34, 0.3, RED, MAT.gloss); k.show('box', HX + 4.8, M + 2.4, 0, 0.6, 1.3, 0.1, RED, MAT.gloss); k.show('cyl', HX - 0.2, M + 2.7, 0, 0.1, 0.6, 0.1, k.IRON, MAT.metal); for (const a of [0.5, 0.5 + Math.PI / 2]) k.show('box', HX - 0.2, M + 3, 0, 8.4, 0.05, 0.28, k.DARK, MAT.metal, a);
      for (const s of [-1, 1]) { k.rod([HX - 1.9, M + 0.2, s * 0.95], [HX + 1.3, M + 0.2, s * 0.95], 0.06, k.IRON); for (const x of [-1.1, 0.5]) k.rod([HX + x, M + 0.2, s * 0.95], [HX + x, M + 0.9, s * 0.6], 0.05, k.IRON); } k.hard(HX - 2, -0.95, HX + 1.2, 0.95, M, M + 2.45); k.hard(HX + 1.2, -0.2, HX + 5, 0.2, M + 1.65, M + 2.05);
      // The stern: a speedboat on its cradle, and steps down to a platform at the water
      k.box(-39.6, -D, -30, D, 0, M, TEAK, MAT.planks); for (const s of [-1, 1]) { k.wall(-39.6, s * D, -30, s * D, M + 0.95, HULL, MAT.gloss, [], { t: 0.4 }); k.box(-39.8, s > 0 ? 3 : -D, -39.4, s > 0 ? D : -3, 0, M + 0.95, HULL, MAT.gloss); k.show('box', -34.8, 2.75, s * (D + 0.21), 9.6, 0.36, 0.06, NAVY, MAT.gloss); k.show('box', -34.8, 2.48, s * (D + 0.21), 9.6, 0.07, 0.06, GOLD, MAT.gloss); k.show('box', -39.83, 2.75, s * 6.5, 0.06, 0.36, 7, NAVY, MAT.gloss); }
      k.box(-44.6, -8, -39.6, 8, 0, 1.96, TEAK, MAT.planks); k.show('box', -42.1, 1.7, 0, 5.1, 0.3, 16.1, HULL, MAT.gloss); k.stairs(-41.8, 0, 1, 5.6, 4, { y: 1.96, c: TEAK, e: MAT.planks }); for (const z of [-6, 6]) { k.box(-43.2, z - 0.45, -41, z + 0.45, 1.96, 2.7, z > 0 ? [0.95, 0.75, 0.1] : [0.1, 0.55, 0.75], MAT.gloss); k.show('soft', -42.4, 2.8, z, 1.2, 0.24, 0.5, k.DARK, MAT.metal); k.show('box', -41.4, 2.95, z, 0.1, 0.1, 0.9, k.DARK, MAT.metal); }
      k.box(-37.6, -1.05, -33.6, 1.05, M, M + 1.25, NAVY, MAT.gloss); k.show('wedge', -32.7, M + 0.75, 0, 2.1, 1, 1.9, NAVY, MAT.gloss, -Math.PI / 2); k.show('box', -35.6, M + 1.28, 0, 4.1, 0.08, 2.2, k.WHITE, MAT.gloss); k.show('box', -35, M + 1.6, 0, 0.08, 0.6, 1.7, [0.1, 0.16, 0.22], MAT.gloss, 0, 0, 0.5); k.box(-38.2, -0.5, -37.6, 0.5, M + 0.3, M + 1.5, k.DARK, MAT.metal);
    }
  }
});
