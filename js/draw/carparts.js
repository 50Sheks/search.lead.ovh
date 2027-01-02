/* The parts of a car that go by what sort it is: wheels, doors, what's inside, body kits, rally gear, pickup beds and muscle car trim.
   Each is given what carKit and panelKit in cars.js worked out. What only the one car has is in cartrim.js */
'use strict';

function carWheels({ car, L, D, far, M, id, axle, shell, flat, RED, plain, put, wide, GOLD, near }) {
  M.axles.forEach((z, back) => {
    const tyre = M.cls === 'rally' ? 0.24 : back && M.body === 'super' ? 0.34 : back && M.kit === 'muscle' ? 0.36 : back ? 0.29 : 0.25, fat = car.kit === 3 ? 0.05 : 0, size = !plain && M.wheel || 0.335, x = wide(z) + (M.wheel ? -0.03 : 0.012) + fat, lip = tyre / 2;
    for (const s of [-1, 1]) {
      if (fat && !far) {                                   // bolted-on arches
        const X = M.form ? M.form(z).x(0.9) : wide(z), c = M.black ? [0.022, 0.022, 0.026, MAT.gloss] : (car.x0 ?? 0) % 1 > 0.7 ? [0.05, 0.05, 0.06, MAT.gloss] : RED;
        L.fender.add(mul(shell, trs(s * (X - 0.05), M.cls === 'super' ? 0.478 : 0.5, z, s > 0 ? 0 : Math.PI)), ...c);
        if (near) for (let i = 0; i < 9; i++) { const a = lerp(0.12, Math.PI - 0.12, i / 8); D.cylFar.add(mul(shell, trs(s * (X + 0.012), 0.5 + Math.sin(a) * 0.451, z + Math.cos(a) * 0.451, 0, 0, flat, 0.011, 0.05, 0.011)), ...(M.black ? [0.06, 0.06, 0.07] : [0.6, 0.62, 0.66]), MAT.metal); }
      }
      if (plain) put('cyl', trs(s * (x - 0.107), 0.3 + M.low, z, 0, 0, flat, 0.385, 0.214, 0.385), 0.015, 0.015, 0.02);        // wheel arch
      const hub = mul(axle, mul(trs(s * (x + 0.025 - lip), size, z, back ? 0 : -(car.lock || 0), 0, flat + s * M.camber[back]), trs(0, 0, 0, -car.wheel))), grow = M.cls === 'rally' ? 0.86 : M.wheel ? size / 0.335 * 1.1 : 1, rim = grow === 1 ? hub : mul(hub, trs(0, 0, 0, 0, 0, 0, grow, 1, grow));        // rally cars wear small wheels in tall, knobbly tyres, and some have big ones in thin tyres
      if (plain) {
        D.cyl.add(mul(hub, trs(0, 0, 0, 0, 0, 0, size, tyre, size)), 0.06, 0.06, 0.07); D.cyl.add(mul(rim, trs(0, 0, 0, 0, 0, 0, 0.275, tyre + 0.006, 0.275)), ...GOLD); D.cyl.add(mul(rim, trs(0, 0, 0, 0, 0, 0, 0.25, tyre + 0.01, 0.25)), 0.09, 0.09, 0.11);
        if (far) continue;
        const n = M.spokes; for (let i = 0; i < n; i++) D.box.add(mul(rim, mul(trs(0, -s * (lip + 0.007), 0, i / n * TAU), trs(0.13, 0, 0, 0, 0, 0, 0.262, 0.02, n > 6 ? 0.038 : 0.055))), ...GOLD); continue;
      }
      const heavy = M.kit === 'muscle' || id === 'mustang', style = 'rim' + M.spokes + (heavy ? 'w' : ''), out = mul(rim, trs(0, -s * (lip - 0.004), 0, 0, s > 0 ? Math.PI : 0)), still = mul(axle, mul(trs(s * (x + 0.025 - lip), size, z, back ? 0 : -(car.lock || 0), 0, flat + s * M.camber[back]), trs(0, -s * (lip - 0.004), 0, 0, s > 0 ? Math.PI : 0)));        // still: turns with the steering but not with the wheel
      L[M.cls === 'rally' ? 'tyreTall' : M.wheel ? 'tyreThin' : 'tyre'].add(mul(hub, trs(0, 0, 0, 0, 0, 0, size, tyre, size)), 0.035, 0.035, 0.04);
      L[style].add(out, ...GOLD); D.cyl.add(mul(out, trs(0, -0.16, 0, 0, 0, 0, 0.24, 0.02, 0.24)), 0.012, 0.012, 0.014);
      // Drilled discs behind the spokes, with callipers that don't turn, wheel nuts, a cap and a valve
      D.cyl.add(mul(out, trs(0, -0.095, 0, 0, 0, 0, 0.172, 0.022, 0.172)), 0.4, 0.41, 0.44, MAT.metal); D.cyl.add(mul(out, trs(0, -0.085, 0, 0, 0, 0, 0.09, 0.03, 0.09)), 0.1, 0.1, 0.115);
      const grab = M.black ? [0.05, 0.05, 0.055] : id === 'mk4r32' ? [0.02, 0.12, 0.5] : M.body === 'super' ? [0.95, 0.68, 0.04] : [0.75, 0.04, 0.04]; D[near ? 'soft' : 'box'].add(mul(still, trs(0.02, -0.088, -0.155, 0, 0, 0, 0.19, 0.055, 0.075)), ...grab, MAT.gloss);
      const cap = -0.012 - ({ rim5: 0.04, rim5w: 0.024, rim6: 0.042, rim7: 0.03, rim8: 0.05, rim10: 0.046, rim10w: 0.022 })[style]; D.cyl.add(mul(out, trs(0, cap, 0, 0, 0, 0, 0.0245, 0.012, 0.0245)), ...(id === 'vette' ? [0.7, 0.05, 0.06] : [0.06, 0.06, 0.07]), MAT.gloss);
      if (!near) continue;
      for (let i = 0; i < 5; i++) D.hex.add(mul(out, mul(trs(0, cap + 0.002, 0, i / 5 * TAU + 0.3), trs(0.04, 0, 0, 0, 0, 0, 0.0075, 0.014, 0.0075))), 0.62, 0.64, 0.7, MAT.metal);
      for (let i = 0; i < 16; i++) D.cylFar.add(mul(out, mul(trs(0, -0.0835, 0, i / 16 * TAU), trs(0.115 + (i % 2) * 0.03, 0, 0, 0, 0, 0, 0.0065, 0.004, 0.0065))), 0.05, 0.05, 0.06);
      for (let i = -1; i < 2; i++) D.cylFar.add(mul(still, trs(0.02 + i * 0.055, -0.058, -0.158, 0, 0, 0, 0.013, 0.006, 0.013)), ...grab.map(v => v * 0.6), MAT.gloss);
      if (M.cls === 'rally') for (let i = 0; i < 24; i++) for (const q of [-1, 1]) D.box.add(mul(hub, mul(trs(0, q * tyre * 0.27, 0, (i + q * 0.25) / 24 * TAU), trs(0.336, 0, 0, 0, q * 0.3, 0, 0.018, tyre * 0.36, 0.05))), 0.035, 0.035, 0.04);        // knobbles
    }
  });
}
function carSides({ G, M, id, body, flat, RED, DARK, CHROME, lit, plain, put, AMBER, wide, near, c0, rf }) {
  for (const s of [-1, 1]) {
    if (plain) put('cyl', between([s * (c0[1] - 0.02), c0[3], c0[0] - 0.02], [s * rf[2], rf[3] - 0.015, rf[0]], 0.028), ...RED);       // windscreen pillar
    put('sphere', trs(s * (wide(0.5) + 0.045), M.base + 0.14, c0[0] - 0.36, 0, 0, 0, 0.1, 0.06, 0.06), ...RED);
    put('box', trs(s * (wide(0) - 0.045), 0.195, (M.axles[0] + M.axles[1]) / 2, 0, 0, 0, 0.09, 0.05, M.axles[0] - M.axles[1] - 0.9), 0.04, 0.04, 0.05);
    if (plain && id !== 'vette' && id !== 'c5') for (const z of [...M.doorway, ...(M.doors === 4 ? [M.post] : [])]) put('box', trs(s * (wide(z) - 0.0005), 0.57, z, 0, 0, 0, 0.008, 0.56, 0.01), 0.05, 0.05, 0.06);     // door gaps
    if (id !== 'vette' && id !== 'c5') for (const z of M.doors === 4 ? [M.post + 0.14, M.doorway[1] + 0.13] : [M.doorway[1] + 0.16]) put('box', trs(s * (wide(z) + 0.004), 0.78, z, 0, 0, 0, 0.03, 0.03, 0.17), ...(id === 'mustang' ? CHROME : RED));
    if (near) {                                          // mirror glass, wipers, side repeaters, window rubbers and a filler cap
      const m = [s * (wide(0.5) + 0.045), M.base + 0.14, c0[0] - 0.36]; put('soft', trs(m[0], m[1], m[2] - 0.052, 0, 0, 0, 0.16, 0.088, 0.02), 0.45, 0.55, 0.66, MAT.gloss); put('cylFar', between([s * (wide(0.5) - 0.07), M.base + 0.04, m[2] + 0.02], m, 0.018), ...DARK);
      const low = [c0[0] + 0.015, c0[3] + 0.015], hi = [rf[0], rf[3]], at = (t, x) => [x, lerp(low[1], hi[1], t) + 0.012, lerp(low[0], hi[0], t)]; put('cylFar', between(at(0.02, s * 0.12 - 0.1), at(0.42, s * 0.2 + 0.2), 0.008), ...DARK); put('box', trs(...at(0.24, s * 0.16 + 0.05), 0, -0.6, 0, 0.012, 0.02, 0.02), ...DARK);
      put('soft', trs(s * (wide(1.02) + 0.002), 0.6, 1.02, 0, 0, 0, 0.014, 0.028, 0.07), ...AMBER);
      put('cylFar', between([s * (c0[1] - 0.06), c0[3] + 0.012, c0[0]], [0, c0[3] + 0.022, c0[0] + 0.045], 0.011), ...DARK);
      if (s > 0) { const fz = M.axles[1] - 0.54, X = (z, y) => M.form(z).x(y), C = trs(X(fz, 0.76), 0.76, fz, Math.atan((X(fz + 0.04, 0.76) - X(fz - 0.04, 0.76)) / 0.08), 0, Math.atan((X(fz, 0.72) - X(fz, 0.8)) / 0.08) - flat); put('cyl', mul(C, trs(0, 0, 0, 0, 0, 0, 0.055, 0.014, 0.055)), ...RED); put('torus', mul(C, trs(0, 0.003, 0, 0, 0, 0, 0.056, 0.03, 0.056)), ...DARK); }
    }
    if (lit) G.sphere.add(mul(body, trs(s * 0.62, 0.71, M.len - 0.25, 0, 0, 0, 0.3, 0.22, 0.3)), 0.9, 0.95, 1, 0.45);
  }
}
function carInside({ car, M, id, CHROME, lit, put, c0 }) {                                 // what's behind the glass. The driver sits on the left
  const race = M.cls === 'rally' || (car.kit || 0) === 2, H = M.roofAt(-0.35)[2], back = M.body === 'super' || ['nsx', 'stratos', 'rwb'].includes(id) ? 0.12 : 0, pick = Math.abs(Math.sin((car.x0 ?? 0) * 3.1 + id.length)), LEAF = M.black ? [0.035, 0.035, 0.04] : race ? [[0.5, 0.03, 0.04], [0.04, 0.1, 0.42], [0.07, 0.07, 0.08]][Math.floor(pick * 3)] : [[0.42, 0.24, 0.12], [0.08, 0.08, 0.09], [0.45, 0.05, 0.05], [0.5, 0.46, 0.4]][Math.floor(pick * 4)], PLASTIC = [0.045, 0.045, 0.052];
  const top = Math.min(H - 0.24, 1.08), zs = -0.2 + back + M.set * 0.8, dash = c0[0] - 0.36;
  put('box', trs(0, M.base - 0.04, dash, 0, 0.1, 0, 1.2, 0.2, 0.42), ...PLASTIC); put('box', trs(0, 0.55, dash - 0.45, 0, 0, 0, 0.18, 0.26, 0.9), ...PLASTIC); put('cyl', trs(0, 0.74, dash - 0.42, 0, -0.15, 0, 0.012, 0.16, 0.012), ...CHROME); put('sphere', trs(0, 0.82, dash - 0.43, 0, 0, 0, 0.026), ...(race ? LEAF : PLASTIC));
  put('box', trs(0.33, M.base + 0.05, dash - 0.08, 0, 0.2, 0, 0.36, 0.1, 0.16), ...PLASTIC); put('box', trs(0.33, M.base + 0.05, dash - 0.17, 0, 0.2, 0, 0.28, 0.07, 0.01), lit ? 0.3 : 0.05, lit ? 0.7 : 0.06, lit ? 0.9 : 0.07, lit ? 0.7 : 0);        // dials, lit when it's running
  const W0 = mul(trs(0.33, M.base + 0.02, dash - 0.32, 0, -1.2, 0), trs(0, 0, 0, (car.lock || 0) * -5)); put('torus', mul(W0, trs(0, 0, 0, 0, 0, 0, 0.155, 0.09, 0.155)), ...PLASTIC); for (const a of [0, 2.1, 4.2]) put('box', mul(W0, mul(trs(0, 0, 0, a), trs(0.075, 0, 0, 0, 0, 0, 0.15, 0.015, 0.03))), 0.3, 0.31, 0.33, MAT.metal); put('cyl', mul(W0, trs(0, 0, 0, 0, 0, 0, 0.035, 0.03, 0.035)), ...PLASTIC);
  for (const s of [-1, 1]) {
    put('box', trs(s * 0.33, 0.5, zs + 0.12, 0, -0.1, 0, 0.44, 0.16, 0.5), ...LEAF); put('box', trs(s * 0.33, (0.52 + top) / 2, zs - 0.2, 0, -0.2, 0, 0.4, top - 0.44, 0.12), ...LEAF); put('box', trs(s * 0.33, top + 0.045, zs - 0.2 - (top - 0.5) * 0.13, 0, -0.2, 0, race ? 0.26 : 0.22, 0.17, 0.09), ...LEAF);
    for (const q of [-1, 1]) { put('box', trs(s * 0.33 + q * 0.2, 0.86 - back * 0.5, zs - 0.15, 0, -0.2, 0, 0.07, race ? 0.42 : 0.3, 0.17), ...LEAF); put('box', trs(s * 0.33 + q * 0.2, 0.56, zs + 0.12, 0, -0.1, 0, 0.07, 0.17, 0.42), ...LEAF); if (race) put('box', trs(s * 0.33 + q * 0.07, 0.84, zs - 0.125, 0, -0.2, 0, 0.05, 0.42, 0.015), 0.85, 0.06, 0.05); }
  }
  if (!race && !back && !M.bed) { put('box', trs(0, 0.56, -0.78 + M.set * 0.5, 0, 0, 0, 1.0, 0.18, 0.4), ...LEAF); put('box', trs(0, 0.78, -1.0 + M.set * 0.5, 0, -0.3, 0, 1.04, 0.44, 0.13), ...LEAF); for (const x of [-0.3, 0.3]) put('box', trs(x, Math.min(1.03, M.roofAt(-1.1 + M.set * 0.5)[2] - 0.13), -1.09 + M.set * 0.5, 0, -0.3, 0, 0.2, 0.11, 0.07), ...LEAF); }
  if (race) {                                          // roll cage
    const R1 = M.roofAt(-0.45), tube = (a, b) => put('cyl', between(a, b, 0.02), ...(M.black ? [0.06, 0.06, 0.07] : [0.75, 0.77, 0.8]), MAT.gloss), y = R1[2] - 0.075, w = R1[1] - 0.05, F = M.roofAt(M.roof[0]), fy = F[2] - 0.075, fz = M.roof[0] - 0.02;
    for (const s of [-1, 1]) { tube([s * 0.52, 0.4, -0.5], [s * w, y, -0.45]); tube([s * w, y, -0.45], [s * (F[1] - 0.05), fy, fz]); tube([s * (F[1] - 0.05), fy, fz], [s * (c0[1] - 0.09), c0[3] - 0.06, c0[0] - 0.12]); tube([s * w * 0.9, y - 0.02, -0.46], [s * 0.42, 0.5, -1.15]); }
    tube([-w, y, -0.45], [w, y, -0.45]); tube([-(F[1] - 0.05), fy, fz], [F[1] - 0.05, fy, fz]); tube([-0.5, 0.5, -0.5], [w, y, -0.45]); tube([0.5, 0.5, -0.5], [-w, y, -0.45]);
  }
  if (car.driver || car.by || lit && atWheel()) {                             // you, in a lid, with both hands on the wheel
    const hy = Math.min(top + 0.05, H - 0.17), hz = zs - 0.06, BLACK = [0.05, 0.055, 0.07];
    put('sphere', trs(0.33, hy, hz, 0, 0, 0, 0.125, 0.135, 0.145), ...(car.driver ? [0.12, 0.13, 0.08] : [0.9, 0.9, 0.92]), MAT.gloss); put('sphere', trs(0.33, hy + 0.012, hz + 0.045, 0, 0, 0, 0.108, 0.058, 0.112), 0.02, 0.025, 0.035, MAT.gloss); put('box', trs(0.33, hy + 0.118, hz, 0, 0, 0, 0.05, 0.03, 0.24), 0.75, 0.05, 0.05, MAT.gloss);
    put('sphere', trs(0.33, hy - 0.3, hz - 0.02, 0, 0, 0, 0.19, 0.23, 0.12), ...BLACK); for (const s of [-1, 1]) { const hand = mul(W0, trs(Math.cos(s > 0 ? 0.3 : 2.84) * 0.155, 0, Math.sin(s > 0 ? 0.3 : 2.84) * 0.155)), h = [hand[12], hand[13], hand[14]], elbow = [0.33 + s * 0.25, hy - 0.42, hz + 0.13]; put('cyl', between([0.33 + s * 0.17, hy - 0.2, hz], elbow, 0.05), ...BLACK); put('sphere', trs(...elbow, 0, 0, 0, 0.052), ...BLACK); put('cyl', between(elbow, h, 0.042), ...BLACK); put('sphere', trs(...h, 0, 0, 0, 0.045), 0.1, 0.1, 0.11); }
  }
}
function tallBlower({ id, topAt, blower }) {
  const z = id === 'mustang' ? 1.1 : 1.15; blower(z, topAt(z) + { charger: 0, mustang: 0.03, camaro: 0.06, cuda: 0.1, chevelle: 0.08, transam: 0.07 }[id], id === 'mustang' ? 0.85 : id === 'charger' ? 1 : 0.9);
}
function underglow({ G, M, body }) {
  for (const w of [1.15, 1.3, 1.45, 1.6, 1.75, 1.9]) G.sphere.add(mul(body, trs(0, 0.07, 0, 0, 0, 0, w, 0.11, M.len + w - 1)), ...M.neon, 0.24);        // underglow
}
// Lights, grilles and bumpers are part of the body up close (see faces.js). From a distance, a flat panel stands in for each
function carFace({ L, M, id, shell, DARK, plain, put, kept, FACE }) {
  if (!plain) for (const [k, c] of [['Lens', FACE.L], ['Lamp', FACE.l], ['Tail', FACE.T], ['Chrome', FACE.H], ['Amber', FACE.A]]) L[id + k]?.add(shell, ...c);
  else for (const [k, m] of kept('far', () => [[M.look.front, 1], [M.look.back, -1]].flatMap(([list, d]) => list.filter(q => 'GKLTHAl'.includes(q[0]) && !(q[2]?.up > 1)).flatMap(([k, pts, o = {}]) => {
    const X = pts.map(p => p[0]), Y = pts.map(p => p[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), y = (y0 + y1) / 2, a = M.face(x0, y, d), b = M.face(x1, y, d), x = (x0 + x1) / 2, lean = M.face(x, y1, d) - M.face(x, y0, d);
    return [-1, 1].map(s => [k, trs(s * x, y, (a + b) / 2 + d * (-0.012 + (o.up || 0) * 0.008 + (o.out || 0)), -s * Math.atan2(b - a, x1 - x0), Math.atan2(lean, y1 - y0), 0, hypot(x1 - x0, b - a) * (k === 'L' ? 0.8 : 0.95), hypot(y1 - y0, lean) * (k === 'L' ? 0.62 : 0.92), 0.04)]);
  })))) put('box', m, ...(k === 'L' && !M.black ? [0.34, 0.36, 0.4, MAT.gloss] : FACE[k] || DARK));
}
const DIGIT = [119, 36, 93, 109, 46, 107, 123, 37, 127, 111];       // seven bars each, as on a calculator
// What every rally car carries: works stripes, race numbers, spotlights, a roof vent, mudflaps, a guard under the nose and an aerial
function rallyKit({ G, M, id, shell, flat, RED, CHROME, lit, put, wide, near, c0, strip, roofStrip, nose, topAt, band }) {
  const V = M.livery, [f, b] = M.axles, z0 = b + 0.6, z1 = f - 0.6, INKY = [0.02, 0.02, 0.025], SPOT = [1, 0.93, 0.62, lit ? 1 : 0.5];
  for (const [y, h, ...c] of V.bands) band(y, h, z0, z1, c);
  for (const [x, w, ...c] of V.top || []) { strip(x, w, c0[0] + 0.06, nose - 0.12, c); roofStrip(x, w, M.roof[1] + 0.03, M.roof[0] - 0.03, c); }
  for (const s of [-1, 1]) {
    const x = s * (wide(-0.05) + 0.012); put('cyl', trs(x, 0.58, -0.05, 0, 0, flat, 0.2, 0.016, 0.2), 0.95, 0.95, 0.96); if (near) put('torus', trs(x, 0.58, -0.05, 0, 0, flat, 0.2, 0.05, 0.2), ...INKY);
    [...V.no].forEach((n, i) => { const u = (i - (V.no.length - 1) / 2) * 0.15, D7 = DIGIT[+n], seg = (du, dy, w, h) => put('box', trs(x + s * 0.01, 0.58 + dy, -0.05 - s * (u + du), 0, 0, 0, 0.008, h, w), ...INKY); [[0, 0.1, 0.13, 0.03], [-0.05, 0.05, 0.03, 0.12], [0.05, 0.05, 0.03, 0.12], [0, 0, 0.13, 0.03], [-0.05, -0.05, 0.03, 0.12], [0.05, -0.05, 0.03, 0.12], [0, -0.1, 0.13, 0.03]].forEach((q, j) => { if (D7 >> j & 1) seg(...q); }); });
    for (const z of M.axles) put('box', trs(s * (wide(z) - 0.13), 0.2, z - 0.47, 0, 0.12, 0, 0.3, 0.3, 0.015), 0.72, 0.03, 0.04);
  }
  const pz = nose - (id === 'stratos' ? 0.3 : 0.2), py = topAt(pz) + 0.09; put('box', trs(0, py - 0.03, pz - 0.05, 0, 0, 0, 1.06, 0.1, 0.1), ...INKY);
  for (const x of [-0.4, -0.135, 0.135, 0.4]) { put('cyl', trs(x, py + 0.02, pz, 0, flat, 0, 0.115, 0.13, 0.115), ...INKY); put('cyl', trs(x, py + 0.02, pz + 0.012, 0, flat, 0, 0.1, 0.13, 0.1), ...SPOT); if (lit) G.sphere.add(mul(shell, trs(x, py + 0.02, pz + 0.12, 0, 0, 0, 0.2)), 1, 0.93, 0.7, 0.5); }
  const rz = lerp(M.roof[0], M.roof[1], 0.3), ry = M.roofAt(rz)[2]; put('box', trs(0, ry + 0.05, rz, 0, 0.06, 0, 0.36, 0.08, 0.3), ...RED); put('box', trs(0, ry + 0.055, rz + 0.148, 0, 0, 0, 0.3, 0.05, 0.02), ...INKY);
  put('box', trs(0, 0.23, nose - 0.3, 0, -0.18, 0, 1.1, 0.02, 0.6), 0.45, 0.46, 0.5, MAT.metal); put('cylFar', trs(0.3, ry + 0.17, M.roof[1] + 0.12, 0, -0.35, 0, 0.007, 0.4, 0.007), ...INKY);
  if (near) for (const s of [-1, 1]) { put('torus', trs(s * 0.42, 0.33, nose - 0.02, 0, flat, 0, 0.045, 0.16, 0.045), 0.8, 0.03, 0.04); for (const z of [0.3, 0.75]) put('cylFar', trs(s * M.at(nose - z)[0] * 0.68, topAt(nose - z) + 0.03, nose - z, 0, 0, 0, 0.018, 0.02, 0.018), ...CHROME); }
}
// Everything a body kit adds. Kinds: tuners 1 drift, 2 time attack, 3 wide; supercars 1 carbon, 2 track, 3 wide
function bodykit({ car, M, id, flat, RED, DARK, CHROME, put, wide, c0, strip, roofStrip, nose, tail, topAt, skinZ, box, patch, kit, own, CARBON, gt }) {
  const race = kit === 2, body = kit === 3 || (kit === 1 && M.cls === 'tuner'), C = M.black ? [0.02, 0.02, 0.024, MAT.gloss] : RED, z0 = c0[0] + 0.08, hue = PAINTS[Math.floor((car.x0 ?? 0) * 13) % PAINTS.length].slice(1), zr = tail + 0.13;
  for (const s of [-1, 1]) {
    for (const m of patch(0, 0.78, 0.225, race ? 0.03 : 0.06, 1, s, race ? 0.09 : 0.05)) box(m, ...(body ? C : CARBON));        // chin
    put('box', trs(s * (wide(0) + (kit === 3 ? 0.06 : 0.03)), 0.2, 0, 0, 0, s * 0.15, kit === 3 ? 0.12 : 0.06, 0.07, 1.7), ...(body ? C : CARBON));        // skirts
    if (race) {                                        // dive planes, splitter stays and diffuser fins
      for (const [y, l] of [[0.36, 0.3], [0.47, 0.22]]) { const z = nose - 0.42; put('box', trs(s * (M.form(z).x(y) + 0.05), y, z, s * -0.3, -0.3, 0, 0.15, 0.014, l), ...CARBON); }
      put('cylFar', between([s * 0.45, 0.42, skinZ(0.45, 0.42, 1)], [s * 0.5, 0.2, nose + 0.1], 0.012), ...(M.black ? DARK : CHROME)); for (const x of [0.18, 0.4, 0.62]) put('box', trs(s * x, 0.24, tail - 0.02, 0, -0.25, 0, 0.018, 0.17, 0.4), ...CARBON);
    }
    if (kit === 3) { for (const m of patch(0.45, 0.72, 0.31, 0.12, -1, s, 0.035)) box(m, ...C); }        // spats
  }
  if (race) {
    put('box', trs(0, 0.2, nose - 0.08, 0, 0, 0, 1.56, 0.022, 0.38), ...CARBON); strip(0, 0.98, z0, nose - 0.32, CARBON);
    if (!own || id === 'rwb') { if (id !== 'rwb') gt(M.cls === 'super' ? 1.34 : M.hatch ? 1.42 : 1.4, 0.88, M.hatch ? tail + 0.06 : tail + 0.2, true); }
    if (M.cls === 'super' && id !== 'mcf1') { const z = lerp(M.roof[0], M.roof[1], 0.4), y = M.roofAt(z)[2]; put('box', trs(0, y + 0.05, z - 0.1, 0, 0.04, 0, 0.32, 0.1, 0.5), ...CARBON); put('box', trs(0, y + 0.055, z + 0.153, 0, 0, 0, 0.26, 0.065, 0.02), 0.01, 0.01, 0.012); }
    else for (let i = -3; i < 4; i++) { const z = M.roof[1] + 0.05; put('box', trs(i * 0.13, M.roofAt(z)[2] + 0.05, z, 0, -0.2, 0, 0.012, 0.06, 0.16), ...CARBON); }        // little fins along the back of the roof
  }
  if (body && !own) {                                  // a ducktail, following the boot from side to side
    if (M.hatch) { /* hatchbacks keep the spoiler they came with */ } else if (id === 'golf') put('box', trs(0, M.roofAt(M.roof[1])[2] + 0.02, M.roof[1] - 0.2, 0, 0.06, 0, 1.18, 0.04, 0.46), ...C);
    else for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const x = 0.09 + i * 0.18; put('box', trs(s * x, topAt(zr) + 0.035 - (i === 3 ? 0.012 : 0), zr + i * i * 0.008, s * -0.05 * i, 0.42, s * (i === 3 ? -0.12 : 0), 0.19, 0.035, 0.3), ...C); }
  }
  if (kit === 1 && M.cls === 'tuner') {                // drift: vented bonnet, a strip across the screen, tow straps and a bash bar
    const zv = Math.min(M.axles[0] + 0.1, nose - 0.75); if (id !== 'ae86') for (const s of [-1, 1]) for (let i = 0; i < 4; i++) put('box', trs(s * 0.28, topAt(zv - i * 0.09) + 0.014, zv - i * 0.09, s * 0.12, 0.3, 0, 0.26, 0.012, 0.045), ...DARK);
    const top = M.roof[0], q = M.roofAt(top), u = M.roofAt(top + 0.16); put('box', trs(0, (q[2] + u[2]) / 2 + 0.022, top + 0.085, 0, Math.atan2(q[2] - u[2], 0.16), 0, (q[1] + u[1]) * 0.93, 0.01, 0.19), ...(M.black ? [0.02, 0.02, 0.024] : hue));
    for (const [x, z] of [[0.42, skinZ(0.42, 0.3, 1) + 0.05], [-0.5, tail - 0.05]]) { put('box', trs(x, 0.28, z, 0, 0, 0, 0.05, 0.15, 0.03), ...(M.black ? [0.05, 0.05, 0.055] : [0.85, 0.05, 0.05])); }
    put('cyl', trs(0, 0.36, tail - 0.07, 0, 0, flat, 0.028, 1.1, 0.028), ...(M.black ? DARK : hue)); for (const s of [-1, 1]) put('cylFar', between([s * 0.4, 0.36, tail - 0.07], [s * 0.4, 0.36, tail + 0.04], 0.025), ...DARK);
  }
  if (kit === 1 && M.cls === 'super') {                // carbon: bonnet, roof, and a low lip on the tail
    strip(0, id === 'gtr' ? 0.9 : 0.72, z0, nose - 0.3, CARBON); roofStrip(0, M.roofAt(0)[1] * 1.5, M.roof[1] + 0.02, M.roof[0] - 0.02, CARBON); if (!own) put('box', trs(0, topAt(zr) + 0.03, zr, 0, 0.3, 0, 1.36, 0.02, 0.22), ...CARBON);
  }
  if (kit === 3 && M.cls === 'super' && !own) gt(1.2, 0.8, tail + 0.22, true);
}
function splitter({ M, id, put, tail, box, patch, CARBON }) {                                  // and a diffuser
  if (['chaser', 'rs6', 'mk4r32'].includes(id)) return;
  for (const s of [-1, 1]) for (const m of patch(0, 0.7, Math.max(0.235, M.shell[M.shell.length - 1][2] - 0.008), 0.022, 1, s, 0.05)) box(m, ...CARBON);
  put('box', trs(0, 0.27, tail + 0.14, 0, -0.2, 0, 1.0, 0.03, 0.4), ...CARBON); for (const s of [-1, 1]) for (const x of [0.18, 0.4]) put('box', trs(s * x, 0.3, tail + 0.1, 0, -0.2, 0, 0.018, 0.12, 0.32), ...CARBON);
}
function sideScoops({ id, DARK, put, wide, box, gill, CARBON }) {
  const SCOOP = { jesko: [-0.12, -0.84, 0.52, 0.05, 0.34], huracan: [-0.42, -0.84, 0.5, 0.08, 0.28], f40: [-0.48, -0.78, 0.66, 0.04, 0.13], mcf1: [-0.5, -0.86, 0.54, 0.05, 0.18], p1: [0.05, -0.84, 0.52, 0.04, 0.32], countach: [-0.1, -0.76, 0.6, 0.04, 0.2] }[id];
  for (const s of [-1, 1]) { put('box', trs(s * (wide(0) + 0.05), 0.2, 0, 0, 0, 0, 0.12, 0.02, 1.8), ...CARBON); if (SCOOP) for (const m of gill(...SCOOP, s)) box(m, ...DARK); }
}
function pickup({ M, id, flat, RED, DARK, CHROME, put, LAMP, TAIL, AMBER, wide, near, tips, plate, pipe, nose, tail, topAt, skinZ, box, patch, lay, CARBON }) {                                    // the slammed ones: a load bed with a tailgate, and a face each
  const LINER = [0.03, 0.03, 0.034], RUBY = TAIL, F = id === 'f150', bt = M.bed[2], bw = wide(-1.5), rail = topAt(-1.5), GLASS = [0.02, 0.028, 0.038, MAT.gloss];
  for (const s of [-1, 1]) {
    put('soft', trs(s * 0.67, (bt + 0.93) / 2, M.axles[1], 0, 0, 0, 0.3, 0.95 - bt, 0.9), ...LINER);                       // tubs over the back wheels, which come up through the floor this low
    put('box', trs(s * (bw - 0.075), rail + 0.004, -1.42, 0, 0, 0, 0.07, 0.016, 1.5), ...LINER);                         // caps along the rails
    put('soft', trs(s * 0.815, 0.85, tail + 0.05, 0, 0, 0, 0.15, F ? 0.25 : 0.28, 0.17), ...RUBY); put('box', trs(s * 0.812, 0.785, tail - 0.034, 0, 0, 0, 0.09, 0.05, 0.01), 0.9, 0.86, 0.83, 0.2);
    put('box', trs(s * 0.735, 0.76, tail - 0.004, 0, 0, 0, 0.01, 0.46, 0.012), ...DARK);                                   // tailgate shut lines
    put('box', trs(s * (wide(0) + 0.022), 0.225, 0.05, 0, 0, s * 0.14, 0.07, 0.1, 1.9), ...RED); for (const m of patch(0, 0.8, 0.4, 0.13, -1, s, 0.035)) box(m, ...RED);
    for (const m of patch(0, 0.76, 0.3, 0.06, 1, s, 0.03)) box(m, ...(F ? RED : CARBON));                               // chin, nearly on the road
    put('cylFar', between([s * 0.6, 1.6, -0.565], [s * 0.6, 1.08, -0.565], 0.012), ...DARK);
  }
  put('box', trs(0, 1.35, -0.553, 0, 0, 0, 1.14, 0.34, 0.014), ...GLASS); for (const x of [-0.2, 0.2]) put('box', trs(x, 1.35, -0.562, 0, 0, 0, 0.014, 0.34, 0.008), ...DARK); put('box', trs(0, F ? 1.605 : 1.625, -0.55, 0, 0, 0, 0.3, 0.03, 0.02), ...TAIL);
  put('box', trs(0, 0.555, tail - 0.006, 0, 0, 0, 1.46, 0.012, 0.012), ...DARK); put('box', trs(0, 0.95, tail - 0.01, 0, 0, 0, 0.22, 0.05, 0.02), ...DARK);
  if (F) {                                             // Lightning: honeycomb mouth with a body-colour surround, round fogs, the blue oval, side pipes ahead of the back wheels
    for (const s of [-1, 1]) {
      for (const m of patch(0, 0.43, 0.77, 0.25, 1, s, 0.006)) box(m, ...DARK); for (const y of [0.69, 0.77, 0.85]) for (const m of patch(0, 0.42, y, 0.012, 1, s, 0.014)) box(m, 0.2, 0.2, 0.22);
      for (const m of patch(0.5, 0.77, 0.78, 0.22, 1, s, 0.012)) box(m, 0.08, 0.09, 0.11, MAT.gloss); for (const [x, r] of [[0.57, 0.062], [0.69, 0.068]]) put('sphere', trs(s * x, 0.785, skinZ(x, 0.78, 1) + 0.028, 0, 0, 0, r, r, 0.024), ...LAMP); for (const m of patch(0.745, 0.785, 0.79, 0.18, 1, s, 0.022)) box(m, ...AMBER);
      for (const m of patch(0, 0.4, 0.42, 0.14, 1, s, 0.006)) box(m, ...DARK); put('cyl', trs(s * 0.58, 0.42, skinZ(0.58, 0.42, 1) + 0.006, 0, flat, 0, 0.085, 0.03, 0.085), ...DARK); put('cyl', trs(s * 0.58, 0.42, skinZ(0.58, 0.42, 1) + 0.022, 0, flat, 0, 0.068, 0.03, 0.068), ...LAMP);
      for (const m of lay(0.2, 1.75, 0.5, 1.7, 0.07, s, 0.004)) box(m, ...DARK);
    }
    put('sphere', trs(0, 0.77, nose + 0.02, 0, 0, 0, 0.12, 0.05, 0.02), 0.02, 0.07, 0.34, MAT.gloss); put('sphere', trs(0, 0.79, tail - 0.012, 0, 0, 0, 0.12, 0.05, 0.02), 0.02, 0.07, 0.34, MAT.gloss);
    for (const y of [0.24]) for (const z of [-0.62, -0.74]) { put('cyl', trs(-(wide(-0.7) + 0.02), y, z, 0, 0, flat, 0.042, 0.12, 0.042), ...CHROME); put('cyl', trs(-(wide(-0.7) + 0.024), y, z, 0, 0, flat, 0.032, 0.12, 0.032), 0.02, 0.02, 0.03); tips.push([-(wide(-0.7) + 0.09), y, z, 0.045, -0.9]); }
  } else {                                             // SRT-10: the big crosshair grille, a scoop, high lamps, and a pipe out each side at the back
    for (const s of [-1, 1]) {
      for (const m of patch(0, 0.45, 0.79, 0.38, 1, s, 0.006)) box(m, ...DARK); for (const y of [0.6, 0.975]) for (const m of patch(0, 0.47, y, 0.045, 1, s, 0.022)) box(m, ...RED); for (const m of patch(0.43, 0.48, 0.79, 0.4, 1, s, 0.022)) box(m, ...RED);
      for (const m of patch(0, 0.45, 0.79, 0.065, 1, s, 0.024)) box(m, ...RED); if (near) for (const y of [0.66, 0.7, 0.88, 0.92]) for (const m of patch(0.04, 0.43, y, 0.008, 1, s, 0.012)) box(m, 0.22, 0.22, 0.24);
      for (const m of patch(0.54, 0.79, 0.78, 0.2, 1, s, 0.016)) box(m, 0.08, 0.09, 0.11, MAT.gloss); for (const [x, r] of [[0.6, 0.066], [0.73, 0.054]]) put('sphere', trs(s * x, 0.785, skinZ(x, 0.77, 1) + 0.028, 0, 0, 0, r, r, 0.024), ...LAMP); for (const m of patch(0.57, 0.77, 0.7, 0.03, 1, s, 0.024)) box(m, ...AMBER);
      for (const m of patch(0, 0.5, 0.4, 0.17, 1, s, 0.006)) box(m, ...DARK); for (const m of patch(0.57, 0.78, 0.4, 0.14, 1, s, 0.006)) box(m, ...DARK); put('cyl', trs(s * 0.67, 0.4, skinZ(0.67, 0.4, 1) + 0.028, 0, flat, 0, 0.05, 0.03, 0.05), ...LAMP);
      pipe(s * 0.6, 0.31, tail - 0.03, 0.062);
    }
    for (const m of patch(0, 0.035, 0.79, 0.38, 1, 1, 0.024)) box(m, ...RED); for (const m of patch(0, 0.035, 0.79, 0.38, 1, -1, 0.024)) box(m, ...RED);
    { const y = topAt(1.42); put('soft', trs(0, y + 0.03, 1.4, 0, 0.02, 0, 0.62, 0.075, 0.72), ...RED); put('box', trs(0, y + 0.035, 1.762, 0, 0, 0, 0.52, 0.042, 0.012), ...DARK); }
    put('sphere', trs(0, 0.82, tail - 0.012, 0, 0, 0, 0.055, 0.065, 0.02), ...CHROME); put('box', trs(0.5, 0.68, tail - 0.012, 0, 0, 0, 0.3, 0.05, 0.012), 0.7, 0.03, 0.04, MAT.gloss);
  }
  plate(0.43, tail - 0.055);
}
function muscle({ M, id, flat, RED, DARK, CHROME, lit, put, LAMP, wide, tips, plate, pipe, strip, roofStrip, nose, tail, topAt, band, box, gill, INK, WHITE }) {
  const lampAt = (x, y, r) => { for (const s of [-1, 1]) put('cyl', trs(s * x, y, M.face(x, y, 1) + 0.005, 0, flat, 0, r, 0.04, r), ...LAMP); };
  for (const s of [-1, 1]) {                           // chromed side pipes
    if (id === 'cuda' || id === 'charger') put('cyl', trs(s * (wide(0) + 0.045), 0.25, -0.02, 0, flat, 0, 0.055, 1.75, 0.055), ...CHROME); if (id === 'cuda' || id === 'charger') { put('cyl', trs(s * (wide(0) + 0.045), 0.25, -0.9, 0, flat, 0, 0.042, 0.03, 0.042), 0.02, 0.02, 0.03); tips.push([s * (wide(0) + 0.045), 0.25, -0.91, 0.05, s * 0.35]); }
    pipe(s * 0.52, 0.33, tail - 0.04, 0.055);
  }
  plate(0.6, tail - 0.04);
  const Y = topAt(1.15);
  if (id === 'charger') {                              // hidden headlights, a blower through the bonnet, bumblebee stripe
    if (lit) { lampAt(0.69, 0.685, 0.08); lampAt(0.5, 0.685, 0.08); }
    for (const s of [-1, 1]) { put('box', trs(s * (wide(-1.98) + 0.003), 0.68, -2.1, 0, 0, 0, 0.012, 0.56, 0.2), ...INK); }
    strip(0, 1.6, -2.2, -2.13, INK);
  } else if (id === 'camaro') {                        // twin stripes nose to tail
    for (const x of [-0.24, 0.24]) { strip(x, 0.25, 0.9, nose - 0.06, WHITE); strip(x, 0.25, tail + 0.04, -1.6, WHITE); roofStrip(x, 0.25, M.roof[1] + 0.01, M.roof[0] - 0.01, WHITE); }
    put('box', trs(0, Y + 0.05, 1.3, 0, 0.05, 0, 0.62, 0.09, 0.9), ...RED); put('box', trs(0, Y + 0.05, 1.76, 0, 0, 0, 0.54, 0.05, 0.03), ...DARK);
    put('soft', trs(0, topAt(tail + 0.16) + 0.035, tail + 0.13, 0, 0.3, 0, 1.56, 0.07, 0.24), ...RED);
  } else if (id === 'cuda') {                          // shaker scoop, fender gills, a hockey stick down the flanks
    put('box', trs(0, Y + 0.08, 1.2, 0, 0.03, 0, 0.56, 0.16, 0.7), ...INK); for (const x of [-0.14, 0.14]) put('box', trs(x, Y + 0.09, 1.555, 0, 0, 0, 0.22, 0.09, 0.02), 0.75, 0.06, 0.05);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) put('box', trs(s * 0.937, 0.63, 0.84 - i * 0.075, 0, 0.25, 0, 0.012, 0.17, 0.035), ...DARK);
      for (const m of [...gill(-0.3, -1.84, 0.905, 0.03, 0.045, s), ...gill(-1.8, -2.24, 0.82, 0.2, 0.26, s)]) box(mul(m, trs(s * 0.002, 0, 0)), ...INK);       // the hockey stick, fattening towards the tail
    }
    put('box', trs(0, 1.09, tail + 0.18, 0, -0.12, 0, 1.6, 0.035, 0.26), ...INK); for (const s of [-1, 1]) put('box', trs(s * 0.5, 1.02, tail + 0.2, 0, 0, 0, 0.05, 0.13, 0.16), ...INK);
  } else if (id === 'transam') {                       // black and gold, with the big bird across the bonnet
    const GILT = [0.9, 0.62, 0.14, MAT.gloss]; for (const s of [-1, 1]) { put('box', trs(s * (wide(0.75) + 0.002), 0.62, 0.72, 0, 0.3, 0, 0.014, 0.16, 0.1), ...GILT); }
    for (const y of [0.69, 0.82]) band(y, 0.012, -0.76, 0.85, GILT); { const y = topAt(tail + 0.16) + 0.05; put('soft', trs(0, y, tail + 0.13, 0, 0.26, 0, 1.7, 0.1, 0.24), ...RED); put('box', trs(0, y + 0.02, tail + 0.005, 0, 0.26, 0, 1.5, 0.012, 0.01), ...GILT); }
    const by = z => topAt(z) + 0.022, feather = (x, z, yaw, l, w = 0.045) => put('box', trs(x, by(z), z, yaw, 0.08, 0, w, 0.012, l), ...GILT); feather(0, 1.82, 0, 0.36, 0.1); feather(0, 2.04, 0.4, 0.12, 0.07);
    for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) feather(s * (0.14 + i * 0.075), 1.9 - i * 0.035, s * (0.25 + i * 0.13), 0.3 - i * 0.015); for (let i = 0; i < 3; i++) feather(s * (0.05 + i * 0.05), 1.6 - i * 0.01, s * -0.3 * i, 0.16, 0.035); }
    for (const s of [-1, 1]) for (const x of [0.32]) { roofStrip(s * x, 0.02, M.roof[1] + 0.01, M.roof[0] - 0.01, GILT); }
  } else if (id === 'gnx') {                           // the Darth Vader car: all black, square as a brick, one very large turbo
    for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) put('box', trs(s * (wide(0.82) + 0.003), 0.7, 0.9 - i * 0.06, 0, 0.2, 0, 0.012, 0.13, 0.03), ...DARK); }
    put('box', trs(0, Y + 0.04, 1.4, 0, 0.03, 0, 0.62, 0.08, 1.1), ...RED); put('soft', trs(0, topAt(tail + 0.16) + 0.035, tail + 0.13, 0, 0.12, 0, 1.62, 0.08, 0.22), ...RED);
  } else {                                             // Chevelle: fat stripes, cowl hood, lamps in the bumper
    put('box', trs(0, Y + 0.07, 1.25, 0, -0.06, 0, 0.8, 0.12, 0.95), ...RED); for (const x of [-0.26, 0.26]) { strip(x, 0.3, 1.72, nose - 0.06, INK); put('box', trs(x, Y + 0.133, 1.25, 0, -0.06, 0, 0.27, 0.014, 0.96), ...INK); strip(x, 0.3, tail + 0.04, -1.74, INK); roofStrip(x, 0.27, M.roof[1] + 0.01, M.roof[0] - 0.01, INK); }
  }
}
