/* The server's own copy of each map, built by the very same scripts the browser runs, so walls are where players see them */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');

const ROOT = path.join(__dirname, '..', 'js');
const FILES = ['core/settings', 'data/materials', 'data/maps', 'data/foes', 'data/weapons', 'data/cars', 'data/arenas', 'data/modes', 'world/generate', 'world/buildings', 'world/plants', 'world/houses', 'world/downtown', 'world/landmarks', 'world/sights', 'world/wonders', 'world/volcano', 'world/regions', 'world/seafront', 'world/arenas', 'world/pieces', 'world/suburb', 'world/skatepark', 'world/smallmaps', 'world/outskirts', 'world/middles', 'world/largemaps'];
// The height of the ground, worked out once every half metre: many times quicker to look up than to work out for every bullet
// given: the heights, if they've been worked out already
const bake = `function bake([w, d], given) {
  const real = terrain, M = 14, nx = Math.ceil((w + M) * 4) + 1, nz = Math.ceil((d + M) * 4) + 1, H = given || new Float32Array(nx * nz); if (!given) for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) H[j * nx + i] = real(i / 2 - w - M, j / 2 - d - M);
  terrain = (x, z) => { const a = (x + w + M) * 2, b = (z + d + M) * 2, i = Math.floor(a), j = Math.floor(b); if (!(i >= 0 && j >= 0 && i < nx - 1 && j < nz - 1)) return real(x, z); const u = a - i, v = b - j, k = j * nx + i; return (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + nx] * (1 - u) + H[k + nx + 1] * u) * v; };
  tools.exact = real; tools.terrain = terrain; tools.heights = H;
}
var down = null, wasDown = 0;
// Which props have been driven over. Every match on a map shares the map, so each one stands up its own before it looks at anything
function use(set, more) {
  if (down === set && !more && wasDown === (set ? set.size : 0)) return; const shift = (i, up) => { const s = props[i].solid; if (!s || !!s.out !== up) return; s.in ||= [...squares.values()].filter(l => l.includes(s)); s.out = !up; for (const l of s.in) if (up) l.push(s); else l.splice(l.indexOf(s), 1); };
  if (down !== set) for (const i of down || []) if (!set || !set.has(i)) shift(i, true); if (set) for (const i of set) shift(i, false); down = set; wasDown = set ? set.size : 0;
}
// Something a car can't go through
const walled = (x, y, z) => around(x, z).some(s => !s.loose && y < s.h && !(y < s.lo) && (s.box ? Math.abs(x - s.x) < s.hx && Math.abs(z - s.z) < s.hz : hypot(x - s.x, z - s.z) < s.r)) || y < terrain(x, z);`;
// All inside one function, as names shared across a whole context are slow to look up
const read = files => files.map(f => fs.readFileSync(path.join(ROOT, f + '.js'), 'utf8').replace("'use strict';", '')).join('\n');
const code = new vm.Script('(function () {' + read(FILES) + '\n'
  + ';var me = null, clock = 0;' + bake + 'var tools = { fanned, ARENAS, SIZES, MODES, TEAMS, mostOf, PAY, RULES, STORE, SPIN, SLASH, inSlash, forSale, STREAKS, hasStreaks, gullAt, planeAt, AMMO_PRICE, freeGuns, priceOf, refillOf, LADDER, HOLDS, holdOf, FIND, GARAGE, TIERS, STOREY, MODELS, PAINTS, PROPS, rollCar, painted, limitOf, modesFor, timeOf, props, use, walled, pumpsAt, GUN_IDS, ARMS, THROWN, LEAD, EACH, TAIL, LOADED, TAU, scatter, looseness, faded, warm, lethal, bodyOf, lowness, sliding, runOf, struck, flyBlade, flyShell, facing, config, DIFFICULTY, readyArenas, load(id, bare) { W = makeWorld(ARENAS[id].seed, null, { id, ...ARENAS[id] }); build(); scenery.length = 0; if (!bare) bake(ARENAS[id].edge); return W; }, raise(H) { bake(ARENAS[W.mp.id].edge, H); }, terrain, floorAt, blocked, around, rayWorld }; window.tools = tools; })();', { filename: 'maps' });
function fresh() {
  const room = { window: {}, matchMedia: () => ({ matches: false }), console };
  vm.createContext(room); code.runInContext(room); return room.window.tools;
}
const rules = fresh(), worlds = new Map();
// bare: leave the heights of the ground for later, as they take longest. Whoever asks for the map properly gets them done
function worldOf(id, bare) {
  if (!worlds.has(id)) { const t = fresh(), W = t.load(id, bare); worlds.set(id, { W, t, bare: !!bare, heights: t.heights, exact: t.exact, edge: rules.ARENAS[id].edge, terrain: t.terrain, floorAt: t.floorAt, blocked: t.blocked, rayWorld: t.rayWorld, around: t.around, props: t.props, use: t.use, walled: t.walled, pumpsAt: t.pumpsAt }); }
  const w = worlds.get(id); if (w.bare && !bare) raise(w); return w;
}
function raise(w, heights) { w.t.raise(heights); w.bare = false; w.exact = w.t.exact; w.terrain = w.t.terrain; w.heights = w.t.heights; }

/* Whether someone could have got from where they were to where they say they are. `p` keeps an allowance that fills up with time, so a
   late bunch of messages after a hiccup is fine but steadily going too fast is not */
const PACE = 40, SPARE = 24;                             // m/s, a little over the quickest thing on foot, and metres
function canMove(world, p, x, y, z, now) {
  const dt = Math.min(1, Math.max(0, (now - p.movedAt) / 1000)), far = Math.hypot(x - p.x, y - p.y, z - p.z), room = Math.min(SPARE, p.room + dt * PACE);
  if (Math.hypot(x, z) > world.W.arena + (world.W.mp.big ? 3.5 : 0.5)) return false;
  if (far > room) return false;
  if (y < world.terrain(x, z) - 0.6 || y > world.W.lid(x, z)) return false;
  // Something solid in the way, both at the waist and at the head (climbing over a ledge clears one of them)
  const steps = Math.max(1, Math.ceil(far / 0.3));
  for (let i = 1; i <= steps; i++) { const t = i / steps, X = p.x + (x - p.x) * t, Y = p.y + (y - p.y) * t, Z = p.z + (z - p.z) * t; if (world.blocked(X, Y + 0.9, Z) && world.blocked(X, Y + 1.6, Z)) return false; }
  // Hanging about in mid-air
  const near = y - world.floorAt(x, z, y + 0.1) < 0.7 || [[0.9, 0], [-0.9, 0], [0, 0.9], [0, -0.9]].some(([a, b]) => world.blocked(x + a, y + 0.9, z + b));
  if (near || y < p.y - 0.02) p.airAt = now; else if (now - p.airAt > 5000) return false;
  p.room = room - far; p.movedAt = now; return true;
}
module.exports = { rules, worldOf, worlds, raise, canMove, FILES, read, bake };
