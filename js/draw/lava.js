/* What comes out of a volcano: steam, sparks and light. Where the lava goes is in js/world/volcano.js, and the ground shader paints it */
'use strict';

let fury = 0;                                            // how worked up it is: 1 as it goes off, and dying down after
// It's going off. Everyone feels it, more so nearby
function quake() {
  const p = volcano(); if (!p) return; fury = 1; const near = clamp(1.25 - hypot(p.x - me.x, p.z - me.z) / 170, 0.12, 1);
  shake = Math.max(shake, near * 0.9); tone('sine', 46, 26, 2.4, 0.7 * near); hiss(170, 60, 2.6, 0.7 * near); sound.farBoom(hypot(p.x - me.x, p.z - me.z) * 0.5);
}
function drawVolcano(L, G, inView) {
  const p = volcano(); if (!p) return; const far = hypot(p.x - me.x, p.z - me.z), y = p.lake ??= terrain(p.x, p.z), R0 = p.crater;
  if (far < p.r * 1.2) { const a = Math.atan2(me.z - p.z, me.x - p.x), d = Math.min(far, R0 * 0.6); glim(p.x + Math.cos(a) * d, y + 2.2, p.z + Math.sin(a) * d, 9 + 6 * fury + Math.sin(clock * 3), [1, 0.4, 0.1]); }
  if (!inView(p.x, y + 25, p.z, 45)) return;
  const top = W.lid(p.x, p.z) - y - 6, rise = Math.min(top, 46 + 14 * fury), n = far < 160 ? 30 : 18;
  for (let i = 0; i < n; i++) {                          // steam: lit from below to begin with, then drifting off and thinning out
    const k = (clock * (0.045 + 0.05 * fury) + i / n) % 1, a = i * 2.4 + clock * 0.1, l = R0 * (0.15 + 0.4 * ((i * 0.37) % 1)) * (1 + k), w = R0 * (0.22 + 0.5 * k), hot = Math.max(0, 1 - k * 3.2), s = Math.sin(Math.PI * Math.min(1, k * 1.15)) * (0.13 + 0.1 * fury);
    G.sphereFar.add(trs(p.x + Math.cos(a) * l + k * k * R0 * 1.6, y + 1.5 + k * rise, p.z + Math.sin(a) * l + k * k * R0 * 0.7, a, 0, 0, w, w * 0.85, w), lerp(0.55, 1, hot), lerp(0.53, 0.4, hot), lerp(0.55, 0.12, hot), s * (0.55 + hot));
  }
  if (far > 220) return; const m = Math.round(12 + 70 * fury);
  for (let i = 0; i < m; i++) {                          // spitting, always a little, and a great deal when it goes off
    const T = 1.5 + (i % 5) * 0.22 + fury, k = (clock / T + i * 0.618) % 1, a = i * 2.4 + Math.floor(clock / T + i * 0.618) * 1.7, v = (1.6 + (i % 4)) * (1 + fury), d = R0 * 0.35 * ((i * 0.29) % 1), h = (4 + (i % 6) * 0.9 + (12 + (i % 7) * 3) * fury) * 4 * k * (1 - k);
    L.sphereFar.add(trs(p.x + Math.cos(a) * (d + v * k * T), y + h, p.z + Math.sin(a) * (d + v * k * T), 0, 0, 0, (0.11 + 0.07 * (i % 3)) * (1 + fury * 2.4)), 1, 0.5 - 0.25 * k, 0.08, 0.95);
  }
}
