/* Poses and draws dinosaurs, wild and armoured, with whoever is riding them and whatever is bolted on */
'use strict';

/* Where things go on each, with its hips a metre up. neck: where the neck ends. hip, arm: legs and arms. eye: x, y, z on the head, and how big.
   saddle: where a rider sits. tail: how long its pieces are, and where it starts. col: four legs, as [length, front x, z, back x, z] */
const RIGS = {
  rex: { neck: [1.4, 0.84], hip: 0.145, arm: [0.15, 0.93, 0.68], eye: [0.103, 0.127, 0.205, 0.026], saddle: [1.31, 0.02], tail: [0.52, 0.52, 0.62] },
  spino: { neck: [1.36, 0.98], hip: 0.13, arm: [0.145, 0.93, 0.68], eye: [0.066, 0.117, 0.145, 0.02], saddle: [1.24, 0.72], tail: [0.56, 0.55, 0.68] },
  carno: { neck: [1.45, 0.8], hip: 0.13, arm: [0.13, 0.95, 0.68], eye: [0.094, 0.115, 0.175, 0.022], saddle: [1.3, 0.0], tail: [0.52, 0.5, 0.62] },
  theri: { neck: [1.78, 0.86], hip: 0.16, arm: [0.17, 1.0, 0.64], eye: [0.052, 0.075, 0.105, 0.017], saddle: [1.33, 0.05], tail: [0.4, 0.34, 0.34] },
  raptor: { neck: [1.44, 0.86], hip: 0.115, arm: [0.12, 0.93, 0.66], eye: [0.062, 0.1, 0.135, 0.021], tail: [0.55, 0.56, 0.66] },
  dilo: { neck: [1.5, 0.84], hip: 0.11, arm: [0.115, 0.95, 0.66], eye: [0.056, 0.086, 0.135, 0.019], tail: [0.52, 0.5, 0.62] },
  pachy: { neck: [1.4, 0.76], hip: 0.13, arm: [0.135, 0.93, 0.66], eye: [0.082, 0.052, 0.135, 0.02], tail: [0.52, 0.5, 0.62] },
  trike: { col: [0.8, 0.22, 0.42, 0.22, -0.46], hub: [0.92, 0.74], eye: [0.163, 0.055, 0.2, 0.025], saddle: [1.32, 0.02], tail: [0.42, 0.42, 0.36], from: [1.0, -0.72] },
  stego: { col: [0.86, 0.17, 0.36, 0.17, -0.34], low: 0.85, hub: [0.74, 1.0], eye: [0.07, 0.045, 0.1, 0.016], tail: [0.42, 0.42, 0.44], from: [0.92, -0.7] },
  anky: { col: [0.52, 0.3, 0.4, 0.33, -0.42], hub: [0.56, 0.84], eye: [0.148, 0.035, 0.165, 0.021], saddle: [0.94, 0.05], tail: [0.4, 0.4, 0.36], from: [0.56, -0.68] },
  brachio: { col: [0.92, 0.19, 0.34, 0.18, -0.38], eye: [0.05, 0.032, 0.095, 0.014], saddle: [1.42, 0.0], tail: [0.46, 0.5, 0.66], from: [1.0, -0.6] }
};
const MOUTH = [0.5, 0.12, 0.13, MAT.wet], TONGUE = [0.78, 0.32, 0.34, MAT.wet], FANG = [0.93, 0.89, 0.76, MAT.wet], TALON = [0.12, 0.1, 0.09, MAT.wet], IRON = [0.11, 0.115, 0.125, MAT.metal], HAZARD = [0.92, 0.66, 0.08, MAT.grip];
// Which way something bolted on has to turn to point where they're aiming: [across, up], from where P is
function trained(P, T, q, most = 1.5) {
  if (!(q.aim > 0) || q.ax === undefined) return [0, 0]; const dx = q.ax - P[12], dy = q.ay - P[13], dz = q.az - P[14], a = Math.atan2(dx, dz) - q.yaw, yaw = Math.atan2(Math.sin(a), Math.cos(a));
  return [clamp(yaw, -most, most), clamp(-Math.atan2(dy, hypot(dx, dz)), -0.9, 0.7)];
}
// Somebody sitting on something. x, y, z: where. hat: what's on their head
function riding(tools, T, q, y, z, hat = 'helmet', gold = false, size = 1.15 / q.scale, armed = true, x = 0) {
  const kit = tools.from('kit'), on = tools.from('mount'), C = T.camo[0], S = trs(x, y + 0.02, z, 0, 0, 0, size), bob = Math.sin((q.phase || 0) * 2) * 0.03, B = mul(S, trs(0, bob, 0, 0, 0.06)), A = [Math.sin(clock * 0.8) * 0.2, 0], skin = SKINS[(T.id.length + (q.id || 0)) % 4];
  on('saddle', S, [0.16, 0.1, 0.06, MAT.knit]); on('rider', B, gold ? [0.16, 0.17, 0.2, MAT.cloth] : [...C, MAT.camouflage], [...dim(C, 0.55), MAT.cloth], [0.05, 0.05, 0.05, MAT.wet], skin);
  const G = mul(B, trs(0.0, 0.34, 0.46)), P = mul(tools.at, G), [a, b] = trained(P, T, q, 1.2); if (armed) { on('gun', mul(G, trs(0, 0, 0, a, b, 0, 1.15)), IRON, [0.06, 0.06, 0.065, MAT.metal], [0.3, 0.32, 0.2, MAT.grip]); if (q.flash > 0) tools.put('sphere', mul(mul(G, trs(0, 0, 0, a, b, 0)), trs(0, 0, 0.62, 0, 0, 0, 0.12 + Math.random() * 0.08)), [1, 0.8, 0.4], 1); }
  const H = mul(B, trs(0, 0.79, 0.02, Math.PI + A[0] + a * 0.7, 0, 0)); bareHead(tools, H, skin, T.id.length); wearing(kit, H, hat, T, gold); kit('strap', H, [0.06, 0.06, 0.06, MAT.knit]);
}
// Guns bolted to a frame B. k: how big they are next to what they're on
function mounted(tools, T, q, B, big) {
  if (!T.mounts) return; const on = tools.from('mount'), GREEN = [...dim(T.camo[0], 0.85), MAT.grip];
  for (const [i, [x, y, z, kind]] of T.mounts.entries()) {
    const S = mul(B, trs(x, y, z)), [a, b] = trained(mul(tools.at, S), T, q, kind === 'pod' ? 0.5 : 1.2), k = { gun: big ? 0.62 : 0.8, cannon: 0.92, pod: 0.95 }[kind], kick = q.flash > 0 && kind !== 'pod' ? Math.random() * 0.03 : 0, up = kind === 'pod' && q.state === 'salvo' ? -0.7 : 0;
    on('ring', mul(S, trs(0, -0.08 * k, 0, 0, 0, 0, k * 0.8)), IRON); const G = mul(S, trs(0, 0, -kick, a, b + up, 0, k)); on(kind, G, kind === 'gun' ? IRON : GREEN, IRON, kind === 'gun' ? GREEN : HAZARD);
    if (kind === 'pod' && tools.near && (T.shells || 6) > 0) for (const u of [-0.056, 0, 0.056]) for (const v of [-0.033, 0.032]) tools.put('cone', mul(G, trs(u, v, 0.17, 0, Math.PI / 2, 0, 0.017, 0.07, 0.017)), [0.8, 0.16, 0.1], MAT.grip);
    if (kind === 'gun' && q.flash > 0) tools.put('sphere', mul(G, trs(0, 0.01, 0.5, 0, 0, 0, 0.09 + Math.random() * 0.06)), [1, 0.8, 0.4], 1); if (kind === 'cannon' && q.boomed > 0) tools.put('sphere', mul(G, trs(0, 0.01, 0.8, 0, 0, 0, 0.3 * q.boomed)), [1, 0.75, 0.35], 1);
  }
}

// What it's up to, whether it's a small one in the middle of a bite or a big one in the middle of something worse. All from 0 to 1
function mood(q, T) {
  const V = motion(q), s = q.state, st = q.st || 0, on = (k, a, b, c, d) => s === k ? there(st, a, b, c, d) : 0;
  const bite = on('bite', 0.45, 0.6, 0.7, 1), draw = on('bite', 0, 0.35, 0.45, 0.6), roar = on('roar', 0.1, 0.35, 1.4, 1.9) + on('howl', 0.1, 0.35, 1.4, 1.9) + on('fire', 0.2, 0.5, 2.2, 2.6);
  return { V, bite: Math.max(bite, V.hit), draw: Math.max(draw, V.wind), roar, swipe: on('swipe', 0.45, 0.65, 0.8, 1.1), cock: on('swipe', 0, 0.4, 0.45, 0.65), charge: s === 'charge' ? clamp(st * 3, 0, 1) : q.slide > 0 ? 1 : 0, ready: on('ready', 0, 0.3, 9, 10), rise: on('stomp', 0, 0.6, 0.7, 0.85) + on('gore', 0, 0.3, 0.35, 0.5) * 0.4, toss: on('gore', 0.35, 0.5, 0.65, 1), tail: s === 'tail' ? st : -1, leap: s === 'pounce' && q.air > 0 || !T.boss && q.air > 0 ? 1 : 0, spit: V.cock, spat: V.flung };
}
// The tail, piece by piece. whip: seconds into swinging it
function tailOf(clay, B, R, q, D, cols, walk, extra) {
  const [ty, tz] = R.from || [1.03, -0.27], whip = D.tail >= 0 ? (there(D.tail, 0, 0.45, 0.5, 0.75) * -0.75 + there(D.tail, 0.5, 0.75, 0.95, 1.4) * 0.95) * (q.side || 1) : 0, lazy = Math.sin(clock * 1.3 + (q.phase0 || 0)) * 0.07; let J = mul(B, trs(0, ty, tz, Math.sin(walk) * 0.09 + lazy + whip, D.charge * 0.1 - 0.05 + D.bite * 0.06, 0));
  R.tail.forEach((l, i) => { clay('t' + (i + 1), J, ...cols); if (extra) extra(i, J); J = mul(J, trs(0, 0, -l, Math.sin(walk - 0.7 * (i + 1)) * 0.14 + lazy * 1.6 + whip * 0.9, 0.03 * i - 0.03, 0)); }); return J;
}
function drawTheropod(M0, q, L, T) {
  const R = RIGS[T.body], D = mood(q, T), walk = (q.phase || 0), go = q.pace ?? 1, part = q.part, wide = T.war ? 1 : 0;
  const lean = D.draw * -0.22 + D.bite * 0.2 + D.roar * -0.1 + D.charge * 0.1 + D.leap * -0.25 - D.cock * 0.1 + D.swipe * 0.12 + there(q.landed || 0, 0, 0.1, 0.2, 0.5) * 0.1, bob = (Math.abs(Math.cos(walk)) * 0.035 - 0.02) * go, breath = Math.sin(clock * 1.6 + (q.phase0 || 0)) * 0.006;
  const tools = dressed(M0, q, L, T, m => m, T.boss ? 1 : 0.7), { clay, put, near, close } = tools; tools.at = M0;
  const A = T.coat, B = T.belly, C = T.mark, CLAWS = TALON, PLATE = [...dim(T.camo[0], 0.82), MAT.grip], cols = [A, B, C];
  // The body pitches about its hips. Going down, or in two after a lightsaber, it's all one piece
  const F = mul(trs(0, 1 + bob, 0, 0, lean + D.V.hit * 0.02), trs(0, -1, D.V.hit * 0.25)), low = part !== 'top', top = part !== 'low';
  if (CLAY[T.body].body && !HEAVY.test(T.body)) { if (top) clay('top', mul(F, trs(0, 1, 0)), ...cols); if (low) clay('low', mul(F, trs(0, 1, 0)), ...cols); if (part) put('cyl', trs(0, 1.02, part === 'top' ? 0.01 : -0.01, 0, Math.PI / 2, 0, 0.17, 0.04, 0.23), [1, 0.62, 0.2], 1); } else clay('body', mul(F, trs(0, 1, 0)), ...cols);
  if (top) {
    const track = clamp(q.look || 0, -0.7, 0.7) * (1 - D.charge), nod = D.draw * -0.35 + D.bite * 0.55 - D.roar * 0.25 + D.charge * 0.3 + D.spit * -0.45 + D.spat * 0.3 + Math.sin(walk * 2) * 0.03 * go + breath * 3, N = mul(F, trs(0, 1.08, 0.56, track * 0.5 + (D.roar ? Math.sin(clock * 9) * 0.06 : 0), nod));
    clay('neck', N, ...cols); const ram = T.body === 'pachy' ? D.charge * 0.7 : 0, H = mul(N, trs(0, R.neck[0] - 1.08, R.neck[1] - 0.56, track * 0.6, -nod * 0.55 - lean * 0.7 - D.roar * 0.2 + ram + 0.06, D.bite * 0.2 * (q.side || 1)));
    const gape = Math.max(0.04 + breath, D.draw * 0.75, D.roar * (0.62 + Math.sin(clock * 24) * 0.05), D.leap * 0.6, D.charge * (T.body === 'pachy' ? 0 : 0.35), D.spit * 0.4, D.spat * 0.55) * (1 - D.bite * 0.85), J = mul(mul(H, trs(0, -0.02, 0.03, 0, gape)), trs(0, 0.02, -0.03));
    clay('head', H, ...cols, T.body === 'carno' ? [0.3, 0.24, 0.2, MAT.wet] : [0.3, 0.24, 0.18, MAT.wet]); clay('jaw', J, A, B); clay('teeth', H, FANG); clay('lower', J, FANG);
    if (gape > 0.12) { const l = R.eye[2]; put('sphere', mul(J, trs(0, -0.02, l * 1.5, 0, 0, 0, R.eye[0] * 0.45, 0.016, l * 1.2)), TONGUE, MAT.wet); put('sphere', mul(H, trs(0, -0.035, l * 1.2, 0, 0, 0, R.eye[0] * 0.62, 0.02, l * 1.1)), MOUTH, MAT.wet); }
    const [ex, ey, ez, er] = R.eye; for (const s of [-1, 1]) tools.eye(s * ex, ey, ez, er, T.war ? [1, 0.2, 0.08] : [1, 0.66, 0.1], { e: T.war ? 0.9 : 0.45, slit: 1, frame: H, look: 0.95, lid: [...dim(A, 0.7), MAT.scales] });
    if (T.body === 'raptor') clay('quills', F, [...dim(C, 1.6), MAT.scales]);
    if (T.body === 'spino') clay('sail', F, [...A, MAT.scales], B, [...C, MAT.scales]);
    if (T.body === 'dilo') { const open = Math.max(D.spit, D.spat, D.roar, D.V.wind, q.awake ? 0.25 : 0.12) + Math.sin(clock * 30) * 0.02 * D.spit; clay('frill', mul(H, trs(0, 0.03, 0.02, 0, -0.1, 0, 0.35 + open * 0.75, 0.35 + open * 0.75, 1.6 - open * 1.3)), [...C, MAT.scales], [0.95, 0.75, 0.2, MAT.scales]); }
    for (const s of [-1, 1]) { const grab = D.swipe * (s === (q.side || 1) ? 1.7 : 0.7) + D.cock * -0.9 + D.leap * 1.2 + D.V.hit * 0.8, P = mul(F, trs(s * R.arm[0], R.arm[1], R.arm[2], s * -0.1, (T.body === 'theri' ? -0.35 : 0.25) - grab + Math.sin(walk + s) * 0.06, s * (0.1 + D.cock * 0.7), s, 1, 1)); clay('arm', P, A, B); clay('talons', P, T.body === 'theri' ? T.war ? [0.75, 0.78, 0.82, MAT.metal] : [0.24, 0.2, 0.17, MAT.wet] : CLAWS); }
    if (T.war) {
      clay('gorget', N, PLATE, IRON); clay('helm', H, PLATE, IRON); if (T.body === 'raptor' || T.body === 'dilo') { clay('goggles', H, IRON, [0.2, 1, 0.45, MAT.wet]); for (const s of near ? [-1, 1] : []) put('sphere', mul(H, trs(s * 0.036, 0.095, 0.268, 0, 0, 0, 0.026, 0.026, 0.012)), [0.25, 1, 0.45], 0.9); }
      if (T.body === 'dilo') for (const s of [-1, 1]) { const P = mul(F, trs(s * 0.13, 1.22, 0.1, 0, Math.PI / 2, 0)); put('capsule', mul(P, trs(0, 0, 0, 0, 0, 0, 0.075, 0.42, 0.075)), [0.92, 0.78, 0.08], MAT.grip); if (near) { for (const u of [-0.12, 0.12]) put('cyl', mul(P, trs(0, u, 0, 0, 0, 0, 0.079, 0.03, 0.079)), IRON, MAT.metal); put('cyl', mul(F, between([s * 0.13, 1.22, 0.32], [s * 0.05, 1.36, 0.78], 0.012)), IRON); } }
    }
  }
  if (T.war) { clay('mail', mul(F, trs(0, 1, 0)), PLATE, IRON, HAZARD); mounted(tools, T, q, F, T.boss); if (T.boss && R.saddle && !(q.rider === false)) riding(tools, T, q, R.saddle[0], R.saddle[1], 'visor'); }
  if (low) tailOf(clay, F, R, q, D, cols, walk, T.war ? (i, J) => { if (!i) clay('t1mail', J, PLATE, IRON); if (i === 2 && near) for (const s of [-1, 1]) put('cone', mul(J, trs(s * 0.05, 0.02, -0.25, 0, s * 0.0, s * -1.3, 0.025, 0.2, 0.025)), [0.7, 0.72, 0.76], MAT.metal); } : null);
  if (low) for (const s of [-1, 1]) {
    const w = walk + (s > 0 ? 0 : Math.PI), lift = Math.max(0, Math.cos(w)) * go, kick = D.leap ? 1 : 0, stomp = q.state === 'stomp' && s > 0 ? there(q.st, 0, 0.5, 0.62, 0.72) : 0, swing = kick ? -0.9 + s * 0.25 : -Math.sin(w) * 0.48 * go - stomp * 0.7 + lean * 0.3 - (1 - go) * s * 0.1, bend = kick ? 0.35 : lift * 0.75 + stomp * 0.6, toe = kick ? 0.1 : -(swing + bend) + lift * 0.55 + Math.max(0, Math.sin(w - 2.3)) * 0.4 * go;
    const H = trs(s * R.hip, 0.975 + bob, 0, s * 0.06, swing, 0, s, 1, 1), K = mul(H, trs(0, -0.4, 0.17, 0, bend)), P = mul(K, trs(0, -0.33, -0.2, 0, toe));
    clay('thigh', H, A, B, C); clay('shin', K, A); clay('foot', P, A); clay('claws', P, CLAWS); if (T.war) { clay('cuisse', H, PLATE, HAZARD); clay('greave', K, PLATE, IRON); }
  }
}
function drawQuad(M0, q, L, T) {
  const R = RIGS[T.body], D = mood(q, T), walk = q.phase || 0, go = q.pace ?? 1, tools = dressed(M0, q, L, T, m => m, 1), { clay, put, near } = tools, A = T.coat, B = T.belly, C = T.mark, cols = [A, B, C], NAIL = [0.55, 0.5, 0.4, MAT.wet], PLATE = [...dim(T.camo[0], 0.82), MAT.grip]; tools.at = M0;
  // Rears up on its back legs, then comes down on the front ones
  const [len, fx, fz, hx, hz] = R.col, rear = D.rise * (T.body === 'anky' ? 0.22 : 0.42), bob = Math.sin(walk * 2) * 0.012 * go, roll = Math.sin(walk) * 0.02 * go, F = mul(trs(0, len + bob, hz, 0, -rear + D.charge * 0.05, roll), trs(0, -len, -hz)), breath = Math.sin(clock * 1.3 + (q.phase0 || 0)) * 0.01, o = T.body === 'anky' ? 0.6 : 1;
  clay('body', mul(F, trs(0, o, 0)), ...cols);
  const end = tailOf(clay, F, R, q, D, cols, walk * 0.6, null), track = clamp(q.look || 0, -0.6, 0.6) * (1 - D.charge);
  const face = (H, wide) => { const [ex, ey, ez, er] = R.eye; for (const s of [-1, 1]) tools.eye(s * ex, ey, ez, er, T.war ? [1, 0.2, 0.08] : [0.95, 0.6, 0.15], { e: T.war ? 0.9 : q.awake ? 0.35 : 0, slit: T.war || q.awake ? 1 : 0, frame: H, look: 1.1, lid: [...dim(A, 0.72), MAT.scales], tilt: 0.3 }); };
  let H;
  if (T.body === 'trike') {
    H = mul(F, trs(0, R.hub[0], R.hub[1], track * 0.7 + (D.ready ? Math.sin(clock * 7) * 0.08 : 0), D.charge * 0.5 + D.ready * 0.4 + breath - D.toss * 0.75 + rear * 0.7 + 0.05)); const S = T.war ? [0.72, 0.74, 0.78, MAT.metal] : [0.88, 0.82, 0.66, MAT.wet];
    clay('head', H, A, B, C, NAIL); clay('frill', H, A, [0.95, 0.72, 0.25, MAT.scales], C); clay('rim', H, NAIL); clay('nosehorn', H, S); clay('jaw', mul(H, trs(0, 0, 0, 0, D.toss * 0.2 + D.roar * 0.4)), B, NAIL); for (const s of [-1, 1]) clay('horn', mul(H, trs(s * 0.105, 0.145, 0.21, s * 0.16, 0.0, 0, s, 1, 1)), S, T.war ? HAZARD : [0.32, 0.26, 0.2, MAT.wet]);
    if (T.war) { clay('steel', H, PLATE, [0.85, 0.85, 0.82, MAT.grip], [0.75, 0.1, 0.07, MAT.grip]); clay('helm', H, PLATE, IRON); }
  } else if (T.body === 'stego') {
    clay('neck', mul(F, trs(0, 0.76, 0.72)), ...cols); H = mul(F, trs(0, R.hub[0], R.hub[1], track, 0.18 + breath * 3 + Math.sin(clock * 0.6) * 0.06)); clay('head', H, ...cols, NAIL); const hot = 1 + there(q.awake ? (clock * 0.5) % 1 : 0, 0, 0.3, 0.5, 1) * 0.35; clay('plates', F, [...A.map((v, i) => lerp(v, C[i], 0.35)), MAT.scales], [...C.map(v => v * hot), MAT.scales]);
    const E = mul(end, trs(0, 0, R.tail[2])); if (T.war) { clay('blades', E, [0.76, 0.78, 0.82, MAT.metal]); clay('helm', H, PLATE, IRON); } else clay('thago', E, [0.86, 0.8, 0.64, MAT.wet]);
  } else if (T.body === 'anky') {
    H = mul(F, trs(0, R.hub[0], R.hub[1], track, 0.12 + breath * 2)); clay('scutes', F, T.war ? [0.6, 0.62, 0.66, MAT.metal] : [...dim(C, 1.7), MAT.scales]); clay('head', H, ...cols, [...dim(C, 1.5), MAT.scales]); const E = mul(end, trs(0, 0, R.tail[2] - 0.02)); clay('club', E, T.war ? IRON : [...dim(C, 1.5), MAT.scales]); if (T.war) { clay('mace', E, [0.76, 0.78, 0.82, MAT.metal]); clay('helm', H, PLATE, IRON); }
  } else {
    // A neck in three pieces, following each other round
    const sway = Math.sin(clock * 0.5 + (q.phase0 || 0)) * 0.08; let N = mul(F, trs(0, 1.34, 0.56, track * 0.3 + sway, 0.0 + rear * 0.8)); clay('n1', N, ...cols); N = mul(N, trs(0, 0.42, 0.18, track * 0.3 + sway, 0.02)); clay('n2', N, ...cols); N = mul(N, trs(0, 0.44, 0.12, track * 0.3 + sway, 0.05)); clay('n3', N, ...cols); H = mul(N, trs(0, 0.4, 0.12, track * 0.3, 0.25 + breath * 2)); clay('head', H, A, B);
    if (T.war) clay('helm', H, PLATE, IRON);
  }
  face(H);
  if (T.war) { clay('mail', mul(F, trs(0, o, 0)), PLATE, IRON, HAZARD); mounted(tools, T, q, F, true); if (R.saddle && q.rider !== false) riding(tools, T, q, R.saddle[0], R.saddle[1], 'visor'); }
  for (const s of [-1, 1]) for (const [x, z, o2, u, l, ky, kz] of [[fx, fz, 0, 'fu', 'fl', -0.48, -0.03], [hx, hz, Math.PI * 0.75, 'hu', 'hl', -0.46, 0.09]]) {
    const fore = u === 'fu', w = walk + o2 + (s > 0 ? Math.PI : 0), size = fore ? R.low || 1 : 1, up = fore ? rear : 0, swing = -Math.sin(w) * 0.3 * go - up * 1.1 + (fore ? rear : 0), bend = Math.max(0, Math.cos(w)) * 0.55 * go + up * 1.6, P = fore ? mul(F, trs(s * x, len * size * 0.98, z, 0, swing, 0, s, size, 1)) : trs(s * x, len * 0.97 + bob, z, 0, swing, 0, s, 1, 1), K = mul(P, trs(0.01, len * ky, len * kz, 0, bend));
    clay(u, P, A, B); clay(l, K, A, NAIL); if (T.war) clay('guard', K, PLATE, HAZARD);
  }
}
Object.assign(DRAWN, { trike: drawQuad, stego: drawQuad, anky: drawQuad, brachio: drawQuad }); for (const k of ['rex', 'spino', 'carno', 'theri', 'raptor', 'dilo', 'pachy']) DRAWN[k] = drawTheropod;

// Off the ground, and under the water
DRAWN.ptero = (M, q, L, T) => {
  const tools = dressed(M, q, L, T), { clay, put } = tools, A = T.coat, B = T.belly, C = T.mark, dive = q.dive > 0 ? 1 : 0, flap = Math.sin((q.beat || 0) * 0.5) * (dive ? 0.08 : 0.42) + (dive ? 0.3 : 0.06), late = Math.sin((q.beat || 0) * 0.5 - 0.9) * (dive ? 0.05 : 0.4), H = trs(0, 0.13, 0.42, 0, 0.12 - dive * 0.2), gape = 0.06 + Math.max(0, q.grab || 0) * 0.4 + dive * 0.25, SKIN = [...A.map((v, i) => lerp(v, C[i], 0.35)), MAT.wet]; tools.at = M;
  clay('top', trs(0, 0, 0), A, B); clay('low', trs(0, 0, 0), A, B); clay('head', H, A, B, C, [0.75, 0.62, 0.4, MAT.wet]); clay('jaw', mul(H, trs(0, 0, 0, 0, gape)), A, [0.7, 0.56, 0.36, MAT.wet]); for (const s of [-1, 1]) tools.eye(s * 0.045, 0.05, 0.075, 0.016, T.war ? [1, 0.2, 0.08] : [1, 0.7, 0.1], { e: 0.6, slit: 1, frame: H, look: 1.0, lid: [...dim(A, 0.7), MAT.scales] });
  for (const s of [-1, 1]) { const W1 = trs(s * 0.1, 0.05, 0.12, 0, 0, s * flap, s, 1, 1), W2 = mul(W1, trs(0.62, 0, 0.1, 0, 0, late)); clay('bone', W1, A); clay('wing', W1, SKIN); clay('bone2', W2, A); clay('tip', W2, SKIN); }
  if (T.war) { clay('harness', trs(0, 0, 0), [...dim(T.camo[0], 0.7), MAT.knit]); clay('helm', H, [...dim(T.camo[0], 0.82), MAT.grip]); mounted(tools, T, q, trs(0, 0, 0), false); if (!(q.load > 0)) tools.from('drone')('bomb', trs(0, -0.22, -0.05, 0, 0, 0, 1), [0.2, 0.26, 0.14, MAT.grip], HAZARD); }
};
DRAWN.mosa = (M, q, L, T) => {
  const tools = dressed(M, q, L, T, m => m, 1), { clay } = tools, w = q.phase || 0, cols = [T.coat, T.belly, T.mark], gape = q.air > 0.5 ? 0.6 : 0.08 + Math.max(0, Math.sin(clock * 0.9)) * 0.08, H = trs(Math.sin(w) * 0.03, 0.0, 0.88, Math.sin(w) * 0.14, 0), J = mul(H, trs(0, 0, 0, 0, gape)); clay('body', trs(0, 0, 0, Math.sin(w - 0.4) * 0.08), ...cols); clay('head', H, ...cols); clay('jaw', J, ...cols); clay('teeth', H, FANG); clay('lower', J, FANG); if (gape > 0.2) tools.put('sphere', mul(J, trs(0, 0, 0.28, 0, 0, 0, 0.07, 0.02, 0.24)), TONGUE, MAT.wet);
  for (const s of [-1, 1]) { tools.eye(s * 0.128, 0.07, 0.2, 0.024, [1, 0.8, 0.2], { e: 0.6, slit: 1, frame: H, look: 1, lid: [...dim(T.coat, 0.7), MAT.scales] }); for (const [z, k] of [[0.45, 1], [-0.4, 0.75]]) clay('fin', trs(s * 0.19, -0.1, z, s * 0.25, 0, s * (Math.sin(w * 0.7 + z * 3) * 0.35 - 0.1), s * k, k, k), T.coat); }
  let N = trs(0, 0.01, -0.68, Math.sin(w - 0.8) * 0.2); [0.42, 0.4, 0.36].forEach((l, i) => { clay('t' + (i + 1), N, ...cols); N = mul(N, trs(0, 0, -l, Math.sin(w - 1.2 - i * 0.6) * 0.26)); }); clay('fluke', mul(N, trs(0, 0, 0.12)), [...dim(T.coat, 0.85), MAT.scales]);
};
