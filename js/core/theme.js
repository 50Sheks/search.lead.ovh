/* The light, dark and darkest switch on the search page. It also sets how hard it is on your own: see DIFFICULTY in settings.js.
   Loaded before the page is drawn, so a dark page never flashes white first */
'use strict';

const THEMES = { light: 'easy', dark: 'normal', darkest: 'hard' };
const themeNow = () => document.documentElement.dataset.theme, themeDial = () => THEMES[themeNow()];
function setTheme(id) {
  document.documentElement.dataset.theme = id; for (const r of document.querySelectorAll('#lights input')) r.checked = r.value === id;
  }
function keepTheme(id) { setTheme(id); try { localStorage.setItem('grimsby-mode', id); } catch { /* lasts until the page is closed */ } }
// Dark unless you've picked another. The old name for this was also written when nobody had picked, so a light one there means nothing
{ let was = null; try { was = localStorage.getItem('grimsby-mode'); if (!was && localStorage.getItem('grimsby-theme') === 'darkest') was = 'darkest'; } catch { /* no storage here */ } document.documentElement.dataset.theme = Object.hasOwn(THEMES, String(was)) ? was : 'dark'; }

// The new colours spread out over the page from the switch, where the browser can do that. Elsewhere they fade
function changeTheme(id, from) {
  if (id === themeNow()) return; if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) { keepTheme(id); return; }
  const b = from.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2, far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  document.startViewTransition(() => keepTheme(id)).ready.then(() => {
    document.documentElement.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] }, { duration: 650, easing: 'cubic-bezier(.4, 0, .2, 1)', pseudoElement: '::view-transition-new(root)' });
  }).catch(() => { /* changed again before it began */ });
}
document.addEventListener('DOMContentLoaded', () => { setTheme(themeNow()); document.getElementById('lights').addEventListener('change', e => changeTheme(e.target.value, e.target)); });
