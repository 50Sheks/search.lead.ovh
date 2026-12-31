/* The gun on the back of a stolen gun truck. One person drives and another shoots. On your own you're in one seat or the other */
'use strict';

const atWheel = () => me.driving && !me.gunner, onGun = () => me.driving && !!me.gunner;
// It never runs out, but it does get hot
const BED_GUN = { cls: 'Automatic', dmg: 38, head: 1.5, rate: 0.075, spread: 0.008, range: 120, spin: 0.22, hot: 5.5, cool: 2.6 };
// Which seat you'd get, stood where you are: the gun from the back, the wheel from the front, and whichever's left if somebody has that one
function seatBy(c = car) {
  if (!c) return ''; if (!MODELS[c.id].bed) return c.by ? '' : 'wheel';
  const back = carLocal(me.x, me.z, c).along < -0.6, free = gun => !(gun ? c.gunBy : c.by); return free(back) ? back ? 'gun' : 'wheel' : free(!back) ? back ? 'wheel' : 'gun' : '';
}
// Into a seat, from outside or from the other one
function sit(gunner) {
  me.driving = true; me.gunner = gunner; me.satAt = clock; me.lookAt = -9; Object.assign(me, STEADY); gun.want = gun.trigger = gun.wheel = false; gun.scope = 0;
  if (gunner) { me.pitch = clamp(me.pitch, -0.3, 0.3); me.spinUp = 0; } else { me.pitch = -0.13; me.yaw = car.yaw + Math.PI; car.camY = car.y; }
}
const otherSeat = () => me.driving && MODELS[car.id].bed && !car.fuse && !(me.gunner ? car.by : car.gunBy);
function swapSeat() {
  if (!otherSeat()) return; if (guest) { ask({ t: 'car', n: car.n, gun: !me.gunner }); return; } sit(!me.gunner); sound.part('move');
}
/* Where things are on the truck, moving as it does. drawCar uses the same sums */
const carFrame = c => mul(trs(c.x, c.y, c.z, c.yaw, c.pitch + c.dive - c.pop * 0.45, c.roll + c.lean), mul(trs(0, 0.6, 0, 0, 0, c.flip), trs(0, -0.6, 0, 0, 0, 0, MODELS[c.id].size || 1)));
function bedPivot(c) { const m = mul(carFrame(c), trs(0, 1.814 - MODELS[c.id].low, -1.32)); return [m[12], m[13], m[14]]; }
// You look over the top of it, from just behind
function gunEye() { const p = bedPivot(car), f = facing(me.yaw, me.pitch); return [p[0] - f[0] * 0.72, p[1] + 0.42 - f[1] * 0.35, p[2] - f[2] * 0.72]; }
const muzzleOf = (c, f) => bedPivot(c).map((v, i) => v + f[i] * 1.05);
// What the drawing needs to know: which way it points, and whether somebody else is stood behind it
function gunPose(c) {
  const mine = c === car && onGun(), p = !mine && guest && c.gunBy ? net.others.get(c.gunBy) : null; if (!mine && !(p && p.x !== undefined)) return { gone: true };
  const o = mine ? gunEye() : bedPivot(c), f = mine ? facing(aimYaw(), aimPitch()) : facing(p.yaw, p.pitch), at = mine ? me.bedAt ?? -9 : p.shotAt ?? -9;
  return { gone: mine, aim: 1, ax: o[0] + f[0] * 60, ay: o[1] + f[1] * 60, az: o[2] + f[2] * 60, flash: Math.max(0, 1 - (clock - at) * 14), who: p };
}

function stepBedGun(dt) {
  const c = car, S = BED_GUN; me.pitch = clamp(me.pitch, -0.6, 0.85); me.zoom = lerp(me.zoom || 0, gun.want ? 1 : 0, 1 - Math.exp(-14 * dt));
  const pull = gun.trigger && !c.jam && !c.fuse; me.spinUp = clamp((me.spinUp || 0) + (pull ? dt : -dt * 2), 0, S.spin); c.heat = Math.max(0, (c.heat || 0) - (pull ? 0 : dt / S.cool));
  if (c.jam && c.heat < 0.25) { c.jam = false; sound.part('lock'); } if (!pull || me.spinUp < S.spin) { me.bedNext = 0; return; }
  me.bedNext = (me.bedNext || 0) - dt; for (let i = 0; i < 4 && me.bedNext <= 0; i++) { me.bedNext += S.rate; bedShot(c, S); }
  c.heat += dt / S.hot; if (c.heat >= 1) { c.heat = 1; c.jam = true; sound.empty(); puff(...muzzleOf(c, facing(me.yaw, me.pitch)), 12, 1.5, [0.8, 0.8, 0.82], 0, 0.14); }
}
function bedShot(c, S) {
  const o = gunEye(), k = S.spread * (1 + (c.heat || 0)) * (1 - 0.4 * me.zoom), a = rand(0, TAU), r = Math.sqrt(Math.random()) * k, d = facing(aimYaw() + Math.cos(a) * r, clamp(aimPitch() + Math.sin(a) * r, -1.5, 1.5)), m = muzzleOf(c, d);
  const { wall, hits } = lineUp(o, d), hit = hits[0], far = hit ? hit.t : wall; stats.shots++; me.bedAt = me.shotAt = clock; sound.gun(ARMS.minigun.snd); shake = Math.max(shake, 0.035);
  me.push = Math.min(0.03, me.push + 0.0035); me.pushX = clamp(me.pushX + rand(-0.002, 0.002), -0.01, 0.01);
  if (guest) { net.shots.push([GUN_IDS.indexOf('minigun'), aimYaw(), aimPitch(), 1]); hitFriends(ARMS.minigun, 'minigun', o); }
  trails.push({ a: m, b: o.map((v, i) => v + d[i] * Math.min(far, 160)), t: 0.16, gold: true }); if (!hit && wall < 419) puff(o[0] + d[0] * wall, o[1] + d[1] * wall, o[2] + d[2] * wall, 4, 3);
  if (Math.random() < 0.5) { const p = bedPivot(c); bits.push({ case: 'rifle', x: p[0], y: p[1], z: p[2], vx: c.vx + Math.cos(me.yaw) * rand(1.4, 2.4), vy: rand(1.5, 2.5), vz: c.vz - Math.sin(me.yaw) * rand(1.4, 2.4), r: 0, t: 0, life: 1, spin: rand(14, 26), yaw: rand(0, TAU), color: [1, 1, 1], glow: 0 }); }
  shootCars(o, d, far, S.dmg); if (!hit) return; const { f, t, head, vest, part } = hit;
  blow = { cls: S.cls, head, part, vest }; const dead = damage(f, vest ? SET_OFF : S.dmg * (head ? S.head : 1) * faded(S, t, 0.4), 'shot', d); blow = null; hitMark(dead, head); if (dead) award(TYPES[f.type].worth + (vest ? 150 : head ? 50 : 0), vest ? 'Return to sender' : head ? 'Headshot' : `${TYPES[f.type].name} destroyed`);
}
