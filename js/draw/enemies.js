/* Poses and draws enemies and giants */
'use strict';

/* ================= Drawing ================= */
const ORANGE = [1, 0.55, 0.16];

// What each kind of body is covered in
const FUR = -8, COATS = { penguin: FUR, bear: FUR, fox: FUR, wolf: FUR, hare: FUR, critter: FUR, cat: FUR, owl: FUR, walrus: -2.1, mammoth: FUR, yeti: FUR, ram: -7, snake: -17, gator: -17, dillo: -17, turtle: -17, frog: -2.1, seal: -2.1, narwhal: 0, crab: -2.1, scorpion: -2.1, bin: -6, cone: -6, meter: -4, robot: -4 };
const GLINT = trs(0.32, 0.42, 0.72, 0, 0, 0, 0.3), HEADY = /^(head|jaw|ear|sharp|beak|tusk|horn)$/, TEETH = [1, 0.98, 0.9], GOLD = [1, 0.78, 0.22], dim = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
/* The tools for putting one together.
   put: a plain shape. clay: a sculpted part, with a colour for each number it's painted in ([r, g, b, surface]).
   eye: an eyeball with a pupil, a glint and a heavy lid. rope: a smooth, tapering line through some points. crown: for bosses */
function dressed(M, q, L, T, turn = m => m, blush = 0.7) {
  const hurt = (q.hurt || 0) * blush, near = L !== R.simple, hide = T.skin === 'drone' ? -6 : COATS[T.body] || 0, [ex, ey, ez, zoom] = Batch.eye, big = hypot(M[0], M[1], M[2]);
  // kit: the set of parts for how far off it is. many: one step plainer, for small parts there are lots of
  const mine = models[kin(T)] || {}, away = hypot(M[12] - ex, M[13] - ey, M[14] - ez) * zoom / Math.max(0.8, big) / (T.roam ? 3 : 1), close = near && away < 9 && q.lead !== false, far = away > 12 || !near, kit = close && (away < 5 ? mine.close || mine.half : mine.half || mine.close) || far && mine.tiny || mine.plain || mine.tiny || {}, many = close && away < 5 ? kit : close && mine.plain || mine.tiny || kit, lids = away > 24 ? null : close && models.eye?.close || models.eye?.plain;
  const add = (b, m, c, e) => b.add(m, lerp(c[0], 1, hurt), lerp(c[1], 0.35, hurt), lerp(c[2], 0.3, hurt), e);
  const put = (mesh, m, c, e = 0) => {
    const W0 = mul(M, turn(m, mesh)); if (!near) { add(L[mesh], W0, c, e); return; }
    const dark = c[0] + c[1] + c[2] < 0.3, skin = !e && (c === T.coat || c === T.belly || hide <= -4 && hide >= -6);
    add(L[mesh === 'box' ? 'soft' : mesh], W0, c, e || (c === T.scarf && mesh !== 'cone' && hide !== -4 && hide !== -6 ? -7 : skin && !dark ? hide : dark ? -2.1 : 0));
  };
  const clay = (part, m, ...cols) => { const set = (part === 'wart' ? mine.tiny || kit : part === 'wool' ? close && away < 5 && mine.half || mine.tiny || kit : MANY.test(part) ? many : kit)[part]; if (!set) return; const W0 = mul(M, turn(m, part)); for (let i = 0; i < set.length; i++) if (set[i]) { const c = cols[i] || cols[0]; add(set[i], W0, c, c[3] ?? hide); } };
  const eye = (x, y, z, r, c, { e = 0, slit = 0, tilt = 0.45, lid = dim(T.coat, 0.82), ball = null, look = 0.35, frame = null, shut = 0.1 } = {}) => {
    const s = Math.sign(x) || 1, P = trs(x, y, z, s * look, 0, 0, r), B = frame ? mul(frame, P) : P, W0 = mul(M, turn(B, 'eye'));
    add(L.sphere, W0, ball || c, ball || !near ? 0 : e || -2.1); if (ball) add(L.sphere, mul(W0, trs(-s * 0.12, 0, 0.42, 0, 0, 0, 0.62)), c, near ? e || -2.1 : e);
    const k = ball ? 0.36 : 0.52, d = ball ? 0.74 : 0.6; add(L.sphere, mul(W0, trs(ball ? -s * 0.12 : 0, 0, d, 0, 0, 0, slit > 0 ? k * 0.42 : k, slit < 0 ? k * 0.5 : k * 1.1, 0.42)), [0.01, 0.01, 0.015], near ? -2.1 : 0);
    if (close) add(L.sphereFar, mul(W0, GLINT), [1, 1, 1], 1);
    if (lids && lid) add(lids.lid[0], mul(W0, trs(0, 0, 0, 0, shut, s * tilt)), lid, lid[3] ?? (hide === -7 ? 0 : hide));
  };
  const rope = (pts, wide, c, e, step) => { for (let i = 0; i < pts.length; i++) { const r = wide(i / (pts.length - 1)), k = step ? step(i) : c; put('sphere', trs(...pts[i], 0, 0, 0, r), k, e); if (i) { const v = wide((i - 0.5) / (pts.length - 1)); put('cyl', between(pts[i - 1], pts[i], v), k, e); } } };
  const crown = (y, z, w) => {
    put('cyl', trs(0, y, z, 0, 0, 0, w, 0.08, w), GOLD, -4); if (near) for (const h of [-0.04, 0.04]) put('torus', trs(0, y + h, z, 0, 0, 0, w, w * 0.9, w), GOLD, -4);
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, x = Math.sin(a), v = Math.cos(a); put('cone', trs(x * w * 0.86, y + 0.1, z + v * w * 0.86, 0, 0, 0, 0.045, 0.14, 0.045), GOLD, near ? -4 : 0.25); if (near) { put('sphere', trs(x * w * 0.86, y + 0.175, z + v * w * 0.86, 0, 0, 0, 0.022), GOLD, 0.3); put('sphere', trs(x * w * 0.98, y, z + v * w * 0.98, 0, 0, 0, 0.026), i % 2 ? [0.1, 0.35, 1] : [0.95, 0.08, 0.15], 0.35); } }
  };
  return { put, clay, eye, rope, crown, near, close, hide };
}
// Sticks of dynamite: x, y, z of each one, with caps, a fuse and tape
const sticks = (put, near, list, w, h, tilt = 0) => { for (const [x, y, z] of list) { put('cyl', trs(x, y, z, 0, tilt, 0, w, h, w), [0.85, 0.12, 0.1], 0.2); if (near) { for (const k of [-1, 1]) put('cyl', mul(trs(x, y, z, 0, tilt), trs(0, k * h * 0.47, 0, 0, 0, 0, w * 1.05, h * 0.07, w * 1.05)), [0.85, 0.75, 0.5], -7); put('cylFar', mul(trs(x, y, z, 0, tilt), trs(0, h * 0.58, 0, 0, 0.5, 0.3, 0.006, h * 0.2, 0.006)), [0.9, 0.85, 0.7]); } } };

// How each body fights up close. lunge: metres forward. rear, dip: lean drawing back, then striking (radians, down is +).
// head: the parts that move with it, turning about [y, z]; nod: how far, drawing back then striking. claws: how much it uses its front paws
const FIGHT = {
  penguin: { lunge: 0.35, rear: -0.22, dip: 0.3, neck: [1, 0], head: m => m[13] > 1.1, nod: [-0.25, 0.5] }, bear: { lunge: 0.35, rear: -0.42, dip: -0.16, neck: [1.1, 0.85], head: m => m[14] > 0.95 && m[13] > 0.9, nod: [0.1, 0.35], claws: 1 },
  fox: { lunge: 0.35, rear: -0.12, dip: 0.05, neck: [0.85, 0.35], head: m => m[14] > 0.42 && m[13] > 0.85 && Math.abs(m[12]) < 0.19, nod: [-0.3, 0.35], claws: 0.3 }, wolf: { lunge: 0.5, rear: -0.15, dip: 0.06, neck: [0.9, 0.4], head: m => m[14] > 0.45 && m[13] > 0.85, nod: [-0.4, 0.3], claws: 0.35 },
  cat: { lunge: 0.4, rear: -0.45, dip: -0.12, neck: [0.85, 0.5], head: m => m[14] > 0.6 && m[13] > 0.82, nod: [0.15, 0.3], claws: 1 }, hare: { lunge: 0.2, rear: -0.1, dip: 0.14 }, snowman: { lunge: 0.2, rear: -0.14, dip: 0.24 }, crab: { lunge: 0.3, rear: -0.14, dip: 0.06 },
  seal: { lunge: 0.4, rear: -0.25, dip: 0.08, neck: [0.75, 0.1], head: m => m[14] > 0.2 && m[13] > 0.85, nod: [-0.35, 0.4] }, snake: { lunge: 0.1, rear: 0, dip: 0 }, dillo: { lunge: 0.45, rear: 0.12, dip: -0.16, neck: [0.42, 0.4], head: m => m[14] > 0.5 && m[13] > 0.3, nod: [0.45, -0.4] },
  scorpion: { lunge: 0.2, rear: 0.08, dip: -0.06, neck: [0.6, -0.75], head: m => m[13] > 0.62 && m[14] < 0.15 && Math.abs(m[12]) < 0.05, nod: [-0.3, 0.6] }, critter: { lunge: 0.4, rear: -0.18, dip: 0.24, neck: [0.8, 0], head: m => m[13] > 0.87 && m[14] > -0.05, nod: [-0.2, 0.35] },
  bin: { lunge: 0.4, rear: -0.3, dip: 0.34 }, meter: { lunge: 0.25, rear: -0.16, dip: 0.34 }, frog: { lunge: 0.1, rear: -0.25, dip: 0.08 }, gator: { lunge: 0.5, rear: -0.1, dip: 0.04 }, turtle: { lunge: 0.15, rear: 0, dip: 0 }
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
  const back = Math.max(V.wind, throws(T) ? V.cock : 0), go = Math.max(V.hit, throws(T) ? V.flung * 0.8 : 0), upright = ['penguin', 'critter', 'meter', 'snowman'].includes(T.body), z = T.nose > 0.8 && !upright ? -0.4 : 0;
  const lean = back * F.rear + go * F.dip + (throws(T) ? V.dip * (upright ? 0.5 : 0.12) : 0), N = F.neck, nod = N ? back * F.nod[0] + go * F.nod[1] : 0;
  return [lean || V.hit || V.wind ? mul(M, mul(trs(0, 0, z + V.hit * F.lunge - V.wind * 0.08, 0, lean), trs(0, 0, -z))) : M, nod ? mul(trs(0, N[0], N[1], 0, nod), trs(0, -N[0], -N[1] + V.hit * 0.08)) : null, F];
}

// Four legs or wings. A lightsaber cuts these into front ('top') and back ('low') halves.
function drawBeast(M, q, L) {
  const T = TYPES[q.type], part = q.part || 'all', A = T.coat, B = T.belly, C = T.scarf, D = dim(A, 0.55), DARK = [0.05, 0.05, 0.07], PINK = [0.85, 0.5, 0.52, -2.1];
  const V = motion(q), { p: lp, wind, hit, cock, flung, dip, fresh } = V, whole = part === 'all', leap = whole && q.air > 0 && T.body !== 'owl', jaw = Math.max(wind, leap ? 0.8 : 0), [M1, J, F] = stance(M, T, q, V); M = M1;
  const tools = dressed(M, q, L, T, (m, name) => J && (HEADY.test(name) || F.head(m)) ? mul(J, m) : m), { near, close } = tools, kept = m => whole || (part === 'top') === (m[14] >= 0);
  const put = (mesh, m, c, e) => { if (kept(m)) tools.put(mesh, m, c, e); }, clay = (name, m, ...c) => { if (name === 'body') { if (part !== 'low') tools.clay('top', m, ...c); if (part !== 'top') tools.clay('low', m, ...c); } else if (kept(m)) tools.clay(name, m, ...c); };
  const eye = (x, y, z, ...o) => { if (whole || part === 'top') tools.eye(x, y, z, ...o); }, rope = (pts, ...o) => { if (kept(trs(...pts[0]))) tools.rope(pts, ...o); }, crown = (...o) => { if (part !== 'low') tools.crown(...o); };
  const walk = q.phase || 0, flat = Math.PI / 2;
  // Whiskers either side of a nose at y, z
  const whiskers = (y, z, l, x = 0.05, c = [0.93, 0.93, 0.9]) => { if (near) for (const s of [-1, 1]) for (let i = -1; i < 2; i++) put('cylFar', trs(s * (x + l / 2), y + i * 0.018, z - Math.abs(i) * 0.01, s * 0.3, 0, flat + s * i * 0.2, 0.0025, l, 0.0025), c); };
  const nose = (y, z, w, c = DARK) => { put('sphere', trs(0, y, z, 0, 0.2, 0, w, w * 0.72, w * 0.7), c, -2.1); if (close) for (const s of [-1, 1]) put('sphere', trs(s * w * 0.42, y - w * 0.12, z + w * 0.55, 0, 0, 0, w * 0.2), [0, 0, 0]); };
  const fangs = (list, c = TEETH) => { for (const [x, y, z, h, up, frame] of list) for (const s of [-1, 1]) { const P = trs(s * x, y, z, 0, up ? 0 : Math.PI, 0, h * 0.2, h, h * 0.2); put('cone', frame ? mul(frame, P) : P, c, near ? -2.1 : 0); } };
  if (!whole) put('cyl', trs(0, T.body === 'owl' ? 0 : T.mid, part === 'top' ? 0.01 : -0.01, 0, flat, 0, ...(T.body === 'bear' ? [0.45, 0.04, 0.43] : [0.17, 0.04, 0.17])), [1, 0.62, 0.2], 1);
  // Knees and hocks bend as the foot comes forward
  const legs = (x, front, back, len, ...c) => {
    for (const s of [-1, 1]) for (const [z, o, u, l, ky, kz] of [[front, 0, 'fu', 'fl', -0.5, -0.04], [back, Math.PI, 'hu', 'hl', -0.4, 0.13]]) {
      const fore = z > 0, paw = fore && F ? (wind * 2.1 + hit * 1.1) * (F.claws || 0) * (s > 0 ? 1 : 0.5) + (T.body === 'fox' && s > 0 && lp < 1 ? there(lp, 0.06, 0.2, 0.82, 0.96) * 2 : 0) : 0, turn = walk * 0.8 + o + (s > 0 ? Math.PI : 0), rest = 1 - Math.min(1, paw);
      const jump = leap && F && F.claws, swing = jump ? (fore ? -1.15 : 0.9) : Math.sin(turn) * 0.42 * rest - paw, bend = jump ? 0.3 : Math.max(0, -Math.cos(turn)) * 0.8 * rest + Math.min(1, paw) * 0.35 * (1 - hit), H = trs(s * x, len, z, 0, swing), K = mul(H, trs(0, len * ky, len * kz, 0, bend));
      clay(u, H, ...c); clay(l, K, ...c); if (close && T.body !== 'fox' && T.body !== 'dillo') { const y = len * (fore ? -0.5 : -0.6), w = T.body === 'bear' ? 0.155 : T.body === 'gator' ? 0.088 : 0.075, f = len * (fore ? 0.04 : -0.1); for (const k of [-1, 0, 1]) put('cone', mul(K, trs(k * w * 0.55, y + w * 0.3, f + w * (k ? 1.85 : 2.05), 0, 1.95, 0, w * 0.13, w * 0.6, w * 0.13)), [0.16, 0.13, 0.12], -2.1); }
    }
  };
  if (T.body === 'bear') {
    const n = Math.sin(walk * 0.8) * 0.03, H = trs(0, 1.1 + n, 0.95); legs(0.27, 0.5, -0.62, 0.8, A); clay('body', trs(0, 1, 0), A); clay('head', H, A, B, dim(B, 0.6)); clay('jaw', trs(0, 1.03 + n, 1.22, 0, 0.06 + jaw * 0.45), B);
    nose(1.135 + n, 1.6, 0.06); if (jaw > 0.05) put('sphere', trs(0, 1.03 + n, 1.4, 0, 0.2, 0, 0.075, 0.05, 0.14), [0.55, 0.12, 0.14], -2.1); fangs([[0.055, 1.01 + n, 1.53, 0.075], [0.045, 1.0 + n - jaw * 0.1, 1.47, 0.06, 1]]);
    for (const s of [-1, 1]) eye(s * 0.1, 1.232 + n, 1.375, 0.038, [0.16, 0.08, 0.04]);
    for (const z of [-0.06, 0, 0.06]) put(near ? 'torus' : 'cyl', trs(0, 1.11, 0.8 + z, 0, flat - 0.12, 0, near ? 0.345 : 0.36, near ? 0.32 : 0.12, near ? 0.34 : 0.355), C, near ? -7 : 0); put('cyl', trs(0, 0.75, 0.93, 0, flat - 0.2, 0, 0.06, 0.03, 0.06), GOLD, -4);
    if (T.boss) crown(1.45 + n, 1.08, 0.17);
  } else if (T.body === 'fox') {
    const wag = Math.sin(walk * 0.8 + clock * 2) * 0.25; legs(0.095, 0.27, -0.33, 0.5, A, B, [0.09, 0.07, 0.07, FUR]); clay('body', trs(0, 0.66, 0), A, B); clay('head', trs(0, 0.86, 0.38), A, B); clay('jaw', trs(0, 0.89, 0.62, 0, 0.05 + jaw * 0.4), B); clay('tail', trs(0, 0.72, -0.42, wag, Math.sin(clock * 1.7) * 0.08), A, B);
    nose(0.93, 0.868, 0.024); whiskers(0.905, 0.8, 0.13, 0.03);
    for (const s of [-1, 1]) {
      clay('ear', trs(s * 0.088, 1.06, 0.455, s * 0.25, -0.12, s * -0.2), A, DARK);
      put('cyl', trs(s * 0.062, 1.0, 0.63, s * 0.12, flat, 0, 0.052, 0.07, 0.048), DARK); if (near) put('torus', trs(s * 0.065, 1.0, 0.665, s * 0.12, flat, 0, 0.05, 0.06, 0.046), [0.6, 0.62, 0.66], -4); put('sphere', trs(s * 0.065, 1.0, 0.664, 0, 0, 0, 0.042, 0.038, 0.014), [1, 0.2, 0.15], q.aim > 0 ? 1 : 0.4);
    }
    put('cyl', trs(0, 1.0, 0.487, 0, 0.05, 0, 0.153, 0.034, 0.15), DARK, -7);
    // Rifle, strapped across the back. A paw comes up to work it: bolt back, magazine out, magazine in, bolt home. Between quick shots, just the bolt
    const busy = lp < 1, full = busy && !q.snap, up = full ? there(lp, 0.05, 0.18, 0.82, 0.97) : busy ? there(lp, 0.1, 0.3, 0.7, 0.95) * 0.4 : 0, pull = full ? there(lp, 0.14, 0.24, 0.74, 0.84) : busy ? there(lp, 0.2, 0.36, 0.5, 0.68) : 0, jump = busy ? 1 - span(lp, 0, 0.12) : 0;
    const G = mul(trs(0.2, 0.93, -jump * 0.12, 0, -up * 0.42 - jump * 0.12, up * 0.3), trs(-0.2, -0.93, 0)), rifle = (mesh, m, c, e) => put(mesh, mul(G, m), c, e), out = full ? span(lp, 0.26, 0.44) : 0, back = full ? 1 - span(lp, 0.48, 0.64) : 0, STEEL = [0.75, 0.77, 0.8];
    rifle('sphere', trs(0.265, 0.965, -0.02 - pull * 0.17, 0, 0, 0, 0.022), STEEL, -4); rifle('cylFar', trs(0.235, 0.96, -0.02 - pull * 0.17, 0, 0, flat, 0.01, 0.07, 0.01), STEEL, -4);
    if (out < 1) put('box', mul(G, trs(0.2 + out * 0.12, 0.84 - out * out * 0.8, 0.1, 0, out * 2, 0, 0.034, 0.13, 0.085)), DARK); else rifle('box', trs(0.2, 0.84 - back * 0.35, 0.1, 0, 0, 0, 0.034, 0.13, 0.085), DARK);
    rifle('box', trs(0.2, 0.925, 0.1, 0, 0, 0, 0.046, 0.055, 0.62), C, -6); rifle('box', trs(0.2, 0.895, -0.32, 0, 0.1, 0, 0.04, 0.1, 0.24), C, -6); rifle('box', trs(0.2, 0.89, -0.45, 0, 0.1, 0, 0.044, 0.115, 0.03), DARK); rifle('box', trs(0.2, 0.86, -0.13, 0, 0.45, 0, 0.034, 0.1, 0.05), C, -6); rifle('box', trs(0.2, 0.955, 0.02, 0, 0, 0, 0.036, 0.04, 0.34), DARK, -4);
    rifle('cyl', trs(0.2, 0.955, 0.7, 0, flat, 0, 0.013, 0.8, 0.013), DARK, -4); rifle('cyl', trs(0.2, 0.955, 1.09, 0, flat, 0, 0.022, 0.1, 0.022), DARK, -4);
    rifle('cyl', trs(0.2, 1.02, 0.08, 0, flat, 0, 0.022, 0.26, 0.022), DARK, -4); for (const z of [-0.06, 0.22]) rifle('cyl', trs(0.2, 1.02, z, 0, flat, 0, 0.031, 0.06, 0.031), DARK, -4); if (near) for (const z of [0, 0.15]) rifle('box', trs(0.2, 0.99, z, 0, 0, 0, 0.02, 0.05, 0.03), DARK, -4);
    put('box', trs(0.1, 0.84, 0.05, 0, 0, 0.5, 0.22, 0.02, 0.05), DARK, -7);
  } else if (T.body === 'wolf') {
    const lope = q.air > 0 ? 0 : Math.sin(walk * 0.8) * 0.04, g = 0.08 + jaw * 0.5 - hit * 0.08, H = trs(0, 0.98 + lope, 0.45), Q = trs(0, 0.965 + lope, 0.68, 0, g);
    legs(0.13, 0.34, -0.45, 0.66, A); clay('body', trs(0, 0.8 + lope, 0), A, B, D); clay('head', H, A, B, D); clay('jaw', Q, B); clay('tail', trs(0, 0.86 + lope, -0.64, Math.sin(clock * 5) * 0.2, leap ? -0.7 : 0), A, B, D);
    nose(1.042 + lope, 1.022, 0.034); put('sphere', mul(Q, trs(0, 0.025, 0.13, 0, 0, 0, 0.032, 0.012, 0.13)), [0.95, 0.42, 0.45], -2.1); fangs([[0.04, 0.965 + lope, 0.965, 0.07], [0.036, 0.035, 0.24, 0.05, 1, Q]]);
    if (close) for (let i = 0; i < 4; i++) fangs([[0.052 + i * 0.004, 0.978 + lope, 0.92 - i * 0.045, 0.032]]);
    for (const s of [-1, 1]) { clay('ear', trs(s * 0.085, 1.165 + lope, 0.545, s * 0.3, -0.12 - jaw * 0.6, s * -0.16), D, [0.45, 0.28, 0.27, 0]); eye(s * 0.073, 1.106 + lope, 0.762, 0.03, [1, 0.72, 0.1], { e: 0.45, lid: [...D, FUR] }); }
  } else if (T.body === 'hare') {
    const hop = Math.abs(Math.sin(walk * 0.5)) * 0.35, at = q.atk || 0, jab = s => at > 0 ? (s > 0 ? there(at, 0.1, 0.16, 0.19, 0.27) : there(at, 0.2, 0.26, 0.3, 0.42)) * 0.5 - wind * 0.1 : 0;
    clay('body', trs(0, 0.45 + hop, 0, 0, 0.1), A, B); clay('head', trs(0, 0.85 + hop, 0.08), A, B); nose(0.955 + hop, 0.332, 0.022, [1, 0.5, 0.55]); whiskers(0.925 + hop, 0.31, 0.16, 0.03);
    put('box', trs(0, 0.862 + hop, 0.312, 0, 0.1, 0, 0.05, 0.062, 0.02), TEETH); if (near) put('box', trs(0, 0.862 + hop, 0.323, 0, 0.1, 0, 0.004, 0.06, 0.004), DARK);
    put('cyl', trs(0, 1.055 + hop, 0.11, 0, 0.1, 0, 0.163, 0.05, 0.163), C); if (near) for (const k of [-1, 1]) put('box', trs(k * 0.05, 1.03 + hop, -0.09, k * 0.4, -0.6, k * 0.3, 0.04, 0.14, 0.012), C);
    put('cyl', trs(0, 0.3 + hop, 0, 0, 0.1, 0, 0.31, 0.16, 0.29), [0.85, 0.1, 0.1], -7); if (near) put('torus', trs(0, 0.385 + hop, 0.01, 0, 0.1, 0, 0.285, 0.24, 0.272), [1, 0.95, 0.85], -7);
    for (const s of [-1, 1]) {
      const gz = 0.32 + jab(s) + Math.sin(clock * 9 + s) * 0.04, G = [s * 0.24, 0.66 + hop, gz], elbow = [s * 0.27, 0.56 + hop, 0.1 + jab(s) * 0.5];
      clay('ear', trs(s * 0.075, 1.09 + hop, 0.08, s * 0.35, -0.18 - hop * 0.7, s * -0.14), A, [0.95, 0.6, 0.62, 0]); eye(s * 0.098, 1.0 + hop, 0.25, 0.04, [0.35, 0.12, 0.06]);
      clay('foot', trs(s * 0.14, 0.055 + hop * 0.7, 0.08, s * 0.12, hop), A); clay('glove', trs(...G, s * -0.25, -0.1, 0, s, 1, 1), [0.85, 0.06, 0.06, -2.1], [0.95, 0.93, 0.88, 0]);     // boxing gloves
      put('cyl', between([s * 0.15, 0.71 + hop, 0.05], elbow, 0.052), A); put('sphere', trs(...elbow, 0, 0, 0, 0.052), A); put('cyl', between(elbow, [G[0], G[1], gz - 0.13], 0.046), A);
    }
  } else if (T.body === 'snowman') {
    const wob = Math.sin(walk) * 0.06, COAL = [0.07, 0.07, 0.09], X = wob * 1.6, BARK = [0.3, 0.2, 0.12], H = trs(X, 1.62, 0, 0, 0, wob);
    const arm = s => { const a = 0.5 + (q.flap || 0) * 0.2 + cock * 0.8 - dip * 0.7, round = hit * 1.4 + (throws(T) && whole ? 0.75 * (1 - cock) : 0) - wind * 0.5; return mul(trs(s * 0.36, 1.2, 0.04, -s * round), trs(s * 0.27, a * 0.18, 0.02, 0, 0, s * (a - flat))); };
    clay('base', trs(0, 0.45, 0, walk * 0.4), A); clay('chest', trs(wob, 1.12, 0), A); clay('head', H, A);
    put('cone', trs(X, 1.6, 0.42, 0, flat, 0, 0.055, 0.34, 0.055), ORANGE); if (near) for (let i = 0; i < 4; i++) put('torus', trs(X, 1.6 - i * 0.002, 0.29 + i * 0.07, 0, flat, 0, 0.05 - i * 0.011, 0.05, 0.05 - i * 0.011), dim(ORANGE, 0.8));
    if (near) for (const y of [1.36, 1.4, 1.44]) put('torus', trs(wob * 1.3, y, 0, 0, 0.04, 0, 0.25, 0.3, 0.25), C); else put('cyl', trs(wob * 1.3, 1.4, 0, 0, 0, 0, 0.27, 0.1, 0.27), C);
    put('box', trs(0.16 + wob, 1.2, 0.36, 0, -0.16, 0.15, 0.1, 0.32, 0.03), C); if (near) for (let i = 0; i < 5; i++) put('cylFar', trs(0.145 + wob + i * 0.02, 1.02, 0.4, 0, -0.1, 0.15, 0.007, 0.08, 0.007), C);
    put('cyl', trs(X, 1.86, 0, 0, 0, 0, 0.33, 0.025, 0.33), COAL, -7); if (near) put('torus', trs(X, 1.865, 0, 0, 0, 0, 0.32, 0.24, 0.32), COAL, -7); put('cyl', trs(X, 2.02, 0, 0, 0, 0, 0.2, 0.32, 0.2), COAL, -7); put('cyl', trs(X, 1.92, 0, 0, 0, 0, 0.206, 0.07, 0.206), C); put('box', trs(X + 0.2, 1.97, 0.04, 0, 0, -0.3, 0.012, 0.24, 0.05), [0.85, 0.2, 0.2]);
    for (const y of [0.98, 1.14, 1.29]) put(near ? 'rock' : 'sphere', trs(wob, y, 0.385, y * 9, 0, 0, 0.042), COAL, near ? -2.1 : 0);
    for (let i = -2.1; i <= 2; i++) put('sphere', trs(X + i * 0.05, 1.49 + (2 - Math.abs(i)) * -0.012 + 0.012, 0.262, 0, 0, 0, 0.02), COAL);
    for (const s of [-1, 1]) {
      put(near ? 'rock' : 'sphere', trs(X + s * 0.1, 1.695, 0.25, s, 0, 0, 0.045), COAL, near ? -2.1 : 0); put('box', trs(X + s * 0.105, 1.775, 0.262, 0, 0, s * 0.5, 0.13, 0.028, 0.035), BARK);
      const h = arm(s); put('cyl', mul(h, trs(0, 0, 0, 0, 0, 0, 0.022, 0.6, 0.022)), BARK, near ? -5 : 0); if (near) { put('cylFar', mul(h, trs(s * 0.05, 0.08, 0, 0, 0, s * -0.8, 0.011, 0.16, 0.011)), BARK); for (let i = -1; i < 2; i++) put('cylFar', mul(h, trs(i * 0.045, 0.36, 0, i * 0.6, i * 0.5, i * -0.55, 0.012, 0.18, 0.012)), BARK); }
    }
    if (throws(T) && whole && fresh > 0.05) put('sphere', trs(cock * 0.5, 1.12 - dip * 0.4 + cock * 0.85, 0.66 - cock * 0.75, 0, 0, 0, 0.19 * fresh), A);
  } else if (T.body === 'crab') {
    const snap = 0.28 + Math.max(0, Math.sin(clock * 6 + (q.phase0 || 0))) * 0.35 * (1 - hit) + wind * 0.5, jab = hit * 0.42 - wind * 0.16, E = dim(A, 0.62), S0 = trs(0, 0.5, 0.56, 0, -0.25), IRON = [0.3, 0.33, 0.39];
    clay('body', trs(0, 0.5, 0), A, B, E);
    put('box', S0.map((v, i) => i < 4 ? v * 1.15 : i < 8 ? v * 0.5 : i < 12 ? v * 0.05 : v), [0.5, 0.55, 0.62], near ? -4 : 0); put('box', mul(S0, trs(0, 0, 0.03, 0, 0, 0, 0.22, 0.48, 0.02)), [0.9, 0.7, 0.15], near ? -6 : 0);        // riot shield
    if (near) for (const s of [-1, 1]) { put('box', mul(S0, trs(s * 0.555, 0, 0.01, 0, 0, 0, 0.045, 0.53, 0.07)), IRON, -4); put('box', mul(S0, trs(0, s * 0.24, 0.01, 0, 0, 0, 1.15, 0.04, 0.07)), IRON, -4); for (let i = 0; i < 3; i++) for (const y of [-0.17, 0.17]) put('sphere', mul(S0, trs(s * (0.2 + i * 0.14), y, 0.026, 0, 0, 0, 0.017)), [0.75, 0.77, 0.8], -4); put('box', mul(S0, trs(s * 0.34, -0.03, 0.026, 0, 0, s * 0.7, 0.008, 0.2, 0.004)), IRON); }
    for (const s of [-1, 1]) {
      put('cyl', trs(s * 0.17, 0.85, 0.3, 0, 0.12, 0, 0.032, 0.26, 0.032), E, -2.1); eye(s * 0.17, 1.0, 0.33, 0.072, [0.1, 0.05, 0.03], { ball: [1, 1, 0.97], lid: [...A, -2.1], look: 0 });
      for (let i = 0; i < 3; i++) { const k = Math.sin(walk * 1.6 + i * 2 + s) * 0.14; clay('leg', trs(s * 0.52, 0.42 + Math.max(0, k) * 0.4, -0.28 + i * 0.2, s * (0.45 - i * 0.4) + k * s, 0, 0, s, 1, 1), A, B, E); }
      const wrist = [s * 0.84, 0.66, 0.7 + jab], elbow = [s * 0.86, 0.6, 0.38 + jab * 0.4], H = trs(s * 0.84, 0.68, 0.84 + jab, s * -0.25, -0.12, 0, s, 1, 1);
      put('cyl', between([s * 0.55, 0.52, 0.22], elbow, 0.08), A); put('sphere', trs(...elbow, 0, 0, 0, 0.1), A); put('cyl', between(elbow, wrist, 0.085), A); clay('hand', H, A, B); clay('nip', mul(H, trs(-0.1, 0, 0.24, -snap)), A, B);
    }
  } else if (T.body === 'seal') {
    const ink = [0.25, 0.3, 0.2], pump = Math.sin(walk) * 0.05, S2 = [...dim(A, 0.6), -2.1], TUBE = [0.2, 0.24, 0.17];
    clay('body', trs(0, 0.45 + pump, 0), A, B, S2); clay('head', trs(0, 0.9 + pump, 0.2), A, B); nose(0.995 + pump, 0.7, 0.045);
    put('sphere', trs(0, 1.13 + pump, 0.33, 0, -0.06, 0, 0.3, 0.2, 0.31), ink, near ? -4 : 0); put('cyl', trs(0, 1.11 + pump, 0.34, 0, -0.06, 0, 0.355, 0.025, 0.36), ink, near ? -4 : 0);     // tin hat
    whiskers(0.94 + pump, 0.68, 0.2, 0.06); if (near) { put('torus', trs(0, 1.11 + pump, 0.34, 0, -0.06, 0, 0.35, 0.28, 0.355), dim(ink, 0.7), -4); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) put('sphere', trs(s * (0.07 + (i % 2) * 0.04), 0.93 + pump + Math.floor(i / 2) * 0.03, 0.665 - (i % 2) * 0.015, 0, 0, 0, 0.008), DARK); }
    for (const s of [-1, 1]) { eye(s * 0.125, 1.06 + pump, 0.59, 0.05, [0.07, 0.04, 0.03]); clay('fin', trs(s * 0.3, 0.38 + pump, 0.2, s * (0.35 + Math.sin(walk) * 0.35), 0, s * -0.12, s, 1, 1), S2); clay('fin', trs(s * 0.05, 0.2, -1.05, s * 1.25, 0, s * (0.25 + Math.sin(walk) * 0.2), s * 0.8, 0.8, 0.8), S2); }
    const P0 = trs(0, 0.95 - flung * 0.1, -0.38, 0, -0.35); put('cyl', mul(P0, trs(0, 0, 0, 0, 0, 0, 0.15, 0.85, 0.15)), TUBE, near ? -4 : 0); if (near) { for (const y of [-0.36, -0.1, 0.16]) put('torus', mul(P0, trs(0, y, 0, 0, 0, 0, 0.152, 0.2, 0.152)), ink, -4); for (const s of [-1, 1]) put('cyl', between([s * 0.12, 1.1, -0.42], [s * 0.3, 0.55, -0.62], 0.02), [0.3, 0.33, 0.39], -4); }
    if (lp < 1 && lp > 0.14 && lp < 0.88) { const g = span(lp, 0.14, 0.26), t = clamp((lp - 0.5) / 0.28, 0, 1), sink2 = span(lp, 0.78, 0.88), P = trs(Math.sin(clock * 7) * 0.03 * (1 - t), lerp(1.24 + pump, 1.5, t) + Math.sin(t * Math.PI) * 0.75 - sink2 * 0.4 - (1 - g) * 0.7, lerp(0.74, -0.58, t) + sink2 * 0.14, 0, -t * (TAU + 0.35), 0, g); put('cyl', mul(P, trs(0, 0, 0, 0, 0, 0, 0.09, 0.26, 0.09)), [0.95, 0.5, 0.15], -4); put('cone', mul(P, trs(0, 0.2, 0, 0, 0, 0, 0.09, 0.15, 0.09)), DARK); }
    put('cyl', trs(0, 1.36, -0.53, 0, -0.35, 0, 0.18, 0.08, 0.18), C); put('box', trs(0, 0.6, -0.3, 0, 0, 0, 0.6, 0.08, 0.35), DARK);
  } else if (T.body === 'snake') {
    const wild = q.air > 0 ? 0.05 : 0.2, back = Math.max(wind, cock), far = Math.max(hit, flung * 0.4), reach = far * 0.75 - back * 0.22, sway = Math.sin(clock * 2.4 + (q.phase0 || 0)) * 0.07 * (1 - far), Y = (q.air > 0 ? 0.35 : 0.62) + back * 0.16 - far * 0.08, S2 = [...dim(A, 0.5), -17];
    const N = near ? 26 : 14, on = Array.from({ length: N }, (_, i) => { const k = i / (N - 1), a = k * 12; return [Math.sin(a * 0.85 + walk * 1.3) * wild * (0.4 + k), 0.11 - k * 0.05, 0.3 - a * 0.125]; }), tail = on[N - 1];
    rope(on, k => 0.128 - k * k * 0.07 - k * 0.018, A, near ? -17 : 0, i => i % 4 === 1 ? S2 : A);
    for (let i = 0; i < 4; i++) put('sphere', trs(tail[0], 0.12 + i * 0.045, tail[2] - 0.06 - i * 0.035, 0, -0.9 + Math.sin(clock * 50) * 0.15, 0, 0.05 - i * 0.007, 0.03, 0.05 - i * 0.007), [0.86, 0.76, 0.5], -2.1);
    // The raised part: an S up from the ground to the back of the head
    const up = Array.from({ length: 11 }, (_, i) => { const k = i / 10, e = k * k * (3 - 2 * k); return [sway * e, lerp(0.11, Y, e) + Math.sin(k * Math.PI) * 0.02, 0.3 + Math.sin(k * Math.PI) * (0.17 - reach * 0.1) - Math.sin(k * TAU) * 0.05 + e * (0.18 + reach)]; });
    rope(up, k => 0.128 - k * 0.042, A, near ? -17 : 0, i => i % 4 === 2 ? S2 : A); if (near) for (let i = 1; i < 10; i++) put('sphere', trs(up[i][0], up[i][1] - 0.02, up[i][2] + 0.05, 0, 0.3, 0, 0.074, 0.05, 0.062), [0.88, 0.8, 0.58], -17);
    const H = trs(sway, Y + 0.02, 0.57 + reach, 0, 0.1 - jaw * 0.35), Q = trs(sway, Y, 0.57 + reach, 0, 0.12 + jaw * 0.75); clay('head', H, A, [0.88, 0.8, 0.58], S2); clay('jaw', Q, [0.88, 0.8, 0.58]);
    if (jaw || hit) { put('sphere', mul(Q, trs(0, 0.025, 0.09, 0, 0, 0, 0.05, 0.012, 0.1)), [0.9, 0.35, 0.4], -2.1); } for (const s of [-1, 1]) put('cone', mul(H, trs(s * 0.042, -0.035 - jaw * 0.03, 0.17, 0, Math.PI - 0.4 * jaw, 0, 0.012, 0.07 + jaw * 0.08, 0.012)), TEETH, -2.1);
    if (lp < 1 && lp > 0.25) { const k = span(lp, 0.25, 0.85); put('sphere', trs(sway * k, lerp(0.12, Y, k), lerp(0.2, 0.5, k), 0, 0, 0, 0.17 * (1 - span(lp, 0.85, 1))), T.toss || B, 0.5); }
    if (Math.sin(clock * 9 + (q.phase0 || 0)) > 0) { put('box', mul(H, trs(0, 0.005, 0.27, 0, 0, 0, 0.01, 0.006, 0.14)), [0.9, 0.1, 0.15]); for (const s of [-1, 1]) put('box', mul(H, trs(s * 0.014, 0.005, 0.37, s * 0.35, 0, 0, 0.008, 0.006, 0.08)), [0.9, 0.1, 0.15]); }
    for (const s of [-1, 1]) eye(s * 0.073, 0.072, 0.099, 0.026, [1, 0.8, 0.1], { e: 0.5, slit: 1, lid: S2, look: 0.8, frame: H });
  } else if (T.body === 'dillo') {
    if (q.slide > 0) clay('roll', trs(0, 0.45, 0, 0, clock * 16), A, B, D);
    else {
      legs(0.2, 0.24, -0.3, 0.32, B); clay('body', trs(0, 0.42, 0), A, [...B, -2.1], D); clay('head', trs(0, 0.42, 0.45), [...B, -2.1], B, D); clay('tail', trs(0, 0.34, -0.5, Math.sin(walk * 0.8) * 0.2), A, B, D); nose(0.39, 0.972, 0.026);
      for (const s of [-1, 1]) { clay('ear', trs(s * 0.07, 0.56, 0.5, s * 0.3, -0.3, s * -0.28), [...B, -2.1], [0.85, 0.5, 0.5, 0]); eye(s * 0.086, 0.5, 0.703, 0.026, [0.12, 0.06, 0.04], { lid: [...dim(B, 0.7), -2.1] }); }
    }
  } else if (T.body === 'scorpion') {
    const jab = Math.max(hit, flung) * 0.5, snap = 0.28 + wind * 0.4 + Math.max(0, Math.sin(clock * 5 + (q.phase0 || 0))) * 0.35, reach = hit * 0.2 - wind * 0.08;
    clay('body', trs(0, 0.38, 0), A, B);
    for (let i = 0; i < 10; i++) { const a = i / 9 * (3.9 + jab), w = 0.112 - i * 0.004; clay('bead', trs(0, 0.92 - Math.cos(a) * 0.52, -0.6 - Math.sin(a) * 0.5, 0, Math.atan2(-0.5 * Math.cos(a), 0.52 * Math.sin(a)), 0, w, 0.13, w), A, B); }
    clay('sting', trs(0, 1.2 - jab * 0.3, -0.12 + jab * 0.2, 0, 0.35 + jab * 0.5, 0, throws(T) ? 0.6 + fresh * 0.4 + dip * Math.sin(clock * 24) * 0.12 : 1), [...C, throws(T) ? 0.05 + fresh * 0.4 : 0.3], [...DARK, -2.1]);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) { const k = Math.sin(walk * 1.6 + i * 1.7 + s) * 0.12; clay('leg', trs(s * 0.22, 0.38 + Math.max(0, k) * 0.4, 0.3 - i * 0.15, s * (0.5 - i * 0.36) + k * s, 0, 0, s, 1, 1), A, B); }
      const elbow = [s * 0.44, 0.44, 0.5 + reach * 0.4], H = trs(s * 0.42, 0.44, 0.86 + reach, s * -0.3, -0.1, 0, s, 1, 1);
      put('cyl', between([s * 0.16, 0.38, 0.4], elbow, 0.05), A); put('sphere', trs(...elbow, 0, 0, 0, 0.066), A); put('cyl', between(elbow, [s * 0.44, 0.43, 0.78 + reach], 0.055), A); clay('hand', H, A, B); clay('nip', mul(H, trs(-0.065, 0, 0.24, -snap)), A, B);
      eye(s * 0.07, 0.535, 0.385, 0.036, [1, 0.35, 0.1], { e: 0.7, lid: [...D, -2.1] }); if (near) for (let i = 0; i < 2; i++) put('sphere', trs(s * (0.13 + i * 0.03), 0.5 - i * 0.02, 0.41 - i * 0.03, 0, 0, 0, 0.016), DARK); fangs([[0.05, 0.36, 0.5, 0.09]], [0.2, 0.08, 0.05]);
    }
  } else if (T.body === 'cactus') {
    const hop = Math.abs(Math.sin(walk * 0.7)) * 0.18, RIB = [...dim(A, 1.45), -2.1], wave = 0.3 + (q.flap || 0) * 0.35, HOT = [1, 0.85, 0.2];
    clay('pot', trs(0, 0.2 + hop, 0), [...B, 0]); put('cyl', trs(0, 0.445 + hop, 0, 0, 0, 0, 0.33, 0.03, 0.33), [0.2, 0.13, 0.09]); clay('body', trs(0, 0.4 + hop, 0), [...A, -2.1], RIB);
    for (const s of [-1, 1]) { clay('arm', trs(s * 0.22, 1.05 + hop, 0, 0, 0, s * (wave - 0.3), s, 1, 1), [...A, -2.1], RIB); eye(s * 0.1, 1.55 + hop, 0.245, 0.06, [0.1, 0.05, 0.03], { ball: [1, 1, 0.97], lid: [...dim(A, 0.7), -2.1], look: 0.1 }); }
    put('sphere', trs(0, 1.38 + hop, 0.26, 0, 0, 0, 0.1, 0.05, 0.04), DARK); if (near) for (const x of [-0.05, 0, 0.05]) put('box', trs(x, 1.405 + hop, 0.293, 0, 0, 0, 0.035, 0.03, 0.015), TEETH);
    for (const [X, Y, Z, w] of near ? [[0, 1.9, 0, 1], [0.58, 1.55, 0, 0.6]] : [[0, 1.9, 0, 1]]) { for (let i = 0; i < 8; i++) put('sphere', mul(trs(X, Y + hop, Z, i * TAU / 8, 0.5), trs(0, 0, 0.09 * w, 0, 0, 0, 0.04 * w, 0.014, 0.085 * w)), C, near ? -13 : 0); put('sphere', trs(X, Y + 0.02 + hop, Z, 0, 0, 0, 0.045 * w), HOT, 0.2); }
    sticks(put, near, [-1, 0, 1].map(s => [s * 0.12, 0.92 + hop, 0.32]), 0.05, 0.32); if (near) put('torus', trs(0, 0.92 + hop, 0.02, 0, flat * 0, 0, 0.33, 0.2, 0.34), DARK, -7);
  } else if (T.body === 'critter') {                     // meerkats, squirrels and skunks: upright, with very different tails
    const bob = Math.abs(Math.sin(walk * 0.7)) * 0.12, K = T.skin, carry = throws(T) && whole, arms = 0.5 + (carry ? 0.45 + cock * 1.6 - dip * 0.5 + flung * 0.4 : (q.flap || 0) * 0.5) + wind * 1.8 + hit * 0.9, O = mul(trs(0, 0.66 + bob + cock * 0.75 - dip * 0.3, 0.38 - cock * 0.36 + dip * 0.12, 0, 0, 0, Math.max(0.05, fresh)), trs(0, -0.66 - bob, -0.36)), hold = (mesh, m, c, e) => tools.put(mesh, mul(O, m), c, e);
    const [tip, sz, col, glow] = { meerkat: [0.36, 0.028, [0.25, 0.12, 0.05], 0], squirrel: [0.31, 0.026, [0.08, 0.04, 0.03], 0], skunk: [0.35, 0.03, [0.9, 0.75, 0.4], 0], rat: [0.41, 0.026, [1, 0.2, 0.15], 0.6], raccoon: [0.37, 0.03, [0.95, 0.75, 0.35], 0.15] }[K] || [0.36, 0.028, DARK, 0], MASKED = K === 'meerkat' || K === 'raccoon' ? [0.13, 0.09, 0.08, FUR] : [...D, FUR], BARE = [0.93, 0.58, 0.6, -2.1];
    clay('body', trs(0, 0.5 + bob, 0, 0, 0.06), A, B); clay('head', trs(0, 0.88 + bob, 0.02), A, B, MASKED); clay('jaw', trs(0, 0.94 + bob, 0.14, 0, 0.06 + jaw * 0.5), K === 'skunk' ? A : B); nose(0.978 + bob, tip, 0.026, K === 'rat' ? [0.95, 0.55, 0.58] : DARK); whiskers(0.95 + bob, tip - 0.06, 0.14, 0.03);
    if (K === 'squirrel' || K === 'rat') { const Z = tip - 0.045; put('box', trs(0, 0.905 + bob, Z, 0, 0.1, 0, 0.042, 0.075, 0.016), K === 'rat' ? [1, 0.9, 0.6] : TEETH); if (near) put('box', trs(0, 0.905 + bob, Z + 0.009, 0, 0.1, 0, 0.004, 0.075, 0.003), DARK); }
    for (const s of [-1, 1]) {
      clay('ear', K === 'squirrel' ? trs(s * 0.1, 1.15 + bob, 0.02, s * 0.3, -0.1, s * -0.2) : K === 'rat' ? trs(s * 0.13, 1.1 + bob, 0.01, s * 0.3, 0, s * -0.5) : trs(s * 0.13, 1.1 + bob, 0.02, s * 0.4, 0, s * -0.55), K === 'meerkat' ? MASKED : A, K === 'rat' ? BARE : [...dim(B, 0.7), 0]);
      eye(s * 0.078, 1.062 + bob, 0.2, sz + 0.006, col, { e: glow, lid: K === 'meerkat' || K === 'raccoon' ? MASKED : [...D, FUR] });
      clay('arm', trs(s * 0.17, 0.78 + bob, 0.05, s * -0.15, -arms, s * 0.2, s, 1, 1), A, B, K === 'rat' ? BARE : MASKED); clay('foot', trs(s * 0.11, 0.05 + Math.max(0, Math.sin(walk + s)) * 0.08, 0.08, s * 0.15), K === 'rat' ? BARE : A);
    }
    const wag = Math.sin(clock * 4) * 0.08;
    if (K === 'meerkat') clay('tail', trs(0, 0.28, -0.16, wag * 2), A, B, MASKED); else if (K === 'rat') rope(Array.from({ length: near ? 16 : 7 }, (_, j) => { const i = j * (near ? 0.44 : 1.1); return [Math.sin(clock * 4 + i * 0.7) * i * 0.03, 0.2 - i * 0.02 + Math.max(0, i - 3) * 0.06, -0.18 - i * 0.12]; }), k => 0.046 - k * 0.036, BARE, -2.1);
    else clay('tail', trs(0, K === 'raccoon' ? 0.28 : 0.3 + bob, K === 'raccoon' ? -0.18 : -0.2, wag * 1.4, wag * 0.5), A, K === 'squirrel' ? [...A.map(v => Math.min(1, v * 1.7 + 0.08)), FUR] : B, [0.08, 0.07, 0.08, FUR]);
    if (K === 'skunk') { put('sphere', trs(0, 0.62 + bob, -0.13, 0, 0.1, 0, 0.09, 0.3, 0.1), B, FUR); sticks(put, near, [-1, 0, 1].map(s => [s * 0.1, 0.5 + bob, 0.26]), 0.045, 0.28); }
    if (K === 'raccoon') { if (fresh > 0.05) { hold('sphere', trs(0, 0.62 + bob, 0.4, 0, 0, 0, 0.19, 0.2, 0.17), [0.1, 0.1, 0.12], -2.1); if (near) for (let i = 0; i < 6; i++) hold('sphere', trs(Math.sin(i * 1.05) * 0.1, 0.72 + bob, 0.4 + Math.cos(i * 1.05) * 0.09, i * 1.05, -0.5, 0, 0.03, 0.12, 0.05), [0.12, 0.12, 0.14], -2.1); hold('cone', trs(0, 0.86 + bob, 0.4, 0, 0, 0, 0.07, 0.14, 0.07), [0.1, 0.1, 0.12]); hold('cyl', trs(0, 0.81 + bob, 0.4, 0, 0, 0, 0.05, 0.03, 0.05), [0.9, 0.2, 0.15]); } }
    else if ((T.kind === 'lob' || (T.boss && K === 'squirrel')) && fresh > 0.05) { hold('sphere', trs(0, 0.65 + bob, 0.36, 0, 0, 0, 0.1, 0.125, 0.1), [0.62, 0.38, 0.14], near ? -2.1 : 0); hold('sphere', trs(0, 0.745 + bob, 0.36, 0, 0, 0, 0.118, 0.055, 0.118), [0.36, 0.22, 0.1], near ? -17 : 0); hold('cylFar', trs(0, 0.81 + bob, 0.36, 0, 0.2, 0, 0.014, 0.07, 0.014), [0.3, 0.2, 0.1]); hold('cone', trs(0, 0.51 + bob, 0.36, 0, Math.PI, 0, 0.02, 0.04, 0.02), [0.3, 0.2, 0.1]); }
  } else if (T.body === 'bin') {                         // a wheelie bin with teeth
    const run = q.slide > 0, gape = Math.max(0.02, (run ? 0.75 : 0.28 + Math.max(0, Math.sin(clock * 5 + (q.phase0 || 0))) * 0.3) * (1 - hit) + wind * 0.9), IVORY = [0.97, 0.95, 0.85], R0 = trs(0, 0.14, -0.3, Math.sin(walk) * 0.06, run ? -0.42 : -0.08 + Math.sin(walk) * 0.05, 0), lid = mul(R0, trs(0, 1.12, -0.06, 0, -gape, 0));
    clay('body', mul(R0, trs(0, 0.52, 0.32)), A, dim(A, 0.6)); clay('lid', lid, dim(B, 1.5)); put('box', mul(R0, trs(0, 1.03, 0.32, 0, 0, 0, 0.64, 0.02, 0.7)), [0.03, 0.03, 0.04]);
    put('box', mul(R0, trs(0, 0.5, 0.67, 0, 0.045, 0, 0.32, 0.32, 0.02)), IVORY); for (let i = 0; i < 3; i++) put('box', mul(R0, mul(trs(0, 0.5, 0.685, 0, 0.045, i * TAU / 3), trs(0, 0.085, 0, 0, 0, 0.5, 0.045, 0.12, 0.012))), A);
    put('box', mul(lid, trs(0, -0.03, 0.42, 0, 0, 0, 0.66, 0.04, 0.76)), [0.5, 0.1, 0.12], -2.1); if (near) for (let i = 0; i < 4; i++) put('capsule', mul(lid, trs(0, -0.05, 0.2 + i * 0.14, 0, 0, flat, 0.02, 0.5, 0.02)), [0.42, 0.07, 0.1], -2.1);
    put('cyl', mul(R0, trs(0, 1.02, -0.13, 0, 0, flat, 0.028, 0.62, 0.028)), DARK); const lick = Math.sin(clock * 4) * 0.08; for (let i = 0; i < 6; i++) put('sphere', mul(R0, trs(0.05 + lick * i * 0.2, 1.07 - i * i * 0.007, 0.36 + i * 0.1, 0, i * 0.12, 0, 0.135 - i * 0.008, 0.03, 0.09)), [0.88, 0.3, 0.36], -2.1);
    for (let i = -2.1; i <= 2; i++) { put('cone', mul(R0, trs(i * 0.14, 1.1, 0.68, 0, 0.1, i * 0.06, 0.045, 0.17, 0.045)), IVORY, -2.1); put('cone', mul(lid, trs(i * 0.14 + 0.03, -0.09, 0.8, 0, Math.PI, 0, 0.045, 0.17, 0.045)), IVORY, -2.1); }
    if (near) for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { put('cone', mul(R0, trs(s * 0.32, 1.09, 0.18 + i * 0.17, 0, 0, 0, 0.035, 0.12, 0.035)), IVORY, -2.1); put('cone', mul(lid, trs(s * 0.32, -0.08, 0.28 + i * 0.16, 0, Math.PI, 0, 0.035, 0.12, 0.035)), IVORY, -2.1); }
    for (const s of [-1, 1]) { put('cyl', mul(R0, trs(s * 0.36, 0, 0, 0, 0, flat, 0.15, 0.09, 0.15)), DARK); if (near) { put('torus', mul(R0, trs(s * 0.38, 0, 0, 0, 0, flat, 0.12, 0.3, 0.12)), DARK); put('cyl', mul(R0, trs(s * 0.365, 0, 0, 0, 0, flat, 0.085, 0.1, 0.085)), [0.5, 0.52, 0.55], -4); } eye(s * 0.19, 0.12, 0.64, 0.112, [0.75, 0.2, 0.05], { ball: [1, 0.96, 0.7], lid: [...dim(A, 0.6), -6], frame: lid, look: 0.1, tilt: 0.4 }); }
  } else if (T.body === 'cone') {                        // a traffic cone, wired up
    const hop = Math.abs(Math.sin(walk * 0.7)) * 0.2, lean = Math.sin(walk * 0.7) * 0.12, M0 = trs(0, hop, 0, 0, 0, lean), on = Math.sin(clock * (q.fuse > 0 ? 45 : 6)) > 0, side = y => 0.32 * (1.385 - y) / 1.25;
    put('box', mul(M0, trs(0, 0.1, 0, 0, 0, 0, 0.8, 0.09, 0.8)), dim(A, 0.75)); put('cyl', mul(M0, trs(0, 0.16, 0, 0, 0, 0, 0.345, 0.06, 0.345)), A); if (near) { put('torus', mul(M0, trs(0, 0.18, 0, 0, 0, 0, 0.325, 0.3, 0.325)), A); for (const x of [-1, 1]) for (const z of [-1, 1]) put('box', mul(M0, trs(x * 0.33, 0.05, z * 0.33, 0, 0, 0, 0.12, 0.06, 0.12)), DARK); }
    put('cone', mul(M0, trs(0, 0.76, 0, 0, 0, 0, 0.32, 1.25, 0.32)), A); for (const [y, n] of [[0.42, 6], [1.02, 5]]) if (near) for (let i = 0; i < n; i++) { const h = y - 0.07 + i * 0.024; put('cyl', mul(M0, trs(0, h, 0, 0, 0, 0, side(h) + 0.004, 0.025, side(h) + 0.004)), B, 0.12); } else put('cyl', mul(M0, trs(0, y, 0, 0, 0, 0, side(y - 0.05), 0.12, side(y - 0.05))), B);
    put('cyl', mul(M0, trs(0, 1.29, 0, 0, 0, 0, 0.07, 0.05, 0.07)), DARK); put('sphere', mul(M0, trs(0, 1.36, 0, 0, 0, 0, 0.08, 0.095, 0.08)), [1, 0.15, 0.08], on ? 1 : 0.15);
    for (const s of [-1, 1]) { eye(s * 0.085, 0.82, 0.115, 0.075, [0.15, 0.08, 0.04], { ball: [1, 1, 0.97], frame: M0, look: 0.1, lid: [...dim(A, 0.75), -6] }); put('sphere', trs(s * 0.2, 0.05 + Math.max(0, Math.sin(walk + s)) * 0.1, 0.1, 0, 0, 0, 0.11, 0.07, 0.19), DARK); if (near) put('box', trs(s * 0.2, 0.012 + Math.max(0, Math.sin(walk + s)) * 0.1, 0.1, 0, 0, 0, 0.21, 0.03, 0.37), [0.85, 0.83, 0.78]); }
    put('capsule', mul(M0, trs(0, 0.66, 0.185, 0, 0, flat, 0.018, 0.14, 0.018)), DARK); sticks((k, m, ...o) => put(k, mul(M0, m), ...o), near, [-1, 0, 1].map(s => [s * 0.11, 0.34, 0.33]), 0.055, 0.34); put('box', mul(M0, trs(0, 0.34, 0.37, 0, 0, 0, 0.36, 0.05, 0.05)), DARK, -7);
  } else if (T.body === 'meter') {                       // a parking meter that has had enough
    const hop = Math.abs(Math.sin(walk * 0.7)) * 0.18, sway = Math.sin(walk * 0.7) * 0.1, M0 = trs(0, hop, 0, 0, 0, sway), swing = s => 0.4 + wind * 2.2 + hit * 0.9 + (s > 0 ? cock * 2.1 + flung * 0.6 + dip * 1.3 : (q.flap || 0) * 0.3), coin = (P, k) => { put('cyl', mul(P, trs(0, 0, 0, 0, flat, 0, 0.13 * k, 0.035 * k, 0.13 * k)), GOLD, near ? -4 : 0.25); if (near) for (const z of [-0.018, 0.018]) put('torus', mul(P, trs(0, 0, z * k, 0, flat, 0, 0.115 * k, 0.1 * k, 0.115 * k)), GOLD, -4); };
    if (lp < 1 && lp > 0.22 && lp < 0.5) put('cyl', mul(M0, trs(0.1 * span(lp, 0.35, 0.5), 1.13, 0.18 + 0.2 * span(lp, 0.22, 0.42), 0, 0, flat, 0.1, 0.03, 0.1)), GOLD, 0.4);        // another one out of its own slot
    put('cyl', mul(M0, trs(0, 0.05, 0, 0, 0, 0, 0.3, 0.07, 0.3)), B); if (near) { put('torus', mul(M0, trs(0, 0.085, 0, 0, 0, 0, 0.28, 0.3, 0.28)), B, -4); for (let i = 0; i < 6; i++) put('hex', mul(M0, trs(Math.cos(i * 1.047) * 0.22, 0.1, Math.sin(i * 1.047) * 0.22, 0, 0, 0, 0.03, 0.04, 0.03)), [0.7, 0.7, 0.72], -4); put('torus', mul(M0, trs(0, 0.98, 0, 0, 0, 0, 0.085, 0.2, 0.085)), B, -4); }
    put('cyl', mul(M0, trs(0, 0.57, 0, 0, 0, 0, 0.068, 1, 0.068)), dim(A, 0.7)); clay('body', mul(M0, trs(0, 1.3, 0)), A, B);
    put('box', mul(M0, trs(0, 1.58, 0.17, 0, 0, 0, 0.32, 0.15, 0.03)), DARK); put('box', mul(M0, trs(0, 1.58, 0.187, 0, 0, 0, 0.24, 0.05, 0.02)), [1, 0.15, 0.1], Math.sin(clock * 5) > -0.3 ? 1 : 0.1); put('box', mul(M0, trs(0, 1.15, 0.155, 0, 0, 0, 0.26, 0.06, 0.03)), DARK); put('box', mul(M0, trs(0, 1.15, 0.17, 0, 0, 0, 0.1, 0.02, 0.03)), GOLD, 0.3); if (near) put('cyl', mul(M0, trs(0.2, 1.2, 0.15, 0, flat, 0, 0.03, 0.05, 0.03)), GOLD, -4);
    for (const s of [-1, 1]) {
      eye(s * 0.115, 1.36, 0.145, 0.075, [0.12, 0.2, 0.35], { ball: [1, 1, 0.97], frame: M0, look: 0.08, lid: [...dim(A, 0.6), -4] });
      const arm = mul(M0, trs(s * 0.3, 1.15, 0, 0, -swing(s), s * 0.35 * (1 - (s > 0 ? dip * 1.6 : 0)))); if (near) for (let i = 0; i < 9; i++) put('torus', mul(arm, trs(0, -0.03 - i * 0.045, 0, 0, 0, 0, 0.032, 0.09, 0.032)), B, -4); else put('cyl', mul(arm, trs(0, -0.22, 0, 0, 0, 0, 0.04, 0.44, 0.04)), B);
      put('sphere', mul(arm, trs(0, -0.47, 0, 0, 0, 0, 0.085, 0.09, 0.07)), [0.95, 0.95, 0.95], -7); if (near) { for (let i = -1; i < 2; i++) put('capsule', mul(arm, trs(i * 0.045, -0.54, 0.05, 0, -0.7, 0, 0.026, 0.1, 0.026)), [0.95, 0.95, 0.95], -7); put('torus', mul(arm, trs(0, -0.4, 0, 0, 0, 0, 0.06, 0.16, 0.055)), [0.95, 0.95, 0.95], -7); }
      if (s < 0 || fresh > 0.05) coin(mul(arm, trs(0, -0.54, 0.1)), s < 0 ? 1 : fresh);
    }
  } else if (T.body === 'cat') {
    const lope = q.air > 0 ? 0 : Math.sin(walk * 0.8) * 0.04, tabby = W.city, S2 = tabby ? D : A;
    legs(0.135, 0.4, -0.49, 0.64, A); clay('body', trs(0, 0.76 + lope, 0), A, B, S2); clay('head', trs(0, 0.88 + lope, 0.55), A, B, S2); clay('jaw', trs(0, 0.9 + lope, 0.74, 0, 0.05 + jaw * 0.5), B); nose(0.985 + lope, 0.925, 0.028, [0.72, 0.34, 0.34]);
    if (jaw > 0.05) put('sphere', trs(0, 0.915 + lope, 0.82, 0, 0.2, 0, 0.05, 0.035, 0.07), [0.5, 0.1, 0.12], -2.1); fangs([[0.034, 0.905 + lope, 0.9, 0.075], [0.028, 0.9 + lope - jaw * 0.05, 0.865, 0.045, 1]]); whiskers(0.94 + lope, 0.89, 0.18, 0.05);
    for (const s of [-1, 1]) { clay(tabby ? 'sharp' : 'ear', trs(s * 0.1, tabby ? 1.12 + lope : 1.1 + lope, 0.63, s * 0.35, -0.1 - jaw * 0.6, s * -0.3), A, [0.75, 0.45, 0.42, 0]); eye(s * 0.076, 1.045 + lope, 0.803, 0.033, [0.8, 0.95, 0.25], { e: 0.4, slit: 1, lid: [...D, FUR] }); }
    const n = near ? 14 : 7; rope(Array.from({ length: n }, (_, j) => { const i = j / (n - 1) * 6; return [Math.sin(clock * 3 + i * 0.6) * i * 0.03, 0.84 + lope - i * 0.07 + Math.max(0, i - 3) ** 1.3 * 0.14, -0.62 - i * 0.125]; }), k => 0.056 - k * 0.012, A, near ? FUR : 0, i => i > n * 0.82 || tabby && i % 3 === 1 ? [...dim(A, 0.3)] : A);
  } else if (T.body === 'frog') {
    if (hit > 0.02) { const l = 0.3 + hit * 0.95; put('cyl', trs(0, 0.46, 0.35 + l / 2, 0, flat + 0.05, 0, 0.035, l, 0.035), [0.98, 0.4, 0.48], -2.1); put('sphere', trs(0, 0.45, 0.35 + l, 0, 0, 0, 0.075, 0.055, 0.09), [0.98, 0.4, 0.48], -2.1); }       // tongue first
    const toad = T.skin === 'toad', puffed = q.fuse > 0 ? 1.25 + Math.sin(clock * 30) * 0.08 : 1 + Math.sin(clock * 5 + (q.phase0 || 0)) * 0.03, up = q.air > 0, bob = up ? 0 : Math.abs(Math.sin(walk * 0.6)) * 0.16, SPOT = [...dim(A, toad ? 1.4 : 0.5), -2.1];
    const P0 = trs(0, 0.37 + bob, 0, 0, up ? 0.3 : 0, 0, puffed); clay('body', P0, A, B, SPOT, DARK); put('sphere', trs(0, 0.37 + bob, 0.32, 0, 0, 0, 0.17, 0.09 * puffed ** 2, 0.1 * puffed ** 2), B, near ? -2.1 : 0);
    for (const s of [-1, 1]) {
      eye(s * 0.2, 0.275, 0.29, 0.084, [1, 0.82, 0.18], { e: 0.2, slit: -1, frame: P0, lid: [...A, -2.1], tilt: 0.3, look: 0.5 });
      clay('thigh', trs(s * 0.2, 0.26 + bob, -0.12, s * 0.15, up ? 1.5 : 0, 0, s, 1, 1), A, B, SPOT); clay('foot', up ? trs(s * 0.32, 0.27, -0.39, 0, 2.2) : trs(s * 0.385, 0.045, -0.115, s * 0.5), A);
      clay('arm', trs(s * 0.23, 0.34 + bob * 0.8, 0.22, s * 0.2, up ? -0.7 : 0, 0, s, 1, 1), A);
    }
    if (toad) { for (let i = 0; i < (near ? 22 : 8); i++) { const a = i * 2.4, w = Math.sqrt((i + 0.5) / 22), x = Math.cos(a) * w * 0.27, z = Math.sin(a) * w * 0.3 - 0.1; clay('wart', mul(P0, trs(x, 0.235 * Math.sqrt(Math.max(0.05, 1 - (x / 0.36) ** 2 - ((z + 0.03) / 0.5) ** 2)) - z * 0.28 - 0.02, z, 0, 0, 0, 0.6 + (i % 3) * 0.25)), SPOT); } sticks((k, m, ...o) => put(k, m, ...o), near, [-1, 0, 1].map(s => [s * 0.11, 0.74 * puffed + bob, -0.14]), 0.05, 0.34, flat); if (near) put('torus', trs(0, 0.7 * puffed + bob, -0.14, 0, flat, 0, 0.17, 0.12, 0.09), DARK, -7); }
  } else if (T.body === 'gator') {
    const sway = Math.sin(walk * 0.9) * 0.16, gape = q.slide > 0 ? 0.55 : (0.1 + Math.max(0, Math.sin(clock * 1.7 + (q.phase0 || 0))) * 0.25) * (1 - hit) + wind * 0.85, IVORY = [0.97, 0.96, 0.86], S2 = [...dim(A, 0.6), -17];
    legs(0.32, 0.4, -0.45, 0.32, A); clay('body', trs(0, 0.36, 0), A, B, S2);
    const n = near ? 15 : 8, line = Array.from({ length: n }, (_, j) => { const i = j / (n - 1) * 7; return [sway * (i + 0.4) * 0.33 * Math.sin(1 + i * 0.35), 0.32 - i * 0.03, -0.72 - i * 0.2]; }), wide = k => 0.215 * (1 - k) ** 0.8 + 0.018; rope(line, wide, A, near ? -17 : 0, i => i % 3 === 1 ? S2 : A);
    for (let i = 0; i < n - 1; i++) for (const s of i < n * 0.55 ? [-1, 1] : [0]) put('cone', trs(line[i][0] + s * 0.07, line[i][1] + wide(i / (n - 1)) + 0.02, line[i][2], 0, -0.4, s * -0.25, 0.035, 0.12, 0.06), S2, near ? -17 : 0);
    const upper = trs(0, 0.44, 0.85, 0, -gape * 0.6, 0), lower = trs(0, 0.36, 0.85, 0, gape * 0.4, 0); clay('head', upper, A, B); clay('jaw', lower, A, B);
    put('sphere', mul(lower, trs(0, 0.045, 0.3, 0, 0, 0, 0.1, 0.02, 0.28)), [0.85, 0.35, 0.36], -2.1); put('sphere', mul(upper, trs(0, -0.035, 0.3, 0, 0, 0, 0.1, 0.025, 0.32)), [0.7, 0.25, 0.27], -2.1);
    const teeth = close ? 9 : 5; for (const s of [-1, 1]) { for (let i = 0; i < teeth; i++) { const k = i / (teeth - 1), h = 0.06 + (i % 3 === 1 ? 0.035 : 0); put('cone', mul(upper, trs(s * (0.155 - k * 0.04), -0.06, 0.12 + k * 0.56, 0, Math.PI, 0, 0.016, h, 0.016)), IVORY, -2.1); if (i < teeth - 1) put('cone', mul(lower, trs(s * (0.15 - k * 0.045), 0.05, 0.16 + k * 0.52, 0, 0, 0, 0.015, h * 0.9, 0.015)), IVORY, -2.1); } eye(s * 0.155, 0.142, 0.096, 0.052, [1, 0.8, 0.12], { e: 0.45, slit: 1, frame: upper, lid: S2, look: 0.7 }); }
  } else if (T.body === 'turtle') {
    const E = [...dim(A, 0.6), -17], bite2 = hit * 0.5 - wind * 0.14, CREAM = [0.8, 0.72, 0.46, -2.1];
    for (const s of [-1, 1]) for (const [z, o] of [[0.42, 0], [-0.42, 2]]) { const k = Math.sin(walk + o + s) * 0.35; clay('leg', trs(s * 0.4, 0.27, z, s * (z > 0 ? -0.3 : 0.5) + k, 0, s * Math.max(0, Math.cos(walk + o + s)) * 0.12, s, 1, z > 0 ? 1 : -1), A, B, E); }
    clay('body', trs(0, 0.42, 0), [...B, -2.1], CREAM, [...dim(B, 0.45), 0]); if (bite2 > 0.02) put('cyl', trs(0, 0.44, 0.55 + bite2 * 0.5, 0, flat, 0, 0.115, bite2 + 0.2, 0.115), A); clay('head', trs(0, 0.47, 0.6 + bite2), A, CREAM, E); put('cone', trs(0, 0.32, -0.8, 0, -flat, 0, 0.07, 0.35, 0.07), A);
    if (near) for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.39; put('cone', trs(Math.sin(a) * 0.34, 0.74, Math.cos(a) * 0.4, a, 0.35, 0, 0.05, 0.11, 0.05), dim(B, 0.8), -2.1); }
    for (const s of [-1, 1]) eye(s * 0.118, 0.608, 1.054 + bite2, 0.037, [1, 0.5, 0.1], { e: 0.4, lid: E, look: 0.6, tilt: 0.5 });
  } else if (T.body === 'walrus') {                      // Nigel: plum coat, mustard cap, far too much dynamite
    const HIDE = [0.5, 0.36, 0.3, -2.1], COAT = [0.42, 0.13, 0.34, -7], TRIM = [0.92, 0.68, 0.16, -7], IVORY = [0.97, 0.94, 0.84], sway = Math.sin(walk) * 0.08, S0 = trs(0, 0, 0, 0, 0, sway);
    for (const s of [-1, 1]) clay('foot', trs(s * 0.22, 0.09, 0.08 + s * Math.sin(walk) * 0.16, s * 0.25), HIDE);
    clay('body', mul(S0, trs(0, 0.8, 0)), COAT, TRIM); clay('head', mul(S0, trs(0, 1.45, 0.03)), HIDE, [0.68, 0.52, 0.44, -2.1]);
    for (const s of [-1, 1]) {
      clay('tusk', trs(s * 0.1, 1.45, 0.36, 0, 0, s * 0.06), IVORY); eye(s * 0.13, 1.7, 0.288, 0.045, [0.12, 0.07, 0.05], { lid: HIDE, tilt: -0.3 }); put('capsule', trs(s * 0.13, 1.775, 0.3, 0, 0, flat + s * -0.3, 0.02, 0.1, 0.022), [0.2, 0.13, 0.1], near ? FUR : 0);
      clay('arm', trs(s * 0.4, 1.25, 0.1, 0, -0.9 - (q.flap || 0) * 0.3, s * 0.3, s, 1, 1), HIDE, COAT, TRIM); put('box', trs(s * 0.2, 0.98, 0.385, 0, -0.15, 0, 0.07, 0.75, 0.05), [0.13, 0.14, 0.12], -7);
      if (near) for (let i = 0; i < 9; i++) put('cylFar', trs(s * (0.09 + (i % 3) * 0.045), 1.4 - Math.floor(i / 3) * 0.006, 0.4 - (i % 3) * 0.02, 0, -0.2, s * (0.15 + (i % 3) * 0.15), 0.005, 0.15, 0.005), [0.92, 0.88, 0.76]);
    }
    nose(1.59, 0.42, 0.062, [0.2, 0.12, 0.1]); if (near) for (let i = 0; i < 3; i++) put('cyl', trs(0, 1.32 - i * 0.12, 0.4 + i * 0.012, 0, flat, 0, 0.028, 0.03, 0.028), GOLD, -4);
    put('cyl', trs(0, 1.86, 0, 0, -0.08, 0, 0.3, 0.13, 0.3), TRIM, near ? -7 : 0); put('cyl', trs(0, 1.93, -0.01, 0, -0.08, 0, 0.34, 0.05, 0.34), TRIM, near ? -7 : 0); if (near) { put('torus', trs(0, 1.93, -0.01, 0, -0.08, 0, 0.335, 0.3, 0.335), TRIM, -7); put('torus', trs(0, 1.81, 0, 0, -0.08, 0, 0.3, 0.2, 0.3), COAT, -7); put('sphere', trs(0, 1.88, 0.29, 0, 0, 0, 0.05, 0.06, 0.025), GOLD, -4); } put('sphere', trs(0, 1.795, 0.28, 0, 0.25, 0, 0.2, 0.018, 0.16), COAT, -2.1);
    // The vest: a row of sticks, tape, a timer and a light that quickens
    put('box', trs(0, 0.92, 0.41, 0, -0.1, 0, 0.72, 0.3, 0.07), [0.17, 0.19, 0.14], -7); sticks(put, near, [-2, -1, 0, 1, 2].map(i => [i * 0.13, 0.92, 0.49 - Math.abs(i) * 0.02]), 0.055, 0.36, -0.1);
    put('box', trs(0, 0.92, 0.54, 0, -0.1, 0, 0.66, 0.05, 0.03), [0.75, 0.75, 0.7]); put('box', trs(0, 1.08, 0.54, 0, -0.1, 0, 0.2, 0.11, 0.05), DARK); if (near) { put('box', trs(-0.03, 1.08, 0.567, 0, -0.1, 0, 0.11, 0.055, 0.008), [1, 0.2, 0.1], 0.6); for (let i = -1; i < 2; i++) put('capsule', trs(i * 0.16, 1.13, 0.5, 0, 0.3, flat + i * 0.3, 0.008, 0.2, 0.008), [[0.1, 0.4, 0.9], [0.9, 0.75, 0.1], [0.1, 0.7, 0.3]][i + 1]); }
    put('sphere', trs(0.065, 1.08, 0.57, 0, 0, 0, 0.026), [1, 0.1, 0.08], Math.sin(clock * (q.fuse > 0 ? 45 : 7)) > 0 ? 1 : 0.1);
    put('box', trs(0.5, 0.72, -0.12, 0.2, 0, 0.1, 0.24, 0.42, 0.5), [0.6, 0.42, 0.25], near ? -7 : 0); if (near) { put('box', trs(0.62, 0.8, -0.1, 0.2, 0, 0.1, 0.03, 0.24, 0.52), [0.5, 0.34, 0.2], -7); put('cyl', trs(0.64, 0.74, -0.1, 0.2, 0, flat + 0.1, 0.03, 0.03, 0.03), GOLD, -4); for (let i = 0; i < 4; i++) put('box', trs(0.47 + i * 0.03, 0.95 + (i % 2) * 0.03, -0.12, 0.2, 0, 0.1 + i * 0.08, 0.012, 0.16, 0.3), [0.95, 0.94, 0.9]); } else put('box', trs(0.51, 0.94, -0.12, 0.2, 0, 0.1, 0.18, 0.12, 0.34), [0.95, 0.94, 0.9]);
  } else if (T.skin === 'mozzie') {
    const buzz = Math.sin(clock * 70 + (q.phase || 0)) * 0.7;
    put('sphere', trs(0, 0.05, 0.05, 0, 0, 0, 0.13, 0.13, 0.17), A); put('sphere', trs(0, -0.03, -0.28, 0, -0.35, 0, 0.1, 0.1, 0.28), B, 0.1); put('sphere', trs(0, 0.08, 0.27, 0, 0, 0, 0.1), A); put('cone', trs(0, 0, 0.55, 0, flat + 0.25, 0, 0.02, 0.5, 0.02), DARK);
    for (const s of [-1, 1]) {
      put('sphere', trs(s * 0.07, 0.11, 0.31, 0, 0, 0, 0.065), [0.85, 0.1, 0.1], 0.5); put('box', mul(trs(s * 0.08, 0.15, 0, s * 0.4, 0, s * buzz), trs(s * 0.34, 0, 0, 0, 0, 0, 0.68, 0.012, 0.18)), [0.8, 0.88, 0.95], 0.2);
      for (let i = 0; i < 3; i++) { put('cyl', trs(s * 0.18, -0.05, 0.12 - i * 0.12, 0, 0, s * 1, 0.012, 0.3, 0.012), DARK); put('cyl', trs(s * 0.31, -0.3, 0.12 - i * 0.14, 0, 0, s * -0.1, 0.01, 0.38, 0.01), DARK); }
    }
  } else if (T.skin === 'drone') {
    const blink = Math.sin(clock * 8 + (q.phase || 0)) > 0, GREY = [0.35, 0.37, 0.42];
    put('box', trs(0, 0, 0, 0, 0, 0, 0.44, 0.13, 0.58), A); put('sphere', trs(0, 0.06, -0.02, 0, 0, 0, 0.2, 0.11, 0.29), A); if (near) { put('box', trs(0, 0, 0, 0, 0, 0, 0.46, 0.03, 0.6), DARK); put('sphere', trs(0, 0.1, 0.12, 0, 0.2, 0, 0.13, 0.07, 0.14), DARK); for (let i = 0; i < 4; i++) put('box', trs(0, 0.165 - i * 0.004, -0.06 - i * 0.045, 0, 0, 0, 0.16, 0.012, 0.018), DARK); for (const s of [-1, 1]) put('box', trs(s * 0.225, 0.02, -0.05, 0, 0, 0, 0.012, 0.05, 0.3), C, 0.35); }
    const G = trs(0, -0.03, 0.34, Math.sin(clock * 1.3) * 0.3, 0.1); put('sphere', mul(G, trs(0, 0, 0, 0, 0, 0, 0.11)), DARK); put('cyl', mul(G, trs(0, 0, 0.09, 0, flat, 0, 0.07, 0.06, 0.07)), GREY, near ? -4 : 0); put('sphere', mul(G, trs(0, 0, 0.115, 0, 0, 0, 0.054, 0.054, 0.03)), [1, 0.15, 0.1], 1); put('sphere', trs(0, 0.2, -0.2, 0, 0, 0, 0.03), [0.2, 1, 0.4], blink ? 1 : 0.1);
    if (fresh > 0.05) for (const [w, h, l, c] of [[0.42, 0.32, 0.42, B], [0.08, 0.33, 0.43, [0.92, 0.86, 0.7]]]) put('box', trs(0, -0.13 - 0.16 * fresh, 0, (1 - fresh) * 3, 0, 0, w * fresh, h * fresh, l * fresh), c, near ? -7 : 0);        // the next parcel folds itself up
    for (const s of [-1, 1]) {
      put('cyl', trs(s * 0.24, -0.2, 0, 0, 0, s * 0.12, 0.018, 0.4, 0.018), DARK); put('capsule', trs(s * 0.265, -0.4, 0, 0, flat, 0, 0.02, 0.5, 0.02), DARK);
      for (const k of [-1, 1]) { put('cyl', between([s * 0.15, 0, k * 0.2], [s * 0.52, 0.08, k * 0.5], 0.028), DARK); put('cyl', trs(s * 0.52, 0.11, k * 0.5, 0, 0, 0, 0.055, 0.11, 0.055), GREY, near ? -4 : 0); if (near) { put('torus', trs(s * 0.52, 0.17, k * 0.5, 0, 0, 0, 0.32, 0.08, 0.32), DARK); put('cone', trs(s * 0.52, 0.22, k * 0.5, 0, 0, 0, 0.035, 0.06, 0.035), GREY, -4); put('sphere', trs(s * 0.52, 0.045, k * 0.5, 0, 0, 0, 0.022), k > 0 ? [0.2, 1, 0.3] : [1, 0.15, 0.1], 0.9); } for (const a of [0, flat]) put('box', trs(s * 0.52, 0.19, k * 0.5, clock * 38 * s * k + a, 0.1, 0, 0.6, 0.01, 0.045), GREY); }
    }
  } else {                                               // birds
    const K = kin(T), long = { 'owl.parrot': 0.74, 'owl.pigeon': 0.7, 'owl.vulture': 0.95 }[K] || 0.8, pig = K === 'owl.pigeon', vul = K === 'owl.vulture', par = K === 'owl.parrot';
    const beat = q.part ? 0.3 : q.dive > 0 ? 0.75 : pig ? Math.sin((q.beat || 0) * 1.3) * 0.75 : vul ? Math.sin((q.beat || 0) * 0.5) * 0.35 : Math.sin(q.beat || 0) * 0.6, INK = [0.07, 0.07, 0.09, FUR], late = Math.sin((q.beat || 0) * (pig ? 1.3 : vul ? 0.5 : 1) - 0.8) * (vul ? 0.3 : 0.5);
    const coat = par ? [A, [...(B[0] + B[1] + B[2] > 0.4 ? B : C), FUR], [...C, FUR], [0.08, 0.2, 0.75, FUR]] : pig ? [A, B, dim(A, 0.8), INK] : vul ? [A, B, dim(A, 1.4), INK] : [A, dim(A, 0.62), B, dim(A, 0.4)];
    if (pig) clay('body', trs(0, 0, 0), A, B, [0.16, 0.5, 0.38, FUR], [0.5, 0.25, 0.52, FUR]); else if (par) clay('body', trs(0, 0, 0), A, [0.95, 0.93, 0.88, 0]); else clay('body', trs(0, 0, 0), A, B, dim(A, 0.45));
    clay('tail', trs(0, 0.03, -0.28, 0, 0.12 + Math.max(0, q.grab || 0) * -0.4), ...coat);
    if (vul) {
      const SKIN = [0.86, 0.42, 0.36, -2.1]; clay('ruff', trs(0, 0.07, 0.34), [0.9, 0.87, 0.82, FUR]); clay('head', trs(0, 0.08, 0.36), SKIN); clay('beak', trs(0, 0.16, 0.7), [0.88, 0.78, 0.55, -2.1]); for (const s of [-1, 1]) eye(s * 0.066, 0.208, 0.688, 0.025, [0.95, 0.6, 0.1], { lid: SKIN, look: 0.8 });
    } else if (par) { clay('beak', trs(0, 0.1, 0.46), [0.93, 0.88, 0.75, -2.1], [0, 0, 0], [0.12, 0.1, 0.1, -2.1]); for (const s of [-1, 1]) eye(s * 0.112, 0.135, 0.479, 0.032, [1, 0.8, 0.15], { e: 0.2, lid: [0.8, 0.78, 0.72, 0], look: 0.9 }); }
    else if (pig) { put('cone', trs(0, 0.255, 0.57, 0, flat + 0.35, 0, 0.03, 0.13, 0.03), DARK, -2.1); for (const s of [-1, 1]) { put('sphere', trs(s * 0.016, 0.285, 0.545, 0, 0, 0, 0.02, 0.016, 0.026), [0.95, 0.95, 0.95]); eye(s * 0.092, 0.315, 0.499, 0.03, [1, 0.45, 0.08], { e: 0.4, look: 0.9 }); } }
    else { put('cone', trs(0, 0.07, 0.575, 0, flat + 0.9, 0, 0.032, 0.12, 0.036), [0.2, 0.16, 0.12], -2.1); for (const s of [-1, 1]) eye(s * 0.093, 0.135, 0.508, 0.062, [1, 0.74, 0.1], { e: 0.4, look: 0.15, lid: [...dim(A, 0.6), FUR] }); }
    for (const s of [-1, 1]) {
      const arm = trs(s * 0.13, 0.08, 0.06, 0, 0, s * beat, s, 1, 1), tip = mul(arm, trs(long, 0, 0.0, 0, 0, late * 0.8)); clay('bone', arm, A); clay('wing', arm, ...coat); if (kept(arm)) { tools.clay('bone2', tip, A); tools.clay('tip', tip, ...coat); }
      if (!(q.grab > 0.05)) clay('foot', trs(s * 0.08, -0.15, 0.02, 0, 0.9), pig ? [0.95, 0.4, 0.35, -2.1] : [0.85, 0.66, 0.3, -2.1]);
    }
  }
  if (T.body === 'owl' && whole && q.grab > 0.05 && T.skin !== 'drone' && T.skin !== 'mozzie') for (const s of [-1, 1]) {       // feet first
    const g = Math.min(1, q.grab), foot = [s * 0.12, -0.24 - g * 0.12, 0.1 + g * 0.36]; put('cyl', between([s * 0.09, -0.16, 0.05], foot, 0.03), [0.95, 0.7, 0.2]);
    for (const k of [-1, 0, 1]) put('cone', trs(foot[0] + k * 0.05, foot[1], foot[2] + 0.07, 0, flat + 0.5 - g * 0.3, k * 0.3, 0.024, 0.19 * g, 0.024), DARK);
  }
  if (whole && throws(T) && fresh > 0.05 && !['critter', 'meter', 'snowman', 'scorpion', 'snake'].includes(T.body)) put('sphere', trs(0, T.mid + 0.08, T.nose + (T.body === 'turtle' ? 0.35 : 0.08), 0, 0, 0, 0.17 * fresh), T.toss || W.B.ball, 0.15);       // carries it in its mouth
  if (T.boss && T.crown) crown(...T.crown, 0.15);
}
function drawGiant(M, q, L) {
  const T = TYPES[q.type], flat = Math.PI / 2, walk = q.phase || 0, st = q.st || 0, { p: lp, hit, dip, fresh } = motion(q), { put, clay, eye, rope, near, close } = dressed(M, q, L, T, m => m, 1), BLACK = [0.06, 0.06, 0.08], CHROME = [0.75, 0.77, 0.8];
  if (T.body === 'robot') {
    // Every panel has a place on the lorry and a place on the robot, and slides between the two
    const k0 = q.morph ?? 1, k = k0 * k0 * (3 - 2 * k0), MUD = T.coat, CREAM = [0.86, 0.8, 0.62], RUST = [0.62, 0.3, 0.12], SLIME = T.scarf, STEEL = [0.34, 0.36, 0.38], HAZARD = [0.95, 0.65, 0.08], SEAM = dim(MUD, 0.55);
    const mix = (a, b) => a.map((v, i) => lerp(v, b[i], k)), pose = (a, b) => { const v = mix(a, b); return trs(v[0], v[1], v[2], 0, v[3] || 0, v[4] || 0); };
    const box = (P, x, y, z, w, h, l, c, e) => put('box', mul(P, trs(x, y, z, 0, 0, 0, w, h, l)), c, e), pipe = (P, a, b, r, c = CHROME, e = -4) => put('cyl', mul(P, between(a, b, r)), c, near ? e : 0);
    const stride = k * Math.sin(walk), lift = s => q.state === 'stomp' && s > 0 ? Math.sin(Math.min(1, st / 1.05) * Math.PI) * 2.6 : k * Math.max(0, Math.cos(walk) * s) * 0.7;
    const hop = pose([0, 2.45, -1.4, 0], [0, 7.3, 0, -flat]);                                  // the hopper becomes the chest
    const bolts = (P, w, h, z, n) => { if (near) for (const s of [-1, 1]) for (let i = 0; i < n; i++) { put('hex', mul(P, trs(s * w, (i / (n - 1) - 0.5) * h, z, 0, flat, 0, 0.05, 0.05, 0.05)), STEEL, -4); put('hex', mul(P, trs((i / (n - 1) - 0.5) * w * 2, s * h / 2, z, 0, flat, 0, 0.05, 0.05, 0.05)), STEEL, -4); } };
    // An armour plate with its corners cut off, a seam round it and a raised middle
    const plate = (P, x, y, z, w, h, d, c, inner = dim(c, 0.82)) => { if (!near) { box(P, x, y, z, w, h, d, c); return; } box(P, x, y, z, w, h * 0.78, d, c); box(P, x, y, z, w * 0.8, h, d, c); box(P, x, y, z + d * 0.12, w * 0.74, h * 0.7, d, inner); box(P, x, y, z, w * 0.99, 0.05, d * 1.03, SEAM); };
    if (near) {                                          // rams, hoses, grilles, rust streaks and a number plate
      for (const s of [-1, 1]) {
        for (let i = 0; i < 6; i++) box(hop, s * 1.71, -0.35, -1.65 + i * 0.66, 0.09, 1.7, 0.1, STEEL, -4);
        for (const z of [-1, 1.1]) { pipe(hop, [s * 1.3, 1.62, z - 0.75], [s * 1.3, 1.62, z + 0.75], 0.12); pipe(hop, [s * 1.3, 1.62, z + 0.15], [s * 1.3, 1.62, z + 0.85], 0.18, RUST); put('sphere', mul(hop, trs(s * 1.3, 1.62, z - 0.78, 0, 0, 0, 0.19)), STEEL, -4); }
        for (let i = 0; i < 5; i++) box(hop, s * 1.735, -0.9 + (i * 0.37) % 0.6, -1.5 + i * 0.72, 0.02, 0.5 + (i % 3) * 0.2, 0.12, RUST);
        for (let i = 0; i < 9; i++) { const a = i / 8 * Math.PI, b = (i + 1) / 8 * Math.PI; if (i < 8) pipe(hop, [s * (0.9 + Math.sin(a) * 0.35), -1.6 - Math.sin(a) * 0.14, -1.5 + i * 0.3], [s * (0.9 + Math.sin(b) * 0.35), -1.6 - Math.sin(b) * 0.14, -1.2 + i * 0.3], 0.07, BLACK, -2.1); }
      }
      for (let i = 0; i < 7; i++) box(hop, 0, 1.55, -1.7 + i * 0.55, 2.2, 0.08, 0.16, STEEL, -4); bolts(hop, 1.62, 2.8, 2.1, 7);
      for (const x of [-1.62, 1.62]) for (const y of [-1.42, 1.42]) pipe(hop, [x, y, -2.05], [x, y, 2.05], 0.12, SEAM, 0);
      for (let i = 0; i < 8; i++) put('box', mul(hop, trs(-1.2 + i * 0.34, -1.55, 1.45, 0, 0, 0.6, 0.14, 0.05, 0.5)), i % 2 ? BLACK : HAZARD);
    }
    box(hop, 0, 0, 0, 3.4, 3, 4.2, MUD); for (const z of [-1.4, 0, 1.4]) box(hop, 0, 0, z, 3.55, 3.12, 0.18, RUST);
    box(hop, 0, -1.52, -0.3, 2.2, 0.1, 2.4, BLACK); for (let i = 0; i < 5; i++) put('sphere', mul(hop, trs(-0.8 + i * 0.4, -1.55, -0.9 + (i * 0.37) % 0.8, 0, 0, 0, ...[0.36, 0.2, 0.45].map(v => v * (0.25 + 0.75 * fresh)))), SLIME, 0.2 + dip * 0.6);        // brewing more
    if (near) for (let i = 0; i < 10; i++) put('sphere', mul(hop, trs(-0.95 + (i * 0.73) % 1.9, -1.62 - Math.max(0, Math.sin(clock * 2 + i * 1.7)) * 0.08, -1.25 + (i * 0.47) % 1.9, 0, 0, 0, 0.09 + (i % 3) * 0.04)), SLIME, 0.45);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) box(hop, s * 1.72, 0.9, -1.5 + i, 0.06, 0.3, 0.5, i % 2 ? BLACK : HAZARD);
    const cab = pose([0, 1.95, 2.6, 0], [0, 4.6, 0.1, 0]);                                    // the cab becomes the hips
    if (near) { for (let i = 0; i < 6; i++) box(cab, 0, -0.18 - i * 0.075, 0.965, 1.5, 0.035, 0.05, BLACK); box(cab, 0, -0.76, 1.08, 0.9, 0.2, 0.03, [0.95, 0.8, 0.15]); for (let i = 0; i < 6; i++) box(cab, -0.3 + i * 0.12, -0.76, 1.1, 0.05, 0.12, 0.02, BLACK); for (const s of [-1, 1]) { put('capsule', mul(cab, trs(s * 0.55, 0.32, 1, 0, 0, s * 0.9, 0.022, 0.9, 0.022)), BLACK); pipe(cab, [s * 1.45, 0.75, 0.8], [s * 1.62, 0.5, 0.85], 0.035, BLACK); box(cab, s * 1.64, 0.4, 0.82, 0.26, 0.55, 0.12, BLACK, -2.1); box(cab, s * 1.46, -0.05, 0, 0.03, 1.6, 1.1, dim(CREAM, 0.85)); box(cab, s * 1.475, 0.45, 0, 0.02, 0.6, 0.85, [0.1, 0.14, 0.18], -2.1); box(cab, s * 1.48, -0.1, -0.35, 0.05, 0.06, 0.25, CHROME, -4); put('cyl', mul(cab, trs(s * 0.8, 1.08, 0.4, 0, 0, 0, 0.19, 0.08, 0.19)), BLACK); put('sphere', mul(cab, trs(s * 0.8, 1.14, 0.4, 0, 0, 0, 0.16, 0.2, 0.16)), [1, 0.5, 0.05], Math.sin(clock * 9 + s) > 0 ? 1 : 0.2); pipe(cab, [s * 1.35, 0.05, -1], [s * 1.35, 1.6, -1], 0.12); pipe(cab, [s * 1.35, 1.6, -1], [s * 1.35, 1.85, -1.18], 0.12); for (let i = 0; i < 5; i++) put('torus', mul(cab, trs(s * 1.35, 0.3 + i * 0.22, -1, 0, 0, 0, 0.14, 0.16, 0.14)), STEEL, -4); } }
    box(cab, 0, 0, 0, 2.9, 2.1, 1.9, CREAM); box(cab, 0, 0.4, 0.93, 2.5, 0.8, 0.1, [0.12, 0.16, 0.2], near ? -2.1 : 0); box(cab, 0, -0.75, 0.97, 3, 0.35, 0.2, STEEL, near ? -4 : 0);
    for (const s of [-1, 1]) { put('sphere', mul(cab, trs(s * 1.05, -0.35, 0.96, 0, 0, 0, 0.24, 0.24, 0.12)), [1, 0.9, 0.6], 0.9); if (near) put('torus', mul(cab, trs(s * 1.05, -0.35, 0.98, 0, flat, 0, 0.26, 0.3, 0.26)), CHROME, -4); }
    const wheel = (P, x, y, z) => {
      const at = (mesh, a, c, e) => put(mesh, mul(P, a), c, e); at('cyl', trs(x, y, z, 0, 0, flat, near ? 0.68 : 0.72, 0.5, near ? 0.68 : 0.72), BLACK); at('cyl', trs(x, y, z, 0, 0, flat, 0.34, 0.54, 0.34), CREAM); if (!near) return;
      for (const i of [-1, 1]) { at('torus', trs(x + i * 0.17, y, z, 0, 0, flat, 0.64, 0.62, 0.64), BLACK); at('torus', trs(x + i * 0.26, y, z, 0, 0, flat, 0.36, 0.3, 0.36), CHROME, -4); at('sphere', trs(x + i * 0.27, y, z, 0, 0, 0, 0.07, 0.13, 0.13), CHROME, -4); }
      for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; for (const n of [-1, 1]) at('box', mul(trs(x + n * 0.12, y + Math.cos(a + n * 0.1) * 0.71, z + Math.sin(a + n * 0.1) * 0.71, 0, a, 0), trs(0, 0, 0, n * 0.4, 0, 0, 0.26, 0.09, 0.12)), BLACK); if (i < 8) for (const n of [-1, 1]) at('hex', trs(x + n * 0.275, y + Math.cos(i * 0.785) * 0.22, z + Math.sin(i * 0.785) * 0.22, 0, 0, flat, 0.04, 0.05, 0.04), STEEL, -4); }
    };
    for (const s of [-1, 1]) {
      const up = lift(s), step = stride * s * 1.1;
      const thigh = pose([s * 0.95, 1.1, -2.6, flat], [s * 1.05, 3.2 + up * 0.8, step * 0.4 + up * 0.35, -stride * s * 0.3 - up * 0.2]); box(thigh, 0, 0, 0, 1.05, 2.3, 1.15, STEEL, near ? -4 : 0); box(thigh, 0, -0.9, 0.1, 1.2, 0.5, 1.3, RUST); plate(thigh, 0, 0.25, 0.55, 0.85, 1.2, 0.16, MUD);
      const shin = pose([s * 0.95, 1.1, -0.4, flat], [s * 1.1, 1.3 + up, step + up * 0.5, 0]); bolts(shin, 0.6, 1.8, 0.76, 5);
      if (near) { pipe(thigh, [s * 0.62, -1.1, -0.2], [s * 0.62, 0.55, -0.2], 0.1); pipe(thigh, [s * 0.62, -0.2, -0.2], [s * 0.62, 0.7, -0.2], 0.15, RUST); for (let i = 0; i < 4; i++) put('torus', mul(thigh, trs(0, 0.9 - i * 0.12, 0, 0, 0, 0, 0.62, 0.7, 0.66)), BLACK); put('cyl', mul(shin, trs(0, 1.1, 0.1, 0, 0, flat, 0.42, 1.3, 0.42)), STEEL, -4); for (const n of [-1, 1]) put('hex', mul(shin, trs(n * 0.68, 1.1, 0.1, 0, 0, flat, 0.24, 0.1, 0.24)), CHROME, -4); box(shin, 0, 0.35, 0.78, 0.8, 0.9, 0.06, RUST); for (let i = 0; i < 4; i++) box(shin, 0, 0.05 + i * 0.2, 0.82, 0.6, 0.06, 0.04, BLACK); for (let i = -1; i < 2; i++) box(shin, i * 0.5, -1.12, 1.52, 0.42, 0.36, 0.14, STEEL, -4); }
      box(shin, 0, 0.1, 0, 1.45, 2.1, 1.5, MUD); box(shin, 0, -1.05, 0.35, 1.6, 0.5, 2.3, CREAM); wheel(shin, s * 0.75, 0.1, -0.55);
      const reach = q.state === 'spew' ? -1.1 : dip * -1.5, swing = -stride * s * 0.35 + reach;
      const arm = pose([s * 1.8, 2.7, -2.1, flat], [s * 2.35, 7.7, swing * -0.5, swing]); box(arm, 0, 0, 0, 0.95, 2.4, 1.05, STEEL, near ? -4 : 0); plate(arm, s * 0.36, 0.2, 0, 0.4, 1.6, 0.9, MUD);
      const shoulder = pose([s * 1.6, 0.75, -2.9, 0], [s * 2.3, 9, 0, 0]); box(shoulder, 0, 0, 0, 0.6, 0.6, 0.6, RUST); wheel(shoulder, s * 0.35, 0, 0);
      const fore = pose([s * 1.8, 2.7, 0.4, flat], [s * 2.5, 5.5 - reach * 0.9, 0.7 - reach * 1.1, swing - 0.45]); bolts(fore, 0.48, 2.1, 0.61, 5); if (near) { for (const x of [-0.3, 0.3]) pipe(arm, [x, -0.9, 0.56], [x, 1.1, 0.56], 0.08); put('cyl', mul(fore, trs(0, 1.2, 0, 0, 0, flat, 0.4, 1.1, 0.4)), STEEL, -4); for (let i = 0; i < 3; i++) box(fore, 0, 0.15 + i * 0.28, 0.63, 0.7, 0.12, 0.06, BLACK); } box(fore, 0, 0, 0, 1.15, 2.4, 1.2, MUD); box(fore, 0, -0.6, 0, 1.25, 0.25, 1.3, HAZARD); if (near) for (let i = 0; i < 4; i++) put('box', mul(fore, trs(-0.45 + i * 0.3, -0.6, 0.645, 0, 0, 0.5, 0.12, 0.27, 0.03)), BLACK);
      if (k > 0.5) for (let i = 0; i < 7; i++) { const F = mul(fore, trs(-0.5 + i * 0.165, -1.2, 0.1 + (i % 2) * 0.25, 0, -0.15 - Math.sin(clock * 3 + i) * 0.12)); if (near) { box(F, 0, -0.2, 0, 0.13, 0.4, 0.17, CREAM); put('cyl', mul(F, trs(0, -0.42, 0, 0, 0, flat, 0.08, 0.14, 0.08)), STEEL, -4); const E = mul(F, trs(0, -0.42, 0, 0, 0.45)); box(E, 0, -0.2, 0, 0.12, 0.36, 0.15, CREAM); box(E, 0, -0.4, 0, 0.09, 0.1, 0.11, STEEL, -4); } else box(F, 0, -0.35, 0, 0.12, 0.75, 0.16, CREAM); }     // seven fingers. it's fine
      wheel(pose([s * 1.6, 0.75, 2.6, 0], [s * 1.65, 4.3, -0.5, 0]), 0, 0, 0);
    }
    const head = pose([0, 2.7, -0.4, 0], [0, 10.1, 0.15, 0]), out = clamp(k * 2 - 1, 0, 1);      // an old telly
    if (out > 0) {
      put('cyl', trs(0, 9.35, 0, 0, 0, 0, 0.4, 0.6, 0.4), STEEL, near ? -4 : 0); if (near) for (let i = 0; i < 4; i++) put('torus', trs(0, 9.12 + i * 0.13, 0, 0, 0, 0, 0.42, 0.3, 0.42), BLACK);
      box(head, 0, 0, 0, 2, 1.65, 1.4, CREAM); box(head, 0, 0, -0.85, 1.4, 1.1, 0.5, STEEL); box(head, -0.12, 0.05, 0.7, 1.5, 1.2, 0.08, [0.05, 0.13, 0.06], 0.5);
      if (near) { for (const n of [-1, 1]) { put('capsule', mul(head, trs(-0.12 + n * 0.76, 0.05, 0.72, 0, 0, 0, 0.07, 1.3, 0.07)), dim(CREAM, 0.6)); put('capsule', mul(head, trs(-0.12, 0.05 + n * 0.61, 0.72, 0, 0, flat, 0.07, 1.6, 0.07)), dim(CREAM, 0.6)); for (let i = 0; i < 5; i++) box(head, n * 1.01, 0.3 - i * 0.13, -0.1, 0.03, 0.05, 0.8, BLACK); } for (let i = 0; i < 9; i++) box(head, -0.12, -0.48 + i * 0.133, 0.745, 1.42, 0.012, 0.006, [0.02, 0.06, 0.03]); for (let i = 0; i < 4; i++) box(head, 0.82, -0.2 - i * 0.09, 0.71, 0.16, 0.03, 0.02, BLACK); box(head, 0, -0.76, 0.71, 0.5, 0.06, 0.02, GOLD, -4); }
      const cross = q.awake ? 0.45 : 0, blink = Math.sin(clock * 1.7) > 0.97 ? 0.1 : 1;
      for (const s of [-1, 1]) { put('box', mul(head, trs(-0.12 + s * 0.36, 0.22, 0.76, 0, 0, -s * cross, 0.34, 0.2 * blink, 0.04)), SLIME, 1); put('cyl', mul(head, trs(s * 0.4, 1.15, 0, 0, 0, -s * 0.5, 0.03, 0.9, 0.03)), CHROME, near ? -4 : 0); put('sphere', mul(head, trs(s * 0.62, 1.55, 0, 0, 0, 0, 0.09)), RUST); }
      for (let i = 0; i < 5; i++) box(head, -0.52 + i * 0.2, -0.27 + (q.state === 'spew' ? Math.sin(clock * 30 + i) * 0.08 : i % 2 * 0.07), 0.76, 0.17, 0.1, 0.04, SLIME, 1);
      for (const y of [0.35, 0.05]) { put('cyl', mul(head, trs(0.82, y, 0.72, 0, flat, 0, 0.09, 0.08, 0.09)), BLACK); if (near) box(head, 0.82, y + 0.03, 0.765, 0.02, 0.08, 0.02, CREAM); }
    }
  } else if (T.body === 'mammoth') {
    const HAIR = T.coat, DEEP = [...dim(HAIR, 0.65), FUR], IVORY = [0.95, 0.91, 0.78], pawing = q.state === 'paw' ? Math.sin(clock * 9) * 0.5 : 0;
    for (const [x, z, o] of [[-1, 1.1, 0], [1, 1.1, Math.PI], [-1, -1.3, Math.PI], [1, -1.3, 0]]) { const a = Math.sin(walk + o) * 0.35 + (x > 0 && z > 0 ? pawing : 0), P = trs(x * 0.78, 1.9, z, 0, a, 0); clay('leg', P, DEEP, DEEP, [0.5, 0.42, 0.34, -2.1]); if (near) for (let i = -1; i < 2; i++) put('sphere', mul(P, trs(i * 0.24, -1.78, 0.5 - Math.abs(i) * 0.09, i * 0.4, 0, 0, 0.13, 0.11, 0.08)), [0.75, 0.68, 0.55], -2.1); }
    clay('body', trs(0, 2.7, 0), HAIR, DEEP); const wag = Math.sin(clock * 1.9) * 0.2; rope(Array.from({ length: 7 }, (_, i) => [wag * i * 0.12, 3 - i * 0.2, -2.35 - Math.sin(i * 0.5) * 0.3]), t => 0.12 - t * 0.06, DEEP, near ? FUR : 0); put('sphere', trs(wag * 0.8, 1.6, -2.4, 0, 0, 0, 0.12, 0.32, 0.12), DEEP, near ? FUR : 0);
    const nod = Math.sin(walk) * 0.06, H = trs(0, 3.4 + nod, 2, 0, (q.state === 'charge' ? 0.3 : 0) - hit * 0.85, 0), at = p => { const v = mul(H, trs(...p)); return [v[12], v[13], v[14]]; };
    clay('head', H, HAIR, DEEP);
    // The trunk, ringed all the way down
    const n = near ? 20 : 10, trunk = []; let x = 0, y = -0.42, z = 0.86; for (let i = 0; i < n; i++) { const j = i / (n - 1) * 9, a = 0.12 + j * 0.17 + Math.sin(clock * 2 + j * 0.5) * 0.12, d = 0.32 * 9 / (n - 1); trunk.push(at([x, y, z])); y -= Math.cos(a) * d; z += Math.sin(a) * d * (j < 3 ? 0.5 : 1); x += Math.sin(clock * 1.4 + j * 0.4) * 0.05 * 9 / n; }
    const SKIN = dim(HAIR, 0.85), RING = dim(HAIR, 0.62); rope(trunk, t => 0.36 - t * 0.19, SKIN, near ? -2.1 : 0, i => i % 2 ? SKIN : RING); for (const s of [-1, 1]) put('sphere', trs(trunk[n - 1][0] + s * 0.07, trunk[n - 1][1], trunk[n - 1][2] + 0.1, 0, 0, 0, 0.05), BLACK);
    for (const s of [-1, 1]) {
      const tusk = [], m = near ? 32 : 9; let ty = -0.6, tz = 0.5, tx = s * 0.44; for (let i = 0; i < m; i++) { const j = i / (m - 1) * 8.4, a = -0.75 + j * 0.27, d = 0.36 * 8.4 / (m - 1); tusk.push(at([tx, ty, tz])); ty += Math.sin(a) * d; tz += Math.cos(a) * d; tx += s * (j < 4 ? 0.1 : -0.09) * 8.4 / (m - 1); }
      rope(tusk, t => 0.175 * (1 - t * t * 0.85), IVORY, near ? -2.1 : 0, i => near && i < 5 ? [0.8, 0.72, 0.55] : IVORY);
      clay('ear', mul(H, trs(s * 0.72, 0.3, -0.15, s * (0.25 + Math.sin(clock * 2) * 0.12), 0, s * 0.1, s, 1, 1)), DEEP); eye(s * 0.5, 0.22, 0.56, 0.085, q.awake ? [1, 0.3, 0.1] : [0.25, 0.12, 0.05], { e: q.awake ? 0.7 : 0, frame: H, lid: DEEP, look: 0.75 });
    }
  } else if (T.body === 'ram') {
    const COAT = [...T.coat, -7], SEAM = dim(T.coat, 0.72), FLEECE = [0.96, 0.92, 0.82, 0], WOOL = [0.66, 0.66, 0.68, 0], FACE = [0.24, 0.2, 0.2, FUR], BLING = [1, 0.74, 0.16], HORN = [0.62, 0.52, 0.38], shine = near ? -4 : 0.3;
    const step = Math.sin(walk), sway = step * 0.05, point = q.state === 'point' ? Math.min(1, st / 0.25) : q.state === 'fling' ? 0.6 + Math.sin(clock * 28) * 0.4 : 0, slam = q.state === 'slam' ? Math.min(1, st / 0.8) : 0, lift = slam < 0.75 ? slam * 1.5 : (1 - slam) * 4.5;
    const fluff = (P, x, y, z, w, c, h = w) => clay('wool', mul(P, trs(x, y, z, x * 9 + y * 5, z * 7, 0, w, h, w)), c);
    for (const s of [-1, 1]) { const P = trs(s * 0.4, 1.15, 0, 0, -step * s * 0.45, 0); clay('leg', P, [0.13, 0.16, 0.27, -7]); clay('shoe', mul(P, trs(0, -1.02, 0.03)), [0.07, 0.07, 0.08, -2.1], [0.92, 0.9, 0.85, 0]); if (near) for (let i = 0; i < 3; i++) put('capsule', mul(P, trs(0, -0.93 - i * 0.02, 0.12 + i * 0.07, 0, 0, flat, 0.016, 0.16, 0.016)), [0.92, 0.9, 0.85]); }
    // The coat: long, burnt orange, cream fleece at every edge
    const B = trs(0, 0, 0, 0, 0, sway), on = (mesh, m, c, e) => put(mesh, mul(B, m), c, e); clay('body', mul(B, trs(0, 2.2, 0)), COAT);
    for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; fluff(B, Math.cos(a) * 0.86, 0.84, Math.sin(a) * 0.88, 0.2, FLEECE, 0.16); }
    for (let i = 0; i < 9; i++) { const k = i / 8, y = 0.95 + k * 1.85; fluff(B, 0, y, y < 1.6 ? 0.9 : 0.86 - Math.max(0, y - 2.4) * 0.35, 0.15, FLEECE, 0.17); }
    for (const s of [-1, 1]) { put('box', mul(B, trs(s * 0.52, 1.6, 0.76, s * 0.5, 0, 0, 0.36, 0.06, 0.06)), SEAM, near ? -7 : 0); if (near) for (const x of [-1, 1]) put('capsule', mul(B, trs(s * 0.52 + x * 0.15, 1.44, 0.76 - s * x * 0.07, 0, 0, 0, 0.012, 0.32, 0.012)), SEAM); for (let i = 0; i < 3; i++) { on('cyl', trs(s * 0.25, 1.3 + i * 0.42, 0.9 - i * 0.02, 0, flat, 0, 0.055, 0.05, 0.055), [0.3, 0.17, 0.08], near ? -2.1 : 0); if (near) on('capsule', trs(s * 0.17, 1.3 + i * 0.42, 0.93 - i * 0.02, 0, 0, flat, 0.016, 0.2, 0.016), [0.3, 0.17, 0.08]); } }
    for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; fluff(B, Math.cos(a) * 0.6, 3.22 + Math.sin(a) * -0.08, 0.08 + Math.sin(a) * 0.5, 0.26, FLEECE, 0.23); }
    const links = near ? 27 : 13; for (let i = 0; i < links; i++) { const k = i / (links - 1) * 2 - 1, P = trs(k * 0.7, 2.22 + k * k * 0.92, 1.02 - k * k * 0.3, k * 0.4, 0, k * 1.2); on(near ? 'torus' : 'sphere', near ? mul(P, trs(0, 0, 0, 0, i % 2 ? flat : 0.5, 0, 0.09, 0.22, 0.065)) : mul(P, trs(0, 0, 0, 0, 0, 0, 0.11, 0.08, 0.08)), BLING, shine); }
    on('cyl', trs(0, 2.0, 1.05, 0, flat, 0, 0.23, 0.06, 0.23), BLING, shine); if (near) { on('torus', trs(0, 2.0, 1.085, 0, flat, 0, 0.21, 0.24, 0.21), BLING, -4); for (let i = 0; i < 12; i++) on('sphere', trs(Math.cos(i * TAU / 12) * 0.155, 2 + Math.sin(i * TAU / 12) * 0.155, 1.085, 0, 0, 0, 0.022), [0.95, 0.97, 1], 0.5); } on('box', trs(0, 2.0, 1.09, 0, 0, 0.78, 0.13, 0.13, 0.05), [0.9, 0.12, 0.2], 0.3);
    // Head, grey fleece on top, horns curling round
    const H = mul(B, trs(0, 3.72, 0.35, Math.sin(clock * 0.9) * 0.1, (q.state === 'charge' ? 0.45 : 0) - hit * 0.7, 0)), at = (mesh, m, c, e) => put(mesh, mul(H, m), c, e), talk = q.state === 'point' || q.state === 'paw' ? Math.abs(Math.sin(clock * 16)) * 0.16 : 0.02;
    clay('head', H, FACE, [0.36, 0.3, 0.3, FUR]); at('sphere', trs(0, -0.38 - talk, 0.52, 0, 0.3, 0, 0.16, 0.075, 0.27), FACE); at('box', trs(0, -0.31 - talk * 0.5, 0.72, 0, 0.3, 0, 0.2, 0.05 + talk * 0.5, 0.06), [0.95, 0.93, 0.85]); if (near) for (let i = -1; i < 2; i++) at('box', trs(i * 0.05, -0.31 - talk * 0.5, 0.75, 0, 0.3, 0, 0.004, 0.05 + talk * 0.5, 0.01), BLACK); at('box', trs(0.075, -0.31 - talk * 0.5, 0.752, 0, 0.3, 0, 0.045, 0.05 + talk * 0.4, 0.02), BLING, 0.4);
    for (let i = 0; i < 11; i++) fluff(H, ((i % 3) - 1) * 0.22, 0.4 + (i % 2) * 0.08, -0.3 + Math.floor(i / 3) * 0.2, 0.19, WOOL); for (let i = 0; i < 7; i++) fluff(H, (i - 3) * 0.075, -0.5 - talk - (3 - Math.abs(i - 3)) * 0.06, 0.52, 0.09, WOOL, 0.13);
    for (const s of [-1, 1]) {
      eye(s * 0.21, 0.13, 0.41, 0.1, [1, 0.8, 0.3], { e: 0.35, slit: -1, frame: H, lid: FACE, look: 0.5, tilt: 0.35 }); for (let i = 0; i < 3; i++) fluff(H, s * (0.12 + i * 0.08), 0.24 + i * 0.03, 0.41 - i * 0.05, 0.06, WOOL); clay('ear', mul(H, trs(s * 0.34, 0.02, -0.02, s * 0.35, 0, s * (-0.2 + Math.sin(clock * 2.3 + s) * 0.1), s, 1, 1)), FACE);
      const m = near ? 30 : 13; rope(Array.from({ length: m }, (_, j) => { const i = j / (m - 1) * 13.4, a = 1.9 - i * 0.42, R1 = 0.5 - i * 0.024, p = mul(H, trs(s * (0.34 + i * 0.038), 0.08 + Math.sin(a) * R1, -0.18 - Math.cos(a) * R1)); return [p[12], p[13], p[14]]; }), t => 0.185 * (1 - t * 0.86), HORN, near ? -18 : 0, i => i % 3 ? HORN : dim(HORN, 0.72));
      const right = s < 0, up = right ? point * 1.5 : lift, delve = right && lp < 1 ? there(lp, 0.05, 0.25, 0.65, 0.95) : 0, A = mul(B, trs(s * 0.98, 2.95, 0.05, delve * -0.9 * s, -0.25 - delve * (0.5 + Math.sin(clock * 22) * 0.07) - up - step * s * 0.3 * (1 - Math.min(1, up)), s * 0.22)), arm = (mesh, m, c, e) => put(mesh, mul(A, m), c, e);
      clay('arm', A, COAT); for (let i = 0; i < 10; i++) fluff(A, Math.cos(i / 10 * TAU) * 0.25, -1.37, Math.sin(i / 10 * TAU) * 0.25, 0.135, FLEECE); clay('hand', mul(A, trs(0, -1.62, 0, 0, 0, 0, -s, 1, 1)), FACE);
      for (let i = 0; i < 4; i++) { const out = right && i === 1 && point > 0.2 ? 0.2 : 0; if (near) { arm('capsule', trs(-0.15 + i * 0.1, -1.84 - out / 2, 0.05, 0, out ? 0 : -0.25, 0, 0.05, 0.2 + out, 0.055), FACE, FUR); arm('torus', trs(-0.15 + i * 0.1, -1.8, 0.05, 0, 0, 0, 0.058, 0.13, 0.062), BLING, -4); if (i % 2) arm('sphere', trs(-0.15 + i * 0.1, -1.8, 0.12, 0, 0, 0, 0.03), i > 2 ? [0.2, 0.9, 0.5] : [0.3, 0.6, 1], 0.4); } else { arm('cyl', trs(-0.15 + i * 0.1, -1.86 - out / 2, 0.05, 0, 0, 0, 0.05, 0.2 + out, 0.055), FACE); arm('cyl', trs(-0.15 + i * 0.1, -1.8, 0.05, 0, 0, 0, 0.075, 0.075, 0.08), BLING, 0.35); } }
      if (!right) { const S0 = trs(0, -1.7, 0.35, 0, flat - 0.35 + up * 0.5, 0); arm('cyl', mul(S0, trs(0, 0, 0, 0, 0, 0, 0.05, 2.5, 0.05)), BLACK, near ? -2.1 : 0); arm('sphere', trs(0, -1.28, -0.8, 0, 0, 0, 0.15), BLING, shine); if (near) for (const y of [-1.2, -1.05, 1.0, 1.1]) arm('torus', mul(S0, trs(0, y, 0, 0, 0, 0, 0.058, 0.2, 0.058)), BLING, -4); }
    }
  } else if (T.body === 'yeti') {
    const HAIR = T.coat, SKIN = [0.3, 0.45, 0.62, -2.1], CLAWS = [0.16, 0.15, 0.18], scoop = q.state === 'heave' ? there(st, 0, 0.14, 0.2, 0.38) : 0, raise = q.state === 'heave' ? span(st, 0.18, 0.55) * 2.7 + scoop * 0.5 : q.state === 'leap' ? 2.3 : 0, swipe = q.state === 'swipe' ? Math.sin(Math.min(1, st / 0.45) * Math.PI) * 1.6 : 0, roar = q.awake ? 0.28 + Math.max(0, Math.sin(clock * 3)) * 0.14 : 0.05;
    for (const s of [-1, 1]) {
      const a = Math.sin(walk) * s * 0.5, P = trs(s * 0.48, 1.6, 0, 0, a, 0), foot = mul(P, trs(0, -1.4, 0.16, 0, -a * 0.6)); clay('leg', P, HAIR); clay('foot', foot, SKIN); if (near) for (const x of [-0.24, -0.08, 0.08, 0.24]) put('cone', mul(foot, trs(x, -0.05, 0.7 - Math.abs(x) * 0.4, 0, 1.8, 0, 0.04, 0.16, 0.04)), CLAWS, -2.1);
      const A = trs(s * 1.0, 3.38, 0.05, 0, -raise - swipe - Math.sin(walk) * s * -0.4, s * (0.25 + raise * -0.08)), E = mul(A, trs(0, -1.25, 0, 0, -0.32 - swipe * 0.15)), P2 = mul(E, trs(0, -1.25, 0.08, 0, -0.1, 0, s, 1, 1)); clay('arm', A, HAIR); clay('fore', E, HAIR); clay('hand', P2, SKIN);
      for (const i of near ? [-0.22, -0.077, 0.077, 0.22] : [-0.2, 0, 0.2]) put('cone', mul(P2, trs(i, -0.76, 0.33, 0, 2.6, 0, 0.045, 0.24, 0.045)), CLAWS, near ? -2.1 : 0);
    }
    clay('body', trs(0, 2.6, 0, 0, 0.05), HAIR, dim(HAIR, 0.84)); clay('head', trs(0, 3.9, 0.15), HAIR, SKIN); clay('jaw', trs(0, 3.82, 0.4, 0, roar), HAIR, SKIN); put('sphere', trs(0, 3.8 - roar * 0.15, 0.62, 0, 0.1, 0, 0.27, 0.06 + roar * 0.35, 0.2), [0.2, 0.05, 0.08], near ? -2.1 : 0); if (near) put('sphere', trs(0, 3.76 - roar * 0.25, 0.7, 0, 0.25, 0, 0.13, 0.03, 0.16), [0.8, 0.35, 0.42], -2.1);
    for (const s of [-1, 1]) {
      eye(s * 0.2, 4.15, 0.745, 0.09, [1, 0.82, 0.2], { e: 0.6, lid: SKIN, look: 0.2, tilt: 0.45 }); if (near) put('sphere', trs(s * 0.055, 4.03, 0.93, 0, 0, 0, 0.03, 0.025, 0.02), BLACK); clay('horn', trs(s * 0.4, 4.52, 0.12, 0, -0.1, s * -0.35, s, 1, 1), [0.36, 0.3, 0.3, near ? -18 : 0]);
      put('cone', trs(s * 0.15, 3.78 - roar * 0.2, 0.83, 0, 0.1, 0, 0.045, 0.24, 0.045), TEETH, near ? -2.1 : 0); for (let i = 0; i < (near ? 3 : 1); i++) put('cone', trs(s * (0.05 + i * 0.075), 3.86, 0.86 - i * 0.04, 0, Math.PI, 0, 0.028, i === 2 ? 0.2 : 0.09, 0.028), TEETH, near ? -2.1 : 0);
    }
    if (q.state === 'heave') put(near ? 'rock' : 'sphere', trs(0, lerp(0.5, 5.6, span(st, 0.18, 0.55)), 0.7 + Math.sin(span(st, 0.18, 0.55) * Math.PI) * 1.6, 0, 0, 0, 0.75 * span(st, 0, 0.2)), [0.75, 0.85, 0.95], 0.1);
  } else {
    const HIDE = T.coat, PALE = [0.82, 0.86, 0.9, 0], wag = Math.sin(clock * 7) * 0.25, IVORY = [0.97, 0.94, 0.84, -2.1];
    clay('body', trs(0, 0.95, 0, 0, wag * 0.06), HIDE, PALE, [...HIDE.map(v => Math.min(1, v * 1.7)), 0], [0.1, 0.12, 0.16, 0]); clay('tusk', trs(0.12, 1.13, 2.95, 0, -0.05), IVORY, [0.72, 0.62, 0.46, -2.1]); if (near) put('torus', trs(0.12, 1.13, 3.06, 0, flat, 0, 0.14, 0.25, 0.14), dim(HIDE, 0.7), -2.1);
    for (const s of [-1, 1]) { eye(s * 0.785, 1.2, 2.58, 0.1, [0.1, 0.08, 0.08], { lid: [...HIDE, -2.1], look: 1.15, tilt: 0.3 }); clay('fin', trs(s * 0.78, 0.55, 1.0, s * 0.35, 0, s * (wag * 0.8 - 0.1), s, 1, 1), HIDE); clay('fluke', trs(0, 0.98 + wag * 0.5, -2.75, 0, -wag * 0.9, 0, s, 1, 1), HIDE); if (near) for (let i = 0; i < 3; i++) put('capsule', trs(s * (0.95 + i * 0.012), 1.0 - i * 0.1, 0.9 + i * 0.35, 0, 1.2, 0, 0.012, 0.5, 0.012), PALE); }
    if (near) put('sphere', trs(0, 1.73, 1.9, 0, 0.2, 0, 0.11, 0.05, 0.08), BLACK);
  }
}
const drawFoe = (M, q, L) => TYPES[q.type].body === 'penguin' ? drawPenguin(M, q, L) : drawBeast(M, q, L);

// part: 'all', or 'top' / 'low' once a lightsaber has been through
function drawPenguin(M, q, L) {
  const T = TYPES[q.type], NAVY = T.coat, WHITE = T.belly, part = q.part || 'all', V = motion(q), { wind, hit, cock, flung, dip, fresh } = V, carry = throws(T) && part === 'all' && !(q.slide > 0), [M1, J, F] = q.slide > 0 ? [M, null] : stance(M, T, q, V), flat = Math.PI / 2;
  const { put, clay, eye, crown, near } = dressed(M1, q, L, T, (m, name) => J && (HEADY.test(name) || F.head(m)) ? mul(J, m) : m), wear = (mesh, m, c, e) => dressed(M1, q, L, T).put(mesh, m, c, e);
  // Flippers: a slap with both, or one to throw with
  const wing = s => { const f0 = q.flap === undefined ? 1.4 : q.flap, one = carry && s > 0; return trs(s * 0.3, 0.98, 0, 0, -(hit * 1.5 + wind * 0.2 + (one ? 0.75 + cock * 2 + flung * 0.4 - dip * 0.2 : 0)), s * (0.24 + (one ? 0 : f0) * (1 - hit * 0.6) + wind * 1.3 + Math.sin(q.phase || 0) * 0.08 * s)); };
  const step = Math.sin(q.phase || 0), low = part !== 'top', top = part !== 'low';
  if (low) { clay('low', trs(0, 0.6, 0), NAVY, WHITE); for (const s of [-1, 1]) { const P = trs(s * 0.15, 0.055 + Math.max(0, step * s) * 0.09, 0.1 + step * s * 0.1, s * 0.25, -Math.max(0, step * s) * 0.35); clay('foot', P, [...ORANGE, -2.1]); if (near) for (const a of [-0.42, 0, 0.42]) put('cone', mul(P, trs(Math.sin(a) * 0.235, -0.012, Math.cos(a) * 0.24, a, 1.75, 0, 0.014, 0.05, 0.014)), [0.2, 0.12, 0.08], -2.1); } }
  if (part !== 'all') put('cyl', trs(0, 0.64, 0.01, 0, 0, 0, 0.35, 0.03, 0.32), [1, 0.62, 0.2], 1);
  if (!top) return;
  clay('top', trs(0, 0.6, 0), NAVY, WHITE); clay('head', trs(0, 1.1, 0), NAVY, WHITE); clay('beak', trs(0, 1.2, 0.22), [...ORANGE, -2.1], [0.8, 0.36, 0.08, -2.1]);
  for (const s of [-1, 1]) { eye(s * 0.112, 1.278, 0.243, 0.052, [0.16, 0.09, 0.04], { ball: [1, 1, 0.98], lid: [...NAVY, FUR], look: 0.25, tilt: 0.5 }); const W0 = wing(s); clay('wing', mul(W0, trs(0, 0, 0, 0, 0, 0, s, 1, 1)), NAVY); }
  if (near) {
    for (let i = 0; i < 4; i++) put('torus', trs(0, 0.985 + i * 0.034, 0.01, i, 0.04, 0, 0.262 - i * 0.006, 0.34, 0.25 - i * 0.006), T.scarf); put('sphere', trs(0.14, 1.02, 0.25, 0, 0, 0, 0.055, 0.05, 0.045), T.scarf, -7);
    for (let i = 0; i < 5; i++) put('cylFar', trs(0.115 + i * 0.022, 0.715, 0.365 - i * 0.003, 0, -0.2, 0.15, 0.007, 0.07, 0.007), T.scarf); for (const k of [-1, 0, 1]) if (T.hat === 'none' || T.hat === 'band') put('cone', trs(k * 0.04, 1.51, -0.03, 0, -0.5, k * -0.5, 0.018, 0.12, 0.018), NAVY);
  } else put('cyl', trs(0, 1.03, 0.01, 0, 0, 0, 0.29, 0.11, 0.275), T.scarf);
  put('box', trs(0.155, 0.87, 0.325, 0, -0.18, 0.15, 0.105, 0.27, 0.03), T.scarf);
  if (carry && fresh > 0.05) wear('sphere', mul(wing(1), trs(-0.05, -0.6, 0.06, 0, 0, 0, 0.15 * fresh)), T.toss || W.B.ball, 0.15);
  const C = T.scarf, INK = [0.05, 0.05, 0.07];
  if (T.hat === 'crown') crown(1.5, 0, 0.18);
  else if (T.hat === 'beanie') {
    put('sphere', trs(0, 1.385, 0, 0, 0, 0, 0.272, 0.19, 0.27), C, near ? -7 : 0); put('sphere', trs(0, 1.6, 0, 0, 0, 0, 0.07), [0.95, 0.96, 1], near ? FUR : 0); if (near) { for (let i = 0; i < 3; i++) put('torus', trs(0, 1.352 + i * 0.03, 0.005, i, 0, 0, 0.262 - i * 0.004, 0.3, 0.262 - i * 0.004), C); for (let i = 0; i < 14; i++) { const y = 1 - (i + 0.5) / 7, w = Math.sqrt(1 - y * y), a = i * 2.4; put('coneFar', between([0, 1.6, 0], [Math.cos(a) * w * 0.105, 1.6 + y * 0.1, Math.sin(a) * w * 0.105], 0.035), [0.95, 0.96, 1], FUR); } }
  } else if (T.hat === 'party') {
    put('cone', trs(0, 1.66, 0, 0, 0, 0, 0.15, 0.4, 0.15), C); put('sphere', trs(0, 1.87, 0, 0, 0, 0, 0.05), GOLD, near ? -4 : 0); if (near) { put('torus', trs(0, 1.475, 0, 0, 0, 0, 0.142, 0.14, 0.142), GOLD, -4); for (let i = 0; i < 10; i++) { const h = 0.05 + i * 0.026, a = i * 2.4, w = 0.15 * (1 - h / 0.4) + 0.003; put('sphere', trs(Math.cos(a) * w, 1.46 + h, Math.sin(a) * w, 0, 0, 0, 0.017), [[1, 1, 1], GOLD, [0.2, 0.9, 1]][i % 3]); } }
  } else if (T.hat === 'top') {
    put('cyl', trs(0, 1.48, 0, 0, 0, 0, 0.3, 0.022, 0.3), INK, near ? -7 : 0); if (near) put('torus', trs(0, 1.485, 0, 0, 0, 0, 0.292, 0.22, 0.292), INK, -7); put('cyl', trs(0, 1.64, 0, 0, 0, 0, 0.19, 0.32, 0.19), INK, near ? -7 : 0); put('cyl', trs(0, 1.54, 0, 0, 0, 0, 0.196, 0.07, 0.196), C);
  } else if (T.hat === 'horns') {
    for (const s of [-1, 1]) if (near) { const p = i => [s * (0.2 + Math.sin(i * 0.33) * 0.15), 1.4 + i * 0.062, 0]; for (let i = 0; i < 5; i++) { put('sphere', trs(...p(i), 0, 0, 0, 0.062 - i * 0.0115), [0.9, 0.86, 0.74], -2.1); put('cyl', between(p(i), p(i + 1), 0.056 - i * 0.0115), i % 2 ? [0.9, 0.86, 0.74] : [0.78, 0.72, 0.58], -2.1); } } else put('cone', trs(s * 0.24, 1.5, 0, 0, 0, s * -0.5, 0.06, 0.28, 0.06), [0.9, 0.86, 0.74]);
  } else if (T.hat === 'band') { put('cyl', trs(0, 1.375, 0.015, 0, 0, 0, 0.262, 0.055, 0.256), C); if (near) { put('sphere', trs(0, 1.375, -0.25, 0, 0, 0, 0.035), C, -7); for (const k of [-1, 1]) put('box', trs(k * 0.04, 1.3, -0.29, k * 0.4, 0.4, k * 0.3, 0.05, 0.16, 0.012), C); } }
  if (T.boom && near) { const on = Math.sin(clock * (q.fuse > 0 ? 40 : 6)) > 0; put('cyl', trs(0, 0.66, 0.01, 0, 0, 0, 0.4, 0.05, 0.36), [0.2, 0.17, 0.14], -7); put('box', trs(0, 0.66, 0.43, 0, 0, 0, 0.13, 0.09, 0.05), [0.12, 0.13, 0.14]); put('box', trs(-0.015, 0.665, 0.457, 0, 0, 0, 0.07, 0.04, 0.006), [1, 0.2, 0.1], 0.6); put('sphere', trs(0.042, 0.675, 0.458, 0, 0, 0, 0.011), [1, 0.15, 0.1], on ? 1 : 0.1); for (const s of [-1, 0, 1]) put('torus', trs(s * 0.065, 0.86, 0.38, 0, flat, 0, 0.065, 0.13, 0.05), s ? [0.9, 0.75, 0.1] : [0.1, 0.4, 0.9]); }
  if (T.boom) sticks(put, near, [-1, 0, 1].map(s => [s * 0.13, 0.66, 0.375]), 0.055, 0.32);     // that's dynamite
}
