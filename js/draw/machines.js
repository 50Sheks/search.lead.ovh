/* Draws drones, trucks, tanks, trains and everything else with an engine. And a kraken */
'use strict';

const STEEL_ = [0.33, 0.35, 0.38, MAT.metal], PANE = [0.04, 0.06, 0.08, MAT.wet], TREAD = [0.045, 0.045, 0.05, 0], LAMP = [1, 0.95, 0.8];
const painted_ = (T, k = 1) => [...dim(T.camo[2], k), MAT.grip];
const begin = (M, q, L, T) => { const tools = dressed(M, q, L, T, m => m, T.roam ? 1 : 0.7); tools.at = M; return tools; };
// Muzzle flash: `flash` is set by whoever fired
const flare = (put, m, size, on) => { if (on > 0) put('sphere', mul(m, trs(0, 0, 0, 0, 0, 0, size * (0.8 + Math.random() * 0.5), size * (0.8 + Math.random() * 0.5), size * 1.6)), [1, 0.8, 0.4], 1); };
// How badly it's been hit: smoke comes from the drawing, as every copy of the game then has it without being told
function smoking(M, q, x, y, z, size = 1) { if (!q.max || q.hp > q.max * 0.45 || q.gone || clock < (q.smokeAt || 0)) return; q.smokeAt = clock + 0.09; const v = spotOn(M, x, y, z); puff(v[0], v[1], v[2], 1, 1.4 * size, q.hp < q.max * 0.2 && Math.random() < 0.5 ? [1, 0.5, 0.15] : [0.13, 0.13, 0.14], 0, 0.35 * size); }

DRAWN.drone = (M, q, L, T) => {
  const { put, clay, near } = begin(M, q, L, T), tilt = trs(0, 0, 0, 0, clamp(hypot(q.vx || 0, q.vz || 0) * 0.02, 0, 0.35) + (q.dive > 0 ? 0.5 : 0), Math.sin(clock * 2 + (q.phase0 || 0)) * 0.08), BODY = [...T.coat, MAT.grip], LIGHT = T.belly, blink = Math.sin(clock * (T.boom && q.dive > 0 ? 40 : 7) + (q.phase0 || 0)) > 0;
  clay('body', tilt, BODY, [...LIGHT, 0.7], [0.07, 0.07, 0.08, MAT.wet]); for (const x of [-1, 1]) for (const z of [-0.3, 0.3]) for (const a of near ? [0, Math.PI / 2] : [0]) put('box', mul(tilt, trs(x * 0.34, 0.09, z, clock * 41 * x + a, 0, 0, 0.44, 0.008, 0.032)), [0.14, 0.14, 0.15]);
  put('sphere', mul(tilt, trs(0, 0.03, -0.2, 0, 0, 0, 0.022)), LIGHT, blink ? 1 : 0.2); if (T.spots) { clay('camera', mul(tilt, trs(0, -0.09, 0.12, Math.sin(clock * 1.4) * 0.5, 0.35)), BODY, [...LIGHT, 0.9]); } else if (T.boom) clay('bomb', mul(tilt, trs(0, -0.11, 0.02, 0, 0, 0, 1.15)), [0.28, 0.3, 0.2, MAT.grip], [0.95, 0.72, 0.08, MAT.grip]);
};
DRAWN.robodog = (M, q, L, T) => {
  const { put, clay, from } = begin(M, q, L, T), w = q.phase || 0, crouch = q.fuse > 0 ? 0.16 : 0, F = trs(0, -crouch + Math.sin(w * 2) * 0.012, 0), hot = q.fuse > 0 ? Math.sin(clock * 50) > 0 : Math.sin(clock * clamp(q.beeps || 4, 4, 40)) > 0.3, BODY = [...T.coat, MAT.grip];
  clay('body', mul(F, trs(0, 0.5, 0)), [...T.belly, MAT.grip], BODY, [1, 0.12, 0.05, hot ? 1 : 0.35]); clay('bomb', mul(F, trs(0, 0.7, -0.03)), [0.16, 0.18, 0.12, MAT.grip], [0.8, 0.12, 0.09, MAT.grip]); put('sphere', mul(F, trs(0, 0.83, 0.08, 0, 0, 0, 0.035)), [1, 0.1, 0.05], hot ? 1 : 0.15); if (hot) put('sphere', mul(F, trs(0, 0.83, 0.08, 0, 0, 0, 0.09)), [1, 0.15, 0.05], 0.5);
  for (const s of [-1, 1]) for (const [z, o] of [[0.28, 0], [-0.28, Math.PI]]) { const a = w * 0.9 + o + (s > 0 ? Math.PI : 0), H = mul(F, trs(s * 0.19, 0.49, z, 0, -Math.sin(a) * 0.5 - 0.1 + crouch * 1.5, 0)), K = mul(H, trs(0, -0.24, -0.05, 0, Math.max(0, Math.cos(a)) * 0.7 - crouch * 3 - 0.05)); clay('fu', H, [...T.belly, MAT.grip], BODY); clay('fl', K, BODY, TREAD); }
};
DRAWN.mine = (M, q, L, T) => { const { put, clay } = begin(M, q, L, T), on = q.fuse > 0 ? Math.sin(clock * 60) > 0 : (clock * 0.9 + (q.phase0 || 0)) % 1 < 0.18; clay('body', trs(0, 0, 0), [...dim(T.camo[0], 0.7), MAT.grip], [1, 0.12, 0.06, on ? 1 : 0.2], [0.8, 0.62, 0.1, MAT.grip]); if (on) put('sphere', trs(0, 0.19, 0, 0, 0, 0, 0.09), [1, 0.15, 0.06], 0.6); };
DRAWN.siren = (M, q, L, T) => { const { put, clay } = begin(M, q, L, T), ring = q.awake; clay('body', trs(0, 1, 0), [0.62, 0.64, 0.66, MAT.metal], [0.95, 0.1, 0.06, ring && Math.sin(clock * 12) > 0 ? 0.9 : MAT.grip]); for (let i = 0; i < 4; i++) clay('horn', trs(0, 1.98, 0, i * Math.PI / 2 + (ring ? clock * 1.5 : 0), -0.12), [0.86, 0.78, 0.1, MAT.grip], [0.1, 0.1, 0.1, 0]); put('sphere', trs(0, 2.2, 0, 0, 0, 0, 0.1), [1, 0.1, 0.05], ring ? 0.5 + Math.sin(clock * 12) * 0.5 : MAT.wet); };

// Gun trucks are cars out of the garage, with a driver in them and a gun on the back
DRAWN.truck = (M, q, L, T) => {
  const id = truckOf(q), sway = clamp(q.sway || 0, -0.3, 0.3), c = q.car ||= makeCar({ id, x: M[12], z: M[14], yaw: q.yaw, paint: truckPaint(T) }); if (c.id !== id) c.id = id;
  Object.assign(c, { foe: true, driver: !q.gone, wreck: !!q.gone, x: M[12], y: M[13], z: M[14], yaw: q.yaw, pitch: q.tilt || 0, roll: q.bank || 0, lean: sway * 0.2, lock: sway * 1.5, wheel: q.phase || 0 });
  drawCar(c, R.moving, R.glow, L, L === R.simple); const S = MODELS[id]; bedGun(mul(M, mul(trs(0, 0, 0, 0, 0, sway * 0.2), trs(0, -S.low * S.size, 0, 0, 0, 0, S.size))), q, L, T); smoking(M, q, 0, 1.0, 2);
};
// M: the truck's body. Stood on the floor of the load bed, high enough to fire over the cab
function bedGun(M, q, L, T) {
  const tools = begin(M, q, L, T), { put, clay, from } = tools, G0 = trs(0, 1.04, -1.32, 0, 0, 0, 0.9), G1 = mul(G0, trs(0, 0.86, 0)), [a, b] = trained(mul(M, G1), T, q, Math.PI), turned = mul(G0, trs(0, 0, 0, a));
  put('cyl', trs(0, 0.86, -1.32, 0, 0, 0, 0.1, 0.4, 0.1), IRON, MAT.metal); put('cyl', trs(0, 0.69, -1.32, 0, 0, 0, 0.34, 0.03, 0.34), IRON, MAT.metal); clay('mount', turned, painted_(T, 0.8));
  const back = q.kick ?? (q.flash > 0 ? 0.05 * q.flash : 0), gun = mul(turned, mul(trs(0, 0.86, 0.22, 0, b, 0, 1.6), trs(0, 0, -back)));
  if (q.mine) gripped(put, gun, q); from('mount')('gun', gun, IRON, IRON, painted_(T, 0.6)); flare(put, mul(gun, trs(0, 0.01, 0.5)), 0.12, q.flash); if (!q.gone) crew(tools, T, mul(turned, trs(0, 0.1, -0.42, 0, 0, 0, 1.05)), 'helmet');
}
// Your own hands on it, seen from behind: a pair of upright handles, and the barrel starting to glow
function gripped(put, gun, q) {
  put('cyl', mul(gun, trs(0, 0.005, -0.235, 0, 0, Math.PI / 2, 0.014, 0.2, 0.014)), IRON, MAT.metal);
  for (const s of [-1, 1]) {
    const H = mul(gun, trs(s * 0.1, 0, -0.245)); put('cyl', mul(H, trs(0, 0, 0, 0, 0.1, 0, 0.016, 0.12, 0.016)), [0.05, 0.05, 0.055], MAT.knit);
    put('sphere', mul(H, trs(s * 0.006, 0, -0.012, 0, 0.1, 0, 0.036, 0.046, 0.034)), GLOVE, MAT.knit); for (let i = 0; i < 4; i++) put('sphere', mul(H, trs(-s * 0.004, 0.032 - i * 0.021, 0.02, 0, 0, 0, 0.026, 0.0125, 0.018)), GLOVE, MAT.knit);
    put('sphere', mul(H, trs(-s * 0.03, 0.03, -0.018, s * 0.5, 0, 0, 0.022, 0.012, 0.014)), GLOVE, MAT.knit); put('cyl', mul(H, trs(s * 0.05, -0.055, -0.1, s * -0.45, Math.PI / 2 - 0.45, 0, 0.032, 0.2, 0.032)), SLEEVE, MAT.knit);
  }
  if (q.hot > 0.35) put('cyl', mul(gun, trs(0, 0.01, 0.4, 0, Math.PI / 2, 0, 0.021, 0.16, 0.021)), [1, 0.24, 0.05], (q.hot - 0.35) * 0.9);
}
// Somebody sat at the controls: only a body, arms out in front, with a hat on
function crew(tools, T, S, hat, gold) { const kit = tools.from('kit'), on = tools.from('mount'), C = T.camo[0], skin = SKINS[T.id.length % 4]; on('rider', S, gold ? [0.14, 0.15, 0.18, MAT.cloth] : [...C, MAT.camouflage], [...dim(C, 0.55), MAT.cloth], [0.05, 0.05, 0.05, MAT.wet], skin); const H = mul(S, trs(0, 0.79, 0.02, Math.PI)); bareHead(tools, H, skin, T.id.length); wearing(kit, H, hat, T, gold); }
DRAWN.sidecar = (M, q, L, T) => {
  const tools = begin(M, q, L, T), { put, clay, from } = tools, wheel = from('wheel'), roll = q.phase || 0, B = trs(-0.4, 0, 0, 0, 0, clamp(q.sway || 0, -0.2, 0.2)); clay('body', mul(B, trs(0, 0.6, 0)), painted_(T), [0.09, 0.09, 0.1, MAT.metal], [...LAMP, 0.9]);
  for (const [x, z] of [[0, 0.92], [0, -0.72], [1.32, -0.2]]) { const W1 = mul(B, trs(x, 0.36, z, 0, roll * 1.2, 0, 0.5, 0.78, 0.78)); wheel('tyre', W1, TREAD); wheel('rim', W1, STEEL_); }
  if (q.gone) return; crew(tools, T, mul(B, trs(0, 0.84, -0.32, 0, 0.12, 0, 0.98)), 'hardhat'); crew(tools, T, mul(B, trs(0.95, 0.42, -0.2, 0, 0, 0, 0.98)), 'helmet'); const G = mul(B, trs(0.95, 0.95, 0.42)), [a, b] = trained(mul(M, G), T, q, 1.4), gun = mul(G, trs(0, 0, 0, a, b, 0, 1.25)); from('mount')('gun', gun, IRON, IRON, painted_(T, 0.6)); flare(put, mul(gun, trs(0, 0.01, 0.5)), 0.1, q.flash);
};
DRAWN.heli = (M, q, L, T) => {
  const tools = begin(M, q, L, T), { put, clay, from, near } = tools, spin = q.gone ? (q.t || 0) * 9 : clock * 26, dead = q.tailless; clay('body', trs(0, 1.7, 0), painted_(T, 0.85), PANE, [0.8, 0.62, 0.1, MAT.grip]);
  for (let i = 0; i < 4; i++) put('box', mul(trs(0, 2.92, 0, spin + i * Math.PI / 2, 0.02), trs(0, 0, 2.7, 0, 0, 0, 0.34, 0.04, 5.2)), [0.08, 0.085, 0.09]); put('cyl', trs(0, 2.9, 0, 0, 0, 0, 0.2, 0.16, 0.2), STEEL_, MAT.metal); for (let i = 0; i < 2; i++) put('box', mul(trs(0.2, 3.02, -4.95, 0, (dead ? clock * 6 : clock * 47) + i * Math.PI / 2), trs(0, 0, 0, 0, 0, 0, 0.03, 1.7, 0.15)), dead ? [0.4, 0.2, 0.1] : [0.75, 0.2, 0.1]); put('sphere', trs(0.2, 3.02, -4.95, 0, 0, 0, 0.13), [1, 0.35, 0.1], 0.5 + Math.sin(clock * 5) * 0.4);
  for (const s of [-1, 1]) { clay('skid', trs(s * 0.72, 0.42, 0.65), TREAD); from('mount')('pod', trs(s * 1.35, 1.2, 0.1, 0, 0, 0, 2), painted_(T, 0.7), IRON, HAZARD); } clay('skid', trs(0, 0.36, -4.1, 0, 0, 0, 0.7), TREAD);
  const G = trs(0, 0.84, 2.45), [a, b] = trained(mul(M, G), T, q, 1.7), gun = mul(G, trs(0, 0, 0, a, b, 0, 2)); from('mount')('gun', gun, IRON, IRON, IRON); flare(put, mul(gun, trs(0, 0, 0.55)), 0.14, q.flash); if (near) { put('sphere', trs(0, 2.72, -1.6, 0, 0, 0, 0.09), [1, 0.1, 0.05], Math.sin(clock * 6) > 0.6 ? 1 : 0.1); } smoking(M, q, 0, 2.6, -1.4, 1.4);
};
DRAWN.tank = (M, q, L, T) => {
  const tools = begin(M, q, L, T), { put, clay, near } = tools, P = painted_(T, 0.92), kick = Math.max(0, q.boomed || 0), J = trs(0, Math.sin((q.phase || 0) * 5) * 0.015, 0, 0, -kick * 0.03); clay('hull', mul(J, trs(0, 1, 0)), P, [0.06, 0.06, 0.065, MAT.metal], [...LAMP, 0.9]); put('sphere', mul(J, trs(0, 1.0, -2.8, 0, 0, 0, 0.55, 0.2, 0.05)), [1, 0.4, 0.08], 0.55 + Math.sin(clock * 6) * 0.25);
  for (const s of [-1, 1]) { clay('track', trs(s * 1.45, 0.55, 0), [0.1, 0.1, 0.11, MAT.metal]); for (let i = 0; i < 6; i++) clay('road', trs(s * 1.42, 0.42, 1.75 - i * 0.74, 0, (q.phase || 0) * 1.4, 0, s, 1, 1), P, TREAD); }
  const S = mul(J, trs(0, 1.32, -0.2)), [a, b] = trained(mul(M, S), T, q, Math.PI), U = mul(S, trs(0, 0, 0, q.turret ?? a)); clay('turret', U, P, IRON, PANE); const G = mul(U, trs(0, 0.32, 1.35 - kick * 0.45, 0, clamp(b, -0.35, 0.12))); clay('gun', G, painted_(T, 0.75)); if (kick > 0.6) flare(put, mul(G, trs(0, 0, 3.4)), 0.7, 1);
  tools.from('mount')('gun', mul(U, trs(-0.42, 0.86, 0.1, 0, b, 0, 1.6)), IRON, IRON, P); flare(put, mul(U, trs(-0.42, 0.88, 0.95)), 0.12, q.flash); if (near && !q.gone) crew(tools, T, mul(U, trs(-0.42, 0.35, -0.35, 0, 0, 0, 1)), 'helmet'); smoking(M, q, 0, 1.6, -2.2, 1.5);
};
DRAWN.mech = (M, q, L, T) => {
  const tools = begin(M, q, L, T), { put, clay } = tools, P = painted_(T), w = q.phase || 0, go = q.pace ?? 1, st = q.st || 0, down = q.lame || 0, stomp = q.state === 'stomp' ? there(st, 0, 0.55, 0.65, 0.75) : 0, hip = lerp(2.75, 1.35, down) + Math.abs(Math.cos(w)) * 0.1 * go, F = trs(0, hip, 0, 0, down * 0.25 + stomp * -0.1, Math.sin(w) * 0.03 * go); clay('hips', F, P, IRON);
  for (const s of [-1, 1]) { const u = w + (s > 0 ? 0 : Math.PI), up = Math.max(0, Math.cos(u)) * go + (s > 0 ? stomp * 1.6 : 0), broke = down * (s > 0 ? 1 : 0.8), H = mul(F, trs(s * 0.92, -0.1, 0, 0, -Math.sin(u) * 0.35 * go - up * 0.5 - broke * 1.25)), K = mul(H, trs(0, -1.3, 0.42, 0, up * 0.7 + broke * 1.9)), A = mul(K, trs(0, -1.2, -0.38, 0, Math.sin(u) * 0.35 * go - up * 0.2 - broke * 0.6)); clay('thigh', H, P, IRON, HAZARD); clay('shin', K, P, IRON); clay('foot', mul(A, trs(0, -0.14, 0.05)), P, IRON); if (q.limp?.[s > 0 ? 1 : 0]) put('sphere', K, [1, 0.45, 0.1], 0.6); }
  const S = mul(F, trs(0, 0.2, 0)), [a, b] = trained(mul(M, mul(S, trs(0, 1, 0))), T, q, 1.4), U = mul(S, trs(0, 0, 0, a * 0.7, Math.sin(clock * 1.2) * 0.015)); clay('torso', U, P, IRON, [0.95, 0.55, 0.12, down > 0.5 ? 0.35 : MAT.wet]); for (const s of [-1, 1]) { const A = mul(U, trs(s * 1.55, 0.75, -0.05, 0, b)); clay('arm', A, P, IRON, HAZARD); flare(put, mul(A, trs(0, -0.32, 2.15)), 0.24, q.flash); put('sphere', mul(U, trs(s * 0.6, 1.4, 0.18, 0, 0, 0, 0.12)), LAMP, 0.9); } smoking(M, q, 0, hip + 1.6, -1, 1.5);
};
DRAWN.train = (M, q, L, T) => {
  const tools = begin(M, q, L, T), { put, clay, near } = tools, P = [0.2, 0.27, 0.24, MAT.metal], roll = (q.phase || 0), wheels = (B, zs) => { for (const s of [-1, 1]) for (const z of zs) clay('wheel', mul(B, trs(s * 1.25, 0.55, z, 0, roll, 0, s, 1, 1)), STEEL_, [0.6, 0.08, 0.06, MAT.grip]); }; clay('loco', trs(0, 2, 0), P, IRON, [1, 0.75, 0.3, 0.6]); wheels(trs(0, 0, 0), near ? [5, 3.2, 1.4, -0.4, -2.2, -5] : [4, 0, -4]); put('sphere', trs(0, 3.05, 5.2, 0, 0, 0, 0.3, 0.3, 0.16), LAMP, 1); if (near) for (let i = 0; i < 3; i++) put('cylFar', trs(0.9, 1.2 + i * 0.1, 0, 0, Math.PI / 2, 0, 0.05, 9, 0.05), STEEL_, MAT.metal);
  if (!q.gone && clock > (q.steamAt || 0)) { q.steamAt = clock + 0.07; const v = spotOn(M, 0, 4, 2.6); puff(v[0], v[1], v[2], 1, 1.2, [0.22, 0.22, 0.23], 0, 0.55); }
  // The wagons follow where the engine has been. `trail` is made here, so nobody has to send it
  const at = q.trail ||= []; const last = at[0]; if (!q.gone && (!last || hypot(q.x - last[0], q.z - last[2]) > 0.8)) { at.unshift([q.x, q.y, q.z]); if (at.length > 44) at.pop(); }
  const behind = d => { let p = [q.x, q.y, q.z]; for (const k of at) { const l = hypot(k[0] - p[0], k[2] - p[2]); if (l > 0 && d <= l) return p.map((v, i) => lerp(v, k[i], d / l)); d -= l; p = k; } const c = Math.cos(q.yaw), s = Math.sin(q.yaw), e = at[at.length - 1] || p; return [e[0] - s * d, e[1], e[2] - c * d]; };
  for (const i of [0, 1]) { const a = behind(8.2 + i * 10.2), b = behind(17 + i * 10.2), G = trs((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + (q.gone ? M[13] - q.y : 0), (a[2] + b[2]) / 2, Math.atan2(a[0] - b[0], a[2] - b[2]), Math.atan2(b[1] - a[1], 9)), car = dressed(G, q, L, T, m => m, 1); car.clay('car', trs(0, 2, 0), P, IRON); for (const s of [-1, 1]) for (const z of near ? [3.6, 2.2, -2.2, -3.6] : [3, -3]) car.clay('wheel', trs(s * 1.25, 0.55, z, 0, roll, 0, s, 1, 1), STEEL_, [0.6, 0.08, 0.06, MAT.grip]); const S = trs(0, 3.15, 0), dx = q.ax - G[12], dz = q.az - G[14], yaw = q.aim > 0 ? Math.atan2(dx, dz) - Math.atan2(G[8], G[10]) : 0; car.clay('turret', mul(S, trs(0, 0, 0, yaw)), painted_(T, 0.85), IRON); if (q.flash > 0) flare(car.put, mul(S, trs(0.15, 0.12, 0, yaw)).map((v, k, m) => k < 12 ? v : v + m[k - 4] * 2.1), 0.2, 1); }
  smoking(M, q, 0, 3.3, -3, 2);
};
DRAWN.gunboat = (M, q, L, T) => {
  const tools = begin(M, q, L, T), { put, clay } = tools, B = trs(0, Math.sin(clock * 1.1) * 0.06, 0, 0, Math.sin(clock * 0.9) * 0.02 - (q.pace || 0) * 0.04, Math.sin(clock * 0.8) * 0.04); clay('hull', B, [0.36, 0.4, 0.44, MAT.grip], [0.42, 0.09, 0.07, MAT.grip], [0.9, 0.9, 0.88, MAT.grip]); clay('cabin', mul(B, trs(0, 0.75, 0.1)), [0.46, 0.5, 0.54, MAT.grip], IRON, PANE); put('box', mul(B, trs(0, 3.35, -1.05, clock * 1.6, 0, 0, 1.1, 0.1, 0.12)), [0.8, 0.82, 0.84], MAT.metal);
  for (const [z, y, back] of [[3.0, 1.0, 0], [-3.5, 0.7, 1]]) { const S = mul(B, trs(0, y, z, back * Math.PI)), dx = q.ax - M[12], dz = q.az - M[14], a = q.aim > 0 ? Math.atan2(dx, dz) - q.yaw - back * Math.PI : 0, G = mul(S, trs(0, 0, 0, a, 0, 0, back ? 0.7 : 1)); clay('deck', G, [0.4, 0.44, 0.48, MAT.grip], IRON); if (!back) flare(put, mul(G, trs(0, 0.42, 2.3)), 0.4, q.boomed > 0.6 ? 1 : 0); else flare(put, mul(G, trs(0, 0.42, 2.3)), 0.2, q.flash); }
  put('cyl', mul(B, trs(0, 1.6, -5.1, 0, -0.2, 0, 0.025, 1.7, 0.025)), STEEL_, MAT.metal); put('soft', mul(B, trs(0.02 + Math.sin(clock * 5) * 0.05, 2.2, -5.62, Math.sin(clock * 4) * 0.2, 0, 0, 0.03, 0.5, 0.8)), [0.75, 0.08, 0.06], MAT.knit); if (tools.near && !q.gone) crew(tools, T, mul(B, trs(0.2, 0.9, -2.4, 0, 0, 0, 1)), 'cap'); smoking(M, q, 0, 2, -1.5, 1.4);
};
DRAWN.bomber = (M, q, L, T) => {
  const tools = begin(M, q, L, T), { put, clay } = tools, P = painted_(T, 0.8), UNDER = [...T.camo[2].map(v => lerp(v, 0.7, 0.5)), MAT.grip]; clay('body', trs(0, 0, 0), P, UNDER, PANE); clay('fin', trs(0, 0.55, -7.6), P, P, HAZARD);
  for (const s of [-1, 1]) { clay('wing', trs(0, -0.15, 0.6, 0, 0, 0, s, 1, 1), P, UNDER, [0.85, 0.85, 0.82, MAT.grip]); clay('stab', trs(0, 0.55, -7.7, 0, 0, 0, s, 1, 1), P); for (const x of [2.7, 5.2]) { const E = trs(s * x, x * 0.05 - 0.2, 1.75); clay('engine', E, P, IRON); for (let i = 0; i < 3; i++) put('box', mul(E, mul(trs(0, 0, 1.52, 0, 0, (q.state === 'fuel' ? clock * 3 : clock * 37) + i * TAU / 3), trs(0, 0.75, 0, 0, 0.35, 0, 0.16, 1.5, 0.03))), [0.1, 0.1, 0.1]); } if (q.wheels > 0.02) { put('cyl', trs(s * 2.7, -1.1 * q.wheels, 0.9, 0, 0, 0, 0.09, 1.7 * q.wheels, 0.09), STEEL_, MAT.metal); put('cyl', trs(s * 2.7, -1.95 * q.wheels, 0.9, 0, 0, Math.PI / 2, 0.5, 0.3, 0.5), TREAD); } }
  smoking(M, q, 2.7, 0, 0.5, 1.6); smoking(M, q, -2.7, 0, 0.5, 1.6);
};
DRAWN.mole = (M, q, L, T) => { const tools = begin(M, q, L, T), { put, clay } = tools, spin = q.state === 'open' ? 0 : clock * 9; clay('body', trs(0, 1.4, 0), painted_(T, 0.95), IRON, HAZARD); clay('drill', trs(0, 1.45, 2.1, 0, 0, spin), [0.62, 0.64, 0.68, MAT.metal], [0.3, 0.31, 0.33, MAT.metal]); for (const s of [-1, 1]) { tools.from('tank')('track', trs(s * 1.25, 0.32, -0.5, 0, 0, 0, 1, 0.62, 0.86), [0.1, 0.1, 0.11, MAT.metal]); put('sphere', trs(s * 0.85, 2.5, 1.55, 0, 0, 0, 0.18), LAMP, 0.95); } if (q.state === 'open') put('soft', trs(0, 1.45, -3.86, 0, 0, 0, 1.3, 1.5, 0.05), [1, 0.6, 0.2], 0.8); smoking(M, q, 0.5, 3.3, -2.8, 1.2); };
DRAWN.haddock = (M, q, L, T) => {
  const { put, clay } = begin(M, q, L, T), w = q.phase || 0, wag = Math.sin(w) * 0.35, METAL = [0.56, 0.6, 0.66, MAT.metal], DARK = [0.2, 0.22, 0.26, MAT.metal], EYE = [1, 0.2, 0.06, q.awake ? 0.95 : 0.4]; clay('body', trs(0, 1.6, 0, wag * -0.12), METAL, DARK, [0.08, 0.09, 0.1, MAT.metal]); for (const s of [-1, 1]) { put('sphere', trs(s * 0.82, 1.75, 2.75, 0, 0, 0, 0.1, 0.24, 0.24), EYE, EYE[3]); clay('fin', trs(s * 0.85, 1.25, 0.9, 0, Math.sin(w * 0.7) * 0.2, s * 2.0, 1, 1.1, 0.9), DARK); }
  clay('fin', trs(0, 2.75, 0.9), DARK); clay('fin', trs(0, 2.5, -0.8, 0, 0, 0, 1, 0.75, 0.75), DARK); let N = trs(0, 1.65, -2.2, wag); clay('tail', N, METAL, DARK); N = mul(N, trs(0, 0.02, -1.15, wag * 1.2, 0, 0, 0.7)); clay('tail', N, METAL, DARK); clay('fluke', mul(N, trs(0, 0.02, -1.0, wag, 0, 0, 1.5)), DARK); if (q.awake) for (let i = 0; i < 3; i++) put('sphere', trs(0, 1.18, 3.3 + i * 0.15, 0, 0, 0, 0.3 - i * 0.06, 0.05, 0.1), [1, 0.35, 0.08], q.state === 'spit' ? 1 : 0.3); smoking(M, q, 0, 2.8, 0, 1.2);
};
DRAWN.kraken = (M, q, L, T) => {
  const { put, clay, rope, near, eye } = begin(M, q, L, T), HIDE = [0.42, 0.13, 0.16], PALE = [0.8, 0.52, 0.45, MAT.wet], bob = Math.sin(clock * 0.8) * 0.2, st = q.st || 0; clay('head', trs(0, 2.9 + bob, 0, 0, Math.sin(clock * 0.6) * 0.06), HIDE, PALE, [0.27, 0.07, 0.1, MAT.scales]); clay('beak', trs(0, 0.95 + bob, 0.95, 0, 0.2), [0.12, 0.1, 0.09, MAT.wet]); for (const s of [-1, 1]) { eye(s * 0.88, 3.05 + bob, 0.82, 0.3, [1, 0.72, 0.1], { e: 0.6, slit: -1, lid: [...dim(HIDE, 0.7), MAT.scales], look: 0.75, tilt: 0.35 }); clay('fin', trs(s * 0.15, 4.0 + bob, -0.95, s * 0.2, -0.75, s * (0.75 + Math.sin(clock * 1.7) * 0.15), s * 1.3, 1.9, 0.6), HIDE); }
  // Eight arms: most wave about, and one comes down where it was pointed
  const n = near ? 22 : 11; for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU + 0.39, strike = q.state === 'slam' && i === (q.arm || 0), up = strike ? there(st, 0, 0.7, 0.8, 1.0) : 0, hit = strike ? there(st, 0.85, 1.05, 1.5, 2.1) : 0, dir = strike && q.ax !== undefined ? Math.atan2(q.ax - M[12], q.az - M[14]) - q.yaw : a, far = strike ? Math.min(13, hypot((q.ax || 0) - M[12], (q.az || 0) - M[14])) / q.scale : 5.5;
    const pts = Array.from({ length: n }, (_, j) => { const k = j / (n - 1), wave = Math.sin(clock * 1.3 + i * 1.7 - k * 4), r = 0.9 + k * (4.2 + Math.sin(i * 5) * 0.8), d = lerp(a, dir, clamp((up + hit) * 2, 0, 1) * k), x = lerp(r, k * far + 0.6, Math.max(up, hit)), y = lerp(lerp(0.4 + Math.sin(k * 2.6) * (1.5 + Math.sin(i * 3) * 0.7) + wave * 0.6 * k, 0.4 + Math.sin(k * 1.9) * 6.5, up), 0.4 + Math.sin(k * Math.PI) * 1.4 * (1 - k), hit); return [Math.sin(d + wave * 0.15 * k * (1 - hit)) * x, y, Math.cos(d + wave * 0.15 * k * (1 - hit)) * x]; });
    rope(pts, k => 0.46 * (1 - k) ** 0.75 + 0.05, HIDE, near ? MAT.scales : 0); if (near) for (let j = 2; j < n - 1; j += 1) put('sphere', trs(pts[j][0], pts[j][1] - (0.42 * (1 - j / n) ** 0.75), pts[j][2], 0, 0, 0, 0.17 * (1 - j / n) + 0.04, 0.05, 0.17 * (1 - j / n) + 0.04), PALE, MAT.wet);
  }
};
// The rally driver has one of the cars off this map, in works colours
DRAWN.racer = (M, q, L, T) => {
  const like = cars.find(c => MODELS[c.id].cls === 'rally') || cars[0]; if (!like) return; const c = q.car ||= { ...like, kit: 3, paint: ['works blue', 0.03, 0.09, 0.42] }; Object.assign(c, { x: M[12], y: M[13], z: M[14], yaw: q.yaw, pitch: q.tilt || 0, roll: 0, dive: 0, pop: 0, lean: clamp(q.sway || 0, -0.1, 0.1), flip: q.gone ? Math.min(1, q.t || 0) * Math.PI : 0, brake: false, wreck: false, steer: clamp(q.sway || 0, -0.5, 0.5) });
  drawCar(c, R.moving, R.glow, L, L === R.simple); smoking(M, q, 0, 1, 1.4);
};
DRAWN.robot = drawLorry;
