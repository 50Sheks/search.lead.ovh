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
  const C = carKit(car, L, G, D, far), { M, id, shell, tips, burn, plain } = C;
  carPaint(C); carWheels(C);
  if (far) { burn(); return; }                           // a few pixels tall: paint, glass and wheels will do
  Object.assign(C, panelKit(C));
  carSides(C); if (!plain && !car.wreck) carInside(C);
  if (M.blower && id !== 'vette' && !M.bed) tallBlower(C);
  if (M.neon && M.cls === 'tuner' && !car.wreck) underglow(C);
  carFace(C); if (C.kit) bodykit(C); if (M.cls === 'rally' && (M.wide || M.body === 'super')) rallyKit(C); else if (M.wide || M.body === 'super') splitter(C);
  if (M.body === 'super' && id !== 'rwb') sideScoops(C);
  if (OWN_TRIM[id]) OWN_TRIM[id](C); else if (M.bed) pickup(C); else if (M.kit === 'muscle') muscle(C);
  if (tips.length) M.tips = tips; burn();
  if (M.bed && !car.foe && TYPES.guntruck) { const q = car.wreck ? { gone: true } : gunPose(car); bedGun(shell, { type: 'guntruck', hp: 1, max: 1, yaw: car.yaw, ...q }, D, q.who ? { ...TYPES.guntruck, camo: [SUITS[(q.who.id - 1) % SUITS.length], ...TYPES.guntruck.camo.slice(1)] } : TYPES.guntruck); }
}
// What a car is drawn with: where its parts go, and its colours
function carKit(car, L, G, D, far) {
  const M = MODELS[car.id], id = car.id, body = carFrame(car);
  const axle = mul(trs(car.x, car.y - car.sag, car.z, car.yaw, car.pitch - car.pop * 0.45, car.roll), mul(trs(0, 0.6, 0, 0, 0, car.flip), trs(0, -0.6, 0, 0, 0, 0, M.size || 1)));        // wheels stay on the road while the body moves about over them
  const shell = mul(body, trs(0, -M.low, 0));             // the body sits down over the wheels
  const flat = Math.PI / 2, RED = [...car.paint.slice(1), MAT.gloss], DARK = [0.03, 0.03, 0.04], CHROME = id === 'c5' ? [0.07, 0.072, 0.08, MAT.gloss] : [0.75, 0.78, 0.82, MAT.gloss], lit = car === mineNow();
  const plain = far || D === R.simple || !R.moving[id + 'Paint'];
  const put = (mesh, m, r, g, b, e = 0) => D[mesh === 'box' && near ? 'soft' : mesh].add(mul(shell, m), r, g, b, e);        // close to, no hard corners
  const LAMP = lit ? [0.95, 0.97, 1, 1] : [0.72, 0.75, 0.78, 0.12], TAIL = car.brake && lit ? [1, 0.2, 0.16, 1] : lit ? [0.62, 0.03, 0.04, 0.8] : [0.46, 0.015, 0.025, 0.22], AMBER = id === 'c5' ? [0.05, 0.03, 0.02, MAT.gloss] : [1, 0.5, 0.08, 0.3];
  const wide = z => M.at(z)[0];
  const GOLD = car.kit && !M.black ? [...KIT_RIMS[Math.floor(Math.abs(Math.sin((car.x0 ?? 0) * 7.7 + id.length + car.kit * 2.3) * 999)) % KIT_RIMS.length], MAT.gloss] : M.rim ? [...M.rim, MAT.gloss] : id === 'skyline' ? [0.62, 0.64, 0.68, MAT.gloss] : [0.8, 0.83, 0.88, MAT.gloss];
  const near = !far && D !== R.simple && hypot(car.x - me.x, car.z - me.z) < 28;
  const tips = [], burn = () => {
    const fire = 1 - (clock - (car.flameAt ?? -9)) * 11, jet = lit && car.juice > 0.05, pipes = exhausts(M), glow = 0.7 * Math.min(1, 2 / pipes.length); if (car.wreck) return;
    const flame = (k, tongues, rise) => { for (const [x, y, z, r, out, up] of pipes) { const fat = clamp(r / 0.075, 0.6, 1.35); for (const [at, l, w, ...col] of tongues) if (up) D.sphere.add(mul(shell, trs(x + out * at * k, y + at * k, z - at * 0.15 * k, 0, 0, -out, w * fat * k, l * k, w * fat * k)), ...col, 1); else D.sphere.add(mul(shell, trs(x + out * at * k, y + at * rise, z - at * k, -out, 0, 0, w * fat * k, w * fat * k, l * k)), ...col, 1); } };
    const shine = (k, w, h, l, back, ...c) => { for (const [x, y, z, , out, up] of pipes) if (up) G.sphere.add(mul(shell, trs(x + out * back * k, y + back * k, z, 0, 0, -out, w * k, l * k, h * k)), ...c, glow); else G.sphere.add(mul(shell, trs(x + out * back * k, y + 0.02, z - back * k, 0, 0, 0, w * k, h * k, l * k)), ...c, glow); };
    // Solid tongues, as light alone wouldn't show against snow: white-hot at the pipe, then orange, breaking up into red
    if (fire > 0) { const k = fire * (car.flameBig || 1); flame(k, [[0.2, 0.26, 0.1, 1, 0.93, 0.6], [0.52, 0.42, 0.15, 1, 0.55, 0.06], [1, 0.36, 0.1, 0.95, 0.2, 0.03]], 0.05); shine(k, 0.55, 0.45, 0.95, 0.5, 1, 0.4, 0.1); }
    if (jet) { const k = car.juice * rand(0.85, 1.15); flame(k, [[0.24, 0.3, 0.12, 0.9, 0.97, 1], [0.7, 0.55, 0.13, 0.25, 0.62, 1], [1.35, 0.55, 0.07, 0.2, 0.25, 1]], 0.04); shine(k, 0.6, 0.5, 1.4, 0.7, 0.2, 0.5, 1); }        // nitrous burns blue, in one long steady jet
  };
  return { car, L, G, D, far, M, id, body, axle, shell, flat, RED, DARK, CHROME, lit, plain, put, LAMP, TAIL, AMBER, wide, GOLD, near, tips, burn };
}
function carPaint({ car, L, M, id, shell, RED, plain }) {
  const lod = plain ? 'Far' : ''; L[id + 'Paint' + lod].add(shell, ...RED); if (M.black && !car.wreck) L[id + 'Glass' + lod].add(shell, 0.008, 0.009, 0.012, plain ? MAT.gloss : MAT.tinted); else if (plain) L[id + 'GlassFar'].add(shell, 0.035, 0.05, 0.075, MAT.gloss); else if (!car.wreck) L[id + 'Glass'].add(shell, 0.03, 0.045, 0.06, MAT.glass);
  if (!plain) L[id + 'Trim'].add(shell, 0.016, 0.017, 0.02);
}
// And once you're near enough to see them: ways to lay things along its curves, and the parts that several cars share
function panelKit({ car, D, M, id, shell, flat, RED, DARK, CHROME, lit, plain, put, LAMP, TAIL, AMBER, wide, near, tips }) {
  const c0 = M.cabin[0], rf = M.cabin[2];
  // Yellow plate with its own made-up number
  const plate = (y, z) => { z = Math.min(z, M.shell[0][0] - 0.006) + M.face(0.2, y, -1) - M.shell[0][0]; put('box', trs(0, y, z, 0, 0, 0, 0.5, 0.12, 0.02), 0.95, 0.85, 0.3); if (near) for (let i = 0; i < 7; i++) { const n = (id.charCodeAt(i % id.length) * 7 + i * 5) % 4, x = -0.185 + i * 0.058 + (i > 3 ? 0.02 : 0); put('box', trs(x - 0.013, y, z - 0.011, 0, 0, 0, 0.008, 0.07, 0.004), ...DARK); if (n) put('box', trs(x + 0.013, y + (n === 2 ? 0.018 : 0), z - 0.011, 0, 0, 0, 0.008, n === 2 ? 0.035 : 0.07, 0.004), ...DARK); for (const q of [-1, 0, 1]) if ((n + q) % 3) put('box', trs(x, y + q * 0.031, z - 0.011, 0, 0, 0, 0.032, 0.008, 0.004), ...DARK); } };
  const pipe = (x, y, z, r) => { z += M.face(x, y, -1) - M.shell[0][0]; tips.push([x, y, z - 0.09, r, 0]); z += 0.045; put('cyl', trs(x, y, z, 0, flat, 0, r, 0.18, r), ...CHROME); put('cyl', trs(x, y, z - 0.005, 0, flat, 0, r * 0.8, 0.18, r * 0.8), 0.02, 0.02, 0.03); };
  const wing = (y, z, w, chord, legs, up = 0) => { if (car.kit) return; put('box', trs(0, y, z, 0, -0.1, 0, w * 2, 0.035, chord), ...RED); for (const s of [-1, 1]) { put('box', trs(s * legs, y - 0.12, z + 0.03, 0, 0.2, 0, 0.04, 0.26, chord * 0.6), ...RED); put('box', trs(s * w, y - up, z, 0, 0, 0, 0.03, 0.09 + up * 2, chord), ...RED); } };
  // A stripe laid along the top of the car, following its curves
  const strip = (x, w, from, to, c) => {
    const h = z => { if (plain) return M.at(z)[3] + 0.013; const q = M.form(z); return q.over(Math.min(1, Math.max(0, Math.abs(x) - w * 0.3) / q.w)) + 0.005; }, n = Math.max(1, Math.ceil(Math.abs(to - from) / (plain ? 0.5 : 0.09))), line = Array.from({ length: n + 1 }, (_, i) => { const z = lerp(from, to, i / n); const y = h(z); return [M.bend(x, y, z), y]; });
    for (let i = 1; i < line.length; i++) { const [z0, y0] = line[i - 1], [z1, y1] = line[i], l = hypot(z1 - z0, y1 - y0); put('box', trs(x, (y0 + y1) / 2, (z0 + z1) / 2, 0, -Math.atan2(y1 - y0, z1 - z0), 0, w, 0.014, l + 0.012), ...c); }
  };
  // The same over the roof
  const roofStrip = (x, w, from, to, c) => {
    const n = plain ? 1 : 7, h = z => { const q = M.roofAt(z); return q[2] + 0.022 * (1 - (x / q[1]) ** 2) + 0.016; };
    for (let i = 0; i < n; i++) { const z0 = lerp(from, to, i / n), z1 = lerp(from, to, (i + 1) / n), y0 = h(z0), y1 = h(z1); put('box', trs(x, (y0 + y1) / 2, (z0 + z1) / 2, 0, -Math.atan2(y1 - y0, z1 - z0), -Math.atan(0.044 * x / 0.3), w, 0.01, hypot(z1 - z0, y1 - y0) + 0.01), ...c); }
  };
  const nose = M.shell[M.shell.length - 1][0], tail = M.shell[0][0], topAt = z => M.at(z)[3];
  // Where the front (end 1) or back (end -1) of the body is, so far across and so high up
  const skinZ = M.face;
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
    return trs(s * x, on(x, z) + lift, M.bend(x, on(x, z), z), s * Math.atan2(az - bz, bx - ax), Math.atan2(on(x, z - 0.05) - on(x, z + 0.05), 0.1), -s * Math.atan2(on(ax, z) - on(bx, z), bx - ax), hypot(bx - ax, bz - az) + 0.012, 0.02, d);
  }));
  // The same down the side, h0 deep at the front growing to h1 at the back: the mouth of an air intake
  const gill = (z0, z1, y, h0, h1, s) => kept(`g${z0},${z1},${y},${h0},${s},${plain}`, () => Array.from({ length: plain ? 5 : 18 }, (_, i, n = plain ? 5 : 18) => { const a = lerp(z0, z1, i / n), b = lerp(z0, z1, (i + 1) / n), p = M.form(a).x(y), q = M.form(b).x(y); return trs(s * ((p + q) / 2 - 0.008), y, (a + b) / 2, s * Math.atan2(p - q, a - b), 0, 0, 0.03, lerp(h0, h1, (i + 0.5) / n), Math.abs(a - b) + 0.012); }));
  const kit = car.kit || 0, own = !kit || ['f40', 'jesko', 'rwb'].includes(id);        // a kit takes the car's usual wing off, unless it wouldn't be the same car without it
  // Big wing on uprights
  const CARBON = [0.05, 0.05, 0.058, MAT.carbon];
  const gt = (y, w, z = tail + 0.26, fit = own) => { if (!fit) return; put('box', trs(0, y, z, 0, -0.14, 0, w * 2, 0.03, 0.3), ...CARBON); for (const s of [-1, 1]) { put('box', trs(s * w, y - 0.03, z, 0, 0, 0, 0.02, 0.19, 0.36), ...CARBON); const y0 = topAt(z + 0.1) - 0.02; put('box', trs(s * 0.42, (y0 + y) / 2, z + 0.07, 0, 0, 0, 0.025, y - y0, 0.13), ...(kit ? CARBON : CHROME)); } };
  // A low spoiler across the boot lid: how high off it, half width, depth
  const lip = (up, w, chord, c = RED, z = tail + chord / 2 + 0.03) => { if (own) put('soft', trs(0, topAt(z) + up, z, 0, 0.2, 0, w * 2, 0.035, chord), ...c); };
  // One on feet: the boot lid wing most of them left the factory with
  const bootWing = (up, w, chord, c = RED, z = tail + chord / 2 + 0.06) => { if (!own) return; const y = topAt(z) + up; put('soft', trs(0, y, z, 0, -0.06, 0, w * 2, 0.04, chord), ...c); for (const s of [-1, 1]) put('soft', trs(s * (w - 0.03), y - up / 2, z + 0.01, 0, 0.1, 0, 0.06, up + 0.03, chord * 0.85), ...c); };
  // A roots blower standing up through the bonnet, with a belt on the front and flaps that open with the throttle
  const blower = (z, y, k = 1) => {
    put('box', trs(0, y + 0.09 * k, z, 0, 0, 0, 0.4 * k, 0.2 * k, 0.62 * k), ...CHROME); for (let i = -2; i < 3; i++) put('box', trs(0, y + 0.1 * k, z + i * 0.11 * k, 0, 0, 0, 0.43 * k, 0.17 * k, 0.03), 0.4, 0.42, 0.46, MAT.gloss);
    put('box', trs(0, y + 0.03 * k, z + 0.36 * k, 0, 0, 0, 0.15 * k, 0.26 * k, 0.04), ...DARK); for (const [q, w] of [[0.12, 0.09], [-0.06, 0.07]]) put('cyl', mul(trs(0, y + q * k, z + 0.37 * k, 0, flat, 0), trs(0, 0, 0, clock * (car.revs || 0) * 40, 0, 0, w * k, 0.06, w * k)), ...CHROME);
    put('box', trs(0, y + 0.28 * k, z - 0.03, 0, -0.1, 0, 0.44 * k, 0.19 * k, 0.42 * k), ...CHROME); put('box', trs(0, y + 0.3 * k, z + 0.182 * k, 0, -0.1, 0, 0.38 * k, 0.11 * k, 0.01), ...DARK);
    const open = lit && car.gas > 0 ? 1.25 : 0.1; for (const x of [-0.125, 0, 0.125]) put('cyl', trs(x * k, y + 0.3 * k, z + 0.195 * k, 0, flat - open, 0, 0.055 * k, 0.012, 0.055 * k), 0.75, 0.06, 0.05);
  };
  // Lines along the doors that follow the curve of the body
  const band = (y, h, z0, z1, c) => { for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const a = lerp(z0, z1, i / 4), b = lerp(z0, z1, (i + 1) / 4), p = wide(a), q = wide(b); put('box', trs(s * ((p + q) / 2 + 0.003), y, (a + b) / 2, s * Math.atan2(q - p, b - a), 0, 0, 0.014, h, b - a + 0.01), ...c); } };
  const SMOKED = M.black ? car.brake && lit ? TAIL : [0.34, 0.012, 0.018, lit ? 0.55 : 0.14] : TAIL, FACE = { L: M.black ? [0.02, 0.021, 0.026, MAT.gloss] : [0.05, 0.056, 0.07, MAT.gloss], l: LAMP, T: SMOKED, H: M.black ? [0.045, 0.045, 0.052, MAT.gloss] : CHROME, A: AMBER };
  const popup = (x, y, z) => {                         // lamps that pop up when it's running. Shut, just a lid flush with the bonnet
    for (const s of [-1, 1]) if (lit) { put('box', trs(s * x, y + 0.086, z, 0, 0.05, 0, 0.32, 0.15, 0.22), ...RED); put('box', trs(s * x, y + 0.1, z + 0.115, 0, 0, 0, 0.26, 0.1, 0.02), ...LAMP); } else { for (const m of lay(x - 0.16, z, x + 0.16, z, 0.214, s, -0.0075)) box(m, ...DARK); for (const m of lay(x - 0.153, z, x + 0.153, z, 0.2, s, -0.003)) box(m, ...RED); }
  };
  const louvres = (y0, z0, n, dy, dz, w) => { for (let i = 0; i < n; i++) put('box', trs(0, y0 - i * dy, z0 - i * dz, 0, -0.2, 0, w, 0.018, 0.1), ...DARK); };
  const scoop = (w, h, l, z, lift = 0.02, c = RED) => { const y = topAt(z) + lift, a = Math.atan2(topAt(z - l / 2) - topAt(z + l / 2), l); put('soft', trs(0, y, z, 0, a, 0, w, h, l), ...c); put('box', trs(0, y - Math.sin(a) * l / 2 + 0.004, z + l / 2 * Math.cos(a) + 0.002, 0, a, 0, w * 0.86, h * 0.55, 0.012), ...DARK); };
  const vents = (x, w, z, l, n = 4) => { for (const s of [-1, 1]) for (let i = 0; i < n; i++) for (const m of lay(x, z - i * l, x + w, z - i * l - 0.01, 0.026, s, 0.002)) box(m, ...DARK); };
  const hatchWing = (y, z, w, chord, c = RED) => { put('soft', trs(0, y, z, 0, -0.12, 0, w * 2, 0.045, chord), ...c); };
  const bigPipe = (x, y, r) => { const z = M.face(x, y, -1); put('sphere', trs(x, y, z + 0.02, 0, 0, 0, r * 1.5, r, 0.1), 0.02, 0.02, 0.024, MAT.gloss); put('sphere', trs(x, y, z - 0.045, 0, 0, 0, r * 1.18, r * 0.72, 0.06), 0.004, 0.004, 0.005); tips.push([x, y, z - 0.11, r, 0]); };
  const badge = (y, end, r = 0.05, c = CHROME) => put('cyl', trs(0, y, M.face(0, y, end) + end * 0.006, 0, flat, 0, r, 0.02, r), ...c);
  const INK = car.paint[0] === 'black' ? [0.88, 0.89, 0.9] : [0.03, 0.03, 0.035], WHITE = car.paint[0] === 'white' || car.paint[0] === 'silver' ? INK : [0.9, 0.9, 0.92];
  const dark7 = (y, z) => { z += M.face(0.2, y, -1) - tail; put('box', trs(0, y, z, 0, 0, 0, 0.5, 0.12, 0.03), 0.02, 0.02, 0.024, MAT.gloss); for (let i = 0; i < 6; i++) put('box', trs((i - 2.5) * 0.068, y, z - 0.018, 0, 0, 0, 0.042, 0.062, 0.006), 0.2, 0.2, 0.22); };        // a blacked-out plate
  return { c0, rf, plate, pipe, wing, strip, roofStrip, nose, tail, topAt, skinZ, kept, box, patch, lay, gill, kit, own, CARBON, gt, blower, band, SMOKED, FACE, lip, bootWing, popup, louvres, scoop, vents, hatchWing, bigPipe, badge, INK, WHITE, dark7 };
}
const mineNow = () => me.driving ? car : null;
