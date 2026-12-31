/* Weapons, throwables, power-ups, prices, special effects and rarity */
'use strict';

/* The arsenal: one weapon of each class at a time.
   rate = seconds between shots, spread in radians, range = where shotgun-style damage starts to fade, zoom = field of view when aiming,
   look = [barrel length, barrel radius, barrels, body width, height, length, magazine style, stock?], tone = body colour */
const CLASSES = ['Sniper', 'Shotgun', 'Automatic', 'Pistol', 'Special', 'Wonder'];
// Guns nobody carries: the AC-130's, and an exhaust going off. snd: see gunshot() in synth.js, then the recording that goes over it and how fast to play that
const BIGGUNS = { big: { snd: [0.3, 170, 55, 0.3, 1.8, 1] }, mid: { snd: [0.5, 260, 75, 0.14, 0.9, 0.9, 'sniper', 0.72] }, small: { snd: [0.7, 420, 100, 0.06, 0.4, 0.7, 'heavy', 0.92] }, bed: { snd: [0.85, 310, 80, 0.09, 0.95, 0.95, 'heavy', 0.8] }, exhaust: { snd: [0.7, 330, 95, 0.05, 0.25, 0.8, 'pistol', 0.72] } };
const ARMS = {
  bolt: { cls: 'Sniper', name: 'Bolt-action', does: 'one careful shot', dmg: 60, hip: 110, head: 220, quick: 300, get rate() { return config.boltTime; }, get mag() { return config.magazine; }, get reload() { return config.reloadTime; }, get zoom() { return config.scopeFov; }, bolt: true, pierce: true, kick: 0.045, snd: [1, 420, 120, 0.11, 1.2, 1, 'sniper', 1], tip: 0.95, eye: 0.085, look: [0.56, 0.013, 1, 0.055, 0.075, 0.36, 'box', 1] },
  marksman: { cls: 'Sniper', name: 'Marksman rifle', does: 'fast follow-ups', dmg: 62, hip: 62, head: 160, quick: 170, rate: 0.28, mag: 10, reload: 1.8, spare: 60, zoom: 27, pierce: true, kick: 0.022, snd: [0.9, 520, 135, 0.075, 0.85, 0.85, 'heavy', 1.06], tip: 0.86, eye: 0.085, look: [0.44, 0.014, 1, 0.05, 0.08, 0.42, 'box', 1], tone: [0.36, 0.4, 0.3], scope: true },
  rail: { cls: 'Sniper', name: 'Rail rifle', does: 'through everything', dmg: 260, hip: 260, head: 420, quick: 480, rate: 1.3, mag: 3, reload: 2.4, zoom: 20, bolt: true, pierce: true, ghost: true, kick: 0.07, snd: [1, 300, 90, 0.16, 1.4, 1, 'heavy', 0.82], beam: [0.45, 0.8, 1], tip: 0.95, eye: 0.092, look: [0.6, 0.012, 2, 0.06, 0.09, 0.4, 'cell', 1], tone: [0.2, 0.25, 0.36], scope: true },
  enfield: { cls: 'Sniper', name: 'Lee-Enfield', does: 'quick bolt, ten rounds, short scope', dmg: 55, hip: 95, head: 190, quick: 250, rate: 0.85, mag: 10, reload: 1.9, spare: 60, zoom: 36, bolt: true, pierce: true, kick: 0.038, snd: [0.97, 450, 122, 0.1, 1.05, 0.95, 'sniper', 1.1], tip: 0.72, eye: 0.08, tone: [0.3, 0.15, 0.07] },
  pump: { cls: 'Shotgun', name: 'Pump shotgun', single: true, does: 'reliable up close', dmg: 17, pellets: 9, spread: 0.055, range: 13, rate: 0.75, mag: 6, reload: 2, spare: 36, kick: 0.05, snd: [0.6, 330, 100, 0.12, 0.85, 1, 'shotgun', 1], tip: 0.74, eye: 0.0635, look: [0.42, 0.019, 1, 0.055, 0.075, 0.32, 'tube', 1], tone: [0.42, 0.25, 0.14] },
  double: { cls: 'Shotgun', name: 'Double barrel', does: 'devastating up close, useless far off', dmg: 45, pellets: 14, spread: 0.085, range: 10, drop: [5, 14, 0.08], rate: 0.22, mag: 2, reload: 1.5, spare: 28, kick: 0.09, snd: [0.6, 280, 85, 0.15, 1, 1, 'shotgun', 0.86], tip: 0.44, eye: 0.049, look: [0.36, 0.02, 2, 0.065, 0.07, 0.24, 'none', 1], tone: [0.4, 0.2, 0.09] },
  tactical: { cls: 'Shotgun', name: 'Tactical shotgun', single: true, does: 'fires as fast as you can click', dmg: 15, pellets: 8, spread: 0.058, range: 12, rate: 0.28, mag: 7, reload: 2, spare: 42, kick: 0.042, snd: [0.6, 340, 104, 0.11, 0.8, 0.95, 'shotgun', 1.06], tip: 0.66, eye: 0.0635, tone: [0.1, 0.105, 0.12] },
  sweeper: { cls: 'Shotgun', name: 'Street sweeper', does: 'automatic shotgun', dmg: 11, pellets: 8, spread: 0.075, range: 10, rate: 0.26, auto: true, mag: 12, reload: 2.4, spare: 48, kick: 0.025, snd: [0.55, 360, 110, 0.085, 0.5, 0.85, 'shotgun', 1.12], tip: 0.56, eye: 0.0695, look: [0.28, 0.024, 1, 0.065, 0.09, 0.34, 'drum', 1], tone: [0.23, 0.25, 0.27] },
  smg: { cls: 'Automatic', name: 'Compact SMG', does: 'sprays quickly', dmg: 17, head: 1.7, spread: 0.028, range: 30, rate: 0.065, auto: true, mag: 35, reload: 1.4, spare: 210, kick: 0.007, snd: [0.75, 720, 165, 0.042, 0.32, 0.62, 'smg', 1], tip: 0.41, eye: 0.066, look: [0.18, 0.012, 1, 0.045, 0.075, 0.26, 'long', 0], tone: [0.17, 0.185, 0.215] },
  rifle: { cls: 'Automatic', name: 'Battle rifle', does: 'steady all-rounder', dmg: 29, head: 2, spread: 0.012, range: 70, rate: 0.105, auto: true, mag: 30, reload: 1.8, spare: 180, zoom: 50, kick: 0.01, snd: [0.85, 560, 135, 0.058, 0.48, 0.75, 'rifle', 1], tip: 0.58, eye: 0.0705, look: [0.34, 0.013, 1, 0.05, 0.08, 0.36, 'long', 1], tone: [0.6, 0.49, 0.33] },
  garand: { cls: 'Automatic', name: 'M1 Garand', does: 'eight hard hits, then ping', dmg: 82, head: 2.3, spread: 0.004, range: 95, rate: 0.2, mag: 8, reload: 1.5, spare: 96, zoom: 48, pierce: true, kick: 0.026, snd: [0.95, 480, 125, 0.08, 0.85, 0.9, 'heavy', 1.14], tip: 0.78, eye: 0.057, tone: [0.4, 0.2, 0.1] },
  minigun: { cls: 'Automatic', name: 'Buzzsaw minigun', noAim: true, does: 'needs to spin up', dmg: 21, head: 1.4, spread: 0.035, range: 55, rate: 0.04, auto: true, spinUp: 0.6, slow: 0.6, mag: 150, reload: 3.4, spare: 300, kick: 0.004, snd: [0.8, 620, 140, 0.04, 0.32, 0.6, 'rifle', 1.12], tip: 0.7, look: [0.42, 0.011, 6, 0.1, 0.11, 0.32, 'drum', 0], tone: [0.62, 0.72, 0.8] },
  sidearm: { cls: 'Pistol', name: 'Service pistol', does: 'light and quick', dmg: 34, head: 2.4, spread: 0.01, range: 35, rate: 0.16, mag: 14, reload: 0.95, spare: 112, kick: 0.016, light: 0.55, snd: [0.75, 700, 160, 0.052, 0.42, 0.7, 'pistol', 1], tip: 0.12, eye: 0.052, look: [0.07, 0.012, 1, 0.036, 0.05, 0.2, 'none', 0], tone: [0.2, 0.22, 0.27] },
  heavy: { cls: 'Pistol', name: 'Heavy pistol', does: 'fast, flat-shooting and hits hard', dmg: 52, head: 2.4, spread: 0.007, range: 48, rate: 0.2, mag: 20, reload: 1.25, spare: 120, kick: 0.027, snd: [0.85, 560, 135, 0.07, 0.6, 0.8, 'pistol', 0.86], tip: 0.17, eye: 0.0555, tone: [0.42, 0.34, 0.23] },
  revolver: { cls: 'Pistol', name: 'Big iron', does: 'slow and heavy when you aim, and hold the trigger from the hip to fan it', fan: { rate: 0.16, dmg: 0.55, kick: 0.45 }, dmg: 95, head: 2.6, spread: 0.006, range: 50, rate: 0.45, mag: 6, reload: 1.9, pierce: true, kick: 0.055, snd: [0.9, 430, 115, 0.1, 0.85, 0.95, 'magnum', 0.94], tip: 0.29, eye: 0.059, look: [0.2, 0.015, 1, 0.04, 0.055, 0.16, 'wheel', 0], tone: [0.66, 0.68, 0.72] },
  burst: { cls: 'Pistol', name: 'Chatterbox', does: 'machine pistol', dmg: 16, head: 1.8, spread: 0.034, range: 22, rate: 0.06, auto: true, mag: 22, reload: 1.2, spare: 176, kick: 0.009, snd: [0.75, 820, 175, 0.036, 0.3, 0.58, 'smg', 1.16], tip: 0.13, eye: 0.0535, look: [0.08, 0.011, 1, 0.036, 0.055, 0.2, 'long', 0], tone: [0.17, 0.175, 0.19] },
  rocket: { cls: 'Special', name: 'Rocket launcher', does: 'mind the blast', shell: 'rocket', speed: 42, fall: 0, reach: 6.5, dmg: 420, rate: 0.9, mag: 1, reload: 1.7, spare: 10, kick: 0.06, snd: [0.25, 240, 75, 0.22, 1, 1.05, 'launch', 1], tip: 0.8, eye: 0.072, eyeX: -0.099, zoom: 38, look: [0.5, 0.05, 1, 0.07, 0.08, 0.34, 'none', 0], tone: [0.26, 0.33, 0.22] },
  grenade: { cls: 'Special', name: 'Grenade launcher', does: 'bounces round corners', shell: 'grenade', speed: 26, fall: 15, reach: 5, dmg: 210, rate: 0.42, mag: 6, reload: 2.5, spare: 24, kick: 0.035, snd: [0.15, 260, 120, 0.07, 0.4, 0.8], tip: 0.42, eye: 0.13, look: [0.2, 0.034, 1, 0.06, 0.08, 0.28, 'drum', 1], tone: [0.33, 0.3, 0.22] },
  foam: { cls: 'Special', name: 'Foam cannon', noAim: true, does: 'giant ball of quick-setting foam', shell: 'foam', speed: 30, fall: 9, reach: 5.5, dmg: 110, clog: 3, rate: 1.1, mag: 2, reload: 2, spare: 14, kick: 0.06, snd: [0.1, 200, 80, 0.16, 0.45, 0.9], tip: 0.55, look: [0.3, 0.07, 1, 0.09, 0.1, 0.3, 'tank', 0], tone: [0.75, 0.82, 0.92] },
  flame: { cls: 'Special', name: 'Flamethrower', noAim: true, does: 'keeps them burning', spray: 'flame', dmg: 11, range: 13, rate: 0.05, auto: true, mag: 110, reload: 2.4, spare: 220, kick: 0.001, tip: 0.66, look: [0.36, 0.022, 1, 0.06, 0.08, 0.28, 'tank', 0], tone: [0.7, 0.25, 0.12] },
  stasis: { cls: 'Special', name: 'Stasis ray', noAim: true, does: 'stopped enemies take double damage', spray: 'stasis', dmg: 4, range: 24, rate: 0.05, auto: true, mag: 100, reload: 2, spare: 200, kick: 0.001, tip: 0.56, look: [0.24, 0.03, 1, 0.07, 0.09, 0.28, 'cell', 0], tone: [0.5, 0.78, 0.95] },
  laser: { cls: 'Special', name: 'Laser drill', eye: 0.066, does: 'melts what it touches', spray: 'laser', dmg: 18, range: 90, rate: 0.05, auto: true, mag: 80, reload: 2.2, spare: 160, kick: 0.001, tip: 0.5, look: [0.22, 0.02, 2, 0.07, 0.09, 0.32, 'cell', 0], tone: [0.16, 0.16, 0.18], glow: [1, 0.12, 0.06] },
  arc: { cls: 'Wonder', name: 'Tesla cannon', noAim: true, does: 'leaves live nodes that join into a fence', wonder: 'arc', dmg: 340, rate: 0.75, mag: 8, reload: 2, spare: 32, kick: 0.03, tip: 0.52, look: [0.3, 0.02, 3, 0.08, 0.09, 0.32, 'cell', 0], tone: [0.13, 0.15, 0.17], glow: [0.4, 0.8, 1] },
  hole: { cls: 'Wonder', name: 'Singularity', noAim: true, does: 'drags a crowd in and crushes it. Two merge', wonder: 'shell', shell: 'hole', speed: 24, fall: 6, reach: 8, dmg: 520, safe: true, rate: 0.9, mag: 2, reload: 2.2, spare: 8, kick: 0.05, snd: [0.1, 180, 60, 0.25, 0.8, 0.9], tip: 0.5, look: [0.28, 0.065, 1, 0.09, 0.1, 0.3, 'cell', 0], tone: [0.09, 0.08, 0.13], glow: [0.6, 0.2, 1] },
  sonic: { cls: 'Wonder', name: 'Resonator', noAim: true, does: 'the first pulse primes, the second shatters', wonder: 'sonic', dmg: 380, range: 28, rate: 0.9, mag: 6, reload: 2, spare: 24, kick: 0.07, tip: 0.5, look: [0.26, 0.085, 1, 0.08, 0.09, 0.26, 'tank', 0], tone: [0.16, 0.15, 0.14], glow: [1, 0.55, 0.16] },
  swarm: { cls: 'Wonder', name: 'Hunter swarm', noAim: true, does: 'five drones, all on one big target or spread out', wonder: 'swarm', shell: 'drone', speed: 28, fall: 0, reach: 3.4, dmg: 220, safe: true, rate: 0.8, mag: 3, reload: 2.4, spare: 12, kick: 0.05, snd: [0.4, 300, 90, 0.1, 0.6, 0.8], tip: 0.42, look: [0.26, 0.075, 1, 0.1, 0.12, 0.34, 'drum', 1], tone: [0.17, 0.18, 0.16], glow: [1, 0.16, 0.08] },
  lance: { cls: 'Wonder', name: 'Orbital lance', noAim: true, does: 'a beam from orbit that burns where it\u2019s been', wonder: 'beam', safe: true, gentle: true, dmg: 60, reach: 3.2, life: 4.5, rate: 4.2, mag: 1, reload: 2.4, spare: 6, kick: 0.01, tip: 0.42, look: [0.16, 0.05, 1, 0.12, 0.08, 0.26, 'cell', 0], tone: [0.2, 0.2, 0.21], glow: [1, 0.35, 0.25] },
  grav: { cls: 'Wonder', name: 'Downfall', noAim: true, does: 'lifts everything near it, then slams it all back down', wonder: 'grav', gentle: true, dmg: 900, reach: 10, life: 1.95, rate: 1.4, mag: 2, reload: 2.4, spare: 8, kick: 0.06, tip: 0.44, look: [0.2, 0.06, 1, 0.1, 0.12, 0.28, 'cell', 0], tone: [0.16, 0.16, 0.18], glow: [1, 0.62, 0.2] }
};
/* How each gun handles, kept in the proportions Black Ops 3 has them in. aim: seconds to raise the sights. out: seconds from sprinting to
   being able to fire. draw: seconds to swap to it. move: how fast you get about with it, and slow: the same while aiming */
const GRIPS = {
  Pistol: { aim: 0.12, out: 0.2, draw: 0.3, move: 1, slow: 0.84 }, Automatic: { aim: 0.25, out: 0.3, draw: 0.45, move: 0.96, slow: 0.48 }, Shotgun: { aim: 0.22, out: 0.25, draw: 0.4, move: 1, slow: 0.8 },
  Sniper: { aim: 0.3, out: 0.3, draw: 0.48, move: 0.96, slow: 0.42 }, Special: { aim: 0.28, out: 0.3, draw: 0.45, move: 0.96, slow: 0.6 }, Wonder: { aim: 0.28, out: 0.3, draw: 0.45, move: 0.96, slow: 0.6 }
};
const OWN_GRIP = { rocket: { aim: 0.4, out: 0.35, draw: 0.55, move: 0.92, slow: 0.45 }, grenade: { aim: 0.4, out: 0.35, draw: 0.55, move: 0.92, slow: 0.45 }, foam: { out: 0.35, draw: 0.55, move: 0.92, slow: 0.45 }, smg: { aim: 0.2, out: 0.25, draw: 0.38, move: 1, slow: 0.78 }, minigun: { aim: 0.35, out: 0.35, draw: 0.6, move: 0.9, slow: 0.4 }, burst: { aim: 0.15 }, sidearm: { aim: 0.08, out: 0.12, draw: 0.19, slow: 0.95 }, heavy: { aim: 0.14, draw: 0.33 }, enfield: { aim: 0.25, out: 0.27, draw: 0.42, slow: 0.5 }, revolver: { aim: 0.16, draw: 0.34 }, rail: { aim: 0.36 } };
for (const id in ARMS) ARMS[id].grip = { ...GRIPS[ARMS[id].cls], ...OWN_GRIP[id] };
// Things you throw with F. These come back, apart from the katana, which never leaves your hand: see slash.
// What each does is in stepSaber, and bladeHit in server/match.js. rest: how long after catching it, or slashing, before it can go again
const THROWN = {
  saber: { cls: 'Thrown', name: 'Lightsaber', does: 'hangs in the air, cutting whatever\u2019s near', rest: 2.5, dmg: 180, reach: 1, speed: 1, time: 1, verb: 'Sliced' },
  axe: { cls: 'Thrown', name: 'Ice axe', does: 'freezes whoever it hits, then slows them', rest: 6, dmg: 340, reach: 0.8, speed: 0.8, time: 0.9, verb: 'Chopped' },
  katana: { cls: 'Thrown', name: 'Katana', does: 'slashes everyone in front of you', rest: 4, dmg: 420, verb: 'Carved' },
  bat: { cls: 'Thrown', name: 'Spiked bat', does: 'launches one into the rest', rest: 6, dmg: 240, reach: 1.1, speed: 0.95, time: 1.1, verb: 'Batted' }
};
// Power-ups from chests. `odds` is each one's share of 100; those with a `time` run for that many seconds.
const POWERS = {
  ammo: { name: 'Max ammo', does: 'every weapon you own is full', odds: 22 },
  camo: { name: 'Camo', does: 'enemies can\'t see you for 15 seconds', odds: 16, time: 15 },
  regen: { name: 'Regen', does: '10 health a second for 10 seconds', odds: 18, time: 10 },
  speed: { name: 'Speed', does: '30% quicker for 30 seconds', odds: 18, time: 30 },
  points: { name: 'Double points', does: 'for 30 seconds', odds: 14, time: 30 },
  nuke: { name: 'Nuke', does: 'kills everything on the map', odds: 6 },
  upgrade: { name: 'Weapon upgrade', does: 'your weapon goes up a tier', odds: 6 }
};
const LOADED = 0.7;                                      // how far through a reload the rounds are in. After that, swapping guns skips the rest
const LEAD = 0.2, EACH = 0.18, TAIL = 0.36;              // loading a pump shotgun, in seconds: before the shells, for each one, and after
/* What everything costs, in points */
const COST = {
  chest: 1500, golden: 3000,
  walls: { sidearm: 4000, burst: 4500, smg: 5000, pump: 5000, marksman: 5500 }, refill: 0.5,      // more bullets for one you own: half price
  tier: [0, 0, 5000, 10000, 20000, 40000], reroll: 7500                      // to reach that tier, and to change the effect, which always leaves you on tier 4
};
const POWER_ODDS = 20;                                   // chance in 100 that a chest holds a power-up instead of a weapon
const BOOST = [1, 1, 1.5, 2.25, 2.25, 2.25], ROMAN = ['', 'I', 'II', 'III', 'IV', 'V'];             // damage at each tier
/* Special effects, from tier 4. chance = in 100, for a shot from a gun that gets one off every 0.75 seconds, reloads included.
   Slower guns are likelier to set one off with each shot and faster ones less so, in proportion, so over a minute's
   shooting they come out about even. A shot only rolls once, however many it hits. rest = seconds before it can happen again */
const FX = {
  mutiny: { name: 'Mutiny', chance: 9, rest: 6, color: [0.35, 1, 0.45] },
  sith: { name: 'Sith Lord', chance: 22, rest: 2.5, color: [0.55, 0.62, 1] },
  inferno: { name: 'Towering Inferno', chance: 24, rest: 2.5, color: [1, 0.45, 0.1] },
  star: { name: 'Interstellar', chance: 13, rest: 5, color: [0.7, 0.35, 1] },
  lock: { name: 'Lockdown', chance: 18, rest: 4, color: [0.6, 0.9, 1] },
  // This one isn't down to luck: every kill gives you health back. Each is [tier 4, tier 5]. blast: the harm tier 5 does to anyone within reach
  vamp: { name: 'Vampirism', chance: 0, rest: 0, color: [1, 0.12, 0.2], minor: [10, 15], major: [50, 70], reach: 8, blast: 110 }
};
// The big iron's hammer can be fanned from the hip: automatic, but each shot does less
const fanned = (S, aim) => !!S.fan && aim < 0.5;
const shotTime = S => S.rate + S.reload * config.reloadPace / S.mag;        // seconds a shot really takes
const fxOdds = (S, kind) => FX[kind].chance * Math.min(2.5, shotTime(S) / 0.75);
const ITEM = id => ARMS[id] || THROWN[id] || POWERS[id];
// The stronger it is, the rarer it is. odds = chance in 100, golden = the same from a golden chest.
const TIERS = [
  { name: 'Common', odds: 48, golden: 0, color: [0.8, 0.84, 0.9], arms: ['bolt', 'marksman', 'pump', 'smg', 'sidearm', 'burst'] },
  { name: 'Uncommon', odds: 29, golden: 30, color: [0.35, 0.95, 0.4], arms: ['revolver', 'heavy', 'double', 'tactical', 'enfield', 'rifle', 'garand', 'grenade', 'axe', 'katana', 'bat', 'saber'] },
  { name: 'Rare', odds: 15, golden: 38, color: [0.3, 0.6, 1], arms: ['sweeper', 'flame', 'stasis', 'foam'] },
  { name: 'Epic', odds: 6, golden: 21, color: [0.75, 0.35, 1], arms: ['minigun', 'rocket', 'rail', 'laser'] },
  { name: 'Legendary', odds: 2, golden: 11, color: [1, 0.7, 0.12], arms: ['arc', 'hole', 'sonic', 'swarm', 'lance', 'grav'] }
];
const POWER_TIER = { name: 'Power-up', color: [1, 0.35, 0.75] };
const tierOf = id => TIERS.find(t => t.arms.includes(id)) || (POWERS[id] ? POWER_TIER : TIERS[0]);
const css = c => `rgb(${c.map(v => Math.round(v * 255)).join(' ')})`;
