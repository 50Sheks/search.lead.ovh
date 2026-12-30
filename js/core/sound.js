/* Every sound, made from scratch */
'use strict';

/* ================= Sound, all synthesised ================= */
let ac = null, out = null, noise = null, hum = null, engine = null, skid = null, muted = false;
function initAudio() {
  if (ac) { ac.resume(); return; }
  try {
    ac = new AudioContext(); out = ac.createGain(); out.gain.value = muted ? 0 : config.volume; out.connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const o = ac.createOscillator(), o2 = ac.createOscillator(), f = ac.createBiquadFilter(); hum = ac.createGain();
    o.type = o2.type = 'sawtooth'; o.frequency.value = 92; o2.frequency.value = 94.5; f.type = 'lowpass'; f.frequency.value = 420; hum.gain.value = 0;
    o.connect(f); o2.connect(f); f.connect(hum); hum.connect(out); o.start(); o2.start();
    const e1 = ac.createOscillator(), e2 = ac.createOscillator(), ef = ac.createBiquadFilter(), g = ac.createGain();     // small-block V8, roughly
    e1.type = 'sawtooth'; e2.type = 'square'; ef.type = 'lowpass'; g.gain.value = 0;
    e1.connect(ef); e2.connect(ef); ef.connect(g); g.connect(out); e1.start(); e2.start();
    const w = ac.createOscillator(), wg = ac.createGain(); wg.gain.value = 0; w.connect(wg); wg.connect(out); w.start();      // turbo whistle or blower whine
    const n = ac.createBufferSource(), nf = ac.createBiquadFilter(); skid = ac.createGain();
    n.buffer = noise; n.loop = true; nf.type = 'bandpass'; nf.frequency.value = 1300; skid.gain.value = 0; skid.tone = nf.frequency;
    n.connect(nf); nf.connect(skid); skid.connect(out); n.start();
    const jf = ac.createBiquadFilter(), jet = ac.createGain(); jf.type = 'bandpass'; jf.frequency.value = 3400; jf.Q.value = 0.6; jet.gain.value = 0; n.connect(jf); jf.connect(jet); jet.connect(out);        // the hiss of the bottle
    engine = { e1, e2, ef, g, w, wg, jet };
  } catch { ac = null; }
}
function hiss(freq, to, time, gain, type = 'lowpass', delay = 0) {
  if (!ac) return;
  const t = ac.currentTime + delay, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noise; f.type = type; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(to, t + time);
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + time);
  s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * 0.4, time);
}
function tone(type, from, to, time, gain, delay = 0) {
  if (!ac) return;
  const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + time);
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + time);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + time);
}
const sound = {
  shot() { hiss(7000, 160, 0.55, 1); tone('sine', 170, 38, 0.3, 0.9); hiss(1200, 200, 1.1, 0.18, 'lowpass', 0.12); },
  gun([a, b, l, g]) { hiss(a, 160, l, g); tone('sine', b, 38, l * 0.55 + 0.04, 0.85 * g); },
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
  hop() { hiss(500, 2400, 0.2, 0.4, 'bandpass'); tone('sine', 150, 330, 0.13, 0.16); },
  climb() { hiss(700, 300, 0.09, 0.6); hiss(1500, 600, 0.24, 0.22, 'bandpass', 0.08); },
  slide() { hiss(2600, 500, 0.6, 0.45, 'bandpass'); hiss(700, 200, 0.35, 0.4); },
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
  crack(g) { hiss(9000, 500, 0.25, 0.8 * g); tone('sine', 240, 60, 0.15, 0.4 * g); },
  door() { hiss(420, 120, 0.12, 0.8); hiss(2400, 1500, 0.04, 0.25, 'bandpass'); },
  pop() { hiss(2200, 500, 0.1, 0.6, 'bandpass'); tone('sine', 120, 260, 0.14, 0.4); },
  crash(g) { hiss(2600, 200, 0.28, 0.7 * g); tone('square', 110, 45, 0.18, 0.3 * g); },
  horn() { for (const f of [58, 87, 116]) tone('sawtooth', f, f * 0.94, 1.5, 0.2); hiss(300, 90, 1.4, 0.3); },
  stomp() { tone('sine', 75, 24, 0.6, 1); hiss(500, 70, 0.5, 0.9); },
  snap(g) { for (let i = 0; i < 3; i++) hiss(3200 - i * 700, 500, 0.07, 0.6 * g, 'bandpass', i * rand(0.03, 0.07)); tone('sawtooth', 130, 40, 0.16, 0.2 * g); },       // timber
  clank() { tone('square', rand(280, 420), 160, 0.06, 0.1); hiss(3500, 1500, 0.05, 0.2, 'bandpass'); },
  shift() { for (let i = 0; i < 6; i++) { hiss(rand(1500, 3500), 700, 0.09, 0.4, 'bandpass', i * 0.19); tone('sawtooth', 90 + i * 28, 130 + i * 28, 0.16, 0.14, i * 0.19); } },
  hook() { hiss(5200, 1200, 0.16, 0.45, 'bandpass'); tone('triangle', 420, 900, 0.14, 0.18); },
  stick() { tone('square', 900, 500, 0.05, 0.16); hiss(2600, 500, 0.12, 0.35, 'bandpass'); hiss(700, 1900, 0.5, 0.16, 'bandpass', 0.04); },
  boom(g) { hiss(900, 40, 1.6, 1.3 * g); hiss(4000, 200, 0.35, 0.8 * g); tone('sine', 85, 18, 1.3, 1.2 * g); for (let i = 0; i < 5; i++) hiss(2600 - i * 300, 900, 0.09, 0.3 * g, 'bandpass', 0.35 + i * 0.11); },
  nitrous() { hiss(900, 6500, 0.22, 0.55, 'bandpass'); tone('sine', 70, 38, 0.3, 0.35); },
  dump(g, n) { hiss(5200, 1500, 0.28, 0.4 * g, 'bandpass'); for (let i = 0; i < n; i++) hiss(3000 - i * 260, 1200, 0.045, 0.32 * g * (1 - i / n * 0.6), 'bandpass', 0.05 + i * 0.055); },        // blow-off valve, with n flutters after it
  bang(g) { hiss(2600, 180, 0.09, 0.8 * g); tone('square', 150, 45, 0.08, 0.22 * g); hiss(700, 200, 0.16, 0.35 * g, 'lowpass', 0.02); },
  rattle(g) { for (let i = 0; i < 9; i++) hiss(6200, 5200, 0.025, 0.22 * g, 'bandpass', i * 0.036); },
  croak(g) { for (let i = 0; i < 5; i++) tone('sawtooth', 150 + i * 6, 105, 0.045, 0.24 * g, i * 0.05); },
  whine(g) { tone('sawtooth', 620, 760, 0.35, 0.06 * g); },
  click(g) { for (let i = 0; i < 4; i++) hiss(2400 - i * 250, 900, 0.03, 0.3 * g, 'bandpass', i * 0.05); },
  honk() { for (const f of [392, 494]) tone('sawtooth', f, f * 0.995, 0.35, 0.12); },
  trick() { [660, 880, 1320].forEach((f, i) => tone('triangle', f, f, 0.18, 0.2, i * 0.07)); },
  light() { hiss(5200, 3000, 0.05, 0.4, 'bandpass'); hiss(3000, 900, 0.35, 0.16, 'bandpass', 0.09); },
  cough() { for (const t of [0, 0.17, 0.3]) { hiss(1100, 350, 0.12, 0.45, 'bandpass', t); tone('sawtooth', 150, 85, 0.1, 0.13, t); } },
  gulp() { for (const t of [0.15, 0.4, 0.65]) tone('sine', 170, 330, 0.11, 0.3, t); },
  burp() { tone('sawtooth', 95, 62, 0.5, 0.25); tone('square', 71, 50, 0.45, 0.1, 0.03); },
  hurt() { tone('square', 150, 70, 0.16, 0.25); },
  wave() { [392, 523, 659].forEach((f, i) => tone('triangle', f, f, 0.3, 0.22, i * 0.12)); }
};
