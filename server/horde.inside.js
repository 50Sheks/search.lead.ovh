/* Co-op enemies. This isn't a module: horde.js joins it on to the end of the game's own scripts, inside the same function, so the
   enemies here are the very same code as when you're on your own. What a browser would have shown or played is noted down and sent on */

/* ---------- Things only a browser has ---------- */
var tone = (...a) => note('t', ...a), hiss = (...a) => note('h', ...a), sound = new Proxy({}, { get: (_, name) => (...a) => note('s', name, ...a) });
var polish = () => {}, stepMedals = () => {}, medal = () => {}, splatScreen = () => {}, earn = n => n, blow = null;
var award = (points, label, style) => note('w', points, label, style), decorate = (f, how) => { if (!hitting) note('k', f.type, how, r2(f.x), r2(f.y), r2(f.z)); };
var lines = 0, host = null, team = [], serial = 0, quiet = null, deaf = false, hush = false, hitting = false, puffs = 0, flown = [], byN = new Map();
const HOWS = ['shot', 'blast', 'saber', 'bat', 'sonic', 'nuke', 'car', 'rival'], r2 = v => typeof v === 'number' ? Math.round(v * 100) / 100 : v;
// What someone can have done to an enemy, and the least and most each may be. In the same order as in js/net/coop.js
const MARKS = [['stalled', 0, 6], ['burn', 0, 6], ['slow', 0, 8], ['slowBy', 0.3, 1], ['held', 0, 2], ['shove', 0, 30], ['sx', -1, 1], ['sz', -1, 1], ['spikes', 0, 1], ['volts', 0, 3], ['air', 0, 30], ['rise', -20, 20], ['hopV', 0, 30], ['dx', -1, 1], ['dz', -1, 1], ['x', -512, 512], ['y', -99, 400], ['z', -512, 512], ['turned', 0, 120], ['torch', 0, 1], ['split', 0, 8]];
const STATES = ['walk', 'truck', 'stand', 'stomp', 'spew', 'bite', 'charge', 'ready', 'roar', 'howl', 'swipe', 'tail', 'pounce', 'gore', 'shell', 'salvo', 'fire', 'call', 'harpoon', 'reel', 'breach', 'warn', 'slam', 'throw', 'leapfish', 'spit', 'bombs', 'fuel', 'open', 'dig', 'spared', 'beached', 'crash'];

// Something to see or hear. Noises go to whoever it's aimed at, as they're already as loud as they'd be for them. The rest is for everyone
function note(kind, ...a) {
  if (hush && 'sthopb'.includes(kind) || muffle < 0.25 && 'sth'.includes(kind)) return;
  if (kind === 's' || kind === 't' || kind === 'h' || kind === 'o' || kind === 'w' || kind === 'k' || kind === 'y') { const p = kind === 'w' || kind === 'k' ? stepped?.owner || me?.p : me?.p; if (p && p.in && (kind === 'w' || kind === 'k' || p !== quiet) && p.notes.length < 60) p.notes.push([kind, ...a.map(r2)]); return; }
  for (const p of team) if (p.in && p !== quiet && p.notes.length < 90) p.notes.push([kind, ...a]);
}
puff = (x, y, z, n, speed, color, glow, size) => { if (hush || puffs++ > 40) return; const a = ['p', r2(x), r2(y), r2(z), n, r2(speed), color ? color.map(r2) : 0, glow || 0, size || 0.09]; for (const p of team) if (p.in && p !== quiet && p.notes.length < 60 && hypot(p.me.x - x, p.me.z - z) < 100) p.notes.push(a); };
pop = (text, style, color) => note('o', text, style || '', color || ''); banner = (text, sub) => note('b', text, sub || '');
hitMark = zap = burst = () => {}; var quake = () => { for (const p of team) if (p.in) p.notes.push(['v']); }; dropChest = topple = prizes = () => {}; ring = (x, z, max, dmg) => { rings.push({ x, z, max, dmg }); }; hurtCar = (c, amount) => host.dent(c, amount);

/* ---------- Who's playing ---------- */
const someone = p => ({ p, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, hp: 100, on: { camo: 0 }, arms: {}, driving: false, ground: true, low: 0, drunk: 0, safe: -9, hurtAt: -9 });
const up = p => p.in && p.alive, be = p => { me = p.me; hunt = p.hunt; car = p.car || undefined; me.driving = !!p.car; return p; };
const anyone = () => { const l = team.filter(up); return l.length ? pick(l) : team.find(p => p.in) || team[0]; };
var stepped = null;                                      // the enemy having its turn
// Everyone is after whoever's nearest, and doesn't change its mind over a step or two
chase = f => {
  stepped = f; if (f.turned > 0 && f.owner?.in) { be(f.owner); return; }
  if (!f.who || !up(f.who) || clock > f.whoAt) {
    f.whoAt = clock + rand(0.4, 0.7); let best = null, least = 1e9;
    for (const p of team) { if (!up(p)) continue; const d = hypot(p.me.x - f.x, p.me.z - f.z) * (p === f.who ? 0.7 : 1) + (p.me.on.camo > 0 ? 1e4 : 0); if (d < least) { least = d; best = p; } }
    if (best !== f.who) { f.locked = false; f.aim = 0; } f.who = best || f.who || team[0];
  }
  be(f.who);
};
nearestTo = (x, z) => { let l = 1e9; for (const p of team) if (p.in) l = Math.min(l, hypot(x - p.me.x, z - p.me.z)); return l; }; somebody = () => anyone().me;
arrival = (one => () => { be(anyone()); return one(); })(arrival);
direct = (one => dt => { for (const p of team) if (up(p)) { be(p); one(dt); } })(direct);
spawn = (one => (...a) => { one(...a); const f = foes[foes.length - 1]; f.n = serial = serial % 65535 + 1; byN.set(f.n, f); })(spawn);
deliver = (one => () => { be(anyone()); const c = one(); if (c) { cars.splice(cars.indexOf(c), 1); host.deliver(c); } })(deliver);
captured = (one => f => { const c = one(f); if (c) { cars.splice(cars.indexOf(c), 1); host.deliver(c, 0.2); } return c; })(captured);
yank = f => { if (!victim) note('y', r2(f.x), r2(f.z)); };
hurtMe = (amount, x, z) => { if (victim) { maul(victim, amount, x, z, actor); return; } if (deaf || !up(me.p)) return; if (me.p.car) host.dent(me.p.car, amount, true); host.tell(me.p, { t: 'ouch', n: r2(amount), x: r2(x), z: r2(z) }); };
felled = (f, how, dir) => { if (!hitting && !(f.turned > 0) && f.owner?.in && f.burn > 0) f.owner.kills++; foes.splice(foes.indexOf(f), 1); for (const p of team) if (p.in) p.notes.push(['d', f.n, HOWS.indexOf(how), r2(dir[0]), r2(dir[2])]); };
// Browsers work out for themselves whether they were too close. Here it's only for what it does to other enemies and cars
explode = (one => (f, mine) => { const was = [deaf, hush]; for (const p of team) if (p.in) p.notes.push(['x', f.type, r2(f.x), r2(f.y), r2(f.z)]); deaf = hush = true; one(f, mine); [deaf, hush] = was; })(explode);
nextWave = (one => () => {
  be(anyone()); hush = true; one(); hush = false; const q = W.round(wave.n); host.page(wave.n, wave.size, q.seconds, q.note);
})(nextWave);

const inside = {
  set host(h) { host = h; }, use, walled, pumpsAt, blocked, terrain, floorAt, props, MODELS,
  begin(seed, hard = 'normal') {
    W = makeWorld(seed); TYPES = W.types; setDial(TYPES, hard); if (W.lab) return null; build(); scenery.length = 0; mode = 'playing';
    foes = []; balls = []; bits = []; corpses = []; trails = []; rings = []; fields = []; chests = []; loot = []; shells = []; spells = []; bursts = []; cars = []; gun = { cls: '' }; flash = shake = 0;
    faraway = []; wave = { n: 0, queue: [], left: 0, spare: 0, rest: 2.2 }; stats = { kills: 0, combo: 0, comboAt: -9, hit: true, pageKills: 0 }; this.kinds = Object.keys(TYPES); return { arena: W.arena, garage: W.cars, start: W.start };
  },
  someone, freshHunt: () => ({ wait: 0, calm: 0, peace: -9 }),
  size(n) { people = n; }, get page() { return wave.n; }, get left() { return wave.left; }, get marks() { return faraway; }, get foes() { return foes; }, get clock() { return clock; },
  join(p) { team.push(p); }, leave(p) { team = team.filter(q => q !== p); for (const f of foes) { if (f.who === p) f.who = null; if (f.owner === p) f.owner = null; } },
  step(dt, list) {
    if (!team.some(p => p.in)) return; clock += dt; cars = list; puffs = 0; stepped = null; be(anyone()); stepWave(dt); stepFoes(dt); stepped = null;
    // What's been thrown carries on in the browsers. It's only counted here, so there's never too much in the air at once
    for (const b of balls) { if (!b.told) { b.told = true; b.until = clock + 1.6; note('f', ...[b.x, b.y, b.z, b.vx, b.vy, b.vz, b.r, b.dmg].map(r2), b.color ? b.color.map(r2) : 0, b.bomb ? [r2(b.bomb.x), r2(b.bomb.z), b.bomb.time, b.bomb.gas ? 1 : 0] : 0); } } balls = balls.filter(b => clock < b.until);
    for (const q of rings) if (q.dmg) note('r', r2(q.x), r2(q.z), r2(q.max), r2(q.dmg), q.v || 0); rings = [];
    for (const t of trails) if (t.red && lines++ < 14) note('l', ...t.a.map(r2), ...t.b.map(r2)); trails = []; lines = 0; for (const l of [bits, corpses, fields, spells, bursts]) l.length = 0;
    if (byN.size > foes.length + 200) { byN.clear(); for (const f of foes) byN.set(f.n, f); }
  },
  // Somebody's shot, blast, blade or bumper
  hit(p, n, amount, how, dx, dz) {
    const f = byN.get(n), k = HOWS[how & 127]; if (!f || f.hp <= 0 || !foes.includes(f) || !k || !(amount > 0) || amount > 1e9 || (f.turned > 0 && k !== 'nuke') || (k === 'saber' || k === 'bat') && Date.now() > (p.bladeTill || 0)) return;
    be(p); quiet = p; hitting = true; stepped = null; via = null; f.hitPart = how & 128 ? 0 : 1; try { wound(f, amount, k, [dx, 0, dz], true); if (!TYPES[f.type].roam) { f.who = p; f.whoAt = clock + 1; } } finally { quiet = null; hitting = false; }
    if (f.hp <= 0) p.kills++;
  },
  mark(p, n, key, v) {
    const f = byN.get(n), M = MARKS[key]; if (!f || f.hp <= 0 || !foes.includes(f) || !M || !Number.isFinite(v)) return; const [k, lo, hi] = M, T = TYPES[f.type]; v = clamp(v, lo, hi); be(p); quiet = p; f.owner = p;
    if (k === 'turned') { if (v > 0 && !(f.turned > 0) && canTurn(f)) turnCoat(f, false); }
    else if (k === 'torch') f.torch = v > 0 && f.turned > 0; else if (k === 'spikes') f.spiked = v > 0; else if (k === 'volts' || k === 'split') f[k] = clock + v;
    else if (k === 'x' || k === 'z') { if (!T.roam && Math.abs(v - f[k]) < 30 && hypot(k === 'x' ? v : f.x, k === 'z' ? v : f.z) < W.arena) f[k] = v; }
    else if (k === 'y') { if (!T.roam) f.y = clamp(v, terrain(f.x, f.z) - 0.2, terrain(f.x, f.z) + 40); }
    else if (T.roam && k !== 'burn' && k !== 'slow' && k !== 'slowBy' && k !== 'stalled') { /* too big to be thrown about */ }
    else { f[k] = v; if (k === 'held' || k === 'stalled') { f.aim = f.wind = f.slide = f.dive = f.atk = f.fuse = 0; f.locked = false; } }
    quiet = null;
  },
  // Everything a car going up does to enemies near it. by: who gets the points
  bomb(x, y, z, by) { be(by || anyone()); deaf = true; quiet = null; stepped = null; const S = CAR_BOMB; for (const f of [...foes]) { const T = TYPES[f.type], dx = f.x - x, dz = f.z - z, l = Math.max(0.01, hypot(dx, f.y + T.mid * f.scale - y, dz) - T.girth * f.scale), n = hypot(dx, dz) || 1; if (f.hp > 0 && l < S.reach && !(f.turned > 0) && damage(f, S.dmg * (1 - l / S.reach * 0.6), 'blast', [dx / n, 0, dz / n])) award(T.worth + 50, S.label); } deaf = false; },
  // Somewhere clear beside whoever is still standing
  spot(p) {
    const mate = team.find(q => q !== p && up(q) && !q.car) || team.find(q => q !== p && up(q)), x0 = mate ? mate.me.x : W.start.x, z0 = mate ? mate.me.z : W.start.z, y0 = mate ? mate.me.y : terrain(x0, z0);
    for (let i = 1; i < 60; i++) { const a = i * 2.4, l = (mate ? 1.6 : 0.2) + 0.5 * Math.sqrt(i), x = x0 + Math.cos(a) * l, z = z0 + Math.sin(a) * l, y = floorAt(x, z, y0 + 0.6); if (hypot(x, z) < W.arena - 2 && Math.abs(y - y0) < 1.5 && [[0, 0], [0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4]].every(([u, v]) => !blocked(x + u, y + 0.5, z + v) && !blocked(x + u, y + 1.6, z + v))) return [x, y, z]; }
    return [W.start.x, terrain(W.start.x, W.start.z), W.start.z];
  },
  /* 20 bytes each, and a few more for giants and for foxes taking aim. js/net/coop.js reads them back */
  write(b, o) {
    b.writeUInt16LE(Math.min(foes.length, 400), o); o += 2; const share = (v, most) => Math.round(clamp(v / most, 0, 1) * 255);
    for (const f of foes.slice(0, 400)) {
      const T = TYPES[f.type], aim = f.aim > 0, at = v => Math.round(clamp(v, -511, 511) * 64);
      b.writeUInt16LE(f.n, o); b[o + 2] = this.kinds.indexOf(f.type); b.writeInt16LE(at(f.x), o + 3); b.writeInt16LE(at(f.y), o + 5); b.writeInt16LE(at(f.z), o + 7); b[o + 9] = Math.round(((f.yaw % TAU + TAU) % TAU) / TAU * 255);
      b.writeUInt16LE(Math.max(1, Math.round(clamp(f.hp / f.max, 0, 1) * 65535)), o + 10);
      b.writeUInt32LE(((T.roam || T.still ? f.awake : f.on) ? 1 : 0) | (f.slide > 0 ? 2 : 0) | (f.dive > 0 ? 4 : 0) | (f.air > 0 ? 8 : 0) | (f.fuse > 0 ? 16 : 0) | (f.locked ? 32 : 0) | (f.snap ? 64 : 0) | (f.stalled > 0 ? 128 : 0) | (f.spiked ? 256 : 0) | (f.burn > 0 ? 512 : 0) | (f.slow > 0 ? 1024 : 0) | (f.turned > 0 ? 2048 : 0) | (f.torch ? 4096 : 0) | (f.volts > clock ? 8192 : 0) | (aim ? 16384 : 0) | (f.held > 0 ? 32768 : 0)
        | (f.duck ? 65536 : 0) | (f.gunup ? 131072 : 0) | (f.jets ? 262144 : 0) | (f.state === 'call' ? 524288 : 0) | (f.team === 'wild' ? 1048576 : 0) | (f.shotAt > clock - 0.11 ? 2097152 : 0) | (f.chute ? 4194304 : 0) | (f.rider === false ? 8388608 : 0) | (f.tailless ? 16777216 : 0) | (f.threw > 0 ? 33554432 : 0) | (T.roam ? 67108864 : 0) | (f.split > clock ? 134217728 : 0), o + 12);
      b[o + 16] = share(f.atk || 0, 0.6); b[o + 17] = share(f.wind || 0, 0.6); b[o + 18] = f.load > 0 ? 1 + share(1 - f.load / f.loadFor, 1.01) : 0; b[o + 19] = Math.round(f.max / T.hp * 50); o += 20;
      if (T.roam) { b[o] = Math.max(0, STATES.indexOf(f.state)); b[o + 1] = share(f.st || 0, 5); b[o + 2] = T.kind === 'kraken' ? f.arm || 0 : share(f.morph || 0, 1); b.writeInt8(Math.round(clamp(f.tilt || 0, -1.2, 1.2) * 100), o + 3); o += 4; }
      if (aim) { b.writeInt16LE(at(f.ax), o); b.writeInt16LE(at(f.ay), o + 2); b.writeInt16LE(at(f.az), o + 4); b[o + 6] = share(f.aim, 2); o += 7; }
    }
    return o;
  }
};
window.inside = inside;
