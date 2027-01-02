/* Fighting other people: firing, being hit, dying, the shop, the scores, and showing what each game mode is about.
   Nothing here decides anything. It shows your own shots at once, and the server says what they did */
'use strict';

const hudBox = ui.querySelector('[data-id=hud]'), make = (cls, tag = 'div', into = hudBox) => { const e = document.createElement(tag); e.className = cls; e.hidden = true; into.append(e); return e; };
const F = { top: make('mptop'), feed: make('mpfeed'), board: make('mpboard'), vote: make('mpvote'), shop: make('mpshop'), marks: make('names marks', 'div', ui) };
ui.insertBefore(F.marks, hudBox);
const nameOf = id => net.lobby?.players.find(p => p.id === id)?.name || 'Somebody', teamOf = id => net.lobby?.players.find(p => p.id === id)?.team ?? 0;
const solo = () => !!MODES[net.mode]?.solo, mate = id => guest || !solo() && teamOf(id) === net.team, inkOf = id => guest ? css(SUITS[(id - 1) % SUITS.length].map(v => 0.35 + v)) : solo() ? id === net.id ? '#ffc861' : '#f2f7ff' : TEAMS[teamOf(id)].css;
const fighting = () => !!(W?.mp && net?.play), mpAlive = () => !(W?.mp || guest) || !!net?.alive, elt = (tag, text, color) => { const e = document.createElement(tag); e.textContent = text; if (color) e.style.color = color; return e; };

function startFight(o) {                                 // a fresh match, before being put anywhere
  Object.assign(net, { mode: o.mode, team: o.team, limit: o.limit, alive: false, table: [], scores: [0, 0], left: timeOf(o.mode, W?.mp?.big ? 'large' : 'small'), o: null, voting: null, diedAt: -9, killer: 0, feed: [], fallen: [], blades: [], level: 0, thrownBy: null, bornAt: -9, starts: -9, slowFor: 0, waiting: true }); clearStreaks();
  net.others.clear(); if (me) clearLarge(); clearTags(); F.feed.replaceChildren(); F.vote.hidden = true; if (W?.mp && me) { me.arms = { Pistol: full('sidearm'), Thrown: { id: 'saber' } }; gun.cls = 'Pistol'; me.cash = 0; banner(MODES[o.mode].name, `${MODES[o.mode].does}${MODES[o.mode].fixed ? '' : `. First to ${o.limit.toLocaleString()} ${o.limit === 1 ? MODES[o.mode].to.slice(0, -1) : MODES[o.mode].to}`}`); }
}
function endFight() { me.slow = me.numb = me.alight = 0; clearStreaks(); for (const k in F) F[k].hidden = true; F.marks.replaceChildren(); marks.clear(); shopping(false); }
function carry(o) {                                      // what the server says you're holding
  const was = slot()?.id; me.arms = { Thrown: { id: o.thrown } }; for (const [id, ammo, spare, gild, place] of o.arms) me.arms[HOLDS[place]] = { id, ammo, spare, gild: gild ? 5 : 0 }; me.cash = o.cash;
  const to = placeOf(o.bought && ARMS[o.bought] ? o.bought : me.arms[gun.cls] && !o.level && !o.fresh ? slot().id : o.best);
  if (to !== gun.cls || slot().id !== was || o.fresh) { gun.cls = to; gun.todo = []; gun.again = false; gun.bolt = gun.reload = gun.scope = gun.spin = 0; gun.draw = gun.drawFor = 0.28; gun.show = 0; gun.mustRelease = false; flair(); }
}

/* ---------- News from the server ---------- */
const HEARD = {
  spawn(o) {
    if (net.n || net.bornAt > 0) polish(); gun.heat = {}; net.strayed = false; net.home = [o.x, o.z]; net.epoch = o.epoch; me.driving = false; net.seat = -1; net.seed = o.seed; net.n = 0; net.alive = true; net.waiting = false; net.bornAt = clock; Object.assign(me, { hp: 100, hurtAt: -9, cigs: 5, drinks: 2, cig: 0, drunk: 0, sip: 0, low: 0, pitch: 0, slow: 0, numb: 0, alight: 0, ...STEADY }); saber.state = 'held'; saber.readyAt = 0; putMe(o); carry({ ...o, fresh: true }); if ($.banner.textContent && clock > net.starts) bannerUntil = Math.min(bannerUntil, clock + 1.2); },
  fix(o) { net.epoch = o.epoch; putMe(o); },
  kit(o) { carry(o); if (o.crate) pop(`${ARMS[o.bought].name}, ${Math.round((STREAKS.crate.boost - 1) * 100)}% more damage`, 'gold'); if (o.level) { net.level = o.level; pop(`Gun ${o.level + 1} of ${LADDER.length}: ${ARMS[o.best].name}`, 'gold'); sound.prize(1); } else { sound.till(); sound.part('home'); } fillShop(); },
  cash(o) { me.cash = o.cash; fillShop(); },
  ammo(o) { const A = Object.values(me.arms).find(A => A.id === o.id); if (A) Object.assign(A, { ammo: o.ammo, spare: o.spare }); },
  hurt(o) { if (o.burn) { me.hurtAt = clock; sting(o.dmg, o.x, o.z, true, false); return; } me.hurtAt = clock; shake = Math.max(shake, 0.12 + Math.min(0.35, o.dmg / 120)); if (clock - (net.oof ?? -9) > 0.12) { net.oof = clock; sound.hurt(); } sting(o.dmg, o.x, o.z); },
  hit(o) { hitMark(o.dead, o.head); const p = net.others.get(o.id); if (p) puff(p.x, p.y + (o.head ? 1.65 : 1.2), p.z, o.dead ? 14 : 5, 3, [0.6, 0.04, 0.04], 0, 0.045); },
  act(o) { heardAct(o); },
  slow(o) { me.slow = Math.max(me.slow || 0, o.s); if (o.numb) { if (!(me.numb > 0)) sound.numb(); me.numb = Math.max(me.numb || 0, o.s); } else if (o.s > 1.5) pop('Stuck fast'); },
  kill(o) {
    const p = net.others.get(o.who), gone = { bomb: 'bomb', car: 'car', bang: 'exploding car', sea: 'the sea', fall: 'a long fall' }[o.gun] || ITEM(o.gun)?.name || STREAKS[o.gun]?.name || '';
    if (p && p.x !== undefined) { net.fallen.push({ ...p, past: null, fell: clock, blown: ['rocket', 'grenade', 'bomb', 'bang', 'trawler', 'ac130'].includes(o.gun), way: Math.random() < 0.5 ? -1 : 1 }); net.others.delete(o.who); }
    if (o.who === net.id) { Object.assign(net, { alive: false, diedAt: clock, killer: o.by, killedBy: gone, rounds: MODES[net.mode].rounds, seat: -1 }); me.driving = false; keys.clear(); gun.want = gun.trigger = gun.wheel = false; gun.scope = 0; gun.reload = 0; gun.todo = []; saber.state = 'held'; me.hp = 0; me.vx = me.vz = 0; me.slide = 0; shake = 0.5; }
    if (o.by === net.id && o.who !== net.id) {
      pop(`${nameOf(o.who)} +${o.pay}`, o.head ? 'gold' : ''); stats.kills++; if (o.multi > 1) medal('m' + Math.min(9, o.multi), 'multi'); if (o.trick === 'quick') medal('quick'); else if (o.trick === 'hip') medal('noscope'); if (o.gun === 'car') medal('road'); else if (THROWN[o.gun]) medal('back'); else if (o.far > 45 && !STREAKS[o.gun]) medal('long');
    }
    const row = document.createElement('div'); row.append(elt('b', o.by === o.who ? '' : nameOf(o.by), inkOf(o.by)), elt('span', `${o.by === o.who ? '' : ' '}${gone}${o.head ? ', headshot' : ''} `), elt('b', nameOf(o.who), inkOf(o.who))); if (o.by === net.id || o.who === net.id) row.className = 'me';
    F.feed.append(row); setTimeout(() => row.remove(), 6000); while (F.feed.children.length > 5) F.feed.firstChild.remove();
  },
  shell(o) { if (o.by === net.id) return; shells.push({ kind: ARMS[o.id].shell, S: ARMS[o.id], key: o.key, x: o.x, y: o.y, z: o.z, vx: o.vx, vy: o.vy, vz: o.vz, t: 0 }); heardGun(ARMS[o.id], o); },
  boom(o) { shells = shells.filter(b => b.key !== o.key); const S = o.id === 'bomb' ? ARMS.rocket : ARMS[o.id]; blast(o.x, o.y, o.z, S); if (o.id === 'bomb') { shake = 1; burst(o.x, o.y + 1, o.z, [1, 0.5, 0.15], 9, 0.8); } },
  blade(o) { if (o.by === net.id) return; const p = net.others.get(o.by); if (!p) return; heardAct({ id: o.by, k: 'throw' }); if (o.id === 'katana') { const l = hypot(p.x - me.x, p.z - me.z); slashAt(p.x, p.y + 1.15, p.z, o.yaw, guest ? SLASH.reach : SLASH.versus); if (l < 40) hiss(900, 5200, 0.2, 0.4 / (1 + l * 0.12), 'bandpass'); return; } const d = facing(o.yaw, o.pitch), v = config.saberSpeed * THROWN[o.id].speed; net.blades = net.blades.filter(b => b.by !== o.by); net.blades.push({ by: o.by, id: o.id, x: p.x + d[0] * 0.8, y: p.y + 1.4, z: p.z + d[2] * 0.8, vx: d[0] * v, vy: d[1] * v, vz: d[2] * v, t: 0, back: false }); },
  score(o) {
    if (o.starts > 0) net.starts = clock + o.starts / 1000;
    if (o.o?.starts > 0) { if (clock > net.starts) banner(`Round ${o.o.round}`, o.o.att === net.team ? 'Plant the bomb at A or B' : 'Defend A and B'); net.starts = clock + o.o.starts / 1000; }        // the first round is announced while the map loads
    net.table = o.table; net.scores = o.scores; net.left = o.left; net.o = o.o; if (o.o?.level !== undefined) net.level = o.o.level; drawTop(); if (!F.board.hidden) drawBoard(); },
  say(o) {
    const T = TEAMS[o.team], ours = o.team === net.team;
    if (o.what === 'flag') { banner(`${T.name} took ${'ABCDE'[o.n]}`); sound.prize(ours ? 2 : 0); }
    else if (o.what === 'confirmed' || o.what === 'denied') { if (o.who === net.id) { pop(`Kill ${o.what} +${PAY.tag}`, 'gold'); sound.catch(); } }
    else if (o.what === 'moved') { banner('Hardpoint moved'); sound.horn(); }
    else if (o.what === 'round') { net.starts = clock + o.secs; banner(`Round ${o.n}`, ours ? 'Plant the bomb at A or B' : 'Defend A and B'); net.alive = false; net.waiting = true; }
    else if (o.what === 'planted') { banner('Bomb planted', ours || teamOf(net.id) === net.o?.att ? `Guard it for ${o.secs} seconds` : `Defuse it within ${o.secs} seconds`); sound.horn(); }
    else if (o.what === 'won') { banner(ours ? 'Round won' : 'Round lost', { killed: 'Everyone was killed', time: 'Out of time', defused: 'Bomb defused', exploded: 'The bomb went off' }[o.why]); sound.prize(ours ? 3 : 0); }
  },
  over(o) { clearStreaks(); net.voting = { ...o, at: clock, n: o.options.map(() => 0), mine: -1 }; freeMouse(); net.alive = false; shopping(false); keys.clear(); gun.trigger = gun.want = false; gun.scope = 0; banner(''); sound.prize(winning() ? 4 : 1); drawVote(); },
  votes(o) { if (net.voting) { net.voting.n = o.n; drawVote(); } }
};
const winning = () => net.voting && (net.voting.solo ? net.voting.won === net.id : net.voting.won === net.team);

/* ---------- Firing ---------- */
const out29 = new DataView(new ArrayBuffer(29)), seenAt = () => performance.now() - (net.lag ?? 0) - BEHIND;
// Everyone else's body between you and the wall, so a bullet's trail stops at them
function stopsAt(o, d, wall) { for (const p of net.others.values()) if (p.x !== undefined && !(p.flags & 16) && !mate(p.id)) { const h = struck(o, d, bodyOf(p.x, p.y, p.z, p.yaw, p.slid || 0, runOf(p.vx || 0, p.vz || 0, p.yaw), (p.duck || 0) + (p.flat || 0))); if (h && h.t < wall) wall = h.t; } return W.mp.big ? carAhead(o, d, wall) : wall; }
// The moment that was on screen when you fired, which is what the shot's judged by. Spread is worked out from it too, at both ends
const shotClock = () => Math.max(0, Math.round(net.shown ?? seenAt())) >>> 0;
const heatNow = (S, id) => heatOf(gun.heat[id], S, W.mp ? shotClock() / 1000 : clock);
function fireAt(S, A, quick, hip) {
  const o = eyePos(), aim = quick ? 1 : gun.scope, yaw = aimYaw(), pitch = aimPitch(), b = out29; net.n = (net.n + 1) & 255;
  fillMove(b, 3); if (aim > 0) b.setUint8(11, b.getUint8(11) | 4); const at = shotClock(); b.setUint32(13, at, true); b.setFloat32(17, yaw, true); b.setFloat32(21, pitch, true); b.setUint8(25, Math.round(clamp(o[1] - me.y, 0, 2.5) * 100)); b.setUint8(26, Math.round(aim * 255)); b.setUint8(27, (quick ? 1 : 0) | (hip ? 2 : 0)); b.setUint8(28, net.n);
  if (net.ws.readyState === 1) { net.ws.send(b.buffer); net.at = performance.now(); }
  if (S.spray) { spray(S, o); return; }
  flash = 1; shake = Math.max(shake, S.kick * 4); sound.gun(S.snd);
  if (S.shell) { const d = scatter(net.seed, net.n, 0, yaw, pitch, 0.004), m = o.map((v, i) => v + d[i] * 0.7), at = blocked(...m) ? o : m; shells.push({ kind: S.shell, S, key: `${net.id}.${net.epoch}.${net.n}`, x: at[0], y: at[1], z: at[2], vx: d[0] * S.speed, vy: d[1] * S.speed + (S.fall ? 2 : 0), vz: d[2] * S.speed, t: 0 }); return; }
  const loose = looseness(S, aim, warm(gun.heat[A.id] ||= {}, A.id, S, at / 1000));
  for (let i = 0; i < (S.pellets || 1); i++) {
    const d = scatter(net.seed, net.n, i, yaw, pitch, loose, !!S.pellets), wall = rayWorld(o, d, 300), far = S.pierce ? wall : stopsAt(o, d, wall), end = o.map((v, k) => v + d[k] * far);
    if (far === wall && wall < 299 && i < 5) puff(...end, S.cls === 'Sniper' ? 12 : 4, 3); if (i < 8) tracer(barrel(o, d), end, S);
  }
}
// Somebody else's shot: a bang, quieter the further off, and a trail
function heardGun(S, at) { const far = hypot(at.x - me.x, at.z - me.z); if (S.snd && far < 140) sound.farGun(S.snd, far, panTo(at, far)); }
const panTo = (at, far) => far > 0.5 ? ((at.x - me.x) * Math.cos(me.yaw) - (at.z - me.z) * Math.sin(me.yaw)) / far : 0;        // -1 on your left, 1 on your right
function theyFired(id, i, yaw, pitch, aim) {
  const p = net.others.get(id), S = ARMS[GUN_IDS[i]]; if (!p || p.x === undefined || !S) return; p.shotAt = clock; if (S.shell || S.wonder) return;
  const f = facing(yaw, pitch), truck = p.flags & 16 && cars.find(c => c.gunBy === id), o = truck ? bedPivot(truck) : [p.x, p.y + 1.45, p.z], m = truck ? muzzleOf(truck, f) : p.tipAt > clock - 0.1 ? p.tip : [o[0] + f[0] * 0.8 + Math.cos(yaw) * 0.12, o[1] - 0.08 + f[1] * 0.8, o[2] + f[2] * 0.8 - Math.sin(yaw) * 0.12];
  if (S.spray) {
    if (S.spray === 'flame') { const far = hypot(p.x - me.x, p.z - me.z); sound.flame('theirs', 0.75 / (1 + (far / 9) ** 1.6), panTo(p, far)); } else if (clock - (p.hiss ?? -9) > 0.12) { p.hiss = clock; const v = clamp(1 - hypot(p.x - me.x, p.z - me.z) / 40, 0, 1) ** 2; if (v > 0.02) S.spray === 'laser' ? tone('sawtooth', 210, 190, 0.14, 0.08 * v) : hiss(6500, 4200, 0.2, 0.35 * v); }
    if (S.spray === 'laser') { const l = Math.min(STORE.laser.range, rayWorld(o, f, 80)); lase(m, o.map((v, k) => v + f[k] * l), l, false); return; }
    const stasis = S.spray === 'stasis'; for (let j = 0; j < 4 && bits.length < 500; j++) { const v = S.range * rand(1.4, 2); bits.push({ x: m[0], y: m[1], z: m[2], vx: (f[0] + rand(-0.1, 0.1)) * v, vy: (f[1] + rand(-0.1, 0.1)) * v + 1.5, vz: (f[2] + rand(-0.1, 0.1)) * v, r: stasis ? 0.045 : rand(0.05, 0.16), t: 0, life: rand(0.3, 0.5), color: stasis ? [0.65, 0.9, 1] : [1, rand(0.3, 0.75), 0.08], glow: stasis ? 0.6 : 1 }); } return;
  }
  heardGun(truck ? BIGGUNS.bed : S, p); const loose = looseness(S, aim); puff(...m, 1, 0.3, [1, 0.75, 0.3], 1, 0.1);
  for (let j = 0; j < Math.min(5, S.pellets || 1); j++) { const a = rand(0, TAU), r = Math.random(), k = (S.pellets ? Math.sqrt(r) : r) * loose, d = facing(yaw + Math.cos(a) * k, clamp(pitch + Math.sin(a) * k, -1.55, 1.55)), l = rayWorld(o, d, 200); tracer(m, o.map((v, q) => v + d[q] * l), S); if (l < 199 && j < 3) puff(o[0] + d[0] * l, o[1] + d[1] * l, o[2] + d[2] * l, 3, 2.5); }
}
function stepNetShells(dt) {
  for (const b of shells) {
    if (b.spent) { if ((b.spent -= dt) <= 0) b.gone = true; continue; } if (flyShell(b, b.S, dt, blocked, terrain)) b.spent = 0.8;        // it waits there for the server to say so
    if (b.kind === 'rocket' && Math.random() < 0.6) { puff(b.x, b.y, b.z, 1, 0.8, [0.6, 0.62, 0.68], 0.3, 0.12); puff(b.x, b.y, b.z, 1, 0.8, [1, 0.6, 0.2], 1, 0.08); }
  }
  shells = shells.filter(b => !b.gone);
  for (const b of net.blades) { const p = net.others.get(b.by); if (!p || flyBlade(b, dt, p, blocked)) b.gone = true; } net.blades = net.blades.filter(b => !b.gone);
}
// Lying where you fell, then, with only one life a round, watching a friend
function stepDead(dt) {
  me.turnX = me.turnY = 0; Object.assign(me, STEADY); me.low += (1.25 - me.low) * (1 - Math.exp(-5 * dt)); const t = clock - net.diedAt, k = net.others.get(net.killer);
  if (net.rounds && t > 2.5 || net.waiting) {
    const list = [...net.others.values()].filter(p => p.x !== undefined), p = list.find(p => p.id === net.watch) || list.find(p => mate(p.id)) || list[0]; if (!p) return; net.watch = p.id;
    me.low = 0; me.yaw += Math.atan2(Math.sin(p.yaw - me.yaw), Math.cos(p.yaw - me.yaw)) * (1 - Math.exp(-6 * dt)); me.pitch = -0.12; const o = [p.x, p.y + 1.8, p.z], b = [Math.sin(me.yaw), 0.12, Math.cos(me.yaw)], l = Math.max(0.4, Math.min(3, rayWorld(o, b, 3.4) - 0.3)); me.x = o[0] + b[0] * l; me.z = o[2] + b[2] * l; me.y = me.eyeY = o[1] + b[1] * l - 1.65;
  } else if (k && k.x !== undefined && t > 0.5) { const w = Math.atan2(me.x - k.x, me.z - k.z) - me.yaw, s = 1 - Math.exp(-4 * dt); me.yaw += Math.atan2(Math.sin(w), Math.cos(w)) * s; me.pitch += (Math.atan2(k.y + 1.2 - me.y - 0.4, hypot(k.x - me.x, k.z - me.z)) - me.pitch) * s; }
}
function stepFight(dt) {                                 // called with every step, before you move
  stepStreaks(dt);   if (me.slow > 0) me.slow -= dt; if (me.numb > 0) { me.numb -= dt; me.slide = 0; me.slideWant = -9; } if (me.alight > 0) { me.alight -= dt; if (net.alive) sound.flame('skin', 0.4); } if (net.alive && clock < net.starts) { const s = net.spot; if (s) { me.x = s.x; me.z = s.z; me.vx = me.vz = 0; me.slide = 0; gun.trigger = false; } }
}

/* ---------- The shop: Q ---------- */
const inShopTime = () => fighting() && MODES[net.mode].shop && !net.voting && net.alive && (clock < net.starts || !MODES[net.mode].rounds && !net.strayed && clock - net.bornAt < RULES.shopTime);
const SHELVES = [...CLASSES.filter(c => c !== 'Wonder'), 'Thrown'].map(c => [c, Object.keys(STORE).filter(id => (ARMS[id] || THROWN[id]).cls === c && forSale(id))]).filter(s => s[1].length);
let shopCol = -1, shopHot = -1;                          // which class is open, if any, and which slice the mouse is over (99: the middle)
const shopPaint = document.createElement('canvas'), shopSays = document.createElement('p'); shopPaint.width = shopPaint.height = 1040; F.shop.append(shopPaint, shopSays);
const shopSlices = () => shopCol < 0 ? SHELVES.length : SHELVES[shopCol][1].length;
function shopping(on) {
  if (on === !!net?.shop || !net) { if (!net) F.shop.hidden = true; return; } if (on && !inShopTime()) { pop(MODES[net.mode].shop ? MODES[net.mode].rounds ? 'You can only shop before the round starts' : 'You can only shop where you respawn' : 'No shop in this mode'); return; }
  net.shop = on; shopCol = shopHot = -1; F.shop.hidden = !on; if (on) { gun.trigger = gun.want = false; fillShop(); document.exitPointerLock?.(); } else if (mode === 'playing' && !net.voting && !document.pointerLockElement) capture();
}
// What one costs you now: a gun you've already got is topped up with ammo instead. null: nothing to buy
function costOf(id) { const mine = has(id); return !mine ? priceOf(net.mode, id) : THROWN[id] ? null : refillOf(net.mode, id); }
const has = id => Object.values(me.arms).some(A => A.id === id), ofClass = c => (c === ARMS[slot().id].cls ? slot() : Object.values(me.arms).find(A => ITEM(A.id).cls === c))?.id;
const freeHere = () => freeGuns(net.mode);
function fillShop() {                                    // a wheel of classes, then a wheel of what's in the one you pick
  if (!net?.shop) return; const g = shopPaint.getContext('2d'), n = shopSlices(), font = (px, w = 400) => { g.font = `${w} ${px}px "Segoe UI", system-ui, sans-serif`; };
  g.clearRect(0, 0, 1040, 1040); g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU - Math.PI / 2, half = Math.PI / n - 0.018, x = 520 + Math.cos(a) * 355, y = 520 + Math.sin(a) * 355, hot = i === shopHot, [cls, ids] = SHELVES[shopCol < 0 ? i : shopCol], id = shopCol < 0 ? ofClass(cls) : ids[i], cost = shopCol < 0 ? Math.min(...ids.map(q => priceOf(net.mode, q))) : costOf(id), own = shopCol >= 0 && has(id), can = cost !== null && cost <= me.cash;
    g.beginPath(); g.arc(520, 520, 510, a - half, a + half); g.arc(520, 520, 205, a + half, a - half, true); g.closePath(); g.fillStyle = hot ? can ? 'rgb(255 138 60 / .95)' : 'rgb(120 130 150 / .9)' : own ? 'rgb(36 96 66 / .93)' : 'rgb(12 22 42 / .94)'; g.fill();
    const ink = hot && can ? '#1c1206' : '#f2f7ff', pic = id || ids[0]; g.fillStyle = ink; g.globalAlpha = can || own ? 1 : 0.5; font(28, 600);
    if (ARMS[pic]) { g.save(); if (shopCol < 0 && !id) g.globalAlpha *= 0.55; sketch(g, pic, x, y - 6, 1); g.restore(); }
    const at = ARMS[pic] ? y - 74 : y - 26; g.fillText(`${i + 1}  ${shopCol < 0 ? cls : (ARMS[id] || THROWN[id]).name}`, x, at, 290); font(25, own ? 600 : 400); g.fillStyle = hot && can ? ink : '#ffc861';
    g.fillText(shopCol < 0 ? id ? (ARMS[id] || THROWN[id]).name : cost ? `From ${cost.toLocaleString()}` : '' : cost === null ? 'Yours' : own ? cost ? `Ammo ${cost}` : 'Yours' : cost ? cost.toLocaleString() : 'Free', x, ARMS[pic] ? y + 64 : y + 18, 280); g.globalAlpha = 1;
  }
  g.beginPath(); g.arc(520, 520, 190, 0, TAU); g.fillStyle = shopHot === 99 && shopCol >= 0 ? 'rgb(52 84 132 / .95)' : 'rgb(12 22 42 / .92)'; g.fill();
  const id = shopCol >= 0 && shopHot >= 0 && shopHot < n ? SHELVES[shopCol][1][shopHot] : null, S = id && (ARMS[id] || THROWN[id]);
  g.fillStyle = '#ffc861'; font(40, 600); g.fillText(freeHere() ? 'Free' : me.cash.toLocaleString(), 520, S ? 400 : 480); g.fillStyle = '#f2f7ff'; font(24); g.fillText(freeHere() ? 'and yours to keep' : 'points', 520, S ? 434 : 516);
  if (S) {
    g.fillText(S.does, 520, 482, 340); const bar = (t, k, y) => { font(21); g.textAlign = 'left'; g.fillText(t, 385, y); g.fillStyle = 'rgb(255 255 255 / .2)'; g.fillRect(500, y - 6, 150, 12); g.fillStyle = '#ffc861'; g.fillRect(500, y - 6, 150 * clamp(k, 0.04, 1), 12); g.fillStyle = '#f2f7ff'; g.textAlign = 'center'; };
    bar('Damage', STORE[id].dmg * (S.pellets || 1) / 160, 526); if (ARMS[id]) { bar('Fire rate', 0.09 / S.rate, 558); bar('Magazine', S.mag / 60, 590); } else { bar('Reach', S.reach / 1.5, 558); bar('Speed', S.speed / 1.4, 590); }
  }
  const out = ARMS[id] && !has(id) && me.arms[placeOf(id)]; if (out) { font(21); g.fillStyle = '#ffc861'; g.fillText(`Replaces your ${ARMS[out.id].name}`, 520, 614, 340); g.fillStyle = '#f2f7ff'; }
  if (shopCol >= 0) { font(24, 600); g.fillText('Back', 520, S ? 648 : 580); } setText(shopSays, 'Click or press a number. Q to close');
}
const shopAt = e => { const r = shopPaint.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 1040 - 520, y = (e.clientY - r.top) / r.height * 1040 - 520, d = hypot(x, y), n = shopSlices(); return d < 195 ? 99 : d > 515 ? -1 : Math.round((Math.atan2(x, -y) / TAU + 1) * n) % n; };
function shopPick(i) {
  if (i === 99) { if (shopCol >= 0) shopCol = -1; } else if (shopCol < 0) { if (SHELVES[i]) { shopCol = i; sound.scope(); } }
  else { const id = SHELVES[shopCol][1][i]; if (id) { const cost = costOf(id); if (cost !== null && cost <= me.cash) ask({ t: 'buy', id }); else pop(cost === null ? 'You already have that' : `You need ${(cost - me.cash).toLocaleString()} more points`); } }
  shopHot = -1; fillShop();
}
shopPaint.addEventListener('mousemove', e => { const i = shopAt(e); if (i !== shopHot) { shopHot = i; fillShop(); } }); shopPaint.addEventListener('mouseleave', () => { shopHot = -1; fillShop(); });
shopPaint.addEventListener('click', e => { const i = shopAt(e); if (i >= 0) shopPick(i); }); shopPaint.addEventListener('contextmenu', e => { e.preventDefault(); shopPick(99); });
const shopKey = n => shopPick(n ? n - 1 : 99);
// Keys that mean something else here. true: dealt with
function fightKey(code) {
  if (!fighting()) return false; const digit = code.startsWith('Digit') ? +code.slice(5) : 0;
  if (net.voting) { if (digit) voteFor(digit - 1); return code !== 'KeyM'; }
  if (streakKey(code)) return true;
  if (code === 'Tab') { drawBoard(); F.board.hidden = false; return true; } if (code === 'KeyQ') { shopping(!net.shop); return true; } if (net.shop && code.startsWith('Digit')) { shopKey(digit); return true; }
  if (code === 'KeyE') { if (!(isBig() && net.alive && largeKey())) ask({ t: 'hold', on: true }); return true; }
  if (!net.alive && digit && digit <= 5 && net.mode === 'conq') { net.wants = net.wants === digit - 1 ? -1 : digit - 1; ask({ t: 'at', i: net.wants }); return true; } return !net.alive && code !== 'KeyM';
}
function fightKeyUp(code) { if (!fighting()) return false; if (code === 'KeyE') ask({ t: 'hold', on: false }); if (code === 'Tab') { F.board.hidden = true; return true; } return false; }

/* ---------- Scores ---------- */
const clockOf = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
function drawTop() {
  if (!fighting()) return; F.top.hidden = false; const M = MODES[net.mode], box = (text, css, bar) => { const d = document.createElement('div'); d.append(elt('b', text, css)); const i = document.createElement('i'); i.style.background = css; i.style.transform = `scaleX(${clamp(bar, 0, 1)})`; d.append(i); return d; }, n = v => v.toLocaleString(), mid = document.createElement('div'); mid.className = 'mid'; mid.append(elt('b', clockOf(net.left)), elt('small', `${M.name}, to ${net.limit.toLocaleString()}`));
  if (M.solo) { const r = [...net.table].sort((a, b) => b[6] - a[6]), mine = r.find(p => p[0] === net.id), top = r.find(p => p[0] !== net.id); F.top.replaceChildren(box(n(mine?.[6] || 0), '#ffc861', (mine?.[6] || 0) / net.limit), mid, box(n(top?.[6] || 0), '#f2f7ff', (top?.[6] || 0) / net.limit)); }
  else { const a = net.team, b = 1 - a; F.top.replaceChildren(box(n(net.scores[a]), TEAMS[a].css, net.scores[a] / net.limit), mid, box(n(net.scores[b]), TEAMS[b].css, net.scores[b] / net.limit)); }
}
function drawBoard(into = F.board) {
  const list = [...net.table].sort((a, b) => (solo() ? b[6] - a[6] : 0) || b[2] - a[2] || b[3] - a[3]), one = (rows, title, css) => { const t = document.createElement('table'), h = document.createElement('tr'); for (const s of [title, 'Score', 'Kills', 'Deaths']) h.append(elt('th', s)); h.firstChild.style.color = css; t.append(h); for (const p of rows) { const r = document.createElement('tr'); if (p[0] === net.id) r.className = 'me'; r.append(elt('td', nameOf(p[0])), elt('td', p[2].toLocaleString()), elt('td', p[3]), elt('td', p[4])); t.append(r); } return t; };
  into.replaceChildren(...solo() ? [one(list, 'Player', '#ffc861')] : [net.team, 1 - net.team].map(t => one(list.filter(p => p[1] === t), `${TEAMS[t].name}  ${net.scores[t].toLocaleString()}`, TEAMS[t].css)));
}
// The mouse is let go to vote with, and taken back when the next match starts
function freeMouse() { if (document.pointerLockElement) document.exitPointerLock(); }
function voteFor(i) { const V = net?.voting; if (!V || !V.options[i]) return; V.mine = i; ask({ t: 'vote', i }); sound.scope(); drawVote(); }
F.vote.addEventListener('mousedown', e => { const b = e.target.closest('.cols > div'); e.stopPropagation(); if (b && e.button === 0) voteFor([...b.parentNode.children].indexOf(b)); });
function drawVote() {
  const V = net.voting, title = V.won === -1 ? 'A draw' : V.solo ? V.won === net.id ? 'You win' : `${nameOf(V.won)} wins` : `${TEAMS[V.won].name} wins`, board = document.createElement('div'), list = document.createElement('div'); board.className = 'both'; drawBoard(board); list.className = 'cols';
  V.options.forEach((o, i) => { const b = document.createElement('div'); b.className = i === V.mine ? 'on' : ''; const img = (V.shots ||= [])[i] ||= new Image(), about = document.createElement('section'); img.alt = ''; picture(img, o.map); about.append(elt('b', i ? ARENAS[o.map].name : `${ARENAS[o.map].name}, again`), elt('span', `${i + 1} ${MODES[o.mode].name}`)); b.append(img, about, elt('small', `${V.n[i]} ${V.n[i] === 1 ? 'vote' : 'votes'}`)); list.append(b); });
  F.vote.replaceChildren(elt('h2', title, V.solo || V.won < 0 ? '#ffc861' : TEAMS[V.won].css), board, elt('p', 'Click to vote for what\u2019s next'), list); F.vote.hidden = false;
}
let topAt = 0;
function drawFightHud() {
  if (!fighting()) return; F.feed.hidden = false; if (net.voting && F.vote.isConnected && clock - topAt > 0.5) { topAt = clock; drawVote(); }
  if (net.alive && net.home && clock >= net.starts && hypot(me.x - net.home[0], me.z - net.home[1]) > RULES.shopNear) net.strayed = true;
  if (net.shop && !inShopTime()) shopping(false);
  drawShipHud(); let say = ''; const t = clock - net.diedAt, o = net.o;
  if (net.voting || net.ship) say = ''; else if (net.alive) {
    if (streakPrompt()) say = streakPrompt(); else if (clock < net.starts) say = `Starts in ${Math.ceil(net.starts - clock)}${MODES[net.mode].shop ? '. Q to shop' : ''}`;
    else if (o?.busy && o.busy[0] === net.id) say = `${o.phase === 'planted' ? 'Defusing' : 'Planting'}, ${Math.max(0, (o.phase === 'planted' ? RULES.defuse : RULES.plant) - o.busy[1]).toFixed(1)}s`;
    else if (net.mode === 'snd' && o?.phase === 'live' && o.att === net.team && ARENAS[W.mp.id].sites.some(s => hypot(me.x - s[0], me.z - s[1]) < RULES.site)) say = 'Hold E to plant the bomb'; else if (o?.bomb && o.phase === 'planted' && o.att !== net.team && hypot(me.x - o.bomb[0], me.z - o.bomb[2]) < 1.9) say = 'Hold E to defuse the bomb';
    else if (!net.shop && inShopTime()) say = 'Q to shop'; else if (W.mp.big) say = largePrompt();
  } else if (net.killer && t < 60 && !net.waiting) say = `${{ 'the sea': 'You fell in the sea', 'a long fall': 'You fell' }[net.killedBy] || (net.killer === net.id ? 'You blew yourself up' : `${nameOf(net.killer)} got you with the ${net.killedBy}`)}${net.rounds ? '' : `. Back in ${Math.max(1, Math.ceil(RULES.back - t))}`}${net.mode === 'conq' ? net.wants >= 0 ? `, at ${'ABCDE'[net.wants]} if it\u2019s safe` : '. Press 1 to 5 to pick a flag' : ''}`; else if (mode === 'playing') say = 'Waiting to spawn';
  setText($.prompt, say);
}

/* ---------- Flags, tags, bombs and the signs that point to them ---------- */
const marks = new Map();
function sign(key, text, css, x, y, z, VP) {             // stays on screen, at the edge, when it's behind you
  const w = ui.clientWidth, h = ui.clientHeight, q = [0, 1, 3].map(i => VP[i] * x + VP[i + 4] * y + VP[i + 8] * z + VP[i + 12]); let a = q[0] / Math.abs(q[2] || 0.01), b = q[1] / Math.abs(q[2] || 0.01); if (q[2] < 0) b = -1;
  a = clamp(a, -0.93, 0.93); b = clamp(b, -0.72, 0.82); let el = marks.get(key); if (!el) { marks.set(key, el = document.createElement('span')); F.marks.append(el); } el.seen = tick; setText(el, text); el.style.background = css; el.style.transform = `translate(-50%, -50%) translate(${((a + 1) / 2 * w).toFixed(1)}px, ${((1 - b) / 2 * h).toFixed(1)}px)`;
}
function drawObjectives(L, glow, VP) {
  const M = net.mode, A = ARENAS[W.mp.id], o = net.o; F.marks.hidden = !!net.voting;
  const hue = own => own === 0 || own === 1 ? TEAMS[own].color : [0.9, 0.9, 0.85], ink = own => own === 0 || own === 1 ? TEAMS[own].css : own === 2 ? '#ffd34d' : '#e8ecf2', ground = (x, z, at = terrain(x, z)) => floorAt(x, z, at + 0.3);
  const ring = (x, z, r, c, n = 26, y = ground(x, z)) => { for (let i = 0; i < n; i++) { const a = (i + clock * 0.6) / n * TAU, X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r; glow.box.add(trs(X, Math.max(y, terrain(X, Z)) + 0.06, Z, a, 0, 0, r * TAU / n * 0.55, 0.05, 0.12), ...c, 0.8); } };
  if (o) {
    if ((M === 'dom' || M === 'conq') && o.flags) A.flags.forEach(([x, z, up3], i) => { const [own, k] = o.flags[i], c = hue(own), y = ground(x, z, up3), up = own < 0 ? 0.35 + Math.abs(k) * 0.6 : Math.abs(k), side = hue(k < 0 ? 0 : k > 0 ? 1 : -1); ring(x, z, RULES.flag, c, 26, y); const H = Math.min(4.6, rayWorld([x, y + 1, z], [0, 1, 0], 4) + 0.9); L.cyl.add(trs(x, y + H / 2, z, 0, 0, 0, 0.055, H, 0.055), 0.75, 0.77, 0.8, MAT.metal); L.sphere.add(trs(x, y + H + 0.05, z, 0, 0, 0, 0.11), 0.9, 0.75, 0.3); for (let j = 0; j < 6; j++) L.box.add(trs(x + 0.17 + j * 0.24, y + 0.9 + up * (H - 1.5) + Math.sin(clock * 5 - j * 0.9) * 0.02 * j, z + Math.sin(clock * 5 - j * 0.9) * 0.05 * j, 0, 0, 0, 0.25, 1, 0.03), ...(own < 0 && !k ? c : side), 0.12); sign('f' + i, 'ABCDE'[i], ink(own), x, y + H + 0.8, z, VP); });
    if (M === 'hard' && o.hill !== undefined) { const [x, z, at] = A.hills[o.hill], y = ground(x, z, at), c = o.own === 2 ? [1, 0.8, 0.2] : hue(o.own); ring(x, z, RULES.hill, c, 32, y); for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + 0.78; glow.cylFar.add(trs(x + Math.sin(a) * RULES.hill, y + 1.4, z + Math.cos(a) * RULES.hill, 0, 0, 0, 0.05, 2.8, 0.05), ...c, 0.7); } sign('h', o.own === 2 ? `Contested ${o.moves}` : `Hold ${o.moves}`, ink(o.own), x, y + 3.6, z, VP); }
    if (M === 'kc' && o.tags) for (const [n, x, y, z, t] of o.tags) { const Y = y + 0.75 + Math.sin(clock * 2.5 + n) * 0.08, c = TEAMS[t].color; for (const q of [0, 1]) L.soft.add(mul(trs(x, Y, z, clock * 2.4 + n), trs(q * 0.05, q * -0.07, q * 0.03, 0, 0, q * 0.3, 0.24, 0.36, 0.035)), ...c, 0.35); glow.sphereFar.add(trs(x, Y, z, 0, 0, 0, 0.42), ...c, 0.35); }
    if (M === 'snd') {
      if (!o.bomb) A.sites.forEach(([x, z, at], i) => { const y = ground(x, z, at); ring(x, z, RULES.site, [1, 0.75, 0.2], 26, y); sign('s' + i, 'AB'[i], '#ffd34d', x, y + 2.6, z, VP); });
      if (o.bomb) { const [x, y, z] = o.bomb, on = Math.sin(clock * 14) > 0; L.soft.add(trs(x, y + 0.16, z, 0.4, 0, 0, 0.55, 0.3, 0.38), 0.12, 0.14, 0.12, MAT.gloss); for (let i = 0; i < 3; i++) L.cyl.add(trs(x - 0.14 + i * 0.14, y + 0.36, z, 0.4, Math.PI / 2, 0, 0.06, 0.34, 0.06), 0.75, 0.15, 0.1); glow.sphere.add(trs(x, y + 0.5, z, 0, 0, 0, on ? 0.16 : 0.06), 1, 0.15, 0.08, 1); if (o.phase === 'planted') sign('b', o.att === net.team ? 'Guard' : 'Defuse', '#ff8f6b', x, y + 1.6, z, VP); if (on && !net.beep) { const v = clamp(1 - hypot(x - me.x, z - me.z) / 45, 0.05, 1); tone('square', 1900, 1900, 0.05, 0.1 * v); } net.beep = on; }
    }
  }
  drawBlades(L, glow);
  drawStreaks(L, glow);
  for (const [k, el] of marks) if (el.seen !== tick) { el.remove(); marks.delete(k); }
}
