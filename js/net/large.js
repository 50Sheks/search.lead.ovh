/* What only large multiplayer maps have: cars everyone shares, chests, guns on walls and guns people drop. The server hands
   them out. How your own car drives is worked out here, and the server checks it */
'use strict';

const isBig = () => guest || fighting() && !!W.mp.big;
const LYING = o => ({ id: o.id, x: o.x, y: o.y, z: o.z, k: o.k, ammo: o.ammo, spare: o.spare, by: o.by, wait: 0.15, chest: o.chest === undefined ? undefined : chests[o.chest] });
function clearLarge() { cars = []; car = undefined; chests = []; loot = []; nearChest = nearLoot = nearWall = null; me.driving = false; net.seat = -1; net.dent = 0; net.wants = -1; }
// Somebody drove through this before you turned up
function fellNow(p) {
  if (!p || p.hit) return; p.hit = true; propCells.get(p.cell)?.delete(p); if (p.solid) { for (const l of squares.values()) { const i = l.indexOf(p.solid); if (i >= 0) l.splice(i, 1); } const i = solids.indexOf(p.solid); if (i >= 0) solids.splice(i, 1); }
  for (let i = p.from; i < p.to; i++) patch(i, null);
}
const carOf = n => cars.find(c => c.n === n), hear = (o, far) => clamp(1 - hypot(o.x - me.x, o.z - me.z) / far, 0, 1);

Object.assign(HEARD, {
  car(o) {
    let c = carOf(o.n); if (o.gone) { if (c) cars.splice(cars.indexOf(c), 1); return; }
    if (!c || c.id !== o.id || c.paint[0] !== o.paint[0]) { if (c) cars.splice(cars.indexOf(c), 1); c = Object.assign(makeCar({ id: o.id, paint: o.paint, x: o.home[0], z: o.home[1], yaw: 0 }), { n: o.n, past: [] }); c.hp = c.most = MODELS[o.id].hp * config.carHealth; cars.push(c); if (MODELS[o.id].army) tidyTrucks(); }
    c.by = o.by; c.gunBy = o.gun || 0; if (o.by && o.by !== net.id && hear(c, 40)) sound.door();
  },
  // Into a car, out of one (n: -1), or put back to where the server last agreed yours was
  seat(o) {
    net.epoch = o.epoch; const c = carOf(o.n);
    if (o.n < 0) { const v = car && me.driving ? [car.vx * 0.5, car.vz * 0.5] : [0, 0], yaw = me.yaw; me.driving = false; gun.trigger = gun.want = false; net.seat = -1; putMe({ x: o.x, y: o.y, z: o.z, yaw }); [me.vx, me.vz] = v; sound.door(); return; }
    if (!c) return; if (o.x !== undefined) { Object.assign(c, { x: o.x, y: o.y, z: o.z, yaw: o.yaw, vx: 0, vz: 0, vy: 0 }); return; }
    if (me.driving && car === c || o.gun) { const inside = me.driving; car = c; net.seat = o.n; sit(!!o.gun); if (inside) sound.part('move'); else sound.door(); Object.assign(c, { vy: 0, yawV: 0, drift: 0, push: 0, camY: c.y }); gun.reload = 0; gun.todo = []; hook = null; return; }
    car = c; net.seat = o.n; me.driving = true; me.gunner = false; me.satAt = clock; Object.assign(c, { vx: 0, vz: 0, vy: 0, yawV: 0, drift: 0, push: 0, flip: 0, flipTo: 0, camY: c.y }); Object.assign(me, { pitch: -0.13, lookAt: -9, ...STEADY, slide: 0, yaw: c.yaw + Math.PI }); gun.want = gun.trigger = false; gun.scope = 0; gun.reload = 0; gun.todo = []; hook = null; sound.door(); hiss(300, 90, 0.5, 0.5);
  },
  bang(o) { const c = carOf(o.n); if (!c) return; if (o.n === net.seat) { me.driving = false; net.seat = -1; } cars.splice(cars.indexOf(c), 1); if (c === car) car = undefined; carBang(c); },
  fell(o) { const p = props[o.i], c = carOf(o.n), v = hypot(...o.v); if (!p || p.hit) return; if (!c || v < 1 || hypot(p.x - me.x, p.z - me.z) > 140) { fellNow(p); return; } const was = car; car = c; [c.vx, c.vz] = o.v; knock(p, v, o.v[0] / v, o.v[1] / v, false); car = was; },
  goods(o) { chests = o.chests.map(([x, y, z, golden, used], n) => ({ ...newChest(x, z, golden, y), n, tier: TIERS[0], ...(used ? { state: 'spent', open: 1 } : {}) })); loot = o.lying.map(LYING); for (const i of o.felled) fellNow(props[i]); },
  chest(o) {
    const c = chests[o.n]; if (!c) return; if (o.state === 'shut') { c.state = 'shut'; c.t = 0; return; }
    Object.assign(c, { state: 'rolling', t: 0, tick: -1, prize: o.prize, tier: tierOf(o.prize), reel: [...Array.from({ length: 17 }, () => pick(pick(TIERS.slice(0, 4)).arms)), o.prize] }); if (hear(c, 30)) sound.chest();
  },
  lie(o) { const it = LYING(o); loot.push(it); if (it.chest) { it.wait = 0.4; const T = tierOf(o.id), n = TIERS.indexOf(T); it.chest.state = 'spent'; it.chest.tier = T; if (hear(it, 40)) { sound.prize(n); puff(o.x, o.y + 0.6, o.z, 14 + n * 14, 3 + n, T.color, 0.9, 0.05 + n * 0.012); } if (o.by === net.id) pop(`${T.name}: ${ITEM(o.id).name}`, n > 2 ? 'gold' : '', css(T.color)); } },
  gone(o) { loot = loot.filter(q => q.k !== o.k); }
});
HEARD.busy = o => pop(o.why);

/* ---------- Cars ---------- */
// The bang itself. Who it hurts is up to the server
function carBang(c) {
  const y = c.y + 0.7, far = hypot(me.x - c.x, me.z - c.z);
  wrecks.push({ ...c, pose: null, hp: 0, fuse: 0, wreck: true, paint: ['burnt', 0.035, 0.03, 0.03], t: 0, vy: 9.5, vx: c.vx * 0.4 + rand(-2, 2), vz: c.vz * 0.4 + rand(-2, 2), spin: rand(3.5, 6) * (Math.random() < 0.5 ? -1 : 1), flipTo: 0, boost: 0, brake: false });
  puff(c.x, y, c.z, 70, 17, [1, 0.5, 0.1], 1, 0.3); puff(c.x, y, c.z, 40, 12, [1, 0.8, 0.3], 1, 0.22); puff(c.x, y + 1, c.z, 60, 8, [0.1, 0.09, 0.09], 0, 0.4); puff(c.x, y, c.z, 24, 15, c.paint.slice(1), 0, 0.12);
  flares.push({ x: c.x, y, z: c.z, t: 0 }); shake = Math.max(shake, clamp(1.8 - far / 40, 0, 1.4)); sound.boom(clamp(1.2 - far / 120, 0.1, 1));
}
function heardCars(b, o, end, t) {                       // their part of the server's update
  for (let i = 0, n = b.getUint8(o++); i < n && o + 15 <= end; i++, o += 15) {
    const c = carOf(b.getUint8(o)); if (!c) continue; const flags = b.getUint8(o + 13), k = b.getUint8(o + 14) / 255; if (k < c.hp / c.most - 0.004) { c.hurtAt = clock; if (c.n === net.seat && clock - (c.clangAt ?? -9) > 0.15) { c.clangAt = clock; sound.crash(0.3); shake = Math.max(shake, 0.15); } } c.hp = k * c.most;
    if (flags & 16) { if (!c.fuse) { c.fuse = GARAGE.fuse; if (c.n === net.seat) { pop('It\u2019s going to blow! Press E to bail out'); sound.lock(); } } } else c.fuse = 0;
    c.past.push({ t, x: b.getInt16(o + 1, true) / 64, y: b.getInt16(o + 3, true) / 64, z: b.getInt16(o + 5, true) / 64, yaw: b.getUint16(o + 7, true) / 65535 * TAU, pitch: b.getInt8(o + 9) / 127 * 1.5, roll: b.getInt8(o + 10) / 127 * 1.5, flip: b.getInt8(o + 11) / 127 * Math.PI, lock: b.getInt8(o + 12) / 127 * 1.5, flags }); if (c.past.length > 20) c.past.shift();
  }
}
const turned = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
function stepNetCars(dt) {
  stepProps(dt); stepBurning(dt); const t = seenAt();
  for (const c of cars) {
    if (c.n === net.seat && atWheel()) continue; const h = c.past; if (!h.length) continue; let i = h.length - 1; while (i > 0 && h[i].t > t) i--; const a = h[i], b = h[i + 1] || a, k = b === a ? 0 : clamp((t - a.t) / (b.t - a.t), 0, 1), x = c.x, z = c.z, jump = hypot(b.x - a.x, b.z - a.z) > 10;
    for (const q of ['x', 'y', 'z', 'pitch', 'roll', 'lock']) c[q] = jump ? b[q] : lerp(a[q], b[q], k); c.yaw = turned(a.yaw, b.yaw, k); c.flip = turned(a.flip, b.flip, k); c.dive = c.lean = c.pop = c.sag = 0; c.flipTo = 0;
    const s = Math.sin(c.yaw), q = Math.cos(c.yaw), far = hypot(c.x - x, c.z - z), soft = 1 - Math.exp(-10 * dt); if (dt > 0 && far < 12) { c.vx += ((c.x - x) / dt - c.vx) * soft; c.vz += ((c.z - z) / dt - c.vz) * soft; } const v = hypot(c.vx, c.vz), on = c.vx * s + c.vz * q; if (v > 0.3) c.wheel += on / 0.335 * dt;
    const f = b.flags; c.brake = !!(f & 1); c.gas = f & 4 ? 1 : 0; c.juice = f & 2 ? 1 : 0; c.revs = c.by ? revsAt(v, gearAt(v)) : 0; c.sliding = f & 8 ? 6 : 0; c.ground = true;
    if (f & 8 && v > 5 && Math.random() < dt * 70 && hypot(c.x - me.x, c.z - me.z) < 90) for (const w of [-0.8, 0.8]) puff(c.x - s * 1.34 + q * w, c.y + 0.25, c.z - q * 1.34 - s * w, 1, 1.8, onRoad(c.x, c.z) ? [0.86, 0.87, 0.9] : W.dust, 0, rand(0.16, 0.3));
  }
  if (!me.driving) { car = undefined; let best = 1e9; for (const c of cars) { const d = hypot(c.x - me.x, c.z - me.z); if (d < best) { best = d; car = c; } } return; }
  if (!car) { me.driving = false; return; } if (atWheel()) stepCar(dt);
  for (const o of me.gunner ? [] : cars) {                                // bumping into the others. Theirs only moves when they say so
    if (o === car || Math.abs(o.x - car.x) > 5 || Math.abs(o.z - car.z) > 5 || Math.abs(o.y - car.y) > 1.2) continue;
    for (const p of [1.2, 0, -1.2]) for (const q of [1.2, 0, -1.2]) {
      const dx = o.x + Math.sin(o.yaw) * q - car.x - Math.sin(car.yaw) * p, dz = o.z + Math.cos(o.yaw) * q - car.z - Math.cos(car.yaw) * p, d = hypot(dx, dz) || 0.01, over = 1.8 - d; if (over <= 0) continue;
      const nx = dx / d, nz = dz / d, into = (car.vx - o.vx) * nx + (car.vz - o.vz) * nz; car.x -= nx * over; car.z -= nz * over; if (into <= 0) continue; car.vx -= nx * into * 1.1; car.vz -= nz * into * 1.1; car.yaw += (nx * Math.cos(car.yaw) - nz * Math.sin(car.yaw)) * p * into * 0.006;
      if (into > 3 && clock - car.hitAt > 0.25) { car.hitAt = clock; sound.crash(clamp(into / 18, 0.2, 1)); shake = Math.max(shake, clamp(into / 30, 0, 0.7)); puff(car.x + dx / 2, car.y + 0.6, car.z + dz / 2, 14, 6, [1, 0.62, 0.2], 1, 0.035); if (into > 11) hurtCar(car, (into - 9) * 2.4); }
    }
  }
  if (net.dent > 0 && clock - (net.dentAt ?? -9) > 0.2) { ask({ t: 'dent', n: Math.min(200, Math.round(net.dent)) }); net.dent = 0; net.dentAt = clock; }
}
const out15 = new DataView(new ArrayBuffer(15));
function sendCar() {                                     // instead of where I am, while driving
  const b = out15, cm = v => Math.round(clamp(v, -511, 511) * 64), tight = (v, most) => Math.round(clamp(v / most, -1, 1) * 127), c = car;
  b.setUint8(0, 4); b.setUint8(1, net.epoch); b.setInt16(2, cm(c.x), true); b.setInt16(4, cm(c.y), true); b.setInt16(6, cm(c.z), true); b.setUint16(8, Math.round(((c.yaw % TAU + TAU) % TAU) / TAU * 65535), true);
  b.setInt8(10, tight(c.pitch, 1.5)); b.setInt8(11, tight(c.roll + c.lean, 1.5)); b.setInt8(12, tight(Math.atan2(Math.sin(c.flip), Math.cos(c.flip)), Math.PI)); b.setInt8(13, tight(c.lock || 0, 1.5)); b.setUint8(14, (c.brake ? 1 : 0) | (c.juice > 0.5 ? 2 : 0) | (c.gas > 0 ? 4 : 0) | (c.ground && c.sliding > 3.5 ? 8 : 0)); if (guest) sendTail(b, 15); else net.ws.send(b.buffer);
}
// Whose engine you hear: your own, or the nearest anyone's driving. How loud, too
const soundCar = () => me.driving || !isBig() ? car : cars.filter(c => c.by).sort((a, b) => hear(b, 70) - hear(a, 70))[0] || cars[0];
const loudness = c => mode !== 'playing' && !isBig() ? 0 : me.driving ? mode === 'playing' ? 1 : 0.3 : isBig() && c.by ? hear(c, 70) ** 2 * 0.7 : 0;
// How far along a shot meets a car
function carAhead(o, d, far) {
  for (const c of cars) { if (c === car && me.driving) continue; const x = c.x - o[0], y = c.y + 0.6 - o[1], z = c.z - o[2]; for (const q of [1.3, 0, -1.3]) { const X = x + Math.sin(c.yaw) * q, Z = z + Math.cos(c.yaw) * q, t = X * d[0] + y * d[1] + Z * d[2], r = X * X + y * y + Z * Z - t * t; if (r < 0.72) { const at = t - Math.sqrt(0.72 - r); if (at > 0 && at < far) far = at; } } }
  return far;
}

/* ---------- Finding guns ---------- */
function rackUp() { walls = W.racks.map((r, n) => { const M = trs(r.x, r.y + 1.55, r.z, r.yaw); return { n, id: r.id, M, x: M[12] + M[8], y: r.y, z: M[14] + M[10] }; }); }
function stepGoods(dt) {
  stepChests(dt); stepShops(dt); nearLoot = null; for (const o of loot) if (o.wait > 0) o.wait -= dt; if (me.driving || !net.alive) { nearChest = nearWall = null; return; } let close = 2.1;
  for (const o of loot) {
    const d = hypot(o.x - me.x, o.z - me.z); if (d > close || Math.abs(o.y - me.y) > 2 || o.wait > 0 || o.by && o.by !== net.id) continue; const mine = me.arms[placeOf(o.id)];
    if (mine && mine.id === o.id) { const S = ARMS[o.id]; if (S && o.ammo !== undefined && mine.spare < (S.spare ?? S.mag * 8)) { o.wait = 1; ask({ t: 'take', k: o.k }); } continue; } close = d; nearLoot = o;       // more of the same is picked up as you go past
  }
}
const lack = n => me.cash < n ? `, ${(n - me.cash).toLocaleString()} short` : '';
function largePrompt() {
  if (me.driving) return car?.fuse ? 'Press E to bail out!' : ''; if (nearLoot) { const mine = me.arms[placeOf(nearLoot.id)]; return `E to ${mine && mine.id !== 'sidearm' ? `swap your ${ITEM(mine.id).name} for` : 'take'} the ${ITEM(nearLoot.id).name}`; }
  if (nearWall) { const cost = costOf(nearWall.id), own = has(nearWall.id); return `E to ${own ? 'refill' : cost ? 'buy' : 'take'} the ${ARMS[nearWall.id].name}${cost ? ` (${cost.toLocaleString()}${lack(cost)})` : ''}`; }
  if (nearChest) { const n = nearChest.golden ? FIND.golden : FIND.chest; return `E to open the ${nearChest.golden ? 'golden ' : ''}chest (${n.toLocaleString()}${lack(n)})`; }
  return nearCar() ? `E to drive the ${MODELS[car.id].name}` : '';
}
function largeKey() {                                    // E
  if (me.driving) { if (car.ground || car.fuse) ask({ t: 'car', n: -1 }); }
  else if (nearLoot) ask({ t: 'take', k: nearLoot.k }); else if (nearWall) { if (costOf(nearWall.id) > me.cash) sound.empty(); else ask({ t: 'wall', n: nearWall.n }); }
  else if (nearChest) { if (me.cash < (nearChest.golden ? FIND.golden : FIND.chest)) sound.empty(); else ask({ t: 'open', n: nearChest.n }); } else if (nearCar()) ask({ t: 'car', n: car.n }); else return false; return true;
}
