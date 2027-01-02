/* You: looking, walking, wall running, mantling, the grappling hook, ciggies and booze */
'use strict';

const eyePos = () => [me.x, me.eyeY + me.dip * (1 - Math.max(0, me.low - 0.85) * 1.9) + 1.65 - me.low, me.z];
// The flying-camera feel: look eases in, the view leans into turns and strafes, and widens with speed.
// How much each kind of gun weighs in your hands. Where you look follows the mouse at once; the weight's all in how the gun swings after it
const HEFT = { Pistol: 0.75, Automatic: 1, Shotgun: 1.1, Sniper: 1.2, Special: 1.3, Wonder: 1.25 }, heft = () => config.heft * (HEFT[spec().cls] || 1) * (spec().light || 1);
// Rolling and zooming happen around the crosshair, so shots still go exactly where it points.
function glide(dt) {
  if (!(dt > 0)) return;                                 // two frames can share a timestamp
  // The further there is to turn, the harder the gun's swung: small movements keep their weight, and a flick gets there
  const soft = calm ? 0 : config.glide, flick = 1 + Math.min(2, hypot(me.turnX, me.turnY) * 3.5), W0 = onGun() ? 1.35 : me.driving ? 0.65 : heft(), k = soft && W0 > 0 ? 1 - Math.exp(-lerp(lerp(60, 45, me.tote), 90, gun.scope) * flick / (soft * W0) * dt) : 1, tx = me.turnX * k, was = me.pitch;
  let ty = me.turnY * k; me.turnY -= ty; me.turnX -= tx; me.yaw += tx;
  if (ty < 0 && me.push > 0) { const q = Math.min(-ty, me.push, me.kick); me.push -= q; me.kick -= q; ty += q; }        // fighting the recoil
  me.pitch = clamp(me.pitch + ty, -1.5, 1.5);
  me.spin += (clamp(tx / dt, -7, 7) - me.spin) * (1 - Math.exp(-9 * dt));
  const c = Math.cos(me.yaw), s = Math.sin(me.yaw), side = me.vx * c - me.vz * s, v = hypot(me.vx, me.vz), out = 1 - gun.scope * 0.85;
  const bank = me.driving ? 0 : (clamp(me.spin * 0.02 - side * 0.0035, -0.1, 0.1) + (me.slide > 0 ? 0.075 : 0)) * soft * out;
  me.lean += ((me.wall ? me.wall.nz * s - me.wall.nx * c : 0) * 0.23 * soft * out - me.lean) * (1 - Math.exp(-9 * dt));      // away from the wall you're running on
  if (me.driving) me.duck = false; if (me.flat && !me.duck) me.flat = false;
  me.low += ((me.slide > 0 && !me.driving ? 0.85 : me.flat ? config.flat : me.duck ? config.duck : 0) - me.low) * (1 - Math.exp(-(me.slide > 0 ? 16 : me.flat || me.low > 0.9 ? 8 : 10) * dt)); if (me.driving) me.slide = 0;
  const roll = me.wings ? clamp(me.spin * 0.16 - ((keys.has('KeyD') || keys.has('ArrowRight')) - (keys.has('KeyA') || keys.has('ArrowLeft'))) * 0.24, -0.5, 0.5) * soft : hook && hook.on ? clamp(-side * 0.011, -0.2, 0.2) * soft : 0;
  me.bank += (bank + roll - me.bank) * (1 - Math.exp(-6.5 * dt));
  me.wide += ((me.driving ? car.juice * 15 * soft : (clamp(((me.wings ? hypot(v, me.vy) * 1.25 : v) - 6) / 9, 0, me.wings ? 4 : 1.8) * 6 + (me.cig > 0 ? 5 : 0)) * soft * (1 - gun.scope)) - me.wide) * (1 - Math.exp(-4.5 * dt));
  me.eyeY = me.driving ? me.y : clamp(me.eyeY + (me.y - me.eyeY) * (1 - Math.exp(-(me.ground ? 16 : 40) * dt)), me.y - 0.35, me.y + 0.35);      // floats over the bumps
  me.dipV += (-me.dip * 170 - me.dipV * 17) * dt; me.dip = calm ? 0 : clamp(me.dip + me.dipV * dt, -0.4, 0.15);
  // The gun trails behind where you look, and swings a little past when you stop
  const pull = 125 / Math.max(0.5, W0), drag = 15.5 / Math.sqrt(Math.max(0.5, W0)), h = Math.min(dt, 0.03); me.lagVX = (me.lagVX || 0) + ((clamp((me.spin * 0.025 - side * 0.0032) * W0, -0.09, 0.09) - me.lagX) * pull - (me.lagVX || 0) * drag) * h; me.lagVY = (me.lagVY || 0) + ((clamp(((me.pitch - was) / dt * 0.017 + me.vy * 0.0055) * W0, -0.06, 0.06) - me.lagY) * pull - (me.lagVY || 0) * drag) * h;
  me.lagX += me.lagVX * h; me.lagY += me.lagVY * h;
}
/* Recoil. Each shot shoves your aim up and a little sideways, and the gun itself back into your shoulder. Your aim drifts back by
   itself once you stop. Pulling the mouse down works against the climb, and doesn't leave you looking at the floor afterwards.
   push: where the shove is heading. kick: how much of it you can see yet. jolt and twist: only the gun in your hands. */
const STEADY = { kick: 0, push: 0, kickX: 0, pushX: 0, jolt: 0, twist: 0 }, CLIMB = { Sniper: 1.3, Shotgun: 1.35, Automatic: 1.6, Pistol: 1.5 };
function recoil(S) {
  const up = S.kick * (fanned(S, gun.scope) ? S.fan.kick : 1) * (CLIMB[S.cls] || 1.1) * (calm ? 0.4 : 1) * (me.flat ? 0.7 : 1) * lerp(1, 0.8, gun.scope) * rand(0.9, 1.1), drift = Math.sin(stats.shots * 0.55) * 0.3 + rand(-0.25, 0.25);
  me.push = Math.min(0.17, me.push + up); me.pushX = clamp(me.pushX + up * drift, -0.05, 0.05); me.shotAt = clock;
  me.jolt = Math.min(0.13, me.jolt + Math.sqrt(S.kick) * (calm ? 0.15 : 0.34)); me.twist = clamp(me.twist + Math.sqrt(S.kick) * rand(-0.5, 0.5) * (calm ? 0 : 1), -0.12, 0.12);
}
function settle(dt) {
  const back = Math.exp(-(clock - me.shotAt < (onGun() ? 0.16 : Math.min(0.2, spec().rate * 1.6)) ? 5 : 10) * dt), soon = 1 - Math.exp(-42 * dt);
  me.push *= back; me.pushX *= back; me.kick += (me.push - me.kick) * soon; me.kickX += (me.pushX - me.kickX) * soon; me.jolt *= Math.exp(-13 / Math.max(0.6, heft()) * dt); me.twist *= Math.exp(-9 * dt);
}
const aimYaw = () => me.yaw + me.swayX + me.kickX, aimPitch = () => clamp(me.pitch + me.swayY + me.kick, -1.55, 1.55);
const scoped = () => gun.scope >= 0.9 && spec().cls === 'Sniper';
const quickLeft = () => scoped() ? clamp(1 - (clock - gun.upAt) / (config.quickWindow * (me.cig > 0 ? 2 : 1)), 0, 1) : 0;

/* ---------- Everything else that moves ---------- */
/* ---------- Grappling hook ---------- */
let hook = null;                                         // {x, y, z, t, time, on, top, len} while it's out
const HOOK = config.hook;
function reachable() {                                   // what the hook would catch if you fired now
  const o = eyePos(), d = facing(aimYaw(), aimPitch()), t = rayWorld(o, d, HOOK.range + 1);
  return t <= HOOK.range && t > 2.5 ? { o, d, t } : null;
}
function grapple() {
  if (me.driving || W.mp) return;                        // not on the small multiplayer maps
  if (hook) { letGo(); return; }
  if (me.hooks < 1) { sound.empty(); return; }
  const q = reachable();
  if (!q) { sound.empty(); return; }
  me.hooks--; const [x, y, z] = q.o.map((v, i) => v + q.d[i] * q.t);
  // If it bit near the top of something you could stand on, you'll be hauled over the edge
  const ledge = around(x, z).filter(s => !s.tall && s.h > y - 0.1 && s.h - y < 3.2 && (s.box ? Math.abs(x - s.x) < s.hx + 0.3 && Math.abs(z - s.z) < s.hz + 0.3 : hypot(x - s.x, z - s.z) < s.r + 0.3)).reduce((m, s) => Math.max(m, s.h), -1e9);
  hook = { x, y, z, t: 0, time: q.t / 130, on: false, top: ledge, stuck: 0 };
  sound.hook();
}
// leap: you jumped off it, rather than the hook coming loose
function letGo(leap) {
  if (!hook) return;
  const lift = hook.top - me.y; if (hook.on) sound.unhook();
  if (hook.on && lift > -0.5 && lift < 4.5 && hypot(hook.x - me.x, hook.z - me.z) < 3.4) me.vy = Math.max(me.vy, Math.sqrt(2 * config.weight * Math.max(0.3, lift + 0.9)));       // over the top
  else if (leap && hook.on) me.vy += me.vy > 9 ? 1.5 : 4;
  hook = null; me.ground = false; me.off = 1; me.hops = 1;
}
function stepHook(dt) {
  if (me.hooks < HOOK.charges) { me.hooks = Math.min(HOOK.charges, me.hooks + dt / HOOK.recharge); if (Math.floor(me.hooks) > Math.floor(me.hooks - dt / HOOK.recharge)) sound.catch(); }
  if (!hook) return;
  if (me.driving) { hook = null; return; }
  hook.t += dt;
  if (!hook.on && hook.t >= hook.time) { hook.on = true; hook.t = 0; me.slide = 0; fold(); sound.stick(); puff(hook.x, hook.y, hook.z, 10, 3); if (me.ground) { me.vy = Math.max(me.vy, 5); me.ground = false; }
    const d = [hook.x - me.x, hook.y - me.y - 1.1, hook.z - me.z], l = hypot(...d) || 1; me.vx += d[0] / l * 7; me.vy += d[1] / l * 7; me.vz += d[2] / l * 7; me.dipV -= 0.5; }        // the line goes taut with a tug
}
/* The rope. It's a length that only gets shorter, with a winch on it. You keep whatever speed you had, you've still got some weight, and you
   can push yourself about, so you swing round corners and come off it in an arc. S stops the winch, to hang and swing. dx, dz: where you're pushing */
function reel(dt, dx, dz, hold) {
  let x = hook.x - me.x, y = hook.y - me.y - 1.1, z = hook.z - me.z; const l = hypot(x, y, z) || 1, H = HOOK; x /= l; y /= l; z /= l;
  const slow = hypot(me.x - (hook.px ?? me.x - 1), me.y - (hook.py ?? 0), me.z - (hook.pz ?? 0)) < 2.5 * dt; hook.stuck = slow && !hold ? hook.stuck + dt : 0; Object.assign(hook, { px: me.x, py: me.y, pz: me.z });
  hook.len = Math.min(hook.len ?? l, l + 0.05); let to = me.vx * x + me.vy * y + me.vz * z;       // how fast you're closing on it
  const near = l < (hook.top > -1e8 ? 3.1 : 2.1), past = l < 9 && to < -2 && !hold && hook.t > 0.25;
  if (near && !hold || past || hook.t > (hold ? 12 : 7) || hook.stuck > 0.25) { letGo(); return; }
  me.ground = false; me.vy -= config.weight * H.hang * dt;
  // Sideways speed bleeds off slowly, which is what brings you round on to the hook in the end
  const bleed = 1 - Math.exp(-(hold ? 0.12 : 0.85) * dt); me.vx -= (me.vx - x * to) * bleed; me.vy -= (me.vy - y * to) * bleed; me.vz -= (me.vz - z * to) * bleed;
  if (!hold) { const ease = Math.min(1, hook.t / 0.16), more = clamp(H.speed - to, 0, H.pull * ease * dt); me.vx += x * more; me.vy += y * more; me.vz += z * more; }
  me.vx += dx * H.steer * dt; me.vz += dz * H.steer * dt;
  to = me.vx * x + me.vy * y + me.vz * z; const out = l - hook.len; if (out > 0 && to < out * 6) { const k = out * 6 - to; me.vx += x * k; me.vy += y * k; me.vz += z * k; }       // taut
  const v = hypot(me.vx, me.vy, me.vz), most = H.speed * 1.25; if (v > most) { const k = lerp(1, most / v, Math.min(1, dt * 6)); me.vx *= k; me.vy *= k; me.vz *= k; }
}

/* ---------- Wingsuit ---------- */
/* Your boost used up, a press in the air spreads the wings. You fly where you look, a little below it: diving picks up speed, and pulling up
   spends it, until you're too slow to stay up. Another press folds them, and so does a wall or the ground */
function spread() {
  const v = hypot(me.vx, me.vz), d = facing(me.yaw, 0); me.wings = true; me.burn = 0; me.slide = 0; me.duck = false;
  if (v < 13) { me.vx += d[0] * (13 - v); me.vz += d[2] * (13 - v); } sound.wings(true); me.dipV -= 0.7;
}
function fold() { if (me.wings) { me.wings = false; sound.wings(false); } }
function fly(dt, r) {
  const F = config.wings, v = hypot(me.vx, me.vy, me.vz) || 1, up = clamp(me.pitch, -1.3, 0.95) - F.sink - Math.max(0, F.stall - v) * 0.17, want = facing(me.yaw - r * 0.5, Math.max(-1.45, up)), k = 1 - Math.exp(-F.turn * clamp(v / 16, 0.6, 1.3) * dt);
  const d = [me.vx, me.vy, me.vz].map((q, i) => lerp(q / v, want[i], k)), n = hypot(...d) || 1, V = clamp(v + (-d[1] / n * F.dive - F.drag * v * v - 350 / (v * v)) * dt, 5, F.most);        // hanging on the edge of a stall costs you too
  me.vx = d[0] / n * V; me.vy = d[1] / n * V; me.vz = d[2] / n * V; me.hops = 0;
}

/* ---------- Walls and ledges ---------- */
// The wall you're brushing against at (x, z), if any: which way it faces, how far off it is, and where its face lies.
// high: it must reach at least this far above your feet
function wallBy(x, z, high, side = null) {
  let best = null;
  for (const s of around(x, z)) {
    if (!s.box || s.h < me.y + high || s.lo > me.y + 1.75) continue;
    const dx = x - s.x, dz = z - s.z, gx = Math.abs(dx) - s.hx - 0.4, gz = Math.abs(dz) - s.hz - 0.4, onX = gx > gz, gap = onX ? gx : gz;
    if (gap > 0.32 || gap < -0.3 || (onX ? Math.abs(dz) > s.hz + 0.15 : Math.abs(dx) > s.hx + 0.15) || (best && best.gap <= gap)) continue;
    const w = { nx: onX ? Math.sign(dx) || 1 : 0, nz: onX ? 0 : Math.sign(dz) || 1, gap }; w.at = onX ? s.x + w.nx * s.hx : s.z + w.nz * s.hz;
    if (!side || same(w, side)) best = w;
  }
  return best;
}
const same = (a, b) => a && b && a.nx === b.nx && a.nz === b.nz && Math.abs(a.at - b.at) < 0.6;
// Along a wall in the direction you want to go, as long as there's enough of it
function wallRun(dx, dz) {
  if (me.vy > 5.5 || me.y - floorAt(me.x, me.z, me.y) < 0.45) return false;
  const w = wallBy(me.x, me.z, 1.3); if (!w || same(w, me.wallOff) || dx * w.nx + dz * w.nz > 0.25) return false;
  const along = w.nx ? dz : dx, way = Math.sign(along), ux = w.nx ? 0 : way, uz = w.nx ? way : 0, pace = me.vx * ux + me.vz * uz;
  if (Math.abs(along) < 0.5 || pace < 6 || !wallBy(me.x + ux * 1.6, me.z + uz * 1.6, 1.3, w)) return false;
  me.wall = { ...w, ux, uz, t: 0, lost: 0, v: clamp(Math.max(pace, config.sprint), 0, config.wallSpeed + 3) }; me.vy = clamp(me.vy * 0.4 + 1.6, 0.8, 3.2); me.hops = 1; me.slide = 0;
  sound.climb(); puff(me.x - w.nx * 0.35, me.y + 0.1, me.z - w.nz * 0.35, 8, 2.5); return true;
}
function offWall(leap) {
  const w = me.wall || me.wallWas; me.wall = null; me.wallOff = me.wallWas = w; me.wallAt = clock;
  if (!leap) return;
  me.wallAt = -9; me.vx = w.ux * w.v + w.nx * config.wallKick; me.vz = w.uz * w.v + w.nz * config.wallKick; me.vy = config.jump * 1.05; me.hops = 1; me.off = 1;
  sound.hop(); puff(me.x - w.nx * 0.35, me.y + 0.1, me.z - w.nz * 0.35, 12, 3.5);
}
// Up on to whatever you're pushing against, if the top is within reach and there's room to stand on it
function mantle(dx, dz) {
  const w = wallBy(me.x, me.z, 0.4); if (w) { if (dx * w.nx + dz * w.nz > -0.6) return false; dx = -w.nx; dz = -w.nz; }
  let last = me.y;
  for (let d = 0.3; d < 1.7; d += 0.2) {
    const x = me.x + dx * d, z = me.z + dz * d, h = floorAt(x, z, me.y + config.reach - 0.4);
    if (h - last < 0.5) { if (h - me.y > 0.4) return false; continue; }       // a slope, not a ledge
    const X = x + dx * 0.25, Z = z + dz * 0.25, rise = h - me.y, room = (px, pz, lo, hi) => !around(px, pz).some(s => s.h > lo + 0.36 && !(s.lo >= hi) && (s.box ? Math.abs(px - s.x) < s.hx + 0.3 && Math.abs(pz - s.z) < s.hz + 0.3 : hypot(px - s.x, pz - s.z) < s.r + 0.3));
    if (rise > config.reach || hypot(X, Z) > W.arena - 0.6 || me.vy > 0 && me.vy * me.vy / 2 / config.weight > rise - 0.3) return false;       // too high, off the map, or you'll clear it anyway
    if (Math.abs(floorAt(X, Z, h) - h) > 0.45 && floorAt(X, Z, h) > h || !room(X, Z, h, h + 1.7) || around(me.x, me.z).some(s => s.lo > me.y + 1 && s.lo < h + 1.7 && Math.abs(me.x - s.x) < s.hx + 0.25 && Math.abs(me.z - s.z) < s.hz + 0.25)) return false;
    me.climb = { t: 0, time: 0.2 + rise * 0.085, x: me.x, y: me.y, z: me.z, X, Z, h, dx, dz, v: clamp(hypot(me.vx, me.vz), 7, 13) };
    me.wall = null; me.vx = me.vy = me.vz = 0; me.ground = false; me.slide = 0; me.hops = 1; me.wallOff = null; sound.climb(); return true;
  }
  return false;
}
function climbOn(dt) {
  const c = me.climb; c.t += dt; const p = Math.min(1, c.t / c.time), up = 1 - (1 - Math.min(1, p / 0.72)) ** 2, over = clamp((p - 0.5) / 0.5, 0, 1);
  me.y = lerp(c.y, c.h + 0.02, up); me.x = lerp(c.x, c.X, over * over); me.z = lerp(c.z, c.Z, over * over); me.ground = false; me.off = 1;
  if (p < 1) return;
  me.climb = null; me.vx = c.dx * c.v; me.vz = c.dz * c.v; me.y = c.h; me.vy = 0; me.ground = true; me.off = 0; me.dipV -= 0.9; puff(me.x, me.y + 0.05, me.z, 6, 2);
}
// C: on the move it's a slide. Standing still you crouch, until you press it again, jump or break into a sprint
const heading = () => ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight'].some(k => keys.has(k));
function duckOrSlide() { if (me.flat) { me.flat = false; sound.step(underfoot(), 0.1, 0.85); } else if (me.duck) me.duck = false; else if (me.ground && !me.slide && !heading()) { me.duck = true; sound.step(underfoot(), 0.12, 0.85); } else me.slideWant = clock; }
// Z: flat on your belly. Slow, but low, quiet and steady. Z again, a jump or a fresh press of sprint gets you up, and C up to a crouch
function lie() { if (me.flat) getUp(); else me.flatWant = clock; }
function getUp() { me.duck = me.flat = false; me.rose = clock; sound.step(underfoot(), 0.14, 0.9); }
const tooWet = () => { const deep = wetAt(me.x, me.z); return deep > 0.35 && me.y < terrain(me.x, me.z) + deep; };
function lieDown() {
  if (hypot(me.vx, me.vz) > 6) { puff(me.x, me.y + 0.1, me.z, 10, 2.5); me.dipV -= 1; }
  Object.assign(me, { slide: 0, duck: true, flat: true, flatWant: -9, run: 0 }); sound.land(underfoot(), 0.25);
}
function walk(dt) {
  if (me.climb) { if (hook && hook.on) me.climb = null; else { climbOn(dt); return; } }
  const f = (keys.has('KeyW') || keys.has('ArrowUp')) - (keys.has('KeyS') || keys.has('ArrowDown'));
  const r = (keys.has('KeyD') || keys.has('ArrowRight')) - (keys.has('KeyA') || keys.has('ArrowLeft'));
  const l = hypot(f, r) || 1, stagger = f || r ? me.drunk * Math.sin(clock * 1.4) * 0.55 : 0, s = Math.sin(me.yaw + stagger), c = Math.cos(me.yaw + stagger);
  // Sprinting is only forwards, gets going within a stride, and stops when you aim. You can shoot from the hip without slowing down
  if (clock - me.flatWant < 0.4 && me.ground && !me.wings && !tooWet()) lieDown(); else if (me.flat && tooWet()) me.flat = false;
  const fast = !me.flat && (keys.has('ShiftLeft') || keys.has('ShiftRight')) && f > 0 && !(gun.want && !gun.mustRelease);
  if (me.duck && (fast || !me.ground && me.off > 0.25 || me.slide > 0 || me.wall || hook && hook.on || me.wings || keys.has('Space'))) { if (me.flat) getUp(); me.duck = false; }
  me.fast = fast; me.run = clamp(me.run + (fast ? dt / config.sprintUp : -dt * 5), 0, 1);
  const speed = (gun.want && !gun.mustRelease ? config.walk * spec().grip.slow : lerp(config.walk, config.sprint, me.run * (2 - me.run)) * spec().grip.move) * (me.cig > 0 ? config.rush.feet : 1) * (gun.trigger && spec().slow || 1) * (me.on.speed > 0 ? 1.3 : 1) * (me.numb > 0 ? 0.38 : me.slow > 0 ? 0.45 : 1) * (f < 0 ? config.back : r && !f ? config.sidle : 1) * (me.flat ? config.crawl : me.duck ? config.creep : 1);
  const tx = (-s * f + c * r) / l * speed, tz = (-c * f - s * r) / l * speed, grip = 1 - Math.exp(-(!me.ground ? f || r ? 3.4 : 0.6 : iceAt(me.x, me.z) && me.y < terrain(me.x, me.z) + 0.2 ? f || r ? 2.6 : 0.8 : f || r ? lerp(6.5, 5.5, me.run) : 5.5) * dt);     // builds up, glides out
  const pace = hypot(me.vx, me.vz);
  if (clock - me.slideWant < 0.25 && me.ground && !me.slide && pace > (gun.want && !(me.numb > 0 || me.slow > 0) ? 2.5 : 5.5) && clock - me.slideAt > 0.2) {      // pressed in the air, it goes off as you land. Aiming, you're slow but you can still slide
    const k = hypot(tx, tz) > 1 ? [tx, tz] : [me.vx, me.vz], n = hypot(...k);
    me.slide = config.slideTime; me.slideWant = -9; me.sdx = k[0] / n; me.sdz = k[1] / n; me.slideFrom = Math.min(config.slideSpeed + 3, Math.max(config.slideSpeed * lerp(0.75, 1, me.run), pace + 1.5));
    sound.slide(underfoot()); puff(me.x, me.y + 0.1, me.z, 18, 5);
  }
  const go = f || r ? [tx / speed, tz / speed] : null, air = !me.ground && !(hook && hook.on), wall = me.wall; if (me.ground) fold();
  if (wall) {
    const w = wallBy(me.x, me.z, 0.5, wall), into = go ? go[0] * wall.ux + go[1] * wall.uz : 0; wall.t += dt; wall.lost = w ? 0 : wall.lost + dt; if (w) wall.gap = w.gap;
    if (!air || wall.t > config.wallTime || wall.lost > 0.22 || into < 0.3 || go[0] * wall.nx + go[1] * wall.nz > 0.6 || clock - me.slideWant < 0.05 || (wall.t > 0.1 && wall.moved < wall.v * 0.4)) offWall(false);
  } else if (air && go && !me.wings) wallRun(...go);
  if (me.wings) { if (me.numb > 0 || me.climb || me.wall) fold(); else fly(dt, r); }
  if (me.wings || hook && hook.on) { /* the cloth or the rope is doing the work */ }
  else if (me.wall) {
    const w = me.wall, late = w.t / config.wallTime; w.v += (Math.max(w.v, config.wallSpeed) - w.v) * Math.min(1, dt * 4);
    me.vx = w.ux * w.v - w.nx * (w.lost ? 0 : (w.gap - 0.12) * 9); me.vz = w.uz * w.v - w.nz * (w.lost ? 0 : (w.gap - 0.12) * 9); me.vy -= config.weight * lerp(0.1, 0.32, late) * dt;
    const before = Math.floor(me.step); me.step += w.v * dt * 0.36; if (Math.floor(me.step) !== before) { sound.run('hard', 0.42); puff(me.x - w.nx * 0.4, me.y + 0.1, me.z - w.nz * 0.4, 3, 2); }
  }
  else if (me.slide > 0) {
    me.slide = Math.max(0, me.slide - dt); if (!me.slide) me.slideAt = clock;
    const k = 1 - me.slide / config.slideTime, v = lerp(me.slideFrom, config.sprint * 0.95, k * k), bend = hypot(tx, tz) > 1 ? 2.2 * dt : 0;     // steers a little
    me.sdx += (tx / speed - me.sdx) * bend; me.sdz += (tz / speed - me.sdz) * bend; const n = hypot(me.sdx, me.sdz) || 1; me.sdx /= n; me.sdz /= n;
    me.vx = me.sdx * v; me.vz = me.sdz * v;
    if (Math.random() < dt * 45) puff(me.x + me.sdx * 0.6, me.y + 0.05, me.z + me.sdz * 0.6, 2, 3.5);
  } else {
    const hold = !me.ground && pace > speed + 1 ? 0.3 : 1;       // jumping out of a slide carries its speed
    const ax = (tx - me.vx) * grip * hold, az = (tz - me.vz) * grip * hold, k = me.ground ? Math.min(1, config.push * dt / (hypot(ax, az) || 1)) : 1; me.vx += ax * k; me.vz += az * k;
  }
  if (me.ground) me.off = 0; else me.off = (me.off || 0) + dt;
  if (keys.has('Space') && me.vy <= 0.01 && (me.ground || me.off < 0.1) && !(clock - me.rose < 0.35)) { me.vy = config.jump; sound.step(underfoot(), 0.4, 1.1); me.ground = false; me.off = 1; me.jumpWant = -9; if (me.slide > 0) { me.slide = 0; me.slideAt = clock; } }
  else if (clock - me.jumpWant < 0.16 && air) {          // a fresh press in the air: off the wall, a second jump, or the wings
    if (me.wings) { me.jumpWant = -9; fold(); }
    else if (me.wall || clock - me.wallAt < 0.16) { me.jumpWant = -9; offWall(true); }
    else if (me.hops > 0 && !(me.vy < -2 && me.y + me.vy * 0.11 < floorAt(me.x, me.z, me.y)) && !(go && mantle(...go))) {      // about to land: save it for the ground
      me.jumpWant = -9; me.hops--; me.burn = config.boost.time; me.vy = Math.max(me.vy, config.boost.kick); const v = Math.max(pace, speed * 0.8); if (go) { me.vx += (go[0] * v - me.vx) * 0.4; me.vz += (go[1] * v - me.vz) * 0.4; }
      me.dipV -= 0.8; sound.hop(); puff(me.x, me.y + 0.1, me.z, 14, 3.5);
    }
    else if (me.hops < 1 && !W.mp && !(me.burn > 0) && me.y - floorAt(me.x, me.z, me.y) > 2.2) { me.jumpWant = -9; spread(); }
    if (me.climb) { me.jumpWant = -9; return; }
  }
  if (me.burn > 0) {                                     // thrusters: they push for as long as the key is held, up to a point
    const B = config.boost, on = B.time - me.burn; me.burn = me.ground || me.wall || hook && hook.on || (on > B.least && !keys.has('Space')) ? 0 : Math.max(0, me.burn - dt);
    if (me.burn > 0) {
      me.vy += clamp(B.rise - me.vy, 0, B.pull * dt) + config.weight * dt; if (go) { me.vx += (go[0] * Math.max(pace, speed) - me.vx) * Math.min(1, dt * 5); me.vz += (go[1] * Math.max(pace, speed) - me.vz) * Math.min(1, dt * 5); }
      if (Math.random() < dt * 50) { const c = Math.cos(me.yaw), s = Math.sin(me.yaw), q = Math.random() < 0.5 ? -0.2 : 0.2; puff(me.x + c * q + s * 0.2, me.y + 0.7, me.z - s * q + c * 0.2, 2, 1.6, [0.6, 0.85, 1], 0.7, 0.06); }
    }
  }
  if (hook && hook.on) reel(dt, go ? go[0] : 0, go ? go[1] : 0, f < 0); else if (!me.wall && !me.wings) me.vy -= config.weight * dt;
  const X0 = me.x, Z0 = me.z; me.x += me.vx * dt; me.z += me.vz * dt; me.y += me.vy * dt;
  pushFromCar(me, 0.4);
  if (me.vy > 0) for (const s of around(me.x, me.z)) if (s.lo > me.y && me.y + 1.8 > s.lo && me.y + 1.8 - me.vy * dt < s.lo + 0.15 && Math.abs(me.x - s.x) < s.hx + 0.1 && Math.abs(me.z - s.z) < s.hz + 0.1) { me.y = s.lo - 1.8; me.vy = 0; }      // mind your head
  const bumped = unstick(me, 0.4, me.y); if (me.wall && dt > 0) me.wall.moved = hypot(me.x - X0, me.z - Z0) / dt;
  if (me.wings && dt > 0) { const was = hypot(me.vx, me.vz) * dt; if (bumped && hypot(me.x - X0, me.z - Z0) < was * 0.55) { const d = facing(me.yaw, 0); fold(); me.hops = 1; if (mantle(d[0], d[2])) return; me.vx *= 0.25; me.vz *= 0.25; me.vy = Math.max(me.vy, -2); shake = Math.max(shake, 0.25); sound.step('hard', 0.6, 0.8); } }        // flew into something
  if (bumped && go && air && !me.wall && !me.wings && mantle(...go)) return;
  { const lid = W.lid(me.x, me.z) - 2.2; if (me.y > lid) { me.y = lid; me.vy = Math.min(0, me.vy); } }       // bumped your head on the glass
  const floor = floorAt(me.x, me.z, me.y);
  if (me.y <= floor || (me.ground && me.y - floor < 0.36 && me.vy <= 0)) {
    if (me.wings) { const v = hypot(me.vx, me.vz); fold(); if (v > 8) { Object.assign(me, { slide: config.slideTime * 1.2, sdx: me.vx / v, sdz: me.vz / v, slideFrom: Math.min(v, config.slideSpeed + 7) }); sound.slide(underfoot()); puff(me.x, floor + 0.1, me.z, 22, 5); } }        // and skid to a stop
    if (me.vy < -3) me.dipV -= Math.min(3.2, -me.vy * 0.22);     // knees
    if (me.vy < -9) puff(me.x, floor, me.z, 10, 2.5); if (me.vy < -3) sound.land(underfoot(me.x, floor, me.z), clamp(-me.vy / 16, 0.15, 1));
    me.y = floor; me.vy = 0; me.ground = true; me.hops = 1; me.wall = me.wallOff = null; me.wallAt = -9;
  } else me.ground = false;
  if (me.ground && lavaAt(me.x, me.z) && me.y < terrain(me.x, me.z) + 1 && !(clock < me.burnAt)) { me.burnAt = clock + 0.35; hurtMe(18, me.x, me.z); puff(me.x, me.y + 0.3, me.z, 14, 4, [1, 0.45, 0.1], 0.6, 0.1); me.vy = 7; me.ground = false; }       // hot
  const v = hypot(me.vx, me.vz);
  if (me.ground && v > 1 && !me.slide) {
    const before = Math.floor(me.step); me.step += v * dt * lerp(0.42, 0.34, me.run);
    if (Math.floor(me.step) !== before) { if (me.run > 0.5 && !calm) me.dipV -= 0.55 * me.run; const deep = wetAt(me.x, me.z); if (deep > 0.05 && me.y < terrain(me.x, me.z) + deep) puff(me.x, me.y + deep, me.z, 7, 2.4, [0.75, 0.9, 0.95], 0, 0.07); if (me.run > 0.4) sound.run(underfoot(), lerp(0.24, 0.42, me.run)); else sound.step(underfoot(), me.flat ? 0.05 : me.duck ? 0.09 : lerp(0.2, 0.34, me.run)); }
  }
}
const rushed = () => me.cig > 0 ? config.rush.hands : 1;       // how quick your hands are
const lowered = () => me.tote > 0.12;
function stepMe(dt) {
  stepVices(dt); glide(dt); stepHook(dt); sound.thrust(me.burn > 0, hook && hook.on ? clamp(hypot(me.vx, me.vy, me.vz) / HOOK.speed, 0.3, 1.2) * (keys.has('KeyS') ? 0.01 : 1) : 0, me.wings ? clamp(hypot(me.vx, me.vy, me.vz) / 34, 0.3, 1.2) : hook && hook.on ? 0.3 : 0);
  { const out = me.wings && !gun.want && !gun.trigger && gun.reload <= 0 && !gun.wheel && clock - me.shotAt > 0.7 ? 1 : 0; me.spread += (out - me.spread) * (1 - Math.exp(-(out ? 8 : 18) * dt)); }       // arms out, until you want your gun
  if (me.driving) {                                      // you are wherever the car is
    me.climb = me.wall = null; fold(); me.spread = 0;
    Object.assign(me, { x: car.x, y: car.y, z: car.z, vx: car.vx, vy: 0, vz: car.vz });
    if (!(clock < me.burnAt) && lavaAt(car.x, car.z) && car.y < terrain(car.x, car.z) + 1) { me.burnAt = clock + 0.35; hurtMe(14, car.x, car.z); puff(car.x, car.y + 0.3, car.z, 14, 4, [1, 0.45, 0.1], 0.6, 0.1); }
    if (me.gunner) stepBedGun(dt);
    else if (clock - me.lookAt > 1 && hypot(car.vx, car.vz) > 3) {     // camera drifts back behind the car
      const d = car.yaw + Math.PI - me.yaw, k = Math.min(1, dt * 3.5);
      me.yaw += Math.atan2(Math.sin(d), Math.cos(d)) * k; me.pitch += (-0.13 - me.pitch) * k;
    }
  } else walk(dt);
  if (me.leech > 0 && me.hp > 0) { const n = Math.min(me.leech, 45 * dt); me.leech = me.hp < 100 ? me.leech - n : 0; me.hp = Math.min(100, me.hp + n); }
  if (me.hp >= 100) me.mend = false;
  if ((me.mend || clock - me.hurtAt > config.heal.wait) && !W.mp) me.hp = Math.min(100, me.hp + config.heal.rate * dt);

  if (spec().noAim && !me.driving) gun.want = false;        // nothing to look down
  // Scope: up takes as long as the gun's grip says, and every shot drops it so you must scope again
  const up = !me.driving && !me.climb && gun.want && !gun.mustRelease && gun.reload <= 0 && gun.draw <= 0 && !gun.wheel && (gun.bolt <= 0 || !spec().bolt), was = scoped();
  // Sprinting, the gun comes down across you. It has to come back up before you can fire or aim, and stays up between shots. Leaving the ground brings it up
  const busy = gun.trigger || gun.want || clock - (gun.asked ?? -9) < 0.45 || clock - me.shotAt < 0.5;
  const down = !me.driving && !me.climb && !me.wall && !me.slide && me.fast && !busy && (me.ground || me.off < 0.12) && me.run > 0.25 && gun.reload <= 0 && gun.bolt <= 0 && !gun.wheel; if (me.driving || me.climb) me.run = 0;
  me.tote = clamp(me.tote + (down ? dt / 0.28 : -dt * (busy ? 1.7 : 1) / spec().grip.out), 0, 1);
  gun.scope = clamp(gun.scope + (up && me.tote < 0.5 ? dt * rushed() * (me.numb > 0 ? 0.4 : 1) : -dt * 1.4) / spec().grip.aim, 0, 1);
  if (scoped() && !was) { gun.upAt = clock; sound.scope(); }
  const held = scoped() ? clock - gun.upAt : 0, sway = calm || me.cig > 0 ? 0 : clamp(held - 0.6, 0, 2.5) * (me.flat ? 0.0005 : me.duck ? 0.0012 : 0.0026);     // lingering costs you
  me.swayX = Math.sin(clock * 1.3) * sway; me.swayY = Math.sin(clock * 2.1) * sway * 0.7;
  const wobble = calm ? 0 : me.drunk * me.drunk * lerp(0.07, 0.014, gun.scope) * (me.cig > 0 ? 0.5 : 1);
  me.swayX += Math.sin(clock * 0.9) * wobble + Math.sin(clock * 1.7 + 1) * wobble * 0.5; me.swayY += Math.sin(clock * 1.2 + 2) * wobble * 0.6;
  if (onGun()) rigSway();
  settle(dt);
  gun.bolt = Math.max(0, gun.bolt - dt);
  gun.draw = Math.max(0, gun.draw - dt); gun.show = up || gun.bolt > 0 ? 0 : Math.max(0, (gun.show || 0) - dt);
  const A = slot(), S = spec();
  if (gun.reload > 0 && (gun.reload -= dt * rushed()) <= 0) { gun.reload = 0; for (const q of gun.todo) q.f(); gun.todo = []; const n = Math.min(S.mag - A.ammo, A.spare); A.ammo += n; A.spare -= n; }
  if (gun.todo.length) { const due = gun.todo.filter(q => (q.t -= dt * (gun.reload > 0 ? rushed() : 1)) <= 0); if (due.length) { gun.todo = gun.todo.filter(q => q.t > 0); for (const q of due) q.f(); } }
  if (gun.again && gun.bolt <= 0) { gun.again = false; reload(); }
  const pull = gun.trigger && !me.driving && !gun.wheel && gun.reload <= 0 && gun.draw <= 0;
  gun.spin = clamp(gun.spin + (pull ? dt : -dt * 1.5), 0, S.spinUp || 1); gun.turn = (gun.turn || 0) + gun.spin * dt * 40;
  if (pull && (S.auto || fanned(S, gun.scope))) fire(); else if (clock - (gun.asked ?? -9) < 0.45 && !lowered()) fire();        // pulled while the gun was still down: it goes off once it's up
  if (!slot().ammo && gun.bolt <= 0 && gun.reload <= 0) reload();
  stepLoot(dt);
}

/* ---------- Ciggies and booze ---------- */
// A cigarette's a rush: faster on your feet, quicker to aim and reload, dead steady, and every shot hits harder. You cough when it's done.
// A drink heals half of you at once, starts the rest coming back and numbs you, but you sway, the car stops listening, and crashes hurt and cost points.
const DRUNK = ['', 'Tipsy', 'Drunk', 'Hammered'], drunkLevel = () => me.drunk < 0.08 ? 0 : me.drunk < 0.4 ? 1 : me.drunk < 0.75 ? 2 : 3;
const tipsy = () => atWheel() ? 1 + drunkLevel() : 1;                  // points multiplier behind the wheel
const underInfluence = () => tipsy() > 1 ? `Drink driving x${tipsy()}: ` : '';
function smoke() {
  if (me.cig > 0) return;
  if (!me.cigs) { pop(`Out of ${W.ciggies}`); return; }
  if (W.mp) ask({ t: 'smoke' }); else if (guest) ask({ t: 'act', k: 'smoke' });
  me.cigs--; me.cig = config.rush.time; me.perkAt = clock; sound.light(); pop(`${W.ciggies}: nicotine rush`, 'gold');
}
function drink() {
  if (me.sip > 0) return;
  if (!me.drinks) { pop(`Out of ${W.booze}`); return; }
  if (W.mp) ask({ t: 'drink' }); else if (guest) ask({ t: 'act', k: 'drink' });
  me.drinks--; me.sip = 1; sound.gulp();
}
function stepVices(dt) {
  if (me.sip > 0 && (me.sip -= dt) <= 0) {
    me.sip = 0;
    if (me.drunk > 0.85) {                               // one too many
      me.drunk = 0.45; me.hp = Math.max(5, me.hp - 15); me.hurtAt = clock; me.mend = false; shake = 0.7; sound.burp(); pop('One too many');
      const d = facing(me.yaw, 0); puff(me.x + d[0] * 0.9, me.y + 1.2, me.z + d[2] * 0.9, 45, 3, [0.55, 0.72, 0.2], 0, 0.09);
    } else { me.drunk = Math.min(1, me.drunk + 0.3); me.hp = Math.min(100, me.hp + config.booze); me.mend = true; me.perkAt = clock; pop(`${W.booze} +${config.booze} health`, 'gold'); if (drunkLevel() > 1) sound.burp(); }
  }
  me.drunk = Math.max(0, me.drunk - dt / 90);
  if (me.cig > 0) {
    me.cig = Math.max(0, me.cig - dt); if (!me.cig) sound.cough();
  }
  if (me.on.regen > 0) me.hp = Math.min(100, me.hp + 10 * dt);
  for (const k in me.on) if (me.on[k] > 0 && (me.on[k] -= dt) <= 0) { me.on[k] = 0; pop(`${POWERS[k].name} over`); }
}
