/* Giants: what they do with their turns, and the shockwaves they send out */
'use strict';

function ring(x, z, max, dmg) { rings.push({ x, z, r: 1, max, dmg, hit: false }); sound.stomp(); shake = Math.max(shake, clamp(1.4 - hypot(me.x - x, me.z - z) / 45, 0, 1)); puff(x, terrain(x, z) + 0.2, z, 40, 9, W.dust, 0, 0.2); }
// Shockwaves roll outwards along the ground: jump them
function stepRings(dt) {
  for (const q of rings) {
    q.r += (q.v || 13) * dt;
    const d = hypot(me.x - q.x, me.z - q.z);
    if (!q.hit && Math.abs(d - q.r) < 0.7 && (me.driving ? car.ground : me.y - terrain(me.x, me.z) < 0.45)) { q.hit = true; hurtMe(Math.round(q.dmg * (1 - q.r / q.max * 0.5)), q.x, q.z); if (!me.driving && mode === 'playing') { me.vy = 5; me.ground = false; } }
  }
  rings = rings.filter(q => q.r < q.max);
}
function lob(x, y, z, spread, speed, size, dmg, color) { speed *= foeDial.toss;
  const far = hypot(me.x - x, me.z - z) / speed, tx = me.x + me.vx * far * 0.7 + rand(-spread, spread), tz = me.z + me.vz * far * 0.7 + rand(-spread, spread), time = Math.max(0.3, hypot(tx - x, tz - z) / speed);
  balls.push({ x, y, z, vx: (tx - x) / time, vz: (tz - z) / time, vy: (me.y + 0.8 - y) / time + 4.5 * time, r: size, dmg, t: 0, color });
}
function stepGiant(f, T, dt, d, dx, dz) {
  const S = f.scale, set = state => { f.state = state; f.st = 0; f.struck = false; };
  f.hurt = Math.max(0, f.hurt - dt * 3); f.st += dt; f.cool -= dt;
  const apart = () => {                                  // you can't stand inside one
    const px = me.x - f.x, pz = me.z - f.z, l = hypot(px, pz) || 0.01, room = T.girth * S * 0.9 + 0.4;
    if (!me.driving && l < room && Math.abs(f.air) < 1.5 && me.y - f.y < T.mid * 2 * S) { me.x += px / l * (room - l); me.z += pz / l * (room - l); }
  };
  if (W.lab) {                                           // on show: stands there, and the lorry keeps changing its mind
    f.awake = false; f.air = 0; f.y = terrain(f.x, f.z);
    const goal = Math.floor(clock / 9) % 2; f.state = goal ? 'stand' : 'truck'; f.morph += clamp(goal - f.morph, -dt / 1.3, dt / 1.3);
    apart(); return;
  }
  if (!f.awake && d < T.sight && !(me.on.camo > 0)) { f.awake = true; f.cool = 1.5; sound.horn(); }
  if (f.awake && (d > T.sight * 1.5 || me.on.camo > 0)) { f.awake = false; f.goalAt = -1; }
  if (!f.awake && (f.goalAt < clock || hypot(f.gx - f.x, f.gz - f.z) < 8)) { const a = rand(0, TAU), q = Math.sqrt(Math.random()) * (W.arena - 25); f.gx = Math.cos(a) * q; f.gz = Math.sin(a) * q; f.goalAt = clock + 60; }
  const tx = f.awake ? dx : f.gx - f.x, tz = f.awake ? dz : f.gz - f.z, round = inTown(f.x, f.z) ? streets(f, f.x + tx, f.z + tz) : null, want = (round ? Math.atan2(round[0], round[1]) : Math.atan2(tx, tz)) + (clock < f.skirt ? (f.way || 1) * 1.35 : 0);       // up against a building: go round it
  const turn = rate => { const a = Math.atan2(Math.sin(want - f.yaw), Math.cos(want - f.yaw)); f.yaw += clamp(a, -rate * dt, rate * dt); return Math.abs(a); };
  const go = v => { f.x += Math.sin(f.yaw) * v * dt; f.z += Math.cos(f.yaw) * v * dt; f.phase += v * dt / S * 0.55; };
  const bump = (reach, dmg) => { if (!f.struck && d < reach + (me.driving ? 1 : 0) && Math.abs(me.y - f.y) < 3) { f.struck = true; f.atk = BLOW; hurtMe(dmg, f.x, f.z); sound.crash(1); } };
  const at = (along, across, y) => [f.x + Math.sin(f.yaw) * along * S + Math.cos(f.yaw) * across * S, f.y + y * S, f.z + Math.cos(f.yaw) * along * S - Math.sin(f.yaw) * across * S];

  {
    const goal = f.state === 'truck' ? 0 : 1;
    if (f.morph !== goal) {                              // folding up or unfolding: sparks, noise, no moving
      f.morph += clamp(goal - f.morph, -dt / 1.3, dt / 1.3); f.st = 0; f.cool = Math.max(f.cool, 0.8);
      if (Math.random() < 0.3) puff(f.x + rand(-2, 2), f.y + rand(1, 7), f.z + rand(-2, 2), 3, 5, [1, 0.7, 0.2], 1, 0.08);
    } else if (f.state === 'truck') {
      const off = f.awake && d < 13 ? 9 : turn((f.awake ? 1.3 : 0.8) * (inTown(f.x, f.z) ? 2 : 1));
      go(inTown(f.x, f.z) && off > 0.3 && off < 9 ? 5 : f.awake ? (off < 0.8 || off === 9 ? 18 : 9) : 10);
      if (Math.random() < 0.4) puff(...at(-4, rand(-1.5, 1.5), 0.3), 2, 4, W.dust, 0, 0.14);
      if (Math.random() < 0.12) puff(...at(-4.3, rand(-1, 1), 1.8), 1, 2, T.scarf, 0.3, 0.16);
      if (f.awake) {
        bump(3.3 * S, T.dmg); if (d < 14) f.close = true;
        if (f.st > 9 || f.struck || (f.close && d > 20)) { if (d < 60) { f.close = false; set('stand'); sound.shift(); } }
      }
    } else if (!f.awake || (f.st > 20 && f.state === 'stand') || (d > 75 && f.state === 'stand')) { set('truck'); sound.shift(); }
    else if (f.state === 'stomp') {
      if (f.st > 1.05) { ring(...[at(1.5, 1, 0)].map(q => [q[0], q[2]])[0], 19 * S, T.dmg); const t = f.since; set('stand'); f.st = t; f.cool = T.rest; }
    } else if (f.state === 'spew') {
      turn(1.2);
      if ((f.next -= dt) <= 0) { f.next = 0.13; const m = at(1.7, rand(-0.8, 0.8), 7.4); lob(...m, 5, 21, rand(0.28, 0.5), 9, T.scarf); puff(...m, 3, 4, T.scarf, 0.3, 0.14); sound.flump(0.3); }
      if (f.st > 1.9) { const t = f.since; set('stand'); f.st = t; f.cool = T.rest; loadUp(f, 1.9); }
    } else {
      turn(0.9); const was = Math.floor(f.phase / Math.PI); if (d > 7 * S) go(4.6);
      if (Math.floor(f.phase / Math.PI) !== was) { hiss(300, 60, 0.3, clamp(24 / d, 0.05, 0.7)); shake = Math.max(shake, clamp(0.5 - d / 70, 0, 0.5)); }
      if (f.cool <= 0) { const t = f.st; if (d < 13 * S) { set('stomp'); f.since = t; sound.aim(); } else if (d < 70) { set('spew'); f.since = t; f.next = 0.5; sound.growl(1); } }
    }
  }
  const edge = hypot(f.x, f.z), most = W.arena - 5; if (edge > most) { f.x *= most / edge; f.z *= most / edge; }
  {               // too big for the shops, but wades through the traffic. Out of town it shoves past trees as well
    const feet = terrain(f.x, f.z) + 1.6 + (inTown(f.x, f.z) ? 2 : 0), wild = !inTown(f.x, f.z), body = unstick(f, Math.min(4, T.girth * S * 0.85), feet, W.arena, 3, wild), head = headClear(f, T.nose * S * 0.85, feet, wild);
    if ((body || head) && wild) { if (!(clock < f.skirt)) f.way = Math.sin(want - Math.atan2(f.x - f.wasX, f.z - f.wasZ)) > 0 ? -1 : 1; f.skirt = clock + 0.9; }
  }
  f.wasX = f.x; f.wasZ = f.z;
  f.y = terrain(f.x, f.z) + f.air;
  apart();
}
