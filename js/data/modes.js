/* The rules of multiplayer: game modes, teams, what guns cost and how hard they hit people. The server reads this file too,
   and it's the server's copy that counts, so changing it in a browser changes nothing */
'use strict';

const TEAMS = [{ name: 'Grimsby', color: [0.25, 0.55, 1], css: '#6fb0ff' }, { name: 'Cleethorpes', color: [1, 0.36, 0.2], css: '#ff8f6b' }];
/* limit: what ends the match, unless the host picks another number, and to: what it's a number of. Points people get for themselves are
   only for the scoreboard. time: seconds before whoever is ahead wins.
   shop: whether you can buy guns. solo: everyone for themselves. big: the limit on large maps. Without one it's for small maps only,
   and without a limit it's for large maps only */
const MODES = {
  conq: { name: 'Conquest', does: 'Take the flags and hold them. You come back at the ones your team has', to: 'points', big: 1000, time: 600, shop: true },
  tdm: { name: 'Team Deathmatch', does: 'Kill the other team', to: 'kills', limit: 75, big: 200, time: 600, shop: true },
  ffa: { name: 'Free-for-All', does: 'Everyone for themselves', to: 'kills', limit: 30, big: 30, time: 600, shop: true, solo: true },
  dom: { name: 'Domination', does: 'Stand by the flags to take them. Each one you hold earns points', to: 'points', limit: 200, time: 600, shop: true },
  kc: { name: 'Kill Confirmed', does: 'Pick up the tags of whoever your team kills', to: 'tags', limit: 60, big: 150, time: 600, shop: true },
  hard: { name: 'Hardpoint', does: 'Hold the marked area. It moves every minute', to: 'seconds', limit: 250, big: 500, time: 600, shop: true },
  gun: { name: 'Gun Game', does: 'Every kill gives you the next gun. First to use them all wins', to: 'guns', limit: 16, time: 600, solo: true, fixed: true },
  snd: { name: 'Search and Destroy', does: 'One life a round. Plant the bomb, or stop it', to: 'rounds', limit: 4, time: 100, shop: true, rounds: true }
};
const limitOf = (mode, size) => MODES[mode][size === 'large' ? 'big' : 'limit'], modesFor = size => Object.keys(MODES).filter(m => limitOf(m, size)), timeOf = (mode, size) => MODES[mode].time * (size === 'large' ? 2 : 1);
const mostOf = (mode, size) => limitOf(mode, size) * 10;        // the most a host can ask for
const PAY = { start: 500, respawn: 150, kill: 100, head: 50, assist: 50, capture: 100, tag: 50, round: 1000, lost: 600, first: 800 };
const RULES = { back: 3, safe: 1.5, shopTime: 10, shopNear: 4, open: 15, brief: 5, flag: 4.5, hill: 5, site: 3.5, plant: 4, defuse: 6, fuse: 40, getReady: 15, move: 60, vote: 15 };        // seconds and metres. open: everyone's held still that long at the start, to buy guns. brief: the same where there's no shop
/* Large maps, where nobody can shop. chest, golden: points to open one. shut: seconds before it can be opened again. lie: seconds a
   dropped gun lies there */
const FIND = { chest: 400, golden: 900, roll: 1.5, shut: 45, lie: 35, reach: 3, walls: ['burst', 'smg', 'pump', 'marksman', 'garand', 'bolt'] };
/* Cars there. tough: how many times harder to destroy than on your own. blast: the same for what explosions do to them. back: seconds
   until the next one arrives. left: seconds before one nobody wants goes back. fuse: seconds to get out */
const GARAGE = { tough: 3, blast: 5, back: 30, left: 60, fuse: 2.2, reach: 7, dmg: 140, pace: 95 };

/* What's for sale, cheapest first in each class. dmg: to a body, out of 100 health. head, legs: multiples of it. The rest of a gun is as it is in weapons.js.
   splash: metres its blast reaches. slow: seconds it slows people down for. numb: it slows their aim as well. burn: sets them alight, for secs at dps.
   crate: never for sale, only found in supply crates */
const STORE = {
  sidearm: { price: 0, dmg: 22.5, head: 2 }, burst: { price: 250, dmg: 12.6, head: 1.5 }, revolver: { price: 450, dmg: 55, head: 2 }, heavy: { price: 400, dmg: 34, head: 1.9 },
  smg: { price: 500, dmg: 14.5, head: 1.5 }, garand: { price: 750, dmg: 36, head: 2.2 }, rifle: { price: 800, dmg: 20.5, head: 1.7 }, minigun: { price: 1800, dmg: 9.5, head: 1.3 },
  pump: { price: 500, dmg: 12.2, head: 1.2 }, tactical: { price: 900, dmg: 10.5, head: 1.2 }, double: { price: 650, dmg: 20, head: 1.2 }, sweeper: { price: 1100, dmg: 7.2, head: 1.2 },
  bolt: { price: 700, dmg: 100, head: 2, legs: 0.7 }, enfield: { price: 650, dmg: 80, head: 2, legs: 0.8 }, marksman: { price: 750, dmg: 48, head: 2.2 }, rail: { price: 1600, dmg: 130, head: 2 },
  grenade: { price: 1000, dmg: 95, splash: 4.5, crate: true }, foam: { price: 1200, dmg: 60, splash: 5, slow: 2.5, crate: true }, rocket: { price: 1500, dmg: 140, splash: 4.5, crate: true },
  flame: { price: 900, dmg: 7, range: 13, burn: { secs: 3, dps: 14 }, crate: true }, stasis: { price: 900, dmg: 5.5, range: 24, slow: 1.5, numb: true, crate: true }, laser: { price: 1300, dmg: 8.5, head: 1.5, range: 80, crate: true },
  saber: { price: 0, dmg: 75 }, katana: { price: 250, dmg: 90 }, bat: { price: 250, dmg: 90 }, axe: { price: 350, dmg: 65 }
};
const forSale = id => Object.hasOwn(STORE, id) && !STORE[id].crate;
/* Killstreaks. kills: how many in one life it takes. secs: how long it lasts. bot: whether bots get it too. G calls one in.
   crate: boost is how much harder the gun in it hits, until whoever has it dies. trawler: shells land wait seconds after you mark the spot, up
   to off metres from it. geese: rest is seconds between pecks. ac130: rate, dmg and splash as for guns, off: how far they stray, lens: its view */
const STREAKS = {
  gull: { name: 'Spotter gull', kills: 3, secs: 20, hp: 60, bot: true, does: 'Shows the enemy on your minimap' },
  crate: { name: 'Supply crate', kills: 4, secs: 40, fall: 3, reach: 2, boost: 1.4, bot: true, guns: ['flame', 'stasis', 'laser', 'rocket', 'grenade', 'foam'], does: 'Drops a special weapon anyone can take' },
  trawler: { name: 'Trawler strike', kills: 5, secs: 4, wait: 2, shells: 3, gap: 0.35, off: 3, range: 90, dmg: 150, splash: 6, reach: 6, does: 'Three shells where you point' },
  geese: { name: 'Goose flock', kills: 9, secs: 10, n: 5, hp: 30, dmg: 30, pace: 9.5, rest: 1.2, see: 45, does: 'Five geese go after the enemy' },
  ac130: { name: 'AC-130', kills: 13, secs: 25, hp: 900, speed: 190, low: -0.3, does: 'You man the guns', guns: [
    { name: '105 mm', rate: 5, dmg: 320, splash: 10, off: 0, lens: 40 }, { name: '40 mm', rate: 0.65, dmg: 150, splash: 4.8, off: 0.006, lens: 30 }, { name: '25 mm', rate: 0.13, dmg: 45, splash: 2.4, off: 0.012, lens: 20 }] }
};
const hasStreaks = mode => !MODES[mode].fixed;           // not in Gun Game, where every kill already changes your gun
// Where the gull and the AC-130 are at a time, in milliseconds. Both ends work it out, so nobody has to be told
const gullAt = (s, t) => { const a = (t - s.at) / 1600 + s.k; return [s.x + Math.sin(a) * 8, s.y + 15 + Math.sin(a * 0.7), s.z + Math.cos(a) * 8]; };
const TURN = 0.1, planeAt = (s, t) => { const a = (t - s.at) / 1000 * TURN + s.k; return [s.x + Math.sin(a) * 52, s.y + 66, s.z + Math.cos(a) * 52]; };        // radians a second
const AMMO_PRICE = id => Math.max(50, STORE[id].price * COST.refill);
// What it costs in a mode. Only modes played in rounds charge for guns: in the rest they're free, and you keep them when you die
const freeGuns = mode => !MODES[mode].rounds, priceOf = (mode, id) => freeGuns(mode) ? 0 : STORE[id].price, refillOf = (mode, id) => freeGuns(mode) ? 0 : AMMO_PRICE(id);
const LADDER = ['sidearm', 'burst', 'heavy', 'revolver', 'pump', 'tactical', 'double', 'smg', 'sweeper', 'rifle', 'garand', 'marksman', 'enfield', 'bolt', 'minigun', 'rail'];        // Gun Game
/* You carry two main guns and a pistol. Where a gun would go: where you've already got it, or an empty place, or in place of the one in
   your hands. arms: what's in each place. hand: which of them you're holding */
const HOLDS = ['Main', 'Second', 'Pistol'];
const holdOf = (arms, id, hand) => HOLDS.find(h => arms[h]?.id === id) || (ARMS[id].cls === 'Pistol' ? 'Pistol' : HOLDS.find(h => h !== 'Pistol' && !arms[h]) || (hand === 'Second' ? 'Second' : 'Main'));
const GUN_IDS = Object.keys(ARMS);                       // a gun is sent as its place in this list

/* Where a shot really goes, given how loosely it was fired. Both ends work it out from the same numbers, so nobody has to be told */
function scatter(seed, n, i, yaw, pitch, loose, even = false) {        // even: spread out all over, as pellets are. Bullets bunch up in the middle
  let h = Math.imul(seed ^ Math.imul(n + 1, 0x9E3779B1), 0x85EBCA6B) ^ Math.imul(i + 1, 0xC2B2AE35); const next = () => { h = Math.imul(h ^ h >>> 15, 2246822519) + 0x6D2B79F5 | 0; h ^= h >>> 13; return (h >>> 0) / 4294967296; };
  const a = next() * TAU, q = next(), k = (even ? Math.sqrt(q) : q) * loose; return facing(yaw + Math.cos(a) * k, clamp(pitch + Math.sin(a) * k, -1.55, 1.55));
}
/* Holding the trigger down makes a gun hotter, from 0 to 1, and its shots go wider. It cools once you let go, and reloading puts it
   right. HEAT: how many shots in a row it takes to get as bad as it gets. t: seconds. H: {heat, heatAt}, kept for each gun */
const HEAT = { smg: 16, rifle: 12, burst: 12, minigun: 60, garand: 5, sidearm: 6, revolver: 3, pump: 3, double: 2, sweeper: 6, tactical: 4, heavy: 4 };
const heatOf = (H, S, t) => H?.heat ? clamp(H.heat - Math.max(0, t - H.heatAt - S.rate * 1.3) * 2.2, 0, 1) : 0;
function warm(H, id, S, t) { const h = heatOf(H, S, t); H.heat = HEAT[id] ? Math.min(1, h + 1 / HEAT[id]) : 0; H.heatAt = t; return h; }        // for one shot: how hot it was
// From the hip, in degrees: a first shot, and after holding the trigger down. Aiming is what makes a gun accurate
const HIP = { smg: [1.7, 3.8], rifle: [2.6, 5], garand: [2.8, 4.2], minigun: [2.4, 4.2], sidearm: [1.8, 3.4], revolver: [2.2, 4], heavy: [2, 3.8], burst: [1.8, 4.2] };
for (const id in HIP) ARMS[id].wild = HIP[id].map(d => d * Math.PI / 180);
// How much of a gun's damage is left t metres away. drop: [all of it up to here, the least from here on, how much that is]. Other guns lose it slowly
const faded = (S, t, least) => S.drop ? lerp(1, S.drop[2], clamp((t - S.drop[0]) / (S.drop[1] - S.drop[0]), 0, 1)) : S.range ? clamp(1.6 - t / S.range * 0.6, least, 1) : 1;
// noAim: some are only ever fired from the hip, so they're as steady there as if half aimed
const looseness = (S, aim, heat = 0) => S.noAim && aim !== 0.6 ? looseness(S, 0.6, heat) : S.wild ? lerp(lerp(S.wild[0], S.wild[1], heat), S.spread * (0.18 + heat * (S.spinUp ? 0.3 : 0.5)), aim) : S.cls === 'Sniper' ? aim >= 0.9 ? 0 : 0.055 * (1 - aim) + 0.01 : S.spray ? 0 : (S.spread || 0.004) * (S.pellets ? lerp(1, 0.75, aim) + heat * 0.2 : lerp(0.7, 0.18, aim) + heat * (S.spinUp ? 0.3 : 0.5));
// Where someone can be hit: [x, y, z, radius, which part], head first. slid: how far into a slide they are, 0 to 1
// run: how fast they're running forwards, -1 to 1. It tips them over a little and stretches their legs out, just as it's drawn
const runOf = (vx, vz, yaw) => clamp(-(vx * Math.sin(yaw) + vz * Math.cos(yaw)) / 11, -1, 1);
const PRONE = [[0.4, -0.02, 0.19], [0.27, 0.3, 0.26], [0.2, 0.6, 0.22], [0.17, 0.85, 0.19], [0.15, 1.1, 0.17], [0.15, 1.1, 0.17], [0.13, 1.5, 0.15], [0.13, 1.5, 0.15]];       // height, how far behind the head, radius
/* Nobody crouches and slides at once, so both flags together mean lying down. 0 up, 1 crouching, 2 flat */
const lowness = flags => flags & 128 ? 0 : (flags & 34) === 34 ? 2 : (flags & 34) === 32 ? 1 : 0, sliding = flags => (flags & 34) === 2;
function bodyOf(x, y, z, yaw, slid, run = 0, duck = 0) {        // slid, duck: how far into a slide or a crouch, 0 to 1. duck goes on to 2, lying flat
  const flat = Math.max(0, duck - 1); duck = Math.min(1, duck); if (flat > 0) { const up = bodyOf(x, y, z, yaw, slid, run, 1), s = Math.sin(yaw), c = Math.cos(yaw); return up.map(([X, Y, Z, r, part], i) => [lerp(X, x + s * PRONE[i][1], flat), lerp(Y, y + PRONE[i][0], flat), lerp(Z, z + c * PRONE[i][1], flat), lerp(r, PRONE[i][2], flat), part]); }
  const s = Math.sin(yaw), c = Math.cos(yaw), tip = run * (1 - slid) * 0.1, step = Math.abs(run) * (1 - slid) * 0.3, low = 1 - 0.34 * duck, at = (high, back, r, part, up = high * low) => [x + s * (back - up * tip), y + up, z + c * (back - up * tip), r, part];
  return [at(lerp(1.67, 0.9, slid), slid * 0.75, 0.2, 'head'), at(lerp(1.32, 0.55, slid), slid * 0.45, 0.33, 'body'), at(lerp(1, 0.38, slid), slid * 0.12, 0.3, 'body'), at(lerp(0.7, 0.3, slid), slid * -0.12, 0.26, 'legs'), at(lerp(0.42, 0.24, slid), slid * -0.4 - step, 0.24, 'legs'), at(lerp(0.42, 0.22, slid), slid * -0.4 + step, 0.24, 'legs'), at(0.17, slid * -0.75 - step * 1.3, 0.21, 'legs'), at(0.17, slid * -0.75 + step * 1.3, 0.21, 'legs')];
}
// How far along a line it first touches one of those, and which. null: it misses. wide: how forgiving to be
function struck(o, d, body, wide = 1) {
  let best = null;
  for (const b of body) {
    const x = o[0] - b[0], y = o[1] - b[1], z = o[2] - b[2], r = b[3] * wide, p = x * d[0] + y * d[1] + z * d[2], q = p * p - (x * x + y * y + z * z - r * r); if (q < 0) continue;
    const t = -p - Math.sqrt(q); if (t > 0 && (!best || t < best.t)) best = { t, part: b[4] };
  }
  return best;
}
// The lightsaber at the far end of a throw. dmg is what each cut does to another player
const SPIN = { time: 1.3, beat: 0.26, reach: 2.6, dmg: 26 };
// The katana's slash: how far it reaches, how far against other players, and how far round to each side of straight ahead
const SLASH = { reach: 6.5, versus: 4.5, side: 1.3 };
const inSlash = (x, z, yaw, x1, z1, reach) => { const a = x1 - x, b = z1 - z, l = hypot(a, b); return l < reach && (l < 0.8 || -(a * Math.sin(yaw) + b * Math.cos(yaw)) / l > Math.cos(SLASH.side)); };
/* A thrown blade: out in a line, then back to whoever threw it. to: where they are now. Says whether it's been caught */
function flyBlade(b, dt, to, stops) {
  const T = THROWN[b.id]; b.t += dt; b.spin = (b.spin || 0) + dt * 22;
  if (!b.back && b.hover > 0) { b.hover -= dt; b.spin += dt * 22; if ((b.beat = (b.beat || 0) - dt) <= 0) { b.beat = SPIN.beat; b.cut?.clear(); } if (b.hover <= 0) { b.back = true; b.t = 0; b.cut?.clear(); } return false; }
  if (!b.back) { const x = b.x + b.vx * dt, y = b.y + b.vy * dt, z = b.z + b.vz * dt; if (stops(x, y, z) || b.t > config.saberTime * T.time) { if (b.id === 'saber') b.hover = SPIN.time; else { b.back = true; b.t = 0; } b.cut?.clear(); } else { b.x = x; b.y = y; b.z = z; } return false; }
  const x = to.x - b.x, y = to.y + 1.3 - b.y, z = to.z - b.z, l = hypot(x, y, z) || 0.01, v = Math.min(config.saberSpeed * (0.35 + b.t * 2.2), 46);
  if (l < 1.1 + v * dt || b.t > 4) return true; b.x += x / l * v * dt; b.y += y / l * v * dt; b.z += z / l * v * dt; return false;
}
// A rocket, grenade or foam ball, one small step on. Says whether it has gone off. Bouncing is as in single player
function flyShell(b, S, dt, stops, ground) {
  b.t += dt; b.vy -= S.fall * dt; const px = b.x, py = b.y, pz = b.z; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
  if (b.t > (S.shell === 'grenade' ? 1.7 : 7)) return true;
  if (!stops(b.x, b.y, b.z)) return false;
  if (S.shell !== 'grenade') { b.x = px; b.y = py; b.z = pz; return true; }
  const x = b.x, z = b.z; b.x = px; b.z = pz;
  if (stops(px, b.y, pz)) { b.y = py; b.vy = Math.abs(b.vy) > 1 ? -b.vy * 0.45 : 0; b.vx *= 0.7; b.vz *= 0.7; if (stops(px, py, pz)) b.y = ground(px, pz) + 0.08; }
  else { if (stops(x, b.y, pz)) b.vx *= -0.55; if (stops(px, b.y, z)) b.vz *= -0.55; }
  return false;
}
