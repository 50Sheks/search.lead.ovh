/* Puffs and sparks, and the special effects weapons get from tier 4 */
'use strict';

/* ---------- Dust, feathers and sparks ---------- */
function puff(x, y, z, n, speed, color = W.dust, glow = 0, size = 0.09) {
  for (let i = 0; i < n && bits.length < 600; i++) {
    const a = rand(0, TAU), u = rand(-0.4, 1), v = speed * rand(0.3, 1);
    bits.push({ x, y, z, vx: Math.cos(a) * v, vy: u * v + 1.5, vz: Math.sin(a) * v, r: size * rand(0.5, 1.3), t: 0, life: rand(0.5, 1.2), color, glow });
  }
}

/* ---------- Special effects ---------- */
let bursts = [], glims = [], aura = 0;                   // flashes of coloured light, everything that lights up what's around it this frame, and the tint round the screen
let via = null, spells = [];                             // via: the weapon behind whatever damage is being done right now
const FORCE = { vamp: 'Bled dry', sith: 'Force lightning', inferno: 'Burnt', star: 'Sent to space', mutiny: 'Mutiny' };
// Hurt something with an effect rather than a bullet, pushed away from x, z
function strike(f, amount, label, x, z) {
  if (f.hp <= 0 || f.turned > 0) return;
  const a = f.x - x, b = f.z - z, l = hypot(a, b) || 1; if (damage(f, amount * extra(f), 'blast', [a / l, 0, b / l])) { hitMark(true); award(TYPES[f.type].worth + 25, label); }
}
function stun(f, t) { if (TYPES[f.type].roam) return; f.held = Math.max(f.held || 0, t); f.aim = f.wind = f.slide = f.dive = f.atk = 0; f.locked = false; }
function slowDown(f, t, pace) { if (f.turned > 0) return; f.slowBy = f.slow > 0 ? Math.min(f.slowBy, pace) : pace; f.slow = Math.max(f.slow || 0, t); }
const canTurn = f => !TYPES[f.type].boss && !TYPES[f.type].roam && foes.reduce((n, g) => n + (g.turned > 0), 0) < 5;
// The katana's slash, from the right round to the left. own: yours, where the sword itself is in your hand
let slashes = [];
function slashAt(x, y, z, yaw, reach, own) { slashes.push({ x, y, z, yaw, reach, own, at: clock }); }
function drawSlashes(L, G) {
  slashes = slashes.filter(q => clock - q.at < 0.38 && clock >= q.at);
  for (const q of slashes) {
    const t = (clock - q.at) / 0.38, front = Math.min(1, t * 2.4), n = 26, gone = 1 - clamp((t - 0.4) / 0.6, 0, 1), M = trs(q.x, q.y, q.z, q.yaw, 0, -0.2);
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n; if (k > front) break; const a = lerp(-SLASH.side, SLASH.side, k), fade = Math.max(0, 1 - (front - k) * 1.1) * gone * Math.sin(Math.min(1, k * 4) * Math.PI / 2); if (fade < 0.03) continue;
      for (const [r, w, c, s] of [[0.93, 0.14, [1, 1, 1], 0.75], [0.84, 0.9, [1, 0.35, 0.28], 0.3], [0.62, 1.5, [1, 0.2, 0.16], 0.12]]) { const R = q.reach * r; G.box.add(mul(M, trs(-Math.sin(a) * R, 0, -Math.cos(a) * R, a, 0, 0, SLASH.side * 2 * R / n * 1.04, 0.02, w)), ...c, s * fade); }
    }
    glim(q.x - Math.sin(q.yaw) * 2, q.y, q.z - Math.cos(q.yaw) * 2, 2.5 * gone, [1, 0.45, 0.35]);
    if (!q.own && t < 0.6) drawThrown(mul(mul(M, trs(0, 0, 0, lerp(-SLASH.side, SLASH.side, front))), trs(0, 0, -0.6, 0, -Math.PI / 2, 0, 1.2)), 'katana', L, G);
  }
}
const nearest = (x, z, most, ok) => { let best = null; for (const g of foes) { if (g.hp <= 0 || g.turned > 0 || (TYPES[g.type].roam && g.air < -1.2) || !ok(g)) continue; const l = hypot(g.x - x, g.z - z); if (l < most) { most = l; best = g; } } return best; };
// Does this hit set it off?
function proc(S, f) {
  if (!S || !S.fx || S.fx === 'vamp' || f.hp <= 0 || clock < me.fxAt || (S.fx === 'mutiny' && !canTurn(f))) return null;
  if (me.fxGun === S && clock < me.fxRoll) return null;  // this shot has had its go
  me.fxGun = S; me.fxRoll = clock + S.rate * 0.9;
  if (Math.random() * 100 >= fxOdds(S, S.fx)) return null;
  me.fxAt = clock + FX[S.fx].rest; return S.fx;
}
// The big coloured flash every special effect starts with: a ball of light, a pillar, a shockwave and a tint round the screen
function burst(x, y, z, color, r, life = 0.5, pillar = 0) {
  bursts.push({ x, y, z, color, r, life, pillar, t: 0 }); const near = clamp(1.3 - hypot(x - me.x, z - me.z) / 32, 0, 1);
  if (near * r * 0.045 > aura) { aura = Math.min(0.28, near * r * 0.045); $.aura.style.color = css(color); } shake = Math.max(shake, near * Math.min(0.25, r * 0.03));
}
const shock = (x, z, r, color, v = 20) => rings.push({ x, z, r: 0.5, max: r, dmg: 0, hit: true, color, v });
const glim = (x, y, z, w, color) => glims.push([x, y, z, w, color]);
function announce(kind, f, big) { if (guest) showCast(kind, f, big); const F = FX[kind], H = heart(f); pop(big ? `${F.name} II` : F.name, 'gold', css(F.color)); burst(...H, F.color, big ? 3.6 : 2.2, big ? 0.55 : 0.4, big ? 9 : 0); shock(f.x, f.z, big ? 5 : 2.8, F.color, 14); tone('sine', big ? 100 : 130, 40, big ? 0.4 : 0.25, big ? 0.35 : 0.22); }
const CAST = {
  sith(f, big) {
    const C = FX.sith.color, H = heart(f), done = new Set([f]); let from = H; hiss(9000, 1200, 0.25, 0.45, 'bandpass'); tone('sawtooth', 1200, 90, 0.22, 0.11);
    if (big) {                                           // out of a clear sky
      for (let i = 0; i < 2; i++) zap([H[0] + rand(-5, 5), H[1] + 36, H[2] + rand(-5, 5)], H, C, 4, 0.45); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + rand(-0.4, 0.4), x = f.x + Math.cos(a) * 4, z = f.z + Math.sin(a) * 4; zap(H, [x, terrain(x, z) + 0.15, z], C, 2.4, 0.45); } f.volts = clock + 1.2; flash = Math.max(flash, 0.35); sound.crash(0.6); sound.boom(0.2); shake = Math.max(shake, 0.2); puff(...H, 18, 7, C, 1, 0.09);
      for (const g of [...foes]) { const l = Math.max(0, hypot(g.x - f.x, g.z - f.z) - TYPES[g.type].girth * g.scale); if (l < 5 && Math.abs(g.y - f.y) < 6) { stun(g, 0.9); strike(g, 260 * (1 - l / 5 * 0.6), FORCE.sith, f.x, f.z); } }
    } else { stun(f, 0.7); f.volts = clock + 0.8; sound.crash(0.25); puff(...H, 12, 5, C, 1, 0.07); strike(f, 45, FORCE.sith, f.x, f.z); }
    for (let i = 0; i < (big ? 4 : 2); i++) {
      const g = nearest(from[0], from[2], big ? 11 : 7, q => !done.has(q)); if (!g) break;
      done.add(g); const h = heart(g); zap(from, h, C, big ? 3.2 : 2.2, big ? 0.5 : 0.4); g.volts = clock + (big ? 1.1 : 0.7); puff(...h, 8, 5, C, 1, 0.07); stun(g, big ? 0.8 : 0.5); strike(g, big ? 130 : 45, FORCE.sith, from[0], from[2]); from = h;
    }
  },
  inferno(f, big) {
    hiss(900, 300, 0.4, 0.4); puff(...heart(f), big ? 24 : 14, 6, [1, 0.5, 0.1], 1, 0.12); if (big) sound.boom(0.25);
    if (big) { f.burn = 4; spells.push({ kind: 'fire', f, x: f.x, y: f.y, z: f.z, t: 0, life: 4, tick: 0 }); return; }
    const g = f.hp > 0 ? f : nearest(f.x, f.z, 6, () => true); if (g) g.burn = Math.max(g.burn || 0, 3.5);                    // jumps to a neighbour if that finished it off
  },
  star(f, big) {
    const H = heart(f), top = H[1] + 0.9 + 0.6 * f.scale; tone('sine', 220, 50, 0.6, 0.35); hiss(300, 2000, big ? 1 : 0.7, 0.28, 'bandpass'); puff(H[0], top, H[2], big ? 26 : 14, 6, FX.star.color, 1, 0.09); if (big && !TYPES[f.type].boss) strike(f, 1e6, FORCE.star, f.x, f.z);
    fields.push(big ? { kind: 'hole', S: { shell: 'hole', dmg: 380, reach: 7.5, safe: true, gentle: true, label: FORCE.star }, x: H[0], y: Math.min(top, H[1] + 2.5), z: H[2], t: 0, life: 2.8, far: 18, size: 1.4, C: FX.star.color, dot: 18, fling: 11 }
      : { kind: 'hole', S: { shell: 'hole', dmg: 130, reach: 6, safe: true, gentle: true, label: FORCE.star }, x: H[0], y: Math.min(top, H[1] + 2.5), z: H[2], t: 0, life: 1.3, far: 9, size: 0.8, C: FX.star.color, fling: 8 });
  }
};
// Vampirism: what a kill's worth, given back over a second or so. At tier 5 it also takes it out of everybody round about
function drain(f, big) {
  const V = FX.vamp, T = TYPES[f.type], major = T.boss || T.roam, i = big ? 1 : 0, H = heart(f); if (T.still) return;
  me.leech = Math.min(100, (me.leech || 0) + (major ? V.major : V.minor)[i]); tone('sine', 70, 48, 0.28, 0.3); spells.push({ kind: 'blood', told: true, x: H[0], y: H[1], z: H[2], n: major ? 26 : 10, t: 0, life: 0.75 });
  puff(...H, major ? 26 : 12, 4, V.color, 0.7, 0.07); if (!big) return; if (guest) showCast('vamp', f, true);
  burst(...H, V.color, 2.6, 0.45); shock(f.x, f.z, V.reach, V.color, 22); hiss(700, 180, 0.35, 0.25);
  for (const g of [...foes]) { const l = Math.max(0, hypot(g.x - f.x, g.z - f.z) - TYPES[g.type].girth * g.scale); if (g === f || l > V.reach || Math.abs(g.y - f.y) > 6) continue; const h = heart(g); zap(H, h, V.color, 1.6, 0.3); strike(g, V.blast * (1 - l / V.reach * 0.6), FORCE.vamp, f.x, f.z); }
}
// Lockdown has to get in before the damage, so that a kill counts as a kill while stalled
function spikeUp(f, big) { f.spiked = true; stall(f, TYPES[f.type].boss ? 1.2 : 3.5); if (big) spells.push({ kind: 'spikes', x: f.x, z: f.z, list: [], next: 0.2, n: 0, t: 0, life: 10 }); }
// The spikes come out: the nearer, the worse
function shatter(x, y, z, R0, hard) {
  puff(x, y + 0.8, z, 32, 10, [0.75, 0.93, 1], 0.6, 0.12); burst(x, y + 1, z, FX.lock.color, R0 * 0.45, 0.45); hiss(7000, 1800, 0.35, 0.35, 'bandpass'); sound.crash(0.25); rings.push({ x, z, r: 0.5, max: R0, dmg: 0, hit: true, spiked: true });
  for (const g of foes) { const l = hypot(g.x - x, g.z - z); if (l > R0 || g.hp <= 0 || g.turned > 0) continue; const k = 1 - l / R0; if (hard && k > 0.5 && !(g.stalled > 0)) stall(g, TYPES[g.type].boss ? 0.8 : 1 + 1.5 * k); slowDown(g, 1.5 + 2.5 * k, lerp(0.8, 0.45, k)); }
}
function crack(c, dmg) { if (c.gone || (c.hp -= dmg) > 0) return; c.gone = true; shatter(c.x, c.y, c.z, 5.5, true); }
function shootSpikes(o, d, far, dmg) {
  for (const q of spells) if (q.kind === 'spikes') for (const c of q.list) {
    const x = c.x - o[0], y = c.y + 1.4 - o[1], z = c.z - o[2], t = x * d[0] + y * d[1] + z * d[2]; if (c.gone || t < 0 || t > far + 1 || hypot(x - d[0] * t, z - d[2] * t) > 0.75 || Math.abs(y - d[1] * t) > 1.7) continue;
    hitMark(false); crack(c, dmg);
  }
}
function stepSpells(dt) {
  const spiked = foes.filter(f => f.spiked && f.stalled > 0);
  for (const f of spiked) for (const g of foes) if (g !== f && !(g.stalled > 0) && hypot(g.x - f.x, g.z - f.z) < 0.9 + (TYPES[f.type].girth * f.scale + TYPES[g.type].girth * g.scale) * 1.15 && Math.abs(g.y - f.y) < 3) slowDown(g, 2.5, 0.4);
  for (const q of spells) {
    q.t += dt; if (q.kind === 'blood') continue;
    if (q.kind === 'fire') {                             // the ring goes wherever its victim goes
      if (q.f.hp > 0) { q.x = q.f.x; q.y = q.f.y; q.z = q.f.z; }
      q.r = 4 * Math.min(1, q.t * 2.5); if ((q.tick -= dt) > 0) continue; q.tick = 0.4; hiss(700, 300, 0.3, 0.16);
      for (const g of q.ghost ? [] : [...foes]) if (g !== q.f && g.hp > 0 && !(g.turned > 0) && hypot(g.x - q.x, g.z - q.z) < q.r + TYPES[g.type].girth * g.scale && Math.abs(g.y - q.y) < 3.5) { g.burn = Math.max(g.burn || 0, 2); strike(g, 20, FORCE.inferno, q.x, q.z); }
      if (q.f.hp > 0 && !q.ghost) q.f.burn = Math.max(q.f.burn || 0, 0.5);
    } else {
      if (q.n < 5 && (q.next -= dt) <= 0) {
        q.next = 0.55; const a = q.n * 2.4 + q.x, l = 1.9 + q.n * 0.5, x = q.x + Math.cos(a) * l, z = q.z + Math.sin(a) * l, y = floorAt(x, z, terrain(q.x, q.z) + 0.3); q.n++;
        if (!blocked(x, y + 0.6, z)) { q.list.push({ x, y, z, hp: 60, t: 0, yaw: rand(0, TAU), size: rand(0.95, 1.4) }); puff(x, y + 0.3, z, 10, 4, [0.75, 0.93, 1], 0.5, 0.09); tone('triangle', rand(1500, 2200), 2600, 0.12, 0.06); }
      }
      for (const c of q.list) { c.t += dt; if (!c.gone && !q.ghost) for (const g of foes) if (hypot(g.x - c.x, g.z - c.z) < 0.7 + TYPES[g.type].girth * g.scale && Math.abs(g.y - c.y) < 2.5) slowDown(g, 1.5, 0.45); }
      q.list = q.list.filter(c => !c.gone);
    }
  }
  spells = spells.filter(q => q.t < q.life);
}
/* Mutineers: on your side for two minutes. They go for whatever's nearest, nobody goes for them, and they leave you alone */
function turnCoat(f, big) {
  Object.assign(f, { turned: 120, torch: big, prey: null, preyAt: 0, on: false, locked: false, aim: 0, wind: 0, dive: 0, slide: 0, fuse: 0, atk: 0, peck: 0, burn: 0, stalled: 0, slow: 0, held: 0 });
  f.herd = herdAt(f); f.lookX = f.x; puff(...heart(f), 22, 5, FX.mutiny.color, 1, 0.08); pop(`${TYPES[f.type].name} has switched sides`, 'gold', css(FX.mutiny.color)); sound.prize(1);
}
function stepTurned(f, T, dt) {
  f.hurt = Math.max(0, f.hurt - dt * 4); f.peck -= dt; f.dodge -= dt; f.load = 0;
  if ((f.turned -= dt) <= 0) { f.turned = 0; f.cool = 1.5; puff(...heart(f), 20, 4, [1, 0.4, 0.3], 1, 0.07); return; }
  if (clock > f.preyAt || !f.prey || f.prey.hp <= 0 || f.prey.turned > 0) { f.preyAt = clock + 0.5; f.prey = nearest(f.x, f.z, 30, g => g !== f && Math.abs(g.y - f.y) < 14); }
  const P = f.prey, bird = T.flies, goal = P || { x: me.x, y: me.y, z: me.z }, dx = goal.x - f.x, dz = goal.z - f.z, d = hypot(dx, dz) || 0.01, up = Math.abs(goal.y - f.y), touch = P ? 0.7 + T.nose * f.scale + TYPES[P.type].girth * P.scale : 8, stop = P && f.torch ? Math.max(touch, 4.5) : touch;
  const way = bird ? null : inTown(f.x, f.z) && !padAt(f.x, f.z) && !byPark(f, goal) ? streets(f, goal.x, goal.z) : wayTo(f, goal), want = way ? Math.atan2(way[0], way[1]) : Math.atan2(dx, dz); f.lx = f.x; f.lz = f.z; f.inward = !!way;
  f.yaw += Math.atan2(Math.sin(want - f.yaw), Math.cos(want - f.yaw)) * Math.min(1, dt * 8);
  if (d > stop || way) { const v = Math.max(4.2, f.speed * 1.2) * dt, a = way ? way[0] : dx / d, b = way ? way[1] : dz / d, side = f.dodge > 0 ? f.side : 0, go = side ? 0.35 : 1; f.x += (a * go - b * side) * v; f.z += (b * go + a * side) * v; }
  if (P && f.torch && d < 9 && up < 4) {                 // where did it get that
    const m = [f.x + Math.sin(f.yaw) * 0.9 * f.scale, f.y + T.mid * f.scale * 1.1 + 0.1, f.z + Math.cos(f.yaw) * 0.9 * f.scale], v = P.y + 0.6 - m[1];
    if (bits.length < 520) for (let i = 0; i < 4; i++) { const a = f.yaw + rand(-0.2, 0.2), k = rand(15, 21); bits.push({ x: m[0], y: m[1], z: m[2], vx: Math.sin(a) * k, vy: v * 2 + rand(0, 2), vz: Math.cos(a) * k, r: rand(0.1, 0.3), t: 0, life: rand(0.3, 0.5), color: [1, rand(0.3, 0.75), 0.08], glow: 1 }); }
    if ((f.torchAt = (f.torchAt || 0) - dt) <= 0) {
      f.torchAt = 0.25; sound.flame('torch', clamp(4 / hypot(me.x - f.x, me.z - f.z), 0, 0.5));
      for (const g of [...foes]) { const a = g.x - f.x, b = g.z - f.z, l = hypot(a, b) || 1; if (g === f || g.turned > 0 || l > 9 || (a * Math.sin(f.yaw) + b * Math.cos(f.yaw)) / l < 0.88 || Math.abs(g.y - f.y) > 4) continue; g.burn = Math.max(g.burn || 0, 2); strike(g, 14, FORCE.mutiny, f.x, f.z); }
    }
  } else if (P && d < touch + 0.4 && up < 2.4 && f.peck <= 0 && !(f.atk > 0)) { f.atk = 0.001; f.struck = false; f.peck = 0.8; cry(T, 0.3); }
  if (f.atk > 0) { f.atk += dt; if (!f.struck && f.atk > BLOW) { f.struck = true; if (P && P.hp > 0 && d < touch + 0.9) strike(P, 30 + T.dmg * 2, FORCE.mutiny, f.x, f.z); } if (f.atk > BLOW_END) f.atk = 0; }
  if (bird) {
    const x = f.x, z = f.z; f.y += clamp((P ? goal.y + 0.7 : Math.max(terrain(f.x, f.z), me.y) + 5) - f.y, -9 * dt, 9 * dt); if (blocked(f.x, f.y, f.z)) { f.x = f.lx; f.z = f.lz; f.y += 9 * dt; } f.y = Math.max(f.y, terrain(x, z) + 0.5); f.air = f.y - terrain(f.x, f.z);
    f.beat = (f.beat || 0) + dt * 9; f.tilt = lerp(f.tilt || 0, 0, Math.min(1, dt * 6)); f.grab = f.atk > 0 ? 1 : 0; return;
  }
  const wide = T.girth * f.scale, tight = wide <= 1.7 && (padAt(f.x, f.z) || f.inward); if (unstick(f, tight ? Math.min(0.42, wide) : wide, f.y) && f.dodge <= 0) { f.side = Math.random() < 0.5 ? -1 : 1; f.dodge = rand(0.4, 0.9); }
  const under = terrain(f.x, f.z), stand = floorAt(f.x, f.z, Math.max(f.base ?? under, under)); f.air = Math.max(0, f.air - 9 * dt); f.base = Math.max(stand, (f.base ?? under) - 14 * dt); f.y = f.base + f.air;
  const moved = hypot(f.x - f.lx, f.z - f.lz); f.phase += moved * 4.2 / f.scale; f.flap = lerp(f.flap, moved > 0.005 ? 0.35 : 0.1, Math.min(1, dt * 6));
}
// Six-sided spikes of crystal, each with a paler heart
function spike(M, h, w, L, G) { L.spike.add(mul(M, trs(0, h / 2, 0, 0, 0, 0, w, h, w)), 0.55, 0.85, 1, 0.22); G.spike.add(mul(M, trs(0, h / 2, 0, 0.5, 0, 0, w * 1.12, h * 1.06, w * 1.12)), 0.12, 0.3, 0.45, 0.5); }
// Flames licking round something. n teardrops in a ring of radius r, tall metres high
function flames(x, y, z, r, tall, n, fat, L, G, id = 0) {
  for (let i = 0; i < n; i++) {
    const k = (clock * 1.7 + i * 0.37 + id) % 1, a = i * 2.4 + clock * 1.3, l = r * (1 - k * 0.55) * (0.75 + 0.35 * Math.sin(i * 7.3)), w = fat * Math.sin(Math.min(1, k * 1.5 + 0.12) * Math.PI) * (0.8 + (i % 3) * 0.25), M = trs(x + Math.cos(a) * l, y + k * tall, z + Math.sin(a) * l, a * 3, Math.sin(clock * 8 + i) * 0.3, Math.cos(clock * 7 + i * 2) * 0.3), C = [1, 0.78 - 0.62 * k, 0.14 * (1 - k)];
    if (w > 0.01) L.coneFar.add(mul(M, trs(0, w * 1.2, 0, 0, 0, 0, w, w * 3.4, w)), ...C, 0.95);
  }
  G.sphereFar.add(trs(x, y + tall * 0.45, z, 0, 0, 0, r * 2.1, tall * 0.95, r * 2.1), 1, 0.38, 0.07, 0.2 + 0.05 * Math.sin(clock * 23 + id * 9));
}
function drawBursts(L, G) {
  for (const q of bursts) {
    const k = q.t / q.life, out = 1 - (1 - k) ** 3, a = (1 - k) ** 1.5, [r, g, b] = q.color; glim(q.x, q.y + 0.6, q.z, Math.min(6, 1.2 * q.r) * a, q.color);
    G.sphere.add(trs(q.x, q.y, q.z, 0, 0, 0, q.r * out), r, g, b, 0.2 * a); G.sphere.add(trs(q.x, q.y, q.z, 0, 0, 0, q.r * 0.45 * out + 0.2), r * 0.5 + 0.5, g * 0.5 + 0.5, b * 0.5 + 0.5, 0.55 * a);
    G.torus.add(trs(q.x, q.y, q.z, 0, 0, 0, q.r * 1.5 * out), r, g, b, 0.5 * a);
    if (q.pillar) { const w = q.r * 0.16 * (1 - k * 0.7); G.cyl.add(trs(q.x, q.y + q.pillar / 2 - 1, q.z, 0, 0, 0, w, q.pillar, w), r * 0.6 + 0.4, g * 0.6 + 0.4, b * 0.6 + 0.4, 0.5 * a); G.cyl.add(trs(q.x, q.y + q.pillar / 2 - 1, q.z, 0, 0, 0, w * 2.6, q.pillar, w * 2.6), r, g, b, 0.2 * a); }
  }
}
function drawSpells(L, G) {
  drawBursts(L, G);
  const many = spells.reduce((n, q) => n + (q.kind === 'fire'), 0) > 1 ? 32 : 56;
  for (const q of spells) if (q.kind === 'blood') for (let i = 0; i < q.n; i++) {       // drops of it, on their way to you
    const k = clamp((q.t / q.life) * 1.5 - i / q.n * 0.5, 0, 1); if (k <= 0 || k >= 1) continue; const e = k * k, w = Math.sin(k * Math.PI), a = i * 2.4;
    const x = lerp(q.x, me.x, e) + Math.cos(a) * w * 0.8, y = lerp(q.y, me.y + 1, e) + w * (0.5 + 0.4 * Math.sin(a)), z = lerp(q.z, me.z, e) + Math.sin(a) * w * 0.8; L.sphereFar.add(trs(x, y, z, 0, 0, 0, 0.03 + 0.05 * w), 0.8, 0.03, 0.07, 0.6);
  }
  for (const q of spells) if (q.kind === 'blood') continue; else if (q.kind === 'fire') {
    const r = q.r || 0.1, fade = Math.min(1, (q.life - q.t) * 2);
    for (let i = 0; i < many; i++) {                     // teardrops: they swell, climb, lean and go out
      const a = i / many * TAU + clock * 0.35, k = (clock * 1.9 + i * 0.37) % 1, l = r + Math.sin(i * 7.3) * 0.35, x = q.x + Math.cos(a) * l, z = q.z + Math.sin(a) * l, y = Math.max(terrain(x, z), q.y - 0.6), close = clamp((hypot(x - Batch.eye[0], z - Batch.eye[2]) - 1.2) / 10, 0.06, 1), w = (0.07 + 0.11 * Math.sin(Math.min(1, k * 1.6) * Math.PI)) * fade * close * (1 + (i % 3) * 0.3), M = trs(x, y + 0.12 + k * 2.1, z, a * 3, Math.sin(clock * 8 + i) * 0.3, Math.cos(clock * 7 + i * 2) * 0.3), C = [1, 0.75 - 0.6 * k, 0.12 * (1 - k)];
      L.sphereFar.add(mul(M, trs(0, 0, 0, 0, 0, 0, w, w * 1.1, w)), ...C, 0.95); L.coneFar.add(mul(M, trs(0, w * 1.7, 0, 0, 0, 0, w * 0.9, w * 3.2, w * 0.9)), ...C, 0.95);
      if (i % 3 === 0) if (close > 0.45) G.sphereFar.add(trs(x, y + 0.9, z, 0, 0, 0, 1 * fade, 1.7 * fade, 1 * fade), 1, 0.35, 0.06, 0.13);
    }
    G.cylFar.add(trs(q.x, Math.max(terrain(q.x, q.z), q.y) + 0.1, q.z, 0, 0, 0, r, 0.05, r), 1, 0.35, 0.05, 0.22 * fade);
    // the tower in the middle: a small twister of fire
    const y0 = Math.max(terrain(q.x, q.z), q.y - 0.4), room = clamp((hypot(q.x - Batch.eye[0], q.z - Batch.eye[2]) - 1.5) / 9, 0.12, 1); glim(q.x, y0 + 1.6, q.z, 6 * fade * (0.85 + 0.15 * Math.sin(clock * 19)), [1, 0.45, 0.12]);
    for (let i = 0; i < 20; i++) { const k = (clock * 0.85 + i / 20) % 1, a = i * 2.1 + clock * 5 + k * 4, l = 0.45 + k * 0.6, w = (0.27 - 0.16 * k) * fade * room; L.coneFar.add(trs(q.x + Math.cos(a) * l, y0 + k * 4.2, q.z + Math.sin(a) * l, a, 0.35, 0.3, w, w * 3.4, w), 1, 0.8 - 0.65 * k, 0.16 * (1 - k), 0.95); }
    G.cyl.add(trs(q.x, y0 + 2.2, q.z, 0, 0, 0, 1.1 * fade, 4.4, 1.1 * fade), 1, 0.36, 0.06, 0.2 * room);
  } else for (const c of q.list) { G.cylFar.add(trs(c.x, c.y + 0.07, c.z, 0, 0, 0, 1.5 * c.size * Math.min(1, c.t * 3), 0.04, 1.5 * c.size * Math.min(1, c.t * 3)), 0.45, 0.8, 1, 0.22 * Math.min(1, q.life - q.t)); glim(c.x, c.y + 1.6, c.z, 2, FX.lock.color); const h = 1.9 * c.size * Math.min(1, c.t * 3) * Math.min(1, (q.life - q.t) * 2), M = trs(c.x, c.y - 0.1, c.z, c.yaw); if (h < 0.02) continue; spike(M, h, 0.34 * c.size, L, G); for (let i = 0; i < 3; i++) spike(mul(M, trs(0, 0, 0, i * 2.1, 0.55)), h * (0.6 - i * 0.1), 0.2 * c.size, L, G); }
  let alight = 0;
  for (const f of foes) {
    const T = TYPES[f.type], from = hypot(f.x - me.x, f.z - me.z); if (from > 110) continue;
    if (f.burn > 0 && alight < 10 && !T.roam) { alight++; const w = T.girth * f.scale; flames(f.x, f.y, f.z, w + 0.2, T.mid * f.scale * 2 + 0.7, from < 45 ? 9 : 5, 0.1 + w * 0.13, L, G, f.phase0 || 0); glim(f.x, f.y + 1, f.z, 3.2 + Math.sin(clock * 21) * 0.7, [1, 0.45, 0.12]); }
    if (f.volts > clock && from < 80) {                  // still live: sparks crawl all over it
      const H = heart(f), w = (T.girth + 0.35) * f.scale, C = FX.sith.color; glim(...H, 3 * Math.random() + 1.5, C); G.sphere.add(trs(...H, 0, 0, 0, w * 1.4), ...C, 0.12 + Math.random() * 0.12);
      for (let i = 0; i < 4; i++) { const at = () => { const a = rand(0, TAU); return [H[0] + Math.cos(a) * w, H[1] + rand(-0.9, 1) * T.mid * f.scale, H[2] + Math.sin(a) * w]; }, a = at(), b = a.map((v, j) => lerp(v, at()[j], 0.6)); L.cylFar.add(between(a, b, 0.022), 0.75, 0.85, 1, 1); G.cyl.add(between(a, b, 0.07), ...C, 0.5); }
    }
    if (f.spiked && f.stalled > 0) { const w = T.girth * f.scale; glim(f.x, f.y + 1, f.z, 2.5, FX.lock.color); G.cylFar.add(trs(f.x, f.y + 0.06, f.z, 0, 0, 0, w + 0.9, 0.04, w + 0.9), 0.45, 0.8, 1, 0.25); G.sphere.add(trs(f.x, f.y + T.mid * f.scale, f.z, 0, 0, 0, w * 2, T.mid * f.scale * 2, w * 2), 0.4, 0.75, 1, 0.2); for (let i = 0; i < 8; i++) { const a = i * 2.4 + f.phase, l = w * (0.7 + (i % 3) * 0.25); spike(trs(f.x + Math.cos(a) * l, f.y + (i > 4 ? T.mid * f.scale : -0.05), f.z + Math.sin(a) * l, -a + Math.PI / 2, 0.5), (0.75 + (i * 5 % 4) * 0.22) * Math.max(0.8, f.scale), 0.23 * Math.max(0.8, f.scale), L, G); } }
    if (f.turned > 0) {
      const C = FX.mutiny.color, low = f.y - f.air; G.cylFar.add(trs(f.x, (T.flies ? f.y - 0.6 * f.scale : low) + 0.06, f.z, 0, 0, 0, T.girth * f.scale + 0.45, 0.04, T.girth * f.scale + 0.45), ...C, 0.4);
      // a halo, an arrow over its head and motes rising round it, so you can pick your own side out of a crowd
      const top = f.y + T.mid * f.scale * 2 + 0.7, w = T.girth * f.scale + 0.45, beat = 0.5 + 0.5 * Math.sin(clock * 5); glim(f.x, f.y + 1, f.z, 1.6, C);
      G.torus.add(trs(f.x, low + 0.1, f.z, 0, 0, 0, w * (1.1 + 0.15 * beat), 1, w * (1.1 + 0.15 * beat)), ...C, 0.45 - 0.2 * beat);
      for (const [y, s] of f.torch ? [[0.35, 0.24], [0.8, 0.24]] : [[0.35, 0.24]]) L.coneFar.add(trs(f.x, top + y + beat * 0.12, f.z, clock * 3, Math.PI, 0, s, s * 1.7, s), ...C, 0.9);
      for (let i = 0; i < 3; i++) { const k = (clock * 0.5 + i / 3) % 1, a = i * 2.4 + clock * 2; L.sphereFar.add(trs(f.x + Math.cos(a) * w, low + k * (T.mid * f.scale * 2 + 0.6), f.z + Math.sin(a) * w, 0, 0, 0, 0.07 * (1 - k)), ...C, 1); }
      G.sphere.add(trs(...heart(f), 0, 0, 0, w * 1.4), ...C, 0.09 + 0.04 * beat);
      if (f.torch) drawGun(mul(trs(f.x, f.y + T.mid * f.scale, f.z, f.yaw + Math.PI), trs(T.girth * f.scale * 0.9, 0.05, -0.15, 0, 0, 0, 1.25 * f.scale)), 'flame', L, { tier: 0 });
    }
    if (f.slow > 0 && !(f.stalled > 0)) for (let i = 0; i < 4; i++) { const a = i * 1.57 + f.phase * 0.2; L.sphereFar.add(trs(f.x + Math.cos(a) * T.girth * f.scale, f.y + 0.12, f.z + Math.sin(a) * T.girth * f.scale, a, 0, 0, 0.17, 0.12, 0.17), 0.7, 0.92, 1, 0.3); }
  }
}
