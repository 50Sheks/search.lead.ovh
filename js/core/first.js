/* The gun you start with, on your own and in co-op. It's picked under the search box, or in a co-op lobby, where everyone has their own */
'use strict';

const FIRSTS = ['bolt', 'pump', 'sidearm']; let first = FIRSTS[0];
try { const was = localStorage.getItem('grimsby-first'); if (FIRSTS.includes(was)) first = was; } catch { /* no storage here */ }
const showFirst = () => { for (const b of document.querySelectorAll('.firsts button')) b.setAttribute('aria-pressed', b.dataset.id === first); };
for (const box of document.querySelectorAll('.firsts')) {
  box.append(...FIRSTS.map(id => { const b = document.createElement('button'); b.type = 'button'; b.dataset.id = id; b.textContent = ARMS[id].name; return b; }));
  box.addEventListener('click', e => { if (!e.target.dataset.id) return; first = e.target.dataset.id; try { localStorage.setItem('grimsby-first', first); } catch { /* lasts until the page is closed */ } showFirst(); });
}
showFirst();
// It never runs out, whichever it is, so there's always something to fall back on
const firstArm = () => ({ id: first, ammo: ARMS[first].mag, spare: Infinity });
