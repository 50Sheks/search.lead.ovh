/* Draws each frame, and picks the picture quality this computer can keep up with */
'use strict';

// Pixels are what slow graphics cards run out of, so if frames take too long the picture is made smaller and stretched to fit, which
// hardly shows. After that the finishing touches go: 1 loses the soft shade and moving reflections, 0 the glare too. Once it has run
// smoothly for a while it tries the next one up. The level that suits this computer is remembered
// Last of all, how much sooner things switch to their simpler shapes as they get further off
// The last number is samples for each dot, which smooth the edges. Four cost a quarter of the whole frame and barely look better than two, so that goes first
const LEVELS = [[1, 2, 1, 4], [1, 2, 1.1, 2], [0.9, 2, 1.15, 2], [0.8, 2, 1.25, 2], [0.7, 2, 1.45, 2], [0.68, 1, 1.6, 2], [0.6, 1, 1.8, 2], [0.52, 0, 2.1, 2]];
let samples = 4, better = false;                          // better: it's running well enough to try the next level up
let level = 0, rough = 1, fancy = 2, sharp = 1, pace = 16, paceN = 0, paceAt = 0, easyFor = 0, wait = 8000, before = null, rising = false, slowFor = 0;
// The level, on top of what's been picked in the graphics settings. With that turned off there, they're always just as picked
function quality() {
  const [s, f, r, m] = LEVELS[looks.auto ? level : 0]; sharp = s * looks.size; fancy = f; rough = r * looks.detail; samples = Math.min(looks.edges, looks.auto && level ? m : 8);
}
function setLevel(n) { level = clamp(n, 0, LEVELS.length - 1); quality(); better = false; paceN = easyFor = slowFor = 0; pace = 16.7; try { localStorage.setItem('grimsby-looks', level); } catch { /* no storage here */ } }
let tried = false;                                       // whether this computer has a level that suits it yet
try { tried = localStorage.getItem('grimsby-looks') !== null; setLevel(Math.round(+localStorage.getItem('grimsby-looks')) || 0); } catch { /* no storage here */ }
const rate = { n: 0, ms: 0, el: document.createElement('div') }; rate.el.id = 'rate'; rate.el.hidden = true; ui.append(rate.el);
function keepPace() {
  const now = performance.now(), ms = now - paceAt; paceAt = now;
  if (looks.count && mode === 'playing' && ms < 1000) { rate.n++; rate.ms += ms; if (rate.ms > 500) { rate.el.textContent = `${Math.round(rate.n * 1000 / rate.ms)} fps`; rate.n = rate.ms = 0; } } rate.el.hidden = !looks.count;
  if (!looks.auto || ms > 400 || mode !== 'playing') return;            // paused or in the background
  pace += (Math.min(ms, 50) - pace) * 0.03; paceN++;     // one long pause says nothing about how fast it usually goes
  slowFor = pace > 18.8 ? slowFor + ms : 0;
  easyFor = pace < 17.8 ? easyFor + ms : 0;
  if (paceN > 50 && slowFor > (pace > 27 ? 400 : 1500)) {
    if (!before) before = { level, pace }; const was = rising; rising = false;
    if (level < LEVELS.length - 1) { if (was) wait = Math.min(120000, wait * 2.5); setLevel(level + (pace > 27 && !was ? 2 : 1)); }       // a step up that didn't work out: longer before the next try
    else if (before.level < level && pace > before.pace * 0.9) { setLevel(before.level); paceN = -3600; }         // it made no difference, so something else is holding it up: have the good looks back
  } else if (easyFor > 3000) { before = null; if (rising && easyFor > 8000) { wait = 8000; rising = false; } better = level > 0 && easyFor > wait; }
}
// Changing the picture's size holds everything up for a moment, so it's only made better when nobody will notice: coming back from a
// menu, between rounds, or on respawning
function polish() { if (better) { setLevel(level - 1); rising = true; } }

const aimFov = () => Math.min(spec().zoom || 58, config.fov * 0.725);       // aiming always brings things closer, however narrow the view is set
// How big to draw it. Smaller than the screen, the canvas is stretched to fit. Bigger, the picture's shrunk on to a canvas of the usual
// size, which smooths it
function sizeUp() {
  const most = (R.most ||= gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)) / Math.max(ui.clientWidth, ui.clientHeight, 1), dpr = Math.min((looks.auto ? Math.min(devicePixelRatio || 1, 1.5) : devicePixelRatio || 1) * sharp, most), flat = dpr / Math.max(1, sharp), w = Math.round(ui.clientWidth * dpr), h = Math.round(ui.clientHeight * dpr), vw = Math.round(ui.clientWidth * flat), vh = Math.round(ui.clientHeight * flat);
  if (view.width !== vw || view.height !== vh) { view.width = vw; view.height = vh; paceN = easyFor = 0; pace = 16.7; }        // the canvas shrinks too: a big one is slow just to put on screen
  return { w, h, vw, vh };
}
// Where it's seen from, and the lens it's seen through
function camera({ w, h }) {
  const eye = eyePos(), s = gun.scope, ease = s * s * (3 - 2 * s), fov = lerp(config.fov, aimFov(), ease), aspect = w / h;
  const slim = lens => aspect > 1.5 ? lens : Math.atan(Math.tan(lens * Math.PI / 360) * 1.5 / aspect) * 360 / Math.PI;       // tall windows see more up and down, so the sides aren't lost
  const j = calm ? 0 : shake * 0.03 * (1 - ease);         // the scope picture never shakes away from where the bullet goes
  if (mode === 'dead') eye[1] -= Math.min(1.2, (clock - stats.end) * 2);
  let lens = fov + me.wide;
  if (onGun()) { gunEye().forEach((v, i) => { eye[i] = v; }); lens *= 1 - 0.45 * (me.zoom || 0); }
  else if (me.driving) {                                 // chase camera, pulled in if something is in the way
    const v = hypot(car.vx, car.vz), d = facing(me.yaw, me.pitch), back = d.map(k => -k), mid = [car.x, car.camY + 1.5, car.z];
    const far = Math.max(1.5, Math.min(6 + v * 0.05, rayWorld(mid, back, 9) - 0.4));
    for (let i = 0; i < 3; i++) eye[i] = mid[i] + back[i] * far;
    eye[1] = Math.max(eye[1], terrain(eye[0], eye[2]) + 0.4);
    lens = fov + v * 0.55;
  }
  const ship = shipView(), haze = W.haze; if (ship) { ship.eye.forEach((v, i) => { eye[i] = v; }); lens = ship.lens; W.haze *= 0.25; } W.haze /= looks.far;        // through the AC-130's camera, which sees further
  const cam = trs(...eye, (ship ? ship.yaw : aimYaw()) + Math.sin(clock * 61) * j, (ship ? ship.pitch : aimPitch()) + Math.sin(clock * 53) * j, mode === 'dead' ? Math.min(0.5, clock - stats.end) : calm || ship ? 0 : me.bank + me.lean + me.drunk * me.drunk * Math.sin(clock * 0.8) * 0.13);
  lens = slim(Math.min(lens, 125));
  const V = rigidInverse(cam), VP = mul(perspective(lens, aspect, 0.12, 1600), V), LP = lightMatrix(me.x, me.z), LP2 = looks.reach ? lightMatrix(me.x, me.z, looks.reach, 320) : null; sights.eye = eye; sights.lens = VP;
  Batch.eye = [...eye, Math.tan(lens * Math.PI / 360) / 0.767 * rough];
  return { eye, ease, aspect, slim, lens, ship, haze, cam, V, VP, LP, LP2, t: Math.tan(lens * Math.PI / 360) };
}
// The lists everything's put in, emptied, and a way to tell what can be seen
function lists({ eye, VP }) {
  const { still, moving, hands, glow, simple } = R;
  // What can be seen: the four sides of the view. Close things get slack, as their shadows can still reach in
  const sides = [[0, 1], [0, -1], [1, 1], [1, -1]].map(([i, q]) => { const p = [0, 4, 8, 12].map(k => VP[k + 3] + q * VP[k + i]), l = hypot(p[0], p[1], p[2]); return p.map(v => v / l); }), lost = THICK / W.haze;
  const inView = (x, y, z, r) => { const d = hypot(x - eye[0], z - eye[2]); if (d < 62) r += 7; else if (d - r > lost) return false; for (const p of sides) if (p[0] * x + p[1] * y + p[2] * z + p[3] < -r) return false; return true; };
  for (const l of [moving, hands, glow]) for (const k in l) l[k].n = 0;
  return { still, moving, hands, glow, simple, inView };
}
function render() {
  up(); keepPace();
  const F = sizeUp(); if (!F.w || !F.h) return;
  Object.assign(F, camera(F)); if (!restock(me.x, me.z)) detail(me.x, me.z);
  Object.assign(F, lists(F)); const { w, h, eye, aspect, slim, lens, ship, cam, V, moving, hands, glow } = F;
  drawScene(F);
  // The world's glow goes in first; the weapon's glow is drawn on its own pass.
  const worldGlow = {}; for (const k in glow) worldGlow[k] = glow[k].n;
  const armed = !ship && mode !== 'dead' && !me.driving && mpAlive();
  Object.assign(F, { worldGlow, armed }); if (armed && me.spread > 0.03) drawWings(F); if (hook && armed) drawRope(F);
  narrow = Math.tan(lerp(62, slim(62), 0.4) * Math.PI / 360) / Math.tan(lens * Math.PI / 360); gun.out = null; if (armed) { drawHands(cam, hands, glow); drawReticle(cam, glow, narrow); }
  for (const t of trails) if (t.own) drawShot(t, eye, glow, moving);        // your own beam comes out of the gun, wherever that's just been drawn
  for (const l of [moving, hands, glow]) for (const k in l) l[k].upload();
  const drawAll = l => { for (const k in l) if (!/Glass$/.test(k)) l[k].draw(); }, N = canvases(w, h);        // see-through glass comes later
  Object.assign(F, { drawAll, N });

  castShadows(F); Object.assign(F, lights(F)); Object.assign(F, painters(F)); bindPictures(F); reflections(F);
  const look = ship ? facing(ship.yaw, ship.pitch) : facing(aimYaw(), aimPitch());
  const lensVP = mul(perspective(lerp(62, slim(62), 0.4), aspect, 0.02, 10), V), drawn = armed && !scoped();
  Object.assign(F, { look, lensVP, drawn });
  const shafts = paintSolid(F); seeThrough(F); finishing(F, shafts); seeDouble(F.vw, F.vh);
  W.haze = F.haze;
}
function castShadows({ eye, LP, LP2, still, moving }) {
  gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true);
  gl.bindFramebuffer(gl.FRAMEBUFFER, R.fbo); gl.viewport(0, 0, SHADOW, SHADOW); gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.useProgram(R.shadow.p); gl.uniformMatrix4fv(R.shadow.u.VP, false, LP); gl.uniform3fv(R.shadow.u.eye, eye);
  for (const k in still) { still[k].shade(still[k].close || 0); }
  const near = onGun();                                  // the gun you're stood behind is too thin to shade itself cleanly up close
  for (const k in moving) if (!(near && /^(mount~\w+~gun|truck~\w+~mount)/.test(k)) && !/Glass$|Trim$|Dot$|Bit$|^rim|^eye~|~tiny~(ear|jaw|beak|hand|glove)/.test(k) && moving[k].n && moving[k].lands(LP)) moving[k].shade();       // eyes and other specks cast nothing you'd notice

  if (LP2) {                                             // further out, in less detail
    gl.bindFramebuffer(gl.FRAMEBUFFER, R.wide.on); gl.viewport(0, 0, R.wide.size, R.wide.size); gl.clear(gl.DEPTH_BUFFER_BIT); gl.uniformMatrix4fv(R.shadow.u.VP, false, LP2);
    for (const k in still) if (still[k].n) still[k].shade(still[k].cuts[SLICES * 2 + 1]);
    for (const k in moving) if (!/Glass$|Trim$|Dot$|Bit$|^rim|^eye~|~tiny~(ear|jaw|beak|hand|glove)/.test(k) && moving[k].n && moving[k].lands(LP2)) moving[k].shade();
  }
}
// What lights the scene besides the sun
function lights({ eye }) {
  const side = [Math.cos(me.yaw), -Math.sin(me.yaw)], fw = facing(me.yaw, me.pitch), away = saber.state !== 'held' && me.arms.Thrown.id === 'saber';
  const lit = away ? [saber.x, saber.y, saber.z, 1.1] : [eye[0] - side[0] * 0.5 + fw[0] * 0.6, eye[1] - 0.1, eye[2] - side[1] * 0.5 + fw[2] * 0.6, 0];
  // Whichever effects matter most from here borrow the lights that aren't in use, and light up the ground around them
  const lc = [...W.saber, 1, 0.75, 0.4]; glims.sort((a, b) => b[3] / (9 + (b[0] - me.x) ** 2 + (b[2] - me.z) ** 2) - a[3] / (9 + (a[0] - me.x) ** 2 + (a[2] - me.z) ** 2));
  const beam = car && [car.x + Math.sin(car.yaw) * 4.2, car.y + 1, car.z + Math.cos(car.yaw) * 4.2, 0.28], lamps = [...lit, ...(me.driving ? beam : [eye[0] + fw[0], eye[1], eye[2] + fw[2], flash * 1.6])];
  for (const i of [away ? -1 : 0, me.driving || flash > 0.05 ? -1 : 1]) { const q = i < 0 ? null : glims.shift(); if (q) { for (let j = 0; j < 4; j++) lamps[i * 4 + j] = q[j]; for (let j = 0; j < 3; j++) lc[i * 3 + j] = q[4][j]; } }
  for (let i = 2; i < looks.lamps; i++) { const q = glims.shift(); lamps.push(...(q ? q.slice(0, 4) : [0, 0, 0, 0])); lc.push(...(q ? q[4] : [0, 0, 0])); }
  glims.length = 0; const lanterns = looks.lanterns ? lanternsNear(eye[0], eye[2]) : null;
  return { lamps, lc, lanterns };
}
// Ways to set a program up with everything it might ask for, and to draw the ground and the sky
function painters({ eye, VP, LP, LP2, N, lamps, lc, lanterns }) {
  const air = u => { gl.uniform3fv(u.fog, W.fog); gl.uniform3fv(u.hor, W.hor); gl.uniform3fv(u.zen, W.zen); gl.uniform3fv(u.sun, W.sun); gl.uniform3fv(u.sunlight, W.sunlight); gl.uniform1f(u.haze, W.haze); };
  const use = ({ p, u }, VP1 = VP, eye1 = eye, mirror = R.roundOf === W ? 1 : 0) => {
    gl.useProgram(p); gl.uniform1i(u.sm, 0); gl.uniform1i(u.roads, 1); gl.uniform1i(u.grains, 2); gl.uniform1i(u.skins, 3); gl.uniform1i(u.around, 4); gl.uniform1i(u.lands, 5); gl.uniform1i(u.before, 6); gl.uniform1i(u.beforeFar, 7); gl.uniform1i(u.bare, 8); gl.uniform1i(u.sm2, 9); if (LP2) gl.uniformMatrix4fv(u.LP2, false, LP2); if (u.was) { gl.uniformMatrix4fv(u.was, false, N.was || VP); gl.uniform1f(u.had, mirror && N.was ? 1 : 0); } gl.uniform3fv(u.pave, W.ground); gl.uniform1f(u.mirror, mirror); gl.uniform4fv(u.how, R.how); gl.uniform2f(u.road, W.roads.size, ROAD);
    air(u); gl.uniform1f(u.now, clock); gl.uniform1f(u.mist, W.mist); gl.uniform3fv(u.low, W.low); gl.uniform3fv(u.high, W.high);
    gl.uniform3fv(u.rock, W.B.rock); gl.uniform3fv(u.alt, W.alt); gl.uniform3fv(u.bounce, W.B.bounce); gl.uniform1f(u.grain, W.B.grain); gl.uniform1f(u.wet, W.wet); gl.uniform2f(u.tops, ...W.tops); gl.uniform3fv(u.crags, W.crag); { const p = volcano(); if (p) { gl.uniform4f(u.cone, p.x, p.z, p.r, p.crater); gl.uniform4f(u.vent, p.lake ??= terrain(p.x, p.z), p.p, fury, p.run); } else gl.uniform4f(u.cone, 0, 0, 0, 0); } gl.uniform4f(u.city, W.city ? W.city.every : 0, W.city ? W.city.half : 0, W.mix ? -CORNERS.city : W.arena, W.stars > 0.3 ? 0.45 : W.stars > 0 ? 0.25 : 0.05);
    gl.uniformMatrix4fv(u.VP, false, VP1); gl.uniformMatrix4fv(u.LP, false, LP); gl.uniform3fv(u.eye, eye1);
    gl.uniform4fv(u.lp, lamps); gl.uniform3fv(u.lc, lc); if (lanterns && u.posts) { gl.uniform4fv(u.posts, lanterns.posts); gl.uniform3fv(u.shines, lanterns.shines); }
  };
  const ground = (from, look, reach, slack) => {
    Batch.oneSided(false); [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1], [...W.ground, 0]].forEach((q, i) => gl.vertexAttrib4f(2 + i, ...q));
    for (const c of R.chunks) {
      const x = c.mx - from[0], z = c.mz - from[2];
      if (x * look[0] + z * look[2] < -slack || x * x + z * z > reach * reach) continue;       // behind you, or lost in the haze
      const near = c.near && c.d < 90 * finer(), l = R.lod[near ? 0 : 1];
      gl.bindVertexArray((near ? c.near : c.far).vao); gl.drawElements(gl.TRIANGLES, l.count, gl.UNSIGNED_SHORT, 0);
    }
  };
  const heavens = (inv, kx, ky) => {
    gl.useProgram(R.sky.p); gl.depthFunc(gl.LEQUAL); gl.bindVertexArray(R.empty); Batch.oneSided(false);
    gl.uniformMatrix4fv(R.sky.u.inv, false, inv); gl.uniform2f(R.sky.u.k, kx, ky); gl.uniform1f(R.sky.u.t, clock);
    air(R.sky.u); gl.uniform1i(R.sky.u.grains, 2); gl.uniform1f(R.sky.u.clouds, W.clouds); gl.uniform3fv(R.sky.u.aurora, W.aurora); gl.uniform1f(R.sky.u.stars, W.stars);
    gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthFunc(gl.LESS);
  };
  return { air, use, ground, heavens };
}
function bindPictures({ N }) {
  gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, R.wide.x); gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, R.depth); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, N.far || null); gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, N.flat);
  gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, R.landTex); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D_ARRAY, R.skins); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, R.grains); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, R.roadTex); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, R.depth);
}
// The surroundings, for shiny things to reflect
function reflections({ use, ground, heavens }) {
  // One side each frame. All of them at once on the first frame of a map
  const lookRound = i => {
    const F = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]][i], U = i === 2 ? [0, 0, 1] : i === 3 ? [0, 0, -1] : [0, -1, 0], S = [F[1] * U[2] - F[2] * U[1], F[2] * U[0] - F[0] * U[2], F[0] * U[1] - F[1] * U[0]];
    const p = R.roundAt = i && R.roundAt || [me.driving ? car.x : me.x, (me.driving ? car.y : me.y) + 1.3, me.driving ? car.z : me.z], C = new Float32Array([...S, 0, ...U, 0, -F[0], -F[1], -F[2], 0, ...p, 1]), Q = mul(perspective(90, 1, 0.3, 1600), rigidInverse(C)), to = R.around[1];
    gl.bindFramebuffer(gl.FRAMEBUFFER, R.roundFbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, to, 0); gl.viewport(0, 0, ROUND, ROUND); gl.clear(gl.DEPTH_BUFFER_BIT);
    const flat = i === 2 || i === 3, yaw = Math.atan2(F[0], F[2]);
    use(R.main, Q, p, 0); if (i !== 3) { drawStill(yaw, flat ? Math.PI : 0.9, false, Q); if (!flat) drawStill(yaw, 0.9, true); }
    if (i !== 2) { use(W.city ? R.city : R.land, Q, p, 0); ground(p, flat ? [0, 0, 0] : F, flat ? 60 : 300, 34); }
    heavens(C, 1, 1);
  };
  gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_CUBE_MAP, R.around[0]); gl.activeTexture(gl.TEXTURE0);
  const swapRound = () => { gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_CUBE_MAP, R.around[1]); gl.generateMipmap(gl.TEXTURE_CUBE_MAP); gl.activeTexture(gl.TEXTURE0); R.around.reverse(); R.roundOf = W; R.face = 0; };
  // Nothing in the reflections moves, so they only need doing again once you have
  if (R.roundOf !== W) { for (let i = 0; i < 6; i++) lookRound(i); swapRound(); } else if (fancy > 1 && (looks.mirror > 1 || (R.turn = (R.turn || 0) + 1) % 3 === 0) && (R.face || hypot((me.driving ? car.x : me.x) - R.roundAt[0], (me.driving ? car.z : me.z) - R.roundAt[2], (me.driving ? car.y : me.y) + 1.3 - R.roundAt[1]) > 1)) { lookRound(R.face++); if (R.face === 6) swapRound(); }
}
// Solid things first, then the ground, then the sky, so nothing that's covered up gets painted
function paintSolid({ w, h, eye, aspect, cam, VP, moving, hands, N, t, use, ground, heavens, look, drawn, lensVP, drawAll }) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, N.scene); gl.viewport(0, 0, w, h); gl.clear(gl.DEPTH_BUFFER_BIT);
  use(R.main);
  const reach = THICK / W.haze + 30;
  const way = Math.atan2(look[0], look[2]), wide = Math.abs(look[1]) > 0.75 ? Math.PI : Math.atan(t * aspect * (1 + Math.abs(look[1]))) + Math.abs(me.bank) * 0.7;
  if (drawn) {                                           // the weapon goes first, in a sliver of depth of its own: it never clips into walls, and nothing behind it needs painting
    gl.uniformMatrix4fv(R.main.u.VP, false, lensVP); gl.depthRange(0, 0.02); drawAll(hands); gl.depthRange(0, 1); gl.uniformMatrix4fv(R.main.u.VP, false, VP);
  }
  drawAll(moving); drawStill(way, wide, false, VP); drawStill(way, wide, true); if (fancy) { lawn(eye[0], eye[2]); for (const b of R.lawn.sets) b.draw(); } use(W.city ? R.city : R.land);
  R.chunks.sort((a, b) => a.d - b.d); ground(eye, look, reach, 34); heavens(cam, t * aspect, t);
  const nooks = looks.nooks && fancy > 1 && N.nook, shafts = looks.shafts && fancy > 1 && N.nook; if (nooks || shafts || N.far && (looks.mirror > 2 || N.other)) measure(N); if (nooks) shadeNooks(N, t, aspect);
  gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, R.landTex); gl.activeTexture(gl.TEXTURE0); gl.bindFramebuffer(gl.FRAMEBUFFER, N.scene); gl.viewport(0, 0, w, h);
  return shafts;
}
function seeThrough({ h, eye, ship, VP, moving, glow, worldGlow, t, air, use, drawn, lensVP }) {                                // the dome, the sign, car windows, dust in the air and everything that glows
  gl.enable(gl.BLEND); gl.depthMask(false);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  if (!ship) { const u = R.dome.u; gl.useProgram(R.dome.p); gl.uniformMatrix4fv(u.VP, false, VP); gl.uniform3fv(u.eye, eye); air(u); gl.uniform3f(u.size, W.dome.r, W.dome.h, R.dome.tall); gl.bindVertexArray(R.dome.vao); gl.drawArrays(gl.TRIANGLES, 0, R.dome.count); }
  gl.useProgram(R.sign.p); gl.bindVertexArray(R.quadVao); gl.bindTexture(gl.TEXTURE_2D, R.signTex); gl.uniform1i(R.sign.u.tx, 0);
  gl.uniformMatrix4fv(R.sign.u.VP, false, VP); air(R.sign.u); gl.uniform3fv(R.sign.u.eye, eye);
  gl.uniform4f(R.sign.u.rect, 0, terrain(0, W.sign) + 3.55, 22, 6.875); gl.uniform1f(R.sign.u.z, W.sign + 0.83); gl.drawArrays(gl.TRIANGLES, 0, 6);
  gl.bindTexture(gl.TEXTURE_2D, R.depth); use(R.main); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); for (const k in moving) if (/Glass$/.test(k)) moving[k].draw();        // car windows
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); Batch.oneSided(false);
  gl.useProgram(R.motes.p); gl.bindVertexArray(R.moteVao); gl.uniformMatrix4fv(R.motes.u.VP, false, VP); gl.uniform3fv(R.motes.u.eye, eye);
  gl.uniform1f(R.motes.u.t, clock); gl.uniform1f(R.motes.u.wind, W.wind); gl.uniform1f(R.motes.u.fall, W.B.motes[2]); gl.uniform3fv(R.motes.u.color, W.B.motes[1]); gl.uniform1f(R.motes.u.size, h * 0.035 / Math.min(1, t * 1.2)); gl.drawArrays(gl.POINTS, 0, Math.min(2600, W.motes * looks.dust | 0));

  const glowPass = own => {                              // own: what drawHands added, otherwise the world's
    Batch.allow = false; use(R.glowing); if (own) gl.uniformMatrix4fv(R.glowing.u.VP, false, lensVP); gl.blendFunc(gl.ONE, gl.ONE);
    for (const k in glow) glow[k].range(own ? worldGlow[k] : 0, own ? glow[k].n : worldGlow[k]);
    Batch.allow = true;
  };
  gl.bindTexture(gl.TEXTURE_2D, R.depth);
  glowPass(false);
  if (drawn) { gl.depthRange(0, 0.02); glowPass(true); gl.depthRange(0, 1); }
  gl.depthMask(true); gl.disable(gl.BLEND);
}
function finishing({ eye, ease, aspect, ship, cam, VP, LP, LP2, N, t, look }, shafts) {
  Batch.oneSided(false); const p = [0, 1, 3].map(k => VP[k] * W.sun[0] + VP[k + 4] * W.sun[1] + VP[k + 8] * W.sun[2]), x = p[0] / p[2] / 2 + 0.5, y = p[1] / p[2] / 2 + 0.5, k = clamp(1.5 - Math.max(Math.abs(x - 0.5), Math.abs(y - 0.5)) * 1.4, 0, 1); const air = looks.shafts > 1 && !ship, lens2 = { cam, eye, t, aspect, LP, LP2, was: N.was, aim: ship ? 0 : ease, at: looks.focus && ease > 0.05 ? Math.min(250, rayWorld(eye, look, 250)) : 0 };
  finish(N, fancy ? 0.075 * looks.glow : 0, shafts && (air || p[2] > 0 && k > 0) ? [x, y, air ? 1 : 0.34 * k] : null, lens2); N.was = VP;
}

// Double vision: a copy of the picture that drifts about on top of the real one
const ghost = $.ghost.getContext('2d', { alpha: false });
function seeDouble(w, h) {
  const k = clamp((me.drunk - 0.08) * 1.3, 0, 1);
  $.ghost.hidden = k <= 0 || mode === 'dead';
  if ($.ghost.hidden) return;
  const gw = w >> 1, gh = h >> 1; if ($.ghost.width !== gw || $.ghost.height !== gh) { $.ghost.width = gw; $.ghost.height = gh; }
  ghost.drawImage(view, 0, 0, gw, gh);
  const x = calm ? 1 : Math.sin(clock * 0.7), y = calm ? 0 : Math.sin(clock * 1.1);
  $.ghost.style.opacity = 0.42 * k; $.ghost.style.transform = `translate(${x * 3.2 * k}%, ${y * 1.2 * k}%) scale(${1 + 0.03 * k})`;
}
