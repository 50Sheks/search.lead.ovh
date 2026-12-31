/* Gunshots, explosions, footsteps, flames and engines: worked out once, sample by sample, then simply played back */
'use strict';

const baked = new Map();                                 // what's been made so far: name -> a few takes of each, so no two in a row match
const later = [];                                        // still to be made, a little at a time
function bake(secs, make, loops = false) {
  const rate = ac.sampleRate, n = Math.ceil(secs * rate), b = ac.createBuffer(1, n, rate), d = b.getChannelData(0); make(d, n, rate);
  let top = 0, end = Math.min(n, Math.round(rate * 0.02)); for (let i = 0; i < n; i++) top = Math.max(top, Math.abs(d[i]));
  for (let i = 0; i < n; i++) d[i] *= 0.95 / (top || 1) * (loops ? 1 : Math.min(1, (n - i) / end));
  return b;
}
// A filter for one sound at a time: give it a sample, a pitch (0 to 1 of the sample rate) and how sharp; it keeps low, band and high
function sieve() { const f = { low: 0, band: 0, high: 0, run(x, w, q) { const g = Math.tan(Math.PI * Math.min(w, 0.45)), a = 1 / (1 + g * (g + q)); f.high = (x - (g + q) * f.s1 - f.s2) * a; f.band = g * f.high + f.s1; f.low = g * f.band + f.s2; f.s1 = g * f.high + f.band; f.s2 = g * f.band + f.low; }, s1: 0, s2: 0 }; return f; }

// The same with its pitch fixed, which is a lot less work. Keeps band and low
function tube(w, q) { const g = Math.tan(Math.PI * Math.min(w, 0.45)), a = 1 / (1 + g * (g + q)); let s1 = 0, s2 = 0; const f = { band: 0, low: 0, run(x) { const h = (x - (g + q) * s1 - s2) * a, b = g * h + s1, l = g * b + s2; s1 = g * h + b; s2 = g * b + l; f.band = b; f.low = l; return b; } }; return f; }
// Something with no beginning or end: set(n, rate) gives back what works out sample i. It's gone round twice and the second time kept, so the join can't be heard
function lap(secs, set) { return bake(secs, (d, n, rate) => { const at = set(n, rate); for (let i = Math.max(0, n - rate >> 0); i < n; i++) at(i); for (let i = 0; i < n; i++) d[i] = at(i); }, true); }
const fuzz = n => Float32Array.from({ length: n }, () => Math.random() * 2 - 1);
// Something that wanders about between low and high, changing its mind so many times in a loop, and ends where it started
function drifting(n, times, low, high) { const p = Array.from({ length: times }, () => rand(low, high)); return i => { const q = i / n * times, a = q | 0, k = q - a; return lerp(p[a % times], p[(a + 1) % times], k * k * (3 - 2 * k)); }; }

/* A shot is five things at once: the snap of the bullet, the blast (bright for an instant, then dull), a punch in the chest,
   the ring of the gun, and its echo off whatever's about. snd: snap 0 to 1, ring Hz, punch Hz, blast seconds, echo seconds, loudness */
function gunshot([snap, ring, punch, blast, echo]) {
  return bake(0.12 + blast * 2 + echo, (d, n, rate) => {
    const A = sieve(), B = sieve(), C = sieve(), M = sieve(), k = 1 / rate, bounces = [0.055, 0.105, 0.17, 0.26].map(t => [t * rand(0.85, 1.2), rand(0.5, 1)]), clack = rand(0.03, 0.042), vary = rand(0.94, 1.06); let turn = 0;
    for (let i = 0; i < n; i++) {
      const t = i * k, noise = Math.random() * 2 - 1, start = Math.min(1, t / 0.0004); let v = 0;
      if (t < blast * 7) {
        A.run(noise, (500 + (2500 + 11000 * snap) * Math.exp(-t / (0.006 + blast * 0.13))) * k, 1.1);
        B.run(noise, ring * vary * k, 0.55);
        turn += punch * vary * (0.42 + 1.5 * Math.exp(-t / 0.014)) * k * TAU;
        v = A.low * 2.6 * Math.exp(-t / (blast * 0.55)) + B.band * 1.9 * Math.exp(-t / blast) + Math.sin(turn) * 1.7 * Math.exp(-t / (blast * 1.25 + 0.02));
        if (t < 0.0016) v += snap * 3 * (1 - t / 0.0008);        // the crack itself: hard up, hard down
        v = Math.tanh(v * 1.9 * start);
      }
      if (t > clack && t < clack + 0.03 && snap > 0.5) { M.run(noise, 2700 * k, 0.3); v += M.band * 0.22 * Math.exp(-(t - clack) / 0.005); }        // the action working
      let far = 0; for (const [at, much] of bounces) if (t > at) far += much * Math.exp(-(t - at) / 0.045);
      const wash = Math.min(1, t / 0.03) * Math.exp(-t / (echo * 0.3)); C.run(noise, (260 + (900 + 1500 * snap) * Math.exp(-t / (echo * 0.35))) * k, 1.2);
      d[i] = v + C.low * (0.34 * wash + 0.3 * far * wash);
    }
  });
}
// Rolling, tearing and deep: the crack, a thump you feel, the fireball rolling over itself, then the ground coming back down
function explosion() {
  return bake(3.2, (d, n, rate) => {
    const A = sieve(), C = sieve(), G = sieve(), R = tube(48 / rate, 0.8), k = 1 / rate, roll = drifting(n, 46, 0.35, 1.5), tear = drifting(n, 300, 0.4, 1.4); let turn = 0, wide = 1500;
    for (let i = 0; i < n; i++) {
      const t = i * k, noise = Math.random() * 2 - 1; turn += (24 + 95 * Math.exp(-t / 0.07)) * k * TAU;
      A.run(noise, (160 + 9000 * Math.exp(-t / 0.035)) * k, 1); C.run(noise, (170 + 1700 * Math.exp(-t / 0.4)) * k, 0.9); R.run(noise);
      let v = Math.tanh((A.low * 4 * Math.exp(-t / 0.13) + Math.sin(turn) * 1.7 * Math.exp(-t / 0.36) + (t < 0.0012 ? 3 : 0)) * 2.4 * Math.min(1, t / 0.0006));
      v += Math.tanh((C.low * 2.6 + C.band * 3.2) * roll(i) * tear(i) * Math.min(1, t / 0.03) * Math.exp(-t / 0.6)) * 0.85 + R.low * 3 * roll(i) * Math.exp(-t / 1.1) * Math.min(1, t / 0.05);
      if (t > 0.22) { const drop = Math.random() < 0.0035 * Math.exp(-(t - 0.22) / 0.8); if (drop) wide = rand(700, 4200); G.run(drop ? noise * 14 : 0, wide * k, 0.35); v += G.band * 0.45 * Math.exp(-(t - 0.22) / 0.9); } d[i] = v;
    }
  });
}
// A rocket leaving: the thump of the tube, the motor catching with a crack, then tearing off away from you
function launch() {
  return bake(1.9, (d, n, rate) => {
    const A = sieve(), B = sieve(), L = tube(170 / rate, 0.7), k = 1 / rate, rip = drifting(n, 210, 0.15, 1.6), gust = drifting(n, 24, 0.7, 1.25); let turn = 0;
    for (let i = 0; i < n; i++) {
      const t = i * k, noise = Math.random() * 2 - 1, u = t - 0.045, away = Math.exp(-Math.max(0, u) / 0.42); turn += (38 + 90 * Math.exp(-t / 0.03)) * k * TAU; L.run(noise);
      let v = Math.tanh((Math.sin(turn) * 1.9 * Math.exp(-t / 0.13) + L.low * 5 * Math.exp(-t / 0.08)) * 2 * Math.min(1, t / 0.0008));
      if (u > 0) {
        A.run(noise, (420 + 6800 * Math.exp(-u / 0.2)) * k, 0.9); B.run(noise, (900 + 3400 * away) * k, 0.8);
        v = Math.tanh(v + (A.low * 2.7 * gust(i) + B.band * 1.7 * rip(i)) * away * Math.min(1, u / 0.004) * 1.6 + (u < 0.001 ? 2 : 0)) + L.low * 2.2 * gust(i) * Math.exp(-u / 0.6);
      } d[i] = v;
    }
  });
}
// The motor of one in the air: a ragged tearing roar
function motorRoar() {
  return lap(1.7, (n, rate) => { const air = fuzz(n), low = tube(210 / rate, 0.8), mid = tube(900 / rate, 0.9), top = tube(3300 / rate, 1), rip = drifting(n, 190, 0.2, 1.7), gust = drifting(n, 19, 0.7, 1.3); return i => { low.run(air[i]); mid.run(air[i]); top.run(air[i]); return Math.tanh((low.low * 3.4 + mid.band * 2.2 * rip(i) + top.band * 1.1 * rip(i)) * gust(i)); }; });
}
/* Burning fuel under pressure: a deep roar that flutters like a sheet in the wind, the tearing of the flame itself, gas hissing out of the nozzle,
   and drops of it spitting */
function flameRoar() {
  return lap(2.9, (n, rate) => {
    const air = fuzz(n), other = fuzz(n), deep = tube(115 / rate, 0.8), body = tube(330 / rate, 0.8), tear = tube(1050 / rate, 1), gas = tube(5200 / rate, 1), spit = tube(2300 / rate, 0.5), flap = drifting(n, 44, 0.35, 1.45), lick = drifting(n, 170, 0.1, 1.7), drops = new Float32Array(n);
    for (let q = 0; q < 75; q++) drops[Math.random() * n | 0] = rand(-9, 9) * Math.random();
    return i => { deep.run(air[i]); body.run(air[i]); tear.run(other[i]); gas.run(other[i]); spit.run(drops[i]); const f = flap(i); return Math.tanh(deep.low * 5.5 * f + body.low * 2.6 * (0.4 + 0.6 * f) + tear.band * 1.5 * lick(i) * f) + gas.band * 0.2 + spit.band * 0.8; };
  });
}
// It catching: a click, then a whoomp of air
function ignite() {
  return bake(0.75, (d, n, rate) => { const A = sieve(), T = tube(3400 / rate, 0.5), k = 1 / rate; let turn = 0; for (let i = 0; i < n; i++) { const t = i * k, u = t - 0.025, noise = Math.random() * 2 - 1; turn += (45 + 70 * Math.exp(-t / 0.06)) * k * TAU; T.run(noise); let v = T.band * 1.3 * Math.exp(-t / 0.004); if (u > 0) { const e = Math.min(1, u / 0.05) * Math.exp(-u / 0.17); A.run(noise, (170 + 2300 * e) * k, 0.8); v += Math.tanh((A.low * 3.6 + Math.sin(turn) * 0.8) * e * 2); } d[i] = v; } });
}

/* A footstep is a heel, then the ball of the foot, then whatever the ground does about it.
   heel: Hz, loudness, seconds. knock: Hz, sharpness, loudness, seconds. scuff: Hz, loudness, seconds, how grainy. rings: [Hz, loudness, seconds].
   grit, for running: Hz, loudness, seconds, bits of it a second. A boot at a run lands flat and hard, all at once, and grinds as it pushes off */
const GROUND = {
  hard: { heel: [98, 1, 0.022], knock: [1500, 0.7, 0.75, 0.006], scuff: [2600, 0.1, 0.03, 0], grit: [3300, 0.95, 0.05, 1500], loud: 1 },
  wood: { heel: [92, 0.8, 0.03], knock: [950, 0.6, 0.6, 0.008], scuff: [1700, 0.06, 0.03, 0], rings: [[176, 0.75, 0.05], [318, 0.4, 0.035]], grit: [2100, 0.85, 0.045, 1100], loud: 1.1 },
  metal: { heel: [120, 0.8, 0.025], knock: [2100, 0.6, 0.5, 0.006], scuff: [2600, 0.05, 0.03, 0], rings: [[412, 0.22, 0.09], [907, 0.16, 0.11], [1630, 0.09, 0.07]], grit: [3600, 1, 0.045, 1300], loud: 1.05 },
  carpet: { heel: [78, 1, 0.026], knock: [420, 1, 0.3, 0.01], scuff: [800, 0.08, 0.04, 0], grit: [1100, 0.35, 0.04, 700], loud: 0.7 },
  grass: { heel: [76, 1, 0.026], knock: [520, 1, 0.35, 0.01], scuff: [2300, 0.2, 0.045, 0.75], grit: [2600, 0.7, 0.06, 1500], loud: 0.8 },
  dirt: { heel: [84, 1, 0.024], knock: [760, 0.9, 0.5, 0.008], scuff: [1500, 0.24, 0.035, 0.8], grit: [2300, 1.05, 0.06, 1700], loud: 0.9 },
  sand: { heel: [66, 1, 0.03], knock: [420, 1.1, 0.3, 0.014], scuff: [1100, 0.34, 0.06, 0.3], grit: [1900, 0.8, 0.065, 2300], loud: 0.75 },
  crisp: { heel: [72, 0.9, 0.026], knock: [700, 1, 0.35, 0.012], scuff: [1900, 0.5, 0.05, 0.9], grit: [2700, 1.05, 0.06, 1500], loud: 0.8 },        // frozen ground
  ice: { heel: [110, 0.8, 0.02], knock: [2300, 0.4, 0.6, 0.007], scuff: [3600, 0.12, 0.04, 0.5], rings: [[1240, 0.08, 0.04]], grit: [4200, 0.75, 0.045, 1100], loud: 0.85 },
  water: { heel: [70, 0.6, 0.03], knock: [600, 0.8, 0.5, 0.025], scuff: [1300, 0.75, 0.09, 0.5], rings: [[520, 0.12, 0.05]], grit: [1500, 0.6, 0.07, 1400], loud: 1 }
};
function footstep({ heel, knock, scuff, rings = [] }) {
  return bake(0.3, (d, n, rate) => {
    const K = sieve(), S = sieve(), k = 1 / rate, roll = rand(0.05, 0.075), off = rand(0.93, 1.08); let turn = 0, grain = 1;
    for (let i = 0; i < n; i++) {
      const t = i * k, noise = Math.random() * 2 - 1, u = t - roll; if (i % 90 === 0) grain = lerp(1, Math.random() ** 3 * 2.4, scuff[3]);
      const hit = (q, s) => q > 0 ? Math.min(1, q / 0.0012) * Math.exp(-q / s) : 0, both = s => hit(t, s) + 0.45 * hit(u, s);
      turn += heel[0] * off * (1 + 0.7 * Math.exp(-t / 0.01)) * k * TAU; K.run(noise, knock[0] * off * k, knock[1]); S.run(noise, scuff[0] * off * k, 1.1);
      let v = Math.sin(turn) * heel[1] * both(heel[2]) + K.band * knock[2] * both(knock[3]) * 1.6 + S.band * scuff[1] * grain * (hit(t - 0.012, scuff[2]) + 0.7 * hit(u, scuff[2]));
      for (const [hz, loud, secs] of rings) v += Math.sin(t * hz * off * TAU) * loud * both(secs);
      d[i] = v;
    }
  });
}

// A small electric winch: a motor, its gears, and a pawl clicking over them. Everything fits a second exactly, so it loops
function winch() {
  return bake(1, (d, n, rate) => {
    const K = sieve(); let since = 1; for (let i = 0; i < n; i++) {
      const t = i / rate, tooth = Math.floor(t * 34); if (i === 0 || tooth !== Math.floor((i - 1) / rate * 34)) since = 0; since += 1 / rate; K.run((Math.random() * 2 - 1) * Math.exp(-since / 0.003), 2300 / rate, 0.35);
      d[i] = K.band * 1.5 + Math.sin(TAU * 190 * since) * Math.exp(-since / 0.008) * 0.5 + 0.16 * Math.tanh(3 * Math.sin(TAU * 118 * t)) * (0.8 + 0.2 * Math.sin(TAU * 34 * t)) + 0.09 * Math.sin(TAU * 708 * t) + 0.05 * Math.sin(TAU * 1416 * t);
    }
  }, true);
}
function runstep({ heel, knock, rings = [], grit }) {
  return bake(0.34, (d, n, rate) => {
    const K = sieve(), T = tube(190 / rate, 0.9), G = sieve(), H = tube(5200 / rate, 1), k = 1 / rate, off = rand(0.92, 1.08), push = rand(0.07, 0.095), drag = rand(0.8, 1.2); let turn = 0, hz = grit[0], lump = 0;
    for (let i = 0; i < n; i++) {
      const t = i * k, u = t - push, noise = Math.random() * 2 - 1, land = Math.min(1, t / 0.0006), shove = u > 0 ? Math.min(1, u / 0.012) * Math.exp(-u / (grit[2] * drag)) : 0;
      turn += heel[0] * off * (0.72 + 1.5 * Math.exp(-t / 0.009)) * k * TAU; K.run(noise, knock[0] * off * k * (0.7 + 1.3 * Math.exp(-t / 0.006)), Math.max(0.8, knock[1])); T.run(noise);
      let v = Math.tanh((Math.sin(turn) * 1.5 * Math.exp(-t / 0.034) + T.low * 3.2 * Math.exp(-t / 0.026) + K.band * (0.9 + knock[2]) * 1.7 * Math.exp(-t / (knock[3] + 0.007))) * 2.1 * land);        // the boot
      const much = Math.exp(-t / grit[2]) * Math.min(1, t / 0.004) + 0.75 * shove; if (Math.random() < grit[3] * k * (0.15 + much)) { lump = (Math.random() * 2 - 1) * (0.4 + 2.6 * Math.random() ** 3); hz = grit[0] * rand(0.45, 1.5); } else lump *= 0.72;        // and what's under it, stone by stone
      G.run(lump * 2.4 + noise * 0.3, hz * k, 0.7); H.run(noise); v += Math.tanh((G.band * 1.9 + H.band * 0.16) * much * grit[1] * 1.8) * 0.62;
      for (const [r, loud, secs] of rings) v += Math.sin(t * r * off * TAU) * loud * 0.4 * Math.exp(-t / (secs * 0.7)) * land;
      d[i] = v;
    }
  });
}
const RECIPES = { winch, gun: snd => snd[6] === 'launch' ? launch() : gunshot(snd), boom: explosion, step: on => footstep(GROUND[on]), run: on => runstep(GROUND[on]), flame: flameRoar, ignite, rocket: motorRoar, blower: lobes, engine: of => { const [kind, i] = of.split(' '); return firing(ENGINES[kind], +i); }, dump: of => ventBoost(...of.split(' ').map(Number)) };
// A supercharger: lobes chopping the air, never quite evenly, and a bit of gear noise. Played faster as the engine turns faster
function lobes() {
  return lap(1.9, (n, rate) => { const air = fuzz(n), slip = drifting(n, 130, -1, 1), rough = drifting(n, 240, 0.25, 1.6), body = tube(640 / rate, 0.9), top = tube(2100 / rate, 0.8), per = 1 / rate, turns = Math.round(310 * n / rate); return i => { const p = (i / n * turns + slip(i) * 0.16) % 1, chop = Math.exp(-(p < 0 ? p + 1 : p) * 4.5); body.run(air[i] * chop * 2.4 + (chop - 0.22) * 0.32 * rough(i)); top.run(air[i] * (0.25 + chop)); return Math.tanh(body.band * 1.5 * rough(i) + top.band * 0.7); }; });
}
/* Boost let go of. how: 0 through a valve, one big gasp; 1 backing up through the turbo, which chops it into chuffs, further and further apart as it
   slows; 2 a short burst of those, changing gear. big: the turbo, 0.5 to 1.4. The bigger, the slower and deeper. All air: there isn't a note in it */
function ventBoost(how, big) {
  const hits = []; let t = 0.012, gap = (how === 2 ? 0.03 : 0.027) * (0.75 + 0.4 * big), hard = 1; const count = how === 0 ? 0 : how === 2 ? 5 : Math.round(rand(13, 16));
  for (let i = 0; i < count; i++) { hits.push([t, hard * rand(0.72, 1.1), rand(0.82, 1.2)]); t += gap * rand(0.86, 1.14); gap *= how === 2 ? 1.14 : 1.085; hard *= how === 2 ? 0.74 : 0.885; }
  return bake((how ? t : 0.95) + 0.25, (d, n, rate) => {
    const A = sieve(), B = sieve(), L = tube(230 / big / rate, 0.8), k = 1 / rate, gust = drifting(n, 60, 0.75, 1.25); let q = -1;
    for (let i = 0; i < n; i++) {
      const s = i * k, noise = Math.random() * 2 - 1; L.run(noise); while (q + 1 < hits.length && s >= hits[q + 1][0]) q++;
      let v = 0; if (how === 0) { const e = Math.min(1, s / 0.004) * Math.exp(-s / 0.2); A.run(noise, (1100 + 6200 * Math.exp(-s / 0.22)) * k, 1.1); B.run(noise, (5200 - 2500 * Math.min(1, s / 0.5)) * k, 1); v = Math.tanh((A.low * 1.5 + B.band * 1.3) * e * gust(i) * 1.7 + L.low * 4 * Math.exp(-s / 0.045)); }
      else {
        const e0 = Math.exp(-s / (t * 0.6)); if (q >= 0) { const [at, loud, tint] = hits[q], u = s - at, e = Math.min(1, u / 0.0016) * Math.exp(-u / (0.0135 * (0.8 + 0.3 * big))) * loud; A.run(noise, (650 + 5200 * tint / big * Math.exp(-u / 0.011)) * k, 0.95); B.run(noise, 3900 * tint / big * k, 1.1); v = Math.tanh((A.low * 2.1 + B.band * 0.8 + L.low * 3.2) * e * 2); } else A.run(noise, 0.05, 1);
        v += B.band * 0.1 * e0 * gust(i);          // some of it gets away in between
      } d[i] = v;
    }
  });
}
function takes(kind, of, many = 3) {
  const name = kind + of; let list = baked.get(name); if (!list) baked.set(name, list = []);
  if (!list.length) list.push(RECIPES[kind](of)); if (list.length < many && !later.some(q => q[0] === name)) later.push([name, kind, of, many]);
  if (list.next === undefined) list.next = 0; return list[list.next = (list.next + 1) % list.length];
}
/* All but the odd one is made on another thread, so that play never waits for it. It gets the same functions as here, written out */
let smith, smithing = false, era = 0;                    // era: goes up when everything's thrown away, so that late arrivals are too
function smithy() {
  if (smith !== undefined) return smith; smith = null;
  try {
    const parts = { rand, lerp, clamp, hypot, bake, sieve, tube, lap, fuzz, drifting, gunshot, launch, motorRoar, explosion, flameRoar, ignite, footstep, runstep, winch, lobes, ventBoost, turning, firing };
    const src = `'use strict'; const TAU = Math.PI * 2, SPEEDS = ${SPEEDS}, GROUND = ${JSON.stringify(GROUND)}, ENGINES = ${JSON.stringify(ENGINES)}; let ac;
${Object.entries(parts).map(([k, f]) => `const ${k} = ${f};`).join('\n')}
  const RECIPES = { ${Object.entries(RECIPES).map(([k, f]) => `${k}: ${f}`).join(', ')} };
onmessage = e => { const [era, name, kind, of, rate] = e.data; ac = { sampleRate: rate, createBuffer: (c, n) => { const d = new Float32Array(n); return { d, getChannelData: () => d }; } }; const { d } = RECIPES[kind](of); postMessage([era, name, d], [d.buffer]); };`;
    const w = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
    w.onmessage = e => {
      const [when, name, d] = e.data; smithing = false; if (when === era && ac) { const b = ac.createBuffer(1, d.length, ac.sampleRate), q = later.findIndex(j => j[0] === name); b.copyToChannel(d, 0); let list = baked.get(name); if (!list) baked.set(name, list = []); list.push(b); if (q >= 0 && list.length >= later[q][3]) later.splice(q, 1); }
      bakeAhead();
    };
    w.onerror = () => { smith = null; smithing = false; bakeAhead(); };        // back to doing it here
    smith = w;
  } catch { smith = null; }
  return smith;
}
function bakeAhead() {                                   // called when there's time, until everything's ready
  const job = later[0]; if (!job || !ac || smithing) return; const S = smithy(); if (S) { smithing = true; S.postMessage([era, job[0], job[1], job[2], ac.sampleRate]); return; }
  const [name, kind, of, many] = job; let list = baked.get(name); if (!list) baked.set(name, list = []);
  if (list.length < many) list.push(RECIPES[kind](of)); if (list.length >= many) later.shift(); if (later.length) setTimeout(bakeAhead, 30);
}
// Asks for something ahead of everything else, and says if it's ready
function ready(kind, of) { const name = kind + of; if (baked.get(name)?.length) return true; if (!later.some(q => q[0] === name)) { later.unshift([name, kind, of, 1]); if (later.length === 1) setTimeout(bakeAhead, 30); } return false; }
function stockUp() {
  baked.clear(); later.length = 0; era++; for (const on in GROUND) later.push(['run' + on, 'run', on, 5], ['step' + on, 'step', on, 4]);
  for (const S of [...Object.values(ARMS), ...Object.values(BIGGUNS)]) if (S.snd) later.push(['gun' + S.snd, 'gun', S.snd, 2]); later.push(['boom', 'boom', '', 2], ['winch', 'winch', '', 1], ['flame', 'flame', '', 1], ['ignite', 'ignite', '', 1], ['rocket', 'rocket', '', 1]); setTimeout(bakeAhead, 60);
}

/* Engines. Each is a run of explosions going off in a pipe, worked out at five speeds and faded from one to the next. No two bangs are quite as hard or
   quite on time, which is the difference between an engine and an organ. Where there are recordings, they're mixed in where they needn't be stretched far.
   beats: [when in the cycle (0 to 1), how hard]. idle, top: cycles a second (two turns of the crank each) ticking over and flat out.
   dull, bright: where the exhaust muffles it, off and on the gas. pipe: [boom, bark, rasp] in Hz. rough: how much is air tearing, not thump */
const evenly = (n, hard = () => 1) => Array.from({ length: n }, (_, i) => [i / n, hard(i)]);
const ENGINES = {
  v8: { beats: [[0, 1], [0.125, 0.5], [0.25, 0.55], [0.375, 1], [0.5, 0.5], [0.625, 1], [0.75, 0.95], [0.875, 0.45]], idle: 7, top: 31, dull: 700, bright: 3000, pipe: [78, 235, 1000], rough: 1, loops: ['v8idle', 'v8mid', 'v8deep'] },        // uneven from each side: the burble
  flat8: { beats: evenly(8, i => i % 2 ? 0.7 : 1), idle: 8, top: 44, dull: 1100, bright: 5200, pipe: [105, 430, 2100], rough: 1, loops: ['exoticidle', 'exoticlow', 'v8high'] },
  v12: { beats: evenly(12, i => i % 2 ? 0.75 : 1), idle: 7.5, top: 40, dull: 1100, bright: 5200, pipe: [115, 520, 2500], rough: 1.1, loops: ['exoticidle', 'exoticlow', 'v8high'] },
  v10: { beats: evenly(10, i => i % 2 ? 0.6 : 1), idle: 8, top: 42, dull: 1000, bright: 4800, pipe: [105, 470, 2200], rough: 1.05, loops: ['v10idle', 'exoticlow', 'v8high'] },
  i6: { beats: evenly(6, i => i % 2 ? 0.8 : 1), idle: 9, top: 44, dull: 900, bright: 4200, pipe: [95, 350, 1700], rough: 1, loops: ['exoticidle', 'i6low', 'i6mid', 'i6high'] },
  v6: { beats: evenly(6, i => i % 2 ? 0.55 : 1), idle: 8, top: 38, dull: 850, bright: 3600, pipe: [90, 300, 1350], rough: 1, loops: ['v10idle', 'i6low', 'i6mid', 'i6high'] },
  i4: { beats: evenly(4, i => [1, 0.78, 0.95, 0.72][i]), idle: 9, top: 47, dull: 900, bright: 3900, pipe: [100, 380, 1600], rough: 1.05, loops: ['boxeridle', 'i4low', 'i4mid', 'i4high'] },
  i5: { beats: evenly(5, i => [1, 0.7, 0.95, 0.62, 0.86][i]), idle: 8, top: 43, dull: 900, bright: 3900, pipe: [92, 330, 1500], rough: 1, loops: ['boxeridle', 'i4low', 'i4mid', 'i4high'] },
  flat4: { beats: [[0, 1], [0.21, 0.5], [0.5, 0.92], [0.77, 0.45]], idle: 7.1, top: 42, dull: 800, bright: 3200, pipe: [82, 250, 1000], rough: 0.85, loops: ['boxeridle', 'boxermid', 'boxerhigh'] },
  flat6: { beats: evenly(6, i => i % 2 ? 0.65 : 1), idle: 8, top: 44, dull: 950, bright: 4400, pipe: [98, 390, 1900], rough: 1.1, loops: ['v10idle', 'i6low', 'i4mid', 'i6high'] },
  rotary: { beats: evenly(4, i => i % 2 ? 0.88 : 1), idle: 9, top: 52, dull: 1000, bright: 4600, pipe: [110, 460, 2100], rough: 1.4, loops: ['boxeridle', 'i4low', 'i4mid', 'i4high'] },
  diesel: { beats: evenly(4, i => [1, 0.7, 0.95, 0.65][i]), idle: 7, top: 30, dull: 1100, bright: 2800, pipe: [88, 620, 2300], rough: 1.2, loops: ['dieselidle', 'dieselmid', 'dieselhigh'] }
};
const SPEEDS = 5, turning = (E, i) => E.idle * (E.top * 1.04 / E.idle) ** (i / (SPEEDS - 1));       // cycles a second in each of its loops
function firing(E, which) {
  const f = turning(E, which), secs = which ? 1.9 : 2.6, cycles = Math.round(f * secs), fast = which / (SPEEDS - 1);
  return lap(cycles / f, (n, rate) => {
    const hit = new Float32Array(n), air = fuzz(n), other = fuzz(n), one = n / cycles / E.beats.length, late = drifting(n, Math.round(cycles / 2) + 3, -1, 1), effort = drifting(n, Math.round(cycles / 1.5) + 3, 0.8, 1.15);
    for (let c = 0; c < cycles; c++) for (const [at, hard] of E.beats) { const i = Math.round((c + at) / cycles * n + (late(c / cycles * n) * 0.28 + rand(-1, 1) * lerp(0.06, 0.17, fast)) * one); hit[(i + n) % n] += hard * effort(c / cycles * n) * rand(0.62, 1.3); }
    const boom = tube(E.pipe[0] / rate, 0.75), bark = tube(E.pipe[1] / rate, 0.75), rasp = tube(E.pipe[2] / rate, 0.9), suck = tube(E.pipe[1] * 1.6 / rate, 1.1), gone = Math.exp(-1 / (rate * 0.0034)), tail = Math.exp(-1 / (rate * lerp(0.013, 0.005, fast))), soft = 1 - Math.exp(-TAU * 2600 / rate); let push = 0, burn = 0, p = 0;
    return i => {
      push = push * gone + hit[i]; burn = burn * tail + hit[i]; p += (push - p) * soft; const x = p + air[i] * burn * 0.85 * E.rough;
      boom.run(x); bark.run(x); rasp.run(air[i] * burn * E.rough + p * 0.35); suck.run(other[i]);
      return Math.tanh((boom.band * 1.25 + bark.band * 1.75 + rasp.band * (1 + 0.5 * fast)) * 1.45) + suck.band * 0.05 * (0.5 + fast);
    };
  });
}

/* Recordings (js/data/sounds.js), fetched and unpacked once there's sound to play. All public domain; CREDITS.md says whose */
const clips = new Map();                                 // name -> { b: buffer, f: cycles a second if it's an engine, from, long: the part to loop }
function soundsArrived(list) {
  if (!ac) return; const here = ac;
  for (const [name, [data, f, from, long]] of Object.entries(list)) { const raw = atob(data), bytes = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i); here.decodeAudioData(bytes.buffer, b => { clips.set(name, { b, f, from, long }); }, () => {}); }
}
function fetchSounds() { const s = document.createElement('script'); s.src = 'js/data/sounds.js'; s.onerror = () => {}; document.head.append(s); }
// One of the takes of something, if it's here: name0, name1 and so on
function clipOf(name) { let n = 0; while (clips.has(name + n)) n++; const c = clips.get(n ? name + Math.floor(Math.random() * n) : name); return c && c.b; }
