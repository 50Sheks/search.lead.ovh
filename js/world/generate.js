/* Turns the search text into a map: roads, layout, waves, ramps and the lie of the land. Also the test map */
'use strict';

let W = null, TYPES = {};
/* Roads. One long winding loop past every building, and a few cuts across it. Worked out as points two metres apart,
   then stamped into a one-metre grid that everything else reads: the ground's height, its paint, and the cars' grip. */
const ROAD = 5.2;                                        // metres from the middle to the edge
function layRoads(w, q, lab) {                              // lab: no tour, just a ring road, or the lines given
  const A = w.arena, dist = (a, b) => hypot(a[0] - b[0], a[1] - b[1]);
  // Somewhere to call at outside each building, by one of its doors. Not in the city, which has its own streets
  let stops = [...w.sites.map(s => { const box = s.grand && !s.R, [x, z] = quarter(s.turn, 0, (box ? s.b : s.r) + ROAD + 4); return [s.x + x, s.z + z, ...(box ? [] : [{ x: s.x, z: s.z, a: s.r * 0.7, b: s.r * 0.7 }])]; }), ...w.pads.map(p => { const [x, z] = quarter(p.turn, 0, q.pick([-1, 1]) * (p.b + 10)); return [p.x + x, p.z + z, p]; })];
  stops.push([w.parked.x + Math.sin(w.parked.yaw) * 42, w.parked.z + Math.cos(w.parked.yaw) * 42]);
  while (stops.length < 5) { const a = q(0, TAU), d = q(0.4, 0.8) * A; stops.push([Math.cos(a) * d, Math.sin(a) * d]); }
  const tour = [stops.pop()];
  while (stops.length) { const at = tour[tour.length - 1]; stops.sort((a, b) => dist(b, at) - dist(a, at)); tour.push(stops.pop()); }
  const n = tour.length;
  for (let pass = 0, better = true; better && pass < 30; pass++) {              // untangle it
    better = false;
    for (let i = 0; i < n - 1; i++) for (let j = i + 2; j < n; j++) {
      const a = tour[i], b = tour[i + 1], c = tour[j], d = tour[(j + 1) % n]; if (d === a) continue;
      if (dist(a, c) + dist(b, d) < dist(a, b) + dist(c, d) - 0.01) { tour.splice(i + 1, j - i, ...tour.slice(i + 1, j + 1).reverse()); better = true; }
    }
  }
  let swing = q.pick([-1, 1]);
  const bends = (a, b) => {                              // S-bends on the way from one to the other
    const l = dist(a, b), m = Math.round(l / 46), out = [a];
    for (let i = 1; i < m; i++) { const t = (i + q(-0.12, 0.12)) / m, o = (swing = -swing) * q(7, 15); out.push([lerp(a[0], b[0], t) - (b[1] - a[1]) / l * o, lerp(a[1], b[1], t) + (b[0] - a[0]) / l * o]); }
    return out;
  };
  // Where the tour doubles back on itself, it goes right round the building instead of trying to turn on the spot
  const calls = tour.map((p, i) => {
    const a = tour[(i + n - 1) % n], b = tour[(i + 1) % n], la = dist(a, p) || 1, lb = dist(b, p) || 1, ux = (a[0] - p[0]) / la, uz = (a[1] - p[1]) / la, vx = (b[0] - p[0]) / lb, vz = (b[1] - p[1]) / lb;
    if (ux * vx + uz * vz < 0.1) return [p];
    let mx = ux + vx, mz = uz + vz; const l = hypot(mx, mz) || 1; mx /= l; mz /= l;
    const r = p[2] ? hypot(p[2].a, p[2].b) + ROAD + 6 : 20, x = p[2] ? p[2].x : p[0] - mx * r, z = p[2] ? p[2].z : p[1] - mz * r, s = mx * uz - mz * ux > 0 ? 1 : -1;
    return [[1, 0], [0.71, -0.71], [0, -1], [-0.71, -0.71], [-1, 0]].map(([e, f]) => [x + (-mz * e * s + mx * f) * r, z + (mx * e * s + mz * f) * r]);
  });
  const lines = w.city && !w.mix ? [] : Array.isArray(lab) ? lab : lab ? [{ loop: true, P: Array.from({ length: 390 }, (_, i) => { const t = i / 390 * TAU, d = 121 + 13 * Math.sin(t * 5); return [Math.cos(t) * d, Math.sin(t) * d]; }) }] : [{ loop: true, via: calls.flatMap((c, i) => [...c.slice(0, -1), ...bends(c[c.length - 1], calls[(i + 1) % n][0])]) }];
  if (!w.city && !lab) {
    const cuts = []; for (let i = 0; i < n; i++) for (let j = i + 3; j < n; j++) if (n - j + i >= 3) cuts.push([dist(tour[i], tour[j]), i, j]);
    const used = new Set(); let left = Math.max(1, Math.round(n / 3.5));
    for (const [l, i, j] of cuts.sort((a, b) => a[0] - b[0])) if (left && l > 40 && l < A && !used.has(i) && !used.has(j)) { used.add(i).add(j); left--; lines.push({ via: [...bends(tour[i], tour[j]), tour[j]] }); }
  }
  const round = [[w.start.x, w.start.z, ROAD + 5], [w.parked.x, w.parked.z, ROAD + 4], ...[-9, 0, 9].map(x => [x, w.sign, ROAD + 5]), ...w.pads.map(p => [p.x, p.z, hypot(p.a, p.b) + ROAD + 3.5]), ...w.sites.filter(s => !s.grand || s.R).map(s => [s.x, s.z, Math.max(s.r + 1.5, s.a ? hypot(s.a, s.b) + 3 : 0) + ROAD + 4]), ...(w.peaks || NONE).map(p => [p.x, p.z, p.r * 0.56 + ROAD])];
  const boxes = w.sites.filter(s => s.grand && !s.R).map(s => ({ x: s.x, z: s.z, X: s.ex + ROAD + 4, Z: s.ez + ROAD + 4 }));       // the long ones, which a circle would waste too much room on
  const count = round.length, RX = new Float64Array(round.map(p => p[0])), RZ = new Float64Array(round.map(p => p[1])), RR = new Float64Array(round.map(p => p[2]));
  for (const o of lab ? [] : lines) {
    if (!o.loop) for (const e of [0, o.via.length - 1]) o.via[e] = [...lines[0].P.reduce((a, b) => dist(b, o.via[e]) < dist(a, o.via[e]) ? b : a)];       // join on to the loop where it ended up
    const V = o.via, m = V.length, at = i => o.loop ? V[(i + m) % m] : V[clamp(i, 0, m - 1)]; let P = [];
    for (let i = 0; i < (o.loop ? m : m - 1); i++) {     // a smooth curve through them all
      const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), k = Math.max(2, Math.ceil(dist(b, c) / 2));
      for (let j = 0; j < k; j++) { const t = j / k; P.push([0, 1].map(e => 0.5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t * t + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t * t * t))); }
    }
    if (!o.loop) P.push([...V[m - 1]]);
    const even = () => {                                 // back to two metres between points
      const src = o.loop ? [...P, P[0]] : P, out = [src[0]]; let need = 2;
      for (let i = 1; i < src.length; i++) { let a = src[i - 1]; const b = src[i]; let l = dist(a, b); while (l >= need) { a = [lerp(a[0], b[0], need / l), lerp(a[1], b[1], need / l)]; out.push(a); l = dist(a, b); need = 2; } need -= l; }
      if (o.loop && dist(out[out.length - 1], out[0]) < 1) out.pop(); else if (!o.loop) out.push(src[src.length - 1]);
      P = out;
    };
    even();
    let clear = null;                                    // for each point: where it was last checked against the buildings, and how far it can move before it could touch one
    for (let pass = 0; pass < 240; pass++) {             // open out anything too tight, and keep off the buildings
      if (pass % 40 === 39) even();
      const N = P.length;
      if (pass % 40 === 0) for (const [x, z, r] of round) for (let i = 0; i < N; i++) {          // anything heading through a building goes round one side of it
        const into = i => hypot(P[(i + N) % N][0] - x, P[(i + N) % N][1] - z) < r; if (!into(i) || (i ? into(i - 1) : o.loop && into(-1))) continue;
        let e = i; while (e - i < N - 2 && (o.loop || e < N - 1) && into(e + 1)) e++; if (e - i < 3) continue;
        const a = P[i], b = P[e % N], l = dist(a, b); if (l < 1) continue; const ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, m = P[((i + e) >> 1) % N], s = (m[0] - x) * -uz + (m[1] - z) * ux >= 0 ? 1 : -1;
        for (let k = i; k <= e; k++) { if (!o.loop && (k === 0 || k === N - 1)) continue; const p = P[k % N], t = clamp((p[0] - x) * ux + (p[1] - z) * uz, -r, r), h = Math.sqrt(r * r - t * t) * s; p[0] = x + ux * t - uz * h; p[1] = z + uz * t + ux * h; }
        i = e;
      }
      if (pass % 40 === 0) for (const b of boxes) for (let i = 0; i < N; i++) {                   // the same for the long ones, by their corners
        const into = i => { const p = P[(i + N) % N]; return Math.abs(p[0] - b.x) < b.X && Math.abs(p[1] - b.z) < b.Z; }; if (!into(i) || (i ? into(i - 1) : o.loop && into(-1))) continue;
        let e = i; while (e - i < N - 2 && (o.loop || e < N - 1) && into(e + 1)) e++; if (e - i < 3) continue;
        const all = 4 * (b.X + b.Z), along = p => { const u = clamp(p[0] - b.x, -b.X, b.X), v = clamp(p[1] - b.z, -b.Z, b.Z), l = b.X - Math.abs(u) < b.Z - Math.abs(v); return l ? u > 0 ? b.Z + v : 3 * b.Z + 2 * b.X - v : v > 0 ? 2 * b.Z + b.X - u : 4 * b.Z + 3 * b.X + u; };
        const at = t => { t = (t % all + all) % all; if (t < 2 * b.Z) return [b.X, t - b.Z]; t -= 2 * b.Z; if (t < 2 * b.X) return [b.X - t, b.Z]; t -= 2 * b.X; if (t < 2 * b.Z) return [-b.X, b.Z - t]; return [t - 2 * b.Z - b.X, -b.Z]; };
        const from = along(P[i]); let go = along(P[e % N]) - from; if (go > all / 2) go -= all; if (go < -all / 2) go += all;
        for (let k = i; k <= e; k++) { if (!o.loop && (k === 0 || k === N - 1)) continue; const [u, v] = at(from + go * (k - i) / (e - i)), p = P[k % N]; p[0] = b.x + u; p[1] = b.z + v; } i = e;
      }
      if (pass % 40 === 0 || pass % 40 === 39) clear = new Float64Array(N * 3);
      for (let i = 0; i < N; i++) {
        if (!o.loop && (i === 0 || i === N - 1)) continue;
        const p = P[i], a = P[(i + N - 1) % N], b = P[(i + 1) % N], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
        if ((mx - p[0]) ** 2 + (mz - p[1]) ** 2 > 0.105 ** 2) { p[0] += (mx - p[0]) * 0.6; p[1] += (mz - p[1]) * 0.6; }       // tighter than about 19 m
        let px = p[0], pz = p[1]; const ease = pass > 180 ? 2.3 : 0, c = i * 3;
        if ((px - clear[c]) ** 2 + (pz - clear[c + 1]) ** 2 >= clear[c + 2]) {
        for (let k = 0; k < count; k++) { const r = RR[k] - ease, dx = px - RX[k]; if (dx >= r || dx <= -r) continue; const dz = pz - RZ[k], d2 = dx * dx + dz * dz; if (d2 < r * r) { const d = Math.sqrt(d2) || 0.01; px = RX[k] + dx / d * r; pz = RZ[k] + dz / d * r; } }
        for (const b of boxes) { const u = px - b.x, v = pz - b.z, X = b.X - ease, Z = b.Z - ease; if (Math.abs(u) < X && Math.abs(v) < Z) { if (X - Math.abs(u) < Z - Math.abs(v)) px = b.x + Math.sign(u) * X; else pz = b.z + Math.sign(v) * Z; } }
        let free = 1e9; for (let k = 0; k < count; k++) { const dx = px - RX[k], dz = pz - RZ[k]; free = Math.min(free, Math.sqrt(dx * dx + dz * dz) - RR[k]); } for (const b of boxes) free = Math.min(free, Math.max(Math.abs(px - b.x) - b.X, Math.abs(pz - b.z) - b.Z));
        clear[c] = px; clear[c + 1] = pz; clear[c + 2] = free > 1e-6 ? free * free * 0.9999 : 0; p[0] = px; p[1] = pz;
        }
        const far = hypot(px, pz); if (far > A - 5.5) { p[0] *= (A - 5.5) / far; p[1] *= (A - 5.5) / far; }
      }
    }
    o.P = P;
  }
  // Into the grid: metres to the middle, the same with a side to it, where the dashes go, and how hard it's bending
  const size = 2 * Math.ceil(A + 6), O = size / 2, near = new Float32Array(size * size).fill(99), paint = new Float32Array(size * size * 4);
  paint[0] = paint[1] = 99; for (let n = 4; n < paint.length; n *= 2) paint.copyWithin(n, 0, n);        // 99, 99, 0, 0 all the way along
  const flat = lines.map(o => new Float64Array(o.P.flat()));
  lines.forEach((o, li) => {
    const P = o.P, N = P.length, segs = o.loop ? N : N - 1, get = i => o.loop ? P[(i + N) % N] : P[clamp(i, 0, N - 1)], dashes = o.loop ? Math.round(N * 2 / 6) / (N * 2) : 1 / 6;
    o.bend = P.map((p, i) => { const a = get(i - 3), b = get(i + 3), t = Math.atan2(p[0] - a[0], p[1] - a[1]), u = Math.atan2(b[0] - p[0], b[1] - p[1]); return clamp(Math.atan2(Math.sin(u - t), Math.cos(u - t)) / 6 * 20, -1, 1); });       // 1 = a 20 m bend
    o.meets = P.map((p, i) => lines.some((e, lj) => { const F = flat[lj]; for (let j = 0, m = e.P.length; j < m; j += 2) { const x = F[j * 2] - p[0]; if (x > 13 || x < -13) continue; const z = F[j * 2 + 1] - p[1]; if (x * x + z * z > 169) continue; const k = Math.abs(i - j); if (lj !== li || Math.min(k, o.loop ? N - k : k) >= 24) return true; } return false; }));
    for (let i = 0; i < segs; i++) {
      const a = P[i], b = P[(i + 1) % N], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1, l = Math.sqrt(l2), R = 20;
      for (let gz = Math.max(0, Math.floor(a[1] + O - R)), z1 = Math.min(size - 1, Math.ceil(a[1] + O + R)); gz <= z1; gz++) for (let gx = Math.max(0, Math.floor(a[0] + O - R)), x1 = Math.min(size - 1, Math.ceil(a[0] + O + R)); gx <= x1; gx++) {
        const x = gx + 0.5 - O - a[0], z = gz + 0.5 - O - a[1], t = clamp((x * dx + z * dz) / l2, 0, 1), ex = x - dx * t, ez = z - dz * t, d2 = ex * ex + ez * ez, id = gz * size + gx;
        if (d2 >= near[id] * near[id]) continue; const d = Math.sqrt(d2);
        near[id] = d; const k = id * 4; paint[k] = d; paint[k + 1] = d * (x * dz - z * dx > 0 ? 1 : -1); paint[k + 2] = Math.sin((i * 2 + t * l) * dashes * TAU); paint[k + 3] = o.meets[i] ? 4 : o.bend[i];
      }
    }
  });
  const read = (from, x, z) => {                         // smoothly between grid points
    const u = x + O - 0.5, v = z + O - 0.5, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= size - 1 || j >= size - 1) return 99;
    const a = u - i, b = v - j, k = j * size + i; return (from[k] * (1 - a) + from[k + 1] * a) * (1 - b) + (from[k + size] * (1 - a) + from[k + size + 1] * a) * b;
  };
  return { lines, size, paint, high: null, gap: (x, z) => read(near, x, z), height(x, z) { return read(this.high, x, z); } };
}
// Level the ground along the roads: each spot takes the average height of the road round about, so slopes ease and junctions meet
function levelRoads() {
  const { lines, size } = W.roads, O = size / 2, sum = new Float32Array(size * size), high = new Float32Array(size * size), R = 17;
  W.roads.high = null;
  for (const { P } of lines) for (let i = 0; i < P.length; i += 2) {
    const [x, z] = P[i], h = Math.max(terrain(x, z), W.wet + 0.7);
    for (let gz = Math.max(0, Math.floor(z + O - R)), z1 = Math.min(size - 1, Math.ceil(z + O + R)); gz <= z1; gz++) for (let gx = Math.max(0, Math.floor(x + O - R)), x1 = Math.min(size - 1, Math.ceil(x + O + R)); gx <= x1; gx++) {
      const d2 = ((gx + 0.5 - O - x) ** 2 + (gz + 0.5 - O - z) ** 2) / (R * R); if (d2 >= 1) continue;
      const k = (1 - d2) ** 4 + 1e-5, id = gz * size + gx; sum[id] += k; high[id] += k * h;
    }
  }
  for (let i = 0; i < sum.length; i++) if (sum[i]) high[i] /= sum[i];
  W.roads.high = high;
}
const TEST_MAP = 'dannygfromsmethwick';                  // search for this and you get the test map
// only: a biome to use whatever the words say. plan: a multiplayer map from data/arenas.js, laid out by world/arenas.js
function makeWorld(query, only, plan) {
  const key = query.toLowerCase().replace(/\s+/g, ' ').trim(), lab = !plan && !only && key.replace(/ /g, '') === TEST_MAP, on = part => rngOf(key + '|' + part);
  const g = on('ground'), a = on('sky'), gear = on('gear'), lay = on('biome'), rolled = lay.pick(Object.keys(BIOMES));
  const said = Object.keys(BIOMES).filter(q => BIOMES[q].words.test(key)), mixed = !only && !plan && !lab && (MIXED.words.test(key) || ['city', 'forest', 'desert'].filter(q => said.includes(q)).length > 1 || !said.length && on('mixed').chance(1 / 6));        // everything on one map: ask for it, or for two of the places on it, or get lucky
  const biome = mixed ? 'mix' : only || plan?.biome || (lab ? 'arctic' : '') || said[0] || rolled, B = mixed ? MIXED : BIOMES[biome], native = biome !== 'arctic';
  const skyName = plan ? plan.sky : lab ? 'Midday' : a.pick(B.skies), k = SKIES[skyName], shade = a(0.94, 1.05);
  const turn = a(0, TAU), lift = a(0.3, 0.72);
  // One roll decides how random the place is. The wilder it is, the bigger and the more mixed: 330 m across at 0, 900 m at 1
  const chaos = lab || only || plan ? 0 : mixed ? 0.6 : on('size')(0, 1);
  const w = {
    query, key, chaos, biome, B, city: (mixed || biome === 'city') && !plan?.plain ? { every: 46, half: 7, path: 3 } : null, dust: B.dust, arena: plan ? plan.arena : mixed ? CORNERS.arena : lab || only ? 150 : Math.round(165 + 285 * chaos), gravity: g(16, 22), layout: g.pick(Object.keys(LAYOUTS)),
    skyName, fog: k[0].map(v => v * shade * 0.94), hor: k[1].map(v => v * shade), zen: k[2].map(v => v * 0.86), sunlight: k[3].map((v, i) => v * [1.5, 1.36, 1.2][i]), low: k[4].map((v, i) => v * [0.66, 0.7, 0.8][i]), high: k[5].map((v, i) => v * [0.74, 0.79, 0.88][i]), stars: k[6],       // strong warm sun, cool shadows
    haze: 0.0095 * k[7] ** 0.6 * a(0.85, 1.18) * config.fog * (lab ? 0.5 : plan ? 1 : 0.85), mist: lab ? 0 : clamp(0.5 * k[7], 0.34, 0.7), clouds: clamp(0.35 + 0.35 * k[7], 0.5, 1), motes: Math.round(2600 * clamp(k[8] * a(0.6, 1.4), 0.1, 1)), wind: a(-3, 3),
    sun: [Math.sin(turn) * Math.cos(lift), Math.sin(lift), Math.cos(turn) * Math.cos(lift)],
    aurora: hsl(a(0, 1), 0.65, 0.3).map(v => v * (k[6] ? a(0.3, 1.2) : 0)),
    tint: hsl(a(0, 1), 1, 0.965), block: hsl(g(0.47, 0.68), g(0.35, 0.7), g(0.55, 0.72)), leaf: hsl(g.chance(0.75) ? g(0.38, 0.55) : g(0, 1), 0.38, g(0.16, 0.26)),
    flora: g.pick(B.flora),
    paint: gear.pick(PAINTS), saber: hsl(gear(0, 1), 1, 0.6), stock: hsl(gear(0, 1), gear(0.1, 0.55), gear(0.55, 0.85)),
    wave: [g(0.12, 0.6), g(0.07, 0.14), g(0.07, 0.14), g(0, TAU), g(0, TAU), g(0, TAU)],
    rim: [g(16, 36), g(48, 80), g.int(7, 15), g.int(18, 31), g(0, TAU)],
    ramps: [], hills: [], dens: [], zones: [], sites: [], towns: [], ranges: []
  };

  w.ground = B.ground.map((v, i) => v * w.tint[i]); w.alt = B.alt.map((v, i) => v * w.tint[i]);
  if (native) {
    w.block = lay.pick(B.blocks).map(v => v * lay(0.9, 1.1)); w.aurora = [0, 0, 0]; w.wind *= B.motes[3];
    w.leaf = skyName === 'Autumn' ? hsl(lay(0.04, 0.12), 0.75, 0.38) : hsl(lay(B.leaf[0], B.leaf[1]), B.leaf[2], B.leaf[3]);
    if (w.city && !mixed) { w.wave[0] = 0.04; w.rim[0] = 7; }      // flat, and nothing but skyline past the edge
    if (B.wet) w.wave[0] = Math.max(0.5, w.wave[0]);      // dips deep enough to hold water
  }
  w.motes = Math.round(w.motes * B.motes[0]); w.wet = B.wet ? -w.wave[0] * 0.42 : -1e6;
  if (mixed) planCorners(w, on('corners'));
  /* Where things go. `keep` holds circles that have to stay clear. */
  const A = w.arena, side = g.chance(0.5) ? 1 : -1, vary = (a, b) => lerp((a + b) / 2, g(a, b), chaos);
  // The dome: its radius and height, and how high the glass is over any spot
  w.dome = plan && !plan.big ? { r: A + 0.9, h: Math.max(44, A * 0.85) } : { r: A + 5, h: Math.max(75, A * 0.5) }; w.lid = (x, z) => w.dome.h * Math.sqrt(Math.max(0, 1 - (x * x + z * z) / w.dome.r ** 2));
  const mix = Object.keys(LAYOUTS), plans = [w.layout]; for (let n = Math.round(chaos * mix.length); n > 0 && mix.length; n--) plans.push(g.take(mix));
  w.start = { x: 0, z: 20 };
  w.sign = -g.int(22, 34);
  w.parked = { x: side * 4.4, z: w.start.z - 7.2, yaw: w.city ? 0 : side * 0.75 };
  // City streets run along every multiple of `every` metres: the nearest one, and the middle of the block between them
  const E = w.city ? w.city.every : 1, street = v => Math.round(v / E) * E, inner = v => (Math.floor(v / E) + 0.5) * E;
  const keep = [{ ...w.start, r: 6 }, { x: w.parked.x, z: w.parked.z, r: 4.5 }, ...[-9, 0, 9].map(x => ({ x, z: w.sign, r: 6 }))];
  for (let u = 7; u <= 35; u += 7) keep.push({ x: w.parked.x + Math.sin(w.parked.yaw) * u, z: w.parked.z + Math.cos(w.parked.yaw) * u, r: 4.5 });     // room to pull away
  let gap = () => 99;                                    // metres to the middle of the nearest road
  const street0 = (x, z) => inTown(x, z, w), stray = (x, z, r) => mixed && (street0(x, z) !== (Math.max(Math.abs(x), Math.abs(z)) < CORNERS.city + r) || landAt(x, z, w) === 'coast' && seaward(x, z, w.mix) > CORNERS.front - 3);       // half in the city and half out, or on the seafront, which has its own plan
  const clear = (x, z, r) => gap(x, z) > Math.min(19, r + ROAD + 0.8) && keep.every(q => (q.ex ? hypot(Math.max(0, Math.abs(q.x - x) - q.ex), Math.max(0, Math.abs(q.z - z) - q.ez)) : hypot(q.x - x, q.z - z) - q.r) > r);
  const middle = [...keep], open = (x, z, r) => middle.every(q => hypot(q.x - x, q.z - z) > q.r + r);
  const spot = far => { const d = Math.sqrt(g(0, 1)) * far, q = g(0, TAU); return [Math.cos(q) * d, Math.sin(q) * d]; };
  w.loot = []; w.pads = [];
  if (mixed) { w.roads = layRoads(w, on('roads'), cornerRoads(w, on('ways'))); gap = w.roads.gap; }       // this one's roads come first, and everything else keeps off them
  // Buildings you can go inside, on levelled ground. a and b are half the width and depth, before turning.
  const sights = on('landmarks'); if (!only && !lab && !plan) {
    if (!mixed) w.sites = planGrand(w, on('grand')); if (!w.city) { planTowns(w, on('towns')); planPeaks(w, on('peaks')); } w.sites = [...w.sites, ...planSites(w, sights, inner)];
    for (const p of w.peaks || NONE) { w.hills.push(p); keep.push({ x: p.x, z: p.z, r: p.r * 0.56 }); }
  }
  w.crag = { tropics: [0.27, 0.235, 0.22], desert: [0.52, 0.27, 0.17], forest: [0.4, 0.4, 0.39], arctic: [0.4, 0.44, 0.5] }[biome] || [0.42, 0.39, 0.35];       // the mountains' rock
  w.tops = w.peaks?.length && !mixed ? { arctic: [0.3, 0.42], desert: [0.34, 9], tropics: [0.22, 9] }[biome]?.map(v => v * w.peaks[0].h) || [w.peaks[0].h * 0.42, w.peaks[0].h * 0.68] : [1e6, 1e6];       // how high up the bare rock starts, and the snow
  for (const s of w.sites) { keep.push({ x: s.x, z: s.z, r: s.r, ...(s.grand && !s.R ? { ex: s.ex + 2, ez: s.ez + 2 } : {}) }); w.loot.push(...siteLoot(s, sights)); }
  const plot = on('blocks');
  for (let n = Math.max(4, Math.round(A * A / (w.city ? 6000 : 7000))), t = 0; n > 0 && t < 5000; t++) {
    const a = plot(6.6, 8.6), b = plot(6.4, 8), turn = plot.int(0, 3), R = hypot(a, b), home = w.towns.length && t < 4500 ? plot.pick(w.towns) : null, near = !home && !w.pads.length && t < 900, q = plot(0, TAU), d = home ? Math.sqrt(plot(0, 1)) * home.r * (t < 2500 ? 0.95 : 1.2) : near ? plot(26, 62) : Math.sqrt(plot(0, 1)) * (A - R - 17); let x = (home || (near ? w.start : { x: 0 })).x + Math.cos(q) * d, z = (home || (near ? w.start : { z: 0 })).z + Math.sin(q) * d; if (street0(x, z)) { x = inner(x); z = inner(z); }
    if (hypot(x, z) > A - R - 17 || stray(x, z, R + 3) || !clear(x, z, R + 1) || w.pads.some(o => hypot(o.x - x, o.z - z) < R + 31) || (!street0(x, z) && w.sites.some(s => s.grand ? siteGap(s, x, z) < R + 14 : hypot(s.x - x, s.z - z) < Math.max(s.r, s.a ? hypot(s.a, s.b) : 0) + R + 18)) || (Math.abs(x) < R + 9 && z < w.start.z && z > w.sign - 12)) continue;
    const pad = { x, z, a, b, turn, ex: turn % 2 ? b : a, ez: turn % 2 ? a : b, storeys: street0(x, z) ? plot.int(3, 5) : plot.int(2, 4), y: null, look: plot(0, 1) };
    w.pads.push(pad); keep.push({ x, z, r: R + 2 }); n--;
    // The higher you climb, the better the pickings
    for (let k = 1; k <= pad.storeys; k++) {
      const [ox, oz] = quarter(turn, plot(0.5, a - 1.8), plot(-b + 1.9, b - 1.9));
      w.loot.push({ x: x + ox, z: z + oz, pad, level: k, golden: k === pad.storeys });
    }
  }
  // Once in a while a tight corner leaves a road clipping something, so it's laid again
  const way = on('roads'), hit = p => { const a = p.ex || p.r, b = p.ez || p.r; if (p.R || !p.a) return w.roads.gap(p.x, p.z) < (p.R ? p.R * 1.16 : p.r) + ROAD; const n = Math.max(4, Math.ceil(a / 5)), m = Math.max(4, Math.ceil(b / 5)); for (let i = -n; i <= n; i++) for (let j = -m; j <= m; j++) if (w.roads.gap(p.x + a * i / n, p.z + b * j / m) < ROAD + 0.6) return true; return false; };
  for (let t = 0; t < 3 && !mixed; t++) { w.roads = layRoads(w, way, plan ? arenaRoads(plan.id) : lab); if (w.city || lab || plan || ![...w.pads, ...w.sites].some(hit)) break; }
  gap = w.roads.gap;
  // Districts, each with its own layout; the one you start in gives the map its name
  w.townAt = (x, z, more = 0) => w.towns.find(t => hypot(t.x - x, t.z - z) < t.r + more);
  w.zones.push({ x: 0, z: 0, r: 48, layout: w.layout });
  for (let n = Math.round(A * A / 5400 * vary(0.8, 1.25)), t = 0; n > 0 && t < 900; t++) {
    const R = g(30, 58), [x, z] = spot(A - R - 4);
    if (w.zones.some(o => hypot(o.x - x, o.z - z) < (o.r + R) * 0.9) || w.townAt(x, z, R * 0.7) || stray(x, z, R * 0.6)) continue;
    w.zones.push({ x, z, r: R, layout: g.pick(plans) }); n--;
  }
  if (native) w.zones.forEach((o, i) => { const own = { forest: 'forest', city: 'city' }[biome]; if (own && (w.city || !i || lay.chance(0.6))) o.layout = own; if (mixed) o.layout = { city: 'city', forest: 'forest' }[landAt(o.x, o.z, w)] || o.layout; });
  if (native) w.layout = w.zones[0].layout;
  for (const t of w.towns) w.zones.push({ ...t, layout: 'town' });
  for (let n = Math.round(A * A / 3400 * g(0.8, 1.3)), t = 0; n > 0 && t < 3000; t++) {
    let [x, z] = spot(A - 8), q = g(0, TAU); if (w.towns.length && t % 10 < (mixed ? 2 : 7)) { const o = g.pick(w.towns), [a, b] = spot(o.r + 8); x = o.x + a; z = o.z + b; }        // most of them are in the towns
    if (hypot(x, z) > A - 8 || stray(x, z, 9)) continue;
    if (street0(x, z)) { const a = x > inner(x) ? 1 : -1; x = inner(x) + a * 9.5; z = inner(z) + (z > inner(z) ? 9.5 : -9.5); q = a * Math.PI / 2; }     // on a corner, facing the street
    const mx = x + Math.sin(q) * 4.6, mz = z + Math.cos(q) * 4.6;
    if (!clear(x, z, 4) || hypot(mx - w.start.x, mz - w.start.z) < 24 || w.dens.some(o => hypot(o.hx - x, o.hz - z) < (w.towns.length ? 21 : 30))) continue;
    w.dens.push({ hx: x, hz: z, x: mx, z: mz });
    keep.push({ x, z, r: 3.5 }, { x: mx, z: mz, r: 4 }); n--;
  }
  // Ramps come in sizes; `m` scales the whole thing
  for (let n = Math.round(A * A / 5200 * vary(0.7, 1.4)), t = 0; n > 0 && t < 4000; t++) {
    const near = w.ramps.length < 2; let m = near ? 1 : g.chance(0.35) ? g(1.7, 2.6) : g(1, 1.5), [x, z] = spot(near ? 46 : A - 30), dir = g(0, TAU);
    if (stray(x, z, 12 * m)) continue;
    if (street0(x, z)) { m = Math.min(m, 1.6); if (dir % Math.PI < Math.PI / 2) { x = street(x); dir = dir < Math.PI ? 0 : Math.PI; } else { z = street(z); dir = dir < Math.PI ? Math.PI / 2 : -Math.PI / 2; } }
    const dx = Math.sin(dir), dz = Math.cos(dir);
    const at = (u, r) => { const px = x + dx * u * m, pz = z + dz * u * m; return hypot(px, pz) < A - 6 && clear(px, pz, r * m); };
    if (w.townAt(x, z, 4) && !near) continue;
    if (!at(-3, 5) || !at(-11, 2.5) || !at(8, 4) || !at(16, 3)) continue;
    w.ramps.push({ x, z, dx, dz, m, h: g(1.4, 1.9) * m });
    for (const [u, r] of [[-3, 4.5], [-10, 3], [8, 4], [16, 3]]) keep.push({ x: x + dx * u * m, z: z + dz * u * m, r: r * m });
    n--;
  }
  // The big ones stand together as mountains, spaced so that slopes don't pile up
  for (const o of w.ranges) for (let n = w.peaks?.length ? 4 : 7, t = 0; n > 0 && t < 160; t++) {
    const h = g(5, 8 + 4 * chaos), R = h * g(6, 7.5) + 10, [a, b] = spot(o.r), x = o.x + a, z = o.z + b;
    if (mixed && stray(x, z, R * 0.8)) continue;
    if (hypot(x, z) > A - 6 || !open(x, z, R * 0.9) || w.townAt(x, z, R * 0.7) || w.sites.some(s => siteGap(s, x, z) < R * 0.8) || w.hills.some(k => hypot(k.x - x, k.z - z) < (k.r + R) * 0.42)) continue;
    w.hills.push({ x, z, h, r: R, up: true }); n--;
  }
  for (let n = w.city && !mixed ? 0 : Math.round(A * A / 3000 * vary(0.6, 1.4)), t = 0; n > 0 && t < 3000; t++) {
    const big = g.chance(0.25), h = big ? g(2.5, 5) : g(0.6, 1.8), R = big ? h * g(6.5, 9) + 12 : 5 + h * g(7, 9), [x, z] = spot(A - R * 0.6);
    if (mixed && (landAt(x, z, w) === 'coast' || street0(x, z) || stray(x, z, R) || seaward(x, z, w.mix) > 150)) continue;
    if (w.townAt(x, z, R * 0.7) || w.hills.some(o => o.up && hypot(o.x - x, o.z - z) < o.r * 0.7 + R * 0.4)) continue;
    if (open(x, z, R) && w.sites.every(s => siteGap(s, x, z) > R * 0.8)) { w.hills.push({ x, z, h, r: R }); n--; }
  }
  if (mixed) planSeafront(w, keep);
  w.clear = clear; w.offRoad = (x, z, hx, hz) => { for (let i = Math.ceil(hx / 2), u = -i; u <= i; u++) for (let j = Math.ceil(hz / 2), v = -j; v <= j; v++) if (gap(x + u / i * hx, z + v / j * hz) < ROAD + 0.8) return false; return true; };
  w.fits = (x, z, hx, hz) => w.offRoad(x, z, hx, hz) && hypot(Math.abs(x) + hx, Math.abs(z) + hz) < A - 5 && keep.every(q => hypot(Math.max(0, Math.abs(q.x - x) - hx - (q.ex || 0)), Math.max(0, Math.abs(q.z - z) - hz - (q.ez || 0))) > (q.ex ? 0 : q.r));
  /* Chests go where you'd look for them: three unloaded behind the car you start with, then against the walls of buildings,
     on the doorstep of the locals, at the landmarks, and up on the mountain tops. */
  const arm = on('guns'), peaks = w.hills.filter(h => h.up && !h.crater), S = Math.sin(w.parked.yaw), C = Math.cos(w.parked.yaw);
  for (const i of [-1, 0, 1]) { const x = w.parked.x - S * 5.2 + C * i * 2.3, z = w.parked.z - C * 5.2 - S * i * 2.3; w.loot.push({ x, z }); keep.push({ x, z, r: 1.8 }); }
  const beside = (o, a, b, off) => { const side = arm.int(0, 3), u = arm(0.42, 0.85) * arm.pick([-1, 1]); return side < 2 ? [o.x + (side ? 1 : -1) * (a + off), o.z + u * b] : [o.x + u * a, o.z + (side - 2 ? 1 : -1) * (b + off)]; };
  const nook = {                                         // each gives a place to try
    pad() { const p = arm.pick(w.pads); return beside(p, p.ex, p.ez, 1.7); },
    den() { const o = arm.pick(w.dens), k = arm.pick([-1, 1]), x = o.x - o.hx, z = o.z - o.hz, l = hypot(x, z) || 1; return [o.hx + (x * 0.5 - z * k * 3.9) / l, o.hz + (z * 0.5 + x * k * 3.9) / l]; },
    site() { const s = arm.pick(w.sites); if (s.R || !s.a) { const a = arm(0, TAU), d = s.R ? s.flat + 1.6 : arm(7, 21); return [s.x + Math.cos(a) * d, s.z + Math.sin(a) * d]; } return beside(s, s.ex, s.ez, 1.5); },
    peak() { const h = arm.pick(peaks); return [h.x + arm(-3, 3), h.z + arm(-3, 3)]; }
  };
  const ways = [...(w.pads.length ? ['pad', 'pad', 'pad'] : []), ...(w.dens.length ? ['den', 'den'] : []), ...(w.sites.length ? ['site', 'site', 'site'] : []), ...(peaks.length ? ['peak'] : [])];
  const hide = (n, apart, golden, from) => {
    for (let t = 0; n > 0 && t < 2500 && ways.length; t++) {
      const kind = arm.pick(ways), [x, z] = nook[kind](), d = hypot(x - w.start.x, z - w.start.z);
      if (hypot(x, z) > A - 7 || gap(x, z) < (w.city && !mixed ? 0 : ROAD + 2) || d < from || w.loot.some(o => hypot(o.x - x, o.z - z) < apart)) continue;
      w.loot.push({ x, z, ...(golden ? { golden: true } : {}) }); keep.push({ x, z, r: 1.8 }); n--;
    }
  };
  hide(1, 5, true, 18); hide(Math.round(A * A / 9000), 12, true, 45); hide(Math.round(A * A / 3400), 9, false, 22);
  for (let i = w.towns.length ? Math.round(A * A / 9000) + 3 : 0; i > 0; i--) w.loot.push({ porch: arm(0, 1) });         // and outside people's front doors, once the houses are up
  // What smokes and booze you've got, different every time
  const v = on('vices'), any = list => list[Math.floor(Math.random() * list.length)];
  w.ciggies = any(['Lights', 'Golds', 'Menthols', 'Kings', 'Reds', 'Superkings']); w.booze = any(['Vodka', 'Rum', 'Lager', 'Gin', 'Whisky', 'Cider', 'Moonshine', 'Tequila', 'Brandy', 'Absinthe']);
  w.glass = hsl(v(0, 1), v(0.4, 0.8), v(0.3, 0.5)); w.packet = hsl(v(0, 1), 0.7, 0.45);
  // The garage: parked anywhere, and the more powerful the rarer. Any of them can be the one you start beside.
  const lot = on('garage'), newCar = () => painted({ id: rollCar(() => lot(0, 1), w.cars), paint: lot.pick(PAINTS) });
  w.cars = []; Object.assign(w.parked, newCar()); w.paint = w.parked.paint; w.cars.push(w.parked);
  for (let n = Math.max(20, Math.round(A * A / 7000)), t = 0; n > 0 && t < 3000; t++) {
    const near = w.cars.length < 3, home = w.towns.length && t % 5 < 3 ? lot.pick(w.towns) : null, d = home ? Math.sqrt(lot(0, 1)) * (home.r + 10) : near ? lot(35, 80) : Math.sqrt(lot(0, 1)) * (A - 14), q = lot(0, TAU); let x = (home ? home.x : 0) + Math.cos(q) * d, z = (home ? home.z : 0) + Math.sin(q) * d, yaw = lot(0, TAU); if (hypot(x, z) > A - 14 || stray(x, z, 6)) continue;
    if (street0(x, z)) { const k = yaw < Math.PI ? 1 : -1; if (yaw % Math.PI < Math.PI / 2) { x = street(x) + k * 5.4; yaw = k > 0 ? 0 : Math.PI; } else { z = street(z) + k * 5.4; yaw = k * -Math.PI / 2; } }     // parked at the kerb
    if (!clear(x, z, 3.5) || w.cars.some(o => hypot(o.x - x, o.z - z) < (home ? 15 : 25))) continue;
    w.cars.push({ x, z, yaw, ...newCar() }); keep.push({ x, z, r: 3.8 }, { x: x + Math.sin(yaw) * 7, z: z + Math.cos(yaw) * 7, r: 3 }); n--;
  }
  // A few in the multi-storey as well, on the decks and the roof
  for (const o of w.sites) if (o.kind === 'carpark') for (const [k, i] of [[1, 1], [1, 4], [2, 3], [3, 1], [3, 4]]) { const [x, z] = quarter(o.turn, -8.8, -6.5 + i * 2.6); w.cars.push({ x: o.x + x, z: o.z + z, yaw: (o.turn + 1) * Math.PI / 2, deck: o.deck, down: (PARK.decks - k) * PARK.floor, ...newCar() }); }
  // Look-up squares, so finding the height somewhere only checks the hills and ramps nearby
  w.cells = new Map();
  const note = (o, x, z, reach, list) => {
    for (let i = Math.floor((x - reach) / 32); i <= Math.floor((x + reach) / 32); i++) for (let j = Math.floor((z - reach) / 32); j <= Math.floor((z + reach) / 32); j++) {
      const id = i * 4096 + j; if (!w.cells.has(id)) w.cells.set(id, { hills: [], ramps: [], pads: [], sites: [] });
      w.cells.get(id)[list].push(o);
    }
  };
  for (const h of w.hills) note(h, h.x, h.z, h.r, 'hills');
  for (const k of w.ramps) note(k, k.x, k.z, 9 * k.m, 'ramps');
  for (const p of w.pads) note(p, p.x, p.z, Math.max(p.a, p.b) + 9, 'pads');
  for (const s of w.sites) note(s, s.x, s.z, (s.R ? s.flat : Math.max(s.a, s.b)) + s.ease, 'sites');

  /* Who lives here */
  const e = on('penguins'), types = {}, moods = [...MOODS], kinds = Object.keys(KINDS), species = [];
  const look = big => ({ coat: e.chance(0.6) ? hsl(e(0.55, 0.7), 0.35, e(0.1, 0.17)) : hsl(e(0, 1), e(0.35, 0.6), e(0.16, 0.34)), belly: hsl(e(0, 1), 0.7, e(0.9, 0.98)),
    scarf: hsl(e(0, 1), 0.8, e(0.45, 0.6)), hat: big ? 'crown' : e.pick(HATS) });
  const count = lab ? 5 : e.int(3, 6);
  if (!native) for (let i = 0; i < count; i++) {
    const kind = lab ? kinds[i] : i < 2 ? e.pick(kinds) : e.pick(kinds.filter(q => species.filter(o => o.kind === q).length < 2)), K = KINDS[kind], scale = e(0.7, 1.4);
    const sp = { id: 's' + i, kind, body: 'penguin', ...FRAME.penguin, does: K.does, name: `${e.take(moods)} ${K.noun}`, scale, hp: Math.round(100 * scale ** 1.4 * e(0.85, 1.15)), speed: K.speed * (1.25 - scale * 0.25) * e(0.85, 1.2),
      dmg: Math.round(11 * (0.6 + scale * 0.4) * e(0.8, 1.2)), worth: Math.round(K.worth * (0.6 + scale * 0.4) / 5) * 5, moves: K.moves, boom: kind === 'boom',
      shots: e.chance(0.3) ? e.int(2, 3) : 1, ball: e(0.13, 0.24), rest: e(1.8, 3.6), from: i < 2 ? 1 : i, share: e(0.5, 1.6), ...look(false) };
    species.push(sp); types[sp.id] = sp;
  }
  const unlock = [1, 1, 2, 3];                              // foxes, bears and owls live everywhere, but turn up in a different order
  for (const kind of native ? [] : Object.keys(WILD)) {
    const K = WILD[kind], scale = e(...K.scale), big = (scale / K.scale[0]) ** 1.2;
    const sp = { ...look(false), id: kind, kind, body: K.body, ...FRAME[K.body], does: K.does, wild: true, boom: K.boom, trigger: K.trigger, reach: K.reach, fuse: K.fuse, name: K.title || `${e.take(moods)} ${K.noun}`, scale, hp: Math.round(K.hp * big * e(0.9, 1.15)), speed: K.speed * e(0.88, 1.15),
      dmg: Math.round(K.dmg * e(0.85, 1.15)), worth: K.worth, moves: K.moves, shots: 1, ball: 0.2, drops: e.chance(0.4), rest: e(...K.rest), from: e.take(unlock), share: e(...K.share),
      coat: hsl(e(0, 1), e(0, 0.3), e(0.86, 0.95)), belly: hsl(e(0.05, 0.12), 0.25, 0.8), hat: 'none' };
    species.push(sp); types[sp.id] = sp;
  }
  const nu = on('newcomers'), turnUp = [1, 1, 1, 2, 2, 3];
  for (const kind of native ? [] : Object.keys(PACK)) {
    const K = PACK[kind], scale = nu(...K.scale), sp = { ...FRAME[K.body], id: kind, kind, body: K.body, does: K.does, wild: true, pack: K.pack, splits: K.splits, armour: K.armour, name: `${nu.pick(MOODS)} ${K.noun}`, scale, hp: Math.round(K.hp * nu(0.85, 1.2)), speed: K.speed * nu(0.9, 1.12),
      dmg: Math.round(K.dmg * nu(0.85, 1.15)), worth: K.worth, moves: K.moves, shots: 1, ball: 0.2, rest: nu(...K.rest), from: nu.take(turnUp), share: nu(...K.share),
      coat: K.coat || (kind === 'crab' ? hsl(nu(0, 1), 0.7, 0.42) : hsl(nu(0, 1), nu(0, 0.25), kind === 'seal' ? 0.45 : nu(0.5, 0.92))), belly: [0.93, 0.94, 0.96], scarf: hsl(nu(0, 1), 0.85, 0.55), hat: 'none' };
    species.push(sp); types[kind] = sp;
  }
  if (native) {
    const nat = on('natives'), names = [...MOODS], order = [1, 1, 2, 2, 3], list = { ...NATIVES[biome], postie: { ...WILD.postie, few: 3 } }; for (const m of mixed ? HATS : []) names.push(cap(m === 'none' ? 'windswept' : m === 'top' ? 'local' : m));
    for (const [id, K] of Object.entries(list)) {
      const scale = nat(...K.scale), shade = nat(0.85, 1.15), old = nat.take(names), sp = { ...FRAME[K.body], ...K, id, kind: K.kind || id, wild: !K.common, name: K.title || `${old} ${K.noun}`, scale, hp: Math.round(K.hp * nat(0.85, 1.2)), speed: K.speed * nat(0.9, 1.12), dmg: Math.round(K.dmg * nat(0.85, 1.15)),
        shots: 1, ball: 0.17, drops: K.drops || K.body === 'owl' && !K.skin && nat.chance(0.4), rest: nat(...K.rest), from: K.common ? 1 : nat.take(order) ?? 2, share: nat(...K.share), coat: (K.coat || [0.5, 0.4, 0.3]).map(v => Math.min(1, v * shade)), belly: K.belly || [0.8, 0.8, 0.8], scarf: hsl(nat(0, 1), 0.85, 0.55), hat: 'none' };
      species.push(sp); types[id] = sp;
    }
  } else types.snowkid = { ...types.snowman, id: 'snowkid', kind: 'snowkid', name: 'Little Snowman', scale: types.snowman.scale * 0.5, hp: 35, speed: 7, dmg: 5, worth: 50, moves: [], splits: 0 };
  const words = key.split(' ').filter(t => /[\p{L}\p{N}]/u.test(t)).sort((p, q) => q.length - p.length), ranks = [...RANKS], bosses = [];
  for (let i = 0, n = only ? B.bosses.length : lab ? 2 : e.int(2, 4); i < n; i++) {
    const moves = ['throw', 'slide', 'hop', 'summon'], mine = [e.take(moves), e.take(moves)], scale = e(2, 3.1);
    const body = (lab ? i : e.chance(0.35)) ? 'bear' : 'penguin', b = { id: 'b' + i, boss: true, body, ...FRAME[body], name: `${e.take(ranks)} ${cap([...(words[i % Math.max(1, words.length)] || 'Nobody')].slice(0, 18).join(''))}`, scale, hp: Math.round(e(280, 420) * scale / 10) * 10, speed: e(2.2, 3.4), dmg: Math.round(e(17, 26)),
      worth: 1000, moves: mine, shots: e.int(3, 7), ball: e(0.25, 0.38), rest: e(2, 3.4), ...look(true) };
    if (body === 'bear') { b.scale *= 0.85; b.coat = hsl(e(0, 1), e(0, 0.3), e(0.8, 0.94)); b.belly = [0.8, 0.76, 0.68]; }
    if (native) {                                        // an oversized local
      const q = on('boss ' + i), shape = B.bosses[(i + (only ? 0 : q.int(0, 2))) % B.bosses.length], kin = Object.values(types).find(o => o.body === shape), size = { gator: 0.62, cat: 0.8, bear: 0.85, turtle: 0.8 }[shape] || 0.95;
      Object.assign(b, { crown: undefined }, FRAME[shape], { body: shape, skin: kin.skin, coat: kin.coat.map(v => Math.min(1, v * q(0.8, 1.25))), belly: kin.belly, armour: undefined, scale: scale * size });
    }
    bosses.push(b); types[b.id] = b;
  }
  const wild = on('giants'), roamChance = wild(0.13, 0.26), giants = Object.entries(GIANTS).map(([id, plain]) => {
    const G = { ...plain, ...(B.giants?.[id] || {}) };
    const { title, odds, ...rest } = G, t = { ...rest, id, boss: true, roam: true, moves: [], shots: 1, ball: 0.3, rest: wild(2.6, 3.8), speed: 1, hat: 'none', belly: [0.8, 0.8, 0.8], scale: wild(0.88, 1.18), odds: odds * wild(0.6, 1.5), name: title(cap([...(words[0] || 'Big')].slice(0, 14).join(''))) };
    t.hp = Math.round(G.hp * t.scale * wild(0.9, 1.1) / 50) * 50; types[id] = t; return t;
  });
  // Each round has a small chance of a giant wandering in, and a smaller one of two. The same giant can come back.
  const baronAt = on('baron').int(2, 4);                 // he always makes one entrance early on, and may be back
  w.roam = n => {
    const q = on('roam ' + n), out = n === baronAt ? ['baron'] : [], total = giants.reduce((t, o) => t + o.odds, 0);
    for (const p of [roamChance, roamChance * 0.3]) if (n > 1 && q.chance(p)) { let at = q(0, total); out.push((giants.find(o => (at -= o.odds) <= 0) || giants[0]).id); }
    return out;
  };
  Object.assign(w, { giants, roamChance, types, species, bosses, bossEvery: e.int(2, 5), most: Math.round(56 + (e.int(18, 28) - 18) * 1.8) });

  /* How each round goes: its own stream, so round 7 is always the same round 7 */
  const LEAST = 30, base = e(LEAST, 40), growth = e(3, 8);
  // Now and then a round belongs to one kind. They take turns in a shuffled order, so nobody gets two in a row
  const STARS = on('stars'), stars = species.filter(o => !o.few && !FEW[o.id] && !o.boom).map(o => [STARS(0, 1), o]).sort((a, b) => a[0] - b[0]).map(q => q[1]);
  const MOST = 0.22, GANG = 0.32, STAR = 0.4;             // the biggest part of a round one kind can be: normally, little ones that come in gangs, and when it's their turn
  const slim = o => (o.pack || 1) ** (o.pack > 3 ? 0.2 : 0.6);
  w.round = n => {
    const q = on('round ' + n), open = species.filter(o => o.from <= n), boss = n % w.bossEvery === 0;
    const twist = n === 1 ? '' : q.pick(['', '', '', 'swarm', 'mostly', 'rush']);
    let size = (base * 2.3 + growth * 3.2 * (n - 1)) * q(0.88, 1.1);
    if (twist === 'swarm') size *= 1.3;
    let star = null; if (twist === 'swarm' || twist === 'mostly') for (let i = 0; i < stars.length && !star; i++) { const o = stars[(n + i) % stars.length]; if (open.includes(o)) star = o; }
    // Packs turn up several at once, so they're picked less often to make up for it
    const list = [], many = clamp(Math.round(size), LEAST, 340), left = new Map(open.map(o => [o, Math.max(2, Math.ceil(many * (o === star ? STAR : Math.max(o.pack > 3 ? GANG : MOST, 1.3 / open.length))))])), odds = o => left.get(o) > 0 ? o === star ? 0 : o.share / slim(o) : 0;
    while (list.length < many) {
      const total = open.reduce((t, o) => t + odds(o), 0); let pickAt = q(0, total);
      const o = star && left.get(star) > 0 && q.chance(STAR / (star.pack || 1) ** 0.6 * 1.6) ? star : total > 0 ? open.find(o => odds(o) > 0 && (pickAt -= odds(o)) <= 0) || open[0] : star || q.pick(open);
      for (let i = Math.min(many - list.length, o.pack || 1); i > 0; i--) { list.push(o.id); left.set(o, left.get(o) - 1); }
    }
    const here = [];
    if (boss) for (let i = 0; i < 1 + Math.floor(n / (w.bossEvery * 3)); i++) here.push(bosses[(n / w.bossEvery - 1 + i) % bosses.length]);
    for (const b of here) list.splice(q.int(0, Math.min(2, list.length)), 0, b.id);
    return { list, gap: twist === 'rush' ? 0.15 : twist === 'swarm' ? 0.25 : q(0.35, 0.7), seconds: q(0.1, 0.9).toFixed(2),
      note: here.length ? `Sponsored: ${here.map(b => b.name).join(' and ')}` : { swarm: star && `Swarm of ${star.name}s`, mostly: star && `Mostly ${star.name}s`, rush: 'All at once' }[twist] || '' };
  };
  return plan ? layArena(w, plan) : lab ? testMap(w) : w;
}
/* The test map: flat and empty, with one of everything set out in rows and a tarmac loop round the edge. Nothing in it
   attacks you, and whatever you use up, blow up or drive off in comes back. */
function testMap(w) {
  const homes = ['desert', 'forest', 'tropics', 'city'].map(b => makeWorld('test', b)), locals = [...w.species], bosses = [...w.bosses];
  for (const h of homes) {
    for (const T of h.species) if (!w.types[T.id]) { w.types[T.id] = T; locals.push(T); }
    for (const T of h.bosses) { T.id = `${h.biome} ${T.id}`; w.types[T.id] = T; bosses.push(T); }
  }
  const flies = T => T.body === 'owl', herd = locals.filter(T => !flies(T)).concat(locals.filter(flies)), posts = [];
  herd.forEach((T, i) => posts.push({ type: T.id, x: -29 - 7 * Math.floor(i / 9), z: -28 + 7 * (i % 9), yaw: Math.PI / 2 }));
  bosses.forEach((T, i) => posts.push({ type: T.id, x: (i % 7 - 3) * 10, z: i < 7 ? -46 : -58, yaw: 0 }));
  w.giants.forEach((T, i) => posts.push({ type: T.id, x: (i - 2) * 20, z: 64, yaw: Math.PI }));
  // Guns on three walls round where you start, a class at a time
  const guns = [], row = (ids, x, z, dx, dz, yaw) => ids.forEach((id, i) => { const u = (i - (ids.length - 1) / 2) * 2.35; guns.push({ id, x: x + dx * u, z: z + dz * u, yaw }); }), of = (...c) => Object.keys(ARMS).filter(id => c.includes(ARMS[id].cls));
  row(of('Sniper', 'Shotgun', 'Automatic', 'Pistol'), 0, 0, 1, 0, 0); row(of('Launcher', 'Exotic'), -17, 12, 0, 1, Math.PI / 2); row([...of('Wonder'), ...Object.keys(THROWN)], 17, 12, 0, 1, -Math.PI / 2);
  w.start = { x: 0, z: 18 }; w.sign = -14;
  w.cars = Object.keys(MODELS).sort((a, b) => ['rally', 'tuner', 'muscle', 'super'].indexOf(MODELS[a].cls) - ['rally', 'tuner', 'muscle', 'super'].indexOf(MODELS[b].cls)).map((id, i) => ({ ...painted({ id, paint: PAINTS[i % PAINTS.length] }), slot: i, x: 34 + (i % 3) * 12, z: Math.floor(i / 3) * 5.2 - 28, yaw: -Math.PI / 2 }));
  w.parked = w.cars[0]; w.paint = w.parked.paint;
  w.loot = [{ x: -6, z: 7 }, { x: 6, z: 7, golden: true }];
  w.lab = { posts, guns, machine: { x: 0, z: 6 }, powers: Object.keys(POWERS).map((id, i) => ({ id, x: (i - 3) * 3.2, z: 29 })), locals, bosses };
  Object.assign(w, { hills: [], ramps: [], pads: [], dens: [], zones: [], cells: new Map(), motes: 0, wind: 0, layout: 'scatter' }); w.wave[0] = 0;
  return w;
}

const STOREY = 3.3, STAIR = 2.2, RUN = 2.6;              // metres: floor to floor, stair width, half the length of a flight
const quarter = (n, x, z) => n === 0 ? [x, z] : n === 1 ? [z, -x] : n === 2 ? [-x, -z] : [-z, x];
function padAt(x, z) {                                   // the building a point is inside, if any
  const here = W.cells.get(Math.floor(x / 32) * 4096 + Math.floor(z / 32));
  return here && here.pads.find(p => Math.abs(x - p.x) < p.ex && Math.abs(z - p.z) < p.ez);
}
/* Wooden ramps. Each is a deck 7 long and 5.2 wide (times its `m`), flat from side to side, curving up to a lip `h` above
   the land and then stopping dead. u runs along it, from -7 at the bottom to 0 at the lip; v runs across. */
const RAMP = 2.6;                                        // half its width
const deck = (k, u, v) => k.base + k.tilt * v * k.m + k.rise * (u + 7) / 7 + k.h * Math.max(0, (u + 7) / 7) ** 1.7;
const onRamp = (k, x, z) => [((x - k.x) * k.dx + (z - k.z) * k.dz) / k.m, ((x - k.x) * k.dz - (z - k.z) * k.dx) / k.m];
function rampAt(x, z) {                                  // the ramp over a point, if any
  const here = W.cells.get(Math.floor(x / 32) * 4096 + Math.floor(z / 32));
  if (here) for (const k of here.ramps) { const [u, v] = onRamp(k, x, z); if (u > -7 && u < 0 && v > -RAMP && v < RAMP) return k; }
  return null;
}
function seatRamps() {                                   // set each one down on the land it's got
  for (const k of W.ramps) {
    const at = (u, v) => Math.max(ground(k.x + (k.dx * u + k.dz * v) * k.m, k.z + (k.dz * u - k.dx * v) * k.m), W.wet + 0.1), l = at(-7, -RAMP), r = at(-7, RAMP);
    k.tilt = clamp((r - l) / (2 * RAMP * k.m), -0.15, 0.15); k.base = Math.max((l + r) / 2, at(-7, 0)) + 0.06; k.rise = at(0, 0) - k.base; k.set = true;
  }
}
// What's underfoot: the land, or a ramp's deck
function terrain(x, z) { const k = rampAt(x, z); if (k && k.set) return deck(k, ...onRamp(k, x, z)); return (W.sites.length ? siteFloor(x, z) : null) ?? ground(x, z); }
function ground(x, z) {
  const [amp, f1, f2, p1, p2, p3] = W.wave;
  let y = W.mix ? cornerGround(x, z) : Math.sin(x * f1 + p1) * Math.cos(z * f2 + p2) * amp + Math.sin(x * 0.23 + z * 0.17 + p3) * (W.lab || W.mp?.flat ? 0 : W.city ? 0.03 : 0.18);
  const here = W.cells.get(Math.floor(x / 32) * 4096 + Math.floor(z / 32));
  if (here) for (const h of here.hills) {
    const q = ((x - h.x) ** 2 + (z - h.z) ** 2) / (h.r * h.r);
    if (q < 1) y += h.peak ? peakAt(h, x, z, q) : h.h * (1 - q) * (1 - q);
  }
  const k = hypot(x, z) - W.arena - 12;
  if (k > 0) {
    const a = Math.atan2(z, x), [high, wide, n1, n2, p] = W.rim;
    y += (W.mix ? rimShare(x, z) : 1) * high * (1 - Math.exp(-k / wide)) * (0.75 + 0.28 * Math.sin(a * n1 + p) + 0.2 * Math.sin(a * n2 + 1) + 0.12 * Math.sin(k * 0.3 + a * 21));
  }
  if (W.roads.high) {                                    // roads run level from side to side, with a gentle bank down to the land
    const d = (W.roads.gap(x, z) - ROAD - 1) / 8;
    if (d < 1) { const t = Math.max(0, d); y = lerp(W.roads.height(x, z), y, t * t * (3 - 2 * t)); }
  }
  if (here) for (const s of here.sites) if (s.y !== null) { const h = siteGround(s, x, z, y); if (h !== null) return h; }
  if (here) for (const p of here.pads) if (p.y !== null) {       // levelled for a building, easing back to the lie of the land
    const d = hypot(Math.max(0, Math.abs(x - p.x) - p.ex - 1.5), Math.max(0, Math.abs(z - p.z) - p.ez - 1.5)) / 6;
    if (d < 1) return lerp(p.y, y, d * d * (3 - 2 * d));
  }
  return y;
}
