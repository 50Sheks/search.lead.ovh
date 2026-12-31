/* Cars on large maps. Whoever is driving works out how their own car moves and says where it is. This checks that it could have got
   there, and decides everything that matters to anyone else: who gets in, what it hits, and when it blows up */
'use strict';
const { rules } = require('./world');
const { GARAGE, MODELS, PAINTS, PROPS, TAU, rollCar, painted } = rules;

const SIZE = 15;                                         // bytes for each car in every update
class Cars {
  constructor(m) { this.m = m; this.felled = new Set(); this.list = m.world.W.garage.map((home, n) => ({ n, home, gone: true, backAt: 0 })); for (const c of this.list) this.put(c); }
  get out() { return this.list.filter(c => !c.gone); }
  put(c) {                                               // a new one, on its own parking space
    const { home, n } = c, given = home.id, id = given || rollCar(Math.random, this.out), { paint } = given ? home : painted({ id, paint: PAINTS[Math.floor(Math.random() * PAINTS.length)] }); home.id = null; const hp = MODELS[id].hp * (this.m.tough || GARAGE.tough);        // home.id: what's parked there to begin with
    for (const k in c) if (k !== 'n' && k !== 'home') delete c[k];
    Object.assign(c, { id, paint, x: home.x, z: home.z, y: (home.y ?? this.m.world.terrain(home.x, home.z)) + (home.drop || 0), yaw: home.yaw, pitch: 0, roll: 0, flip: 0, lock: 0, flags: 0, hp, most: hp, by: null, gunner: null, fuse: 0, v: 0, vx: 0, vz: 0, px: home.x, pz: home.z, leftAt: 0, hitBy: null, gone: false }); home.drop = 0; this.m.tell(this.news(c));
  }
  news(c) { return { t: 'car', n: c.n, gone: c.gone || undefined, ...(c.gone ? {} : { id: c.id, paint: c.paint, home: [c.home.x, c.home.z], by: c.by?.id || 0, gun: c.gunner?.id }) }; }

  /* ---------- Getting in and out ---------- */
  // gun: they want the gun on the back rather than the wheel. Only gun trucks have one
  use(p, n, gun) {
    if (this.m.now() < (this.m.o.starts || 0)) return;
    if (p.car) { if (this.m.now() - p.satAt > 250) { if (n === p.car.n && typeof gun === 'boolean') this.swap(p, gun); else this.leave(p); } return; }
    const c = this.list[n]; if (!Number.isInteger(n) || !c || c.gone || c.fuse || Math.hypot(c.x - p.x, c.z - p.z) > 4.6 || Math.abs(c.y - p.y) > 2.6) return;
    gun = gun === true && !!MODELS[c.id].bed; if (gun ? c.gunner : c.by) return; this.sit(p, c, gun); Object.assign(p, { loading: null, held: false, safe: 0, flags: 1, x: c.x, y: c.y, z: c.z }); 
  }
  sit(p, c, gun) {
    const now = this.m.now(); if (gun) c.gunner = p; else Object.assign(c, { by: p, room: 6, movedAt: now, airAt: now }); p.car = c; p.satAt = now;
    p.epoch = (p.epoch + 1) & 255; p.socket?.tell({ t: 'seat', n: c.n, epoch: p.epoch, gun: gun || undefined }); this.m.tell(this.news(c));
  }
  swap(p, gun) { const c = p.car; if (!MODELS[c.id].bed || c.fuse || gun === (c.gunner === p) || (gun ? c.gunner : c.by)) return; if (gun) { c.by = null; c.flags = 0; } else c.gunner = null; this.sit(p, c, gun); }
  // Out of whichever side there's room on
  leave(p, quiet) {
    const c = p.car, w = this.m.world, now = this.m.now(); if (!c) return; p.car = null; const back = c.gunner === p; if (back) c.gunner = null; else { c.by = null; c.flags = 0; } if (!c.by && !c.gunner) c.leftAt = now; this.m.tell(this.news(c)); if (quiet) return;
    const s = Math.sin(c.yaw), k = Math.cos(c.yaw), spots = [...(back ? [[0, -3.6]] : []), [1.6, 0], [-1.6, 0], [1.6, -1.5], [-1.6, -1.5], [0, -3.2], [0, 3.2]].map(([a, b]) => { const x = c.x + k * a + s * b, z = c.z - s * a + k * b; return [x, w.floorAt(x, z, c.y + 0.5), z]; });
    const at = spots.find(([x, y, z]) => this.m.inside(x, z) && Math.abs(y - c.y) < 1.6 && !w.blocked(x, y + 0.5, z) && !w.blocked(x, y + 1.6, z) && [[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]].every(([a, b]) => !w.blocked(x + a, y + 1, z + b))) || [c.x, c.y + 1.3, c.z];
    Object.assign(p, { x: at[0], y: at[1], z: at[2], room: 4, movedAt: now, airAt: now, drawn: now + 160, flags: 1, epoch: (p.epoch + 1) & 255 }); p.socket?.tell({ t: 'seat', n: -1, epoch: p.epoch, x: p.x, y: p.y, z: p.z });
  }

  /* ---------- Where the driver says it is ---------- */
  drive(p, b) {
    const c = p.car, x = b.readInt16LE(2) / 64, y = b.readInt16LE(4) / 64, z = b.readInt16LE(6) / 64, now = this.m.now();
    if (!this.could(c, x, y, z, now)) { p.epoch = (p.epoch + 1) & 255; c.room = 4; c.movedAt = c.airAt = now; c.vx = c.vz = 0; p.fixes = (p.fixes || 0) + 1; p.socket?.tell({ t: 'seat', n: c.n, epoch: p.epoch, x: c.x, y: c.y, z: c.z, yaw: c.yaw }); return; }
    Object.assign(c, { x, y, z, yaw: b.readUInt16LE(8) / 65535 * TAU, pitch: b.readInt8(10), roll: b.readInt8(11), flip: b.readInt8(12), lock: b.readInt8(13), flags: b[14] & 15 }); p.x = x; p.y = y; p.z = z;
  }
  could(c, x, y, z, now) {
    const w = this.m.world, dt = Math.min(1, Math.max(0, (now - c.movedAt) / 1000)), far = Math.hypot(x - c.x, y - c.y, z - c.z), room = Math.min(45, c.room + dt * GARAGE.pace), low = w.terrain(x, z);
    if (far > room || !this.m.inside(x, z, 4) || y < low - 1.2 || y > w.W.lid(x, z) + 1) return false;
    for (let i = 1, n = Math.max(1, Math.ceil(far / 0.6)); i <= n; i++) { const t = i / n; if (w.walled(c.x + (x - c.x) * t, c.y + (y - c.y) * t + 0.9, c.z + (z - c.z) * t)) return false; }
    if (y - w.floorAt(x, z, y + 0.3) < 1.2 || y < c.y - 0.02) c.airAt = now; else if (now - c.airAt > 6000) return false;
    c.room = room - far; c.movedAt = now; return true;
  }
  // A tree or a fence they've driven through. Nobody can hide behind it after that
  fell(p, i) {
    const c = p.car, o = Number.isInteger(i) && this.m.world.props[i]; if (!c || !o || this.felled.has(i) || c.v < PROPS[o.kind].need * 0.5 || Math.hypot(o.x - c.x, o.z - c.z) > 7 + Math.max(o.r || 0, o.hx || 0, o.hz || 0) || Math.abs(o.y - c.y) > 6) return;
    this.felled.add(i); this.m.world.use(this.felled, true); for (const q of this.m.all) if (q !== p && q.in && q.socket) q.socket.tell({ t: 'fell', i, n: c.n, v: [+c.vx.toFixed(1), +c.vz.toFixed(1)] });
  }

  /* ---------- Damage ---------- */
  // The first car a shot meets before `far`: three balls down its length
  struck(o, d, far, not) {
    let best = null; for (const c of this.list) {
      if (c.gone || c === not) continue; const cx = c.x - o[0], cy = c.y + 0.6 - o[1], cz = c.z - o[2], along = cx * d[0] + cy * d[1] + cz * d[2]; if (along < -3 || along > far + 3) continue;
      for (const q of [1.3, 0, -1.3]) { const x = cx + Math.sin(c.yaw) * q, z = cz + Math.cos(c.yaw) * q, t = x * d[0] + cy * d[1] + z * d[2], r2 = x * x + cy * cy + z * z - t * t; if (r2 > 0.72) continue; const at = t - Math.sqrt(0.72 - r2); if (at > 0 && at < far && (!best || at < best.t)) best = { c, t: at }; }
    }
    return best;
  }
  hit(c, dmg, by) {
    if (c.gone || c.fuse || !(dmg > 0)) return; const theirs = !by || by === c.by || by === c.gunner, who = c.by || c.gunner; if (!theirs && who && !this.m.foes(by, who)) return; c.hp -= dmg; if (!theirs) { c.hitBy = by; by.socket?.tell({ t: 'hit', id: 0 }); }
    if (c.hp <= 0) { c.hp = 0; c.fuse = this.m.now() + GARAGE.fuse * 1000; }
  }
  // Something went off nearby
  near(x, y, z, r, dmg, by) { for (const c of this.out) { const l = Math.max(0, Math.hypot(c.x - x, c.y + 0.6 - y, c.z - z) - 1.4); if (l < r) this.hit(c, dmg * (1 - l / r * 0.7), by); } }
  blow(c) {
    const m = this.m, aboard = [c.by, c.gunner].filter(Boolean), by = c.hitBy && c.hitBy.in ? c.hitBy : aboard[0], y = c.y + 0.7; c.gone = true; c.backAt = m.now() + GARAGE.back * 1000; m.tell({ t: 'bang', n: c.n });
    c.by = c.gunner = null; for (const d of aboard) { d.car = null; d.safe = 0; d.drunk = 0; m.hurt(d, 999, by, { gun: 'bang', from: [c.x, c.z] }); } if (!by) return;
    for (const v of m.live) { if (v.car || v !== by && !m.foes(by, v)) continue; const l = Math.max(0, Math.hypot(v.x - c.x, v.y + 1 - y, v.z - c.z) - 1.2); if (l < GARAGE.reach && m.clear([c.x, y + 0.8, c.z], [v.x, v.y + 1.3, v.z])) m.hurt(v, GARAGE.dmg * (1 - l / GARAGE.reach * 0.75), by, { gun: 'bang', from: [c.x, c.z] }); }
    this.near(c.x, y, c.z, GARAGE.reach, 500, by);
  }

  tick(dt, now) {
    const m = this.m, w = m.world;
    for (const c of this.list) {
      if (c.gunner) Object.assign(c.gunner, { x: c.x, y: c.y, z: c.z });
      if (c.gone) { if (now >= c.backAt && !m.live.some(p => Math.hypot(p.x - c.home.x, p.z - c.home.z) < 5)) this.put(c); continue; }
      if (c.fuse && now >= c.fuse) { this.blow(c); continue; }
      if (c.by) {
        const k = 0.45, vx = (c.x - c.px) / dt, vz = (c.z - c.pz) / dt; c.vx += (vx - c.vx) * k; c.vz += (vz - c.vz) * k; c.v = Math.hypot(c.vx, c.vz);
        // Anyone in the way, anywhere along the way since last time
        if (c.v > 7) { const s = Math.sin(c.yaw), q = Math.cos(c.yaw), len = MODELS[c.id].len + 0.45, back = Math.min(6, Math.hypot(c.x - c.px, c.z - c.pz)); for (const v of m.live) {
          if (v.car || !m.foes(c.by, v) || now - (v.runAt || 0) < 500 || Math.abs(v.y - c.y) > 1.7) continue; const dx = v.x - c.x, dz = v.z - c.z, along = dx * s + dz * q, across = dx * q - dz * s; if (Math.abs(across) > 1.35 || along > len || along < -len - back) continue;
          v.runAt = now; m.hurt(v, (c.v - 4) * 9, c.by, { gun: 'car', from: [c.px, c.pz] }); } }
      } else {
        if (c.v > 0.2) {                                 // left rolling
          const x = c.x + c.vx * dt, z = c.z + c.vz * dt, k = Math.exp(-1.6 * dt), y = w.floorAt(x, z, c.y + 0.4); if (w.walled(x, c.y + 0.9, z) || !m.inside(x, z, -2) || y - c.y > 0.8) c.vx = c.vz = 0; else { c.x = x; c.z = z; } c.vx *= k; c.vz *= k; c.v = Math.hypot(c.vx, c.vz);
        }
        const floor = w.floorAt(c.x, c.z, c.y + 0.4); if (c.y > floor + 0.02) { c.drop = (c.drop || 0) + 18 * dt; c.y = Math.max(floor, c.y - c.drop * dt); } else { c.y = floor; c.drop = 0; } c.flip = 0;
        if (c.leftAt && !c.gunner && !c.fuse && now - c.leftAt > GARAGE.left * 1000 && !m.live.some(p => Math.hypot(p.x - c.x, p.z - c.z) < 40)) { c.leftAt = 0; if (Math.hypot(c.x - c.home.x, c.z - c.home.z) > 12 || c.hp < c.most) this.put(c); }
      }
      if (c.by && c.v < 5 && !c.fuse && c.hp < c.most && w.pumpsAt(c.x, c.z)) c.hp = Math.min(c.most, c.hp + c.most * 0.3 * dt);        // repairs at a petrol station
      c.px = c.x; c.pz = c.z;
    }
  }
  write(b, o) {
    const list = this.out; b[o++] = list.length;
    for (const c of list) { b[o] = c.n; b.writeInt16LE(Math.round(c.x * 64), o + 1); b.writeInt16LE(Math.round(c.y * 64), o + 3); b.writeInt16LE(Math.round(c.z * 64), o + 5); b.writeUInt16LE(Math.round(((c.yaw % TAU + TAU) % TAU) / TAU * 65535), o + 7); b.writeInt8(c.pitch, o + 9); b.writeInt8(c.roll, o + 10); b.writeInt8(c.flip, o + 11); b.writeInt8(c.lock, o + 12); b[o + 13] = c.flags | (c.fuse ? 16 : 0); b[o + 14] = Math.ceil(c.hp / c.most * 255); o += SIZE; }
    return o;
  }
}
module.exports = { Cars, SIZE };
