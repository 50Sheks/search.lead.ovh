/* Volcanoes: a mountain with a lava lake in the top, spilling over on one side and running down in three streams. How the land lies is here,
   along with what's built on it. The ground shader paints the ash and the lava, working out where the streams go in the same way as below */
'use strict';

const LAVA = 5.4;                                        // metres from the rim down to the lake
// Which way each stream heads, and half its width. t: how far down it is, 0 to 1. The first is the one the lake spills into
const streamWay = (p, i, t) => p.p + i * 2.1 + Math.sin(t * 7) * 0.18, streamWide = (p, i, t) => p.crater / 14 * (i ? 1.6 : 2.7) * (1 - 0.65 * t) * (1 - ease01((t - 0.85) / 0.15));
const downhill = (p, d) => (d - p.crater) / p.run, halfTurn = a => Math.atan2(Math.sin(a), Math.cos(a));
// How far a spot is from the edge of the nearest stream, less than nothing being in it
// Called once the roads are down, so the streams stop short of them
function letRun(w) {
  const p = (w.peaks || NONE).find(p => p.crater); if (!p) return; p.run = p.r * 0.42;
  for (let d = p.crater; d < p.crater + p.run + 6; d++) for (let i = 0; i < 48; i++) { const a = i / 48 * TAU; if (w.roads.gap(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d) < ROAD + 3) { p.run = Math.max(3, d - p.crater - 3); return; } }
}
function streamGap(p, x, z) {
  const X = x - p.x, Z = z - p.z, d = hypot(X, Z), t = downhill(p, d); if (t < -0.05 || t > 1) return 1e9;
  const a = Math.atan2(Z, X); let least = 1e9; for (let i = 0; i < 3; i++) least = Math.min(least, Math.abs(halfTurn(a - streamWay(p, i, t))) * d - streamWide(p, i, Math.max(0, t))); return least;
}
// The hollow in the top, with a notch in the rim where it spills. y: how high the mountain would be without it. d: how far out, as a share of the crater
function craterAt(p, y, a, d) {
  if (d > 2) return y; const rim = p.h * slopes((p.crater / p.r) ** 2), cut = (LAVA - 0.4) * Math.exp(-((halfTurn(a - p.p) / 0.3) ** 2) - ((d - 1) / 0.32) ** 2);
  return d < 1 ? Math.max(rim - LAVA, Math.min(y - cut, rim - cut - 6.5 * ease01((1 - d) * 2.2))) : y - cut;
}
const volcano = () => (W.peaks || NONE).find(p => p.crater);
const ashen = (x, z) => { const p = volcano(); return !!p && hypot(x - p.x, z - p.z) < p.r * 0.62; };       // too hot for anything to grow
function lavaAt(x, z) {
  const p = volcano(); if (!p) return false; const d = hypot(x - p.x, z - p.z); if (d > p.r * 0.7) return false;
  return d < p.crater * 0.95 && terrain(x, z) < (p.lake ??= terrain(p.x, p.z)) + 0.45 || streamGap(p, x, z) < -0.25;
}
// The best chest is on the rim, on the far side from the spill, and there's another part of the way up
const volcanoLoot = p => [[p.p + Math.PI * 0.9, p.crater * 1.12, true], [p.p + 1.05, p.r * 0.42, false]].map(([a, d, golden]) => ({ x: p.x + Math.cos(a) * d, z: p.z + Math.sin(a) * d, ...(golden ? { golden } : {}) }));

function buildVolcano(p, add, here, q) {
  const DARK = [0.13, 0.11, 0.115], clear = (x, z, r) => here(x, z) && hypot(x, z) < W.arena + 20 && W.roads.gap(x, z) > ROAD + r + 1 && !W.loot.some(o => hypot(o.x - x, o.z - z) < r + 2.2);
  const lump = (x, z, r, solidly) => { const y = terrain(x, z); for (let j = 0; j < 2; j++) add('rock', trs(x + q(-0.3, 0.3) * r, y + r * (0.12 + j * 0.2), z + q(-0.3, 0.3) * r, q(0, 6), q(-0.2, 0.2), 0, r * (1 - j * 0.25), r * q(0.6, 0.95), r * (0.95 - j * 0.2)), ...DARK.map(v => v * q(0.8, 1.35)), MAT.concrete); if (solidly) solid({ x, z, r: r * 0.82, h: y + r * 0.9 }); };
  // Jagged rocks round the rim, with a gap where it spills and room to get through elsewhere
  for (let i = 0; i < 26; i++) { const a = (i + q(-0.3, 0.3)) / 26 * TAU, d = p.crater * q(1.02, 1.14), x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d, r = p.crater / 15 * q(0.6, 1.5); if (streamGap(p, x, z) < r + 0.6 || i % 5 === 2 || !clear(x, z, r)) continue; lump(x, z, r, r > 0.8); }
  // Banks of cooled lava down either side of each stream
  for (let i = 0; i < 3; i++) for (let k = 0; k < 26; k++) for (const e of [-1, 1]) {
    const t = (k + q(0, 0.8)) / 26, d = p.crater + t * p.run, r = q(0.35, 0.9) * (1 - t * 0.3), a = streamWay(p, i, t) + e * (streamWide(p, i, t) + r * 0.8) / d, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; if (q.chance(0.3) || !clear(x, z, r)) continue; lump(x, z, r, false);
  }
  // Boulders it's thrown out, and a few columns of black glass
  for (let i = 0, n = Math.round(p.r * 0.5); i < n; i++) { const a = q(0, TAU), d = p.r * q(0.24, 0.68), x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d, r = i % 5 ? q(0.6, 1.6) : q(2, 3.6); if (streamGap(p, x, z) < r + 1 || !clear(x, z, r) || W.sites.some(s => siteGap(s, x, z) < r + 2) || W.pads.some(o => hypot(o.x - x, o.z - z) < 14 + r)) continue; lump(x, z, r, true); }
  for (let i = 0; i < 7; i++) { const a = q(0, TAU), d = p.r * q(0.3, 0.55), x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; if (streamGap(p, x, z) < 3 || !clear(x, z, 2)) continue; const y = terrain(x, z); for (let j = 0; j < 5; j++) { const h = q(1.4, 3.8), w = q(0.3, 0.55), b = j * 2.4; add('spike', trs(x + Math.cos(b) * 0.7, y + h / 2 - 0.3, z + Math.sin(b) * 0.7, b, 0.16, 0, w, h, w), 0.05, 0.045, 0.06, MAT.gloss); } solid({ x, z, r: 1.1, h: y + 2.4 }); }
}
