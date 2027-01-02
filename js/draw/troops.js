/* Draws soldiers. The bodies and how they move are in net/people.js, shared with players online; this is what they wear and carry */
'use strict';

const BRASSY = [0.82, 0.6, 0.2, MAT.metal], GLASS = [0.03, 0.035, 0.045, MAT.wet], BLACK_ = [0.055, 0.058, 0.065, MAT.wet];
// H: the middle of the head, facing -z. hat: which one
function wearing(kit, H, hat, T, gold) {
  const [cloth, web, hard] = T.camo, H1 = gold ? [0.14, 0.15, 0.18] : hard, C = {
    helmet: [[...H1, MAT.cloth], [...web, MAT.metal], [...dim(H1, 0.7), MAT.cloth]], visor: [[...dim(H1, 0.8), MAT.grip], T.riotGlass ? [0.35, 0.42, 0.5, MAT.wet] : GLASS, BLACK_], cap: [[...cloth, MAT.cloth], [...web, MAT.cloth]], beret: [[0.45, 0.05, 0.06, MAT.cloth], [0.06, 0.05, 0.05, MAT.cloth], BRASSY], peaked: [[0.13, 0.14, 0.17, MAT.cloth], BLACK_, BRASSY],
    hood: [[...dim(cloth, 0.9), MAT.fur], [...dim(cloth, 0.55), MAT.fur]], hardhat: [[0.95, 0.68, 0.08, MAT.grip], [1, 1, 0.9, MAT.wet]], gasmask: [[...dim(web, 0.8), MAT.cloth], BLACK_, [1, 0.5, 0.1, MAT.wet]], pilot: [[...dim(H1, 1.1), MAT.grip], BLACK_, [0.95, 0.55, 0.12, MAT.wet]], mask: [BLACK_, [0.03, 0.03, 0.03, MAT.wet], [0.15, 0.55, 0.6, MAT.wet]], dome: [[...dim(H1, 0.75), MAT.cloth], BLACK_, [0.12, 0.17, 0.2, MAT.wet]], souwester: [[0.93, 0.7, 0.07, MAT.wet]]
  }[hat]; if (!C) return;
  kit(hat, H, ...C); if (hat === 'helmet' || hat === 'hardhat') kit('strap', H, BLACK_); if (hat === 'hood') kit('scarf', H, [...dim(cloth, 0.7), MAT.cloth]); if (hat === 'souwester') kit('beard', H, [0.72, 0.7, 0.66, MAT.fur]);
}
// A bare head, with hair, eyes and lips
const faceOf = (skin, n) => [[...skin, 0], HAIR[n % 5], [0.86, 0.85, 0.82, MAT.wet], [0.06, 0.045, 0.035, MAT.wet], [...skin.map((v, i) => v * [0.91, 0.84, 0.82][i]), 0]], bareHead = (tools, H, skin, n) => tools.from('man')('head', H, ...faceOf(skin, n));
// A frame for something strapped along a shin, from knee a to foot b
function strapped(a, b, s = 1) { const y = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], l = hypot(...y) || 1, Y = y.map(v => v / l), d = -Y[2], z = [-Y[0] * d, -Y[1] * d, -1 - Y[2] * d], m = hypot(...z) || 1, Z = z.map(v => -v / m), X = [Y[1] * Z[2] - Y[2] * Z[1], Y[2] * Z[0] - Y[0] * Z[2], Y[0] * Z[1] - Y[1] * Z[0]]; return [X[0] * s, X[1] * s, X[2] * s, 0, Y[0] * s, Y[1] * s, Y[2] * s, 0, Z[0] * s, Z[1] * s, Z[2] * s, 0, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, 1]; }

// Called by drawPerson with everything where it ended up. M: the body, and the rest are from there. B: the back, HL: the head, G: the gun
function kitOut(p, M, B, HL, G, legs, left, L) {
  const q = p.foe, T = TYPES[q.type], K = T.kit, tools = dressed(M, q, L, T), kit = tools.from('kit'), [cloth, web, hard] = T.camo, near = tools.near, put = tools.put, WEB = [...web, MAT.cloth], CLOTH = [...cloth, MAT.cloth], PLATE = [...dim(hard, 0.85), MAT.grip], dead = p.fell > 0, share = q.max ? q.hp / q.max : 1;
  if (K.oilskin) kit('oilskin', B, [0.93, 0.7, 0.07, MAT.wet], BRASSY); else if (K.suit) kit('suit', B, [...dim(hard, 0.62), MAT.cloth], WEB, [0.85, 0.85, 0.8, MAT.cloth]); else if (K.cape) kit('cape', B, [...dim(cloth, 0.95), MAT.fur], [...dim(cloth, 0.6), MAT.fur]); else kit('vest', B, K.riot || K.scuba ? BLACK_ : K.medic ? [...dim(cloth, 0.8), MAT.cloth] : [...dim(web, 1.05), MAT.cloth], [...dim(web, 0.75), MAT.cloth]);
  if (K.leaves) kit('cape', B, [0.2, 0.28, 0.1, MAT.fur], [0.33, 0.27, 0.13, MAT.fur]);
  if (K.jugger) { if (share > 0.35) kit('chest', B, PLATE, HAZARD); if (share > 0.7) kit('back', B, PLATE, IRON); }
  if (K.plates || K.riot || K.suit && (!K.jugger || share > 0.55)) for (const s of [-1, 1]) kit('pad', mul(B, trs(s * (K.suit ? 0.29 : 0.25), 0.5, 0, 0, 0, s * -0.25, s * (K.suit ? 1.3 : 1), K.suit ? 1.2 : 1, K.suit ? 1.2 : 1)), PLATE, WEB);
  if (K.plates || K.suit || K.riot) for (const [, , knee, foot] of legs) kit('greaves', strapped(knee, foot, K.suit ? 1.25 : 1), PLATE, WEB);
  if (K.pack) kit('pack', B, K.medic ? [0.1, 0.42, 0.24, MAT.cloth] : CLOTH, WEB, K.medic ? [0.95, 0.95, 0.92, MAT.cloth] : [...dim(cloth, 0.7), MAT.cloth]);
  if (K.tanks) { kit('tanks', B, [0.5, 0.12, 0.07, MAT.grip], IRON, HAZARD); if (near && !dead) put('sphere', mul(G, trs(0, -0.02, -0.62, 0, 0, 0, 0.03, 0.03, 0.05)), [1, 0.55, 0.15], 1); }
  if (K.jet) kit('jet', B, [...dim(hard, 1.05), MAT.grip], IRON, [0.3, 0.75, 1, MAT.wet]); if (K.scuba) kit('scuba', B, [0.92, 0.72, 0.08, MAT.grip], BLACK_); if (K.chute && !q.chute) kit('chute', B, CLOTH, WEB); if (K.belt && near) kit('belt', B, BRASSY);
  if (K.radio) { kit('radio', B, [...dim(cloth, 0.7), MAT.grip], IRON, [0.4, 0.95, 0.5, MAT.wet]); put('cyl', mul(B, trs(0.12, 1.0, 0.22, 0, 0.12, 0, 0.007, 0.85, 0.007)), [0.08, 0.08, 0.08]); if (q.state === 'call') put('sphere', mul(B, trs(0.12, 1.43, 0.27, 0, 0, 0, 0.035)), [1, 0.15, 0.1], Math.sin(clock * 16) > 0 ? 1 : 0.2); }
  if (K.sash && near) { put('soft', mul(B, trs(0.12, 0.42, -0.16, 0, 0, 0, 0.09, 0.035, 0.02)), [0.75, 0.15, 0.1]); put('soft', mul(B, trs(0.12, 0.385, -0.16, 0, 0, 0, 0.09, 0.03, 0.02)), [0.85, 0.65, 0.15]); for (const s of [-1, 1]) put('soft', mul(B, trs(s * 0.16, 0.565, 0, 0, 0, s * -0.2, 0.1, 0.02, 0.1)), BRASSY, MAT.metal); }
  if (K.visor && !dead) put('soft', mul(HL, trs(0, 0.0, -0.13, 0, 0, 0, 0.16, 0.035, 0.02)), [1, 0.12, 0.08], 0.9);
  if (K.shield) { const held = dead ? mul(trs(-0.45, 0.62, -0.35, 0.4, 1.4), trs(0, 0, 0)) : mul(B, trs(-0.07 - 0.1 * (p.sights || 0), 0.17, -0.4, 0.08, 0.02, 0.03)); kit('shield', held, [...dim(hard, 0.55), MAT.grip], [0.9, 0.9, 0.86, MAT.grip], [0.3, 0.38, 0.44, MAT.wet]); }
  if (K.harpoon) { kit('harpoon', G, IRON, [0.55, 0.42, 0.22, MAT.wood], [0.3, 0.16, 0.07, MAT.wood]); if (!(q.load > 0) && q.state !== 'reel') kit('spear', G, [0.75, 0.77, 0.8, MAT.metal]); }
  wearing(kit, HL, K.helm, T, K.gold);
  if (T.boom && q.fuse > 0) put('sphere', mul(B, trs(0, 0.36, -0.2, 0, 0, 0, 0.06)), [1, 0.1, 0.05], Math.sin(clock * 45) > 0 ? 1 : 0.2);
}
// The person inside. Everything about how they move comes from what the enemy's doing
function manOf(q, T) {
  let p = q.man; if (!p) { const n = Math.abs(Math.round((q.phase0 || 0) * 9973 + q.x * 31 + q.z * 17)); p = q.man = { id: 1 + n % 997, gun: GUN_IDS.indexOf(T.gun?.[0] || 'rifle'), phase: n % 6, pitch: 0, flags: 1, vx: 0, vz: 0, x: q.x, y: q.y, z: q.z, at: clock, jerk: 1, way: n % 2 ? 1 : -1 }; if (T.kit.harpoon) p.gun = -1; }
  const dt = clock - p.at; p.foe = q; p.size = q.scale; p.suit = T.kit.oilskin ? [0.93, 0.7, 0.07] : T.kit.riot || T.kit.scuba ? [0.075, 0.08, 0.095] : T.kit.gold ? [0.13, 0.14, 0.17] : T.camo[0]; p.vest = T.camo[1]; p.hat = T.camo[2]; p.yaw = q.yaw + Math.PI;
  if (dt > 0.001) {
    const k = 1 - Math.exp(-14 * Math.min(dt, 0.1)), vx = (q.x - p.x) / dt, vz = (q.z - p.z) / dt, vy = (q.y - p.y) / dt, far = hypot(vx, vz) > 40; p.at = clock; if (!far) { p.vx += (vx - p.vx) * k; p.vz += (vz - p.vz) * k; }
    p.x = q.x; p.y = q.y; p.z = q.z; const d = hypot(q.ax - q.x, q.az - q.z), up = q.gunup && q.ax !== undefined ? Math.atan2((q.ay ?? q.y + 1.3) - q.y - 1.35 * q.scale, d || 1) : 0; p.pitch += (clamp(up, -1.1, 1.1) - p.pitch) * k;
    p.flags = (q.air > 0 || q.chute || q.jets ? 0 : 1) | (q.gunup ? 4 : 0) | (q.duck ? 32 : 0) | (q.load > 0 && !q.snap ? 64 : 0) | (q.jets ? 128 : 0); if (q.shotAt !== undefined) p.shotAt = q.shotAt; if (q.hurt > 0 && !(p.sore > 0)) { p.hurtAt = clock; p.jerk = Math.random() < 0.5 ? -1 : 1; } p.sore = q.hurt; if (q.state === 'call') p.callAt = clock; if (q.threw > 0 && !(p.threw > 0)) { p.work = 'throw'; p.workAt = clock; } p.threw = q.threw;
    limber(p, Math.min(dt, 0.1), vy);
  } else { p.x = q.x; p.y = q.y; p.z = q.z; }
  if (q.down > 0 || q.gone) { if (!p.fell) { p.fell = clock || 0.001; p.blown = !!q.blown; } if (q.down > 0) p.fell = Math.max(p.fell, clock - 2.4); } else if (p.fell) { p.fell = 0; p.die = null; p.lh = p.rh = null; }
  return p;
}
DRAWN.soldier = (M, q, L, T) => {
  const p = manOf(q, T), [ex, ey, ez, zoom] = Batch.eye, d = hypot(M[12] - ex, M[13] - ey, M[14] - ez) * zoom / q.scale, simple = L === R.simple; drawPerson(p, L, !simple && d < 20, simple && d > 46);
  if (T.kit.tube && !q.gone) { const kit = dressed(M, q, L, T).from('kit'); kit('tube', trs(0.75, 0, 0.25, Math.PI), [...dim(T.camo[2], 0.7), MAT.metal], IRON); }
  if (q.chute) { const kit = dressed(M, q, L, T).from('kit'), S = trs(Math.sin(clock * 1.1) * 0.15, 4.1, 0, 0, Math.sin(clock * 0.9) * 0.05); kit('canopy', S, [...T.camo[0], MAT.cloth], [...dim(T.camo[0], 0.72), MAT.cloth]); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; L.cylFar.add(mul(M, between([Math.sin(a) * 0.16, 1.5, Math.cos(a) * 0.12], [Math.sin(a) * 2.4, 4.2, Math.cos(a) * 2.4], 0.008)), 0.1, 0.1, 0.1, 0); } }
};
