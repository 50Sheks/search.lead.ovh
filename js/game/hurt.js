/* Getting hurt: you, the enemies, and what's left of them */
'use strict';

// In a crowd only so many can get a bite in
function bite(amount, f) {
  if (clock - (me.bitAt ?? -9) < 0.22 / Math.sqrt(foeDial.rate)) return false;
  me.bitAt = clock; hurtMe(amount, f.x, f.z); return true;
}
// What the screen shows when you're hurt: how much blood, and which way each hit came from
let sores = [], blood = { n: 0, at: -9 };
const bleeding = () => blood.n * Math.exp(-(clock - blood.at) * 1.1);
function sting(amount, x, z, bleed = true, arc = true) {
  if (bleed) blood = { n: Math.min(1, bleeding() + 0.3 + amount / 45), at: clock }; if (!arc) return;
  sores = sores.filter(q => clock - q.at < 1.6); const w = Math.atan2(me.x - x, me.z - z), same = sores.find(q => Math.abs(Math.atan2(Math.sin(q.w - w), Math.cos(q.w - w))) < 0.3), n = clamp(amount / 40, 0.3, 1);
  if (same) Object.assign(same, { x, z, w, at: clock, n: Math.min(1, same.n * 0.6 + n) }); else { sores.push({ x, z, w, at: clock, n }); if (sores.length > 5) sores.shift(); }
}
function hurtMe(amount, fx, fz) {
  if (victim) { maul(victim, amount, fx, fz, actor); return; }       // it's having a go at somebody else
  if ((mode !== 'playing' && !(guest && mode === 'paused')) || W.mp) return;       // in multiplayer the server says when you're hurt
  if (clock < me.safe) return;                           // your own nuke doesn't get you
  if (me.driving) { sting(amount * 0.6, fx, fz, false); hurtCar(car, amount, fx, fz); return; }       // the car takes it for you
  amount *= 1 - 0.4 * me.drunk;                          // can't feel a thing
  stats.clean = 0; stats.hit = true;
  me.hp -= amount; me.hurtAt = clock; me.mend = false; shake = Math.max(shake, 0.4 + Math.min(0.35, amount / 90)); sting(amount, fx, fz);
  const d = hypot(me.x - fx, me.z - fz) || 1;
  me.vx += (me.x - fx) / d * amount * 0.35; me.vz += (me.z - fz) / d * amount * 0.35;
  sound.hurt();
  if (W.lab) me.hp = Math.max(1, me.hp);                 // nobody dies on the test map
  if (me.hp <= 0) { me.hp = 0; die(); }
}

/* Where an enemy can be hit, as spheres: head first (or whatever its weak spot is), then body. Each is how high, how far forward and how big,
   and how far across if it isn't down the middle */
const SHAPE = {
  fox: [[0.97, 0.5, 0.27], [0.64, 0.12, 0.36], [0.64, -0.35, 0.34]], bear: [[1.2, 1.15, 0.38], [0.98, 0.4, 0.62], [0.95, -0.45, 0.6]], wolf: [[1.05, 0.62, 0.28], [0.75, 0.15, 0.38], [0.75, -0.4, 0.36]], cat: [[1.02, 0.72, 0.27], [0.75, 0.25, 0.38], [0.75, -0.4, 0.36]],
  boar: [[0.68, 0.68, 0.28], [0.65, 0.15, 0.4], [0.62, -0.35, 0.36]], deer: [[1.62, 0.78, 0.26], [1.3, 0.5, 0.24], [1.0, 0.1, 0.36], [1.0, -0.4, 0.34], [0.45, 0, 0.3]], ape: [[1.3, 0.28, 0.3], [0.95, 0.1, 0.52], [0.6, -0.3, 0.45]], rat: [[0.32, 0.45, 0.2], [0.3, 0, 0.3]], snake: [[0.62, 0.55, 0.24], [0.2, 0.05, 0.42]],
  scorpion: [[0.45, 0.4, 0.3], [0.42, 0, 0.55], [1.2, -0.3, 0.3]], gator: [[0.42, 1.05, 0.33], [0.36, 0.2, 0.46], [0.34, -0.6, 0.42]], walrus: [[1.62, 0.08, 0.34], [0.95, 0, 0.6], [0.4, 0, 0.45]], owl: [[0.12, 0.42, 0.27], [0, 0, 0.52]], ptero: [[0.1, 0.62, 0.26], [0, 0, 0.42]], shark: [[0.05, 1.0, 0.4], [0.05, 0.1, 0.5], [0.05, -0.8, 0.35]],
  soldier: [[1.66, 0.03, 0.2], [1.24, 0, 0.32], [0.55, 0, 0.32], [0.95, 0, 0.3]], drone: [[0, 0, 0.42]], robodog: [[0.6, 0.45, 0.24], [0.5, 0, 0.36]], mine: [[0.1, 0, 0.3]], siren: [[2.9, 0, 0.45], [1.6, 0, 0.35], [0.6, 0, 0.35]],
  truck: [[1.15, -0.2, 0.42, 0.37], [0.65, 1.75, 0.85], [0.75, 0.2, 0.9], [0.7, -1.7, 0.85], [1.75, -1.6, 0.5]], sidecar: [[1.45, -0.2, 0.34], [0.8, 0, 0.6], [0.8, 0.1, 0.55, 0.9]], racer: [[1.05, 0, 0.6], [0.65, 1.3, 0.75], [0.65, -1.3, 0.75]],
  robot: [[2.2, 3.1, 1.5], [2.3, 0.4, 2], [2.4, -2.4, 2.1]], heli: [[2.8, -5.1, 0.95], [1.5, 1.6, 1.15], [1.5, 0, 1.3], [1.7, -2.4, 0.8]], tank: [[1.35, -2.7, 0.95], [1.1, 1.6, 1.4], [1.1, -0.6, 1.5], [2.2, 0.1, 1]], train: [[2.0, -4.6, 1.2], [2.0, 4.6, 1.5], [2.0, 1.6, 1.6], [2.0, -1.6, 1.6], [2.0, -9, 1.7], [2.0, -12, 1.7]],
  mech: [[3.4, 0.7, 0.9], [3.3, -0.3, 1.4], [1.7, 0.1, 0.7, 0.9], [1.7, 0.1, 0.7, -0.9], [0.6, 0.1, 0.6, 0.9], [0.6, 0.1, 0.6, -0.9]], gunboat: [[2.8, 0.2, 0.9], [1, 3, 1.3], [1, 0, 1.6], [1, -3, 1.5]], bomber: [[0.3, 0, 1.1, 4], [0.3, 0, 1.1, MAT.metal], [0.4, 5, 1.2], [0.4, 2, 1.4], [0.4, -2, 1.3], [0.5, -6, 1]],
  mole: [[1.9, -3.4, 1.2], [1.6, 3, 1.4], [1.6, 0.5, 1.7], [1.6, -1.8, 1.6]], kraken: [[3.6, 0.3, 1.5], [1.8, 0, 1.8], [5, -0.4, 1.2]], haddock: [[2.2, 3.2, 1], [2, 1, 1.5], [2, -1.2, 1.4], [2, -3, 0.9]],
  // Dinosaurs, in the same terms as FRAME
  rex: [[1.42, 1.12, 0.2], [1.1, 0.4, 0.27], [1.03, 0, 0.3], [0.5, 0, 0.2], [0.98, -0.6, 0.17]], spino: [[1.42, 1.18, 0.17], [1.15, 0.5, 0.22], [1.05, 0, 0.3], [1.5, 0, 0.24], [0.5, 0, 0.2], [0.98, -0.6, 0.16]], carno: [[1.48, 0.98, 0.18], [1.12, 0.4, 0.24], [1.03, 0, 0.27], [0.5, 0, 0.18], [0.98, -0.6, 0.15]], theri: [[1.82, 0.95, 0.14], [1.45, 0.6, 0.17], [1.12, 0.1, 0.33], [0.5, 0, 0.22], [0.98, -0.5, 0.18]],
  raptor: [[1.48, 1.02, 0.17], [1.12, 0.35, 0.24], [1.02, -0.05, 0.25], [0.5, 0, 0.2], [0.98, -0.6, 0.14]], dilo: [[1.54, 1.0, 0.17], [1.15, 0.4, 0.23], [1.02, -0.05, 0.25], [0.5, 0, 0.2]], pachy: [[1.45, 0.92, 0.18], [1.1, 0.35, 0.25], [1.02, -0.05, 0.27], [0.5, 0, 0.2]],
  trike: [[0.9, 1.15, 0.3], [0.88, 0.35, 0.4], [0.9, -0.2, 0.4], [0.35, 0, 0.32]], stego: [[0.72, 1.12, 0.14], [0.95, 0.35, 0.34], [1.0, -0.15, 0.38], [1.45, -0.05, 0.25], [0.35, 0, 0.28], [0.9, -0.8, 0.18]], anky: [[0.58, 1.02, 0.19], [0.62, 0.35, 0.38], [0.62, -0.2, 0.4], [0.5, -1, 0.16]], brachio: [[2.55, 1.1, 0.14], [2.0, 0.9, 0.16], [1.5, 0.7, 0.2], [1.08, 0.25, 0.34], [1.02, -0.25, 0.32], [0.4, 0, 0.28]], mosa: [[0.1, 1.2, 0.22], [0.1, 0.5, 0.28], [0.08, -0.1, 0.27], [0.05, -0.8, 0.18]]
};
const STOOD = [[10.1, 0.2, 1.15], [7.6, 0, 2.2], [5.6, 0, 1.9], [3.4, 0, 1.6], [1.3, 0, 1.6]];
function hitSpheres(f) {
  const s = f.scale, T = TYPES[f.type], fx = Math.sin(f.yaw), fz = Math.cos(f.yaw), low = f.duck ? 0.68 : 1, D = f.lame ? 1 - 0.45 * f.lame : 1; if (f.air < -1.2 && !T.wet) return [];
  const list = (T.body === 'robot' && f.morph > 0.5 ? STOOD : SHAPE[T.body] || SHAPE.soldier).map(([y, z, r, x = 0]) => [f.x + (fx * z + fz * x) * s, f.y + y * s * low * D, f.z + (fz * z - fx * x) * s, r * s]);
  if (T.kit?.rider && f.rider !== false) list.unshift([f.x - fx * 0.05 * s, f.y + 1.62 * s + 0.75, f.z - fz * 0.05 * s, 0.42]);        // the one on its back
  return list;
}

// Everything has its own voice
function cry(T, g) {
  switch (T.body) {
    case 'soldier': return sound.radio(g);
    case 'snake': return sound.rattle(g);
    case 'cat': case 'gator': case 'bear': case 'ape': return sound.growl(g * 0.7);
    case 'wolf': return sound.bark(g);
    case 'fox': return sound.yip();
    case 'rat': return sound.squawk(g * 0.4);
    case 'boar': case 'deer': return sound.snort(g);
    case 'drone': return sound.whine(g);
    case 'owl': case 'ptero': return sound.squawk(g);
    case 'raptor': case 'dilo': case 'pachy': return sound.screech(g);
    case 'scorpion': return sound.click(g);
    default: return T.dino ? sound.growl(g) : sound.clank();
  }
}
function groan(T, g) { if (soldierly(T)) sound.grunt(g); else if (T.body === 'bear') sound.growl(g); else cry(T, g); }

// Somebody going off: hurts you, and everybody near. mine: you did it, so what it does to them is to your credit
function explode(f, mine) {
  if (own) { const [a, b, c] = [me, victim, actor]; me = own; own = victim = actor = null; try { explode(f, mine); } finally { own = me; [me, victim, actor] = [a, b, c]; } return; }
  const T = TYPES[f.type], y = f.y + 0.7 * f.scale, reach = T.reach || 2.8 + f.scale, far = hypot(f.x - me.x, f.z - me.z), near = clamp(1.4 - far / 45, 0.05, 1);
  puff(f.x, y, f.z, 40, 12, [0.3, 0.28, 0.26], 0, 0.14); puff(f.x, y, f.z, 34, 10, [1, 0.55, 0.15], 1, 0.14); puff(f.x, y, f.z, 24, 9, W.dust, 0, 0.13); shake = Math.max(shake, near); sound.boom(near); if (f.gone_) return; f.gone_ = true;
  const d = hypot(me.x - f.x, me.y + 0.8 - y, me.z - f.z);
  if (d < reach) { splatScreen(); hurtMe(Math.round(T.dmg * 2.4 * (1 - d / reach * 0.6)), f.x, f.z); }
  if (guest) return;
  for (const c of cars) { const l = hypot(c.x - f.x, c.z - f.z) - 1; if (l < reach && Math.abs(c.y - f.y) < 3 && !(c === car && me.driving)) hurtCar(c, T.dmg * 2.4 * (1 - Math.max(0, l) / reach * 0.6), f.x, f.z); }
  for (const g of [...foes]) {
    const dx = g.x - f.x, dz = g.z - f.z, l = hypot(dx, dz) || 1; if (g === f || g.hp <= 0 || l > reach + TYPES[g.type].girth * g.scale || Math.abs(g.y - f.y) > 4) continue;
    if (mine) { if (damage(g, 150, 'blast', [dx / l, 0, dz / l])) award(TYPES[g.type].worth + 50, 'Chain reaction', 'gold'); } else if (rivals(f, g)) maul(g, T.dmg * 2.4 * (1 - Math.min(1, l / reach) * 0.6), f.x, f.z, f.hp > 0 ? f : null);
  }
}

function damage(f, amount, how, dir) {
  if (f.hp <= 0 || (f.turned > 0 && how !== 'nuke')) return false;
  if (how === 'saber' || how === 'bat' || how === 'car') amount *= extra(f);
  if (me?.cig > 0 && (how === 'shot' || how === 'blast')) amount *= config.rush.hurt;
  const S = via, big = S && S.tier > 4, kind = proc(S, f); via = null;       // whatever the effect does mustn't set off another
  if (kind) announce(kind, f, big);
  if (kind === 'mutiny') { turnCoat(f, big); via = S; return false; }
  if (kind === 'lock') spikeUp(f, big);
  const dead = wound(f, amount, how, dir); if (CAST[kind]) CAST[kind](f, big); if (dead && S && S.fx === 'vamp') drain(f, big);
  via = S; return dead;
}

// Gone, leaving a body behind
const tipsOver = T => T.roam || T.heavy || T.kind === 'wheels';
function felled(f, how, dir) {
  foes.splice(foes.indexOf(f), 1); const T = TYPES[f.type]; if (f.swapped) return;
  const y = f.y, look = { type: f.type, scale: f.scale, yaw: f.yaw, slide: f.slide > 0, rider: f.rider, gone: true, phase0: f.phase0, n: f.n };
  const fling = how === 'saber' ? 2.5 : how === 'bat' ? 17 : how === 'sonic' || how === 'nuke' ? 24 : how === 'car' ? 4 + (car ? hypot(car.vx, car.vz) : 10) * 0.6 : soldierly(T) ? 3.5 : 7;
  const body = part => ({ ...look, part, x: f.x, y, z: f.z, vx: dir[0] * fling + rand(-1, 1), vy: part === 'low' ? 1 : how === 'shot' && soldierly(T) ? rand(1, 2.5) : rand(4, 6.5), vz: dir[2] * fling + rand(-1, 1),
    pitch: 0, spin: part === 'low' ? rand(-1, 1) : rand(5, 9) * (Math.random() < 0.5 ? -1 : 1), t: 0 });
  if (T.still) puff(f.x, y + 0.5, f.z, 10, 5, [1, 0.7, 0.3], 1, 0.06); else if (tipsOver(T) && !soldierly(T)) topple(f, how); else { if (how === 'saber') corpses.push(body('top'), body('low')); else corpses.push(body('all')); if (T.roam) prizes(f, T, how); }
  if (T.still) return; puff(f.x, y + 0.8 * f.scale, f.z, Math.min(40, 20 * f.scale), 5, T.coat); if (how !== 'rival' || farOff(f) < 30) groan(T, 1);
}
// dealt: that's what it comes to, with everything below allowed for already
function wound(f, amount, how, dir, dealt) {
  const T = TYPES[f.type], part = how === 'shot' && blow ? blow.part : undefined, along = dir[0] * Math.sin(f.yaw) + dir[2] * Math.cos(f.yaw), onTop = T.kit?.rider && f.rider !== false && part === 0;
  if (!dealt && how !== 'nuke') {
    const ping = () => { if (clock - (f.pingAt ?? -9) > 0.1) { f.pingAt = clock; sound.clank(); puff(f.x + Math.sin(f.yaw) * 0.8, f.y + T.mid * f.scale, f.z + Math.cos(f.yaw) * 0.8, 4, 4, [1, 0.8, 0.3], 1, 0.05); } };
    if (f.stalled > 0) amount *= 2;
    // Armour on the front, or all over. A shield doesn't reach the ground, and nobody's weak spot is on the front of their armour
    if (T.armour && how === 'shot' && !(f.stalled > 0) && !onTop && along < -0.35 && !(T.kit?.shield && part === 2)) { amount *= T.armour; ping(); }
    else if (T.weak && part === 0) { amount *= T.weak; f.sore = clock; }
    else if (T.plated && !onTop) { amount *= T.plated; if (how === 'shot') ping(); }
    if (T.kit?.jugger && f.hp > f.max * 0.5) { amount *= 0.65; ping(); }
    if (T.tank && how === 'shot' && part === 1 && along > 0.3) amount = 1e5;
  }
  const giant = T.roam, tanks = T.tank && how === 'shot' && amount >= 1e5; if (guest) tellHit(f, amount, how, dir, part === 0);
  if (!guest && T.kit?.rider && f.rider !== false) { if (onTop) { f.crew = (f.crew ?? f.max * 0.22) - amount; if (f.crew <= 0) unseat(f, T); amount *= 0.4; } else if (dealt && f.hp < f.max * 0.5) unseat(f, T); }
  f.hp -= amount; f.hurt = giant ? 0.3 : 1; if (part !== undefined) f.hitPart = part; upset(f); for (const g of foes) if (T.calm && g.herd === f.herd) upset(g);
  f.prey = null; f.grudge = clock + 3; f.preyAt = clock + 3; if (T.hides) f.sprung = true; if (T.shy) f.scared = clock + 5;
  if (giant && !soldierly(T)) { if (!(me.on.camo > 0)) f.awake = true; }
  else { lockOn(f); for (const g of foes) if (g.herd === f.herd && !g.on && hypot(g.x - f.x, g.z - f.z) < 12) { g.grudge = clock + 3; lockOn(g); } }
  puff(f.x, f.y + Math.max(0.3, T.mid) * f.scale, f.z, 8, 3.5, T.coat);
  if (f.hp > 0) { if (clock - (f.yelpAt ?? -9) > (giant ? 0.5 : 0.25)) { f.yelpAt = clock; groan(T, giant ? 0.4 : 0.55); } return false; }
  if (!guest) lost(f, how); felled(f, how, dir); if (!guest && !giant && !f.risen && !f.loose && !T.boom && !T.heavy && !T.flies && !T.still && !W.lab && Math.random() < foeDial.rise) grave.push({ type: f.type, x: f.x, z: f.z, at: clock + rand(12, 25) });
  stats.kills++; if (mode === 'playing' && how !== 'nuke' && !T.still) decorate(f, how); if (f.spiked && f.stalled > 0) shatter(f.x, f.y, f.z, 5, false);
  if (corpses.length > 45) corpses.splice(corpses.findIndex(c => !c.wreck), 1);
  if (mode === 'playing') {                              // every kill keeps you going a little longer
    me.hp = Math.min(100, me.hp + 2);
    for (const c of CLASSES) { const A = me.arms[c], G = A && ARMS[A.id]; if (G && G.spare && c !== 'Wonder' && c === gun.cls && A.spare !== Infinity) A.spare = Math.min(G.spare, A.spare + Math.ceil(G.mag * 0.1 * foeDial.scrap)); }
  }
  if (!giant && !T.still && Math.random() < 0.04) dropChest(f.x + 0.8, f.z, false);
  stats.combo = clock - stats.comboAt < 4 ? Math.min(config.combo, stats.combo + 1) : 1; stats.comboAt = clock;
  if ((T.boom || tanks) && !guest) explode(f, true);
  if (T.boss) banner(`${T.name} removed`, 'This result is no longer available');
  return true;
}
// The rider's gone, and the bear never liked any of them
// What's left of them comes off the back
function thrown(f, T) {
  const type = ['officer', 'rifle'].find(id => TYPES[id]); if (!type) return; const away = Math.random() < 0.5 ? -1 : 1, s = Math.sin(f.yaw), c = Math.cos(f.yaw);
  corpses.push({ type, scale: 1.05, yaw: f.yaw, gone: true, phase0: f.phase0, part: 'all', x: f.x, y: f.y + 1.45 * f.scale, z: f.z, vx: c * away * 3.4 - s * 1.5, vy: 3.2, vz: -s * away * 3.4 - c * 1.5, pitch: 0, spin: -5, t: 0 });
}
function unseat(f, T) { f.rider = false; thrown(f, T); f.team = 'wild'; f.aim = f.shots = 0; f.preyAt = 0; pop('Rider down. The bear is its own boss now', 'gold'); sound.growl(1); }
function prizes(f, T, how) { if (how === 'rival') return; const n = W.bosses.includes(T) || T.id === 'slop' ? 2 : 1; for (let i = 0; i < n; i++) dropChest(f.x + rand(-3, 3), f.z + rand(-3, 3), true); }
// Big things don't fly off: they go over like a tree
function topple(f, how) {
  const T = TYPES[f.type], near = clamp(1.3 - farOff(f) / 60, 0, 1); corpses.push({ type: f.type, scale: f.scale, yaw: f.yaw, morph: f.morph, rider: false, tailless: f.tailless || T.kind === 'heli', lame: f.lame, wheels: f.wheels, stolen: true, gone: true, wreck: true, x: f.x, y: f.y, z: f.z, vy: 0, t: 0, phase: f.phase });
  if (T.roam) sound.horn(); if (near > 0.1) { sound.stomp(); if (!T.dino && !soldierly(T) && T.body !== 'bear' && T.body !== 'wolf') sound.boom(near); } shake = Math.max(shake, near);
  for (let i = 0; i < (T.roam ? 3 : 2); i++) puff(f.x + rand(-2, 2), f.y + rand(1, 3), f.z + rand(-2, 2), 26, 9, i ? T.coat : [1, 0.6, 0.2], i || T.dino ? 0 : 1, 0.2);
  if (T.roam) prizes(f, T, how);
}
