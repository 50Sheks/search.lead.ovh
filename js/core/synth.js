/* Gunshots, explosions and footsteps: worked out once, sample by sample, then simply played back */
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
// Rolling, tearing and deep: the first crack, then the ground, then bits coming down
function explosion() {
  return bake(2.6, (d, n, rate) => {
    const A = sieve(), C = sieve(), G = sieve(), k = 1 / rate; let turn = 0, roll = 1;
    for (let i = 0; i < n; i++) {
      const t = i * k, noise = Math.random() * 2 - 1; if (i % 900 === 0) roll = rand(0.55, 1.25);
      A.run(noise, (180 + 6500 * Math.exp(-t / 0.05)) * k, 1); C.run(noise, (90 + 420 * Math.exp(-t / 0.7)) * k, 0.8); turn += (26 + 75 * Math.exp(-t / 0.09)) * k * TAU;
      let v = Math.tanh((A.low * 3 * Math.exp(-t / 0.16) + Math.sin(turn) * 1.8 * Math.exp(-t / 0.42)) * 1.8 * Math.min(1, t / 0.001)) + C.low * 1.5 * roll * Math.exp(-t / 0.65);
      if (t > 0.3) { G.run(Math.random() < 0.004 ? noise * 9 : 0, 1500 * k, 0.4); v += G.band * 0.35 * Math.exp(-(t - 0.3) / 0.5); } d[i] = v;
    }
  });
}

/* A footstep is a heel, then the ball of the foot, then whatever the ground does about it.
   heel: Hz, loudness, seconds. knock: Hz, sharpness, loudness, seconds. scuff: Hz, loudness, seconds, how grainy. rings: [Hz, loudness, seconds] */
const GROUND = {
  hard: { heel: [98, 1, 0.022], knock: [1500, 0.7, 0.75, 0.006], scuff: [2600, 0.1, 0.03, 0], loud: 1 },
  wood: { heel: [92, 0.8, 0.03], knock: [950, 0.6, 0.6, 0.008], scuff: [1700, 0.06, 0.03, 0], rings: [[176, 0.75, 0.05], [318, 0.4, 0.035]], loud: 1.1 },
  metal: { heel: [120, 0.8, 0.025], knock: [2100, 0.6, 0.5, 0.006], scuff: [2600, 0.05, 0.03, 0], rings: [[412, 0.22, 0.09], [907, 0.16, 0.11], [1630, 0.09, 0.07]], loud: 1.05 },
  carpet: { heel: [78, 1, 0.026], knock: [420, 1, 0.3, 0.01], scuff: [800, 0.08, 0.04, 0], loud: 0.7 },
  grass: { heel: [76, 1, 0.026], knock: [520, 1, 0.35, 0.01], scuff: [2300, 0.2, 0.045, 0.75], loud: 0.8 },
  dirt: { heel: [84, 1, 0.024], knock: [760, 0.9, 0.5, 0.008], scuff: [1500, 0.24, 0.035, 0.8], loud: 0.9 },
  sand: { heel: [66, 1, 0.03], knock: [420, 1.1, 0.3, 0.014], scuff: [1100, 0.34, 0.06, 0.3], loud: 0.75 },
  crisp: { heel: [72, 0.9, 0.026], knock: [700, 1, 0.35, 0.012], scuff: [1900, 0.5, 0.05, 0.9], loud: 0.8 },        // frozen ground
  ice: { heel: [110, 0.8, 0.02], knock: [2300, 0.4, 0.6, 0.007], scuff: [3600, 0.12, 0.04, 0.5], rings: [[1240, 0.08, 0.04]], loud: 0.85 },
  water: { heel: [70, 0.6, 0.03], knock: [600, 0.8, 0.5, 0.025], scuff: [1300, 0.75, 0.09, 0.5], rings: [[520, 0.12, 0.05]], loud: 1 }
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
const RECIPES = { winch, gun: snd => gunshot(snd), boom: explosion, step: on => footstep(GROUND[on]) };
function takes(kind, of, many = 3) {
  const name = kind + of; let list = baked.get(name); if (!list) baked.set(name, list = []);
  if (!list.length) list.push(RECIPES[kind](of)); if (list.length < many && !later.some(q => q[0] === name)) later.push([name, kind, of, many]);
  if (list.next === undefined) list.next = 0; return list[list.next = (list.next + 1) % list.length];
}
function bakeAhead() {                                   // called when there's time, until everything's ready
  const job = later[0]; if (!job || !ac) return; const [name, kind, of, many] = job; let list = baked.get(name); if (!list) baked.set(name, list = []);
  if (list.length < many) list.push(RECIPES[kind](of)); if (list.length >= many) later.shift(); if (later.length) setTimeout(bakeAhead, 30);
}
function stockUp() {
  baked.clear(); later.length = 0; for (const on in GROUND) later.push(['step' + on, 'step', on, 4]);
  for (const S of [...Object.values(ARMS), ...Object.values(BIGGUNS)]) if (S.snd) later.push(['gun' + S.snd, 'gun', S.snd, 2]); later.push(['boom', 'boom', '', 2], ['winch', 'winch', '', 1]); setTimeout(bakeAhead, 60);
}

/* Engines. Where there are recordings of one, they're loops at several speeds, faded from one to the next and sped up or slowed to fit in between.
   Under them, or on its own until they've loaded, is a string of thumps down a pipe, one for each cylinder. When they come, and how hard,
   is what tells a V8 from a straight six.
   beats: [when in the cycle (0 to 1), how hard]. idle, top: cycles a second (two turns of the crank each) ticking over and flat out.
   dull, bright: where the exhaust muffles it, off and on the gas */
const evenly = (n, hard = () => 1) => Array.from({ length: n }, (_, i) => [i / n, hard(i)]);
const ENGINES = {
  v8: { beats: [[0, 1], [0.125, 0.5], [0.25, 0.55], [0.375, 1], [0.5, 0.5], [0.625, 1], [0.75, 0.95], [0.875, 0.45]], idle: 7, top: 31, dull: 700, bright: 2300, under: 1, loops: ['v8idle', 'v8mid', 'v8deep'] },        // uneven from each side: the burble
  flat8: { beats: evenly(8, i => i % 2 ? 0.8 : 1), idle: 8, top: 44, dull: 1100, bright: 5200, under: 0.35, loops: ['exoticidle', 'exoticlow', 'v8high'] },
  v12: { beats: evenly(12, i => i % 2 ? 0.8 : 1), idle: 7.5, top: 40, dull: 1100, bright: 5200, under: 0.35, loops: ['exoticidle', 'exoticlow', 'v8high'] },
  v10: { beats: evenly(10, i => i % 2 ? 0.7 : 1), idle: 8, top: 42, dull: 1000, bright: 4800, under: 0.35, loops: ['v10idle', 'exoticlow', 'v8high'] },
  i6: { beats: evenly(6, i => i % 2 ? 0.86 : 1), idle: 9, top: 44, dull: 900, bright: 3800, under: 0.45, loops: ['exoticidle', 'i6low', 'i6mid', 'i6high'] },
  v6: { beats: evenly(6, i => i % 2 ? 0.62 : 1), idle: 8, top: 38, dull: 850, bright: 3400, under: 0.5, loops: ['v10idle', 'i6low', 'i6mid', 'i6high'] },
  i4: { beats: evenly(4, i => [1, 0.86, 0.95, 0.82][i]), idle: 9, top: 47, dull: 900, bright: 3600, under: 0.5, loops: ['boxeridle', 'i4low', 'i4mid', 'i4high'] },
  i5: { beats: evenly(5, i => [1, 0.75, 0.95, 0.7, 0.9][i]), idle: 8, top: 43, dull: 900, bright: 3600, under: 0.6, loops: ['boxeridle', 'i4low', 'i4mid', 'i4high'] },
  flat4: { beats: [[0, 1], [0.21, 0.5], [0.5, 0.92], [0.77, 0.45]], idle: 7.1, top: 42, dull: 800, bright: 3200, under: 0.45, loops: ['boxeridle', 'boxermid', 'boxerhigh'] },
  flat6: { beats: evenly(6, i => i % 2 ? 0.72 : 1), idle: 8, top: 44, dull: 950, bright: 4200, under: 0.45, loops: ['v10idle', 'i6low', 'i4mid', 'i6high'] },
  rotary: { beats: evenly(4, i => i % 2 ? 0.92 : 1), idle: 9, top: 52, dull: 1000, bright: 4200, under: 0.7, loops: ['boxeridle', 'i4low', 'i4mid', 'i4high'] },
  diesel: { beats: evenly(4, i => [1, 0.7, 0.95, 0.65][i]), idle: 7, top: 30, dull: 1000, bright: 2600, under: 0.45, loops: ['dieselidle', 'dieselmid', 'dieselhigh'] }
};
function waveOf(E) {                                     // the string of thumps, as the harmonics an oscillator wants
  if (E.wave) return E.wave; const N = 128, re = new Float32Array(N), im = new Float32Array(N), fade = 168 / E.beats.length;        // each one dies away over a set part of the cycle
  for (let h = 1; h < N; h++) {
    const w = h * TAU; let a = 0, b = 0; for (const [at, hard] of E.beats) { a += hard * Math.cos(w * at); b += hard * Math.sin(w * at); }
    const q = 1 / (fade * fade + w * w), x = fade * q, y = w * q; re[h] = a * x - b * y; im[h] = b * x + a * y;
  }
  return E.wave = ac.createPeriodicWave(re, im);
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
