/* Driving, damage and knocking things over */
'use strict';

const makeCar = o => { const y = o.deck ? o.deck.y - o.down : terrain(o.x, o.z); return { kit: kitAt(o.id, o.x, o.z), x0: Math.abs(o.x * 3.7 + o.z), ...o, y, hp: MODELS[o.id].hp * config.carHealth, fuse: 0, vx: 0, vy: 0, vz: 0, pitch: 0, roll: 0, lean: 0, steer: 0, wheel: 0, flip: 0, flipTo: 0, pop: 0, spun: 0, boost: 0, nos: 1, nosAt: -9, juice: 0, dry: false, gear: 0, revs: 0.22, bangs: 0, bangAt: 0, flameAt: -9,
  ground: true, trickAt: -9, hitAt: -9, gas: 0, brake: false, sliding: 0, drift: 0, lock: 0, yawV: 0, push: 0, trail: 0, marks: {}, load: 1, sag: 0, dive: 0, diveV: 0, leanV: 0, camY: y, tar: onRoad(o.x, o.z) ? 1 : 0 }; };
// Tarmac under this spot? The whole city's paved, bar the grass in its parks
const onRoad = (x, z) => inTown(x, z) ? !W.parks.some(p => Math.abs(x - p.x) < p.r && Math.abs(z - p.z) < p.r) : W.roads.gap(x, z) < ROAD + 0.4;

/* ---------- The Corvette ---------- */
const carReach = () => !car ? 1e9 : hypot(car.x - me.x, car.z - me.z);
const nearCar = () => !me.driving && car && !car.fuse && seatBy() && carReach() < 3.6 && Math.abs(me.y - car.y) < 2;
// Position relative to the car: along it, and across it
function carLocal(x, z, o = car) {
  const a = Math.cos(o.yaw), b = Math.sin(o.yaw), dx = x - o.x, dz = z - o.z;
  return { a, b, along: dx * b + dz * a, across: dx * a - dz * b };
}
function pushFromCar(o, r) {
  let touched = false;
  for (const k of cars) {
    if (Math.abs(o.x - k.x) > 3.6 + r || Math.abs(o.z - k.z) > 3.6 + r || o.y > k.y + 1.1 || k.y > o.y + 1.6) continue;
    const l = carLocal(o.x, o.z, k), px = 0.93 + r - Math.abs(l.across), pz = MODELS[k.id].len + r - Math.abs(l.along);
    if (px <= 0 || pz <= 0) continue;
    touched = true;
    if (px < pz) { const q = px * (Math.sign(l.across) || 1); o.x += l.a * q; o.z -= l.b * q; }
    else { const q = pz * (Math.sign(l.along) || 1); o.x += l.b * q; o.z += l.a * q; }
  }
  return touched;
}
// Vehicles take damage, smoke, catch fire, and then go up with everything near them
let wrecks = [];
function hurtCar(c, amount, fx = c.x, fz = c.z, fuse = 2.2) {
  if (c.fuse > 0 || amount <= 0) return; if (W.mp || guest) { if (c.n === net?.seat) { if (!me.gunner || !c.by) net.dent += amount; } else if (guest) c.dent = (c.dent || 0) + amount; return; }        // the server decides what that did
  const mine = c === car && me.driving;
  c.hp -= amount; c.hurtAt = clock;
  const d = hypot(fx - c.x, fz - c.z) || 1; puff(c.x + (fx - c.x) / d, c.y + 0.6, c.z + (fz - c.z) / d, 6, 4, [1, 0.62, 0.2], 1, 0.035);
  if (mine) { shake = Math.max(shake, clamp(amount / 60, 0.12, 0.6)); if (clock - (c.clangAt ?? -9) > 0.15) { c.clangAt = clock; sound.crash(clamp(amount / 60, 0.15, 0.7)); } }
  if (c.hp > 0) return;
  c.hp = 0; c.fuse = fuse;
  if (mine) { pop("It's going to blow! Press E to bail out"); sound.lock(); }
}
const CAR_BOMB = { reach: 12, dmg: 1500, hurt: 60, label: 'Car bomb', big: true };
function boom(c) {
  if (W.mp || guest) { c.fuse = 0.2; return; }
  const mine = c === car && me.driving, y = c.y + 0.7;
  cars.splice(cars.indexOf(c), 1);
  if (mine) { me.driving = false; Object.assign(me, { x: c.x, y: c.y + 1.2, z: c.z, vx: c.vx * 0.4, vy: 12, vz: c.vz * 0.4, ground: false, off: 1 }); me.eyeY = me.y; }
  if (c === car) { if (!cars.length) cars.push(makeCar({ ...W.parked })); car = cars[0]; }
  wrecks.push({ ...c, hp: 0, fuse: 0, wreck: true, paint: ['burnt', 0.035, 0.03, 0.03], t: 0, vy: 9.5, vx: c.vx * 0.4 + rand(-2, 2), vz: c.vz * 0.4 + rand(-2, 2), spin: rand(3.5, 6) * (Math.random() < 0.5 ? -1 : 1), flipTo: 0, boost: 0, brake: false });
  puff(c.x, y, c.z, 70, 17, [1, 0.5, 0.1], 1, 0.3); puff(c.x, y, c.z, 40, 12, [1, 0.8, 0.3], 1, 0.22); puff(c.x, y + 1, c.z, 60, 8, [0.1, 0.09, 0.09], 0, 0.4); puff(c.x, y, c.z, 24, 15, c.paint.slice(1), 0, 0.12);
  flares.push({ x: c.x, y, z: c.z, t: 0 });
  const far = hypot(me.x - c.x, me.z - c.z); shake = Math.max(shake, clamp(1.8 - far / 40, 0, 1.4)); sound.boom(clamp(1.2 - far / 120, 0.15, 1));
  blast(c.x, y, c.z, CAR_BOMB);
  if (cars.length < 8 && mode === 'playing') deliver();
}
function stepBurning(dt) {
  for (const c of [...cars]) {
    const k = c.hp / (MODELS[c.id].hp * config.carHealth); if (k >= 0.55 && !c.fuse) continue;
    const s = Math.sin(c.yaw), q = Math.cos(c.yaw), at = [c.x + s * 1.5 + q * rand(-0.5, 0.5), c.y + 0.85, c.z + q * 1.5 - s * rand(-0.5, 0.5)];
    if (Math.random() < dt * (k < 0.25 ? 26 : 11)) puff(...at, 1, 1, k < 0.25 ? [0.12, 0.11, 0.11] : [0.45, 0.45, 0.47], 0, 0.22);
    if (k < 0.25 && Math.random() < dt * (c.fuse ? 90 : 24)) puff(...at, 1, 1.6, [1, rand(0.3, 0.7), 0.1], 1, c.fuse ? 0.2 : 0.12);
    if (!c.fuse) continue;
    if (c === car && me.driving && Math.floor(c.fuse / 0.3) !== Math.floor((c.fuse - dt) / 0.3)) sound.lock();
    if ((c.fuse -= dt) <= 0) { c.fuse = 0; boom(c); if (mode !== 'playing') return; }
  }
  for (const w of wrecks) {
    w.t += dt; w.vy -= W.gravity * dt; w.x += w.vx * dt; w.z += w.vz * dt; w.y += w.vy * dt;
    const g = floorAt(w.x, w.z, w.y);
    if (w.y <= g) { if (w.vy < -5) { sound.crash(0.8); puff(w.x, g + 0.2, w.z, 24, 6); } w.y = g; w.vy = w.vy < -5 ? -w.vy * 0.25 : 0; w.vx *= 0.4; w.vz *= 0.4; w.spin = 0; }
    if (w.spin) w.flip += w.spin * dt; else w.flip += (Math.round(w.flip / Math.PI) * Math.PI - w.flip) * Math.min(1, dt * 7);
    if (w.t < 10 && Math.random() < dt * 30) { puff(w.x + rand(-0.8, 0.8), w.y + 0.7, w.z + rand(-0.8, 0.8), 1, 1.5, [1, rand(0.3, 0.6), 0.1], 1, 0.16); if (Math.random() < 0.5) puff(w.x, w.y + 1.2, w.z, 1, 1, [0.1, 0.1, 0.1], 0, 0.28); }
  }
  wrecks = wrecks.filter(w => w.t < 15);
  for (const q of flares) q.t += dt; flares = flares.filter(q => q.t < 0.45);
}
let flares = [];
// Bullets that pass through a parked car do it no good at all
function shootCars(o, d, far, dmg) {
  shootSpikes(o, d, far, dmg);
  for (const c of cars) {
    if (c === car && me.driving) continue; const cx = c.x - o[0], cy = c.y + 0.55 - o[1], cz = c.z - o[2]; if (cx * d[0] + cy * d[1] + cz * d[2] < -3) continue;
    for (const q of [1.3, 0, -1.3]) {
      const x = cx + Math.sin(c.yaw) * q, z = cz + Math.cos(c.yaw) * q, t = x * d[0] + cy * d[1] + z * d[2];
      if (t < 0 || t > far + 1 || hypot(x - d[0] * t, cy - d[1] * t, z - d[2] * t) > 0.85) continue;
      hurtCar(c, dmg, o[0], o[2], 1); hitMark(false); break;
    }
  }
}
// `car` is the one you're in, or else the nearest. The rest only need moving if something set them going.
function stepCars(dt) {
  stepProps(dt); stepBurning(dt); if (mode !== 'playing' || !car) return;
  if (!me.driving) for (const o of cars) if (hypot(o.x - me.x, o.z - me.z) < carReach()) car = o;
  const mine = car, driving = me.driving;
  me.driving = false;
  for (const o of cars) if (o !== mine && (!o.ground || Math.abs(o.vx) + Math.abs(o.vz) > 0.05 || Math.abs(o.flip) > 0.01)) { car = o; stepCar(dt); }
  car = mine; me.driving = driving; stepCar(dt);
  for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) {      // bumping into each other
    const a = cars[i], b = cars[j];
    if (Math.abs(a.x - b.x) > 5 || Math.abs(a.z - b.z) > 5 || Math.abs(a.y - b.y) > 1.2) continue;
    for (const p of [1.2, 0, -1.2]) for (const q of [1.2, 0, -1.2]) {
      const dx = b.x + Math.sin(b.yaw) * q - a.x - Math.sin(a.yaw) * p, dz = b.z + Math.cos(b.yaw) * q - a.z - Math.cos(a.yaw) * p, d = hypot(dx, dz) || 0.01, over = 1.8 - d;
      if (over <= 0) continue;
      const nx = dx / d, nz = dz / d, into = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
      a.x -= nx * over / 2; a.z -= nz * over / 2; b.x += nx * over / 2; b.z += nz * over / 2;
      if (into <= 0) continue;
      a.vx -= nx * into * 0.6; a.vz -= nz * into * 0.6; b.vx += nx * into * 0.6; b.vz += nz * into * 0.6;
      a.yaw += (nx * Math.cos(a.yaw) - nz * Math.sin(a.yaw)) * p * into * 0.006; b.yaw -= (nx * Math.cos(b.yaw) - nz * Math.sin(b.yaw)) * q * into * 0.012;
      if (into > 3 && clock - mine.hitAt > 0.25) { mine.hitAt = clock; sound.crash(clamp(into / 18, 0.2, 1)); shake = Math.max(shake, clamp(into / 30, 0, 0.7)); puff((a.x + b.x) / 2, a.y + 0.6, (a.z + b.z) / 2, 14, 6, [1, 0.62, 0.2], 1, 0.035); }
    }
  }
}

function useCar() {
  if (guest) { if (me.driving ? car.ground || car.fuse : nearCar()) ask(me.driving ? { t: 'car', n: -1 } : { t: 'car', n: car.n, gun: seatBy() === 'gun' }); return; }        // the server says who's in what
  if (me.driving) {
    if (!car.ground && !car.fuse) return;                // not while upside down, unless it's that or the fireball
    me.driving = false; gun.trigger = gun.want = false; sound.door();
    me.x = car.x + Math.cos(car.yaw) * 1.5; me.z = car.z - Math.sin(car.yaw) * 1.5;      // out of the driver's side
    unstick(me, 0.4, car.y);
    me.y = floorAt(me.x, me.z, car.y + 0.5); me.vx = car.vx * 0.5; me.vz = car.vz * 0.5; me.vy = 0;
  } else if (nearCar()) {
    sit(seatBy() === 'gun');
    sound.door(); hiss(300, 90, 0.5, 0.5);
  }
}

function kickflip() {
  const dir = keys.has('KeyD') || keys.has('ArrowRight') ? -1 : 1;
  if (car.ground) {
    car.vy = Math.max(car.vy, 0) + config.carJump; car.ground = false; car.y += 0.05;
    car.flip = 0; car.flipTo = dir * TAU; car.pop = 1; car.spun = 0;
    sound.pop();
    for (const s of [-1, 1]) puff(car.x - Math.sin(car.yaw) * 1.4 + s * 0.8, car.y + 0.1, car.z - Math.cos(car.yaw) * 1.4, 8, 3.5);
  } else if (!car.flipTo) { car.flip = 0; car.flipTo = dir * TAU; sound.pop(); }          // off a ramp
  else if (Math.abs(car.flipTo) < TAU * 2.9) { car.flipTo += Math.sign(car.flipTo) * TAU; sound.pop(); }     // go again: needs more air
}

function touchDown(speed) {
  const flips = Math.round(Math.abs(car.flipTo) / TAU), clean = Math.abs(car.flipTo - car.flip) < 0.9, turns = Math.round(Math.abs(car.spun) / Math.PI) * 180;
  if (-speed > 4) {
    if (MODELS[car.id].low > 0.1) for (const e of [1.9, -1.9]) puff(car.x + Math.sin(car.yaw) * e, car.y + 0.12, car.z + Math.cos(car.yaw) * e, 9, 6, [1, 0.62, 0.2], 1, 0.035);       // no ground clearance: it scrapes
    puff(car.x, car.y + 0.1, car.z, 26, 5); if (carReach() < 60) { sound.flump(1); shake = Math.max(shake, 0.4); }
  }
  if (flips && clean) {
    const name = `${turns >= 180 ? turns + ' ' : ''}${['', 'double ', 'triple '][flips - 1]}${car.flipTo > 0 ? 'kickflip' : 'heelflip'}`;
    const points = hypot(car.vx, car.vz) > 5 ? earn((150 * flips * flips + turns / 2) * tipsy()) : 0;       // no points for standing still
    car.trickAt = clock; sound.trick();
    pop((points ? underInfluence() : '') + name[0].toUpperCase() + name.slice(1) + (points ? ` +${points}` : ''), 'gold');
  } else if (flips) {
    car.vx *= 0.35; car.vz *= 0.35; shake = 0.8; sound.crash(1); pop('Bailed'); hurtCar(car, 30);
    puff(car.x, car.y + 0.6, car.z, 20, 5, car.paint.slice(1), 0, 0.06);
  }
  car.flip -= Math.round(car.flip / TAU) * TAU; car.flipTo = 0; car.spun = 0;
}

// Called before the car is stopped by anything: if it's going fast enough, what's in the way goes over instead
function ram(on) {
  const v = hypot(car.vx, car.vz); if (v < 2.5) return;
  const M = MODELS[car.id], dx = car.vx / v, dz = car.vz / v, seen = [];
  for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const set = propCells.get(propCell(car.x + i * 16, car.z + j * 16)); if (set && !seen.includes(set)) seen.push(set); }
  for (const set of seen) for (const p of [...set]) {
    const K = PROPS[p.kind];
    if (v < K.need || clock - (p.hitAt ?? -9) < 0.5 || car.y > p.y + p.h - 0.25 || car.y + 1.2 < p.y) continue;
    let hit = false;                                     // the same three circles down the car that bump into other cars, a touch bigger
    for (const e of [M.len - 0.85, 0, 0.85 - M.len]) {
      const x = car.x + Math.sin(car.yaw) * e, z = car.z + Math.cos(car.yaw) * e, ox = p.box ? Math.max(0, Math.abs(p.x - x) - p.hx) * Math.sign(p.x - x) : p.x - x, oz = p.box ? Math.max(0, Math.abs(p.z - z) - p.hz) * Math.sign(p.z - z) : p.z - z;
      if (hypot(ox, oz) < 1.12 + (p.box ? 0 : p.r) && (p.x - x) * dx + (p.z - z) * dz > -0.2) { hit = true; break; }
    }
    if (hit) knock(p, v, dx, dz, on);
  }
}
function knock(p, v, dx, dz, on) {
  const K = PROPS[p.kind], first = !p.hit; if (first && (W.mp || guest) && car.n === net?.seat) ask({ t: 'fell', i: props.indexOf(p) }); const col = scenery[p.from], s = Math.sin(car.yaw), c = Math.cos(car.yaw), side = (p.x - car.x) * c - (p.z - car.z) * s;
  const out = (Math.abs(side) < 0.15 ? (p.from % 2 ? 0.5 : -0.5) : clamp(side, -1.2, 1.2)) * (p.kind === 'tree' || p.kind === 'post' ? 0.75 : 0.3), l0 = hypot(dx + c * out, dz - s * out);       // it goes off to whichever side you clipped it
  [dx, dz] = [(dx + c * out) / l0, (dz - s * out) / l0]; p.hitAt = clock;
  if (!p.live) {
    if (tumbling.length > 45) land(tumbling[0]);
    p.live = true; p.age = 0; tumbling.push(p); propCells.get(p.cell).delete(p);
    if (first) {
      p.hit = true; p.th = 0;
      if (p.solid) { for (const list of squares.values()) { const i = list.indexOf(p.solid); if (i >= 0) list.splice(i, 1); } solids.splice(solids.indexOf(p.solid), 1); }
      for (let i = p.from; i < p.to; i++) {              // walls are sunk into the ground: cut them off at the surface
        const m = scenery[i][1]; if (scenery[i][0] !== 'box' || m[4] || m[6] || m[13] - m[5] / 2 > p.y - 0.4) continue;
        const top = m[13] + m[5] / 2, low = p.y - 0.1; scenery[i][1] = m.map((q, k) => k === 5 ? top - low : k === 13 ? (top + low) / 2 : q);
      }
    }
    // Its own frame of reference: middle, half its height, and how thick it is in the direction it'll fall
    p.base = scenery.slice(p.from, p.to).map(q => q[1]); p.c0 = first ? [p.x, p.y + p.h / 2, p.z] : [p.x, p.cy, p.z]; p.cx = p.x; p.cy = p.c0[1]; p.cz = p.z; p.spun = 0;
    if (first) { p.H = p.h / 2; p.R = p.box ? Math.abs(dx) * p.hx + Math.abs(dz) * p.hz : clamp(p.r, p.h * 0.06, p.h); }
    else { const lying = Math.abs(Math.sin(p.th)) > 0.5; if (lying) { const along = Math.abs(Math.cos(Math.atan2(dx, dz) - p.lies)), t = p.H; p.H = p.R; p.R = lerp(p.R, t, along); } p.th = 0; }      // something long rolls when hit from the side
    p.ax = dz; p.az = -dx;                               // the axis it goes over
    for (let i = p.from; i < p.to; i++) patch(i, null);
  }
  const kick = v * K.go * rand(0.9, 1.15), aside = p.kind === 'tree' || p.kind === 'post' ? Math.sign(out) * Math.min(10, v * 0.42) : 0;       // tall things get swept aside, or they'd land on the camera
  p.vx = dx * kick + c * (side * v * 0.06 + aside); p.vz = dz * kick - s * (side * v * 0.06 + aside); p.vy = K.up * clamp(v / 18, 0.4, 1.6); p.turn = clamp(side, -1, 1) * rand(0.6, 1.6) * Math.min(1, v / 20);
  p.om = clamp(v / (p.H + p.R) * (p.H > p.R ? 0.5 : 0.28), 0.6, 9);
  const keep = 1 - K.weight / MODELS[car.id].mass * (first ? 1 : 0.4); car.vx *= keep; car.vz *= keep; car.yawV += side * K.weight * -1.2;
  const g = clamp(K.weight * 2 + v / 60, 0.2, 1);
  puff(p.x, p.y + 0.7, p.z, Math.round(8 + 14 * g), 4 + v * 0.1, [col[2], col[3], col[4]], 0, 0.1); puff(p.x, p.y + 0.2, p.z, 8, 3);
  if (carReach() < 60 && clock - (car.smashAt ?? -9) > 0.07) { car.smashAt = clock; sound.crash(g * 0.8); if (p.kind === 'tree') sound.snap(g); else if (K.jet || p.kind === 'post' || p.kind === 'light') sound.clank(); if (on) shake = Math.max(shake, g * 0.45); }
  if (on && first && K.weight > 0.3) hurtCar(car, K.weight * v * 0.55, p.x, p.z);
  if (first && K.jet) spouts.push({ x: p.x, y: p.y, z: p.z, t: 0 });
}
const tilt = p => { const n = Math.cos(p.th), s = Math.sin(p.th), t = 1 - n, x = p.ax, z = p.az, a = Math.cos(p.spun), b = Math.sin(p.spun);       // over about a level axis, then round
  return mul([a, 0, -b, 0, 0, 1, 0, 0, b, 0, a, 0, p.cx, p.cy, p.cz, 1], mul([t * x * x + n, s * z, t * x * z, 0, -s * z, n, s * x, 0, t * x * z, -s * x, t * z * z + n, 0, 0, 0, 0, 1], trs(-p.c0[0], -p.c0[1], -p.c0[2]))); };
// Lying still: put it back into the scenery where it ended up. It can be hit again
function land(p) {
  const G = tilt(p); tumbling.splice(tumbling.indexOf(p), 1); p.live = false;
  for (let i = p.from; i < p.to; i++) { scenery[i][1] = mul(G, p.base[i - p.from]); patch(i, scenery[i][1]); }
  p.x = p.cx; p.z = p.cz; p.box = false; const lying = Math.abs(Math.sin(p.th)) > 0.5; p.lies = Math.atan2(-p.az, p.ax) + p.spun; p.r = Math.min(1.1, Math.max(p.H, p.R)); p.h = 2 * (lying ? p.R : p.H); p.y = p.cy - p.h / 2; p.base = null; file(p);
}
function stepProps(dt) {
  for (const p of [...tumbling]) {
    p.age += dt; p.vy -= 16 * dt;
    const x = p.cx + p.vx * dt, z = p.cz + p.vz * dt, drag = Math.exp(-PROPS[p.kind].drag * 0.12 * dt);
    if (hypot(x, z) > W.arena + 3 || around(x, z).some(s => p.cy < s.h && !(p.cy < s.lo) && (s.box ? Math.abs(x - s.x) < s.hx && Math.abs(z - s.z) < s.hz : hypot(x - s.x, z - s.z) < s.r))) { p.vx *= -0.25; p.vz *= -0.25; }
    else { p.cx = x; p.cz = z; }
    p.vx *= drag; p.vz *= drag; p.cy += p.vy * dt;
    const n = Math.cos(p.th), s = Math.sin(p.th), floor = terrain(p.cx, p.cz) + p.H * Math.abs(n) + p.R * Math.abs(s);
    if (p.cy <= floor) {                                 // touching: gravity tips it on to its nearest flat side, and it scrapes to a stop
      if (p.vy < -5) { puff(p.cx, floor - p.H * Math.abs(n), p.cz, 10, 3); if (hypot(p.cx - me.x, p.cz - me.z) < 45) sound.flump(clamp(-p.vy / 14, 0.2, 0.8)); }
      p.cy = floor; p.vy = p.vy < -4 ? -p.vy * 0.22 : 0;
      const slope = -p.H * s * Math.sign(n || 1) + p.R * n * Math.sign(s || 1), flat = Math.round(p.th / (Math.PI / 2)) * Math.PI / 2;
      p.om += -slope * 16 / ((p.H * p.H + p.R * p.R) * 1.35 + 0.05) * dt;
      const v = hypot(p.vx, p.vz), k = Math.max(0, 1 - PROPS[p.kind].drag * dt / (v || 1)); p.vx *= k; p.vz *= k; p.turn *= Math.exp(-2.5 * dt); p.om *= Math.exp(-0.7 * dt);
      const next = p.th + p.om * dt;
      if (Math.sign(p.th - flat) !== Math.sign(next - flat) && p.age > 0.1) {                 // slaps down flat: most of the tumble goes out of it
        if (Math.abs(p.om) > 1.6 && p.H + p.R > 1.2) { const e = Math.max(p.H, p.R); puff(p.cx + p.az * -e * 0.5, terrain(p.cx, p.cz) + 0.2, p.cz + p.ax * e * 0.5, 14, 3.5); if (hypot(p.cx - me.x, p.cz - me.z) < 45) sound.flump(clamp((p.H + p.R) / 5, 0.25, 0.9)); }
        p.om *= 0.45;
      }
      if ((v < 0.4 && Math.abs(p.om) < 0.5 && Math.abs(p.th - flat) < 0.09) || p.age > 7) { p.th = flat; p.cy = terrain(p.cx, p.cz) + (Math.abs(Math.sin(flat)) > 0.5 ? p.R : p.H); land(p); continue; }
    }
    p.th += p.om * dt; p.spun += p.turn * dt;
  }
  for (const q of spouts) {                              // a snapped-off hydrant
    q.t += dt; if (q.t > 9 || bits.length > 520 || hypot(q.x - me.x, q.z - me.z) > 70) continue;
    const k = Math.min(1, (9 - q.t) / 2); if (Math.random() < dt * 110) bits.push({ x: q.x, y: q.y + 0.2, z: q.z, vx: rand(-1, 1), vy: rand(9, 12) * k, vz: rand(-1, 1), r: rand(0.07, 0.16), t: 0, life: rand(1.2, 2), color: [0.62, 0.8, 0.95], glow: 0.15 });
  }
  spouts = spouts.filter(q => q.t < 9);
}
function drawProps(L, inView) {
  for (const p of tumbling) {
    if (!inView(p.cx, p.cy, p.cz, p.H + p.R + 1.5)) continue;
    const G = tilt(p); for (let i = p.from; i < p.to; i++) { const q = scenery[i]; L[q[0]].add(mul(G, p.base[i - p.from]), q[2], q[3], q[4], q[5]); }
  }
}
// Where the exhausts come out: x, y, z of the end of each pipe, how wide it is, which way it's turned out, and 1 if it points up. Every pipe that's drawn
// notes its own end in M.tips, so the flames always match the car. The guess is only for a car that hasn't been seen close up yet
const exhausts = M => M.tips || [[-0.5, 0.33, -M.len, 0.07, 0], [0.5, 0.33, -M.len, 0.07, 0]];
function stepCar(dt) {
  const on = me.driving && !me.gunner && mode === 'playing', has = (...k) => k.some(c => keys.has(c));
  let gas = on ? has('KeyW', 'ArrowUp') - has('KeyS', 'ArrowDown') : 0; const turn = on ? has('KeyD', 'ArrowRight') - has('KeyA', 'ArrowLeft') : 0;
  const hand = on ? has('KeyC') : false;
  // Nitrous: a four-second bottle that tops itself up once you leave it alone. Shift puts your foot down as well.
  // Run it dry and it needs a quarter of a bottle, and a fresh press, before it will fire again
  const press = on && has('ShiftLeft', 'ShiftRight'), spray = press && config.nitrous > 0 && gas >= 0 && !car.dry && car.nos > 0 && !(hand && hypot(car.vx, car.vz) < 4);
  if (spray) {
    if (clock - car.nosAt > 0.15) { sound.nitrous(); shake = Math.max(shake, 0.12); }
    gas = 1; car.nosAt = clock; car.nos -= dt / 4; if (car.nos <= 0) { car.nos = 0; car.dry = true; }
  } else { if (clock - car.nosAt > 1.2) car.nos = Math.min(1, car.nos + dt / 12); if (car.dry && !press && car.nos > 0.25) car.dry = false; }
  car.juice += ((spray ? 1 : 0) - car.juice) * Math.min(1, dt * (spray ? 12 : 7)); const juice = car.juice * config.nitrous;
  car.gas = gas; 
  const sauce = on ? me.drunk : 0, veer = car.ground && hypot(car.vx, car.vz) > 4 ? sauce * (Math.sin(clock * 1.1) + Math.sin(clock * 2.3 + 1)) * 0.34 : 0;
  car.steer += (clamp(turn + veer, -1.2, 1.2) - car.steer) * Math.min(1, dt * lerp(lerp(7, 4.5, car.drift), 2, sauce));       // slow hands, wandering car
  let s = Math.sin(car.yaw), c = Math.cos(car.yaw), fwd = car.vx * s + car.vz * c;
  car.brake = hand || (gas < 0 && fwd > 1);
  const M = MODELS[car.id];
  car.tar += ((onRoad(car.x, car.z) || rampAt(car.x, car.z) || parkAt(car.x, car.z) ? 1 : 0) - car.tar) * Math.min(1, dt * 7);
  const v0 = hypot(car.vx, car.vz), launch = hand && gas > 0 && car.ground && Math.abs(fwd) < 4 && Math.abs(turn) < 0.5;       // C and W together at a standstill: sit there and build boost
  const gear = gearAt(v0), up = gear > car.gear && gas > 0; car.gear = gear;
  car.revs = launch ? Math.min(1, car.revs + dt * 1.6) : car.ground ? revsAt(v0, gear) : gas ? 0.95 : 0.4;
  const heard = on || (!me.driving && carReach() < 40), was = car.boost;
  const bang = (n, wait) => { if (!M.diesel) { car.bangs = Math.max(car.bangs, n); car.bangAt = clock + wait; } };
  if (M.turbo) {
    // Exhaust gas spins it up: nothing much at first, then it runs away. Lifting off dumps the lot, and changing up costs a little
    const want = gas > 0 ? clamp(0.3 + car.revs * 1.15, 0, 1) : 0;
    car.boost = car.boost < want ? Math.min(want, car.boost + dt * (0.3 + 1.7 * car.boost) / M.turbo[0] * (1 + 2 * juice)) : Math.max(want, car.boost - dt * (gas > 0 ? 0.5 : 4.5));
    if (gas <= 0 && !car.dumped && was > 0.45) { car.dumped = true; if (heard) sound.dump(was, M.kit === 'super' ? 0 : 1, M.turbo[0]); }
    if (gas > 0) { car.dumped = false; if (up && was > 0.6) { car.boost *= 0.78; if (heard) sound.dump(0.6 * was, M.kit === 'super' ? 0 : 2, M.turbo[0]); } }
  } else if (M.blower) car.boost += ((gas > 0 ? 0.35 + 0.65 * car.revs : 0) - car.boost) * Math.min(1, dt * 14);       // geared to the crank: there as soon as you ask
  // Unburnt fuel going off in the exhaust: a volley when you lift after a good run, one on a hard change up
  if (gas <= 0 && car.loaded > 0.55) bang(M.kit === 'muscle' ? 6 : Math.round(2 + 4 * (M.turbo ? car.peak : 0.6)), 0.05);
  else if (up && car.loaded > 0.3 && gear > 1) bang(1, 0);
  car.loaded = gas > 0 ? Math.min(1, (car.loaded || 0) + dt * 0.9) : 0; car.peak = gas > 0 ? car.boost : 0;
  if (car.bangs > 0 && clock >= car.bangAt) {
    car.bangs--; car.bangAt = clock + rand(0.045, 0.17); car.flameAt = clock; car.flameBig = rand(0.55, 1.1); if (heard) sound.bang(car.flameBig * (M.kit === 'muscle' ? 1 : 0.75));
    for (const [x, y, z, , , up = 0] of exhausts(M)) puff(car.x + c * x + s * (z * (M.size || 1) - 0.12 * (1 - up)), car.y + y - M.low + up * 0.12, car.z - s * x + c * (z * (M.size || 1) - 0.12 * (1 - up)), exhausts(M).length > 2 ? 2 : 4, 2.2, [1, rand(0.3, 0.6), 0.08], 1, 0.07);
  }
  { const deep = car.ground ? wetAt(car.x, car.z) : 0; car.ice = (car.ice || 0) + ((car.ground && iceAt(car.x, car.z) ? 1 : 0) - (car.ice || 0)) * Math.min(1, dt * 6);
    if (deep > 0.1) { const slow = Math.exp(-Math.min(1, deep) * 1.6 * dt); car.vx *= slow; car.vz *= slow; if (v0 > 4 && Math.random() < dt * 50) puff(car.x + rand(-1, 1), car.y + deep, car.z + rand(-1, 1), 4, 4.5, [0.75, 0.9, 0.95], 0, 0.1); }        // through the shallows
    if (on && pumpsAt(car.x, car.z) && v0 < 5 && car.hp > 0 && !car.fuse) { const most = MODELS[car.id].hp * config.carHealth, hurt = car.hp < most || car.nos < 1; if (hurt) { car.hp = Math.min(most, car.hp + most * 0.3 * dt); car.nos = Math.min(1, car.nos + dt * 0.5); car.dry = false; if (car.hp >= most && car.nos >= 1) { pop('Fixed and full', 'gold'); sound.shift(); } } } }       // pull in for repairs
  const slick = lerp(1, 0.45, car.ice), tar = lerp(car.tar, 1, M.dirt);                   // how much like tarmac it feels: rally cars hardly notice the difference
  const push = M.turbo ? lerp(0.74, 1 + M.turbo[1], car.boost) : M.blower ? 1 + M.blower[0] * car.boost : 1, top = config.topSpeed * M.top * (1 + 0.06 * car.boost) * lerp(1, 1.05, tar) * (1 + 0.24 * juice);
  const shove = config.engine * M.power * push * (1 + 0.85 * juice) * lerp(lerp(0.94, 1.12, car.tar), 1.1, M.dirt) * (M.diesel ? lerp(1.7, 1, clamp(fwd / 14, 0, 1)) : 1) * (launch ? 0.04 : 1);       // the diesel is all torque and no top end
  if (M.diesel && on && gas > 0 && Math.random() < dt * (car.boost < 0.9 ? 90 : 20)) puff(car.x - s * 2.1, car.y + 0.35, car.z - c * 2.1, 1, 1.6, [0.13, 0.13, 0.14], 0, 0.1);
  if (launch && Math.random() < dt * 60) for (const w of [-0.8, 0.8]) puff(car.x - s * 1.4 + c * w, car.y + 0.2, car.z - c * 1.4 - s * w, 1, 1.8, [0.86, 0.87, 0.9], 0, rand(0.16, 0.3));

  if (car.ground) {
    const grade = [terrain(car.x + 0.5, car.z) - terrain(car.x - 0.5, car.z), terrain(car.x, car.z + 0.5) - terrain(car.x, car.z - 0.5)];
    const pull = gas > 0 ? shove * (fwd < 0 ? 1.6 : Math.max(0, 1 - (fwd / top) ** 2)) : gas < 0 ? (fwd > 0.5 ? -26 * lerp(0.82, 1.2, tar) / Math.sqrt(M.mass) : fwd > -9 ? -9 : 0) : 0;
    car.push += (pull - car.push) * Math.min(1, dt * (pull * car.push < 0 || !pull ? 14 : 6));        // the drivetrain takes a moment to load up
    const drive = car.push * lerp(1, 0.62, car.ice) * (gas > 0 ? (1 - (M.drive === '4WD' ? 0.12 : 0.3) * car.drift) * lerp({ '4WD': 1.12, FWD: 0.84, RWD: 0.9 }[M.drive], 1, clamp(fwd / 14, 0, 1)) : 1);                                        // and spinning tyres push less
    const L = clamp(car.load, 0.05, 1.25);                               // tyres only work as hard as they're pressed down: light over a crest, heavy in a dip
    car.vx += (s * drive * Math.min(1, L) - grade[0] * 13) * dt; car.vz += (c * drive * Math.min(1, L) - grade[1] * 13) * dt;
    // Turning. With grip, the tyres pull the car back in line. Hold a turn on the throttle at speed, or pull the
    // handbrake, and the tail lets go: then steering leans on how far sideways it hangs. The car has to be spun up and
    // caught again, so slides build, overshoot a touch and swing across like something that weighs a ton and a half.
    const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), slip = () => wrap(Math.atan2(car.vx, car.vz) - car.yaw);       // + = nose to the right of where it's going
    const speed = hypot(car.vx, car.vz), D = config.drift, steer = car.steer, loose = M.loose;
    let A = slip();
    const front = M.drive === 'FWD', ask = Math.abs(steer) > 0.45 && fwd > (hand ? 5 : front ? 16 : 9) && (hand || (loose > 0.3 && (front ? gas <= 0 : gas > 0))), able = D > 0 && fwd > 1 && speed > 4.5 && Math.abs(A) < 1.5;
    if (front && gas > 0 && !hand && car.drift > 0) car.drift = Math.max(0, car.drift - dt * 0.9);       // the front wheels drag it straight again
    if (able && ask) car.drift = Math.min(1, car.drift + dt * (hand ? 8 : (2.6 + 1.6 * loose) * lerp(1.6, 0.6, car.tar)));
    else if (!able || !(gas > 0 || hand) || (loose < 0.3 && !hand) || Math.abs(A) < 0.06) car.drift = Math.max(0, car.drift - dt * (able ? M.stay * lerp(0.75, 2, tar) : 6));       // lift off and it still slides a good way
    /* What's under the tyres: 1 on tarmac, 0 on the loose. Tarmac bites: more drive and shorter stops, the tail has to be
       provoked, a slide pulls round tighter and scrubs off speed, how far it hangs follows the power, and lifting off
       brings it back in line. On the loose it lets go early, runs wide, and keeps on going. */
    const kit = M.angle, bite = M.bite * lerp(1, 0.6, car.ice), k = car.drift, sticks = loose < 0.3 && !hand;
    let yawRate = steer * 2.5 * kit * M.turn * clamp(fwd / 7, -1, 1) * (hand ? 1.45 : 1) / (1 + Math.max(0, Math.abs(fwd) - 14) * 0.035);
    if (sticks) { const most = lerp(29, 40, tar) * bite / Math.max(8, speed); yawRate = clamp(yawRate, -most, most); }        // as hard as sticky tyres will pull, and no harder
    else if (!hand) { const most = lerp(20, 30, tar) * bite * (front && gas > 0 ? 0.72 : 1) / Math.max(7, speed); yawRate = clamp(yawRate, -most, most); }        // turn in too fast and the nose washes wide
    const mass = M.mass * config.carWeight;
    let spin = (-yawRate - car.yawV) * 5.5 / mass;           // rad/s^2 the tyres can put into turning the car
    if (k > 0) {
      const round = Math.min((1.4 - 0.25 * loose) * Math.abs(A) * clamp(22 / speed, 0.7, 1.5) * lerp(0.78, 1.25, tar) * bite, lerp(11.5, 19, tar) * bite / speed) * Math.sign(A) * k;       // tyres drag its path round, but only so hard
      const most = Math.min(1.2, (0.78 + 0.16 * loose) * M.hang * D * (hand ? 1.25 : 1)), idle = Math.abs(steer) < 0.25, power = gas > 0 ? 0.86 + 0.18 * (M.turbo || M.blower ? car.boost : 0.7) : 0.6, want = idle ? 0 : clamp(steer, -1, 1) * most * lerp(1.06, hand ? 1 : power, tar) * (front && gas > 0 && !hand ? 0.55 : 1);
      const w = (idle ? 1.7 : 2.5) * lerp(0.9, 1.1, tar) / Math.sqrt(mass), most2 = (hand ? 9.5 : 5) / mass;
      spin = lerp(spin, clamp(-w * w * (want - A) - 1.55 * w * (round + car.yawV), -most2, most2), k);
      const a = Math.atan2(car.vx, car.vz) - round * Math.min(1, L) * dt, v = speed * Math.exp(-M.scrub * lerp(0.8, 1.2, tar) * Math.abs(Math.sin(A)) * k * dt);
      car.vx = Math.sin(a) * v; car.vz = Math.cos(a) * v;
    }
    car.yawV += spin * L * dt; const turned = car.yawV;
    car.yaw += turned * dt;
    s = Math.sin(car.yaw); c = Math.cos(car.yaw);
    fwd = car.vx * s + car.vz * c;
    let side = car.vx * c - car.vz * s; const side0 = side;
    side *= Math.exp(-(hand ? 1.1 * slick : slick * M.grip * lerp(0.62, 1.35, tar) * (front && gas > 0 ? 1.7 : gas > 0 ? 0.6 : 0.75)) * (1 - k) ** 2 * L * dt);
    if (sticks && fwd > 3) fwd = Math.sqrt(fwd * fwd + (side0 * side0 - side * side) * 0.75);       // grip turns the car, it doesn't slow it
    fwd *= Math.exp(-(hand ? lerp(0.9, 0.35, k) : gas ? 0.05 : on ? 0.5 : me.driving ? 0.7 : 2.5) * dt);
    if (!gas && Math.abs(fwd) < 0.3) { fwd *= Math.exp(-12 * dt); side *= Math.exp(-12 * dt); }
    car.vx = s * fwd + c * side; car.vz = c * fwd - s * side;
    A = slip(); car.lock += (clamp(k > 0.3 && speed > 5 ? lerp(steer * 0.6, -A, k) : steer * lerp(M.lock, 0.32, clamp((speed - 4) / 22, 0, 1)), -M.lock, M.lock) - car.lock) * Math.min(1, dt * 10);       // front wheels point where it's going
    car.sliding = Math.abs(side);
    car.leanV += ((clamp((-turned * fwd * 0.0026 + A * k * 0.05) * M.soft, -0.11 * M.soft, 0.11 * M.soft) - car.lean) * 75 / M.soft - car.leanV * 8 / Math.sqrt(M.soft)) * dt;        // body roll, on springs: a beat behind, and a touch too far
  } else { car.vx += s * 7 * juice * dt; car.vz += c * 7 * juice * dt; car.yawV += (-car.steer * 2.6 - car.yawV) * Math.min(1, dt * 4); car.yaw += car.yawV * dt; car.spun -= car.yawV * dt; car.sliding = 0; car.lock += (car.steer - car.lock) * Math.min(1, dt * 10); }

  car.x += car.vx * dt; car.z += car.vz * dt;
  ram(on);
  // Two circles, nose and tail, against walls, trees and the edge of the arena
  const boards = rampAt(car.x, car.z), riding = boards && car.y > terrain(car.x, car.z) - 0.6 ? boards : null;
  for (const end of [1.25, -1.25]) {
    const q = { x: car.x + s * end, z: car.z + c * end, on: riding }, x = q.x, z = q.z;
    if (!unstick(q, 0.95, Math.max(car.y, floorAt(x, z, car.y + 0.3)), W.arena + 3, 1.2)) continue;
    const nx = q.x - x, nz = q.z - z, l = hypot(nx, nz);
    if (l < 1e-6) continue;
    car.x += nx; car.z += nz;
    const into = (car.vx * nx + car.vz * nz) / l;
    if (into >= 0) continue;
    car.vx -= nx / l * into * 1.25; car.vz -= nz / l * into * 1.25;
    if (into < -4 && clock - car.hitAt > 0.25) {
      car.hitAt = clock; car.yawV *= 0.4; const g = clamp(-into / 18, 0.2, 1);
      sound.crash(g); if (on) shake = Math.max(shake, g * 0.7);
      if (on && into < -11) hurtCar(car, (-into - 9) * 2.4, q.x - nx, q.z - nz);
      if (on && drunkLevel() && into < -7 && !W.mp) {
        const fine = Math.min(me.cash, 100 * drunkLevel()); me.cash -= fine; pop(fine ? `Drink driving fine -${fine}` : 'Drink driving crash');
        hurtMe(Math.round(g * 24 * (1 + drunkLevel())), q.x - nx, q.z - nz);
        if (mode !== 'playing') return;
      }
      puff(q.x - nx / l * 0.9, car.y + 0.6, q.z - nz / l * 0.9, 22 * g, 5);
    }
  }

  // Up and down: follow the ground, and leave it when it drops away faster than the car can fall
  const climb = () => clamp((terrain(car.x, car.z) - terrain(car.x - car.vx * 0.03, car.z - car.vz * 0.03)) / 0.03, -18, 17);     // slope just driven, so a lip throws you
  const floor = floorAt(car.x, car.z, car.y), raised = floor > terrain(car.x, car.z) + 0.05;
  /* The body rides on springs, with 13 cm of droop. In a dip they squash and the tyres bite; over a crest they stretch, the
     car goes light, and if the ground falls away faster than the car can, it's flying. `load` is how hard it sits: 1 at rest. */
  const DROOP = 0.13 * M.soft, BUMP = 0.09 * Math.min(1.5, M.soft);
  if (car.ground) {
    const rate = raised ? 0 : climb(), squash = DROOP - (car.y - floor), force = squash > 0 ? Math.max(0, W.gravity / DROOP * squash + 10 * (rate - car.vy)) : 0;
    car.vy += (force - W.gravity) * dt; car.y += car.vy * dt; car.load += (force / W.gravity - car.load) * Math.min(1, dt * 30);
    if (car.y < floor - BUMP) { car.y = floor - BUMP; car.vy = Math.max(car.vy, rate); }        // on the bump stops
    if (car.y - floor > DROOP + 0.19) { car.ground = false; car.spun = 0; car.load = 0; }
  } else {
    car.vy -= W.gravity * dt; car.y += car.vy * dt;
    if (car.y <= floor) { const v = car.vy; car.y = floor; car.ground = true; touchDown(v); if (on && config.drift > 0 && hypot(car.vx, car.vz) > 9) { const a = Math.abs(Math.atan2(car.vx * c - car.vz * s, car.vx * s + car.vz * c)); if (a > 0.12 && a < 1.5) car.drift = 1; } }       // land crooked and it slides on from there
  }

  const ease = 1 - Math.exp(-(car.ground ? 12 : 1.2) * dt), under = rampAt(car.x, car.z), at = (a, x) => { const X = car.x + s * a + c * x, Z = car.z + c * a - s * x; if (raised) { const y = floorAt(X, Z, car.y + 0.3); return Math.abs(y - floor) < 0.9 ? y : floor; } if (!under) return terrain(X, Z); const [u, v] = onRamp(under, X, Z); return u < -7 ? ground(X, Z) : deck(under, u, v); };        // half over the lip, it still sits on the boards
  car.sag = clamp(car.y - floor, -BUMP, 0.1 * M.soft); car.lean += car.leanV * dt; if (!car.ground) car.leanV -= (car.lean * 40 + car.leanV * 5) * dt;
  car.diveV += (((car.ground ? -clamp(car.push * 0.0028 * M.soft * Math.min(1, car.load), -0.065 * M.soft, 0.045 * M.soft) : 0) - car.dive) * 85 / M.soft - car.diveV * 8 / Math.sqrt(M.soft)) * dt; car.dive += car.diveV * dt;        // squats under power, dips its nose on the brakes
  const pitch = car.ground ? -Math.atan2(at(1.35, 0) - at(-1.35, 0), 2.7) : clamp(-car.vy * 0.02, -0.25, 0.3);
  car.pitch += (pitch - car.pitch) * ease;
  car.roll += ((car.ground ? Math.atan2(at(0, 0.8) - at(0, -0.8), 1.6) : 0) - car.roll) * ease;
  if (car.flipTo) { const step = TAU / config.flipTime * dt, d = car.flipTo - car.flip; car.flip += clamp(d, -step, step); }
  else car.flip *= Math.exp(-9 * dt);
  car.pop *= Math.exp(-5 * dt);
  const v = hypot(car.vx, car.vz);
  car.wheel += (car.ground ? fwd : fwd + gas * 14) / 0.335 * dt;
  { const lid = W.lid(car.x, car.z) - 1.8; if (car.y > lid) { car.y = lid; car.vy = Math.min(0, car.vy); } }
  car.camY += (car.y - car.camY) * (1 - Math.exp(-6 * dt));

  if (car.ground && !raised && v > 1.5 && (car.trail += v * dt) > 0.45) {
    car.trail = 0;
    for (const w of [-1, 1]) {
      const x = car.x - s * 1.34 + c * 0.8 * w, z = car.z - c * 1.34 - s * 0.8 * w;
      const y = terrain(x, z), from = car.marks[w], dx = from ? x - from.x : 9, dz = from ? z - from.z : 9, l = hypot(dx, dz);
      const hard = onRoad(x, z); if (l < 1.3 && (!hard || car.sliding > 2.5 || car.brake)) tracks.push({ hard, x: x - dx / 2, y: (y + from.y) / 2, z: z - dz / 2, yaw: Math.atan2(dx, dz), pitch: -Math.atan2(y - from.y, l), l });
      car.marks[w] = { x, y, z };
      if (!hard && (car.sliding > 3 || (gas > 0 && v < 12))) puff(x, terrain(x, z) + 0.15, z, 2, 3);
      if (gas > 0 && v < 10 && M.drive !== 'RWD') { const X = car.x + s * 1.3 + c * 0.8 * w, Z = car.z + c * 1.3 - s * 0.8 * w; puff(X, terrain(X, Z) + 0.15, Z, 2, 2.4, onRoad(X, Z) ? [0.86, 0.87, 0.9] : W.dust, 0, 0.13); }       // front wheels scrabbling
      if (car.drift > 0.4 && car.sliding > 3.5) { if (hard) puff(x, y + 0.25, z, 2, 1.8, [0.86, 0.87, 0.9], 0, rand(0.16, 0.3)); else puff(x, y + 0.2, z, 2, 2.6, W.dust, 0, rand(0.12, 0.26)); }       // tyre smoke
    }
    if (tracks.length > 500) tracks.splice(0, 2);
  }

  for (const f of [...foes]) {
    const l = carLocal(f.x, f.z), m = TYPES[f.type].girth * 0.85 * f.scale, falling = !car.ground && car.vy < -2;
    if (Math.abs(l.across) > 0.95 + m || Math.abs(l.along) > M.len + 0.05 + m || car.y > f.y + 1.4 * f.scale || car.y < f.y - 1.5) continue;
    if ((v < 5 && !falling) || clock - (f.carAt ?? -9) < 0.5) continue;
    f.carAt = clock;
    const trick = car.flipTo || clock - car.trickAt < 0.3, dead = damage(f, v * 11 + (falling ? 150 : 0), 'car', [car.vx / (v || 1), 0, car.vz / (v || 1)]);
    sound.crash(0.35); if (on) { shake = Math.max(shake, 0.2); hitMark(dead); }
    const keep = TYPES[f.type].roam ? -0.35 : TYPES[f.type].boss ? 0.45 : TYPES[f.type].body === 'bear' ? 0.65 : 0.96; car.vx *= keep; car.vz *= keep;
    if (dead) { const tag = underInfluence(); if (trick) medal('flip'); if (trick) award((TYPES[f.type].worth + 250) * tipsy(), `${tag}${tag ? 'k' : 'K'}ickflip kill`, 'gold'); else award((TYPES[f.type].worth + 50) * tipsy(), tag + (falling ? tag ? 'flattened' : 'Flattened' : tag ? 'roadkill' : 'Roadkill'), tag ? 'gold' : ''); }
  }
}

function carSound(car = soundCar()) {
  if (!engine || !car) return;
  const t = ac.currentTime, on = loudness(car), M = MODELS[car.id], E = ENGINES[M.motor], revs = clamp((car.revs - 0.22) / 0.78, 0, 1.08), B = car.boost, gas = car.gas > 0, to = (p, v, slow = 0.05) => p.setTargetAtTime(v, t, slow);
  if (engine.kind !== M.motor) { engine.kind = M.motor; hushEngine(); }
  if (on && !(engine.loops && engine.tapes)) tuneEngine(M.motor); if (M.turbo && on) for (const how of M.kit === 'super' ? [0] : [1, 2]) ready('dump', how + ' ' + [0.6, 0.85, 1.1, 1.35].reduce((a, q) => Math.abs(q - M.turbo[0]) < Math.abs(a - M.turbo[0]) ? q : a));
  engine.hunt = (engine.hunt || 0) * 0.93 + rand(-0.0035, 0.0035);        // it never holds a speed dead steady
  const f = lerp(E.idle, E.top, revs) * (gas && !car.ground ? 1.05 : 1) * (1 + engine.hunt * (1.6 - revs));
  to(engine.ef.frequency, gas ? E.bright * (0.55 + 0.45 * revs) : E.dull * (0.8 + 0.5 * revs), 0.07); to(engine.g.gain, on * (gas ? 0.62 + 0.3 * revs : 0.5 + 0.02 * revs), 0.06);
  const k = Math.log(f), mix = L => {                    // the two either side of these revs. Each has its own stretch, with a short change-over between
    for (let i = 0; i < L.length; i++) { const at = q => Math.log(L[q].f), cross = (a, b) => clamp(((k - at(a)) / (at(b) - at(a)) - 0.5) * 2 + 0.5, 0, 1), v = k <= at(i) ? i ? cross(i - 1, i) : 1 : i < L.length - 1 ? 1 - cross(i, i + 1) : 1, far = L === engine.tapes ? Math.exp(-(((k - at(i)) / 0.3) ** 2)) : 1; to(L[i].g.gain, Math.sin(v * Math.PI / 2) * far, 0.04); to(L[i].s.playbackRate, f / L[i].f, 0.04); }
  }; if (engine.loops) mix(engine.loops); if (engine.tapes) mix(engine.tapes);
  // The turbo rushes as it spins up. The blower's geared to the crank, so it comes up with the revs
  const T = M.turbo ? clamp(B, 0, 1) : 0, big = M.turbo ? clamp(M.turbo[0], 0.5, 1.4) : 1, spin = T * T * (gas ? 1 : 0.4); to(engine.rush.frequency, 500 + 1500 * T, 0.08); to(engine.rushOn.gain, on * 0.4 * spin * big, 0.08); to(engine.pipes.frequency, 2600 + 2900 * T / big, 0.08); to(engine.whistle.gain, on * 0.1 * spin, 0.08);
  if (M.blower && on && !engine.blower && ready('blower', '')) engine.blower = goRound(takes('blower', '', 1), engine.whine); if (engine.blower) { to(engine.blower.g.gain, M.blower ? 1 : 0); to(engine.blower.s.playbackRate, 0.55 + 1.15 * revs); } to(engine.whine.gain, M.blower ? on * (0.03 + 0.34 * B * (0.35 + 0.65 * revs)) : 0);
  to(engine.jet.gain, on * 0.2 * car.juice, 0.04);
  // Tyres howl on tarmac and tear at the dirt
  const loose = car.ground ? on * clamp((car.sliding - 2) * 0.07, 0, 0.42) : 0, howl = engine.squeal ? loose * car.tar : 0; if (!engine.squeal && clips.has('tyres')) engine.squeal = loopOn('tyres', out);
  if (engine.squeal) { to(engine.squeal.g.gain, howl * 0.9); to(engine.squeal.s.playbackRate, 0.82 + clamp(hypot(car.vx, car.vz) / 110, 0, 0.25), 0.1); }
  to(skid.gain, engine.squeal ? loose * (1 - car.tar) * 1.2 : loose); to(skid.tone, lerp(430, 1050, car.tar), 0.08); to(skid.keen, lerp(0.7, 2.5, car.tar), 0.08);
}
