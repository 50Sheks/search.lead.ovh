/* Ground, dome, grass and sign, and which bits of scenery are in view */
'use strict';

const CHUNK = 40;
function groundPiece(cx, cz, lod) {
  const land = (x, z) => { const y = ground(x, z), k = rampAt(x, z); return k ? Math.min(y, deck(k, ...onRamp(k, x, z)) - 0.2) : y; };       // kept under the boards
  fineLand = !lod; const { n, buf } = R.lod[lod], e = 0.4, out = new Float32Array((n + 3) ** 2 * 6);
  const w = n + 3;
  for (let a = 0; a <= n; a++) for (let b = 0; b <= n; b++) {
    const o = ((a + 1) * w + b + 1) * 6, x = cx + a / n * CHUNK, z = cz + b / n * CHUNK;
    const nx = ground(x - e, z) - ground(x + e, z), nz = ground(x, z - e) - ground(x, z + e), l = hypot(nx, 2 * e, nz);
    out[o] = x; out[o + 1] = land(x, z); out[o + 2] = z; out[o + 3] = nx / l; out[o + 4] = 2 * e / l; out[o + 5] = nz / l;
  }
  for (let i = 0; i < w; i++) for (let j = 0; j < w; j += i && i < w - 1 ? w - 1 : 1) {        // the rim is the edge again, hanging down to hide seams
    const o = (i * w + j) * 6, from = (clamp(i, 1, n + 1) * w + clamp(j, 1, n + 1)) * 6; out.copyWithin(o, from, from + 6); out[o + 1] -= 2.5;
  }
  fineLand = true; const vao = gl.createVertexArray(), vbo = gl.createBuffer();
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, out, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buf);
  for (const k of [0, 1]) { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, 3, gl.FLOAT, false, 24, k * 12); }
  gl.bindVertexArray(null);
  return { vao, vbo };
}
// Twenty big triangles, each split into many and pushed out on to the curve
function raiseDome() {
  const { r, h } = W.dome, n = Math.round(1.1 * r / (12 + r * 0.045)), out = [], q = Math.atan(0.5), top = [0, 1, 0], ring = (y, o) => [0, 1, 2, 3, 4].map(i => { const a = (i + o) / 5 * TAU; return [Math.cos(a) * Math.cos(q), y * Math.sin(q), Math.sin(a) * Math.cos(q)]; }), U = ring(1, 0), D = ring(-1, 0.5);
  const at = (T, i, j) => { const k = n - i - j, p = [0, 1, 2].map(c => T[0][c] * k + T[1][c] * i + T[2][c] * j), l = hypot(...p); return [p[0] / l * r, p[1] < 0 ? -9 : p[1] / l * h, p[2] / l * r]; };
  const faces = [0, 1, 2, 3, 4].flatMap(i => { const e = (i + 1) % 5; return [[top, U[i], U[e]], [U[i], D[i], U[e]], [D[i], D[e], U[e]]]; });
  for (const T of faces) for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) {
    const a = at(T, i, j), b = at(T, i + 1, j), c = at(T, i, j + 1); if (Math.max(a[1], b[1], c[1]) > -9) out.push(...a, ...b, ...c);
    if (i + j < n - 1) { const d = at(T, i + 1, j + 1); if (Math.max(b[1], c[1], d[1]) > -9) out.push(...b, ...d, ...c); }
  }
  if (R.dome.vao) { gl.deleteVertexArray(R.dome.vao); gl.deleteBuffer(R.dome.buf); }
  R.dome.vao = gl.createVertexArray(); R.dome.buf = gl.createBuffer(); R.dome.count = out.length / 3; R.dome.tall = 1.1 * r / n * 0.87;
  gl.bindVertexArray(R.dome.vao); gl.bindBuffer(gl.ARRAY_BUFFER, R.dome.buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
}
function uploadWorld() {
  paintLands();
  raiseDome();
  for (const c of R.chunks) for (const p of [c.far, c.near]) if (p) { gl.deleteVertexArray(p.vao); gl.deleteBuffer(p.vbo); }
  R.chunks = [];
  const n = Math.ceil((W.arena + 70) / CHUNK);
  for (let i = -n; i < n; i++) for (let j = -n; j < n; j++) {
    const x = i * CHUNK, z = j * CHUNK, mx = x + CHUNK / 2, mz = z + CHUNK / 2;
    if (hypot(mx, mz) > W.arena + 95) continue;
    R.chunks.push({ x, z, mx, mz, far: groundPiece(x, z, 1), near: null });
  }
  gl.bindTexture(gl.TEXTURE_2D, R.roadTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, W.roads.size, W.roads.size, 0, gl.RGBA, gl.FLOAT, W.roads.paint); W.roads.paint = null;
  for (const [k, v] of [['MIN_FILTER', 'LINEAR'], ['MAG_FILTER', 'LINEAR'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE']]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl[v]);
  packScenery(); detail(W.start.x, W.start.z, 40); stock(W.start.x, W.start.z);
}
const finer = () => Math.max(1, Math.min(2, 1 / rough));    // how much further out the detailed things go
// Swap in fine ground around the player, nearest first, one square per frame so it never stalls
function detail(x, z, most = 1) {
  while (most--) {
    let best = null;
    for (const c of R.chunks) { c.d = hypot(c.mx - x, c.mz - z); if (!c.near && c.d < 85 * finer() && (!best || c.d < best.d)) best = c; }
    if (!best) return;
    best.near = groundPiece(best.x, best.z, 0);
  }
}
/* Grass underfoot, on top of the scenery: worked out in 8 m squares as you come near them, and kept. It has no effect on play */
const LAWN = { forest: [26, 0.5, 0.95], tropics: [20, 0.5, 1.05], desert: [3, 0.4, 0.8], city: [30, 0.3, 0.5] }, TILE = 8;
const LUSH = [1, 1, 2, 3.2], WIDE = [42, 42, 60, 74];     // for each setting: how many times more, and how far out
function mixedLawn(i, j) {                               // each blade to suit whatever it's growing in
  const g = rngOf(`${W.key}|lawn|${i},${j}`), out = [];
  for (let n = 0; n < 26 * LUSH[looks.grass]; n++) {
    const x = (i + g(0, 1)) * TILE, z = (j + g(0, 1)) * TILE, a = g(0, 6), w = g(0.8, 1.35), u = g(0, 1), t = g(0, 0.5), k = g(0.85, 1.3), land = landAt(x, z), L = W.mix.lands[land], [many, low, tall] = LAWN[land === 'coast' ? 'desert' : L.biome];
    if (n >= many * LUSH[looks.grass] || hypot(x, z) > W.arena - 2 || onRoad(x, z) || rampAt(x, z) || padAt(x, z) || bareAt(x, z) || land === 'coast' && Math.abs(seaward(x, z) - 206) > 20) continue; const y = terrain(x, z); if (Math.abs(terrain(x + 0.6, z) - y) + Math.abs(terrain(x, z + 0.6) - y) > 0.5) continue;
    const G = land === 'city' ? L.B.top : land === 'forest' ? L.leaf.map((v, q) => lerp(v, L.ground[q], 0.55)) : [0.74, 0.62, 0.36], A = land === 'city' ? L.B.top : L.alt, m = trs(x, y - 0.03, z, a, 0, 0, w, lerp(low, tall, u), w); m[3] = WIDE[looks.grass] - 2; out.push(...m, ...G.map((v, q) => lerp(v, A[q], t) * k), MAT.leaves);
  }
  return new Float32Array(out);
}
// The colour of the ground across the map with everything on it, three metres to a dot
function paintLands() {
  R.landTex ||= gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, R.landTex); const n = W.mix ? 256 : 1, px = new Uint8Array(n * n * 4).fill(255);
  if (W.mix) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) landColor(((i + 0.5) / n - 0.5) * 840, ((j + 0.5) / n - 0.5) * 840).forEach((v, k) => { px[(j * n + i) * 4 + k] = v * 255; });
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, px); for (const [k, v] of [['MIN_FILTER', 'LINEAR'], ['MAG_FILTER', 'LINEAR'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE']]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl[v]);
}
function lawnTile(i, j) {
  if (W.mix) return mixedLawn(i, j);
  const [many, low, tall] = LAWN[W.biome], g = rngOf(`${W.key}|lawn|${i},${j}`), out = [], G = W.city ? W.B.top : W.biome === 'desert' ? [0.74, 0.6, 0.34] : W.leaf.map((v, k) => lerp(v, W.ground[k], W.biome === 'forest' ? 0.55 : 0.35)), A = W.city ? W.B.top : W.alt;
  for (let n = 0; n < many * LUSH[looks.grass]; n++) {
    const x = (i + g(0, 1)) * TILE, z = (j + g(0, 1)) * TILE, bare = Math.sin(x * 0.21 + 1) * Math.sin(z * 0.17) + Math.sin(x * 0.07 - z * 0.09), a = g(0, 6), w = g(0.8, 1.35), h = g(low, tall), t = g(0, 0.5), k = g(0.85, 1.3); if (bare < -0.35 || hypot(x, z) > W.arena - 2 || onRoad(x, z) || rampAt(x, z) || padAt(x, z) || bareAt(x, z)) continue;
    const y = terrain(x, z); if (y < W.wet + 0.12 || Math.abs(terrain(x + 0.6, z) - y) + Math.abs(terrain(x, z + 0.6) - y) > 0.5) continue;
    const m = trs(x, y - 0.03, z, a, 0, 0, w, h, w); m[3] = WIDE[looks.grass] - 2; out.push(...m, lerp(G[0], A[0], t) * k, lerp(G[1], A[1], t) * k, lerp(G[2], A[2], t) * k, -13);
  }
  return new Float32Array(out);
}
function lawn(x, z) {
  const L = R.lawn; if (!W.mix && !LAWN[W.biome] || W.mp?.bare || !looks.grass) { for (const b of L.sets) b.n = 0; return; }
  if (L.of !== W) { L.of = W; L.tiles = new Map(); L.at = [1e9, 0]; } if (hypot(x - L.at[0], z - L.at[1]) < 2.5 && !L.short) return;
  const R0 = WIDE[looks.grass], out = Math.ceil(R0 / TILE), near = [], ci = Math.floor(x / TILE), cj = Math.floor(z / TILE), first = !L.tiles.size, t0 = performance.now(); L.short = false;
  for (let i = ci - out; i <= ci + out; i++) for (let j = cj - out; j <= cj + out; j++) { const d = hypot((i + 0.5) * TILE - x, (j + 0.5) * TILE - z); if (d < R0 + 5) near.push([d, i, j]); }
  near.sort((a, b) => a[0] - b[0]); for (const b of L.sets) b.n = 0;
  for (const [d, i, j] of near) {
    const key = i * 4096 + j; let t = L.tiles.get(key); if (!t) { if (!first && performance.now() - t0 > 1) { L.short = true; continue; } L.tiles.set(key, t = lawnTile(i, j)); }
    const b = L.sets[d < 15 * (looks.grass > 1 ? 1.6 : 1) ? 0 : 1], n = Math.min(t.length / 20, b.cap - b.n); b.data.set(n * 20 === t.length ? t : t.subarray(0, n * 20), b.n * 20); b.n += n;
  }
  for (const b of L.sets) b.upload(); L.at = [x, z];
}
// Load the scenery within sight. Group 0 is all around you (or enormous) and always drawn, then come 16 slices of
// the compass for nearby things and 16 for distant ones, so whatever is behind you can be skipped. Groups 0 to 16 cast shadows.
// Trimmings (grass, petals, window frames, railings) come last, all round you and then by slice, and cast none.
const SLICES = 16, MESHES = Object.keys(FAR);
function packScenery() {                                 // everything in flat arrays, so that reloading on the move is quick
  const n = scenery.length, P = R.pack = { n, x: new Float32Array(n), z: new Float32Array(n), big: new Float32Array(n), see: new Float32Array(n), reach: new Float32Array(n), kind: new Uint8Array(n), into: new Uint8Array(n), slot: new Int32Array(n).fill(-1), into2: new Uint8Array(n), slot2: new Int32Array(n).fill(-1), gone: new Uint8Array(n), group: new Uint8Array(n), data: new Float32Array(n * 20) };
  const number = Object.fromEntries(MESHES.map((k, i) => [k, i])), D = P.data;
  scenery.forEach((piece, i) => {
    const m = piece[1], o = i * 20; P.x[i] = m[12]; P.z[i] = m[14]; P.kind[i] = number[piece[0]];
    const u = Math.sqrt(m[0] * m[0] + m[1] * m[1] + m[2] * m[2]), v = Math.sqrt(m[4] * m[4] + m[5] * m[5] + m[6] * m[6]), w = Math.sqrt(m[8] * m[8] + m[9] * m[9] + m[10] * m[10]);
    P.big[i] = Math.max(u, v, w); P.see[i] = Math.sqrt(u <= v && u <= w ? v * w : v <= w ? u * w : u * v);        // how much of the view it fills: a long thin rail counts for less than a crate
    for (let k = 0; k < 16; k++) D[o + k] = m[k]; for (let k = 0; k < 4; k++) D[o + 16 + k] = piece[2 + k];
  });
  // How far off each part can be seen. The main parts of one object all share the distance of its largest,
  // so a sign never turns up before the post it stands on
  const seen = P.see.slice(), touch = (i, j) => hypot(P.x[i] - P.x[j], P.z[i] - P.z[j], P.data[i * 20 + 13] - P.data[j * 20 + 13]) < (P.big[i] + P.big[j]) * 0.6 + 0.4, owned = new Uint8Array(n);
  for (const p of props) {
    let see = 0, big = 0; for (let i = p.from; i < p.to; i++) { see = Math.max(see, P.see[i]); big = Math.max(big, P.big[i]); owned[i] = 1; }
    for (let i = p.from; i < p.to; i++) if (P.big[i] > big * 0.3) seen[i] = see;
  }
  for (const k of W.ramps) for (let i = k.from; i < k.to; i++) { seen[i] = 3 * k.m; owned[i] = 1; }       // a ramp comes into view whole
  for (let i = 0; i < n; i++) if (!owned[i] && P.big[i] > 0.8 && P.see[i] < P.big[i] * 0.5) {      // posts and legs of everything else: long, thin and standing on the ground
    const d = P.data, o = i * 20, half = (Math.abs(d[o + 1]) + Math.abs(d[o + 5]) + Math.abs(d[o + 9])) / 2; if (d[o + 13] - half > terrain(P.x[i], P.z[i]) + 0.8) continue;
    for (let j = Math.max(0, i - 12); j < Math.min(n, i + 13); j++) if (!owned[j] && P.see[j] > seen[i] && touch(i, j)) seen[i] = Math.min(P.big[i], P.see[j]);
  }
  const sight = Math.min(430 * Math.max(1, looks.far), THICK * looks.far / W.haze), tuft = MESHES.indexOf('grass'), bloom = MESHES.indexOf('daisy');
  for (let i = 0; i < n; i++) { const s = seen[i] / 0.0135 * looks.far; P.data[i * 20 + 3] = P.reach[i] = clamp(s < 80 ? s : Math.max(80, seen[i] / 0.021 * looks.far), 20, P.kind[i] === tuft || P.kind[i] === bloom ? 64 * Math.max(1, looks.far) : sight); }
}
/* Whatever glows in the scenery and is big or bright enough to light up what's round it: street lamps, signs, shop fronts. Parts of
   the same colour close together count as one. Each goes by its brightest part, so a lamp post that's knocked over takes its light with it */
function findLanterns() {
  const P = R.pack, D = P.data, spots = new Map();
  for (let i = 0; i < P.n; i++) {
    const o = i * 20, e = D[o + 19]; if (e < 0.4 || e > 4) continue;
    const c = [D[o + 16], D[o + 17], D[o + 18]], most = Math.max(...c); if (most < 0.3) continue;
    const x = D[o + 12], y = D[o + 13], z = D[o + 14], high = clamp((y - terrain(x, z)) / 2.4, 1, 2), power = Math.min(e, 1) * clamp(1.6 + 3.6 * P.see[i], 1.6, 6) * high;
    const key = [Math.round(x / 5), Math.round(y / 4), Math.round(z / 5), ...c.map(v => Math.round(v / most * 2))].join(), was = spots.get(key);
    if (!was) spots.set(key, { i, power, top: power, c: c.map(v => 0.25 + 0.6 * v / most) }); else { if (power > was.top) { was.i = i; was.top = power; } was.power = Math.min(9, Math.max(was.power, power) + 0.15 * Math.min(was.power, power)); }
  }
  R.lanterns = [...spots.values()]; R.lanternsOf = W;
}
// The nearest of them, for the shaders. The furthest are faded out, so none are seen to switch on or off
function lanternsNear(x, z) {
  const many = looks.lanterns, posts = new Float32Array(many * 4), shines = new Float32Array(many * 3), P = R.pack, D = P.data, near = []; if (R.lanternsOf !== W) findLanterns();
  const FAR2 = 75 * 75; for (const l of R.lanterns) { const dx = P.x[l.i] - x, dz = P.z[l.i] - z, d = dx * dx + dz * dz; if (d < FAR2 && !P.gone[l.i]) near.push([d, l]); }
  near.sort((a, b) => a[0] - b[0]); const end = near.length > many ? Math.sqrt(near[many][0]) : 75, night = 0.25 + 0.75 * Math.min(1, W.stars * 1.7);
  for (let k = 0; k < Math.min(many, near.length); k++) { const [d, l] = near[k], o = l.i * 20; posts.set([D[o + 12], D[o + 13], D[o + 14], l.power * night * clamp((end - Math.sqrt(d)) / (end * 0.25), 0, 1)], k * 4); shines.set(l.c, k * 3); }
  return { posts, shines };
}
// It is worked out a bit at a time into a spare set of batches, which is swapped in once it's all there, so no frame has to wait
let stocking = null;
function stock(x, z) { stocking = null; for (const _ of fill(x, z)); }
function restock(x, z) {
  if (!stocking && hypot(x - R.stockedAt[0], z - R.stockedAt[1]) > (R.pack.n > 2e5 ? 8 : 11)) stocking = fill(x, z);
  if (!stocking) return false;
  const t = performance.now(); const most = R.pack.n > 2e5 ? 1.5 : 0.7; while (performance.now() - t < most) if (stocking.next().done) { stocking = null; break; }
  return true;
}
function* fill(x, z) {
  const P = R.pack, G = SLICES * 3 + 2, SMALL = SLICES * 2 + 1, K = MESHES.length, plain = MESHES.map(k => MESHES.indexOf(FAR[k])), counts = new Int32Array(G * K), leafy = MESHES.indexOf('leafy'), tuft = MESHES.indexOf('grass'), bloom = MESHES.indexOf('daisy'), palm = MESHES.indexOf('frond'), round = MESHES.indexOf('sphere'), less = MESHES.indexOf('sphereMid'), ok = MESHES.indexOf('sphereOk');
  P.slot2.fill(-1);
  for (let i = 0; i < P.n; i++) {
    if (i % 8192 === 8191) yield;
    const dx = P.x[i] - x, dz = P.z[i] - z, d = Math.sqrt(dx * dx + dz * dz), D = d * rough, e = d * Math.min(1, rough), big = P.big[i], see = P.see[i], kind = P.kind[i], green = kind === tuft || kind === bloom;
    P.group[i] = 255; if (P.gone[i] || d > P.reach[i] + 18) continue;       // loaded a little before it can be seen, so nothing pops up
    const small = d < 75 && (green || see < 0.24), way = small ? d < 24 : d < 45 || big > 12, g = (small ? SMALL : 0) + (way ? 0 : 1 + (d < 75 ? 0 : SLICES) + Math.floor((Math.atan2(dx, dz) / TAU + 1) * SLICES) % SLICES);
    P.group[i] = g; counts[(P.into2[i] = kind === leafy ? (D < 22 ? leafy : D < 46 && big > D * 0.026 ? leafy + 1 : D < 88 && big > D * 0.024 ? leafy + 2 : leafy + 3) : kind === tuft ? (D < 20 ? tuft : tuft + 1) : big > 12 && P.see[i] > 12 ? kind : e >= 65 || (kind === palm && D > 20) || big < e * 0.028 || see < e * 0.015 ? plain[kind] : kind === round && big < D * 0.09 ? (big < D * 0.045 ? less : ok) : kind) * G + g]++;
  }
  const at = new Int32Array(G * K);
  MESHES.forEach((k, j) => {
    const b = R.spare[k]; let n = 0; b.cuts = [0];
    for (let g = 0; g < G; g++) { at[j * G + g] = n; n += counts[j * G + g]; b.cuts.push(Math.min(n, b.cap)); }
    b.n = Math.min(n, b.cap); b.close = b.cuts[SLICES + 1];
  });
  MESHES.forEach((k, j) => { let n = 0; for (let g = 0; g < G; g++) n += counts[j * G + g]; const b = R.spare[k]; if (n > b.cap) { b.grow(Math.ceil(n * 1.3)); b.n = n; b.cuts = [0]; for (let g = 0, m = 0; g < G; g++) b.cuts.push(m += counts[j * G + g]); b.close = b.cuts[SLICES + 1]; } });       // more than it was made for
  const into = MESHES.map(k => R.spare[k].data), room = MESHES.map(k => R.spare[k].cap);
  for (let i = 0; i < P.n; i++) {
    if (i % 8192 === 8191) yield;
    if (P.group[i] === 255) continue;
    const k = P.into2[i], n = at[k * G + P.group[i]]++; if (n >= room[k]) continue; P.slot2[i] = n;
    const to = into[k]; for (let a = n * 20, b = i * 20, e = b + 20; b < e; a++, b++) to[a] = P.data[b];
    if (P.gone[i]) to.fill(0, n * 20, n * 20 + 16);
  }
  for (const k of MESHES) if (R.spare[k].n) { R.spare[k].upload(); yield; }
  [R.still, R.spare] = [R.spare, R.still]; [P.slot, P.slot2] = [P.slot2, P.slot]; [P.into, P.into2] = [P.into2, P.into];
  R.stockedAt = [x, z];
}
// Hide one piece (while it's in the air) or move it, without reloading the rest
function patch(i, m) {
  const P = R.pack; P.gone[i] = m ? 0 : 1; if (m) { P.data.set(m, i * 20); P.data[i * 20 + 3] = P.reach[i]; P.x[i] = m[12]; P.z[i] = m[14]; }
  if (stocking) stocking = fill(me.x, me.z);             // whatever was half loaded is now out of date
  if (P.slot[i] < 0) return;
  const b = R.still[MESHES[P.into[i]]], o = P.slot[i] * 20; for (let k = 0; k < 16; k++) b.data[o + k] = m ? P.data[i * 20 + k] : 0;
  gl.bindBuffer(gl.ARRAY_BUFFER, b.buf); gl.bufferSubData(gl.ARRAY_BUFFER, o * 4, b.data, o, 16);
}
// The pieces all round you are too close to sort by direction beforehand, so each picture takes only those it can see. VP: where it's taken from
function inSight(b, k, VP, SMALL) {
  const D = b.data, out = R.close[k], O = out.data, cap = out.cap, P = [];
  for (const [a, s] of [[0, 1], [0, -1], [1, 1], [1, -1], [3, 0]]) { const p = [0, 1, 2, 3].map(j => (a === 3 ? 0 : VP[j * 4 + 3]) + (a === 3 ? VP[j * 4 + 3] : s * VP[j * 4 + a])), l = hypot(p[0], p[1], p[2]); P.push(p[0] / l, p[1] / l, p[2] / l, p[3] / l); }
  let n = 0;
  for (const g of [0, SMALL]) for (let i = b.cuts[g], e = b.cuts[g + 1]; i < e; i++) {
    const o = i * 20, x = D[o + 12], y = D[o + 13], z = D[o + 14], m = D[o] * D[o] + D[o + 1] * D[o + 1] + D[o + 2] * D[o + 2] + D[o + 4] * D[o + 4] + D[o + 5] * D[o + 5] + D[o + 6] * D[o + 6] + D[o + 8] * D[o + 8] + D[o + 9] * D[o + 9] + D[o + 10] * D[o + 10], q = -1.3 * Math.sqrt(m);
    if (P[0] * x + P[1] * y + P[2] * z + P[3] < q || P[4] * x + P[5] * y + P[6] * z + P[7] < q || P[16] * x + P[17] * y + P[18] * z + P[19] < q || P[8] * x + P[9] * y + P[10] * z + P[11] < q || P[12] * x + P[13] * y + P[14] * z + P[15] < q) continue;
    if (n === cap) return false; for (let j = 0, t = n++ * 20; j < 20; j++) O[t + j] = D[o + j];
  }
  out.n = n; out.upload(); out.draw(); return true;
}
function drawStill(yaw, halfWidth, far, VP) {           // near things first, then far ones, so what's hidden costs little
  const off = i => { const a = (i + 0.5) / SLICES * TAU - yaw; return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) - halfWidth - Math.PI / SLICES; };
  const seen = [true]; for (let i = 0; i < SLICES * 2; i++) seen.push(off(i % SLICES) < (i < SLICES ? 0.7 : 0.42)); seen.push(true); for (let i = 0; i < SLICES; i++) seen.push(off(i) < 0.7);
  for (let i = 0; i < seen.length; i++) if ((i > SLICES && i <= SLICES * 2) !== far) seen[i] = false;
  for (const k of MESHES) {
    const b = R.still[k]; if (!b.n) continue;
    const S = SLICES * 2 + 1, some = !far && VP && b.cuts[1] + b.cuts[S + 1] - b.cuts[S] > 12 && inSight(b, k, VP, S); if (!far) seen[0] = seen[S] = !some;
    for (let i = 0; i < seen.length; i++) if (seen[i]) { let e = i; while (seen[e + 1]) e++; b.range(b.cuts[i], b.cuts[e + 1]); i = e; }
  }
}

// The words on the monument: the title, and whatever was typed on the menu
function paintSign(query) {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 640;
  const g = c.getContext('2d'); g.textBaseline = 'middle';
  g.font = '600 150px "Segoe UI", system-ui, sans-serif'; g.textAlign = 'center'; g.fillStyle = '#c4deff';
  g.lineJoin = 'round'; g.lineWidth = 22; g.strokeStyle = '#16243d';
  g.strokeText("Grimsby's Finest Search Engine", 1024, 150, 1960); g.fillText("Grimsby's Finest Search Engine", 1024, 150, 1960);
  g.strokeStyle = '#68758a'; g.lineWidth = 13; g.lineCap = 'round';
  g.beginPath(); g.arc(165, 490, 40, 0, TAU); g.moveTo(195, 520); g.lineTo(225, 550); g.stroke();
  g.font = '110px "Segoe UI", system-ui, sans-serif'; g.textAlign = 'left'; g.fillStyle = '#1c2636';
  g.fillText(query, 290, 495, 1620);
  gl.bindTexture(gl.TEXTURE_2D, R.signTex);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}
