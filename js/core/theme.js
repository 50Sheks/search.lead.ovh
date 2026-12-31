/* The light, dark and darkest switch on the search page. It also sets how hard it is on your own: see DIFFICULTY in settings.js.
   Loaded before the page is drawn, so a dark page never flashes white first */
'use strict';

const THEMES = { light: 'easy', dark: 'normal', darkest: 'hard' };
const themeNow = () => document.documentElement.dataset.theme, themeDial = () => THEMES[themeNow()];
function setTheme(id) {
  document.documentElement.dataset.theme = id; for (const r of document.querySelectorAll('#lights input')) r.checked = r.value === id;
  try { localStorage.setItem('grimsby-theme', id); } catch { /* lasts until the page is closed */ }
}
{ let was = null; try { was = localStorage.getItem('grimsby-theme'); } catch { /* no storage here */ } document.documentElement.dataset.theme = Object.hasOwn(THEMES, String(was)) ? was : 'light'; }

// The new colours spread out over the page from the switch, where the browser can do that. Elsewhere they fade
function changeTheme(id, from) {
  if (id === themeNow()) return; if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) { setTheme(id); return; }
  const b = from.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2, far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  document.startViewTransition(() => setTheme(id)).ready.then(() => {
    document.documentElement.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] }, { duration: 650, easing: 'cubic-bezier(.4, 0, .2, 1)', pseudoElement: '::view-transition-new(root)' });
  }).catch(() => { /* changed again before it began */ });
}
document.addEventListener('DOMContentLoaded', () => { setTheme(themeNow()); document.getElementById('lights').addEventListener('change', e => changeTheme(e.target.value, e.target)); });
