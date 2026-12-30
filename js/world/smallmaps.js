/* The small multiplayer maps, apart from Cul-de-Sac. +x is the defenders' end. Each half is mostly the other one turned round, so it's fair */
'use strict';

const BOXES = [[0.62, 0.2, 0.13], [0.14, 0.32, 0.52], [0.2, 0.42, 0.3], [0.78, 0.52, 0.14], [0.5, 0.52, 0.55], [0.44, 0.24, 0.42]];        // container colours
const both = make => { for (const s of [-1, 1]) make((x, z) => [x * s, z * s], s); };
// Four corners into a box, whichever way round they come out
const flip = (s, x0, z0, x1, z1) => s > 0 ? [x0, z0, x1, z1] : [-x1, -z1, -x0, -z0];

Object.assign(LAYOUT, {
  /* Containers on a quay: tiny, and never quiet */
  fishdock: {
    pads: [], spawns: [[-15.5, -15.5], [-15.5, 15.5], [-15.5, 0], [-15.5, -8], [15.5, 15.5], [15.5, -15.5], [15.5, 0], [15.5, 8], [0, -15.5], [0, 15.5], [-8, 15.5], [8, -15.5]],
    build(k) {
      const { w, d } = this.size; k.floor(-w - 1, -d - 1, w + 1, d + 1, [0.42, 0.43, 0.44]);
      for (let i = -3; i <= 3; i++) for (const s of [-1, 1]) { k.container(i * 6.2, s * (d + 2), true, BOXES[(i + 9 + s) % 6]); if ((i + s) % 3) k.container(i * 6.2, s * (d + 2), true, BOXES[(i * 2 + 13 + s) % 6], { y: 2.6 }); k.container(s * (w + 2), i * 6.2, false, BOXES[(i + 11 + s) % 6]); if ((i + s) % 4) k.container(s * (w + 2), i * 6.2, false, BOXES[(i * 5 + 32) % 6], { y: 2.6 }); }
      k.glass(-w - 1.2, -d - 0.9, w + 1.2, -d - 0.6); k.glass(-w - 1.2, d + 0.6, w + 1.2, d + 0.9); k.glass(-w - 0.9, -d, -w - 0.6, d); k.glass(w + 0.6, -d, w + 0.9, d);
      both((at, s) => {
        k.container(...at(-7.2, -9.4), true, BOXES[0], { open: true }); k.container(...at(-9.4, 6.2), false, BOXES[1]); k.container(...at(-9.4, 6.2), false, BOXES[4], { y: 2.6 }); k.container(...at(-3.4, 9.2), true, BOXES[s > 0 ? 2 : 3], { open: true });
        k.container(...at(-4.6, -3.1), true, BOXES[s > 0 ? 3 : 2]); k.crates(...at(-12.6, -2.2), 2); k.crates(...at(-2.6, -13.2), 2); k.barrel(...at(-12.9, 11.4), [0.16, 0.32, 0.5]); k.barrel(...at(-12.2, 12), [0.16, 0.32, 0.5]);
        for (let i = 0; i < 3; i++) { const [x, z] = at(-5.8 + i * 0.95, 2.1); k.box(x - 0.42, z - 0.55, x + 0.42, z + 0.55, 0, 0.5 + i % 2 * 0.45, [0.85, 0.88, 0.9], -2); k.show('sphere', x, 0.52 + i % 2 * 0.45, z, 0.36, 0.1, 0.46, [0.9, 0.95, 1], -2); }       // boxes of ice
      });
      k.crates(0, 0, 2); k.lorry(-w - 9, 0, 0); k.lorry(w + 9, 6, Math.PI);
      for (const s of [-1, 1]) { const x = s * 27; for (const z of [-9, 9]) k.show('box', x, 13, z, 1, 26, 1, [0.75, 0.42, 0.1], -4); k.show('box', 0, 26, s * 9, 58, 1.4, 1, [0.75, 0.42, 0.1], -4); } k.show('box', 6, 24.6, 0, 3, 2, 19, [0.3, 0.32, 0.36], -4); k.show('cylFar', 6, 19, 0, 0.06, 10, 0.06, k.IRON); k.container(6, 0, true, BOXES[3], { y: 12 });
    }
  },

  /* A drilling tower in the sand. Whoever has the top is popular */
  derrick: {
    pads: [], spawns: [[-18.5, -18.5], [-18.5, 0], [-18.5, 18.5], [-18.5, 9], [18.5, 18.5], [18.5, 0], [18.5, -18.5], [18.5, -9], [-9, 18.5], [9, -18.5], [0, 18.5], [0, -18.5]],
    build(k) {
      const RUST = [0.5, 0.28, 0.16], STEEL = [0.5, 0.46, 0.4], { w, d } = this.size; k.ring(w, d, 2.8, [0.55, 0.42, 0.3]);
      // Three floors, each with its own stairs, round and round
      k.floor(-5.4, -5.4, 5.4, 5.4, [0.45, 0.4, 0.34]); k.deck(-4.6, -4.6, 4.6, 4.6, 3.08, STEEL, -4, 'n'); k.deck(-3.4, -3.4, 3.4, 3.4, 6.16, STEEL, -4, 's'); k.deck(-2.4, -2.4, 2.4, 2.4, 9.24, STEEL, -4, 'nw');
      k.stairs(-5.5, -6.05, 0, 1.7, 11, { c: RUST, e: -4, open: true }); k.box(-6.35, 0, -4.6, 1.8, 2.88, 3.08, RUST, -4); k.stairs(5.5, 6.05, 2, 1.7, 11, { c: RUST, e: -4, open: true }); k.box(4.6, -1.8, 6.35, 0, 2.88, 3.08, RUST, -4);
      k.stairs(-2.6, 4.25, 1, 1.4, 11, { y: 3.08, c: RUST, e: -4, open: true }); k.box(3.45, 3.4, 4.9, 4.95, 5.96, 6.16, RUST, -4); k.box(3.4, 2, 4.9, 3.4, 5.96, 6.16, RUST, -4); k.stairs(2.6, -3.05, 3, 1.2, 11, { y: 6.16, c: RUST, e: -4, open: true }); k.box(-4.8, -3.6, -3.45, -2.1, 9.04, 9.24, RUST, -4); k.box(-3.45, -3.6, -2.4, -2.1, 9.04, 9.24, RUST, -4);
      for (const x of [-3.2, 3.2]) for (const z of [-3.2, 3.2]) { add4(x, z); } function add4(x, z) { k.show('box', x * 0.7, 11.5, z * 0.7, 0.3, 14, 0.3, RUST, -4, 0, z > 0 ? -0.09 : 0.09, x > 0 ? 0.09 : -0.09); }
      for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { k.show('box', 0, 11 + i * 1.8, s * (2 - i * 0.18), 4 - i * 0.4, 0.12, 0.12, RUST, -4, 0, 0, 0.35 * (i % 2 ? 1 : -1)); k.show('box', s * (2 - i * 0.18), 11 + i * 1.8, 0, 0.12, 0.12, 4 - i * 0.4, RUST, -4, 0, 0.35 * (i % 2 ? 1 : -1)); } k.show('cyl', 0, 10, 0, 0.25, 17, 0.25, [0.3, 0.3, 0.32], -4); k.show('sphere', 0, 18.8, 0, 0.35, 0.35, 0.35, [1, 0.25, 0.15], 1);
      k.crates(1.6, 1, 2); k.barrel(-1.8, -1.4); k.barrel(-1.1, -1.9);
      both((at, s) => {
        k.tank(...at(-13, -8.5), 2.3, 4.2, [0.62, 0.55, 0.45]); k.tank(...at(-13, -13.8), 2.1, 3.4, [0.55, 0.4, 0.3]); k.container(...at(-10.6, 8.6), true, BOXES[s > 0 ? 0 : 3], { open: true }); k.container(...at(-13.8, 13.6), false, BOXES[4]);
        const [a, b] = at(-7.6, 16.4), [c, e] = at(6.4, 16.4); k.pipe(Math.min(a, c), b, Math.max(a, c), e, 0.75, 0.55); const [f, g] = at(-15.2, 2.6), [m, n] = at(-15.2, -3.6); k.pipe(f, Math.min(g, n), m, Math.max(g, n), 0.6, 0.45, [0.6, 0.5, 0.3]);
        k.crates(...at(-6.4, 12.4), 2); k.crates(...at(-3.4, -12.6), 2); k.bags(...at(-9.4, -1.6), false, 5); k.barrel(...at(-8.4, -15.6)); k.barrel(...at(-7.7, -16.1), [0.2, 0.4, 0.35]); k.barrel(...at(-16.8, 6)); k.tree(...at(-17.4, -5.4), 'cactus', 0.9);
      });
      for (const [x, z, r, h] of [[-30, -22, 7, 13], [28, -30, 9, 16], [33, 18, 7, 12], [-26, 31, 8, 14], [2, 38, 8, 11], [-4, -39, 9, 12]]) k.rock(x, z, r, h);
    }
  },

  /* A departure hall on one side and the tarmac on the other, with an airliner you can fight through */
  departures: {
    pads: [], spawns: [[-34, -20], [-34, -8], [-34, 6], [-34, 20], [-26, -22], [-27, 23], [34, -20], [34, -8], [34, 6], [34, 20], [26, -22], [27, 23], [-8, -23], [8, 23]],
    build(k) {
      const { w, d } = this.size, PALE = [0.84, 0.85, 0.86], TILE = [0.7, 0.7, 0.69], BLUE = [0.15, 0.3, 0.52], YELLOW = [0.95, 0.72, 0.1], H = 5.2;
      k.floor(-w - 1, -d - 1, w + 1, d + 1, [0.36, 0.37, 0.39]); k.floor(-31, -25.4, 31, -2, TILE, -2, 0.05); for (let i = -7; i <= 7; i++) k.floor(i * 4 - 0.04, -25.4, i * 4 + 0.04, -2, [0.55, 0.55, 0.55], 0, 0.056);
      k.ring(w, d, 3, [0.5, 0.52, 0.55]);
      // The hall: glass front on to the tarmac, open at both ends
      const front = [k.WIDE(4, 3), [10, 5, 0.8, 4], [17, 5, 0.8, 4], k.WIDE(23, 3), [31, 5, 0.8, 4], k.WIDE(39, 3), [45, 5, 0.8, 4], [52, 5, 0.8, 4], k.WIDE(58, 3)]; k.wall(-31, -2, 31, -2, H, PALE, -15, front, { trim: BLUE });
      k.wall(-31, -25.6, 31, -25.6, H, PALE, -15); for (const s of [-1, 1]) k.wall(s * 31, -25.6, s * 31, -2, H, PALE, -15, [k.WIDE(5, 3.4), [11.8, 4, 1, 3.5], k.WIDE(19, 3.4)], { trim: BLUE });
      for (let i = 0; i < 6; i++) { const x = -26 + i * 10.4; k.box(x - 0.35, -14.2, x + 0.35, -13.5, 0, H, PALE, -15); k.show('box', x, H + 0.1, -13.8, 0.5, 0.5, 24, dim3(BLUE), -4); } function dim3(c) { return c.map(v => v * 0.8); }
      k.box(-31.4, -26, 31.4, -1.6, H + 0.3, H + 0.6, [0.72, 0.74, 0.78], -12); for (let i = 0; i < 8; i++) k.show('box', -26.5 + i * 7.6, H - 0.05, -9 - (i % 2) * 9, 3.4, 0.08, 0.5, [1, 0.98, 0.92], 1);
      both((at, s) => {                                 // shops, check-in desks and seats
        const X = (x0, z0, x1, z1) => s > 0 ? [x0, z0, x1, z1] : [-x1, z0, -x0, z1], c = s > 0 ? [0.6, 0.2, 0.18] : [0.2, 0.44, 0.34], [a, b, m, n] = X(-28, -25.4, -19, -19.6);
        k.wall(a, n, m, n, 3, c, -10, [s > 0 ? k.WIDE(2.4, 2.4) : k.WIDE(6.6, 2.4), s > 0 ? k.WINDOW(6.4, 3) : k.WINDOW(2.6, 3)]); k.wall(s > 0 ? m : a, b, s > 0 ? m : a, n, 3, c, -10, [k.DOOR(3)]); k.wall(s > 0 ? a : m, b, s > 0 ? a : m, n, 3, c, -10); k.box(a, b, m, n, 3, 3.2, c.map(v => v * 0.6), -4); k.show('box', (a + m) / 2, 3.6, n + 0.1, 5, 0.7, 0.2, s > 0 ? [1, 0.8, 0.3] : [0.6, 1, 0.8], 0.85);
        k.box(...X(-24, -24.6, -21.6, -23.9), 0, 1.1, k.WOOD, -11); for (const z of [-17.4, -11, -6.2]) for (const x of [-22.5, -17.2]) k.sofa(x * s, z, true, BLUE);
        k.box(...X(-11.6, -21.8, -5.4, -20.8), 0, 1.15, [0.85, 0.86, 0.88], -2); k.box(...X(-11.6, -9.4, -5.6, -8.4), 0, 1.15, [0.85, 0.86, 0.88], -2); for (let i = 0; i < 3; i++) { k.show('box', s * (-10.4 + i * 2), 1.4, -21.4, 0.5, 0.4, 0.08, k.DARK, -2); k.show('box', s * (-10.4 + i * 2), 1.4, -9, 0.5, 0.4, 0.08, k.DARK, -2); }
      });
      k.box(-2, -18, 2, -16.6, 0, 1.3, [0.3, 0.32, 0.36], -4); k.box(-3.4, -12.2, -2.6, -9.4, 0, 2.3, [0.75, 0.77, 0.8], -4); k.box(2.6, -12.2, 3.4, -9.4, 0, 2.3, [0.75, 0.77, 0.8], -4); k.box(-3.4, -12.2, 3.4, -9.4, 2.3, 2.6, [0.75, 0.77, 0.8], -4); k.show('box', 0, 3.6, -14, 7, 1.6, 0.2, [0.1, 0.12, 0.16], 0); for (let i = 0; i < 5; i++) k.show('box', 0, 3 + i * 0.28, -13.87, 6, 0.1, 0.04, i % 2 ? [1, 0.75, 0.2] : [0.4, 1, 0.6], 1);
      // The airliner: floor 2.52 up, steps at the back and front, and a bridge from the hall
      const F = 2.52, A = [0.94, 0.95, 0.96], z0 = 8.2, z1 = 12, x0 = -17, x1 = 15;
      k.box(x0, z0, x1, z1, F - 0.5, F, [0.3, 0.32, 0.36], -4); const doors = [[4.5, 1.7, 0, 2.2], ...[8, 11, 14, 17, 20, 23].map(u => [u, 1, 1, 1.7]), [27.5, 1.7, 0, 2.2]];
      k.wall(x0, z0, x1, z0, 2.5, A, -2, doors, { y: F, t: 0.16, trim: BLUE }); k.wall(x0, z1, x1, z1, 2.5, A, -2, doors.map(q => q[0] > 25 ? [q[0], 1, 1, 1.7] : q), { y: F, t: 0.16, trim: BLUE }); for (const x of [x0, x1]) k.wall(x, z0, x, z1, 2.5, A, -2, [], { y: F, t: 0.2 }); k.box(x0, z0, x1, z1, F + 2.5, F + 2.66, A, -2);
      const mid = (z0 + z1) / 2; k.show('cyl', -1, F + 1.1, mid, 2.35, 31.8, 2.35, A, -2, 0, 0, Math.PI / 2) ; scenery.pop();
      k.show('sphere', x1, F + 1, mid, 5.5, 1.75, 1.95, A, -2); k.show('box', x1 + 3.4, F + 1.75, mid, 1.2, 0.5, 2.2, k.DARK, -2, 0, 0, -0.5); k.show('cone', x0 - 3.2, F + 1.4, mid, 1.8, 6.6, 1.5, A, -2, 0, 0, Math.PI / 2); k.show('wedge', x0 - 2.6, F + 5, mid, 0.3, 5, 4, BLUE, -2, -Math.PI / 2); for (const s of [-1, 1]) { k.show('box', x0 - 3.2, F + 1.9, mid + s * 3, 2.2, 0.16, 5, A, -2, s * 0.3); k.show('box', -2, F - 0.3, mid + s * 8.4, 5, 0.3, 13, A, -2, s * 0.3); k.show('cyl', -0.6, F - 1.1, mid + s * 6.6, 0.85, 3, 0.85, BLUE, -2, 0, 0, Math.PI / 2); solid({ box: true, x: -0.6, z: mid + s * 6.6, hx: 1.5, hz: 0.8, h: F - 0.3, lo: 0.4 }); k.show('box', 0, F + 0.35, mid + s * 1.99, 32, 0.22, 0.03, BLUE, -2); }
      for (const [x, z] of [[11, mid], [-4, mid - 1.5], [-4, mid + 1.5]]) { k.show('cyl', x, 1, z, 0.12, 2, 0.12, k.IRON, -4); for (const q of [-0.3, 0.3]) k.show('cyl', x, 0.5, z + q, 0.5, 0.3, 0.5, k.RUBBER, 0, 0, Math.PI / 2); solid({ x, z, r: 0.5, h: 2 }); }
      for (let i = 0; i < 6; i++) for (const s of [-1, 1]) if (i !== 3 || s < 0) { const x = -9.4 + i * 3; k.box(x - 0.3, mid + s * 1.2 - 0.5, x + 0.3, mid + s * 1.2 + 0.5, F, F + 0.45, BLUE, -7); k.box(x - 0.42, mid + s * 1.2 - 0.5, x - 0.24, mid + s * 1.2 + 0.5, F + 0.45, F + 1.15, BLUE, -7); }
      const steps = (x, z, dir) => { k.stairs(x, z, dir, 2, 9, { c: [0.8, 0.82, 0.84], e: -4 }); }; steps(-12.5, 12.1 + 4.95, 2); steps(-12.5, 8.1 - 4.95, 0); steps(10.5, 8.1 - 4.95, 0);
      // Out on the tarmac
      k.lorry(24, 14, 1.3); k.container(-27, 9, false, BOXES[1], { open: true }); k.container(24.5, 5, true, BOXES[3], { half: 2 }); k.crates(18, 20, 2); k.crates(-22, 19, 2); k.crates(2, 21.5, 2); k.crates(-31, 1, 1); k.bags(6, 2.2, true, 5); k.barrel(29, 9, YELLOW); k.barrel(29.7, 9.5, YELLOW);
      for (let i = 0; i < 3; i++) { const x = -3.4 + i * 2.6; k.box(x - 1.1, 2 - 0.7, x + 1.1, 2 + 0.7, 0.35, 0.5, k.IRON, -4); k.box(x - 0.9, 1.5, x + 0.9, 2.5, 0.5, 1.1, hsl(i * 0.3, 0.4, 0.35), -7); } for (let i = -8; i <= 8; i++) k.floor(i * 4 - 1, 24, i * 4 + 1, 24.25, YELLOW, 0, 0.04); k.floor(-34, 9.98, 20, 10.12, YELLOW, 0, 0.038);
      k.skyscraper(-48, -38, 7, 6, 14, [0.6, 0.62, 0.66]); k.show('cyl', 46, 11, -34, 2, 22, 2, [0.7, 0.72, 0.75], -15); k.show('hex', 46, 23, -34, 4, 4, 4, [0.12, 0.16, 0.2], -2); k.show('hex', 46, 25.5, -34, 4.6, 0.6, 4.6, k.WHITE, -4);
    }
  },

  /* Two half-built roofs, fourteen metres up, with a works platform slung between them */
  scaffold: {
    pads: [], up: 14, spawns: [[-31, -17], [-31, -6], [-31, 6], [-31, 17], [-25, -18], [-25, 18], [31, 17], [31, 6], [31, -6], [31, -17], [25, 18], [25, -18]],
    build(k) {
      const U = this.up, { w, d } = this.size, CEMENT = [0.6, 0.6, 0.58], ORANGE = [0.9, 0.45, 0.1], L = U - 2.8;
      both((at, s) => {
        const X = (...q) => flip(s, ...q), dir = q => s > 0 ? q : (q + 2) % 4;
        k.box(...X(-w - 0.5, -d - 0.5, -12, d + 0.5), 0, U, CEMENT, -15); for (let y = 2; y < U - 1.2; y += 3.2) k.box(...X(-w - 0.6, -d - 0.6, -11.95, d + 0.6), y, y + 1.6, [0.12, 0.17, 0.24], -2, false);
        // Offices on the roof, with a door each side and a way up on top
        const g = s > 0 ? { n: [k.DOOR(3), k.WINDOW(7, 2)], s: [k.WINDOW(3, 2), k.DOOR(7)], w: [k.WINDOW(2.5, 1.6), k.WINDOW(6.5, 1.6)], e: [k.DOOR(2.2), k.WINDOW(6.4, 2.4)] } : { s: [k.WINDOW(3, 2), k.DOOR(7)], n: [k.DOOR(3), k.WINDOW(7, 2)], e: [k.WINDOW(2.5, 1.6), k.WINDOW(6.5, 1.6)], w: [k.WINDOW(2.6, 2.4), k.DOOR(6.8)] };
        k.room(...X(-28, -4.5, -18, 4.5), 2.8, [0.76, 0.74, 0.68], -10, g, { y: U, lip: 0.6, ground: [[0.36, 0.4, 0.46], -7] });
        { const [x, z] = at(-17, 6.6); k.stairs(x, z, dir(3), 1.8, 10, { y: U, c: [0.7, 0.5, 0.2], e: -4 }); const q = X(-24.6, 4.65, -22.5, 7.5); k.box(...q, U + 2.6, U + 2.8, [0.7, 0.5, 0.2], -4); }
        const desk = X(-26.4, -1.2, -24.6, 0.2); k.box(...desk, U, U + 0.8, k.WOOD, -11); k.box(...X(-21.6, 1, -20.2, 3), U, U + 0.8, k.WOOD, -11);
        // Air conditioning, cement, pipes
        for (const [x, z] of [[-15.4, -12], [-23, -13.5], [-24, 13.4]]) { const [a, b] = at(x, z); k.box(a - 1.3, b - 0.9, a + 1.3, b + 0.9, U, U + 1.5, [0.7, 0.72, 0.74], -4); k.show('cyl', a, U + 1.55, b, 0.6, 0.12, 0.6, k.IRON, -4); for (let i = -2; i < 3; i++) k.show('box', a + i * 0.4, U + 0.75, b + 0.92, 0.28, 1.1, 0.04, k.IRON, -4); }
        for (const [x, z] of [[-15, 11.5], [-29, -11], [-29.4, 10]]) { const [a, b] = at(x, z); for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) k.show('sphere', a + (i - 0.5) * 0.8, U + 0.15 + j * 0.25, b, 0.45, 0.17, 0.35, [0.72, 0.7, 0.64], -7); k.hard(a - 0.85, b - 0.4, a + 0.85, b + 0.4, U, U + 0.85); }
        // The parapet, with gaps over the platform, and steps down to it
        for (const [a, b, m, n] of [[-12.2, -d, -12, -13.4], [-12.2, -9.8, -12, -2], [-12.2, 2, -12, 9.8], [-12.2, 13.4, -12, d]]) k.box(...X(a, b, m, n), U, U + 0.9, CEMENT, -15); for (const [a, b, m, n] of [[-w, -d - 0.3, -12, -d], [-w, d, -12, d + 0.3], [-w - 0.3, -d, -w, d]]) k.box(...X(a, b, m, n), U, U + 0.9, CEMENT, -15);
        for (const z of [-11.6, 0, 11.6]) { const [x, Z] = at(-6.5, z); k.stairs(x, Z, dir(3), 3.4, 10, { y: L, c: [0.55, 0.4, 0.26], e: -11 }); }
      });
      // The platform between them, on scaffolding
      k.box(-12, -d - 0.4, 12, d + 0.4, L - 0.25, L, [0.52, 0.38, 0.24], -11); for (const z of [-d, -6, 6, d]) for (const x of [-9, -3, 3, 9]) k.show('cylFar', x, L / 2, z, 0.08, L, 0.08, [0.7, 0.72, 0.75], -4); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { k.show('cylFar', 0, 2 + i * 3, s * d, 0.05, 24, 0.05, [0.7, 0.72, 0.75], -4, 0, 0, Math.PI / 2); k.box(-12, s * (d + 0.2) - 0.1, 12, s * (d + 0.2) + 0.1, L, L + 1.1, ORANGE, -7); }
      k.container(0, -5.8, true, BOXES[3], { y: L, half: 2.4 }); k.container(0, 5.8, true, BOXES[1], { y: L, half: 2.4 }); for (const [x, z] of [[-1.6, -14.6], [1.6, 14.6], [3.2, 0], [-3.2, 0]]) k.box(x - 0.7, z - 0.7, x + 0.7, z + 0.7, L, L + 1.2, k.WOOD, -11);
      for (const q of [-30, 30]) { k.floor(-90, q - 5, 90, q + 5, [0.12, 0.12, 0.13]); k.floor(q * 1.3 - 5, -90, q * 1.3 + 5, 90, [0.12, 0.12, 0.13], -15, 0.035); for (let i = -12; i <= 12; i++) k.floor(i * 6 - 1.2, q - 0.1, i * 6 + 1.2, q + 0.1, [0.85, 0.85, 0.8], 0, 0.045); }       // streets, a long way down
      // The tower crane, and the rest of the skyline
      k.show('box', 0, 21, -26, 1.6, 42, 1.6, ORANGE, -4); k.show('box', 6, 41, -26, 46, 1.3, 1.3, ORANGE, -4); k.show('box', -14, 39.6, -26, 4, 2.6, 2.4, [0.5, 0.5, 0.5], -15); k.show('cylFar', 14, 34, -26, 0.05, 14, 0.05, k.IRON); k.show('box', 14, 27, -26, 5, 0.4, 0.4, ORANGE, -4);
      for (const [x, z, a, b, h] of [[-46, -36, 8, 7, 34], [-22, -46, 8, 7, 26], [22, -48, 9, 7, 40], [46, -34, 7, 8, 30], [52, 0, 7, 9, 22], [46, 34, 8, 7, 38], [20, 46, 9, 7, 24], [-20, 47, 8, 7, 36], [-46, 33, 7, 8, 28], [-53, 0, 7, 9, 44]]) k.skyscraper(x, z, a, b, h, hsl(0.58 + x % 7 * 0.01, 0.1, 0.3 + (z % 5) * 0.02));
    }
  },

  /* A dusty town square with a helicopter in it that didn't quite make it home */
  marketday: {
    pads: [{ x: -20, z: -12, a: 7, b: 6.4, turn: 1, storeys: 3, look: 0.15 }, { x: 19, z: 12, a: 7, b: 6.4, turn: 3, storeys: 3, look: 0.6 }, { x: 17, z: -15, a: 6.8, b: 6.4, turn: 0, storeys: 2, look: 0.9 }],
    spawns: [[-32, -22], [-32, -2], [-32, 10], [-32, 22], [-22, 24], [-28, -25], [32, 22], [32, 2], [32, -8], [32, -24], [25, -25], [28, 25], [-4, 25], [4, -25]],
    build(k, add, { house }) {
      const MUD = [0.74, 0.55, 0.38], PALE = [0.84, 0.7, 0.52], { w, d } = this.size; k.ring(w, d, 3.2, MUD, -10); for (const s of [-1, 1]) { for (const x of [-26, -9, 9, 26]) house(x, s * (d + 9), s > 0 ? 2 : 0); for (const z of [-14, 6, 20]) house(s * (w + 9), z, s > 0 ? 3 : 1); }
      // The helicopter, nose down
      const G = [0.3, 0.34, 0.26]; k.show('sphere', 0, 1.2, 0.4, 1.4, 1.3, 3, G, -4, 0.5, 0.12); k.show('sphere', 1.15, 1.25, 2.4, 0.95, 0.8, 1.1, k.DARK, -2, 0.5); add('cyl', between([-0.6, 1.7, -1.4], [-3.4, 2.6, -6.4], 0.32), ...G, -4); k.show('box', -3.5, 3.4, -6.5, 0.14, 1.8, 0.9, G, -4, 0.5, 0.3); k.show('box', 0.1, 2.75, 0.3, 11, 0.07, 0.36, k.IRON, -4, 0.9, 0, 0.08); k.show('box', 0.1, 2.72, 0.3, 0.36, 0.07, 9, k.IRON, -4, 0.9, 0.1); k.show('cyl', 0.1, 2.5, 0.3, 0.2, 0.6, 0.2, k.IRON, -4); solid({ x: 0, z: 0.4, r: 1.75, h: 2.4 }); solid({ x: 0.9, z: 2.1, r: 1.1, h: 2 }); solid({ x: -1.3, z: -2.6, r: 0.5, h: 2.3 }); for (let i = 0; i < 7; i++) k.show('rock', Math.sin(i * 1.9) * 2.6, 0.1, Math.cos(i * 1.9) * 2.8, 0.5, 0.3, 0.6, [0.2, 0.17, 0.14], -18, i);
      k.stall(-9, 5.5, true, [0.75, 0.2, 0.15]); k.stall(-4.2, 9.5, true, [0.15, 0.4, 0.6]); k.stall(3.4, 8, true, [0.85, 0.6, 0.15]); k.stall(8.6, -5.4, false, [0.25, 0.5, 0.3]); k.stall(-8.4, -4, false, [0.6, 0.25, 0.5]);
      // Two flat-roofed shops with steps up, and garden walls making alleys between
      k.room(-27, 8, -16, 17, 3.08, PALE, -10, { n: [k.DOOR(3), k.WINDOW(7.6)], s: [k.DOOR(8)], w: [k.WINDOW(4.5)], e: [k.DOOR(5)] }, { lip: 0.7, ground: [[0.6, 0.42, 0.3], -15], roof: MUD }); k.stairs(-14.9, 16.6, 2, 1.7, 12, { c: MUD, e: -10 }); k.box(-15.85, 8.2, -14.05, 10, 0, 3.36, MUD, -10);
      k.box(-25.4, 11, -23.6, 13.4, 0, 0.95, k.WOOD, -11); k.box(-19.6, 13.6, -18, 15.6, 0, 0.95, k.WOOD, -11);
      k.wall(-12.5, -25, -12.5, -17.6, 2.4, MUD, -10, [k.DOOR(4)]); k.wall(7.4, 16, 7.4, 27, 2.4, MUD, -10, [k.DOOR(5)]); k.wall(-31, 4.6, -24, 4.6, 1.5, MUD, -10); k.wall(24, -4.2, 31, -4.2, 1.5, MUD, -10); k.wall(-3, -18, 5, -18, 1.4, MUD, -10); k.wall(-13, 20.4, -4, 20.4, 1.4, MUD, -10);
      k.wreck(-3, -11, 1.2, [0.6, 0.56, 0.48]); k.wreck(12.4, 1.6, 0.2, [0.35, 0.42, 0.5]); k.lorry(27.4, 5.4, 0.05); k.crates(-30, -8.5, 2); k.crates(29, 16.6, 2); k.crates(3.4, 15.8, 2); k.crates(-6.4, 14.4, 1); k.crates(8, -11, 2); k.barrel(-13.6, -3.4, [0.2, 0.4, 0.5]); k.barrel(24.6, -8, [0.2, 0.4, 0.5]); k.barrel(11.4, 7.6); k.bags(-27.4, -20.6, true, 5); k.bags(26.6, 21.6, true, 5);
      for (const [x, z] of [[-14, 1.6], [10.4, -20.4], [-30.6, 15.4], [22.8, 1]]) k.tree(x, z, 'cactus', 1);
    }
  },

  /* A practice ground in the woods: tin huts, plywood targets, a lookout */
  riflerange: {
    pads: [], spawns: [[-28, -18], [-28, -5], [-28, 8], [-28, 20], [-18, -21], [-19, 21], [28, 18], [28, 5], [28, -8], [28, -20], [18, 21], [19, -21]],
    build(k) {
      const TIN = [0.5, 0.52, 0.48], PLY = [0.72, 0.55, 0.34], GREEN = [0.3, 0.38, 0.26], { w, d } = this.size; k.ring(w, d, 3, [0.42, 0.44, 0.4]);
      for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2, r = 42 + (i % 3) * 4; k.tree(Math.sin(a) * r, Math.cos(a) * r, i % 3 ? 'pines' : 'oaks', 1.3 + (i % 4) * 0.12); }
      // The range itself, down the middle: firing line one end, targets the other
      k.floor(-9, -15, 9, 15, [0.5, 0.42, 0.3], -15, 0.025); for (let i = 0; i < 5; i++) { const x = -7 + i * 3.5, z = 10.5 + (i % 2) * 2; k.box(x - 0.55, z - 0.06, x + 0.55, z + 0.06, 0.5, 1.9, PLY, -5); k.show('sphere', x, 2.1, z, 0.28, 0.32, 0.06, PLY, -5); k.show('cyl', x, 1.35, z - 0.07, 0.36, 0.04, 0.36, k.WHITE, 0, 0, Math.PI / 2); k.show('cyl', x, 1.35, z - 0.09, 0.2, 0.04, 0.2, [0.85, 0.15, 0.1], 0, 0, Math.PI / 2); for (const q of [-0.4, 0.4]) k.show('box', x + q, 0.25, z, 0.08, 0.5, 0.08, k.WOOD, -5); }
      k.box(-8, -10.4, 8, -9.8, 0, 1, k.WOOD, -11); k.box(-9.2, -15, 9.2, -9.4, 2.9, 3.05, TIN, -12); for (const x of [-9, -3, 3, 9]) for (const z of [-14.8, -9.6]) { k.show('box', x, 1.45, z, 0.16, 2.9, 0.16, k.WOOD, -5); solid({ x, z, r: 0.12, h: 2.9 }); }
      for (const [x, z, a] of [[-4.4, -3, 1], [4.4, 1.4, 1], [-2, 4.6, 0], [2.4, -5.4, 0]]) k.bags(x, z, !!a, 5); k.crates(0.6, -0.8, 2);
      // Lookout, in the middle of one side, with steps
      k.deck(-3, -22.6, 3, -17.6, 3.36, k.WOOD, -11, 'nw'); k.stairs(9.6, -20.1, 3, 1.8, 12, { c: k.WOOD, e: -11 }); k.box(-3.4, -23, 3.4, -17.2, 6, 6.15, TIN, -12); for (const x of [-2.9, 2.9]) for (const z of [-22.5, -17.7]) k.show('box', x, 4.7, z, 0.14, 2.6, 0.14, k.WOOD, -5);
      both((at, s) => {
        const X = (...q) => flip(s, ...q), side = q => s > 0 ? q : { n: q.s?.map(rev), s: q.n?.map(rev), e: q.w?.map(rev2), w: q.e?.map(rev2) }, rev = g => [9 - g[0], ...g.slice(1)], rev2 = g => [8 - g[0], ...g.slice(1)];
        k.room(...X(-23, -14, -14, -6), 2.8, s > 0 ? TIN : GREEN, -12, side({ n: [k.WINDOW(3), k.DOOR(7)], s: [k.DOOR(2.4), k.WINDOW(6.6)], w: [k.DOOR(4)], e: [k.WINDOW(2.4), k.WINDOW(5.8)] }), { ground: [PLY, -11] });
        k.room(...X(-24, 4, -15, 12), 2.8, s > 0 ? GREEN : TIN, -12, side({ n: [k.DOOR(4.5)], s: [k.WINDOW(2.4), k.DOOR(6.6)], w: [k.WINDOW(4, 2.4)], e: [k.DOOR(3)] }), { ground: [PLY, -11] });
        k.box(...X(-21.6, -11, -19.4, -9.6), 0, 0.9, k.WOOD, -11); k.box(...X(-22, 6, -20.6, 8), 0, 0.9, k.WOOD, -11); k.container(...at(-13.4, 17.6), true, BOXES[2], { open: true }); k.crates(...at(-11.6, 1.2), 2); k.crates(...at(-26, -1), 2); k.crates(...at(-12, -18), 2); k.bags(...at(-25.6, 14.8), true, 4); k.barrel(...at(-13, -4), [0.24, 0.34, 0.22]); k.barrel(...at(-12.4, 7.4), [0.24, 0.34, 0.22]); k.barrel(...at(-18.4, 1.4)); k.tree(...at(-26, 17.6), 'pines', 0.9);
      });
      k.lorry(4.6, 19.4, 1.5); k.wreck(-3.4, 19.4, 1.7, GREEN);
    }
  },

  /* A mansion in the sun, with a pool and more cars than sense */
  villa: {
    pads: [], spawns: [[-32, -22], [-32, -8], [-32, 8], [-32, 22], [-24, -23], [-24, 23], [32, 22], [32, 8], [32, -8], [32, -22], [24, 23], [24, -23]],
    build(k) {
      const RENDER = [0.93, 0.91, 0.86], SLATE = [0.25, 0.27, 0.3], TEAK = [0.5, 0.32, 0.18], WATER = [0.12, 0.6, 0.78], { w, d } = this.size; k.floor(-w - 1, -d - 1, w + 1, d + 1, [0.72, 0.68, 0.6]); k.ring(w, d, 3.2, RENDER, -10);
      // The pool, with a statue of a haddock on an island
      k.floor(-6.4, -4.4, 6.4, 4.4, WATER, -2, 0.05); for (const a of [[-6.8, -4.8, 6.8, -4.4], [-6.8, 4.4, 6.8, 4.8], [-6.8, -4.4, -6.4, 4.4], [6.4, -4.4, 6.8, 4.4]]) k.box(...a, 0, 0.28, k.WHITE, -15); k.tank(0, 0, 1.3, 0.8, k.WHITE, 0, false); k.show('sphere', 0, 2.5, 0, 0.5, 1.5, 0.85, [0.85, 0.65, 0.2], -4, 0.4, 0.25); k.show('wedge', 0.1, 1.2, -0.6, 0.2, 1, 1.2, [0.85, 0.65, 0.2], -4, 0.4, 2.6); solid({ x: 0, z: 0, r: 0.7, h: 3.6 });
      both((at, s) => {
        const X = (...q) => flip(s, ...q), sw = (W0, D, g) => s > 0 ? g : { n: g.s?.map(q => [W0 - q[0], ...q.slice(1)]).reverse(), s: g.n?.map(q => [W0 - q[0], ...q.slice(1)]).reverse(), e: g.w?.map(q => [D - q[0], ...q.slice(1)]).reverse(), w: g.e?.map(q => [D - q[0], ...q.slice(1)]).reverse() };
        // A wing each: a lounge with a balcony over it, and a garage
        k.room(...X(-28, -17, -13, -5), 3.08, RENDER, -10, sw(15, 12, { n: [k.WINDOW(3.4, 3), k.WIDE(10, 2.4)], s: [k.WIDE(4, 2.6), [10.4, 4, 0.7, 2.6]], w: [k.DOOR(6)], e: [k.WIDE(3, 2.4), [8.4, 3.4, 0.7, 2.6]] }), { lip: 0.75, roof: SLATE, ground: [TEAK, -11] });
        { const [x, z] = at(-19, -3.9); k.stairs(x, z, s > 0 ? 3 : 1, 1.8, 12, { c: k.WHITE, e: -15 }); k.box(...X(-27.6, -5.2, -25.6, -3), 0, 3.36, k.WHITE, -15); }
        k.box(...X(-20.6, -13.6, -20.3, -8.6), 0, 3, SLATE, -15); for (const [x, z, a] of [[-24.6, -9, true], [-17, -11, false], [-24.4, -14.4, true]]) k.sofa(...at(x, z), a, s > 0 ? [0.7, 0.3, 0.2] : [0.2, 0.35, 0.45]); k.box(...X(-25.4, -11.6, -23.8, -10.8), 0, 0.4, TEAK, -11);
        k.room(...X(-26, 7, -15, 16), 2.9, [0.82, 0.8, 0.75], -10, sw(11, 9, { n: [k.WIDE(5.5, 5)], s: [k.DOOR(3), k.WINDOW(8)], w: [k.WINDOW(4.5)], e: [k.DOOR(6)] }), { roof: SLATE, ground: [[0.4, 0.41, 0.43], -15] }); k.wreck(...at(-20.5, 12), s > 0 ? 0.05 : Math.PI, s > 0 ? [0.85, 0.12, 0.08] : [0.95, 0.75, 0.05]);
        k.wreck(...at(-29.4, 2.6), 0.4, [0.08, 0.08, 0.1]); k.hedge(...at(-10.4, 8.4), 2.6, 0.55); k.hedge(...at(-10, -8.8), 0.55, 2.4); k.hedge(...at(-29.6, -11), 0.55, 2); k.hedge(...at(-12, 20), 3, 0.55); k.box(...X(-10.6, 13, -9.4, 16), 0, 1.1, RENDER, -10); k.box(...X(-6, -13.6, -2, -12.6), 0, 1.1, RENDER, -10);
        for (const x of [-4.4, 0, 4.4]) { const [a, b] = at(x, 7.4); k.box(a - 0.4, b - 1, a + 0.4, b + 1, 0, 0.42, k.WHITE, -7); k.show('box', a, 0.7, b - 0.9 * s, 0.8, 0.7, 0.12, k.WHITE, -7, 0, 0.4 * s); } for (const [x, z] of [[-12, 1.8], [-8.4, 23.6], [-31, 15.6]]) k.tree(...at(x, z), 'palms', 1.1);
        { const [x, z] = at(-2, 19); k.show('cyl', x, 2, z, 0.08, 4, 0.08, k.IRON, -4); solid({ x, z, r: 0.12, h: 4, tall: true }); k.show('box', x, 3.7, z + s * 0.2, 1.7, 1.1, 0.08, k.WHITE); k.show('torus', x, 3.3, z + s * 0.6, 0.25, 0.2, 0.25, [0.95, 0.4, 0.1]); }
        k.crates(...at(-3.4, 15), 1);
      });
      for (const [x, z] of [[-46, 20], [46, -20], [44, 26], [-44, -26], [10, -42], [-12, 42], [26, 42], [-28, -42]]) k.tree(x, z, 'palms', 1.5);
    }
  },

  /* A listening post on a mountain top, with a control room in the middle and cable cars going nowhere */
  coldfront: {
    pads: [], spawns: [[-30, -19], [-30, -6], [-30, 6], [-30, 19], [-22, -21], [-22, 21], [30, 19], [30, 6], [30, -6], [30, -19], [22, 21], [22, -21]],
    build(k) {
      const PANEL = [0.6, 0.66, 0.7], RED = [0.62, 0.16, 0.12], SNOW = [0.92, 0.95, 1], CEMENT = [0.5, 0.53, 0.56], { w, d } = this.size, cap = (x0, z0, x1, z1, y) => k.show('soft', (x0 + x1) / 2, y + 0.05, (z0 + z1) / 2, x1 - x0, 0.16, z1 - z0, SNOW); k.ring(w, d, 2.8, CEMENT, -15);
      // The control room: raised, windows all round, two ways in and one over the roof
      k.box(-7, -5.5, 7, 5.5, 0, 0.56, CEMENT, -15); k.room(-7, -5.5, 7, 5.5, 2.9, PANEL, -12, { n: [[3.4, 4, 0.9, 2.2], k.DOOR(10)], s: [k.DOOR(4), [10.6, 4, 0.9, 2.2]], w: [[3, 3, 0.9, 2.2], k.DOOR(8)], e: [k.DOOR(3), [8, 3, 0.9, 2.2]] }, { y: 0.56, lip: 0.7, ground: [[0.32, 0.35, 0.4], -15] });
      for (const [x, z, q] of [[3, -5.65, 0], [-3, 5.65, 2], [-7.15, 2.5, 1], [7.15, -2.5, 3]]) { const o = [[0, -1.1], [-1.1, 0], [0, 1.1], [1.1, 0]][q]; k.stairs(x + o[0], z + o[1], q, 2, 2, { c: CEMENT }); }
      k.box(-4.6, -1.2, 4.6, 0, 0.56, 1.5, [0.3, 0.34, 0.38], -4); for (let i = 0; i < 8; i++) { k.show('box', -4 + i * 1.14, 1.8, -0.4, 0.8, 0.55, 0.1, k.DARK, -2); k.show('box', -4 + i * 1.14, 1.8, -0.46, 0.66, 0.42, 0.04, i % 3 ? [0.3, 0.9, 0.6] : [1, 0.6, 0.2], 0.8); } k.show('cyl', 0, 7, 0, 0.12, 6, 0.12, k.IRON, -4); k.show('sphere', 0, 10.4, 0, 1.6, 1.6, 0.4, k.WHITE, -4, 0.6, -0.5);
      both((at, s) => {
        const X = (...q) => flip(s, ...q), sw = (W0, D, g) => s > 0 ? g : { n: g.s?.map(q => [W0 - q[0], ...q.slice(1)]).reverse(), s: g.n?.map(q => [W0 - q[0], ...q.slice(1)]).reverse(), e: g.w?.map(q => [D - q[0], ...q.slice(1)]).reverse(), w: g.e?.map(q => [D - q[0], ...q.slice(1)]).reverse() };
        k.room(...X(-25, -16, -14, -8), 2.8, RED, -11, sw(11, 8, { n: [k.WINDOW(3.4), k.DOOR(8)], s: [k.DOOR(3.4), k.WINDOW(8)], w: [k.DOOR(4)], e: [k.DOOR(4)] }), { ground: [k.WOOD, -11] }); cap(...X(-25.2, -16.2, -13.8, -7.8), 3.05);
        k.room(...X(-24, 6, -14, 14), 2.8, PANEL, -12, sw(10, 8, { n: [k.DOOR(7)], s: [k.WINDOW(3), k.DOOR(7)], w: [k.WINDOW(4)], e: [k.DOOR(3)] }), { ground: [CEMENT, -15] }); cap(...X(-24.2, 5.8, -13.8, 14.2), 3.05); for (const x of [-22, -19]) k.box(...X(x - 0.5, 9.4, x + 0.5, 12.2), 0, 2, [0.24, 0.28, 0.32], -4);
        { const [x, z] = at(-12.8, 7.1); k.stairs(x, z, s > 0 ? 2 : 0, 1.7, 11, { c: k.IRON, e: -4, open: true }); k.deck(...X(-13.65, -1, -11.95, 1.05), 3.08, k.IRON, -4); const [a, b] = at(-9.6, 0); k.box(a - 2.7, b - 0.8, a + 2.7, b + 0.8, 3.3, 3.5, k.IRON, -4); }
        // A cable car, half out over the drop
        { const [x, z] = at(-9.5, 19); k.room(x - 2.2, z - 1.6, x + 2.2, z + 1.6, 2.4, [0.8, 0.62, 0.1], -4, { n: [k.WIDE(2.2, 2.2)], s: [[2.2, 3, 0.9, 1.9]], w: [k.WINDOW(1.6)], e: [k.WINDOW(1.6)] }, { roof: k.IRON, ground: [k.IRON, -4] }); k.show('cyl', x, 4, z, 0.1, 3, 0.1, k.IRON, -4); add2(x, z); function add2(X0, Z0) { k.show('cylFar', X0, 5.5, Z0 + s * 30, 0.05, 80, 0.05, k.IRON, 0, 0, Math.PI / 2); } }
        k.container(...at(-9.8, -13.6), false, BOXES[4], { open: true }); cap(...X(-11, -16.6, -8.6, -10.6), 2.6); k.crates(...at(-27.6, -3), 2); k.crates(...at(-20, 1.4), 2); k.crates(...at(-3.4, 12.6), 2); k.bags(...at(-10.4, 5), true, 4); k.bags(...at(-27.4, 9.4), true, 4); k.barrel(...at(-12, -18.6)); k.barrel(...at(-3, -10.4), [0.2, 0.35, 0.45]); k.barrel(...at(-2.3, -10.9), [0.2, 0.35, 0.45]); k.tree(...at(-28, 14.6), 'pines', 1); k.tree(...at(-15.6, 19.6), 'pines', 1);
      });
      for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; if (Math.abs(Math.sin(a)) > 0.25) k.rock(Math.sin(a) * 50, Math.cos(a) * 44, 6 + i % 3 * 1.5, 7 + i % 4 * 3, [0.6, 0.66, 0.76]); }
    }
  },

  /* A yacht. Long, narrow, and nowhere to hide. Below deck is at 0, the main deck at 3.08 and the top deck at 6.16 */
  party: {
    pads: [], up: 3.08, spawns: [[-28, -3], [-28, 3], [-30, 0], [-25, 5], [-25, -5], [-22, 0, 0], [28, 3], [28, -3], [30, 0], [25, -5], [25, 5], [22, 0, 0], [-12, 3.6, 0], [12, -3.6, 0]],
    build(k) {
      const HULL = [0.94, 0.95, 0.96], TEAK = [0.62, 0.43, 0.26], NAVY = [0.08, 0.14, 0.28], M = 3.08, T = 6.16, { w, d } = this.size, SEA = [0.05, 0.36, 0.48];
      for (const s of [-1, 1]) { k.box(-80, s > 0 ? d + 0.3 : -80, 80, s > 0 ? 80 : -d - 0.3, 0.3, 1.1, SEA, -2); k.box(s > 0 ? w + 0.3 : -80, -d - 0.3, s > 0 ? 80 : -w - 0.3, d + 0.3, 0.3, 1.1, SEA, -2); }
      k.wall(-w, -d, w, -d, M + 0.95, HULL, -2, [], { t: 0.4 }); k.wall(-w, d, w, d, M + 0.95, HULL, -2, [], { t: 0.4 }); for (const s of [-1, 1]) { k.wall(s * w, -d, s * w, d, M + 0.95, HULL, -2, [], { t: 0.4 }); k.show('box', 0, 2.2, s * (d + 0.22), w * 2, 0.4, 0.06, NAVY, -2); } k.show('wedge', w + 4, 2, 0, d * 2, 4, 9, HULL, -2, -Math.PI / 2);
      // The main deck, with two hatches down on stairs
      const hatch = [-19, 13]; k.box(-w, -d, w, -2, M - 0.2, M, TEAK, -11); k.box(-w, 2, w, d, M - 0.2, M, TEAK, -11); k.box(-w, -2, -19, 2, M - 0.2, M, TEAK, -11); k.box(-12.4, -2, 12.4, 2, M - 0.2, M, TEAK, -11); k.box(19, -2, w, 2, M - 0.2, M, TEAK, -11);
      k.stairs(-18.9, 0, 1, 2, 11, { c: TEAK, e: -11 }); k.stairs(18.9, 0, 3, 2, 11, { c: TEAK, e: -11 }); for (const s of [-1, 1]) for (const q of [-1, 1]) k.box(s > 0 ? 12.9 : -19, q * 1.9 - 0.08, s > 0 ? 19 : -12.9, q * 1.9 + 0.08, M, M + 0.8, HULL, -2);
      // Below: a long engine room and cabins off a corridor
      k.floor(-w, -d, w, d, [0.35, 0.37, 0.4], -15); for (const x of [-8, 0, 8]) { k.wall(x, -d + 0.2, x, d - 0.2, 2.88, [0.8, 0.82, 0.84], -4, [[d - 0.2 - 3.4, 1.8, 0, 2.3], [d - 0.2 + 3.4, 1.8, 0, 2.3]], { t: 0.2 }); } for (const s of [-1, 1]) { k.tank(s * 4, 0, 1.1, 2, [0.2, 0.42, 0.32]); k.box(s * 10 - 1, -1, s * 10 + 1, 1, 0, 1.1, [0.7, 0.5, 0.15], -4); k.box(s * 24 - 1, -d + 0.2, s * 24 + 1, -d + 2, 0, 0.6, NAVY, -7); k.box(s * 24 - 1, d - 2, s * 24 + 1, d - 0.2, 0, 0.6, NAVY, -7); } for (let i = -3; i <= 3; i++) k.lampAt(i * 7.6, 2.6, 0);
      // The saloon, with a deck on top of it
      const g = [k.WIDE(3, 2.2), [8, 3.4, 0.9, 2.1], [14, 3.4, 0.9, 2.1], k.WIDE(19, 2.2)]; k.room(-11, -4.4, 11, 4.4, 2.88, HULL, -2, { n: g, s: g, w: [k.WIDE(4.4, 2.6)], e: [k.WIDE(4.4, 2.6)] }, { y: M, roof: null, t: 0.2, ground: [[0.5, 0.12, 0.16], -7] }); k.box(-11.6, -5.2, 11.6, 5.2, T - 0.2, T, TEAK, -11);
      k.box(-3, -0.8, 3, 0.8, M, M + 1.1, [0.3, 0.2, 0.14], -11); k.show('box', 0, M + 1.13, 0, 6.2, 0.08, 1.8, [0.9, 0.9, 0.92], -2); for (let i = 0; i < 6; i++) k.show('cyl', -2.4 + i * 0.9, M + 1.35, 0.1, 0.06, 0.4, 0.06, hsl(i * 0.17, 0.7, 0.45), -2); for (const s of [-1, 1]) { k.box(s * 7 - 1, -3.6, s * 7 + 1, -2.7, M, M + 0.5, k.WHITE, -7); k.box(s * 7 - 1, 2.7, s * 7 + 1, 3.6, M, M + 0.5, k.WHITE, -7); }
      // Up to the top deck at both ends, on opposite sides
      k.stairs(-17.8, -5.4, 1, 1.7, 11, { y: M, c: HULL, e: -2 }); k.stairs(17.8, 5.4, 3, 1.7, 11, { y: M, c: HULL, e: -2 }); k.box(-11.8, -6.25, -9, -4.6, T - 0.2, T, TEAK, -11); k.box(9, 4.6, 11.8, 6.25, T - 0.2, T, TEAK, -11);
      for (const s of [-1, 1]) { k.box(-8.8, -5.2 , 11.6, -5.1, T, T + 0.9, HULL, -2, s > 0); k.box(-11.6, 5.1, 8.8, 5.2, T, T + 0.9, HULL, -2, s > 0); } k.box(-2.6, -2.2, 2.6, 2.2, T, T + 1.1, NAVY, -2); k.show('cyl', 0, T + 1.12, 0, 1.6, 0.1, 1.6, [0.2, 0.75, 0.85], 0.3); for (const s of [-1, 1]) k.box(s * 7 - 0.4, -1.4, s * 7 + 0.4, 1.4, T, T + 1, HULL, -2); k.show('cyl', 0, T + 3.4, 3.4, 0.08, 5, 0.08, k.IRON, -4); k.show('sphere', 0, T + 6, 3.4, 0.7, 0.3, 0.7, k.WHITE, -4);
      // Fore and aft: a hot tub, sun loungers, lifeboats, boxes of haddock
      k.tank(-24.4, 0, 1.6, 0.8, k.WHITE, M, false); k.show('cyl', -24.4, M + 0.86, 0, 1.4, 0.06, 1.4, [0.3, 0.8, 0.9], -2); k.box(22.6, -1.8, 26.2, 1.8, M, M + 0.4, k.WHITE, -15); k.show('box', 24.4, M + 0.42, 0, 2.6, 0.04, 0.5, NAVY); k.show('box', 23.4, M + 0.42, 0, 0.5, 0.04, 2.4, NAVY); k.show('box', 25.4, M + 0.42, 0, 0.5, 0.04, 2.4, NAVY);
      both(at => { for (const [x, z] of [[-21, 5.4], [-14.6, 5.6], [-28.6, -5.4]]) { const [a, b] = at(x, z); k.box(a - 0.7, b - 0.6, a + 0.7, b + 0.6, M, M + 1.15, TEAK, -11); } const [a, b] = at(-21.4, -5.6); k.box(a - 1.2, b - 0.55, a + 1.2, b + 0.55, M, M + 0.9, [0.95, 0.45, 0.1], -7); });
    }
  },

  /* A skate park by the sea */
  halfpipe: {
    pads: [], spawns: [[-29, -20], [-29, -7], [-29, 7], [-29, 20], [-20, -22], [-20, 22], [29, 20], [29, 7], [29, -7], [29, -20], [20, 22], [20, -22]],
    build(k) {
      const PINK = [0.9, 0.36, 0.5], TEAL = [0.12, 0.62, 0.62], SUN = [0.98, 0.7, 0.16], VIOLET = [0.44, 0.28, 0.66], PALE = [0.78, 0.76, 0.72], { w, d } = this.size, paints = [PINK, TEAL, SUN, VIOLET]; k.floor(-w - 1, -d - 1, w + 1, d + 1, [0.66, 0.65, 0.62]);
      for (const s of [-1, 1]) { for (let i = 0; i < 10; i++) { const x = -w + 3 + i * 6; k.box(x - 3, s * (d + 0.55) - 0.15, x + 3, s * (d + 0.55) + 0.15, 0, 2.9, paints[(i + (s > 0 ? 2 : 0)) % 4], -10); k.show('sphere', x + (i % 3 - 1), 1.5, s * (d + 0.4), 0.9, 0.7, 0.03, paints[(i + 1) % 4]); k.show('box', x - 1, 1.4, s * (d + 0.39), 2.2, 0.3, 0.03, paints[(i + 3) % 4], 0, 0, 0, 0.5); } k.box(s * (w + 0.55) - 0.15, -d, s * (w + 0.55) + 0.15, d, 0, 2.9, VIOLET, -10); }
      // The big half-pipe down the middle
      for (const s of [-1, 1]) k.curve(0, s * 3.4, s > 0 ? 0 : 2, 15, 2.5, PALE, 1.7); for (const s of [-1, 1]) { k.stairs(s * 1.6 - s * 0, s * 9.92, s > 0 ? 2 : 0, 2, 4, { c: PALE }); k.box(s * 1.6 - 1, Math.min(s * 7.6, s * 7.75), s * 1.6 + 1, Math.max(s * 7.6, s * 7.75), 0, 1.4, PALE, -15); }
      k.box(-1.6, -0.5, 1.6, 0.5, 0, 0.9, TEAL, -10); k.floor(-7.5, -3.4, 7.5, 3.4, [0.7, 0.69, 0.66], -15, 0.045);
      both((at, s) => {
        const X = (...q) => flip(s, ...q), dir = q => s > 0 ? q : (q + 2) % 4, sw = (W0, D, g) => s > 0 ? g : { n: g.s?.map(q => [W0 - q[0], ...q.slice(1)]).reverse(), s: g.n?.map(q => [W0 - q[0], ...q.slice(1)]).reverse(), e: g.w?.map(q => [D - q[0], ...q.slice(1)]).reverse(), w: g.e?.map(q => [D - q[0], ...q.slice(1)]).reverse() };
        // The skate shop, with steps up to its roof
        k.room(...X(-27, -16, -16, -7), 2.8, s > 0 ? TEAL : PINK, -10, sw(11, 9, { n: [k.WINDOW(3, 2.4), k.DOOR(8)], s: [k.WIDE(4, 2.4), k.WINDOW(8.4)], w: [k.DOOR(4.5)], e: [k.DOOR(3), k.WINDOW(6.4)] }), { lip: 0.7, ground: [k.WOOD, -11] }); { const [x, z] = at(-14.9, -7.1); k.stairs(x, z, dir(2), 1.7, 11, { c: PALE }); k.box(...X(-15.75, -15.2, -14.05, -13.15), 0, 3.08, PALE, -15); }
        k.box(...X(-23.6, -13, -20.4, -11.8), 0, 1, k.WOOD, -11); for (let i = 0; i < 4; i++) { const [x, z] = at(-26.6, -14.6 + i * 1.1); k.show('box', x, 1.5, z, 0.08, 1.4, 0.34, paints[i], -2); }
        k.curve(...at(-22.4, 9.2), dir(3), 6, 2.1, PALE, 1.3); k.curve(...at(-18, 15.4), dir(0), 7, 2.1, PALE, 1.2);
        // A funbox, rails, benches
        k.box(...X(-17.4, 1.4, -13.4, 5), 0, 0.7, PALE, -15); for (let i = 0; i < 2; i++) { k.box(...X(-18.3 - i * 0.9, 1.4, -17.4 - i * 0.9, 5), 0, 0.46 - i * 0.22, PALE, -15); k.box(...X(-13.4 + i * 0.9, 1.4, -12.5 + i * 0.9, 5), 0, 0.46 - i * 0.22, PALE, -15); } k.box(...X(-16.4, 2.2, -14.4, 4.2), 0.7, 1.7, SUN, -10);
        k.box(...X(-11, 9.6, -5, 9.8), 0.38, 0.5, [0.8, 0.82, 0.85], -4); k.box(...X(-12, -13, -8, -12.2), 0, 1.1, VIOLET, -10); k.box(...X(-7, -18.6, -3, -17.8), 0, 1.1, SUN, -10); k.box(...X(-24, 0.4, -22.6, 2.8), 0, 1.1, PINK, -10); k.crates(...at(-9.6, 15.4), 2); k.barrel(...at(-27, -1.4), TEAL); k.barrel(...at(-10.8, -19.6), PINK); for (const [x, z] of [[-11, -5.8], [-26, 19.8], [-13, 21.4]]) k.tree(...at(x, z), 'palms', 1.05);
      });
      for (const [x, z] of [[-42, 14], [42, -14], [40, 28], [-40, -28], [14, -40], [-14, 40], [30, 40], [-30, -40]]) k.tree(x, z, 'palms', 1.5);
    }
  }
});
