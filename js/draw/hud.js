/* The heads-up display: radar, weapon wheel and numbers */
'use strict';

/* The first time a browser paints a new kind of thing, such as the blood round the edge, it stops to work out how: a quarter of a second in
   the middle of a fight. So while the map's loading there's one of each on the screen, too faint to see */
function rehearse(on) {
  if (ui.classList.contains('rehearse') === on) return; ui.classList.toggle('rehearse', on);
  $.pops.textContent = $.medals.textContent = $.splats.textContent = ''; if (!on) return;
  pop('0', 'gold'); $.splats.innerHTML = '<div class="splat" style="left:40%;top:40%;width:20vmin;height:16vmin;border-radius:40% 60% 50% 45%"></div>'; for (const id of ['first', 'quick']) { const d = document.createElement('div'); d.innerHTML = badge(id); d.append('0'); $.medals.append(d); }
}
function splatScreen() {
  for (let i = 0; i < 7; i++) {
    const s = document.createElement('div'), w = rand(6, 24);
    s.className = 'splat';
    s.style.cssText = `width:${w}vmin;height:${w * rand(0.7, 1.1)}vmin;left:${rand(8, 78)}%;top:${rand(2, 62)}%;border-radius:${[0, 0, 0, 0].map(() => rand(38, 62) + '%').join(' ')};animation-delay:${rand(0, 0.08)}s`;
    $.splats.append(s);
    s.addEventListener('animationend', () => s.remove());
  }
  while ($.splats.children.length > 28) $.splats.firstChild.remove();
}

// The weapon wheel: hold Tab, push the mouse towards a slice, let go
const wheelPick = () => hypot(gun.wx, gun.wy) < 25 ? null : CLASSES[Math.round((Math.atan2(gun.wx, -gun.wy) / TAU + 1) * CLASSES.length) % CLASSES.length];
function openWheel(on) {
  if (on === gun.wheel || (on && W.mp) || (on && (mode !== 'playing' || me.driving))) return;
  if (!on) { const c = wheelPick(); gun.wheel = false; if (c) { if (me.arms[c]) switchTo(c); else pop(`No ${c.toLowerCase()} yet`); } return; }
  gun.wheel = true; gun.wx = gun.wy = 0; sound.scope();
}
const wheel = $.wheel.getContext('2d');
// A side view of a gun: every part's outline, drawn from the far side to the near one. Worked out once per gun
const sketches = {};
function sketch(g, id, x, y, tier = 1) {
  const key = `${id} ${tier}${id === 'bolt' ? W.stock : ''}`;
  if (!sketches[key]) {
    const parts = [], note = mesh => ({ add: (m, r, gr, b, e) => parts.push({ mesh, m, c: [r, gr, b], e }) }); drawParts(trs(0, 0, 0), id, new Proxy({}, { get: (_, mesh) => note(mesh) }), { tier });
    const c = document.createElement('canvas'), q = c.getContext('2d'), RING = Array.from({ length: 12 }, (_, i) => [Math.cos(i / 12 * TAU), Math.sin(i / 12 * TAU)]), CUBE = [-0.5, 0.5].flatMap(a => [-0.5, 0.5].flatMap(b => [-0.5, 0.5].map(d => [a, b, d]))), ends = (top, low) => RING.flatMap(([a, b]) => [[a * low, -0.5, b * low], [a * top, 0.5, b * top]]);
    const ROUND = RING.flatMap(([a, b]) => [[a, b, 0], [0, a, b], [a, 0, b]]), shape = { soft: CUBE, pill: CUBE, wedge: CUBE.filter(p => !(p[1] > 0 && p[2] > 0)), nose: [...CUBE.filter(p => p[2] < 0), [0.3, -0.1, 0.5], [0.3, -0.45, 0.5], [-0.3, -0.1, 0.5], [-0.3, -0.45, 0.5]], oval: RING.flatMap(([a, b]) => [[a * 0.5, b * 0.5, -0.5], [a * 0.5, b * 0.5, 0.5]]), palm: CUBE, chassis: CUBE.filter(p => p[2] > 0).concat([[0, 0.5, -0.5], [0, 0.1, -0.5]]), butt: CUBE.filter(p => p[2] > 0).concat([[0, 0.5, -0.5], [0, 0.1, -0.5], [0, -0.3, -0.3]]), guard: [[0, 0.5, 0.45], [0, 0.5, -0.45], [0, -0.45, 0.3], [0, -0.45, -0.3]], curve: [[0, 0.5, 0.5], [0, 0.5, -0.5], [0, -0.5, -0.25], [0, -0.5, -1.25], [0, 0, 0.3], [0, 0, -0.7]], sphere: ROUND, leafyFar: ROUND, cone: ends(0, 1), spike: ends(0.25, 1), torus: RING.flatMap(([a, b]) => [[a * 1.2, -0.2, b * 1.2], [a * 1.2, 0.2, b * 1.2]]) };
    // Gun bodies already have outlines: each is drawn as it's cut, holes and all
    for (const o of parts.filter(o => o.mesh[3] === '_')) for (const c of CUTS[o.mesh.slice(4)] || []) {
      const spun = c[0] === 'turn', [tone, half, , outline, holes = []] = spun ? [c[1], 0.03, 0, [...c[2], ...c[2].map(([r, z]) => [-r, z]).reverse()].map(([r, z]) => [z, r])] : c, m = o.m, flat = list => (spun ? list : roundedOff(list)).map(([z, y]) => [-(m[6] * y + m[10] * z + m[14]), -(m[5] * y + m[9] * z + m[13])]);
      parts.push({ c: o.c.map(v => v * tone), e: 0, pts: flat(outline), holes: holes.map(flat), near: half - m[12] });
    }
    for (let i = parts.length - 1; i >= 0; i--) if (parts[i].mesh?.[3] === '_') parts.splice(i, 1);
    for (const k in WARE) if (!WARE[k].down) { const { at: [, y, z], size: [, h, l] } = wareBox(k), R = WARE[k].rows, on = ([q, , ], v) => [0, (v - y) / h, (q - z) / l]; shape[k] = [...R.map(q => on(q, q[1])), ...[...R].reverse().map(q => on(q, q[2]))]; }
    for (const o of parts) if (!o.holes) { if (WARE[o.mesh] && !WARE[o.mesh].down) o.holes = []; const m = o.m; o.pts = (shape[o.mesh] || ends(1, 1)).map(p => [-(m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]), -(m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13])]); o.near = -m[12] + (Math.abs(m[0]) + Math.abs(m[4]) + Math.abs(m[8])) * 0.5; }
    const all = parts.flatMap(o => o.pts), lo = [0, 1].map(i => Math.min(...all.map(p => p[i]))), hi = [0, 1].map(i => Math.max(...all.map(p => p[i]))), k = Math.min(440 / (hi[0] - lo[0]), 190 / (hi[1] - lo[1]), 900); c.width = 460; c.height = 210;
    const turn = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
    parts.sort((a, b) => a.near - b.near).forEach(o => {
      const on = p => [230 + (p[0] - (lo[0] + hi[0]) / 2) * k, 105 + (p[1] - (lo[1] + hi[1]) / 2) * k], pts = o.pts.map(on), trace = list => { list.forEach((p, i) => q[i ? 'lineTo' : 'moveTo'](...p)); q.closePath(); }; if (!o.holes) pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const half = list => { const h = []; for (const p of list) { while (h.length > 1 && turn(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); } h.pop(); return h; }, hull = o.holes ? pts : [...half(pts), ...half([...pts].reverse())];
      const f = v => Math.round(255 * Math.min(1, (o.e > 0 ? v : 0.1 + v * 0.95) ** 0.7)); q.fillStyle = `rgb(${o.c.map(f).join(' ')})`; q.strokeStyle = 'rgb(0 0 0 / .35)'; q.lineWidth = 1; q.beginPath(); trace(hull); for (const h of o.holes || []) trace(h.map(on)); q.fill('evenodd'); q.stroke();
    });
    sketches[key] = c;
  }
  g.drawImage(sketches[key], x - 105, y - 48, 210, 96);
}
function drawWheel() {
  $.wheel.hidden = !gun.wheel;
  if (!gun.wheel) return;
  const g = wheel, n = CLASSES.length, hot = wheelPick(), font = (px, w = 400) => { g.font = `${w} ${px}px "Segoe UI", system-ui, sans-serif`; };
  g.clearRect(0, 0, 1040, 1040); g.textAlign = 'center'; g.textBaseline = 'middle';
  CLASSES.forEach((c, i) => {
    const a = i / n * TAU - Math.PI / 2, half = Math.PI / n - 0.018, mine = me.arms[c], x = 520 + Math.cos(a) * 355, y = 520 + Math.sin(a) * 355;
    g.beginPath(); g.arc(520, 520, 510, a - half, a + half); g.arc(520, 520, 205, a + half, a - half, true); g.closePath();
    g.fillStyle = c === hot ? (mine ? 'rgb(255 138 60 / .92)' : 'rgb(120 130 150 / .85)') : c === gun.cls ? 'rgb(52 84 132 / .92)' : 'rgb(12 22 42 / .82)'; g.fill();
    g.fillStyle = c === hot && mine ? '#1c1206' : '#f2f7ff'; g.globalAlpha = mine ? 1 : 0.6;
    font(30, 600); g.fillText(c, x, y - 74);
    if (mine) { const S = ARMS[mine.id]; font(25); g.fillText(title(mine), x, y + 60); g.fillText(mine.spare === Infinity ? `${mine.ammo}` : `${mine.ammo} / ${mine.spare}`, x, y + 92); sketch(g, mine.id, x, y - 10, mine.tier); }
    else { font(25); g.fillText('Empty', x, y); }
    g.globalAlpha = 1;
  });
  g.beginPath(); g.arc(520, 520, 190, 0, TAU); g.fillStyle = 'rgb(12 22 42 / .82)'; g.fill();
  const mine = hot && me.arms[hot], S = mine ? ARMS[mine.id] : null, T = THROWN[me.arms.Thrown.id];
  g.fillStyle = '#ffc861'; font(32, 600); g.fillText(S ? title(mine) : hot ? 'Nothing here yet' : 'Pick a weapon', 520, 470, 350);
  g.fillStyle = '#f2f7ff'; font(25); g.fillText(mine && mine.fx ? FX[mine.fx].name : S ? S.does : hot ? 'Go and find one' : 'Push the mouse', 520, 512, 350); g.fillText(`F throws: ${T.name}`, 520, 580, 350);
}

let primed = 30;                                         // the scope's really on screen for the first few frames, all but invisibly: browsers stall the first time they draw something that big
// What the scope looks like from inside. Only drawn again when the window changes size
function scopeArt() {
  const w = ui.clientWidth, h = ui.clientHeight; if (!w || !h || $.tube.width === w && $.tube.height === h) return; $.tube.width = w; $.tube.height = h;
  const g = $.tube.getContext('2d'), v = Math.min(w, h) / 100, x = w / 2, y = h / 2, fade = (c, r, ...stops) => { const q = c.createRadialGradient(r, r, 0, r, r, r); for (const [at, color] of stops) q.addColorStop(at, color); return q; };
  g.fillStyle = 'rgb(6 9 14 / .66)'; g.fillRect(0, 0, w, h); g.fillStyle = '#0b0e13'; g.shadowColor = '#0b0e13'; g.shadowBlur = v * 1.4;
  for (const [a, b, c, d] of [[47.5, -7, 9, 14], [-53, -5, 6, 10]]) { g.beginPath(); g.roundRect(x + a * v, y + b * v, c * v, d * v, v * 1.2); g.fill(); } g.shadowBlur = 0;
  const R1 = 54 * v, ring = g.createRadialGradient(x, y, 0, x, y, R1); for (const [at, c] of [[45.9, 'rgb(4 6 10 / 0)'], [46.2, '#04060a'], [46.9, '#1b2028'], [47.6, '#0b0e13'], [48.4, 'rgb(6 8 12 / .85)'], [50.5, 'rgb(6 8 12 / .35)'], [54, 'rgb(6 8 12 / 0)']]) ring.addColorStop(at / 54, c);
  const hole = () => { g.beginPath(); g.arc(x, y, 46.1 * v, 0, TAU); }; hole(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; g.fill(); g.globalCompositeOperation = 'source-over'; g.fillStyle = ring; g.beginPath(); g.arc(x, y, R1, 0, TAU); g.fill();
  const sheen = g.createLinearGradient(x + 16 * v, y - 44 * v, x - 16 * v, y + 44 * v); sheen.addColorStop(0, 'rgb(150 190 255 / .1)'); sheen.addColorStop(0.28, 'rgb(150 190 255 / 0)'); sheen.addColorStop(0.76, 'rgb(190 150 255 / 0)'); sheen.addColorStop(1, 'rgb(190 150 255 / .06)'); hole(); g.fillStyle = sheen; g.fill();
  const s = $.shade.width = $.shade.height = 512, c = $.shade.getContext('2d'); c.fillStyle = fade(c, s / 2, [0, 'rgb(3 5 9 / 0)'], [0.6, 'rgb(3 5 9 / 0)'], [0.7, 'rgb(3 5 9 / .28)'], [0.775, 'rgb(3 5 9 / .8)'], [0.88, 'rgb(3 5 9 / .8)'], [1, 'rgb(3 5 9 / 0)']); c.fillRect(0, 0, s, s);
}
const radar = $.radar.getContext('2d'); radar.scale(360 / 220, 360 / 220);       // drawn as if it were 220 across

/* What's marked on the minimap. Things fade in once you can see them, and fade out from where you last did */
const sights = { eye: null, lens: null, on: new Map(), world: null, tick: 0 };       // eye, lens: the camera's, from the last frame drawn
function canSpot(o, tall, slack) {
  const e = sights.eye, L = sights.lens; if (!e || hypot(o.x - me.x, o.z - me.z) > 78) return false;
  for (const up of [tall, tall * 0.35]) {                // the top of it, or lower down
    const y = (o.y ?? terrain(o.x, o.z)) + up, w = L[3] * o.x + L[7] * y + L[11] * o.z + L[15]; if (w < 0.1) continue;
    if (Math.abs(L[0] * o.x + L[4] * y + L[8] * o.z + L[12]) > w * 1.03 || Math.abs(L[1] * o.x + L[5] * y + L[9] * o.z + L[13]) > w * 1.03) continue;
    const v = [o.x - e[0], y - e[1], o.z - e[2]], l = hypot(...v) || 1; if (rayWorld(e, v.map(k => k / l), l) >= l - slack) return true;
  }
  return false;
}
// tall: how high up to look for it. slack: how far short of its middle a line of sight may stop, for solid things. sure: marked whether you see it or not
function sight(o, draw, tall, slack = 0.5, sure = false) {
  let v = sights.on.get(o); if (!v) sights.on.set(o, v = { a: 0, seen: false, next: 0, x: o.x, z: o.z });
  if (sure) { v.seen = true; v.next = 0; } else if (clock >= v.next) { v.next = clock + 0.12 + Math.random() * 0.08; v.seen = canSpot(o, tall, slack); }
  if (v.seen) { v.x = o.x; v.z = o.z; } v.draw = draw; v.tick = sights.tick;
}
function drawSights(g) {
  const dt = clamp(clock - (sights.at ?? clock), 0, 0.2); sights.at = clock;
  for (const [o, v] of sights.on) {
    const gone = v.tick !== sights.tick; v.a = clamp(v.a + (v.seen && !gone ? dt / 0.25 : -dt / 0.7), 0, 1);
    if (v.a > 0) { g.globalAlpha = v.a; v.draw(v.x, v.z); } else if (gone) sights.on.delete(o);
  }
  g.globalAlpha = 1; sights.tick++;
}
let tick = 0;
function drawWords() {
  setText($.cash, `${me.cash.toLocaleString()} points`); $.score.hidden = !!W.mp; setText($.score, `Best ${Math.max(best, W.lab ? 0 : me.cash).toLocaleString()}`); $.camo.hidden = !(me.on.camo > 0);
  setText($.wave, W.mp ? W.mp.name : W.lab ? 'Test map' : wave.n ? `Page ${wave.n}, ${guest ? net.left : wave.left} left` : '');
  setText($.hp, Math.ceil(me.hp));
  setText($.stash, `${W.ciggies} ${me.cigs} (V), ${W.booze} ${me.drinks} (B)`);
  setText($.vice, [...Object.keys(me.on).filter(k => me.on[k] > 0).map(k => `${POWERS[k].name} ${Math.ceil(me.on[k])}s`), me.cig > 0 ? `Nicotine rush ${Math.ceil(me.cig)}s` : '', drunkLevel() ? atWheel() ? `Drink driving: points x${tipsy()}` : DRUNK[drunkLevel()] : ''].filter(Boolean).join(', '));
  $.hpbar.style.transform = `scaleX(${me.hp / 100})`; $.hpbar.style.background = me.hp < 35 ? '#ff6b5e' : '#f2f7ff';
  const S = spec(), A = slot(), ticks = S.mag <= 14 ? S.mag : 0;
  if ($.rounds.children.length !== ticks) $.rounds.innerHTML = '<i></i>'.repeat(ticks);
  [...$.rounds.children].forEach((r, i) => r.classList.toggle('spent', i >= A.ammo));
  setText($.gun, me.driving ? `${MODELS[car.id].name}  ${Math.round(hypot(car.vx, car.vz) * 2.237)} mph` : gun.reload > 0 ? 'Reloading' : `${title(A)}, ${A.ammo}${A.spare === Infinity ? '' : ` / ${A.spare}`}`);
  const F = car && MODELS[car.id], ink = me.driving ? css(CAR_TIERS[F.tier].color) : ''; if ($.gun.ink !== ink) $.gun.style.color = $.gun.ink = ink;
  const FXN = !me.driving && A.fx ? FX[A.fx] : null; $.fx.hidden = !FXN; if (FXN) { setText($.fx, `${FXN.name}${A.tier > 4 ? ', full power' : ''}`); $.fx.style.color = css(FXN.color.map(v => 0.4 + v * 0.6)); }
  $.boostbox.hidden = !atWheel() || !(F.turbo || F.blower);
  if (!$.boostbox.hidden) { setText($.boost, `${F.turbo ? 'Turbo' : 'Supercharger'} ${Math.round(car.boost * (F.turbo ? F.turbo[2] : F.blower[1]))} psi`); $.boostbar.style.transform = `scaleX(${car.boost.toFixed(3)})`; $.boostbar.style.background = car.boost > 0.9 ? '#ff9d4d' : '#8fd0ff'; }
  $.nosbox.hidden = !me.driving || !config.nitrous;
  if (onGun()) { $.nosbox.hidden = false; setText($.nos, car.jam ? 'Gun too hot' : 'Gun heat'); $.nosbar.style.transform = `scaleX(${(car.heat || 0).toFixed(3)})`; $.nosbar.style.background = car.jam ? '#ff6b5e' : car.heat > 0.7 ? '#ff9d4d' : '#ffc861'; }
  else if (!$.nosbox.hidden) { setText($.nos, car.dry ? 'Nitrous refilling' : 'Nitrous (Shift)'); $.nosbar.style.transform = `scaleX(${car.nos.toFixed(3)})`; $.nosbar.style.background = car.dry ? '#8894a8' : '#4aa8ff'; }
  $.carbox.hidden = !me.driving; if (me.driving) { const k = car.hp / (MODELS[car.id].hp * config.carHealth); $.carbar.style.transform = `scaleX(${k})`; $.carbar.style.background = k < 0.25 ? '#ff6b5e' : k < 0.55 ? '#ffc861' : '#7fe0a0'; }
  $.gun.classList.toggle('num', me.driving); $.gun.classList.toggle('small', !me.driving); $.rounds.hidden = me.driving;
  if (!fighting()) setText($.prompt, guest && !net.alive ? net.waiting || mode === 'dead' ? '' : 'You\u2019re back on the next page' : me.driving && car.fuse ? 'Press E to bail out!' : clock - (me.satAt ?? -9) < 5 && otherSeat() ? `Press R to ${me.gunner ? 'drive' : 'use the gun'}` : nearLoot ? `Press E to swap your ${ITEM(me.arms[ITEM(nearLoot.id).cls].id).name} for the ${ARMS[nearLoot.id] ? title(nearLoot) : ITEM(nearLoot.id).name}` : nearMachine || nearWall ? offer() : nearChest ? `Press E to open the ${nearChest.golden ? 'golden ' : ''}chest (${price(nearChest.golden ? COST.golden : COST.chest)})` : nearCar() && seatBy() === 'gun' ? `Press E to use the gun on the ${MODELS[car.id].name}` : nearCar() ? `Press E to drive the ${MODELS[car.id].name} (${CAR_TIERS[MODELS[car.id].tier].name}, ${MODELS[car.id].bhp} hp, ${MODELS[car.id].drive} ${{ super: 'supercar', muscle: 'muscle car', rally: 'rally car' }[MODELS[car.id].cls] || MODELS[car.id].cls}${kitName(car) ? `, ${kitName(car)} kit` : ''})${W.lab && kitsFor(car.id).length > 1 ? '. T to change the kit' : ''}` : W.lab ? spy() : '');
  setText($.saber, saber.state === 'held' && clock < saber.readyAt ? `${THROWN[me.arms.Thrown.id].name} in ${Math.ceil(saber.readyAt - clock)}` : saber.state === 'held' ? `${THROWN[me.arms.Thrown.id].name} ready (F)` : saber.state !== 'back' ? `${THROWN[me.arms.Thrown.id].name} out (F to recall)` : `${THROWN[me.arms.Thrown.id].name} returning`);
  $.hook.hidden = me.driving || W.mp && !streakLabel(); setText($.hook, W.mp ? streakLabel() : `Grapple ${'\u25CF'.repeat(Math.floor(me.hooks))}${'\u25CB'.repeat(HOOK.charges - Math.floor(me.hooks))}${me.hooks < HOOK.charges ? ` ${Math.ceil((1 - me.hooks % 1) * HOOK.recharge)}s` : ''} (Q)`);
}
function drawHud() {
  drawWheel(); if (tick % 2 === 0) drawWords();           // words and radar take turns, a frame each
  if (clock - (me.gauge ?? -9) > 0.08 || clock < me.gauge) { me.gauge = clock; $.aim.style.boxShadow = !me.driving && !W.mp && me.hooks >= 1 && reachable() ? '0 0 0 4px rgb(127 224 160 / .55)' : ''; }        // green halo: the hook would reach
  $.scope.classList.toggle('on', !!scoped()); if (primed >= 0) $.scope.style.opacity = primed-- > 0 ? 0.004 : ''; $.aim.hidden = gun.wheel || !!net?.ship || !mpAlive() || (!me.driving && (gun.scope > 0.2 || gun.want && !gun.mustRelease && gun.reload <= 0));        // down the sights, the sights do the job
  // The gap in the crosshair is where a shot from the hip can go. It opens up as you hold the trigger
  if (!$.aim.hidden) { const S = spec(), plain = me.driving || !!(S.spray || S.shell || S.wonder), wide = plain ? 0 : Math.round(Math.max(4, Math.tan(looseness(S, gun.scope, heatNow(S, slot().id))) / Math.tan((config.fov + me.wide) * Math.PI / 360) * ui.clientHeight / 2)); if (wide !== $.aim.wide) { $.aim.wide = wide; $.aim.classList.toggle('plain', plain); $.aim.style.setProperty('--wide', `${wide}px`); } }
  scopeArt(); if (scoped()) $.shade.style.transform = `translate(${clamp(-me.lagX * 60, -5, 5).toFixed(2)}vmin, ${clamp(me.lagY * 60, -5, 5).toFixed(2)}vmin)`;     // the eye-shadow slides as you swing it
  $.ring.style.strokeDashoffset = 1 - quickLeft(); $.ring.style.opacity = quickLeft() > 0 ? 1 : 0;
  $.aura.style.opacity = clamp(aura, 0, 0.8);
  // Blood round the edge: a splash with every hit, and more of it the less you've got left, beating once you're nearly done
  const low = clamp((65 - me.hp) / 65, 0, 1), beat = me.hp < 35 && !calm ? 0.12 * Math.max(0, Math.sin(clock * 7)) ** 3 : 0, gone = net?.ship || W.mp && !net?.alive;
  $.hurt.style.opacity = gone ? 0 : clamp(Math.max(bleeding(), low * 0.95) + beat, 0, 1).toFixed(3);
  // All at once as you light up or swallow, then a slow pulse for as long as the ciggie lasts or the drink's still healing you
  { const hit = gone ? 0 : clamp(1 - (clock - (me.perkAt ?? -9)) / 1.1, 0, 1), on = !gone && (me.cig > 0 || me.mend && me.hp < 100 && clock - (me.perkAt ?? -9) < 6), stay = on ? (me.cig > 0 ? Math.min(1, me.cig) : 1) * (calm ? 0.36 : 0.36 + 0.1 * Math.sin(clock * 5)) : 0, k = Math.max(hit, stay);
    if (k !== $.perk.was) { $.perk.style.opacity = ($.perk.was = k).toFixed(3); $.perk.style.transform = calm ? '' : `scale(${(1 + 0.22 * (1 - hit) * (hit > 0)).toFixed(3)})`; } }
  { const hot = gone ? 0 : clamp((me.alight || 0) * 2, 0, 1) * (calm ? 0.7 : 0.72 + 0.12 * Math.sin(clock * 19) + 0.08 * Math.sin(clock * 31)), cold = gone ? 0 : clamp((me.numb || 0) * 2, 0, 1); if (hot !== $.lit.was) $.lit.style.opacity = ($.lit.was = hot).toFixed(3); if (cold !== $.numb.was) $.numb.style.opacity = ($.numb.was = cold).toFixed(3); }
  for (let i = 0; i < 5; i++) {                          // and an arc towards whoever did it, which stays put as you turn
    const q = sores[i], e = $.sores.children[i], a = q && !gone ? clamp(1.6 - (clock - q.at), 0, 1) : 0; if (e.hidden !== !(a > 0)) e.hidden = !(a > 0); if (!(a > 0)) continue;
    if (!q.seen) { q.seen = true; if (!calm && !me.driving) me.bank += Math.sin(Math.atan2(me.x - q.x, me.z - q.z) - me.yaw) * 0.05 * q.n; }
    e.style.opacity = (a * (0.6 + 0.4 * q.n)).toFixed(3); e.style.transform = `rotate(${(me.yaw - Math.atan2(me.x - q.x, me.z - q.z)).toFixed(3)}rad) scale(${(1 + 0.18 * Math.exp(-(clock - q.at) * 14)).toFixed(3)})`;
  }
  let foe = null, close = 1e9;                           // the nearest boss that's after you
  for (const f of foes) { const T = TYPES[f.type]; if (!T.boss || !(T.roam ? f.awake : f.on)) continue; const d = hypot(f.x - me.x, f.z - me.z); if (d < close) { close = d; foe = f; } }
  $.boss.hidden = !foe;
  if (foe) { const T = TYPES[foe.type]; setText($.bossname, `${T.name}  ${Math.ceil(foe.hp).toLocaleString()}`); $.bossbar.style.transform = `scaleX(${clamp(foe.hp / foe.max, 0, 1)})`; }
  if (W.mp) drawFightHud();
  if (clock > bannerUntil && $.banner.textContent) $.banner.textContent = '';
  if (tick++ % 2 === 0) return;
  if (sights.world !== W) { sights.world = W; sights.on.clear(); sights.at = undefined; }
  const g = radar; g.clearRect(0, 0, 220, 220);
  g.fillStyle = 'rgb(8 18 38 / .5)'; g.beginPath(); g.arc(110, 110, 108, 0, TAU); g.fill();
  const c = Math.cos(me.yaw), s = Math.sin(me.yaw);
  g.strokeStyle = 'rgb(214 226 245 / .32)'; g.lineWidth = 8; g.beginPath();
  for (const { P, loop } of W.roads.lines) for (let i = 0, down = false, n = P.length; i <= n + 2; i += 3) {
    const p = P[loop ? i % n : Math.min(i, n - 1)], dx = p[0] - me.x, dz = p[1] - me.z; if (dx * dx + dz * dz > 5776) { down = false; continue; }
    const x = 110 + (dx * c - dz * s) * 1.25, y = 110 + (dx * s + dz * c) * 1.25; if (down) g.lineTo(x, y); else g.moveTo(x, y); down = true;
  }
  if (W.city) {                                          // the street grid, each street cut off at the rim of the radar
    const E = W.city.every, to = (x, z, f) => { const dx = x - me.x, dz = z - me.z; g[f](110 + (dx * c - dz * s) * 1.25, 110 + (dx * s + dz * c) * 1.25); };
    const S = W.mix ? 145 : 1e6, line = (i, a, b, go) => { const l = Math.sqrt(Math.max(0, 5776 - (i * E - a) ** 2)), p = Math.max(b - l, -S), q = Math.min(b + l, S); if (Math.abs(i * E) < S && p < q) { go(i * E, p, 'moveTo'); go(i * E, q, 'lineTo'); } };
    for (let i = Math.ceil((me.x - 76) / E); i * E < me.x + 76; i++) line(i, me.x, me.z, to);
    for (let i = Math.ceil((me.z - 76) / E); i * E < me.z + 76; i++) line(i, me.z, me.x, (a, b, f) => to(b, a, f));
  }
  g.stroke(); g.fillStyle = 'rgb(214 226 245 / .3)';
  for (const p of W.pads) { const dx = p.x - me.x, dz = p.z - me.z; if (hypot(dx, dz) > 74) continue; g.save(); g.translate(110 + (dx * c - dz * s) * 1.25, 110 + (dx * s + dz * c) * 1.25); g.rotate(me.yaw); g.fillRect(-p.ex * 1.25, -p.ez * 1.25, p.ex * 2.5, p.ez * 2.5); g.restore(); }
  const turnS = s; for (const s of W.sites) {                             // landmarks: water and ice in blue, the rest as blocks
    const dx = s.x - me.x, dz = s.z - me.z; if ((s.grand ? siteGap(s, me.x, me.z) : hypot(dx, dz)) > 82 || !(s.R || s.a)) continue; g.save(); g.beginPath(); g.arc(110, 110, 104, 0, TAU); g.clip(); g.translate(110 + (dx * c - dz * turnS) * 1.25, 110 + (dx * turnS + dz * c) * 1.25); g.rotate(me.yaw);
    if (s.R) { g.fillStyle = s.frozen ? 'rgb(190 232 250 / .5)' : 'rgb(60 170 200 / .55)'; g.beginPath(); g.arc(0, 0, s.R * 1.25, 0, TAU); g.fill(); } else { g.fillStyle = s.kind === 'glacier' ? 'rgb(170 225 250 / .5)' : s.kind === 'bigpark' ? 'rgb(120 200 110 / .4)' : 'rgb(255 214 150 / .34)'; g.fillRect(-s.ex * 1.25, -s.ez * 1.25, s.ex * 2.5, s.ez * 2.5); } g.restore();
  }
  { const p = volcano(), dx = p ? p.x - me.x : 0, dz = p ? p.z - me.z : 0; if (p && hypot(dx, dz) < 84 + p.r * 0.5) {       // and the volcano
    g.save(); g.beginPath(); g.arc(110, 110, 104, 0, TAU); g.clip(); for (const [r, c1] of [[p.r * 0.5, 'rgb(70 58 60 / .55)'], [p.crater * 0.8, 'rgb(255 110 30 / .8)']]) { g.fillStyle = c1; g.beginPath(); g.arc(110 + (dx * c - dz * turnS) * 1.25, 110 + (dx * turnS + dz * c) * 1.25, r * 1.25, 0, TAU); g.fill(); } g.restore();
  } }
  const at = (x, z) => { const dx = x - me.x, dz = z - me.z, k = Math.min(1.25, 100 / (hypot(dx, dz) || 1)); return [110 + (dx * c - dz * s) * k, 110 + (dx * s + dz * c) * k]; };
  const mark = (color, r) => (x, z) => { const [X, Y] = at(x, z); g.fillStyle = color; g.beginPath(); g.moveTo(X, Y - r); g.lineTo(X + r, Y); g.lineTo(X, Y + r); g.lineTo(X - r, Y); g.fill(); };
  const dot = (color, r) => (x, z) => { g.fillStyle = color; g.beginPath(); g.arc(...at(x, z), r, 0, TAU); g.fill(); };
  for (const o of cars) if (o !== car || !me.driving) sight(o, (x, z) => {       // parked cars: squares in their own colour, framed by how rare they are
    const [X, Y] = at(x, z); g.fillStyle = `rgb(${o.paint.slice(1).map(v => 60 + v * 195).join(' ')})`; g.strokeStyle = css(CAR_TIERS[MODELS[o.id].tier].color); g.lineWidth = 1.6; g.fillRect(X - 2.8, Y - 2.8, 5.6, 5.6); g.strokeRect(X - 2.8, Y - 2.8, 5.6, 5.6);
  }, 1.2, 2.6);
  for (const o of chests) if (o.state === 'shut') sight(o, mark(o.golden ? '#ffc21f' : '#d3a878', o.golden ? 3.8 : 3), 0.9, 1.4);
  for (const o of loot) sight(o, mark(css(tierOf(o.id).color), 3), 0.8, 1.4);
  for (const f of foes) { const T = TYPES[f.type]; if (T.kind === 'mine' || T.hides && !f.on) continue; sight(f, dot(f.turned > 0 ? '#59ff73' : `rgb(${T.scarf.map(v => v * 255).join(' ')})`, T.roam ? 6.5 : T.boss ? 5 : 3), T.boss ? 3 : 1.4, T.boss ? 1.5 : 0.6); }
  // Your own side is always marked, and so is everybody while your side has a gull up
  if (fighting()) for (const o of net.others.values()) if (o.x !== undefined) sight(o, dot(solo() ? '#ff6a4d' : TEAMS[teamOf(o.id)].css, 3.2), 1.6, 0.5, mate(o.id) || spotted());
  if (guest) for (const o of net.others.values()) if (o.x !== undefined) sight(o, dot(inkOf(o.id), 3.6), 1.6, 0.5, true);       // friends, out at the rim if they're further off
  drawSights(g);
  g.fillStyle = '#f2f7ff'; g.beginPath(); g.moveTo(110, 103.5); g.lineTo(114.6, 115.4); g.lineTo(110, 113); g.lineTo(105.4, 115.4); g.fill();
}
