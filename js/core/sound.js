/* Every sound. Guns, engines, turbos and tyres are recordings (js/data/sounds.js) over synthesised ones (synth.js), and the rest is made here */
'use strict';

/* ================= Sound, all synthesised ================= */
let rig = null;                                          // the jetpack and the winch of the hook
let ac = null, out = null, noise = null, hum = null, engine = null, skid = null, muted = false;
function initAudio() {
  if (ac) { ac.resume(); return; }
  try {
    ac = new AudioContext(); const lid = ac.createDynamicsCompressor(), trim = ac.createGain(); out = ac.createGain(); out.gain.value = muted ? 0 : config.volume;
    lid.threshold.value = -7; lid.knee.value = 8; lid.ratio.value = 5; lid.attack.value = 0.012; lid.release.value = 0.12; trim.gain.value = 0.92; out.connect(lid); lid.connect(trim); trim.connect(ac.destination);       // so a loud moment is squeezed, not torn
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const osc = type => { const o = ac.createOscillator(); if (type) o.type = type; o.start(); return o; }, vol = (v = 0) => { const g = ac.createGain(); g.gain.value = v; return g; }, filter = (type, hz, q = 0.7) => { const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = hz; f.Q.value = q; return f; }, chain = (...list) => list.reduce((a, c) => { a.connect(c); return c; });
    const o = osc('sawtooth'), o2 = osc('sawtooth'), f = filter('lowpass', 420, 1); hum = vol(); o.frequency.value = 92; o2.frequency.value = 94.5; o2.connect(f); chain(o, f, hum, out);
    const air = ac.createBufferSource(); air.buffer = noise; air.loop = true; air.start();
    // The engine: its loops, through the silencer and a pipe that booms
    const under = vol(0.62), real = vol(0.26), ef = filter('lowpass', 400, 0.6), pipe = filter('peaking', 90, 0.8), g = vol(); pipe.gain.value = 3.5; under.connect(ef); real.connect(ef); chain(ef, pipe, g, out);
    // The turbo: air rushing in, and more of a breath than a whistle on top of it
    const rush = filter('bandpass', 800, 0.8), rushOn = vol(), pipes = filter('bandpass', 2400, 2.6), whistle = vol(), whine = vol(); chain(air, rush, rushOn, out); chain(air, pipes, whistle, out); whine.connect(out);
    const nf = filter('bandpass', 1000, 1), jet = vol(); skid = vol(); skid.tone = nf.frequency; skid.keen = nf.Q; chain(air, nf, skid, out); chain(air, filter('bandpass', 3000, 0.6), jet, out);        // tyres, and the hiss of the bottle
    engine = { under, real, ef, g, rush, rushOn, pipes, whistle, whine, jet, kind: null, loops: null, tapes: null, blower: null, squeal: null }; rig = { roar: vol(), spit: vol(), wind: vol(), howl: filter('bandpass', 500, 0.5), reel: null, on: false, held: {} }; chain(air, filter('lowpass', 620, 1.1), rig.roar, out); chain(air, rig.howl, rig.wind, out); chain(air, filter('bandpass', 3200, 0.5), rig.spit, out); stockUp(); fetchSounds();
  } catch { ac = null; }
}
// Plays something already made. at: how fast, and so how high. dull: cuts off everything above that many Hz. pan: -1 left to 1 right
function play(buffer, gain, at = 1, dull = 0, pan = 0) {
  const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buffer; s.playbackRate.value = at; g.gain.value = gain; let end = s;
  if (dull) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = dull; end.connect(f); end = f; }
  if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan; end.connect(p); end = p; }
  end.connect(g); g.connect(out); s.start(); return { s, g };
}
function hushAll() { if (!ac) return; for (const g of [hum, skid, engine.g, engine.jet, engine.rushOn, engine.whistle, engine.whine, rig.roar, rig.spit, rig.wind, rig.reel?.g, engine.squeal?.g, ...Object.values(rig.held).map(h => h.g)]) if (g) { g.gain.cancelScheduledValues(0); g.gain.value = 0; } }
// Something recorded, going round and round until it's stopped. Silent to begin with
function loopOn(name, into) { const c = clips.get(name), s = ac.createBufferSource(), g = ac.createGain(); s.buffer = c.b; s.loop = true; s.loopStart = c.from; s.loopEnd = c.from + c.long; g.gain.value = 0; s.connect(g); g.connect(into); s.start(0, c.from + Math.random() * c.long); return { s, g, f: c.f }; }
// The same for something made here
function goRound(buffer, into) { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buffer; s.loop = true; g.gain.value = 0; s.connect(g); g.connect(into); s.start(0, Math.random() * buffer.duration); return { s, g }; }
function hushEngine() { for (const list of ['loops', 'tapes']) { for (const { s, g } of engine[list] || []) { g.gain.setTargetAtTime(0, ac.currentTime, 0.03); s.stop(ac.currentTime + 0.2); } engine[list] = null; } }
function tuneEngine(kind) {                              // loops: worked out; tapes: recorded
  const E = ENGINES[kind]; let all = true; if (!engine.loops) { for (let i = 0; i < SPEEDS; i++) if (!ready('engine', kind + ' ' + i)) all = false; if (all) engine.loops = Array.from({ length: SPEEDS }, (_, i) => ({ ...goRound(takes('engine', kind + ' ' + i, 1), engine.under), f: turning(E, i) })); }
  if (!engine.tapes && E.loops.every(n => clips.has(n))) engine.tapes = E.loops.map(n => loopOn(n, engine.real));
}
/* Sounds that go on for as long as somebody keeps them up: call hold every frame, or near enough, and it fades out when you stop.
   who: whose it is, so that yours and theirs don't fight over one. */
function hold(who, kind, gain, pan = 0, at = 1) {
  if (!ac || gain < 0.01 && !rig.held[who]) return; let h = rig.held[who]; const t = ac.currentTime;
  if (!h) { if (!ready(kind, '')) return; const p = ac.createStereoPanner ? ac.createStereoPanner() : null; if (p) p.connect(out); h = rig.held[who] = { ...goRound(takes(kind, '', 1), p || out), p, last: 0 }; if (kind === 'flame') play(takes('ignite', '', 1), 0.9 * gain, rand(0.93, 1.07), 0, pan); }
  if (kind === 'flame' && t - h.at < 0.02 && gain < h.want) return; h.at = t; h.want = gain; h.g.gain.setTargetAtTime(gain, t, 0.035); h.s.playbackRate.setTargetAtTime(at, t, 0.05); if (h.p) h.p.pan.setTargetAtTime(clamp(pan, -0.85, 0.85), t, 0.05);
}
function letUp() { const t = ac.currentTime; for (const who in rig.held) { const h = rig.held[who]; if (t - h.at > 0.32) { h.g.gain.setTargetAtTime(0, t, 0.09); h.s.stop(t + 0.7); delete rig.held[who]; } } }
let ownShot = null, others = 0;                          // the last shot of yours, and how many of other people's are still ringing
function hiss(freq, to, time, gain, type = 'lowpass', delay = 0) {
  if (!ac) return;
  const t = ac.currentTime + delay, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  gain *= muffle; if (gain < 0.004) return;
  s.buffer = noise; f.type = type; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(to, t + time);
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + time);
  s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * 0.9, time);
}
function tone(type, from, to, time, gain, delay = 0) {
  if (!ac) return;
  const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
  gain *= muffle; if (gain < 0.004) return;
  o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + time);
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + time);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + time);
}
const sound = {
  // Your own shot. The next one cuts its echo short, so that a long burst stays crisp
  gun(snd) {
    if (!ac) return; const t = ac.currentTime; if (ownShot) for (const { s, g } of ownShot) { g.gain.setTargetAtTime(0, t, 0.035); s.stop(t + 0.25); }
    const rec = snd[6] && clipOf('gun_' + snd[6]), body = play(takes('gun', snd, 2), snd[5] * (rec ? 0.9 : 1.25), rand(0.97, 1.03)), q = ownShot = rec ? [play(rec, (0.5 + snd[5] * 0.5) * 2, snd[7] * rand(0.98, 1.02)), body] : [body]; q[0].s.onended = () => { if (ownShot === q) ownShot = null; };
  },
  // Somebody else's: quieter, duller and off to one side, the further away it is
  farGun(snd, far, pan) {
    if (!ac) return; const v = 0.95 * snd[5] / (1 + (far / 13) ** 1.5); if (v < 0.012 || (others > 9 && v < 0.3) || others > 18) return; others++; const rec = snd[6] && clipOf('gun_' + snd[6]);
    play(rec || takes('gun', snd, 2), v * (rec ? 1.15 : 1), (rec ? snd[7] : 1) * rand(0.96, 1.04), clamp(16000 / (1 + far / 9), 700, 16000), pan * Math.min(0.8, far / 8)).s.onended = () => others--;
  },
  // An enemy's gun, by which of the weapons it's most like
  foeGun(id, far, pan) { const was = muffle; muffle = 1; sound.farGun(ARMS[id].snd, far, pan); muffle = was; },
  farBoom(far) { const was = muffle; muffle = 1; sound.boom(clamp(16 / (far + 4), 0.04, 0.9)); muffle = was; },
  // The army's kit, and the bigger animals. g: how near
  radio(g) { hiss(2600, 2100, 0.05, 0.2 * g, 'bandpass'); tone('square', 1150, 1150, 0.05, 0.035 * g, 0.04); for (let i = 0; i < 4; i++) hiss(rand(900, 1500), rand(700, 1300), 0.07, 0.24 * g, 'bandpass', 0.1 + i * 0.085); hiss(2600, 2100, 0.04, 0.16 * g, 'bandpass', 0.46); },
  grunt(g) { const f = rand(120, 165); tone('sawtooth', f, f * 0.6, 0.16, 0.2 * g); hiss(760, 420, 0.14, 0.34 * g, 'bandpass'); hiss(1900, 1100, 0.09, 0.12 * g, 'bandpass'); },
  bark(g) { for (let i = 0; i < 2; i++) { tone('sawtooth', rand(330, 390), 150, 0.11, 0.24 * g, i * 0.17); hiss(1300, 500, 0.1, 0.4 * g, 'bandpass', i * 0.17); } },
  snort(g) { hiss(520, 190, 0.2, 0.7 * g, 'bandpass'); hiss(900, 260, 0.16, 0.4 * g, 'bandpass', 0.13); tone('sawtooth', 92, 60, 0.2, 0.14 * g); },
  screech(g) { const f = rand(0.9, 1.12); tone('sawtooth', 780 * f, 1500 * f, 0.12, 0.11 * g); tone('sawtooth', 1480 * f, 560 * f, 0.26, 0.13 * g, 0.11); hiss(2900, 1300, 0.32, 0.32 * g, 'bandpass', 0.05); },
  roar(g, size = 3) { const k = 3 / Math.max(1.6, size), t = 1.5; tone('sawtooth', 74 * k, 36 * k, t, 0.42 * g); tone('sawtooth', 111 * k, 49 * k, t * 0.9, 0.26 * g, 0.04); tone('square', 52 * k, 30 * k, t, 0.2 * g); hiss(420 * k, 130, t, 0.95 * g, 'bandpass'); hiss(1500 * k, 380, t * 0.75, 0.4 * g, 'bandpass', 0.08); for (let i = 0; i < 9; i++) hiss(300 * k, 140, 0.08, 0.5 * g, 'lowpass', 0.25 + i * 0.12); },
  howl(g) { tone('triangle', 330, 560, 0.5, 0.2 * g); tone('triangle', 560, 520, 0.9, 0.22 * g, 0.42); tone('triangle', 520, 300, 0.7, 0.18 * g, 1.2); hiss(900, 700, 1.5, 0.05 * g, 'bandpass', 0.2); },
  tread(g) { tone('sine', 66, 28, 0.34, 0.95 * g); hiss(260, 70, 0.26, 0.75 * g); },
  putt(g, pitch = 1, rev = 0) { if (g < 0.02) return; const f = (46 + 46 * clamp(rev, 0, 1.2)) * pitch; tone('sawtooth', f, f * 0.94, 0.19, 0.34 * g); tone('square', f * 0.5, f * 0.47, 0.19, 0.22 * g); hiss(330 * pitch, 210, 0.17, 0.42 * g); },
  chop(g) { tone('sine', 96, 40, 0.09, 1.1 * g); hiss(620, 170, 0.085, 0.85 * g, 'bandpass'); },
  chuff(g) { hiss(780, 240, 0.2, 1.1 * g, 'bandpass'); tone('sine', 70, 42, 0.13, 0.5 * g); },
  jet(g) { hiss(3400, 700, 0.42, 0.7 * g); tone('sine', 130, 55, 0.2, 0.4 * g); },
  beep(g) { tone('square', 1900, 1900, 0.06, 0.09 * g); },
  wail(g) { tone('sawtooth', 410, 760, 0.52, 0.12 * g); tone('sawtooth', 760, 410, 0.52, 0.12 * g, 0.53); tone('square', 205, 380, 0.52, 0.05 * g); tone('square', 380, 205, 0.52, 0.05 * g, 0.53); },
  step(on, gain = 1, at = 1) { if (ac) play(takes('step', on, 4), 1.4 * gain * GROUND[on].loud, at * rand(0.95, 1.06)); },
  // Boots at a run. One foot's always a shade heavier than the other
  run(on, gain = 1, pan = 0) { if (ac) { sound.foot = !sound.foot; play(takes('run', on, 5), 1.55 * gain * (sound.foot ? 1 : 0.88) * GROUND[on].loud, (sound.foot ? 0.97 : 1.03) * rand(0.96, 1.05), 0, pan || (sound.foot ? 0.07 : -0.07)); } },
  flame(who, gain, pan = 0) { hold('flame' + who, 'flame', gain, pan); },
  // Whichever rocket's nearest. It rises as it comes at you and drops as it goes
  rockets(list) {
    if (!ac) return; let b = null, near = 90; for (const q of list) if (q.kind === 'rocket' && !q.spent && !q.gone) { const d = hypot(q.x - me.x, q.y - me.y, q.z - me.z); if (d < near) { near = d; b = q; } }
    if (b) { const away = ((b.x - me.x) * b.vx + (b.y - me.y) * b.vy + (b.z - me.z) * b.vz) / (near || 1); hold('rocket', 'rocket', 0.85 / (1 + (near / 11) ** 1.4) * Math.min(1, near / 3), ((b.x - me.x) * Math.cos(me.yaw) - (b.z - me.z) * Math.sin(me.yaw)) / (near || 1), clamp(1 - away / 190, 0.7, 1.35)); }
    letUp();
  },
  land(on, hard) { sound.run(on, 0.3 + 0.6 * hard); if (hard > 0.4) { hiss(420, 90, 0.16, 0.5 * hard); tone('sine', 90, 42, 0.13, 0.5 * hard); } },
  medal(n) { const f = [784, 880, 988, 1175][n]; tone('triangle', f, f, 0.32, 0.17); tone('sine', f * 2.01, f * 2, 0.45, 0.1, 0.02); tone('triangle', f * 1.5, f * 1.5, 0.4, 0.13, 0.08); if (n > 2) tone('triangle', f * 2, f * 2, 0.5, 0.12, 0.16); hiss(6000, 4000, 0.04, 0.12, 'bandpass'); },
  // Something else's reload, fainter the further off it is
  distant(d, k) { const g = clamp(6 / d, 0, 0.5); if (g > 0.12) { hiss(k ? 2700 : 1500, k ? 1300 : 2600, 0.06, g, 'bandpass'); tone('square', k ? 220 : 160, 110, 0.03, g * 0.2); } },
  // The clicks and clacks of working a gun, one at a time, so that each lands with what you see
  part(k) {
    const n = (f, to, t, g) => hiss(f, to, t, g, 'bandpass');
    if (k === 'back') { n(1500, 2900, 0.07, 0.5); tone('square', 170, 110, 0.03, 0.1); } else if (k === 'home') { n(2900, 1300, 0.06, 0.6); tone('square', 230, 120, 0.04, 0.14); } else if (k === 'lock') n(3800, 2600, 0.03, 0.45);
    else if (k === 'out') { n(2400, 1500, 0.05, 0.45); n(700, 1800, 0.12, 0.15); } else if (k === 'in') { n(1900, 1100, 0.06, 0.55); tone('sine', 180, 90, 0.06, 0.3); } else if (k === 'slam') { n(1300, 500, 0.08, 0.6); tone('sine', 150, 60, 0.09, 0.4); }
    else if (k === 'shell') { n(2200, 1500, 0.045, 0.4); tone('sine', 260, 150, 0.04, 0.18); } else if (k === 'ping') { tone('sine', 2960, 2930, 0.7, 0.2); tone('sine', 4470, 4440, 0.45, 0.11); tone('triangle', 6900, 6800, 0.16, 0.06); n(4200, 3000, 0.04, 0.3); } else if (k === 'ratchet') for (let i = 0; i < 7; i++) hiss(3600, 3000, 0.018, 0.22, 'bandpass', i * 0.026 * (1 + i * 0.12)); else if (k === 'tink') { const f = rand(2600, 3800); tone('sine', f, f * 0.97, 0.09, 0.035); } else n(700, 1500, 0.1, 0.18);
  },
  hop() { hiss(5200, 420, 0.13, 0.7); hiss(300, 90, 0.22, 0.8); tone('sine', 120, 46, 0.18, 0.6); },          // the jetpack lighting: thrust() carries it on
  wings(out) { hiss(out ? 380 : 900, out ? 1500 : 300, 0.24, 0.9, 'bandpass'); hiss(160, 70, 0.2, 0.9); for (let i = 1; i < 4; i++) hiss(700, 300, 0.05, 0.4 / i, 'bandpass', 0.06 + i * 0.055); },       // cloth cracking open
  // The jetpack for as long as it burns, the winch hauling you in (how fast, or 0), and the wind in a wingsuit (the same)
  thrust(burn, haul, gale = 0) {
    if (!ac || !burn && !haul && !gale && !rig.on) return; rig.wind.gain.setTargetAtTime(gale * gale * 0.9, ac.currentTime, 0.12); rig.howl.frequency.setTargetAtTime(380 + gale * 900, ac.currentTime, 0.15); const t = ac.currentTime; if (burn !== rig.burn) { rig.burn = burn; rig.roar.gain.setTargetAtTime(burn ? 1.5 : 0, t, burn ? 0.02 : 0.09); rig.spit.gain.setTargetAtTime(burn ? 0.3 : 0, t, burn ? 0.012 : 0.05); if (!burn) hiss(1900, 500, 0.18, 0.14, 'bandpass'); }
    if (haul && !rig.reel) { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = takes('winch', '', 1); s.loop = true; g.gain.value = 0; s.connect(g); g.connect(out); s.start(); rig.reel = { s, g }; }
    if (rig.reel) { rig.reel.g.gain.setTargetAtTime(haul ? 0.42 : 0, t, 0.025); if (haul) rig.reel.s.playbackRate.setTargetAtTime(0.75 + 0.6 * haul, t, 0.09); else { rig.reel.s.stop(t + 0.2); rig.reel = null; } }
    rig.on = burn || haul > 0 || gale > 0;
  },
  unhook() { hiss(2600, 1300, 0.05, 0.4, 'bandpass'); tone('square', 310, 130, 0.05, 0.12); hiss(4200, 1500, 0.22, 0.12, 'bandpass', 0.03); },
  climb() { sound.step('hard', 0.5, 0.85); hiss(520, 220, 0.16, 0.4, 'lowpass', 0.07); tone('sine', 120, 70, 0.08, 0.25, 0.16); },
  slide(on = 'dirt') { const [hz, much] = { hard: [900, 0.5], ice: [2000, 0.3], metal: [1500, 0.45], wood: [700, 0.5], carpet: [450, 0.4] }[on] || [600, 0.6]; sound.step(on, 0.55, 0.8); hiss(hz, hz * 0.4, 0.55, much, 'bandpass'); hiss(260, 110, 0.4, 0.55); },
  baa(g) { for (let i = 0; i < 7; i++) tone('sawtooth', i % 2 ? 205 : 245, i % 2 ? 190 : 225, 0.1, 0.22 * g, i * 0.085); },
  twirl() { for (const t of [0, 0.13, 0.26]) hiss(700, 1900, 0.11, 0.14, 'bandpass', t); },
  hit(k) { tone('triangle', k > 1 ? 1250 : k ? 2300 : 1700, k > 1 ? 520 : k ? 1900 : 1300, k > 1 ? 0.11 : 0.045, k > 1 ? 0.3 : 0.18); hiss(5200, 3000, 0.03, 0.12, 'bandpass'); },
  scope() { hiss(4500, 6500, 0.09, 0.07, 'bandpass'); },
  empty() { hiss(3500, 3000, 0.03, 0.3, 'bandpass'); },
  quick() { tone('triangle', 1320, 1320, 0.25, 0.3); tone('triangle', 1980, 1980, 0.35, 0.25, 0.06); },
  squawk(gain) { const f = rand(500, 760); tone('sawtooth', f, f * 0.45, 0.22, 0.2 * gain); tone('square', f * 1.5, f * 0.8, 0.12, 0.08 * gain, 0.05); },
  flump(gain) { hiss(900, 120, 0.2, 0.5 * gain); },
  saber() { hiss(700, 2800, 0.25, 0.22, 'bandpass'); tone('sawtooth', 130, 260, 0.2, 0.12); },
  till() { tone('square', 1320, 1320, 0.05, 0.08); tone('triangle', 1760, 1760, 0.3, 0.16, 0.06); hiss(5200, 3000, 0.06, 0.25, 'bandpass'); },
  chest() { tone('sawtooth', 70, 130, 0.4, 0.12); hiss(900, 2400, 0.35, 0.2, 'bandpass'); hiss(400, 150, 0.12, 0.6, 'lowpass', 0.02); },
  tick(k) { tone('square', 500 + k * 500, 480 + k * 500, 0.03, 0.09); },
  prize(n) { [0, 4, 7, 12, 16].slice(0, n + 1).forEach((q, i) => tone('triangle', 392 * 2 ** (q / 12), 392 * 2 ** (q / 12), 0.35 + n * 0.12, 0.2, i * 0.08)); if (n > 2) hiss(6000, 9000, 0.9, 0.12, 'bandpass', 0.1); },
  catch() { tone('sine', 320, 160, 0.1, 0.3); hiss(1500, 700, 0.06, 0.3, 'bandpass'); },
  slice() { hiss(5200, 700, 0.22, 0.5, 'bandpass'); tone('sawtooth', 420, 90, 0.18, 0.18); },
  growl(g) { tone('sawtooth', 95, 48, 0.55, 0.4 * g); hiss(420, 140, 0.5, 0.45 * g); },
  yip() { tone('triangle', 900, 1500, 0.09, 0.25); tone('triangle', 1300, 600, 0.14, 0.2, 0.1); },
  hoot() { tone('sine', 420, 340, 0.22, 0.28); tone('sine', 400, 300, 0.3, 0.24, 0.28); },
  aim() { tone('sine', 700, 1100, 0.5, 0.07); },
  lock() { tone('square', 1500, 1500, 0.07, 0.1); tone('square', 1500, 1500, 0.07, 0.1, 0.11); },
  crack(g) { sound.farGun(ARMS.marksman.snd, 26 * (1 - g) + 3, 0); },
  door() { hiss(420, 120, 0.12, 0.8); hiss(2400, 1500, 0.04, 0.25, 'bandpass'); },
  pop() { hiss(2200, 500, 0.1, 0.6, 'bandpass'); tone('sine', 120, 260, 0.14, 0.4); },
  crash(g) { hiss(2600, 200, 0.28, 0.7 * g); tone('square', 110, 45, 0.18, 0.3 * g); },
  horn() { for (const f of [58, 87, 116]) tone('sawtooth', f, f * 0.94, 1.5, 0.2); hiss(300, 90, 1.4, 0.3); },
  stomp() { tone('sine', 75, 24, 0.6, 1); hiss(500, 70, 0.5, 0.9); },
  snap(g) { for (let i = 0; i < 3; i++) hiss(3200 - i * 700, 500, 0.07, 0.6 * g, 'bandpass', i * rand(0.03, 0.07)); tone('sawtooth', 130, 40, 0.16, 0.2 * g); },       // timber
  clank() { tone('square', rand(280, 420), 160, 0.06, 0.1); hiss(3500, 1500, 0.05, 0.2, 'bandpass'); },
  shift() { for (let i = 0; i < 6; i++) { hiss(rand(1500, 3500), 700, 0.09, 0.4, 'bandpass', i * 0.19); tone('sawtooth', 90 + i * 28, 130 + i * 28, 0.16, 0.14, i * 0.19); } },
  hook() { tone('sine', 170, 60, 0.09, 0.6); hiss(3200, 500, 0.08, 0.7); hiss(5200, 2200, 0.24, 0.3, 'bandpass', 0.03); },          // a thud of gas, and the line whipping out
  stick() { tone('square', 900, 500, 0.05, 0.16); hiss(2600, 500, 0.12, 0.35, 'bandpass'); hiss(700, 1900, 0.5, 0.16, 'bandpass', 0.04); },
  boom(g) { if (ac) play(takes('boom', '', 2), 1.5 * g, rand(0.92, 1.06), g < 0.5 ? 500 + 6000 * g : 0); },
  nitrous() { hiss(900, 6500, 0.22, 0.55, 'bandpass'); tone('sine', 70, 38, 0.3, 0.35); },
  // Boost let go: see ventBoost. big: how big the turbo is
  dump(g, how, big = 1) {
    if (!ac) return; big = [0.6, 0.85, 1.1, 1.35].reduce((a, q) => Math.abs(q - big) < Math.abs(a - big) ? q : a); const rec = how === 0 && clipOf('blowoff'); play(takes('dump', how + ' ' + big, 3), [1.1, 1.25, 1][how] * g, rand(0.94, 1.06)); if (rec) play(rec, 0.8 * g, rand(0.92, 1.02));
  },
  bang(g) { if (!ac) return; const at = rand(0.85, 1.12), rec = clipOf('gun_pistol'); play(takes('gun', BIGGUNS.exhaust.snd, 2), 0.8 * g, at); if (rec) play(rec, 0.55 * g, at * 0.72, 5000); },
  rattle(g) { for (let i = 0; i < 9; i++) hiss(6200, 5200, 0.025, 0.22 * g, 'bandpass', i * 0.036); },
  croak(g) { for (let i = 0; i < 5; i++) tone('sawtooth', 150 + i * 6, 105, 0.045, 0.24 * g, i * 0.05); },
  whine(g) { tone('sawtooth', 620, 760, 0.35, 0.06 * g); },
  click(g) { for (let i = 0; i < 4; i++) hiss(2400 - i * 250, 900, 0.03, 0.3 * g, 'bandpass', i * 0.05); },
  // The wonder weapons
  pulse() { tone('sine', 190, 24, 0.9, 1); tone('triangle', 96, 34, 0.5, 0.5); hiss(900, 70, 0.55, 0.9); for (const f of [523, 659, 988]) tone('sine', f, f * 0.985, 1.3, 0.05, 0.05); },
  sunder() { hiss(5200, 900, 0.16, 0.5, 'bandpass'); for (const f of [1870, 2790, 3310]) tone('triangle', f * rand(0.96, 1.04), f * 0.7, 0.22, 0.05); tone('sine', 120, 40, 0.2, 0.4); },
  drone(g) { const f = rand(250, 330); tone('sawtooth', f, f * 1.5, 0.3, 0.05 * g); tone('sawtooth', f * 1.02, f * 1.47, 0.3, 0.05 * g); hiss(2600, 4200, 0.3, 0.14 * g, 'bandpass'); },
  lift(g) { tone('sine', 34, 112, 1.75, 0.9 * g); tone('sawtooth', 42, 128, 1.75, 0.09 * g); hiss(120, 1500, 1.7, 0.4 * g, 'bandpass'); tone('triangle', 300, 70, 0.25, 0.3 * g); },
  slam(g) { tone('sine', 130, 20, 1.2, 1.1 * g); tone('triangle', 75, 26, 0.6, 0.6 * g); hiss(2600, 60, 0.9, 1 * g, 'lowpass'); hiss(5200, 700, 0.12, 0.5 * g, 'bandpass'); for (let i = 0; i < 6; i++) hiss(1800, 500, 0.06, 0.25 * g, 'bandpass', 0.16 + i * 0.07); },
  honk() { for (const f of [392, 494]) tone('sawtooth', f, f * 0.995, 0.35, 0.12); },
  trick() { [660, 880, 1320].forEach((f, i) => tone('triangle', f, f, 0.18, 0.2, i * 0.07)); },
  light() { hiss(5200, 3000, 0.05, 0.4, 'bandpass'); hiss(3000, 900, 0.35, 0.16, 'bandpass', 0.09); },
  cough() { for (const t of [0, 0.17, 0.3]) { hiss(1100, 350, 0.12, 0.45, 'bandpass', t); tone('sawtooth', 150, 85, 0.1, 0.13, t); } },
  gulp() { for (const t of [0.15, 0.4, 0.65]) tone('sine', 170, 330, 0.11, 0.3, t); },
  burp() { tone('sawtooth', 95, 62, 0.5, 0.25); tone('square', 71, 50, 0.45, 0.1, 0.03); },
  numb() { hiss(6500, 1400, 0.5, 0.45, 'bandpass'); tone('sine', 620, 90, 0.7, 0.22); },
  hurt() { tone('sine', 130, 42, 0.2, 0.75); tone('square', 150, 60, 0.12, 0.2); hiss(900, 260, 0.13, 0.5); },
  wave() { [392, 523, 659].forEach((f, i) => tone('triangle', f, f, 0.3, 0.22, i * 0.12)); }
};
