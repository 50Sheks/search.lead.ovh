/* The players who fill empty slots: finding their way about, seeing, aiming, shopping and doing what the game mode wants */
'use strict';
const { worldOf, raise, rules } = require('./world');
const { STORE, ARMS, GUN_IDS, RULES, TAU, config, DIFFICULTY } = rules;

/* ---------- Everywhere you can walk to, as points 80 cm apart joined up. A metre on large maps ---------- */
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]], navs = new Map();
// Room for somebody to stand: nothing solid within 34 cm, from knee to head
const clear = w => (x, z, y) => { const list = w.around(x, z); for (let i = 0; i < list.length; i++) { const s = list[i]; if (y + 0.55 < s.h && !(y + 1.65 < s.lo) && (s.box ? Math.abs(x - s.x) < s.hx + 0.34 && Math.abs(z - s.z) < s.hz + 0.34 : Math.hypot(x - s.x, z - s.z) < s.r + 0.34)) return false; } return true; };
const rise = far => 0.7 + far * 0.13;                    // how high they go, leaping that far over a gap
const UP = 3.3;                                          // metres a boost jump gets you up on to something
class Nav {
  constructor(id, made) {
    if (made) { this.revive(worldOf(id), made); return; }
    const w = this.world = worldOf(id), edge = w.edge, big = this.big = !!w.W.mp.big, STEP = this.step = big ? 1 : 0.8, X = [], Y = [], Z = [], todo = []; this.cells = new Map(); let to = new Int32Array(8 * 65536).fill(-1);
    this.open = clear(w);
    const node = (i, j, y) => { const k = i * 4096 + j; let list = this.cells.get(k); if (!list) this.cells.set(k, list = []); for (const n of list) if (Math.abs(Y[n] - y) < 0.6) return n; const n = X.length; X.push(i * STEP); Y.push(y); Z.push(j * STEP); if (n * 8 >= to.length) { const more = new Int32Array(to.length * 2).fill(-1); more.set(to); to = more; } list.push(n); todo.push(n, i, j); return n; };
    for (const s of w.W.spawns) { const i = Math.round(s.x / STEP), j = Math.round(s.z / STEP), y = w.floorAt(i * STEP, j * STEP, (s.y ?? w.terrain(s.x, s.z)) + 0.3); if (this.open(i * STEP, j * STEP, y)) node(i, j, y); }
    const leaps = [], done = new Set(); this.leaps = leaps;
    const ok = new Float64Array(8), out = (x, z) => Math.hypot(x, z) > edge[0] - (big ? 1.5 : 0.8);
    while (todo.length) {
      const j = todo.pop(), i = todo.pop(), n = todo.pop(), y = Y[n];
      for (let e = 0; e < 8; e++) {
        const [a, b] = AROUND[e], x = (i + a) * STEP, z = (j + b) * STEP; ok[e] = NaN; if (out(x, z)) continue; if (e > 3 && (ok[a > 0 ? 0 : 1] !== ok[a > 0 ? 0 : 1] || ok[b > 0 ? 2 : 3] !== ok[b > 0 ? 2 : 3])) continue;
        const mx = x - a * STEP / 2, mz = z - b * STEP / 2, my = w.floorAt(mx, mz, y + 0.05), top = w.floorAt(x, z, my + 0.05); if (top - y > 0.9 || y - top > 3.4 || rules.lethal(w.W.mp, x, top, z) || !this.open(x, z, top) || !this.open(mx, mz, Math.max(my, Math.min(y, top)))) continue; ok[e] = top;
      }
      for (let e = 0; e < 8; e++) if (ok[e] === ok[e]) { const m = node(i + AROUND[e][0], j + AROUND[e][1], ok[e]); to[n * 8 + e] = m; }
      /* Where the jetpack will take them: up on to something too high to step on, or over a gap. One of each every couple of metres is plenty */
      for (let e = 0; e < 4; e++) {
        if (ok[e] === ok[e] && ok[e] > y - 1.2) continue; const [a, b] = AROUND[e], pass = (k, h) => this.open((i + a * k) * STEP, (j + b * k) * STEP, h); let found = false;
        for (let k = Math.ceil(1.3 / STEP); k * STEP < 2.9 && !found; k++) {
          const x = (i + a * k) * STEP, z = (j + b * k) * STEP; if (out(x, z)) break; const top = w.floorAt(x, z, y + UP - 0.4), id = `${Math.round(x / 2.2)},${Math.round(z / 2.2)},${Math.round(top)},${e}`; if (top - y < 0.95 || top - y > UP || done.has(id) || rules.lethal(w.W.mp, x, top, z) || !this.open(x, z, top)) continue;
          let free = true; for (let h = y; h < top + 0.2 && free; h += 0.7) free = pass(0, h); for (let c = 1; c < k && free; c++) free = pass(c, top + 0.15); if (!free) continue; found = true; done.add(id); const m = node(i + a * k, j + b * k, top); leaps.push([n, m], [m, n]);
        }
        for (let k = 1; k * STEP < 7.6 && !found; k++) {
          const x = (i + a * k) * STEP, z = (j + b * k) * STEP; if (out(x, z) || !pass(k, y + 0.8)) break; const top = w.floorAt(x, z, y + 0.4); if (k * STEP < 2.3 || Math.abs(top - y) > 1 || !this.open(x, z, top) || rules.lethal(w.W.mp, x, top, z)) continue;
          let free = true; for (let c = 1; c < k && free; c++) free = pass(c, y + (top - y) * c / k + rise(k * STEP) * 4 * c / k * (1 - c / k)); if (!free) continue;
          found = true; const id = `${Math.round(x / 2.2)},${Math.round(z / 2.2)},${Math.round(top)},${e},over`; if (done.has(id)) break; done.add(id); leaps.push([n, node(i + a * k, j + b * k, top)]);
        }
      }
    }
    { leaps.sort((a, b) => a[0] - b[0]); const at = new Int32Array(X.length + 1); for (const [a] of leaps) at[a + 1]++; for (let i = 0; i < X.length; i++) at[i + 1] += at[i]; this.leapAt = at; this.leapTo = Int32Array.from(leaps, l => l[1]); delete this.leaps; }
    const n = X.length; this.x = Float32Array.from(X); this.y = Float32Array.from(Y); this.z = Float32Array.from(Z); this.to = to.slice(0, n * 8); this.g = new Float32Array(n); this.from = new Int32Array(n); this.seen = new Int32Array(n); this.done = new Int32Array(n); this.run = 0; if (big) this.survey();
  }
  revive(w, made) {
    this.world = w; Object.assign(this, made); this.open = clear(w); this.cells = new Map();
    for (let n = 0; n < this.x.length; n++) { const k = Math.round(this.x[n] / this.step) * 4096 + Math.round(this.z[n] / this.step), list = this.cells.get(k); if (list) list.push(n); else this.cells.set(k, [n]); }
  }
  near(x, y, z) {
    const i = Math.round(x / this.step), j = Math.round(z / this.step); let best = -1, d = 1e9;
    for (let r = 0; r < 5 && best < 0; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (Math.max(Math.abs(a), Math.abs(b)) === r) for (const n of this.cells.get((i + a) * 4096 + j + b) || []) { const l = Math.hypot(this.x[n] - x, this.z[n] - z) + Math.abs(this.y[n] - y) * 2; if (l < d) { d = l; best = n; } }
    return best;
  }
  // The quickest way from a to b, as a list of points. A* with a small heap. most: give up after looking at this many
  path(a, b, most = 1e9) {
    if (a < 0 || b < 0) return null; const run = ++this.run, { x, y, z, g, from, seen, done, to } = this, heap = [], far = n => Math.hypot(x[n] - x[b], z[n] - z[b]);
    const put = (n, f) => { let i = heap.length; heap.push([n, f]); while (i) { const p = i - 1 >> 1; if (heap[p][1] <= f) break; heap[i] = heap[p]; i = p; } heap[i] = [n, f]; };
    const get = () => { const top = heap[0], end = heap.pop(), l = heap.length; if (l) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= l) break; if (c + 1 < l && heap[c + 1][1] < heap[c][1]) c++; if (heap[c][1] >= end[1]) break; heap[i] = heap[c]; i = c; } heap[i] = end; } return top[0]; };
    g[a] = 0; from[a] = -1; seen[a] = run; put(a, far(a));
    while (heap.length) {
      const n = get(); if (n === b) { const out = []; for (let q = b; q >= 0; q = from[q]) out.push(q); return out.reverse(); } if (done[n] === run) continue; done[n] = run; if (--most < 0) return null;
      for (let e = n * 8; e < n * 8 + 8; e++) { const m = to[e]; if (m < 0) continue; const c = g[n] + Math.hypot(x[m] - x[n], z[m] - z[n]) + Math.abs(y[m] - y[n]); if (seen[m] === run && c >= g[m]) continue; seen[m] = run; g[m] = c; from[m] = n; put(m, c + far(m)); }
      for (let i = this.leapAt[n]; i < this.leapAt[n + 1]; i++) { const m = this.leapTo[i], c = g[n] + Math.hypot(x[m] - x[n], z[m] - z[n]) + Math.abs(y[m] - y[n]) * 0.6 + 0.8; if (seen[m] === run && c >= g[m]) continue; seen[m] = run; g[m] = c; from[m] = n; put(m, c + far(m)); }
    }
    return null;
  }

  /* On a large map that's too slow to do for sixty of them, so for the places people go, every point knows which way to step next.
     stray: a different set of small detours, so they don't all walk in a line */
  field(goal, stray) {
    const n = this.x.length, { x, y, z, to } = this, cost = new Float32Array(n).fill(1e9), way = new Uint8Array(n).fill(255), rows = []; if (!this.back) { this.back = new Int32Array(n * 10).fill(-1); const used = new Uint8Array(n); this.long = new Float32Array(to.length); for (let e = 0; e < to.length; e++) { const m = to[e], q = e >> 3; if (m >= 0 && used[m] < 10) { this.back[m * 10 + used[m]++] = e; this.long[e] = Math.hypot(x[m] - x[q], z[m] - z[q]) + Math.abs(y[m] - y[q]); } } }
    const { back, long } = this, rough = new Float32Array(n); for (let q = 0; q < n; q++) rough[q] = 1 + (Math.sin(x[q] * 0.11 + stray * 2.1) * Math.cos(z[q] * 0.13 + stray * 4.7) + 1) * 0.28;
    // Costs go up in small steps, so a row of buckets does instead of a heap
    const put = (m, c) => { const k = Math.floor(c * 4); (rows[k] ||= []).push(m); }; cost[goal] = 0; put(goal, 0);
    for (let k = 0; k < rows.length; k++) for (const list = rows[k]; list?.length;) {
      const m = list.pop(); if (Math.floor(cost[m] * 4) < k) continue;
      for (let i = m * 10; i < m * 10 + 10; i++) { const e = back[i]; if (e < 0) break; const q = e >> 3, c = cost[m] + long[e] * rough[q]; if (c < cost[q]) { cost[q] = c; way[q] = e & 7; put(q, c); } }
    }
    return { goal, way, x: x[goal], y: y[goal], z: z[goal] };
  }
  along(F, a, most = 45) { const out = [a]; for (let n = a; n !== F.goal && most--;) { const e = F.way[n]; if (e > 7) return null; n = this.to[n * 8 + e]; out.push(n); } return out; }
  // Places to come back at round each flag and base, two dozen to roam between, and the way to all of them
  survey() {
    const w = this.world, mp = w.W.mp, q = Math.random, n = this.x.length, low = k => this.y[k] - w.terrain(this.x[k], this.z[k]) < 0.6 && !w.W.pads.some(p => Math.abs(p.x - this.x[k]) < p.ex && Math.abs(p.z - this.z[k]) < p.ez), ring = ([X, Z], a, b, most) => { const all = [], out = []; for (let k = 0; k < n; k++) { const d = Math.hypot(this.x[k] - X, this.z[k] - Z); if (d > a && d < b && low(k)) all.push(k); } for (let t = 0; t < 3000 && out.length < most && all.length; t++) { const k = all[Math.floor(q() * all.length)]; if (out.every(o => Math.hypot(o.x - this.x[k], o.z - this.z[k]) > 2.4)) out.push({ x: this.x[k], y: this.y[k], z: this.z[k], yaw: Math.atan2(X - this.x[k], Z - this.z[k]) + Math.PI }); } return out; };
    w.bases = mp.bases.map(b => ring(b, 1, 20, 40).map(s => ({ ...s, yaw: Math.atan2(s.x, s.z) }))); w.fronts = mp.flags.map(f => ring(f, 9, 25, 24)); w.places = [...w.bases, ...w.fronts].flat();
    this.flags = mp.flags.map(f => { const g = this.near(f[0], w.terrain(...f), f[1]); return [0, 1, 2].map(i => this.field(g, i)); });
    const spots = mp.flags.map(f => ({ x: f[0], z: f[1] })); this.places = []; while (this.places.length < 18) { let best = 0, far = -1; for (let t = 0; t < 400; t++) { const k = Math.floor(q() * n); if (!low(k) || this.flags[0][0].way[k] === 255) continue; const d = Math.min(...spots.map(s => Math.hypot(s.x - this.x[k], s.z - this.z[k]))); if (d > far) { far = d; best = k; } } spots.push({ x: this.x[best], z: this.z[best] }); this.places.push(this.field(best, this.places.length)); }
  }
  // From here to there, or as far as the next plan needs. g.way: which flag it is, if it's one of those
  route(p, g) {
    const a = this.near(p.x, p.y, p.z); if (a < 0) return null; if (!this.big) return this.path(a, this.near(g.x, g.y, g.z)); const d = Math.hypot(g.x - p.x, g.z - p.z);
    if (d < 38) { const way = this.path(a, this.near(g.x, g.y, g.z), 5000); if (way) return way; } if (g.way !== undefined) return this.along(this.flags[g.way][p.id % 3], a);
    let best = null, low = d - 8; for (const F of [...this.places, ...this.flags.map(f => f[p.id % 3])]) { const l = Math.hypot(F.x - g.x, F.z - g.z); if (l < low && Math.hypot(F.x - p.x, F.z - p.z) > 6) { low = l; best = F; } } return best ? this.along(best, a) : this.path(a, this.near(g.x, g.y, g.z), 9000);
  }
}
/* Working all this out takes seconds for a large map, so builder.js does it off to one side and posts it over: see maps.js */
const SPOTS = ['bases', 'fronts', 'places'];
function pack(id) {
  const nav = new Nav(id), w = nav.world, { world, open, cells, ...made } = nav, spots = Object.fromEntries(SPOTS.map(k => [k, w[k]])), data = { id, heights: w.heights, made, spots };
  return [data, [...new Set([w.heights, ...Object.values(made), ...[...(made.flags || []).flat(), ...(made.places || [])].map(f => f.way)].filter(ArrayBuffer.isView).map(a => a.buffer))]];
}
function unpack({ id, heights, made, spots }) { const w = worldOf(id, true); if (w.bare) raise(w, heights); if (spots.bases) Object.assign(w, spots); navs.set(id, new Nav(id, made)); }
function navOf(id) { if (!navs.has(id)) navs.set(id, new Nav(id)); return navs.get(id); }

/* On large maps there's no shop, so anyone with only a pistol looks for something better nearby. What they're after, or null */
function wanted(m, p) {
  if (Object.values(p.arms).some(A => A.id !== 'sidearm' && A.ammo + A.spare > 0)) return null; let best = null, low = 48; const G = m.goods, look = (o, cost, get) => { const d = Math.hypot(o.x - p.x, o.z - p.z) + Math.abs(o.y - p.y) * 4 + cost; if (d < low) { low = d; best = { x: o.x, y: o.y, z: o.z, get }; } };
  for (const o of G.lying.values()) if (!o.by && ARMS[o.id]) look(o, 0, () => G.take(p, o.k)); for (const w of G.walls) if (rules.priceOf(m.mode, w.id) <= p.cash) look(w, 6, () => G.buy(p, w.n)); if (p.cash >= rules.FIND.chest) for (const c of G.chests) if (c.state === 'shut' && !c.high && (!c.golden || p.cash >= rules.FIND.golden)) look(c, 10, () => { G.open(p, c.n); p.restAt = m.now() + 1700; }); return best;
}

/* ---------- Who they are ---------- */
const NAMES = ['Haddock Barry', 'Cod Almighty', 'Trawler Trev', 'Chip Shop Chris', 'Mushy Pete', 'Dockside Deb', 'Skipper Sue', 'Batter Bits', 'Humber Hugh', 'Prawn Shaun', 'Scampi Sam', 'Net Curtis', 'Gillian Gill', 'Kipper Kaz', 'Salty Sandra', 'Vinegar Vince', 'Anchor Ange', 'Winkle Wayne', 'Crab Stick Rick', 'Tina Tuna', 'Pollock Paul', 'Whelk Wendy', 'Buoy George', 'Seagull Steven', 'Plaice Palace', 'Eel Pie Ian', 'Mackerel Mo', 'Shrimpy', 'Fog Horn Len', 'Tidal Dave', 'Kelp Kev', 'Barnacle Bev', 'Net Loft Jan', 'Lobster Lorna', 'Rusty Rudder', 'Bilge Bill', 'Port Side Pam', 'Harbour Hal', 'Pier Pressure', 'Sole Survivor', 'Hake Heather', 'Ray Skate', 'Sprat Pat', 'Deckhand Dan', 'Galley Gaz', 'Mussel Mick', 'Oyster Olive', 'Squid Sid', 'Tartare Tara', 'Curry Sauce Carl', 'Pickled Egg Reg', 'Gravy Dave', 'Scraps', 'Large Haddock', 'Fish Cake Jake', 'Saveloy Roy', 'Battered Neil', 'Wet Fish Trish', 'Docker Doug', 'Filleter Fran', 'Pontoon Joan', 'Blundell Ben', 'Minnow Min', 'Bloater'];

// How much each gun is liked, and how far off they'll use it
const TASTE = { burst: [2, 16], revolver: [1.2, 40], smg: [6, 28], garand: [3, 70], rifle: [7, 60], minigun: [1, 35], pump: [3, 12], double: [1, 7], sweeper: [2, 13], bolt: [1, 90], marksman: [2, 80], enfield: [2, 70], tactical: [2, 12], heavy: [1.5, 32], laser: [1, 45], flame: [1, 11], stasis: [1, 18], grenade: [1, 22], rocket: [1, 35] };
/* How they fight. see: how far off they notice you. wander: how
   much their aim drifts. off: how far out it starts. pace, fight: metres a second, going somewhere and in a fight. crowd: how many of
   them will take on the same person at once. burst, rest: shots before letting go, and for how long. hear: how far off shooting brings
   them running. hunt: how many of them go after people instead of the objective. Large maps have five times as many of them, so each
   one is less of a handful */
/* notice: milliseconds to realise somebody's there, longer the further off they are and the further from where the bot is looking.
   react: then to bring the gun round and start shooting. again: the same for somebody who only ducked out of sight. settle: seconds
   before their aim keeps up with someone moving. guess: metres out they are about where people might be */
const SMALL = { see: 60, notice: [175, 370], react: [150, 290], again: [195, 370], settle: 1.1, guess: 12, turn: 6.2, wander: 0.046, off: [0.095, 0.175], pace: 8, fight: 5.4, crowd: 4, burst: [4, 8], rest: [190, 420], hear: 38, hunt: 0.3, strafe: true };
const LARGE = { see: 58, notice: [310, 620], react: [300, 650], again: [350, 700], settle: 1.7, guess: 22, turn: 5, wander: 0.064, off: [0.175, 0.32], pace: 7.2, fight: 4.8, crowd: 2, burst: [3, 6], rest: [480, 1050], hear: 0, hunt: 0, strafe: false };
/* What each difficulty makes of them. Guns do the same damage whoever's holding them: it's all in how they're used.
   Easy ones are slow to notice, wild, stand about, buy whatever's going and forget to reload. Hard ones are quick and steady, go for the
   head, pick the gun for the distance, never stop moving and use the walls and the jump jets.
   Multiples of the above: slow: how long they take to notice and react. loose: how far their aim wanders. turn, pace, fight, see.
   rest: how long between bursts, or single shots. crowd: how many more, or fewer, will go for one person. hunt, hear: added on.
   The rest are their own: cone: how far round they can see, in radians. head: how often they aim there. dodge: how often they sidestep,
   when it's time to. nip: seconds between sidesteps. hop: how long between jumps. walls: how likely they are to run along one. slide: how
   likely they are to slide into a fight. sense: how much they go for good guns: 0 is anything, and 2 hardly ever a bad one. bare: how often they
   don't bother buying. spare: how often they get a second gun. swap: whether they change guns to suit the distance. top: how empty a gun
   gets before they reload it in a quiet moment. shy: health below which they back off. sip: health below which they have a drink.
   toss: how often they throw what they've got */
const SKILL = {
  easy: { slow: 1.5, loose: 1.4, turn: 0.65, pace: 0.85, fight: 0.7, see: 0.8, rest: 1.7, crowd: -2, hunt: -0.15, hear: -20, cone: 0.8, head: 0, dodge: 0.3, nip: 1.6, hop: 3, walls: 0.15, slide: 0, sense: 0.3, bare: 0.25, spare: 0.1, swap: false, top: 0.15, shy: 0, sip: 25, toss: 0.3 },
  normal: { slow: 1, loose: 1, turn: 1, pace: 1, fight: 1, see: 1, rest: 1, crowd: 0, hunt: 0, hear: 0, cone: 1.1, head: 0.08, dodge: 1, nip: 0.9, hop: 0.9, walls: 0.95, slide: 0.2, sense: 1.05, bare: 0.02, spare: 0.6, swap: false, top: 0.5, shy: 0, sip: 45, toss: 1 },
  hard: { slow: 0.65, loose: 0.75, turn: 1.6, pace: 1.18, fight: 1.25, see: 1.15, rest: 0.6, crowd: 1, hunt: 0.15, hear: 16, cone: 1.3, head: 0.35, dodge: 1, nip: 0.65, hop: 0.65, walls: 1, slide: 0.45, sense: 1.2, bare: 0, spare: 0.95, swap: true, top: 0.7, shy: 35, sip: 65, toss: 2.5 }
};
const atSkill = (K, S) => { const by = (v, n) => Array.isArray(v) ? v.map(q => q * n) : v * n; return { ...K, ...S, notice: by(K.notice, S.slow), react: by(K.react, S.slow), again: by(K.again, S.slow), settle: K.settle * S.slow, guess: K.guess * S.slow, wander: K.wander * S.loose, off: by(K.off, S.loose), turn: K.turn * S.turn, pace: K.pace * S.pace, fight: K.fight * S.fight, see: K.see * S.see, rest: by(K.rest, S.rest), tap: S.rest, crowd: Math.max(1, K.crowd + (K === LARGE ? Math.sign(S.crowd) : S.crowd)), hunt: K === LARGE ? K.hunt : Math.max(0, K.hunt + S.hunt), hear: K === LARGE ? K.hear : K.hear + S.hear }; };
const WAYS = Object.fromEntries(Object.keys(DIFFICULTY).map(id => [id, [atSkill(SMALL, SKILL[id]), atSkill(LARGE, SKILL[id])]])), wayOf = (m, p) => WAYS[p.wits || m.lobby.difficulty || 'normal'][m.big ? 1 : 0];
/* How good each gun is in the right hands, for the ones who know. Taste is raised to `sense`, and then this comes into it */
const WORTH = { burst: 1.3, revolver: 0.7, smg: 1.2, garand: 1.3, rifle: 1.5, minigun: 0.6, pump: 1, double: 0.9, sweeper: 1, bolt: 1.6, marksman: 1.5, enfield: 1.4, tactical: 1.1, heavy: 1.1 };
const between = ([a, b]) => a + Math.random() * (b - a);
function outfit(m, p) {                                  // on spawning: a look in the shop
  const K = wayOf(m, p);
  Object.assign(p, { path: null, want: null, restAt: 0, foe: null, lookAt: 0, whim: Math.random(), planAt: 0, turnTo: p.yaw, err: [0, 0], stuck: 0, waitAt: null, chase: null, left: 0, speed: 0, way: null, leap: null, ride: null, vy: 0, jets: 0, hopAt: 0, rideAt: 0, dodgeAt: 0, spot: null, mark: null, noticeAt: 0, sharp: 0, from: null, slideTo: 0, slidAt: 0, swapAt: 0, high: false }); const free = m.keeps; if (!m.M.shop || !m.canShop(p) || p.best !== 'sidearm' && p.best && !(free && Math.random() < 0.3)) return; if (free) { p.arms = {}; m.arm(p, 'sidearm'); }
  const can = Object.keys(TASTE).filter(id => rules.forSale(id) && rules.priceOf(m.mode, id) <= p.cash), liked = id => TASTE[id][0] ** K.sense * (K.sense > 1 ? WORTH[id] ** 1.5 : 1) * (free ? 1 : STORE[id].price ** K.sense); if (!can.length || Math.random() < K.bare * (free ? 1 : 3)) { p.gun = GUN_IDS.indexOf(p.best); return; }
  let r = Math.random() * can.reduce((s, id) => s + liked(id), 0); for (const id of can) if ((r -= liked(id)) <= 0) { m.buy(p, id); break; }
  // Sometimes a second one, for when that runs dry
  const first = p.best, next = can.filter(id => id !== first && ARMS[id].cls !== 'Pistol' && ARMS[id].cls !== ARMS[first].cls && rules.priceOf(m.mode, id) <= p.cash); if (next.length && Math.random() < K.spare) {
    // Those who know what they're doing get one for the distances the first is no good at
    if (K.swap) { const far = TASTE[first][1]; next.sort((a, b) => Math.abs(Math.log(TASTE[b][1] / far)) * WORTH[b] - Math.abs(Math.log(TASTE[a][1] / far)) * WORTH[a]); next.length = Math.min(3, next.length); }
    m.buy(p, next[Math.floor(Math.random() * next.length)]); p.best = first;
  }
  p.gun = GUN_IDS.indexOf(p.best); p.drawn = m.now() + 300;
}

/* Getting off the ground. takeOff: whether the next step of their route is a leap, or runs along a wall worth using. fly: carries it out */
function takeOff(p, nav, w, now, busy) {
  const n = p.path[p.step], b = p.path[p.step - 1]; if (b === undefined) return false; const X = nav.x[n] - nav.x[b], Z = nav.z[n] - nav.z[b], far = Math.hypot(X, Z);
  if (far > nav.step * 1.5) { const rise = nav.y[n] - p.y; p.leap = { x: p.x, y: p.y, z: p.z, X: nav.x[n], Y: nav.y[n], Z: nav.z[n], t: 0, time: Math.max(0.42, far / 9, rise > 0 ? 0.38 + rise * 0.16 : 0.3 + Math.sqrt(-rise * 2 / config.weight)), rise }; p.step++; p.vy = 0; return true; }
  if (now < p.rideAt || p.y > w.floorAt(p.x, p.z, p.y + 0.1) + 0.1 || p.speed < 4.5) return false; p.rideAt = now + 250;
  // How far the route keeps going much the same way, along one of the map's axes
  const ahead = p.path[Math.min(p.path.length - 1, p.step + 7)], U = nav.x[ahead] - p.x, V = nav.z[ahead] - p.z, dx = Math.abs(U) > Math.abs(V) ? Math.sign(U) : 0, dz = dx ? 0 : Math.sign(V), on = n => dx ? (nav.x[n] - p.x) * dx : (nav.z[n] - p.z) * dz; if (!dx && !dz) return false;
  let end = p.step - 1, long = 0; for (let i = p.step; i < p.path.length && i < p.step + 18; i++) { const m = p.path[i], q = on(m), aside = Math.abs(dx ? nav.z[m] - p.z : nav.x[m] - p.x); if (q < long - 0.1 || aside > 3.4 || Math.abs(nav.y[m] - p.y) > 0.5 || i > p.step && q - on(p.path[i - 1]) > nav.step * 1.5) break; end = i; long = q; }
  if (long < 4.4) return false;
  for (const s of w.around(p.x + dx * long / 2, p.z + dz * long / 2)) {
    if (!s.box || s.h < p.y + 2.5 || s.lo > p.y + 0.6) continue; const side = dx ? p.z - s.z : p.x - s.x, half = dx ? s.hz : s.hx, gap = Math.abs(side) - half; if (gap < 0.2 || gap > 3.2) continue;
    const from = dx ? p.x : p.z, a = dx ? s.x : s.z, h = dx ? s.hx : s.hz, d = dx || dz, reach = Math.min(long, (a + d * h - from) * d); if (reach < 4.2 || (from - (a - d * h)) * d < -0.4) continue;
    const at = (dx ? s.z : s.x) + Math.sign(side) * (half + 0.42); let free = true; for (let q = 0; q <= reach && free; q += 0.8) free = dx ? nav.open(p.x + dx * q, at, p.y + 1.1) : nav.open(at, p.z + dz * q, p.y + 1.1); if (!free) continue;
    let stop = end; while (stop > p.step && on(p.path[stop]) > reach + 0.1) stop--; const last = p.path[stop]; if (on(last) < 4) continue;
    p.rideAt = now + 2000 + Math.random() * 3000; if (Math.random() > p.walls * (busy ? 0.78 : 1)) return false;
    const R = { x: p.x, y: p.y, z: p.z, dx, dz, at, t: 0, long: Math.abs(dx ? nav.x[last] - p.x : nav.z[last] - p.z), X: nav.x[last], Z: nav.z[last] }; for (let k = 0.05; k < 1 && free; k += 0.05) { const [X, Y, Z] = alongWall(R, k); free = nav.open(X, Z, Y); } if (!free) return false;
    p.ride = R; p.step = stop + 1; p.vy = 0; return true;
  }
  return false;
}
const soft = k => k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k);
function alongWall(R, k) {                               // where a wall run has got to
  const q = k * R.long, on = soft(q / 2.2) * (1 - soft((q - R.long + 2.2) / 2.2)), y = R.y + (1.35 - 0.45 * k) * on;
  return R.dx ? [R.x + R.dx * q, y, (R.z + (R.Z - R.z) * k) * (1 - on) + R.at * on] : [(R.x + (R.X - R.x) * k) * (1 - on) + R.at * on, y, R.z + R.dz * q];
}
function fly(p, dt) {
  const L = p.leap, R = p.ride;
  if (L) {
    L.t += dt; const k = Math.min(1, L.t / L.time), up = L.rise > 0.9, down = L.rise < -0.9, s = up ? soft((k - 0.22) / 0.78) : down ? Math.min(1, k * 1.5) : k; p.x = L.x + (L.X - L.x) * s; p.z = L.z + (L.Z - L.z) * s;
    p.y = up ? L.y + (L.rise + 0.45) * Math.sin(Math.min(1, k / 0.62) * Math.PI / 2) - 0.45 * soft((k - 0.62) / 0.38) : down ? L.y + 0.35 * Math.sin(Math.min(1, k / 0.45) * Math.PI) + L.rise * Math.max(0, (k - 0.35) / 0.65) ** 2 : L.y + L.rise * k + rise(Math.hypot(L.X - L.x, L.Z - L.z)) * 4 * k * (1 - k);
    if (k >= 1) { p.x = L.X; p.y = L.Y; p.z = L.Z; p.leap = null; } const l = Math.hypot(L.X - L.x, L.Z - L.z) || 1; return [(L.X - L.x) / l, (L.Z - L.z) / l];
  }
  // On the wall: up on to it, along, slipping a little, and off again at the end
  R.t += dt * 11.5 / R.long; const k = Math.min(1, R.t); p.speed = 9; [p.x, p.y, p.z] = alongWall(R, k); if (k >= 1) { p.x = R.X; p.z = R.Z; p.ride = null; } return [R.dx, R.dz];
}

const turn = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
function think(m, p, dt, now) {
  const nav = navOf(m.map), w = m.world, K = wayOf(m, p), early = now < (m.o.starts || 0);
  p.walls = K.walls; const goal = m.O.goal && !m.M.rounds, keen = !goal || p.whim < 0.55, taking = goal && m.o.flags?.some(f => (f.own !== p.team || Math.abs(f.k) < 1) && Math.hypot(f.x - p.x, f.z - p.z) < 4);
  /* Eyes, five times a second */
  if (now >= p.lookAt) {
    p.lookAt = now + 170 + Math.random() * 60; let best = null; const held = m.inHand(p), reach = held && TASTE[held.id]?.[1] || 25; let near = m.big ? Math.min(75, Math.max(26, reach * (reach > 60 ? 1 : 0.95))) : K.see; if (reach <= 60) near = Math.min(near, K.see); const eye = [p.x, p.y + 1.6, p.z];
    let busy = 0; for (const q of m.live) {
      if (q.up || !m.foes(p, q)) continue; const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) * (q === p.foe ? 0.7 : 1); if (d >= near) continue;
      if (q !== p.foe && d > 3.5 && !(p.seen === q && now - p.hurtAt < 1500) && Math.abs(turn(p.yaw, Math.atan2(-dx, -dz))) > K.cone) continue; let on = 0; if (q !== p.foe) { for (const o of m.live) if (o.bot && o !== p && o.foe === q) on++; if (on >= K.crowd + (d < 9 ? 1 : 0)) continue; }        // enough of us on that one already
      if (!m.clear(eye, [q.x, q.y + [1.3, 0.95, 0.35][rules.lowness(q.flags)], q.z])) continue; near = d; best = q; busy = on;
    }
    p.sees = !!best; if (best) {
      const aside = Math.abs(turn(p.yaw, Math.atan2(p.x - best.x, p.z - best.z))), hidden = now - p.sawAt; let miss = 0;
      if (best !== p.foe) {                              // somebody new. Slower to spot off to one side or far away, quicker if they're shooting. With others already on them there's less of a rush
        const loud = now - (best.firedAt || 0) < 500 || p.seen === best && now - p.hurtAt < 1500;
        p.noticeAt = now + between(K.notice) * (0.7 + near / 45) * (1 + Math.min(aside, 1.6) * 0.6) * (loud ? 0.6 : 1); p.metAt = p.noticeAt + between(K.react) * (1 + busy * 0.4); p.sharp = 0; p.mark = null; miss = 1; p.high = Math.random() < K.head;
      } else if (hidden > 330) { p.metAt = Math.max(p.metAt, now + between(K.again)); p.sharp *= 0.4; miss = 0.7; }
      if (miss) { p.left = 0; const r = between(K.off) * miss, a = Math.random() * TAU; p.err = [Math.cos(a) * r, Math.sin(a) * r * 0.6]; }
      p.foe = best; p.sawAt = now; p.spot = { x: best.x, y: best.y, z: best.z };
    } else if (p.foe && (!p.foe.alive || now < p.noticeAt || now - p.sawAt > 1100)) {        // gone: have a look where they were last seen, not where they really are
      if (K.hear && keen && !taking && p.foe.alive && now >= p.noticeAt && p.spot) { p.chase = { ...p.spot, until: now + 4500 }; p.planAt = 0; } p.foe = null;
    }
    // Nobody in sight, but somebody's shooting not far off
    if (K.hear && keen && !taking && !p.foe && !p.chase && !m.M.rounds) { let far = goal ? K.hear * 0.6 : K.hear; for (const q of m.live) if (!q.up && m.foes(p, q) && now - (q.firedAt || 0) < 700) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < far) { far = d; const o = 3 + d * 0.15; p.chase = { x: q.x + (Math.random() - 0.5) * o, y: q.y, z: q.z + (Math.random() - 0.5) * o, until: now + 4000 }; } } if (p.chase) p.planAt = 0; }
  }
  // Where they think the enemy is: only as good as what they can see, and a little behind anybody moving until they've settled
  const foe = p.foe?.alive && now >= p.noticeAt ? p.foe : null; if (foe) {
    const at = p.sees ? foe : p.spot, k = 1 - Math.exp(-dt * (5 + 17 * p.sharp)); p.sharp = Math.min(1, p.sharp + (p.sees ? dt / K.settle : 0)); if (!p.mark) p.mark = { ...p.spot }; const M = p.mark; M.x += (at.x - M.x) * k; M.y += (at.y - M.y) * k; M.z += (at.z - M.z) * k;
  }
  const mark = foe && p.mark, A = m.inHand(p), S = A && ARMS[A.id], F = A && STORE[A.id]; let pace = K.pace, still = false; if (p.chase && (now > p.chase.until || Math.hypot(p.chase.x - p.x, p.chase.z - p.z) < 2.5)) p.chase = null;

  /* Where to go */
  const aloft = p.leap || p.ride || p.vy;                // no changing their minds until they've landed
  if (!aloft && (now >= p.planAt || !p.path)) {
    p.want = m.big && wanted(m, p) || (m.M.rounds ? null : m.streaks.fancied(p)); const after = !m.M.rounds && p.chase, hunting = !after && !m.M.rounds && !p.want && p.whim < K.hunt; let g = p.want || after || (hunting ? null : m.O.goal?.(m, p)), wait = p.want || after ? 0 : m.O.wait || 0; p.planAt = now + 900 + Math.random() * 900;
    if (g && wait && Math.hypot(g.x - p.x, g.z - p.z) < wait) { if (!p.waitAt || now > p.waitAt) { p.waitAt = now + (m.big || m.M.rounds ? 1500 + Math.random() * 3000 : 700 + Math.random() * 1200); g = { x: g.x + (Math.random() - 0.5) * wait * 1.2, y: g.y, z: g.z + (Math.random() - 0.5) * wait * 1.2 }; } else g = null; }
    else if (!g && (!p.path || now > (p.huntAt || 0))) {       // no job: go looking for somebody, or just somewhere
      p.huntAt = now + (m.big ? 5000 + Math.random() * 5000 : 2500 + Math.random() * 2500); const them = m.live.filter(q => !q.up && m.foes(p, q)), q = them.length && Math.random() < (m.big ? 0.75 : 0.92) ? them[Math.floor(Math.random() * them.length)] : null, n = m.big ? nav.places[Math.floor(Math.random() * nav.places.length)].goal : Math.floor(Math.random() * nav.x.length); g = q ? { x: q.x + (Math.random() - 0.5) * 2 * K.guess, y: q.y, z: q.z + (Math.random() - 0.5) * 2 * K.guess } : { x: nav.x[n], y: nav.y[n], z: nav.z[n] };
    }
    if (!g && m.big && p.path && p.going) g = p.going;
    if (g) { p.going = p.want ? null : g; p.path = nav.route(p, g); p.step = 1; }
  }
  if (p.want && Math.hypot(p.want.x - p.x, p.want.z - p.z) < 1.9 && Math.abs(p.want.y - p.y) < 2) { p.want.get(); p.want = null; p.planAt = 0; }
  /* Search and Destroy: hands on the bomb */
  p.held = false; if (m.o.phase === 'live' && p.team === m.o.att || m.o.phase === 'planted' && p.team !== m.o.att) {
    const s = m.o.bomb || m.o.sites[m.o.site], close = Math.hypot(p.x - s.x, p.z - s.z), other = m.live.some(q => q !== p && q.bot && q.held && q.team === p.team);
    if (!other && close < (m.o.bomb ? 1.6 : 2.6) && (!foe || (m.o.busy?.by === p && m.o.busy.t > 2.5))) { p.held = still = true; } else if (!aloft && !foe && !other && m.o.bomb && close < 4 && now >= (p.nearAt || 0)) { p.nearAt = now + 600; p.path = nav.path(nav.near(p.x, p.y, p.z), nav.near(s.x, s.y, s.z)); p.step = 1; }
  }

  /* Legs */
  let dx = 0, dz = 0; if (early || now < p.restAt) still = true;
  if (foe && S) { const d = Math.hypot(mark.x - p.x, mark.z - p.z), good = TASTE[A.id]?.[1] || 25; if (S.cls === 'Sniper') still ||= d > 12 && now - p.sawAt < 400; pace = K.fight;
    // In a fight they close in if they're too far off for their gun, and otherwise dodge from side to side
    if (K.strafe && !aloft && !still && !p.held && now >= p.dodgeAt) { p.dodgeAt = now + (900 + Math.random() * 900) * K.nip; const far = d > good * 0.75, s = (Math.random() < 0.5 ? -1 : 1) * (2.5 + Math.random() * 2.5), x = (mark.x - p.x) / (d || 1), z = (mark.z - p.z) / (d || 1), on = p.hp < K.shy ? -4 : far ? 5 : d < 5 ? -2 : 0.5, way = taking || Math.random() > K.dodge ? null : nav.path(nav.near(p.x, p.y, p.z), nav.near(p.x + x * on - z * s, p.y, p.z + z * on + x * s), 260); if (way) { p.path = way; p.step = 1; p.planAt = now + 1100; } else if (K.dodge < 1 && !taking && !far) { p.path = null; p.planAt = now + 1100; } }
    // Slide into it, if they were going at a fair lick
    if (!aloft && !still && now > p.slidAt && p.speed > 5.5 && d > 5 && d < 30) { p.slidAt = now + 2500 + Math.random() * 2500; if (Math.random() < K.slide) p.slideTo = now + 550; } }
  const sliding = now < p.slideTo && now >= p.slowed && !p.leap && !p.ride && !p.vy; if (sliding) { pace = K.pace * 1.35; p.speed = Math.max(p.speed, pace * 0.9); }
  if (now < p.slowed) { pace *= now < p.numbed ? 0.4 : 0.5; p.speed = Math.min(p.speed || 0, pace); }
  if (p.leap || p.ride) [dx, dz] = fly(p, dt, now, still);
  else if (!still && p.path && p.step < p.path.length) {
    // Nobody turns on the spot at full speed: they slow for a corner, more the sharper it is, and take a moment to get going again
    { const n = p.path[p.step], x = nav.x[n] - p.x, z = nav.z[n] - p.z, l = Math.hypot(x, z) || 1, way = p.way || [0, 0], along = Math.max(0, (x * way[0] + z * way[1]) / l); p.speed = Math.min(pace, Math.max(1.2, (p.speed || 0) * (0.35 + 0.65 * Math.min(1, along / 0.7))) + 22 * dt); p.way = [x / l, z / l]; }
    const was = [p.x, p.z, p.step]; let go = p.speed * dt; while (go > 0 && p.step < p.path.length) {
      if (takeOff(p, nav, w, now, !!foe)) break;
      const n = p.path[p.step], x = nav.x[n] - p.x, z = nav.z[n] - p.z, l = Math.hypot(x, z); if (l <= go + 0.02) { p.x = nav.x[n]; p.z = nav.z[n]; go -= l; p.step++; } else { p.x += x / l * go; p.z += z / l * go; go = 0; } if (l > 0.01) { dx = x / l; dz = z / l; }
    }
    if (aloft && !p.leap && !p.ride && !nav.open(p.x, p.z, p.y) && nav.open(was[0], was[1], p.y)) [p.x, p.z, p.step] = was;        // something's in the way up here: come down first
  } else if (!still && p.path) { p.path = null; if (p.going && Math.hypot(p.going.x - p.x, p.going.z - p.z) < 4) p.going = null; }
  if (!dx && !dz) p.speed = 0;
  // Up and down: gravity, and now and then a boost jump, to get a look over things or be harder to hit
  const floor = w.floorAt(p.x, p.z, p.y + 0.1), up = p.y > floor + 0.05; if (!p.leap && !p.ride) {
    if (!up && !still && !p.held && now >= (p.hopAt || 0) && (dx || dz)) { const first = !p.hopAt; p.hopAt = now + (foe ? 2200 + Math.random() * 3200 : 3500 + Math.random() * 6000) * K.hop; if (!first && Math.random() < 0.7 && nav.open(p.x, p.z, p.y + 1.2)) { p.vy = config.jump; p.jets = Math.random() < 0.65 ? config.boost.time : 0; } }
    if (up || p.vy > 0) { p.vy = (p.vy || 0) - config.weight * dt; if (p.jets > 0 && p.vy < 1.5) { p.jets -= dt; p.vy = config.boost.rise; } if (p.vy > 0 && !nav.open(p.x, p.z, p.y + p.vy * dt)) { p.vy = 0; p.jets = 0; } p.y += p.vy * dt; } if (p.y <= floor) { p.y = floor; p.vy = p.jets = 0; }
  } p.flags = (p.y - floor < 0.1 && !p.leap && !p.ride ? 1 : 0) | (foe ? 4 : 0) | (sliding && (dx || dz) ? 2 : 0) | (p.loading ? 64 : 0) | (p.jets > 0 && p.vy > 0 ? 128 : 0); if (foe && !p.aimAt) p.aimAt = now; if (!foe) p.aimAt = 0;

  /* Hands */
  // The right gun for the distance, for anyone who thinks about that: not while one's loading, and not to and fro
  if (K.swap && foe && now >= p.swapAt && !p.loading && !m.M.fixed) {
    p.swapAt = now + 700; const d = Math.hypot(mark.x - p.x, mark.z - p.z), fit = B => { const r = TASTE[B.id]?.[1]; return !r || !(B.ammo > 0) ? 9 : d > r ? d / r : ARMS[B.id].cls === 'Sniper' && d < 14 ? 2.5 : 1 + Math.log(r / Math.max(4, d)) * 0.25; }, best = Object.values(p.arms).reduce((a, b) => fit(b) < fit(a) ? b : a);
    if (A && best !== A && fit(best) < fit(A) * 0.6) { m.hold(p, GUN_IDS.indexOf(best.id)); p.swapAt = now + 2500; }
  }
  if (foe) {
    const o = [p.x, p.y + 1.6, p.z], d = Math.hypot(mark.x - p.x, mark.z - p.z) || 0.1, low = rules.lowness(foe.flags), slid = rules.sliding(foe.flags), wander = K.wander + (slid ? 0.03 : 0) + (now < p.numbed ? K.wander * 0.6 : 0), k = Math.exp(-dt * 1.1);
    p.err[0] = p.err[0] * k + (Math.random() - 0.5) * wander; p.err[1] = p.err[1] * k + (Math.random() - 0.5) * wander * 0.7;
    const lead = S?.shell ? d / S.speed : 0, tx = mark.x - p.x, tz = mark.z - p.z, yaw = Math.atan2(-tx, -tz) + p.err[0], pitch = Math.atan2(mark.y + (p.high ? slid ? 0.75 : [1.6, 1.1, 0.4][low] : slid ? 0.6 : [1.15, 0.8, 0.27][low]) - o[1] + (S?.fall ? S.fall * lead * lead / 2 : 0), d) + p.err[1];
    const q = turn(p.yaw, yaw), most = K.turn * dt * (now < p.numbed ? 0.4 : 1); p.yaw += Math.max(-most, Math.min(most, q)); p.pitch = pitch;
    if (now > p.metAt && now - p.sawAt < 350 && Math.abs(q) < 0.12 && A && d < (F.range || 200)) {
      if (!p.fireAt || now >= p.fireAt) { if (!(p.left > 0)) p.left = Math.round(between(K.burst)); const ok = m.fire(p, { at: now - m.lobby.born, yaw: p.yaw, pitch: p.pitch, eye: 1.6, aim: S.cls === 'Sniper' ? 1 : 0.88, trick: 0, n: (p.n + 1) & 255 }); if (ok) p.fireAt = now + Math.max(S.rate * 1000, S.auto ? 0 : (340 + Math.random() * 260) * K.tap) + (S.auto ? --p.left > 0 ? 0 : between(K.rest) * (d < 8 ? 0.4 : 1) : m.big ? Math.random() * 300 : 0); }
    }
    if (d < (p.thrown === 'katana' ? 4 : 9) && !m.blades.some(b => b.by === p) && Math.random() < dt * 0.06 * K.toss) m.throw(p, p.yaw, p.pitch);
  } else {
    if (dx || dz) p.turnTo = Math.atan2(-dx, -dz); else if (Math.random() < dt * 0.6) p.turnTo = p.yaw + (Math.random() - 0.5) * 2.6;
    if (p.seen && p.hurtAt !== p.felt) { p.felt = p.hurtAt; p.from = [p.seen.x, p.seen.z]; } if (p.from && now - p.hurtAt > 150 && now - p.hurtAt < 1200) p.turnTo = Math.atan2(p.x - p.from[0], p.z - p.from[1]);        // towards where it came from
    const q = turn(p.yaw, p.turnTo), most = 6 * dt; p.yaw += Math.max(-most, Math.min(most, q)); p.pitch *= 0.9;
  }
  if (A && !p.loading && (!A.ammo || (!foe && A.ammo < S.mag * K.top))) { if (A.spare > 0) m.reload(p); else { const other = Object.values(p.arms).find(B => B !== A && (B.ammo || B.spare)); if (other) m.hold(p, GUN_IDS.indexOf(other.id)); else if (m.M.shop && !(m.big && p.arms.Pistol?.id === 'sidearm' && p.arms.Pistol.ammo)) m.arm(p, 'sidearm'), p.gun = GUN_IDS.indexOf('sidearm'); } }
  if (p.hp < K.sip && !foe && p.drinks > 0 && !(p.sip > 0) && p.drunk < 0.5) m.hear(p, { t: 'drink' });
}
module.exports = { think, outfit, navOf, pack, unpack, NAMES };
