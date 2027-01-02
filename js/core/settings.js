/* Settings you can tweak, and the small helpers everything else leans on: numbers, matrices, repeatable random numbers */
'use strict';

const hypot = (a, b = 0, c = 0, d = 0) => Math.sqrt(a * a + b * b + c * c + d * d);        // many times quicker than Math.hypot

/* ---------- Settings (also live at window.snearch.config) ---------- */
const config = {
  aimSpeed: 0.85,            // how quickly you turn while aiming, compared with what the zoom alone would give. Also in the pause menu
  sensitivity: 0.0022,       // radians turned per count from the mouse. The pause menu sets this and the volume, and remembers them
  fov: 80, scopeFov: 17,     // degrees
  quickWindow: 0.32,         // fire this soon after the scope is up = quickscope
  boltTime: 0.6, reloadTime: 1.6, magazine: 5,
  reloadPace: 0.8,           // every reload takes this much of its listed time
  glide: 1,                  // camera banking, look inertia and speed zoom; 0 turns it all off
  // push: the most your speed can change in a second on foot, so turning about takes a moment. sidle, back: how fast you go that way
  push: 46, sidle: 0.88, back: 0.8,
  walk: 8.2, sprint: 12.4, jump: 6.5,
  sprintUp: 0.3,            // seconds to work up from a walk to a full sprint
  weight: 20.3,              // m/s^2: gravity, as it acts on you. The same on every map, and strong, so jumps are quick and not floaty
  heal: { wait: 4.5, rate: 40 },      // seconds without being hurt before your health comes back, and how fast it does
  healMatch: { wait: 3, rate: 20 },   // the same in multiplayer matches
  booze: 50,                 // health from a drink, there and then. It gets the rest coming back straight away as well
  // A ciggie: how long it lasts, and how many times quicker your feet and hands are and how much harder your guns hit
  rush: { time: 12, feet: 1.14, hands: 1.4, hurt: 1.25 },
  heft: 1,                   // how heavy guns and aiming feel (a multiple): 0 makes the view follow the mouse instantly
  boost: { kick: 3.2, rise: 6.6, pull: 58, time: 0.3, least: 0.09 },      // boost jump: the first shove, how fast it lifts you and how hard it pulls (m/s, m/s^2), and how long it burns: held, and just tapped
  wallTime: 1.7, wallSpeed: 14.5, wallKick: 7.5,   // running along walls: how long, how fast, and how hard you leap off
  reach: 2.35,                     // the highest ledge you can pull yourself up on to, from your feet
  duck: 0.55, creep: 0.5,            // how much lower you are crouching, in metres, and how much of a walk you can manage
  flat: 1.25, crawl: 0.2,            // and the same lying down
  slideSpeed: 18, slideTime: 0.7,    // the slide starts this fast and eases back to a sprint
  saberSpeed: 30, saberTime: 0.65,
  topSpeed: 45, engine: 15.5, carJump: 8.5, flipTime: 0.52,   // cars; m/s, m/s^2, m/s, seconds per flip (each model scales the first two)
  carWeight: 1,                        // heavier cars build up a slide, and swing out of one, more slowly
  drift: 1,                            // how far the cars hang their tails out: 0 = on rails, 1 = drifty, 1.3 = daft
  nitrous: 1,                          // how hard the nitrous shoves: 0 takes it out
  camber: { tuner: [5, 1.5], muscle: [5, 1.5], super: [1, 1], rally: [0.5, 0.5] },      // degrees the wheels lean in at the top, front and rear
  angleKit: 1.25,                      // tuners and muscle cars only: how much tighter they turn than on a standard steering rack. 1 takes the kit off
  carHealth: 1,                        // how tough vehicles are (a multiple)
  temper: 0.75,                        // how often enemies attack once they are after you: 1 is relentless
  pressure: 0.7,                       // how keen the map is to keep something on your tail: 0 leaves herds to wander, 2 is relentless
  enemyPace: 0.55,                     // how fast enemies get about on foot (a multiple)
  snipers: 2,                          // most enemy snipers on the map at any one time
  sight: 0.8, escape: 9, forget: 1,   // how far enemies notice you (a multiple), metres beyond that to shake them off, and for how many seconds
  // Grappling hook: metres, the quickest it hauls you in (m/s), how hard it pulls, how hard you can steer against it (both m/s^2), how much
  // of your weight the rope doesn't carry, how many you can store, seconds to win one back
  hook: { range: 60, speed: 34, pull: 85, steer: 26, hang: 0.62, charges: 2, recharge: 4 },
  // Wingsuit: how quickly it goes where you look (a second), pull of a dive (m/s^2), drag, how far below level it flies itself (radians), m/s below which it stalls, and the fastest it'll go
  wings: { turn: 2.5, dive: 24, drag: 0.0105, sink: 0.18, stall: 13, most: 48 },
  points: 0.4, combo: 3,               // everything that earns points is multiplied by the first; quick kills multiply it again, up to the second
  fog: 1,                              // how close the fog comes in (a multiple): 0.5 lets you see twice as far, and costs more to draw
  volume: 0.5
};
window.snearch = { config };

/* How hard the enemies are, after three of Doom's: I'm Too Young to Die, Hurt Me Plenty and Nightmare. As there, it never changes how much it
   takes to kill one: that goes by the round, see tougher in js/game/enemies.js. The search page's light, dark and darkest switch picks it on your own, and the lobby does in co-op.
   All multiples of normal unless it says. hurt: how hard they hit. rate: how often. feet: how fast they get about. toss: how fast what they
   throw comes at you. many: how many there are. sight: how far off they notice you. keen: how hard the map works to keep them on you.
   lock: seconds between a sniper settling on you and firing. hone: seconds before that spent finding you. scrap: ammo from each kill.
   rise: how many of the dead get up again, once each, a while later.
   Bots in matches have levels of their own, in server/bots.js. bots: what the lobby calls those */
const DIFFICULTY = {
  easy: { name: 'Light mode', bots: 'Easy', hurt: 0.5, rate: 0.75, feet: 0.88, toss: 0.85, many: 0.7, sight: 0.85, keen: 0.7, lock: 1.3, hone: 0.7, scrap: 2, rise: 0 },
  normal: { name: 'Dark mode', bots: 'Normal', hurt: 1, rate: 1, feet: 1, toss: 1, many: 1, sight: 1, keen: 1, lock: 1, hone: 0.9, scrap: 1, rise: 0 },
  hard: { name: 'Darkest mode', bots: 'Hard', hurt: 1, rate: 2, feet: 1.6, toss: 1.7, many: 1.3, sight: 1.4, keen: 1.7, lock: 1, hone: 0.5, scrap: 2, rise: 0.5 }
};
let foeDial = DIFFICULTY.normal;                         // the one being played
function setDial(types, id) { foeDial = DIFFICULTY[id]; for (const T of new Set(Object.values(types))) T.dmg *= foeDial.hurt; }        // types: of a map that's just been made

const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const pick = a => a[Math.floor(Math.random() * a.length)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ================= Matrices (column-major) ================= */
function mul(a, b) {
  const a0 = a[0], a1 = a[1], a2 = a[2], a3 = a[3], a4 = a[4], a5 = a[5], a6 = a[6], a7 = a[7], a8 = a[8], a9 = a[9], a10 = a[10], a11 = a[11], a12 = a[12], a13 = a[13], a14 = a[14], a15 = a[15];
  return [
    a0 * b[0] + a4 * b[1] + a8 * b[2] + a12 * b[3], a1 * b[0] + a5 * b[1] + a9 * b[2] + a13 * b[3], a2 * b[0] + a6 * b[1] + a10 * b[2] + a14 * b[3], a3 * b[0] + a7 * b[1] + a11 * b[2] + a15 * b[3],
    a0 * b[4] + a4 * b[5] + a8 * b[6] + a12 * b[7], a1 * b[4] + a5 * b[5] + a9 * b[6] + a13 * b[7], a2 * b[4] + a6 * b[5] + a10 * b[6] + a14 * b[7], a3 * b[4] + a7 * b[5] + a11 * b[6] + a15 * b[7],
    a0 * b[8] + a4 * b[9] + a8 * b[10] + a12 * b[11], a1 * b[8] + a5 * b[9] + a9 * b[10] + a13 * b[11], a2 * b[8] + a6 * b[9] + a10 * b[10] + a14 * b[11], a3 * b[8] + a7 * b[9] + a11 * b[10] + a15 * b[11],
    a0 * b[12] + a4 * b[13] + a8 * b[14] + a12 * b[15], a1 * b[12] + a5 * b[13] + a9 * b[14] + a13 * b[15], a2 * b[12] + a6 * b[13] + a10 * b[14] + a14 * b[15], a3 * b[12] + a7 * b[13] + a11 * b[14] + a15 * b[15]];
}
// Translate, then turn by yaw (Y), pitch (X), roll (Z), then scale
function trs(x, y, z, yaw = 0, pitch = 0, roll = 0, sx = 1, sy = sx, sz = sx) {
  const a = Math.cos(yaw), b = Math.sin(yaw), c = Math.cos(pitch), d = Math.sin(pitch), e = Math.cos(roll), f = Math.sin(roll);
  return [                                               // plain arrays: these are made by the thousand every frame, and typed ones are slow to make
    (a * e + b * d * f) * sx, c * f * sx, (-b * e + a * d * f) * sx, 0,
    (-a * f + b * d * e) * sy, c * e * sy, (b * f + a * d * e) * sy, 0,
    b * c * sz, -d * sz, a * c * sz, 0,
    x, y, z, 1];
}
function rigidInverse(m) {
  const dot = i => -(m[i] * m[12] + m[i + 1] * m[13] + m[i + 2] * m[14]);
  return new Float32Array([m[0], m[4], m[8], 0, m[1], m[5], m[9], 0, m[2], m[6], m[10], 0, dot(0), dot(4), dot(8), 1]);
}
function perspective(fovDeg, aspect, near, far) {
  const f = 1 / Math.tan(fovDeg * Math.PI / 360);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0]);
}
const facing = (yaw, pitch) => [-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];

// The search text is the seed. Everything below is decided by it, so the same words
// always give the same game, and any other words give a different one.
function rngOf(text) {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  h = Math.imul(h ^ h >>> 15, 2246822519); h ^= h >>> 13;
  const next = () => { h = h + 0x6D2B79F5 | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const f = (a, b) => a + next() * (b - a);
  f.int = (a, b) => Math.floor(f(a, b + 1));
  f.pick = list => list[Math.floor(next() * list.length)];
  f.chance = p => next() < p;
  f.take = list => list.splice(Math.floor(next() * list.length), 1)[0];
  return f;
}
function hsl(h, sat, l) {
  const f = n => { const k = (n + h * 12) % 12; return l - sat * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return [f(0), f(8), f(4)];
}
const cap = t => t.charAt(0).toUpperCase() + t.slice(1);

function between(a, b, r) {           // a matrix that lays a cylinder from a to b
  const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], l = hypot(x, y, z) || 1;
  return trs((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, Math.atan2(x, z), Math.acos(clamp(y / l, -1, 1)), 0, r, l, r);
}
