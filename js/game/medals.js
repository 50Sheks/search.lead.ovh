/* Medals and points */
'use strict';

/* ---------- Medals ---------- */
// [name, what it's for, bonus, metal, picture]
const MEDALS = {
  first: ['First Blood', 'first kill of the game', 100, 'gold', 'drop'],
  m2: ['Double Kill', '2 kills in quick succession', 50, 'bronze', 2], m3: ['Triple Kill', '3 kills in quick succession', 100, 'bronze', 3], m4: ['Quad Feed', '4 kills in quick succession', 200, 'silver', 4], m5: ['Frenzy Kill', '5 kills in quick succession', 300, 'silver', 5], m6: ['Super Kill', '6 kills in quick succession', 400, 'gold', 6], m7: ['Mega Kill', '7 kills in quick succession', 500, 'gold', 7], m8: ['Ultra Kill', '8 kills in quick succession', 650, 'red', 8], m9: ['Kill Chain', '9 or more kills in quick succession', 800, 'red', 'chain'],
  s10: ['Bloodthirsty', '10 kills without being hit', 200, 'bronze', 'skull'], s20: ['Merciless', '20 kills without being hit', 400, 'silver', 'skull'], s30: ['Ruthless', '30 kills without being hit', 600, 'gold', 'skull'], s50: ['Relentless', '50 kills without being hit', 1000, 'red', 'skull'], s75: ['Brutal', '75 kills without being hit', 1500, 'red', 'flame'], s100: ['Nuclear', '100 kills without being hit', 3000, 'green', 'nuke'],
  quick: ['Quickscope', 'a quickscope kill', 50, 'silver', 'scope'], noscope: ['No-Scope', 'a sniper kill from the hip', 75, 'gold', 'noscope'], long: ['Longshot', 'a kill from a long way off', 75, 'silver', 'arrow'], blank: ['Point Blank', 'a shotgun kill at arm\'s length', 50, 'bronze', 'burst'], heads: ['Headhunter', '3 headshot kills in a row', 150, 'gold', 'target'], collateral: ['Collateral', '2 or more kills with one bullet', 150, 'gold', 'through'], last: ['Last Round', 'a kill with the last round in the magazine', 50, 'bronze', 1],
  air: ['Airborne', 'a kill in mid-air', 50, 'silver', 'wings'], slide: ['Slide Kill', 'a kill while sliding', 50, 'bronze', 'slide'], hook: ['Hooked', 'a kill on the grappling hook', 100, 'gold', 'hook'], back: ['Boomerang', 'a kill on the return of a throw', 75, 'green', 'return'],
  buzz: ['Buzzkill', 'killed one in the middle of its attack', 50, 'silver', 'bolt'], caught: ['Caught Reloading', 'killed one while it reloaded', 50, 'bronze', 'reload'], sniper: ['Counter-Sniper', 'killed a sniper as it aimed at you', 150, 'gold', 'scope'], sender: ['Return to Sender', 'set off a bomber\'s own dynamite', 100, 'red', 'burst'], comeback: ['Comeback', 'a kill with under 20 health', 100, 'green', 'heart'],
  chainre: ['Blast Radius', '3 or more kills with one explosion', 150, 'red', 'burst'], road: ['Road Rage', '5 kills with a car in one run', 200, 'gold', 'car'], flip: ['Kickflip Kill', 'landed a car on one mid-trick', 200, 'red', 'car'], king: ['Kingslayer', 'took down a boss', 300, 'gold', 'crown'], giant: ['Giant Slayer', 'took down a giant', 1000, 'red', 'crown'], flawless: ['Flawless', 'a whole page without being hit', 500, 'green', 'star']
};
const METALS = { bronze: ['#f0b98a', '#8a4f26', '#3b1f10'], silver: ['#f5f8fc', '#7d8a9c', '#232b38'], gold: ['#ffeaa3', '#c98a1c', '#4a2c06'], red: ['#ff9d85', '#b3202a', '#3d060c'], green: ['#d2ffb0', '#3f9a3c', '#0c3213'] };
// Pictures are drawn in a box from -20 to 20, in one dark colour
const PICTURES = {
  drop: '<path d="M0-13C5-5 9 0 9 5A9 9 0 0 1-9 5C-9 0-5-5 0-13Z"/>', skull: '<path fill-rule="evenodd" d="M0-12C-8-12-12-7-12-1C-12 3-10 5-7 7V12H7V7C10 5 12 3 12-1C12-7 8-12 0-12ZM-5-3A3 3.4 0 1 1-5 3.8A3 3.4 0 1 1-5-3ZM5-3A3 3.4 0 1 1 5 3.8A3 3.4 0 1 1 5-3ZM0 4L2 8H-2Z"/>',
  chain: '<g fill="none" stroke="currentColor" stroke-width="3.4"><rect x="-14" y="-5" width="13" height="10" rx="5"/><rect x="1" y="-5" width="13" height="10" rx="5"/><path d="M-5 0H5"/></g>', flame: '<path d="M1-14C3-7 10-4 9 4C8 10 4 13 0 13C-5 13-9 10-9 4C-9 0-6-2-5-6C-3-4-3-2-2-1C1-4 2-8 1-14Z"/>',
  nuke: '<circle r="3"/>' + [0, 120, 240].map(a => `<path transform="rotate(${a})" d="M-3-5.2L-7-12.1A14 14 0 0 1 7-12.1L3-5.2A6 6 0 0 0-3-5.2Z"/>`).join(''), scope: '<g fill="none" stroke="currentColor" stroke-width="2.6"><circle r="9"/><path d="M0-14V-4M0 4V14M-14 0H-4M4 0H14"/></g>', noscope: '<g fill="none" stroke="currentColor" stroke-width="2.6"><circle r="9"/><path stroke-width="4" d="M-11 11L11-11"/></g>',
  arrow: '<path d="M-14 9L5-3L2-7L14-11L12 1L8-1L-11 13Z"/>', burst: '<path d="M0-14L3-6L10-10L7-3L14 0L7 3L10 10L3 6L0 14L-3 6L-10 10L-7 3L-14 0L-7-3L-10-10L-3-6Z"/>', target: '<path fill-rule="evenodd" d="M0-13A13 13 0 1 1 0 13A13 13 0 1 1 0-13ZM0-9A9 9 0 1 0 0 9A9 9 0 1 0 0-9ZM0-5A5 5 0 1 1 0 5A5 5 0 1 1 0-5Z"/>', through: '<circle cx="-5" r="6"/><circle cx="7" r="6"/><path d="M-15-1.4H15V1.4H-15Z" fill="#fff"/>',
  wings: '<path d="M0-2C-4-10-10-11-15-10C-14-3-9 3-3 4L0 11L3 4C9 3 14-3 15-10C10-11 4-10 0-2Z"/>', slide: '<path d="M-13 9H13V12H-13ZM-11 5L2-1L-1-7L3-11L8-2L13 5Z"/>', hook: '<path fill="none" stroke="currentColor" stroke-width="3.4" d="M0-13V8M0 8C-8 8-10 2-10-2M0 8C8 8 10 2 10-2M-13 1L-10-3L-6 0M13 1L10-3L6 0"/>', return: '<path fill="none" stroke="currentColor" stroke-width="3.6" d="M-10 6A10 10 0 1 1 6 9M-14 0L-10 7L-4 2"/>',
  bolt: '<path d="M3-14L-9 2H-1L-4 14L9-3H1Z"/>', reload: '<path d="M-6-12H5L9 12H-3Z"/><path d="M-4-8H2M-3-4H3" stroke="#fff" stroke-width="1.6"/>', heart: '<path d="M0 12C-14 2-13-10-6-10C-3-10-1-8 0-6C1-8 3-10 6-10C13-10 14 2 0 12Z"/>', car: '<path d="M-14 5V0L-8-2L-4-7H5L9-2L14 0V5Z"/><circle cx="-7" cy="6" r="3.6"/><circle cx="8" cy="6" r="3.6"/>', crown: '<path d="M-13-7L-6 0L0-11L6 0L13-7L10 9H-10Z"/>', star: '<path d="M0-14L4-4L14-4L6 3L9 13L0 7L-9 13L-6 3L-14-4L-4-4Z"/>'
};
const bullets = n => { const row = n > 4 ? Math.ceil(n / 2) : n, k = n > 4 ? 0.72 : 1; return Array.from({ length: n }, (_, i) => { const low = i >= row, m = low ? n - row : row, x = ((low ? i - row : i) - (m - 1) / 2) * 7, y = n > 4 ? (low ? 11 : -11) : 0; return `<path transform="scale(${k}) translate(${x} ${y})" d="M-2.6 9V-3C-2.6-6-1-8.5 0-10C1-8.5 2.6-6 2.6-3V9Z"/>`; }).join(''); };
function badge(id) {
  const [, , , metal, art] = MEDALS[id], [hi, mid, low] = METALS[metal], shape = typeof art === 'number' ? 'M0-29L25-15V14L0 29L-25 14V-15Z' : metal === 'red' || metal === 'green' ? 'M0-30L8-21L20-23L20-11L30-1L21 8L21 20L9 21L0 30L-9 21L-21 20L-21 8L-30-1L-20-11L-20-23L-8-21Z' : 'M0-29C9-24 17-22 25-22C26-2 19 19 0 29C-19 19-26-2-25-22C-17-22-9-24 0-29Z';
  return `<svg viewBox="-32 -32 64 64" aria-hidden="true"><defs><linearGradient id="g-${metal}" x2="0" y2="1"><stop stop-color="${hi}"/><stop offset="1" stop-color="${mid}"/></linearGradient></defs><path d="${shape}" fill="${low}"/><path d="${shape}" transform="scale(.93)" fill="url(#g-${metal})"/><path d="${shape}" transform="scale(.78)" fill="none" stroke="${low}" stroke-opacity=".45" stroke-width="1.4"/><g fill="${low}" color="${low}">${typeof art === 'number' ? bullets(art) : PICTURES[art]}</g></svg>`;
}
function medal(id, instead) {
  if (mode !== 'playing') return;
  const [name, , points, metal] = MEDALS[id], bonus = W.mp ? 0 : earn(points), row = $.medals; stats.medals[id] = (stats.medals[id] || 0) + 1;
  const old = [...row.children].find(e => e.dataset.id === id || (instead && e.dataset.set === instead)); if (old) old.remove();       // a bigger multikill takes the smaller one's place
  const d = document.createElement('div'), small = document.createElement('small'); d.dataset.id = id; d.dataset.set = instead || ''; d.innerHTML = badge(id); d.append(name); if (bonus) { small.textContent = `+${bonus}`; d.append(small); } row.append(d);
  while (row.children.length > 5) row.firstChild.remove();
  d.addEventListener('animationend', () => d.remove()); sound.medal({ bronze: 0, silver: 1, gold: 2, green: 3, red: 3 }[metal]);
}
// What a kill has earned. blow says more about the shot, when it was one
let blow = null;
function decorate(f, how) {
  const T = TYPES[f.type], b = how === 'shot' && blow || {}, d = hypot(f.x - me.x, f.z - me.z), foot = !me.driving && how !== 'car';
  if (stats.kills === 1) medal('first');
  stats.multi = clock - stats.multiAt < 1.8 ? stats.multi + 1 : 1; stats.multiAt = clock;
  const clean = ++stats.clean; if (MEDALS['s' + clean]) medal('s' + clean, 'streak'); else if (clean > 100 && clean % 50 === 0) medal('s100', 'streak');
  if (T.boss) medal(T.roam ? 'giant' : 'king');
  if (b.vest) medal('sender'); if (b.quick) medal('quick'); else if (b.hip) medal('noscope'); if (b.last) medal('last');
  if (how === 'shot') { if (d > (b.cls === 'Sniper' ? 70 : 45)) medal('long'); else if (d < 4 && b.cls === 'Shotgun') medal('blank'); stats.heads = b.head ? stats.heads + 1 : 0; if (stats.heads === 3) { stats.heads = 0; medal('heads'); } }
  if (foot && f.aim > 0 && isSniper(f.type)) medal('sniper'); else if (foot && !T.roam && (f.wind > 0 || f.slide > 0 || f.dive > 0 || f.fuse > 0 || (f.atk > 0 && f.atk < BLOW) || (!T.flies && f.air > 0))) medal('buzz'); else if (foot && f.load > 0) medal('caught');
  if (foot) { if (hook && hook.on) medal('hook'); else if (me.slide > 0) medal('slide'); else if (!me.ground && me.y - terrain(me.x, me.z) > 0.7) medal('air'); if (me.hp < 20) medal('comeback'); }
  if (how === 'car' && me.driving) { stats.road = clock - stats.roadAt < 7 ? stats.road + 1 : 1; stats.roadAt = clock; if (stats.road % 5 === 0) medal('road'); }
}
// Multikills wait a moment, so a grenade gives you the big one and not every one on the way up to it
function stepMedals() {
  const n = stats.multi, was = stats.multiDone || 0; if (n < 2) { stats.multiDone = 0; return; }
  if (n <= was && clock - stats.multiAt < 1.8) return;
  if (clock - stats.multiAt >= 1.8) { stats.multi = stats.multiDone = 0; return; }
  if (clock - stats.multiAt > 0.14 || n >= was + 4) { stats.multiDone = n; if (n < 9) medal('m' + n, 'multi'); else if (was < 9 || Math.floor((n - 9) / 5) > Math.floor((was - 9) / 5)) medal('m9', 'multi'); }
}
function showMedals() {
  const won = Object.keys(MEDALS).filter(id => stats.medals[id]).sort((a, b) => MEDALS[b][2] - MEDALS[a][2]); $.cabinet.textContent = won.length ? '' : 'No medals this time'; $.cabinet.hidden = false;
  for (const id of won) { const d = document.createElement('div'), b = document.createElement('b'); d.title = MEDALS[id][1]; d.innerHTML = badge(id); b.textContent = ` ×${stats.medals[id]}`; d.append(MEDALS[id][0], b); $.cabinet.append(d); }
}

// Your score is what's in your pocket, so anything you spend comes off it. The best is the most you've ever finished with
function earn(n) { n = n > 0 ? Math.max(5, Math.round(n * config.points * (me.on.points > 0 ? 2 : 1) / 5) * 5) : 0; me.cash += n; return n; }
function pay(n) {
  if (W.lab) { sound.till(); return true; }
  if (me.cash < n) { pop(`You need ${(n - me.cash).toLocaleString()} more points`); sound.empty(); return false; }
  me.cash -= n; sound.till(); return true;
}
let best = 0; try { best = +localStorage.getItem('grimsby-best-points') || 0; } catch { /* no storage here: it lasts until you close the page */ }
function award(points, label, style) {
  const total = earn(points * Math.max(1, stats.combo));
  pop(`${label} +${total}${stats.combo > 1 ? ` (x${stats.combo})` : ''}`, style);
}
