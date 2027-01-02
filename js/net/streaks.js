/* Killstreaks: calling them in, what they look and sound like, and manning the AC-130's guns. What they do is up to the server, in
   server/streaks.js. net.bank: the ones you've earned. net.skies: the ones that are out. net.calling: marking a spot.
   net.used: called in during this life, so not again until the next. net.calls: your hands are busy calling one in. net.ship: at the guns */
'use strict';

F.ship = make('mpship'); const shipSays = document.createElement('p'); F.ship.append(shipSays);
function clearStreaks() { if (net) Object.assign(net, { bank: [], used: [], picked: 0, skies: [], strikes: [], calling: false, calls: null, ship: null }); F.ship.hidden = true; view.style.filter = ''; }
const ourSky = s => s.by === net.id || !solo() && s.team === net.team, inHand = () => net.bank[net.picked % net.bank.length], skyTime = () => net.shown ?? seenAt();
const spotted = () => net.skies?.some(s => s.id === 'gull' && ourSky(s));        // the gull shows everybody to its own side
const crateBy = () => net.skies.find(s => s.id === 'crate' && skyTime() - s.at > STREAKS.crate.fall * 1000 && hypot(s.x - me.x, s.z - me.z) < STREAKS.crate.reach && Math.abs(s.y - me.y) < 2);
const nearness = (o, far) => clamp(1.05 - hypot(o.x - me.x, o.z - me.z) / far, 0, 1);

Object.assign(HEARD, {
  bank(o) { net.bank = o.list; net.used = o.used; const spent = net.used.includes(o.got); if (o.got && !spent) net.picked = o.list.indexOf(o.got); else net.picked = Math.max(0, o.list.findIndex(id => !net.used.includes(id))); if (o.got) { pop(`${STREAKS[o.got].name} ${spent ? 'saved for your next life' : 'ready. G to use'}`, 'gold'); sound.prize(2); } },
  nope(o) { pop(o.why); sound.empty(); },
  sky(o) {
    const s = { ...o }, who = net.others.get(o.by); if (who) who.callAt = clock; if (o.id === 'geese') s.flock = new Map(); if (o.id === 'trawler') net.strikes.push({ x: o.x, y: o.y, z: o.z, t: 0 }); net.skies.push(s);
    const row = document.createElement('div'); row.append(elt('b', nameOf(o.by), inkOf(o.by)), elt('span', ` ${STREAKS[o.id].name}`)); if (o.by === net.id) row.className = 'me'; F.feed.append(row); setTimeout(() => row.remove(), 6000); while (F.feed.children.length > 5) F.feed.firstChild.remove();
    const g = Math.max(0.15, nearness(o, 90)); if (o.id === 'gull') sound.squawk(1.5 * g); else if (o.id === 'geese') { for (let i = 0; i < 3; i++) setTimeout(() => sound.squawk(1.6 * g), i * 140); } else if (o.id === 'trawler') tone('sine', 1500, 380, 2, 0.14 * g); else if (o.id === 'crate') hiss(500, 1500, 1.4, 0.3 * g, 'bandpass'); else tone('sawtooth', 62, 58, 2.5, 0.14);
    if (o.id === 'ac130' && o.by === net.id) { const P = planeAt(s, skyTime()); net.ship = { s, g: 1, next: [0, 0, 0], yaw: Math.atan2(P[0] - s.x, P[2] - s.z), pitch: -0.9 }; shopping(false); gun.trigger = gun.want = gun.wheel = false; gun.scope = 0; me.vx = me.vz = me.turnX = me.turnY = 0; keys.clear(); view.style.filter = 'grayscale(1) contrast(1.2)'; }
  },
  skyend(o) {
    const s = net.skies.find(s => s.k === o.k); net.skies = net.skies.filter(q => q !== s); if (!s) return;
    if (o.why === 'shot') { const at = s.id === 'ac130' ? planeAt(s, skyTime()) : s.id === 'gull' ? gullAt(s, skyTime()) : null; if (at) { puff(...at, s.id === 'gull' ? 26 : 60, s.id === 'gull' ? 4 : 14, s.id === 'gull' ? [1, 1, 1] : [1, 0.5, 0.1], s.id === 'gull' ? 0.2 : 1, s.id === 'gull' ? 0.1 : 0.7); if (s.id === 'ac130') sound.boom(0.5); } }
    if (net.ship?.s === s) { net.ship = null; gun.trigger = false; me.turnX = me.turnY = 0; F.ship.hidden = true; view.style.filter = ''; if (o.why === 'shot') pop('You were shot down'); }
  },
  flock(o) {
    const s = net.skies.find(s => s.k === o.k); if (!s) return; const here = new Set();
    for (const [n, x, y, z] of o.g) { here.add(n); let g = s.flock.get(n); if (!g) s.flock.set(n, g = { n, past: [], x, y, z, yaw: 0, tilt: 0 }); g.past.push({ t: o.at, x, y, z }); if (g.past.length > 20) g.past.shift(); }
    for (const [n, g] of s.flock) if (!here.has(n)) { puff(g.x, g.y, g.z, 18, 4, [1, 1, 1], 0.2, 0.1); s.flock.delete(n); }
  },
  // Something from the sky hitting the ground
  land(o) {
    if (o.id === 'trawler' || o.g === 0) { blast(o.x, o.y, o.z, { shell: 'rocket', reach: 6, dmg: 0 }); if (o.id === 'trawler') net.strikes = net.strikes.filter(q => q.t < 2.4); return; }
    const g = nearness(o, 60) * (net.ship ? 0.6 : 1); if (o.g === 1) { puff(o.x, o.y, o.z, 16, 7, [1, 0.55, 0.15], 1, 0.13); puff(o.x, o.y, o.z, 16, 6, W.dust, 0, 0.13); if (g > 0.03) sound.crash(0.5 * g); shake = Math.max(shake, nearness(o, 16) * 0.4); } else { puff(o.x, o.y, o.z, 4, 4, [1, 0.75, 0.3], 1, 0.06); puff(o.x, o.y, o.z, 4, 3, W.dust, 0, 0.08); }
  }
});

/* ---------- Calling them in ---------- */
function pointAt() { const o = eyePos(), d = facing(aimYaw(), aimPitch()), l = rayWorld(o, d, STREAKS.trawler.range); return l < STREAKS.trawler.range ? o.map((v, i) => v + d[i] * l) : null; }
// What your hands do meanwhile. secs: how long it takes. at: seconds in, when it's really called in, so dying before then doesn't waste it
const CALLS = { gull: { secs: 1.15, at: 0.6 }, crate: { secs: 1.2, at: 0.75 }, trawler: { secs: 1.3, at: 0 }, geese: { secs: 1.3, at: 0.6 }, ac130: { secs: 1.5, at: 1.25 } };
const askFor = id => ask({ t: 'streak', id, yaw: aimYaw(), pitch: aimPitch() });
function whyNot(id) {
  if (net.used.includes(id)) return 'Once a life. It\u2019ll keep for the next one'; if (net.skies.some(s => s.id === id && (id === 'ac130' || ourSky(s)))) return id === 'ac130' ? 'There\u2019s already an AC-130 up' : 'Your team already has one of those out';
  if (id === 'crate' && rayWorld([me.x, me.y + 1.9, me.z], [0, 1, 0], 70) < 70) return 'Go outside first'; return id === 'trawler' && !pointAt() ? 'Too far away' : '';
}
function callIn() {
  const id = inHand(), no = id && whyNot(id); net.calling = false; if (!id || net.calls) return; if (no) { pop(no); sound.empty(); return; }
  const C = net.calls = { id, t: 0, ...CALLS[id], sent: !CALLS[id].at }; if (C.sent) askFor(id); gun.reload = gun.scope = gun.show = 0; gun.todo = []; gun.again = gun.trigger = false;
  if (id === 'trawler') { hiss(1500, 1900, 0.5, 0.22, 'bandpass'); tone('square', 880, 880, 0.07, 0.07, 0.1); tone('square', 660, 660, 0.09, 0.07, 0.62); hiss(1700, 1300, 0.3, 0.2, 'bandpass', 0.7); } else if (id === 'crate') { sound.part('out'); hiss(2600, 1700, 0.9, 0.3, 'bandpass', 0.25); } else if (id === 'ac130') { sound.part('in'); for (const w of [0.4, 0.62, 0.84]) tone('sine', 1250, 1250, 0.07, 0.12, w); } else if (id === 'gull') hiss(3200, 1800, 0.16, 0.25, 'bandpass', 0.2);
}
function stepCalls(dt) {                                 // the gun stays low until you're done
  const C = net.calls; if (!C) return; if (!net.alive || me.driving || net.voting) { net.calls = null; return; } C.t += dt; gun.drawFor = 0.3; gun.draw = 0.3 * clamp(Math.min(C.t / 0.16, (C.secs - C.t) / 0.22), 0.02, 1);
  if (!C.sent && C.t >= C.at) { C.sent = true; askFor(C.id); if (C.id === 'geese') for (const w of [0, 0.2]) { tone('sawtooth', 330, 250, 0.17, 0.22, w); tone('square', 660, 480, 0.13, 0.09, w); } } if (C.t >= C.secs || net.ship) net.calls = null;
}
// true: that key meant something here
function streakKey(code) {
  if (net.calls && /^Key[FGHRVB]$/.test(code)) return true;
  if (net.ship) { if (code === 'KeyG') ask({ t: 'ship', off: true }); else if (/^Digit[123]$/.test(code)) { net.ship.g = +code[5] - 1; sound.part('in'); } return code !== 'KeyM' && code !== 'Tab'; }
  if (!net.alive || me.driving) return false; if (code === 'KeyH' && net.bank.length > 1) { net.picked = (net.picked + 1) % net.bank.length; net.calling = false; sound.scope(); return true; }
  if (code !== 'KeyG') return false; if (!net.bank.length) pop(hasStreaks(net.mode) && net.lobby?.streaks !== false ? `${STREAKS.gull.kills} kills in one life earns a killstreak` : 'No killstreaks in this match'); else if (clock < net.starts) return true; else if (inHand() === 'trawler') { net.calling = !net.calling; sound.scope(); } else callIn(); return true;
}
function streakClick(button) {
  if (!fighting()) return false; if (net.ship) { if (button === 0) gun.trigger = true; return true; }
  if (!net.calling || !net.alive) return false; if (button === 0) callIn(); else net.calling = false; return true;
}
const streakLabel = () => net?.bank?.length && net.alive && !net.ship ? `${STREAKS[inHand()].name} ${net.used.includes(inHand()) ? '(next life)' : '(G)'}${net.bank.length > 1 ? `, H for ${STREAKS[net.bank[(net.picked + 1) % net.bank.length]].name}` : ''}` : '';
const streakPrompt = () => net.calling ? 'Click to call it in. G to cancel' : !me.driving && crateBy() ? 'E to open the supply crate' : '';

/* ---------- At the AC-130's guns ---------- */
function stepShip(dt) {
  const h = net.ship, G = STREAKS.ac130.guns[h.g], slow = G.lens / 65; h.yaw += me.turnX * slow + TURN * dt; h.pitch = clamp(h.pitch + me.turnY * slow, -1.5, STREAKS.ac130.low - 0.02); me.turnX = me.turnY = 0; gun.scope = 0; me.vx = me.vz = 0;        // it turns with the plane, so you keep looking at the same place
  if (!gun.trigger || clock < h.next[h.g]) return; h.next[h.g] = clock + G.rate; ask({ t: 'ship', g: h.g, yaw: h.yaw, pitch: h.pitch, at: skyTime() });
  h.kick = clock; sound.gun(BIGGUNS[['big', 'mid', 'small'][h.g]].snd); if (h.g === 0) { sound.boom(0.35); shake = Math.max(shake, 0.5); } else if (h.g === 1) shake = Math.max(shake, 0.15);
}
function shipView() { const h = net?.ship; return h && mode !== 'menu' && fighting() ? { eye: planeAt(h.s, skyTime()), yaw: h.yaw, pitch: h.pitch, lens: STREAKS.ac130.guns[h.g].lens } : null; }
function drawShipHud() {
  const h = net.ship; F.ship.hidden = !h || !!net.voting; if (!h) return; const left = Math.max(0, Math.ceil((h.s.until - skyTime()) / 1000));
  setText(shipSays, `${STREAKS.ac130.guns.map((G, i) => `${i === h.g ? '[' : ''}${i + 1} ${G.name}${h.next[i] - clock > 0.7 ? ` ${Math.ceil(h.next[i] - clock)}s` : ''}${i === h.g ? ']' : ''}`).join('   ')}\n${left}s left. G to leave`);
}

/* ---------- Every step ---------- */
function stepStreaks(dt) {
  if (!net.skies) return; stepCalls(dt); const t = skyTime(); for (const q of net.strikes) q.t += dt; net.strikes = net.strikes.filter(q => q.t < 3); if (!net.alive || me.driving) net.calling = false;
  for (const s of net.skies) if (s.flock) for (const g of s.flock.values()) {
    const h = g.past; let i = h.length - 1; if (i < 0) continue; while (i > 0 && h[i].t > t) i--; const a = h[i], b = h[i + 1] || a, k = b === a ? 0 : clamp((t - a.t) / (b.t - a.t), 0, 1), x = lerp(a.x, b.x, k), y = lerp(a.y, b.y, k), z = lerp(a.z, b.z, k), far = hypot(x - g.x, z - g.z);
    if (far > 0.01) { g.yaw += Math.atan2(Math.sin(Math.atan2(x - g.x, z - g.z) - g.yaw), Math.cos(Math.atan2(x - g.x, z - g.z) - g.yaw)) * (1 - Math.exp(-10 * dt)); g.tilt += (clamp(Math.atan2(y - g.y, far), -0.8, 0.8) - g.tilt) * (1 - Math.exp(-8 * dt)); } Object.assign(g, { x, y, z }); if (Math.random() < dt * 0.9 && nearness(g, 45) > 0) sound.squawk(1.1 * nearness(g, 45));
  }
}

/* ---------- What they look like ---------- */
// Your left hand calling one in: chips for the gull, a flare for the crate, a radio for the trawler, a horn for the geese, a tablet for the AC-130
function drawCalling(cam, H, G) {
  const C = net.calls, p = C.t / C.secs, up = there(p, 0, 0.2, 0.82, 1), low = [-0.2, -0.55, -0.4, 0.3, 0.4, 0.3], RED = [0.72, 0.08, 0.06], DARK = [0.09, 0.1, 0.11], arm = [-0.1, -0.24, 0.24];
  const pose = (...to) => mul(cam, trs(...low.map((v, i) => lerp(v, to[i], up)))), kit = (M, f) => f((mesh, m, c, e = 0) => H[mesh].add(mul(M, m), ...c, e), (m, ...c) => G.sphere.add(mul(M, m), ...c));
  if (C.id === 'gull') {
    const toss = clamp((C.t - C.at) / 0.4, 0, 1), jerk = there(C.t, C.at - 0.2, C.at - 0.06, C.at + 0.02, C.at + 0.2), M = pose(-0.13, -0.15 + Math.sin(C.t * 9) * 0.004 - jerk * 0.05 + (toss > 0 && toss < 0.6 ? 0.05 : 0), -0.4, 0.1, 0.12 - jerk * 0.3, 0.12);
    kit(M, put => { put('cone', trs(0, 0.015, 0, 0, Math.PI, 0, 0.047, 0.19, 0.047), [0.94, 0.93, 0.88]); put('torus', trs(0, 0.108, 0, 0, 0, 0, 0.044, 0.05, 0.044), [0.3, 0.45, 0.75]); for (let i = 0; i < 11; i++) { const a = i * 2.4, r = 0.032 * Math.sqrt(i / 11); put('soft', trs(Math.cos(a) * r, 0.118 + (i * 5 % 4) * 0.007, Math.sin(a) * r, a, 0.28 * Math.cos(a), 0.28 * Math.sin(a), 0.0125, 0.07, 0.0125), [0.97, 0.77 - (i % 3) * 0.05, 0.3]); } if (toss > 0 && toss < 1) for (const s of [0, 1, 2]) put('soft', trs((s - 1) * 0.07 * toss, 0.15 + toss * (0.85 + s * 0.12), -toss * 0.55, s * 2, toss * 9 + s, toss * 6, 0.0125, 0.07, 0.0125), [0.97, 0.76, 0.3]); });
    drawFist(M, H, -1, 0.03, arm);
  } else if (C.id === 'crate') {
    const wave = Math.sin(C.t * 11) * 0.03, gone = C.t > C.at, q = clamp((C.t - C.at) / 0.4, 0, 1), M = pose(-0.17 + wave, -0.06 + (gone ? -q * 0.2 : 0), -0.44 - (gone ? Math.sin(q * Math.PI) * 0.2 : 0), 0.15, gone ? -0.9 * Math.sin(q * Math.PI) : 0.15, 0.25 - wave * 3), F = gone ? mul(cam, trs(-0.12 + q * 0.2, 0.05 + q * 0.35 - q * q * 0.9, -0.6 - q * 3.4, 0, q * 12, 0.4)) : M;
    if (q < 1) kit(F, (put, lit) => { put('cyl', trs(0, 0.03, 0, 0, 0, 0, 0.017, 0.21, 0.017), RED); put('cyl', trs(0, -0.06, 0, 0, 0, 0, 0.0185, 0.03, 0.0185), DARK, MAT.metal); put('cyl', trs(0, 0.125, 0, 0, 0, 0, 0.0185, 0.025, 0.0185), [0.8, 0.8, 0.76]); if (C.t > 0.25) { const f = 0.8 + 0.2 * Math.sin(clock * 47); put('sphere', trs(0, 0.148, 0, 0, 0, 0, 0.014), [1, 0.85, 0.7], 1); lit(trs(0, 0.155, 0, 0, 0, 0, 0.03 * f), 1, 0.45, 0.25, 0.9); lit(trs(0, 0.17, 0, 0, 0, 0, 0.085 * f), 1, 0.12, 0.06, 0.4); for (let i = 0; i < 9; i++) { const k = (clock * 1.7 + i / 9) % 1; put('sphereFar', trs(Math.sin(k * 8 + i) * 0.03 * k, 0.16 + k * 0.2, k * 0.05, 0, 0, 0, 0.006 + k * 0.017), [0.85, 0.3 + k * 0.3, 0.28 + k * 0.3], 0.35); } } });
    drawFist(M, H, -1, 0.019, arm);
  } else if (C.id === 'trawler') {
    const M = pose(-0.12, -0.12 + Math.sin(C.t * 7) * 0.003, -0.36, 0.55, 0.1, 0.18), talk = C.t > 0.18 && C.t < 1;
    kit(M, (put, lit) => { put('pill', trs(0, 0.02, 0, 0, 0, 0, 0.058, 0.15, 0.036), DARK, MAT.wood); put('soft', trs(0, 0.052, 0.018, 0, 0, 0, 0.042, 0.03, 0.004), [0.35, 0.62, 0.42], talk ? 0.7 : 0.2); for (let i = 0; i < 4; i++) put('soft', trs(0, 0.026 - i * 0.008, 0.019, 0, 0, 0, 0.036, 0.0035, 0.003), [0.03, 0.03, 0.035]); put('cyl', trs(-0.018, 0.17, 0, 0, 0, 0, 0.0045, 0.17, 0.0045), [0.05, 0.05, 0.055], MAT.metal); put('cyl', trs(-0.018, 0.1, 0, 0, 0, 0, 0.008, 0.03, 0.008), DARK, MAT.metal); put('cyl', trs(0.014, 0.1, 0, 0, 0, 0, 0.007, 0.016, 0.007), [0.85, 0.5, 0.1]); put('soft', trs(-0.031, 0.03, 0, 0, 0, 0, 0.006, 0.05, 0.018), [0.85, 0.35, 0.08]); if (talk) lit(trs(0.003, 0.108, 0.008, 0, 0, 0, 0.011), 1, 0.15, 0.08, 0.9); });
    drawFist(M, H, -1, 0.026, arm);
  } else if (C.id === 'geese') {
    const blow = there(C.t, C.at - 0.12, C.at, C.at + 0.38, C.at + 0.5), M = pose(-0.035, -0.115 + blow * 0.012, -0.24 - blow * 0.012, 0.1, 0.15 + blow * 0.12, 0.1), BRASS = [0.86, 0.62, 0.22];
    kit(M, put => { put('cyl', trs(0, 0.012, -0.02, 0, Math.PI / 2, 0, 0.0095, 0.15, 0.0095), [0.32, 0.17, 0.08], MAT.gloss); for (const z of [0.045, -0.02, -0.085]) put('cyl', trs(0, 0.012, z, 0, Math.PI / 2, 0, 0.0125, 0.008, 0.0125), BRASS, MAT.metal); put('cone', trs(0, 0.012, -0.12, 0, Math.PI / 2, 0, 0.036, 0.085, 0.036), BRASS, MAT.metal); put('cyl', trs(0, 0.012, -0.161, 0, Math.PI / 2, 0, 0.031, 0.003, 0.031), [0.1, 0.06, 0.03]); });
    drawFist(mul(M, trs(0, 0.004, -0.01, 0, 0.25)), H, -1, 0.013, arm);
  } else {
    const near = Math.max(0, C.t - 0.95) / 0.5, pull = near * near, M = mul(cam, trs(lerp(-0.12, 0, pull), lerp(-0.6, lerp(-0.1, 0, pull), up), lerp(-0.42, -0.17, pull), 0, lerp(-0.45, 0, pull) - (1 - up) * 0.8, 0)), on = C.t > 0.3;
    kit(M, (put, lit) => { put('pill', trs(0, 0, 0, 0, 0, 0, 0.29, 0.19, 0.022), [0.2, 0.22, 0.17], MAT.wood); for (const x of [-1, 1]) for (const y of [-1, 1]) put('soft', trs(x * 0.137, y * 0.087, 0, 0, 0, 0, 0.032, 0.032, 0.03), DARK); put('soft', trs(0, 0, 0.0115, 0, 0, 0, 0.245, 0.15, 0.002), on ? [0.12, 0.2, 0.15] : [0.01, 0.012, 0.012], on ? 0.5 : MAT.gloss); if (!on) return;
      const ink = [0.65, 1, 0.75], line = (x, y, w, h) => put('soft', trs(x, y, 0.0135, 0, 0, 0, w, h, 0.001), ink, 1), s = lerp(0.055, 0.035, clamp((C.t - 0.3) / 0.6, 0, 1)); line(0, 0, 0.05, 0.0015); line(0, 0, 0.0015, 0.05); for (const a of [-1, 1]) for (const b of [-1, 1]) { line(a * s * 1.3, b * s, 0.016, 0.002); line(a * (s * 1.3 + 0.008), b * (s - 0.006), 0.002, 0.014); } line(-0.085, 0.063, 0.05 * clamp((C.t - 0.35) / 0.5, 0, 1), 0.004); for (let i = 0; i < 4; i++) if (C.t > 0.4 + i * 0.12) line(-0.1, -0.03 - i * 0.01, 0.022 + (i * 7 % 3) * 0.006, 0.003); });
    drawFist(mul(M, trs(-0.147, -0.02, 0.01, 0.2, 0, 0)), H, -1, 0.014, [-0.08, -0.26, 0.2]);
  }
}
// Pointing along +z. neck: how long a neck. A goose's is long and a gull's isn't
function drawBird(M, L, beat, neck, back) {
  const put = (mesh, m, ...c) => L[mesh].add(mul(M, m), ...c, 0.1), W0 = [0.96, 0.97, 1], N = 0.24 + neck * 0.4, up = 0.05 + neck * 0.14;
  put('sphere', trs(0, 0, 0, 0, 0, 0, 0.2, 0.18, 0.36), ...W0); put('cyl', trs(0, up * 0.55, 0.22 + neck * 0.2, 0, 1.2, 0, 0.06, N, 0.06), ...W0); put('sphere', trs(0, up, 0.24 + neck * 0.4, 0, 0, 0, 0.09, 0.085, 0.11), ...W0); put('cone', trs(0, up - 0.02, 0.41 + neck * 0.4, 0, Math.PI / 2, 0, 0.04, 0.17, 0.035), 1, 0.62, 0.1); put('cone', trs(0, 0.04, -0.42, 0, -1.4, 0, 0.12, 0.24, 0.05), ...back);
  for (const s of [-1, 1]) { put('sphere', trs(s * 0.06, up + 0.04, 0.3 + neck * 0.4, 0, 0, 0, 0.02), 0.05, 0.05, 0.06); const w = mul(trs(s * 0.12, 0.08, 0, 0, 0, s * beat), trs(s * 0.3, 0, -0.02, 0, 0, 0, 0.6, 0.035, 0.28)); put('box', w, ...back); put('box', mul(w, trs(s * 0.68, 0, -0.12, s * 0.35, 0, 0, 0.55, 0.9, 0.62)), 0.12, 0.12, 0.14); }
}
function drawPlane(M, L, glow, spin) {
  const c = [0.24, 0.26, 0.28], d = [0.13, 0.14, 0.15], put = (mesh, m, q = c, e = MAT.metal) => L[mesh].add(mul(M, m), ...q, e), box = (x, y, z, w, h, l, q, e) => put('box', trs(x, y, z, 0, 0, 0, w, h, l), q, e);
  put('cyl', trs(0, 0, 0, 0, Math.PI / 2, 0, 1.6, 15, 1.6)); put('sphere', trs(0, 0, 7.4, 0, 0, 0, 1.6, 1.6, 2.8)); put('cone', trs(0, 0.55, -10.4, 0, -Math.PI / 2 + 0.1, 0, 1.55, 6.4, 1.35)); box(0, 0.85, 8.4, 1.7, 0.6, 1.1, [0.05, 0.07, 0.1], MAT.gloss);
  box(0, 1.45, 1.6, 29, 0.32, 3); box(0, 1.1, -12, 11, 0.22, 1.9); put('box', trs(0, 3.1, -12, 0, -0.35, 0, 0.26, 4.6, 2.6)); for (const s of [-1, 1]) box(s * 1.65, -1, -0.5, 0.9, 1.1, 5);
  for (const x of [-10, -5.2, 5.2, 10]) { put('cyl', trs(x, 1.15, 3.1, 0, Math.PI / 2, 0, 0.55, 3.6, 0.55), d); put('cone', trs(x, 1.15, 5.2, 0, Math.PI / 2, 0, 0.32, 0.7, 0.32), d); for (const a of [0, Math.PI / 2]) put('box', trs(x, 1.15, 5.1, 0, 0, spin + a, 0.22, 4, 0.06), d); }
  for (const [z, l, r] of [[-3.6, 3, 0.2], [-1.2, 2.2, 0.13], [3.4, 1.7, 0.09]]) put('cyl', trs(1.6 + l / 2, -0.5, z, 0, 0, Math.PI / 2 - 0.45, r, l, r), d); if (Math.sin(clock * 5) > 0.6) glow.sphere.add(mul(M, trs(0, -1.7, 0, 0, 0, 0, 0.5)), 1, 0.12, 0.08, 1);
}
function drawStreaks(L, glow) {
  if (!net.skies) return; const t = skyTime(), side = s => solo() ? s.by === net.id ? [1, 0.78, 0.38] : [1, 0.36, 0.2] : TEAMS[s.team].color;
  const circle = (x, y, z, r, c, a = 0.8) => { for (let i = 0; i < 26; i++) { const q = (i + clock * 2) / 26 * TAU, X = x + Math.sin(q) * r, Z = z + Math.cos(q) * r; glow.box.add(trs(X, Math.max(y, terrain(X, Z)) + 0.08, Z, q, 0, 0, r * TAU / 26 * 0.55, 0.05, 0.14), ...c, a); } };
  for (const s of net.skies) {
    if (s.id === 'gull') { const [x, y, z] = gullAt(s, t), n = gullAt(s, t + 50); drawBird(trs(x, y, z, Math.atan2(n[0] - x, n[2] - z), 0, 0.25, 1.35), L, Math.sin(clock * 5) * 0.35 + 0.12, 0, [0.62, 0.66, 0.72]); glow.sphere.add(trs(x, y - 0.32, z, 0, 0, 0, 0.13), ...side(s), 1); }
    else if (s.flock) for (const g of s.flock.values()) { drawBird(trs(g.x, g.y, g.z, g.yaw, -g.tilt * 0.6, 0, 1.25), L, Math.sin(clock * 24 + g.n) * 0.8, 1, [0.93, 0.95, 0.98]); glow.sphereFar.add(trs(g.x, g.y, g.z, 0, 0, 0, 0.5), ...side(s), 0.22); }
    else if (s.id === 'crate') {
      const k = Math.min(1, (t - s.at) / 1000 / STREAKS.crate.fall), y = s.y + (1 - k) * 34, sway = (1 - k) * Math.sin(clock * 2) * 0.12, M = trs(s.x, y, s.z, s.k, sway, 0), put = (mesh, m, c, e) => L[mesh].add(mul(M, m), ...c, e); put('box', trs(0, 0.5, 0, 0, 0, 0, 1.15, 0.95, 1.15), [0.3, 0.36, 0.24], MAT.wood); for (const x of [-0.58, 0.58]) for (const z of [-0.58, 0.58]) put('box', trs(x, 0.5, z, 0, 0, 0, 0.1, 1.02, 0.1), [0.16, 0.17, 0.17], MAT.metal); put('box', trs(0, 0.99, 0, 0, 0, 0, 1.2, 0.06, 0.24), side(s), 0.2);
      if (k < 1) { put('sphere', trs(0, 5, 0, 0, 0, 0, 2.3, 1.3, 2.3), side(s), 0); for (const a of [-1, 1]) for (const b of [-1, 1]) put('cylFar', between([a * 0.5, 1, b * 0.5], [a * 1.6, 4.9, b * 1.6], 0.02), [0.85, 0.85, 0.8], 0); } else glow.cylFar.add(trs(s.x, s.y + 2.6, s.z, 0, 0, 0, 0.07, 3.4, 0.07), ...side(s), 0.55);
    } else if (s.id === 'ac130' && net.ship?.s !== s) { const [x, y, z] = planeAt(s, t), n = planeAt(s, t + 100); drawPlane(trs(x, y, z, Math.atan2(n[0] - x, n[2] - z), 0, 0.2), L, glow, clock * 40); }
  }
  for (const q of net.strikes) if (q.t < 2.7) { circle(q.x, q.y, q.z, 5, [1, 0.2, 0.08]); glow.cylFar.add(trs(q.x, q.y + 20, q.z, 0, 0, 0, 0.12, 40, 0.12), 1, 0.25, 0.1, 0.5); }
  if (net.calling) { const p = pointAt(); if (p) circle(...p, 4, [1, 0.8, 0.35]); }
  if (net.ship) for (const p of net.others.values()) if (p.x !== undefined && !mate(p.id)) glow.sphere.add(trs(p.x, p.y + 1, p.z, 0, 0, 0, 0.75, 1.15, 0.75), 1, 1, 1, 0.55);        // warm bodies show up white
}
