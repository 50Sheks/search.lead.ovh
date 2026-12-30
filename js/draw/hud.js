/* The heads-up display: radar, weapon wheel and numbers */
'use strict';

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
    for (const o of parts) { const m = o.m; o.pts = (shape[o.mesh] || ends(1, 1)).map(p => [-(m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]), -(m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13])]); o.near = -m[12] + (Math.abs(m[0]) + Math.abs(m[4]) + Math.abs(m[8])) * 0.5; }
    const all = parts.flatMap(o => o.pts), lo = [0, 1].map(i => Math.min(...all.map(p => p[i]))), hi = [0, 1].map(i => Math.max(...all.map(p => p[i]))), k = Math.min(440 / (hi[0] - lo[0]), 190 / (hi[1] - lo[1]), 900); c.width = 460; c.height = 210;
    const turn = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
    parts.sort((a, b) => a.near - b.near).forEach(o => {
      const pts = o.pts.map(p => [230 + (p[0] - (lo[0] + hi[0]) / 2) * k, 105 + (p[1] - (lo[1] + hi[1]) / 2) * k]).sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = list => { const h = []; for (const p of list) { while (h.length > 1 && turn(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); } h.pop(); return h; }, hull = [...half(pts), ...half([...pts].reverse())];
      const f = v => Math.round(255 * Math.min(1, (o.e > 0 ? v : 0.1 + v * 0.95) ** 0.7)); q.fillStyle = `rgb(${o.c.map(f).join(' ')})`; q.strokeStyle = 'rgb(0 0 0 / .35)'; q.lineWidth = 1; q.beginPath(); hull.forEach((p, i) => q[i ? 'lineTo' : 'moveTo'](...p)); q.closePath(); q.fill(); q.stroke();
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

const radar = $.radar.getContext('2d');
let tick = 0;
function drawWords() {
  setText($.cash, `${me.cash.toLocaleString()} points`); $.score.hidden = !!W.mp; setText($.score, `Best ${Math.max(best, W.lab ? 0 : me.cash).toLocaleString()}`); $.camo.hidden = !(me.on.camo > 0);
  setText($.wave, W.mp ? W.mp.name : W.lab ? 'Test map' : wave.n ? `Page ${wave.n}, ${guest ? net.left : foes.filter(f => !TYPES[f.type].roam && !(f.turned > 0)).length + wave.queue.length} left` : '');
  setText($.hp, Math.ceil(me.hp));
  setText($.stash, `${W.ciggies} ${me.cigs} (V), ${W.booze} ${me.drinks} (B)`);
  setText($.vice, [...Object.keys(me.on).filter(k => me.on[k] > 0).map(k => `${POWERS[k].name} ${Math.ceil(me.on[k])}s`), me.cig > 0 ? 'Steady hands' : '', drunkLevel() ? me.driving ? `Drink driving: points x${tipsy()}` : DRUNK[drunkLevel()] : ''].filter(Boolean).join(', '));
  $.hpbar.style.transform = `scaleX(${me.hp / 100})`; $.hpbar.style.background = me.hp < 35 ? '#ff6b5e' : '#f2f7ff';
  const S = spec(), A = slot(), ticks = S.mag <= 14 ? S.mag : 0;
  if ($.rounds.children.length !== ticks) $.rounds.innerHTML = '<i></i>'.repeat(ticks);
  [...$.rounds.children].forEach((r, i) => r.classList.toggle('spent', i >= A.ammo));
  setText($.gun, me.driving ? `${MODELS[car.id].name}  ${Math.round(hypot(car.vx, car.vz) * 2.237)} mph` : gun.reload > 0 ? 'Reloading' : `${title(A)}, ${A.ammo}${A.spare === Infinity ? '' : ` / ${A.spare}`}`);
  const F = car && MODELS[car.id], ink = me.driving ? css(CAR_TIERS[F.tier].color) : ''; if ($.gun.ink !== ink) $.gun.style.color = $.gun.ink = ink;
  const FXN = !me.driving && A.fx ? FX[A.fx] : null; $.fx.hidden = !FXN; if (FXN) { setText($.fx, `${FXN.name}${A.tier > 4 ? ', full power' : ''}`); $.fx.style.color = css(FXN.color.map(v => 0.4 + v * 0.6)); }
  $.boostbox.hidden = !me.driving || !(F.turbo || F.blower);
  if (!$.boostbox.hidden) { setText($.boost, `${F.turbo ? 'Turbo' : 'Supercharger'} ${Math.round(car.boost * (F.turbo ? F.turbo[2] : F.blower[1]))} psi`); $.boostbar.style.transform = `scaleX(${car.boost.toFixed(3)})`; $.boostbar.style.background = car.boost > 0.9 ? '#ff9d4d' : '#8fd0ff'; }
  $.nosbox.hidden = !me.driving || !config.nitrous;
  if (!$.nosbox.hidden) { setText($.nos, car.dry ? 'Nitrous refilling' : 'Nitrous (Shift)'); $.nosbar.style.transform = `scaleX(${car.nos.toFixed(3)})`; $.nosbar.style.background = car.dry ? '#8894a8' : '#4aa8ff'; }
  $.carbox.hidden = !me.driving; if (me.driving) { const k = car.hp / (MODELS[car.id].hp * config.carHealth); $.carbar.style.transform = `scaleX(${k})`; $.carbar.style.background = k < 0.25 ? '#ff6b5e' : k < 0.55 ? '#ffc861' : '#7fe0a0'; }
  $.gun.classList.toggle('num', me.driving); $.gun.classList.toggle('small', !me.driving); $.rounds.hidden = me.driving;
  if (!fighting()) setText($.prompt, guest && !net.alive ? net.waiting || mode === 'dead' ? '' : 'You\u2019re back on the next page' : me.driving && car.fuse ? 'Press E to bail out!' : nearLoot ? `Press E to swap your ${ITEM(me.arms[ITEM(nearLoot.id).cls].id).name} for the ${ARMS[nearLoot.id] ? title(nearLoot) : ITEM(nearLoot.id).name}` : nearMachine || nearWall ? offer() : nearChest ? `Press E to open the ${nearChest.golden ? 'golden ' : ''}chest (${price(nearChest.golden ? COST.golden : COST.chest)})` : nearCar() ? `Press E to drive the ${MODELS[car.id].name} (${CAR_TIERS[MODELS[car.id].tier].name}, ${MODELS[car.id].bhp} hp, ${MODELS[car.id].drive} ${{ super: 'supercar', muscle: 'muscle car', rally: 'rally car' }[MODELS[car.id].cls] || MODELS[car.id].cls}${kitName(car) ? `, ${kitName(car)} kit` : ''})${W.lab && kitsFor(car.id).length > 1 ? '. T to change the kit' : ''}` : W.lab ? spy() : '');
  setText($.saber, saber.state === 'held' ? `${THROWN[me.arms.Thrown.id].name} ready (F)` : saber.state === 'out' ? `${THROWN[me.arms.Thrown.id].name} out (F to recall)` : `${THROWN[me.arms.Thrown.id].name} returning`);
  $.hook.hidden = me.driving || W.mp && !streakLabel(); setText($.hook, W.mp ? streakLabel() : `Grapple ${'\u25CF'.repeat(Math.floor(me.hooks))}${'\u25CB'.repeat(HOOK.charges - Math.floor(me.hooks))}${me.hooks < HOOK.charges ? ` ${Math.ceil((1 - me.hooks % 1) * HOOK.recharge)}s` : ''} (Q)`);
}
function drawHud() {
  drawWheel(); if (tick % 2 === 0) drawWords();           // words and radar take turns, a frame each
  if (clock - (me.gauge ?? -9) > 0.08 || clock < me.gauge) { me.gauge = clock; $.aim.style.boxShadow = !me.driving && !W.mp && me.hooks >= 1 && reachable() ? '0 0 0 4px rgb(127 224 160 / .55)' : ''; }        // green halo: the hook would reach
  $.scope.hidden = !scoped(); $.aim.hidden = gun.wheel || !!net?.ship || !mpAlive() || (!me.driving && (gun.scope > 0.2 || gun.want && !gun.mustRelease && gun.reload <= 0));        // down the sights, the sights do the job
  // The gap in the crosshair is where a shot from the hip can go. It opens up as you hold the trigger
  if (!$.aim.hidden) { const S = spec(), plain = me.driving || !!(S.spray || S.shell || S.wonder), wide = plain ? 0 : Math.round(Math.max(4, Math.tan(looseness(S, gun.scope, heatNow(S, slot().id))) / Math.tan((config.fov + me.wide) * Math.PI / 360) * ui.clientHeight / 2)); if (wide !== $.aim.wide) { $.aim.wide = wide; $.aim.classList.toggle('plain', plain); $.aim.style.setProperty('--wide', `${wide}px`); } }
  if (scoped()) { $.shade.style.setProperty('--sx', clamp(-me.lagX * 60, -5, 5).toFixed(2)); $.shade.style.setProperty('--sy', clamp(me.lagY * 60, -5, 5).toFixed(2)); }     // the eye-shadow slides as you swing it
  $.ring.style.strokeDashoffset = 1 - quickLeft(); $.ring.style.opacity = quickLeft() > 0 ? 1 : 0;
  $.aura.style.opacity = clamp(aura, 0, 0.8);
  $.hurt.style.opacity = clamp(1 - (clock - me.hurtAt) * 1.6, 0, 1) * 0.8 + (me.hp < 35 ? 0.35 : 0);
  let foe = null, close = 1e9;                           // the nearest boss that's after you
  for (const f of foes) { const T = TYPES[f.type]; if (!T.boss || !(T.roam ? f.awake : f.on)) continue; const d = hypot(f.x - me.x, f.z - me.z); if (d < close) { close = d; foe = f; } }
  $.boss.hidden = !foe;
  if (foe) { const T = TYPES[foe.type]; setText($.bossname, `${T.name}  ${Math.ceil(foe.hp).toLocaleString()}`); $.bossbar.style.transform = `scaleX(${clamp(foe.hp / T.hp, 0, 1)})`; }
  if (W.mp) drawFightHud();
  if (clock > bannerUntil && $.banner.textContent) $.banner.textContent = '';
  if (tick++ % 2 === 0) return;
  const g = radar; g.clearRect(0, 0, 220, 220);
  g.fillStyle = 'rgb(8 18 38 / .5)'; g.beginPath(); g.arc(110, 110, 108, 0, TAU); g.fill();
  g.fillStyle = '#f2f7ff'; g.beginPath(); g.moveTo(110, 98); g.lineTo(118, 119); g.lineTo(102, 119); g.fill();
  const c = Math.cos(me.yaw), s = Math.sin(me.yaw);
  for (const o of cars) {                                // parked cars: squares in their own colour, framed by how rare they are
    if (o === car && me.driving) continue;
    const dx = o.x - me.x, dz = o.z - me.z, far = hypot(dx, dz); if (far > 78 && o !== car) continue; const T = CAR_TIERS[MODELS[o.id].tier];
    const x = dx * c - dz * s, y = dx * s + dz * c, k = Math.min(1.25, 98 / (far || 1));
    g.fillStyle = `rgb(${o.paint.slice(1).map(v => 60 + v * 195).join(' ')})`; g.strokeStyle = css(T.color); g.lineWidth = 4; g.fillRect(110 + x * k - 7, 110 + y * k - 7, 14, 14); g.strokeRect(110 + x * k - 7, 110 + y * k - 7, 14, 14);
  }
  g.strokeStyle = 'rgb(214 226 245 / .32)'; g.lineWidth = 9; g.beginPath();
  for (const { P, loop } of W.roads.lines) for (let i = 0, down = false, n = P.length; i <= n + 2; i += 3) {
    const p = P[loop ? i % n : Math.min(i, n - 1)], dx = p[0] - me.x, dz = p[1] - me.z; if (dx * dx + dz * dz > 5776) { down = false; continue; }
    const x = 110 + (dx * c - dz * s) * 1.25, y = 110 + (dx * s + dz * c) * 1.25; if (down) g.lineTo(x, y); else g.moveTo(x, y); down = true;
  }
  if (W.city) {                                          // the street grid, each street cut off at the rim of the radar
    const E = W.city.every, to = (x, z, f) => { const dx = x - me.x, dz = z - me.z; g[f](110 + (dx * c - dz * s) * 1.25, 110 + (dx * s + dz * c) * 1.25); };
    for (let i = Math.ceil((me.x - 76) / E); i * E < me.x + 76; i++) { const l = Math.sqrt(Math.max(0, 5776 - (i * E - me.x) ** 2)); to(i * E, me.z - l, 'moveTo'); to(i * E, me.z + l, 'lineTo'); }
    for (let i = Math.ceil((me.z - 76) / E); i * E < me.z + 76; i++) { const l = Math.sqrt(Math.max(0, 5776 - (i * E - me.z) ** 2)); to(me.x - l, i * E, 'moveTo'); to(me.x + l, i * E, 'lineTo'); }
  }
  g.stroke(); g.fillStyle = 'rgb(214 226 245 / .3)';
  for (const p of W.pads) { const dx = p.x - me.x, dz = p.z - me.z; if (hypot(dx, dz) > 74) continue; g.save(); g.translate(110 + (dx * c - dz * s) * 1.25, 110 + (dx * s + dz * c) * 1.25); g.rotate(me.yaw); g.fillRect(-p.ex * 1.25, -p.ez * 1.25, p.ex * 2.5, p.ez * 2.5); g.restore(); }
  const turnS = s; for (const s of W.sites) {                             // landmarks: water and ice in blue, the rest as blocks
    const dx = s.x - me.x, dz = s.z - me.z; if (hypot(dx, dz) > 82 || !(s.R || s.a)) continue; g.save(); g.beginPath(); g.arc(110, 110, 104, 0, TAU); g.clip(); g.translate(110 + (dx * c - dz * turnS) * 1.25, 110 + (dx * turnS + dz * c) * 1.25); g.rotate(me.yaw);
    if (s.R) { g.fillStyle = s.frozen ? 'rgb(190 232 250 / .5)' : 'rgb(60 170 200 / .55)'; g.beginPath(); g.arc(0, 0, s.R * 1.25, 0, TAU); g.fill(); } else { g.fillStyle = 'rgb(255 214 150 / .34)'; g.fillRect(-s.ex * 1.25, -s.ez * 1.25, s.ex * 2.5, s.ez * 2.5); } g.restore();
  }
  g.fillStyle = '#ffc861';
  const mark = (o, color, r) => { const dx = o.x - me.x, dz = o.z - me.z; if (hypot(dx, dz) > 78) return; g.fillStyle = color; g.save(); g.translate(110 + (dx * c - dz * s) * 1.25, 110 + (dx * s + dz * c) * 1.25); g.rotate(Math.PI / 4); g.fillRect(-r, -r, r * 2, r * 2); g.restore(); };
  if (fighting()) for (const o of net.others.values()) if (o.x !== undefined && (mate(o.id) || spotted() || clock - (o.shotAt ?? -9) < 1.6)) mark(o, solo() ? '#ff6a4d' : TEAMS[teamOf(o.id)].css, 6);       // the other side only show up when they fire
  if (guest) for (const o of net.others.values()) if (o.x !== undefined) { const x = o.x - me.x, z = o.z - me.z, l = hypot(x, z), k = l > 76 ? 76 / l : 1; mark({ x: me.x + x * k, z: me.z + z * k }, inkOf(o.id), 7); }       // friends, out at the rim if they're further off
  for (const o of chests) if (o.state === 'shut') mark(o, o.golden ? '#ffc21f' : '#d3a878', o.golden ? 5.5 : 4);
  for (const o of loot) mark(o, css(tierOf(o.id).color), 4);
  for (const f of foes) {
    const dx = f.x - me.x, dz = f.z - me.z, x = dx * c - dz * s, y = dx * s + dz * c, k = Math.min(1.25, 98 / (hypot(x, y) || 1));
    g.fillStyle = f.turned > 0 ? '#59ff73' : `rgb(${TYPES[f.type].scarf.map(v => v * 255).join(' ')})`;
    g.beginPath(); g.arc(110 + x * k, 110 + y * k, TYPES[f.type].roam ? 16 : TYPES[f.type].boss ? 12 : 7, 0, TAU); g.fill();
  }
}
