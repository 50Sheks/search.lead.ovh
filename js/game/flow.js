/* Runs the game: each step, menus, settings, start, pause, death and controls */
'use strict';

function stepThings(dt) {
  for (const b of balls) {
    b.t += dt; b.vy -= 9 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    if (mode === 'playing' && hypot(b.x - me.x, b.z - me.z) < (me.driving ? 1.3 : 0.45) + b.r && b.y > me.y - 0.1 && b.y < me.y + 1.9 - me.low) {
      b.gone = true; splatScreen(); sound.flump(1); hurtMe(b.dmg, b.x - b.vx, b.z - b.vz);
    } else if (blocked(b.x, b.y, b.z) || b.t > 6) { b.gone = true;
      if (b.bomb?.gas) { clouds.push({ x: b.x, y: terrain(b.x, b.z), z: b.z, t: 0, dmg: b.dmg }); hiss(2400, 1800, 1.2, 0.3, 'bandpass'); }
      else if (b.bomb) { puff(b.x, b.y, b.z, 22, 7, [1, 0.55, 0.15], 1, 0.13); puff(b.x, b.y, b.z, 22, 7); sound.crash(0.6); const d = hypot(b.x - me.x, b.y - me.y - 0.6, b.z - me.z); if (d < 3.4 && mode === 'playing') hurtMe(Math.round(b.dmg * (1 - d / 5)), b.x, b.z); shake = Math.max(shake, clamp(0.7 - d / 30, 0, 0.7)); } puff(b.x, b.y + 0.1, b.z, 14, 2.5); sound.flump(0.3); }
  }
  balls = balls.filter(b => !b.gone);
  for (const p of bits) {
    p.t += dt; p.vy -= 9 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    const g = terrain(p.x, p.z);
    if (p.y < g) { p.y = g; p.vx *= 0.5; p.vz *= 0.5; if (p.case && p.vy < -1) { p.vy *= -0.35; p.spin *= 0.6; if (!p.hit) sound.part('tink'); p.hit = true; } else { p.vy = 0; if (p.case) p.spin = 0; } }
  }
  bits = bits.filter(p => p.t < p.life);
  for (const c of corpses) {
    if (c.wreck) {
      if (c.t < 1.5 && c.t + dt >= 1.5) { sound.stomp(); shake = Math.max(shake, 0.8); for (let i = 1; i < 5; i++) puff(c.x + Math.sin(c.yaw) * i * 2, terrain(c.x, c.z) + 0.3, c.z + Math.cos(c.yaw) * i * 2, 16, 6, W.dust, 0, 0.2); }
      const low = terrain(c.x, c.z); if (c.y > low) { c.vy -= 12 * dt; c.y = Math.max(low, c.y + c.vy * dt); c.yaw += dt * 2; if (Math.random() < 0.5) puff(c.x, c.y + 1, c.z, 2, 3, [0.15, 0.15, 0.15], 0, 0.3); if (c.y === low) { sound.farBoom(hypot(c.x - me.x, c.z - me.z)); puff(c.x, low + 1, c.z, 40, 12, [1, 0.55, 0.15], 1, 0.2); } }
      c.t += dt; continue;
    }
    c.t += dt; c.vy -= 14 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.pitch += c.spin * dt;
    const g = floorAt(c.x, c.z, c.y + 0.6);
    if (c.y < g && c.t < 2.5) {
      if (c.vy < -4) puff(c.x, g, c.z, 10, 2.5);
      c.y = g; c.vy = 0; c.vx *= 0.5; c.vz *= 0.5; c.spin *= 0.2;
      const flat = Math.round(c.pitch / Math.PI - 0.5) * Math.PI + Math.PI / 2;      // settle lying down
      if (c.part !== 'low') c.pitch = lerp(c.pitch, flat, 0.3);
    }
  }
  corpses = corpses.filter(c => c.t < (c.wreck ? 9 : 3.6));
  for (const t of trails) t.t += dt;
  trails = trails.filter(t => t.t < (t.life || 0.35));
  for (const q of bursts) q.t += dt; bursts = bursts.filter(q => q.t < q.life); aura = Math.max(0, aura - dt * 1.7);
  flash = Math.max(0, flash - dt * 11); shake *= Math.exp(-6 * dt);
}

// Keeps the test map stocked: enemies, power-ups and cars all come back a few seconds after they go
function stepLab(dt) {
  if (clock - me.hurtAt > 2) me.hp = Math.min(100, me.hp + 40 * dt);
  for (const p of W.lab.posts) {
    if (p.is && foes.includes(p.is)) { p.wait = 3; continue; }
    if ((p.wait -= dt) > 0) continue;
    spawn(p.type, p, { ...herdAt(p), yaw: p.yaw }); const f = p.is = foes[foes.length - 1]; Object.assign(f, { x: p.x, z: p.z, yaw: p.yaw });
    if (TYPES[p.type].roam) Object.assign(f, { state: p.type === 'slop' ? 'truck' : 'walk', st: 0, morph: 0, awake: false, struck: false, air: 0, speed: 1 });
  }
  for (const p of W.lab.powers) { if (loot.includes(p.is)) p.wait = 4; else if ((p.wait -= dt) <= 0) loot.push(p.is = { id: p.id, x: p.x, y: terrain(p.x, p.z) + 0.3, z: p.z, wait: 0 }); }
  for (const o of W.cars) if (cars.some(c => c.slot === o.slot)) o.wait = 5; else if ((o.wait -= dt) <= 0 && !cars.some(c => hypot(c.x - o.x, c.z - o.z) < 4.5) && hypot(me.x - o.x, me.z - o.z) > 3) cars.push(makeCar(o));
}
// Whatever you're pointing at on the test map, and how it's doing
let spied = '', spiedAt = -9;
function spy() {
  if (me.driving) return '';
  if (clock - spiedAt > 0.1 || clock < spiedAt) { spiedAt = clock; const h = lineUp(eyePos(), facing(aimYaw(), aimPitch())).hits[0], T = h && TYPES[h.f.type]; spied = T ? `${T.name}: ${T.does || 'boss'}. ${Math.ceil(h.f.hp).toLocaleString()} / ${Math.ceil(h.f.max).toLocaleString()} health` : ''; }
  return spied;
}

/* ================= Flow ================= */
let foeTime = 0;                                         // how long enemies have waited for their turn
function step(dt, lastOne = true) {
  clock += dt;
  if (W.mp) { if (fighting() && net.fallen && (mode === 'playing' || mode === 'paused')) { stepFight(dt); if (W.mp.big) { stepNetCars(dt); stepGoods(dt); } if (!net.alive) stepDead(dt); else if (net.ship) stepShip(dt); else stepMe(dt); if (mode === 'paused') stepShells(dt); } }        // a menu doesn't stop a match
  else if (guest) { if (mode === 'playing' || mode === 'paused') stepCoop(dt); }
  else if (mode === 'playing') { stepCars(dt); stepMe(dt); stepWave(dt); }
  // You and the cars move in two half steps a frame. Enemies only need one whole one, unless frames are taking long
  const on = mode === 'playing' || guest && mode === 'paused';
  if (on && !W.mp && !guest) { foeTime += dt; if (lastOne || foeTime > 0.012) { const t = foeTime; foeTime = 0; stepFoes(t); } }
  if (on) { stepSaber(dt); stepShells(dt); stepRings(dt); stepFields(dt); stepSpells(dt); stepClouds(dt); if (guest) claim(); }
  stepThings(dt); fury = Math.max(0, fury - dt / 7);
}
// Waits for the graphics card to finish what it's been given
async function cardIdle() { const done = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), since = performance.now(); gl.flush(); do await breathe(1); while (gl.getSyncParameter(done, gl.SYNC_STATUS) !== gl.SIGNALED && performance.now() - since < 1500); gl.deleteSync(done); }
let last = 0, busyAt = 0, drawnAt = 0;                   // when it was last being played, or its settings changed, and last drawn
function frame(now) {
  if (mode === 'menu' || mode === 'loading') return;
  requestAnimationFrame(frame);
  const dt = clamp((now - last) / 1000, 0, 0.05); last = now;
  if (mode !== 'paused' || W.mp || guest) { const slow = gun.wheel && !guest ? 0.2 : 1; step(dt / 2 * slow, false); step(dt / 2 * slow); }
  if (hum) hum.gain.setTargetAtTime(mode === 'playing' && me.arms.Thrown.id === 'saber' ? (saber.state === 'held' ? 0 : 0.035 + 0.3 / (1 + hypot(saber.x - me.x, saber.z - me.z) * 0.25)) : 0, ac.currentTime, 0.05);
  if (fighting() || guest) { sendMe(); if (guest) sendCoop(); placeOthers(dt); }
  carSound(); sound.rockets(shells); if (mode === 'playing') busyAt = now;
  // Left on a menu, there's no need to redraw it all sixty times a second and keep the graphics card busy
  if (now - busyAt < 8000 || now - drawnAt > (W.mp || guest ? 95 : 240)) { drawnAt = now; render(); drawHud(); }
}

function panel(title, text, go, showKeys) {
  setText($.ptitle, title); setText($.quit, net?.play ? 'Back to lobby' : 'Back to search'); setText($.ptext, text); setText($.go, go);
  $.keys.hidden = !showKeys; $.keys.classList.toggle('versus', !!W?.mp); $.set.hidden = title !== 'Paused'; if (!$.set.hidden) showSettings(); $.panel.scrollTop = 0; $.quit.hidden = false; $.brief.hidden = title === 'Paused' || mode === 'dead'; $.ptext.hidden = !text; $.final.hidden = $.cabinet.hidden = true; $.first.hidden = true; $.panel.hidden = false; $.scope.classList.remove('on'); $.banner.hidden = true;
}

/* Settings. cm/360 is how far the mouse travels on the desk for one full turn (from the hip: aiming slows it down). A mouse sends
   DPI counts for every 2.54 cm, so cm = a full turn / radians per count / DPI x 2.54. Browsers can't see the DPI, so that's asked for */
const set = { dpi: 800, exact: 0, volume: config.volume, sensitivity: config.sensitivity, aim: config.aimSpeed };            // exact: the cm/360 that was typed in, if that's how it was set
let raw = null;                                           // whether the mouse comes straight from the hardware. null: haven't tried yet
const SLOW = 0.00004, FAST = 0.012;                       // the ends of the slider. It goes up by the same proportion all the way along
const cmOf = k => TAU / k / set.dpi * 2.54, louder = () => { if (out) out.gain.value = muted ? 0 : config.volume; };
try {
  const old = JSON.parse(localStorage.getItem('grimsby-settings')) || {}, ok = (v, a, b) => typeof v === 'number' && v >= a && v <= b;
  if (ok(old.dpi, 50, 50000)) set.dpi = old.dpi; if (ok(old.exact, 1, 1000)) set.exact = old.exact;
  if (ok(old.volume, 0, 1)) config.volume = set.volume = old.volume; if (ok(old.sensitivity, 1e-6, 1)) config.sensitivity = set.sensitivity = old.sensitivity;
  if (ok(old.aim, 0.2, 1.5)) config.aimSpeed = set.aim = old.aim;
  if (ok(old.fov, 40, 95)) config.fov = set.fov = old.fov;
} catch { /* nothing saved, or no storage here */ }
const across = f => Math.atan(Math.tan(f * Math.PI / 360) * 16 / 9) * 360 / Math.PI, upright = f => Math.atan(Math.tan(f * Math.PI / 360) * 9 / 16) * 360 / Math.PI;        // field of view: the slider is degrees across a 16:9 screen, as in most games
function showSettings(typing) {                          // typing: the box being typed in, which is left alone
  const { sensitivity: k, volume } = config, cm = set.exact || cmOf(k);
  if (typing !== $.sens) $.sens.value = Math.round(clamp(Math.log(k / SLOW) / Math.log(FAST / SLOW), 0, 1) * 1000);
  if (typing !== $.cm) $.cm.value = +cm.toFixed(set.exact ? 4 : 2); if (typing !== $.dpi) $.dpi.value = set.dpi;
  $.sens.setAttribute('aria-valuetext', `${cm.toFixed(2)} centimetres for a full turn`);
  if (typing !== $.vol) $.vol.value = Math.round(volume * 100); setText($.volnote, muted ? 'Muted (M)' : `${Math.round(volume * 100)}%`);
  if (typing !== $.aimspeed) $.aimspeed.value = Math.round(config.aimSpeed * 100); setText($.aimnote, `${Math.round(config.aimSpeed * 100)}%`);
  if (typing !== $.fov) $.fov.value = Math.round(across(config.fov)); setText($.fovnote, `${Math.round(across(config.fov))}°`);
  setText($.rawnote, raw === false ? 'Set this to match your mouse. This browser gives no raw input, so for exact cm/360 turn off "Enhance pointer precision" in Windows' : 'Set this to match your mouse, or cm/360 will be wrong');
}
function changed(from) {
  busyAt = performance.now();
  if (from === $.sens) { config.sensitivity = SLOW * (FAST / SLOW) ** ($.sens.value / 1000); set.exact = 0; }
  else if (from === $.aimspeed) config.aimSpeed = set.aim = $.aimspeed.value / 100;
  else if (from === $.fov) config.fov = set.fov = upright(+$.fov.value);
  else if (from === $.vol) { config.volume = $.vol.value / 100; muted = false; louder(); }
  else {
    if (!from.value || !from.validity.valid) return;     // half typed, or daft
    if (from === $.cm) set.exact = +from.value; else set.dpi = +from.value;          // a typed cm/360 is kept if the DPI is put right after. Otherwise it's the feel that's kept
    if (set.exact) config.sensitivity = TAU / (set.exact / 2.54 * set.dpi);
  }
  set.sensitivity = config.sensitivity; set.volume = config.volume; showSettings(from);
  try { localStorage.setItem('grimsby-settings', JSON.stringify(set)); } catch { /* lasts until the page is closed */ }
}
for (const el of [$.cm, $.dpi]) { el.addEventListener('focus', () => el.select()); el.addEventListener('keydown', e => { if (e.key === 'Enter') el.blur(); }); }
for (const el of [$.sens, $.aimspeed, $.cm, $.dpi, $.fov, $.vol]) { el.addEventListener('input', () => changed(el)); el.addEventListener('change', () => { showSettings(); if (el === $.vol) tone('sine', 660, 880, 0.12, 0.3); }); }

let everLocked = false, freeLook = false;      // freeLook: the browser won't capture the mouse, so do without
const FIREFOX = /firefox/i.test(navigator.userAgent);
function capture() {
  const failed = () => {
    if (everLocked) { if (mode === 'playing') pause(); } else freeLook = true;
  };
  // Ask for the mouse as it really moves, without Windows speeding it up. Reading the option is how a browser shows it knows about it
  let known = false; const plain = () => { raw = false; try { const p = view.requestPointerLock(); if (p && p.catch) p.catch(failed); } catch { failed(); } };
  try {
    const p = view.requestPointerLock({ get unadjustedMovement() { known = true; return true; } });
    if (p && p.then) p.then(() => { raw = known; }, e => { if (e && e.name === 'NotSupportedError') plain(); else failed(); }); else raw = false;
  } catch { plain(); }
}

// Tell the player what their search turned into
function describe() {
  const line = (label, text) => { const d = document.createElement('div'), b = document.createElement('b'); b.textContent = label + ' '; d.append(b, text); $.brief.append(d); };
  $.brief.textContent = '';
  if (W.mp) { const M = MODES[net?.play?.mode]; if (M) line(M.name + ':', M.does); if (M?.shop) line('Q:', freeGuns(net.play.mode) ? 'pick your guns. They\u2019re free, and you keep them' : 'buy guns with the points you earn. Live through the round to keep them'); line('Tab:', 'scores'); }
  else if (W.lab) line('Test map:', 'everything is free, and nothing attacks you');
  else {
    line('Map:', `${W.skyName} ${W.B.title.toLowerCase()}, ${W.arena * 2} m across`);
    line('Enemies:', `the army, its machines, and ${W.fauna.map(o => o.name.toLowerCase()).join(', ')}`);
    line('First boss:', `${W.bosses[0].name}, round ${W.bossEvery}`);
    line('Difficulty:', foeDial.name);
  }
  line('Esc:', 'controls and settings');
}

let search = 0;              // counts searches, so one that's been backed out of knows to stop
function start() {
  const box = document.querySelector('.search input'), query = box.value.trim();
  if (mode === 'menu') { if (query) return openMap(query); box.focus(); }
}
async function openMap(query, plan, hard = themeDial()) {        // plan: a multiplayer map, from data/arenas.js. hard: one of DIFFICULTY
  if (mode !== 'menu') return;
  const status = document.getElementById('status'), mine = ++search;
  mode = 'loading'; status.textContent = ''; document.activeElement?.blur(); initAudio();
  view.style.display = 'none';                             // showing it would make Firefox wait for whatever shader it's on
  ui.hidden = false; $.brief.textContent = ''; $.go.disabled = true;
  panel(plan ? query : `Searching for "${query}"`, 'Loading the map\u2026', 'Loading\u2026');
  const from = performance.now(), tell = () => { const t = (performance.now() - from) / 1000; if (t > 10) setText($.ptext, `Still loading after ${Math.round(t)} seconds. Step ${stages}: ${stage}${document.hidden ? ' (the browser thinks this tab is in the background)' : ''}`); };
  try {
    // The map is worked out while the graphics card gets on with whatever it still has to do
    await breathe(); if (mine !== search) return;
    W = makeWorld(plan ? plan.seed : query, null, plan); TYPES = W.types; setDial(TYPES, hard);
    ui.style.setProperty('--splat1', W.B.splat[0]); ui.style.setProperty('--splat2', W.B.splat[1]);
    ui.style.setProperty('--saber', `rgb(${W.saber.map(v => Math.round(150 + v * 105)).join(' ')})`);
    describe(); await breathe(); if (mine !== search) return;
    build(); if (broken) warmUp();
    // Plain versions of everything that lives here. What the last map had and this one doesn't goes. The test map has every kind there
    // is, all standing well back, so there it's the ones for far off that come first
    const first = W.lab ? 'tiny' : 'plain';
    const need = wanted(), moulds = {}; for (const k in models) if (!need.includes(k)) uncast(k); let since = performance.now();
    for (const k of need) if (!models[k]) { const work = sculpt(k, first); let step; while (!(step = work.next()).done) if (performance.now() - since > 24) { await breathe(); tell(); if (mine !== search) return; since = performance.now(); } moulds[k] = step.value; }
    do { await breathe(); tell(); if (mine !== search) return; if (broken) throw broken; } while (!made);
    for (const k in moulds) cast(k, first, moulds[k]);
    rehearse(true); uploadWorld(); paintSign(query);
    for (const wait of detailed(W.city ? 'city' : 'land')) { await breathe(); tell(); if (mine !== search) return; }
    await breathe(); if (mine !== search) return;
    // The first few frames are the slow ones, so they're drawn, and finished, before there's anything to press
    view.style.display = ''; reset();
    while (fitBodies(24)) { await breathe(0); tell(); if (mine !== search) return; }
    for (let i = 0; i < 3; i++) {
      render(); drawHud(); const done = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), since = performance.now(); gl.flush();
      do { await breathe(8); if (mine !== search) { gl.deleteSync(done); return; } } while (gl.getSyncParameter(done, gl.SYNC_STATUS) !== gl.SIGNALED && performance.now() - since < 1500);
      gl.deleteSync(done);
    }
    // The first time ever, find how good a picture this computer can manage, rather than changing it while you play
    for (; !tried && looks.auto; setLevel(level + 1)) {
      render(); await cardIdle(); if (mine !== search) return; const since = performance.now(); for (let i = 0; i < 6; i++) render(); await cardIdle(); if (mine !== search) return;
      if ((performance.now() - since) / 6 < 14 || level > 4) tried = true; if (tried) break;
    }
    rehearse(false); mode = 'paused'; last = performance.now();
  } catch (e) {
    if (mine !== search) return;
    console.error(e); quit(); status.textContent = `The game can't start: ${e.message}`; return;
  }
  $.go.disabled = false; panel(plan ? query : `Results for "${W.query}"`, '', 'Start'); choosing = !W.mp; $.first.hidden = !choosing; showFirst();
  requestAnimationFrame(frame);
  $.go.focus();
}
let choosing = false;                                     // before the start, when you can still change what you start with
function go() {
  if (mode === 'loading') return; choosing = false;
  initAudio();
  if (mode === 'dead' && net?.play) { quit(); return; } if (mode === 'dead') reset();
  $.panel.hidden = true; $.banner.hidden = false; $.go.blur(); keys.clear(); gun.want = gun.trigger = gun.wheel = false;
  polish(); mode = 'playing'; if (!net?.voting) capture(); if (W.mp || guest) ask({ t: 'ready' });
}
function pause() {
  if (mode !== 'playing') return;
  if (net?.shop) shopping(false); mode = 'paused'; keys.clear(); gun.want = gun.trigger = gun.wheel = false;
  document.exitPointerLock?.();
  panel('Paused', W.mp ? '' : `${me.cash.toLocaleString()} points`, 'Resume', true);
}
function die() {
  if (guest) { goDown(); return; }
  mode = 'dead'; stats.end = clock; stats.record = me.cash > best; if (stats.record) { best = me.cash; try { localStorage.setItem('grimsby-best-points', best); } catch { /* not saved, still shown */ } } keys.clear(); gun.want = gun.trigger = gun.wheel = false; gun.scope = 0; me.driving = false;
  ending('You got battered', `Page ${wave.n}. About ${stats.kills} ${W.B.crowd} (${(stats.end - stats.start).toFixed(2)} seconds), ${stats.quick} by quickscope. Did you mean: ${pick(ENDINGS).replace('{one}', W.B.one).replace('{den}', W.B.den).replace(/\ba (?=[aeiou])/g, 'an ')}?`, 'Play again');
}
// The last screen: how you did, your score and your medals
function ending(title, text, button) {
  setTimeout(() => {
    if (mode !== 'dead') return;
    document.exitPointerLock?.();
    panel(title, text, button, false); $.quit.hidden = !!net?.play; $.first.hidden = !!net?.play; showFirst();
    $.final.hidden = false; setText($.record, stats.record ? 'New high score!' : `High score ${best.toLocaleString()}`); $.record.style.color = stats.record ? '#7fe0a0' : ''; showMedals();
    const from = performance.now(), count = () => { if (mode !== 'dead') return; const k = calm ? 1 : Math.min(1, (performance.now() - from) / 1400); setText($.total, Math.round(me.cash * (1 - (1 - k) ** 3)).toLocaleString()); if (k < 1) requestAnimationFrame(count); }; count();
  }, 1100);
}
function quit() {
  const match = (W?.mp || net?.play) && mode !== 'menu'; mode = 'menu'; search++; ui.hidden = true; rehearse(false); document.exitPointerLock?.();
  hushAll();
  if (match) leftMatch();
}

/* ---------- Input ---------- */
// A made-up word and a number, so every go is a new map. It's left in the box, so a good one can be played again or shared
async function lucky() {
  if (mode !== 'menu') return;
  const word = Array.from({ length: 3 }, () => pick([...'bdfghjklmnprstvwz']) + pick([...'aeiou'])).join('');
  document.querySelector('.search input').value = `${word} ${Math.floor(Math.random() * 1e6)}`;
  await start(); if (mode === 'paused' && navigator.userActivation?.isActive !== false) go();       // the mouse can only be captured soon after a click, so after a long load there's a Start button instead
}
document.getElementById('search').addEventListener('click', start);
document.getElementById('lucky').addEventListener('click', lucky);
document.querySelector('.search input').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); start(); } });
$.go.addEventListener('click', go);
$.quit.addEventListener('click', quit);
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement === view) { everLocked = true; freeLook = false; if (mode !== 'playing') document.exitPointerLock(); }
  else if (mode === 'playing' && !freeLook && !net?.shop && !net?.voting) pause();
});
ui.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('mousemove', e => {
  if (mode !== 'playing' || !(freeLook || document.pointerLockElement === view) || net?.shop || !mpAlive()) return;
  if (gun.wheel) {
    gun.wx += clamp(e.movementX, -80, 80); gun.wy += clamp(e.movementY, -80, 80);
    const l = hypot(gun.wx, gun.wy); if (l > 110) { gun.wx *= 110 / l; gun.wy *= 110 / l; }
    return;
  }
  // Firefox counts in page pixels, which are bigger than one count if the page or the screen is scaled up. The limits catch the odd wild jump some browsers send
  const unit = FIREFOX ? devicePixelRatio : 1, most = raw ? 5000 : 800, k = unit * config.sensitivity * lerp(1, Math.min(1, aimFov() / config.fov * 1.35) * config.aimSpeed, gun.scope) * (onGun() ? 1 - 0.45 * (me.zoom || 0) : 1) * (me.numb > 0 ? 0.4 : 1);
  if (Math.abs(e.movementX) + Math.abs(e.movementY) > 1) me.lookAt = clock;
  me.turnX -= clamp(e.movementX, -most, most) * k; me.turnY -= clamp(e.movementY, -most, most) * k;
});
ui.addEventListener('mousedown', e => {
  if (mode !== 'playing' || net?.shop) return;
  if (!mpAlive()) { if (net.play) for (const list = [...net.others.keys()].filter(mate); list.length;) { net.watch = list[(list.indexOf(net.watch) + 1) % list.length]; break; } return; }        // watch somebody else
  e.preventDefault(); if (streakClick(e.button)) return;
  if (e.button === 0) { if (me.driving) { if (me.gunner) gun.trigger = true; else sound.honk(); } else if (gun.wheel) openWheel(false); else { gun.trigger = true; if (!spec().auto) fire(); } }
  if (e.button === 2 && !atWheel()) { gun.want = true; gun.mustRelease = false; }
  if (e.button === 1) throwSaber();
});
addEventListener('mouseup', e => { if (e.button === 0 && gun) gun.trigger = false; if (e.button === 2 && gun) { gun.want = gun.wheel = false; gun.mustRelease = false; } });
addEventListener('keydown', e => {
  if (mode !== 'playing') return;
  if (e.code === 'Escape') { if (net?.shop) shopping(false); else pause(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code.startsWith('Key') || e.code.startsWith('Arrow') || e.code.startsWith('Digit') || e.code === 'Space' || e.code === 'Tab') e.preventDefault();
  if (e.repeat) return;
  if (fightKey(e.code)) return;
  keys.add(e.code);
  if (e.code === 'Tab') openWheel(true);
  if (e.code.startsWith('Digit') && !me.driving) { const c = places()[e.code.slice(5) - 1]; if (c) switchTo(c); }
  if (e.code === 'KeyE') { if (nearLoot && !me.driving) takeLoot(nearLoot); else if (nearMachine && !me.driving) useMachine(nearMachine); else if (nearWall && !me.driving) buyWall(nearWall); else if (nearChest && !me.driving) openChest(nearChest); else useCar(); }
  if (e.code === 'KeyC' && !me.driving && !e.repeat) duckOrSlide();
  if (e.code === 'KeyZ' && !me.driving) lie();
  if (me.flat && /^(Shift|Space)/.test(e.code)) getUp();
  if (e.code === 'KeyV') smoke();                        // C is the handbrake in a car
  if (e.code === 'KeyB') drink();
  if (e.code === 'Space' && atWheel()) kickflip();
  if (e.code === 'KeyR') { if (me.driving) swapSeat(); else reload(); }
  if (e.code === 'KeyF') throwSaber();
  if (e.code === 'KeyT' && nearMachine && !me.driving) useMachine(nearMachine, true);
  else if (e.code === 'KeyT' && W.lab && mode === 'playing' && !me.driving && nearCar()) { const list = kitsFor(car.id); car.kit = list[(list.indexOf(car.kit) + 1) % list.length]; sound.shift(); }
  if (e.code === 'KeyQ') grapple();
  if (e.code === 'Space' && !me.driving) { if (hook && hook.on) letGo(true); else if (!e.repeat) me.jumpWant = clock; }
  if (e.code === 'KeyM') { muted = !muted; louder(); pop(muted ? 'Sound off' : 'Sound on'); }
});
addEventListener('keyup', e => { keys.delete(e.code); if (fightKeyUp(e.code)) return; if (e.code === 'Tab' && gun && mode === 'playing') openWheel(false); });
ui.addEventListener('wheel', e => {                      // scroll through what you're carrying
  if (mode !== 'playing') return;
  e.preventDefault();
  if (net?.ship) { if (clock - (gun.scrolled ?? -9) > 0.12) { gun.scrolled = clock; net.ship.g = (net.ship.g + (e.deltaY > 0 ? 1 : 2)) % 3; } return; }
  if (me.driving || gun.wheel || net?.shop || !mpAlive() || clock - (gun.scrolled ?? -9) < 0.12) return;
  gun.scrolled = clock; const have = places().filter(c => me.arms[c]); switchTo(have[(have.indexOf(gun.cls) + (e.deltaY > 0 ? 1 : have.length - 1)) % have.length]);
}, { passive: false });
addEventListener('blur', pause);
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
setTimeout(warmUp, 60);
