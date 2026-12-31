/* The gun on the back of a stolen gun truck. One person drives and another shoots. On your own you're in one seat or the other */
'use strict';

const atWheel = () => me.driving && !me.gunner, onGun = () => me.driving && !!me.gunner;
// It never runs out, but it does get hot
const BED_GUN = { cls: 'Automatic', dmg: 50, head: 1.5, rate: 0.1, spread: 0.007, range: 120, spin: 0.06, hot: 5.5, cool: 2.6, climb: 0.0125 };
/* How it moves on its mount, all on springs. x, y: how far the barrel trails behind where you look, or bounces. back: how far it's slid back.
   tx, ty: thrown about by the truck. The view goes with some of it, so shots still land on the crosshair */
const RIG = { x: 0, vx: 0, y: 0, vy: 0, back: 0, vback: 0, tx: 0, vtx: 0, ty: 0, vty: 0, yaw: 0, pitch: 0, cx: 0, cz: 0, cy: 0, burst: 0, smoke: 0 };
const spring = (k, to, stiff, drag, dt) => { RIG['v' + k] += ((to - RIG[k]) * stiff - RIG['v' + k] * drag) * dt; RIG[k] += RIG['v' + k] * dt; };
function stepRig(dt) {
  const q = RIG, c = car, h = Math.min(dt, 0.025); if (!(h > 0)) return; const soft = calm ? 0.25 : 1, turn = Math.atan2(Math.sin(me.yaw - q.yaw), Math.cos(me.yaw - q.yaw)) / dt, tip = (me.pitch - q.pitch) / dt; q.yaw = me.yaw; q.pitch = me.pitch;
  spring('x', clamp(-turn * 0.022, -0.1, 0.1) * soft, 190, 15, h); spring('y', clamp(-tip * 0.018, -0.06, 0.06) * soft, 210, 16, h); spring('back', 0, 620, 34, h); q.back = clamp(q.back, -0.02, 0.11);
  // Braking, cornering and bumps all swing it
  const s = Math.sin(me.yaw), k = Math.cos(me.yaw), ax = clamp((c.vx - q.cx) / dt, -25, 25), az = clamp((c.vz - q.cz) / dt, -25, 25), up = clamp((c.y - q.cy) / dt, -12, 12), side = ax * k - az * s; q.cx = c.vx; q.cz = c.vz; q.cy = c.y;
  spring('tx', clamp(side * 0.0016, -0.03, 0.03) * soft, 70, 8, h); spring('ty', clamp(-up * 0.004, -0.028, 0.028) * soft, 80, 8, h);
  if (q.smoke > 0 && (q.smoke -= dt) > 0 && Math.random() < dt * 16) puff(...muzzleOf(c, facing(aimYaw() + q.x, aimPitch() + q.y)), 1, 0.35, [0.72, 0.72, 0.74], 0, 0.07);
}
// Called with your aim: breathing, the engine and the road, and the truck throwing you about. Steadier with your eye down the sights
function rigSway() {
  const v = Math.min(1, hypot(car.vx, car.vz) / 24), still = 1 - 0.45 * (me.zoom || 0), soft = calm ? 0.2 : 1; me.swayX += RIG.tx * still; me.swayY += RIG.ty * still;
  me.swayX += (Math.sin(clock * 1.15) * 0.0032 + v * 0.0045 * (Math.sin(clock * 6.1) + 0.6 * Math.sin(clock * 10.7 + 1))) * still * soft; me.swayY += (Math.sin(clock * 1.75 + 1) * 0.0024 + v * 0.005 * (Math.sin(clock * 7.9 + 2) + 0.6 * Math.sin(clock * 13.1))) * still * soft;
}
// Which seat you'd get, stood where you are: the gun from the back, the wheel from the front, and whichever's left if somebody has that one
function seatBy(c = car) {
  if (!c) return ''; if (!MODELS[c.id].bed) return c.by ? '' : 'wheel';
  const back = carLocal(me.x, me.z, c).along < -0.6, free = gun => !(gun ? c.gunBy : c.by); return free(back) ? back ? 'gun' : 'wheel' : free(!back) ? back ? 'wheel' : 'gun' : '';
}
// Into a seat, from outside or from the other one
function sit(gunner) {
  me.driving = true; me.gunner = gunner; me.satAt = clock; me.lookAt = -9; Object.assign(me, STEADY); gun.want = gun.trigger = gun.wheel = false; gun.scope = 0;
  if (gunner) { me.pitch = clamp(me.pitch, -0.3, 0.3); me.spinUp = 0; for (const k in RIG) RIG[k] = 0; Object.assign(RIG, { yaw: me.yaw, pitch: me.pitch, cx: car.vx, cz: car.vz, cy: car.y }); } else { me.pitch = -0.13; me.yaw = car.yaw + Math.PI; car.camY = car.y; }
}
const otherSeat = () => me.driving && MODELS[car.id].bed && !car.fuse && !(me.gunner ? car.by : car.gunBy);
function swapSeat() {
  if (!otherSeat()) return; if (guest) { ask({ t: 'car', n: car.n, gun: !me.gunner }); return; } sit(!me.gunner); sound.part('move');
}
/* Where things are on the truck, moving as it does. drawCar uses the same sums */
const carFrame = c => mul(trs(c.x, c.y, c.z, c.yaw, c.pitch + c.dive - c.pop * 0.45, c.roll + c.lean), mul(trs(0, 0.6, 0, 0, 0, c.flip), trs(0, -0.6, 0, 0, 0, 0, MODELS[c.id].size || 1)));
function bedPivot(c) { const m = mul(carFrame(c), trs(0, 1.814 - MODELS[c.id].low, -1.32)); return [m[12], m[13], m[14]]; }
// You look over the top of it, from just behind
function gunEye() { const p = bedPivot(car), f = facing(me.yaw, me.pitch); const b = 0.72 + RIG.back * 0.22; return [p[0] - f[0] * b, p[1] + 0.42 - f[1] * 0.35, p[2] - f[2] * b]; }
const muzzleOf = (c, f) => bedPivot(c).map((v, i) => v + f[i] * 1.05);
// What the drawing needs to know: which way it points, and whether somebody else is stood behind it
function gunPose(c) {
  const mine = c === car && onGun(), p = !mine && guest && c.gunBy ? net.others.get(c.gunBy) : null; if (!mine && !(p && p.x !== undefined)) return { gone: true };
  const o = mine ? gunEye() : bedPivot(c), f = mine ? facing(aimYaw() + RIG.x, aimPitch() + RIG.y) : facing(p.yaw, p.pitch), at = mine ? me.bedAt ?? -9 : p.shotAt ?? -9;
  return { gone: mine, aim: 1, ax: o[0] + f[0] * 60, ay: o[1] + f[1] * 60, az: o[2] + f[2] * 60, flash: Math.max(0, 1 - (clock - at) * 20), kick: mine ? RIG.back : 0.055 * Math.exp(-(clock - at) * 16), hot: c.heat || 0, mine, who: p };
}

function stepBedGun(dt) {
  const c = car, S = BED_GUN; stepRig(dt); me.pitch = clamp(me.pitch, -0.6, 0.85); me.zoom = lerp(me.zoom || 0, gun.want ? 1 : 0, 1 - Math.exp(-14 * dt));
  const pull = gun.trigger && !c.jam && !c.fuse; me.spinUp = clamp((me.spinUp || 0) + (pull ? dt : -dt * 2), 0, S.spin); c.heat = Math.max(0, (c.heat || 0) - (pull ? 0 : dt / S.cool));
  if (c.jam && c.heat < 0.25) { c.jam = false; sound.part('lock'); } if (!pull || me.spinUp < S.spin) { me.bedNext = 0; if (RIG.burst > 7) RIG.smoke = 1.6; RIG.burst = 0; return; }
  me.bedNext = (me.bedNext || 0) - dt; for (let i = 0; i < 4 && me.bedNext <= 0; i++) { me.bedNext += S.rate; bedShot(c, S); }
  c.heat += dt / S.hot; if (c.heat >= 1) { c.heat = 1; c.jam = true; sound.empty(); puff(...muzzleOf(c, facing(me.yaw, me.pitch)), 12, 1.5, [0.8, 0.8, 0.82], 0, 0.14); }
}
function bedShot(c, S) {
  const o = gunEye(), k = S.spread * (1 + (c.heat || 0)) * (1 - 0.4 * me.zoom), a = rand(0, TAU), r = Math.sqrt(Math.random()) * k, d = facing(aimYaw() + Math.cos(a) * r, clamp(aimPitch() + Math.sin(a) * r, -1.5, 1.5)), m = muzzleOf(c, facing(aimYaw() + RIG.x, aimPitch() + RIG.y));
  const { wall, hits } = lineUp(o, d), hit = hits[0], far = hit ? hit.t : wall; stats.shots++; me.bedAt = me.shotAt = clock; sound.gun(BIGGUNS.bed.snd); shake = Math.max(shake, 0.12 - 0.05 * me.zoom);
  // Each round shoves it back on its mount and up, wandering from side to side the longer you hold it. The truck rocks on its springs too
  const tame = (calm ? 0.4 : 1) * lerp(1, 0.72, me.zoom), long = Math.min(1, ++RIG.burst / 12), kick = S.climb * tame * rand(0.75, 1.25), rel = me.yaw + Math.PI - c.yaw;
  me.push = Math.min(0.065, me.push + kick); me.pushX = clamp(me.pushX + kick * (Math.sin(stats.shots * 0.42) * 0.5 * long + rand(-0.45, 0.45)), -0.03, 0.03); me.bank += rand(-0.005, 0.005) * tame;
  RIG.vback += 2.3; RIG.vx += rand(-0.22, 0.22) * tame; RIG.vy += rand(0.05, 0.3) * tame; if (!guest && c.diveV !== undefined) { c.diveV -= Math.cos(rel) * 0.1; c.leanV += Math.sin(rel) * 0.1; }
  glim(...m, 3.2, [1, 0.72, 0.35]);
  if (guest) { net.shots.push([GUN_IDS.indexOf('minigun'), aimYaw(), aimPitch(), 1]); hitFriends(ARMS.minigun, 'minigun', o); }
  tracer(m, o.map((v, i) => v + d[i] * Math.min(far, 220)), ARMS.rifle); if (!hit && wall < 419) puff(o[0] + d[0] * wall, o[1] + d[1] * wall, o[2] + d[2] * wall, 4, 3);
  { const p = bedPivot(c); bits.push({ case: 'rifle', x: p[0], y: p[1], z: p[2], vx: c.vx + Math.cos(me.yaw) * rand(1.4, 2.4), vy: rand(1.5, 2.5), vz: c.vz - Math.sin(me.yaw) * rand(1.4, 2.4), r: 0, t: 0, life: 1, spin: rand(14, 26), yaw: rand(0, TAU), color: [1, 1, 1], glow: 0 }); }
  shootCars(o, d, far, S.dmg); if (!hit) return; const { f, t, head, vest, part } = hit;
  blow = { cls: S.cls, head, part, vest }; const dead = damage(f, vest ? SET_OFF : S.dmg * extra(f) * (head ? S.head : 1) * faded(S, t, 0.4), 'shot', d); blow = null; hitMark(dead, head); if (dead) award(TYPES[f.type].worth + (vest ? 150 : head ? 50 : 0), vest ? 'Return to sender' : head ? 'Headshot' : `${TYPES[f.type].name} destroyed`);
}
