/* Choosing a lobby from the ones that are open, or making one. The server sends the list, and sends it again when it changes */
'use strict';

const rows = new Map(), unlock = document.createElement('form');        // each lobby's row, and the box for a password, which goes under whichever needs it
let knocking = '';                                       // the lobby whose password is being asked for
unlock.className = 'unlock'; unlock.autocomplete = 'off';
{ const box = D.code.cloneNode(); box.removeAttribute('id'); box.hidden = false; box.required = true; box.placeholder = 'Password'; unlock.append(box, elt('button', 'Join')); }

function rowFor(l) {
  const li = document.createElement('li'), b = document.createElement('button'), img = new Image(), text = elt('span', ''), side = elt('span', ''); b.type = 'button'; img.alt = ''; text.className = 'text'; side.className = 'side';
  const lock = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), path = document.createElementNS(lock.namespaceURI, 'path'); lock.setAttribute('viewBox', '0 0 24 24'); lock.setAttribute('role', 'img'); lock.setAttribute('aria-label', 'Needs a password'); path.setAttribute('d', 'M6 10V8a6 6 0 0 1 12 0v2h1v11H5V10zm2.5 0h7V8a3.5 3.5 0 0 0-7 0z'); lock.append(path);
  const name = elt('b', l.name), what = elt('small', ''), n = elt('b', ''), state = elt('small', ''); text.append(name, what); side.append(n, state); b.append(img, text, ...l.lock ? [lock] : [], side); li.append(b);
  b.addEventListener('click', () => { if (!l.lock) { enterLobby(l.id); return; } const shut = knocking === l.id; shutHall(); if (!shut) { knocking = l.id; li.append(unlock); unlock.firstChild.focus(); } });
  return { li, b, img, what, n, state };
}
// Rows stay where they are as the list changes, so that nothing moves from under the pointer and a half-typed password isn't lost
function showHall() {
  const L = net.list, here = new Set(L.map(l => l.id)); for (const [id, r] of rows) if (!here.has(id)) { if (knocking === id) shutHall(); r.li.remove(); rows.delete(id); }
  for (const l of L) {
    let r = rows.get(l.id); if (!r) { rows.set(l.id, r = rowFor(l)); D.rows.append(r.li); } const coop = l.size === 'coop'; picture(r.img, coop ? 'coop' : l.map);
    setText(r.what, coop ? `Co-op${l.seed ? ': ' + l.seed : ''}` : `${MODES[l.mode].name}, ${ARENAS[l.map].name}`); setText(r.n, `${l.n} of ${l.most}`); r.b.disabled = l.n >= l.most; setText(r.state, r.b.disabled ? 'Full' : l.playing ? 'Playing' : 'Waiting');
  }
  D.none.hidden = !!L.length; setText(D.open, `Signed in as ${net.name}`); if (!D.lobbyname.value) D.lobbyname.value = `${[...net.name].slice(0, 16).join('')}\u2019s lobby`;
}
function focusHall() { (D.rows.querySelector('button:not(:disabled)') || D.create).focus(); }
function shutHall() { knocking = ''; unlock.firstChild.value = ''; unlock.remove(); }
function enterLobby(id, pass) { if (!net || net.trying) return; net.trying = true; say(''); ask({ t: 'join', id, pass }); }

unlock.addEventListener('submit', e => { e.preventDefault(); enterLobby(knocking, unlock.firstChild.value); });
function showLock() { D.code.hidden = !D.locked.checked; D.code.required = D.locked.checked; if (!D.locked.checked) D.code.value = ''; }
D.locked.addEventListener('change', () => { showLock(); if (D.locked.checked) D.code.focus(); });
D.make.addEventListener('submit', e => { e.preventDefault(); if (!net || net.trying) return; net.trying = true; say(''); ask({ t: 'make', lobby: D.lobbyname.value, pass: D.locked.checked ? D.code.value : '' }); });
D.away.addEventListener('click', () => door.close());
D.signout.addEventListener('click', () => { D.lobbyname.value = ''; D.locked.checked = false; showLock(); shutHall(); signedOut(''); });
