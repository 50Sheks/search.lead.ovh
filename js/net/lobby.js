/* The lobby: a full-screen menu, with pages for picking the map, the mode and the settings. Only the host can pick, so nobody else gets
   those pages. The server has the last word on all of it */
'use strict';

// Changing sides shows at once, without waiting to hear back. The server's word is taken a moment later
const sideOf = p => p.id === net.id && net.side && performance.now() < net.side.until ? net.side.team : p.team;
function swapSide() {
  const mine = net, p = net?.lobby?.players.find(p => p.id === net.id); if (!p || net.lobby.playing) return;
  net.side = { team: 1 - sideOf(p), until: performance.now() + 1200 }; ask({ t: 'side' }); showLobby(); setTimeout(() => { if (net === mine && net.lobby && !D.lobby.hidden) showLobby(); }, 1250);
}

/* Pictures of the maps, fetched once somebody's in a lobby: small ones of everything in one go, and a large one of whichever's being
   looked at, which takes over from the small one when it turns up */
const MAP_LARGE = {}, fetching = new Set();
function fetchPictures(file) {
  if (fetching.has(file)) return; fetching.add(file); const s = document.createElement('script'); s.src = `js/data/${file}.js`;
  s.onload = () => { for (const img of door.querySelectorAll('img[data-id]')) picture(img, img.dataset.id, !!img.dataset.large); }; s.onerror = () => { s.remove(); fetching.delete(file); }; document.head.append(s);
}
function picture(img, id, large = false) {
  if (typeof MAP_PHOTOS !== 'object') fetchPictures('pictures'); if (large && !MAP_LARGE[id]) fetchPictures('photos/' + id);
  const small = typeof MAP_PHOTOS === 'object' && MAP_PHOTOS[id], best = large && MAP_LARGE[id] || small, key = best ? id + (best === small ? '' : ' large') : '';
  img.dataset.id = id; if (large) img.dataset.large = 'yes'; if (img.dataset.up === key) return; img.dataset.up = key; if (best) img.src = best; else img.removeAttribute('src');
}

let lobbyPage = 'room', looking = '';                      // room, maps, modes or setup, and which map or mode is being looked at
const PICKS = { maps: L => readyArenas(L.size, L.mode), modes: L => modesFor(L.size) };
const goal = (mode, n) => MODES[mode].fixed ? 'Use every gun to win' : `${n.toLocaleString()} ${n === 1 ? MODES[mode].to.slice(0, -1) : MODES[mode].to} to win`;
const factsIn = (box, list) => box.replaceChildren(...list.filter(Boolean).map(t => elt('span', t)));
function turnTo(to) { lobbyPage = to; looking = ''; showLobby(); focusLobby(); }
function focusLobby() { const e = lobbyPage === 'room' ? [...D.menu.querySelectorAll('button')].find(b => !b.hidden) : lobbyPage === 'setup' ? D.return : D.tiles.querySelector('[aria-pressed=true]'); e?.focus(); }

function showLobby() {
  const L = net.lobby, coop = L.size === 'coop', host = L.host === net.id && !L.playing, M = MODES[L.mode], me0 = L.players.find(p => p.id === net.id), people = L.players.filter(p => !p.bot).length, spot = coop ? 'coop' : L.map;
  if (!host || coop && PICKS[lobbyPage]) lobbyPage = 'room';
  D.room.hidden = lobbyPage !== 'room'; D.pick.hidden = !PICKS[lobbyPage]; D.setup.hidden = lobbyPage !== 'setup'; D.return.hidden = lobbyPage === 'room';
  setText(D.title, L.name); setText(D.count, `${people} of ${L.most} players`); picture(D.back, spot);
  for (const b of D.size.children) { b.setAttribute('aria-pressed', b.dataset.size === L.size); b.disabled = !host || b.dataset.size === 'coop' && people > 4; }
  if (PICKS[lobbyPage]) showPicks(L); else if (lobbyPage === 'setup') showSetup(L, M, coop); else showRoom(L, M, coop, host, me0, spot);
}
function showRoom(L, M, coop, host, me0, spot) {
  D.start.hidden = !host && !L.playing; setText(D.start, L.playing ? 'Join match' : 'Start match'); D.end.hidden = L.host !== net.id || !L.playing; setText(D.wait, host || L.playing ? '' : 'Waiting for the host to start');
  D.tomap.hidden = D.tomode.hidden = !host || coop; D.tosetup.hidden = !host; D.side.hidden = coop || !!M.solo || L.playing || !me0; if (me0) setText(D.side, `Join ${TEAMS[1 - sideOf(me0)].name}`);
  setText(D.mapname, coop ? '' : ARENAS[L.map].name); setText(D.modename, M.name); D.now.classList.toggle('pickable', host && !coop);
  picture(D.pic, spot, true); setText(D.what, coop ? 'Co-op' : M.name); setText(D.where, coop ? L.seed || 'Surprise map' : ARENAS[L.map].name); setText(D.about, coop ? 'Together against the enemies' : M.does);
  factsIn(D.facts, coop ? [DIFFICULTY[L.difficulty].name, L.friendly && 'Friendly fire'] : [goal(L.mode, L.limit), L.bots ? `Bots: ${DIFFICULTY[L.difficulty].bots}` : 'No bots', hasStreaks(L.mode) && (L.streaks ? 'Killstreaks' : 'No killstreaks')]);
  D.first.hidden = !coop; D.seedbox.hidden = !coop || !host; if (document.activeElement !== D.seed) D.seed.value = L.seed;
  // Everyone here, by team when there are teams
  const row = p => { const li = document.createElement('li'); li.append(elt('span', p.name)); if (p.id === net.id) li.className = 'me'; const tag = p.bot ? 'Bot' : p.id === L.host ? 'Host' : ''; if (tag) li.append(elt('small', tag)); return li; };
  const group = (name, who, css) => { const box = document.createElement('div'), h = elt('h3', name), ul = document.createElement('ul'); h.append(elt('small', who.length)); if (css) h.style.setProperty('--side', css); ul.append(...who.map(row)); box.append(h, ul); return box; };
  D.who.replaceChildren(...coop || M.solo ? [group('Players', L.players)] : TEAMS.map((T, i) => group(T.name, L.players.filter(p => sideOf(p) === i), T.css)));
}
function showPicks(L) {
  const maps = lobbyPage === 'maps', list = PICKS[lobbyPage](L), now = maps ? L.map : L.mode, key = `${lobbyPage} ${list}`; if (!list.includes(looking)) looking = now;
  if (D.tiles.dataset.key !== key) {
    D.tiles.dataset.key = key; D.tiles.className = `tiles ${lobbyPage}`;
    D.tiles.replaceChildren(...list.map(id => { const b = document.createElement('button'); b.type = 'button'; b.dataset.id = id; if (maps) { const img = new Image(); img.alt = ''; picture(img, id); b.append(img); } b.append(elt('span', (maps ? ARENAS : MODES)[id].name)); return b; }));
  }
  for (const b of D.tiles.children) { b.setAttribute('aria-pressed', b.dataset.id === now); b.classList.toggle('hot', b.dataset.id === looking); }
  const A = ARENAS[looking]; picture(D.peek, maps ? looking : L.map, true); setText(D.peekname, (maps ? A : MODES[looking]).name); setText(D.peekabout, maps ? A.about : MODES[looking].does);
  factsIn(D.peekfacts, maps ? [`${A.arena * 2} m across`, `Up to ${SIZES[A.size].most} players`] : [goal(looking, limitOf(looking, L.size))]);
}
function showSetup(L, M, coop) {
  const put = (e, v) => { if (document.activeElement !== e) e.value = v; };
  put(D.most, L.most); D.most.max = coop ? 4 : SIZES[L.size].most; D.most.min = coop ? 1 : 2;
  D.limitbox.hidden = coop || !!M.fixed; put(D.limit, L.limit); if (!coop) D.limit.max = mostOf(L.mode, L.size); setText(D.to, `${M.to[0].toUpperCase()}${M.to.slice(1)} to win`);
  D.difficultybox.hidden = !coop && !L.bots; setText(D.hard, coop ? 'Difficulty' : 'Bot difficulty'); for (const o of D.difficulty.options) setText(o, DIFFICULTY[o.value][coop ? 'name' : 'bots']); D.difficulty.value = L.difficulty;
  D.botsbox.hidden = coop; D.bots.checked = L.bots; D.streaksbox.hidden = coop || !hasStreaks(L.mode); D.streaks.checked = L.streaks; D.friendlybox.hidden = !coop; D.friendly.checked = L.friendly;
}

const lookAt = e => { const id = e.target.closest?.('.tiles button')?.dataset.id; if (id && id !== looking && net?.lobby) { looking = id; showPicks(net.lobby); } };
D.tiles.addEventListener('mouseover', lookAt); D.tiles.addEventListener('focusin', lookAt);
D.tiles.addEventListener('click', e => {                   // shown as picked straight away. The server's answer follows
  const id = e.target.closest('button')?.dataset.id; if (!id || !net?.lobby) return;
  if (lobbyPage === 'maps') { net.lobby.map = id; ask({ t: 'set', map: id }); } else if (id !== net.lobby.mode) { net.lobby.mode = id; net.lobby.limit = limitOf(id, net.lobby.size); ask({ t: 'set', mode: id }); }
  turnTo('room');
});
for (const [b, to] of [[D.tomap, 'maps'], [D.tomode, 'modes'], [D.tosetup, 'setup'], [D.return, 'room']]) b.addEventListener('click', () => turnTo(to));
D.pic.parentNode.addEventListener('click', () => { if (D.now.classList.contains('pickable')) turnTo('maps'); });
// Escape goes back a page before it closes the lobby, and the arrow keys go to the nearest thing that way
door.addEventListener('keydown', e => {
  const on = D.lobby.hidden ? D.hall : D.lobby; if (on.hidden) return; if (e.key === 'Escape' && !D.lobby.hidden && lobbyPage !== 'room') { e.preventDefault(); turnTo('room'); return; }
  const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!way || e.target.matches('select, input:not([type=checkbox])')) return;
  e.preventDefault(); const mid = q => { const r = q.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, [x, y] = mid(e.target); let best = null, least = Infinity;
  for (const q of on.querySelectorAll('button, input, select')) { if (q === e.target || q.disabled || !q.getClientRects().length) continue; const [X, Y] = mid(q), along = (X - x) * way[0] + (Y - y) * way[1], off = Math.abs((X - x) * way[1]) + Math.abs((Y - y) * way[0]), far = along + off * 3; if (along > 4 && far < least) { least = far; best = q; } }
  best?.focus();
});
D.hide.addEventListener('click', () => door.close()); D.leave.addEventListener('click', () => ask({ t: 'leave' })); D.side.addEventListener('click', swapSide);
D.start.addEventListener('click', () => { const L = net?.lobby; if (!L) return; if (L.size === 'coop' && !D.seedbox.hidden) ask({ t: 'set', seed: D.seed.value.trim() }); setText(D.wait, ''); ask({ t: L.playing ? 'enter' : 'start' }); });
D.end.addEventListener('click', () => ask({ t: 'end' }));
D.size.addEventListener('click', e => { const size = e.target.closest('button')?.dataset.size; if (size && size !== net?.lobby?.size) ask({ t: 'set', size }); });
D.difficulty.append(...Object.keys(DIFFICULTY).map(id => new Option(DIFFICULTY[id].name, id))); D.difficulty.addEventListener('change', () => ask({ t: 'set', difficulty: D.difficulty.value }));
D.seed.addEventListener('change', () => ask({ t: 'set', seed: D.seed.value.trim() }));
for (const k of ['bots', 'streaks', 'friendly']) D[k].addEventListener('change', () => ask({ t: 'set', [k]: D[k].checked }));
for (const k of ['most', 'limit']) D[k].addEventListener('change', () => { const n = Math.round(+D[k].value); if (n) ask({ t: 'set', [k]: n }); D[k].blur(); });
