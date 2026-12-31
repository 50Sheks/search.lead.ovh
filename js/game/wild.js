/* Wildlife: who else is about, whatever swims or flies, and what happens to a round that nobody asked for */
'use strict';

/* ---------- Who else is about ---------- */
let wildAt = 0, happening = null;
const lakes = () => W.sites.filter(s => s.R && !s.frozen && s.kind === 'greatlake');
// A spot in the water, away from the island. from: 0 the middle, 1 the shore
function inLake(s, lo = 0.35, hi = 0.8) {
  for (let i = 0; i < 40; i++) { const a = rand(0, TAU), r = s.R * rand(lo, hi), x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r; if (wetAt(x, z) > 0.6 && !blocked(x, levelOf(s), z)) return { x, z }; }
  return null;
}
const homely = (T, x, z) => { if (!T.where) return true; const site = lakeAt(x, z); if (T.where.includes('greatlake') && !W.mix) return true; if (!W.mix) return T.where.includes(W.biome) || !!site && T.where.includes(site.kind); return T.where.includes(W.mix.lands[landAt(x, z)]?.biome); };
// Keeps a few packs of whatever lives here wandering about. They're nothing to do with the round
function stepWild() {
  if (clock < wildAt || !W.fauna?.length) return; wildAt = clock + 2.5;
  let n = 0; for (const f of [...foes]) if (f.loose && !TYPES[f.type].still && !TYPES[f.type].roam) { if (hypot(f.x - me.x, f.z - me.z) > 175 && !f.on && people < 2) foes.splice(foes.indexOf(f), 1); else n++; }
  if (n >= W.herds || foes.length > W.most + W.herds) return;
  for (let tries = 0; tries < 6; tries++) {
    const list = W.fauna.filter(o => o.from <= Math.max(1, wave.n) && !(o.few && foes.reduce((n, f) => n + (f.type === o.id), 0) >= o.few)), all = list.reduce((n, o) => n + o.share / (o.pack || 1) ** 0.6, 0); let at = Math.random() * all; const T = list.find(o => (at -= o.share / (o.pack || 1) ** 0.6) <= 0); if (!T) return;
    let home; if (T.wet) { const s = lakes()[0]; home = s && inLake(s); } else { const a = rand(0, TAU), d = wave.n < 2 && n < 6 ? rand(48, 95) : rand(65, 125), x = me.x + Math.cos(a) * d, z = me.z + Math.sin(a) * d; if (hypot(x, z) < W.arena - 8 && !blocked(x, terrain(x, z) + 0.6, z) && !(wetAt(x, z) > 0.3) && !padAt(x, z)) home = { x, z }; }
    if (!home || !homely(T, home.x, home.z) || Math.random() > taste(T, home.x, home.z)) continue; turnUp(T.id, home, Math.min(T.pack || 1, W.herds + 2 - n)); return;
  }
}
// A pack of something, together
function turnUp(id, home, n = 1) { const herd = herdAt(home), pack = []; for (let i = 0; i < n; i++) { spawn(id, home, herd); const f = foes[foes.length - 1]; f.loose = true; pack.push(f); } return pack; }

/* ---------- Things that happen to a round ---------- */
function happen(what) {
  happening = null; const a = rand(0, TAU);
  if (what === 'stampede') {
    const T = pick(W.fauna.filter(o => (o.pack || 1) > 2 && !o.flies && !o.wet && o.kind !== 'mob')) || W.fauna.find(o => !o.flies && !o.wet); if (!T) return;
    const from = { x: me.x + Math.cos(a) * 75, z: me.z + Math.sin(a) * 75 }, l = hypot(from.x, from.z); if (l > W.arena - 10) { from.x *= (W.arena - 10) / l; from.z *= (W.arena - 10) / l; }
    const dx = me.x - from.x, dz = me.z - from.z, m = hypot(dx, dz) || 1; for (const f of turnUp(T.id, from, 10)) { f.x += rand(-7, 7); f.z += rand(-7, 7); f.dash = { x: dx / m, z: dz / m, until: clock + 13 }; } pop(`Stampede! ${T.name === 'Wolf' ? 'Wolves' : T.name + 's'}`, 'gold'); sound.stomp(); shake = Math.max(shake, 0.5);
  } else if (what === 'convoy') {
    const home = haunt(TYPES.guntruck), herd = herdAt(home); herd.hunt = clock + 30; for (const id of ['guntruck', 'bike', 'bike', 'rifle', 'rifle', 'rifle', 'officer']) if (TYPES[id] && foes.length < W.most + 14) spawn(id, home, herd); pop('Army convoy on the move', 'gold'); sound.honk();
  } else if (what === 'supplies') {
    for (let i = 0; i < 30; i++) { const b = rand(0, TAU), d = rand(28, 50), x = me.x + Math.cos(b) * d, z = me.z + Math.sin(b) * d; if (hypot(x, z) > W.arena - 14 || blocked(x, terrain(x, z) + 0.6, z) || wetAt(x, z) > 0.2) continue; dropChest(x, z, true); dropChest(x + 1.8, z, false); paradrop(3, x, z); const T = W.fauna.find(o => o.side === 'wild' && !o.shy && !o.calm && !o.flies && !o.wet); if (T) for (const f of turnUp(T.id, { x: x + 14, z: z + 9 }, Math.min(4, T.pack || 2))) { f.herd.gx = x; f.herd.gz = z; } pop('Supply drop. You\u2019re not the only one who wants it', 'gold'); break; }
  }
}

/* ---------- The volcano ---------- */
let blowAt = 0, spits = 0, spitAt = 0, landing = [];
// Every minute or so it goes off, and throws lava about its slopes and at anybody on them. Where each lump will land is marked, as with any bomb
function stepVolcano(dt) {
  const p = volcano(); if (!p || W.lab) return; const from = hypot(me.x - p.x, me.z - p.z);
  if (clock > blowAt) { if (blowAt) { quake(); spits = 14; spitAt = clock + 1.6; } blowAt = clock + (blowAt ? rand(55, 90) : rand(25, 45)); }
  if (spits > 0 && clock > spitAt) {
    spitAt = clock + rand(0.12, 0.45); spits--; const aimed = spits % 4 === 0 && from < p.r * 1.25 && from > p.crater, a = rand(0, TAU), d = p.r * rand(0.25, 1.05), x = aimed ? me.x + rand(-4, 4) : p.x + Math.cos(a) * d, z = aimed ? me.z + rand(-4, 4) : p.z + Math.sin(a) * d;
    const time = rand(2.6, 3.6), y0 = terrain(p.x, p.z) + LAVA + 3, y = terrain(x, z); if (hypot(x, z) > W.arena - 3) return;
    balls.push({ x: p.x, y: y0, z: p.z, vx: (x - p.x) / time, vz: (z - p.z) / time, vy: (y - y0) / time + 4.5 * time, r: rand(0.3, 0.5), dmg: 32, t: 0, color: [1, 0.36, 0.05], bomb: { x, z, time } }); landing.push({ x, z, at: clock + time });
  }
  if (landing.length) { for (const q of landing) if (clock >= q.at) for (const g of [...foes]) { const l = hypot(g.x - q.x, g.z - q.z); if (l < 3.6 + TYPES[g.type].girth * g.scale && !(g.air > 4) && !(g.turned > 0)) maul(g, 45, q.x, q.z, null); } landing = landing.filter(q => clock < q.at); }
}

/* ---------- What makes some animals different ---------- */
// Where a runner's off to: away from whoever's nearest. Null if it's happy where it is
function flee(f, T, d, dx, dz) {
  if (f.dash) { if (clock > f.dash.until) f.dash = null; else return [f.dash.x, f.dash.z, 1.25]; }
  if (!T.shy) return null; if (d < 17 || f.hurt > 0 || clock < f.scared) { if (d < 17 || f.hurt > 0) f.scared = clock + 3; if (d < 2.2 && f.hp < f.max) return null; const w = Math.atan2(-dx, -dz) + Math.sin(clock * 0.8 + f.phase0) * 0.5; return [Math.sin(w), Math.cos(w), 1.15]; }
  return null;
}
function stepSwimmer(f, T, dt, d, dx, dz) {
  const s = f.lake ||= lakeAt(f.x, f.z) || lakes()[0]; if (!s) { foes.splice(foes.indexOf(f), 1); return; } const y = levelOf(s), swimming = wetAt(me.x, me.z) > 0.3 && me.y < y + 1.2, near = hypot(me.x - s.x, me.z - s.z) < s.R + 2;
  if (f.leap > 0) {                                      // out of the water, teeth first
    f.leap -= dt; f.rise -= 15 * dt; f.air += f.rise * dt; f.x += f.dx * 11 * dt; f.z += f.dz * 11 * dt; f.tilt = clamp(-f.rise * 0.07, -0.6, 0.7); if (!f.struck && d < 1.1 + T.nose * f.scale * 0.8 && Math.abs(me.y + 0.8 - f.y) < 1.8) { f.struck = true; hurtMe(T.dmg, f.x, f.z); sound.growl(0.6); }
    if (f.air < -0.25 && f.rise < 0) { f.air = -0.25; f.leap = 0; f.cool = T.rest * rand(0.8, 1.4); puff(f.x, y, f.z, 26, 6, [0.8, 0.9, 1], 0.1, 0.14); sound.flump(0.8); }
  } else {
    const hunting = near && (swimming || d < 7) && !(me.on.camo > 0); f.on = hunting; f.air = lerp(f.air, -0.25, Math.min(1, dt * 3)); f.tilt = lerp(f.tilt || 0, 0, Math.min(1, dt * 4)); if (!hunting && (!(clock < f.goalAt) || hypot(f.gx - f.x, f.gz - f.z) < 3)) { const p = inLake(s) || f; f.gx = p.x; f.gz = p.z; f.goalAt = clock + 14; }
    const tx = hunting ? dx : f.gx - f.x, tz = hunting ? dz : f.gz - f.z, a = Math.atan2(tx, tz) - f.yaw, v = f.speed * (hunting ? 1 : 0.35); f.yaw += clamp(Math.atan2(Math.sin(a), Math.cos(a)), -2.4 * dt, 2.4 * dt); const nx = f.x + Math.sin(f.yaw) * v * dt, nz = f.z + Math.cos(f.yaw) * v * dt; if (wetAt(nx, nz) > 0.45) { f.x = nx; f.z = nz; } else if (!hunting) f.goalAt = 0;
    if (hunting && d < 7.5 && f.cool <= 0 && Math.cos(a) > 0.7) { f.leap = 2; f.struck = false; f.rise = 5.5; f.air = 0; f.dx = dx / d; f.dz = dz / d; puff(f.x, y, f.z, 20, 6, [0.8, 0.9, 1], 0.1, 0.12); sound.flump(1); }
    if (Math.random() < dt * 3) puff(f.x, y, f.z, 1, 1, [0.85, 0.93, 1], 0.1, 0.1);
  }
  const l = hypot(f.x - s.x, f.z - s.z); if (!(f.leap > 0) && l > s.R) { f.x = s.x + (f.x - s.x) * s.R * 0.9 / l; f.z = s.z + (f.z - s.z) * s.R * 0.9 / l; } f.y = Math.max(y + f.air, terrain(f.x, f.z) + 0.2); f.phase += dt * 4;
}
// A bomb let go from overhead. The ring shows where it's going
function bombAway(f, dmg, lead = 0.4, from = f.y - 0.4) { const x = f.x + (f.vx || 0) * lead, z = f.z + (f.vz || 0) * lead, g = floorAt(x, z, f.y), time = clamp(Math.sqrt(Math.max(1, from - g) / 6.5), 0.65, 2.4); balls.push({ x: f.x, y: from, z: f.z, vx: (x - f.x) / time, vz: (z - f.z) / time, vy: (g - from) / time + 4.5 * time, r: 0.16 * Math.max(1, f.scale * 0.5), dmg, t: 0, color: [0.17, 0.2, 0.12], bomb: { x, z, time } }); landLater(time, x, z, 3.6, dmg); }
// Extra to flying about: what it does when it's got you in sight. True if it's best left out of a dive
function overhead(f, T, dt, d) {
  if (T.spots) {                                         // a scout tells everybody
    if (d < 34 && !me.on.camo && !(clock < f.tellAt)) { f.tellAt = clock + 2; if (sees(f, 0)) { sound.whine(clamp(8 / farOff(f), 0, 0.5)); if (!f.told) { f.told = true; pop('A drone has spotted you'); } let told = 0; for (const g of foes) if (campOf(g) === 'army' && !TYPES[g.type].roam && !TYPES[g.type].still && !g.on && told < 3 && hypot(g.x - me.x, g.z - me.z) < 55) { told++; g.grudge = clock + 3; g.kx = me.x; g.kz = me.z; lockOn(g); } } } return true;
  }
  if (T.gun) { const o = [f.x + Math.sin(f.yaw) * f.scale * 0.6, f.y - 0.14 * f.scale, f.z + Math.cos(f.yaw) * f.scale * 0.6]; gunfire(f, T, dt, o, sees(f, 0) && clock > f.noticed && d < 38); }
  if (T.drops) { if (f.cool <= 0 && d < 5.5 && f.y - me.y > 3) { bombAway(f, T.dmg); f.cool = T.rest * rand(0.7, 1.2); f.load = f.loadFor = 1.6; f.jobs = 9; cry(T, 0.4); } return !T.gun; }
  if (T.skin === 'vulture') return !(me.hp < 45);        // waits until you look nearly done
  return false;
}
