/* Signing in to a lobby, and talking to the server. See server/ for the other end */
'use strict';

// {ws, id, epoch, lobby, others, ...} while signed in to a lobby, otherwise null
let net = null;
const door = document.getElementById('door'), D = Object.fromEntries([...door.querySelectorAll('[id]')].map(e => [e.id.replace('d-', ''), e]));

function say(text) { setText(D.said, text || ''); }
function showDoor() {
  const inside = !!net?.lobby; D.form.hidden = inside; D.lobby.hidden = !inside;
  if (inside) showLobby();
  if (!door.open) door.showModal();
  if (!inside) (D.name.value ? D.lobbyname : D.name).focus();
}
// Changing sides shows at once, without waiting to hear back. The server's word is taken a moment later
const sideOf = p => p.id === net.id && net.side && performance.now() < net.side.until ? net.side.team : p.team;
function swapSide() {
  const mine = net, p = net?.lobby?.players.find(p => p.id === net.id); if (!p || net.lobby.playing) return;
  net.side = { team: 1 - sideOf(p), until: performance.now() + 1200 }; ask({ t: 'side' }); showLobby(); setTimeout(() => { if (net === mine && net.lobby && !D.lobby.hidden) showLobby(); }, 1250);
}
// Pictures of the maps. They're only fetched once somebody's in a lobby
let picturing = false;
function picture(img, id) {
  img.hidden = !id; if (!id) return; if (typeof MAP_PHOTOS === 'object') { if (img.dataset.id !== id) { img.dataset.id = id; img.src = MAP_PHOTOS[id]; img.alt = `${ARENAS[id].name}, seen from above`; } return; }
  if (!picturing) { picturing = true; const s = document.createElement('script'); s.src = 'js/data/pictures.js'; s.onload = () => { if (net?.lobby && !D.lobby.hidden) showLobby(); }; document.head.append(s); }
}
function showLobby() {
  const L = net.lobby, mine = L.host === net.id, coop = L.size === 'coop', here = coop ? [] : readyArenas(L.size, L.mode);
  setText(D.title, L.name); setText(D.count, `${L.players.filter(p => !p.bot).length} of ${L.most} players`); const me0 = L.players.find(p => p.id === net.id), M = MODES[L.mode];
  D.seedbox.hidden = D.friendlybox.hidden = !coop; D.modebox.hidden = D.about.hidden = D.mapbox.hidden = D.botsbox.hidden = coop; D.streaksbox.hidden = coop || !hasStreaks(L.mode); D.streaks.checked = L.streaks; if (document.activeElement !== D.seed) D.seed.value = L.seed; D.friendly.checked = L.friendly; picture(D.pic, coop ? '' : L.map);
  if (!coop && D.mode.dataset.size !== L.size) { D.mode.dataset.size = L.size; D.mode.replaceChildren(...modesFor(L.size).map(id => new Option(MODES[id].name, id))); } D.mode.value = L.mode; setText(D.about, M.does); D.bots.checked = L.bots; if (document.activeElement !== D.limit) D.limit.value = L.limit; D.limitbox.hidden = coop || !!M.fixed; setText(D.to, `${M.to[0].toUpperCase()}${M.to.slice(1)} to win`); if (!coop) D.limit.max = mostOf(L.mode, L.size);
  D.side.hidden = coop || !!M.solo || L.playing || !me0; if (me0) setText(D.side, `Join ${TEAMS[1 - sideOf(me0)].name}`);
  D.who.replaceChildren(...L.players.map(p => { const li = document.createElement('li'); li.textContent = p.name + (p.id === net.id ? ' (you)' : ''); if (!coop && !MODES[L.mode].solo) li.style.boxShadow = `inset 4px 0 ${TEAMS[sideOf(p)].css}`; if (p.bot) { const b = document.createElement('small'); b.textContent = 'Bot'; li.append(b); } if (p.id === L.host) { const b = document.createElement('small'); b.textContent = 'Host'; li.append(b); } return li; }));
  if (!coop && D.map.dataset.maps !== here.join()) { D.map.dataset.maps = here.join(); D.map.replaceChildren(...here.map(id => new Option(ARENAS[id].name, id))); }
  for (const o of D.size.options) o.disabled = o.value === 'coop' && L.players.filter(p => !p.bot).length > 4;
  D.size.value = L.size; D.map.value = L.map; if (document.activeElement !== D.most) D.most.value = L.most; D.most.max = coop ? 4 : SIZES[L.size].most; D.most.min = coop ? 1 : 2;
  for (const e of [D.size, D.map, D.most, D.mode, D.limit, D.bots, D.streaks, D.seed, D.friendly]) e.disabled = !mine || L.playing;
  D.start.hidden = !mine && !L.playing; setText(D.start, L.playing ? 'Join match' : 'Start match'); D.end.hidden = !mine || !L.playing;
  setText(D.wait, mine || L.playing ? '' : 'Waiting for the host to start');
}
function signIn(e) {
  e.preventDefault(); if (net) return;
  if (!location.host) { say('Multiplayer only works on the hosted site'); return; }
  say('Connecting\u2026'); D.join.disabled = true;
  let ws; try { ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/play`); } catch { say('Can\u2019t reach the server'); D.join.disabled = false; return; }
  ws.binaryType = 'arraybuffer'; const mine = net = { ws, id: 0, epoch: 0, lobby: null, others: new Map(), at: 0, play: null, alive: false }; let why = 'Can\u2019t reach the server';
  ws.onopen = () => { ws.send(JSON.stringify({ t: 'join', name: D.name.value, lobby: D.lobbyname.value, pass: D.pass.value })); };
  ws.onmessage = m => { if (net !== mine) return; if (typeof m.data !== 'string') { heardFrom(m.data); return; } const o = JSON.parse(m.data); if (o.t === 'no') { why = o.why; ws.close(); } else told(o); };
  ws.onclose = () => { if (net === mine) signedOut(mine.lobby ? 'Lost the connection to the server' : why); };
}
const ask = o => { if (net?.ws.readyState === 1) net.ws.send(JSON.stringify(o)); };
function signedOut(why) {
  const ws = net?.ws; net = null; ws?.close(); D.join.disabled = false; D.map.dataset.size = ''; clearTags();
  if ((W?.mp || guest) && mode !== 'menu') quit();
  say(why); showDoor();
}
function told(o) {
  if (o.t === 'in') { net.id = o.id; D.join.disabled = false; D.pass.value = ''; say(''); }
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
function putMe(o) { net.spot = o; Object.assign(me, { x: o.x, y: o.y, z: o.z, eyeY: o.y, vx: 0, vy: 0, vz: 0, climb: null, wall: null, slide: 0, duck: false }); if (o.yaw !== undefined) me.yaw = o.yaw; hook = null; }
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
  const now = performance.now(); if (!now13 && now - net.at < SENDS) return; net.at = now; if (me.driving) { sendCar(); return; } fillMove(out13, 1); if (guest) sendTail(out13, 13); else net.ws.send(out13.buffer);
}
function fillMove(b, kind) {
  const cm = v => Math.round(clamp(v, -511, 511) * 64);
  b.setUint8(0, kind); b.setUint8(1, net.epoch); b.setInt16(2, cm(me.x), true); b.setInt16(4, cm(me.y), true); b.setInt16(6, cm(me.z), true);
  b.setUint16(8, Math.round(((me.yaw % TAU + TAU) % TAU) / TAU * 65535), true); b.setInt8(10, Math.round(clamp(me.pitch, -1.5, 1.5) / 1.5 * 127));
  b.setUint8(11, (me.ground ? 1 : 0) | (me.slide > 0 ? 2 : 0) | (gun.want ? 4 : 0) | (me.duck ? 32 : 0) | (gun.reload > 0 ? 64 : 0) | (me.burn > 0 ? 128 : 0)); b.setUint8(12, Math.max(0, GUN_IDS.indexOf(slot().id)));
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
for (const e of [D.close, D.hide]) e.addEventListener('click', () => door.close());
D.leave.addEventListener('click', () => { signedOut(''); });
D.start.addEventListener('click', () => { if (net?.lobby.size === 'coop' && !net.lobby.playing && !D.seed.disabled) ask({ t: 'set', seed: D.seed.value.trim() }); setText(D.wait, ''); ask({ t: net?.lobby.playing ? 'enter' : 'start' }); });
D.end.addEventListener('click', () => ask({ t: 'end' }));
D.size.addEventListener('change', () => ask({ t: 'set', size: D.size.value })); D.map.addEventListener('change', () => { picture(D.pic, D.map.value); ask({ t: 'set', map: D.map.value }); });
D.seed.addEventListener('change', () => ask({ t: 'set', seed: D.seed.value.trim() })); D.friendly.addEventListener('change', () => ask({ t: 'set', friendly: D.friendly.checked }));
D.most.addEventListener('change', () => { const n = Math.round(+D.most.value); if (n) ask({ t: 'set', most: n }); D.most.blur(); });
D.mode.addEventListener('change', () => ask({ t: 'set', mode: D.mode.value })); D.bots.addEventListener('change', () => ask({ t: 'set', bots: D.bots.checked })); D.streaks.addEventListener('change', () => ask({ t: 'set', streaks: D.streaks.checked })); D.side.addEventListener('click', swapSide);
D.limit.addEventListener('change', () => { const n = Math.round(+D.limit.value); if (n) ask({ t: 'set', limit: n }); D.limit.blur(); });
