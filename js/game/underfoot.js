/* What you're standing on, so that your feet can sound like it */
'use strict';

// Scenery carries the number of its pattern (see skins() in renderer.js); these are the ones that don't ring like stone
const RINGS = { 4: 'metal', 12: 'metal', 5: 'wood', 11: 'wood', 14: 'wood', 7: 'carpet', 13: 'grass', 17: 'carpet' }, SOIL = { arctic: 'crisp', desert: 'dirt', forest: 'grass', tropics: 'sand', city: 'hard' };
const trodden = new Map(); let troddenOn = null;         // worked out once for each square metre
function underfoot(x = me.x, y = me.y, z = me.z) {
  const land = terrain(x, z), deep = wetAt(x, z); if (deep > 0.05 && y < land + deep) return 'water';
  if (troddenOn !== W) { troddenOn = W; trodden.clear(); }
  const key = `${Math.round(x)},${Math.round(y * 2)},${Math.round(z)}`; let on = trodden.get(key); if (!on) trodden.set(key, on = lookDown(x, y, z, land)); return on;
}
function lookDown(x, y, z, land) {
  if (rampAt(x, z) && y < land + 0.3) return 'wood';
  let top = Math.min(land, y) - 0.05, on = null;         // the highest thing under your boots that isn't above them
  for (let i = 0; i < scenery.length; i++) {
    const [mesh, m, , , , e] = scenery[i], dx = x - m[12], dz = z - m[14]; if (dx > 30 || dx < -30 || dz > 30 || dz < -30 || mesh !== 'box' && mesh !== 'soft' && mesh !== 'cyl' && mesh !== 'cylFar') continue;
    const a = m[0] * m[0] + m[1] * m[1] + m[2] * m[2], c = m[8] * m[8] + m[9] * m[9] + m[10] * m[10], half = mesh === 'box' || mesh === 'soft' ? 0.52 : 1; if (Math.abs(dx * m[0] + dz * m[2]) > a * half || Math.abs(dx * m[8] + dz * m[10]) > c * half) continue;
    const h = m[13] + Math.abs(m[5]) / 2; if (h < top || h > y + 0.12 || y - h > 0.35) continue; top = h; on = e < 0 ? RINGS[Math.round(-e)] || 'hard' : 'hard';
  }
  if (on) return on; if (y > land + 0.3) return 'hard'; if (iceAt(x, z)) return 'ice';
  const town = inTown(x, z); if (town || W.roads.lines && onRoad(x, z)) return town && !onRoad(x, z) ? 'grass' : 'hard'; return SOIL[W.mix ? W.mix.lands[landAt(x, z)].biome : W.biome] || 'dirt';
}
