/* What is going on right now, starting afresh, and messages on screen */
'use strict';

/* ================= Game state ================= */
const ENDINGS = ['how to apologise to a {one}', 'can a {one} hold a grudge', 'nearest exit from a {den}'];
let mode = 'menu';           // menu, loading, playing, paused, dead
let chests = [], nearChest = null, loot = [], shells = [], rings = [], fields = [], nearLoot = null, me, car, cars = [], tracks, gun, saber, foes, balls, bits, corpses, trails, wave, stats, clock = 0, flash = 0, shake = 0;
const keys = new Set();

function reset() {
  if (props.some(p => p.hit)) { build(); packScenery(); stock(W.start.x, W.start.z); }        // stand everything back up
  me = { x: W.start.x, y: W.mp && W.start.y || terrain(W.start.x, W.start.z), z: W.start.z, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, hp: 100, hurtAt: -9, ground: true, step: 0, kick: 0, push: 0, kickX: 0, pushX: 0, jolt: 0, twist: 0, shotAt: -9, swayX: 0, swayY: 0, driving: false, duck: false, lookAt: -9, turnX: 0, turnY: 0, spin: 0, run: 0, tote: 0, bank: 0, wide: 0, eyeY: terrain(W.start.x, W.start.z), dip: 0, dipV: 0, slide: 0, slideAt: -9, slideWant: -9, jumpWant: -9, hops: 1, wall: null, wallAt: -9, wallOff: null, climb: null, wings: false, spread: 0, lean: 0, sdx: 0, sdz: 0, low: 0, lagX: 0, lagY: 0,
    hooks: HOOK.charges, on: {}, cash: 0, safe: -9, fxAt: -9, cigs: 5, drinks: 2, cig: 0, cough: 0, drunk: 0, sip: 0 };
  wrecks = []; flares = []; hook = null;
  loot = []; nearChest = null;
  cars = W.cars.map(o => makeCar(o)); car = cars[0]; tracks = [];
  gun = { heat: {}, cls: ARMS[first].cls, bolt: 0, reload: 0, todo: [], scope: 0, want: false, mustRelease: false, upAt: -9, trigger: false, draw: 0, spin: 0, wheel: false, wx: 0, wy: 0, hiss: 0 };
  me.arms = { [gun.cls]: firstArm(), Thrown: { id: 'saber' } };
  chests = placeChests(); openShops(); spells = []; via = null; shells = []; rings = []; fields = []; nearLoot = null;
  saber = { state: 'held', readyAt: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, spin: 0, cut: new Set() };
  foes = []; faraway = []; grave = []; balls = []; bits = []; corpses = []; trails = []; bursts = []; $.aura.style.opacity = 0; aura = 0;
  wave = { n: 0, queue: [], left: 0, spare: 0, rest: 2.2 }; Object.assign(hunt, { wait: 0, calm: 0, peace: -9 });
  stats = { score: 0, kills: 0, quick: 0, combo: 0, comboAt: -9, start: clock, shots: 0, medals: {}, multi: 0, multiAt: -9, multiDone: 0, clean: 0, heads: 0, road: 0, roadAt: -9, hit: false, pageKills: 0 }; blow = null;
  keys.clear(); flash = shake = 0;
  $.pops.textContent = $.splats.textContent = $.medals.textContent = '';
  if (W.lab) { me.cash = Infinity; me.cigs = me.drinks = 99; for (const o of [...W.lab.posts, ...W.lab.powers]) { o.is = null; o.wait = 0; } }
  if (W.mp) banner(W.mp.name); else banner(`Searching for "${W.query}"`, W.lab ? 'Test map' : W.B.title);
}

/* ---------- Messages ---------- */
let bannerUntil = 0;
function banner(text, sub) {
  $.banner.textContent = text;
  if (sub) { const s = document.createElement('small'); s.textContent = sub; $.banner.append(s); }
  bannerUntil = clock + 2.6;
}
function pop(text, style = '', color = '') {
  const b = document.createElement('b'); b.textContent = text; b.className = style; b.style.color = color;
  $.pops.prepend(b);
  while ($.pops.children.length > 5) $.pops.lastChild.remove();
  b.addEventListener('animationend', () => b.remove());
}
