/* Chests, power-ups, guns on walls and upgrade machines, and what they look like */
'use strict';

// Stand the chests up, shuffling any that would be inside something to the nearest clear spot (on the same floor)
function placeChests() {
  if (W.mp) return [];                                   // the server says where
  return W.loot.map(o => {
    if (o.porch !== undefined) {                         // beside somebody's front door
      const h = W.homes[Math.floor(o.porch * W.homes.length)]; if (!h) return null;
      const [x, z] = quarter(h.n, (h.n % 2 ? h.hz : h.hx) * 0.62, (h.n % 2 ? h.hx : h.hz) + 1.5); o = { x: h.x + x, z: h.z + z };
    }
    const y = (x, z) => o.pad ? o.pad.y + o.level * STOREY : terrain(x, z);
    for (let i = 0; i < 60; i++) {
      const l = 0.62 * Math.sqrt(i), x = o.x + Math.cos(i * 2.4) * l, z = o.z + Math.sin(i * 2.4) * l;
      if (o.pad && (Math.abs(x - o.pad.x) > o.pad.ex - 1.2 || Math.abs(z - o.pad.z) > o.pad.ez - 1.2 || floorAt(x, z, y() + 0.1) < y() - 0.3)) continue;
      if ([[0, 0], [0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8]].every(([a, b]) => !blocked(x + a, y(x, z) + 0.5, z + b))) return newChest(x, z, o.golden, y(x, z));
    }
  }).filter(Boolean);
}

/* ---------- Chests ---------- */
const ROLL = 1.5;                                        // seconds of suspense
const newChest = (x, z, golden, y) => ({ x, y, z, golden: !!golden, yaw: Math.abs(x * 7.3 + z * 3.1) % TAU, state: 'shut', t: 0, open: 0 });
function dropChest(x, z, golden) {
  if (W.lab) return;
  chests.push({ ...newChest(x, z, golden, terrain(x, z)), drop: true });
  if (chests.reduce((n, o) => n + !!o.drop, 0) > 20) chests.splice(Math.max(chests.findIndex(o => o.drop && o.state === 'spent'), chests.findIndex(o => o.drop && o.state !== 'rolling')), 1);
}
// A power-up now and then, otherwise a weapon: a tier by its odds, then something from it. Never a gun you already have full.
function rollChest(golden) {
  if (Math.random() * 100 < POWER_ODDS) {
    const ids = Object.keys(POWERS).filter(id => id !== 'upgrade' || toUpgrade()); let n = Math.random() * ids.reduce((t, id) => t + POWERS[id].odds, 0);
    return ids.find(id => (n -= POWERS[id].odds) < 0) || 'ammo';
  }
  let n = Math.random() * 100; const tier = TIERS.find(t => (n -= golden ? t.golden : t.odds) < 0) || TIERS[1];
  const has = id => { const A = me.arms[ITEM(id).cls]; return A && A.id === id && (!ARMS[id]?.spare || A.spare >= ARMS[id].spare); };
  const arms = tier.arms.filter(id => !has(id));
  return pick(arms.length ? arms : tier.arms);
}
function openChest(c) {
  const prize = rollChest(c.golden), reel = Array.from({ length: 17 }, () => Math.random() < 0.25 ? pick(Object.keys(POWERS)) : pick(pick(TIERS).arms)); reel.push(prize);
  if (!pay(c.golden ? COST.golden : COST.chest)) return;
  Object.assign(c, { state: 'rolling', t: 0, tick: -1, prize, reel }); nearChest = null;
  sound.chest();
}
function stepChests(dt) {
  nearChest = null; let close = 2.4;
  for (const c of chests) {
    if (c.state !== 'shut') c.open += (1 - c.open) * (1 - Math.exp(-9 * dt)); else if (c.open) c.open *= Math.exp(-9 * dt);
    if (W.lab && c.state === 'spent') {                  // shuts itself again once it's emptied, or ignored for long enough
      c.t += dt; if (!loot.some(o => o.chest === c)) c.t = Math.max(c.t, ROLL + 9);
      if (c.t > ROLL + 10) { loot = loot.filter(o => o.chest !== c); c.state = 'shut'; c.t = 0; }
    }
    const dx = me.x - c.x, dz = me.z - c.z, d = hypot(dx, dz);
    if (!me.driving && d < 0.95 && me.y - c.y < 0.7 && me.y - c.y > -1.5) { const k = Math.min(0.95 - d, 8 * dt) / (d || 1); me.x += dx * k; me.z += dz * k; }       // they're solid
    if (c.state === 'shut') { if (!me.driving && d < close && Math.abs(me.y - c.y) < 1.8) { close = d; nearChest = c; } continue; }
    if (c.state !== 'rolling') continue;
    c.t += dt;
    const i = Math.min(17, Math.floor(17.99 * (1 - (1 - Math.min(1, c.t / ROLL)) ** 2)));
    if (i !== c.tick) { c.tick = i; if (i < 17) sound.tick(i / 17); }
    if (c.t < ROLL || W.mp) continue;
    const T = tierOf(c.prize), n = T === POWER_TIER ? 3 : TIERS.indexOf(T); c.state = 'spent'; c.tier = T;
    loot.push({ id: c.prize, x: c.x, y: c.y + 0.3, z: c.z, wait: 0.5, chest: c });
    sound.prize(n); puff(c.x, c.y + 0.9, c.z, 14 + n * 14, 3 + n, T.color, 0.9, 0.05 + n * 0.012); if (n > 2) shake = Math.max(shake, 0.25);
    pop(`${T.name}: ${ITEM(c.prize).name}`, n > 2 ? 'gold' : '', css(T.color));
  }
}
function usePower(id) {
  const P = POWERS[id]; pop(`${P.name}: ${P.does}`, 'gold');
  if (id === 'ammo') for (const A of Object.values(me.arms)) if (A && ARMS[A.id]) Object.assign(A, full(A.id));
  if (P.time) me.on[id] = P.time;
  if (id === 'camo') for (const f of foes) {             // they forget you on the spot
    if (TYPES[f.type].roam) { f.awake = false; f.goalAt = -1; continue; }
    f.on = f.locked = false; f.grudge = f.aim = f.wind = f.dive = f.slide = f.atk = 0; f.herd.hunt = -9;
  }
  if (id === 'upgrade') { const A = toUpgrade(); if (A) tierUp(A); }
  if (id === 'nuke') {
    flash = 1; shake = 1.2; sound.boom(1); flares.push({ x: me.x, y: me.y + 1, z: me.z, t: 0 }); me.safe = clock + 1;
    let n = 0;
    for (let again = 0; again < 2; again++) for (const f of [...foes]) { const dx = f.x - me.x, dz = f.z - me.z, d = hypot(dx, dz) || 1; if (f.hp > 0 && damage(f, 1e9, 'nuke', [dx / d, 0, dz / d])) n++; }       // twice, for whatever falls out of them
    if (n) pop(`${n} cleared +${earn(n * 100)}`, 'gold');
  }
  sound.catch();
}

/* ---------- Things to spend points on ---------- */
let walls = [], machines = [], nearWall = null, nearMachine = null;
// Two guns to a building, either side of the way in, dealt out so every sort is somewhere on the map
function hangGuns() {
  if (W.lab) return W.lab.guns.map(o => { const y = terrain(o.x, o.z), M = trs(o.x, y + 1.55, o.z, o.yaw); return { id: o.id, M, x: M[12] + M[8], y, z: M[14] + M[10] }; });
  const g = rngOf(W.key + '|walls'), ids = Object.keys(COST.walls), first = g.int(0, 4); let n = first;
  return W.pads.flatMap(p => [1, -1].map(s => {
    const [ax, az] = quarter(p.turn, 0, 1), M = mul(trs(p.x, p.y, p.z, Math.atan2(ax, az)), trs((p.a + 1.7) / 2, 1.55, s * (p.b - 0.34), s > 0 ? Math.PI : 0));
    return { id: ids[n++ % 5], M, x: M[12] + M[8], y: p.y, z: M[14] + M[10] };       // x and z: where you'd stand
  }));
}
function buyWall(w) {
  const S = ITEM(w.id), mine = me.arms[S.cls], own = mine && mine.id === w.id, price = COST.walls[w.id] || 0;
  if (own) {
    if (THROWN[w.id] || mine.ammo >= S.mag && mine.spare >= (S.spare || 0)) { pop(`${S.name} is already full`); return; }
    if (pay(price * COST.refill)) { Object.assign(mine, full(w.id)); if (gun.cls === S.cls) { gun.reload = 0; gun.todo = []; } pop(`${S.name}: ammo refilled`, 'gold'); sound.part('home'); }
    return;
  }
  if (pay(price)) { takeLoot({ id: w.id, x: w.x, y: w.y, z: w.z }); if (ARMS[w.id]) switchTo(S.cls); }
}
// Somewhere out of the way for a machine: indoors about half the time, never close to you or to the other one
function hideaway(g) {
  const spot = (x, y, z) => [[0, 0], [1.1, 0], [-1.1, 0], [0, 1.1], [0, -1.1], [0.8, 0.8], [-0.8, 0.8], [0.8, -0.8], [-0.8, -0.8]].every(([a, b]) => !blocked(x + a, y + 0.5, z + b) && !blocked(x + a, y + 1.8, z + b));
  const indoors = g(0, 1) < 0.5;
  for (let t = 0; t < 900; t++) {
    const apart = 70 * (1 - t / 900); let x, y, z;
    if (t < 600 ? indoors : !indoors) {
      const p = W.pads[g.int(0, W.pads.length - 1)], k = g.int(0, p.storeys - 1), [ox, oz] = quarter(p.turn, g(0.8, p.a - 2), g(-p.b + 2.6, p.b - 2.6)); x = p.x + ox; z = p.z + oz; y = p.y + k * STOREY;
      if ([[0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8]].some(([a, b]) => Math.abs(floorAt(x + a, z + b, y + 0.1) - y) > 0.3)) continue;
    } else {
      const d = Math.sqrt(g(0, 1)) * (W.arena - 12), q = g(0, TAU); x = Math.cos(q) * d; z = Math.sin(q) * d;
      if (W.mix && landAt(x, z) === 'coast' && seaward(x, z) > 240) continue; if (inTown(x, z)) { const E = W.city.every; x = Math.round(x / E) * E + (g(0, 1) < 0.5 ? 8.6 : -8.6); if (Math.abs(z - Math.round(z / E) * E) < 11) continue; }
      else if (W.roads.gap(x, z) < ROAD + 3) continue;
      y = terrain(x, z); if (y < W.wet + 0.3 || padAt(x, z) || lakeAt(x, z) || hypot(x, z) > W.arena - 8) continue;
    }
    if (hypot(x - me.x, z - me.z) < apart || machines.some(m => hypot(x - m.x, z - m.z) < apart) || chests.some(c => hypot(x - c.x, z - c.z) < 3) || cars.some(c => hypot(x - c.x, z - c.z) < 4)) continue;
    if (spot(x, y, z)) return { x, y, z, yaw: g(0, TAU) };
  }
  return { x: W.start.x, y: terrain(W.start.x, W.start.z - 9), z: W.start.z - 9, yaw: 0 };
}
const anywhere = Object.assign((a, b) => rand(a, b), { int: (a, b) => Math.floor(rand(a, b + 1)) });
function openShops() {
  walls = hangGuns(); machines = []; nearWall = nearMachine = null; const g = rngOf(W.key + '|machines'); if (W.mp) { walls = []; if (W.mp.big) rackUp(); return; }
  if (W.lab) { const { x, z } = W.lab.machine; machines.push({ x, y: terrain(x, z), z, yaw: 0, t: 0, busy: 0 }); return; }
  for (let i = 0; i < 2; i++) machines.push({ ...hideaway(g), t: 0, busy: 0 });
}
function useMachine(m, again) {
  const A = slot(), tier = A.tier || 1;
  if (again ? tier < 4 : tier > 4) return;
  if (!pay(again ? COST.reroll : COST.tier[tier + 1])) return;
  if (again) { A.tier = 4; A.fx = pick(Object.keys(FX).filter(k => k !== A.fx)); pop(`${title(A)}: ${FX[A.fx].name}`, 'gold', css(FX[A.fx].color)); sound.prize(3); if (gun.bolt <= 0 && gun.reload <= 0) { gun.show = SHOW; flair(); } }
  else tierUp(A);
  m.busy = 1.6; nearMachine = null; puff(m.x, m.y + 1.6, m.z, 40, 5, [1, 0.8, 0.3], 1, 0.07); sound.shift(); shake = Math.max(shake, 0.3);
}
function stepShops(dt) {
  nearWall = nearMachine = null; let close = 1.7;
  for (const m of machines) {
    m.t += dt; { const on = hypot(me.x - m.x, me.z - m.z) < BEAM && !(m.busy > 0); m.beam = clamp((m.beam || 0) + (on ? dt / 0.9 : -dt / 0.5), 0, 1); }
    const dx = me.x - m.x, dz = me.z - m.z, d = hypot(dx, dz), level = Math.abs(me.y - m.y) < 1.8;
    if (!me.driving && level && d < 1.15) { const k = Math.min(1.15 - d, 8 * dt) / (d || 1); me.x += dx * k; me.z += dz * k; }
    if (m.busy > 0) {                                    // one go, then it's off somewhere else
      if (Math.random() < 0.4) puff(m.x + rand(-0.6, 0.6), m.y + rand(0.3, 2.2), m.z + rand(-0.6, 0.6), 2, 3, [1, 0.75, 0.3], 1, 0.05);
      if ((m.busy -= dt) <= 0 && W.lab) m.busy = 0;
      else if (m.busy <= 0) { puff(m.x, m.y + 1.2, m.z, 60, 7, W.dust, 0, 0.16); sound.flump(1); m.busy = m.beam = 0; Object.assign(m, hideaway(anywhere)); pop('The machine has moved'); }
    } else if (!me.driving && level && d < 2.6) nearMachine = m;
  }
  if (!me.driving) for (const w of walls) { const d = hypot(me.x - w.x, me.z - w.z); if (d < close && Math.abs(me.y - w.y) < 1.5) { close = d; nearWall = w; } }
}
const short = n => me.cash < n ? `, ${(n - me.cash).toLocaleString()} short` : '', price = n => W.lab ? 'free' : `${n.toLocaleString()} points${short(n)}`;
function offer() {                                       // what E and T would do here
  if (nearMachine) {
    const A = slot(), tier = A.tier || 1, up = tier < 5 ? `E to upgrade your ${title(A)} to tier ${tier + 1} (${price(COST.tier[tier + 1])})` : '', roll = tier > 3 ? `T to swap ${FX[A.fx].name} for another effect${tier > 4 ? ' and go back to tier 4' : ''} (${price(COST.reroll)})` : '';
    return `Press ${[up, roll].filter(Boolean).join(', or ')}`;
  }
  const S = ITEM(nearWall.id), mine = me.arms[S.cls], own = mine && mine.id === nearWall.id;
  return own && THROWN[nearWall.id] ? `You're carrying the ${S.name}` : own ? `Press E to refill your ${S.name} (${price(COST.walls[nearWall.id] * COST.refill)})` : `Press E to buy the ${S.name}${mine ? ` in place of your ${title(mine)}` : ''} (${price(COST.walls[nearWall.id])})`;
}
const BEAM = 30;                                         // metres from which a machine gives itself away
function drawShops(L, S, inView, G) {
  for (const m of machines) if (m.beam > 0 && inView(m.x, m.y + 20, m.z, 26)) {         // light climbing out of the hopper
    const k = 1 - (1 - m.beam) ** 3, h = Math.min(45, W.lid(m.x, m.z) - m.y - 4) * k, y = m.y + 2.4 + h / 2, w = 1 + 0.12 * Math.sin(m.t * 5), C = [0.72, 0.35, 1];
    G.cyl.add(trs(m.x, y, m.z, 0, 0, 0, 0.42 * w, h, 0.42 * w), ...C, 0.45 * k); G.cylFar.add(trs(m.x, y, m.z, 0, 0, 0, 0.13, h, 0.13), 0.95, 0.85, 1, 0.7 * k); G.sphere.add(trs(m.x, m.y + 0.1, m.z, 0, 0, 0, 1.6 * k, 0.06, 1.6 * k), ...C, 0.5 * k);
  }
  for (const w of walls) {
    const d = hypot(w.x - me.x, w.z - me.z); if (d > 45 || !inView(w.x, w.y + 1.6, w.z, 2)) continue;
    const K = d > 22 ? S : L, put = (m, c, e = 0) => K[K === S ? 'box' : 'soft'].add(mul(w.M, m), ...c, e), chalk = [0.95, 0.96, 1];
    put(trs(0, 0, 0.02, 0, 0, 0, 1.9, 0.95, 0.05), [0.13, 0.14, 0.17], MAT.wood);
    for (const q of [-1, 1]) { put(trs(0, q * 0.45, 0.05, 0, 0, 0, 1.84, 0.025, 0.02), chalk, 0.35); put(trs(q * 0.91, 0, 0.05, 0, 0, 0, 0.025, 0.92, 0.02), chalk, 0.35); put(trs(q * 0.35, -0.16, 0.12, 0, 0, 0, 0.05, 0.05, 0.16), [0.7, 0.55, 0.25], MAT.metal); }
    if (THROWN[w.id]) drawThrown(mul(mul(w.M, trs(-0.35, 0, 0.16, 0, 0, -Math.PI / 2)), trs(0, 0, 0, w.id === 'katana' ? Math.PI / 2 : 0)), w.id, K, G);        // the sword lies flat, or all you'd see is its back
    else drawGun(mul(w.M, trs(0, 0.02, 0.16, Math.PI / 2, 0, 0, ARMS[w.id].cls === 'Pistol' ? 2.6 : 1.55)), w.id, K);
  }
  for (const m of machines) {
    const d = hypot(m.x - me.x, m.z - me.z); if (d > 130 || !inView(m.x, m.y + 1.2, m.z, 2.5)) continue;
    drawMachine(m, d > 26 ? S : L, G);
  }
}
// An old iron cabinet: hopper on top, gears down the side, a tray for the gun, valves and a cracked little screen
function drawMachine(m, L, G) {
  const near = L !== R.simple, on = m.busy > 0, j = on ? Math.sin(m.t * 70) * 0.03 : 0, B = trs(m.x + j, m.y + Math.abs(j), m.z, m.yaw, 0, j * 0.6), turn = m.t * (on ? 14 : 0.5);
  const put = (mesh, t, c, e = 0) => L[near ? mesh : mesh === 'soft' ? 'box' : mesh].add(mul(B, t), ...c, e), IRON = [0.23, 0.25, 0.28], BRASS = [0.72, 0.52, 0.22], RUST = [0.42, 0.24, 0.15], DARK = [0.06, 0.06, 0.08], flat = Math.PI / 2;
  put('soft', trs(0, 0.12, 0, 0, 0, 0, 1.5, 0.24, 1.1), RUST, MAT.metal); put('soft', trs(0, 0.62, 0, 0, 0, 0, 1.3, 0.8, 0.92), IRON, MAT.metal); put('soft', trs(0, 1.62, -0.16, 0, 0, 0, 1.3, 0.9, 0.6), IRON, MAT.metal);
  put('soft', trs(0, 1.08, 0.12, 0, 0, 0, 1.36, 0.1, 0.9), BRASS, MAT.metal); put('soft', trs(0, 1.5, 0.15, 0, -0.12, 0, 0.62, 0.4, 0.04), DARK, MAT.gloss); put('soft', trs(-0.08, 1.53, 0.18, 0, -0.12, 0, 0.42, 0.2, 0.02), on ? [1, 0.75, 0.3] : [0.2, 0.32, 0.24], on ? 0.9 : 0.15);
  put('cone', trs(0, 2.3, -0.16, 0, Math.PI, 0, 0.42, 0.5, 0.42), BRASS, MAT.metal); put('cyl', trs(0, 2.08, -0.16, 0, 0, 0, 0.14, 0.2, 0.14), IRON, MAT.metal);
  for (const s of [-1, 1]) { put('cyl', trs(s * 0.74, 1.05, -0.3, 0, 0, 0, 0.07, 1.8, 0.07), BRASS, MAT.metal); put('cyl', trs(s * 0.7, 1.7, 0.05, turn * s, 0, flat, 0.26, 0.08, 0.26), RUST, MAT.metal); }
  if (!near) return;
  for (const s of [-1, 1]) {
    for (let i = 0; i < 8; i++) put('box', mul(trs(s * 0.76, 1.7, 0.05, 0, turn * s + i / 8 * TAU, 0), trs(0, 0.27, 0, 0, 0, 0, 0.08, 0.1, 0.09)), RUST, MAT.metal);
    put('sphere', trs(s * 0.74, 1.98, -0.3, 0, 0, 0, 0.09), BRASS, MAT.metal); for (const y of [0.35, 0.9]) for (const z of [-0.3, 0.3]) put('sphere', trs(s * 0.655, y, z, 0, 0, 0, 0.035), BRASS, MAT.metal);
    put('torus', trs(s * 0.42, 1.32, 0.2, 0, flat, 0, 0.09, 0.2, 0.09), [0.65, 0.12, 0.1], MAT.metal); put('cyl', trs(s * 0.42, 1.32, 0.16, 0, flat, 0, 0.02, 0.1, 0.02), BRASS, MAT.metal);
    put('soft', trs(s * 0.3, 1.16, 0.38, 0, 0, 0, 0.07, 0.1, 0.2), DARK);                       // the cradle
    put('cyl', trs(s * 0.46, 1.86, 0.15, 0, flat, 0, 0.08, 0.03, 0.08), [0.9, 0.9, 0.84]); put('soft', trs(s * 0.46, 1.875, 0.17, 0, 0, on ? Math.sin(m.t * 30 + s) : 0.6 * s, 0.012, 0.06, 0.01), [0.7, 0.1, 0.1]);
  }
  for (let i = 0; i < 5; i++) put('soft', trs(0, 0.42 + i * 0.09, 0.465, 0, 0, 0, 0.7, 0.035, 0.02), DARK);
  if (on) { const A = slot(); drawGun(mul(B, trs(0, 1.32, 0.4, flat, 0, 0, 1.3)), A.id, L, { tier: A.tier }); G.sphere.add(mul(B, trs(0, 1.35, 0.35, 0, 0, 0, 0.8)), 1, 0.7, 0.25, 0.5); }
}

function showItem(id, x, y, z, L, G, tier) {
  const M = trs(x, y, z, clock * 1.1 + x, 0.1, 0, 2.1);
  if (ARMS[id]) drawGun(M, id, L, { tier }); else if (THROWN[id]) drawThrown(mul(M, trs(0, -0.25, 0, 0, 0, 0.5, 0.7)), id, L, G);
  else drawPower(trs(x, y, z, clock * 1.6, 0.1, 0, 1), id, L);
}
function drawPower(M, id, L) {
  const put = (mesh, m, r, g, b, e = 0.25) => L[mesh].add(mul(M, m), r, g, b, e), flat = Math.PI / 2, STEEL = [0.6, 0.62, 0.68, MAT.metal], INK = [0.08, 0.08, 0.1, 0];
  if (id === 'regen') {                                    // first aid box: clasps, hinges, handle, ribs
    put('soft', trs(0, 0, 0, 0, 0, 0, 0.56, 0.42, 0.24), 0.95, 0.95, 0.95, 0.12); put('soft', trs(0, 0.03, 0, 0, 0, 0, 0.57, 0.012, 0.25), ...INK); put('soft', trs(0, 0.262, 0, 0, 0, 0, 0.2, 0.03, 0.05), ...INK);
    for (const s of [-1, 1]) { put('soft', trs(0, -0.03, s * 0.125, 0, 0, 0, 0.26, 0.085, 0.02), 0.9, 0.08, 0.1); put('soft', trs(0, -0.03, s * 0.125, 0, 0, 0, 0.085, 0.26, 0.02), 0.9, 0.08, 0.1); put('soft', trs(s * 0.09, 0.235, 0, 0, 0, 0, 0.03, 0.06, 0.05), ...INK); put('soft', trs(s * 0.19, 0.04, 0.128, 0, 0, 0, 0.05, 0.075, 0.02), ...STEEL); put('cyl', trs(s * 0.18, 0.03, -0.126, 0, 0, flat, 0.016, 0.09, 0.016), ...STEEL); for (const y of [-0.21, 0.21]) for (const z of [-0.12, 0.12]) put('sphere', trs(s * 0.28, y, z, 0, 0, 0, 0.032), 0.85, 0.12, 0.12, MAT.gloss); }
  }
  if (id === 'ammo') {                                   // an ammo tin with the lid off
    put('soft', trs(0, -0.12, 0, 0, 0, 0, 0.56, 0.28, 0.32), 0.28, 0.36, 0.18, MAT.metal); put('soft', trs(0, 0.025, 0, 0, 0, 0, 0.59, 0.03, 0.35), 0.22, 0.29, 0.14, MAT.metal); put('soft', trs(0, 0.03, 0, 0, 0, 0, 0.5, 0.03, 0.27), ...INK); put('soft', trs(0, -0.12, 0.163, 0, 0, 0, 0.34, 0.09, 0.005), 0.95, 0.85, 0.3, 0.1); for (const s of [-1, 1]) { put('soft', trs(s * 0.285, -0.1, 0, 0, 0, 0, 0.02, 0.05, 0.16), ...INK); for (const z of [-1, 1]) put('soft', trs(s * 0.25, -0.12, z * 0.163, 0, 0, 0, 0.03, 0.26, 0.012), 0.22, 0.29, 0.14, MAT.metal); }
    for (let i = 0; i < 8; i++) { const x = -0.19 + (i % 4) * 0.127, z = i < 4 ? -0.065 : 0.065; put('cyl', trs(x, 0.1, z, 0, 0, 0, 0.044, 0.24, 0.044), 0.95, 0.68, 0.2, MAT.metal); put('spike', trs(x, 0.27, z, 0, 0, 0, 0.04, 0.12, 0.04), 0.82, 0.42, 0.22, MAT.metal); put('cyl', trs(x, 0.205, z, 0, 0, 0, 0.046, 0.015, 0.046), 0.75, 0.5, 0.15, MAT.metal); }
  }
  if (id === 'points') for (const s of [-1, 1]) { const C = trs(s * 0.17, s * 0.07, s * 0.05, 0, flat); put('cyl', mul(C, trs(0, 0, 0, 0, 0, 0, 0.26, 0.06, 0.26)), 1, 0.76, 0.15, 0.3); put('torus', mul(C, trs(0, 0, 0, 0, 0, 0, 0.24, 0.42, 0.24)), 1, 0.8, 0.25, 0.4); for (let i = 0; i < 20; i++) put('box', mul(C, trs(Math.cos(i / 20 * TAU) * 0.262, 0, Math.sin(i / 20 * TAU) * 0.262, -i / 20 * TAU, 0, 0, 0.012, 0.06, 0.02)), 0.8, 0.55, 0.08, 0.2); for (const y of [-0.035, 0.035]) { put('box', mul(C, trs(-0.03, y, 0, 0, 0, 0, 0.03, 0.02, 0.24)), 1, 0.95, 0.6, 0.6); for (const z of [-0.1, 0]) put('box', mul(C, trs(0.03, y, z, 0, 0, 0, 0.12, 0.02, 0.03)), 1, 0.95, 0.6, 0.6); put('box', mul(C, trs(-0.02, y, 0.05, 0, 0, 0, 0.11, 0.02, 0.025)), 1, 0.95, 0.6, 0.6); } }
  if (id === 'speed') { for (const y of [-0.2, 0.03, 0.26]) for (const s of [-1, 1]) { put('soft', trs(s * 0.13, y, 0, 0, 0, -s * 0.75, 0.4, 0.1, 0.12), 0.25, 0.7, 1, 0.5); put('soft', trs(s * 0.13, y + 0.004, 0, 0, 0, -s * 0.75, 0.32, 0.035, 0.14), 0.85, 0.96, 1, 0.9); } put('torus', trs(0, 0.03, 0, 0, flat, 0, 0.42, 0.18, 0.42), ...STEEL); }
  if (id === 'camo') {                                   // a hooded cloak with nobody in it
    const CLOTH = [0.16, 0.5, 0.42]; put('cone', trs(0, -0.06, 0, 0, 0, 0, 0.3, 0.52, 0.24), ...CLOTH, MAT.knit); put('sphere', trs(0, 0.2, 0, 0, 0, 0, 0.19, 0.21, 0.19), ...CLOTH, MAT.knit); put('sphere', trs(0, 0.18, 0.07, 0, 0, 0, 0.135, 0.15, 0.135), ...INK); put('torus', trs(0, 0.03, 0.02, 0, 0, 0, 0.15, 0.3, 0.14), 0.95, 0.75, 0.25, MAT.metal);
    for (const s of [-1, 1]) put('sphere', trs(s * 0.055, 0.19, 0.19, 0, 0, 0, 0.026), 0.6, 1, 0.85, 1); for (let i = 0; i < 7; i++) { const a = i * 2.4; put('soft', trs(Math.cos(a) * 0.17, -0.2 + i * 0.035, Math.sin(a) * 0.14, -a, 0, 0, 0.1, 0.07, 0.1), 0.28, 0.72, 0.5, 0.15); }
  }
  if (id === 'upgrade') {                                // an arrow going up through a gear
    put('cyl', trs(0, -0.05, 0, 0, flat, 0, 0.25, 0.09, 0.25), ...STEEL); put('cyl', trs(0, -0.05, 0, 0, flat, 0, 0.15, 0.11, 0.15), ...INK); for (let i = 0; i < 9; i++) put('soft', mul(trs(0, -0.05, 0, 0, 0, i / 9 * TAU + clock), trs(0, 0.28, 0, 0, 0, 0, 0.1, 0.1, 0.09)), ...STEEL);
    put('soft', trs(0, 0.05, 0.02, 0, 0, 0, 0.13, 0.42, 0.16), 1, 0.74, 0.18, 0.4); for (const s of [-1, 1]) put('soft', trs(s * 0.1, 0.26, 0.02, 0, 0, s * 0.8, 0.32, 0.11, 0.16), 1, 0.74, 0.18, 0.4);
  }
  if (id === 'nuke') {
    put('sphere', trs(0, 0, 0, 0, 0, 0, 0.25, 0.36, 0.25), 1, 0.7, 0.12, 0.2); for (const y of [0.09, -0.05]) put('cyl', trs(0, y, 0, 0, 0, 0, 0.247, 0.035, 0.247), ...INK); put('cyl', trs(0, 0.3, 0, 0, 0, 0, 0.13, 0.12, 0.13), 0.25, 0.26, 0.3, MAT.metal); put('tube', trs(0, 0.46, 0, 0, 0, 0, 0.21, 0.08, 0.21), 0.25, 0.26, 0.3, MAT.metal); put('spike', trs(0, -0.36, 0, 0, Math.PI, 0, 0.05, 0.1, 0.05), ...STEEL);
    for (let i = 0; i < 4; i++) { const a = i * flat; put('wedge', trs(Math.cos(a) * 0.15, 0.37, Math.sin(a) * 0.15, -a + flat, 0, 0, 0.02, 0.22, 0.14), 0.25, 0.26, 0.3, MAT.metal); } for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; put('sphere', trs(Math.cos(a) * 0.238, 0.125, Math.sin(a) * 0.238, 0, 0, 0, 0.012), ...STEEL); }
    for (let i = 0; i < 3; i++) put('wedge', mul(trs(0, 0.02, 0.247, 0, 0, i * TAU / 3), trs(0, 0.045, 0, 0, 0, 0, 0.05, 0.055, 0.02)), ...INK); put('sphere', trs(0, 0.02, 0.25, 0, 0, 0, 0.014), ...INK);
  }
}
function drawChest(c, L, G, d) {
  const B = trs(c.x, c.y, c.z, c.yaw), near = L !== R.simple && hypot(c.x - me.x, c.z - me.z) < 30, put = (m, col, e = 0) => L[near ? 'soft' : 'box'].add(mul(B, m), ...col, e), lid = mul(trs(0, 0.6, -0.39), trs(0, 0, 0, 0, -1.95 * c.open));
  const wood = c.golden ? [0.95, 0.66, 0.14] : [0.46, 0.27, 0.13], trim = c.golden ? [0.42, 0.12, 0.5] : [0.3, 0.32, 0.36], shine = c.golden ? MAT.metal : MAT.wood, top = (m, col, e) => put(mul(lid, m), col, e);
  if (c.open < 0.05) put(trs(0, 0.2, 0, 0, 0, 0, 1.2, 0.8, 0.78), wood, shine);
  else { put(trs(0, 0.1, 0, 0, 0, 0, 1.2, 0.6, 0.78), wood, shine); for (const s of [-1, 1]) { put(trs(s * 0.56, 0.5, 0, 0, 0, 0, 0.08, 0.2, 0.78), wood, shine); put(trs(0, 0.5, s * 0.35, 0, 0, 0, 1.2, 0.2, 0.08), wood, shine); } }
  top(trs(0, 0.1, 0.39, 0, 0, 0, 1.24, 0.2, 0.82), wood, shine); top(trs(0, 0.23, 0.39, 0, 0, 0, 1.24, 0.08, 0.56), wood, shine);
  for (const s of [-1, 1]) { put(trs(s * 0.42, 0.2, 0, 0, 0, 0, 0.12, 0.81, 0.83), trim, MAT.gloss); top(trs(s * 0.42, 0.11, 0.39, 0, 0, 0, 0.12, 0.23, 0.87), trim, MAT.gloss); }
  top(trs(0, 0.02, 0.82, 0, 0, 0, 0.18, 0.24, 0.06), [1, 0.8, 0.25], MAT.gloss);
  if (near) {                                            // planks, rivets, corner irons, ring handles and a keyhole
    const add = (mesh, m, col, e = 0) => L[mesh].add(mul(B, m), ...col, e), RIVET = c.golden ? [1, 0.85, 0.4] : [0.62, 0.64, 0.7];
    for (const s of [-1, 1]) { for (const y of [-0.02, 0.2, 0.41]) { put(trs(0, y, s * 0.391, 0, 0, 0, 1.19, 0.018, 0.006), wood.map(v => v * 0.4)); put(trs(s * 0.601, y, 0, 0, 0, 0, 0.006, 0.018, 0.77), wood.map(v => v * 0.4)); } for (const x of [-0.42, 0.42]) for (const y of [-0.12, 0.06, 0.24, 0.42]) add('sphere', trs(x, y, s * 0.42, 0, 0, 0, 0.025), RIVET, MAT.metal); add('torus', trs(s * 0.635, 0.28, 0, 0, 0, Math.PI / 2, 0.1, 0.1, 0.1), RIVET, MAT.metal); put(trs(s * 0.615, 0.38, 0, 0, 0, 0, 0.03, 0.07, 0.14), trim, MAT.metal); for (const z of [-0.36, 0.36]) put(trs(s * 0.57, 0.2, z, 0, 0, 0, 0.09, 0.82, 0.09), trim, MAT.metal); }
    const on = (mesh, m, col, e) => add(mesh, mul(lid, m), col, e); on('sphere', trs(0, 0.03, 0.853, 0, 0, 0, 0.026, 0.026, 0.01), [0.05, 0.03, 0.02]); on('box', trs(0, -0.01, 0.855, 0, 0, 0, 0.018, 0.07, 0.01), [0.05, 0.03, 0.02]); for (const s of [-1, 1]) for (const z of [0.05, 0.25, 0.53, 0.73]) on('sphere', trs(s * 0.42, z > 0.1 && z < 0.7 ? 0.272 : 0.228, z, 0, 0, 0, 0.025), RIVET, MAT.metal);
    for (const x of [-0.2, 0, 0.2]) on('soft', trs(x, 0.272, 0.39, 0, 0, 0, 0.018, 0.006, 0.55), wood.map(v => v * 0.4));
    if (c.golden) for (let i = 0; i < 5; i++) on('hex', trs((i - 2) * 0.13, 0.12, 0.81, 0, Math.PI / 2, 0, 0.035, 0.03, 0.035), [[0.9, 0.1, 0.15], [0.1, 0.5, 0.95], [0.2, 0.85, 0.35]][i % 3], 0.35);
  }
  if (c.state === 'shut') {
    const C = c.golden ? [1, 0.75, 0.2] : [0.75, 0.85, 1]; G.sphereFar.add(trs(c.x, c.y + 0.06, c.z, 0, 0, 0, c.golden ? 1.15 : 0.9, 0.05, c.golden ? 1.15 : 0.9), ...(c.golden ? C : [0.62, 0.5, 0.34]), c.golden ? 0.6 : 0.12);
    if (c.golden) G.cylFar.add(trs(c.x, c.y + 7, c.z, 0, 0, 0, 0.16, 14, 0.16), ...C, 0.6);
  } else if (c.state === 'rolling') {
    const id = c.reel[Math.max(0, c.tick)], C = tierOf(id).color, k = Math.min(1, c.t / ROLL); showItem(id, c.x, c.y + 0.6 + 0.55 * k, c.z, L, G);
    G.cylFar.add(trs(c.x, c.y + 2.5, c.z, 0, 0, 0, 0.4, 4, 0.4), ...C, 0.55); G.sphere.add(trs(c.x, c.y + 0.7, c.z, 0, 0, 0, 0.7), ...C, 0.6);
  } else if (loot.some(o => o.chest === c)) { G.cylFar.add(trs(c.x, c.y + 4, c.z, 0, 0, 0, 0.3, 7, 0.3), ...c.tier.color, 0.55); G.sphere.add(trs(c.x, c.y + 0.7, c.z, 0, 0, 0, 0.65), ...c.tier.color, 0.45); }
}
function drawSupply(M, kind, L) {
  const put = (mesh, m, c, e = 0) => L[mesh].add(mul(M, m), ...c, e);
  if (kind === 'cig') {                                  // flip-top packet with the foil showing
    const CARD = [0.95, 0.95, 0.93]; put('soft', trs(0, -0.03, 0, 0, 0, 0, 0.3, 0.37, 0.13), CARD); put('soft', trs(0, 0.06, 0, 0, 0, 0, 0.304, 0.17, 0.134), W.packet); put('soft', trs(0, -0.12, 0, 0, 0, 0, 0.304, 0.02, 0.134), W.packet); put('soft', trs(0, 0.21, -0.105, 0, -0.95, 0, 0.3, 0.13, 0.13), W.packet); put('soft', trs(0, 0.165, 0, 0, 0, 0, 0.28, 0.05, 0.11), [0.85, 0.75, 0.4], MAT.metal);
    for (const s of [-1, 1]) { put('hex', trs(0, 0.06, s * 0.068, 0, Math.PI / 2, 0, 0.05, 0.01, 0.05), [0.95, 0.8, 0.35], MAT.metal); put('soft', trs(0, -0.17, s * 0.066, 0, 0, 0, 0.26, 0.075, 0.004), [0.06, 0.06, 0.07]); for (const y of [-0.155, -0.185]) put('soft', trs(0, y, s * 0.069, 0, 0, 0, 0.2, 0.01, 0.003), CARD); }
    for (let i = 0; i < 9; i++) { const x = -0.11 + (i % 5) * 0.055 + (i > 4 ? 0.027 : 0), z = i > 4 ? -0.025 : 0.025, up = i === 2 ? 0.06 : (i * 7 % 3) * 0.006; put('cyl', trs(x, 0.2 + up, z, 0, 0, 0, 0.0235, 0.1, 0.0235), [0.93, 0.6, 0.3]); put('cyl', trs(x, 0.251 + up, z, 0, 0, 0, 0.019, 0.004, 0.019), [0.98, 0.93, 0.8]); }
  } else {                                               // a proper bottle: shoulders, neck, label, seal
    put('cyl', trs(0, -0.06, 0, 0, 0, 0, 0.11, 0.34, 0.11), W.glass, MAT.gloss); put('sphere', trs(0, 0.11, 0, 0, 0, 0, 0.11, 0.075, 0.11), W.glass, MAT.gloss); put('cyl', trs(0, 0.23, 0, 0, 0, 0, 0.036, 0.2, 0.036), W.glass, MAT.gloss); put('torus', trs(0, -0.225, 0, 0, 0, 0, 0.096, 0.13, 0.096), W.glass, MAT.gloss);
    put('cyl', trs(0, -0.07, 0, 0, 0, 0, 0.1125, 0.19, 0.1125), [0.96, 0.94, 0.86]); for (const y of [0.015, -0.155]) put('cyl', trs(0, y, 0, 0, 0, 0, 0.1135, 0.012, 0.1135), [0.9, 0.72, 0.25], MAT.metal); put('cyl', trs(0, -0.07, 0, 0, 0, 0, 0.1132, 0.05, 0.1132), W.packet); for (const a of [0, Math.PI]) put('hex', mul(trs(0, 0, 0, a), trs(0, -0.07, 0.112, 0, Math.PI / 2, 0, 0.04, 0.012, 0.04)), [0.9, 0.72, 0.25], MAT.metal);
    put('cyl', trs(0, 0.2, 0, 0, 0, 0, 0.0385, 0.05, 0.0385), W.packet); put('torus', trs(0, 0.31, 0, 0, 0, 0, 0.038, 0.05, 0.038), W.glass, MAT.gloss); put('cyl', trs(0, 0.35, 0, 0, 0, 0, 0.042, 0.055, 0.042), [0.9, 0.72, 0.25], MAT.metal); for (let i = 0; i < 12; i++) put('box', trs(Math.cos(i / 12 * TAU) * 0.042, 0.35, Math.sin(i / 12 * TAU) * 0.042, -i / 12 * TAU, 0, 0, 0.006, 0.05, 0.006), [0.7, 0.55, 0.18], MAT.metal);
  }
}
