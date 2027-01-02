/* Signing in, and talking to the server. Choosing a lobby is in hall.js, and the lobby itself in lobby.js. See server/ for the other end */
'use strict';

// {ws, name, list, id, epoch, lobby, others, ...} while signed in, otherwise null. lobby is null until you're in one
let net = null;
const door = document.getElementById('door'), D = Object.fromEntries([...door.querySelectorAll('[id]')].map(e => [e.id.replace('d-', ''), e]));

function say(text) { setText(D.said, text || ''); }
function showDoor() {
  const inside = !!net?.lobby, choosing = !inside && !!net?.name; D.form.hidden = inside || choosing; const fresh = inside ? D.lobby.hidden || !door.open : choosing && (D.hall.hidden || !door.open); D.lobby.hidden = !inside; D.hall.hidden = !choosing; door.classList.toggle('full', inside || choosing);
  if (inside) showLobby(); else if (choosing) showHall();
  if (!door.open) door.showModal();
  if (inside) { if (fresh) focusLobby(); } else if (choosing) { if (fresh) focusHall(); } else D.name.focus();
}
function signIn(e) {
  e.preventDefault(); if (net) return;
  if (!location.host) { say('Multiplayer only works on the hosted site'); return; }
  say('Connecting\u2026'); D.join.disabled = true;
  let ws; try { ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/play`); } catch { say('Can\u2019t reach the server'); D.join.disabled = false; return; }
  ws.binaryType = 'arraybuffer'; net = newNet(ws); let why = 'Can\u2019t reach the server';
  ws.onopen = () => { ws.send(JSON.stringify({ t: 'hello', name: D.name.value })); };
  ws.onmessage = m => { if (net?.ws !== ws) return; if (typeof m.data !== 'string') { heardFrom(m.data); return; } const o = JSON.parse(m.data); if (o.t === 'no' && !net.name) { why = o.why; ws.close(); } else told(o); };
  ws.onclose = () => { if (net?.ws === ws) signedOut(net.name ? 'Lost the connection to the server' : why); };
}
const newNet = (ws, name = '') => ({ ws, name, list: [], id: 0, epoch: 0, lobby: null, others: new Map(), at: 0, play: null, alive: false });
const ask = o => { if (net?.ws.readyState === 1) net.ws.send(JSON.stringify(o)); };
function signedOut(why) {
  const ws = net?.ws; net = null; ws?.close(); D.join.disabled = false; lobbyPage = 'room'; clearTags();
  if ((W?.mp || guest) && mode !== 'menu') quit();
  say(why); showDoor();
}
function told(o) {
  if (o.t === 'hello') { net.name = o.name; D.join.disabled = false; say(''); }
  else if (o.t === 'lobbies') { const first = !D.form.hidden || !D.lobby.hidden; net.list = o.list; if (first && door.open) showDoor(); else if (door.open && !net.lobby) showHall(); }
  else if (o.t === 'no') { net.trying = false; say(o.why); }
  else if (o.t === 'left') { net = newNet(net.ws, net.name); lobbyPage = 'room'; say(''); }        // the list follows
  else if (o.t === 'in') { net.id = o.id; net.trying = false; shutHall(); say(''); }
  else if (o.t === 'lobby') { net.lobby = o; for (const id of net.others.keys()) if (!o.players.some(p => p.id === id && p.in)) net.others.delete(id); if (door.open || mode === 'menu') showDoor(); }
  else if (o.t === 'busy') setText(D.wait, o.why);
  else if (o.t === 'play') {                             // into a match. The next one after a vote may be on the map that's already up
    net.play = o; door.close(); if (mode === 'loading') return; if (mode === 'menu') { openPlay(o); return; }
    if (W.mp && W.mp.id === o.map) { reset(); startFight(o); if (mode === 'playing') { ask({ t: 'ready' }); if (!document.pointerLockElement && !freeLook) capture(); } } else { document.exitPointerLock?.(); mode = 'menu'; endFight(); endCoop(); openPlay(o); }
  }
  else if (o.t === 'end') { net.play = null; net.alive = false; if (mode !== 'menu') quit(); showDoor(); }
  else if (guest) { if (mode !== 'menu' && mode !== 'loading' && mode !== 'dead') { const T = Object.hasOwn(COOP, o.t) ? COOP : HEARD; if (Object.hasOwn(T, o.t)) T[o.t](o); } }
  else if (net.play && me && W?.mp && mode !== 'menu' && mode !== 'loading' && Object.hasOwn(HEARD, o.t)) HEARD[o.t](o);
}
function putMe(o) { net.spot = o; Object.assign(me, { x: o.x, y: o.y, z: o.z, eyeY: o.y, vx: 0, vy: 0, vz: 0, climb: null, wall: null, wings: false, slide: 0, duck: false }); if (o.yaw !== undefined) me.yaw = o.yaw; hook = null; }
async function openArena(o) {
  await openMap(ARENAS[o.map].name, { id: o.map, ...ARENAS[o.map] });
  if (!net?.play) { if (mode === 'paused') quit(); return; }
  if (mode === 'paused') { if (net.play !== o && net.play.map !== o.map) { mode = 'menu'; openPlay(net.play); return; } startFight(net.play); if (navigator.userActivation?.isActive !== false) go(); } else if (mode === 'menu') { net.play = null; ask({ t: 'out' }); say(document.getElementById('status').textContent); showDoor(); }
}
// Called by quit(): back to the lobby, which carries on without you
function leftMatch() { clearTags(); endFight(); endCoop(); if (!net) return; net.others.clear(); net.alive = false; if (net.play) { net.play = null; ask({ t: 'out' }); } if (net.lobby) showDoor(); }

/* ---------- Where I am, thirty times a second ---------- */
const SENDS = 1000 / 30, out13 = new DataView(new ArrayBuffer(13));
function sendMe(now13) {                                   // now13: don't wait for the next turn
  if (!net?.alive || net.ws.readyState !== 1) return;
  const now = performance.now(); if (!now13 && now - net.at < SENDS) return; net.at = now; if (atWheel()) { sendCar(); return; } fillMove(out13, 1); if (guest) sendTail(out13, 13); else net.ws.send(out13.buffer);
}
function fillMove(b, kind) {
  const cm = v => Math.round(clamp(v, -511, 511) * 64);
  b.setUint8(0, kind); b.setUint8(1, net.epoch); b.setInt16(2, cm(me.x), true); b.setInt16(4, cm(me.y), true); b.setInt16(6, cm(me.z), true);
  b.setUint16(8, Math.round(((me.yaw % TAU + TAU) % TAU) / TAU * 65535), true); b.setInt8(10, Math.round(clamp(me.pitch, -1.5, 1.5) / 1.5 * 127));
  b.setUint8(11, (me.ground ? 1 : 0) | (me.wings ? 130 : 0) | (me.slide > 0 ? 2 : 0) | (gun.want ? 4 : 0) | (me.duck ? me.flat ? 34 : 32 : 0) | (gun.reload > 0 ? 64 : 0) | (me.burn > 0 && !me.slide ? 128 : 0)); b.setUint8(12, Math.max(0, GUN_IDS.indexOf(slot().id)));
}
function heardFrom(buffer) {
  if (buffer.byteLength > 12 && new Uint8Array(buffer)[0] === 5) { heardHorde(buffer); return; }
  if (!net.play || !W?.mp || mode === 'menu' || mode === 'loading' || !net.table || buffer.byteLength < 8) return;
  const b = new DataView(buffer); if (b.getUint8(0) !== 2) return; const t = b.getUint32(1, true), n = b.getUint8(5), late = performance.now() - t, seen = new Set(); const S = 6 + n * 12; if (buffer.byteLength < S + 2) return; const C = S + 1 + b.getUint8(S) * 8, big = !!W.mp.big; if (buffer.byteLength < C + 1 + big || buffer.byteLength !== C + 1 + (big ? 1 + b.getUint8(C) * 15 : 0)) return;
  net.lag = net.lag === undefined || late < net.lag ? late : net.lag + Math.min(1, (late - net.lag) * 0.02);        // the quickest trip lately says how the two clocks compare
  for (let i = 0; i < n; i++) {
    const o = 6 + i * 12, id = b.getUint8(o); seen.add(id); if (id === net.id) continue;
    let p = net.others.get(id); if (!p) net.others.set(id, p = { id, past: [], phase: 0, scale: 1 });
    p.past.push({ t, x: b.getInt16(o + 1, true) / 64, y: b.getInt16(o + 3, true) / 64, z: b.getInt16(o + 5, true) / 64, yaw: b.getUint16(o + 7, true) / 65535 * TAU, pitch: b.getInt8(o + 9) / 127 * 1.5, flags: b.getUint8(o + 10), gun: b.getUint8(o + 11) });
    if (p.past.length > 20) p.past.shift();
  }
  for (const id of net.others.keys()) if (!seen.has(id)) net.others.delete(id);
  for (let i = 0; i < b.getUint8(S); i++) { const o = S + 1 + i * 8, id = b.getUint8(o); if (id !== net.id) theyFired(id, b.getUint8(o + 1), b.getUint16(o + 3, true) / 65535 * TAU, b.getInt16(o + 5, true) / 32767 * 1.6, b.getUint8(o + 7) / 255); }
  if (big) heardCars(b, C, buffer.byteLength - 1, t);
  if (net.alive) me.hp = Math.max(1, b.getUint8(buffer.byteLength - 1));
}

document.getElementById('signin').addEventListener('click', () => { if (mode === 'menu') { say(''); showDoor(); } });
D.form.addEventListener('submit', signIn);
D.close.addEventListener('click', () => door.close());
