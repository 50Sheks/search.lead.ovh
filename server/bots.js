/* The players who fill empty slots: finding their way about, seeing, aiming, shopping and doing what the game mode wants */
'use strict';
const { worldOf, rules } = require('./world');
const { STORE, ARMS, GUN_IDS, RULES, TAU, config } = rules;

/* ---------- Everywhere you can walk to, as points 80 cm apart joined up. A metre on large maps ---------- */
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]], navs = new Map();
class Nav {
  constructor(id) {
    const w = this.world = worldOf(id), edge = w.edge, big = this.big = !!w.W.mp.big, STEP = this.step = big ? 1 : 0.8, X = [], Y = [], Z = [], todo = []; this.cells = new Map(); let to = new Int32Array(8 * 65536).fill(-1);
    // Room for somebody to stand: nothing solid within 34 cm, from knee to head
    this.open = (x, z, y) => { const list = w.around(x, z); for (let i = 0; i < list.length; i++) { const s = list[i]; if (y + 0.55 < s.h && !(y + 1.65 < s.lo) && (s.box ? Math.abs(x - s.x) < s.hx + 0.34 && Math.abs(z - s.z) < s.hz + 0.34 : Math.hypot(x - s.x, z - s.z) < s.r + 0.34)) return false; } return true; };
    const node = (i, j, y) => { const k = i * 4096 + j; let list = this.cells.get(k); if (!list) this.cells.set(k, list = []); for (const n of list) if (Math.abs(Y[n] - y) < 0.6) return n; const n = X.length; X.push(i * STEP); Y.push(y); Z.push(j * STEP); if (n * 8 >= to.length) { const more = new Int32Array(to.length * 2).fill(-1); more.set(to); to = more; } list.push(n); todo.push(n, i, j); return n; };
    for (const s of w.W.spawns) { const i = Math.round(s.x / STEP), j = Math.round(s.z / STEP), y = w.floorAt(i * STEP, j * STEP, (s.y ?? w.terrain(s.x, s.z)) + 0.3); if (this.open(i * STEP, j * STEP, y)) node(i, j, y); }
    const ok = new Float64Array(8), out = (x, z) => Math.hypot(x, z) > edge[0] - (big ? 1.5 : 0.8);
    while (todo.length) {
      const j = todo.pop(), i = todo.pop(), n = todo.pop(), y = Y[n];
      for (let e = 0; e < 8; e++) {
        const [a, b] = AROUND[e], x = (i + a) * STEP, z = (j + b) * STEP; ok[e] = NaN; if (out(x, z)) continue; if (e > 3 && (ok[a > 0 ? 0 : 1] !== ok[a > 0 ? 0 : 1] || ok[b > 0 ? 2 : 3] !== ok[b > 0 ? 2 : 3])) continue;
        const mx = x - a * STEP / 2, mz = z - b * STEP / 2, my = w.floorAt(mx, mz, y + 0.05), top = w.floorAt(x, z, my + 0.05); if (top - y > 0.9 || y - top > 3.4 || rules.lethal(w.W.mp, x, top, z) || !this.open(x, z, top) || !this.open(mx, mz, Math.max(my, Math.min(y, top)))) continue; ok[e] = top;
      }
      for (let e = 0; e < 8; e++) if (ok[e] === ok[e]) { const m = node(i + AROUND[e][0], j + AROUND[e][1], ok[e]); to[n * 8 + e] = m; }
    }
    const n = X.length; this.x = Float32Array.from(X); this.y = Float32Array.from(Y); this.z = Float32Array.from(Z); this.to = to.slice(0, n * 8); this.g = new Float32Array(n); this.from = new Int32Array(n); this.seen = new Int32Array(n); this.done = new Int32Array(n); this.run = 0; if (big) this.survey();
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
function navOf(id) { if (!navs.has(id)) navs.set(id, new Nav(id)); return navs.get(id); }

/* On large maps there's no shop, so anyone with only a pistol looks for something better nearby. What they're after, or null */
function wanted(m, p) {
  if (Object.values(p.arms).some(A => A.id !== 'sidearm' && A.ammo + A.spare > 0)) return null; let best = null, low = 48; const G = m.goods, look = (o, cost, get) => { const d = Math.hypot(o.x - p.x, o.z - p.z) + Math.abs(o.y - p.y) * 4 + cost; if (d < low) { low = d; best = { x: o.x, y: o.y, z: o.z, get }; } };
  for (const o of G.lying.values()) if (!o.by && ARMS[o.id]) look(o, 0, () => G.take(p, o.k)); for (const w of G.walls) if (rules.priceOf(m.mode, w.id) <= p.cash) look(w, 6, () => G.buy(p, w.n)); if (p.cash >= rules.FIND.chest) for (const c of G.chests) if (c.state === 'shut' && !c.high && (!c.golden || p.cash >= rules.FIND.golden)) look(c, 10, () => { G.open(p, c.n); p.restAt = m.now() + 1700; }); return best;
}

/* ---------- Who they are ---------- */
const NAMES = ['Haddock Barry', 'Cod Almighty', 'Trawler Trev', 'Chip Shop Chris', 'Mushy Pete', 'Dockside Deb', 'Skipper Sue', 'Batter Bits', 'Humber Hugh', 'Prawn Shaun', 'Scampi Sam', 'Net Curtis', 'Gillian Gill', 'Kipper Kaz', 'Salty Sandra', 'Vinegar Vince', 'Anchor Ange', 'Winkle Wayne', 'Crab Stick Rick', 'Tina Tuna', 'Pollock Paul', 'Whelk Wendy', 'Buoy George', 'Seagull Steven', 'Plaice Palace', 'Eel Pie Ian', 'Mackerel Mo', 'Shrimpy', 'Fog Horn Len', 'Tidal Dave', 'Kelp Kev', 'Barnacle Bev', 'Ice House Jan', 'Lobster Lorna', 'Rusty Rudder', 'Bilge Bill', 'Port Side Pam', 'Harbour Hal', 'Pier Pressure', 'Sole Survivor', 'Hake Heather', 'Ray Skate', 'Sprat Pat', 'Deckhand Dan', 'Galley Gaz', 'Mussel Mick', 'Oyster Olive', 'Squid Sid', 'Tartare Tara', 'Curry Sauce Carl', 'Pickled Egg Reg', 'Gravy Dave', 'Scraps', 'Large Haddock', 'Fish Cake Jake', 'Saveloy Roy', 'Battered Neil', 'Wet Fish Trish', 'Docker Doug', 'Freezer Fran', 'Pontoon Joan', 'Blundell Ben', 'Minnow Min', 'Bloater'];

// How much each gun is liked, and how far off they'll use it
const TASTE = { burst: [2, 16], revolver: [2, 40], smg: [5, 28], garand: [3, 70], rifle: [7, 60], minigun: [1, 35], pump: [3, 12], double: [2, 10], sweeper: [2, 13], bolt: [2, 90], marksman: [3, 80], flame: [1, 9], laser: [1, 45] };
/* How they fight. see: how far off they notice you. react: the least and most time before the first shot, in milliseconds. wander: how
   much their aim drifts. off: how far out it starts. pace, fight: metres a second, going somewhere and in a fight. crowd: how many of
   them will take on the same person at once. burst, rest: shots before letting go, and for how long. hear: how far off shooting brings
   them running. hunt: how many of them go after people instead of the objective. Large maps have five times as many of them, so each
   one is less of a handful */
const SMALL = { see: 60, react: [180, 420], wander: 0.034, off: [0.08, 0.17], pace: 8.8, fight: 7, crowd: 4, burst: [5, 10], rest: [150, 350], hear: 38, hunt: 0.3, strafe: true };
const LARGE = { see: 58, react: [650, 1350], wander: 0.072, off: [0.2, 0.36], pace: 7.6, fight: 5.6, crowd: 2, burst: [3, 6], rest: [550, 1200], hear: 0, hunt: 0, strafe: false };
const between = ([a, b]) => a + Math.random() * (b - a);
function outfit(m, p) {                                  // on spawning: a look in the shop
  Object.assign(p, { path: null, want: null, restAt: 0, foe: null, lookAt: 0, whim: Math.random(), planAt: 0, turnTo: p.yaw, err: [0, 0], stuck: 0, waitAt: null, chase: null, left: 0, dodgeAt: 0 }); const free = m.keeps; if (!m.M.shop || !m.canShop(p) || p.best !== 'sidearm' && p.best && !(free && Math.random() < 0.3)) return; if (free) { p.arms = {}; m.arm(p, 'sidearm'); }
  const can = Object.keys(TASTE).filter(id => rules.priceOf(m.mode, id) <= p.cash), liked = id => TASTE[id][0] * (free ? 1 : STORE[id].price); if (!can.length || Math.random() < (free ? 0.04 : 0.12)) { p.gun = GUN_IDS.indexOf(p.best); return; }
  let r = Math.random() * can.reduce((s, id) => s + liked(id), 0); for (const id of can) if ((r -= liked(id)) <= 0) { m.buy(p, id); break; } p.gun = GUN_IDS.indexOf(p.best); p.drawn = m.now() + 300;
}

const turn = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
function think(m, p, dt, now) {
  const nav = navOf(m.map), w = m.world, K = m.big ? LARGE : SMALL, early = now < (m.o.starts || 0);
  const goal = m.O.goal && !m.M.rounds, keen = !goal || p.whim < 0.55, taking = goal && m.o.flags?.some(f => (f.own !== p.team || Math.abs(f.k) < 1) && Math.hypot(f.x - p.x, f.z - p.z) < 4);
  /* Eyes, five times a second */
  if (now >= p.lookAt) {
    p.lookAt = now + 170 + Math.random() * 60; let best = null; const held = m.inHand(p), reach = held && TASTE[held.id]?.[1] || 25; let near = m.big ? Math.min(75, Math.max(26, reach * (reach > 60 ? 1 : 0.95))) : K.see; if (reach <= 60) near = Math.min(near, K.see); const eye = [p.x, p.y + 1.6, p.z];
    for (const q of m.live) {
      if (!m.foes(p, q)) continue; const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) * (q === p.foe ? 0.7 : 1); if (d >= near) continue;
      if (q !== p.foe && d > 5 && !(p.seen === q && now - p.hurtAt < 1500) && Math.abs(turn(p.yaw, Math.atan2(-dx, -dz))) > 1.05) continue; if (q !== p.foe) { let on = 0; for (const o of m.live) if (o.bot && o !== p && o.foe === q) on++; if (on >= K.crowd + (d < 9 ? 1 : 0)) continue; }        // enough of us on that one already
      if (!m.clear(eye, [q.x, q.y + 1.3, q.z])) continue; near = d; best = q;
    }
    if (best) { if (best !== p.foe) { p.metAt = now + between(K.react); p.left = 0; const r = between(K.off), a = Math.random() * TAU; p.err = [Math.cos(a) * r, Math.sin(a) * r * 0.6]; } p.foe = best; p.sawAt = now; } else if (p.foe && (now - p.sawAt > 700 || !p.foe.alive)) { if (K.hear && keen && !taking && p.foe.alive) { p.chase = { x: p.foe.x, y: p.foe.y, z: p.foe.z, until: now + 4500 }; p.planAt = 0; } p.foe = null; }
    // Nobody in sight, but somebody's shooting not far off
    if (K.hear && keen && !taking && !p.foe && !p.chase && !m.M.rounds) { let far = goal ? K.hear * 0.6 : K.hear; for (const q of m.live) if (m.foes(p, q) && now - (q.firedAt || 0) < 700) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < far) { far = d; p.chase = { x: q.x, y: q.y, z: q.z, until: now + 4000 }; } } if (p.chase) p.planAt = 0; }
  }
  const foe = p.foe?.alive ? p.foe : null, A = m.inHand(p), S = A && ARMS[A.id], F = A && STORE[A.id]; let pace = K.pace, still = false; if (p.chase && (now > p.chase.until || Math.hypot(p.chase.x - p.x, p.chase.z - p.z) < 2.5)) p.chase = null;

  /* Where to go */
  if (now >= p.planAt || !p.path) {
    p.want = m.big ? wanted(m, p) : null; const after = !m.M.rounds && p.chase, hunting = !after && !m.M.rounds && !p.want && p.whim < K.hunt; let g = p.want || after || (hunting ? null : m.O.goal?.(m, p)), wait = p.want || after ? 0 : m.O.wait || 0; p.planAt = now + 900 + Math.random() * 900;
    if (g && wait && Math.hypot(g.x - p.x, g.z - p.z) < wait) { if (!p.waitAt || now > p.waitAt) { p.waitAt = now + (m.big || m.M.rounds ? 1500 + Math.random() * 3000 : 700 + Math.random() * 1200); g = { x: g.x + (Math.random() - 0.5) * wait * 1.2, y: g.y, z: g.z + (Math.random() - 0.5) * wait * 1.2 }; } else g = null; }
    else if (!g && (!p.path || now > (p.huntAt || 0))) {       // no job: go looking for somebody, or just somewhere
      p.huntAt = now + (m.big ? 5000 + Math.random() * 5000 : 2500 + Math.random() * 2500); const them = m.live.filter(q => m.foes(p, q)), q = them.length && Math.random() < (m.big ? 0.75 : 0.92) ? them[Math.floor(Math.random() * them.length)] : null, n = m.big ? nav.places[Math.floor(Math.random() * nav.places.length)].goal : Math.floor(Math.random() * nav.x.length); g = q ? { x: q.x + (Math.random() - 0.5) * 8, y: q.y, z: q.z + (Math.random() - 0.5) * 8 } : { x: nav.x[n], y: nav.y[n], z: nav.z[n] };
    }
    if (!g && m.big && p.path && p.going) g = p.going;
    if (g) { p.going = p.want ? null : g; p.path = nav.route(p, g); p.step = 1; }
  }
  if (p.want && Math.hypot(p.want.x - p.x, p.want.z - p.z) < 1.9 && Math.abs(p.want.y - p.y) < 2) { p.want.get(); p.want = null; p.planAt = 0; }
  /* Search and Destroy: hands on the bomb */
  p.held = false; if (m.o.phase === 'live' && p.team === m.o.att || m.o.phase === 'planted' && p.team !== m.o.att) {
    const s = m.o.bomb || m.o.sites[m.o.site], close = Math.hypot(p.x - s.x, p.z - s.z), other = m.live.some(q => q !== p && q.bot && q.held && q.team === p.team);
    if (!other && close < (m.o.bomb ? 1.6 : 2.6) && (!foe || (m.o.busy?.by === p && m.o.busy.t > 2.5))) { p.held = still = true; } else if (!foe && !other && m.o.bomb && close < 4 && now >= (p.nearAt || 0)) { p.nearAt = now + 600; p.path = nav.path(nav.near(p.x, p.y, p.z), nav.near(s.x, s.y, s.z)); p.step = 1; }
  }

  /* Legs */
  let dx = 0, dz = 0; if (early || now < p.restAt) still = true;
  if (foe && S) { const d = Math.hypot(foe.x - p.x, foe.z - p.z), good = TASTE[A.id]?.[1] || 25; if (S.cls === 'Sniper') still ||= d > 12 && now - p.sawAt < 400; pace = K.fight;
    // In a fight they close in if they're too far off for their gun, and otherwise dodge from side to side
    if (K.strafe && !still && !p.held && now >= p.dodgeAt) { p.dodgeAt = now + 550 + Math.random() * 600; const far = d > good * 0.75, s = (Math.random() < 0.5 ? -1 : 1) * (2.5 + Math.random() * 2.5), x = (foe.x - p.x) / (d || 1), z = (foe.z - p.z) / (d || 1), on = far ? 5 : d < 5 ? -2 : 0.5, way = taking ? null : nav.path(nav.near(p.x, p.y, p.z), nav.near(p.x + x * on - z * s, p.y, p.z + z * on + x * s), 260); if (way) { p.path = way; p.step = 1; p.planAt = now + 1100; } } }
  if (!still && p.path && p.step < p.path.length) {
    let go = pace * dt; while (go > 0 && p.step < p.path.length) {
      const n = p.path[p.step], x = nav.x[n] - p.x, z = nav.z[n] - p.z, l = Math.hypot(x, z); if (l <= go + 0.02) { p.x = nav.x[n]; p.z = nav.z[n]; go -= l; p.step++; } else { p.x += x / l * go; p.z += z / l * go; go = 0; } if (l > 0.01) { dx = x / l; dz = z / l; }
    }
  } else if (!still && p.path) { p.path = null; if (p.going && Math.hypot(p.going.x - p.x, p.going.z - p.z) < 4) p.going = null; }
  const floor = w.floorAt(p.x, p.z, p.y + 0.1); p.fall = floor < p.y - 0.05 ? (p.fall || 0) + 18 * dt : 0; p.y = floor > p.y ? floor : Math.max(floor, p.y - p.fall * dt); p.flags = (p.y - floor < 0.1 ? 1 : 0) | (foe ? 4 : 0); if (foe && !p.aimAt) p.aimAt = now; if (!foe) p.aimAt = 0;

  /* Hands */
  if (foe) {
    const o = [p.x, p.y + 1.6, p.z], d = Math.hypot(foe.x - p.x, foe.z - p.z) || 0.1, wander = K.wander + (foe.flags & 2 ? 0.03 : 0), k = Math.exp(-dt * 1.3);
    p.err[0] = p.err[0] * k + (Math.random() - 0.5) * wander; p.err[1] = p.err[1] * k + (Math.random() - 0.5) * wander * 0.7;
    const lead = S?.shell ? d / S.speed : 0, tx = foe.x - p.x, tz = foe.z - p.z, yaw = Math.atan2(-tx, -tz) + p.err[0], pitch = Math.atan2(foe.y + 1.15 - o[1] + (S?.fall ? S.fall * lead * lead / 2 : 0), d) + p.err[1];
    const q = turn(p.yaw, yaw), most = 7 * dt; p.yaw += Math.max(-most, Math.min(most, q)); p.pitch = pitch;
    if (now > p.metAt && now - p.sawAt < 350 && Math.abs(q) < 0.12 && A && d < (F.range || 200)) {
      if (!p.fireAt || now >= p.fireAt) { if (!(p.left > 0)) p.left = Math.round(between(K.burst)); const ok = m.fire(p, { at: now - m.lobby.born, yaw: p.yaw, pitch: p.pitch, eye: 1.6, aim: S.cls === 'Sniper' ? 1 : 0.6, trick: 0, n: (p.n + 1) & 255 }); if (ok) p.fireAt = now + Math.max(S.rate * 1000, S.auto ? 0 : 220 + Math.random() * 160) + (S.auto ? --p.left > 0 ? 0 : between(K.rest) * (d < 8 ? 0.4 : 1) : m.big ? Math.random() * 300 : 0); }
    }
    if (d < 9 && !m.blades.some(b => b.by === p) && Math.random() < dt * 0.12) m.throw(p, p.yaw, p.pitch);
  } else {
    if (dx || dz) p.turnTo = Math.atan2(-dx, -dz); else if (Math.random() < dt * 0.6) p.turnTo = p.yaw + (Math.random() - 0.5) * 2.6;
    if (p.seen && now - p.hurtAt < 1200 && p.seen.alive) p.turnTo = Math.atan2(p.x - p.seen.x, p.z - p.seen.z);
    const q = turn(p.yaw, p.turnTo), most = 6 * dt; p.yaw += Math.max(-most, Math.min(most, q)); p.pitch *= 0.9;
  }
  if (A && !p.loading && (!A.ammo || (!foe && A.ammo < S.mag * 0.5))) { if (A.spare > 0) m.reload(p); else { const other = Object.values(p.arms).find(B => B !== A && (B.ammo || B.spare)); if (other) m.hold(p, GUN_IDS.indexOf(other.id)); else if (m.M.shop && !(m.big && p.arms.Pistol?.id === 'sidearm' && p.arms.Pistol.ammo)) m.arm(p, 'sidearm'), p.gun = GUN_IDS.indexOf('sidearm'); } }
  if (p.hp < 45 && !foe && p.drinks > 0 && !(p.sip > 0) && p.drunk < 0.5) m.hear(p, { t: 'drink' });
}
module.exports = { think, outfit, navOf, NAMES };
