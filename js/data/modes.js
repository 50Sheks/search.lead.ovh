/* The rules of multiplayer: game modes, teams, what guns cost and how hard they hit people. The server reads this file too,
   and it's the server's copy that counts, so changing it in a browser changes nothing */
'use strict';

const TEAMS = [{ name: 'Grimsby', color: [0.25, 0.55, 1], css: '#6fb0ff' }, { name: 'Cleethorpes', color: [1, 0.36, 0.2], css: '#ff8f6b' }];
/* limit: points that end the match, unless the host picks another number. time: seconds before whoever is ahead wins.
   shop: whether you can buy guns. solo: everyone for themselves. big: the limit on large maps. Without one it's for small maps only,
   and without a limit it's for large maps only */
const MODES = {
  conq: { name: 'Conquest', does: 'Take the flags and hold them. You come back at the ones your team has', big: 10000, time: 600, shop: true },
  tdm: { name: 'Team Deathmatch', does: 'Kill the other team', limit: 7500, big: 20000, time: 600, shop: true },
  ffa: { name: 'Free-for-All', does: 'Everyone for themselves', limit: 3000, big: 3000, time: 600, shop: true, solo: true },
  dom: { name: 'Domination', does: 'Stand by the flags to take them. Each one you hold earns points', limit: 4000, time: 600, shop: true },
  kc: { name: 'Kill Confirmed', does: 'Pick up the tags of whoever your team kills', limit: 6000, big: 15000, time: 600, shop: true },
  hard: { name: 'Hardpoint', does: 'Hold the marked area. It moves every minute', limit: 2500, big: 5000, time: 600, shop: true },
  gun: { name: 'Gun Game', does: 'Every kill gives you the next gun. First to use them all wins', limit: 1800, time: 600, solo: true, fixed: true },
  snd: { name: 'Search and Destroy', does: 'One life a round. Plant the bomb, or stop it', limit: 4000, time: 100, shop: true, rounds: true }
};
const limitOf = (mode, size) => MODES[mode][size === 'large' ? 'big' : 'limit'], modesFor = size => Object.keys(MODES).filter(m => limitOf(m, size)), timeOf = (mode, size) => MODES[mode].time * (size === 'large' ? 2 : 1);
const LIMITS = [500, 50000];                             // the fewest and most points a host can ask for
const PAY = { start: 500, respawn: 150, kill: 100, head: 50, assist: 50, capture: 100, tag: 50, round: 1000, lost: 600, first: 800 };
const RULES = { back: 3, safe: 1.5, shopTime: 10, shopNear: 4, open: 15, brief: 5, flag: 4.5, hill: 5, site: 3.5, plant: 4, defuse: 6, fuse: 40, getReady: 15, move: 60, vote: 15 };        // seconds and metres. open: everyone's held still that long at the start, to buy guns. brief: the same where there's no shop
/* Large maps, where nobody can shop. chest, golden: points to open one. shut: seconds before it can be opened again. lie: seconds a
   dropped gun lies there */
const FIND = { chest: 400, golden: 900, roll: 1.5, shut: 45, lie: 35, reach: 3, walls: ['burst', 'smg', 'pump', 'marksman', 'garand', 'bolt'] };
/* Cars there. tough: how many times harder to destroy than on your own. blast: the same for what explosions do to them. back: seconds
   until the next one arrives. left: seconds before one nobody wants goes back. fuse: seconds to get out */
const GARAGE = { tough: 3, blast: 5, back: 30, left: 60, fuse: 2.2, reach: 7, dmg: 140, pace: 95 };

/* What's for sale, cheapest first in each class. dmg: to a body, out of 100 health. head, legs: multiples of it. The rest of a gun is as it is in weapons.js.
   splash: metres its blast reaches. slow: seconds it slows people down for */
const STORE = {
  sidearm: { price: 0, dmg: 22.5, head: 2 }, burst: { price: 250, dmg: 12.6, head: 1.5 }, revolver: { price: 450, dmg: 55, head: 2 },
  smg: { price: 500, dmg: 14.5, head: 1.5 }, garand: { price: 750, dmg: 36, head: 2.2 }, rifle: { price: 800, dmg: 20.5, head: 1.7 }, minigun: { price: 1800, dmg: 9.5, head: 1.3 },
  pump: { price: 500, dmg: 12.2, head: 1.2 }, double: { price: 650, dmg: 9.2, head: 1.2 }, sweeper: { price: 1100, dmg: 7.2, head: 1.2 },
  bolt: { price: 700, dmg: 100, head: 2, legs: 0.7 }, marksman: { price: 750, dmg: 48, head: 2.2 }, rail: { price: 1600, dmg: 130, head: 2 },
  grenade: { price: 1000, dmg: 95, splash: 4.5 }, avalanche: { price: 1200, dmg: 60, splash: 5, slow: 2.5 }, rocket: { price: 1500, dmg: 140, splash: 4.5 },
  flame: { price: 900, dmg: 5.5, range: 10 }, freeze: { price: 900, dmg: 4, range: 18, slow: 1 }, laser: { price: 1300, dmg: 5.5, head: 1.5, range: 60 },
  saber: { price: 0, dmg: 75 }, katana: { price: 250, dmg: 70 }, bat: { price: 250, dmg: 90 }, axe: { price: 350, dmg: 120 }
};
const AMMO_PRICE = id => Math.max(50, STORE[id].price * COST.refill);
// What it costs in a mode. Only modes played in rounds charge for guns: in the rest they're free, and you keep them when you die
const freeGuns = mode => !MODES[mode].rounds, priceOf = (mode, id) => freeGuns(mode) ? 0 : STORE[id].price, refillOf = (mode, id) => freeGuns(mode) ? 0 : AMMO_PRICE(id);
const LADDER = ['sidearm', 'burst', 'revolver', 'pump', 'double', 'smg', 'sweeper', 'rifle', 'garand', 'marksman', 'bolt', 'minigun', 'flame', 'laser', 'grenade', 'rocket', 'rail', 'avalanche'];        // Gun Game
const GUN_IDS = Object.keys(ARMS);                       // a gun is sent as its place in this list

/* Where a shot really goes, given how loosely it was fired. Both ends work it out from the same numbers, so nobody has to be told */
function scatter(seed, n, i, yaw, pitch, loose, even = false) {        // even: spread out all over, as pellets are. Bullets bunch up in the middle
  let h = Math.imul(seed ^ Math.imul(n + 1, 0x9E3779B1), 0x85EBCA6B) ^ Math.imul(i + 1, 0xC2B2AE35); const next = () => { h = Math.imul(h ^ h >>> 15, 2246822519) + 0x6D2B79F5 | 0; h ^= h >>> 13; return (h >>> 0) / 4294967296; };
  const a = next() * TAU, q = next(), k = (even ? Math.sqrt(q) : q) * loose; return facing(yaw + Math.cos(a) * k, clamp(pitch + Math.sin(a) * k, -1.55, 1.55));
}
/* Holding the trigger down makes a gun hotter, from 0 to 1, and its shots go wider. It cools once you let go, and reloading puts it
   right. HEAT: how many shots in a row it takes to get as bad as it gets. t: seconds. H: {heat, heatAt}, kept for each gun */
const HEAT = { smg: 16, rifle: 12, burst: 12, minigun: 60, garand: 5, sidearm: 6, revolver: 3, pump: 3, double: 2, sweeper: 6 };
const heatOf = (H, S, t) => H?.heat ? clamp(H.heat - Math.max(0, t - H.heatAt - S.rate * 1.3) * 2.2, 0, 1) : 0;
function warm(H, id, S, t) { const h = heatOf(H, S, t); H.heat = HEAT[id] ? Math.min(1, h + 1 / HEAT[id]) : 0; H.heatAt = t; return h; }        // for one shot: how hot it was
// From the hip, in degrees: a first shot, and after holding the trigger down. Aiming is what makes a gun accurate
const HIP = { smg: [1.7, 3.8], rifle: [2.6, 5], garand: [2.8, 4.2], minigun: [2.4, 4.2], sidearm: [1.8, 3.4], revolver: [2.2, 4], burst: [1.8, 4.2] };
for (const id in HIP) ARMS[id].wild = HIP[id].map(d => d * Math.PI / 180);
const looseness = (S, aim, heat = 0) => S.wild ? lerp(lerp(S.wild[0], S.wild[1], heat), S.spread * (0.18 + heat * (S.spinUp ? 0.3 : 0.5)), aim) : S.cls === 'Sniper' ? aim >= 0.9 ? 0 : 0.055 * (1 - aim) + 0.01 : S.spray ? 0 : (S.spread || 0.004) * (S.pellets ? lerp(1, 0.75, aim) + heat * 0.2 : lerp(0.7, 0.18, aim) + heat * (S.spinUp ? 0.3 : 0.5));
// Where someone can be hit: [x, y, z, radius, which part], head first. slid: how far into a slide they are, 0 to 1
// run: how fast they're running forwards, -1 to 1. It tips them over a little and stretches their legs out, just as it's drawn
const runOf = (vx, vz, yaw) => clamp(-(vx * Math.sin(yaw) + vz * Math.cos(yaw)) / 11, -1, 1);
function bodyOf(x, y, z, yaw, slid, run = 0) {
  const s = Math.sin(yaw), c = Math.cos(yaw), tip = run * (1 - slid) * 0.1, step = Math.abs(run) * (1 - slid) * 0.3, at = (up, back, r, part) => [x + s * (back - up * tip), y + up, z + c * (back - up * tip), r, part];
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
/* A thrown blade: out in a line, then back to whoever threw it. to: where they are now. Says whether it's been caught */
function flyBlade(b, dt, to, stops) {
  const T = THROWN[b.id]; b.t += dt; b.spin = (b.spin || 0) + dt * 22;
  if (!b.back) { const x = b.x + b.vx * dt, y = b.y + b.vy * dt, z = b.z + b.vz * dt; if (stops(x, y, z) || b.t > config.saberTime * T.time) { b.back = true; b.t = 0; b.cut?.clear(); } else { b.x = x; b.y = y; b.z = z; } return false; }
  const x = to.x - b.x, y = to.y + 1.3 - b.y, z = to.z - b.z, l = hypot(x, y, z) || 0.01, v = Math.min(config.saberSpeed * (0.35 + b.t * 2.2), 46);
  if (l < 1.1 + v * dt || b.t > 4) return true; b.x += x / l * v * dt; b.y += y / l * v * dt; b.z += z / l * v * dt; return false;
}
// A rocket, grenade or snowball, one small step on. Says whether it has gone off. Bouncing is as in single player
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
