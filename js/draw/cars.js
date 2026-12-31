/* Draws cars, wrecks and tyre marks */
'use strict';

function drawCars(L, G, simple, inView) {
  for (const w of wrecks) drawCar({ ...w, y: w.y - Math.max(0, w.t - 12) * 0.6 }, L, G, simple);
  for (const q of flares) { const k = q.t / 0.45; for (const m of [1, 0.65]) G.sphere.add(trs(q.x, q.y + k * 2, q.z, 0, 0, 0, (2.5 + 9 * Math.sqrt(k)) * m), 1, 0.55, 0.2, 1.3 * (1 - k)); }
  // In a crowd of cars, only the nearest eight keep all their detail as far as they usually would
  const seen = []; for (const o of cars) { const d = o === car && me.driving ? 0 : hypot(o.x - me.x, o.z - me.z); if (d < 260 && inView(o.x, o.y + 0.6, o.z, 5)) seen.push([o, d]); }
  const crowd = seen.length > 8 ? Math.max(16, seen.map(q => q[1]).sort((a, b) => a - b)[7]) : 36;
  const close = scoped() ? new Set(seen.slice().sort((a, b) => a[1] - b[1]).slice(0, 5).map(q => q[0])) : null;       // through a scope, the five nearest of those in view
  for (const [o, d] of seen) { const plain = close ? !close.has(o) : d > Math.min(36, crowd); parkedCar(o, L, G, plain ? simple : L, d > 120 && (!close || plain), d); }
  for (const t of tracks) if (inView(t.x, t.y, t.z, 0)) L.box.add(trs(t.x, t.y + 0.004, t.z, t.yaw, t.pitch, 0, 0.23, 0.012, t.l + 0.09), ...(t.hard ? [0.045, 0.045, 0.05] : W.B.track));
}
// Most cars are parked, and look the same as they did a frame ago. They're only worked out again once something about them has
// changed, or you've moved enough for their parts to need different shapes
const PARKED = ['x', 'y', 'z', 'yaw', 'pitch', 'roll', 'dive', 'lean', 'pop', 'flip', 'sag', 'lock', 'wheel', 'kit', 'brake', 'wreck', 'by', 'gunBy'];
function parkedCar(o, L, G, D, far, d) {
  const busy = o === mineNow() || !!o.gunBy || clock - (o.flameAt ?? -9) < 0.2, P = o.pose ||= Object.assign(new Pose(), { was: [] }), k = Batch.eye[3], body = R.moving[o.id + 'Paint'];
  let same = !busy && P.n && P.D === D && P.far === far && P.paint === o.paint && P.body === body && Math.abs(d - P.d) < 0.2 + d * 0.02 && Math.abs(k - P.k) < k * 0.02 && Math.abs(P.eyeY - Batch.eye[1]) < 0.5;
  for (let i = 0; same && i < PARKED.length; i++) { const a = o[PARKED[i]], b = P.was[i]; if (a !== b && !(Math.abs(a - b) < 1e-4)) same = false; }
  if (same) { P.still(); return; }
  if (busy) { P.n = 0; drawCar(o, L, G, D, far); return; }
  P.take(null, () => drawCar(o, L, G, D, far)); Object.assign(P, { D, far, body, d, k, paint: o.paint, eyeY: Batch.eye[1] }); PARKED.forEach((q, i) => { P.was[i] = o[q]; });
}
// L holds the bodywork; D the small parts, which are plainer from far away
function drawCar(car, L, G, D, far = false) {
  const M = MODELS[car.id], id = car.id, body = carFrame(car);
  const axle = mul(trs(car.x, car.y - car.sag, car.z, car.yaw, car.pitch - car.pop * 0.45, car.roll), mul(trs(0, 0.6, 0, 0, 0, car.flip), trs(0, -0.6, 0, 0, 0, 0, M.size || 1)));        // wheels stay on the road while the body moves about over them
  const shell = mul(body, trs(0, -M.low, 0));             // the body sits down over the wheels
  const flat = Math.PI / 2, RED = [...car.paint.slice(1), -2], DARK = [0.03, 0.03, 0.04], CHROME = [0.75, 0.78, 0.82, -2], lit = car === mineNow();
  const plain = far || D === R.simple || !R.moving[id + 'Paint'];
  const put = (mesh, m, r, g, b, e = 0) => D[mesh === 'box' && near ? 'soft' : mesh].add(mul(shell, m), r, g, b, e);        // close to, no hard corners
  const lod = plain ? 'Far' : ''; L[id + 'Paint' + lod].add(shell, ...RED); if (M.black && !car.wreck) L[id + 'Glass' + lod].add(shell, 0.008, 0.009, 0.012, plain ? -2 : -1.35); else if (plain) L[id + 'GlassFar'].add(shell, 0.035, 0.05, 0.075, -2); else if (!car.wreck) L[id + 'Glass'].add(shell, 0.03, 0.045, 0.06, -1);
  if (!plain) L[id + 'Trim'].add(shell, 0.016, 0.017, 0.02);
  const LAMP = [0.95, 0.97, 1, lit ? 1 : 0.45], TAIL = car.brake && lit ? [1, 0.2, 0.16, 1] : [0.62, 0.03, 0.04, lit ? 0.8 : 0.35], AMBER = [1, 0.5, 0.08, 0.3];
  const wide = z => M.at(z)[0];
  const GOLD = car.kit && !M.black ? [...KIT_RIMS[Math.floor(Math.abs(Math.sin((car.x0 ?? 0) * 7.7 + id.length + car.kit * 2.3) * 999)) % KIT_RIMS.length], -2] : M.rim ? [...M.rim, -2] : id === 'skyline' ? [0.62, 0.64, 0.68, -2] : [0.8, 0.83, 0.88, -2];
  const near = !far && D !== R.simple && hypot(car.x - me.x, car.z - me.z) < 28;
  M.axles.forEach((z, back) => {
    const tyre = M.cls === 'rally' ? 0.24 : back && M.body === 'super' ? 0.34 : back && M.kit === 'muscle' ? 0.36 : back ? 0.29 : 0.25, fat = car.kit === 3 ? 0.05 : 0, x = wide(z) + 0.012 + fat, lip = tyre / 2;
    for (const s of [-1, 1]) {
      if (fat && !far) {                                   // bolted-on arches
        const X = M.form ? M.form(z).x(0.9) : wide(z), c = M.black ? [0.022, 0.022, 0.026, -2] : (car.x0 ?? 0) % 1 > 0.7 ? [0.05, 0.05, 0.06, -2] : RED;
        L.fender.add(mul(shell, trs(s * (X - 0.05), 0.5, z, s > 0 ? 0 : Math.PI)), ...c);
        if (near) for (let i = 0; i < 9; i++) { const a = lerp(0.12, Math.PI - 0.12, i / 8); D.cylFar.add(mul(shell, trs(s * (X + 0.012), 0.5 + Math.sin(a) * 0.451, z + Math.cos(a) * 0.451, 0, 0, flat, 0.011, 0.05, 0.011)), ...(M.black ? [0.06, 0.06, 0.07] : [0.6, 0.62, 0.66]), -4); }
      }
      if (plain && M.wide) put('cyl', trs(s * (x - 0.085), 0.3 + M.low, z, 0, 0, flat, 0.44, 0.23, 0.44), ...RED);            // bolt-on arches
      if (plain) put('cyl', trs(s * (x - 0.107 + (M.wide ? 0.032 : 0)), 0.3 + M.low, z, 0, 0, flat, 0.385, 0.214, 0.385), 0.015, 0.015, 0.02);        // wheel arch
      const hub = mul(axle, mul(trs(s * (x + 0.025 - lip), 0.335, z, back ? 0 : -(car.lock || 0), 0, flat + s * M.camber[back]), trs(0, 0, 0, -car.wheel))), rim = M.cls === 'rally' ? mul(hub, trs(0, 0, 0, 0, 0, 0, 0.86, 1, 0.86)) : hub;        // rally cars wear small wheels in tall, knobbly tyres
      if (plain) {
        D.cyl.add(mul(hub, trs(0, 0, 0, 0, 0, 0, 0.335, tyre, 0.335)), 0.06, 0.06, 0.07); D.cyl.add(mul(rim, trs(0, 0, 0, 0, 0, 0, 0.275, tyre + 0.006, 0.275)), ...GOLD); D.cyl.add(mul(rim, trs(0, 0, 0, 0, 0, 0, 0.25, tyre + 0.01, 0.25)), 0.09, 0.09, 0.11);
        if (far) continue;
        const n = M.spokes; for (let i = 0; i < n; i++) D.box.add(mul(rim, mul(trs(0, -s * (lip + 0.007), 0, i / n * TAU), trs(0.13, 0, 0, 0, 0, 0, 0.262, 0.02, n > 6 ? 0.038 : 0.055))), ...GOLD); continue;
      }
      const heavy = M.kit === 'muscle' || id === 'mustang', style = 'rim' + M.spokes + (heavy ? 'w' : ''), out = mul(rim, trs(0, -s * (lip - 0.004), 0, 0, s > 0 ? Math.PI : 0)), still = mul(axle, mul(trs(s * (x + 0.025 - lip), 0.335, z, back ? 0 : -(car.lock || 0), 0, flat + s * M.camber[back]), trs(0, -s * (lip - 0.004), 0, 0, s > 0 ? Math.PI : 0)));        // still: turns with the steering but not with the wheel
      L[M.cls === 'rally' ? 'tyreTall' : 'tyre'].add(mul(hub, trs(0, 0, 0, 0, 0, 0, 0.335, tyre, 0.335)), 0.035, 0.035, 0.04);
      L[style].add(out, ...GOLD); D.cyl.add(mul(out, trs(0, -0.16, 0, 0, 0, 0, 0.24, 0.02, 0.24)), 0.012, 0.012, 0.014);
      // Drilled discs behind the spokes, with callipers that don't turn, wheel nuts, a cap and a valve
      D.cyl.add(mul(out, trs(0, -0.095, 0, 0, 0, 0, 0.172, 0.022, 0.172)), 0.4, 0.41, 0.44, -4); D.cyl.add(mul(out, trs(0, -0.085, 0, 0, 0, 0, 0.09, 0.03, 0.09)), 0.1, 0.1, 0.115);
      const grab = M.black ? [0.05, 0.05, 0.055] : id === 'mk4r32' ? [0.02, 0.12, 0.5] : M.body === 'super' ? [0.95, 0.68, 0.04] : [0.75, 0.04, 0.04]; D[near ? 'soft' : 'box'].add(mul(still, trs(0.02, -0.088, -0.155, 0, 0, 0, 0.19, 0.055, 0.075)), ...grab, -2);
      const cap = -0.012 - ({ rim5: 0.04, rim5w: 0.024, rim6: 0.042, rim7: 0.03, rim8: 0.05, rim10: 0.046, rim10w: 0.022 })[style]; D.cyl.add(mul(out, trs(0, cap, 0, 0, 0, 0, 0.0245, 0.012, 0.0245)), ...(id === 'vette' ? [0.7, 0.05, 0.06] : [0.06, 0.06, 0.07]), -2);
      if (!near) continue;
      for (let i = 0; i < 5; i++) D.hex.add(mul(out, mul(trs(0, cap + 0.002, 0, i / 5 * TAU + 0.3), trs(0.04, 0, 0, 0, 0, 0, 0.0075, 0.014, 0.0075))), 0.62, 0.64, 0.7, -4);
      for (let i = 0; i < 16; i++) D.cylFar.add(mul(out, mul(trs(0, -0.0835, 0, i / 16 * TAU), trs(0.115 + (i % 2) * 0.03, 0, 0, 0, 0, 0, 0.0065, 0.004, 0.0065))), 0.05, 0.05, 0.06);
      for (let i = -1; i < 2; i++) D.cylFar.add(mul(still, trs(0.02 + i * 0.055, -0.058, -0.158, 0, 0, 0, 0.013, 0.006, 0.013)), ...grab.map(v => v * 0.6), -2);
      if (M.cls === 'rally') for (let i = 0; i < 24; i++) for (const q of [-1, 1]) D.box.add(mul(hub, mul(trs(0, q * tyre * 0.27, 0, (i + q * 0.25) / 24 * TAU), trs(0.336, 0, 0, 0, q * 0.3, 0, 0.018, tyre * 0.36, 0.05))), 0.035, 0.035, 0.04);        // knobbles
    }
  });
  // Flames out of the exhausts, drawn last, once every pipe has said where it ends
  const tips = [], burn = () => {
    const fire = 1 - (clock - (car.flameAt ?? -9)) * 11, jet = lit && car.juice > 0.05, pipes = exhausts(M), glow = 0.7 * Math.min(1, 2 / pipes.length); if (car.wreck) return;
    const flame = (k, tongues, rise) => { for (const [x, y, z, r, out] of pipes) { const fat = clamp(r / 0.075, 0.6, 1.35); for (const [at, l, w, ...col] of tongues) D.sphere.add(mul(shell, trs(x + out * at * k, y + at * rise, z - at * k, -out, 0, 0, w * fat * k, w * fat * k, l * k)), ...col, 1); } };
    const shine = (k, w, h, l, back, ...c) => { for (const [x, y, z, , out] of pipes) G.sphere.add(mul(shell, trs(x + out * back * k, y + 0.02, z - back * k, 0, 0, 0, w * k, h * k, l * k)), ...c, glow); };
    // Solid tongues, as light alone wouldn't show against snow: white-hot at the pipe, then orange, breaking up into red
    if (fire > 0) { const k = fire * (car.flameBig || 1); flame(k, [[0.2, 0.26, 0.1, 1, 0.93, 0.6], [0.52, 0.42, 0.15, 1, 0.55, 0.06], [1, 0.36, 0.1, 0.95, 0.2, 0.03]], 0.05); shine(k, 0.55, 0.45, 0.95, 0.5, 1, 0.4, 0.1); }
    if (jet) { const k = car.juice * rand(0.85, 1.15); flame(k, [[0.24, 0.3, 0.12, 0.9, 0.97, 1], [0.7, 0.55, 0.13, 0.25, 0.62, 1], [1.35, 0.55, 0.07, 0.2, 0.25, 1]], 0.04); shine(k, 0.6, 0.5, 1.4, 0.7, 0.2, 0.5, 1); }        // nitrous burns blue, in one long steady jet
  };
  if (far) { burn(); return; }                           // a few pixels tall: paint, glass and wheels will do
  const c0 = M.cabin[0], rf = M.cabin[2];
  for (const s of [-1, 1]) {
    if (plain) put('cyl', between([s * (c0[1] - 0.02), c0[3], c0[0] - 0.02], [s * rf[2], rf[3] - 0.015, rf[0]], 0.028), ...RED);       // windscreen pillar
    put('sphere', trs(s * (wide(0.5) + 0.055), M.base + 0.15, c0[0] - 0.48, 0, 0, 0, 0.12, 0.065, 0.07), ...RED);
    put('box', trs(s * (wide(0) + 0.005), 0.19, 0, 0, 0, 0, 0.09, 0.06, 1.8), 0.04, 0.04, 0.05);
    if (plain && id !== 'vette') for (const z of M.doors === 4 ? [0.42, -0.22, -0.75] : [0.42, -0.7]) put('box', trs(s * (wide(z) - 0.0005), 0.57, z, 0, 0, 0, 0.008, 0.56, 0.01), 0.05, 0.05, 0.06);     // door gaps
    if (id !== 'vette') for (const z of M.doors === 4 ? [-0.08, -0.66] : [-0.5]) put('box', trs(s * (wide(z) + 0.004), 0.78, z, 0, 0, 0, 0.03, 0.03, 0.17), ...(id === 'mustang' ? CHROME : RED));
    if (near) {                                          // mirror glass, wipers, side repeaters, sill bolts, window rubbers and a filler cap
      const m = [s * (wide(0.5) + 0.055), M.base + 0.15, c0[0] - 0.48]; put('soft', trs(m[0], m[1], m[2] - 0.062, 0, 0, 0, 0.19, 0.095, 0.02), 0.45, 0.55, 0.66, -2); put('cylFar', between([s * (wide(0.5) - 0.07), M.base + 0.04, m[2] + 0.02], m, 0.018), ...DARK);
      const low = [c0[0] + 0.015, c0[3] + 0.015], hi = [rf[0], rf[3]], at = (t, x) => [x, lerp(low[1], hi[1], t) + 0.012, lerp(low[0], hi[0], t)]; put('cylFar', between(at(0.02, s * 0.12 - 0.1), at(0.42, s * 0.2 + 0.2), 0.008), ...DARK); put('box', trs(...at(0.24, s * 0.16 + 0.05), 0, -0.6, 0, 0.012, 0.02, 0.02), ...DARK);
      put('soft', trs(s * (wide(1.02) + 0.002), 0.6, 1.02, 0, 0, 0, 0.014, 0.028, 0.07), ...AMBER); for (let i = 0; i < 6; i++) put('sphereFar', trs(s * (wide(0) + 0.051), 0.2, -0.78 + i * 0.31, 0, 0, 0, 0.012), 0.5, 0.5, 0.54, -4);
      put('cylFar', between([s * (c0[1] - 0.06), c0[3] + 0.012, c0[0]], [0, c0[3] + 0.022, c0[0] + 0.045], 0.011), ...DARK);
      if (s > 0) { const fz = M.axles[1] - 0.54, X = (z, y) => M.form(z).x(y), C = trs(X(fz, 0.76), 0.76, fz, Math.atan((X(fz + 0.04, 0.76) - X(fz - 0.04, 0.76)) / 0.08), 0, Math.atan((X(fz, 0.72) - X(fz, 0.8)) / 0.08) - flat); put('cyl', mul(C, trs(0, 0, 0, 0, 0, 0, 0.055, 0.014, 0.055)), ...RED); put('torus', mul(C, trs(0, 0.003, 0, 0, 0, 0, 0.056, 0.03, 0.056)), ...DARK); }
    }
    if (lit) G.sphere.add(mul(body, trs(s * 0.62, 0.71, M.len - 0.25, 0, 0, 0, 0.3, 0.22, 0.3)), 0.9, 0.95, 1, 0.45);
  }
  if (!plain && !car.wreck) {                            // what's behind the glass. The driver sits on the left
    const race = M.cls === 'rally' || (car.kit || 0) === 2, H = M.roofAt(-0.35)[2], back = M.body === 'super' || ['nsx', 'stratos', 'rwb'].includes(id) ? 0.12 : 0, pick = Math.abs(Math.sin((car.x0 ?? 0) * 3.1 + id.length)), LEAF = M.black ? [0.035, 0.035, 0.04] : race ? [[0.5, 0.03, 0.04], [0.04, 0.1, 0.42], [0.07, 0.07, 0.08]][Math.floor(pick * 3)] : [[0.42, 0.24, 0.12], [0.08, 0.08, 0.09], [0.45, 0.05, 0.05], [0.5, 0.46, 0.4]][Math.floor(pick * 4)], PLASTIC = [0.045, 0.045, 0.052];
    const top = Math.min(H - 0.24, 1.08), zs = -0.2 + back, dash = c0[0] - 0.36;
    put('box', trs(0, M.base - 0.04, dash, 0, 0.1, 0, 1.2, 0.2, 0.42), ...PLASTIC); put('box', trs(0, 0.55, dash - 0.45, 0, 0, 0, 0.18, 0.26, 0.9), ...PLASTIC); put('cyl', trs(0, 0.74, dash - 0.42, 0, -0.15, 0, 0.012, 0.16, 0.012), ...CHROME); put('sphere', trs(0, 0.82, dash - 0.43, 0, 0, 0, 0.026), ...(race ? LEAF : PLASTIC));
    put('box', trs(0.33, M.base + 0.05, dash - 0.08, 0, 0.2, 0, 0.36, 0.1, 0.16), ...PLASTIC); put('box', trs(0.33, M.base + 0.05, dash - 0.17, 0, 0.2, 0, 0.28, 0.07, 0.01), lit ? 0.3 : 0.05, lit ? 0.7 : 0.06, lit ? 0.9 : 0.07, lit ? 0.7 : 0);        // dials, lit when it's running
    const W0 = mul(trs(0.33, M.base + 0.02, dash - 0.32, 0, -1.2, 0), trs(0, 0, 0, (car.lock || 0) * -5)); put('torus', mul(W0, trs(0, 0, 0, 0, 0, 0, 0.155, 0.09, 0.155)), ...PLASTIC); for (const a of [0, 2.1, 4.2]) put('box', mul(W0, mul(trs(0, 0, 0, a), trs(0.075, 0, 0, 0, 0, 0, 0.15, 0.015, 0.03))), 0.3, 0.31, 0.33, -4); put('cyl', mul(W0, trs(0, 0, 0, 0, 0, 0, 0.035, 0.03, 0.035)), ...PLASTIC);
    for (const s of [-1, 1]) {
      put('box', trs(s * 0.33, 0.5, zs + 0.12, 0, -0.1, 0, 0.44, 0.16, 0.5), ...LEAF); put('box', trs(s * 0.33, (0.52 + top) / 2, zs - 0.2, 0, -0.2, 0, 0.4, top - 0.44, 0.12), ...LEAF); put('box', trs(s * 0.33, top + 0.045, zs - 0.2 - (top - 0.5) * 0.13, 0, -0.2, 0, race ? 0.26 : 0.22, 0.17, 0.09), ...LEAF);
      for (const q of [-1, 1]) { put('box', trs(s * 0.33 + q * 0.2, 0.86 - back * 0.5, zs - 0.15, 0, -0.2, 0, 0.07, race ? 0.42 : 0.3, 0.17), ...LEAF); put('box', trs(s * 0.33 + q * 0.2, 0.56, zs + 0.12, 0, -0.1, 0, 0.07, 0.17, 0.42), ...LEAF); if (race) put('box', trs(s * 0.33 + q * 0.07, 0.84, zs - 0.125, 0, -0.2, 0, 0.05, 0.42, 0.015), 0.85, 0.06, 0.05); }
    }
    if (!race && !back && !M.bed) { put('box', trs(0, 0.56, -0.78, 0, 0, 0, 1.0, 0.18, 0.4), ...LEAF); put('box', trs(0, 0.78, -1.0, 0, -0.3, 0, 1.04, 0.44, 0.13), ...LEAF); for (const x of [-0.3, 0.3]) put('box', trs(x, 1.03, -1.09, 0, -0.3, 0, 0.2, 0.11, 0.07), ...LEAF); }
    if (race) {                                          // roll cage
      const R1 = M.roofAt(-0.45), tube = (a, b) => put('cyl', between(a, b, 0.02), ...(M.black ? [0.06, 0.06, 0.07] : [0.75, 0.77, 0.8]), -2), y = R1[2] - 0.075, w = R1[1] - 0.05, F = M.roofAt(M.roof[0]), fy = F[2] - 0.075, fz = M.roof[0] - 0.02;
      for (const s of [-1, 1]) { tube([s * 0.52, 0.4, -0.5], [s * w, y, -0.45]); tube([s * w, y, -0.45], [s * (F[1] - 0.05), fy, fz]); tube([s * (F[1] - 0.05), fy, fz], [s * (c0[1] - 0.09), c0[3] - 0.06, c0[0] - 0.12]); tube([s * w * 0.9, y - 0.02, -0.46], [s * 0.42, 0.5, -1.15]); }
      tube([-w, y, -0.45], [w, y, -0.45]); tube([-(F[1] - 0.05), fy, fz], [F[1] - 0.05, fy, fz]); tube([-0.5, 0.5, -0.5], [w, y, -0.45]); tube([0.5, 0.5, -0.5], [-w, y, -0.45]);
    }
    if (car.driver || car.by || lit && atWheel()) {                             // you, in a lid, with both hands on the wheel
      const hy = Math.min(top + 0.05, H - 0.17), hz = zs - 0.06, BLACK = [0.05, 0.055, 0.07];
      put('sphere', trs(0.33, hy, hz, 0, 0, 0, 0.125, 0.135, 0.145), ...(car.driver ? [0.12, 0.13, 0.08] : [0.9, 0.9, 0.92]), -2); put('sphere', trs(0.33, hy + 0.012, hz + 0.045, 0, 0, 0, 0.108, 0.058, 0.112), 0.02, 0.025, 0.035, -2); put('box', trs(0.33, hy + 0.118, hz, 0, 0, 0, 0.05, 0.03, 0.24), 0.75, 0.05, 0.05, -2);
      put('sphere', trs(0.33, hy - 0.3, hz - 0.02, 0, 0, 0, 0.19, 0.23, 0.12), ...BLACK); for (const s of [-1, 1]) { const hand = mul(W0, trs(Math.cos(s > 0 ? 0.3 : 2.84) * 0.155, 0, Math.sin(s > 0 ? 0.3 : 2.84) * 0.155)), h = [hand[12], hand[13], hand[14]], elbow = [0.33 + s * 0.25, hy - 0.42, hz + 0.13]; put('cyl', between([0.33 + s * 0.17, hy - 0.2, hz], elbow, 0.05), ...BLACK); put('sphere', trs(...elbow, 0, 0, 0, 0.052), ...BLACK); put('cyl', between(elbow, h, 0.042), ...BLACK); put('sphere', trs(...h, 0, 0, 0, 0.045), 0.1, 0.1, 0.11); }
    }
  }
  // Yellow plate with its own made-up number
  const plate = (y, z) => { put('box', trs(0, y, z, 0, 0, 0, 0.5, 0.12, 0.02), 0.95, 0.85, 0.3); if (near) for (let i = 0; i < 7; i++) { const n = (id.charCodeAt(i % id.length) * 7 + i * 5) % 4, x = -0.185 + i * 0.058 + (i > 3 ? 0.02 : 0); put('box', trs(x - 0.013, y, z - 0.011, 0, 0, 0, 0.008, 0.07, 0.004), ...DARK); if (n) put('box', trs(x + 0.013, y + (n === 2 ? 0.018 : 0), z - 0.011, 0, 0, 0, 0.008, n === 2 ? 0.035 : 0.07, 0.004), ...DARK); for (const q of [-1, 0, 1]) if ((n + q) % 3) put('box', trs(x, y + q * 0.031, z - 0.011, 0, 0, 0, 0.032, 0.008, 0.004), ...DARK); } }, lamps = (xs, y, z, r) => {       // round tail lights
    for (const s of [-1, 1]) for (const x of xs) { put('cyl', trs(s * x, y, z, 0, flat, 0, r * 1.22, 0.06, r * 1.22), 0.05, 0.05, 0.06); put('cyl', trs(s * x, y, z - 0.01, 0, flat, 0, r, 0.07, r), ...TAIL); }
  };
  const pipe = (x, y, z, r) => { tips.push([x, y, z - 0.09, r, 0]); put('cyl', trs(x, y, z, 0, flat, 0, r, 0.18, r), ...CHROME); put('cyl', trs(x, y, z - 0.005, 0, flat, 0, r * 0.76, 0.18, r * 0.76), 0.02, 0.02, 0.03); };
  const wing = (y, z, w, chord, legs, up = 0) => { if (car.kit) return; put('box', trs(0, y, z, 0, -0.1, 0, w * 2, 0.035, chord), ...RED); for (const s of [-1, 1]) { put('box', trs(s * legs, y - 0.12, z + 0.03, 0, 0.2, 0, 0.04, 0.26, chord * 0.6), ...RED); put('box', trs(s * w, y - up, z, 0, 0, 0, 0.03, 0.09 + up * 2, chord), ...RED); } };
  // A stripe laid along the top of the car, following its curves
  const strip = (x, w, from, to, c) => {
    const h = z => { if (plain) return M.at(z)[3] + 0.013; const q = M.form(z); return q.over(Math.min(1, Math.max(0, Math.abs(x) - w * 0.3) / q.w)) + 0.005; }, n = Math.max(1, Math.ceil(Math.abs(to - from) / (plain ? 0.5 : 0.09))), line = Array.from({ length: n + 1 }, (_, i) => { const z = lerp(from, to, i / n); return [z, h(z)]; });
    for (let i = 1; i < line.length; i++) { const [z0, y0] = line[i - 1], [z1, y1] = line[i], l = hypot(z1 - z0, y1 - y0); put('box', trs(x, (y0 + y1) / 2, (z0 + z1) / 2, 0, -Math.atan2(y1 - y0, z1 - z0), 0, w, 0.014, l + 0.012), ...c); }
  };
  // The same over the roof
  const roofStrip = (x, w, from, to, c) => {
    const n = plain ? 1 : 7, h = z => { const q = M.roofAt(z); return q[2] + 0.022 * (1 - (x / q[1]) ** 2) + 0.016; };
    for (let i = 0; i < n; i++) { const z0 = lerp(from, to, i / n), z1 = lerp(from, to, (i + 1) / n), y0 = h(z0), y1 = h(z1); put('box', trs(x, (y0 + y1) / 2, (z0 + z1) / 2, 0, -Math.atan2(y1 - y0, z1 - z0), -Math.atan(0.044 * x / 0.3), w, 0.01, hypot(z1 - z0, y1 - y0) + 0.01), ...c); }
  };
  const nose = M.shell[M.shell.length - 1][0], tail = M.shell[0][0], topAt = z => M.at(z)[3];
  // Where the front (end 1) or back (end -1) of the body is, so far across and so high up
  const skinZ = (x, y, end) => { for (let i = 0; i < 90; i++) { const z = end > 0 ? nose - i * 0.01 : tail + i * 0.01, q = M.form(z); if (q.w * 0.965 >= x && y >= q.lo - 0.05 && y <= q.over(Math.min(1, x / q.w)) + 0.02) return z; } return end > 0 ? nose - 0.9 : tail + 0.9; };
  const kept = (key, make) => (M.laid ||= {})[key] ||= make(), box = (m, r, g, b, e = 0) => D.box.add(mul(shell, m), r, g, b, e);
  // A panel laid on the front or back, bent round the corner with it: from x0 to x1 across, on side s
  const patch = (x0, x1, y, h, end, s, proud) => kept(`${x0},${x1},${y},${h},${end},${s},${proud}`, () => {
    const n = Math.max(1, Math.round((x1 - x0) / 0.07)), at = i => { const x = lerp(x0, x1, i / n); return [x, skinZ(x, y, end)]; }, out = [], lean = skinZ((x0 + x1) / 2, y + h / 2, end) - skinZ((x0 + x1) / 2, y - h / 2, end);
    for (let i = 0; i < n; i++) { const [a, p] = at(i), [b, q] = at(i + 1); out.push(trs(s * (a + b) / 2, y, (p + q) / 2 + end * (proud - 0.02), -s * Math.atan2(q - p, b - a), Math.atan2(lean, h), 0, hypot(b - a, q - p) + 0.012, h, 0.04)); }
    return out;
  });
  // And on top of the bonnet, from one spot to another, d deep
  const lay = (x0, z0, x1, z1, d, s, lift) => kept(`l${x0},${z0},${x1},${z1},${d},${s},${lift}`, () => Array.from({ length: 5 }, (_, i) => {
    const on = (x, z) => { const q = M.form(z); return q.over(Math.min(1, x / q.w)); }, ax = lerp(x0, x1, i / 5), az = lerp(z0, z1, i / 5), bx = lerp(x0, x1, (i + 1) / 5), bz = lerp(z0, z1, (i + 1) / 5), x = (ax + bx) / 2, z = (az + bz) / 2;
    return trs(s * x, on(x, z) + lift, z, s * Math.atan2(az - bz, bx - ax), Math.atan2(on(x, z - 0.05) - on(x, z + 0.05), 0.1), -s * Math.atan2(on(ax, z) - on(bx, z), bx - ax), hypot(bx - ax, bz - az) + 0.012, 0.02, d);
  }));
  // The same down the side, h0 deep at the front growing to h1 at the back: the mouth of an air intake
  const gill = (z0, z1, y, h0, h1, s) => kept(`g${z0},${z1},${y},${h0},${s},${plain}`, () => Array.from({ length: plain ? 5 : 18 }, (_, i, n = plain ? 5 : 18) => { const a = lerp(z0, z1, i / n), b = lerp(z0, z1, (i + 1) / n), p = M.form(a).x(y), q = M.form(b).x(y); return trs(s * ((p + q) / 2 - 0.008), y, (a + b) / 2, s * Math.atan2(p - q, a - b), 0, 0, 0.03, lerp(h0, h1, (i + 0.5) / n), Math.abs(a - b) + 0.012); }));
  const kit = car.kit || 0, own = !kit || ['f40', 'jesko', 'rwb'].includes(id);        // a kit takes the car's usual wing off, unless it wouldn't be the same car without it
  // Big wing on uprights
  const CARBON = [0.05, 0.05, 0.058, -2.3];
  const gt = (y, w, z = tail + 0.26, fit = own) => { if (!fit) return; put('box', trs(0, y, z, 0, -0.14, 0, w * 2, 0.03, 0.3), ...CARBON); for (const s of [-1, 1]) { put('box', trs(s * w, y - 0.03, z, 0, 0, 0, 0.02, 0.19, 0.36), ...CARBON); const y0 = topAt(z + 0.1) - 0.02; put('box', trs(s * 0.42, (y0 + y) / 2, z + 0.07, 0, 0, 0, 0.025, y - y0, 0.13), ...(kit ? CARBON : CHROME)); } };
  // A roots blower standing up through the bonnet, with a belt on the front and flaps that open with the throttle
  const blower = (z, y, k = 1) => {
    put('box', trs(0, y + 0.09 * k, z, 0, 0, 0, 0.4 * k, 0.2 * k, 0.62 * k), ...CHROME); for (let i = -2; i < 3; i++) put('box', trs(0, y + 0.1 * k, z + i * 0.11 * k, 0, 0, 0, 0.43 * k, 0.17 * k, 0.03), 0.4, 0.42, 0.46, -2);
    put('box', trs(0, y + 0.03 * k, z + 0.36 * k, 0, 0, 0, 0.15 * k, 0.26 * k, 0.04), ...DARK); for (const [q, w] of [[0.12, 0.09], [-0.06, 0.07]]) put('cyl', mul(trs(0, y + q * k, z + 0.37 * k, 0, flat, 0), trs(0, 0, 0, clock * (car.revs || 0) * 40, 0, 0, w * k, 0.06, w * k)), ...CHROME);
    put('box', trs(0, y + 0.28 * k, z - 0.03, 0, -0.1, 0, 0.44 * k, 0.19 * k, 0.42 * k), ...CHROME); put('box', trs(0, y + 0.3 * k, z + 0.182 * k, 0, -0.1, 0, 0.38 * k, 0.11 * k, 0.01), ...DARK);
    const open = lit && car.gas > 0 ? 1.25 : 0.1; for (const x of [-0.125, 0, 0.125]) put('cyl', trs(x * k, y + 0.3 * k, z + 0.195 * k, 0, flat - open, 0, 0.055 * k, 0.012, 0.055 * k), 0.75, 0.06, 0.05);
  };
  if (M.blower && id !== 'vette' && !M.bed) { const z = id === 'mustang' ? 1.1 : 1.15; blower(z, topAt(z) + { charger: 0, mustang: 0.03, camaro: 0.06, cuda: 0.1, chevelle: 0.08, transam: 0.07 }[id], id === 'mustang' ? 0.85 : id === 'charger' ? 1 : 0.9); }
  if (['ae86', 'civic', 'glanza', 'supra', 'rx7', 'nsx'].includes(id)) for (const s of [-1, 1]) {        // the mouth, and the intercooler behind it
    const w = { rx7: 0.4, nsx: 0.46 }[id] || 0.5, y = id === 'rx7' ? 0.37 : 0.36, h = id === 'supra' ? 0.17 : 0.15;
    for (const m of patch(0, w, y, h, 1, s, 0.012)) box(m, 0.012, 0.012, 0.015); if (id !== 'nsx') for (const m of patch(0, w - 0.05, y, h - 0.05, 1, s, 0.018)) box(m, 0.5, 0.53, 0.57, -2);
  }
  if (M.neon && M.cls === 'tuner' && !car.wreck) for (const w of [1.15, 1.3, 1.45, 1.6, 1.75, 1.9]) G.sphere.add(mul(body, trs(0, 0.07, 0, 0, 0, 0, w, 0.11, M.len + w - 1)), ...M.neon, 0.24);        // underglow
  // Headlights: round ones in chrome rings, and squared-off ones behind glass
  const rounds = (xs, y, r, z = nose) => { for (const s of [-1, 1]) for (const x of xs) { put('cyl', trs(s * x, y, z + 0.02, 0, flat, 0, r * 1.18, 0.05, r * 1.18), ...CHROME); put('cyl', trs(s * x, y, z + 0.03, 0, flat, 0, r, 0.05, r), ...LAMP); } };
  const eyes = (x, y, z, w, h, yaw = 0.22) => { for (const s of [-1, 1]) { const E = trs(s * x, y, z, s * yaw, 0.12, 0); put('box', mul(E, trs(0, 0, 0, 0, 0, 0, w, h, 0.1)), 0.1, 0.12, 0.16, -2); for (const k of [-1, 1]) put('sphere', mul(E, trs(k * w * 0.24, 0, 0.045, 0, 0, 0, h * 0.42, h * 0.42, 0.03)), ...LAMP); } };
  // Lines along the doors that follow the curve of the body
  const band = (y, h, z0, z1, c) => { for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const a = lerp(z0, z1, i / 4), b = lerp(z0, z1, (i + 1) / 4), p = wide(a), q = wide(b); put('box', trs(s * ((p + q) / 2 + 0.003), y, (a + b) / 2, s * Math.atan2(q - p, b - a), 0, 0, 0.014, h, b - a + 0.01), ...c); } };
  const DIGIT = [119, 36, 93, 109, 46, 107, 123, 37, 127, 111];       // seven bars each, as on a calculator
  // What every rally car carries: works stripes, race numbers, spotlights, a roof vent, mudflaps, a guard under the nose and an aerial
  const rallyKit = () => {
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
    put('box', trs(0, 0.23, nose - 0.3, 0, -0.18, 0, 1.1, 0.02, 0.6), 0.45, 0.46, 0.5, -4); put('cylFar', trs(0.3, ry + 0.17, M.roof[1] + 0.12, 0, -0.35, 0, 0.007, 0.4, 0.007), ...INKY);
    if (near) for (const s of [-1, 1]) { put('torus', trs(s * 0.42, 0.33, nose - 0.02, 0, flat, 0, 0.045, 0.16, 0.045), 0.8, 0.03, 0.04); for (const z of [0.3, 0.75]) put('cylFar', trs(s * M.at(nose - z)[0] * 0.68, topAt(nose - z) + 0.03, nose - z, 0, 0, 0, 0.018, 0.02, 0.018), ...CHROME); }
  };
  // Everything a body kit adds. Kinds: tuners 1 drift, 2 time attack, 3 wide; supercars 1 carbon, 2 track, 3 wide
  const bodykit = () => {
    const race = kit === 2, body = kit === 3 || (kit === 1 && M.cls === 'tuner'), C = M.black ? [0.02, 0.02, 0.024, -2] : RED, z0 = c0[0] + 0.08, hue = PAINTS[Math.floor((car.x0 ?? 0) * 13) % PAINTS.length].slice(1), zr = tail + 0.13;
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
  };
  if (kit) bodykit();
  if (M.wide) {
    const up = lit ? 1 : 0;
    if (M.cls === 'rally') rallyKit(); else {
    put('box', trs(0, 0.21, nose - 0.14, 0, 0, 0, 1.36, 0.025, 0.42), ...CARBON); if (id !== 'chaser') put('box', trs(0, 0.25, tail + 0.1, 0, -0.2, 0, 1.1, 0.03, 0.4), ...CARBON);       // splitter and diffuser
    if (id !== 'chaser') for (const s of [-1, 1]) { put('box', trs(s * 0.3, 0.27, tail + 0.02, 0, -0.2, 0, 0.02, 0.12, 0.3), ...CARBON); put('box', trs(s * 0.55, 0.23, tail + 0.05, 0, 0, 0, 0.02, 0.14, 0.3), ...CARBON); }
    }
    const popup = (x, y, z) => { for (const s of [-1, 1]) { put('box', trs(s * x, y + up * 0.09, z, 0, up ? 0.05 : 0.17, 0, 0.32, up ? 0.15 : 0.03, 0.22), ...RED); if (up) put('box', trs(s * x, y + 0.1, z + 0.115, 0, 0, 0, 0.26, 0.1, 0.02), ...LAMP); } };
    if (id === 'silvia') {
      for (const s of [-1, 1]) {
        put('sphere', trs(s * 0.6, 0.68, 2.0, s * 0.42, 0.45, s * -0.15, 0.2, 0.055, 0.17), 0.1, 0.12, 0.16, -2); for (const [x, z] of [[0.67, 1.98], [0.53, 2.08]]) put('sphere', trs(s * x, z > 2 ? 0.67 : 0.705, z, 0, 0, 0, 0.055), ...LAMP);
        put('box', trs(s * 0.62, 0.77, tail - 0.005, s * -0.12, 0, 0, 0.36, 0.13, 0.06), ...TAIL); put('box', trs(s * 0.25, 0.935, 1.1, s * 0.2, 0.06, 0, 0.12, 0.02, 0.36), ...DARK);
        put('box', trs(s * 0.62, 0.36, 2.09, s * 0.5, 0, 0, 0.22, 0.13, 0.08), ...DARK);
      }
      strip(0, 1.05, 0.98, 1.95, CARBON); put('box', trs(0, 0.38, 2.17, 0, 0, 0, 0.86, 0.2, 0.08), 0.02, 0.02, 0.03); put('box', trs(0, 0.38, 2.19, 0, 0, 0, 0.76, 0.14, 0.06), 0.55, 0.58, 0.62, -2);
      gt(1.33, 0.78); pipe(0.5, 0.33, tail - 0.06, 0.1); plate(0.56, tail - 0.01);
    } else if (id === 'ae86') {
      const INK = car.paint[0] === 'black' ? [0.85, 0.86, 0.88] : [0.03, 0.03, 0.035];
      for (const s of [-1, 1]) {
        put('box', trs(s * 0.803, 0.4, 0, 0, 0, 0, 0.03, 0.34, 1.5), ...INK); put('box', trs(s * 0.6, 0.72, tail, 0, 0, 0, 0.34, 0.16, 0.05), ...TAIL); put('box', trs(s * 0.6, 0.67, tail - 0.012, 0, 0, 0, 0.3, 0.04, 0.05), 0.9, 0.85, 0.82, 0.2);
        put('box', trs(s * 0.62, 0.46, 2.075, 0, 0, 0, 0.2, 0.07, 0.04), ...AMBER);
      }
      popup(0.55, 0.745, 1.8); put('box', trs(0, 0.42, 2.06, 0, 0, 0, 1.42, 0.24, 0.08), ...INK); put('box', trs(0, 0.44, tail - 0.01, 0, 0, 0, 1.52, 0.24, 0.08), ...INK); put('box', trs(0, 0.36, 2.09, 0, 0, 0, 0.7, 0.1, 0.05), 0.4, 0.42, 0.46, -2);
      if (own) put('box', trs(0, 0.95, tail + 0.07, 0, 0.35, 0, 1.26, 0.04, 0.17), ...INK); pipe(-0.5, 0.3, tail - 0.05, 0.075); plate(0.7, tail - 0.02);
    } else if (id === 'impreza') {
      for (const s of [-1, 1]) {
        put('box', trs(s * 0.58, 0.7, 2.07, s * 0.24, 0.2, 0, 0.34, 0.14, 0.12), 0.1, 0.12, 0.16, -2); for (const x of [0.65, 0.5]) put('sphere', trs(s * x, 0.7, x > 0.6 ? 2.1 : 2.135, 0, 0, 0, 0.06), ...LAMP);
        put('cyl', trs(s * 0.6, 0.38, 2.16, 0, flat, 0, 0.12, 0.1, 0.12), 0.9, 0.75, 0.25, 0.25); put('box', trs(s * 0.62, 0.8, tail - 0.005, 0, 0, 0, 0.32, 0.17, 0.05), ...TAIL);
      }
      put('box', trs(0, 1.0, 1.25, 0, 0.04, 0, 0.6, 0.12, 0.44), ...RED); put('box', trs(0, 1.0, 1.465, 0, 0, 0, 0.52, 0.075, 0.03), ...DARK);       // bonnet scoop
      put('box', trs(0, 0.7, 2.135, 0, 0, 0, 0.5, 0.09, 0.06), ...DARK); put('box', trs(0, 0.36, 2.15, 0, 0, 0, 0.7, 0.16, 0.05), 0.4, 0.42, 0.46, -2);
      gt(1.42, 0.76); pipe(0.52, 0.32, tail - 0.06, 0.1); plate(0.6, tail - 0.01);
    } else if (id === 'chaser') {
      // Always white, with the factory aero and nothing else: long flat lamps, a slim grille, a cooler in the bumper, a clean boot
      for (const s of [-1, 1]) {
        for (const m of patch(0.29, 0.7, 0.715, 0.125, 1, s, 0.012)) box(m, 0.09, 0.1, 0.13, -2); for (const [x, r] of [[0.38, 0.04], [0.52, 0.046]]) put('sphere', trs(s * x, 0.717, skinZ(x, 0.715, 1) + 0.03, 0, 0, 0, r, r, 0.022), ...LAMP);
        for (const m of patch(0.62, 0.69, 0.715, 0.09, 1, s, 0.02)) box(m, ...AMBER); for (const m of patch(0.52, 0.62, 0.37, 0.11, 1, s, 0.01)) box(m, ...DARK); put('cyl', trs(s * 0.57, 0.37, skinZ(0.57, 0.37, 1) + 0.015, 0, flat, 0, 0.05, 0.03, 0.05), ...LAMP);
        for (const m of patch(0.3, 0.77, 0.8, 0.16, -1, s, 0.01)) box(m, ...TAIL); for (const m of patch(0.32, 0.46, 0.765, 0.05, -1, s, 0.018)) box(m, 0.9, 0.85, 0.82, 0.2); for (const m of patch(0.62, 0.76, 0.765, 0.05, -1, s, 0.018)) box(m, ...AMBER);
        put('box', trs(s * (wide(0) + 0.018), 0.245, 0.02, 0, 0, s * 0.12, 0.05, 0.1, 1.9), ...RED); for (const m of patch(0.42, 0.78, 0.33, 0.09, -1, s, 0.03)) box(m, ...RED);        // side skirts and rear spats, in body colour
        put('box', trs(s * (c0[1] - 0.005), M.roofAt(-0.3)[2] - 0.06, -0.3, 0, 0, 0, 0.008, 0.012, 0.9), ...CHROME);
      }
      for (const s of [-1, 1]) { for (const m of patch(0, 0.27, 0.72, 0.09, 1, s, 0.012)) box(m, ...DARK); for (const m of patch(0, 0.27, 0.77, 0.014, 1, s, 0.02)) box(m, ...CHROME); for (const m of patch(0, 0.27, 0.72, 0.012, 1, s, 0.02)) box(m, ...CHROME); }
      for (const s of [-1, 1]) { for (const m of patch(0, 0.47, 0.37, 0.2, 1, s, 0.006)) box(m, ...DARK); for (const m of patch(0, 0.41, 0.37, 0.15, 1, s, 0.014)) box(m, 0.5, 0.53, 0.57, -2); for (const m of patch(0, 0.76, 0.235, 0.05, 1, s, 0.045)) box(m, ...RED); for (const m of patch(0, 0.3, 0.8, 0.12, -1, s, 0.006)) box(m, ...RED); }
      put('box', trs(0, 0.87, tail - 0.012, 0, 0, 0, 0.62, 0.022, 0.02), ...CHROME); pipe(0.5, 0.33, tail - 0.07, 0.095); plate(0.6, tail - 0.01);
    } else if (id === 'r32') {
      eyes(0.58, 0.7, nose - 0.11, 0.4, 0.11, 0.2); put('box', trs(0, 0.69, nose - 0.02, 0, 0.12, 0, 0.56, 0.07, 0.06), ...DARK); put('box', trs(0, 0.37, nose - 0.01, 0, 0, 0, 0.96, 0.23, 0.07), ...DARK); put('box', trs(0, 0.37, nose + 0.01, 0, 0, 0, 0.84, 0.17, 0.06), 0.5, 0.53, 0.57, -2);
      for (const s of [-1, 1]) { put('box', trs(s * 0.64, 0.38, nose - 0.12, s * 0.35, 0, 0, 0.22, 0.12, 0.07), ...DARK); put('box', trs(s * 0.3, 0.555, nose + 0.005, 0, 0, 0, 0.16, 0.045, 0.05), ...DARK); }
      lamps([0.4, 0.65], 0.77, tail - 0.005, 0.098); put('box', trs(0, 0.77, tail - 0.005, 0, 0, 0, 1.52, 0.24, 0.03), ...DARK); wing(1.2, tail + 0.26, 0.76, 0.26, 0.56, 0.03);
      pipe(0.54, 0.34, tail - 0.07, 0.1); plate(0.55, tail - 0.01);
    } else if (id === 's2000') {
      for (const s of [-1, 1]) {
        put('sphere', trs(s * 0.59, 0.66, 1.88, s * 0.42, 0.42, s * -0.15, 0.17, 0.055, 0.2), 0.1, 0.12, 0.16, -2); for (const [x, z] of [[0.65, 1.85], [0.53, 1.97]]) put('sphere', trs(s * x, z > 1.9 ? 0.65 : 0.685, z, 0, 0, 0, 0.052), ...LAMP);
        put('box', trs(s * 0.55, 0.36, nose - 0.1, s * 0.45, 0, 0, 0.24, 0.14, 0.08), ...DARK); put('box', trs(s * 0.58, 0.75, tail - 0.002, 0, 0, 0, 0.34, 0.15, 0.05), 0.12, 0.02, 0.025, -2);
        put('sphere', trs(s * 0.3, 1.1, -0.98, 0, 0, 0, 0.13, 0.09, 0.05), ...DARK); pipe(s * 0.48, 0.33, tail - 0.05, 0.075);
      }
      lamps([0.5, 0.66], 0.75, tail - 0.01, 0.058); put('box', trs(0, 0.37, nose - 0.01, 0, 0, 0, 0.74, 0.2, 0.08), ...DARK); strip(0, 0.9, 0.75, 1.75, CARBON); gt(1.24, 0.76); plate(0.55, tail - 0.01);
    } else if (id === 'e30') {
      rounds([0.67, 0.48], 0.66, 0.082); put('box', trs(0, 0.66, nose - 0.005, 0, 0, 0, 1.54, 0.22, 0.05), ...DARK); for (const s of [-1, 1]) { put('box', trs(s * 0.075, 0.66, nose + 0.025, 0, 0, 0, 0.13, 0.2, 0.05), ...CHROME); put('box', trs(s * 0.075, 0.66, nose + 0.035, 0, 0, 0, 0.095, 0.165, 0.05), ...DARK); }
      put('box', trs(0, 0.36, nose, 0, 0, 0, 0.94, 0.15, 0.06), ...DARK); for (const s of [-1, 1]) { put('box', trs(s * 0.6, 0.8, tail - 0.005, 0, 0, 0, 0.38, 0.17, 0.05), ...TAIL); put('box', trs(s * 0.6, 0.76, tail - 0.012, 0, 0, 0, 0.34, 0.04, 0.05), 0.9, 0.85, 0.82, 0.2); }
      for (const [i, c] of [[0.2, 0.5, 0.85], [0.04, 0.08, 0.35], [0.8, 0.04, 0.05]].entries()) put('box', trs(0.36 + i * 0.03, 0.72, nose + 0.024, 0, 0, 0, 0.025, 0.05, 0.02), ...c);
      if (own) put('box', trs(0, 1.24, tail + 0.16, 0, -0.1, 0, 1.5, 0.035, 0.32), ...RED); if (own) for (const s of [-1, 1]) put('box', trs(s * 0.74, 1.12, tail + 0.18, 0, 0.12, 0, 0.035, 0.28, 0.34), ...RED); pipe(-0.5, 0.32, tail - 0.05, 0.075); plate(0.6, tail - 0.01);
    } else if (id === 'stratos') {
      popup(0.56, 0.735, 1.42); put('box', trs(0, 0.4, nose - 0.01, 0, 0, 0, 1.06, 0.1, 0.06), ...DARK); lamps([0.42, 0.63], 0.74, tail - 0.005, 0.085); put('box', trs(0, 0.74, tail, 0, 0, 0, 1.5, 0.22, 0.04), ...DARK);
      for (let i = 0; i < 6; i++) put('box', trs(0, 1.13 - i * 0.02, -0.68 - i * 0.14, 0, -0.2, 0, 0.9, 0.018, 0.1), ...DARK); put('box', trs(0, 1.05, tail + 0.16, 0, 0.32, 0, 1.6, 0.035, 0.34), ...RED); put('box', trs(0, 1.24, -0.42, 0, 0.15, 0, 1.12, 0.03, 0.16), ...RED); for (const s of [-1, 1]) { put('box', trs(s * 0.54, 1.18, -0.42, 0, 0, 0, 0.03, 0.12, 0.14), ...RED); for (const m of gill(-0.38, -0.58, 0.72, 0.06, 0.13, s)) box(m, ...DARK); pipe(s * 0.16, 0.42, tail - 0.06, 0.07); }
      plate(0.55, tail - 0.02);
    } else if (id === 'quattro') {
      put('box', trs(0, 0.66, nose - 0.005, 0, 0, 0, 1.56, 0.2, 0.06), ...DARK); for (const s of [-1, 1]) for (const x of [0.66, 0.44]) put('box', trs(s * x, 0.66, nose + 0.02, 0, 0, 0, 0.19, 0.15, 0.05), ...LAMP);
      for (let i = 0; i < 4; i++) put('torus', trs((i - 1.5) * 0.065, 0.66, nose + 0.035, 0, flat, 0, 0.042, 0.1, 0.042), ...CHROME); for (const y of [0.42, 0.52]) put('box', trs(0, y, nose - 0.01, 0, 0, 0, 1.3, 0.07, 0.06), ...DARK);
      put('box', trs(0, 0.25, nose + 0.05, 0, -0.1, 0, 1.76, 0.03, 0.4), ...CARBON); for (const s of [-1, 1]) { put('box', trs(s * 0.88, 0.36, nose - 0.02, 0, 0, 0, 0.03, 0.26, 0.4), ...RED); put('box', trs(s * 0.6, 0.78, tail - 0.005, 0, 0, 0, 0.42, 0.18, 0.05), ...TAIL); put('box', trs(s * 0.86, 1.14, tail + 0.14, 0, 0, 0, 0.035, 0.5, 0.56), ...RED); for (const m of gill(-0.3, -0.5, 0.74, 0.1, 0.15, s)) box(m, ...DARK); }
      put('box', trs(0, 1.34, tail + 0.12, 0, -0.18, 0, 1.72, 0.04, 0.42), ...RED); put('box', trs(0, 1.1, tail + 0.1, 0, -0.25, 0, 1.72, 0.035, 0.34), ...RED); put('box', trs(0, 0.955, 1.35, 0, 0.05, 0, 0.8, 0.02, 0.3), ...DARK); pipe(-0.5, 0.33, tail - 0.05, 0.1); plate(0.56, tail - 0.01);
    } else if (id === 'evo') {
      eyes(0.6, 0.72, nose - 0.1, 0.36, 0.16, 0.26); put('box', trs(0, 0.7, nose - 0.02, 0, 0.1, 0, 0.6, 0.08, 0.06), ...DARK); put('box', trs(0, 0.38, nose, 0, 0, 0, 0.9, 0.26, 0.07), ...DARK); put('box', trs(0, 0.38, nose + 0.02, 0, 0, 0, 0.78, 0.19, 0.06), 0.5, 0.53, 0.57, -2);
      for (const s of [-1, 1]) { put('cyl', trs(s * 0.62, 0.38, nose - 0.06, 0, flat, 0, 0.1, 0.1, 0.1), ...LAMP); put('box', trs(s * 0.6, 0.83, tail - 0.005, 0, 0, 0, 0.36, 0.18, 0.05), ...TAIL); put('box', trs(s * 0.42, 0.965, 1.3, s * 0.1, 0.06, 0, 0.2, 0.025, 0.36), ...DARK); }
      wing(1.42, tail + 0.26, 0.8, 0.3, 0.6, 0.03); put('box', trs(0, 1.24, tail + 0.3, 0, -0.1, 0, 1.2, 0.03, 0.2), ...RED); for (const s of [-1, 1]) put('box', trs(s * 0.6, 1.12, tail + 0.3, 0, 0, 0, 0.04, 0.34, 0.18), ...RED); pipe(0.54, 0.33, tail - 0.06, 0.1); plate(0.6, tail - 0.01);
    } else if (id === 'mk2') {
      put('box', trs(0, 0.66, nose - 0.005, 0, 0, 0, 1.44, 0.2, 0.05), ...DARK); rounds([0.6], 0.66, 0.1); for (const s of [-1, 1]) { put('box', trs(s * 0.6, 0.47, nose + 0.01, 0, 0, 0, 0.32, 0.07, 0.07), ...CHROME); put('box', trs(s * 0.6, 0.74, tail - 0.005, 0, 0, 0, 0.26, 0.17, 0.05), ...TAIL); put('box', trs(s * 0.6, 0.7, tail - 0.012, 0, 0, 0, 0.22, 0.045, 0.05), 0.9, 0.85, 0.82, 0.2); }
      put('box', trs(0, 0.3, nose - 0.02, 0, -0.5, 0, 1.44, 0.03, 0.22), ...DARK); put('box', trs(0, 0.995, tail + 0.12, 0, 0.35, 0, 1.4, 0.035, 0.22), ...DARK); pipe(0.45, 0.34, tail - 0.05, 0.07); plate(0.6, tail - 0.01);
    } else if (M.hatch) {
      const back = M.cabin[M.cabin.length - 1][0], hatchWing = (y, z, w, chord, c = RED) => put('box', trs(0, y, z, 0, -0.12, 0, w * 2, 0.04, chord), ...c);
      if (id === 'civic') {
        for (const s of [-1, 1]) {
          put('box', trs(s * 0.58, 0.68, 2.0, s * 0.3, 0.3, 0, 0.4, 0.12, 0.14), 0.1, 0.12, 0.16, -2); for (const [x, z] of [[0.67, 2.04], [0.51, 2.085]]) put('sphere', trs(s * x, 0.685, z, 0, 0, 0, 0.055), ...LAMP);
          put('box', trs(s * 0.735, 0.84, back - 0.02, 0, 0.1, 0, 0.16, 0.24, 0.08), ...TAIL); put('box', trs(s * 0.735, 0.8, back - 0.05, 0, 0.1, 0, 0.12, 0.06, 0.04), 0.9, 0.85, 0.82, 0.2);
        }
        put('box', trs(0, 0.63, 2.1, 0, 0.3, 0, 0.5, 0.08, 0.08), ...DARK); put('box', trs(0, 0.64, 2.14, 0, 0.3, 0, 0.09, 0.075, 0.03), 0.8, 0.03, 0.05); put('box', trs(0, 0.9, back - 0.04, 0, 0.2, 0, 0.09, 0.075, 0.03), 0.8, 0.03, 0.05);      // the red badge
        hatchWing(1.335, -1.6, 0.58, 0.34); strip(0, 0.95, 1.2, 1.9, CARBON); pipe(0.5, 0.31, tail - 0.05, 0.085); plate(0.62, tail - 0.01);
      } else if (id === 'glanza') {
        for (const s of [-1, 1]) {
          put('sphere', trs(s * 0.56, 0.69, 1.83, s * 0.3, 0, 0, 0.19, 0.1, 0.09), 0.1, 0.12, 0.16, -2); for (const [x, z] of [[0.64, 1.88], [0.49, 1.92]]) put('sphere', trs(s * x, 0.695, z, 0, 0, 0, 0.055), ...LAMP);
          put('box', trs(s * 0.725, 0.92, back - 0.02, 0, 0.1, 0, 0.13, 0.32, 0.08), ...TAIL); put('cyl', trs(s * 0.6, 0.35, 1.9, 0, flat, 0, 0.08, 0.08, 0.08), ...LAMP);
          for (const [z, l] of [[-0.35, 0.9], [0.25, 0.2], [0.45, 0.1]]) put('box', trs(s * (wide(z) + 0.003), 0.42, z, 0, 0, 0, 0.012, 0.1, l), ...CARBON);      // side stripe, breaking up towards the front
        }
        put('box', trs(0, 0.94, 1.2, 0, 0.12, 0, 0.44, 0.09, 0.36), ...RED); put('box', trs(0, 0.945, 1.385, 0, 0, 0, 0.37, 0.055, 0.02), ...DARK);       // little bonnet scoop
        put('box', trs(0, 0.63, 1.94, 0, 0.2, 0, 0.42, 0.07, 0.05), ...DARK); hatchWing(1.4, -1.5, 0.56, 0.3); pipe(0.45, 0.31, tail - 0.06, 0.11); plate(0.62, tail - 0.01);
      } else if (id === 't16') {
        eyes(0.55, 0.66, nose - 0.09, 0.34, 0.15, 0.2); put('box', trs(0, 0.66, nose - 0.01, 0, 0.1, 0, 0.62, 0.12, 0.06), ...DARK); for (const y of [0.63, 0.67, 0.71]) put('box', trs(0, y, nose + 0.015, 0, 0.1, 0, 0.6, 0.012, 0.05), 0.4, 0.42, 0.45, -2); put('box', trs(0, 0.4, nose - 0.01, 0, 0, 0, 1.1, 0.16, 0.06), ...DARK);
        for (const s of [-1, 1]) { put('box', trs(s * 0.6, 0.76, tail - 0.005, 0, 0, 0, 0.36, 0.2, 0.05), ...TAIL); for (const m of gill(-0.46, -0.72, 0.74, 0.1, 0.24, s)) box(m, ...DARK); put('box', trs(s * 0.6, 1.36, -1.72, 0, 0, 0, 0.035, 0.26, 0.4), ...RED); }
        put('box', trs(0, 1.47, -1.72, 0, -0.16, 0, 1.24, 0.04, 0.4), ...RED); put('box', trs(0, 1.27, -1.7, 0, -0.2, 0, 1.2, 0.03, 0.26), ...RED); for (let i = 0; i < 5; i++) put('box', trs(0, 1.24 - i * 0.055, back + 0.34 - i * 0.06, 0, -0.6, 0, 1, 0.016, 0.08), ...DARK); pipe(0.4, 0.34, tail - 0.05, 0.09); plate(0.56, tail - 0.01);
      } else if (id === 'delta') {
        put('box', trs(0, 0.68, 1.99, 0, 0, 0, 1.5, 0.23, 0.06), ...DARK); for (const y of [0.565, 0.795]) put('box', trs(0, y, 2.0, 0, 0, 0, 1.5, 0.018, 0.07), 0.75, 0.04, 0.05);        // red-edged grille with four round lamps
        for (const s of [-1, 1]) {
          for (const [x, q] of [[0.62, 0.095], [0.41, 0.08]]) { put('cyl', trs(s * x, 0.68, 2.01, 0, flat, 0, q * 1.12, 0.05, q * 1.12), ...CHROME); put('cyl', trs(s * x, 0.68, 2.02, 0, flat, 0, q, 0.05, q), ...LAMP); }
          put('box', trs(s * 0.6, 0.79, tail - 0.005, 0, 0, 0, 0.38, 0.15, 0.05), ...TAIL); put('box', trs(s * 0.33, 0.97, 1.35, 0, 0.05, 0, 0.26, 0.02, 0.34), ...DARK); put('box', trs(s * 0.58, 0.42, 1.99, 0, 0, 0, 0.26, 0.1, 0.05), ...DARK);
          put('box', trs(s * (wide(0) + 0.003), 0.7, -0.05, 0, 0, 0, 0.012, 0.035, 1.6), 0.75, 0.04, 0.05); put('box', trs(s * (wide(0) + 0.003), 0.655, -0.05, 0, 0, 0, 0.012, 0.035, 1.6), 0.05, 0.12, 0.45);
        }
        put('box', trs(0, 1.53, -1.5, 0, -0.2, 0, 1.2, 0.035, 0.28), ...RED); for (const s of [-1, 1]) put('box', trs(s * 0.5, 1.47, -1.48, 0, 0, 0, 0.03, 0.12, 0.2), ...RED);       // the roof spoiler, jacked up
        pipe(-0.5, 0.31, tail - 0.05, 0.08); plate(0.6, tail - 0.01);
      } else if (id === 'rs3') {                         // murdered out: gloss black on matt black, smoked lamps, not a scrap of chrome
        const GLOSS = [0.02, 0.02, 0.024, -2], MATT = [0.028, 0.028, 0.032], SMOKE = car.brake && lit ? TAIL : [0.3, 0.012, 0.018, lit ? 0.5 : 0.12];
        put('box', trs(0, 0.55, nose - 0.005, 0, 0, 0, 0.84, 0.3, 0.06), ...MATT); for (const y of [0.405, 0.695]) put('box', trs(0, y, nose + 0.012, 0, 0, 0, y > 0.5 ? 0.74 : 0.6, 0.022, 0.06), ...GLOSS);      // the big six-sided grille
        for (let i = -4; i <= 4; i++) put('box', trs(i * 0.09, 0.55, nose + 0.022, 0, 0, i % 2 ? 0.5 : -0.5, 0.014, 0.27, 0.02), ...GLOSS);
        for (let i = 0; i < 4; i++) put('cyl', trs((i - 1.5) * 0.052, 0.635, nose + 0.036, 0, flat, 0, 0.034, 0.012, 0.034), 0.1, 0.1, 0.115, -2);       // rings, blacked out too
        for (const s of [-1, 1]) {
          put('box', trs(s * 0.41, 0.55, nose + 0.012, 0, 0, s * -0.42, 0.024, 0.32, 0.06), ...GLOSS); put('box', trs(s * 0.63, 0.7, 2.075, s * 0.34, 0.12, s * 0.08, 0.38, 0.12, 0.12), ...GLOSS);
          put('box', trs(s * 0.62, 0.655, 2.14, s * 0.34, 0, s * 0.1, 0.32, 0.018, 0.02), ...LAMP); put('sphere', trs(s * 0.66, 0.71, 2.115, 0, 0, 0, 0.036), ...LAMP);
          put('box', trs(s * 0.64, 0.4, 2.1, s * 0.36, 0, 0, 0.3, 0.2, 0.09), ...MATT); put('box', trs(s * 0.64, 0.4, 2.15, s * 0.36, 0, s * 0.5, 0.03, 0.2, 0.04), ...GLOSS);
          put('box', trs(s * 0.6, 0.82, tail - 0.005, 0, 0, 0, 0.42, 0.14, 0.05), ...GLOSS); put('box', trs(s * 0.6, 0.845, tail - 0.014, 0, 0, 0, 0.38, 0.028, 0.05), ...SMOKE); put('box', trs(s * 0.77, 0.8, tail - 0.014, 0, 0, 0, 0.03, 0.09, 0.05), ...SMOKE);
          put('sphere', trs(s * 0.5, 0.33, tail - 0.04, 0, 0, 0, 0.13, 0.085, 0.1), ...GLOSS); put('sphere', trs(s * 0.5, 0.33, tail - 0.085, 0, 0, 0, 0.1, 0.06, 0.07), 0.004, 0.004, 0.005); tips.push([s * 0.5, 0.33, tail - 0.14, 0.085, 0]);
        }
        put('box', trs(0, 0.36, tail - 0.012, 0, 0, 0, 1.4, 0.2, 0.05), ...MATT); put('box', trs(0, 1.385, -1.68, 0, -0.1, 0, 1.2, 0.05, 0.36), ...GLOSS); put('box', trs(0, 1.405, -1.86, 0, -0.35, 0, 1.12, 0.025, 0.1), ...CARBON);
        put('box', trs(0, 0.62, tail - 0.012, 0, 0, 0, 0.5, 0.12, 0.03), ...GLOSS); for (let i = 0; i < 6; i++) put('box', trs((i - 2.5) * 0.068, 0.62, tail - 0.03, 0, 0, 0, 0.042, 0.062, 0.006), 0.2, 0.2, 0.22);
      } else if (id === 'rs6') {                         // the big estate, all in black: a grille the width of a door, slim lamps, a light bar and two drainpipes
        const GLOSS = [0.02, 0.02, 0.024, -2], MATT = [0.026, 0.026, 0.03], SMOKE = car.brake && lit ? TAIL : [0.4, 0.012, 0.018, lit ? 0.6 : 0.16];
        for (const s of [-1, 1]) {
          for (const [y, h, w] of [[0.62, 0.13, 0.5], [0.5, 0.13, 0.54], [0.39, 0.12, 0.44]]) for (const m of patch(0, w, y, h, 1, s, 0.008)) box(m, ...MATT); for (const y of [0.42, 0.475, 0.53, 0.585, 0.64]) for (const m of patch(0, 0.5, y, 0.01, 1, s, 0.016)) box(m, ...GLOSS);
          if (!plain) for (let i = 0; i < 9; i++) { const x = 0.03 + i * 0.056; put('box', trs(s * x, 0.53, skinZ(x, 0.53, 1) + 0.004, 0, 0, s * (i % 2 ? 0.45 : -0.45), 0.01, 0.24, 0.02), ...GLOSS); }
          for (const m of patch(0.54, 0.86, 0.67, 0.095, 1, s, 0.006)) box(m, ...GLOSS); for (const m of patch(0.57, 0.86, 0.64, 0.014, 1, s, 0.016)) box(m, ...LAMP); for (const x of [0.62, 0.71]) put('box', trs(s * x, 0.685, skinZ(x, 0.685, 1) + 0.004, s * 0.4, 0, 0, 0.06, 0.028, 0.03), ...LAMP);
          for (const m of patch(0.58, 0.88, 0.4, 0.2, 1, s, 0.006)) box(m, ...MATT); for (const y of [0.36, 0.44]) for (const m of patch(0.58, 0.88, y, 0.016, 1, s, 0.02)) box(m, ...GLOSS);
          for (const m of patch(0, 0.86, 0.245, 0.04, 1, s, 0.07)) box(m, ...CARBON);                                                                  // ABT lip
          put('box', trs(s * (wide(0) + 0.03), 0.215, 0.02, 0, 0, s * 0.15, 0.1, 0.07, 2.1), ...CARBON); put('box', trs(s * (wide(0.86) + 0.006), 0.6, 0.86, 0, 0.2, 0, 0.014, 0.17, 0.12), ...MATT);        // sills, and the vent behind the wheel
          for (const m of patch(0, 0.86, 0.83, 0.05, -1, s, 0.012)) box(m, ...SMOKE); for (const m of patch(0.46, 0.87, 0.825, 0.13, -1, s, 0.004)) box(m, ...GLOSS); for (const m of patch(0.5, 0.86, 0.87, 0.014, -1, s, 0.014)) box(m, ...SMOKE);
          for (const m of patch(0, 0.84, 0.36, 0.2, -1, s, 0.008)) box(m, ...MATT); put('sphere', trs(s * 0.58, 0.33, tail - 0.03, 0, 0, 0, 0.145, 0.09, 0.12), ...GLOSS); put('sphere', trs(s * 0.58, 0.33, tail - 0.09, 0, 0, 0, 0.112, 0.064, 0.075), 0.004, 0.004, 0.005); tips.push([s * 0.58, 0.33, tail - 0.15, 0.09, 0]);
          const [y0, y1, y2] = [-0.1, -0.85, -1.6].map(z => M.roofAt(z)[2] + 0.028), rx = M.roofAt(-0.8)[1] - 0.05; for (const [a, b, p, q] of [[-0.1, -0.85, y0, y1], [-0.85, -1.6, y1, y2]]) put('cyl', between([s * rx, p, a], [s * rx, q, b], 0.016), ...GLOSS);        // roof rails
        }
        for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.058; put('torus', trs(x, 0.655, nose + 0.02, 0, flat, 0, 0.038, 0.12, 0.038), 0.12, 0.12, 0.135, -2); put('torus', trs(x, 0.915, tail - 0.012, 0, flat, 0, 0.032, 0.12, 0.032), 0.12, 0.12, 0.135, -2); }
        for (const x of [-0.27, -0.09, 0.09, 0.27]) put('box', trs(x, 0.27, tail - 0.01, 0, -0.2, 0, 0.018, 0.13, 0.24), ...CARBON);
        put('box', trs(0, 1.35, -1.95, 0, 0.02, 0, 1.24, 0.035, 0.28), ...GLOSS); put('box', trs(0, 1.353, -2.1, 0, -0.2, 0, 1.18, 0.02, 0.07), ...CARBON);
        put('box', trs(0, 0.66, tail - 0.012, 0, 0, 0, 0.5, 0.12, 0.03), ...GLOSS); for (let i = 0; i < 6; i++) put('box', trs((i - 2.5) * 0.068, 0.66, tail - 0.03, 0, 0, 0, 0.042, 0.062, 0.006), 0.2, 0.2, 0.22);
      } else {
        for (const s of [-1, 1]) {
          put('box', trs(s * 0.62, 0.69, 2.07, s * 0.22, 0.15, 0, 0.36, 0.16, 0.12), 0.1, 0.12, 0.16, -2); for (const x of [0.7, 0.54]) put('sphere', trs(s * x, 0.69, x > 0.6 ? 2.1 : 2.13, 0, 0, 0, 0.06), ...LAMP);
          put('box', trs(s * 0.32, 0.945, 1.3, 0, 0.06, 0, 0.22, 0.02, 0.3), ...DARK); put('box', trs(s * 0.62, 0.8, tail - 0.005, 0, 0, 0, 0.36, 0.17, 0.05), ...TAIL); put('box', trs(s * 0.62, 0.36, 2.13, s * 0.3, 0, 0, 0.26, 0.12, 0.07), ...DARK);
          put('box', trs(s * 0.42, 1.3, -1.9, 0, 0, 0, 0.04, 0.6, 0.26), ...RED); put('box', trs(s * 0.8, 1.56, -1.95, 0, 0, 0, 0.03, 0.2, 0.44), ...RED);
        }
        put('box', trs(0, 0.66, 2.15, 0, 0, 0, 0.6, 0.09, 0.05), ...DARK);
        put('box', trs(0, 1.6, -1.95, 0, -0.16, 0, 1.6, 0.045, 0.44), ...RED); put('box', trs(0, 1.04, -2.02, 0, -0.3, 0, 1.5, 0.04, 0.26), ...RED);        // the whale tail, both decks
        pipe(0.52, 0.32, tail - 0.05, 0.095); plate(0.58, tail - 0.01);
      }
    } else if (M.body === 'super') {
      const slit = (x, y, z, yaw, w, h, c) => { for (const s of [-1, 1]) put('box', trs(s * x, y, z, s * yaw, 0.12, 0, w, h, 0.08), ...c); };
      put('box', trs(0, 0.53, tail - 0.005, 0, 0, 0, 1.5, 0.24, 0.05), ...DARK); for (const s of [-1, 1]) { for (const m of patch(id === 'gtr' ? 0.5 : 0.24, 0.64, id === 'countach' ? 0.31 : 0.33, id === 'f40' ? 0.07 : 0.12, 1, s, 0.01)) box(m, ...DARK); if (id !== 'gtr') for (const m of patch(0, 0.18, 0.31, 0.06, 1, s, 0.01)) box(m, ...DARK); } plate(0.44, tail - 0.03);
      const SCOOP = { jesko: [-0.12, -0.84, 0.52, 0.05, 0.34], huracan: [-0.42, -0.84, 0.5, 0.08, 0.28], f40: [-0.48, -0.78, 0.66, 0.04, 0.13], mcf1: [-0.5, -0.86, 0.54, 0.05, 0.18], p1: [0.05, -0.84, 0.52, 0.04, 0.32], countach: [-0.1, -0.76, 0.6, 0.04, 0.2] }[id];
      for (const s of [-1, 1]) { put('box', trs(s * (wide(0) + 0.06), 0.2, 0, 0, 0, 0, 0.14, 0.02, 1.9), ...CARBON); if (SCOOP) for (const m of gill(...SCOOP, s)) box(m, ...DARK); }
      const louvres = (y0, z0, n, dy, dz, w) => { for (let i = 0; i < n; i++) put('box', trs(0, y0 - i * dy, z0 - i * dz, 0, -0.2, 0, w, 0.018, 0.1), ...DARK); };
      if (id === 'huracan') {
        for (const s of [-1, 1]) { for (const m of lay(0.42, 1.97, 0.7, 1.77, 0.13, s, 0.004)) box(m, 0.08, 0.09, 0.11, -2); for (const m of lay(0.45, 1.98, 0.69, 1.8, 0.028, s, 0.012)) box(m, ...LAMP); for (const m of lay(0.6, 1.8, 0.69, 1.73, 0.024, s, 0.012)) box(m, ...LAMP); }
        slit(0.6, 0.75, tail - 0.01, 0, 0.42, 0.04, TAIL); slit(0.72, 0.69, tail - 0.01, 0, 0.16, 0.05, TAIL); louvres(1.1, -0.85, 6, 0.028, 0.16, 0.7);
        for (const s of [-1, 1]) for (const x of [0.2, 0.36]) pipe(s * x, 0.6, tail - 0.04, 0.06); gt(1.3, 0.88);
      } else if (id === 'f40') {
        popup(0.55, 0.615, 1.72); lamps([0.42, 0.65], 0.73, tail - 0.01, 0.08); louvres(1.14, -0.72, 7, 0.024, 0.13, 0.8);
        put('box', trs(0, 1.17, tail + 0.2, 0, -0.08, 0, 1.88, 0.05, 0.4), ...RED); for (const s of [-1, 1]) put('box', trs(s * 0.915, 1.03, tail + 0.24, 0, 0, 0, 0.05, 0.3, 0.46), ...RED);
        for (const x of [-0.16, 0, 0.16]) pipe(x, 0.36, tail - 0.05, x ? 0.065 : 0.05); strip(0, 0.34, 1.35, 1.8, DARK);
      } else if (id === 'rwb') {
        for (const s of [-1, 1]) { put('sphere', trs(s * 0.67, 0.75, 1.72, 0, -0.5, 0, 0.17, 0.15, 0.17), ...RED); put('cyl', trs(s * 0.67, 0.765, 1.83, 0, flat - 0.35, 0, 0.125, 0.06, 0.125), ...LAMP); for (const z of [1.25, -1.15]) for (let i = -2; i <= 2; i++) put('sphere', trs(s * (wide(z) + 0.035), 0.3 + M.low + Math.cos(i * 0.5) * 0.415, z + Math.sin(i * 0.5) * 0.415, 0, 0, 0, 0.018), ...CHROME); }       // rivets round the arches
        put('box', trs(0, 0.73, tail - 0.005, 0, 0, 0, 1.52, 0.1, 0.06), ...TAIL); put('box', trs(0, 1, tail + 0.36, 0, 0.28, 0, 1.3, 0.04, 0.5), ...RED); louvres(0.985, -1.32, 4, 0.03, 0.08, 0.7);
        for (const s of [-1, 1]) pipe(s * 0.24, 0.32, tail - 0.05, 0.085); gt(1.52, 0.9);
      } else if (id === 'gtr') {
        slit(0.62, 0.755, 2.1, 0.32, 0.32, 0.13, [0.08, 0.09, 0.11, -2]); slit(0.6, 0.77, 2.14, 0.32, 0.22, 0.05, LAMP); put('box', trs(0, 0.5, nose - 0.01, 0, 0, 0, 0.86, 0.34, 0.07), 0.02, 0.02, 0.03); put('box', trs(0, 0.4, nose + 0.01, 0, 0, 0, 0.74, 0.14, 0.06), 0.5, 0.53, 0.57, -2);
        lamps([0.4, 0.67], 0.82, tail - 0.01, 0.1); for (const s of [-1, 1]) { put('box', trs(s * 0.36, 0.955, 1.25, s * 0.15, 0.06, 0, 0.24, 0.02, 0.2), ...DARK); for (const x of [0.48, 0.64]) pipe(s * x, 0.33, tail - 0.05, 0.075); }
        strip(0, 0.5, 1.05, 2, CARBON); gt(1.5, 0.84);
      } else if (id === 'jesko') {                       // the Attack: a great swan-necked wing, fins everywhere, and one fat pipe
        slit(0.61, 0.655, 1.95, 0.42, 0.36, 0.1, [0.08, 0.09, 0.11, -2]); for (const x of [0.52, 0.62, 0.72]) slit(x, 0.66, 2.0 - (x - 0.52) * 0.45, 0.42, 0.06, 0.05, LAMP); slit(0.5, 0.8, tail - 0.01, 0, 0.44, 0.03, TAIL); pipe(0, 0.6, tail - 0.05, 0.12); louvres(1.12, -0.95, 6, 0.024, 0.15, 0.55);
        put('box', trs(0, 1.42, tail + 0.12, 0, -0.14, 0, 1.96, 0.035, 0.42), ...CARBON); put('box', trs(0, 1.47, tail - 0.08, 0, -0.45, 0, 1.96, 0.025, 0.12), ...CARBON); for (const s of [-1, 1]) { put('box', trs(s * 0.98, 1.36, tail + 0.12, 0, 0, 0, 0.025, 0.3, 0.52), ...CARBON); put('box', trs(s * 0.34, 1.2, tail + 0.36, 0, -0.35, 0, 0.03, 0.5, 0.14), ...CARBON); for (const y of [0.34, 0.45]) put('box', trs(s * 0.84, y, nose - 0.36, s * -0.3, -0.25, 0, 0.16, 0.015, 0.24), ...CARBON); put('box', trs(s * 0.3, 0.27, tail - 0.06, 0, -0.2, 0, 0.025, 0.24, 0.4), ...CARBON); }
        strip(0, 0.42, 1.12, 2.15, CARBON); roofStrip(0, 0.42, -0.58, 0.2, CARBON); put('box', trs(0, 0.2, nose - 0.02, 0, 0, 0, 1.6, 0.025, 0.4), ...CARBON); put('box', trs(0, 1.12, -1.3, 0, 0, 0, 0.02, 0.2, 0.8), ...CARBON);
      } else if (id === 'countach') {
        popup(0.56, 0.61, 1.6); for (const s of [-1, 1]) { put('box', trs(s * 0.56, 0.74, tail - 0.01, 0, 0, s * -0.1, 0.44, 0.13, 0.05), ...TAIL); put('box', trs(s * 0.4, 0.74, tail - 0.018, 0, 0, 0, 0.1, 0.09, 0.05), 0.9, 0.85, 0.82, 0.2); put('box', trs(s * 0.7, 1.04, -0.95, s * 0.12, 0.05, 0, 0.18, 0.2, 0.6), ...RED); put('box', trs(s * 0.7, 1.05, -0.645, s * 0.12, 0, 0, 0.13, 0.13, 0.03), ...DARK); if (own) put('box', trs(s * 0.6, 1.1, tail + 0.3, 0, 0.3, 0, 0.04, 0.32, 0.2), ...RED); for (const x of [0.22, 0.36]) pipe(s * x, 0.36, tail - 0.05, 0.055); }
        louvres(1.08, -0.75, 6, 0.018, 0.14, 0.62); if (own) for (const s of [-1, 1]) put('box', trs(s * 0.46, 1.27, tail + 0.22 - 0.05, s * 0.14, -0.08, 0, 0.96, 0.04, 0.34), ...RED); strip(0, 0.7, 1.75, 1.95, DARK);
      } else if (id === 'mcf1') {
        for (const s of [-1, 1]) { put('sphere', trs(s * 0.62, 0.655, 1.76, s * 0.4, 0.45, s * -0.2, 0.13, 0.055, 0.22), 0.1, 0.12, 0.16, -2); for (const [x, z] of [[0.65, 1.7], [0.58, 1.86]]) put('sphere', trs(s * x, z > 1.8 ? 0.63 : 0.7, z, 0, 0, 0, 0.055), ...LAMP); for (const x of [0.07, 0.2]) pipe(s * x, 0.36, tail - 0.04, 0.055); }
        lamps([0.5, 0.68], 0.74, tail - 0.005, 0.07); put('box', trs(0, 1.2, 0.02, 0, 0.03, 0, 0.26, 0.1, 0.5), ...RED); put('box', trs(0, 1.205, 0.27, 0, 0, 0, 0.21, 0.07, 0.02), ...DARK); louvres(1.12, -0.7, 6, 0.022, 0.15, 0.55); if (own) put('box', trs(0, 1.0, tail + 0.16, 0, 0.2, 0, 1.2, 0.03, 0.26), ...RED);        // the snorkel, and a flap that lifts a little
      } else {
        for (const s of [-1, 1]) { for (const m of lay(0.44, 1.97, 0.72, 1.68, 0.15, s, 0.004)) box(m, 0.08, 0.09, 0.11, -2); for (const m of lay(0.44, 1.93, 0.71, 1.65, 0.026, s, 0.012)) box(m, ...LAMP); for (const m of lay(0.64, 1.82, 0.71, 1.75, 0.05, s, 0.012)) box(m, ...LAMP); }
        slit(0.55, 0.8, tail - 0.01, 0, 0.56, 0.03, TAIL); slit(0.8, 0.72, tail - 0.01, 0, 0.03, 0.18, TAIL); pipe(0, 0.7, tail - 0.04, 0.1); louvres(1.13, -0.85, 5, 0.026, 0.16, 0.5);
        strip(0, 0.5, 1.4, 1.95, CARBON); gt(1.24, 0.86);
      }
    } else {
      popup(0.52, 0.665, 1.78);
      put('box', trs(0, 0.73, tail - 0.005, 0, 0, 0, 1.44, 0.13, 0.07), ...TAIL); put('box', trs(0, 0.73, tail - 0.012, 0, 0, 0, 0.3, 0.14, 0.07), ...DARK);
      for (const s of [-1, 1]) { for (const m of gill(-0.5, -0.76, 0.62, 0.12, 0.3, s)) box(m, ...DARK); pipe(s * 0.12, 0.32, tail - 0.05, 0.07); }
      strip(0, 0.5, 1.3, 1.95, CARBON); gt(1.24, 0.8); plate(0.52, tail);
    }
  } else if (M.bed) {                                    // the slammed pickups: a load bed with a tailgate, and a face each
    const LINER = [0.03, 0.03, 0.034], RUBY = TAIL, F = id === 'f150', bt = M.bed[2], bw = wide(-1.5), rail = topAt(-1.5), GLASS = [0.02, 0.028, 0.038, -2];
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
        for (const m of patch(0.5, 0.77, 0.78, 0.22, 1, s, 0.012)) box(m, 0.08, 0.09, 0.11, -2); for (const [x, r] of [[0.57, 0.062], [0.69, 0.068]]) put('sphere', trs(s * x, 0.785, skinZ(x, 0.78, 1) + 0.028, 0, 0, 0, r, r, 0.024), ...LAMP); for (const m of patch(0.745, 0.785, 0.79, 0.18, 1, s, 0.022)) box(m, ...AMBER);
        for (const m of patch(0, 0.4, 0.42, 0.14, 1, s, 0.006)) box(m, ...DARK); put('cyl', trs(s * 0.58, 0.42, skinZ(0.58, 0.42, 1) + 0.006, 0, flat, 0, 0.085, 0.03, 0.085), ...DARK); put('cyl', trs(s * 0.58, 0.42, skinZ(0.58, 0.42, 1) + 0.022, 0, flat, 0, 0.068, 0.03, 0.068), ...LAMP);
        for (const m of lay(0.2, 1.75, 0.5, 1.7, 0.07, s, 0.004)) box(m, ...DARK);
      }
      put('sphere', trs(0, 0.77, nose + 0.02, 0, 0, 0, 0.12, 0.05, 0.02), 0.02, 0.07, 0.34, -2); put('sphere', trs(0, 0.79, tail - 0.012, 0, 0, 0, 0.12, 0.05, 0.02), 0.02, 0.07, 0.34, -2);
      for (const y of [0.24]) for (const z of [-0.62, -0.74]) { put('cyl', trs(-(wide(-0.7) + 0.02), y, z, 0, 0, flat, 0.042, 0.12, 0.042), ...CHROME); put('cyl', trs(-(wide(-0.7) + 0.024), y, z, 0, 0, flat, 0.032, 0.12, 0.032), 0.02, 0.02, 0.03); tips.push([-(wide(-0.7) + 0.09), y, z, 0.045, -0.9]); }
    } else {                                             // SRT-10: the big crosshair grille, a scoop, high lamps, and a pipe out each side at the back
      for (const s of [-1, 1]) {
        for (const m of patch(0, 0.45, 0.79, 0.38, 1, s, 0.006)) box(m, ...DARK); for (const y of [0.6, 0.975]) for (const m of patch(0, 0.47, y, 0.045, 1, s, 0.022)) box(m, ...RED); for (const m of patch(0.43, 0.48, 0.79, 0.4, 1, s, 0.022)) box(m, ...RED);
        for (const m of patch(0, 0.45, 0.79, 0.065, 1, s, 0.024)) box(m, ...RED); if (near) for (const y of [0.66, 0.7, 0.88, 0.92]) for (const m of patch(0.04, 0.43, y, 0.008, 1, s, 0.012)) box(m, 0.22, 0.22, 0.24);
        for (const m of patch(0.54, 0.79, 0.78, 0.2, 1, s, 0.016)) box(m, 0.08, 0.09, 0.11, -2); for (const [x, r] of [[0.6, 0.066], [0.73, 0.054]]) put('sphere', trs(s * x, 0.785, skinZ(x, 0.77, 1) + 0.028, 0, 0, 0, r, r, 0.024), ...LAMP); for (const m of patch(0.57, 0.77, 0.7, 0.03, 1, s, 0.024)) box(m, ...AMBER);
        for (const m of patch(0, 0.5, 0.4, 0.17, 1, s, 0.006)) box(m, ...DARK); for (const m of patch(0.57, 0.78, 0.4, 0.14, 1, s, 0.006)) box(m, ...DARK); put('cyl', trs(s * 0.67, 0.4, skinZ(0.67, 0.4, 1) + 0.028, 0, flat, 0, 0.05, 0.03, 0.05), ...LAMP);
        pipe(s * 0.6, 0.31, tail - 0.03, 0.062);
      }
      for (const m of patch(0, 0.035, 0.79, 0.38, 1, 1, 0.024)) box(m, ...RED); for (const m of patch(0, 0.035, 0.79, 0.38, 1, -1, 0.024)) box(m, ...RED);
      { const y = topAt(1.42); put('soft', trs(0, y + 0.03, 1.4, 0, 0.02, 0, 0.62, 0.075, 0.72), ...RED); put('box', trs(0, y + 0.035, 1.762, 0, 0, 0, 0.52, 0.042, 0.012), ...DARK); }
      put('sphere', trs(0, 0.82, tail - 0.012, 0, 0, 0, 0.055, 0.065, 0.02), ...CHROME); put('box', trs(0.5, 0.68, tail - 0.012, 0, 0, 0, 0.3, 0.05, 0.012), 0.7, 0.03, 0.04, -2);
    }
    plate(0.43, tail - 0.055);
  } else if (M.kit === 'muscle') {
    const INK = car.paint[0] === 'black' ? [0.88, 0.89, 0.9] : [0.03, 0.03, 0.035], WHITE = car.paint[0] === 'white' || car.paint[0] === 'silver' ? INK : [0.9, 0.9, 0.92];
    const lampAt = (x, y, r) => { for (const s of [-1, 1]) { put('cyl', trs(s * x, y, nose + 0.02, 0, flat, 0, r * 1.18, 0.05, r * 1.18), ...CHROME); put('cyl', trs(s * x, y, nose + 0.03, 0, flat, 0, r, 0.05, r), ...LAMP); } };
    const bumper = (y, z, w) => put('box', trs(0, y, z, 0, 0, 0, w, 0.1, 0.1), ...CHROME);
    if (id !== 'transam') put('box', trs(0, 0.61, nose - 0.01, 0, 0, 0, 1.56, 0.25, 0.07), ...DARK); put('box', trs(0, 0.7, tail - 0.005, 0, 0, 0, 1.6, 0.24, 0.05), ...DARK); if (id !== 'transam' && id !== 'gnx') bumper(0.5, tail - 0.03, 1.74);
    for (const s of [-1, 1]) {                           // chromed side pipes
      put('cyl', trs(s * (wide(0) + 0.045), 0.25, -0.02, 0, flat, 0, 0.055, 1.75, 0.055), ...CHROME); put('cyl', trs(s * (wide(0) + 0.045), 0.25, -0.9, 0, flat, 0, 0.042, 0.03, 0.042), 0.02, 0.02, 0.03); tips.push([s * (wide(0) + 0.045), 0.25, -0.91, 0.05, s * 0.35]);
      pipe(s * 0.52, 0.33, tail - 0.04, 0.055);
    }
    plate(0.6, tail - 0.04);
    const Y = topAt(1.15);
    if (id === 'charger') {                              // hidden headlights, a blower through the bonnet, bumblebee stripe
      if (lit) { lampAt(0.68, 0.61, 0.085); lampAt(0.49, 0.61, 0.085); }
      for (const y of [0.76, 0.45]) put('box', trs(0, y, nose + 0.02, 0, 0, 0, 1.72, 0.06, 0.08), ...CHROME); for (const s of [-1, 1]) put('box', trs(s * 0.84, 0.605, nose + 0.01, 0, 0, 0, 0.06, 0.36, 0.08), ...CHROME);
      for (const s of [-1, 1]) { put('box', trs(s * 0.46, 0.7, tail - 0.03, 0, 0, 0, 0.66, 0.11, 0.04), ...TAIL); put('box', trs(s * (wide(-1.98) + 0.003), 0.68, -2.1, 0, 0, 0, 0.012, 0.56, 0.2), ...INK); }
      strip(0, 1.6, -2.2, -2.13, INK);
    } else if (id === 'camaro') {                        // twin stripes nose to tail
      lampAt(0.64, 0.62, 0.1); bumper(0.47, nose + 0.03, 1.72); put('box', trs(0, 0.62, nose + 0.03, 0, 0, 0, 0.17, 0.08, 0.02), ...CHROME);
      for (const x of [-0.24, 0.24]) { strip(x, 0.25, 0.9, nose - 0.02, WHITE); strip(x, 0.25, tail + 0.04, -1.6, WHITE); roofStrip(x, 0.25, -0.84, 0.17, WHITE); }
      put('box', trs(0, Y + 0.05, 1.3, 0, 0.05, 0, 0.62, 0.09, 0.9), ...RED); put('box', trs(0, Y + 0.05, 1.76, 0, 0, 0, 0.54, 0.05, 0.03), ...DARK);
      for (const s of [-1, 1]) for (const x of [0.43, 0.66]) put('box', trs(s * x, 0.71, tail - 0.025, 0, 0, 0, 0.18, 0.13, 0.04), ...TAIL);
      put('box', trs(0, 1.03, tail + 0.12, 0, -0.35, 0, 1.6, 0.04, 0.2), ...RED);
    } else if (id === 'cuda') {                          // shaker scoop, fender gills, billboard on the flanks
      lampAt(0.7, 0.62, 0.085); lampAt(0.5, 0.62, 0.085); bumper(0.46, nose + 0.03, 1.78); for (let i = -3; i < 4; i++) put('box', trs(i * 0.11, 0.62, nose + 0.03, 0, 0, 0, 0.018, 0.2, 0.03), 0.7, 0.72, 0.75, -2);
      put('box', trs(0, Y + 0.08, 1.2, 0, 0.03, 0, 0.56, 0.16, 0.7), ...INK); for (const x of [-0.14, 0.14]) put('box', trs(x, Y + 0.09, 1.555, 0, 0, 0, 0.22, 0.09, 0.02), 0.75, 0.06, 0.05);
      for (const s of [-1, 1]) {
        for (let i = 0; i < 4; i++) put('box', trs(s * 0.937, 0.63, 0.84 - i * 0.075, 0, 0.25, 0, 0.012, 0.17, 0.035), ...DARK);
        put('box', trs(s * (wide(-0.95) + 0.002), 0.64, -0.62, 0, 0, 0, 0.03, 0.3, 0.75), ...INK); put('box', trs(s * 0.52, 0.71, tail - 0.025, 0, 0, 0, 0.5, 0.12, 0.04), ...TAIL);
      }
      put('box', trs(0, 1.09, tail + 0.18, 0, -0.12, 0, 1.6, 0.035, 0.26), ...INK); for (const s of [-1, 1]) put('box', trs(s * 0.5, 1.02, tail + 0.2, 0, 0, 0, 0.05, 0.13, 0.16), ...INK);
    } else if (id === 'transam') {                       // black and gold, with the big bird across the bonnet
      const GILT = [0.9, 0.62, 0.14, -2]; for (const s of [-1, 1]) { put('box', trs(s * 0.42, 0.53, nose + 0.005, 0, 0.1, 0, 0.6, 0.17, 0.06), ...DARK); for (const x of [0.6, 0.4]) put('box', trs(s * x, 0.54, nose + 0.03, 0, 0.1, 0, 0.17, 0.11, 0.05), ...LAMP); put('box', trs(s * 0.46, 0.7, tail - 0.025, 0, 0, 0, 0.74, 0.14, 0.04), ...TAIL); put('box', trs(s * (wide(0.75) + 0.002), 0.62, 0.72, 0, 0.3, 0, 0.014, 0.16, 0.1), ...GILT); }
      for (const y of [0.69, 0.82]) band(y, 0.012, -0.76, 0.85, GILT); put('box', trs(0, 1.04, tail + 0.12, 0, 0.3, 0, 1.72, 0.05, 0.24), ...RED); put('box', trs(0, 1.068, tail + 0.14, 0, 0.3, 0, 1.5, 0.01, 0.015), ...GILT);
      const by = z => topAt(z) + 0.022, feather = (x, z, yaw, l, w = 0.045) => put('box', trs(x, by(z), z, yaw, 0.08, 0, w, 0.012, l), ...GILT); feather(0, 1.82, 0, 0.36, 0.1); feather(0, 2.04, 0.4, 0.12, 0.07);
      for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) feather(s * (0.14 + i * 0.075), 1.9 - i * 0.035, s * (0.25 + i * 0.13), 0.3 - i * 0.015); for (let i = 0; i < 3; i++) feather(s * (0.05 + i * 0.05), 1.6 - i * 0.01, s * -0.3 * i, 0.16, 0.035); }
      for (const s of [-1, 1]) for (const x of [0.32]) { roofStrip(s * x, 0.02, -0.74, 0.14, GILT); }
    } else if (id === 'gnx') {                           // the Darth Vader car: all black, square as a brick, one very large turbo
      for (const s of [-1, 1]) { for (const x of [0.66, 0.45]) put('box', trs(s * x, 0.66, nose + 0.02, 0, 0, 0, 0.19, 0.13, 0.05), ...LAMP); put('box', trs(s * 0.56, 0.7, tail - 0.03, 0, 0, 0, 0.5, 0.18, 0.04), ...TAIL); for (let i = 0; i < 4; i++) put('box', trs(s * (wide(0.82) + 0.003), 0.7, 0.9 - i * 0.06, 0, 0.2, 0, 0.012, 0.13, 0.03), ...DARK); }
      for (let i = -5; i < 6; i++) put('box', trs(i * 0.055, 0.63, nose + 0.03, 0, 0, 0, 0.014, 0.22, 0.03), 0.35, 0.36, 0.4, -2); put('box', trs(0, 0.44, nose + 0.02, 0, 0, 0, 1.72, 0.12, 0.1), 0.03, 0.03, 0.035); put('box', trs(0, 0.5, tail - 0.03, 0, 0, 0, 1.72, 0.12, 0.1), 0.03, 0.03, 0.035);
      put('box', trs(0, Y + 0.04, 1.4, 0, 0.03, 0, 0.62, 0.08, 1.1), ...RED); put('box', trs(0, 1.05, tail + 0.14, 0, 0.15, 0, 1.66, 0.07, 0.2), ...RED);
    } else {                                             // Chevelle: fat stripes, cowl hood, lamps in the bumper
      lampAt(0.7, 0.65, 0.09); lampAt(0.49, 0.65, 0.09); bumper(0.48, nose + 0.03, 1.74); put('box', trs(0, 0.64, nose + 0.03, 0, 0, 0, 0.9, 0.025, 0.03), ...CHROME);
      put('box', trs(0, Y + 0.07, 1.25, 0, -0.06, 0, 0.8, 0.12, 0.95), ...RED); for (const x of [-0.26, 0.26]) { strip(x, 0.3, 1.72, nose - 0.02, INK); put('box', trs(x, Y + 0.133, 1.25, 0, -0.06, 0, 0.27, 0.014, 0.96), ...INK); strip(x, 0.3, tail + 0.04, -1.74, INK); roofStrip(x, 0.27, -0.92, 0.13, INK); }
      for (const s of [-1, 1]) put('box', trs(s * 0.58, 0.51, tail - 0.075, 0, 0, 0, 0.42, 0.075, 0.03), ...TAIL);
    }
  } else if (id === 'vette') {
    for (const s of [-1, 1]) {
      // Fixed headlights under long clear covers: the C6 was the first Corvette in decades without pop-ups
      put('sphere', trs(s * 0.63, 0.7, 1.86, s * 0.3, 0.42, s * -0.2, 0.13, 0.05, 0.25), 0.1, 0.12, 0.16, -2);
      for (const [x, z] of [[0.66, 1.8], [0.6, 1.97]]) put('sphere', trs(s * x, z > 1.9 ? 0.685 : 0.745, z, 0, 0, 0, 0.055), ...LAMP);
      for (const x of [0.055, 0.17]) pipe(s * x, 0.36, -2.2, 0.05);
      put('box', trs(s * 0.893, 0.56, 0.76, 0, 0.3, 0, 0.03, 0.24, 0.12), ...DARK);        // side gills
      put('box', trs(s * 0.88, 0.56, 0.5, 0, 0.12, 0, 0.008, 0.56, 0.01), 0.2, 0.01, 0.015); put('box', trs(s * 0.892, 0.56, -0.62, 0, -0.1, 0, 0.008, 0.6, 0.01), 0.2, 0.01, 0.015);
    }
    lamps([0.36, 0.61], 0.7, -2.18, 0.08);
    put('box', trs(0, 0.37, 2.215, 0, 0, 0, 0.74, 0.11, 0.09), 0.02, 0.02, 0.03); put('box', trs(0, 0.19, 1.98, 0, 0, 0, 1.3, 0.03, 0.36), 0.04, 0.04, 0.05);
    put('box', trs(0, 0.36, -2.13, 0, 0, 0, 1.0, 0.14, 0.13), 0.04, 0.04, 0.05); put('box', trs(0, 0.56, -2.205, 0, 0, 0, 0.34, 0.13, 0.02), 0.95, 0.85, 0.3);
  } else if (id === 'mustang') {                         // Boss 302: wide black mouth, hockey-stick stripes, matt bonnet
    const INK = car.paint[0] === 'black' ? [0.85, 0.86, 0.88] : [0.03, 0.03, 0.035];
    put('box', trs(0, 0.63, 2.4, 0, 0, 0, 1.5, 0.23, 0.06), ...DARK); put('box', trs(0, 0.44, 2.43, 0, 0, 0, 1.7, 0.09, 0.09), ...CHROME); put('box', trs(0, 0.5, -2.32, 0, 0, 0, 1.68, 0.1, 0.09), ...CHROME);
    put('box', trs(0, 0.957, 1.62, 0, 0.025, 0, 0.86, 0.016, 1.15), ...INK); put('box', trs(0, 1.0, 1.2, 0, 0.05, 0, 0.46, 0.09, 0.5), ...INK);        // bonnet scoop
    put('box', trs(0, 0.64, 2.435, 0, 0, 0, 0.13, 0.07, 0.02), ...CHROME);
    for (const s of [-1, 1]) {
      for (const [x, r] of [[0.68, 0.095], [0.48, 0.07]]) { put('cyl', trs(s * x, 0.64, 2.42, 0, flat, 0, r * 1.15, 0.05, r * 1.15), ...CHROME); put('cyl', trs(s * x, 0.64, 2.43, 0, flat, 0, r, 0.05, r), ...LAMP); }
      put('box', trs(s * 0.899, 0.78, 0.35, 0, 0, 0, 0.016, 0.07, 1.9), ...INK); put('box', trs(s * 0.902, 0.62, 1.02, 0, 0, 0, 0.016, 0.36, 0.13), ...INK);
      for (const x of [0.4, 0.53, 0.66]) put('box', trs(s * x, 0.7, -2.295, 0, 0, 0, 0.09, 0.2, 0.05), ...TAIL);
      pipe(s * 0.5, 0.33, -2.25, 0.045);
      for (let i = 0; i < 5; i++) put('box', trs(s * 0.36, 1.27 - i * 0.056 + 0.02, -1.13 - i * 0.17, 0, -0.26, 0, 0.8, 0.015, 0.1), 0.02, 0.02, 0.025);     // louvres
    }
    put('box', trs(0, 0.7, -2.29, 0, 0, 0, 1.56, 0.26, 0.03), ...DARK); wing(1.12, -2.1, 0.72, 0.22, 0.55); plate(0.62, -2.33);
  } else if (id === 'supra') {
    for (const s of [-1, 1]) {
      put('sphere', trs(s * 0.62, 0.66, 1.98, s * 0.35, 0.5, s * -0.2, 0.17, 0.05, 0.21), 0.1, 0.12, 0.16, -2);
      for (const [x, z] of [[0.68, 1.95], [0.55, 2.06]]) put('sphere', trs(s * x, z > 2 ? 0.665 : 0.7, z, 0, 0, 0, 0.058), ...LAMP);
      put('box', trs(s * 0.885, 0.42, 0.72, 0, 0, 0, 0.02, 0.12, 0.2), ...DARK);
    }
    lamps([0.32, 0.47, 0.62], 0.72, -2.205, 0.066);
    for (const s of [-1, 1]) for (const m of patch(0.54, 0.64, 0.36, 0.12, 1, s, 0.01)) box(m, ...DARK);
    // The hoop wing
    if (own) put('box', trs(0, 1.36, -1.95, 0, -0.12, 0, 1.3, 0.04, 0.27), ...RED); if (own) for (const s of [-1, 1]) { put('cyl', between([s * 0.64, 1.35, -1.95], [s * 0.78, 1.18, -1.93], 0.04), ...RED); put('cyl', between([s * 0.78, 1.18, -1.93], [s * 0.74, 0.9, -1.88], 0.04), ...RED); }
    pipe(0.52, 0.36, -2.2, 0.09); plate(0.55, -2.2);
  } else if (id === 'rx7') {
    const up = lit ? 1 : 0;                              // pop-ups wake up when you get in
    for (const s of [-1, 1]) {
      put('box', trs(s * 0.58, 0.7 + up * 0.1, 1.72, 0, up ? 0.05 : 0.24, 0, 0.3, up ? 0.15 : 0.03, 0.24), ...RED);
      if (up) put('box', trs(s * 0.58, 0.8, 1.85, 0, 0, 0, 0.24, 0.1, 0.02), ...LAMP);
      put('sphere', trs(s * 0.58, 0.42, 2.06, s * 0.5, 0, 0, 0.12, 0.05, 0.05), ...AMBER); put('box', trs(s * 0.855, 0.6, 0.72, 0, 0.3, 0, 0.02, 0.2, 0.09), ...DARK);
    }
    put('box', trs(0, 0.69, -2.07, 0, 0, 0, 1.36, 0.17, 0.09), 0.09, 0.012, 0.018, -2); lamps([0.42, 0.57], 0.69, -2.1, 0.056);
    wing(1.08, -1.86, 0.62, 0.22, 0.45); pipe(0.5, 0.35, -2.08, 0.08); plate(0.5, -2.1);
  } else if (id === 'skyline') {
    for (const s of [-1, 1]) {
      put('box', trs(s * 0.63, 0.74, 2.17, s * 0.22, 0.25, 0, 0.36, 0.13, 0.16), 0.1, 0.12, 0.16, -2); for (const x of [0.7, 0.55]) put('sphere', trs(s * x, 0.745, x > 0.6 ? 2.21 : 2.245, 0, 0, 0, 0.058), ...LAMP);
      put('box', trs(s * 0.66, 0.36, 2.23, s * 0.3, 0, 0, 0.22, 0.12, 0.08), ...DARK); put('box', trs(s * 0.3, 0.92, 1.35, 0, 0.05, 0, 0.12, 0.03, 0.4), ...RED);
    }
    put('box', trs(0, 0.37, 2.285, 0, 0, 0, 0.96, 0.24, 0.06), 0.02, 0.02, 0.03); put('box', trs(0, 0.37, 2.3, 0, 0, 0, 0.8, 0.17, 0.05), 0.5, 0.53, 0.57, -2); put('box', trs(0, 0.69, 2.27, 0, 0.2, 0, 0.7, 0.05, 0.08), ...DARK); put('box', trs(0, 0.2, 2.2, 0, 0, 0, 1.55, 0.03, 0.3), ...DARK);
    lamps([0.4, 0.66], 0.77, -2.26, 0.098); put('box', trs(0, 0.77, -2.27, 0, 0, 0, 0.2, 0.05, 0.02), ...CHROME); wing(1.27, -2, 0.76, 0.27, 0.6, 0.03);
    put('box', trs(0, 0.3, -2.22, 0, 0, 0, 1.3, 0.13, 0.1), ...DARK); pipe(0.55, 0.36, -2.28, 0.085); plate(0.55, -2.29);
  } else if (id === 'mk4r32') {                         // three deep mouths in the bumper, smoked lamps, a pipe each side and the badge
    const MESH = [0.014, 0.014, 0.017], SILVER = [0.62, 0.64, 0.68, -2], RUBY = [TAIL[0] * 0.7, TAIL[1] * 0.7, TAIL[2] * 0.7, TAIL[3]];
    for (const s of [-1, 1]) {
      for (const m of patch(0.42, 0.75, 0.705, 0.17, 1, s, 0.008)) box(m, 0.05, 0.055, 0.07, -2); for (const [x, q] of [[0.63, 0.066], [0.49, 0.056]]) { const z = skinZ(x, 0.71, 1); put('cyl', trs(s * x, 0.71, z + 0.015, s * 0.2, flat, 0, q * 1.18, 0.03, q * 1.18), ...SILVER); put('cyl', trs(s * x, 0.71, z + 0.02, s * 0.2, flat, 0, q, 0.03, q), ...LAMP); }
      for (const m of patch(0, 0.41, 0.71, 0.12, 1, s, 0.006)) box(m, ...MESH); for (const y of [0.685, 0.735]) for (const m of patch(0, 0.4, y, 0.012, 1, s, 0.014)) box(m, ...SILVER);
      for (const m of patch(0, 0.4, 0.4, 0.19, 1, s, 0.004)) box(m, ...MESH); for (const m of patch(0.47, 0.74, 0.4, 0.17, 1, s, 0.004)) box(m, ...MESH); for (const y of [0.36, 0.43]) { for (const m of patch(0, 0.39, y, 0.01, 1, s, 0.01)) box(m, 0.1, 0.1, 0.115); for (const m of patch(0.48, 0.73, y, 0.01, 1, s, 0.01)) box(m, 0.1, 0.1, 0.115); }
      for (const m of patch(0, 0.76, 0.25, 0.05, 1, s, 0.03)) box(m, ...RED); put('box', trs(s * (wide(0) + 0.022), 0.235, 0, 0, 0, s * 0.12, 0.06, 0.09, 1.75), ...RED);        // chin and skirts in body colour
      put('box', trs(s * 0.745, 0.85, -1.965, 0, 0.08, 0, 0.17, 0.3, 0.08), ...RUBY); put('box', trs(s * 0.745, 0.83, -1.995, 0, 0.08, 0, 0.13, 0.06, 0.04), 0.42, 0.36, 0.36, 0.1); put('box', trs(s * (wide(0) + 0.002), 0.5, 0, 0, 0, 0, 0.02, 0.04, 1.6), ...RED);
      pipe(s * 0.52, 0.29, tail - 0.045, 0.052);
    }
    put('cyl', trs(0, 0.71, nose + 0.012, 0, flat, 0, 0.066, 0.03, 0.066), ...CHROME); put('cyl', trs(0, 0.885, -2.0, 0, flat, 0, 0.052, 0.04, 0.052), ...CHROME); put('box', trs(0.45, 0.9, -1.975, 0, 0, 0, 0.17, 0.045, 0.02), ...CHROME); put('box', trs(0.38, 0.9, -1.982, 0, 0, 0, 0.045, 0.045, 0.02), 0.03, 0.1, 0.5);
    put('box', trs(0.27, 0.71, nose + 0.01, 0, 0, 0, 0.09, 0.045, 0.02), ...CHROME); put('box', trs(0, 1.385, -1.63, 0, 0.02, 0, 1.2, 0.035, 0.22), ...RED); put('box', trs(0, 0.33, tail - 0.012, 0, 0, 0, 1.26, 0.11, 0.05), ...MESH); plate(0.66, -2.025);
  } else {
    for (const s of [-1, 1]) {
      put('box', trs(s * 0.6, 0.73, 2.0, s * 0.24, 0.16, 0, 0.34, 0.19, 0.1), 0.12, 0.14, 0.18, -2); put('cyl', trs(s * 0.65, 0.735, 2.035, 0, flat, 0, 0.08, 0.05, 0.08), ...LAMP); put('cyl', trs(s * 0.5, 0.735, 2.065, 0, flat, 0, 0.065, 0.05, 0.065), ...LAMP);
      put('box', trs(s * 0.745, 0.85, -1.955, 0, 0.08, 0, 0.17, 0.3, 0.08), ...TAIL); put('box', trs(s * 0.745, 0.83, -1.985, 0, 0.08, 0, 0.13, 0.07, 0.04), 0.9, 0.85, 0.82, 0.2);
      put('box', trs(s * 0.862, 0.5, 0, 0, 0, 0, 0.02, 0.05, 1.7), ...DARK); put('box', trs(s * 0.55, 0.38, 2.075, s * 0.2, 0, 0, 0.26, 0.09, 0.05), ...DARK);
    }
    put('box', trs(0, 0.72, 2.045, 0, 0.12, 0, 0.72, 0.13, 0.08), ...DARK); put('cyl', trs(0, 0.725, 2.09, 0, flat, 0, 0.07, 0.03, 0.07), ...CHROME); put('box', trs(0, 0.36, 2.1, 0, 0, 0, 0.6, 0.12, 0.05), ...DARK);
    put('cyl', trs(0, 0.99, -1.945, 0, flat, 0, 0.055, 0.04, 0.055), ...CHROME); put('box', trs(0.44, 0.9, -1.965, 0, 0, 0, 0.2, 0.05, 0.02), ...CHROME); put('box', trs(0.49, 0.9, -1.972, 0, 0, 0, 0.05, 0.05, 0.02), 0.8, 0.05, 0.05);      // the red I
    put('box', trs(0, 1.0, -1.93, 0, 0.55, 0, 1.24, 0.03, 0.08), ...DARK); put('cyl', trs(0, 1.58, -1.42, 0, -0.7, 0, 0.008, 0.35, 0.008), ...DARK); plate(0.66, -2.01);
    put('box', trs(0, 0.4, -2.0, 0, 0, 0, 1.5, 0.08, 0.05), ...DARK); pipe(-0.45, 0.28, -1.95, 0.03); pipe(-0.52, 0.28, -1.95, 0.03);
  }
  if (tips.length) M.tips = tips; burn();
  if (M.bed && !car.foe && TYPES.guntruck) { const q = car.wreck ? { gone: true } : gunPose(car); bedGun(shell, { type: 'guntruck', hp: 1, max: 1, yaw: car.yaw, ...q }, D, q.who ? { ...TYPES.guntruck, camo: [SUITS[(q.who.id - 1) % SUITS.length], ...TYPES.guntruck.camo.slice(1)] } : TYPES.guntruck); }
}
const mineNow = () => me.driving ? car : null;
