/* The other people in a match: where they are right now, and their names. How they look and move is in people.js */
'use strict';

const BEHIND = 110;                                      // milliseconds everyone is shown in the past, so there is always somewhere to be going next
const tags = new Map(), nameless = document.createElement('div'); nameless.className = 'names'; ui.querySelector('[data-id=hud]').before(nameless);
function clearTags() { nameless.replaceChildren(); tags.clear(); }

function placeOthers(dt) {
  const t = net.shown = performance.now() - (net.lag ?? 0) - BEHIND;
  for (const p of net.others.values()) {
    const h = p.past; let i = h.length - 1; while (i > 0 && h[i].t > t) i--;
    const a = h[i], b = h[i + 1] || a, k = b === a ? 0 : clamp((t - a.t) / (b.t - a.t), 0, 1), jump = hypot(b.x - a.x, b.y - a.y, b.z - a.z) > 8, x = p.x, y = p.y, z = p.z;
    if (jump) Object.assign(p, { x: b.x, y: b.y, z: b.z }); else { p.x = lerp(a.x, b.x, k); p.y = lerp(a.y, b.y, k); p.z = lerp(a.z, b.z, k); }
    p.yaw = a.yaw + Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw)) * k; p.pitch = lerp(a.pitch, b.pitch, k); p.flags = b.flags; p.gun = b.gun;
    const vx = dt > 0 && x !== undefined && !jump ? (p.x - x) / dt : 0, vz = dt > 0 && x !== undefined && !jump ? (p.z - z) / dt : 0, soft = 1 - Math.exp(-10 * dt);
    p.vx = (p.vx || 0) + (vx - (p.vx || 0)) * soft; p.vz = (p.vz || 0) + (vz - (p.vz || 0)) * soft;    limber(p, dt, dt > 0 && y !== undefined && !jump ? (p.y - y) / dt : 0);
  }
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
    const y = p.y + (p.flags & 16 && p.flags & 8 ? 3.3 : 2.15), q = [0, 1, 3].map(i => VP[i] * p.x + VP[i + 4] * y + VP[i + 8] * p.z + VP[i + 12]); if (q[2] < 0.1) continue;
    let el = tags.get(p.id); if (!el) { tags.set(p.id, el = document.createElement('span')); nameless.append(el); }
    seen.add(p.id); setText(el, nameOf(p.id)); el.style.color = inkOf(p.id); el.style.transform = `translate(-50%, -100%) translate(${((q[0] / q[2] + 1) / 2 * w).toFixed(1)}px, ${((1 - q[1] / q[2]) / 2 * h).toFixed(1)}px)`; el.style.opacity = clamp((45 - d) / 12, 0, 1);
  }
  net.fallen = net.fallen.filter(q => clock - q.fell < 5 && clock >= q.fell); for (const q of net.fallen) if (inView(q.x, q.y + 0.5, q.z, 1.6)) { q.y = Math.max(floorAt(q.x, q.z, q.y + 0.2), q.y - 0.12); q.vx *= 0.9; q.vz *= 0.9; const near = hypot(q.x - eye[0], q.z - eye[2]) < 20; drawPerson(q, near ? L : simple, near); }
  for (const [id, el] of tags) if (!seen.has(id)) { el.remove(); tags.delete(id); }
}
