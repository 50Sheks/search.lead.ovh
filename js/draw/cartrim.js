/* What only the one car has: stripes, wings, pipes, badges and the like, by the car's name. Each is given what carKit and panelKit in
   cars.js worked out */
'use strict';

const OWN_TRIM = {
  vette({ DARK, plate, pipe, tail, box, gill }) {
    for (const s of [-1, 1]) { for (const x of [0.055, 0.17]) pipe(s * x, 0.36, -2.2, 0.05); for (const m of gill(0.84, 0.7, 0.55, 0.26, 0.17, s)) box(m, ...DARK); }
    plate(0.58, tail);
  },
  c5({ M, RED, DARK, LAMP, put, tail, box, lay, gill, topAt, dark7 }) {                  // murdered out, with its pop-up lamps stuck half open (sleepy eyes) and a pipe from each turbo straight out of the bonnet
    const x = 0.57, z = 1.74, y = topAt(z);
    for (const s of [-1, 1]) {
      for (const m of lay(x - 0.175, z, x + 0.175, z, 0.26, s, -0.0075)) box(m, ...DARK);
      put('soft', trs(s * x, y + 0.005, z, 0, 0.06, 0, 0.32, 0.1, 0.23), ...RED); put('box', trs(s * x, y + 0.01, z + 0.113, 0, 0.1, 0, 0.27, 0.062, 0.016), ...LAMP);
      put('soft', trs(s * x, y + 0.058, z + 0.012, 0, 0.1, 0, 0.335, 0.026, 0.27), ...RED);
      for (const m of gill(0.86, 0.62, 0.55, 0.24, 0.1, s)) box(m, ...DARK);
    }
    for (const [px, py, pz, r, out] of M.tips) {
      for (const m of lay(Math.abs(px) - 0.13, pz, Math.abs(px) + 0.13, pz, 0.3, Math.sign(px), -0.004)) box(m, ...DARK);
      const P = trs(px, py, pz, 0, 0, -out); put('cyl', mul(P, trs(0, -0.1, 0, 0, 0, 0, r, 0.2, r)), 0.55, 0.53, 0.56, MAT.metal); put('torus', mul(P, trs(0, 0, 0, 0, 0, 0, r * 0.95, r * 0.9, r * 0.95)), 0.5, 0.42, 0.58, MAT.metal); put('cyl', mul(P, trs(0, -0.004, 0, 0, 0, 0, r * 0.84, 0.02, r * 0.84)), 0.008, 0.008, 0.01);
    }
    dark7(0.575, tail);
  },
  mustang({ M, put, plate, pipe, wing, strip, nose, tail, box, gill, scoop, INK }) {                                          // Boss 302: hockey-stick stripes, matt bonnet, louvres
    for (const x of [-0.29, 0, 0.29]) strip(x, 0.3, 1.0, nose - 0.3, INK); scoop(0.46, 0.085, 0.5, 1.2, 0.05, INK);
    for (const s of [-1, 1]) { pipe(s * 0.5, 0.33, -2.25, 0.045); for (let i = 0; i < 5; i++) { const z = -1.0 - i * 0.18; put('box', trs(s * 0.3, M.roofAt(z)[2] + 0.045, z, 0, -0.16, 0, 0.6, 0.014, 0.12), 0.02, 0.02, 0.025); } for (const m of gill(1.05, -0.85, 0.8, 0.075, 0.055, s)) box(mul(m, trs(0.012, 0, 0)), ...INK); }
    wing(1.1, -2.05, 0.72, 0.2, 0.55); plate(0.6, tail - 0.02);
  },
  supra({ RED, DARK, put, plate, pipe, box, gill, own }) {
    if (own) { put('soft', trs(0, 1.29, -1.95, 0, -0.1, 0, 1.3, 0.04, 0.25), ...RED); for (const s of [-1, 1]) { put('cyl', between([s * 0.64, 1.285, -1.95], [s * 0.76, 1.15, -1.93], 0.045), ...RED); put('cyl', between([s * 0.76, 1.15, -1.93], [s * 0.73, 0.9, -1.88], 0.045), ...RED); } }        // the hoop wing
    for (const s of [-1, 1]) for (const m of gill(0.8, 0.64, 0.42, 0.13, 0.08, s)) box(m, ...DARK); pipe(0.52, 0.36, -2.2, 0.09); plate(0.56, -2.2);
  },
  rx7({ DARK, plate, pipe, wing, box, gill, popup }) { popup(0.55, 0.735, 1.66); for (const s of [-1, 1]) for (const m of gill(0.78, 0.68, 0.6, 0.22, 0.14, s)) box(m, ...DARK); wing(1.06, -1.86, 0.62, 0.2, 0.45); pipe(0.5, 0.35, -2.08, 0.08); plate(0.56, -2.1); },
  skyline({ DARK, plate, pipe, wing, box, patch, vents, badge }) { wing(1.26, -2, 0.76, 0.27, 0.6, 0.03); vents(0.16, 0.2, 1.5, 0.06, 3); pipe(0.55, 0.34, -2.28, 0.085); plate(0.57, -2.29); badge(0.8, -1, 0.03); for (const s of [-1, 1]) for (const m of patch(0, 0.76, 0.215, 0.03, 1, s, 0.05)) box(m, ...DARK); },
  golf({ flat, DARK, CHROME, put, plate, pipe }) {
    put('cyl', trs(0, 0.99, -1.945, 0, flat, 0, 0.055, 0.04, 0.055), ...CHROME); put('box', trs(0.44, 0.9, -2.0, 0, 0, 0, 0.17, 0.045, 0.02), ...CHROME); put('box', trs(0.49, 0.9, -2.007, 0, 0, 0, 0.05, 0.05, 0.02), 0.8, 0.05, 0.05);      // the red I
    for (const s of [-1, 1]) put('box', trs(s * 0.862, 0.5, 0, 0, 0, 0, 0.02, 0.05, 1.7), ...DARK); put('box', trs(0, 1.0, -1.93, 0, 0.55, 0, 1.24, 0.03, 0.08), ...DARK); put('cyl', trs(0, 1.58, -1.42, 0, -0.7, 0, 0.008, 0.35, 0.008), ...DARK); plate(0.68, -2.01); pipe(-0.45, 0.28, -1.95, 0.03); pipe(-0.52, 0.28, -1.95, 0.03);
  },
  mk4r32({ flat, RED, CHROME, put, wide, plate, pipe, tail, box, patch }) {
    for (const s of [-1, 1]) { for (const m of patch(0, 0.72, 0.265, 0.035, 1, s, 0.03)) box(m, ...RED); put('box', trs(s * (wide(0) + 0.022), 0.235, 0, 0, 0, s * 0.12, 0.06, 0.09, 1.75), ...RED); put('box', trs(s * (wide(0) + 0.002), 0.5, 0, 0, 0, 0, 0.02, 0.04, 1.6), ...RED); pipe(s * 0.5, 0.29, tail - 0.045, 0.052); }
    put('cyl', trs(0, 0.99, -1.945, 0, flat, 0, 0.052, 0.04, 0.052), ...CHROME); put('box', trs(0.45, 0.9, -2.0, 0, 0, 0, 0.17, 0.045, 0.02), ...CHROME); put('box', trs(0.38, 0.9, -2.007, 0, 0, 0, 0.045, 0.045, 0.02), 0.03, 0.1, 0.5); put('soft', trs(0, 1.385, -1.63, 0, 0.02, 0, 1.2, 0.035, 0.22), ...RED); plate(0.68, -2.025);
  },
  silvia({ plate, pipe, tail, bootWing }) { bootWing(0.16, 0.68, 0.24); pipe(0.5, 0.33, tail - 0.06, 0.08); plate(0.58, tail - 0.01); },
  ae86({ put, plate, pipe, tail, box, gill, own, popup, INK }) { for (const s of [-1, 1]) for (const m of gill(0.74, -0.76, 0.42, 0.32, 0.32, s)) box(mul(m, trs(0.01, 0, 0)), ...INK); popup(0.55, 0.765, 1.76); if (own) put('soft', trs(0, 0.975, tail + 0.07, 0, 0.35, 0, 1.26, 0.04, 0.17), ...INK); pipe(-0.5, 0.3, tail - 0.05, 0.075); plate(0.65, tail - 0.01); },
  impreza({ plate, pipe, tail, bootWing, scoop }) { scoop(0.6, 0.12, 0.44, 1.05, 0.06); bootWing(0.34, 0.72, 0.3); pipe(0.52, 0.32, tail - 0.06, 0.1); plate(0.6, tail - 0.01); },
  chaser({ M, RED, CHROME, put, wide, c0, plate, pipe, tail, box, patch }) {                                           // always white, with the factory aero and nothing else
    for (const s of [-1, 1]) { put('box', trs(s * (wide(0) + 0.018), 0.245, 0.02, 0, 0, s * 0.12, 0.05, 0.1, 1.9), ...RED); for (const m of patch(0.42, 0.74, 0.33, 0.09, -1, s, 0.03)) box(m, ...RED); for (const m of patch(0, 0.74, 0.25, 0.04, 1, s, 0.04)) box(m, ...RED); put('box', trs(s * (c0[1] - 0.005), M.roofAt(-0.3)[2] - 0.06, -0.3, 0, 0, 0, 0.008, 0.012, 0.9), ...CHROME); }
    put('box', trs(0, 0.935, tail - 0.012, 0, 0, 0, 0.5, 0.018, 0.02), ...CHROME); pipe(0.5, 0.33, tail - 0.07, 0.095); plate(0.6, tail - 0.01);
  },
  r32({ plate, pipe, wing, tail }) { wing(1.2, tail + 0.26, 0.76, 0.26, 0.56, 0.03); pipe(0.54, 0.34, tail - 0.07, 0.1); plate(0.56, tail - 0.01); },
  s2000({ DARK, put, plate, pipe, tail, lip }) { for (const s of [-1, 1]) { put('sphere', trs(s * 0.3, 1.04, -1.2, 0, 0, 0, 0.13, 0.09, 0.05), ...DARK); pipe(s * 0.48, 0.33, tail - 0.05, 0.075); } lip(0.045, 0.66, 0.16); plate(0.57, tail - 0.01); },
  e30({ M, RED, put, plate, pipe, tail, own, badge }) {
    for (const [i, c] of [[0.2, 0.5, 0.85], [0.04, 0.08, 0.35], [0.8, 0.04, 0.05]].entries()) put('box', trs(0.34 + i * 0.03, 0.76, M.face(0.34, 0.76, 1) + 0.016, 0, 0, 0, 0.025, 0.04, 0.012), ...c);
    if (own) { put('soft', trs(0, 1.24, tail + 0.16, 0, -0.1, 0, 1.5, 0.035, 0.32), ...RED); for (const s of [-1, 1]) put('soft', trs(s * 0.74, 1.12, tail + 0.18, 0, 0.12, 0, 0.035, 0.28, 0.34), ...RED); } badge(0.9, -1, 0.034, [0.12, 0.3, 0.6, MAT.gloss]); pipe(-0.5, 0.32, tail - 0.05, 0.075); plate(0.6, tail - 0.01);
  },
  stratos({ RED, DARK, put, plate, pipe, tail, box, gill, popup }) {
    popup(0.56, 0.745, 1.36); for (let i = 0; i < 6; i++) put('box', trs(0, 1.13 - i * 0.02, -0.68 - i * 0.14, 0, -0.2, 0, 0.9, 0.018, 0.1), ...DARK); put('soft', trs(0, 1.05, tail + 0.2, 0, 0.32, 0, 1.5, 0.035, 0.32), ...RED); put('soft', trs(0, 1.24, -0.42, 0, 0.15, 0, 1.12, 0.03, 0.16), ...RED);
    for (const s of [-1, 1]) { put('box', trs(s * 0.54, 1.18, -0.42, 0, 0, 0, 0.03, 0.12, 0.14), ...RED); for (const m of gill(-0.38, -0.58, 0.72, 0.06, 0.13, s)) box(m, ...DARK); pipe(s * 0.16, 0.45, tail - 0.06, 0.07); } plate(0.57, tail - 0.02);
  },
  quattro({ M, flat, RED, DARK, CHROME, put, plate, pipe, tail, box, patch, gill, CARBON, vents }) {
    for (let i = 0; i < 4; i++) put('torus', trs((i - 1.5) * 0.065, 0.69, M.face(0, 0.69, 1) + 0.018, 0, flat, 0, 0.042, 0.1, 0.042), ...CHROME); for (const s of [-1, 1]) for (const m of patch(0, 0.8, 0.235, 0.03, 1, s, 0.07)) box(m, ...CARBON); put('soft', trs(0, 1.34, tail + 0.12, 0, -0.18, 0, 1.72, 0.04, 0.42), ...RED); put('soft', trs(0, 1.1, tail + 0.1, 0, -0.25, 0, 1.72, 0.035, 0.34), ...RED);
    for (const s of [-1, 1]) { put('box', trs(s * 0.86, 1.14, tail + 0.14, 0, 0, 0, 0.035, 0.5, 0.56), ...RED); for (const m of gill(-0.3, -0.5, 0.74, 0.1, 0.15, s)) box(m, ...DARK); } vents(0.05, 0.36, 1.48, 0.07, 4); pipe(-0.5, 0.33, tail - 0.05, 0.1); plate(0.6, tail - 0.01);
  },
  evo({ RED, put, plate, pipe, wing, tail, kit, vents }) {
    vents(0.24, 0.26, 1.45, 0.06, 4); wing(1.42, tail + 0.26, 0.8, 0.3, 0.6, 0.03); if (!kit) { put('soft', trs(0, 1.24, tail + 0.3, 0, -0.1, 0, 1.2, 0.03, 0.2), ...RED); for (const s of [-1, 1]) put('box', trs(s * 0.6, 1.12, tail + 0.3, 0, 0, 0, 0.04, 0.34, 0.18), ...RED); } pipe(0.54, 0.33, tail - 0.06, 0.1); plate(0.6, tail - 0.01);
  },
  mk2({ DARK, put, plate, pipe, tail, box, patch }) { for (const s of [-1, 1]) for (const m of patch(0, 0.7, 0.36, 0.03, 1, s, 0.04)) box(m, ...DARK); put('soft', trs(0, 0.995, tail + 0.12, 0, 0.35, 0, 1.4, 0.035, 0.22), ...DARK); pipe(0.45, 0.34, tail - 0.05, 0.07); plate(0.6, tail - 0.01); },
  civic({ M, put, plate, pipe, tail, hatchWing }) { const RUBY = [0.8, 0.03, 0.05]; for (const [y, e] of [[0.665, 1], [0.87, -1]]) put('box', trs(0, y, M.face(0, y, e) + e * 0.012, 0, 0, 0, 0.085, 0.065, 0.02), ...RUBY); hatchWing(1.335, -1.6, 0.58, 0.34); pipe(0.5, 0.31, tail - 0.05, 0.085); plate(0.62, tail - 0.01); },        // the red badge
  glanza({ put, wide, plate, pipe, tail, CARBON, scoop, hatchWing }) { for (const s of [-1, 1]) for (const [z, l] of [[-0.35, 0.9], [0.25, 0.2], [0.45, 0.1]]) put('box', trs(s * (wide(z) + 0.003), 0.42, z, 0, 0, 0, 0.012, 0.1, l), ...CARBON); scoop(0.44, 0.09, 0.36, 1.2, 0.04); hatchWing(1.4, -1.5, 0.56, 0.3); pipe(0.45, 0.31, tail - 0.06, 0.11); plate(0.62, tail - 0.01); },
  t16({ M, RED, DARK, put, plate, pipe, tail, box, gill }) { const back = M.cabin[M.cabin.length - 1][0]; for (const s of [-1, 1]) { for (const m of gill(-0.46, -0.72, 0.74, 0.1, 0.24, s)) box(m, ...DARK); put('box', trs(s * 0.6, 1.36, -1.72, 0, 0, 0, 0.035, 0.26, 0.4), ...RED); } put('soft', trs(0, 1.47, -1.72, 0, -0.16, 0, 1.24, 0.04, 0.4), ...RED); put('soft', trs(0, 1.27, -1.7, 0, -0.2, 0, 1.2, 0.03, 0.26), ...RED); for (let i = 0; i < 5; i++) put('box', trs(0, 1.24 - i * 0.055, back + 0.34 - i * 0.06, 0, -0.6, 0, 1, 0.016, 0.08), ...DARK); pipe(0.4, 0.34, tail - 0.05, 0.09); plate(0.58, tail - 0.01); },
  delta({ RED, put, wide, plate, pipe, tail, vents }) { for (const s of [-1, 1]) { put('box', trs(s * (wide(0) + 0.003), 0.7, -0.05, 0, 0, 0, 0.012, 0.035, 1.6), 0.75, 0.04, 0.05); put('box', trs(s * (wide(0) + 0.003), 0.655, -0.05, 0, 0, 0, 0.012, 0.035, 1.6), 0.05, 0.12, 0.45); put('box', trs(s * 0.5, 1.47, -1.48, 0, 0, 0, 0.03, 0.12, 0.2), ...RED); } vents(0.16, 0.28, 1.5, 0.06, 5); put('soft', trs(0, 1.53, -1.5, 0, -0.2, 0, 1.2, 0.035, 0.28), ...RED); pipe(-0.5, 0.31, tail - 0.05, 0.08); plate(0.6, tail - 0.01); },        // the roof spoiler, jacked up
  cossie({ RED, put, plate, pipe, tail, vents }) { vents(0.2, 0.24, 1.45, 0.06, 4); for (const s of [-1, 1]) { put('box', trs(s * 0.42, 1.3, -1.9, 0, 0, 0, 0.04, 0.6, 0.26), ...RED); put('box', trs(s * 0.8, 1.56, -1.95, 0, 0, 0, 0.03, 0.2, 0.44), ...RED); } put('soft', trs(0, 1.6, -1.95, 0, -0.16, 0, 1.6, 0.045, 0.44), ...RED); put('soft', trs(0, 1.04, -2.02, 0, -0.3, 0, 1.5, 0.04, 0.26), ...RED); pipe(0.52, 0.32, tail - 0.05, 0.095); plate(0.6, tail - 0.01); },        // the whale tail, both decks
  rs3({ M, flat, put, tail, CARBON, bigPipe, dark7 }) {                                              // murdered out: gloss black on matt black, smoked lamps, not a scrap of chrome
    const GLOSS = [0.02, 0.02, 0.024, MAT.gloss]; for (let i = 0; i < 4; i++) put('torus', trs((i - 1.5) * 0.054, 0.66, M.face(0, 0.66, 1) + 0.014, 0, flat, 0, 0.034, 0.12, 0.034), 0.12, 0.12, 0.135, MAT.gloss); for (const s of [-1, 1]) bigPipe(s * 0.5, 0.33, 0.085);
    put('soft', trs(0, 1.385, -1.68, 0, -0.1, 0, 1.2, 0.05, 0.36), ...GLOSS); put('box', trs(0, 1.405, -1.86, 0, -0.35, 0, 1.12, 0.025, 0.1), ...CARBON); dark7(0.64, tail - 0.012);
  },
  rs6({ M, flat, put, wide, tail, box, patch, gill, CARBON, bigPipe, dark7 }) {                                              // the big estate, all in black: sills, rails and two drainpipes
    const GLOSS = [0.02, 0.02, 0.024, MAT.gloss], MATT = [0.026, 0.026, 0.03]; for (const s of [-1, 1]) {
      for (const m of patch(0, 0.8, 0.262, 0.035, 1, s, 0.055)) box(m, ...CARBON); put('box', trs(s * (wide(0) + 0.03), 0.215, 0.02, 0, 0, s * 0.15, 0.1, 0.07, 2.1), ...CARBON); for (const m of gill(0.93, 0.8, 0.6, 0.18, 0.1, s)) box(m, ...MATT); bigPipe(s * 0.58, 0.34, 0.09);        // ABT lip
      const [y0, y1, y2] = [-0.1, -0.85, -1.6].map(z => M.roofAt(z)[2] + 0.028), rx = M.roofAt(-0.8)[1] - 0.05; for (const [a, b, p, q] of [[-0.1, -0.85, y0, y1], [-0.85, -1.6, y1, y2]]) put('cyl', between([s * rx, p, a], [s * rx, q, b], 0.016), ...GLOSS);
    }
    for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.058; put('torus', trs(x, 0.66, M.face(0, 0.66, 1) + 0.016, 0, flat, 0, 0.038, 0.12, 0.038), 0.12, 0.12, 0.135, MAT.gloss); put('torus', trs(x, 0.93, M.face(0, 0.93, -1) - 0.008, 0, flat, 0, 0.032, 0.12, 0.032), 0.12, 0.12, 0.135, MAT.gloss); }
    put('soft', trs(0, 1.35, -1.95, 0, 0.02, 0, 1.24, 0.035, 0.28), ...GLOSS); put('box', trs(0, 1.353, -2.1, 0, -0.2, 0, 1.18, 0.02, 0.07), ...CARBON); dark7(0.68, tail - 0.012);
  },
  huracan({ plate, pipe, tail, lip, CARBON, louvres }) { plate(0.55, tail - 0.015); louvres(1.1, -0.85, 6, 0.028, 0.16, 0.7); for (const s of [-1, 1]) for (const x of [0.2, 0.36]) pipe(s * x, 0.62, tail - 0.02, 0.055); lip(0.03, 0.74, 0.14, CARBON); },
  f40({ RED, DARK, put, plate, pipe, tail, box, lay, popup, louvres }) { popup(0.55, 0.69, 1.55); louvres(1.14, -0.72, 7, 0.024, 0.13, 0.8); put('soft', trs(0, 1.17, tail + 0.2, 0, -0.08, 0, 1.88, 0.05, 0.4), ...RED); for (const s of [-1, 1]) put('soft', trs(s * 0.915, 1.03, tail + 0.24, 0, 0, 0, 0.05, 0.3, 0.46), ...RED); for (const x of [-0.16, 0, 0.16]) pipe(x, 0.4, tail - 0.05, x ? 0.065 : 0.05); for (const s of [-1, 1]) for (const m of lay(0.12, 1.55, 0.34, 1.5, 0.13, s, 0.003)) box(m, ...DARK); plate(0.55, tail - 0.01); },
  rwb({ M, flat, RED, CHROME, put, LAMP, wide, plate, pipe, tail, gt, louvres }) {
    for (const s of [-1, 1]) { put('sphere', trs(s * 0.67, 0.745, 1.6, 0, -0.4, 0, 0.155, 0.13, 0.24), ...RED); const E = trs(s * 0.67, 0.755, 1.775, 0, flat - 0.5, 0); put('cyl', mul(E, trs(0, 0, 0, 0, 0, 0, 0.118, 0.05, 0.118)), ...CHROME); put('cyl', mul(E, trs(0, 0.008, 0, 0, 0, 0, 0.106, 0.05, 0.106)), 0.06, 0.065, 0.08, MAT.gloss); put('sphere', mul(E, trs(0, 0.03, 0, 0, 0, 0, 0.085, 0.03, 0.085)), ...LAMP); for (const z of [1.25, -1.15]) for (let i = -2; i <= 2; i++) put('sphere', trs(s * (wide(z) + 0.035), 0.3 + M.low + Math.cos(i * 0.5) * 0.415, z + Math.sin(i * 0.5) * 0.415, 0, 0, 0, 0.018), ...CHROME); }       // rivets round the arches
    put('soft', trs(0, 1, tail + 0.36, 0, 0.28, 0, 1.3, 0.04, 0.5), ...RED); louvres(0.985, -1.32, 4, 0.03, 0.08, 0.7); for (const s of [-1, 1]) pipe(s * 0.24, 0.35, tail - 0.05, 0.085); gt(1.52, 0.9); plate(0.56, tail - 0.01);
  },
  gtr({ DARK, plate, pipe, tail, box, lay, gill, bootWing }) { for (const s of [-1, 1]) { for (const m of lay(0.3, 1.3, 0.46, 1.26, 0.07, s, 0.003)) box(m, ...DARK); for (const m of gill(0.88, 0.74, 0.55, 0.3, 0.2, s)) box(m, ...DARK); for (const x of [0.5, 0.67]) pipe(s * x, 0.35, tail - 0.05, 0.075); } bootWing(0.17, 0.76, 0.26); plate(0.62, tail - 0.01); },
  jesko({ M, put, plate, pipe, strip, roofStrip, nose, tail, CARBON, louvres }) {                                            // the Attack: a great swan-necked wing, fins everywhere, and one fat pipe
    pipe(0, 0.6, tail - 0.03, 0.12); louvres(1.12, -0.95, 6, 0.024, 0.15, 0.55); put('box', trs(0, 1.42, tail + 0.12, 0, -0.14, 0, 1.96, 0.035, 0.42), ...CARBON); put('box', trs(0, 1.47, tail - 0.08, 0, -0.45, 0, 1.96, 0.025, 0.12), ...CARBON);
    for (const s of [-1, 1]) { put('box', trs(s * 0.98, 1.36, tail + 0.12, 0, 0, 0, 0.025, 0.3, 0.52), ...CARBON); put('box', trs(s * 0.34, 1.2, tail + 0.36, 0, -0.35, 0, 0.03, 0.5, 0.14), ...CARBON); for (const y of [0.34, 0.45]) { const z = nose - 0.5; put('box', trs(s * (M.form(z).x(y) - 0.02), y, M.bend(0.8, y, z), s * -0.3, -0.25, 0, 0.16, 0.015, 0.24), ...CARBON); } put('box', trs(s * 0.3, 0.3, tail + 0.02, 0, -0.2, 0, 0.025, 0.24, 0.4), ...CARBON); }
    strip(0, 0.42, 1.12, 2.0, CARBON); roofStrip(0, 0.42, -0.58, 0.2, CARBON); put('box', trs(0, 1.07, -1.3, 0, 0, 0, 0.02, 0.14, 0.7), ...CARBON); plate(0.47, tail - 0.01);
  },
  countach({ RED, DARK, put, plate, pipe, tail, box, lay, own, popup, louvres }) {
    popup(0.56, 0.665, 1.45); for (const s of [-1, 1]) { put('soft', trs(s * 0.68, 0.995, -0.95, s * 0.12, 0.05, 0, 0.2, 0.17, 0.56), ...RED); put('box', trs(s * 0.68, 1.01, -0.665, s * 0.12, 0, 0, 0.15, 0.1, 0.03), ...DARK); if (own) { put('box', trs(s * 0.6, 1.1, tail + 0.3, 0, 0.3, 0, 0.04, 0.32, 0.2), ...RED); put('soft', trs(s * 0.46, 1.27, tail + 0.17, s * 0.14, -0.08, 0, 0.96, 0.04, 0.34), ...RED); } for (const x of [0.22, 0.36]) pipe(s * x, 0.4, tail - 0.05, 0.055); }
    louvres(1.08, -0.75, 6, 0.018, 0.14, 0.62); for (const s of [-1, 1]) for (const m of lay(0.06, 1.62, 0.3, 1.62, 0.16, s, 0.003)) box(m, ...DARK); plate(0.53, tail - 0.015);
  },
  mcf1({ RED, DARK, put, plate, pipe, tail, own, louvres }) { for (const s of [-1, 1]) for (const x of [0.07, 0.2]) pipe(s * x, 0.49, tail - 0.03, 0.055); put('soft', trs(0, 1.165, 0.02, 0, 0.03, 0, 0.24, 0.08, 0.5), ...RED); put('box', trs(0, 1.172, 0.27, 0, 0, 0, 0.19, 0.05, 0.02), ...DARK); louvres(1.12, -0.7, 6, 0.022, 0.15, 0.55); if (own) put('soft', trs(0, 1.0, tail + 0.16, 0, 0.2, 0, 1.2, 0.03, 0.26), ...RED); plate(0.62, tail - 0.015); },        // the snorkel, and a flap that lifts a little
  p1({ put, plate, pipe, strip, tail, CARBON, own, louvres }) { pipe(0, 0.68, tail - 0.02, 0.1); louvres(1.13, -0.85, 5, 0.026, 0.16, 0.5); strip(0, 0.5, 1.4, 1.85, CARBON); if (own) { put('soft', trs(0, 1.07, tail + 0.14, 0, 0.1, 0, 1.56, 0.03, 0.3), ...CARBON); for (const s of [-1, 1]) put('box', trs(s * 0.3, 0.98, tail + 0.24, 0, 0, 0, 0.03, 0.16, 0.1), ...CARBON); } plate(0.5, tail - 0.015); },
  nsx({ M, DARK, put, plate, pipe, tail, box, gill, own, topAt, RED, roofStrip, popup }) { popup(0.52, 0.715, 1.62); for (const s of [-1, 1]) { for (const m of gill(-0.5, -0.76, 0.62, 0.12, 0.3, s)) box(m, ...DARK); pipe(s * 0.12, 0.34, tail - 0.05, 0.07); } for (const x of [-0.36, 0, 0.36]) roofStrip(x, 0.37, M.roof[1] + 0.01, M.roof[0] - 0.01, [0.02, 0.02, 0.024, MAT.gloss]); if (own) { const z = tail + 0.14, y = topAt(z) + 0.12; put('soft', trs(0, y, z, 0, -0.04, 0, 1.52, 0.04, 0.2), ...RED); for (const s of [-1, 1]) put('soft', trs(s * 0.745, y - 0.06, z + 0.02, 0, 0.1, s * 0.2, 0.04, 0.15, 0.2), ...RED); } plate(0.57, tail); },        // the black canopy, and the spoiler that grows out of its wings
};
