/* Everyone on the map who's too far off to see. The whole map is lived in from the moment you arrive, but anyone beyond the haze is only a
   note of who's there and where they're off to, which costs next to nothing. They turn into the real thing before you're near enough to see
   it happen, and back again once you've left them behind. Co-op runs this on the server, where near means near to anybody playing */
'use strict';

let faraway = [], marksAt = 0, foldAt = 0;                 // each is a herd (see herdAt) with `men`: who's in it, and how hurt they are
let hushed = false, veterans = false;                      // veterans: they've been here before, so they don't bring anybody new with them
let nearestTo = (x, z) => hypot(x - me.x, z - me.z), somebody = () => me;
const edge = () => clamp(1.5 / W.haze, 150, 215);        // how near they have to be to be real: most of the way out to where the haze hides everything
const headcount = () => foes.reduce((n, f) => n + tallied(f), 0) + faraway.reduce((n, m) => n + (m.loose ? 0 : m.men.length), 0);
const clearAt = (x, z) => hypot(x, z) < W.arena - 8 && !blocked(x, terrain(x, z) + 0.6, z) && !(wetAt(x, z) > 0.3) && !padAt(x, z);

/* ---------- Who lives where ---------- */
// Somewhere that suits it, not on top of anyone else. first: before anybody's looking, so it can be anywhere but right beside you
function plot(T, first, out = first ? 45 : edge() + 6) {
  let best = null, most = 0;
  for (let i = 0; i < 26; i++) {
    const p = somebody(), by = Math.random() < (first ? 0.35 : 0.6), a = rand(0, TAU), r = by ? out + rand(0, first ? 110 : 70) : (W.arena - 10) * Math.sqrt(Math.random()), x = (by ? p.x : 0) + Math.cos(a) * r, z = (by ? p.z : 0) + Math.sin(a) * r;
    if (nearestTo(x, z) < out || !clearAt(x, z)) continue;
    let v = (taste(T, x, z) ** 1.5 + 0.04) * rand(0.35, 1); if (T.kind === 'wheels' && W.roads.gap(x, z) < 6) v *= 2.5; if (faraway.some(m => hypot(m.x - x, m.z - z) < 24)) v *= 0.25;
    if (v > most) { most = v; best = { x, z }; }
  }
  return best || out <= 45 ? best : plot(T, first, Math.max(45, out - 50));       // on a small map nowhere may be that far off
}
// Puts a list of enemies about the map, in clumps
function billet(list, first) {
  wave.queue = list;
  while (list.length) {
    const herd = herdAt(plot(TYPES[list[0]], first) || arrival()), men = []; for (let i = Math.min(list.length, 3 + Math.floor(rand(0, 5))); i > 0 && list.length; i--) men.push({ type: nextUp(herd) });
    faraway.push(Object.assign(herd, { kind: men[0].type, men }));
  }
}
// A pack of whatever lives here, minding its own business
function graze(first) {
  const have = id => foes.reduce((n, f) => n + (f.type === id), 0) + faraway.reduce((n, m) => n + (m.men[0].type === id ? m.men.length : 0), 0), list = W.fauna.filter(o => o.from <= Math.max(1, wave.n) && !(o.few && have(o.id) >= o.few)), odds = o => o.share / (o.pack || 1) ** 0.6;
  let at = Math.random() * list.reduce((n, o) => n + odds(o), 0); const T = list.find(o => (at -= odds(o)) <= 0); if (!T) return;
  let home = null; if (T.wet) { const s = lakes()[0]; home = s && inLake(s); if (home && nearestTo(home.x, home.z) < (first ? 25 : 60)) return; } else for (let i = 0; i < 4 && !home; i++) { home = plot(T, first); if (home && !homely(T, home.x, home.z)) home = null; }
  if (home) faraway.push(Object.assign(herdAt(home), { kind: T.id, loose: true, wet: T.wet, men: Array.from({ length: T.pack || 1 }, () => ({ type: T.id })) }));
}
const wildlife = () => foes.reduce((n, f) => n + !!(f.loose && !TYPES[f.type].still && !TYPES[f.type].roam), 0) + faraway.reduce((n, m) => n + (m.loose ? m.men.length : 0), 0);
const wildRoom = () => Math.round(W.herds * clamp((W.arena / 190) ** 2, 1, 3));                       // how much wildlife a map this size has
// The start of a game: everybody who was here before you turned up
function moveIn() {
  faraway = []; const some = W.round(1).list.slice(), n = Math.round(clamp(W.arena ** 2 / 2400, 16, 44) * Math.sqrt(foeDial.many)), list = []; while (list.length < n && some.length) list.push(some.splice(Math.floor(Math.random() * some.length), 1)[0]);
  billet(list, true); if (W.fauna?.length) for (let i = 0; i < 40 && wildlife() < wildRoom(); i++) graze(true);
  stepMarks(0);
}

/* ---------- To and fro ---------- */
function wakeUp(m, quietly = true) {
  const by = [], i = faraway.indexOf(m); faraway.splice(i, 1); hushed = quietly;
  for (let t = 0; t < 40 && !m.wet && !clearAt(m.x, m.z); t++) { const a = t * 2.4, x = m.x + Math.cos(a) * t * 0.6, z = m.z + Math.sin(a) * t * 0.6; if (clearAt(x, z)) { m.x = m.gx = x; m.z = m.gz = z; } }
  for (const q of m.men) {
    let T = TYPES[q.type]; if (!m.loose && T.few && !isSniper(q.type) && foes.reduce((n, f) => n + (f.type === q.type), 0) >= fewOf(T, m.x, m.z)) { const usual = W.species.filter(o => !o.few && !o.heavy && !isSniper(o.id) && o.from <= Math.max(1, wave.n)); if (usual.length) { q.type = pick(usual).id; q.hp = undefined; } }
    let at = m; for (let t = 0; t < 6 && !m.wet && m.men.length > 1; t++) { const x = m.x + rand(-5, 5), z = m.z + rand(-5, 5); if (clearAt(x, z)) { at = { x, z }; break; } }
    const n = foes.length; veterans = q.hp !== undefined; spawn(q.type, at, m); const f = veterans ? foes[foes.length - 1] : foes.slice(n).find(o => !o.boss) || foes[foes.length - 1];
    for (const o of foes.slice(n)) { if (m.loose) o.loose = true; if (o.air) o.air = Math.min(o.air, 4); } if (q.hp < 1) f.hp = f.max * q.hp; if (q.boss !== undefined && by[q.boss]) f.boss = by[q.boss]; by.push(f);
  }
  veterans = hushed = false; if (clock < m.hunt) m.hunt = clock + 30; delete m.men;
}
// A herd nobody's near, and that isn't up to anything, goes back to being a note
function layDown() {
  const herds = new Map(), out = edge() + 32; for (const f of foes) { if (!herds.has(f.herd)) herds.set(f.herd, []); herds.get(f.herd).push(f); }
  for (const [h, l] of herds) {
    if (clock < h.hunt || l.some(f => { const T = TYPES[f.type]; return f.on || f.prey || T.roam || T.still || T.boss || f.turned > 0 || f.burn > 0 || f.dash || f.chute || f.hp <= 0 || !!f.loose !== !!l[0].loose || nearestTo(f.x, f.z) < out; })) continue;
    Object.assign(h, { x: l[0].x, z: l[0].z, kind: h.kind || l[0].type, loose: !!l[0].loose, wet: TYPES[l[0].type].wet, men: l.map(f => ({ type: f.type, hp: f.hp / f.max, boss: l.includes(f.boss) ? l.indexOf(f.boss) : undefined })) });
    // whoever leads goes first, so the rest can be given back to them
    const order = [...h.men.keys()].sort((a, b) => (h.men[a].boss !== undefined) - (h.men[b].boss !== undefined)); h.men = order.map(i => h.men[i]); for (const q of h.men) if (q.boss !== undefined) q.boss = order.indexOf(q.boss);
    foes = foes.filter(f => f.herd !== h); faraway.push(h);
  }
}
const crowdCap = () => Math.min(W.most, (36 + wave.n * 6) * foeDial.many) * more(0.3);
function stepMarks(dt) {
  if (dt && (marksAt += dt) < 0.25) return; const step = marksAt; marksAt = 0;
  for (const m of faraway) {
    if (m.wet) continue; const wheels = TYPES[m.kind]?.kind === 'wheels';
    if (clock < m.hunt && m.after) { m.gx = m.after.x; m.gz = m.after.z; } else if ((m.rest -= step) > 0) continue;
    const x = m.gx - m.x, z = m.gz - m.z, l = hypot(x, z); if (l < 1) { m.rest = rand(2, 12); [m.gx, m.gz] = stroll(m); const o = hypot(m.gx, m.gz) / (W.arena - 12); if (o > 1) { m.gx /= o; m.gz /= o; } continue; }
    const v = Math.min(l, (clock < m.hunt ? 14 : clock < m.called ? 9 : wheels ? 7 : 2) * step); m.x += x / l * v; m.z += z / l * v; m.rest = 0;
  }
  const by = faraway.map(m => [m, nearestTo(m.x, m.z)]).filter(q => q[1] < edge()).sort((a, b) => a[1] - b[1]); let real = foes.reduce((n, f) => n + tallied(f), 0), wild = foes.reduce((n, f) => n + !!f.loose, 0), most = dt ? 2 : 99;       // a couple at a time, so nothing hitches
  for (const [m, d] of by) { if (most <= 0) break; const n = m.men.length; if (m.loose) { if (d > 100 && wild + n > W.herds + 5) continue; wild += n; } else { if (real + n > crowdCap() + (d < 110 ? 14 * people : 0)) continue; real += n; } wakeUp(m, !dt || d > 120); most--; }       // too close to have been there all along: up out of the ground, then
  if (clock > foldAt) { foldAt = clock + 0.7; layDown(); }
}
// It's gone quiet round here: the nearest lot who aren't already on their way wander over. They don't know you're there
function gather() {
  let best = null, least = 1e9; const seen = new Set(), ask = (h, x, z, wet) => { if (wet || seen.has(h) || clock < h.called || clock < h.hunt || clock < h.tired) return; seen.add(h); const d = hypot(x - me.x, z - me.z); if (d > 75 && d < least) { least = d; best = h; } };
  for (const f of foes) if (!f.loose && !f.on && tallied(f) && !f.boss) ask(f.herd, f.herd.x, f.herd.z); for (const m of faraway) if (!m.loose) ask(m, m.x, m.z, m.wet);
  if (best) { const a = rand(0, TAU), r = rand(12, 40); best.called = clock + 45; best.gx = clamp(me.x + Math.cos(a) * r, -W.arena * 0.7, W.arena * 0.7); best.gz = clamp(me.z + Math.sin(a) * r, -W.arena * 0.7, W.arena * 0.7); best.rest = 0; }
}
// The nearest lot out of sight pick up your trail
function summon() {
  let best = null, least = 1e9; for (const m of faraway) if (!m.loose && !m.wet && !(clock < m.hunt) && !(clock < m.tired)) { const d = hypot(m.x - me.x, m.z - me.z); if (d < least) { least = d; best = m; } }
  if (best) { best.hunt = clock + 40; best.after = me; } return !!best;
}
