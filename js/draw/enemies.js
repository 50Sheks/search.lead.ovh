/* Poses and draws enemies and giants */
'use strict';

/* ================= Drawing ================= */
const ORANGE = [1, 0.55, 0.16];

// What each kind of body is covered in
const FUR = MAT.fur, COATS = { bear: FUR, fox: FUR, wolf: FUR, cat: FUR, owl: FUR, deer: FUR, boar: FUR, ape: FUR, rat: FUR, walrus: MAT.wet, snake: MAT.scales, gator: MAT.scales, scorpion: MAT.wet, shark: MAT.wet, theri: FUR, ptero: FUR, soldier: MAT.knit, robot: MAT.metal };
for (const k of ['rex', 'spino', 'carno', 'raptor', 'dilo', 'pachy', 'trike', 'stego', 'anky', 'brachio', 'mosa', 'kraken']) COATS[k] = MAT.scales;
for (const k of ['drone', 'robodog', 'mine', 'siren', 'truck', 'sidecar', 'heli', 'tank', 'mech', 'train', 'gunboat', 'bomber', 'mole', 'haddock']) COATS[k] = MAT.grip;
const GLINT = trs(0.32, 0.42, 0.72, 0, 0, 0, 0.3), HEADY = /^(head|jaw|ear|sharp|beak|tusk|horn|teeth|lower|helm|goggles|frill|neck|quills)$/, TEETH = [1, 0.98, 0.9], GOLD = [1, 0.78, 0.22], dim = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
/* The tools for putting one together.
   put: a plain shape. clay: a sculpted part, with a colour for each number it's painted in ([r, g, b, surface]).
   from: parts of some other model. eye: an eyeball with a pupil, a glint and a heavy lid. rope: a smooth, tapering line through some points. crown: for bosses */
function dressed(M, q, L, T, turn = m => m, blush = 0.7) {
  const hurt = (q.hurt || 0) * blush, near = L !== R.simple, hide = T.skin === 'drone' ? MAT.grip : COATS[T.body] || 0, [ex, ey, ez, zoom] = Batch.eye, big = hypot(M[0], M[1], M[2]);
  // kit: the set of parts for how far off it is. many: one step plainer, for small parts there are lots of
  const pick = mine => close && (away < 5 ? mine.close || mine.half : mine.half || mine.close) || far && mine.tiny || mine.plain || mine.tiny || {}, away = hypot(M[12] - ex, M[13] - ey, M[14] - ez) * zoom / Math.max(0.8, big) / (T.roam ? 3 : 1), close = near && away < 9 && q.lead !== false, far = away > 12 || !near, mine = models[kin(T)] || {}, kit = pick(mine), many = close && away < 5 ? kit : close && mine.plain || mine.tiny || kit, lids = away > 24 ? null : close && models.eye?.close || models.eye?.plain;
  const add = (b, m, c, e) => b.add(m, lerp(c[0], 1, hurt), lerp(c[1], 0.35, hurt), lerp(c[2], 0.3, hurt), e);
  const put = (mesh, m, c, e = 0) => {
    const W0 = mul(M, turn(m, mesh)); if (!near) { add(L[mesh], W0, c, e); return; }
    const dark = c[0] + c[1] + c[2] < 0.3, skin = !e && (c === T.coat || c === T.belly || hide <= MAT.metal && hide >= MAT.grip);
    add(L[mesh === 'box' ? 'soft' : mesh], W0, c, e || (c === T.scarf && mesh !== 'cone' && hide !== MAT.metal && hide !== MAT.grip ? MAT.knit : skin && !dark ? hide : dark ? MAT.wet : 0));
  };
  const cover = (set, m, part, cols) => { if (!set) return; const W0 = mul(M, turn(m, part)); for (let i = 0; i < set.length; i++) if (set[i]) { const c = cols[i] || cols[0]; add(set[i], W0, c, c[3] ?? hide); } };
  const clay = (part, m, ...cols) => cover((MANY.test(part) ? many : kit)[part], m, part, cols);
  const from = name => { const set = pick(models[name] || {}); return (part, m, ...cols) => cover(set[part], m, part, cols); };       // the same, from another model: a helmet, a gun
  const eye = (x, y, z, r, c, { e = 0, slit = 0, tilt = 0.45, lid = dim(T.coat, 0.82), ball = null, look = 0.35, frame = null, shut = 0.1 } = {}) => {
    const s = Math.sign(x) || 1, P = trs(x, y, z, s * look, 0, 0, r), B = frame ? mul(frame, P) : P, W0 = mul(M, turn(B, 'eye'));
    add(L.sphere, W0, ball || c, ball || !near ? 0 : e || MAT.wet); if (ball) add(L.sphere, mul(W0, trs(-s * 0.12, 0, 0.42, 0, 0, 0, 0.62)), c, near ? e || MAT.wet : e);
    const k = ball ? 0.36 : 0.52, d = ball ? 0.74 : 0.6; add(L.sphere, mul(W0, trs(ball ? -s * 0.12 : 0, 0, d, 0, 0, 0, slit > 0 ? k * 0.42 : k, slit < 0 ? k * 0.5 : k * 1.1, 0.42)), [0.01, 0.01, 0.015], near ? MAT.wet : 0);
    if (close) add(L.sphereFar, mul(W0, GLINT), [1, 1, 1], 1);
    if (lids && lid) add(lids.lid[0], mul(W0, trs(0, 0, 0, 0, shut, s * tilt)), lid, lid[3] ?? (hide === MAT.knit ? 0 : hide));
  };
  const rope = (pts, wide, c, e, step) => { for (let i = 0; i < pts.length; i++) { const r = wide(i / (pts.length - 1)), k = step ? step(i) : c; put('sphere', trs(...pts[i], 0, 0, 0, r), k, e); if (i) { const v = wide((i - 0.5) / (pts.length - 1)); put('cyl', between(pts[i - 1], pts[i], v), k, e); } } };
  const crown = (y, z, w) => {
    put('cyl', trs(0, y, z, 0, 0, 0, w, 0.08, w), GOLD, MAT.metal); if (near) for (const h of [-0.04, 0.04]) put('torus', trs(0, y + h, z, 0, 0, 0, w, w * 0.9, w), GOLD, MAT.metal);
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, x = Math.sin(a), v = Math.cos(a); put('cone', trs(x * w * 0.86, y + 0.1, z + v * w * 0.86, 0, 0, 0, 0.045, 0.14, 0.045), GOLD, near ? MAT.metal : 0.25); if (near) { put('sphere', trs(x * w * 0.86, y + 0.175, z + v * w * 0.86, 0, 0, 0, 0.022), GOLD, 0.3); put('sphere', trs(x * w * 0.98, y, z + v * w * 0.98, 0, 0, 0, 0.026), i % 2 ? [0.1, 0.35, 1] : [0.95, 0.08, 0.15], 0.35); } }
  };
  return { put, clay, from, eye, rope, crown, near, close, far, hide };
}
// Sticks of dynamite: x, y, z of each one, with caps, a fuse and tape
const sticks = (put, near, list, w, h, tilt = 0) => { for (const [x, y, z] of list) { put('cyl', trs(x, y, z, 0, tilt, 0, w, h, w), [0.85, 0.12, 0.1], 0.2); if (near) { for (const k of [-1, 1]) put('cyl', mul(trs(x, y, z, 0, tilt), trs(0, k * h * 0.47, 0, 0, 0, 0, w * 1.05, h * 0.07, w * 1.05)), [0.85, 0.75, 0.5], MAT.knit); put('cylFar', mul(trs(x, y, z, 0, tilt), trs(0, h * 0.58, 0, 0, 0.5, 0.3, 0.006, h * 0.2, 0.006)), [0.9, 0.85, 0.7]); } } };

// How each body fights up close. lunge: metres forward. rear, dip: lean drawing back, then striking (radians, down is +).
// head: the parts that move with it, turning about [y, z]; nod: how far, drawing back then striking. claws: how much it uses its front paws
const FIGHT = {
  bear: { lunge: 0.35, rear: -0.42, dip: -0.16, neck: [1.1, 0.85], head: m => m[14] > 0.95 && m[13] > 0.9, nod: [0.1, 0.35], claws: 1 },
  fox: { lunge: 0.35, rear: -0.12, dip: 0.05, neck: [0.85, 0.35], head: m => m[14] > 0.42 && m[13] > 0.85 && Math.abs(m[12]) < 0.19, nod: [-0.3, 0.35], claws: 0.3 },
  wolf: { lunge: 0.5, rear: -0.15, dip: 0.06, neck: [0.9, 0.4], head: m => m[14] > 0.45 && m[13] > 0.85, nod: [-0.4, 0.3], claws: 0.35 },
  cat: { lunge: 0.4, rear: -0.45, dip: -0.12, neck: [0.85, 0.5], head: m => m[14] > 0.6 && m[13] > 0.82, nod: [0.15, 0.3], claws: 1 },
  snake: { lunge: 0.1, rear: 0, dip: 0 },
  scorpion: { lunge: 0.2, rear: 0.08, dip: -0.06, neck: [0.6, -0.75], head: m => m[13] > 0.62 && m[14] < 0.15 && Math.abs(m[12]) < 0.05, nod: [-0.3, 0.6] },
  gator: { lunge: 0.5, rear: -0.1, dip: 0.04 },
  boar: { lunge: 0.5, rear: 0.1, dip: -0.1, neck: [0.62, 0.55], head: m => m[14] > 0.55 && m[13] > 0.4, nod: [0.5, -0.6] },
  deer: { lunge: 0.5, rear: -0.3, dip: 0.12, neck: [1.3, 0.55], head: m => m[13] > 1.2, nod: [0.2, 0.9], claws: 0.6 },
  ape: { lunge: 0.4, rear: -0.3, dip: 0.15 },
  rat: { lunge: 0.35, rear: -0.1, dip: 0.05 },
  raptor: { lunge: 0.4, rear: -0.18, dip: 0.12 },
  dilo: { lunge: 0.35, rear: -0.18, dip: 0.12 },
  pachy: { lunge: 0.45, rear: -0.1, dip: 0.3 }
};
const throws = T => T.moves.includes('throw');
// Where an animal is in its attack, throw or reload, each from 0 to 1. wind: drawn back. hit: striking or just thrown. dip: stooping for more. fresh: how much of the next one it has
function motion(q) {
  const a = q.atk || 0, p = q.load > 0 ? 1 - q.load / q.loadFor : 1, cock = q.wind > 0 ? span(0.55 - q.wind, 0, 0.3) : 0;
  return { p, cock, wind: a > 0 ? there(a, 0, 0.12, 0.15, 0.21) : 0, hit: a > 0 ? there(a, 0.13, 0.19, 0.28, BLOW_END) : 0, flung: p < 1 ? 1 - span(p, 0.03, 0.2) : 0, dip: p < 1 ? there(p, 0.16, 0.36, 0.48, 0.7) : 0, fresh: p < 1 ? span(p, 0.4, 0.62) : 1 };
}
// The same, as a lean for the whole body and a turn for the head
function stance(M, T, q, V) {
  const F = FIGHT[T.body]; if (!F || q.part) return [M, null];
  const back = Math.max(V.wind, throws(T) ? V.cock : 0), go = Math.max(V.hit, throws(T) ? V.flung * 0.8 : 0), upright = false, z = T.nose > 0.8 && !upright ? -0.4 : 0;
  const lean = back * F.rear + go * F.dip + (throws(T) ? V.dip * (upright ? 0.5 : 0.12) : 0), N = F.neck, nod = N ? back * F.nod[0] + go * F.nod[1] : 0;
  return [lean || V.hit || V.wind ? mul(M, mul(trs(0, 0, z + V.hit * F.lunge - V.wind * 0.08, 0, lean), trs(0, 0, -z))) : M, nod ? mul(trs(0, N[0], N[1], 0, nod), trs(0, -N[0], -N[1] + V.hit * 0.08)) : null, F];
}

// Four legs or wings. A lightsaber cuts these into front ('top') and back ('low') halves.
function drawBeast(M, q, L) {
  const T = TYPES[q.type], part = q.part || 'all', A = T.coat, B = T.belly, C = T.scarf, D = dim(A, 0.55), DARK = [0.05, 0.05, 0.07], PINK = [0.85, 0.5, 0.52, MAT.wet];
  const V = motion(q), { p: lp, wind, hit, cock, flung, dip, fresh } = V, whole = part === 'all', leap = whole && q.air > 0 && !T.flies, jaw = Math.max(wind, leap ? 0.8 : 0), [M1, J, F] = stance(M, T, q, V); M = M1;
  const tools = dressed(M, q, L, T, (m, name) => J && (HEADY.test(name) || F.head(m)) ? mul(J, m) : m), { near, close } = tools, kept = m => whole || (part === 'top') === (m[14] >= 0);
  const put = (mesh, m, c, e) => { if (kept(m)) tools.put(mesh, m, c, e); }, clay = (name, m, ...c) => { if (name === 'body') { if (part !== 'low') tools.clay('top', m, ...c); if (part !== 'top') tools.clay('low', m, ...c); } else if (kept(m)) tools.clay(name, m, ...c); };
  const eye = (x, y, z, ...o) => { if (whole || part === 'top') tools.eye(x, y, z, ...o); }, rope = (pts, ...o) => { if (kept(trs(...pts[0]))) tools.rope(pts, ...o); }, crown = (...o) => { if (part !== 'low') tools.crown(...o); };
  const walk = q.phase || 0, flat = Math.PI / 2;
  // Whiskers either side of a nose at y, z
  const whiskers = (y, z, l, x = 0.05, c = [0.93, 0.93, 0.9]) => { if (near) for (const s of [-1, 1]) for (let i = -1; i < 2; i++) put('cylFar', trs(s * (x + l / 2), y + i * 0.018, z - Math.abs(i) * 0.01, s * 0.3, 0, flat + s * i * 0.2, 0.0025, l, 0.0025), c); };
  const nose = (y, z, w, c = DARK) => { put('sphere', trs(0, y, z, 0, 0.2, 0, w, w * 0.72, w * 0.7), c, MAT.wet); if (close) for (const s of [-1, 1]) put('sphere', trs(s * w * 0.42, y - w * 0.12, z + w * 0.55, 0, 0, 0, w * 0.2), [0, 0, 0]); };
  const fangs = (list, c = TEETH) => { for (const [x, y, z, h, up, frame] of list) for (const s of [-1, 1]) { const P = trs(s * x, y, z, 0, up ? 0 : Math.PI, 0, h * 0.2, h, h * 0.2); put('cone', frame ? mul(frame, P) : P, c, near ? MAT.wet : 0); } };
  if (!whole) put('cyl', trs(0, T.mid, part === 'top' ? 0.01 : -0.01, 0, flat, 0, ...(T.body === 'bear' ? [0.45, 0.04, 0.43] : [0.17, 0.04, 0.17])), [1, 0.62, 0.2], 1);
  // Knees and hocks bend as the foot comes forward
  const legs = (x, front, back, len, ...c) => {
    for (const s of [-1, 1]) for (const [z, o, u, l, ky, kz] of [[front, 0, 'fu', 'fl', -0.5, -0.04], [back, Math.PI, 'hu', 'hl', -0.4, 0.13]]) {
      const fore = z > 0, paw = fore && F ? (wind * 2.1 + hit * 1.1) * (F.claws || 0) * (s > 0 ? 1 : 0.5) + (T.body === 'fox' && s > 0 && lp < 1 ? there(lp, 0.06, 0.2, 0.82, 0.96) * 2 : 0) : 0, turn = walk * 0.8 + o + (s > 0 ? Math.PI : 0), rest = 1 - Math.min(1, paw);
      const jump = leap && F && F.claws, swing = jump ? (fore ? -1.15 : 0.9) : Math.sin(turn) * 0.42 * rest - paw, bend = jump ? 0.3 : Math.max(0, -Math.cos(turn)) * 0.8 * rest + Math.min(1, paw) * 0.35 * (1 - hit), H = trs(s * x, len, z, 0, swing), K = mul(H, trs(0, len * ky, len * kz, 0, bend));
      clay(u, H, ...c); clay(l, K, ...c); if (close && !/^(fox|deer|boar)$/.test(T.body)) { const y = len * (fore ? -0.5 : -0.6), w = T.body === 'bear' ? 0.155 : T.body === 'gator' ? 0.088 : T.body === 'rat' ? 0.045 : 0.075, f = len * (fore ? 0.04 : -0.1); for (const k of [-1, 0, 1]) put('cone', mul(K, trs(k * w * 0.55, y + w * 0.3, f + w * (k ? 1.85 : 2.05), 0, 1.95, 0, w * 0.13, w * 0.6, w * 0.13)), [0.16, 0.13, 0.12], MAT.wet); }
    }
  };
  tools.at = M;
  // Whatever the army has put on it
  const GEAR = T.camo?.[0] || A, PLATE = [...dim(GEAR, 0.8), MAT.grip], TRIM = [0.09, 0.095, 0.1, MAT.metal], CLOTH = [...GEAR, MAT.knit];
  if (T.body === 'bear') {
    const n = Math.sin(walk * 0.8) * 0.03, H = trs(0, 1.1 + n, 0.95); legs(0.27, 0.5, -0.62, 0.8, A); clay('body', trs(0, 1, 0), A); clay('head', H, A, B, dim(B, 0.6)); clay('jaw', trs(0, 1.03 + n, 1.22, 0, 0.06 + jaw * 0.45), B);
    nose(1.135 + n, 1.6, 0.06); if (jaw > 0.05) put('sphere', trs(0, 1.03 + n, 1.4, 0, 0.2, 0, 0.075, 0.05, 0.14), [0.55, 0.12, 0.14], MAT.wet); fangs([[0.055, 1.01 + n, 1.53, 0.075], [0.045, 1.0 + n - jaw * 0.1, 1.47, 0.06, 1]]);
    for (const s of [-1, 1]) eye(s * 0.1, 1.232 + n, 1.375, 0.038, [0.16, 0.08, 0.04]);
    if (T.kit?.plates) { clay('mail', trs(0, 1, 0), PLATE, TRIM, [0.85, 0.62, 0.1, MAT.grip]); clay('helm', H, PLATE, TRIM); }
    if (T.kit?.rider) riding(tools, T, q, 1.42, -0.12, T.kit.rider, T.kit.gold);
  } else if (T.body === 'fox') {
    const wag = Math.sin(walk * 0.8 + clock * 2) * 0.25; legs(0.095, 0.27, -0.33, 0.5, A, B, [0.09, 0.07, 0.07, FUR]); clay('body', trs(0, 0.66, 0), A, B); clay('head', trs(0, 0.86, 0.38), A, B); clay('jaw', trs(0, 0.89, 0.62, 0, 0.05 + jaw * 0.4), B); clay('tail', trs(0, 0.72, -0.42, wag, Math.sin(clock * 1.7) * 0.08), A, B);
    nose(0.93, 0.868, 0.024); whiskers(0.905, 0.8, 0.13, 0.03);
    for (const s of [-1, 1]) {
      clay('ear', trs(s * 0.088, 1.06, 0.455, s * 0.25, -0.12, s * -0.2), A, DARK);
      eye(s * 0.066, 1.0, 0.61, 0.026, [0.95, 0.6, 0.12], { e: 0.3, slit: 1, lid: [...D, FUR] });
    }
  } else if (T.body === 'wolf') {
    const lope = q.air > 0 ? 0 : Math.sin(walk * 0.8) * 0.04, g = 0.08 + jaw * 0.5 - hit * 0.08, H = trs(0, 0.98 + lope, 0.45), Q = trs(0, 0.965 + lope, 0.68, 0, g);
    legs(0.13, 0.34, -0.45, 0.66, A); clay('body', trs(0, 0.8 + lope, 0), A, B, D); clay('head', H, A, B, D); clay('jaw', Q, B); clay('tail', trs(0, 0.86 + lope, -0.64, Math.sin(clock * 5) * 0.2, leap ? -0.7 : 0), A, B, D);
    if (T.kit?.vest) { clay('vest', trs(0, 0.8 + lope, 0), CLOTH, TRIM, [0.9, 0.9, 0.88, MAT.knit]); if (near) put('sphere', trs(0, 1.035 + lope, 0.1, 0, 0, 0, 0.03), [1, 0.2, 0.1], Math.sin(clock * 6) > 0 ? 0.9 : 0.1); }
    nose(1.042 + lope, 1.022, 0.034); put('sphere', mul(Q, trs(0, 0.025, 0.13, 0, 0, 0, 0.032, 0.012, 0.13)), [0.95, 0.42, 0.45], MAT.wet); fangs([[0.04, 0.965 + lope, 0.965, 0.07], [0.036, 0.035, 0.24, 0.05, 1, Q]]);
    if (close) for (let i = 0; i < 4; i++) fangs([[0.052 + i * 0.004, 0.978 + lope, 0.92 - i * 0.045, 0.032]]);
    for (const s of [-1, 1]) { clay('ear', trs(s * 0.085, 1.165 + lope, 0.545, s * 0.3, -0.12 - jaw * 0.6, s * -0.16), D, [0.45, 0.28, 0.27, 0]); eye(s * 0.073, 1.106 + lope, 0.762, 0.03, [1, 0.72, 0.1], { e: 0.45, lid: [...D, FUR] }); }
  } else if (T.body === 'snake') {
    const wild = q.air > 0 ? 0.05 : 0.2, back = Math.max(wind, cock), far = Math.max(hit, flung * 0.4), reach = far * 0.75 - back * 0.22, sway = Math.sin(clock * 2.4 + (q.phase0 || 0)) * 0.07 * (1 - far), Y = (q.air > 0 ? 0.35 : 0.62) + back * 0.16 - far * 0.08, S2 = [...dim(A, 0.5), MAT.scales];
    const N = near ? 26 : 14, on = Array.from({ length: N }, (_, i) => { const k = i / (N - 1), a = k * 12; return [Math.sin(a * 0.85 + walk * 1.3) * wild * (0.4 + k), 0.11 - k * 0.05, 0.3 - a * 0.125]; }), tail = on[N - 1];
    rope(on, k => 0.128 - k * k * 0.07 - k * 0.018, A, near ? MAT.scales : 0, i => i % 4 === 1 ? S2 : A);
    for (let i = 0; i < 4; i++) put('sphere', trs(tail[0], 0.12 + i * 0.045, tail[2] - 0.06 - i * 0.035, 0, -0.9 + Math.sin(clock * 50) * 0.15, 0, 0.05 - i * 0.007, 0.03, 0.05 - i * 0.007), [0.86, 0.76, 0.5], MAT.wet);
    // The raised part: an S up from the ground to the back of the head
    const up = Array.from({ length: 11 }, (_, i) => { const k = i / 10, e = k * k * (3 - 2 * k); return [sway * e, lerp(0.11, Y, e) + Math.sin(k * Math.PI) * 0.02, 0.3 + Math.sin(k * Math.PI) * (0.17 - reach * 0.1) - Math.sin(k * TAU) * 0.05 + e * (0.18 + reach)]; });
    rope(up, k => 0.128 - k * 0.042, A, near ? MAT.scales : 0, i => i % 4 === 2 ? S2 : A); if (near) for (let i = 1; i < 10; i++) put('sphere', trs(up[i][0], up[i][1] - 0.02, up[i][2] + 0.05, 0, 0.3, 0, 0.074, 0.05, 0.062), [0.88, 0.8, 0.58], MAT.scales);
    const H = trs(sway, Y + 0.02, 0.57 + reach, 0, 0.1 - jaw * 0.35), Q = trs(sway, Y, 0.57 + reach, 0, 0.12 + jaw * 0.75); clay('head', H, A, [0.88, 0.8, 0.58], S2); clay('jaw', Q, [0.88, 0.8, 0.58]);
    if (jaw || hit) { put('sphere', mul(Q, trs(0, 0.025, 0.09, 0, 0, 0, 0.05, 0.012, 0.1)), [0.9, 0.35, 0.4], MAT.wet); } for (const s of [-1, 1]) put('cone', mul(H, trs(s * 0.042, -0.035 - jaw * 0.03, 0.17, 0, Math.PI - 0.4 * jaw, 0, 0.012, 0.07 + jaw * 0.08, 0.012)), TEETH, MAT.wet);
    if (lp < 1 && lp > 0.25) { const k = span(lp, 0.25, 0.85); put('sphere', trs(sway * k, lerp(0.12, Y, k), lerp(0.2, 0.5, k), 0, 0, 0, 0.17 * (1 - span(lp, 0.85, 1))), T.toss || B, 0.5); }
    if (Math.sin(clock * 9 + (q.phase0 || 0)) > 0) { put('box', mul(H, trs(0, 0.005, 0.27, 0, 0, 0, 0.01, 0.006, 0.14)), [0.9, 0.1, 0.15]); for (const s of [-1, 1]) put('box', mul(H, trs(s * 0.014, 0.005, 0.37, s * 0.35, 0, 0, 0.008, 0.006, 0.08)), [0.9, 0.1, 0.15]); }
    for (const s of [-1, 1]) eye(s * 0.073, 0.072, 0.099, 0.026, [1, 0.8, 0.1], { e: 0.5, slit: 1, lid: S2, look: 0.8, frame: H });
  } else if (T.body === 'scorpion') {
    const jab = Math.max(hit, flung) * 0.5, snap = 0.28 + wind * 0.4 + Math.max(0, Math.sin(clock * 5 + (q.phase0 || 0))) * 0.35, reach = hit * 0.2 - wind * 0.08;
    clay('body', trs(0, 0.38, 0), A, B);
    for (let i = 0; i < 10; i++) { const a = i / 9 * (3.9 + jab), w = 0.112 - i * 0.004; clay('bead', trs(0, 0.92 - Math.cos(a) * 0.52, -0.6 - Math.sin(a) * 0.5, 0, Math.atan2(-0.5 * Math.cos(a), 0.52 * Math.sin(a)), 0, w, 0.13, w), A, B); }
    clay('sting', trs(0, 1.2 - jab * 0.3, -0.12 + jab * 0.2, 0, 0.35 + jab * 0.5, 0, throws(T) ? 0.6 + fresh * 0.4 + dip * Math.sin(clock * 24) * 0.12 : 1), [...C, throws(T) ? 0.05 + fresh * 0.4 : 0.3], [...DARK, MAT.wet]);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) { const k = Math.sin(walk * 1.6 + i * 1.7 + s) * 0.12; clay('leg', trs(s * 0.22, 0.38 + Math.max(0, k) * 0.4, 0.3 - i * 0.15, s * (0.5 - i * 0.36) + k * s, 0, 0, s, 1, 1), A, B); }
      const elbow = [s * 0.44, 0.44, 0.5 + reach * 0.4], H = trs(s * 0.42, 0.44, 0.86 + reach, s * -0.3, -0.1, 0, s, 1, 1);
      put('cyl', between([s * 0.16, 0.38, 0.4], elbow, 0.05), A); put('sphere', trs(...elbow, 0, 0, 0, 0.066), A); put('cyl', between(elbow, [s * 0.44, 0.43, 0.78 + reach], 0.055), A); clay('hand', H, A, B); clay('nip', mul(H, trs(-0.065, 0, 0.24, -snap)), A, B);
      eye(s * 0.07, 0.535, 0.385, 0.036, [1, 0.35, 0.1], { e: 0.7, lid: [...D, MAT.wet] }); if (near) for (let i = 0; i < 2; i++) put('sphere', trs(s * (0.13 + i * 0.03), 0.5 - i * 0.02, 0.41 - i * 0.03, 0, 0, 0, 0.016), DARK); fangs([[0.05, 0.36, 0.5, 0.09]], [0.2, 0.08, 0.05]);
    }
  } else if (T.body === 'cat') {
    const lope = q.air > 0 ? 0 : Math.sin(walk * 0.8) * 0.04, tabby = T.skin === 'tiger', S2 = tabby ? [0.06, 0.04, 0.03, FUR] : A;
    legs(0.135, 0.4, -0.49, 0.64, A); clay('body', trs(0, 0.76 + lope, 0), A, B, S2); clay('head', trs(0, 0.88 + lope, 0.55), A, B, S2); clay('jaw', trs(0, 0.9 + lope, 0.74, 0, 0.05 + jaw * 0.5), B); nose(0.985 + lope, 0.925, 0.028, [0.72, 0.34, 0.34]);
    if (jaw > 0.05) put('sphere', trs(0, 0.915 + lope, 0.82, 0, 0.2, 0, 0.05, 0.035, 0.07), [0.5, 0.1, 0.12], MAT.wet); fangs([[0.034, 0.905 + lope, 0.9, 0.075], [0.028, 0.9 + lope - jaw * 0.05, 0.865, 0.045, 1]]); whiskers(0.94 + lope, 0.89, 0.18, 0.05);
    for (const s of [-1, 1]) { clay('ear', trs(s * 0.1, 1.1 + lope, 0.63, s * 0.35, -0.1 - jaw * 0.6, s * -0.3), A, [0.75, 0.45, 0.42, 0]); eye(s * 0.076, 1.045 + lope, 0.803, 0.033, [0.8, 0.95, 0.25], { e: 0.4, slit: 1, lid: [...D, FUR] }); }
    const n = near ? 14 : 7; rope(Array.from({ length: n }, (_, j) => { const i = j / (n - 1) * 6; return [Math.sin(clock * 3 + i * 0.6) * i * 0.03, 0.84 + lope - i * 0.07 + Math.max(0, i - 3) ** 1.3 * 0.14, -0.62 - i * 0.125]; }), k => 0.056 - k * 0.012, A, near ? FUR : 0, i => i > n * 0.82 || tabby && i % 3 === 1 ? [...dim(A, 0.3)] : A);
  } else if (T.body === 'gator') {
    const sway = Math.sin(walk * 0.9) * 0.16, gape = q.slide > 0 ? 0.55 : (0.1 + Math.max(0, Math.sin(clock * 1.7 + (q.phase0 || 0))) * 0.25) * (1 - hit) + wind * 0.85, IVORY = [0.97, 0.96, 0.86], S2 = [...dim(A, 0.6), MAT.scales];
    legs(0.32, 0.4, -0.45, 0.32, A); clay('body', trs(0, 0.36, 0), A, B, S2);
    const n = near ? 15 : 8, line = Array.from({ length: n }, (_, j) => { const i = j / (n - 1) * 7; return [sway * (i + 0.4) * 0.33 * Math.sin(1 + i * 0.35), 0.32 - i * 0.03, -0.72 - i * 0.2]; }), wide = k => 0.215 * (1 - k) ** 0.8 + 0.018; rope(line, wide, A, near ? MAT.scales : 0, i => i % 3 === 1 ? S2 : A);
    for (let i = 0; i < n - 1; i++) for (const s of i < n * 0.55 ? [-1, 1] : [0]) put('cone', trs(line[i][0] + s * 0.07, line[i][1] + wide(i / (n - 1)) + 0.02, line[i][2], 0, -0.4, s * -0.25, 0.035, 0.12, 0.06), S2, near ? MAT.scales : 0);
    const upper = trs(0, 0.44, 0.85, 0, -gape * 0.6, 0), lower = trs(0, 0.36, 0.85, 0, gape * 0.4, 0); clay('head', upper, A, B); clay('jaw', lower, A, B);
    put('sphere', mul(lower, trs(0, 0.045, 0.3, 0, 0, 0, 0.1, 0.02, 0.28)), [0.85, 0.35, 0.36], MAT.wet); put('sphere', mul(upper, trs(0, -0.035, 0.3, 0, 0, 0, 0.1, 0.025, 0.32)), [0.7, 0.25, 0.27], MAT.wet);
    const teeth = close ? 9 : 5; for (const s of [-1, 1]) { for (let i = 0; i < teeth; i++) { const k = i / (teeth - 1), h = 0.06 + (i % 3 === 1 ? 0.035 : 0); put('cone', mul(upper, trs(s * (0.155 - k * 0.04), -0.06, 0.12 + k * 0.56, 0, Math.PI, 0, 0.016, h, 0.016)), IVORY, MAT.wet); if (i < teeth - 1) put('cone', mul(lower, trs(s * (0.15 - k * 0.045), 0.05, 0.16 + k * 0.52, 0, 0, 0, 0.015, h * 0.9, 0.015)), IVORY, MAT.wet); } eye(s * 0.155, 0.142, 0.096, 0.052, [1, 0.8, 0.12], { e: 0.45, slit: 1, frame: upper, lid: S2, look: 0.7 }); }
  } else if (T.body === 'walrus') {
    const HIDE = [0.5, 0.36, 0.3, MAT.wet], COAT = [0.42, 0.13, 0.34, MAT.knit], TRIM = [0.92, 0.68, 0.16, MAT.knit], IVORY = [0.97, 0.94, 0.84], sway = Math.sin(walk) * 0.08, S0 = trs(0, 0, 0, 0, 0, sway);
    for (const s of [-1, 1]) clay('foot', trs(s * 0.22, 0.09, 0.08 + s * Math.sin(walk) * 0.16, s * 0.25), HIDE);
    clay('body', mul(S0, trs(0, 0.8, 0)), COAT, TRIM); clay('head', mul(S0, trs(0, 1.45, 0.03)), HIDE, [0.68, 0.52, 0.44, MAT.wet]);
    for (const s of [-1, 1]) {
      clay('tusk', trs(s * 0.1, 1.45, 0.36, 0, 0, s * 0.06), IVORY); eye(s * 0.13, 1.7, 0.288, 0.045, [0.12, 0.07, 0.05], { lid: HIDE, tilt: -0.3 }); put('capsule', trs(s * 0.13, 1.775, 0.3, 0, 0, flat + s * -0.3, 0.02, 0.1, 0.022), [0.2, 0.13, 0.1], near ? FUR : 0);
      clay('arm', trs(s * 0.4, 1.25, 0.1, 0, -0.9 - (q.flap || 0) * 0.3, s * 0.3, s, 1, 1), HIDE, COAT, TRIM); put('box', trs(s * 0.2, 0.98, 0.385, 0, -0.15, 0, 0.07, 0.75, 0.05), [0.13, 0.14, 0.12], MAT.knit);
      if (near) for (let i = 0; i < 9; i++) put('cylFar', trs(s * (0.09 + (i % 3) * 0.045), 1.4 - Math.floor(i / 3) * 0.006, 0.4 - (i % 3) * 0.02, 0, -0.2, s * (0.15 + (i % 3) * 0.15), 0.005, 0.15, 0.005), [0.92, 0.88, 0.76]);
    }
    nose(1.59, 0.42, 0.062, [0.2, 0.12, 0.1]); if (near) for (let i = 0; i < 3; i++) put('cyl', trs(0, 1.32 - i * 0.12, 0.4 + i * 0.012, 0, flat, 0, 0.028, 0.03, 0.028), GOLD, MAT.metal);
    put('cyl', trs(0, 1.86, 0, 0, -0.08, 0, 0.3, 0.13, 0.3), TRIM, near ? MAT.knit : 0); put('cyl', trs(0, 1.93, -0.01, 0, -0.08, 0, 0.34, 0.05, 0.34), TRIM, near ? MAT.knit : 0); if (near) { put('torus', trs(0, 1.93, -0.01, 0, -0.08, 0, 0.335, 0.3, 0.335), TRIM, MAT.knit); put('torus', trs(0, 1.81, 0, 0, -0.08, 0, 0.3, 0.2, 0.3), COAT, MAT.knit); put('sphere', trs(0, 1.88, 0.29, 0, 0, 0, 0.05, 0.06, 0.025), GOLD, MAT.metal); } put('sphere', trs(0, 1.795, 0.28, 0, 0.25, 0, 0.2, 0.018, 0.16), COAT, MAT.wet);
    // The vest: a row of sticks, tape, a timer and a light that quickens
    put('box', trs(0, 0.92, 0.41, 0, -0.1, 0, 0.72, 0.3, 0.07), [0.17, 0.19, 0.14], MAT.knit); sticks(put, near, [-2, -1, 0, 1, 2].map(i => [i * 0.13, 0.92, 0.49 - Math.abs(i) * 0.02]), 0.055, 0.36, -0.1);
    put('box', trs(0, 0.92, 0.54, 0, -0.1, 0, 0.66, 0.05, 0.03), [0.75, 0.75, 0.7]); put('box', trs(0, 1.08, 0.54, 0, -0.1, 0, 0.2, 0.11, 0.05), DARK); if (near) { put('box', trs(-0.03, 1.08, 0.567, 0, -0.1, 0, 0.11, 0.055, 0.008), [1, 0.2, 0.1], 0.6); for (let i = -1; i < 2; i++) put('capsule', trs(i * 0.16, 1.13, 0.5, 0, 0.3, flat + i * 0.3, 0.008, 0.2, 0.008), [[0.1, 0.4, 0.9], [0.9, 0.75, 0.1], [0.1, 0.7, 0.3]][i + 1]); }
    put('sphere', trs(0.065, 1.08, 0.57, 0, 0, 0, 0.026), [1, 0.1, 0.08], Math.sin(clock * (q.fuse > 0 ? 45 : 7)) > 0 ? 1 : 0.1);
    put('box', trs(0.5, 0.72, -0.12, 0.2, 0, 0.1, 0.24, 0.42, 0.5), [0.6, 0.42, 0.25], near ? MAT.knit : 0); if (near) { put('box', trs(0.62, 0.8, -0.1, 0.2, 0, 0.1, 0.03, 0.24, 0.52), [0.5, 0.34, 0.2], MAT.knit); put('cyl', trs(0.64, 0.74, -0.1, 0.2, 0, flat + 0.1, 0.03, 0.03, 0.03), GOLD, MAT.metal); for (let i = 0; i < 4; i++) put('box', trs(0.47 + i * 0.03, 0.95 + (i % 2) * 0.03, -0.12, 0.2, 0, 0.1 + i * 0.08, 0.012, 0.16, 0.3), [0.95, 0.94, 0.9]); } else put('box', trs(0.51, 0.94, -0.12, 0.2, 0, 0.1, 0.18, 0.12, 0.34), [0.95, 0.94, 0.9]);
  } else if (T.body === 'deer') {
    const moose = T.skin === 'moose', bob = Math.sin(walk * 0.8) * 0.03, H = trs(0, 1.38 + bob, 0.6, Math.sin(clock * 0.7 + (q.phase0 || 0)) * 0.15, 0.05 + (T.shy ? 0 : hit * 0.6)), BONE = [0.62, 0.52, 0.38, MAT.wet];
    legs(0.105, 0.33, -0.4, 0.94, A, [...DARK, MAT.wet]); clay('body', trs(0, 0.98 + bob, 0), A, B); clay('head', H, A, B, DARK); if (moose) clay('bell', mul(H, trs(0, -0.06, 0.12, 0, Math.sin(walk) * 0.2)), D);
    for (const s of [-1, 1]) { clay('ear', mul(H, trs(s * 0.075, 0.1, -0.01, s * 1.1, -0.15, s * -0.95)), A, [0.7, 0.55, 0.48, 0]); clay('horn', mul(H, trs(s * 0.045, 0.125, 0.0, 0, 0, 0, s * (moose ? 0.95 : 1), moose ? 0.95 : 1, moose ? 0.95 : 1)), BONE); eye(s * 0.07, 0.055, 0.1, 0.024, [0.06, 0.04, 0.03], { frame: H, look: 1.1, lid: [...D, FUR] }); }
  } else if (T.body === 'boar') {
    const bob = Math.sin(walk * 0.8) * 0.02, H = trs(0, 0.62 + bob, 0.64, 0, 0.12 + (q.slide > 0 ? 0.35 : 0)), BONE = [0.9, 0.86, 0.72, MAT.wet];
    legs(0.14, 0.32, -0.38, 0.46, A); clay('body', trs(0, 0.62 + bob, 0), A, B, D); clay('head', H, A, [0.5, 0.33, 0.3, MAT.wet], D); clay('jaw', mul(H, trs(0, 0, 0, 0, 0.04 + jaw * 0.35)), D); clay('tusks', H, BONE); clay('tail', trs(0, 0.72 + bob, -0.58, Math.sin(clock * 6) * 0.4), D);
    if (T.kit?.plates) { clay('mail', trs(0, 0.62 + bob, 0), PLATE, TRIM, [0.85, 0.62, 0.1, MAT.grip]); clay('helm', H, PLATE, TRIM); if (near) for (const s of [-1, 1]) put('cone', mul(H, trs(s * 0.05, 0.16, 0.3, s * 0.2, 1.1, 0, 0.026, 0.3, 0.026)), [0.6, 0.62, 0.66], MAT.metal); }
    for (const s of [-1, 1]) { clay('ear', mul(H, trs(s * 0.11, 0.13, -0.02, s * 0.5, -0.3, s * -0.35)), A, [0.45, 0.3, 0.28, 0]); eye(s * 0.108, 0.06, 0.19, 0.02, [0.55, 0.12, 0.04], { frame: H, look: 0.8, e: 0.2, lid: [...D, FUR] }); }
  } else if (T.body === 'ape') {
    const stand = q.air > 0 ? 0.5 : Math.max(wind, there((clock * 0.17 + (q.phase0 || 0)) % 1, 0, 0.03, 0.12, 0.16) * (q.awake || !T.calm ? 1 : 0)), drum = stand > 0.4 && !q.atk ? Math.sin(clock * 24) : 0, P = mul(trs(0, 0.6, -0.25, 0, -stand * 0.75), trs(0, -0.6, 0.25)), H = mul(P, trs(0, 1.26, 0.26, 0, stand * 0.6 - wind * 0.3));
    clay('body', mul(P, trs(0, 0.9, 0)), A, B, [0.1, 0.1, 0.11, MAT.wet]); clay('head', H, A, B, [0.09, 0.09, 0.1, MAT.wet]); if (jaw > 0.05) { put('sphere', mul(H, trs(0, -0.085, 0.21, 0, 0, 0, 0.07, 0.05 * jaw + 0.01, 0.04)), [0.5, 0.1, 0.1]); fangs([[0.045, -0.06, 0.235, 0.05, 0, H], [0.04, -0.12, 0.225, 0.04, 1, H]]); }
    for (const s of [-1, 1]) {
      eye(s * 0.055, 0.05, 0.155, 0.02, [0.5, 0.24, 0.08], { frame: H, look: 0.2, lid: [0.09, 0.09, 0.1, MAT.wet] });
      const step = Math.sin(walk * 0.8 + (s > 0 ? 0 : Math.PI)), arm = mul(P, trs(s * 0.33, 1.12, 0.14, s * hit * -0.4, (stand * 0.75 - step * 0.45 * (1 - stand)) - stand * (1.1 + drum * s * 0.3) - hit * 1.6 - wind * 0.8, s * (0.06 + stand * -0.1), s, 1, 1));
      clay('arm', arm, A, [0.1, 0.1, 0.11, MAT.wet]); clay('leg', trs(s * 0.2, 0.6, -0.22, s * 0.2, step * 0.5, 0, s, 1, 1), A, [0.1, 0.1, 0.11, MAT.wet]);
    }
  } else if (T.body === 'rat') {
    const bob = Math.sin(walk * 0.8) * 0.02, H = trs(0, 0.37 + bob, 0.4, 0, 0.12 - jaw * 0.3), PINKY = [0.72, 0.46, 0.46, MAT.wet]; legs(0.09, 0.16, -0.22, 0.24, A); clay('body', trs(0, 0.32 + bob, 0), A, B); clay('head', H, A, B); clay('tail', trs(0, 0.32 + bob, -0.38, Math.sin(walk * 0.6 + clock * 3) * 0.35, -0.1), PINKY); put('sphere', mul(H, trs(0, -0.03, 0.295, 0, 0, 0, 0.022, 0.018, 0.018)), PINKY);
    put('box', mul(H, trs(0, -0.075, 0.255, 0, 0.2, 0, 0.022, 0.05, 0.008)), [0.95, 0.85, 0.5], MAT.wet); for (const s of [-1, 1]) { clay('ear', mul(H, trs(s * 0.062, 0.06, 0.0, s * 0.5, -0.2, s * -0.45)), A, PINKY); eye(s * 0.058, 0.028, 0.115, 0.02, [0.7, 0.05, 0.03], { frame: H, look: 0.9, e: 0.5, lid: [...D, FUR] }); }
  } else if (T.body === 'shark') {
    const wag = Math.sin(clock * 5 + (q.phase0 || 0)) * 0.3, gape = jaw + (leap ? 0.6 : 0), P = trs(0, 0, 0, wag * 0.2, 0, wag * 0.12); clay('body', P, A, B, [0.4, 0.08, 0.1, MAT.wet]); clay('teeth', P, [0.97, 0.97, 0.93, MAT.wet]); clay('dorsal', mul(P, trs(0, 0.28, 0.2)), A);
    clay('tail', mul(P, trs(0, 0.03, -1.2, wag * 1.6)), A); for (const s of [-1, 1]) { clay('fin', mul(P, trs(s * 0.24, -0.12, 0.45, 0, 0, 0, s, 1, 1)), A); eye(s * 0.2, 0.1, 1.05, 0.035, [0.02, 0.02, 0.02], { frame: P, look: 1.2, lid: null }); }
  } else {                                               // birds
    const vul = T.skin === 'vulture', long = 0.95, beat = q.part ? 0.3 : q.dive > 0 ? 0.75 : Math.sin((q.beat || 0) * 0.5) * 0.35, late = Math.sin((q.beat || 0) * 0.5 - 0.8) * 0.3, INK = [0.07, 0.07, 0.09, FUR], coat = vul ? [A, B, dim(A, 1.4), INK] : [A, B, A, INK];
    clay('body', trs(0, 0, 0), A, B, dim(A, 0.45)); clay('tail', trs(0, 0.03, -0.28, 0, 0.12 + Math.max(0, q.grab || 0) * -0.4), ...coat);
    if (vul) { const SKIN = [0.86, 0.42, 0.36, MAT.wet]; clay('ruff', trs(0, 0.07, 0.34), [0.9, 0.87, 0.82, FUR]); clay('head', trs(0, 0.08, 0.36), SKIN); clay('beak', trs(0, 0.16, 0.7), [0.88, 0.78, 0.55, MAT.wet]); for (const s of [-1, 1]) eye(s * 0.066, 0.208, 0.688, 0.025, [0.95, 0.6, 0.1], { lid: SKIN, look: 0.8 }); }
    else { clay('beak', trs(0, 0, 0), [0.97, 0.76, 0.14, MAT.wet], [0.85, 0.12, 0.08, MAT.wet]); for (const s of [-1, 1]) eye(s * 0.085, 0.19, 0.485, 0.022, [0.95, 0.85, 0.3], { lid: [0.9, 0.3, 0.1, 0], look: 0.95 }); }
    if (T.kit?.bomb && !(q.load > 0)) { const bomb = tools.from('drone'); bomb('bomb', trs(0, -0.24, 0.02, 0, 0, 0, 0.8), [0.2, 0.26, 0.14, MAT.grip], [0.95, 0.75, 0.1, MAT.grip]); }
    if (T.kit) put('cyl', trs(0, 0.0, 0.14, 0, flat, 0, 0.19, 0.03, 0.19), TRIM, MAT.knit);
    for (const s of [-1, 1]) {
      const arm = trs(s * 0.13, 0.08, 0.06, 0, 0, s * beat, s, 1, 1), tip = mul(arm, trs(long, 0, 0.0, 0, 0, late * 0.8)); clay('bone', arm, A); clay('wing', arm, ...coat); if (kept(arm)) { tools.clay('bone2', tip, A); tools.clay('tip', tip, ...coat); }
      if (!(q.grab > 0.05)) clay('foot', trs(s * 0.08, -0.15, 0.02, 0, 0.9), [0.85, 0.66, 0.3, MAT.wet]);
    }
    if (whole && q.grab > 0.05) for (const s of [-1, 1]) {       // feet first
      const g = Math.min(1, q.grab), foot = [s * 0.12, -0.24 - g * 0.12, 0.1 + g * 0.36]; put('cyl', between([s * 0.09, -0.16, 0.05], foot, 0.03), [0.95, 0.7, 0.2]);
      for (const k of [-1, 0, 1]) put('cone', trs(foot[0] + k * 0.05, foot[1], foot[2] + 0.07, 0, flat + 0.5 - g * 0.3, k * 0.3, 0.024, 0.19 * g, 0.024), DARK);
    }
  }
}
// Anything: soldiers in troops.js, dinosaurs in dinos.js, machines in machines.js, and the rest here
const DRAWN = {}, drawFoe = (M, q, L) => { const T = TYPES[q.type]; (DRAWN[T.body] || drawBeast)(M, q, L, T); };
