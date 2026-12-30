/* The other people in a match: where they are right now, what they look like, and their names */
'use strict';

const BEHIND = 110;                                      // milliseconds everyone is shown in the past, so there is always somewhere to be going next
const tags = new Map(), nameless = document.createElement('div'); nameless.className = 'names'; ui.querySelector('[data-id=hud]').before(nameless);
function clearTags() { nameless.replaceChildren(); tags.clear(); }

function placeOthers(dt) {
  const t = net.shown = performance.now() - (net.lag ?? 0) - BEHIND;
  for (const p of net.others.values()) {
    const h = p.past; let i = h.length - 1; while (i > 0 && h[i].t > t) i--;
    const a = h[i], b = h[i + 1] || a, k = b === a ? 0 : clamp((t - a.t) / (b.t - a.t), 0, 1), jump = hypot(b.x - a.x, b.y - a.y, b.z - a.z) > 8, x = p.x, z = p.z;
    if (jump) Object.assign(p, { x: b.x, y: b.y, z: b.z }); else { p.x = lerp(a.x, b.x, k); p.y = lerp(a.y, b.y, k); p.z = lerp(a.z, b.z, k); }
    p.yaw = a.yaw + Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw)) * k; p.pitch = lerp(a.pitch, b.pitch, k); p.flags = b.flags; p.gun = b.gun;
    const vx = dt > 0 && x !== undefined && !jump ? (p.x - x) / dt : 0, vz = dt > 0 && x !== undefined && !jump ? (p.z - z) / dt : 0, soft = 1 - Math.exp(-10 * dt);
    p.vx = (p.vx || 0) + (vx - (p.vx || 0)) * soft; p.vz = (p.vz || 0) + (vz - (p.vz || 0)) * soft; p.phase += hypot(p.vx, p.vz) * dt * 1.15;
    p.slid = (p.slid || 0) + ((p.flags & 2 ? 1 : 0) - (p.slid || 0)) * soft; p.air = (p.air || 0) + ((p.flags & 1 ? 0 : 1) - (p.air || 0)) * soft;
  }
}

// Someone in a tracksuit and vest, flashing pale while they can't be hurt yet. M: where their feet are, facing -z
const SUITS = [[0.16, 0.34, 0.62], [0.7, 0.16, 0.14], [0.16, 0.46, 0.3], [0.78, 0.5, 0.1], [0.45, 0.24, 0.6], [0.12, 0.5, 0.55], [0.72, 0.3, 0.46], [0.42, 0.34, 0.22], [0.3, 0.34, 0.4], [0.55, 0.62, 0.16], [0.2, 0.22, 0.5], [0.5, 0.14, 0.24]];
// A gun from too far off to make out: a dark body, a barrel and a stock, as long as the real one
const LONG = { Pistol: 0.26, Automatic: 0.62, Shotgun: 0.8, Sniper: 1, Launcher: 0.85, Exotic: 0.7, Wonder: 0.7 };
function roughGun(G, id, L) { const l = LONG[ARMS[id].cls] || 0.6, put = (m, c) => L.box.add(mul(G, m), c, c, c * 1.1, -4); put(trs(0, 0, -l * 0.25, 0, 0, 0, 0.055, 0.085, l * 0.55), 0.13); if (l > 0.3) { put(trs(0, 0.01, -l * 0.7, 0, 0, 0, 0.028, 0.03, l * 0.5), 0.09); put(trs(0, -0.03, l * 0.12, 0, 0, 0, 0.045, 0.1, l * 0.24), 0.16); } }
// tiny: someone a long way off, in as few pieces as will still look like somebody running
function drawPerson(p, L, near, tiny) {
  const safe = p.flags & 8 && !p.fell ? 0.45 + 0.35 * Math.sin(clock * 14) : 0, suit = (solo() || guest ? SUITS[(p.id - 1) % SUITS.length] : TEAMS[teamOf(p.id)].color.map((v, i) => v * (0.62 + (p.id * 7 + i * 3) % 5 * 0.05))).map(v => v + (1 - v) * safe), dark = suit.map(v => v * 0.5), VEST = [0.13, 0.14, 0.16], SKIN = [[0.86, 0.66, 0.53], [0.55, 0.36, 0.25], [0.72, 0.5, 0.36], [0.36, 0.23, 0.16]][p.id % 4], BOOT = [0.07, 0.07, 0.08], WHITE = [0.9, 0.9, 0.88];
  const slid = p.slid, v = hypot(p.vx, p.vz), pace = Math.min(1, v / 11) * (1 - slid), s = Math.sin(p.yaw), c = Math.cos(p.yaw), ahead = v > 0.5 ? (-p.vx * s - p.vz * c) / v : 1, swing = Math.sin(p.phase) * pace, bob = Math.abs(Math.cos(p.phase)) * 0.06 * pace;
  const down = p.fell ? Math.min(1, (clock - p.fell) * 2.6) ** 2 : 0, M = mul(trs(p.x, p.y + bob + down * 0.15 - (p.fell ? Math.max(0, clock - p.fell - 3.2) * 0.6 : 0), p.z, p.yaw, down * (p.way || 0) * 1.5), trs(0, 0, 0, 0, slid * 0.75 - pace * ahead * 0.1, 0)), far = near ? '' : 'Far', add = (mesh, m, col, e = 0) => L[mesh].add(mul(M, m), ...col, e), limb = (a, b, r, col) => add('cyl' + far, between(a, b, r), col), ball = (x, y, z, r, col, ry = r, rz = r) => add('sphere' + far, trs(x, y, z, 0, 0, 0, r, ry, rz), col);
  if (tiny) {
    const hip = lerp(0.92, 0.42, slid), g = swing * 0.45 * ahead, put = (m, c) => L.box.add(mul(M, m), ...c, 0);
    for (const q of [-1, 1]) L.cylFar.add(mul(M, between([q * 0.11, hip, 0], [q * 0.13, 0.05, slid > 0.5 ? -0.8 : -q * g], 0.085)), ...dark, 0);
    put(trs(0, hip + 0.32, 0, 0, 0, 0, 0.44, 0.6, 0.28), suit); put(trs(0, hip + 0.33, -0.03, 0, 0, 0, 0.36, 0.4, 0.3), VEST); L.sphereFar.add(mul(M, trs(0, hip + 0.76, 0, 0, 0, 0, 0.13, 0.15, 0.14)), ...suit.map(k => k * 0.85), 0);
    const G = mul(M, trs(0.1, hip + 0.46, -0.35, 0, p.pitch - slid * 0.75, 0)); L.cylFar.add(mul(M, between([0.24, hip + 0.5, 0], [0.1, hip + 0.42, -0.35], 0.055)), ...suit, 0); L.cylFar.add(mul(M, between([-0.24, hip + 0.5, 0], [0.08, hip + 0.42, -0.55], 0.055)), ...suit, 0); if (GUN_IDS[p.gun]) roughGun(G, GUN_IDS[p.gun], L); return;
  }
  const hip = lerp(0.92, 0.42, slid), mid = hip + 0.28, neck = hip + 0.56;
  for (const q of [-1, 1]) {                             // hips, knees and feet
    const g = q * swing, up = Math.max(0, Math.cos(p.phase) * q) * pace * 0.22 + p.air * (q > 0 ? 0.3 : 0.12), foot = [q * 0.13, lerp(0.09 + up, 0.12, slid), lerp(-g * 0.45 * ahead + p.air * 0.18, -0.85 + (q > 0 ? 0.25 : 0), slid)];
    const knee = [q * 0.14, (hip + foot[1]) / 2 + 0.02, (foot[2]) / 2 - 0.12 - p.air * 0.1], top = [q * 0.11, hip, 0];
    limb(top, knee, 0.085, dark); limb(knee, foot, 0.066, dark); ball(...knee, 0.078, dark); add('soft', trs(foot[0], foot[1] - 0.02, foot[2] - 0.05, 0, 0, 0, 0.13, 0.13, 0.3), BOOT); if (near) { limb([q * 0.2, hip, 0], [knee[0] + q * 0.08, knee[1], knee[2]], 0.018, WHITE); add('soft', trs(foot[0], foot[1] - 0.075, foot[2] - 0.05, 0, 0, 0, 0.14, 0.03, 0.31), WHITE); }
  }
  add('soft', trs(0, hip + 0.02, 0, 0, 0, 0, 0.34, 0.2, 0.23), dark); add('soft', trs(0, mid + 0.04, 0, 0, 0, 0, 0.42, 0.5, 0.25), suit);
  add('soft', trs(0, mid + 0.05, -0.02, 0, 0, 0, 0.36, 0.4, 0.3), VEST);
  if (near) { for (const x of [-0.11, 0, 0.11]) add('soft', trs(x, mid - 0.04, -0.185, 0, 0, 0, 0.085, 0.15, 0.06), VEST.map(k => k * 1.7)); add('soft', trs(0, mid + 0.08, 0.17, 0, 0, 0, 0.27, 0.34, 0.1), suit.map(k => k * 0.7)); }
  limb([0, neck - 0.04, 0], [0, neck + 0.08, 0], 0.06, SKIN);
  const H = mul(M, trs(0, neck + 0.19, -0.01, 0, clamp(p.pitch, -0.8, 0.8) - slid * 0.7)), head = (mesh, m, col, e = 0) => L[mesh].add(mul(H, m), ...col, e);
  head('sphere' + far, trs(0, 0, 0, 0, 0, 0, 0.115, 0.14, 0.125), SKIN); head('sphere' + far, trs(0, 0.045, 0.012, 0, 0, 0, 0.128, 0.118, 0.138), suit.map(k => k * 0.85)); head('soft', trs(0, 0.05, -0.12, 0, 0.12, 0, 0.19, 0.025, 0.12), dark);
  if (near) { head('soft', trs(0, 0.005, -0.108, 0, 0, 0, 0.19, 0.06, 0.05), [0.05, 0.06, 0.08]); for (const q of [-1, 1]) head('sphereFar', trs(q * 0.12, -0.005, 0.005, 0, 0, 0, 0.022, 0.04, 0.03), SKIN); }
  // Arms, reaching for whatever they are holding, which points where they look
  const lowering = p.flags & 4 || p.air > 0.5 ? 0 : clamp((v - 9.5) / 3, 0, 1) * (1 - slid), lift = lerp(p.pitch, -0.75, lowering), aim = p.flags & 4, G = mul(M, mul(trs(0.1, neck - (aim ? 0.0 : 0.13), -0.05, 0, lift - slid * 0.75, 0), trs(aim ? 0 : 0.05, 0, -0.3))), id = GUN_IDS[p.gun], inv = rigidInverse(M), local = q => { const w = mul(G, trs(...q)); return [inv[0] * w[12] + inv[4] * w[13] + inv[8] * w[14] + inv[12], inv[1] * w[12] + inv[5] * w[13] + inv[9] * w[14] + inv[13], inv[2] * w[12] + inv[6] * w[13] + inv[10] * w[14] + inv[14]]; };
  const two = ARMS[id]?.cls !== 'Pistol';
  // Calling in a killstreak, one hand goes up with a light in it, and whoever's at the AC-130's guns stands there with the tablet
  const calls = p.callAt > clock - 1.1, tablet = !p.fell && net.skies?.some(s => s.id === 'ac130' && s.by === p.id);
  if (calls && !tablet) { add('cyl' + far, trs(-0.3, neck + 0.5, -0.2, 0, 0, 0.15, 0.025, 0.2, 0.025), VEST); add('sphere' + far, trs(-0.315, neck + 0.62, -0.2, 0, 0, 0, 0.05), [1, 0.4, 0.2], 1); } else if (tablet) { add('soft', trs(-0.08, neck - 0.12, -0.42, 0, -0.7, 0, 0.3, 0.2, 0.03), VEST); add('soft', trs(-0.08, neck - 0.108, -0.405, 0, -0.7, 0, 0.26, 0.16, 0.02), [0.35, 0.8, 0.5], 0.8); }
  for (const [q, hand] of [[1, local([0, -0.05, 0.03])], [-1, tablet ? [-0.22, neck - 0.16, -0.4] : calls ? [-0.3, neck + 0.42, -0.2] : local(two ? [-0.01, -0.04, -0.27] : [-0.03, -0.06, 0.03])]]) {
    const sh = [q * 0.24, neck - 0.07, 0], el = [(sh[0] + hand[0]) / 2 + q * 0.09, (sh[1] + hand[1]) / 2 - 0.12, (sh[2] + hand[2]) / 2 + 0.04]; ball(...sh, 0.085, suit); limb(sh, el, 0.062, suit); limb(el, hand, 0.05, suit); ball(...el, 0.058, suit); ball(...hand, 0.052, [0.62, 0.05, 0.05]);
  }
  if (id) near ? drawGun(G, id, L, p.tier > 1 ? { ammo: 9, tier: p.tier, fx: p.fx } : { ammo: 9 }) : roughGun(G, id, L);
}
function drawOthers(L, simple, inView, VP, eye) {
  const w = ui.clientWidth, h = ui.clientHeight, seen = new Set();
  for (const p of net.others.values()) {
    if (p.x === undefined || !inView(p.x, p.y + 0.9, p.z, 1.2)) continue;
    const d = hypot(p.x - eye[0], p.y + 1 - eye[1], p.z - eye[2]), near = d * Batch.eye[3] < 26; if (!(p.flags & 16)) drawPerson(p, near ? L : simple, near, d * Batch.eye[3] > 42);
    // Names show close by, and never through walls. The other side's only when you're looking right at them
    if (!mate(p.id)) { const f = facing(aimYaw(), aimPitch()), v = [p.x - eye[0], p.y + 1.1 - eye[1], p.z - eye[2]]; if ((v[0] * f[0] + v[1] * f[1] + v[2] * f[2]) / (hypot(...v) || 1) < Math.cos(Math.max(0.05, 0.9 / d))) continue; }
    if (d > 45 || d < 0.6) continue; if (clock - (p.looked ?? -9) > 0.15) { p.looked = clock; const o = [p.x - eye[0], p.y + 1.6 - eye[1], p.z - eye[2]], l = hypot(...o); p.plain = rayWorld(eye, o.map(k => k / l), l) >= l - 0.4; }
    if (!p.plain) continue;
    const y = p.y + 2.15, q = [0, 1, 3].map(i => VP[i] * p.x + VP[i + 4] * y + VP[i + 8] * p.z + VP[i + 12]); if (q[2] < 0.1) continue;
    let el = tags.get(p.id); if (!el) { tags.set(p.id, el = document.createElement('span')); nameless.append(el); }
    seen.add(p.id); setText(el, nameOf(p.id)); el.style.color = inkOf(p.id); el.style.transform = `translate(-50%, -100%) translate(${((q[0] / q[2] + 1) / 2 * w).toFixed(1)}px, ${((1 - q[1] / q[2]) / 2 * h).toFixed(1)}px)`; el.style.opacity = clamp((45 - d) / 12, 0, 1);
  }
  net.fallen = net.fallen.filter(q => clock - q.fell < 5 && clock >= q.fell); for (const q of net.fallen) if (inView(q.x, q.y + 0.5, q.z, 1.6)) { q.y = Math.max(floorAt(q.x, q.z, q.y + 0.2), q.y - 0.12); q.vx *= 0.9; q.vz *= 0.9; const near = hypot(q.x - eye[0], q.z - eye[2]) < 20; drawPerson(q, near ? L : simple, near); }
  for (const [id, el] of tags) if (!seen.has(id)) { el.remove(); tags.delete(id); }
}
