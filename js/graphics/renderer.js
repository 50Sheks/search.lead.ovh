/* Sets the graphics card up, draws many copies of a shape at once, and adds the finishing touches */
'use strict';

class Batch {                       // many copies of one mesh, drawn in a single call
  constructor({ vbo, ibo, count, closed }, cap) {
    this.mesh = { vbo, ibo, count }; this.closed = closed; this.count = count; this.n = 0; this.data = new Float32Array(cap * 20); this.cap = cap;
    this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12); }
    this.buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 5; i++) { gl.enableVertexAttribArray(2 + i); gl.vertexAttribPointer(2 + i, 4, gl.FLOAT, false, 80, i * 16); gl.vertexAttribDivisor(2 + i, 1); }
  }
  add(m, r, g, b, e = 0) {
    if (this.slim) {                                     // in your hands it goes by the size of the part: a fingertip needs far fewer corners than a scope
      const x = m[0] * m[0] + m[1] * m[1] + m[2] * m[2], y = m[4] * m[4] + m[5] * m[5] + m[6] * m[6], z = m[8] * m[8] + m[9] * m[9] + m[10] * m[10], w = this.round ? Math.max(x, y, z) : this.slab ? x + y + z - Math.max(x, y, z) - Math.min(x, y, z) : x;        // slab: goes by its middling side
      for (const [most, other] of this.slim) if (w < most * most) return other.add(m, r, g, b, e);
    }
    if (this.far || this.bit) {                          // things that look small on screen get a simpler mesh
      const [x, y, z, k] = Batch.eye, dx = m[12] - x, dy = m[13] - y, dz = m[14] - z, wide = Math.max(m[0] * m[0] + m[1] * m[1] + m[2] * m[2], m[8] * m[8] + m[9] * m[9] + m[10] * m[10]), long = Math.max(wide, m[4] * m[4] + m[5] * m[5] + m[6] * m[6]), off = (dx * dx + dy * dy + dz * dz) * k * k + 1e-6, size = long / off;
      if (this.far && size < (this.least || 0.0004)) { if (size > 5e-7) this.far.add(m, r, g, b, e); return; }       // under a dot across: nobody would see it
      if (this.steps) { const s = (this.thin ? wide : long) / off; for (const [most, other] of this.steps) if (s < most) return other.add(m, r, g, b, e); }       // fewer sides, as long as that moves its outline by less than a dot or so
      if (this.bit && long < this.speck) return this.bit.add(m, r, g, b, e);        // bolts and the like, too small to cast a shadow
    }
    if (this.n >= this.cap) return;
    const o = this.n++ * 20, d = this.data;
    for (let i = 0; i < 16; i++) d[o + i] = m[i];
    d[o + 16] = r; d[o + 17] = g; d[o + 18] = b; d[o + 19] = e;
    if (Batch.tape) Batch.tape.note(this, o);
  }
  // A plain ball. There can be hundreds of these flying about, and they need no turning
  ball(x, y, z, r, c, e) {
    const dx = x - Batch.eye[0], dy = y - Batch.eye[1], dz = z - Batch.eye[2]; if (this.n >= this.cap || r * r < (dx * dx + dy * dy + dz * dz) * Batch.eye[3] * Batch.eye[3] * 5e-7) return;
    const o = this.n++ * 20, d = this.data; d.fill(0, o, o + 20); d[o] = d[o + 5] = d[o + 10] = r; d[o + 12] = x; d[o + 13] = y; d[o + 14] = z; d[o + 15] = 1; d[o + 16] = c[0]; d[o + 17] = c[1]; d[o + 18] = c[2]; d[o + 19] = e;
  }
  // Makes room for more copies. What's in it now is lost
  grow(cap) { this.cap = cap; this.data = new Float32Array(cap * 20); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW); }
  upload() { if (!this.n) return; gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, this.n * 20); }
  // Draw copies from..to only
  range(from, to) {
    if (to <= from) return;
    const aim = o => { for (let i = 0; i < 5; i++) gl.vertexAttribPointer(2 + i, 4, gl.FLOAT, false, 80, o * 80 + i * 16); };
    Batch.oneSided(this.closed); gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    if (from) aim(from); gl.drawElementsInstanced(gl.TRIANGLES, this.count, gl.UNSIGNED_SHORT, 0, to - from); if (from) aim(0);
  }
  // Casts its shadow with a simpler mesh, in the same places
  shadeWith({ mesh }) {                                  // mesh: buffers, or another batch's
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vbo); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.ibo);
    for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12); }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); for (let i = 0; i < 5; i++) { gl.enableVertexAttribArray(2 + i); gl.vertexAttribPointer(2 + i, 4, gl.FLOAT, false, 80, i * 16); gl.vertexAttribDivisor(2 + i, 1); }
    gl.bindVertexArray(null); this.dim = { vao, count: mesh.count };
  }
  // Whether any of a few copies is near enough to land in the shadow map, which only covers the ground around you
  lands(P) {
    if (this.n > 6) return true;
    for (let i = 0, d = this.data; i < this.n; i++) {
      const o = i * 20, x = d[o + 12], y = d[o + 13], z = d[o + 14], room = 1 + 0.14 * Math.max(1, hypot(d[o], d[o + 1], d[o + 2]), hypot(d[o + 4], d[o + 5], d[o + 6]), hypot(d[o + 8], d[o + 9], d[o + 10]));
      if (Math.abs(P[0] * x + P[4] * y + P[8] * z + P[12]) < room && Math.abs(P[1] * x + P[5] * y + P[9] * z + P[13]) < room) return true;
    }
    return false;
  }
  shade(n = this.n) { if (n) { const { vao, count } = this.dim || this; Batch.oneSided(this.closed); gl.bindVertexArray(vao); gl.drawElementsInstanced(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0, n); } }
  draw() { if (this.n) { Batch.oneSided(this.closed); gl.bindVertexArray(this.vao); gl.drawElementsInstanced(gl.TRIANGLES, this.count, gl.UNSIGNED_SHORT, 0, this.n); } }
}

/* What an enemy was made of when it was last posed: which meshes, where and in what colours. Working a pose out takes far longer
   than drawing it, so enemies further off are only posed 15 to 30 times a second. In between, the last pose is moved along with them */
class Pose {
  constructor() { this.n = 0; this.on = []; this.data = new Float32Array(20 * 64); this.at = -1; }
  note(batch, o) {
    const to = this.n * 20; if (to === this.data.length) { const more = new Float32Array(to * 2); more.set(this.data); this.data = more; }
    for (let i = 0, d = batch.data; i < 20; i++) this.data[to + i] = d[o + i]; this.on[this.n++] = batch;
  }
  take(M, draw) { this.n = 0; this.M = M; Batch.tape = this; try { draw(); } finally { Batch.tape = null; } }
  // The same again, in the same place
  still() {
    const D = this.data;
    for (let k = 0; k < this.n; k++) { const B = this.on[k]; if (B.n >= B.cap) continue; const to = B.data; for (let o = B.n++ * 20, p = k * 20, end = p + 20; p < end;) to[o++] = D[p++]; }
  }
  // The same again, but standing at M
  again(M) {
    const A = this.M, s = 1 / (A[0] * A[0] + A[1] * A[1] + A[2] * A[2]), D = this.data, m = [];          // m: back from where it was, then on to where it is. A only turns, moves and scales evenly, so its reverse is easy
    for (let r = 0; r < 3; r++) { for (let c = 0; c < 3; c++) m[c * 4 + r] = (M[r] * A[c] + M[4 + r] * A[4 + c] + M[8 + r] * A[8 + c]) * s; m[12 + r] = M[12 + r] - m[r] * A[12] - m[4 + r] * A[13] - m[8 + r] * A[14]; }
    const [a, b, c, , d, e, f, , g, h, i, , X, Y, Z] = m;
    for (let k = 0; k < this.n; k++) {
      const B = this.on[k]; if (B.n >= B.cap) continue; const to = B.data; let o = B.n++ * 20, p = k * 20;
      for (let q = 0; q < 4; q++, o += 4, p += 4) { const x = D[p], y = D[p + 1], z = D[p + 2]; to[o] = a * x + d * y + g * z; to[o + 1] = b * x + e * y + h * z; to[o + 2] = c * x + f * y + i * z; to[o + 3] = D[p + 3]; }
      to[o - 4] += X; to[o - 3] += Y; to[o - 2] += Z; to[o] = D[p]; to[o + 1] = D[p + 1]; to[o + 2] = D[p + 2]; to[o + 3] = D[p + 3];
    }
  }
}

// Closed shapes only need the side that faces you. Leaves and open tubes need both, and so does light
Batch.cull = false; Batch.allow = true;
Batch.oneSided = on => { on = on && Batch.allow; if (on !== Batch.cull) { Batch.cull = on; if (on) gl.enable(gl.CULL_FACE); else gl.disable(gl.CULL_FACE); } };

// Hand a pair of shaders over to be built, which the browser does on the side, and collect the result later
function program(vs, fs) {
  const p = gl.createProgram(), parts = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([type, src]) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); return s; });
  gl.linkProgram(p); return { p, parts };
}
function built({ p, parts }) {
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(parts.map(s => gl.getShaderInfoLog(s)).join(' ') + gl.getProgramInfoLog(p));
  const u = {};
  for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const name = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[name] = gl.getUniformLocation(p, name); }
  return { p, u };
}

let SHADOW = 2048;                                       // dots across the shadow map

/* Everything the picture needs that is the same on every map: shapes, shaders and textures. It's made in small steps while
   the search page sits there. Searching doesn't wait for it: the results come up straight away and say "Loading" until it's done.
   Building a shader can take seconds. It happens away from the page, but asking how it's going before it has finished freezes
   everything until it has, so nothing here asks until it knows. Chrome can say (KHR_parallel_shader_compile). Firefox can't, so
   there a marker is dropped in the queue behind the shader, and once that has been reached the shader must be done too */
let making = null, made = false, broken = null, stage = 'not started', stages = 0;
const at = what => { stage = what; stages++; };           // shown if loading drags on, to say where it's got to
// Steps are passed on by message, not by timer: browsers cut a page's timers to one a second if they think nobody's looking, and there are hundreds of steps
const next = new MessageChannel(); next.port1.onmessage = () => warmUp();
const breathe = (ms = 20) => new Promise(done => setTimeout(done, ms));
function warmUp() {
  broken = null; making ||= initRenderer();
  const t = performance.now(); let step;
  try { do step = making.next(); while (!step.done && !step.value && performance.now() - t < 7); } catch (e) { making = null; made = false; broken = e; return; }        // searching tries again, and says what's wrong
  if (step.done) return; if (step.value) setTimeout(warmUp, 30); else next.port2.postMessage(0);
}
const FULL = { main: '', land: 'LAND', city: 'LAND CITY' };
const withDefines = (src, more) => src.replace('\n', '\n' + more);
const kind = names => { const more = names.split(' ').map(n => n && `#define ${n}\n`).join('') + (/QUICK|GLOW/.test(names) ? '' : lookDefines()); return program(withDefines(VS, more), withDefines(FS, more)); };
const marker = () => { const m = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); return m; };
let patience = 8000;         // if a marker's never reached, stop waiting and go on regardless, and don't wait long for the next
function* reach(m) {
  const from = performance.now();
  while (gl.getSyncParameter(m, gl.SYNC_STATUS) !== gl.SIGNALED && performance.now() - from < patience) { if (gl.isContextLost()) throw new Error('The graphics card stopped responding.'); yield true; }
  if (performance.now() - from >= patience) patience = 1000;
}
// One detailed shader. Where they can be swapped in later it's only put in the queue; otherwise this lasts until it's ready to use
function* detailed(k) {
  if (R.slow) { if (!R.asked[k]) { R.asked[k] = true; R.full[k] = kind(FULL[k]); } return; }
  if (R[k]) return;
  const q = R.asked[k] ||= { shader: kind(FULL[k]), at: marker() };
  yield* reach(q.at); R[k] ||= built(q.shader);
}
/* The patterns. Each fills one square that repeats without a seam, so everything in it has to fit a whole number of times.
   across, up: metres covered (for round things, how much of the way round). at(u, v) gets places from 0 to 1 and fills in
   P: brightness, colour added on top (for mortar), shine and rust */
const SKIN = 512, P = [1, 0, 0, 0];
function skins(grains) {
  const mix = (a, b, k) => a + (b - a) * k, soft = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }, part = v => v - Math.floor(v), { abs, sin, floor } = Math;
  const cell = (x, y, nx, ny, seed) => grains[((y % ny) + seed * 37 & 255) << 8 | (x % nx) + seed * 91 & 255] / 255;
  const noise = (u, v, nx, ny, seed = 1) => {                // nx by ny blobs in the square
    let x = u * nx, y = v * ny; const i = floor(x), j = floor(y); x -= i; y -= j; x *= x * (3 - 2 * x); y *= y * (3 - 2 * y);
    return mix(mix(cell(i, j, nx, ny, seed), cell(i + 1, j, nx, ny, seed), x), mix(cell(i, j + 1, nx, ny, seed), cell(i + 1, j + 1, nx, ny, seed), x), y);
  };
  const grime = (u, v) => noise(u, v, 12, 12, 9) * 0.1 + 0.08;
  const blocks = (nx, ny, u, v, at) => { const y = v * ny, x = u * nx + 0.5 * (floor(y) % 2); at(abs(part(x) - 0.5), abs(part(y) - 0.5), cell(floor(x), floor(y), nx, ny, 5), part(y)); };
  const KIND = {
    4: [0.142, 0.64, 0, (u, v) => { P[0] = 0.92 + 0.16 * noise(u, v, 128, 16) + 0.22 * soft(0.62, 0.8, noise(u, v, 8, 38, 2)); P[2] = 0.75; }],                                                        // machined metal: fine lines, worn edges
    5: [0.148, 1.14, 0, (u, v) => { P[0] = 0.8 + 0.2 * sin(u * 4 * TAU + noise(u, v, 2, 4) * 6) + 0.34 * noise(u, v, 24, 8, 2); P[2] = 0.2; }],                                                          // wood
    6: [0.0381, 0.0381, 0, (u, v) => { const a = (u + v) * 8, b = (u - v + 1) * 8; P[0] = 1 + 0.5 * (soft(0.1, 0.3, abs(part(a) - 0.5)) * soft(0.1, 0.3, abs(part(b) - 0.5)) - 0.55); P[2] = 0.1; }],     // grippy polymer
    7: [0.25, 0.2, 0, (u, v) => { const y = v * 26, t = abs(part(u * 14 + 0.5 * (floor(y) % 2)) - 0.5); P[0] = 0.7 + 0.5 * soft(0.45, 0.1, abs(part(y) - 0.5 + t * 0.5 - 0.12)); }],                        // knitting
    8: [0.25, 1.23, 0, (u, v) => { P[0] = 0.73 + 0.324 * noise(u, v, 41, 16) + 0.216 * noise(u, v, 94, 30, 2); }],                                                                                        // fur
    9: [3.68, 3.84, 0, (u, v) => blocks(8, 24, u, v, (x, y, h) => { const k = 0.55 * Math.max(soft(0.445, 0.48, x), soft(0.37, 0.44, y)), g = 0.88 + grime(u, v); P[0] = mix(0.84 + 0.32 * h, 0.35, k) * g; P[1] = 0.33 * k * g; })],        // brick
    10: [3.68, 3.68, 0, (u, v) => { P[0] = 0.86 + grime(u, v) * 1.2 + 0.06 * noise(u, v, 52, 52, 2) - 0.3 * soft(0.022, 0, abs(noise(u, v, 4, 4, 3) - 0.5)) * soft(0.58, 0.64, noise(u, v, 3, 3, 4)); }],   // plaster, with a crack here and there
    11: [5.2, 3.84, 0, (u, v) => { const y = v * 16, l = floor(y), x = u * 2 + cell(l, 2, 16, 16, 6), gap = soft(0.44, 0.49, abs(part(y) - 0.5)), end = abs(part(x) - 0.5) < 0.004 ? 1 : 0; P[0] = (0.72 + 0.32 * cell(l, floor(x) % 2, 16, 2, 7) + 0.22 * noise(u, v, 13, 154, 2)) * (1 - 0.55 * Math.max(gap, end)); }],     // planks
    12: [4.189, 5.2, 0, (u, v) => { P[0] = 0.98 + grime(u, v) + 0.12 * sin(u * 16 * TAU) - 0.15 * soft(0.96, 1, abs(part(v * 2) * 2 - 1)); P[2] = 0.25; P[3] = soft(0.62, 0.8, noise(u, v, 5, 3, 2)); }],      // corrugated metal, rusting
    13: [3.5, 3.5, 0.22, (u, v) => { P[0] = 0.62 + 0.372 * noise(u, v, 8, 8) + 0.248 * noise(u, v, 28, 28, 2) * 0.8; }],                                                                                 // leaves: light and dark clumps
    14: [0.25, 5, 0, (u, v) => { P[0] = 0.4 + 0.9 * noise(u, v, 19, 10) + 0.3 * noise(u, v, 55, 16, 2); }],                                                                                              // bark
    15: [4.4, 4.4, 0, (u, v) => blocks(4, 8, u, v, (x, y, h) => { P[0] = (0.85 + 0.24 * h) * (0.86 + grime(u, v) * 1.2) * (1 - 0.4 * Math.max(soft(0.465, 0.49, x), soft(0.43, 0.48, y))); })],             // cut stone
    16: [4.2, 4.08, 0, (u, v) => blocks(10, 12, u, v, (x, y, h, t) => { P[0] = (0.8 + 0.3 * h + grime(u, v)) * (1 - 0.45 * Math.max(soft(0.2, 0, t), soft(0.44, 0.5, x))); })],                              // roof tiles
    17: [0.25, 0.385, 0, (u, v) => { const y = v * 10, a = part(u * 11 + 0.5 * (floor(y) % 2)) - 0.5, b = part(y) - 0.15; P[0] = 1.34 - 1.105 * (a * a + b * b); P[2] = 0.3; }],                           // scales
    18: [2.67, 2.67, 0.1, (u, v) => { P[0] = 0.72 + 0.42 * noise(u, v, 8, 8) + 0.2 * noise(u, v, 29, 29, 2); }]                                                                                           // stone
  };
  // Eight sorts of window. Gaps at the sides and top, whether it has an upright and a crossbar, and whether the top's round
  const W8 = [[0.03, 0.27, 1, 0], [0.14, 0.14, 1, 1], [0.24, 0.2, 1, 0], [0.015, 0.05, 0, 0], [0.33, 0.06, 1, 0], [0.2, 0.16, 1, 1, 1], [0.1, 0.22, 1, 0], [0.1, 0.22, 1, 0]], E = 0.004;
  W8.forEach(([mx, my, up, over, round], i) => {
    const box = (m, x) => soft(m - E, m + E, x) * soft(m - E, m + E, 1 - x);
    KIND[19 + i] = [2.4, 3.2, 0, (u, v) => {
      const rise = round ? soft(-0.02, 0.02, 0.3 - hypot(u - 0.5, Math.max(v - 0.54, 0))) : 1, kx = box(mx, u); P[0] = kx * box(my, v) * rise;
      P[1] = P[0] * box(mx + 0.02, u) * box(my + 0.02, v) * (1 - Math.max(up * (1 - soft(0.012, 0.016, abs(u - 0.5))), over * (1 - soft(0.012, 0.016, abs(v - 0.56)))));
      P[2] = v > my - 0.07 && v < my ? kx : 0; P[3] = v < 0.06 ? 1 : 0;
    }];
  });
  const round = { 7: 1, 8: 1, 14: 1, 17: 1 }, how = new Float32Array(19 * 4); for (let k = 4; k < 19; k++) { const [a, b, top] = KIND[k]; how.set([1 / a, 1 / b, SKIN / (round[k] ? b : Math.min(a, b)), top], k * 4); }
  return { how, layers: 27, *paint(k, out) {
    const at = KIND[k] && KIND[k][3], glass = k > 18;
    for (let y = 0, o = 0; y < SKIN; y++) {
      for (let x = 0; x < SKIN; x++, o += 4) { P[0] = 1; P[1] = P[2] = P[3] = 0; at((x + 0.5) / SKIN, (y + 0.5) / SKIN); out[o] = P[0] * (glass ? 255 : 127.5); out[o + 1] = P[1] * 255; out[o + 2] = P[2] * 255; out[o + 3] = P[3] * 255; }
      if (y % 16 === 15) yield;
    }
  } };
}
function* initRenderer() {
  const fits = JSON.stringify(looks), defines = lookDefines(); stages = 0; at('starting WebGL'); gl = view.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('This browser has no WebGL2.');
  const buffer = data => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data instanceof Float32Array ? data : new Float32Array(data), gl.STATIC_DRAW); return b; };
  const slow = gl.getExtension('KHR_parallel_shader_compile'), shaders = {};
  if (slow) for (const k in FULL) shaders[k] = kind(FULL[k] + ' QUICK');        // first in the queue
  Object.assign(shaders, { glowing: kind('GLOW'), shadow: program(SHADOW_VS, SHADOW_FS), motes: program(MOTE_VS, MOTE_FS), dome: program(DOME_VS, DOME_FS), sign: program(SIGN_VS, SIGN_FS), far: program(FULL_VS, FAR_FS), shade: program(FULL_VS, SHADE_FS), glare: program(FULL_VS, GLARE_FS), last: program(FULL_VS, LAST_FS), rays: program(FULL_VS, RAYS_FS) });
  const asked = {}; at('small shaders');
  if (!slow) {        // get the small ones out of the way, then leave the big one building while the shapes are made
    yield* reach(marker()); for (const k in shaders) shaders[k] = built(shaders[k]);
    asked.main = { shader: kind(FULL.main), at: marker() };
  }
  yield;
  at('shapes'); const shape = yield* meshes(), vbo = {}, parts = {};
  const OPEN = /Paint|Glass|Trim|^rim|^(fender|grass|frond|frondFar|fir|daisy|grassFar|leafy|leafyMid|cylFar|coneFar)$/;
  for (const k in shape) {                               // corners shared between triangles are only worked out once
    const open = OPEN.test(k); parts[k] = { open, ...indexed(shape[k], open) };
    yield;
  }
  const grains = new Uint8Array(65536), part = v => v - Math.floor(v);
  for (let i = 0; i < 65536; i++) { let x = part((i & 255) * 0.1031), y = part((i >> 8) * 0.1137); const k = x * (y + 33.3) + y * (x + 33.3); x += k; y += k; grains[i] = part((x + y) * x * 7.3) * 255; }
  // smoothed out, eight dots from one height to the next
  const n = 2048, all = new Uint8Array(n * n), ease = Float32Array.from({ length: 8 }, (_, i) => { const f = (i + 0.5) / 8; return f * f * (3 - 2 * f); });
  for (let y = 0, o = 0; y < n; y++) {
    const a = (y >> 3) * 256, b = ((y >> 3) + 1 & 255) * 256, v = ease[y & 7];
    for (let i = 0; i < 256; i++) { const j = i + 1 & 255, l = grains[a + i] + (grains[b + i] - grains[a + i]) * v, m = grains[a + j] + (grains[b + j] - grains[a + j]) * v; for (let k = 0; k < 8; k++) all[o++] = l + (m - l) * ease[k] + 0.5; }
    if (y % 256 === 255) yield;
  }
  at('patterns'); const sheet = skins(grains), painted = [];
  for (let k = 4; k < sheet.layers; k++) { const dots = new Uint8ClampedArray(SKIN * SKIN * 4); yield* sheet.paint(k, dots); painted[k] = new Uint8Array(dots.buffer); }
  at('main shader'); if (!slow) yield* reach(asked.main.at);                   // Firefox only queues so much behind a shader that's building, then holds the page up. So everything's worked out first, and sent after
  for (const k in shape) {
    const { open, corners, list } = parts[k];
    const ibo = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, list, gl.STATIC_DRAW);
    vbo[k] = { vbo: buffer(corners), ibo, count: list.length, closed: !open };
    yield;
  }
  at('buffers'); const layer = (cap, only) => Object.fromEntries(Object.keys(shape).filter(k => only ? k in FAR : !/^fine/.test(k) && !(cap === 700 && GUNWARE.includes(k))).map(k => [k, new Batch(vbo[k], /^cut_/.test(k) ? 48 : GUNWARE.includes(k) ? 250 : /Paint|Glass|Trim/.test(k) ? 48 : /^(tyre|fender|rim)/.test(k) ? 200 : cap)]));
  const still = { ...layer(12000, true), box: new Batch(vbo.box, 24000) }; yield; const spare = { ...layer(12000, true), box: new Batch(vbo.box, 24000) }; yield; const moving = { ...layer(4000), box: new Batch(vbo.box, 9000) }; yield;
  const hands = { ...layer(500), sphere: new Batch(vbo.fineBall, 500), cyl: new Batch(vbo.fineCyl, 500), box: new Batch(vbo.soft, 700) }; yield; const glow = layer(700); yield;
  hands.finger = new Batch(vbo.fineFinger, 300); hands.sphere.round = hands.pill.slab = hands.oval.slab = true; hands.sphere.slim = [[0.007, hands.sphereFar], [0.03, hands.sphereMid], [0.08, hands.sphereOk]]; hands.capsule.slim = [[0.009, hands.finger]];
  hands.torus.slim = [[0.011, hands.torusFar], [0.06, hands.ring = new Batch(vbo.fineRing, 300)]]; hands.cyl.slim = [[0.009, hands.cylMid], [0.03, hands.cylSlim = new Batch(vbo.cyl, 400)]]; hands.pill.slim = [[0.034, hands.pillSmall = new Batch(vbo.finePill, 250)]]; hands.oval.slim = [[0.032, hands.ovalSmall = new Batch(vbo.fineOval, 250)]];
  at('shaders'); if (slow) for (const k in shaders) { while (slow && !gl.getProgramParameter(shaders[k].p, slow.COMPLETION_STATUS_KHR)) yield true; shaders[k] = built(shaders[k]); yield; }
  R = { ...shaders, fits, defines, slow, how: sheet.how, full: {}, asked, still, spare, moving, hands, glow, empty: gl.createVertexArray() };
  R.close = Object.fromEntries(MESHES.map(k => [k, new Batch(vbo[k], k === 'box' ? 5000 : 1500)])); yield;       // what's in sight of the scenery nearest you
  R.lawn = { sets: [new Batch(vbo.grass, 1500), new Batch(vbo.grassFar, 3500)], of: null };
  // One index list each for near (1.25 m) and far (5 m) ground squares
  R.lod = [32, 8].map(n => {
    const list = [], w = n + 3;
    for (let i = 0; i < n + 2; i++) for (let j = 0; j < n + 2; j++) { const a = i * w + j, b = a + w; list.push(a, a + 1, b + 1, a, b + 1, b); }
    const buf = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buf); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(list), gl.STATIC_DRAW);
    return { n, buf, count: list.length };
  });
  for (const k in FAR) if (FAR[k] !== k) R.moving[k].far = R.moving[FAR[k]]; for (const k of GUNWARE) if (!/^cut_/.test(k)) R.moving[k].far = R.moving.box; R.moving.sphereFar.far = R.moving.sphereDot; R.moving.sphereFar.least = 0.00005; R.moving.soft.least = 0.001;
  { // Fewer sides when small, plainer shapes for shadows, and none at all for specks: a dot of shadow is 4.5 cm across
    const M = R.moving, dim = { soft: 'box', cyl: 'cylMid', sphere: 'sphereMid', sphereOk: 'sphereMid', sphereMid: 'sphereFar', torus: 'torusFar', torusMid: 'torusFar', capsule: 'cylMid', tyre: 'cylMid', tyreTall: 'cylMid', tyreMid: 'cylMid', tyreTallMid: 'cylMid', tyreThin: 'cylMid', tyreThinMid: 'cylMid', leafy: 'leafyMid' };
    M.sphere.steps = [[0.0016, M.sphereMid], [0.0065, M.sphereOk]]; M.cyl.steps = [[0.0016, M.cylMid]]; M.cyl.thin = true; M.torus.steps = [[0.004, M.torusMid]]; M.torusMid.far = M.torusFar;
    for (const k in M) if (/^rim.*Mid$|^tyre.*Mid$/.test(k)) M[k.slice(0, -3)].steps = [[k[0] === 'r' ? 0.01 : 0.00112, M[k]]];         // from 10 m
    for (const k in dim) for (const l of [M, still, spare]) if (l[k]) l[k].shadeWith({ mesh: vbo[dim[k]] });
    for (const k of ['soft', 'box', 'cyl', 'cylMid', 'cylFar', 'hex', 'sphereMid', 'sphereFar', 'torusMid', 'torusFar']) { const b = M[k]; b.speck = /soft|box/.test(k) ? 0.0036 : 0.0009; b.bit = M[k + 'Bit'] = new Batch(vbo[k], 3000); }
  }
  R.chunks = []; R.simple = Object.fromEntries(Object.entries(FAR).map(([k, v]) => [k, R.moving[v]])); for (const k of GUNWARE) R.simple[k] = /^cut_/.test(k) ? R.moving[k] : R.moving.box;

  R.moteVao = gl.createVertexArray(); gl.bindVertexArray(R.moteVao); buffer(Array.from({ length: 2600 * 3 }, Math.random));
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  R.quadVao = gl.createVertexArray(); gl.bindVertexArray(R.quadVao);
  buffer([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

  R.grains = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, R.grains); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, n, n, 0, gl.RED, gl.UNSIGNED_BYTE, all);
  for (const [k, v] of [['MIN_FILTER', 'LINEAR'], ['MAG_FILTER', 'LINEAR'], ['WRAP_S', 'REPEAT'], ['WRAP_T', 'REPEAT']]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl[v]);
  R.skins = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, R.skins); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 10, gl.RGBA8, SKIN, SKIN, sheet.layers);
  for (const [k, v] of [['MIN_FILTER', 'LINEAR_MIPMAP_LINEAR'], ['MAG_FILTER', 'LINEAR'], ['WRAP_S', 'REPEAT'], ['WRAP_T', 'REPEAT']]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl['TEXTURE_' + k], gl[v]);
  for (let k = 4; k < sheet.layers; k++) { gl.bindTexture(gl.TEXTURE_2D_ARRAY, R.skins); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, k, SKIN, SKIN, 1, gl.RGBA, gl.UNSIGNED_BYTE, painted[k]); yield; }
  gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  R.signTex = gl.createTexture(); R.roadTex = gl.createTexture();
  R.deep = !!gl.getExtension('EXT_color_buffer_float');                        // can it draw light brighter than white?
  R.bare = gl.createSampler(); for (const [k, v] of [['MIN_FILTER', 'NEAREST'], ['MAG_FILTER', 'NEAREST'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE']]) gl.samplerParameteri(R.bare, gl['TEXTURE_' + k], gl[v]);
  gl.bindSampler(8, R.bare);                             // the shadows again, read as plain depths
  yield* tailor();
  at('main shader, finishing'); yield* detailed('main'); made = true; at('ground shader');
  yield* detailed(W && W.city ? 'city' : 'land'); at('done');           // most maps want the second. If a search has already turned up a city, that instead
  while (R.fits !== JSON.stringify(looks)) yield* refit();            // changed while all that was going on
  settled = true;
}

/* Everything that depends on the graphics settings (see looks.js). Only what's different from last time is made again */
let settled = false;                                     // nothing is being made, so a change can start straight away
function refitted() { if (R && settled && R.fits !== JSON.stringify(looks)) { settled = made = false; making = again(); warmUp(); } }
function* again() { while (R.fits !== JSON.stringify(looks)) yield* refit(); at('done'); settled = true; }
function* refit() {
  const from = JSON.stringify(looks), more = lookDefines(); made = false; at('graphics settings'); yield* tailor();
  if (R.defines !== more) {
    R.defines = more; R.asked = {}; R.full = {};         // any still being built are left for the browser to clear up
    if (R.slow) yield* detailed('main');                 // the old ones do until these are ready
    else { const old = []; for (const k in FULL) if (R[k]) { old.push(R[k].p); delete R[k]; } yield* detailed('main'); yield* detailed(W && W.city ? 'city' : 'land'); for (const p of old) gl.deleteProgram(p); }
  }
  R.fits = from; made = true;
}
const shadowMap = (size, old) => {
  if (old) { gl.deleteTexture(old.x); gl.deleteFramebuffer(old.on); }
  const x = gl.createTexture(), on = gl.createFramebuffer(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, x); gl.texStorage2D(gl.TEXTURE_2D, 1, size > 2048 ? gl.DEPTH_COMPONENT16 : gl.DEPTH_COMPONENT24, size, size);       // the big ones take a lot of memory, and 4 mm steps are fine enough
  for (const [k, v] of [['MIN_FILTER', 'LINEAR'], ['MAG_FILTER', 'LINEAR'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE'], ['COMPARE_MODE', 'COMPARE_REF_TO_TEXTURE']]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl[v]);
  gl.bindFramebuffer(gl.FRAMEBUFFER, on); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, x, 0); gl.drawBuffers([gl.NONE]); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { x, on, size };
};
// The light ones: shadow maps, the picture of the surroundings, the grass and the small shaders
function* tailor() {
  quality();
  const size = Math.min(looks.shadow, gl.getParameter(gl.MAX_TEXTURE_SIZE)), round = looks.mirror > 1 ? 512 : 256;
  if (R.near?.size !== size) { R.near = shadowMap(size, R.near); SHADOW = size; R.depth = R.near.x; R.fbo = R.near.on; }
  const wide = looks.reach ? Math.min(size, 4096) : 1; if (R.wide?.size !== wide) R.wide = shadowMap(wide, R.wide);
  if (ROUND !== round || !R.around) {
    // Two pictures of the surroundings, a square for each way you can look: one to reflect while the other's being redrawn
    ROUND = round; for (const x of R.around || []) gl.deleteTexture(x); if (R.roundFbo) { gl.deleteFramebuffer(R.roundFbo); gl.deleteRenderbuffer(R.roundZ); }
    R.around = [0, 1].map(() => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_CUBE_MAP, x); gl.texStorage2D(gl.TEXTURE_CUBE_MAP, Math.log2(ROUND) - 1, R.deep ? gl.R11F_G11F_B10F : gl.RGBA8, ROUND, ROUND); for (const [k, v] of [['MIN_FILTER', 'LINEAR_MIPMAP_LINEAR'], ['MAG_FILTER', 'LINEAR'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE']]) gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl['TEXTURE_' + k], gl[v]); return x; });
    R.roundFbo = gl.createFramebuffer(); R.roundZ = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, R.roundZ); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, ROUND, ROUND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, R.roundFbo); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, R.roundZ); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    R.face = 0; R.roundOf = null;
  }
  { const x = gl.getExtension('EXT_texture_filter_anisotropic'); if (x) { gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D_ARRAY, R.skins); gl.texParameterf(gl.TEXTURE_2D_ARRAY, x.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(Math.max(1, looks.slant), gl.getParameter(x.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); gl.activeTexture(gl.TEXTURE0); } }
  R.lawn.of = null; if (looks.grass > 1) { const [a, b] = looks.grass > 2 ? [12000, 48000] : [3500, 16000]; if (R.lawn.sets[1].cap < b) { R.lawn.sets[0].grow(a); R.lawn.sets[1].grow(b); } }
  const wants = {
    sky: [SKY_VS, SKY_FS, looks.sky > 1 ? '#define FINE\n#define DEEP\n' : looks.sky ? '#define FINE\n' : ''], nook: [FULL_VS, NOOK_FS, looks.nooks > 1 ? `#define TAPS ${looks.nooks > 2 ? 24 : 14}\n${looks.nooks > 2 ? '#define WHOLE\n' : ''}` : ''], even: [FULL_VS, EVEN_FS, ''],
    ...(looks.shafts > 1 && { airy: [FULL_VS, AIRY_FS, `#define STEPS ${looks.shafts > 2 ? 48 : 24}\n${looks.reach ? '#define FARSHADE\n' : ''}`], calm: [FULL_VS, EVEN_FS, '#define AIRY\n'] }), ...(looks.focus && { focus: [FULL_VS, FOCUS_FS, ''] }), ...(looks.blur && { blur: [FULL_VS, BLUR_FS, ''] })
  }, fresh = {}; R.as ||= {};
  for (const k in wants) { const [vs, fs, more] = wants[k]; if (R.as[k] !== more) fresh[k] = program(vs, withDefines(fs, more)); }
  if (Object.keys(fresh).length) { if (R.slow) for (const k in fresh) while (!gl.getProgramParameter(fresh[k].p, R.slow.COMPLETION_STATUS_KHR)) yield true; else yield* reach(marker()); }
  for (const k in fresh) { const p = built(fresh[k]); if (R[k]) gl.deleteProgram(R[k].p); R[k] = p; R.as[k] = wants[k][2]; }
}

/* Where the picture is made before it's shown: at full size with smoothed edges, then plain (so it can be read back), then
   smaller and smaller for the shade and the glare. Made again whenever the window changes size */
let ROUND = 256;
function canvases(w, h) {
  const fine = samples, extra = `${looks.nooks > 2} ${looks.shafts > 1} ${looks.focus || looks.blur}`, T = R.pics; if (T && T.w === w && T.h === h && T.fine === fine && T.extra === extra) return T;       // samples for each dot. All this takes a good deal of the card's memory, and once that's full everything crawls
  if (T) { for (const x of T.tex) gl.deleteTexture(x); for (const x of T.fbo) gl.deleteFramebuffer(x); for (const x of T.rb) gl.deleteRenderbuffer(x); }
  const N = R.pics = { w, h, fine, extra, tex: [], fbo: [], rb: [] }, color = R.deep ? gl.R11F_G11F_B10F : gl.RGBA8, most = Math.min(fine, ...[color, gl.DEPTH_COMPONENT24].map(f => (gl.getInternalformatParameter(gl.RENDERBUFFER, f, gl.SAMPLES) || [0])[0] || 0));
  const pic = (a, b, f, soft) => { const x = gl.createTexture(); N.tex.push(x); gl.bindTexture(gl.TEXTURE_2D, x); gl.texStorage2D(gl.TEXTURE_2D, 1, f, a, b); for (const k of ['MIN', 'MAG']) gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${k}_FILTER`], soft ? gl.LINEAR : gl.NEAREST); for (const k of 'ST') gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_WRAP_' + k], gl.CLAMP_TO_EDGE); return x; };
  const onto = (tex, z) => { const f = gl.createFramebuffer(); N.fbo.push(f); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); if (z) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, z, 0); return f; };
  const f = N.scene = gl.createFramebuffer(); N.fbo.push(f); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  for (const [at, kind] of [[gl.COLOR_ATTACHMENT0, color], [gl.DEPTH_ATTACHMENT, gl.DEPTH_COMPONENT24]]) { const x = gl.createRenderbuffer(); N.rb.push(x); gl.bindRenderbuffer(gl.RENDERBUFFER, x); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, most, kind, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, x); }
  N.flat = pic(w, h, color, true); N.z = pic(w, h, gl.DEPTH_COMPONENT24, false); N.plain = onto(N.flat, N.z);
  N.hw = Math.max(1, w >> 1); N.hh = Math.max(1, h >> 1); if (R.deep) { N.far = pic(N.hw, N.hh, gl.R32F, false); N.farOn = onto(N.far); const big = looks.nooks > 2; N.nw = big ? w : N.hw; N.nh = big ? h : N.hh; N.nook = pic(N.nw, N.nh, gl.RG16F, false); N.nookOn = onto(N.nook); N.even = pic(N.nw, N.nh, gl.RG16F, false); N.evenOn = onto(N.even);
    if (looks.shafts > 1) { N.airy = pic(N.hw, N.hh, gl.RG16F, false); N.airyOn = onto(N.airy); N.calm = pic(N.hw, N.hh, gl.RG16F, true); N.calmOn = onto(N.calm); } if (looks.focus || looks.blur) { N.other = pic(w, h, color, true); N.otherOn = onto(N.other); } }
  N.rays = pic(Math.max(1, w >> 3), Math.max(1, h >> 3), R.deep ? gl.R16F : gl.RGBA8, true); N.raysOn = onto(N.rays); N.glare = []; for (let i = 0, a = w, b = h; i < 6; i++) { a = Math.max(1, a >> 1); b = Math.max(1, b >> 1); const x = pic(a, b, color, true); N.glare.push({ w: a, h: b, x, on: onto(x) }); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); return N;
}
const cover = () => { gl.bindVertexArray(R.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); };
// How far off everything drawn so far is, for whatever needs to know
function measure(N) {
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, N.scene); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, N.plain); gl.blitFramebuffer(0, 0, N.w, N.h, 0, 0, N.w, N.h, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(false); gl.activeTexture(gl.TEXTURE0);
  const u = R.far.u; gl.bindFramebuffer(gl.FRAMEBUFFER, N.farOn); gl.viewport(0, 0, N.hw, N.hh); gl.useProgram(R.far.p); gl.bindTexture(gl.TEXTURE_2D, N.z); gl.uniform1i(u.z, 0); gl.uniform2f(u.k, 0.12, 1600); cover();
  gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.bindTexture(gl.TEXTURE_2D, R.depth);
}
// Darkens the corners and undersides of it
function shadeNooks(N, t, aspect) {
  gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.viewport(0, 0, N.nw, N.nh); gl.bindTexture(gl.TEXTURE_2D, N.z);
  let u = R.nook.u; gl.bindFramebuffer(gl.FRAMEBUFFER, N.nookOn); gl.useProgram(R.nook.p); gl.uniform1i(u.z, 0); gl.uniform1i(u.wide, 5); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, N.far); gl.activeTexture(gl.TEXTURE0); gl.uniform4f(u.k, t * aspect, t, 0.12, 1600); gl.uniform2f(u.px, 1 / N.w, 1 / N.h); cover();
  gl.bindFramebuffer(gl.FRAMEBUFFER, N.evenOn); gl.useProgram(R.even.p); gl.bindTexture(gl.TEXTURE_2D, N.nook); gl.uniform1i(R.even.u.a, 0); cover();
  u = R.shade.u; gl.bindFramebuffer(gl.FRAMEBUFFER, N.scene); gl.viewport(0, 0, N.w, N.h); gl.useProgram(R.shade.p); gl.bindTexture(gl.TEXTURE_2D, N.z); gl.uniform1i(u.z, 0); gl.uniform1i(u.a, 5); gl.uniform2f(u.k, 0.12, 1600); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, N.even); gl.activeTexture(gl.TEXTURE0);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ZERO, gl.SRC_COLOR); cover(); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.bindTexture(gl.TEXTURE_2D, R.depth);
}
// Adds the glare, sets the contrast, and puts it on the screen
// lens: what the settings for the camera need to know, from frame.js
function finish(N, glare, sun, lens) {
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(false); gl.activeTexture(gl.TEXTURE0);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, N.scene); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, N.plain); gl.blitFramebuffer(0, 0, N.w, N.h, 0, 0, N.w, N.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  gl.bindFramebuffer(gl.FRAMEBUFFER, N.scene); gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
  let shown = N.flat; const bind = (p, tex) => { gl.useProgram(p.p); gl.uniform1i(p.u.a, 0); gl.uniform1i(p.u.far, 5); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, N.far); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); return p.u; };
  // Both of these read one picture and write the other, so the result goes back and forth
  if (N.other && looks.blur && R.blur && lens.was) { const v = bind(R.blur, shown); gl.uniformMatrix4fv(v.cam, false, lens.cam); gl.uniformMatrix4fv(v.was, false, lens.was); gl.uniform3fv(v.eye, lens.eye); gl.uniform3f(v.k, lens.t * lens.aspect, lens.t, looks.blur); gl.bindFramebuffer(gl.FRAMEBUFFER, N.otherOn); gl.viewport(0, 0, N.w, N.h); cover(); shown = N.other; }
  if (N.other && looks.focus && R.focus && lens.aim > 0.05) {
    const to = shown === N.flat ? [N.other, N.otherOn] : [N.flat, N.plain], v = bind(R.focus, shown), r = lens.aim * N.h * 0.0035; gl.uniform4f(v.k, lens.at, r, 1 / N.w, 1 / N.h); gl.bindFramebuffer(gl.FRAMEBUFFER, to[1]); gl.viewport(0, 0, N.w, N.h); cover(); shown = to[0];
  }
  let air = null; if (sun && looks.shafts > 1 && N.airy && R.airy) {
    air = N.calm; const v = R.airy.u; gl.useProgram(R.airy.p); gl.uniform1i(v.sm, 0); gl.uniform1i(v.sm2, 9); gl.uniform1i(v.far, 5); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, N.far); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, R.depth);
    gl.uniformMatrix4fv(v.LP, false, lens.LP); if (lens.LP2) gl.uniformMatrix4fv(v.LP2, false, lens.LP2); gl.uniformMatrix4fv(v.cam, false, lens.cam); gl.uniform3fv(v.eye, lens.eye); gl.uniform3fv(v.sun, W.sun); gl.uniform3f(v.k, lens.t * lens.aspect, lens.t, 0.028);
    gl.bindFramebuffer(gl.FRAMEBUFFER, N.airyOn); gl.viewport(0, 0, N.hw, N.hh); cover(); gl.useProgram(R.calm.p); gl.uniform1i(R.calm.u.a, 0); gl.bindTexture(gl.TEXTURE_2D, N.airy); gl.bindFramebuffer(gl.FRAMEBUFFER, N.calmOn); cover();
  }
  const G = N.glare, u = R.glare.u, pass = (from, a, b, to, mode) => { gl.bindFramebuffer(gl.FRAMEBUFFER, to.on); gl.viewport(0, 0, to.w, to.h); gl.bindTexture(gl.TEXTURE_2D, from); gl.uniform3f(u.px, 1 / a, 1 / b, mode); cover(); };
  if (glare) {
    gl.useProgram(R.glare.p); gl.uniform1i(u.a, 0); pass(shown, N.w, N.h, G[0], 1); for (let i = 1; i < G.length; i++) pass(G[i - 1].x, G[i - 1].w, G[i - 1].h, G[i], 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = G.length - 1; i > 0; i--) pass(G[i].x, G[i].w, G[i].h, G[i - 1], -1); gl.disable(gl.BLEND);
  }
  if (sun && !air) { const v = R.rays.u; gl.bindFramebuffer(gl.FRAMEBUFFER, N.raysOn); gl.viewport(0, 0, Math.max(1, N.w >> 3), Math.max(1, N.h >> 3)); gl.useProgram(R.rays.p); gl.uniform1i(v.far, 0); gl.uniform3f(v.sun, sun[0], sun[1], N.w / N.h); gl.bindTexture(gl.TEXTURE_2D, N.far); cover(); }
  const q = R.last.u; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, view.width, view.height); gl.useProgram(R.last.p); gl.uniform3f(q.px, N.w, N.h, Math.max(sharp < 1 ? 0.18 : 0, looks.crisp)); gl.uniform3f(q.taste, looks.corners ? 0.2 : 0, looks.grain ? 0.055 : 0, (performance.now() / 41 | 0) % 97); gl.uniform1f(q.film, looks.tone); gl.uniform1i(q.a, 0); gl.uniform1i(q.b, 1); gl.uniform1f(q.glare, glare); gl.uniform1i(q.rays, 2); gl.uniform3fv(q.beam, W.sunlight.map(v => sun ? v * sun[2] : 0)); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, air || N.rays);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, G[0].x); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, shown); cover();
  gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
}

// Detailed bodies for the cars on this map, nearest first, spread over as many frames as it takes. Until the results are up, and
// once you're playing, only for those near you. Says whether there's more to do
let fitting = null;
function fitBodies(most = mode === 'playing' ? 2 : 12) {
  const until = performance.now() + most;
  if (!fitting) {
    let next = null, least = mode === 'paused' ? 1e9 : 80;
    for (const c of cars) if (!R.moving[c.id + 'Paint']) { const d = hypot(c.x - me.x, c.z - me.z); if (d < least) { least = d; next = c.id; } }
    for (const f of foes) if (TYPES[f.type].steals && !R.moving[truckOf(f) + 'Paint']) { const d = hypot(f.x - me.x, f.z - me.z); if (d < least) { least = d; next = truckOf(f); } }
    if (!next) return false;
    fitting = { id: next, work: bodywork(MODELS[next]), done: {} };
  }
  const F = fitting, send = (kind, data) => { const b = gl.createBuffer(); gl.bindBuffer(kind, b); gl.bufferData(kind, data, gl.STATIC_DRAW); return b; };
  do {
    if (!F.left) { const step = F.work.next(); if (step.done) F.left = Object.entries(step.value).map(([k, v]) => [{ paint: 'Paint', glass: 'Glass', dark: 'Trim' }[k] || k, v]).filter(q => q[1].length); continue; }
    const [part, flat] = F.left.pop(), { corners, list } = indexed(flat, true); gl.bindVertexArray(null);
    F.done[F.id + part] = new Batch({ vbo: send(gl.ARRAY_BUFFER, corners), ibo: send(gl.ELEMENT_ARRAY_BUFFER, list), count: list.length, closed: false }, 48); gl.bindVertexArray(null);
    if (!F.left.length) { F.done[F.id + 'Paint'].shadeWith(R.moving[F.id + 'PaintFar']); Object.assign(R.moving, F.done); fitting = null; return true; }       // all at once, so it's never half a car
  } while (performance.now() < until);
  return true;
}
// Swap in the detailed shaders as each one is ready
function up() {
  fitBodies(); refine();
  for (const k in R.full) if (gl.getProgramParameter(R.full[k].p, R.slow.COMPLETION_STATUS_KHR)) {
    const next = R.full[k]; delete R.full[k];
    try { const p = built(next); gl.deleteProgram(R[k].p); R[k] = p; } catch (e) { console.warn('Keeping the plain shader:', e.message); }
  }
}

function lightMatrix(cx, cz, half = 46, deep = 130) {      // half: how far out it reaches
  const yaw = Math.atan2(W.sun[0], W.sun[2]), pitch = -Math.asin(W.sun[1]);
  const v = rigidInverse(trs(0, 0, 0, yaw, pitch));
  const step = half * 2 / SHADOW;                 // move in whole texels so edges don't shimmer
  const lx = Math.round((v[0] * cx + v[8] * cz) / step) * step, ly = Math.round((v[1] * cx + v[9] * cz) / step) * step, lz = v[2] * cx + v[10] * cz;
  v[12] = -lx; v[13] = -ly; v[14] = -lz;
  return mul(new Float32Array([1 / half, 0, 0, 0, 0, 1 / half, 0, 0, 0, 0, -1 / deep, 0, 0, 0, 0, 1]), v);
}
