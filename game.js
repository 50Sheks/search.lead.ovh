/* Grimsby's Finest Search Engine: a small first-person shooter in plain WebGL2, no libraries. */
(() => {
  'use strict';
  const hypot = (a, b = 0, c = 0, d = 0) => Math.sqrt(a * a + b * b + c * c + d * d);        // many times quicker than Math.hypot

  /* ---------- Settings (also live at window.snearch.config) ---------- */
  const config = {
    sensitivity: 0.0022,       // radians turned per count from the mouse. The pause menu sets this and the volume, and remembers them
    fov: 80, scopeFov: 17,     // degrees
    scopeTime: 0.15,           // seconds to raise the scope
    quickWindow: 0.32,         // fire this soon after the scope is up = quickscope
    boltTime: 0.6, reloadTime: 1.6, magazine: 5,
    reloadPace: 0.5,           // every reload takes this much of its listed time
    glide: 1,                  // camera banking, look inertia and speed zoom; 0 turns it all off
    walk: 11, sprint: 19, jump: 7.5,
    hop: 7.6,                        // the second jump, in mid-air
    wallTime: 1.7, wallSpeed: 21, wallKick: 8.5,   // running along walls: how long, how fast, and how hard you leap off
    reach: 2.35,                     // the highest ledge you can pull yourself up on to, from your feet
    slideSpeed: 29, slideTime: 0.7,   // the slide starts this fast and eases back to a sprint
    saberSpeed: 30, saberTime: 0.65,
    topSpeed: 45, engine: 15.5, carJump: 8.5, flipTime: 0.52,   // cars; m/s, m/s^2, m/s, seconds per flip (each model scales the first two)
    carWeight: 1,                        // heavier cars build up a slide, and swing out of one, more slowly
    drift: 1,                            // how far the cars hang their tails out: 0 = on rails, 1 = drifty, 1.3 = daft
    nitrous: 1,                          // how hard the nitrous shoves: 0 takes it out
    camber: { tuner: [5, 1.5], muscle: [5, 1.5], super: [1, 1], rally: [0.5, 0.5] },      // degrees the wheels lean in at the top, front and rear
    angleKit: 1.25,                      // tuners and muscle cars only: how much tighter they turn than on a standard steering rack. 1 takes the kit off
    carHealth: 1,                        // how tough vehicles are (a multiple)
    temper: 0.75,                        // how often enemies attack once they are after you: 1 is relentless
    pressure: 0.7,                       // how keen the map is to keep something on your tail: 0 leaves herds to wander, 2 is relentless
    enemyPace: 0.68,                     // how fast enemies get about on foot (a multiple)
    snipers: 2,                          // most enemy snipers on the map at any one time
    sight: 0.8, escape: 9, forget: 1,   // how far enemies notice you (a multiple), metres beyond that to shake them off, and for how many seconds
    hook: { range: 60, speed: 38, charges: 2, recharge: 4 },      // grappling hook: metres, m/s, how many you can store, seconds to win one back
    points: 0.4, combo: 3,               // everything that earns points is multiplied by the first; quick kills multiply it again, up to the second
    fog: 1,                              // how close the fog comes in (a multiple): 0.5 lets you see twice as far, and costs more to draw
    volume: 0.5
  };
  window.snearch = { config };

  const TAU = Math.PI * 2;
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ================= Page furniture ================= */
  const ui = document.createElement('div');
  ui.id = 'game';
  ui.hidden = true;
  ui.innerHTML = `
<style>
  #game { position: fixed; inset: 0; z-index: 2147483600; overflow: hidden; background: #16243d; color: #f2f7ff;
    font-family: "Segoe UI", system-ui, sans-serif; user-select: none; cursor: crosshair; }
  #game[hidden], #game [hidden] { display: none !important; }
  #game > canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
  #game .layer { position: absolute; inset: 0; pointer-events: none; }
  /* Text and displays grow and shrink with the window (see fit) */
  #game .fit { left: var(--left, 0); right: auto; bottom: auto; width: calc(var(--across, 100%) / var(--k, 1)); height: calc(100% / var(--k, 1)); transform: scale(var(--k, 1)); transform-origin: 0 0; }
  #game .panel.fit { left: 0; width: calc(100% / var(--k, 1)); box-sizing: border-box; }
  #game .panel:has([data-id=fov]:active) { background: rgb(12 22 42 / .25); text-shadow: 0 1px 4px #0b1526; }        /* see what the slider does */
  #game .corner { position: absolute; text-shadow: 0 1px 4px #0b1526; }
  #game .num { font-size: 34px; font-weight: 600; line-height: 1.1; font-variant-numeric: tabular-nums; }
  #game .small { font-size: 15px; }
  #game .tag { width: fit-content; padding: 3px 9px; border-radius: 6px; background: rgb(8 18 38 / .6); }
  #game .tag:empty { display: none; }
  #game .bar { width: 220px; height: 10px; margin-top: 8px; border-radius: 5px; background: rgb(8 18 38 / .55); overflow: hidden; }
  #game .bar i { display: block; height: 100%; width: 100%; background: #f2f7ff; transform-origin: left; }
  #game .rounds { display: flex; gap: 5px; justify-content: flex-end; margin-top: 8px; }
  #game .rounds i { width: 7px; height: 22px; border-radius: 4px 4px 1px 1px; background: #ffb45e; }
  #game .rounds i.spent { background: rgb(8 18 38 / .55); }
  #game .aim { position: absolute; left: 50%; top: 50%; width: 5px; height: 5px; margin: -2.5px; border-radius: 50%; background: #fff; box-shadow: 0 0 3px #000; }
  #game .hit { position: absolute; left: 50%; top: 50%; width: 52px; height: 52px; margin: -26px; opacity: 0; color: #fff; overflow: visible; }
  #game .hit path { fill: none; stroke: currentColor; stroke-width: 3; stroke-linecap: round; } #game .hit path:first-child { stroke: rgb(5 8 14 / .75); stroke-width: 6; }
  /* The scope: a clear picture 92% of the window's height across, a slim housing, and everything outside it out of focus */
  #game .scope { animation: g-scope .13s cubic-bezier(.2, .8, .3, 1); }
  #game .scope div { position: absolute; inset: 0; }
  #game .scope .blur { background: rgb(6 9 14 / .3); -webkit-backdrop-filter: blur(16px) saturate(.85); backdrop-filter: blur(16px) saturate(.85);
    -webkit-mask: radial-gradient(circle at center, transparent 45.8vmin, #000 46.4vmin); mask: radial-gradient(circle at center, transparent 45.8vmin, #000 46.4vmin); }
  #game .scope .body { background: radial-gradient(circle at center, transparent 45.9vmin, #04060a 46.2vmin, #1b2028 46.9vmin, #0b0e13 47.6vmin, rgb(6 8 12 / .85) 48.4vmin, rgb(6 8 12 / .35) 50.5vmin, transparent 54vmin); }
  #game .scope .body::before, #game .scope .body::after { content: ''; position: absolute; background: #0b0e13; border-radius: 1.2vmin; filter: blur(.7vmin); }
  #game .scope .body::before { left: calc(50% + 47.5vmin); top: calc(50% - 7vmin); width: 9vmin; height: 14vmin; }
  #game .scope .body::after { left: calc(50% - 53vmin); top: calc(50% - 5vmin); width: 6vmin; height: 10vmin; }
  #game .scope .shade { background: radial-gradient(circle at calc(50% + var(--sx, 0) * 1vmin) calc(50% + var(--sy, 0) * 1vmin), transparent 36vmin, rgb(3 5 9 / .28) 42vmin, rgb(3 5 9 / .8) 46.5vmin); -webkit-mask: radial-gradient(circle at center, #000 46vmin, transparent 46.4vmin); mask: radial-gradient(circle at center, #000 46vmin, transparent 46.4vmin); }
  #game .scope .glass { background: linear-gradient(200deg, rgb(150 190 255 / .1), transparent 28% 76%, rgb(190 150 255 / .06)); -webkit-mask: radial-gradient(circle at center, #000 46vmin, transparent 46.4vmin); mask: radial-gradient(circle at center, #000 46vmin, transparent 46.4vmin); }
  #game .scope svg { position: absolute; left: 50%; top: 50%; width: 92vmin; height: 92vmin; transform: translate(-50%, -50%); }
  @keyframes g-scope { from { transform: scale(1.22); opacity: .2; } }
  #game .pops { position: absolute; left: 0; right: 0; top: 60%; display: flex; flex-direction: column; align-items: center; gap: 2px; }
  #game .pops b { font-size: 21px; font-weight: 600; text-shadow: 0 1px 5px #0b1526; animation: g-pop 1.5s both; }
  #game .pops b.gold { color: #ffc861; font-size: 28px; }
  #game .pops b.green { color: var(--saber); }
  #game .banner { position: absolute; left: 0; right: 0; top: 20%; text-align: center; font-size: clamp(28px, 5vw, 56px); font-weight: 600; text-shadow: 0 2px 14px #0b1526; }
  #game .banner small { display: block; font-size: 18px; font-weight: 400; margin-top: 6px; }
  #game .prompt { position: absolute; left: 0; right: 0; bottom: 15%; text-align: center; font-size: 20px; font-weight: 600; text-shadow: 0 1px 5px #0b1526; }
  #game .camo { background: radial-gradient(circle, transparent 40%, rgb(60 190 150 / .38)); }
  #game .hurt { background: radial-gradient(circle, transparent 45%, rgb(190 30 40 / .75)); opacity: 0; }
  #game .edge { background: radial-gradient(ellipse 78% 82%, transparent 55%, rgb(5 8 20 / .42) 115%); }
  #game .aura { background: radial-gradient(circle, transparent 42%, currentColor 130%); opacity: 0; }
  #game .splat { position: absolute; background: radial-gradient(circle at 40% 35%, var(--splat1, #fff), var(--splat2, #dbe7f7) 75%); animation: g-slide 2.4s ease-in both; }
  #game .panel { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: safe center; gap: 18px; overflow: auto;
    padding: 24px; text-align: center; background: rgb(12 22 42 / .8); cursor: default; }
  #game .brief { display: grid; gap: 4px; max-width: 64ch; font-size: 14px; line-height: 1.5; color: #d5e2f5; }
  #game .brief b { color: #ffc861; font-weight: 600; }
  #game .panel h2 { overflow-wrap: anywhere; max-width: 100%; margin: 0; font-size: clamp(22px, 2.6vw, 32px); font-weight: 600; color: #8fbdf5; }
  #game .panel p { margin: 0; line-height: 1.5; font-size: 15px; max-width: 80ch; }
  #game .panel dl { display: grid; grid-template-columns: repeat(3, auto auto); gap: 8px 14px; margin: 0; text-align: left; font-size: 15px; }
  @media (max-width: 900px) { #game .panel dl { grid-template-columns: repeat(2, auto auto); } } @media (max-width: 560px) { #game .panel dl { grid-template-columns: auto auto; } }
  #game .panel dt { font-weight: 600; text-align: right; padding-left: 14px; }
  #game .panel dd { margin: 0; color: #d5e2f5; }
  #game .set:not([hidden]) ~ dl { order: 1; margin-top: 10px; }        /* paused: settings and buttons first, keys after */
  #game .set[hidden] { display: none; }
  #game .set { display: grid; grid-template-columns: auto minmax(120px, 340px) auto; gap: 14px 18px; align-items: center; text-align: left; font-size: 17px; }
  #game .set label { font-weight: 600; text-align: right; } #game .set > span { white-space: nowrap; font-variant-numeric: tabular-nums; } #game .set small { font-size: 14px; line-height: 1.35; color: #d5e2f5; }
  #game .set input[type=range] { width: 100%; margin: 0; accent-color: #ff8a3c; cursor: pointer; }
  #game .set input[type=number] { width: 6.2em; padding: 7px 9px; border: 1px solid #8fa6c8; border-radius: 6px; background: #f2f7ff; color: #14203a; font: inherit; font-variant-numeric: tabular-nums; user-select: text; }
  #game .set input:focus-visible { outline: 3px solid #fff; outline-offset: 2px; } #game .set input:invalid { border-color: #ff6a5a; box-shadow: 0 0 0 2px #ff6a5a; }
  #game .final span { display: block; font-size: 17px; color: #d5e2f5; }
  #game .final b { font-size: clamp(56px, 10vw, 112px); line-height: 1.05; font-weight: 700; color: #ffc861; font-variant-numeric: tabular-nums; }
  #game .cabinet { display: flex; flex-wrap: wrap; justify-content: center; gap: 12px 16px; max-width: 900px; }
  #game .cabinet div { width: 92px; font-size: 13px; line-height: 1.25; } #game .cabinet svg { width: 50px; height: 50px; display: block; margin: 0 auto 4px; } #game .cabinet b { color: #ffc861; }
  #game .medals { position: absolute; left: 0; right: 0; top: 33%; display: flex; justify-content: center; gap: 18px; }
  #game .medals div { width: 112px; text-align: center; font-size: 15px; font-weight: 700; line-height: 1.2; text-shadow: 0 1px 5px #0b1526, 0 0 2px #0b1526; animation: g-medal 2.3s both; }
  #game .medals svg { width: 62px; height: 62px; display: block; margin: 0 auto 3px; filter: drop-shadow(0 2px 5px rgb(5 10 25 / .7)); }
  #game .medals small { display: block; font-size: 13px; font-weight: 600; color: #ffc861; }
  @keyframes g-medal { 0% { opacity: 0; transform: scale(2.4); } 8% { opacity: 1; transform: scale(.9); } 13% { transform: none; } 82% { opacity: 1; transform: none; } 100% { opacity: 0; transform: translateY(-14px); } }
  @media (prefers-reduced-motion: reduce) { #game .medals div { animation-name: g-still; } } @keyframes g-still { 0%, 85% { opacity: 1; } 100% { opacity: 0; } }
  #game .btns { display: flex; gap: 14px; flex-wrap: wrap; justify-content: center; }
  #game button { padding: 12px 30px; border: 0; border-radius: 8px; font: inherit; font-size: 17px; font-weight: 600; cursor: pointer; background: #ff8a3c; color: #1c1206; }
  #game button.plain { background: #dbe6f7; color: #1c2636; }
  #game button:hover { filter: brightness(1.1); }
  #game button:disabled { opacity: .5; filter: none; cursor: default; }
  #game button:focus-visible { outline: 3px solid #fff; outline-offset: 3px; }
  @keyframes g-pop { 0% { opacity: 0; transform: translateY(10px) scale(1.3); } 12% { opacity: 1; transform: none; } 70% { opacity: 1; } 100% { opacity: 0; transform: translateY(-16px); } }
  @keyframes g-slide { 0% { opacity: 1; transform: scale(.5); } 5% { transform: scale(1); } 40% { opacity: .95; } 100% { opacity: 0; transform: translateY(26vh) scale(.9, 1.25); } }
</style>
<canvas></canvas>
<canvas data-id="ghost" style="pointer-events:none" hidden></canvas>
<div class="layer edge"></div><div class="layer hurt" data-id="hurt"></div><div class="layer aura" data-id="aura"></div><div class="layer camo" data-id="camo" hidden></div>
<div class="layer scope" data-id="scope" hidden>
  <div class="blur"></div><div class="glass"></div><div class="shade" data-id="shade"></div><div class="body"></div>
  <svg viewBox="-100 -100 200 200" fill="none" stroke="#05080d">
    <path stroke-width="1.7" d="M-99 0H-52M52 0H99M0 52V99"/><path stroke-width=".32" d="M-52 0H-3M3 0H52M0-99V-3M0 3V52"/>
    <path stroke-width=".4" d="M-40-2V2M-30-2V2M-20-2V2M-10-2V2M10-2V2M20-2V2M30-2V2M40-2V2M-35-1V1M-25-1V1M-15-1V1M-5-1V1M5-1V1M15-1V1M25-1V1M35-1V1M-6 10H6M-5 20H5M-4 30H4M-3 40H3M-2-10H2M-2-20H2M-2 5H2M-2 15H2M-2 25H2M-2 35H2"/>
    <g fill="#05080d" stroke="none" font-size="3.4" font-family="Segoe UI, Arial, sans-serif"><text x="7.5" y="11.2">1</text><text x="6.5" y="21.2">2</text><text x="5.5" y="31.2">3</text><text x="4.5" y="41.2">4</text></g>
    <path stroke="#ff4a35" stroke-width=".5" d="M-3 0H-1.1M1.1 0H3M0 1.1V3M0-3V-1.1"/><circle r=".42" fill="#ff4a35" stroke="none"/>
    <circle data-id="ring" r="30" stroke="#ffc861" stroke-width="1.6" pathLength="1" stroke-dasharray="1" transform="rotate(-90)"/>
  </svg>
</div>
<div class="layer" data-id="splats"></div>
<div class="layer fit" data-id="hud">
  <div class="aim" data-id="aim"></div><svg class="hit" data-id="hit" viewBox="-26 -26 52 52"><path d="M-8-8-18-18M8-8 18-18M-8 8-18 18M8 8 18 18"/><path d="M-8-8-18-18M8-8 18-18M-8 8-18 18M8 8 18 18"/></svg>
  <div class="corner" style="left:24px;top:20px"><div class="num" data-id="cash" style="color:#ffc861">0</div><div class="small" data-id="score"></div><div class="small" data-id="wave"></div></div>
  <canvas data-id="radar" width="220" height="220" style="position:absolute;right:24px;top:20px;width:110px;height:110px"></canvas>
  <div class="corner" style="left:24px;bottom:22px"><div class="small tag" data-id="vice" style="font-weight:600;color:#ffc861;margin-bottom:4px"></div><div class="small tag" data-id="stash" style="margin-bottom:6px"></div><div class="num" data-id="hp">100</div><div class="bar"><i data-id="hpbar"></i></div></div>
  <div class="corner" style="right:24px;bottom:22px;text-align:right"><div class="small tag" data-id="hook" style="margin:0 0 6px auto"></div><div class="small tag" data-id="saber" style="margin-left:auto"></div><div class="rounds" data-id="rounds"></div><div class="small tag" data-id="fx" style="margin:6px 0 0 auto;font-weight:600"></div><div class="small tag" data-id="gun" style="margin:6px 0 0 auto"></div><div class="bar" data-id="carbox" style="margin:8px 0 0 auto" hidden><i data-id="carbar"></i></div><div data-id="boostbox" style="margin-top:8px" hidden><div class="small tag" data-id="boost" style="margin-left:auto"></div><div class="bar" style="margin:4px 0 0 auto"><i data-id="boostbar"></i></div></div><div data-id="nosbox" style="margin-top:8px" hidden><div class="small tag" data-id="nos" style="margin-left:auto"></div><div class="bar" style="margin:4px 0 0 auto"><i data-id="nosbar"></i></div></div></div>
  <canvas data-id="wheel" width="1040" height="1040" style="position:absolute;left:50%;top:50%;width:520px;height:520px;transform:translate(-50%,-50%)" hidden></canvas>
  <div data-id="boss" style="position:absolute;left:50%;top:22px;width:min(460px,44vw);transform:translateX(-50%);text-align:center" hidden><div class="small tag" data-id="bossname" style="margin:0 auto;font-weight:600"></div><div class="bar" style="width:100%;height:14px;border-radius:7px"><i data-id="bossbar" style="background:#ff6b5e"></i></div></div>
  <div class="banner" data-id="banner"></div>
  <div class="prompt" data-id="prompt"></div>
  <div class="medals" data-id="medals"></div>
  <div class="pops" data-id="pops"></div>
</div>
<div class="panel fit" data-id="panel" hidden>
  <h2 data-id="ptitle"></h2><div class="final" data-id="final" hidden><span>Final score</span><b data-id="total"></b><span data-id="record"></span></div><div class="cabinet" data-id="cabinet" hidden></div><p data-id="ptext"></p><div class="brief" data-id="brief"></div>
  <div class="set" data-id="set" hidden>
    <label for="g-sens">Sensitivity</label><input id="g-sens" data-id="sens" type="range" min="0" max="1000"><span><input data-id="cm" type="number" min="1" max="1000" step="any" aria-label="Centimetres for a full turn"> cm/360</span>
    <label for="g-dpi">Mouse DPI</label><small data-id="rawnote"></small><span><input id="g-dpi" data-id="dpi" type="number" min="50" max="50000" step="any"> DPI</span>
    <label for="g-fov">Field of view</label><input id="g-fov" data-id="fov" type="range" min="70" max="125"><span data-id="fovnote"></span>
    <label for="g-vol">Volume</label><input id="g-vol" data-id="vol" type="range" min="0" max="100"><span data-id="volnote"></span>
  </div>
  <dl data-id="keys">
    <dt>W A S D</dt><dd>Move</dd>
    <dt>Shift</dt><dd>Sprint</dd>
    <dt>Space</dt><dd>Jump, double jump</dd>
    <dt>Jump at a wall</dt><dd>Wall run or climb</dd>
    <dt>C</dt><dd>Slide</dd>
    <dt>Left click</dt><dd>Fire</dd>
    <dt>Right click</dt><dd>Aim</dd>
    <dt>R</dt><dd>Reload</dd>
    <dt>Tab or 1-7</dt><dd>Weapons</dd>
    <dt>Q</dt><dd>Grappling hook</dd>
    <dt>F</dt><dd>Throw lightsaber</dd>
    <dt>E</dt><dd>Use, buy, get in or out</dd>
    <dt>T</dt><dd>Re-roll effect (upgrade machine)</dd>
    <dt>V</dt><dd>Smoke</dd>
    <dt>B</dt><dd>Drink</dd>
    <dt>M</dt><dd>Mute</dd>
    <dt>Shift in car</dt><dd>Nitrous</dd>
    <dt>C in car</dt><dd>Handbrake</dd>
    <dt>Space in car</dt><dd>Kickflip</dd>
  </dl>
  <div class="btns"><button data-id="go"></button><button class="plain" data-id="quit">Back to search</button></div>
</div>`;
  document.documentElement.append(ui);
  const $ = {};
  for (const el of ui.querySelectorAll('[data-id]')) $[el.dataset.id] = el;
  const view = ui.querySelector('canvas');
  // Sized for a window about 1500 x 960. On very wide screens the displays stay within reach of the middle
  function fit() {
    const w = ui.clientWidth, h = ui.clientHeight; if (!w || !h) return;
    const across = Math.min(w, h * 2.4), p = ui.style;
    p.setProperty('--k', clamp(Math.min(w / 1500, h / 960), 0.8, 3).toFixed(3)); p.setProperty('--across', across + 'px'); p.setProperty('--left', (w - across) / 2 + 'px');
  }
  new ResizeObserver(fit).observe(ui);
  const setText = (el, t) => { if (el.textContent !== String(t)) el.textContent = t; };

  /* ================= Matrices (column-major) ================= */
  function mul(a, b) {
    const a0 = a[0], a1 = a[1], a2 = a[2], a3 = a[3], a4 = a[4], a5 = a[5], a6 = a[6], a7 = a[7], a8 = a[8], a9 = a[9], a10 = a[10], a11 = a[11], a12 = a[12], a13 = a[13], a14 = a[14], a15 = a[15];
    return [
      a0 * b[0] + a4 * b[1] + a8 * b[2] + a12 * b[3], a1 * b[0] + a5 * b[1] + a9 * b[2] + a13 * b[3], a2 * b[0] + a6 * b[1] + a10 * b[2] + a14 * b[3], a3 * b[0] + a7 * b[1] + a11 * b[2] + a15 * b[3],
      a0 * b[4] + a4 * b[5] + a8 * b[6] + a12 * b[7], a1 * b[4] + a5 * b[5] + a9 * b[6] + a13 * b[7], a2 * b[4] + a6 * b[5] + a10 * b[6] + a14 * b[7], a3 * b[4] + a7 * b[5] + a11 * b[6] + a15 * b[7],
      a0 * b[8] + a4 * b[9] + a8 * b[10] + a12 * b[11], a1 * b[8] + a5 * b[9] + a9 * b[10] + a13 * b[11], a2 * b[8] + a6 * b[9] + a10 * b[10] + a14 * b[11], a3 * b[8] + a7 * b[9] + a11 * b[10] + a15 * b[11],
      a0 * b[12] + a4 * b[13] + a8 * b[14] + a12 * b[15], a1 * b[12] + a5 * b[13] + a9 * b[14] + a13 * b[15], a2 * b[12] + a6 * b[13] + a10 * b[14] + a14 * b[15], a3 * b[12] + a7 * b[13] + a11 * b[14] + a15 * b[15]];
  }
  // Translate, then turn by yaw (Y), pitch (X), roll (Z), then scale
  function trs(x, y, z, yaw = 0, pitch = 0, roll = 0, sx = 1, sy = sx, sz = sx) {
    const a = Math.cos(yaw), b = Math.sin(yaw), c = Math.cos(pitch), d = Math.sin(pitch), e = Math.cos(roll), f = Math.sin(roll);
    return [                                               // plain arrays: these are made by the thousand every frame, and typed ones are slow to make
      (a * e + b * d * f) * sx, c * f * sx, (-b * e + a * d * f) * sx, 0,
      (-a * f + b * d * e) * sy, c * e * sy, (b * f + a * d * e) * sy, 0,
      b * c * sz, -d * sz, a * c * sz, 0,
      x, y, z, 1];
  }
  function rigidInverse(m) {
    const dot = i => -(m[i] * m[12] + m[i + 1] * m[13] + m[i + 2] * m[14]);
    return new Float32Array([m[0], m[4], m[8], 0, m[1], m[5], m[9], 0, m[2], m[6], m[10], 0, dot(0), dot(4), dot(8), 1]);
  }
  function perspective(fovDeg, aspect, near, far) {
    const f = 1 / Math.tan(fovDeg * Math.PI / 360);
    return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0]);
  }
  const facing = (yaw, pitch) => [-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];

  /* ================= The arena ================= */
  // The search text is the seed. Everything below is decided by it, so the same words
  // always give the same game, and any other words give a different one.
  function rngOf(text) {
    let h = 2166136261;
    for (const ch of text) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
    h = Math.imul(h ^ h >>> 15, 2246822519); h ^= h >>> 13;
    const next = () => { h = h + 0x6D2B79F5 | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const f = (a, b) => a + next() * (b - a);
    f.int = (a, b) => Math.floor(f(a, b + 1));
    f.pick = list => list[Math.floor(next() * list.length)];
    f.chance = p => next() < p;
    f.take = list => list.splice(Math.floor(next() * list.length), 1)[0];
    return f;
  }
  function hsl(h, sat, l) {
    const f = n => { const k = (n + h * 12) % 12; return l - sat * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
    return [f(0), f(8), f(4)];
  }
  const cap = t => t.charAt(0).toUpperCase() + t.slice(1);

  // fog, horizon, zenith, sunlight, light from below, light from above, then stars, fog thickness, snowfall
  const SKIES = {
    'Moonlit': [[0.43, 0.54, 0.7], [0.21, 0.31, 0.48], [0.07, 0.115, 0.21], [0.5, 0.44, 0.33], [0.34, 0.4, 0.55], [0.5, 0.57, 0.71], 1, 1, 0.7],
    'Sunset': [[0.86, 0.62, 0.56], [0.72, 0.42, 0.5], [0.2, 0.17, 0.38], [0.78, 0.42, 0.22], [0.4, 0.35, 0.5], [0.5, 0.45, 0.61], 0.5, 1, 0.5],
    'Golden': [[0.88, 0.78, 0.64], [0.66, 0.68, 0.72], [0.26, 0.42, 0.64], [0.7, 0.55, 0.32], [0.4, 0.42, 0.52], [0.48, 0.52, 0.64], 0, 1, 0.4],
    'Midday': [[0.72, 0.82, 0.92], [0.42, 0.63, 0.86], [0.13, 0.34, 0.66], [0.56, 0.52, 0.44], [0.4, 0.46, 0.58], [0.47, 0.54, 0.66], 0, 0.9, 0.35],
    'Eerie green': [[0.46, 0.62, 0.53], [0.2, 0.39, 0.34], [0.05, 0.14, 0.14], [0.46, 0.52, 0.34], [0.31, 0.43, 0.43], [0.45, 0.59, 0.58], 0.8, 1.2, 0.6],
    'Blood-moon': [[0.5, 0.29, 0.32], [0.3, 0.12, 0.18], [0.09, 0.04, 0.09], [0.72, 0.34, 0.26], [0.34, 0.28, 0.38], [0.5, 0.42, 0.5], 1, 1.1, 0.6],
    'Whiteout': [[0.74, 0.79, 0.85], [0.68, 0.74, 0.81], [0.52, 0.6, 0.7], [0.28, 0.27, 0.25], [0.45, 0.49, 0.56], [0.56, 0.6, 0.67], 0, 2.1, 1],
    'High-noon': [[0.93, 0.84, 0.68], [0.6, 0.76, 0.88], [0.16, 0.42, 0.74], [0.72, 0.62, 0.44], [0.46, 0.38, 0.3], [0.46, 0.5, 0.56], 0, 0.75, 0.15],
    'Dust-storm': [[0.86, 0.68, 0.45], [0.82, 0.64, 0.42], [0.6, 0.5, 0.4], [0.5, 0.4, 0.26], [0.46, 0.36, 0.26], [0.54, 0.46, 0.36], 0, 1.9, 1],
    'Red-dusk': [[0.95, 0.6, 0.36], [0.86, 0.4, 0.3], [0.25, 0.16, 0.36], [0.82, 0.44, 0.2], [0.4, 0.3, 0.34], [0.46, 0.4, 0.5], 0.4, 0.9, 0.2],
    'Starlit': [[0.3, 0.34, 0.46], [0.14, 0.2, 0.36], [0.04, 0.07, 0.16], [0.44, 0.42, 0.4], [0.3, 0.3, 0.38], [0.44, 0.46, 0.58], 1, 0.9, 0.1],
    'Misty': [[0.7, 0.77, 0.74], [0.6, 0.71, 0.72], [0.4, 0.54, 0.62], [0.42, 0.4, 0.32], [0.38, 0.42, 0.38], [0.54, 0.6, 0.58], 0, 1.7, 0.4],
    'Autumn': [[0.9, 0.76, 0.56], [0.66, 0.7, 0.72], [0.28, 0.44, 0.62], [0.72, 0.54, 0.3], [0.4, 0.36, 0.32], [0.5, 0.5, 0.52], 0, 1, 1],
    'Paradise': [[0.8, 0.92, 0.97], [0.36, 0.74, 0.94], [0.06, 0.42, 0.82], [0.78, 0.7, 0.5], [0.46, 0.48, 0.46], [0.54, 0.62, 0.7], 0, 0.65, 0.4],
    'Tropic dusk': [[1, 0.74, 0.58], [0.98, 0.56, 0.52], [0.36, 0.3, 0.62], [0.86, 0.52, 0.3], [0.48, 0.4, 0.44], [0.56, 0.5, 0.58], 0.2, 0.75, 0.6],
    'Neon': [[0.27, 0.19, 0.38], [0.4, 0.15, 0.4], [0.05, 0.05, 0.15], [0.34, 0.34, 0.52], [0.36, 0.3, 0.44], [0.42, 0.4, 0.6], 0.5, 0.8, 1],
    'Overcast': [[0.66, 0.7, 0.75], [0.55, 0.6, 0.67], [0.42, 0.48, 0.57], [0.36, 0.36, 0.37], [0.42, 0.43, 0.46], [0.6, 0.63, 0.68], 0, 1, 1],
    'Rush-hour': [[1, 0.72, 0.5], [0.94, 0.55, 0.44], [0.3, 0.32, 0.56], [0.88, 0.55, 0.32], [0.44, 0.38, 0.42], [0.54, 0.5, 0.58], 0.15, 0.9, 0.2]
  };
  // Where a search takes place. Certain words in it settle the matter; otherwise it's down to the seed.
  const BIOMES = {
    arctic: { title: 'Arctic', words: /\b(snow\w*|ice|icy|arctic|polar|penguins?|winter|frozen|christmas|igloos?)\b/, skies: ['Moonlit', 'Sunset', 'Golden', 'Midday', 'Eerie green', 'Blood-moon', 'Whiteout'], locals: 'Penguins', crowd: 'penguins', one: 'penguin', den: 'igloo', dens: 'igloos',
      ground: [0.92, 0.95, 1], alt: [0.92, 0.95, 1], rock: [0.36, 0.42, 0.53], grain: 0, dust: [0.95, 0.97, 1], bounce: [0.72, 0.78, 0.88], top: [0.93, 0.96, 1], track: [0.76, 0.82, 0.93], ball: [0.96, 0.98, 1], splat: ['#fff', '#dbe7f7'],
      flora: ['pines', 'pines', 'pines', 'crystals', 'snowmen', 'stones'], second: 'pines', edge: 'pines', wall: 'block', trees: 1, flake: [1, [1, 1, 1], 1, 1] },
    desert: { title: 'Desert town', words: /\b(deserts?|sand\w*|cactus|cacti|cowboys?|west\w*|snakes?|armadillos?|dunes?|texas|hot)\b/, skies: ['High-noon', 'High-noon', 'Dust-storm', 'Red-dusk', 'Starlit'], locals: 'Townsfolk', crowd: 'desert critters', one: 'armadillo', den: 'burrow', dens: 'adobe huts',
      ground: [0.87, 0.67, 0.42], alt: [0.78, 0.52, 0.31], rock: [0.62, 0.32, 0.2], grain: 0.16, dust: [0.86, 0.7, 0.48], bounce: [0.74, 0.58, 0.38], top: [0.9, 0.72, 0.48], track: [0.66, 0.47, 0.28], ball: [0.55, 0.42, 0.3], splat: ['#e2bd85', '#b98a52'],
      flora: ['cactus', 'cactus', 'hoodoo', 'dead'], second: 'cactus', edge: 'hoodoo', wall: 'adobe', trees: 0.7, blocks: [[0.8, 0.55, 0.36], [0.86, 0.68, 0.48], [0.72, 0.44, 0.3], [0.88, 0.78, 0.62]], leaf: [0.24, 0.34, 0.4, 0.3], flake: [0.35, [0.88, 0.72, 0.5], 0.25, 4],
      bosses: ['dillo', 'snake', 'scorpion'], giants: { narwhal: { title: w => `${w} the Lost Narwhal`, does: 'bursts up from under the sand', coat: [0.72, 0.5, 0.32] }, yeti: { title: w => `${w} the Sand Yeti`, coat: [0.82, 0.64, 0.42] }, mammoth: { coat: [0.55, 0.36, 0.22] } } },
    forest: { title: 'Forest', words: /\b(forests?|woods?|woodland|trees?|bears?|owls?|cougars?|camping|squirrels?|autumn)\b/, skies: ['Misty', 'Midday', 'Golden', 'Autumn', 'Autumn', 'Moonlit'], locals: 'Locals', crowd: 'woodland creatures', one: 'squirrel', den: 'cabin', dens: 'log cabins',
      ground: [0.34, 0.46, 0.2], alt: [0.42, 0.33, 0.2], rock: [0.38, 0.37, 0.34], grain: 0.3, dust: [0.48, 0.38, 0.24], bounce: [0.32, 0.38, 0.22], top: [0.36, 0.5, 0.2], track: [0.27, 0.2, 0.13], ball: [0.5, 0.3, 0.12], splat: ['#7a5a34', '#513a20'],
      flora: ['pines', 'oaks', 'oaks', 'birches', 'toadstools'], second: 'pines', edge: 'pines', wall: 'log', trees: 2, blocks: [[0.4, 0.27, 0.17], [0.34, 0.23, 0.16], [0.46, 0.34, 0.24]], leaf: [0.24, 0.36, 0.42, 0.22], flake: [0.2, [0.85, 0.5, 0.16], 0.45, 1],
      bosses: ['bear', 'cat', 'critter'], giants: { narwhal: { title: w => `${w} the Mole Narwhal`, does: 'bursts up from under the leaves', coat: [0.34, 0.26, 0.22] }, yeti: { title: w => `${w} the Bigfoot`, coat: [0.36, 0.23, 0.14] } } },
    tropics: { title: 'Tropical island', words: /\b(tropic\w*|islands?|beach\w*|jungles?|lagoons?|palms?|hawaii|caribbean|pirates?|parrots?|coconuts?|holidays?|swamps?|bogs?|marsh\w*|frogs?|gators?|alligators?|crocodiles?|bayou|mud\w*|florida|shrek)\b/, skies: ['Paradise', 'Paradise', 'Paradise', 'Midday', 'Golden', 'Tropic dusk'], locals: 'Islanders', crowd: 'island critters', one: 'frog', den: 'beach hut', dens: 'beach huts',
      ground: [0.95, 0.85, 0.6], alt: [0.44, 0.7, 0.26], rock: [0.62, 0.56, 0.46], grain: 0.14, dust: [0.94, 0.85, 0.62], bounce: [0.7, 0.72, 0.5], top: [0.5, 0.74, 0.3], track: [0.78, 0.66, 0.43], ball: [0.5, 0.32, 0.18], splat: ['#f0dba6', '#cfae6c'], wet: true,
      flora: ['palms', 'palms', 'palms', 'ferns'], second: 'ferns', edge: 'palms', wall: 'log', trees: 1.5, blocks: [[0.8, 0.66, 0.4], [0.72, 0.56, 0.34], [0.66, 0.62, 0.36]], leaf: [0.26, 0.36, 0.55, 0.32], flake: [0.1, [1, 0.6, 0.75], 0.3, 1],
      bosses: ['gator', 'frog', 'turtle'], giants: { narwhal: { title: w => `${w} the Lagoon Narwhal`, does: 'bursts up from under the sand', coat: [0.2, 0.55, 0.62] }, yeti: { title: w => `${w} the Jungle Ape`, coat: [0.34, 0.24, 0.16] }, mammoth: { coat: [0.5, 0.36, 0.22] } } },
    city: { title: 'City', words: /\b(cit(y|ies)|town|urban|downtown|streets?|skyscrapers?|skyline|london|new york|nyc|manhattan|tokyo|paris|chicago|manchester|taxis?|traffic|subway|metro|neon|offices?|rats?|pigeons?|raccoons?)\b/, skies: ['Neon', 'Neon', 'Rush-hour', 'Overcast', 'Midday', 'Golden'], locals: 'Locals', crowd: 'city pests', one: 'rat', den: 'subway entrance', dens: 'subway entrances',
      ground: [0.53, 0.53, 0.55], alt: [0.42, 0.42, 0.44], rock: [0.17, 0.175, 0.19], grain: 0.1, dust: [0.62, 0.61, 0.6], bounce: [0.32, 0.32, 0.36], top: [0.34, 0.52, 0.24], track: [0.05, 0.05, 0.06], ball: [0.1, 0.1, 0.12], splat: ['#4a4d55', '#23252b'],
      flora: ['oaks', 'birches'], second: 'oaks', edge: 'oaks', wall: 'block', trees: 1, blocks: [[0.16, 0.34, 0.26], [0.2, 0.26, 0.4], [0.42, 0.16, 0.14]], leaf: [0.25, 0.33, 0.4, 0.27], flake: [0.3, [0.7, 0.78, 0.9], 0.3, 1],
      bosses: ['bin', 'cat', 'critter'], giants: { narwhal: { title: w => `${w} the Sewer Narwhal`, does: 'bursts up through the road', coat: [0.34, 0.44, 0.3] }, yeti: { title: w => `${w} the Rooftop Ape`, coat: [0.2, 0.17, 0.17] }, mammoth: { coat: [0.4, 0.4, 0.44] } } }
  };
  const PAINTS = [['red', 0.8, 0.045, 0.06], ['yellow', 0.95, 0.7, 0.05], ['blue', 0.04, 0.2, 0.62], ['black', 0.03, 0.03, 0.04], ['silver', 0.55, 0.58, 0.62], ['white', 0.88, 0.89, 0.9], ['orange', 0.93, 0.34, 0.04], ['purple', 0.3, 0.07, 0.45], ['green', 0.05, 0.36, 0.16]];
  const LAYOUTS = { scatter: 'badlands', rings: 'stone circle', grid: 'ice blocks', lanes: 'trenches', fort: 'fortress', forest: 'forest' };
  // What each kind of penguin is called, does, and is worth
  const KINDS = {
    peck: { noun: 'Waddler', does: 'pecks', speed: 4.2, worth: 100, moves: [] },
    lob: { noun: 'Lobber', does: 'throws snowballs', speed: 3.6, worth: 125, moves: ['throw'] },
    slide: { noun: 'Slider', does: 'belly-slides', speed: 4.4, worth: 150, moves: ['slide'] },
    hop: { noun: 'Hopper', does: 'leaps', speed: 3.9, worth: 150, moves: ['hop'] },
    boom: { noun: 'Popper', does: 'explodes', speed: 5, worth: 125, moves: [] }
  };
  // The rest of the Arctic. mid is the height of the body's middle, girth its half-width.
  const WILD = {
    fox: { noun: 'Fox', does: 'snipes from range', body: 'fox', hp: 75, speed: 5.5, worth: 250, dmg: 24, moves: [], share: [0.18, 0.4], scale: [1.05, 1.4], rest: [2.5, 4.5] },
    bear: { noun: 'Bear', does: 'soaks up damage and charges', body: 'bear', hp: 520, speed: 3.4, worth: 400, dmg: 28, moves: ['slide'], share: [0.18, 0.42], scale: [1.05, 1.5], rest: [3, 5] },
    owl: { noun: 'Owl', does: 'swoops from the sky', body: 'owl', hp: 60, speed: 10, worth: 200, dmg: 6, moves: [], share: [0.2, 0.5], scale: [0.95, 1.5], rest: [4, 7] },
    postie: { noun: 'Postie', title: 'Nigel the Walrus Postie', does: 'delivers himself, explosively. Shoot the dynamite', body: 'walrus', boom: true, trigger: 2.9, reach: 6.8, fuse: 0.95, hp: 130, speed: 4.7, worth: 300, dmg: 30, moves: [], share: [0.22, 0.45], scale: [1.05, 1.2], rest: [3, 5] }
  };
  // Newcomers, on their own random stream. pack = how many turn up together.
  const PACK = {
    chick: { noun: 'Chick', does: 'mobs you in packs', body: 'penguin', hp: 22, speed: 7.2, worth: 40, dmg: 5, moves: [], share: [0.45, 0.7], scale: [0.5, 0.62], rest: [2, 3], pack: 6, coat: [0.5, 0.53, 0.58] },
    wolf: { noun: 'Wolf', does: 'circles, then lunges', body: 'wolf', hp: 90, speed: 7.4, worth: 200, dmg: 13, moves: ['hop'], share: [0.3, 0.5], scale: [1.05, 1.35], rest: [1.3, 2.4], pack: 3 },
    hare: { noun: 'Hare', does: 'zigzags and boxes', body: 'hare', hp: 45, speed: 6.8, worth: 150, dmg: 8, moves: [], share: [0.3, 0.5], scale: [1, 1.3], rest: [2, 3], pack: 3 },
    snowman: { noun: 'Snowman', does: 'splits into little ones', body: 'snowman', hp: 170, speed: 3.6, worth: 250, dmg: 13, moves: ['throw'], share: [0.2, 0.36], scale: [1.05, 1.35], rest: [2, 3.4], splits: 3, coat: [0.93, 0.95, 1] },
    crab: { noun: 'Crab', does: 'is bulletproof from the front', body: 'crab', hp: 190, speed: 5, worth: 300, dmg: 15, moves: [], share: [0.16, 0.3], scale: [1.1, 1.5], rest: [2, 3], armour: 0.3 },
    seal: { noun: 'Seal', does: 'drops mortars on you', body: 'seal', hp: 130, speed: 3.6, worth: 300, dmg: 22, moves: [], share: [0.1, 0.18], scale: [1.1, 1.4], rest: [3, 4.6] }
  };
  const FEW = { postie: 3, fox: 2, bear: 4, seal: 3, crab: 5, owl: 5 };          // most alive at once
  const FRAME = { penguin: { mid: 0.75, girth: 0.42, nose: 0.46 }, fox: { mid: 0.65, girth: 0.4, nose: 0.9 }, bear: { mid: 0.95, girth: 0.72, nose: 1.65 }, owl: { mid: 0, girth: 0.45, nose: 0.7 }, walrus: { mid: 0.9, girth: 0.52, nose: 0.6 }, wolf: { mid: 0.75, girth: 0.4, nose: 0.95 }, hare: { mid: 0.55, girth: 0.3, nose: 0.4 }, snowman: { mid: 0.85, girth: 0.52, nose: 0.6 }, crab: { mid: 0.5, girth: 0.75, nose: 0.8 }, seal: { mid: 0.55, girth: 0.5, nose: 0.8 },
    snake: { mid: 0.3, girth: 0.34, nose: 0.75, crown: [0.78, 0.62] }, dillo: { mid: 0.42, girth: 0.4, nose: 0.75, crown: [0.72, 0.62] }, scorpion: { mid: 0.4, girth: 0.6, nose: 0.9, crown: [0.62, 0.35] }, cactus: { mid: 0.9, girth: 0.42, nose: 0.5 }, critter: { mid: 0.5, girth: 0.3, nose: 0.4, crown: [1.28, 0.08] },
    cat: { mid: 0.75, girth: 0.42, nose: 1.1, crown: [1.27, 0.68] }, bin: { mid: 0.65, girth: 0.44, nose: 0.5, crown: [1.42, 0.05] }, cone: { mid: 0.6, girth: 0.36, nose: 0.4 }, meter: { mid: 0.9, girth: 0.32, nose: 0.4 }, frog: { mid: 0.4, girth: 0.42, nose: 0.55, crown: [0.95, 0.1] }, gator: { mid: 0.36, girth: 0.55, nose: 1.5, crown: [0.68, 0.72] }, turtle: { mid: 0.5, girth: 0.62, nose: 0.9, crown: [0.86, 0.85] } };
  // Who lives outside the Arctic. `kind` borrows another animal's behaviour; `common` ones make up the swarms.
  const NATIVES = {
    desert: {
      dillo: { noun: 'Armadillo', does: 'rolls at you', body: 'dillo', common: 1, hp: 130, speed: 4.4, worth: 150, dmg: 12, moves: ['slide'], share: [0.9, 1.4], scale: [0.95, 1.35], rest: [1.6, 2.8], armour: 0.5, coat: [0.6, 0.46, 0.36], belly: [0.86, 0.7, 0.58] },
      snake: { noun: 'Rattlesnake', does: 'rattles, then strikes', body: 'snake', common: 1, hp: 60, speed: 5.6, worth: 125, dmg: 12, moves: ['hop'], share: [0.8, 1.3], scale: [1.2, 1.7], rest: [1.4, 2.6], pack: 2, coat: [0.66, 0.5, 0.26], belly: [0.34, 0.22, 0.12] },
      meerkat: { noun: 'Meerkat', does: 'mobs you in gangs', body: 'critter', skin: 'meerkat', common: 1, hp: 26, speed: 7, worth: 45, dmg: 5, moves: [], share: [0.4, 0.65], scale: [0.75, 0.95], rest: [2, 3], pack: 5, coat: [0.76, 0.58, 0.38], belly: [0.93, 0.84, 0.68] },
      scorpion: { noun: 'Scorpion', does: 'flings venom', body: 'scorpion', kind: 'lob', common: 1, hp: 120, speed: 4.6, worth: 200, dmg: 12, moves: ['throw'], share: [0.4, 0.7], scale: [1.1, 1.5], rest: [2, 3.2], coat: [0.36, 0.16, 0.1], belly: [0.62, 0.3, 0.14] },
      cactus: { noun: 'Cactus', does: 'hugs you, explosively', body: 'cactus', common: 1, boom: true, hp: 90, speed: 4.8, worth: 150, dmg: 12, moves: [], share: [0.3, 0.6], scale: [0.95, 1.3], rest: [2, 3], coat: [0.26, 0.5, 0.24], belly: [0.7, 0.36, 0.22] },
      coyote: { noun: 'Coyote', does: 'circles, then lunges', body: 'wolf', kind: 'wolf', hp: 85, speed: 7.4, worth: 200, dmg: 12, moves: ['hop'], share: [0.3, 0.5], scale: [0.95, 1.2], rest: [1.3, 2.4], pack: 3, coat: [0.72, 0.56, 0.38], belly: [0.9, 0.8, 0.66] },
      fennec: { noun: 'Fennec', does: 'snipes from range', body: 'fox', kind: 'fox', few: 2, hp: 75, speed: 5.5, worth: 250, dmg: 24, moves: [], share: [0.18, 0.36], scale: [1, 1.3], rest: [2.5, 4.5], coat: [0.9, 0.76, 0.54], belly: [0.98, 0.94, 0.86] },
      vulture: { noun: 'Vulture', does: 'swoops from the sky', body: 'owl', skin: 'vulture', few: 5, hp: 75, speed: 9.5, worth: 200, dmg: 7, moves: [], share: [0.2, 0.42], scale: [1.2, 1.7], rest: [4, 7], coat: [0.15, 0.12, 0.12], belly: [0.24, 0.2, 0.19] }
    },
    forest: {
      squirrel: { noun: 'Squirrel', does: 'mobs you in gangs', body: 'critter', skin: 'squirrel', common: 1, hp: 24, speed: 7.4, worth: 40, dmg: 5, moves: [], share: [0.45, 0.7], scale: [0.65, 0.85], rest: [2, 3], pack: 6, coat: [0.66, 0.32, 0.14], belly: [0.94, 0.84, 0.7] },
      nutter: { noun: 'Acorn Lobber', does: 'throws acorns', body: 'critter', skin: 'squirrel', kind: 'lob', common: 1, hp: 80, speed: 4.6, worth: 125, dmg: 9, moves: ['throw'], share: [0.6, 1], scale: [1.05, 1.35], rest: [1.6, 2.8], coat: [0.44, 0.42, 0.42], belly: [0.9, 0.88, 0.84] },
      cougar: { noun: 'Cougar', does: 'pounces', body: 'cat', common: 1, hp: 150, speed: 6.4, worth: 225, dmg: 15, moves: ['hop'], share: [0.6, 1], scale: [1.05, 1.35], rest: [1.5, 2.6], coat: [0.74, 0.5, 0.28], belly: [0.94, 0.86, 0.74] },
      skunk: { noun: 'Skunk', does: 'goes off', body: 'critter', skin: 'skunk', common: 1, boom: true, hp: 70, speed: 5.2, worth: 125, dmg: 12, moves: [], share: [0.35, 0.65], scale: [0.95, 1.2], rest: [2, 3], coat: [0.07, 0.07, 0.08], belly: [0.95, 0.95, 0.95] },
      grizzly: { noun: 'Bear', does: 'soaks up damage and charges', body: 'bear', few: 5, hp: 520, speed: 3.6, worth: 400, dmg: 28, moves: ['slide'], share: [0.25, 0.5], scale: [1.05, 1.5], rest: [2.6, 4.4], coat: [0.33, 0.2, 0.12], belly: [0.62, 0.45, 0.3] },
      hooter: { noun: 'Owl', does: 'swoops from the trees', body: 'owl', few: 6, hp: 60, speed: 10, worth: 200, dmg: 6, moves: [], share: [0.3, 0.55], scale: [1, 1.5], rest: [3.5, 6], coat: [0.42, 0.3, 0.2], belly: [0.82, 0.7, 0.52] },
      redfox: { noun: 'Fox', does: 'snipes from range', body: 'fox', kind: 'fox', few: 2, hp: 75, speed: 5.5, worth: 250, dmg: 24, moves: [], share: [0.18, 0.36], scale: [1.05, 1.35], rest: [2.5, 4.5], coat: [0.8, 0.32, 0.08], belly: [0.97, 0.93, 0.88] },
      timber: { noun: 'Wolf', does: 'circles, then lunges', body: 'wolf', kind: 'wolf', hp: 95, speed: 7.4, worth: 200, dmg: 13, moves: ['hop'], share: [0.3, 0.5], scale: [1.05, 1.35], rest: [1.3, 2.4], pack: 3, coat: [0.4, 0.38, 0.38], belly: [0.8, 0.78, 0.75] }
    },
    tropics: {
      frog: { noun: 'Tree Frog', does: 'leaps at you in gangs', body: 'frog', common: 1, hp: 40, speed: 5.6, worth: 75, dmg: 8, moves: ['hop'], share: [0.6, 0.9], scale: [0.9, 1.3], rest: [1, 2], pack: 4, coat: [0.2, 0.78, 0.2], belly: [1, 0.72, 0.25] },
      gator: { noun: 'Crocodile', does: 'lunges, jaws first', body: 'gator', common: 1, hp: 210, speed: 4.4, worth: 250, dmg: 19, moves: ['slide'], share: [0.6, 1], scale: [0.95, 1.4], rest: [1.6, 2.8], coat: [0.36, 0.52, 0.22], belly: [0.88, 0.84, 0.56] },
      toad: { noun: 'Cane Toad', does: 'swells up and bursts', body: 'frog', skin: 'toad', common: 1, boom: true, hp: 80, speed: 5, worth: 125, dmg: 12, moves: [], share: [0.35, 0.65], scale: [1.2, 1.6], rest: [2, 3], coat: [0.72, 0.5, 0.24], belly: [0.95, 0.85, 0.56] },
      moccasin: { noun: 'Jungle Snake', does: 'spits venom', body: 'snake', kind: 'lob', common: 1, hp: 65, speed: 5, worth: 150, dmg: 10, moves: ['throw'], share: [0.5, 0.8], scale: [1.2, 1.7], rest: [1.8, 3], coat: [0.2, 0.7, 0.4], belly: [0.98, 0.85, 0.2] },
      turtle: { noun: 'Sea Turtle', does: 'is bulletproof from the front', body: 'turtle', few: 6, hp: 230, speed: 3.6, worth: 300, dmg: 17, moves: [], share: [0.2, 0.36], scale: [1.1, 1.5], rest: [2, 3], armour: 0.3, coat: [0.24, 0.52, 0.42], belly: [0.46, 0.34, 0.18] },
      parrot: { noun: 'Parrot', does: 'swoops from the palms', body: 'owl', few: 7, hp: 45, speed: 10.5, worth: 125, dmg: 5, moves: [], share: [0.3, 0.5], scale: [0.85, 1.2], rest: [2.8, 5], pack: 2, coat: [0.88, 0.14, 0.12], belly: [0.98, 0.78, 0.15] },
      beachcrab: { noun: 'Beach Crab', does: 'is bulletproof from the front', body: 'crab', kind: 'crab', common: 1, few: 6, hp: 150, speed: 5, worth: 225, dmg: 13, moves: [], share: [0.3, 0.5], scale: [0.95, 1.4], rest: [2, 3], armour: 0.3, coat: [0.95, 0.38, 0.16], belly: [1, 0.86, 0.66] },
      raccoon: { noun: 'Mongoose', does: 'snipes from range', body: 'fox', kind: 'fox', few: 2, hp: 75, speed: 5.5, worth: 250, dmg: 24, moves: [], share: [0.18, 0.36], scale: [1.05, 1.35], rest: [2.5, 4.5], coat: [0.68, 0.5, 0.3], belly: [0.96, 0.9, 0.76] }
    },
    city: {
      rat: { noun: 'Rat', does: 'mobs you in packs', body: 'critter', skin: 'rat', common: 1, hp: 24, speed: 7.4, worth: 40, dmg: 5, moves: [], share: [0.5, 0.75], scale: [0.65, 0.85], rest: [2, 3], pack: 7, coat: [0.36, 0.33, 0.34], belly: [0.72, 0.62, 0.6] },
      trash: { noun: 'Raccoon', does: 'throws bin bags', body: 'critter', skin: 'raccoon', kind: 'lob', common: 1, hp: 85, speed: 4.8, worth: 125, dmg: 9, moves: ['throw'], share: [0.5, 0.9], scale: [1.05, 1.4], rest: [1.6, 2.8], coat: [0.46, 0.46, 0.5], belly: [0.84, 0.83, 0.82] },
      wheelie: { noun: 'Wheelie Bin', does: 'rolls at you, lid first', body: 'bin', common: 1, hp: 170, speed: 4.6, worth: 200, dmg: 14, moves: ['slide'], share: [0.6, 1], scale: [1, 1.4], rest: [1.6, 2.8], armour: 0.5, coat: [0.12, 0.42, 0.24], belly: [0.1, 0.3, 0.18] },
      alley: { noun: 'Alley Cat', does: 'pounces', body: 'cat', common: 1, hp: 80, speed: 6.8, worth: 150, dmg: 11, moves: ['hop'], share: [0.5, 0.9], scale: [0.8, 1.05], rest: [1.4, 2.4], pack: 2, coat: [0.86, 0.5, 0.2], belly: [0.97, 0.88, 0.76] },
      cone: { noun: 'Traffic Cone', does: 'goes off', body: 'cone', common: 1, boom: true, hp: 70, speed: 5.2, worth: 125, dmg: 12, moves: [], share: [0.35, 0.65], scale: [1, 1.35], rest: [2, 3], pack: 2, coat: [1, 0.36, 0.05], belly: [0.95, 0.95, 0.93] },
      meter: { noun: 'Parking Meter', does: 'throws its change at you', body: 'meter', kind: 'lob', common: 1, hp: 120, speed: 4.2, worth: 200, dmg: 12, moves: ['throw'], toss: [1, 0.76, 0.2], share: [0.35, 0.6], scale: [1.05, 1.35], rest: [2, 3.2], coat: [0.46, 0.5, 0.56], belly: [0.2, 0.22, 0.26] },
      stray: { noun: 'Stray Dog', does: 'circles, then lunges', body: 'wolf', kind: 'wolf', hp: 90, speed: 7.4, worth: 200, dmg: 12, moves: ['hop'], share: [0.3, 0.5], scale: [0.95, 1.25], rest: [1.3, 2.4], pack: 3, coat: [0.5, 0.38, 0.27], belly: [0.85, 0.76, 0.62] },
      cityfox: { noun: 'Urban Fox', does: 'snipes from range', body: 'fox', kind: 'fox', few: 2, hp: 75, speed: 5.5, worth: 250, dmg: 24, moves: [], share: [0.18, 0.36], scale: [1.05, 1.35], rest: [2.5, 4.5], coat: [0.74, 0.34, 0.14], belly: [0.93, 0.9, 0.87] },
      pigeon: { noun: 'Pigeon', does: 'swoops for your chips', body: 'owl', skin: 'pigeon', few: 7, hp: 40, speed: 10, worth: 100, dmg: 5, moves: [], share: [0.35, 0.6], scale: [0.85, 1.2], rest: [2.8, 5], pack: 3, coat: [0.48, 0.51, 0.58], belly: [0.62, 0.64, 0.7] },
      drone: { noun: 'Delivery Drone', does: 'drops parcels on you', body: 'owl', skin: 'drone', drops: true, few: 4, hp: 90, speed: 9, worth: 200, dmg: 9, moves: [], toss: [0.72, 0.5, 0.3], share: [0.18, 0.34], scale: [1.1, 1.4], rest: [2.4, 4], coat: [0.9, 0.91, 0.94], belly: [0.72, 0.5, 0.3] }
    }
  };
  // Giants that wander the map whatever round it is. Sizes are in metres; `odds` is how often each is the one that turns up.
  const GIANTS = {
    slop: { body: 'robot', title: () => 'Slopulus Maximus', does: 'an 11 m bin lorry that stands up', hp: 12000, worth: 5000, dmg: 34, sight: 85, odds: 0.34, mid: 6, girth: 2.3, nose: 2.5, scarf: [0.55, 0.95, 0.15], coat: [0.36, 0.44, 0.16] },
    mammoth: { body: 'mammoth', title: w => `${w} the Mammoth`, does: 'charges', hp: 5200, worth: 2500, dmg: 30, sight: 60, odds: 0.22, mid: 2.4, girth: 1.7, nose: 3, scarf: [0.75, 0.4, 0.15], coat: [0.34, 0.2, 0.12] },
    yeti: { body: 'yeti', title: w => `${w} the Yeti`, does: 'leaps and throws boulders', hp: 3800, worth: 2200, dmg: 24, sight: 65, odds: 0.22, mid: 2.4, girth: 1.2, nose: 1.3, scarf: [0.4, 0.75, 1], coat: [0.82, 0.89, 0.96] },
    narwhal: { body: 'narwhal', title: w => `${w} the Narwhal`, does: 'bursts up from under the snow', hp: 3200, worth: 2200, dmg: 26, sight: 70, odds: 0.22, mid: 0.9, girth: 1.1, nose: 2, scarf: [0.7, 0.5, 1], coat: [0.36, 0.44, 0.56] },
    baron: { body: 'ram', title: () => 'Baa-ron Goldfleece', does: 'a ram in a sheepskin coat who throws his jewellery', hp: 4600, worth: 3000, dmg: 26, sight: 75, odds: 0.3, mid: 2.2, girth: 1.25, nose: 1.4, scarf: [1, 0.78, 0.2], coat: [0.78, 0.29, 0.07] }
  };
  const MOODS = ['Grumpy', 'Furious', 'Smug', 'Feral', 'Jaded', 'Peckish', 'Sleepless', 'Rowdy', 'Bitter', 'Unpaid', 'Greasy', 'Haunted', 'Posh', 'Damp', 'Caffeinated', 'Vengeful', 'Suspicious', 'Overdue'];
  const HATS = ['none', 'none', 'beanie', 'party', 'top', 'horns', 'band'];
  const RANKS = ['Emperor', 'Empress', 'Baron', 'Professor', 'Grand Duke', 'Admiral', 'Supreme Leader', 'Saint', 'Doctor', 'Chief Executive'];

  /* The arsenal: one weapon of each class at a time.
     rate = seconds between shots, spread in radians, range = where shotgun-style damage starts to fade, zoom = field of view when aiming,
     look = [barrel length, barrel radius, barrels, body width, height, length, magazine style, stock?], tone = body colour */
  const CLASSES = ['Sniper', 'Shotgun', 'Automatic', 'Pistol', 'Launcher', 'Exotic', 'Wonder'];
  const ARMS = {
    bolt: { cls: 'Sniper', name: 'Bolt-action', does: 'one careful shot', dmg: 60, hip: 110, head: 220, quick: 300, get rate() { return config.boltTime; }, get mag() { return config.magazine; }, get reload() { return config.reloadTime; }, get zoom() { return config.scopeFov; }, bolt: true, pierce: true, kick: 0.045, snd: [7000, 170, 0.55, 1], tip: 0.98, eye: 0.085, look: [0.56, 0.013, 1, 0.055, 0.075, 0.36, 'box', 1] },
    marksman: { cls: 'Sniper', name: 'Marksman rifle', does: 'fast follow-ups', dmg: 62, hip: 62, head: 160, quick: 170, rate: 0.28, mag: 10, reload: 1.8, spare: 60, zoom: 27, pierce: true, kick: 0.022, snd: [6000, 210, 0.35, 0.75], tip: 0.86, eye: 0.085, look: [0.44, 0.014, 1, 0.05, 0.08, 0.42, 'box', 1], tone: [0.36, 0.4, 0.3], scope: true },
    rail: { cls: 'Sniper', name: 'Rail rifle', does: 'through everything', dmg: 260, hip: 260, head: 420, quick: 480, rate: 1.3, mag: 3, reload: 2.4, zoom: 20, bolt: true, pierce: true, ghost: true, kick: 0.07, snd: [9000, 90, 0.8, 1], beam: [0.45, 0.8, 1], tip: 0.95, eye: 0.092, look: [0.6, 0.012, 2, 0.06, 0.09, 0.4, 'cell', 1], tone: [0.2, 0.25, 0.36], scope: true },
    pump: { cls: 'Shotgun', name: 'Pump shotgun', does: 'reliable up close', dmg: 17, pellets: 9, spread: 0.055, range: 13, rate: 0.75, mag: 6, reload: 2, spare: 36, kick: 0.05, snd: [3800, 120, 0.4, 1], tip: 0.74, eye: 0.0605, look: [0.42, 0.019, 1, 0.055, 0.075, 0.32, 'tube', 1], tone: [0.42, 0.25, 0.14] },
    double: { cls: 'Shotgun', name: 'Double barrel', does: 'two huge blasts', dmg: 22, pellets: 14, spread: 0.085, range: 10, rate: 0.22, mag: 2, reload: 1.5, spare: 28, kick: 0.09, snd: [3000, 95, 0.5, 1], tip: 0.6, eye: 0.058, look: [0.36, 0.02, 2, 0.065, 0.07, 0.24, 'none', 1], tone: [0.5, 0.3, 0.16] },
    sweeper: { cls: 'Shotgun', name: 'Snow sweeper', does: 'automatic shotgun', dmg: 11, pellets: 8, spread: 0.075, range: 10, rate: 0.26, auto: true, mag: 12, reload: 2.4, spare: 48, kick: 0.025, snd: [3400, 130, 0.25, 0.8], tip: 0.6, look: [0.28, 0.024, 1, 0.065, 0.09, 0.34, 'drum', 1], tone: [0.25, 0.3, 0.34] },
    smg: { cls: 'Automatic', name: 'Sleet SMG', does: 'sprays quickly', dmg: 17, head: 1.7, spread: 0.028, range: 30, rate: 0.065, auto: true, mag: 35, reload: 1.4, spare: 210, kick: 0.007, snd: [5200, 220, 0.12, 0.5], tip: 0.44, look: [0.18, 0.012, 1, 0.045, 0.075, 0.26, 'long', 0], tone: [0.18, 0.2, 0.25] },
    rifle: { cls: 'Automatic', name: 'Blizzard rifle', does: 'steady all-rounder', dmg: 29, head: 2, spread: 0.012, range: 70, rate: 0.105, auto: true, mag: 30, reload: 1.8, spare: 180, zoom: 42, kick: 0.01, snd: [5600, 180, 0.17, 0.62], tip: 0.72, look: [0.34, 0.013, 1, 0.05, 0.08, 0.36, 'long', 1], tone: [0.3, 0.34, 0.24] },
    garand: { cls: 'Automatic', name: 'M1 Garand', does: 'eight hard hits, then ping', dmg: 82, head: 2.3, spread: 0.004, range: 95, rate: 0.2, mag: 8, reload: 1.5, spare: 96, zoom: 40, pierce: true, kick: 0.026, snd: [6400, 165, 0.32, 0.85], tip: 0.78, eye: 0.057, tone: [0.4, 0.2, 0.1] },
    minigun: { cls: 'Automatic', name: 'Hailstorm minigun', does: 'needs to spin up', dmg: 21, head: 1.4, spread: 0.035, range: 55, rate: 0.04, auto: true, spinUp: 0.6, slow: 0.6, mag: 150, reload: 3.4, spare: 300, kick: 0.004, snd: [4600, 160, 0.1, 0.45], tip: 0.7, eye: 0.12, look: [0.42, 0.011, 6, 0.1, 0.11, 0.32, 'drum', 0], tone: [0.3, 0.31, 0.34] },
    sidearm: { cls: 'Pistol', name: 'Icicle pistol', does: 'light and quick', dmg: 34, head: 2.4, spread: 0.01, range: 35, rate: 0.16, mag: 14, reload: 1.1, spare: 112, kick: 0.016, snd: [5000, 240, 0.16, 0.55], tip: 0.12, eye: 0.056, look: [0.07, 0.012, 1, 0.036, 0.05, 0.2, 'none', 0], tone: [0.2, 0.22, 0.27] },
    revolver: { cls: 'Pistol', name: 'Big iron', does: 'six heavy rounds', dmg: 95, head: 2.6, spread: 0.006, range: 50, rate: 0.45, mag: 6, reload: 1.9, pierce: true, kick: 0.055, snd: [5200, 130, 0.4, 0.95], tip: 0.29, eye: 0.0605, look: [0.2, 0.015, 1, 0.04, 0.055, 0.16, 'wheel', 0], tone: [0.66, 0.68, 0.72] },
    burst: { cls: 'Pistol', name: 'Chatterbox', does: 'machine pistol', dmg: 16, head: 1.8, spread: 0.034, range: 22, rate: 0.06, auto: true, mag: 22, reload: 1.2, spare: 176, kick: 0.009, snd: [5600, 260, 0.1, 0.45], tip: 0.27, eye: 0.088, look: [0.08, 0.011, 1, 0.036, 0.055, 0.2, 'long', 0], tone: [0.45, 0.2, 0.2] },
    rocket: { cls: 'Launcher', name: 'Rocket launcher', does: 'mind the blast', shell: 'rocket', speed: 42, fall: 0, reach: 6.5, dmg: 420, rate: 0.9, mag: 1, reload: 1.7, spare: 10, kick: 0.06, snd: [1800, 90, 0.7, 0.9], tip: 0.8, eye: 0.12, look: [0.5, 0.05, 1, 0.07, 0.08, 0.34, 'none', 0], tone: [0.26, 0.33, 0.22] },
    grenade: { cls: 'Launcher', name: 'Grenade launcher', does: 'bounces round corners', shell: 'grenade', speed: 26, fall: 15, reach: 5, dmg: 210, rate: 0.42, mag: 6, reload: 2.5, spare: 24, kick: 0.035, snd: [1400, 150, 0.3, 0.8], tip: 0.42, eye: 0.13, look: [0.2, 0.034, 1, 0.06, 0.08, 0.28, 'drum', 1], tone: [0.33, 0.3, 0.22] },
    avalanche: { cls: 'Launcher', name: 'Avalanche cannon', does: 'giant freezing snowball', shell: 'snow', speed: 30, fall: 9, reach: 5.5, dmg: 110, chill: 3, rate: 1.1, mag: 2, reload: 2, spare: 14, kick: 0.06, snd: [900, 80, 0.6, 1], tip: 0.55, eye: 0.125, look: [0.3, 0.07, 1, 0.09, 0.1, 0.3, 'tank', 0], tone: [0.75, 0.82, 0.92] },
    flame: { cls: 'Exotic', name: 'Flamethrower', does: 'keeps them burning', spray: 'flame', dmg: 11, range: 13, rate: 0.05, auto: true, mag: 110, reload: 2.4, spare: 220, kick: 0.001, tip: 0.66, eye: 0.1, look: [0.36, 0.022, 1, 0.06, 0.08, 0.28, 'tank', 0], tone: [0.7, 0.25, 0.12] },
    freeze: { cls: 'Exotic', name: 'Freeze ray', does: 'ice blocks take double damage', spray: 'freeze', dmg: 4, range: 24, rate: 0.05, auto: true, mag: 100, reload: 2, spare: 200, kick: 0.001, tip: 0.56, look: [0.24, 0.03, 1, 0.07, 0.09, 0.28, 'cell', 0], tone: [0.5, 0.78, 0.95] },
    laser: { cls: 'Exotic', name: 'Laser drill', does: 'melts what it touches', spray: 'laser', dmg: 13, range: 90, rate: 0.05, auto: true, mag: 80, reload: 2.2, spare: 160, kick: 0.001, tip: 0.5, eye: 0.085, look: [0.22, 0.02, 2, 0.07, 0.09, 0.32, 'cell', 0], tone: [0.55, 0.3, 0.7] },
    arc: { cls: 'Wonder', name: 'Aurora coil', does: 'lightning that jumps between enemies', wonder: 'arc', dmg: 320, rate: 0.5, mag: 12, reload: 2, spare: 48, kick: 0.03, tip: 0.52, eye: 0.12, look: [0.3, 0.02, 3, 0.08, 0.09, 0.32, 'cell', 0], tone: [0.2, 0.34, 0.42], glow: [0.35, 1, 0.8] },
    hole: { cls: 'Wonder', name: 'Search void', does: 'a black hole that swallows crowds', wonder: 'shell', shell: 'hole', speed: 24, fall: 6, reach: 8, dmg: 520, safe: true, rate: 0.9, mag: 2, reload: 2.2, spare: 8, kick: 0.05, snd: [700, 60, 0.7, 0.9], tip: 0.5, eye: 0.12, look: [0.28, 0.065, 1, 0.09, 0.1, 0.3, 'cell', 0], tone: [0.16, 0.1, 0.26], glow: [0.6, 0.2, 1] },
    horn: { cls: 'Wonder', name: 'Avalanche horn', does: 'blows the whole crowd away', wonder: 'horn', dmg: 420, range: 24, rate: 0.75, mag: 4, reload: 2, spare: 20, kick: 0.07, tip: 0.5, eye: 0.12, look: [0.26, 0.085, 1, 0.08, 0.09, 0.26, 'tank', 0], tone: [0.85, 0.62, 0.2], glow: [1, 0.85, 0.4] },
    goose: { cls: 'Wonder', name: 'Goose launcher', does: 'five angry homing geese', wonder: 'geese', shell: 'goose', speed: 21, fall: 0, reach: 3.6, dmg: 260, safe: true, rate: 0.8, mag: 3, reload: 2.4, spare: 12, kick: 0.05, snd: [1500, 200, 0.3, 0.7], tip: 0.5, eye: 0.235, look: [0.26, 0.075, 1, 0.1, 0.12, 0.34, 'drum', 1], tone: [0.93, 0.94, 0.96], glow: [1, 0.6, 0.15] },
    sat: { cls: 'Wonder', name: 'Satellite view', does: 'calls down a beam that follows your aim', wonder: 'beam', dmg: 60, reach: 3.6, life: 4, rate: 4.2, mag: 1, reload: 2.4, spare: 6, kick: 0.01, tip: 0.3, eye: 0.16, look: [0.16, 0.05, 1, 0.12, 0.08, 0.26, 'cell', 0], tone: [0.88, 0.9, 0.95], glow: [1, 0.35, 0.25] },
    lucky: { cls: 'Wonder', name: "I'm Feeling Lucky", does: 'any wonder weapon, picked at random', wonder: 'lucky', rate: 1, mag: 4, reload: 2, spare: 16, kick: 0.04, tip: 0.42, eye: 0.11, look: [0.2, 0.06, 1, 0.1, 0.12, 0.28, 'wheel', 0], tone: [0.26, 0.52, 0.96], glow: [1, 0.8, 0.2] }
  };
  // Things you throw with F. These come back.
  const THROWN = {
    saber: { cls: 'Thrown', name: 'Lightsaber', does: 'cuts clean through', dmg: 180, reach: 1, speed: 1, time: 1, verb: 'Sliced' },
    axe: { cls: 'Thrown', name: 'Ice axe', does: 'slow, brutal', dmg: 340, reach: 0.8, speed: 0.8, time: 0.9, verb: 'Chopped' },
katana: { cls: 'Thrown', name: 'Katana', does: 'quick, with a long reach', dmg: 150, reach: 1.5, speed: 1.4, time: 1, verb: 'Carved' },
    bat: { cls: 'Thrown', name: 'Spiked bat', does: 'knocks them flying', dmg: 240, reach: 1.1, speed: 0.95, time: 1.1, verb: 'Batted' }
  };
  // Power-ups from chests. `odds` is each one's share of 100; those with a `time` run for that many seconds.
  const POWERS = {
    ammo: { name: 'Max ammo', does: 'every weapon you own is full', odds: 22 },
    camo: { name: 'Camo', does: 'enemies can\'t see you for 15 seconds', odds: 16, time: 15 },
    regen: { name: 'Regen', does: '10 health a second for 10 seconds', odds: 18, time: 10 },
    speed: { name: 'Speed', does: '30% quicker for 30 seconds', odds: 18, time: 30 },
    points: { name: 'Double points', does: 'for 30 seconds', odds: 14, time: 30 },
    nuke: { name: 'Nuke', does: 'kills everything on the map', odds: 6 },
    upgrade: { name: 'Weapon upgrade', does: 'your weapon goes up a tier', odds: 6 }
  };
  /* What everything costs, in points */
  const COST = {
    chest: 1500, golden: 3000,
    walls: { sidearm: 4000, burst: 4500, smg: 5000, pump: 5000, marksman: 5500 }, refill: 0.5,      // more bullets for one you own: half price
    tier: [0, 0, 5000, 10000, 20000, 40000], reroll: 7500                      // to reach that tier, and to change the effect, which always leaves you on tier 4
  };
  const POWER_ODDS = 20;                                   // chance in 100 that a chest holds a power-up instead of a weapon
  const BOOST = [1, 1, 1.5, 2.25, 2.25, 2.25], ROMAN = ['', 'I', 'II', 'III', 'IV', 'V'];             // damage at each tier
  /* Special effects, from tier 4. chance = in 100, for a shot from a gun that gets one off every 0.75 seconds, reloads included.
     Slower guns are likelier to set one off with each shot and faster ones less so, in proportion, so over a minute's
     shooting they come out about even. A shot only rolls once, however many it hits. rest = seconds before it can happen again */
  const FX = {
    mutiny: { name: 'Mutiny', chance: 9, rest: 6, color: [0.35, 1, 0.45] },
    sith: { name: 'Sith Lord', chance: 22, rest: 2.5, color: [0.55, 0.62, 1] },
    inferno: { name: 'Towering Inferno', chance: 24, rest: 2.5, color: [1, 0.45, 0.1] },
    star: { name: 'Interstellar', chance: 13, rest: 5, color: [0.7, 0.35, 1] },
    snow: { name: 'Snowpiercer', chance: 18, rest: 4, color: [0.6, 0.9, 1] }
  };
  const shotTime = S => S.rate + S.reload * config.reloadPace / S.mag;        // seconds a shot really takes
  const fxOdds = (S, kind) => FX[kind].chance * Math.min(2.5, shotTime(S) / 0.75);
  const ITEM = id => ARMS[id] || THROWN[id] || POWERS[id];
  // The stronger it is, the rarer it is. odds = chance in 100, golden = the same from a golden chest.
  const TIERS = [
    { name: 'Common', odds: 48, golden: 0, color: [0.8, 0.84, 0.9], arms: ['bolt', 'marksman', 'pump', 'smg', 'sidearm', 'burst'] },
    { name: 'Uncommon', odds: 29, golden: 30, color: [0.35, 0.95, 0.4], arms: ['revolver', 'double', 'rifle', 'garand', 'grenade', 'axe', 'katana', 'bat', 'saber'] },
    { name: 'Rare', odds: 15, golden: 38, color: [0.3, 0.6, 1], arms: ['sweeper', 'flame', 'freeze', 'avalanche'] },
    { name: 'Epic', odds: 6, golden: 21, color: [0.75, 0.35, 1], arms: ['minigun', 'rocket', 'rail', 'laser'] },
    { name: 'Legendary', odds: 2, golden: 11, color: [1, 0.7, 0.12], arms: ['arc', 'hole', 'horn', 'goose', 'sat', 'lucky'] }
  ];
  const POWER_TIER = { name: 'Power-up', color: [1, 0.35, 0.75] };
  const tierOf = id => TIERS.find(t => t.arms.includes(id)) || (POWERS[id] ? POWER_TIER : TIERS[0]);
  const css = c => `rgb(${c.map(v => Math.round(v * 255)).join(' ')})`;

  /* The garage. Speeds and power are multiples of config.topSpeed and config.engine; grip pulls slides straight.
     shell: [z, half width, underside, wing tops, centre line], tail to nose. cabin: [z, half width at the doors, at the roof, roof height], nose to tail.
     roof and sides are the stretches of cabin that are painted metal instead of glass. */
  const MODELS = {
    vette: { name: 'Corvette C6', top: 1, power: 1, turn: 1, grip: 4.6, axles: [1.35, -1.34], len: 2.2, base: 0.8, spokes: 5, note: [34, 82, 0.5, 900],
      shell: [[-2.2, 0.72, 0.42, 0.8, 0.82], [-2.14, 0.82, 0.32, 0.89, 0.9], [-1.85, 0.9, 0.24, 0.955, 0.93], [-1.35, 0.935, 0.2, 0.965, 0.92], [-0.85, 0.905, 0.18, 0.91, 0.9], [-0.2, 0.875, 0.17, 0.87, 0.88], [0.5, 0.875, 0.17, 0.865, 0.88], [0.95, 0.9, 0.18, 0.88, 0.87], [1.35, 0.925, 0.2, 0.865, 0.81], [1.75, 0.885, 0.2, 0.77, 0.72], [2.02, 0.8, 0.22, 0.65, 0.62], [2.18, 0.66, 0.26, 0.54, 0.54], [2.25, 0.48, 0.32, 0.47, 0.47]],
      cabin: [[1.02, 0.7, 0.66, 0.87], [0.55, 0.75, 0.64, 1.06], [0.15, 0.76, 0.6, 1.19], [-0.2, 0.77, 0.58, 1.235], [-0.62, 0.77, 0.565, 1.225], [-0.9, 0.76, 0.55, 1.185], [-1.1, 0.75, 0.53, 1.145], [-1.55, 0.7, 0.48, 1.02], [-1.95, 0.6, 0.42, 0.92]], roof: [0.17, -0.62], band: [-0.62, -0.9] },
    mustang: { name: 'Ford Mustang 302', top: 0.93, power: 1.02, turn: 0.95, grip: 2.9, axles: [1.5, -1.28], len: 2.36, base: 0.84, spokes: 5, note: [28, 74, 0.5, 760],
      shell: [[-2.3, 0.8, 0.42, 0.85, 0.85], [-2.25, 0.87, 0.36, 0.95, 0.95], [-1.9, 0.9, 0.3, 0.98, 0.97], [-1.28, 0.91, 0.24, 0.98, 0.95], [-0.6, 0.9, 0.22, 0.93, 0.91], [0.4, 0.89, 0.22, 0.92, 0.91], [1, 0.9, 0.22, 0.94, 0.95], [1.5, 0.905, 0.24, 0.93, 0.94], [2.05, 0.88, 0.28, 0.89, 0.88], [2.32, 0.85, 0.34, 0.84, 0.84], [2.42, 0.81, 0.42, 0.77, 0.77]],
      cabin: [[0.88, 0.74, 0.69, 0.94], [0.5, 0.77, 0.64, 1.15], [0.18, 0.78, 0.61, 1.31], [-0.05, 0.78, 0.6, 1.35], [-0.5, 0.78, 0.585, 1.34], [-1.1, 0.77, 0.56, 1.22], [-1.95, 0.74, 0.54, 0.98]], roof: [0.16, -0.75], sides: [-0.72, -1.93] },
    supra: { name: 'Toyota Supra Mk4', top: 1.08, power: 1, turn: 1, grip: 4.4, axles: [1.28, -1.27], len: 2.24, base: 0.8, spokes: 5, note: [48, 112, 1.5, 1100],
      shell: [[-2.2, 0.7, 0.42, 0.8, 0.82], [-2.12, 0.82, 0.34, 0.9, 0.92], [-1.8, 0.89, 0.28, 0.96, 0.95], [-1.27, 0.905, 0.24, 0.97, 0.94], [-0.7, 0.88, 0.2, 0.91, 0.9], [0.3, 0.875, 0.2, 0.88, 0.89], [0.9, 0.89, 0.2, 0.89, 0.88], [1.28, 0.9, 0.22, 0.88, 0.84], [1.75, 0.87, 0.23, 0.78, 0.75], [2.08, 0.76, 0.25, 0.66, 0.65], [2.25, 0.58, 0.3, 0.55, 0.55], [2.3, 0.44, 0.34, 0.48, 0.48]],
      cabin: [[0.98, 0.7, 0.66, 0.88], [0.5, 0.75, 0.63, 1.11], [0.1, 0.76, 0.6, 1.27], [-0.25, 0.77, 0.59, 1.3], [-0.7, 0.765, 0.575, 1.27], [-1.2, 0.74, 0.54, 1.14], [-1.85, 0.65, 0.46, 0.95]], roof: [0.12, -0.76], sides: [-0.66, -1.06] },
    rx7: { name: 'Mazda RX-7', top: 0.98, power: 0.98, turn: 1.2, grip: 4, axles: [1.21, -1.21], len: 2.12, base: 0.77, spokes: 5, note: [66, 190, 1.01, 1500],
      shell: [[-2.1, 0.66, 0.42, 0.76, 0.78], [-2, 0.8, 0.34, 0.86, 0.88], [-1.7, 0.87, 0.27, 0.93, 0.92], [-1.21, 0.885, 0.22, 0.945, 0.91], [-0.7, 0.85, 0.19, 0.88, 0.87], [0.2, 0.84, 0.19, 0.84, 0.86], [0.8, 0.86, 0.2, 0.86, 0.83], [1.21, 0.88, 0.22, 0.87, 0.79], [1.65, 0.84, 0.22, 0.76, 0.7], [1.95, 0.74, 0.24, 0.62, 0.6], [2.12, 0.56, 0.28, 0.5, 0.5], [2.17, 0.4, 0.32, 0.44, 0.44]],
      cabin: [[0.83, 0.66, 0.62, 0.84], [0.42, 0.71, 0.59, 1.06], [0.05, 0.72, 0.565, 1.21], [-0.3, 0.73, 0.555, 1.24], [-0.7, 0.72, 0.54, 1.2], [-1.15, 0.69, 0.5, 1.07], [-1.7, 0.59, 0.42, 0.92]], roof: [0.07, -0.7], sides: [-0.62, -0.95] },
    skyline: { name: 'Skyline GT-R R34', top: 1.02, power: 1.15, turn: 1.08, grip: 7, axles: [1.33, -1.33], len: 2.28, base: 0.86, spokes: 6, note: [44, 104, 1.5, 980],
      shell: [[-2.3, 0.8, 0.4, 0.88, 0.88], [-2.22, 0.87, 0.32, 0.98, 0.98], [-1.85, 0.9, 0.28, 1.01, 0.99], [-1.33, 0.91, 0.24, 1.01, 0.98], [-0.7, 0.885, 0.22, 0.95, 0.93], [0.3, 0.88, 0.22, 0.92, 0.92], [0.9, 0.89, 0.22, 0.94, 0.93], [1.33, 0.905, 0.24, 0.94, 0.91], [1.8, 0.885, 0.22, 0.88, 0.85], [2.15, 0.84, 0.2, 0.78, 0.76], [2.3, 0.76, 0.2, 0.66, 0.66]],
      cabin: [[0.95, 0.75, 0.7, 0.93], [0.55, 0.79, 0.65, 1.16], [0.2, 0.8, 0.63, 1.34], [0, 0.805, 0.625, 1.385], [-0.5, 0.805, 0.62, 1.4], [-0.88, 0.8, 0.61, 1.375], [-1.05, 0.79, 0.6, 1.33], [-1.38, 0.76, 0.585, 1.14], [-1.66, 0.72, 0.57, 1]], roof: [0.17, -1.03], sides: [-0.98, -1.64] },
    golf: { name: 'Golf Mk4 1.9 TDI', top: 0.8, power: 0.86, turn: 1.14, grip: 5.4, axles: [1.26, -1.25], len: 2.04, base: 0.86, spokes: 6, diesel: true, note: [25, 40, 2, 620],
      shell: [[-2, 0.78, 0.36, 0.88, 0.88], [-1.96, 0.84, 0.3, 0.96, 0.96], [-1.6, 0.865, 0.26, 0.97, 0.96], [-1.25, 0.875, 0.24, 0.96, 0.95], [-0.5, 0.86, 0.22, 0.93, 0.92], [0.4, 0.855, 0.22, 0.92, 0.92], [0.9, 0.86, 0.22, 0.94, 0.95], [1.26, 0.875, 0.24, 0.92, 0.94], [1.7, 0.855, 0.24, 0.85, 0.86], [1.98, 0.81, 0.26, 0.76, 0.76], [2.1, 0.72, 0.3, 0.62, 0.62]],
      cabin: [[0.98, 0.74, 0.69, 0.94], [0.6, 0.78, 0.65, 1.17], [0.25, 0.8, 0.63, 1.4], [0.05, 0.8, 0.625, 1.455], [-0.5, 0.8, 0.62, 1.475], [-1.05, 0.8, 0.61, 1.46], [-1.45, 0.79, 0.6, 1.41], [-1.65, 0.785, 0.6, 1.32], [-1.93, 0.77, 0.62, 0.97]], roof: [0.22, -1.58], sides: [-1.12, -1.93], doors: 4 },
    mk4r32: { name: 'Golf Mk4 R32', paint: ['Deep Blue Pearl', 0.008, 0.035, 0.27], rim: [0.8, 0.83, 0.88], top: 1, power: 1.02, turn: 1.14, grip: 5.8, axles: [1.26, -1.25], len: 2.06, base: 0.86, spokes: 10, note: [44, 118, 1.5, 1050],
      shell: [[-2.02, 0.79, 0.34, 0.88, 0.88], [-1.98, 0.85, 0.27, 0.96, 0.96], [-1.6, 0.875, 0.24, 0.97, 0.96], [-1.25, 0.885, 0.23, 0.96, 0.95], [-0.5, 0.865, 0.21, 0.93, 0.92], [0.4, 0.86, 0.21, 0.92, 0.92], [0.9, 0.865, 0.21, 0.94, 0.95], [1.26, 0.885, 0.23, 0.93, 0.95], [1.7, 0.865, 0.22, 0.89, 0.905], [2, 0.83, 0.22, 0.83, 0.835], [2.13, 0.76, 0.25, 0.74, 0.74]],
      cabin: [[0.98, 0.74, 0.69, 0.94], [0.6, 0.78, 0.65, 1.17], [0.25, 0.8, 0.63, 1.4], [0.05, 0.8, 0.625, 1.455], [-0.5, 0.8, 0.62, 1.475], [-1.05, 0.8, 0.61, 1.46], [-1.45, 0.79, 0.6, 1.41], [-1.65, 0.785, 0.6, 1.32], [-1.93, 0.77, 0.62, 0.97]], roof: [0.22, -1.58], sides: [-1.12, -1.93] },
    rs6: { name: 'ABT Audi RS6 C8', kit: 'tuner', hatch: true, black: true, heft: 1.45, quarter: [-1.28, -1.84], paint: ['blacked-out', 0.012, 0.012, 0.015], top: 1.17, power: 1.3, turn: 1.04, grip: 6.4, axles: [1.5, -1.44], len: 2.5, base: 0.9, spokes: 10, rim: [0.03, 0.03, 0.036], note: [30, 88, 0.5, 900],
      shell: [[-2.47, 0.84, 0.38, 0.92, 0.92], [-2.41, 0.92, 0.3, 1.0, 1.0], [-2.05, 0.94, 0.25, 1.015, 1.0], [-1.44, 0.965, 0.23, 1.0, 0.99], [-0.6, 0.91, 0.2, 0.955, 0.94], [0.4, 0.905, 0.2, 0.93, 0.94], [1.05, 0.93, 0.2, 0.96, 0.97], [1.5, 0.965, 0.22, 0.95, 0.965], [2.02, 0.94, 0.22, 0.905, 0.92], [2.36, 0.89, 0.23, 0.86, 0.865], [2.5, 0.83, 0.26, 0.78, 0.78]],
      cabin: [[1.08, 0.78, 0.73, 0.96], [0.64, 0.82, 0.68, 1.18], [0.22, 0.84, 0.65, 1.385], [-0.02, 0.84, 0.645, 1.425], [-0.55, 0.84, 0.64, 1.44], [-1.2, 0.835, 0.63, 1.42], [-1.75, 0.825, 0.615, 1.375], [-1.98, 0.815, 0.61, 1.27], [-2.3, 0.79, 0.62, 1.01]], roof: [0.2, -1.9], sides: [-1.14, -2.3], doors: 4 },
    // Tuners
    silvia: { name: 'Nissan Silvia S15', kit: 'tuner', top: 0.98, power: 1.02, turn: 1.2, grip: 3.1, axles: [1.27, -1.27], len: 2.2, base: 0.82, spokes: 6, rim: [0.88, 0.89, 0.92], neon: [0.55, 0.1, 1], note: [50, 120, 1.5, 1200],
      shell: [[-2.2, 0.74, 0.42, 0.84, 0.85], [-2.12, 0.82, 0.34, 0.94, 0.94], [-1.8, 0.865, 0.28, 0.97, 0.96], [-1.27, 0.88, 0.24, 0.96, 0.94], [-0.6, 0.855, 0.21, 0.91, 0.9], [0.3, 0.85, 0.21, 0.89, 0.9], [0.9, 0.86, 0.21, 0.9, 0.9], [1.27, 0.875, 0.23, 0.88, 0.87], [1.75, 0.85, 0.22, 0.79, 0.78], [2.05, 0.76, 0.23, 0.68, 0.68], [2.2, 0.6, 0.28, 0.58, 0.58]],
      cabin: [[0.93, 0.7, 0.66, 0.9], [0.5, 0.74, 0.62, 1.11], [0.12, 0.75, 0.6, 1.26], [-0.1, 0.755, 0.59, 1.3], [-0.5, 0.75, 0.585, 1.305], [-0.85, 0.745, 0.57, 1.26], [-1.15, 0.73, 0.55, 1.15], [-1.45, 0.7, 0.53, 1], [-1.62, 0.67, 0.52, 0.95]], roof: [0.1, -0.9], sides: [-0.86, -1.55] },
    ae86: { name: 'Toyota AE86', kit: 'tuner', top: 0.86, power: 0.92, turn: 1.3, grip: 2.7, axles: [1.2, -1.2], len: 2.04, base: 0.79, spokes: 8, rim: [0.12, 0.12, 0.14], neon: [1, 0.75, 0.2], note: [62, 170, 2, 1500],
      shell: [[-2, 0.74, 0.38, 0.84, 0.84], [-1.94, 0.8, 0.32, 0.9, 0.9], [-1.55, 0.815, 0.27, 0.9, 0.89], [-1.2, 0.825, 0.25, 0.89, 0.88], [-0.5, 0.81, 0.22, 0.86, 0.86], [0.4, 0.805, 0.22, 0.85, 0.86], [0.9, 0.81, 0.22, 0.86, 0.87], [1.22, 0.82, 0.24, 0.83, 0.84], [1.65, 0.805, 0.24, 0.76, 0.77], [1.98, 0.76, 0.26, 0.68, 0.68], [2.08, 0.68, 0.32, 0.58, 0.58]],
      cabin: [[0.9, 0.7, 0.65, 0.87], [0.55, 0.73, 0.62, 1.07], [0.2, 0.74, 0.6, 1.26], [0, 0.745, 0.59, 1.31], [-0.4, 0.745, 0.585, 1.325], [-0.8, 0.74, 0.575, 1.29], [-1.1, 0.73, 0.565, 1.2], [-1.5, 0.71, 0.555, 1.04], [-1.9, 0.69, 0.55, 0.9]], roof: [0.17, -0.84], sides: [-1.16, -1.85] },
    impreza: { name: 'Subaru Impreza WRX', kit: 'rally', paint: ['blue', 0.012, 0.05, 0.36], livery: { no: '7', bands: [[0.5, 0.2, 0.95, 0.72, 0.04]] }, top: 0.96, power: 1.12, turn: 1.13, grip: 6.6, axles: [1.27, -1.27], len: 2.16, base: 0.86, spokes: 5, rim: [0.85, 0.6, 0.16], neon: [0.1, 0.45, 1], note: [34, 88, 0.75, 900],
      shell: [[-2.15, 0.78, 0.4, 0.9, 0.9], [-2.08, 0.85, 0.32, 0.98, 0.98], [-1.75, 0.885, 0.28, 1, 0.99], [-1.27, 0.9, 0.25, 1, 0.98], [-0.6, 0.86, 0.22, 0.94, 0.93], [0.3, 0.855, 0.22, 0.92, 0.93], [0.9, 0.875, 0.22, 0.94, 0.95], [1.27, 0.89, 0.24, 0.92, 0.93], [1.7, 0.865, 0.22, 0.86, 0.87], [2.02, 0.8, 0.21, 0.76, 0.76], [2.16, 0.7, 0.23, 0.64, 0.64]],
      cabin: [[0.97, 0.74, 0.69, 0.94], [0.56, 0.78, 0.65, 1.17], [0.2, 0.79, 0.625, 1.36], [0, 0.79, 0.62, 1.4], [-0.45, 0.79, 0.615, 1.42], [-0.85, 0.785, 0.6, 1.39], [-1.02, 0.775, 0.595, 1.34], [-1.32, 0.75, 0.58, 1.16], [-1.58, 0.71, 0.56, 1]], roof: [0.18, -1], sides: [-1, -1.56], doors: 4 },
    nsx: { name: 'Honda NSX', kit: 'tuner', top: 1.07, power: 1.04, turn: 1.12, grip: 5.2, axles: [1.3, -1.25], len: 2.2, base: 0.78, spokes: 7, rim: [0.62, 0.64, 0.68], neon: [1, 0.08, 0.12], note: [56, 155, 1.5, 1450],
      shell: [[-2.2, 0.76, 0.4, 0.82, 0.84], [-2.12, 0.83, 0.33, 0.92, 0.94], [-1.8, 0.875, 0.27, 0.95, 0.95], [-1.25, 0.9, 0.23, 0.95, 0.94], [-0.6, 0.87, 0.19, 0.88, 0.88], [0.3, 0.855, 0.19, 0.83, 0.85], [0.9, 0.865, 0.19, 0.84, 0.8], [1.3, 0.88, 0.21, 0.82, 0.74], [1.7, 0.84, 0.21, 0.73, 0.67], [2.02, 0.74, 0.23, 0.6, 0.58], [2.2, 0.56, 0.28, 0.48, 0.48]],
      cabin: [[1.15, 0.68, 0.62, 0.82], [0.65, 0.74, 0.58, 1.02], [0.3, 0.75, 0.55, 1.14], [-0.1, 0.75, 0.55, 1.17], [-0.5, 0.74, 0.54, 1.13], [-1, 0.7, 0.5, 1.02], [-1.6, 0.62, 0.44, 0.96]], roof: [0.3, -0.5], sides: [-0.55, -1.05] },
    // Hot hatches
    civic: { name: 'Honda Civic Type R EK9', kit: 'tuner', hatch: true, top: 0.93, power: 0.98, turn: 1.24, grip: 3.2, axles: [1.3, -1.28], len: 2.08, base: 0.85, spokes: 5, rim: [0.9, 0.91, 0.94], neon: [1, 0.1, 0.1], note: [64, 185, 2, 1700],
      shell: [[-2.02, 0.76, 0.36, 0.86, 0.86], [-1.96, 0.83, 0.3, 0.94, 0.94], [-1.6, 0.855, 0.26, 0.95, 0.94], [-1.28, 0.865, 0.24, 0.94, 0.93], [-0.5, 0.85, 0.22, 0.91, 0.9], [0.4, 0.845, 0.22, 0.89, 0.9], [0.9, 0.85, 0.22, 0.9, 0.9], [1.3, 0.865, 0.24, 0.87, 0.87], [1.7, 0.845, 0.23, 0.79, 0.79], [2, 0.79, 0.24, 0.7, 0.7], [2.12, 0.68, 0.28, 0.58, 0.58]],
      cabin: [[1.02, 0.73, 0.67, 0.9], [0.62, 0.77, 0.63, 1.13], [0.26, 0.785, 0.61, 1.33], [0.05, 0.785, 0.605, 1.385], [-0.5, 0.785, 0.6, 1.4], [-1.05, 0.78, 0.59, 1.37], [-1.42, 0.77, 0.58, 1.3], [-1.62, 0.76, 0.575, 1.2], [-1.94, 0.74, 0.59, 0.96]], roof: [0.24, -1.5], sides: [-1.02, -1.94] },
    glanza: { name: 'Toyota Starlet Glanza V', kit: 'tuner', hatch: true, top: 0.86, power: 0.94, turn: 1.32, grip: 3, axles: [1.15, -1.15], len: 1.92, base: 0.86, spokes: 8, rim: [0.85, 0.6, 0.16], neon: [0.1, 1, 0.8], note: [58, 160, 2, 1500],
      shell: [[-1.86, 0.74, 0.36, 0.86, 0.86], [-1.8, 0.8, 0.3, 0.95, 0.95], [-1.5, 0.825, 0.26, 0.96, 0.95], [-1.15, 0.84, 0.24, 0.95, 0.94], [-0.5, 0.82, 0.22, 0.92, 0.91], [0.4, 0.815, 0.22, 0.9, 0.9], [0.8, 0.82, 0.22, 0.91, 0.91], [1.15, 0.84, 0.24, 0.89, 0.9], [1.55, 0.815, 0.23, 0.82, 0.83], [1.82, 0.76, 0.25, 0.72, 0.73], [1.94, 0.66, 0.29, 0.6, 0.6]],
      cabin: [[0.9, 0.71, 0.66, 0.91], [0.55, 0.75, 0.63, 1.15], [0.22, 0.765, 0.61, 1.37], [0, 0.765, 0.605, 1.43], [-0.45, 0.765, 0.6, 1.45], [-0.95, 0.76, 0.59, 1.43], [-1.32, 0.75, 0.58, 1.37], [-1.52, 0.745, 0.575, 1.25], [-1.79, 0.73, 0.58, 0.97]], roof: [0.2, -1.42], sides: [-0.98, -1.79] },
    delta: { name: 'Lancia Delta Integrale', kit: 'rally', hatch: true, paint: ['white', 0.88, 0.89, 0.9], livery: { no: '3', bands: [[0.52, 0.07, 0.03, 0.06, 0.25], [0.45, 0.05, 0.25, 0.6, 0.85], [0.39, 0.05, 0.8, 0.04, 0.05]], top: [[-0.12, 0.13, 0.03, 0.06, 0.25], [0, 0.09, 0.25, 0.6, 0.85], [0.1, 0.09, 0.8, 0.04, 0.05]] }, top: 0.96, power: 1.08, turn: 1.18, grip: 5.6, axles: [1.27, -1.24], len: 1.98, base: 0.87, spokes: 5, rim: [0.9, 0.9, 0.92], neon: [0.15, 0.35, 1], note: [44, 120, 2, 1150],
      shell: [[-1.94, 0.78, 0.36, 0.88, 0.88], [-1.9, 0.85, 0.3, 0.96, 0.96], [-1.6, 0.885, 0.26, 0.98, 0.96], [-1.24, 0.9, 0.24, 0.98, 0.95], [-0.5, 0.86, 0.22, 0.93, 0.92], [0.4, 0.855, 0.22, 0.92, 0.92], [0.9, 0.875, 0.22, 0.94, 0.95], [1.27, 0.895, 0.24, 0.93, 0.93], [1.7, 0.875, 0.25, 0.88, 0.88], [1.94, 0.84, 0.28, 0.83, 0.83], [2, 0.78, 0.32, 0.76, 0.76]],
      cabin: [[0.88, 0.75, 0.7, 0.94], [0.58, 0.78, 0.67, 1.18], [0.3, 0.8, 0.65, 1.39], [0.1, 0.8, 0.645, 1.43], [-0.45, 0.8, 0.64, 1.45], [-1, 0.8, 0.635, 1.44], [-1.5, 0.79, 0.625, 1.4], [-1.66, 0.785, 0.625, 1.28], [-1.87, 0.77, 0.63, 0.98]], roof: [0.28, -1.56], sides: [-1.1, -1.87], doors: 4 },
    cossie: { name: 'Ford Escort RS Cosworth', kit: 'rally', hatch: true, paint: ['white', 0.88, 0.89, 0.9], livery: { no: '9', bands: [[0.42, 0.24, 0.02, 0.1, 0.45], [0.58, 0.06, 0.85, 0.35, 0.03]], top: [[-0.2, 0.2, 0.02, 0.1, 0.45], [0.2, 0.2, 0.85, 0.35, 0.03]] }, top: 1, power: 1.08, turn: 1.14, grip: 5, axles: [1.28, -1.27], len: 2.12, base: 0.86, spokes: 5, rim: [0.7, 0.72, 0.76], neon: [0.7, 0.1, 1], note: [42, 115, 2, 1050],
      shell: [[-2.1, 0.79, 0.38, 0.88, 0.88], [-2.04, 0.86, 0.31, 0.96, 0.96], [-1.7, 0.89, 0.27, 0.98, 0.97], [-1.27, 0.905, 0.24, 0.98, 0.96], [-0.6, 0.87, 0.22, 0.93, 0.92], [0.3, 0.865, 0.22, 0.91, 0.91], [0.9, 0.88, 0.22, 0.93, 0.94], [1.28, 0.9, 0.24, 0.91, 0.91], [1.7, 0.875, 0.23, 0.84, 0.84], [2.02, 0.82, 0.22, 0.74, 0.74], [2.15, 0.72, 0.25, 0.62, 0.62]],
      cabin: [[0.98, 0.75, 0.69, 0.93], [0.6, 0.79, 0.65, 1.16], [0.24, 0.8, 0.625, 1.37], [0.02, 0.8, 0.62, 1.42], [-0.45, 0.8, 0.615, 1.435], [-0.95, 0.79, 0.605, 1.4], [-1.35, 0.775, 0.59, 1.28], [-1.65, 0.76, 0.58, 1.13], [-1.95, 0.74, 0.565, 0.98]], roof: [0.22, -1.3], sides: [-1.05, -1.95] },
    rs3: { name: 'Audi RS3', kit: 'tuner', hatch: true, black: true, paint: ['blacked-out', 0.012, 0.012, 0.015], top: 1.08, power: 1.16, turn: 1.12, grip: 6, axles: [1.32, -1.3], len: 2.14, base: 0.88, spokes: 10, rim: [0.035, 0.035, 0.042], note: [38, 112, 2.5, 1150],
      shell: [[-2.12, 0.79, 0.38, 0.9, 0.9], [-2.06, 0.86, 0.31, 0.98, 0.98], [-1.7, 0.89, 0.26, 0.99, 0.98], [-1.3, 0.91, 0.24, 0.98, 0.97], [-0.6, 0.87, 0.21, 0.94, 0.93], [0.3, 0.865, 0.21, 0.92, 0.93], [0.9, 0.885, 0.21, 0.95, 0.96], [1.32, 0.915, 0.23, 0.94, 0.95], [1.75, 0.89, 0.23, 0.88, 0.89], [2.05, 0.84, 0.24, 0.81, 0.81], [2.17, 0.75, 0.27, 0.71, 0.71]],
      cabin: [[1.02, 0.75, 0.7, 0.95], [0.6, 0.79, 0.66, 1.18], [0.22, 0.81, 0.635, 1.4], [0, 0.81, 0.63, 1.445], [-0.5, 0.81, 0.625, 1.46], [-1.05, 0.8, 0.615, 1.435], [-1.45, 0.79, 0.605, 1.38], [-1.7, 0.78, 0.6, 1.26], [-1.98, 0.76, 0.61, 0.99]], roof: [0.2, -1.6], sides: [-1.16, -1.98], doors: 4 },
    chaser: { name: 'Toyota Chaser Tourer V', kit: 'tuner', paint: ['white', 0.88, 0.89, 0.9], top: 1, power: 1.06, turn: 1.14, grip: 3.2, axles: [1.4, -1.34], len: 2.38, base: 0.87, spokes: 6, rim: [0.3, 0.31, 0.34], note: [48, 114, 1.5, 1080],
      shell: [[-2.36, 0.79, 0.4, 0.9, 0.9], [-2.28, 0.85, 0.32, 0.98, 0.98], [-1.9, 0.88, 0.28, 1, 0.99], [-1.34, 0.895, 0.24, 0.99, 0.97], [-0.7, 0.87, 0.21, 0.94, 0.93], [0.3, 0.865, 0.21, 0.92, 0.92], [0.95, 0.875, 0.21, 0.93, 0.92], [1.4, 0.89, 0.23, 0.91, 0.89], [1.9, 0.865, 0.22, 0.83, 0.82], [2.2, 0.8, 0.21, 0.74, 0.74], [2.36, 0.69, 0.24, 0.63, 0.63]],
      cabin: [[0.98, 0.74, 0.7, 0.93], [0.6, 0.78, 0.66, 1.15], [0.22, 0.795, 0.635, 1.36], [0, 0.8, 0.625, 1.405], [-0.45, 0.8, 0.62, 1.425], [-0.9, 0.795, 0.61, 1.405], [-1.08, 0.79, 0.605, 1.37], [-1.4, 0.77, 0.6, 1.17], [-1.66, 0.745, 0.6, 1]], roof: [0.2, -1.06], sides: [-1.08, -1.64], doors: 4 },
    r32: { name: 'Skyline GT-R R32', kit: 'tuner', top: 1.01, power: 1.12, turn: 1.12, grip: 4.4, axles: [1.31, -1.31], len: 2.27, base: 0.85, spokes: 5, rim: [0.16, 0.16, 0.18], neon: [1, 0.12, 0.2], note: [45, 106, 1.5, 1000],
      shell: [[-2.26, 0.78, 0.4, 0.88, 0.88], [-2.18, 0.855, 0.32, 0.97, 0.97], [-1.85, 0.885, 0.28, 1, 0.98], [-1.31, 0.905, 0.24, 1, 0.96], [-0.7, 0.875, 0.21, 0.94, 0.92], [0.3, 0.87, 0.21, 0.91, 0.91], [0.9, 0.88, 0.21, 0.92, 0.91], [1.31, 0.9, 0.23, 0.91, 0.88], [1.8, 0.87, 0.22, 0.83, 0.81], [2.12, 0.81, 0.21, 0.74, 0.73], [2.26, 0.71, 0.23, 0.63, 0.63]],
      cabin: [[0.93, 0.74, 0.68, 0.91], [0.52, 0.78, 0.63, 1.14], [0.16, 0.79, 0.61, 1.3], [-0.05, 0.795, 0.605, 1.345], [-0.5, 0.795, 0.6, 1.36], [-0.85, 0.79, 0.59, 1.33], [-1.05, 0.78, 0.58, 1.27], [-1.4, 0.74, 0.56, 1.09], [-1.68, 0.7, 0.55, 0.98]], roof: [0.13, -1], sides: [-0.92, -1.66] },
    s2000: { name: 'Honda S2000', kit: 'tuner', top: 0.98, power: 1, turn: 1.24, grip: 3.6, axles: [1.2, -1.2], len: 2.08, base: 0.81, spokes: 6, rim: [0.62, 0.45, 0.2], neon: [1, 0.85, 0.1], note: [66, 195, 2, 1750],
      shell: [[-2.06, 0.74, 0.4, 0.83, 0.84], [-1.98, 0.82, 0.33, 0.92, 0.93], [-1.65, 0.865, 0.28, 0.95, 0.94], [-1.2, 0.88, 0.24, 0.95, 0.92], [-0.6, 0.855, 0.21, 0.89, 0.88], [0.3, 0.85, 0.21, 0.86, 0.87], [0.8, 0.86, 0.21, 0.87, 0.86], [1.2, 0.88, 0.23, 0.87, 0.83], [1.65, 0.845, 0.22, 0.77, 0.75], [1.95, 0.76, 0.23, 0.66, 0.65], [2.08, 0.62, 0.27, 0.56, 0.56]],
      cabin: [[0.62, 0.69, 0.65, 0.87], [0.25, 0.72, 0.61, 1.08], [-0.08, 0.73, 0.585, 1.24], [-0.4, 0.73, 0.58, 1.26], [-0.72, 0.72, 0.57, 1.22], [-1.05, 0.69, 0.55, 1.07], [-1.32, 0.65, 0.53, 0.95]], roof: [-0.06, -0.75], sides: [-0.73, -1.3] },
    e30: { name: 'BMW M3 E30', kit: 'tuner', top: 0.95, power: 0.98, turn: 1.24, grip: 3.3, axles: [1.3, -1.26], len: 2.16, base: 0.86, spokes: 10, rim: [0.8, 0.82, 0.86], neon: [0.2, 0.4, 1], note: [56, 150, 2, 1400],
      shell: [[-2.14, 0.77, 0.4, 0.92, 0.92], [-2.08, 0.83, 0.32, 0.98, 0.98], [-1.75, 0.87, 0.28, 0.99, 0.98], [-1.26, 0.89, 0.25, 0.99, 0.96], [-0.6, 0.845, 0.22, 0.93, 0.92], [0.3, 0.84, 0.22, 0.91, 0.91], [0.9, 0.855, 0.22, 0.92, 0.92], [1.3, 0.88, 0.24, 0.92, 0.91], [1.75, 0.855, 0.25, 0.87, 0.86], [2.05, 0.82, 0.24, 0.82, 0.82], [2.15, 0.77, 0.27, 0.76, 0.76]],
      cabin: [[0.82, 0.73, 0.69, 0.92], [0.5, 0.76, 0.65, 1.14], [0.2, 0.77, 0.63, 1.33], [0, 0.775, 0.625, 1.39], [-0.45, 0.775, 0.62, 1.41], [-0.85, 0.77, 0.61, 1.39], [-1, 0.765, 0.6, 1.35], [-1.22, 0.74, 0.59, 1.17], [-1.42, 0.715, 0.58, 1.01]], roof: [0.18, -0.98], sides: [-0.93, -1.4] },
    // Rally cars, in works colours. bands run along the doors: [height, depth, colour]; top ones over the bonnet and roof: [across, width, colour]
    stratos: { name: 'Lancia Stratos HF', kit: 'rally', paint: ['white', 0.88, 0.89, 0.9], livery: { no: '1', bands: [[0.4, 0.3, 0.02, 0.33, 0.14], [0.585, 0.05, 0.78, 0.04, 0.05]], top: [[-0.1, 0.2, 0.02, 0.33, 0.14], [0.1, 0.2, 0.78, 0.04, 0.05]] }, top: 0.96, power: 1.02, turn: 1.3, grip: 3.6, axles: [1.12, -1.06], len: 1.88, base: 0.78, spokes: 5, rim: [0.85, 0.6, 0.16], note: [44, 130, 1.5, 1350],
      shell: [[-1.82, 0.76, 0.42, 0.86, 0.87], [-1.74, 0.83, 0.34, 0.95, 0.95], [-1.45, 0.89, 0.28, 1, 0.97], [-1.06, 0.91, 0.24, 1, 0.95], [-0.5, 0.85, 0.2, 0.9, 0.88], [0.2, 0.83, 0.2, 0.84, 0.84], [0.7, 0.86, 0.2, 0.87, 0.8], [1.12, 0.89, 0.22, 0.88, 0.74], [1.5, 0.85, 0.23, 0.76, 0.66], [1.75, 0.76, 0.26, 0.6, 0.56], [1.86, 0.64, 0.3, 0.48, 0.48]],
      cabin: [[0.95, 0.66, 0.62, 0.77], [0.5, 0.72, 0.58, 1.02], [0.15, 0.73, 0.55, 1.14], [-0.2, 0.73, 0.54, 1.15], [-0.5, 0.72, 0.53, 1.12], [-1, 0.68, 0.52, 1.05], [-1.55, 0.6, 0.5, 0.98]], roof: [0.18, -0.45], sides: [-0.47, -1.5] },
    quattro: { name: 'Audi Sport Quattro S1', kit: 'rally', paint: ['white', 0.88, 0.89, 0.9], livery: { no: '5', bands: [[0.46, 0.12, 0.95, 0.68, 0.02], [0.35, 0.1, 0.75, 0.04, 0.05], [0.56, 0.08, 0.03, 0.03, 0.035]], top: [[-0.22, 0.16, 0.95, 0.68, 0.02], [0, 0.16, 0.75, 0.04, 0.05], [0.22, 0.16, 0.03, 0.03, 0.035]] }, top: 1.06, power: 1.24, turn: 1.16, grip: 5.6, axles: [1.2, -1.06], len: 2.08, base: 0.86, spokes: 6, rim: [0.9, 0.9, 0.92], note: [40, 118, 2.5, 1150],
      shell: [[-2, 0.8, 0.38, 0.9, 0.9], [-1.93, 0.87, 0.3, 0.98, 0.98], [-1.6, 0.92, 0.26, 1.01, 0.98], [-1.06, 0.945, 0.24, 1.01, 0.96], [-0.5, 0.88, 0.22, 0.94, 0.93], [0.3, 0.875, 0.22, 0.92, 0.93], [0.8, 0.91, 0.22, 0.95, 0.95], [1.2, 0.935, 0.24, 0.95, 0.94], [1.7, 0.9, 0.24, 0.88, 0.88], [2, 0.86, 0.24, 0.82, 0.82], [2.1, 0.8, 0.26, 0.76, 0.76]],
      cabin: [[0.88, 0.75, 0.7, 0.93], [0.55, 0.79, 0.66, 1.15], [0.24, 0.8, 0.64, 1.33], [0.05, 0.8, 0.635, 1.38], [-0.35, 0.8, 0.63, 1.395], [-0.72, 0.795, 0.62, 1.37], [-0.88, 0.79, 0.61, 1.33], [-1.22, 0.77, 0.59, 1.16], [-1.58, 0.74, 0.575, 0.99]], roof: [0.22, -0.86], sides: [-0.82, -1.55] },
    t16: { name: 'Peugeot 205 T16', kit: 'rally', hatch: true, paint: ['silver', 0.68, 0.7, 0.72], livery: { no: '2', bands: [[0.62, 0.05, 0.75, 0.04, 0.05], [0.55, 0.05, 0.95, 0.68, 0.02], [0.48, 0.05, 0.02, 0.3, 0.65], [0.41, 0.05, 0.03, 0.05, 0.2]], top: [[-0.15, 0.09, 0.75, 0.04, 0.05], [-0.05, 0.09, 0.95, 0.68, 0.02], [0.05, 0.09, 0.02, 0.3, 0.65], [0.15, 0.09, 0.03, 0.05, 0.2]] }, top: 0.98, power: 1.1, turn: 1.24, grip: 5.2, axles: [1.2, -1.2], len: 1.94, base: 0.87, spokes: 8, rim: [0.9, 0.9, 0.92], note: [50, 138, 2, 1300],
      shell: [[-1.88, 0.78, 0.38, 0.88, 0.88], [-1.82, 0.86, 0.32, 0.98, 0.98], [-1.55, 0.92, 0.27, 1.02, 1], [-1.2, 0.945, 0.24, 1.02, 0.98], [-0.5, 0.87, 0.22, 0.93, 0.92], [0.3, 0.865, 0.22, 0.9, 0.9], [0.8, 0.89, 0.22, 0.91, 0.9], [1.2, 0.92, 0.24, 0.9, 0.88], [1.6, 0.87, 0.24, 0.8, 0.78], [1.85, 0.8, 0.26, 0.7, 0.7], [1.95, 0.7, 0.3, 0.6, 0.6]],
      cabin: [[0.95, 0.73, 0.68, 0.89], [0.58, 0.77, 0.64, 1.15], [0.24, 0.785, 0.62, 1.36], [0.02, 0.785, 0.615, 1.41], [-0.45, 0.785, 0.61, 1.425], [-0.95, 0.78, 0.6, 1.4], [-1.3, 0.77, 0.59, 1.33], [-1.5, 0.76, 0.585, 1.22], [-1.78, 0.74, 0.59, 1]], roof: [0.22, -1.4], sides: [-1, -1.78] },
    mk2: { name: 'Ford Escort RS1800 Mk2', kit: 'rally', paint: ['white', 0.88, 0.89, 0.9], livery: { no: '6', bands: [[0.42, 0.26, 0.02, 0.05, 0.25], [0.575, 0.03, 0.85, 0.65, 0.2], [0.62, 0.035, 0.75, 0.04, 0.05]], top: [[0, 0.5, 0.02, 0.05, 0.25]] }, top: 0.88, power: 0.94, turn: 1.32, grip: 2.8, axles: [1.25, -1.15], len: 2, base: 0.86, spokes: 8, rim: [0.85, 0.6, 0.16], note: [58, 165, 2, 1450],
      shell: [[-1.98, 0.76, 0.38, 0.9, 0.9], [-1.92, 0.81, 0.32, 0.96, 0.96], [-1.55, 0.83, 0.28, 0.97, 0.96], [-1.15, 0.85, 0.25, 0.96, 0.95], [-0.5, 0.81, 0.23, 0.92, 0.92], [0.4, 0.805, 0.23, 0.9, 0.91], [0.85, 0.815, 0.23, 0.91, 0.92], [1.25, 0.845, 0.25, 0.91, 0.91], [1.65, 0.82, 0.26, 0.88, 0.87], [1.93, 0.79, 0.3, 0.84, 0.84], [2, 0.75, 0.36, 0.78, 0.78]],
      cabin: [[0.82, 0.7, 0.66, 0.92], [0.52, 0.73, 0.63, 1.14], [0.24, 0.74, 0.61, 1.33], [0.05, 0.745, 0.605, 1.385], [-0.4, 0.745, 0.6, 1.4], [-0.78, 0.74, 0.59, 1.38], [-0.92, 0.73, 0.585, 1.34], [-1.14, 0.71, 0.57, 1.15], [-1.34, 0.69, 0.56, 0.98]], roof: [0.22, -0.9], sides: [-0.92, -1.32] },
    evo: { name: 'Mitsubishi Lancer Evo VI', kit: 'rally', paint: ['red', 0.72, 0.02, 0.03], livery: { no: '8', bands: [[0.42, 0.22, 0.88, 0.89, 0.9], [0.56, 0.03, 0.03, 0.03, 0.035]], top: [[-0.24, 0.2, 0.88, 0.89, 0.9], [0.24, 0.2, 0.88, 0.89, 0.9]] }, top: 1, power: 1.14, turn: 1.18, grip: 6, axles: [1.26, -1.26], len: 2.18, base: 0.87, spokes: 10, rim: [0.9, 0.9, 0.92], note: [46, 118, 2, 1100],
      shell: [[-2.16, 0.79, 0.4, 0.93, 0.93], [-2.1, 0.85, 0.32, 1, 1], [-1.75, 0.88, 0.28, 1.01, 1], [-1.26, 0.9, 0.25, 1, 0.98], [-0.6, 0.86, 0.22, 0.95, 0.94], [0.3, 0.855, 0.22, 0.93, 0.93], [0.9, 0.87, 0.22, 0.94, 0.94], [1.26, 0.895, 0.24, 0.92, 0.92], [1.7, 0.87, 0.22, 0.86, 0.86], [2.05, 0.82, 0.2, 0.77, 0.77], [2.18, 0.73, 0.22, 0.66, 0.66]],
      cabin: [[0.95, 0.74, 0.7, 0.94], [0.56, 0.78, 0.655, 1.17], [0.2, 0.79, 0.63, 1.37], [0, 0.795, 0.625, 1.415], [-0.45, 0.795, 0.62, 1.435], [-0.88, 0.79, 0.61, 1.415], [-1.06, 0.785, 0.605, 1.37], [-1.34, 0.76, 0.59, 1.18], [-1.58, 0.73, 0.58, 1.02]], roof: [0.18, -1.04], sides: [-1.04, -1.56], doors: 4 },
    // Supercars: low, but otherwise as the makers intended
    jesko: { name: 'Koenigsegg Jesko Attack', kit: 'super', top: 1.32, power: 1.38, turn: 1.12, grip: 6.4, axles: [1.36, -1.34], len: 2.32, base: 0.74, spokes: 7, rim: [0.12, 0.12, 0.13], note: [44, 150, 0.5, 1500],
      shell: [[-2.3, 0.82, 0.44, 0.86, 0.88], [-2.2, 0.91, 0.35, 0.96, 0.96], [-1.85, 0.96, 0.27, 1, 0.97], [-1.34, 0.97, 0.22, 0.99, 0.94], [-0.6, 0.89, 0.17, 0.86, 0.87], [0.3, 0.87, 0.17, 0.79, 0.81], [0.9, 0.9, 0.17, 0.82, 0.74], [1.36, 0.92, 0.2, 0.83, 0.69], [1.8, 0.89, 0.2, 0.72, 0.6], [2.1, 0.79, 0.22, 0.57, 0.51], [2.3, 0.6, 0.27, 0.43, 0.43]],
      cabin: [[1.05, 0.68, 0.62, 0.77], [0.6, 0.73, 0.56, 1.01], [0.2, 0.74, 0.53, 1.13], [-0.2, 0.74, 0.52, 1.15], [-0.65, 0.71, 0.5, 1.1], [-1.2, 0.62, 0.44, 1.02], [-1.85, 0.5, 0.38, 0.99]], roof: [0.22, -0.6], sides: [-0.62, -1.15] },
    countach: { name: 'Lamborghini Countach', kit: 'super', top: 1.08, power: 1.12, turn: 1.04, grip: 4.4, axles: [1.22, -1.23], len: 2.1, base: 0.74, spokes: 5, rim: [0.85, 0.6, 0.16], note: [48, 140, 1.5, 1350],
      shell: [[-2.08, 0.84, 0.42, 0.86, 0.87], [-2, 0.91, 0.34, 0.94, 0.95], [-1.7, 0.96, 0.28, 0.97, 0.96], [-1.23, 0.975, 0.24, 0.96, 0.94], [-0.6, 0.9, 0.19, 0.87, 0.87], [0.3, 0.86, 0.19, 0.79, 0.8], [0.85, 0.88, 0.19, 0.76, 0.72], [1.22, 0.91, 0.21, 0.75, 0.65], [1.65, 0.86, 0.21, 0.63, 0.56], [1.95, 0.79, 0.23, 0.5, 0.48], [2.1, 0.72, 0.27, 0.42, 0.42]],
      cabin: [[1.08, 0.67, 0.62, 0.7], [0.6, 0.72, 0.57, 0.94], [0.2, 0.73, 0.53, 1.08], [-0.2, 0.73, 0.52, 1.09], [-0.55, 0.71, 0.51, 1.06], [-1.1, 0.65, 0.48, 1], [-1.7, 0.56, 0.44, 0.97]], roof: [0.2, -0.5], sides: [-0.52, -1.6] },
    mcf1: { name: 'McLaren F1', kit: 'super', top: 1.2, power: 1.24, turn: 1.14, grip: 4.8, axles: [1.36, -1.36], len: 2.16, base: 0.76, spokes: 5, rim: [0.72, 0.74, 0.78], note: [52, 158, 1.5, 1500],
      shell: [[-2.14, 0.78, 0.42, 0.84, 0.86], [-2.05, 0.87, 0.34, 0.93, 0.94], [-1.75, 0.91, 0.27, 0.96, 0.95], [-1.36, 0.925, 0.23, 0.95, 0.93], [-0.6, 0.87, 0.18, 0.86, 0.87], [0.3, 0.855, 0.18, 0.81, 0.83], [0.9, 0.875, 0.18, 0.83, 0.77], [1.36, 0.895, 0.2, 0.82, 0.71], [1.7, 0.85, 0.21, 0.71, 0.63], [2, 0.73, 0.23, 0.56, 0.53], [2.15, 0.54, 0.28, 0.45, 0.45]],
      cabin: [[1.2, 0.66, 0.6, 0.74], [0.75, 0.72, 0.56, 0.99], [0.35, 0.73, 0.53, 1.11], [-0.05, 0.73, 0.53, 1.14], [-0.5, 0.71, 0.51, 1.1], [-1.1, 0.64, 0.46, 1.02], [-1.75, 0.54, 0.42, 0.98]], roof: [0.36, -0.5], sides: [-0.52, -1.1] },
    huracan: { name: 'Lamborghini Huracan', kit: 'super', top: 1.14, power: 1.2, turn: 1.1, grip: 5.6, axles: [1.35, -1.3], len: 2.24, base: 0.73, spokes: 10, rim: [0.85, 0.6, 0.16], neon: [0.2, 1, 0.25], note: [52, 150, 1.5, 1500],
      shell: [[-2.22, 0.84, 0.4, 0.8, 0.82], [-2.14, 0.9, 0.32, 0.9, 0.9], [-1.8, 0.94, 0.26, 0.95, 0.94], [-1.3, 0.955, 0.22, 0.95, 0.93], [-0.6, 0.9, 0.17, 0.85, 0.86], [0.3, 0.88, 0.17, 0.78, 0.8], [0.9, 0.89, 0.17, 0.79, 0.74], [1.35, 0.91, 0.2, 0.77, 0.67], [1.75, 0.87, 0.2, 0.67, 0.58], [2.05, 0.76, 0.22, 0.54, 0.5], [2.24, 0.58, 0.27, 0.43, 0.43]],
      cabin: [[1.12, 0.68, 0.61, 0.77], [0.7, 0.73, 0.56, 0.96], [0.3, 0.74, 0.53, 1.09], [-0.1, 0.74, 0.52, 1.12], [-0.5, 0.72, 0.5, 1.09], [-1.1, 0.66, 0.46, 1], [-1.8, 0.55, 0.4, 0.96]], roof: [0.3, -0.5], sides: [-0.52, -1.2] },
    f40: { name: 'Ferrari F40', kit: 'super', top: 1.12, power: 1.16, turn: 1.05, grip: 4.2, axles: [1.25, -1.25], len: 2.2, base: 0.76, spokes: 5, rim: [0.8, 0.82, 0.86], neon: [1, 0.25, 0.05], note: [46, 132, 1.5, 1250],
      shell: [[-2.2, 0.86, 0.4, 0.86, 0.86], [-2.12, 0.92, 0.32, 0.94, 0.94], [-1.8, 0.95, 0.26, 0.97, 0.96], [-1.25, 0.955, 0.22, 0.97, 0.95], [-0.6, 0.9, 0.18, 0.88, 0.87], [0.3, 0.88, 0.18, 0.82, 0.84], [0.85, 0.89, 0.18, 0.82, 0.78], [1.25, 0.9, 0.2, 0.79, 0.71], [1.7, 0.87, 0.2, 0.68, 0.6], [2.05, 0.79, 0.22, 0.56, 0.52], [2.2, 0.66, 0.27, 0.46, 0.46]],
      cabin: [[1.05, 0.68, 0.6, 0.82], [0.55, 0.73, 0.56, 1.02], [0.15, 0.74, 0.54, 1.13], [-0.25, 0.74, 0.54, 1.14], [-0.6, 0.72, 0.53, 1.1], [-1.2, 0.68, 0.5, 1.02], [-1.7, 0.6, 0.46, 0.98]], roof: [0.2, -0.55], sides: [-0.57, -1.12] },
    rwb: { name: 'Porsche 911 RWB', kit: 'tuner', top: 1.05, power: 1.1, turn: 1.18, grip: 3.4, axles: [1.25, -1.15], len: 2.1, base: 0.82, spokes: 5, rim: [0.88, 0.89, 0.92], neon: [1, 0.2, 0.7], note: [42, 122, 1.5, 1300],
      shell: [[-2.05, 0.8, 0.42, 0.78, 0.8], [-1.98, 0.88, 0.34, 0.86, 0.88], [-1.65, 0.95, 0.28, 0.95, 0.95], [-1.15, 0.97, 0.24, 0.98, 0.96], [-0.55, 0.9, 0.2, 0.9, 0.9], [0.3, 0.86, 0.2, 0.87, 0.88], [0.9, 0.88, 0.2, 0.9, 0.86], [1.25, 0.9, 0.22, 0.9, 0.78], [1.65, 0.86, 0.22, 0.82, 0.7], [1.95, 0.76, 0.24, 0.66, 0.6], [2.1, 0.62, 0.28, 0.5, 0.5]],
      cabin: [[0.88, 0.7, 0.65, 0.9], [0.5, 0.73, 0.61, 1.13], [0.15, 0.74, 0.585, 1.28], [-0.2, 0.74, 0.575, 1.305], [-0.65, 0.735, 0.555, 1.24], [-1.15, 0.7, 0.52, 1.1], [-1.7, 0.63, 0.47, 0.96]], roof: [0.13, -0.66], sides: [-0.68, -1.05] },
    gtr: { name: 'Nissan GT-R R35', kit: 'super', top: 1.1, power: 1.24, turn: 1.06, grip: 7.2, axles: [1.38, -1.38], len: 2.32, base: 0.88, spokes: 7, rim: [0.2, 0.2, 0.23], neon: [0.1, 0.7, 1], note: [40, 108, 1.5, 1050],
      shell: [[-2.32, 0.82, 0.4, 0.92, 0.92], [-2.24, 0.89, 0.32, 1.01, 1], [-1.9, 0.92, 0.27, 1.04, 1.01], [-1.38, 0.935, 0.24, 1.03, 1], [-0.7, 0.9, 0.21, 0.96, 0.94], [0.3, 0.89, 0.21, 0.93, 0.93], [0.95, 0.91, 0.21, 0.96, 0.94], [1.38, 0.925, 0.23, 0.95, 0.91], [1.85, 0.9, 0.21, 0.88, 0.85], [2.15, 0.83, 0.2, 0.77, 0.75], [2.3, 0.72, 0.22, 0.63, 0.63]],
      cabin: [[0.98, 0.76, 0.7, 0.94], [0.5, 0.8, 0.65, 1.18], [0.12, 0.81, 0.62, 1.35], [-0.2, 0.81, 0.61, 1.385], [-0.6, 0.805, 0.595, 1.37], [-1, 0.79, 0.575, 1.28], [-1.4, 0.76, 0.55, 1.15], [-1.9, 0.7, 0.52, 1.03]], roof: [0.1, -0.92], sides: [-0.9, -1.5] },
    p1: { name: 'McLaren P1', kit: 'super', top: 1.18, power: 1.22, turn: 1.12, grip: 5, axles: [1.34, -1.33], len: 2.25, base: 0.72, spokes: 10, rim: [0.16, 0.16, 0.18], neon: [1, 0.55, 0.05], note: [50, 146, 1.5, 1400],
      shell: [[-2.25, 0.8, 0.42, 0.82, 0.84], [-2.15, 0.89, 0.33, 0.93, 0.93], [-1.8, 0.94, 0.26, 0.97, 0.95], [-1.33, 0.955, 0.22, 0.97, 0.93], [-0.6, 0.87, 0.17, 0.84, 0.85], [0.3, 0.85, 0.17, 0.78, 0.8], [0.9, 0.88, 0.18, 0.82, 0.74], [1.34, 0.905, 0.2, 0.82, 0.69], [1.75, 0.87, 0.21, 0.72, 0.61], [2.05, 0.76, 0.23, 0.57, 0.52], [2.24, 0.56, 0.28, 0.44, 0.44]],
      cabin: [[1.1, 0.64, 0.58, 0.78], [0.65, 0.7, 0.53, 1], [0.25, 0.72, 0.5, 1.12], [-0.15, 0.72, 0.5, 1.14], [-0.6, 0.7, 0.48, 1.09], [-1.2, 0.62, 0.42, 1.01], [-1.9, 0.5, 0.38, 0.97]], roof: [0.25, -0.55], sides: [-0.6, -1.1] },
    // Muscle
    charger: { name: 'Dodge Charger R/T', kit: 'muscle', top: 1.04, power: 1.16, turn: 0.88, grip: 2.6, axles: [1.6, -1.45], len: 2.62, base: 0.88, spokes: 5, note: [23, 66, 0.5, 720],
      shell: [[-2.6, 0.8, 0.44, 0.84, 0.84], [-2.54, 0.88, 0.36, 0.96, 0.96], [-2.1, 0.92, 0.3, 1.02, 0.99], [-1.45, 0.935, 0.25, 1.03, 0.98], [-0.7, 0.9, 0.22, 0.95, 0.93], [0.4, 0.9, 0.22, 0.94, 0.93], [1.1, 0.915, 0.22, 0.96, 0.97], [1.6, 0.92, 0.25, 0.95, 0.96], [2.1, 0.9, 0.28, 0.92, 0.91], [2.45, 0.87, 0.34, 0.87, 0.87], [2.56, 0.83, 0.42, 0.79, 0.79]],
      cabin: [[0.8, 0.76, 0.7, 0.97], [0.22, 0.79, 0.6, 1.26], [-0.2, 0.8, 0.59, 1.32], [-0.7, 0.8, 0.58, 1.31], [-1.2, 0.78, 0.56, 1.2], [-2.1, 0.72, 0.54, 1]], roof: [0.2, -0.85], sides: [-0.82, -2.05] },
    camaro: { name: 'Chevrolet Camaro SS', kit: 'muscle', top: 0.98, power: 1.1, turn: 0.98, grip: 3, axles: [1.42, -1.32], len: 2.34, base: 0.85, spokes: 5, note: [27, 76, 0.5, 800],
      shell: [[-2.3, 0.8, 0.42, 0.84, 0.84], [-2.24, 0.87, 0.34, 0.95, 0.95], [-1.85, 0.905, 0.29, 1, 0.97], [-1.32, 0.92, 0.24, 1, 0.96], [-0.6, 0.895, 0.22, 0.94, 0.92], [0.4, 0.89, 0.22, 0.92, 0.92], [1, 0.905, 0.22, 0.95, 0.96], [1.42, 0.915, 0.25, 0.94, 0.95], [1.95, 0.89, 0.28, 0.9, 0.89], [2.2, 0.86, 0.34, 0.84, 0.84], [2.3, 0.81, 0.42, 0.76, 0.76]],
      cabin: [[0.85, 0.74, 0.69, 0.94], [0.5, 0.77, 0.64, 1.14], [0.2, 0.78, 0.61, 1.3], [0, 0.785, 0.6, 1.34], [-0.4, 0.785, 0.595, 1.35], [-0.75, 0.78, 0.585, 1.32], [-0.95, 0.77, 0.575, 1.25], [-1.3, 0.74, 0.56, 1.08], [-1.58, 0.71, 0.55, 0.97]], roof: [0.18, -0.85], sides: [-0.74, -1.56] },
    cuda: { name: "Plymouth Hemi 'Cuda", kit: 'muscle', top: 1, power: 1.2, turn: 0.94, grip: 2.7, axles: [1.45, -1.36], len: 2.38, base: 0.84, spokes: 5, note: [25, 70, 0.5, 760],
      shell: [[-2.34, 0.84, 0.42, 0.83, 0.83], [-2.28, 0.91, 0.34, 0.94, 0.94], [-1.9, 0.94, 0.29, 0.99, 0.96], [-1.36, 0.955, 0.24, 0.99, 0.95], [-0.6, 0.925, 0.22, 0.92, 0.9], [0.4, 0.92, 0.22, 0.91, 0.91], [1, 0.935, 0.22, 0.94, 0.95], [1.45, 0.945, 0.25, 0.93, 0.94], [2, 0.92, 0.28, 0.89, 0.88], [2.26, 0.89, 0.34, 0.83, 0.83], [2.35, 0.84, 0.42, 0.75, 0.75]],
      cabin: [[0.75, 0.78, 0.71, 0.93], [0.42, 0.8, 0.65, 1.12], [0.1, 0.81, 0.62, 1.28], [-0.1, 0.81, 0.61, 1.31], [-0.5, 0.81, 0.605, 1.32], [-0.82, 0.8, 0.59, 1.29], [-1, 0.79, 0.58, 1.22], [-1.32, 0.76, 0.56, 1.06], [-1.58, 0.74, 0.55, 0.96]], roof: [0.08, -0.9], sides: [-0.8, -1.56] },
    chevelle: { name: 'Chevelle SS 454', kit: 'muscle', top: 1.01, power: 1.14, turn: 0.9, grip: 2.9, axles: [1.5, -1.4], len: 2.5, base: 0.88, spokes: 5, note: [24, 68, 0.5, 700],
      shell: [[-2.46, 0.82, 0.43, 0.85, 0.85], [-2.4, 0.89, 0.35, 0.96, 0.96], [-2, 0.92, 0.3, 1.01, 0.98], [-1.4, 0.93, 0.25, 1.01, 0.97], [-0.65, 0.905, 0.22, 0.96, 0.94], [0.4, 0.9, 0.22, 0.95, 0.94], [1.05, 0.915, 0.22, 0.97, 0.98], [1.5, 0.92, 0.25, 0.96, 0.97], [2.05, 0.9, 0.28, 0.93, 0.92], [2.36, 0.87, 0.34, 0.88, 0.88], [2.46, 0.82, 0.42, 0.79, 0.79]],
      cabin: [[0.85, 0.76, 0.71, 0.97], [0.5, 0.79, 0.66, 1.17], [0.16, 0.8, 0.625, 1.34], [-0.05, 0.8, 0.62, 1.385], [-0.5, 0.8, 0.61, 1.395], [-0.85, 0.79, 0.6, 1.36], [-1.05, 0.78, 0.585, 1.28], [-1.4, 0.75, 0.565, 1.1], [-1.72, 0.72, 0.55, 0.99]], roof: [0.14, -0.94], sides: [-0.8, -1.7] },
    transam: { name: 'Pontiac Trans Am', kit: 'muscle', paint: ['black', 0.02, 0.02, 0.025], top: 0.97, power: 1.06, turn: 0.98, grip: 2.9, axles: [1.45, -1.36], len: 2.48, base: 0.84, spokes: 10, rim: [0.85, 0.6, 0.16], note: [26, 72, 0.5, 740],
      shell: [[-2.46, 0.82, 0.42, 0.84, 0.84], [-2.38, 0.89, 0.34, 0.94, 0.94], [-1.95, 0.925, 0.29, 0.98, 0.96], [-1.36, 0.94, 0.24, 0.99, 0.95], [-0.6, 0.905, 0.22, 0.92, 0.9], [0.4, 0.9, 0.22, 0.9, 0.9], [1.05, 0.915, 0.22, 0.93, 0.93], [1.45, 0.93, 0.25, 0.92, 0.92], [1.95, 0.9, 0.28, 0.86, 0.85], [2.3, 0.85, 0.32, 0.78, 0.78], [2.48, 0.76, 0.4, 0.68, 0.68]],
      cabin: [[0.8, 0.76, 0.69, 0.92], [0.2, 0.79, 0.58, 1.19], [-0.2, 0.8, 0.56, 1.26], [-0.6, 0.8, 0.555, 1.25], [-1, 0.78, 0.54, 1.17], [-1.45, 0.74, 0.52, 1.04], [-1.8, 0.69, 0.5, 0.95]], roof: [0.15, -0.75], sides: [-0.72, -1.02] },
    gnx: { name: 'Buick GNX', kit: 'muscle', paint: ['black', 0.015, 0.015, 0.018], top: 1, power: 1.14, turn: 0.96, grip: 2.9, axles: [1.45, -1.36], len: 2.53, base: 0.89, spokes: 5, rim: [0.5, 0.52, 0.56], note: [32, 84, 1.5, 800],
      shell: [[-2.54, 0.8, 0.42, 0.92, 0.92], [-2.48, 0.87, 0.35, 0.97, 0.97], [-2, 0.9, 0.3, 0.99, 0.98], [-1.36, 0.92, 0.25, 0.99, 0.97], [-0.6, 0.89, 0.22, 0.95, 0.95], [0.4, 0.885, 0.22, 0.94, 0.95], [1, 0.9, 0.22, 0.96, 0.97], [1.45, 0.915, 0.25, 0.95, 0.96], [2, 0.89, 0.28, 0.92, 0.92], [2.38, 0.87, 0.32, 0.89, 0.89], [2.5, 0.83, 0.38, 0.85, 0.85]],
      cabin: [[0.72, 0.77, 0.72, 0.95], [0.42, 0.79, 0.67, 1.17], [0.1, 0.8, 0.64, 1.36], [-0.1, 0.8, 0.635, 1.4], [-0.5, 0.8, 0.63, 1.41], [-0.88, 0.795, 0.62, 1.39], [-1.02, 0.79, 0.615, 1.34], [-1.2, 0.77, 0.6, 1.17], [-1.38, 0.75, 0.59, 1]], roof: [0.08, -1], sides: [-0.74, -1.36] }
  };
  // What's bolted to the engine. Turbos: seconds to spool, how much they add, psi. The bigger the turbo, the longer
  // the wait and the harder the kick. Superchargers run off the engine's own belt, so they push from the first touch.
  const TURBO = {
    supra: [1.35, 0.42, 26], rx7: [0.95, 0.34, 18], skyline: [1, 0.34, 20], golf: [0.5, 0.25, 22], silvia: [0.9, 0.34, 19], ae86: [0.6, 0.32, 12], impreza: [0.75, 0.32, 21], nsx: [1.05, 0.34, 15],
    civic: [0.7, 0.32, 14], glanza: [0.55, 0.32, 13], delta: [0.85, 0.34, 20], cossie: [1.3, 0.4, 22], rs3: [0.75, 0.36, 22], rs6: [0.6, 0.34, 23],
    huracan: [1.1, 0.36, 17], f40: [1.6, 0.46, 24], rwb: [1.25, 0.4, 18], gtr: [0.8, 0.32, 23], p1: [0.4, 0.26, 20],
    chaser: [1, 0.36, 19], r32: [1.05, 0.36, 20], s2000: [0.65, 0.32, 14], e30: [0.8, 0.34, 16], jesko: [0.75, 0.36, 25], countach: [1.2, 0.38, 16], mcf1: [0.9, 0.3, 12],
    quattro: [1.3, 0.44, 24], t16: [1.1, 0.4, 22], evo: [0.8, 0.34, 21], gnx: [1.15, 0.42, 16]
  }, BLOWER = { vette: [0.2, 10], mustang: [0.22, 9], charger: [0.26, 14], camaro: [0.22, 11], cuda: [0.28, 15], chevelle: [0.25, 13], transam: [0.24, 11] };
  for (const id in TURBO) MODELS[id].turbo = TURBO[id];
  for (const id in BLOWER) MODELS[id].blower = BLOWER[id];
  // Five gears: which one it's in at a speed, and how hard the engine is revving there
  const GEARS = [0, 8, 15, 22, 29, 99], gearAt = v => { let g = 0; while (g < 4 && v >= GEARS[g + 1]) g++; return g; }, revsAt = (v, g) => 0.22 + 0.78 * Math.min(1, Math.max(0, v - GEARS[g]) / (GEARS[g + 1] - GEARS[g]) * (g < 4 ? 1 : 3));
  /* How each class drives. Tuners are drift cars: light, loose, quick to let go, and they carry their speed sideways.
     Supercars stick, and only the handbrake gets the tail out. Rally cars stand tall on long soft springs, lean and squat
     about on them, and barely notice when the tarmac runs out. Muscle cars are heavy: fastest in a straight line, slow
     to turn or stop, and happy to swing a big back end about.
     loose = how readily it slides (0 to 1), hang = how far sideways, scrub = speed lost sliding, stay = how long it slides on,
     low = metres the body is dropped over its wheels, soft = how much further the springs give, kit = has the angle kit,
     lock = degrees the front wheels turn (about 35 as standard), bite = cornering grip, dirt = how much of its tarmac grip it keeps off the road */
  const CLASS = {
    tuner: { mass: 1, armour: 260, top: 1, power: 1, turn: 1.04, loose: 1, hang: 1.16, scrub: 0.28, stay: 0.65, low: 0.165, soft: 1, kit: true, lock: 54, bite: 1.25, dirt: 0, grip: g => 2.3 + g * 0.12 },
    super: { mass: 1.1, armour: 240, top: 1.05, power: 1.04, turn: 1.12, loose: 0.1, hang: 0.72, scrub: 0.5, stay: 1.8, low: 0.145, soft: 0.85, lock: 35, bite: 1.25, dirt: 0, grip: g => 8 + g * 0.4 },
    muscle: { mass: 1.65, armour: 420, top: 1.17, power: 1.14, turn: 0.95, loose: 1, hang: 1.14, scrub: 0.36, stay: 0.8, low: 0.165, soft: 1, kit: true, lock: 54, bite: 1.25, dirt: 0, grip: g => Math.min(g, 3) * 0.9 },
    rally: { mass: 0.98, armour: 330, top: 0.98, power: 1.06, turn: 1.12, loose: 0.9, hang: 1.02, scrub: 0.3, stay: 1, low: 0.07, soft: 1.8, lock: 40, bite: 1.2, dirt: 0.65, grip: g => 2.8 + g * 0.16 }
  };
  // Which wheels are driven. Rear unless it says otherwise. Rear: the throttle swings the tail out. Front: the throttle pulls it
  // straight, so a slide takes the handbrake or a sharp lift. Four: gets away best, and pulls itself out of slides
  const DRIVE = { golf: 'FWD', civic: 'FWD', glanza: 'FWD', mk4r32: '4WD', rs3: '4WD', rs6: '4WD', gtr: '4WD', huracan: '4WD', impreza: '4WD', delta: '4WD', cossie: '4WD', evo: '4WD', quattro: '4WD', t16: '4WD' };
  // Horsepower as each one left the factory. That alone decides how rare it is
  const BHP = {
    ae86: 128, glanza: 133, golf: 148, civic: 182, delta: 212, cossie: 224, silvia: 247, rx7: 276, skyline: 276, impreza: 276, nsx: 276, mustang: 290, supra: 320, rwb: 355, charger: 375, camaro: 375, rs3: 394,
    cuda: 425, vette: 430, chevelle: 450, f40: 471, gtr: 565, huracan: 602, p1: 903,
    mk4r32: 237, rs6: 690, mk2: 115, stratos: 187, e30: 192, t16: 197, transam: 200, s2000: 237, chaser: 276, r32: 276, evo: 276, gnx: 276, countach: 449, quattro: 470, mcf1: 618, jesko: 1600
  };
  // from = horsepower it starts at, odds = chance in 100 of a parked car being one, drop = the same for a delivery
  const CAR_TIERS = [{ from: 0, odds: 38, drop: 20 }, { from: 200, odds: 32, drop: 31 }, { from: 280, odds: 18, drop: 26 }, { from: 400, odds: 9, drop: 16 }, { from: 550, odds: 3, drop: 7 }].map((t, i) => ({ ...t, name: TIERS[i].name, color: TIERS[i].color }));
  for (const [id, M] of Object.entries(MODELS)) {
    const C = CLASS[M.cls = M.kit || (id === 'vette' || id === 'mustang' ? 'muscle' : 'tuner')];
    M.drive = DRIVE[id] || 'RWD'; M.wide = !!M.kit && M.kit !== 'muscle'; M.body = M.kit; if (id === 'rwb') M.body = 'super';
    M.camber = config.camber[M.cls].map(v => v * Math.PI / 180); M.lock = C.lock * Math.PI / 180; M.angle = C.kit ? config.angleKit : 1; M.low = C.low; M.soft = C.soft; M.bite = C.bite; M.dirt = C.dirt;
    M.bhp = BHP[id]; M.tier = CAR_TIERS.findLastIndex(t => M.bhp >= t.from);
    M.mass = C.mass * (M.heft || (M.hatch || M.top < 0.9 ? 0.86 : 1)); M.hp = M.diesel ? 320 : C.armour; M.top *= C.top; M.power *= C.power; M.turn *= C.turn; M.grip = C.grip(M.grip);
    M.loose = C.loose * (M.drive === '4WD' ? 0.85 : 1); M.hang = C.hang * (M.drive === '4WD' ? 0.9 : 1); M.scrub = C.scrub; M.stay = C.stay;       // four-wheel drive takes a bit more persuading
  }
  // Roll a car: first how rare, then which. In a tier the more powerful ones turn up less, and so do ones you already have. roll() gives 0 to 1
  const rollCar = (roll, have = [], odds = 'odds') => {
    let n = roll() * 100; const t = Math.max(0, CAR_TIERS.findIndex(q => (n -= q[odds]) < 0)), ids = Object.keys(MODELS).filter(id => MODELS[id].tier === t);
    const w = ids.map(id => 1 / MODELS[id].bhp / (1 + 2 * have.filter(o => o.id === id).length)); let k = roll() * w.reduce((a, b) => a + b, 0);
    return ids[Math.max(0, w.findIndex(q => (k -= q) < 0))];
  };

  /* Smooth lines through the numbers in MODELS: M.at(z) gives a body's half width, underside, wing tops and centre line
     anywhere along it, M.roofAt(z) the cabin's half width at the doors, at the roof, and its height. Never overshoots a number. */
  const flowing = rows => {
    const R0 = [...rows].sort((a, b) => a[0] - b[0]), n = R0.length, d = R0.slice(1).map((q, i) => q.map((v, k) => (v - R0[i][k]) / (q[0] - R0[i][0])));
    const m = R0.map((q, i) => q.map((_, k) => { if (!i) return d[0][k]; if (i === n - 1) return d[n - 2][k]; const a = d[i - 1][k], b = d[i][k]; return a * b <= 0 ? 0 : 2 * a * b / (a + b); }));
    return z => {
      let i = 0; while (i < n - 2 && z > R0[i + 1][0]) i++;
      const a = R0[i], b = R0[i + 1], h = b[0] - a[0], t = clamp((z - a[0]) / h, 0, 1), t2 = t * t, t3 = t2 * t, out = [];
      for (let k = 1; k < a.length; k++) out.push((2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * h * m[i][k] + (3 * t2 - 2 * t3) * b[k] + (t3 - t2) * h * m[i + 1][k]);
      return out;
    };
  };
  for (const [id, M] of Object.entries(MODELS)) { M.id = id; M.modern = ['supra', 'rx7', 'skyline', 'golf', 'mk4r32', 'vette'].includes(id); M.at = flowing(M.shell); M.roofAt = flowing(M.cabin); }

  const painted = o => ({ ...o, paint: MODELS[o.id].paint || o.paint });       // some models only come in the one colour
  /* Body kits, looks only. 0 is the car as it comes. Tuners and supercars each have three more; a few models sit some or all of them out.
     Which one a car wears goes by where it's parked, so the same search always has the same cars in it. */
  const KITS = { tuner: ['Street', 'Drift', 'Time attack', 'Wide body'], super: ['Factory', 'Carbon', 'Track pack', 'Wide body'] }, NOKIT = { chaser: [0], mk4r32: [0], rs6: [0], rwb: [0, 1, 2] };
  const kitsFor = id => NOKIT[id] || (KITS[MODELS[id].cls] ? [0, 1, 2, 3] : [0]);
  const kitAt = (id, x, z) => { const list = kitsFor(id), h = Math.abs(Math.sin(x * 12.9898 + z * 78.233 + id.length * 3.1) * 43758.5453) % 1; return list[Math.floor(h * list.length)]; };
  const kitName = c => ({ chaser: 'OEM+', mk4r32: 'Factory', rs6: 'ABT' })[c.id] || (KITS[MODELS[c.id].cls] || [])[c.kit || 0] || '';
  const KIT_RIMS = [[0.62, 0.42, 0.16], [0.16, 0.16, 0.18], [0.9, 0.91, 0.94], [0.5, 0.52, 0.56], [0.85, 0.6, 0.16]];

  let W = null, TYPES = {};
  /* Roads. One long winding loop past every building, and a few cuts across it. Worked out as points two metres apart,
     then stamped into a one-metre grid that everything else reads: the ground's height, its paint, and the cars' grip. */
  const ROAD = 5.2;                                        // metres from the middle to the edge
  function layRoads(w, q, lab) {
    const A = w.arena, dist = (a, b) => hypot(a[0] - b[0], a[1] - b[1]);
    // Somewhere to call at outside each building, by one of its doors. Not in the city, which has its own streets
    let stops = w.pads.map(p => { const [x, z] = quarter(p.turn, 0, q.pick([-1, 1]) * (p.b + 10)); return [p.x + x, p.z + z, p]; });
    stops.push([w.parked.x + Math.sin(w.parked.yaw) * 42, w.parked.z + Math.cos(w.parked.yaw) * 42]);
    while (stops.length < 5) { const a = q(0, TAU), d = q(0.4, 0.8) * A; stops.push([Math.cos(a) * d, Math.sin(a) * d]); }
    const tour = [stops.pop()];
    while (stops.length) { const at = tour[tour.length - 1]; stops.sort((a, b) => dist(b, at) - dist(a, at)); tour.push(stops.pop()); }
    const n = tour.length;
    for (let pass = 0, better = true; better && pass < 30; pass++) {              // untangle it
      better = false;
      for (let i = 0; i < n - 1; i++) for (let j = i + 2; j < n; j++) {
        const a = tour[i], b = tour[i + 1], c = tour[j], d = tour[(j + 1) % n]; if (d === a) continue;
        if (dist(a, c) + dist(b, d) < dist(a, b) + dist(c, d) - 0.01) { tour.splice(i + 1, j - i, ...tour.slice(i + 1, j + 1).reverse()); better = true; }
      }
    }
    let swing = q.pick([-1, 1]);
    const bends = (a, b) => {                              // S-bends on the way from one to the other
      const l = dist(a, b), m = Math.round(l / 46), out = [a];
      for (let i = 1; i < m; i++) { const t = (i + q(-0.12, 0.12)) / m, o = (swing = -swing) * q(7, 15); out.push([lerp(a[0], b[0], t) - (b[1] - a[1]) / l * o, lerp(a[1], b[1], t) + (b[0] - a[0]) / l * o]); }
      return out;
    };
    // Where the tour doubles back on itself, it goes right round the building instead of trying to turn on the spot
    const calls = tour.map((p, i) => {
      const a = tour[(i + n - 1) % n], b = tour[(i + 1) % n], la = dist(a, p) || 1, lb = dist(b, p) || 1, ux = (a[0] - p[0]) / la, uz = (a[1] - p[1]) / la, vx = (b[0] - p[0]) / lb, vz = (b[1] - p[1]) / lb;
      if (ux * vx + uz * vz < 0.1) return [p];
      let mx = ux + vx, mz = uz + vz; const l = hypot(mx, mz) || 1; mx /= l; mz /= l;
      const r = p[2] ? hypot(p[2].a, p[2].b) + ROAD + 6 : 20, x = p[2] ? p[2].x : p[0] - mx * r, z = p[2] ? p[2].z : p[1] - mz * r, s = mx * uz - mz * ux > 0 ? 1 : -1;
      return [[1, 0], [0.71, -0.71], [0, -1], [-0.71, -0.71], [-1, 0]].map(([e, f]) => [x + (-mz * e * s + mx * f) * r, z + (mx * e * s + mz * f) * r]);
    });
    const lines = w.city ? [] : lab ? [{ loop: true, P: Array.from({ length: 390 }, (_, i) => { const t = i / 390 * TAU, d = 121 + 13 * Math.sin(t * 5); return [Math.cos(t) * d, Math.sin(t) * d]; }) }] : [{ loop: true, via: calls.flatMap((c, i) => [...c.slice(0, -1), ...bends(c[c.length - 1], calls[(i + 1) % n][0])]) }];
    if (!w.city && !lab) {
      const cuts = []; for (let i = 0; i < n; i++) for (let j = i + 3; j < n; j++) if (n - j + i >= 3) cuts.push([dist(tour[i], tour[j]), i, j]);
      const used = new Set(); let left = Math.max(1, Math.round(n / 3.5));
      for (const [l, i, j] of cuts.sort((a, b) => a[0] - b[0])) if (left && l > 40 && l < A && !used.has(i) && !used.has(j)) { used.add(i).add(j); left--; lines.push({ via: [...bends(tour[i], tour[j]), tour[j]] }); }
    }
    const round = [[w.start.x, w.start.z, ROAD + 5], [w.parked.x, w.parked.z, ROAD + 4], ...[-9, 0, 9].map(x => [x, w.sign, ROAD + 5]), ...w.pads.map(p => [p.x, p.z, hypot(p.a, p.b) + ROAD + 3.5])];
    const count = round.length, RX = new Float64Array(round.map(p => p[0])), RZ = new Float64Array(round.map(p => p[1])), RR = new Float64Array(round.map(p => p[2]));
    for (const o of lab ? [] : lines) {
      if (!o.loop) for (const e of [0, o.via.length - 1]) o.via[e] = [...lines[0].P.reduce((a, b) => dist(b, o.via[e]) < dist(a, o.via[e]) ? b : a)];       // join on to the loop where it ended up
      const V = o.via, m = V.length, at = i => o.loop ? V[(i + m) % m] : V[clamp(i, 0, m - 1)]; let P = [];
      for (let i = 0; i < (o.loop ? m : m - 1); i++) {     // a smooth curve through them all
        const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), k = Math.max(2, Math.ceil(dist(b, c) / 2));
        for (let j = 0; j < k; j++) { const t = j / k; P.push([0, 1].map(e => 0.5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t * t + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t * t * t))); }
      }
      if (!o.loop) P.push([...V[m - 1]]);
      const even = () => {                                 // back to two metres between points
        const src = o.loop ? [...P, P[0]] : P, out = [src[0]]; let need = 2;
        for (let i = 1; i < src.length; i++) { let a = src[i - 1]; const b = src[i]; let l = dist(a, b); while (l >= need) { a = [lerp(a[0], b[0], need / l), lerp(a[1], b[1], need / l)]; out.push(a); l = dist(a, b); need = 2; } need -= l; }
        if (o.loop && dist(out[out.length - 1], out[0]) < 1) out.pop(); else if (!o.loop) out.push(src[src.length - 1]);
        P = out;
      };
      even();
      let clear = null;                                    // for each point: where it was last checked against the buildings, and how far it can move before it could touch one
      for (let pass = 0; pass < 240; pass++) {             // open out anything too tight, and keep off the buildings
        if (pass % 40 === 39) even();
        const N = P.length;
        if (pass % 40 === 0) for (const [x, z, r] of round) for (let i = 0; i < N; i++) {          // anything heading through a building goes round one side of it
          const into = i => hypot(P[(i + N) % N][0] - x, P[(i + N) % N][1] - z) < r; if (!into(i) || (i ? into(i - 1) : o.loop && into(-1))) continue;
          let e = i; while (e - i < N - 2 && (o.loop || e < N - 1) && into(e + 1)) e++; if (e - i < 3) continue;
          const a = P[i], b = P[e % N], l = dist(a, b); if (l < 1) continue; const ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, m = P[((i + e) >> 1) % N], s = (m[0] - x) * -uz + (m[1] - z) * ux >= 0 ? 1 : -1;
          for (let k = i; k <= e; k++) { if (!o.loop && (k === 0 || k === N - 1)) continue; const p = P[k % N], t = clamp((p[0] - x) * ux + (p[1] - z) * uz, -r, r), h = Math.sqrt(r * r - t * t) * s; p[0] = x + ux * t - uz * h; p[1] = z + uz * t + ux * h; }
          i = e;
        }
        if (pass % 40 === 0 || pass % 40 === 39) clear = new Float64Array(N * 3);
        for (let i = 0; i < N; i++) {
          if (!o.loop && (i === 0 || i === N - 1)) continue;
          const p = P[i], a = P[(i + N - 1) % N], b = P[(i + 1) % N], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
          if ((mx - p[0]) ** 2 + (mz - p[1]) ** 2 > 0.105 ** 2) { p[0] += (mx - p[0]) * 0.6; p[1] += (mz - p[1]) * 0.6; }       // tighter than about 19 m
          let px = p[0], pz = p[1]; const ease = pass > 180 ? 2.3 : 0, c = i * 3;
          if ((px - clear[c]) ** 2 + (pz - clear[c + 1]) ** 2 >= clear[c + 2]) {
          for (let k = 0; k < count; k++) { const r = RR[k] - ease, dx = px - RX[k]; if (dx >= r || dx <= -r) continue; const dz = pz - RZ[k], d2 = dx * dx + dz * dz; if (d2 < r * r) { const d = Math.sqrt(d2) || 0.01; px = RX[k] + dx / d * r; pz = RZ[k] + dz / d * r; } }
          let free = 1e9; for (let k = 0; k < count; k++) { const dx = px - RX[k], dz = pz - RZ[k]; free = Math.min(free, Math.sqrt(dx * dx + dz * dz) - RR[k]); }
          clear[c] = px; clear[c + 1] = pz; clear[c + 2] = free > 1e-6 ? free * free * 0.9999 : 0; p[0] = px; p[1] = pz;
          }
          const far = hypot(px, pz); if (far > A - 5.5) { p[0] *= (A - 5.5) / far; p[1] *= (A - 5.5) / far; }
        }
      }
      o.P = P;
    }
    // Into the grid: metres to the middle, the same with a side to it, where the dashes go, and how hard it's bending
    const size = 2 * Math.ceil(A + 6), O = size / 2, near = new Float32Array(size * size).fill(99), paint = new Float32Array(size * size * 4);
    paint[0] = paint[1] = 99; for (let n = 4; n < paint.length; n *= 2) paint.copyWithin(n, 0, n);        // 99, 99, 0, 0 all the way along
    const flat = lines.map(o => new Float64Array(o.P.flat()));
    lines.forEach((o, li) => {
      const P = o.P, N = P.length, segs = o.loop ? N : N - 1, get = i => o.loop ? P[(i + N) % N] : P[clamp(i, 0, N - 1)], dashes = o.loop ? Math.round(N * 2 / 6) / (N * 2) : 1 / 6;
      o.bend = P.map((p, i) => { const a = get(i - 3), b = get(i + 3), t = Math.atan2(p[0] - a[0], p[1] - a[1]), u = Math.atan2(b[0] - p[0], b[1] - p[1]); return clamp(Math.atan2(Math.sin(u - t), Math.cos(u - t)) / 6 * 20, -1, 1); });       // 1 = a 20 m bend
      o.meets = P.map((p, i) => lines.some((e, lj) => { const F = flat[lj]; for (let j = 0, m = e.P.length; j < m; j += 2) { const x = F[j * 2] - p[0]; if (x > 13 || x < -13) continue; const z = F[j * 2 + 1] - p[1]; if (x * x + z * z > 169) continue; const k = Math.abs(i - j); if (lj !== li || Math.min(k, o.loop ? N - k : k) >= 24) return true; } return false; }));
      for (let i = 0; i < segs; i++) {
        const a = P[i], b = P[(i + 1) % N], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1, l = Math.sqrt(l2), R = 20;
        for (let gz = Math.max(0, Math.floor(a[1] + O - R)), z1 = Math.min(size - 1, Math.ceil(a[1] + O + R)); gz <= z1; gz++) for (let gx = Math.max(0, Math.floor(a[0] + O - R)), x1 = Math.min(size - 1, Math.ceil(a[0] + O + R)); gx <= x1; gx++) {
          const x = gx + 0.5 - O - a[0], z = gz + 0.5 - O - a[1], t = clamp((x * dx + z * dz) / l2, 0, 1), ex = x - dx * t, ez = z - dz * t, d2 = ex * ex + ez * ez, id = gz * size + gx;
          if (d2 >= near[id] * near[id]) continue; const d = Math.sqrt(d2);
          near[id] = d; const k = id * 4; paint[k] = d; paint[k + 1] = d * (x * dz - z * dx > 0 ? 1 : -1); paint[k + 2] = Math.sin((i * 2 + t * l) * dashes * TAU); paint[k + 3] = o.meets[i] ? 4 : o.bend[i];
        }
      }
    });
    const read = (from, x, z) => {                         // smoothly between grid points
      const u = x + O - 0.5, v = z + O - 0.5, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= size - 1 || j >= size - 1) return 99;
      const a = u - i, b = v - j, k = j * size + i; return (from[k] * (1 - a) + from[k + 1] * a) * (1 - b) + (from[k + size] * (1 - a) + from[k + size + 1] * a) * b;
    };
    return { lines, size, paint, high: null, gap: (x, z) => read(near, x, z), height(x, z) { return read(this.high, x, z); } };
  }
  // Level the ground along the roads: each spot takes the average height of the road round about, so slopes ease and junctions meet
  function levelRoads() {
    const { lines, size } = W.roads, O = size / 2, sum = new Float32Array(size * size), high = new Float32Array(size * size), R = 17;
    W.roads.high = null;
    for (const { P } of lines) for (let i = 0; i < P.length; i += 2) {
      const [x, z] = P[i], h = Math.max(terrain(x, z), W.wet + 0.7);
      for (let gz = Math.max(0, Math.floor(z + O - R)), z1 = Math.min(size - 1, Math.ceil(z + O + R)); gz <= z1; gz++) for (let gx = Math.max(0, Math.floor(x + O - R)), x1 = Math.min(size - 1, Math.ceil(x + O + R)); gx <= x1; gx++) {
        const d2 = ((gx + 0.5 - O - x) ** 2 + (gz + 0.5 - O - z) ** 2) / (R * R); if (d2 >= 1) continue;
        const k = (1 - d2) ** 4 + 1e-5, id = gz * size + gx; sum[id] += k; high[id] += k * h;
      }
    }
    for (let i = 0; i < sum.length; i++) if (sum[i]) high[i] /= sum[i];
    W.roads.high = high;
  }
  const TEST_MAP = 'dannygfromsmethwick';                  // search for this and you get the test map
  function makeWorld(query, only) {                        // only: a biome to use whatever the words say
    const key = query.toLowerCase().replace(/\s+/g, ' ').trim(), lab = !only && key.replace(/ /g, '') === TEST_MAP, on = part => rngOf(key + '|' + part);
    const g = on('ground'), a = on('sky'), gear = on('gear'), lay = on('biome'), rolled = lay.pick(Object.keys(BIOMES));
    const biome = only || (lab ? 'arctic' : '') || Object.keys(BIOMES).find(q => BIOMES[q].words.test(key)) || rolled, B = BIOMES[biome], native = biome !== 'arctic';
    const skyName = lab ? 'Midday' : a.pick(B.skies), k = SKIES[skyName], shade = a(0.94, 1.05);
    const turn = a(0, TAU), lift = a(0.3, 0.72);
    // One roll decides how random the place is. The wilder it is, the bigger and the more mixed: 300 m across at 0, 1200 m at 1
    const chaos = lab || only ? 0 : on('size')(0, 1);
    const w = {
      query, key, chaos, biome, B, city: biome === 'city' ? { every: 46, half: 7, path: 3 } : null, dust: B.dust, arena: Math.round(150 + 450 * chaos), gravity: g(16, 22), layout: g.pick(Object.keys(LAYOUTS)),
      skyName, fog: k[0].map(v => v * shade * 0.94), hor: k[1].map(v => v * shade), zen: k[2].map(v => v * 0.86), sunlight: k[3].map((v, i) => v * [1.5, 1.36, 1.2][i]), low: k[4].map((v, i) => v * [0.66, 0.7, 0.8][i]), high: k[5].map((v, i) => v * [0.74, 0.79, 0.88][i]), stars: k[6],       // strong warm sun, cool shadows
      haze: 0.0095 * k[7] ** 0.6 * a(0.85, 1.18) * config.fog * (lab ? 0.5 : 1), mist: lab ? 0 : clamp(0.5 * k[7], 0.34, 0.7), clouds: clamp(0.35 + 0.35 * k[7], 0.5, 1), flakes: Math.round(2600 * clamp(k[8] * a(0.6, 1.4), 0.1, 1)), wind: a(-3, 3),
      sun: [Math.sin(turn) * Math.cos(lift), Math.sin(lift), Math.cos(turn) * Math.cos(lift)],
      aurora: hsl(a(0, 1), 0.65, 0.3).map(v => v * (k[6] ? a(0.3, 1.2) : 0)),
      tint: hsl(a(0, 1), 1, 0.965), ice: hsl(g(0.47, 0.68), g(0.35, 0.7), g(0.55, 0.72)), leaf: hsl(g.chance(0.75) ? g(0.38, 0.55) : g(0, 1), 0.38, g(0.16, 0.26)),
      flora: g.pick(B.flora),
      paint: gear.pick(PAINTS), saber: hsl(gear(0, 1), 1, 0.6), stock: hsl(gear(0, 1), gear(0.1, 0.55), gear(0.55, 0.85)),
      wave: [g(0.12, 0.6), g(0.07, 0.14), g(0.07, 0.14), g(0, TAU), g(0, TAU), g(0, TAU)],
      rim: [g(16, 36), g(48, 80), g.int(7, 15), g.int(18, 31), g(0, TAU)],
      ramps: [], hills: [], igloos: [], zones: []
    };

    w.ground = B.ground.map((v, i) => v * w.tint[i]); w.alt = B.alt.map((v, i) => v * w.tint[i]);
    if (native) {
      w.ice = lay.pick(B.blocks).map(v => v * lay(0.9, 1.1)); w.aurora = [0, 0, 0]; w.wind *= B.flake[3];
      w.leaf = skyName === 'Autumn' ? hsl(lay(0.04, 0.12), 0.75, 0.38) : hsl(lay(B.leaf[0], B.leaf[1]), B.leaf[2], B.leaf[3]);
      if (w.city) { w.wave[0] = 0.04; w.rim[0] = 7; }      // flat, and nothing but skyline past the edge
      if (B.wet) w.wave[0] = Math.max(0.5, w.wave[0]);      // dips deep enough to hold water
    }
    w.flakes = Math.round(w.flakes * B.flake[0]); w.wet = B.wet ? -w.wave[0] * 0.42 : -1e6;
    /* Where things go. `keep` holds circles that have to stay clear. */
    const A = w.arena, side = g.chance(0.5) ? 1 : -1, vary = (a, b) => lerp((a + b) / 2, g(a, b), chaos);
    // The dome: its radius and height, and how high the glass is over any spot
    w.dome = { r: A + 5, h: Math.max(75, A * 0.5) }; w.lid = (x, z) => w.dome.h * Math.sqrt(Math.max(0, 1 - (x * x + z * z) / w.dome.r ** 2));
    const mix = Object.keys(LAYOUTS), plans = [w.layout]; for (let n = Math.round(chaos * mix.length); n > 0 && mix.length; n--) plans.push(g.take(mix));
    w.start = { x: 0, z: 20 };
    w.sign = -g.int(22, 34);
    w.parked = { x: side * 4.4, z: w.start.z - 7.2, yaw: w.city ? 0 : side * 0.75 };
    // City streets run along every multiple of `every` metres: the nearest one, and the middle of the block between them
    const E = w.city ? w.city.every : 1, street = v => Math.round(v / E) * E, inner = v => (Math.floor(v / E) + 0.5) * E;
    const keep = [{ ...w.start, r: 6 }, { x: w.parked.x, z: w.parked.z, r: 4.5 }, ...[-9, 0, 9].map(x => ({ x, z: w.sign, r: 6 }))];
    for (let u = 7; u <= 35; u += 7) keep.push({ x: w.parked.x + Math.sin(w.parked.yaw) * u, z: w.parked.z + Math.cos(w.parked.yaw) * u, r: 4.5 });     // room to pull away
    let gap = () => 99;                                    // metres to the middle of the nearest road
    const clear = (x, z, r) => gap(x, z) > Math.min(19, r + ROAD + 0.8) && keep.every(q => hypot(q.x - x, q.z - z) > q.r + r);
    const middle = [...keep], open = (x, z, r) => middle.every(q => hypot(q.x - x, q.z - z) > q.r + r);
    const spot = far => { const d = Math.sqrt(g(0, 1)) * far, q = g(0, TAU); return [Math.cos(q) * d, Math.sin(q) * d]; };
    w.loot = [];
    // Buildings you can go inside, on levelled ground. a and b are half the width and depth, before turning.
    const plot = on('blocks'); w.pads = [];
    for (let n = Math.max(4, Math.round(A * A / (w.city ? 7500 : 11000))), t = 0; n > 0 && t < 5000; t++) {
      const a = plot(6.6, 8.6), b = plot(6.4, 8), turn = plot.int(0, 3), R = hypot(a, b), near = !w.pads.length && t < 900, q = plot(0, TAU), d = near ? plot(26, 62) : Math.sqrt(plot(0, 1)) * (A - R - 17); let x = (near ? w.start.x : 0) + Math.cos(q) * d, z = (near ? w.start.z : 0) + Math.sin(q) * d; if (w.city) { x = inner(x); z = inner(z); }
      if (hypot(x, z) > A - R - 17 || !clear(x, z, R + 1) || w.pads.some(o => hypot(o.x - x, o.z - z) < R + 31) || (Math.abs(x) < R + 9 && z < w.start.z && z > w.sign - 12)) continue;
      const pad = { x, z, a, b, turn, ex: turn % 2 ? b : a, ez: turn % 2 ? a : b, storeys: w.city ? plot.int(3, 5) : plot.int(2, 4), y: null, look: plot(0, 1) };
      w.pads.push(pad); keep.push({ x, z, r: R + 2 }); n--;
      // The higher you climb, the better the pickings
      for (let k = 1; k <= pad.storeys; k++) {
        const [ox, oz] = quarter(turn, plot(0.5, a - 1.8), plot(-b + 1.9, b - 1.9));
        w.loot.push({ x: x + ox, z: z + oz, pad, level: k, golden: k === pad.storeys });
      }
    }
    w.roads = layRoads(w, on('roads'), lab); gap = w.roads.gap;
    // Districts, each with its own layout; the one you start in gives the map its name
    w.zones.push({ x: 0, z: 0, r: 48, layout: w.layout });
    for (let n = Math.round(A * A / 7000 * vary(0.7, 1.25)), t = 0; n > 0 && t < 900; t++) {
      const R = g(30, 58), [x, z] = spot(A - R - 4);
      if (w.zones.some(o => hypot(o.x - x, o.z - z) < (o.r + R) * 0.9)) continue;
      w.zones.push({ x, z, r: R, layout: g.pick(plans) }); n--;
    }
    if (native) w.zones.forEach((o, i) => { const own = { desert: 'town', forest: 'forest', city: 'city' }[biome]; if (own && (w.city || !i || lay.chance(biome === 'desert' ? 0.45 : 0.6))) o.layout = own; });
    if (native) w.layout = w.zones[0].layout;
    for (let n = Math.round(A * A / 4200 * g(0.8, 1.3)), t = 0; n > 0 && t < 3000; t++) {
      let [x, z] = spot(A - 8), q = g(0, TAU);
      if (w.city) { const a = x > inner(x) ? 1 : -1; x = inner(x) + a * 9.5; z = inner(z) + (z > inner(z) ? 9.5 : -9.5); q = a * Math.PI / 2; }     // on a corner, facing the street
      const mx = x + Math.sin(q) * 4.6, mz = z + Math.cos(q) * 4.6;
      if (!clear(x, z, 4) || hypot(mx - w.start.x, mz - w.start.z) < 24 || w.igloos.some(o => hypot(o.hx - x, o.hz - z) < 30)) continue;
      w.igloos.push({ hx: x, hz: z, x: mx, z: mz });
      keep.push({ x, z, r: 3.5 }, { x: mx, z: mz, r: 4 }); n--;
    }
    // Ramps come in sizes; `m` scales the whole thing
    for (let n = Math.round(A * A / 5200 * vary(0.7, 1.4)), t = 0; n > 0 && t < 4000; t++) {
      const near = w.ramps.length < 2; let m = near ? 1 : g.chance(0.35) ? g(1.7, 2.6) : g(1, 1.5), [x, z] = spot(near ? 46 : A - 30), dir = g(0, TAU);
      if (w.city) { m = Math.min(m, 1.6); if (dir % Math.PI < Math.PI / 2) { x = street(x); dir = dir < Math.PI ? 0 : Math.PI; } else { z = street(z); dir = dir < Math.PI ? Math.PI / 2 : -Math.PI / 2; } }
      const dx = Math.sin(dir), dz = Math.cos(dir);
      const at = (u, r) => { const px = x + dx * u * m, pz = z + dz * u * m; return hypot(px, pz) < A - 6 && clear(px, pz, r * m); };
      if (!at(-3, 5) || !at(-11, 2.5) || !at(8, 4) || !at(16, 3)) continue;
      w.ramps.push({ x, z, dx, dz, m, h: g(1.4, 1.9) * m });
      for (const [u, r] of [[-3, 4.5], [-10, 3], [8, 4], [16, 3]]) keep.push({ x: x + dx * u * m, z: z + dz * u * m, r: r * m });
      n--;
    }
    for (let n = w.city ? 0 : Math.round(A * A / 3200 * vary(0.5, 1.4)), t = 0; n > 0 && t < 3000; t++) {
      const big = g.chance(0.4), h = big ? g(3, 5 + 5 * chaos) : g(0.6, 1.8), R = big ? h * g(6.5, 9) + 12 : 5 + h * g(7, 9), [x, z] = spot(A - R * 0.6);
      if (open(x, z, R)) { w.hills.push({ x, z, h, r: R }); n--; }
    }
    w.clear = clear; w.offRoad = (x, z, hx, hz) => { for (let i = Math.ceil(hx / 2), u = -i; u <= i; u++) for (let j = Math.ceil(hz / 2), v = -j; v <= j; v++) if (gap(x + u / i * hx, z + v / j * hz) < ROAD + 0.8) return false; return true; };
    w.fits = (x, z, hx, hz) => w.offRoad(x, z, hx, hz) && hypot(Math.abs(x) + hx, Math.abs(z) + hz) < A - 5 && keep.every(q => hypot(Math.max(0, Math.abs(q.x - x) - hx), Math.max(0, Math.abs(q.z - z) - hz)) > q.r);
    // Chests: three near the start, the rest anywhere, and golden ones that are worth the walk
    const arm = on('guns'), turn0 = arm(0, TAU);
    for (let i = 0; i < 3; i++) {
      const q = turn0 + i / 3 * TAU + arm(-0.4, 0.4), d = arm(10, 16), x = w.start.x + Math.cos(q) * d, z = w.start.z + Math.sin(q) * d;
      w.loot.push({ x, z }); keep.push({ x, z, r: 1.8 });
    }
    for (let n = Math.round(A * A / 2300), t = 0; n > 0 && t < 2000; t++) {
      const d = Math.sqrt(arm(0, 1)) * (A - 8), q = arm(0, TAU), z = Math.sin(q) * d; let x = Math.cos(q) * d; if (w.city) x = street(x) + (x > street(x) ? 8.6 : -8.6);
      if (gap(x, z) > ROAD + 2 && hypot(x - w.start.x, z - w.start.z) > 22 && w.loot.every(o => hypot(o.x - x, o.z - z) > 9)) { w.loot.push({ x, z }); n--; }
    }
    const odd = on('wonders');
    for (let n = Math.round(A * A / 9000) + 1, t = 0, first = true; n > 0 && t < 900; t++) {
      const q = odd(0, TAU), d = first ? odd(18, 26) : Math.sqrt(odd(0, 1)) * (A - 10); let x = (first ? w.start.x : 0) + Math.cos(q) * d; if (w.city) x = street(x) + (x > street(x) ? 8.6 : -8.6); const z = (first ? w.start.z : 0) + Math.sin(q) * d;
      if (!clear(x, z, 1.5) || (!first && hypot(x - w.start.x, z - w.start.z) < 45)) continue;
      w.loot.push({ x, z, golden: true }); keep.push({ x, z, r: 1.8 }); first = false; n--;
    }
    // This search's own brands of smokes and booze
    const v = on('vices'), label = cap([...(key.split(' ').filter(t => /[\p{L}\p{N}]/u.test(t)).sort((p, q) => q.length - p.length)[0] || 'Penguin')].slice(0, 14).join(''));
    w.ciggies = `${label} ${v.pick(['Lights', 'Golds', 'Menthols', 'Kings', 'Reds', 'Superkings'])}`; w.booze = `${label} ${v.pick(['Vodka', 'Rum', 'Lager', 'Gin', 'Whisky', 'Cider', 'Moonshine'])}`;
    w.glass = hsl(v(0, 1), v(0.4, 0.8), v(0.3, 0.5)); w.packet = hsl(v(0, 1), 0.7, 0.45);
    // The garage: parked anywhere, and the more powerful the rarer. Any of them can be the one you start beside.
    const lot = on('garage'), newCar = () => painted({ id: rollCar(() => lot(0, 1), w.cars), paint: lot.pick(PAINTS) });
    w.cars = []; Object.assign(w.parked, newCar()); w.paint = w.parked.paint; w.cars.push(w.parked);
    for (let n = Math.max(20, Math.round(A * A / 9000)), t = 0; n > 0 && t < 3000; t++) {
      const near = w.cars.length < 3, d = near ? lot(35, 80) : Math.sqrt(lot(0, 1)) * (A - 14), q = lot(0, TAU); let x = Math.cos(q) * d, z = Math.sin(q) * d, yaw = lot(0, TAU);
      if (w.city) { const k = yaw < Math.PI ? 1 : -1; if (yaw % Math.PI < Math.PI / 2) { x = street(x) + k * 5.4; yaw = k > 0 ? 0 : Math.PI; } else { z = street(z) + k * 5.4; yaw = k * -Math.PI / 2; } }     // parked at the kerb
      if (!clear(x, z, 3.5) || w.cars.some(o => hypot(o.x - x, o.z - z) < 25)) continue;
      w.cars.push({ x, z, yaw, ...newCar() }); keep.push({ x, z, r: 3.8 }, { x: x + Math.sin(yaw) * 7, z: z + Math.cos(yaw) * 7, r: 3 }); n--;
    }
    // Look-up squares, so finding the height somewhere only checks the hills and ramps nearby
    w.cells = new Map();
    const note = (o, x, z, reach, list) => {
      for (let i = Math.floor((x - reach) / 32); i <= Math.floor((x + reach) / 32); i++) for (let j = Math.floor((z - reach) / 32); j <= Math.floor((z + reach) / 32); j++) {
        const id = i * 4096 + j; if (!w.cells.has(id)) w.cells.set(id, { hills: [], ramps: [], pads: [] });
        w.cells.get(id)[list].push(o);
      }
    };
    for (const h of w.hills) note(h, h.x, h.z, h.r, 'hills');
    for (const k of w.ramps) note(k, k.x, k.z, 9 * k.m, 'ramps');
    for (const p of w.pads) note(p, p.x, p.z, Math.max(p.a, p.b) + 9, 'pads');

    /* Who lives here */
    const e = on('penguins'), types = {}, moods = [...MOODS], kinds = Object.keys(KINDS), species = [];
    const look = big => ({ coat: e.chance(0.6) ? hsl(e(0.55, 0.7), 0.35, e(0.1, 0.17)) : hsl(e(0, 1), e(0.35, 0.6), e(0.16, 0.34)), belly: hsl(e(0, 1), 0.7, e(0.9, 0.98)),
      scarf: hsl(e(0, 1), 0.8, e(0.45, 0.6)), hat: big ? 'crown' : e.pick(HATS) });
    const count = lab ? 5 : e.int(3, 6);
    if (!native) for (let i = 0; i < count; i++) {
      const kind = lab ? kinds[i] : i < 2 ? e.pick(kinds) : e.pick(kinds.filter(q => species.filter(o => o.kind === q).length < 2)), K = KINDS[kind], scale = e(0.7, 1.4);
      const sp = { id: 's' + i, kind, body: 'penguin', ...FRAME.penguin, does: K.does, name: `${e.take(moods)} ${K.noun}`, scale, hp: Math.round(100 * scale ** 1.4 * e(0.85, 1.15)), speed: K.speed * (1.25 - scale * 0.25) * e(0.85, 1.2),
        dmg: Math.round(11 * (0.6 + scale * 0.4) * e(0.8, 1.2)), worth: Math.round(K.worth * (0.6 + scale * 0.4) / 5) * 5, moves: K.moves, boom: kind === 'boom',
        shots: e.chance(0.3) ? e.int(2, 3) : 1, ball: e(0.13, 0.24), rest: e(1.8, 3.6), from: i < 2 ? 1 : i, share: e(0.5, 1.6), ...look(false) };
      species.push(sp); types[sp.id] = sp;
    }
    const unlock = [1, 1, 2, 3];                              // foxes, bears and owls live everywhere, but turn up in a different order
    for (const kind of native ? [] : Object.keys(WILD)) {
      const K = WILD[kind], scale = e(...K.scale), big = (scale / K.scale[0]) ** 1.2;
      const sp = { ...look(false), id: kind, kind, body: K.body, ...FRAME[K.body], does: K.does, wild: true, boom: K.boom, trigger: K.trigger, reach: K.reach, fuse: K.fuse, name: K.title || `${e.take(moods)} ${K.noun}`, scale, hp: Math.round(K.hp * big * e(0.9, 1.15)), speed: K.speed * e(0.88, 1.15),
        dmg: Math.round(K.dmg * e(0.85, 1.15)), worth: K.worth, moves: K.moves, shots: 1, ball: 0.2, drops: e.chance(0.4), rest: e(...K.rest), from: e.take(unlock), share: e(...K.share),
        coat: hsl(e(0, 1), e(0, 0.3), e(0.86, 0.95)), belly: hsl(e(0.05, 0.12), 0.25, 0.8), hat: 'none' };
      species.push(sp); types[sp.id] = sp;
    }
    const nu = on('newcomers'), turnUp = [1, 1, 1, 2, 2, 3];
    for (const kind of native ? [] : Object.keys(PACK)) {
      const K = PACK[kind], scale = nu(...K.scale), sp = { ...FRAME[K.body], id: kind, kind, body: K.body, does: K.does, wild: true, pack: K.pack, splits: K.splits, armour: K.armour, name: `${nu.pick(MOODS)} ${K.noun}`, scale, hp: Math.round(K.hp * nu(0.85, 1.2)), speed: K.speed * nu(0.9, 1.12),
        dmg: Math.round(K.dmg * nu(0.85, 1.15)), worth: K.worth, moves: K.moves, shots: 1, ball: 0.2, rest: nu(...K.rest), from: nu.take(turnUp), share: nu(...K.share),
        coat: K.coat || (kind === 'crab' ? hsl(nu(0, 1), 0.7, 0.42) : hsl(nu(0, 1), nu(0, 0.25), kind === 'seal' ? 0.45 : nu(0.5, 0.92))), belly: [0.93, 0.94, 0.96], scarf: hsl(nu(0, 1), 0.85, 0.55), hat: 'none' };
      species.push(sp); types[kind] = sp;
    }
    if (native) {
      const nat = on('natives'), names = [...MOODS], order = [1, 1, 2, 2, 3], list = { ...NATIVES[biome], postie: { ...WILD.postie, few: 3 } };
      for (const [id, K] of Object.entries(list)) {
        const scale = nat(...K.scale), shade = nat(0.85, 1.15), old = nat.take(names), sp = { ...FRAME[K.body], ...K, id, kind: K.kind || id, wild: !K.common, name: K.title || `${old} ${K.noun}`, scale, hp: Math.round(K.hp * nat(0.85, 1.2)), speed: K.speed * nat(0.9, 1.12), dmg: Math.round(K.dmg * nat(0.85, 1.15)),
          shots: 1, ball: 0.17, drops: K.drops || K.body === 'owl' && !K.skin && nat.chance(0.4), rest: nat(...K.rest), from: K.common ? 1 : nat.take(order) ?? 2, share: nat(...K.share), coat: (K.coat || [0.5, 0.4, 0.3]).map(v => Math.min(1, v * shade)), belly: K.belly || [0.8, 0.8, 0.8], scarf: hsl(nat(0, 1), 0.85, 0.55), hat: 'none' };
        species.push(sp); types[id] = sp;
      }
    } else types.snowkid = { ...types.snowman, id: 'snowkid', kind: 'snowkid', name: 'Little Snowman', scale: types.snowman.scale * 0.5, hp: 35, speed: 7, dmg: 5, worth: 50, moves: [], splits: 0 };
    const words = key.split(' ').filter(t => /[\p{L}\p{N}]/u.test(t)).sort((p, q) => q.length - p.length), ranks = [...RANKS], bosses = [];
    for (let i = 0, n = only ? B.bosses.length : lab ? 2 : e.int(2, 4); i < n; i++) {
      const moves = ['throw', 'slide', 'hop', 'summon'], mine = [e.take(moves), e.take(moves)], scale = e(2, 3.1);
      const body = (lab ? i : e.chance(0.35)) ? 'bear' : 'penguin', b = { id: 'b' + i, boss: true, body, ...FRAME[body], name: `${e.take(ranks)} ${cap([...(words[i % Math.max(1, words.length)] || 'Penguin')].slice(0, 18).join(''))}`, scale, hp: Math.round(e(280, 420) * scale / 10) * 10, speed: e(2.2, 3.4), dmg: Math.round(e(17, 26)),
        worth: 1000, moves: mine, shots: e.int(3, 7), ball: e(0.25, 0.38), rest: e(2, 3.4), ...look(true) };
      if (body === 'bear') { b.scale *= 0.85; b.coat = hsl(e(0, 1), e(0, 0.3), e(0.8, 0.94)); b.belly = [0.8, 0.76, 0.68]; }
      if (native) {                                        // an oversized local
        const q = on('boss ' + i), shape = B.bosses[(i + (only ? 0 : q.int(0, 2))) % B.bosses.length], kin = Object.values(types).find(o => o.body === shape), size = { gator: 0.62, cat: 0.8, bear: 0.85, turtle: 0.8 }[shape] || 0.95;
        Object.assign(b, { crown: undefined }, FRAME[shape], { body: shape, skin: kin.skin, coat: kin.coat.map(v => Math.min(1, v * q(0.8, 1.25))), belly: kin.belly, armour: undefined, scale: scale * size });
      }
      bosses.push(b); types[b.id] = b;
    }
    const wild = on('giants'), roamChance = wild(0.13, 0.26), giants = Object.entries(GIANTS).map(([id, plain]) => {
      const G = { ...plain, ...(B.giants?.[id] || {}) };
      const { title, odds, ...rest } = G, t = { ...rest, id, boss: true, roam: true, moves: [], shots: 1, ball: 0.3, rest: wild(2.6, 3.8), speed: 1, hat: 'none', belly: [0.8, 0.8, 0.8], scale: wild(0.88, 1.18), odds: odds * wild(0.6, 1.5), name: title(cap([...(words[0] || 'Big')].slice(0, 14).join(''))) };
      t.hp = Math.round(G.hp * t.scale * wild(0.9, 1.1) / 50) * 50; types[id] = t; return t;
    });
    // Each round has a small chance of a giant wandering in, and a smaller one of two. The same giant can come back.
    const baronAt = on('baron').int(2, 4);                 // he always makes one entrance early on, and may be back
    w.roam = n => {
      const q = on('roam ' + n), out = n === baronAt ? ['baron'] : [], total = giants.reduce((t, o) => t + o.odds, 0);
      for (const p of [roamChance, roamChance * 0.3]) if (n > 1 && q.chance(p)) { let at = q(0, total); out.push((giants.find(o => (at -= o.odds) <= 0) || giants[0]).id); }
      return out;
    };
    Object.assign(w, { giants, roamChance, types, species, bosses, bossEvery: e.int(2, 5), most: Math.round(42 + (e.int(18, 28) - 18) * 1.8) });

    /* How each round goes: its own stream, so round 7 is always the same round 7 */
    const LEAST = 30, base = e(LEAST, 40), growth = e(3, 8);
    w.round = n => {
      const q = on('round ' + n), open = species.filter(o => o.from <= n), boss = n % w.bossEvery === 0;
      const twist = n === 1 ? '' : q.pick(['', '', 'swarm', 'only', 'rush']);
      let size = (base * 1.7 + growth * 2.5 * (n - 1)) * q(0.95, 1.2), pool = open;
      const birds = open.filter(o => !o.wild);
      if (twist === 'swarm') { size *= 1.3; pool = [birds.reduce((x, y) => y.scale < x.scale ? y : x)]; }
      if (twist === 'only') pool = [q.pick(birds)];
      const list = [], total = pool.reduce((t, o) => t + o.share, 0);
      for (let left = clamp(Math.round(size), LEAST, 260); left > 0;) {
        let pickAt = q(0, total);
        const o = pool.find(o => (pickAt -= o.share) <= 0) || pool[0];
        for (let i = Math.min(left, o.pack || 1); i > 0; i--, left--) list.push(o.id);
      }
      const here = [];
      if (boss) for (let i = 0; i < 1 + Math.floor(n / (w.bossEvery * 3)); i++) here.push(bosses[(n / w.bossEvery - 1 + i) % bosses.length]);
      for (const b of here) list.splice(q.int(0, Math.min(2, list.length)), 0, b.id);
      const only = pool[0].name;
      return { list, gap: twist === 'rush' ? 0.15 : twist === 'swarm' ? 0.25 : q(0.35, 0.7), seconds: q(0.1, 0.9).toFixed(2),
        note: here.length ? `Sponsored: ${here.map(b => b.name).join(' and ')}` : { swarm: `Swarm of ${only}s`, only: `Nothing but ${only}s`, rush: 'All at once' }[twist] || '' };
    };
    return lab ? testMap(w) : w;
  }
  /* The test map: flat and empty, with one of everything set out in rows and a tarmac loop round the edge. Nothing in it
     attacks you, and whatever you use up, blow up or drive off in comes back. */
  function testMap(w) {
    const homes = ['desert', 'forest', 'tropics', 'city'].map(b => makeWorld('test', b)), locals = [...w.species], bosses = [...w.bosses];
    for (const h of homes) {
      for (const T of h.species) if (!w.types[T.id]) { w.types[T.id] = T; locals.push(T); }
      for (const T of h.bosses) { T.id = `${h.biome} ${T.id}`; w.types[T.id] = T; bosses.push(T); }
    }
    const flies = T => T.body === 'owl', herd = locals.filter(T => !flies(T)).concat(locals.filter(flies)), posts = [];
    herd.forEach((T, i) => posts.push({ type: T.id, x: -29 - 7 * Math.floor(i / 9), z: -28 + 7 * (i % 9), yaw: Math.PI / 2 }));
    bosses.forEach((T, i) => posts.push({ type: T.id, x: (i % 7 - 3) * 10, z: i < 7 ? -46 : -58, yaw: 0 }));
    w.giants.forEach((T, i) => posts.push({ type: T.id, x: (i - 2) * 20, z: 64, yaw: Math.PI }));
    // Guns on three walls round where you start, a class at a time
    const guns = [], row = (ids, x, z, dx, dz, yaw) => ids.forEach((id, i) => { const u = (i - (ids.length - 1) / 2) * 2.35; guns.push({ id, x: x + dx * u, z: z + dz * u, yaw }); }), of = (...c) => Object.keys(ARMS).filter(id => c.includes(ARMS[id].cls));
    row(of('Sniper', 'Shotgun', 'Automatic', 'Pistol'), 0, 0, 1, 0, 0); row(of('Launcher', 'Exotic'), -17, 12, 0, 1, Math.PI / 2); row([...of('Wonder'), ...Object.keys(THROWN)], 17, 12, 0, 1, -Math.PI / 2);
    w.start = { x: 0, z: 18 }; w.sign = -14;
    w.cars = Object.keys(MODELS).sort((a, b) => ['rally', 'tuner', 'muscle', 'super'].indexOf(MODELS[a].cls) - ['rally', 'tuner', 'muscle', 'super'].indexOf(MODELS[b].cls)).map((id, i) => ({ ...painted({ id, paint: PAINTS[i % PAINTS.length] }), slot: i, x: 34 + (i % 3) * 12, z: Math.floor(i / 3) * 5.2 - 28, yaw: -Math.PI / 2 }));
    w.parked = w.cars[0]; w.paint = w.parked.paint;
    w.loot = [{ x: -6, z: 7 }, { x: 6, z: 7, golden: true }];
    w.lab = { posts, guns, machine: { x: 0, z: 6 }, powers: Object.keys(POWERS).map((id, i) => ({ id, x: (i - 3) * 3.2, z: 29 })), locals, bosses };
    Object.assign(w, { hills: [], ramps: [], pads: [], igloos: [], zones: [], cells: new Map(), flakes: 0, wind: 0, layout: 'scatter' }); w.wave[0] = 0;
    return w;
  }

  const STOREY = 3.3, STAIR = 2.2, RUN = 2.6;              // metres: floor to floor, stair width, half the length of a flight
  const quarter = (n, x, z) => n === 0 ? [x, z] : n === 1 ? [z, -x] : n === 2 ? [-x, -z] : [-z, x];
  function padAt(x, z) {                                   // the building a point is inside, if any
    const here = W.cells.get(Math.floor(x / 32) * 4096 + Math.floor(z / 32));
    return here && here.pads.find(p => Math.abs(x - p.x) < p.ex && Math.abs(z - p.z) < p.ez);
  }
  /* Wooden ramps. Each is a deck 7 long and 5.2 wide (times its `m`), flat from side to side, curving up to a lip `h` above
     the land and then stopping dead. u runs along it, from -7 at the bottom to 0 at the lip; v runs across. */
  const RAMP = 2.6;                                        // half its width
  const deck = (k, u, v) => k.base + k.tilt * v * k.m + k.rise * (u + 7) / 7 + k.h * Math.max(0, (u + 7) / 7) ** 1.7;
  const onRamp = (k, x, z) => [((x - k.x) * k.dx + (z - k.z) * k.dz) / k.m, ((x - k.x) * k.dz - (z - k.z) * k.dx) / k.m];
  function rampAt(x, z) {                                  // the ramp over a point, if any
    const here = W.cells.get(Math.floor(x / 32) * 4096 + Math.floor(z / 32));
    if (here) for (const k of here.ramps) { const [u, v] = onRamp(k, x, z); if (u > -7 && u < 0 && v > -RAMP && v < RAMP) return k; }
    return null;
  }
  function seatRamps() {                                   // set each one down on the land it's got
    for (const k of W.ramps) {
      const at = (u, v) => Math.max(ground(k.x + (k.dx * u + k.dz * v) * k.m, k.z + (k.dz * u - k.dx * v) * k.m), W.wet + 0.1), l = at(-7, -RAMP), r = at(-7, RAMP);
      k.tilt = clamp((r - l) / (2 * RAMP * k.m), -0.15, 0.15); k.base = Math.max((l + r) / 2, at(-7, 0)) + 0.06; k.rise = at(0, 0) - k.base; k.set = true;
    }
  }
  // What's underfoot: the land, or a ramp's deck
  function terrain(x, z) { const k = rampAt(x, z); return k && k.set ? deck(k, ...onRamp(k, x, z)) : ground(x, z); }
  function ground(x, z) {
    const [amp, f1, f2, p1, p2, p3] = W.wave;
    let y = Math.sin(x * f1 + p1) * Math.cos(z * f2 + p2) * amp + Math.sin(x * 0.23 + z * 0.17 + p3) * (W.lab ? 0 : W.city ? 0.03 : 0.18);
    const here = W.cells.get(Math.floor(x / 32) * 4096 + Math.floor(z / 32));
    if (here) for (const h of here.hills) {
      const q = ((x - h.x) ** 2 + (z - h.z) ** 2) / (h.r * h.r);
      if (q < 1) y += h.h * (1 - q) * (1 - q);
    }
    const k = hypot(x, z) - W.arena - 12;
    if (k > 0) {
      const a = Math.atan2(z, x), [high, wide, n1, n2, p] = W.rim;
      y += high * (1 - Math.exp(-k / wide)) * (0.75 + 0.28 * Math.sin(a * n1 + p) + 0.2 * Math.sin(a * n2 + 1) + 0.12 * Math.sin(k * 0.3 + a * 21));
    }
    if (W.roads.high) {                                    // roads run level from side to side, with a gentle bank down to the land
      const d = (W.roads.gap(x, z) - ROAD - 1) / 8;
      if (d < 1) { const t = Math.max(0, d); y = lerp(W.roads.height(x, z), y, t * t * (3 - 2 * t)); }
    }
    if (here) for (const p of here.pads) if (p.y !== null) {       // levelled for a building, easing back to the lie of the land
      const d = hypot(Math.max(0, Math.abs(x - p.x) - p.ex - 1.5), Math.max(0, Math.abs(z - p.z) - p.ez - 1.5)) / 6;
      if (d < 1) return lerp(p.y, y, d * d * (3 - 2 * d));
    }
    return y;
  }

  // Obstacles are filed by 16 m square, so nothing ever has to look at all of them
  const squares = new Map(), NONE = [];
  const around = (x, z) => squares.get(Math.floor(x / 16) * 4096 + Math.floor(z / 16)) || NONE;
  function solid(s) {
    const rx = (s.box ? s.hx : s.r) + 4, rz = (s.box ? s.hz : s.r) + 4;
    solids.push(s);
    for (let i = Math.floor((s.x - rx) / 16); i <= Math.floor((s.x + rx) / 16); i++) for (let j = Math.floor((s.z - rz) / 16); j <= Math.floor((s.z + rz) / 16); j++) {
      const id = i * 4096 + j; if (!squares.has(id)) squares.set(id, []);
      squares.get(id).push(s);
    }
    return s;
  }
  const solids = [];           // {box, x, z, hx, hz} or {x, z, r}, with h = absolute top, and lo = absolute bottom if you can get beneath
  const scenery = [];          // [mesh, matrix, r, g, b, glow], uploaded once per world
  let igloos = [];
  // Things a car can knock flying. need: how fast you must be going (m/s). weight: how much of your speed it takes.
  // go: how much of your speed it gets. up: how much it hops. drag: how quickly it slides to a stop.
  const PROPS = {
    light: { need: 2.5, weight: 0.03, go: 1.05, up: 3.2, drag: 5 }, post: { need: 4, weight: 0.07, go: 0.5, up: 1.5, drag: 7 }, hydrant: { need: 4, weight: 0.08, go: 0.9, up: 4, drag: 5, jet: true },
    tree: { need: 6, weight: 0.16, go: 0.5, up: 1, drag: 8 }, bulky: { need: 5, weight: 0.2, go: 0.8, up: 1.8, drag: 7 }, rock: { need: 10, weight: 0.38, go: 0.5, up: 1, drag: 10 },
    wall: { need: 11, weight: 0.34, go: 0.6, up: 1.6, drag: 9 }, car: { need: 6, weight: 0.4, go: 0.75, up: 1.6, drag: 8 }, bus: { need: 10, weight: 0.68, go: 0.42, up: 0.6, drag: 9 }
  };
  const props = [], propCells = new Map(); let tumbling = [], spouts = [];
  const propCell = (x, z) => Math.floor(x / 16) * 4096 + Math.floor(z / 16);
  function file(p) { const id = p.cell = propCell(p.x, p.z); if (!propCells.has(id)) propCells.set(id, new Set()); propCells.get(id).add(p); }
  // Everything added to the scenery since number `from` is one object. shape: its solid, or the same fields if you can walk through it
  function prop(kind, from, shape, y = terrain(shape.x, shape.z)) {
    const { x, z, box, hx, hz } = shape, p = { kind, from, to: scenery.length, x, z, y, box, hx, hz, r: shape.r || Math.max(hx, hz), h: Math.max(0.4, shape.h - y), solid: solids.includes(shape, solids.length - 1) ? shape : null };
    props.push(p); file(p);
  }
  function build() {
    props.length = 0; propCells.clear(); tumbling = []; spouts = [];
    solids.length = scenery.length = 0; squares.clear(); igloos = W.igloos;
    const rnd = rngOf(W.key + '|scenery'), A = W.arena, B = W.B, SNOW = B.top.map((v, i) => v * W.tint[i]), CAP = W.biome === 'arctic' ? SNOW : W.leaf.map(v => v * 1.35), BARK = [0.3, 0.21, 0.15];
    const add = (mesh, m, r, g, b, e = 0) => scenery.push([mesh, m, r, g, b, e]);
    W.roads.high = null; for (const p of W.pads) p.y = null; for (const k of W.ramps) k.set = false;
    for (const p of W.pads) p.y = Math.max(terrain(p.x, p.z), W.wet + 0.6);
    levelRoads(); seatRamps();
    const tall = {
      pines(x, z, s) {
        const y = terrain(x, z) - 0.2, thin = rnd(0.78, 1.08), n = 5, snowy = W.biome === 'arctic', k = rnd(0.85, 1.12);
        add('cyl', trs(x, y + 0.7 * s, z, 0, 0, 0, 0.16 * s, 1.7 * s, 0.16 * s), 0.29, 0.2, 0.16, -14); add('spike', trs(x, y + 0.25 * s, z, rnd(0, 6), 0, 0, 0.3 * s, 0.6 * s, 0.3 * s), 0.26, 0.18, 0.14, -14);
        for (let i = 0; i < n; i++) {
          const t = i / (n - 1), w = lerp(1.55, 0.5, t) * s * thin, h = lerp(1.35, 1.15, t) * s, cy = y + (1.45 + i * 0.72) * s, turn = rnd(0, 6), q = k * lerp(0.82, 1.12, t);
          add('fir', trs(x, cy, z, turn, rnd(-0.03, 0.03), 0, w, h, w), ...W.leaf.map(v => v * q), -13);
          if (snowy) add('fir', trs(x, cy + 0.1 * s, z, turn, 0, 0, w * 0.86, h * 0.9, w * 0.86), ...CAP); else if (i % 2) add('fir', trs(x, cy + 0.07 * s, z, turn + 0.3, 0, 0, w * 0.84, h * 0.92, w * 0.84), ...W.leaf.map(v => v * q * 1.3), -13);
        }
        return { r: 0.45 * s, h: 4.5 * s };
      },
      crystals(x, z, s) {
        const y = terrain(x, z), c = W.ice.map(v => v * 0.9);
        for (let i = 0; i < 7; i++) {
          const q = i ? rnd(0, TAU) : 0, lean = i ? rnd(0.3, 0.75) : 0, h = (i ? rnd(1, 2.4) : 3.6) * s, w = (i ? rnd(0.16, 0.3) : 0.36) * s, k = rnd(0.85, 1.15), M = trs(x, y - 0.3, z, q, lean, 0);
          add('hex', mul(M, trs(0, h * 0.36, 0, 0, 0, 0, w, h * 0.72, w)), ...c.map(v => v * k), 0.3); add('spike', mul(M, trs(0, h * 0.86, 0, 0, 0, 0, w, h * 0.28, w)), ...c.map(v => v * k * 1.15), 0.45);
        }
        for (let i = 0; i < 3; i++) { const q = rnd(0, TAU); add('rock', trs(x + Math.cos(q) * 0.6 * s, y, z + Math.sin(q) * 0.6 * s, q, 0, 0, 0.42 * s, 0.35 * s, 0.4 * s), ...B.rock, -18); }
        add('sphere', trs(x, y, z, 0, 0, 0, 0.95 * s, 0.22 * s, 0.95 * s), ...SNOW);
        return { r: 0.5 * s, h: 3.2 * s };
      },
      snowmen(x, z, s) {
        const y = terrain(x, z), face = Math.atan2(W.start.x - x, W.start.z - z), M = trs(x, y, z, face, 0, 0, s);
        const put = (mesh, m, ...c) => add(mesh, mul(M, m), ...c);
        for (const [h, q] of [[0.6, 0.85], [1.65, 0.62], [2.45, 0.42]]) put('sphere', trs(0, h, 0, 0, 0, 0, q), ...SNOW);
        put('cone', trs(0, 2.45, 0.55, 0, Math.PI / 2, 0, 0.07, 0.4, 0.07), 1, 0.5, 0.12);
        for (const q of [-1, 1]) { put('sphere', trs(q * 0.15, 2.58, 0.37, 0, 0, 0, 0.05), 0.05, 0.05, 0.07); put('cyl', trs(q * 0.85, 1.9, 0, 0, 0, q * -1.1, 0.03, 0.9, 0.03), 0.25, 0.18, 0.15); }
        put('cyl', trs(0, 2.1, 0, 0, 0, 0, 0.46, 0.14, 0.46), ...W.species[0].scarf, -7); put('soft', trs(0.22, 1.86, 0.44, 0, -0.2, 0.15, 0.14, 0.46, 0.06), ...W.species[0].scarf, -7);
        for (const Y of [1.4, 1.65, 1.9]) put('sphere', trs(0, Y, 0.58 + (Y > 1.8 ? -0.04 : 0), 0, 0, 0, 0.05), 0.06, 0.06, 0.07); for (let i = -2; i <= 2; i++) put('sphere', trs(i * 0.07, 2.27 + Math.abs(i) * 0.02, 0.385, 0, 0, 0, 0.026), 0.06, 0.06, 0.07);
        put('cyl', trs(0, 2.8, 0, 0, 0, 0, 0.44, 0.04, 0.44), 0.07, 0.07, 0.08); put('cyl', trs(0, 3.02, 0, 0, 0, 0, 0.28, 0.44, 0.28), 0.07, 0.07, 0.08); put('cyl', trs(0, 2.88, 0, 0, 0, 0, 0.287, 0.1, 0.287), ...W.species[0].scarf);
        for (const q of [-1, 1]) for (const k of [-1, 1]) put('cylFar', trs(q * 1.28, 2.13, k * 0.07, 0, k * 0.6, q * -0.9, 0.018, 0.26, 0.018), 0.25, 0.18, 0.15);
        return { r: 0.8 * s, h: 2.8 * s };
      },
      stones(x, z, s) {
        const y = terrain(x, z), q = rnd(0, TAU), h = rnd(2.2, 3.6) * s, c = [0.34, 0.38, 0.47];
        add('soft', trs(x, y + h * 0.36 - 0.4, z, q, rnd(-0.08, 0.08), rnd(-0.08, 0.08), 1.04 * s, h * 0.72, 0.66 * s), ...c, -18); add('soft', trs(x, y + h * 0.7 - 0.4, z, q + rnd(-0.1, 0.1), rnd(-0.1, 0.1), rnd(-0.08, 0.08), 0.9 * s, h * 0.62, 0.56 * s), ...c.map(v => v * 1.08), -18);
        add('sphere', trs(x, y + h - 0.4, z, q, 0, 0, 0.5 * s, 0.2, 0.34 * s), ...SNOW); add('torus', mul(trs(x, y + h * 0.5 - 0.3, z, q), trs(0, 0, 0.33 * s, 0, Math.PI / 2, 0, 0.17 * s, 0.1 * s, 0.17 * s)), ...W.ice, 0.5);      // something carved on it, still glowing
        for (let i = 0; i < 3; i++) { const a = rnd(0, TAU), k = rnd(0.2, 0.42) * s; add('rock', trs(x + Math.cos(a) * 0.8 * s, y + k * 0.2, z + Math.sin(a) * 0.8 * s, a, 0, 0, k), ...c, -18); }
        return { r: 0.6 * s, h: h - 0.4 };
      }
    };
    Object.assign(tall, {
      cactus(x, z, s) {
        const y = terrain(x, z) - 0.2, c = W.leaf, h = rnd(2.4, 3.8) * s, r = 0.32 * s;
        add('cyl', trs(x, y + h / 2, z, 0, 0, 0, r, h, r), ...c); add('sphere', trs(x, y + h, z, 0, 0, 0, r, r * 0.9, r), ...c);
        for (let i = 0; i < 6; i++) { const q = i / 6 * TAU; add('box', trs(x + Math.cos(q) * r, y + h / 2, z + Math.sin(q) * r, -q, 0, 0, 0.05 * s, h, 0.03 * s), ...c.map(v => v * 1.45)); }       // ribs
        const turn = rnd(0, TAU);
        for (let i = rnd.int(0, 3); i > 0; i--) {
          const q = turn + i * 2.3, ax = Math.cos(q), az = Math.sin(q), ay = y + h * rnd(0.35, 0.6), out = 0.75 * s, up = rnd(0.6, 1.3) * s, a = 0.2 * s;
          add('cyl', between([x, ay, z], [x + ax * out, ay, z + az * out], a), ...c); add('sphere', trs(x + ax * out, ay, z + az * out, 0, 0, 0, a), ...c); add('cyl', trs(x + ax * out, ay + up / 2, z + az * out, 0, 0, 0, a, up, a), ...c); add('sphere', trs(x + ax * out, ay + up, z + az * out, 0, 0, 0, a), ...c);
        }
        if (rnd.chance(0.5)) for (let i = 0; i < 3; i++) add('daisy', trs(x + Math.cos(i * 2.1) * r * 0.5, y + h + r * 0.75, z + Math.sin(i * 2.1) * r * 0.5, i, 0, 0, 0.17 * s, 0.2 * s, 0.17 * s), 0.95, 0.3, 0.5);
        for (let i = 0; i < 14; i++) { const q = i * 2.4, Y = y + h * (0.2 + 0.78 * ((i * 0.37) % 1)), o = [x + Math.cos(q) * r, Y, z + Math.sin(q) * r]; for (const k of [-1, 1]) add('cylFar', between(o, [o[0] + Math.cos(q + k * 0.5) * 0.13 * s, Y + 0.03 * s, o[2] + Math.sin(q + k * 0.5) * 0.13 * s], 0.008 * s), 0.95, 0.9, 0.72); }        // spines
        return { r: 0.4 * s, h };
      },
      hoodoo(x, z, s) {                                    // a stack of banded red rock
        const y = terrain(x, z) - 0.6; let h = 0; const n = rnd.int(4, 6);
        for (let i = 0; i < n; i++) {
          const t = rnd(0.5, 1) * s, w = (i === n - 1 ? 1.15 : 1.25 - i * 0.13) * s * rnd(0.85, 1.1), k = i % 2 ? 1.18 : 0.9;
          add('cyl', trs(x + rnd(-0.1, 0.1) * s, y + h + t / 2, z + rnd(-0.1, 0.1) * s, rnd(0, 6), rnd(-0.06, 0.06), 0, w, t * 1.06, w * rnd(0.85, 1.1)), 0.66 * k, 0.35 * k, 0.21 * k, -18); if (i % 2) add('cyl', trs(x, y + h + t * 0.5, z, 0, 0, 0, w * 1.03, t * 0.22, w * 1.03), 0.84, 0.6, 0.42, -18); h += t;
        }
        for (let i = 0; i < 4; i++) { const q = rnd(0, TAU), k = rnd(0.25, 0.6) * s; add('rock', trs(x + Math.cos(q) * 1.35 * s, y + 0.55, z + Math.sin(q) * 1.35 * s, q, 0, 0, k), 0.6, 0.33, 0.21, -18); }
        return { r: 1.05 * s, h: h - 0.6 };
      },
      dead(x, z, s) {
        const y = terrain(x, z) - 0.2, c = [0.42, 0.34, 0.27], h = 2.6 * s, lx = rnd(-0.4, 0.4) * s, lz = rnd(-0.4, 0.4) * s, top = [x + lx, y + h, z + lz];
        const mid = [x + lx * 0.2 + rnd(-0.15, 0.15) * s, y + h * 0.5, z + lz * 0.2 + rnd(-0.15, 0.15) * s]; add('cyl', between([x, y, z], mid, 0.17 * s), ...c, -14); add('spike', between(mid, top, 0.15 * s), ...c, -14); add('spike', trs(x, y + 0.2 * s, z, 0, 0, 0, 0.36 * s, 0.7 * s, 0.36 * s), ...c, -14);
        for (let i = 0; i < 6; i++) {
          const k = rnd(0.5, 1), q = i * 1.9 + rnd(-0.4, 0.4), l = rnd(0.7, 1.4) * s, a = mid.map((v, j) => lerp(v, top[j], (k - 0.5) * 2)), e = [a[0] + Math.cos(q) * l, a[1] + l * 0.7, a[2] + Math.sin(q) * l]; add('spike', between(a, e, 0.07 * s), ...c, -14);
          for (const f of [0.45, 0.75]) { const u = a.map((v, j) => lerp(v, e[j], f)), g = q + (f < 0.6 ? 0.9 : -0.8); add('coneFar', between(u, [u[0] + Math.cos(g) * l * 0.45, u[1] + l * 0.3, u[2] + Math.sin(g) * l * 0.45], 0.025 * s), ...c); }
        }
        return { r: 0.3 * s, h };
      },
      oaks(x, z, s) {
        const y = terrain(x, z) - 0.2; s *= 1.25;
        const turn = rnd(0, TAU), lean = rnd(-0.12, 0.12) * s, hue = rnd(0.85, 1.12), limbs = 4;
        add('cyl', between([x, y, z], [x + lean, y + 2.1 * s, z], 0.23 * s), ...BARK, -14); add('spike', trs(x, y + 0.45 * s, z, turn, 0, 0, 0.5 * s, 1.1 * s, 0.5 * s), ...BARK, -14);
        for (let i = 0; i <= limbs; i++) {
          const q = turn + i * TAU / limbs, d = i < limbs ? rnd(0.75, 1) * s : 0, w = rnd(0.95, 1.25) * s, top = [x + Math.cos(q) * d, y + (i < limbs ? rnd(2.65, 3.3) : 3.95) * s, z + Math.sin(q) * d], k = hue * rnd(0.82, 1.15);
          add('spike', between([x + lean, y + 1.75 * s, z], top, 0.14 * s), ...BARK, -14); add('leafy', trs(...top, q, 0, 0, w, w * 0.82, w), ...W.leaf.map(v => v * k), -13);
          for (let j = 0; j < 2; j++) { const a = q + (j ? 1.1 : -0.7), u = w * rnd(0.42, 0.6); add('leafy', trs(top[0] + Math.cos(a) * w * 0.75, top[1] + (j ? 0.25 : -0.2) * w, top[2] + Math.sin(a) * w * 0.75, a, 0, 0, u, u * 0.8, u), ...W.leaf.map(v => v * k * (j ? 1.18 : 0.9)), -13); }
        }
        return { r: 0.36 * s, h: 4 * s };
      },
      birches(x, z, s) {
        const y = terrain(x, z) - 0.2, h = 4.4 * s;
        const LEAF = [W.leaf[0] * 1.5, W.leaf[1] * 1.4, W.leaf[2]], two = rnd.chance(0.4), q0 = rnd(0, TAU);
        for (let t = 0; t <= +two; t++) {
          const H0 = h * (t ? 0.82 : 1), off = t ? 0.75 * s : rnd(-0.2, 0.2) * s, top = [x + Math.cos(q0) * off, y + H0, z + Math.sin(q0) * off], at = k => [lerp(x, top[0], k), lerp(y, top[1], k), lerp(z, top[2], k)];
          add('cyl', between([x, y, z], top, 0.12 * s), 0.88, 0.87, 0.82); for (let i = 0; i < 9; i++) { const p = at(0.08 + i * 0.085); add('soft', trs(...p, rnd(0, 6), 0, 0, 0.17 * s, rnd(0.03, 0.08), 0.21 * s), 0.12, 0.12, 0.12); }
          for (let i = 0; i < 5; i++) { const k = 0.58 + i * 0.095, w = (1.0 - i * 0.14) * s * (t ? 0.8 : 1), a = q0 + i * 2.4, p = at(k), e = [p[0] + Math.cos(a) * 0.55 * s, p[1] + 0.35 * s, p[2] + Math.sin(a) * 0.55 * s], g = rnd(0.85, 1.15); add('coneFar', between(p, e, 0.04 * s), 0.5, 0.47, 0.42); add('leafy', trs(...e, a, 0, 0, w * 0.8, w * 0.72, w * 0.8), ...LEAF.map(v => v * g), -13); }
        }
        return { r: 0.22 * s, h };
      },
      toadstools(x, z, s) {
        const y = terrain(x, z) - 0.1;
        for (let i = 0; i < 3; i++) {
          const k = (i ? rnd(0.25, 0.45) : 1) * s, q = rnd(0, TAU), d = i ? 0.9 * s : 0, X = x + Math.cos(q) * d, Z = z + Math.sin(q) * d;
          add('capsule', trs(X, y + 0.8 * k, Z, 0, 0, 0, 0.27 * k, 1.8 * k, 0.27 * k), 0.92, 0.88, 0.78); add('torus', trs(X, y + 1.15 * k, Z, 0, 0.1, 0, 0.3 * k, 0.3 * k, 0.3 * k), 0.85, 0.8, 0.68); add('spike', trs(X, y + 1.53 * k, Z, 0, Math.PI, 0, 0.95 * k, 0.24 * k, 0.95 * k), 0.8, 0.7, 0.58); add('sphere', trs(X, y + 1.68 * k, Z, 0, rnd(-0.08, 0.08), 0, 1.05 * k, 0.55 * k, 1.05 * k), 0.8, 0.1, 0.08, -2);
          for (let j = 0; j < (i ? 4 : 11); j++) { const a = j * 2.4 + q, d1 = 0.25 + 0.6 * ((j * 0.37) % 1); add('sphere', trs(X + Math.cos(a) * d1 * k, y + (1.68 + 0.55 * Math.sqrt(1 - (d1 / 1.05) ** 2)) * k, Z + Math.sin(a) * d1 * k, 0, 0, 0, 0.14 * k, 0.06 * k, 0.14 * k), 0.96, 0.95, 0.9); }
        }
        return { r: 0.4 * s, h: 1.9 * s };
      },
      palms(x, z, s) {
        const y = terrain(x, z) - 0.2, h = rnd(3.8, 5.6) * s, q = rnd(0, TAU), bend = rnd(0.4, 1.3) * s, bark = [0.62, 0.47, 0.3], at = k => [x + Math.cos(q) * bend * k * k, y + h * k, z + Math.sin(q) * bend * k * k];
        const N = 9; for (let i = 0; i < N; i++) { const w = lerp(0.21, 0.12, i / N) * s; add('spike', between(at((i + 1.15) / N), at(i / N), w * 1.12), ...bark.map(v => v * (i % 2 ? 0.86 : 1.04)), -14); add('cylFar', between(at(i / N), at((i + 1) / N), w * 0.8), ...bark.map(v => v * 0.8)); }
        const top = at(1), turn = rnd(0, TAU);
        for (let i = 0; i < 12; i++) { const low = i > 7, a = turn + i * (low ? 1.57 : TAU / 8) + (low ? 0.4 : 0), l = rnd(1.75, 2.3) * s * (low ? 0.8 : 1), g = W.leaf.map(v => v * rnd(0.85, 1.3)); add('frond', mul(trs(...top, a), trs(0, 0, 0, 0, low ? 0.55 : rnd(-0.5, -0.15), rnd(-0.2, 0.2), l * 0.95, l, l)), ...(low ? [g[0] * 1.5, g[1] * 1.05, g[2]] : g), -13); }
        add('sphere', trs(...top, 0, 0, 0, 0.2 * s, 0.22 * s, 0.2 * s), ...bark.map(v => v * 0.75), -14);
        for (let i = 0; i < 5; i++) add('sphere', trs(top[0] + Math.cos(turn + i * 1.26) * 0.2 * s, top[1] - 0.17 * s, top[2] + Math.sin(turn + i * 1.26) * 0.2 * s, 0, 0, 0, 0.12 * s, 0.14 * s, 0.12 * s), 0.4, 0.25, 0.13, -14);
        for (let i = 0; i < 3; i++) add('grass', trs(x + Math.cos(i * 2.1) * 0.25 * s, y + 0.18, z + Math.sin(i * 2.1) * 0.25 * s, i, 0, 0, 0.9 * s), ...W.leaf.map(v => v * 1.2), -13);
        return { r: 0.26 * s, h };
      },
      ferns(x, z, s) {                                     // a jungle bush with big flowers
        const y = terrain(x, z) - 0.1, turn = rnd(0, TAU), bloom = hsl(rnd.pick([0.93, 0.02, 0.12, 0.8]), 0.85, 0.6);
        for (let i = 0; i < 14; i++) { const a = turn + i * 2.4, l = rnd(1, 1.6) * s; add('frond', mul(trs(x, y + 0.05, z, a), trs(0, 0, 0, 0, -1.15 + (i % 4) * 0.24, rnd(-0.2, 0.2), l * 0.9, l, l)), ...W.leaf.map(v => v * rnd(0.8, 1.35)), -13); }
        for (let i = 0; i < 4; i++) { const a = turn + i * 1.6, d = 0.4 * s, Y = y + rnd(0.75, 1.1) * s, p = [x + Math.cos(a) * d, Y, z + Math.sin(a) * d]; add('cylFar', between([x, y, z], p, 0.022 * s), 0.3, 0.45, 0.15); add('daisy', trs(...p, a, 0.3, 0, 0.27 * s, 0.4 * s, 0.27 * s), ...bloom); add('spike', trs(p[0], Y + 0.12 * s, p[2], 0, 0, 0, 0.03 * s, 0.2 * s, 0.03 * s), 1, 0.8, 0.2); }
        return { r: 0.35 * s, h: 1.1 * s };
      },
      reeds(x, z, s) {
        const y = terrain(x, z) - 0.1; for (let i = 0; i < 4; i++) add('grass', trs(x + rnd(-0.5, 0.5) * s, y, z + rnd(-0.5, 0.5) * s, rnd(0, 6), 0, 0, 1.2 * s, 1.3 * s, 1.2 * s), 0.42, 0.55, 0.2, -13);
        for (let i = 0; i < 9; i++) { const q = rnd(0, TAU), d = rnd(0, 0.75) * s, h = rnd(1.1, 2.2) * s, X = x + Math.cos(q) * d, Z = z + Math.sin(q) * d; add('cylFar', trs(X, y + h / 2, Z, 0, rnd(-0.1, 0.1), rnd(-0.1, 0.1), 0.035 * s, h, 0.035 * s), 0.42, 0.52, 0.2); if (i % 2) add('cylFar', trs(X, y + h, Z, 0, 0, 0, 0.075 * s, 0.4 * s, 0.075 * s), 0.32, 0.18, 0.09); }
        return { r: 0.2 * s, h: 1.2 * s };
      }
    });
    for (const p of W.pads) block(p, add);
    // The search box itself, as a monument
    const by = terrain(0, W.sign), sz = W.sign;
    add('box', trs(0, by + 1.7, sz, 0, 0, 0, 20, 2.6, 1.6), 0.96, 0.98, 1, 0.92);
    for (const s of [-1, 1]) add('cyl', trs(s * 10, by + 1.7, sz, 0, Math.PI / 2, 0, 1.3, 1.6, 1.3), 0.96, 0.98, 1, 0.92);
    for (let i = 0; i < 15; i++) add('sphere', trs(-10 + i * 1.43, by + 3, sz, 0, 0, 0, 1.5, rnd(0.35, 0.65), 1), ...SNOW);
    solid({ box: true, x: 0, z: sz, hx: 11.3, hz: 0.8, h: by + 3 });
    if (W.lab) {                                           // the test map: walls for the guns and nothing else
      for (const [x, z, hx, hz] of [[0, -0.28, 14.6, 0.25], [-17.28, 12, 0.25, 7.6], [17.28, 12, 0.25, 11.2]]) {
        const y = terrain(x, z); add('box', trs(x, y + 1.3, z, 0, 0, 0, hx * 2, 2.8, hz * 2), 0.46, 0.49, 0.55, -15); add('box', trs(x, y + 2.75, z, 0, 0, 0, hx * 2 + 0.16, 0.12, hz * 2 + 0.16), 0.2, 0.22, 0.26);
        solid({ box: true, x, z, hx, hz, h: y + 2.8 });
      }
      return;
    }
    // Igloos, where the penguins come from
    for (const door of igloos) {
      const x = door.hx, z = door.hz;
      const y = terrain(x, z), face = Math.atan2(door.x - x, door.z - z), at = (px, py, pz, ...rest) => mul(trs(x, y, z, face), trs(px, py, pz, ...rest)), c = SNOW.map((v, i) => lerp(v, W.ice[i], 0.25));
      if (W.biome !== 'arctic') {
        const k = W.ice, dark = k.map(v => v * 0.7), night = W.stars > 0 ? 0.9 : 0.15, wood = [0.36, 0.25, 0.17];
        if (W.biome === 'desert') {
          add('box', at(0, 1, 0, 0, 0, 0, 4.7, 3.6, 4.5), ...k, -10); add('box', at(0, 2.85, 0, 0, 0, 0, 4.95, 0.3, 4.75), ...dark, -10); add('box', at(0, 0, 0, 0, 0, 0, 4.9, 0.9, 4.7), ...k.map(v => v * 0.7), -15); for (const s of [-1, 1]) for (let i = -2; i <= 2; i++) { add('soft', at(i * 1.05, 3.1, s * 2.2, 0, 0, 0, 0.6, 0.36, 0.3), ...k, -10); add('soft', at(s * 2.3, 3.1, i * 1, 0, 0, 0, 0.3, 0.36, 0.56), ...k, -10); } add('sphere', at(2, 0.4, 2.9, 0, 0, 0, 0.36, 0.45, 0.36), 0.72, 0.4, 0.26, -10); add('tube', at(2, 0.88, 2.9, 0, 0, 0, 0.2, 0.16, 0.2), 0.62, 0.33, 0.21);
          for (let i = -2; i <= 2; i++) add('cyl', at(i * 0.95, 2.35, 2.3, 0, Math.PI / 2, 0, 0.1, 0.8, 0.1), ...wood, -14);
        } else if (W.city) {                               // stairs down to the subway, under a glass roof
          for (const q of [-1, 1]) { add('box', at(q * 1.75, 1, 0, 0, 0, 0, 0.2, 2.4, 4.2), ...k); add('box', at(q * 1.75, 1.75, 0, 0, 0, 0, 0.26, 0.7, 3.6), 0.3, 0.4, 0.45, -2); add('box', at(q * 1.75, 1.3, 2.1, 0, 0, 0, 0.3, 3.2, 0.3), ...dark); }
          add('box', at(0, 1, -2, 0, 0, 0, 3.6, 2.4, 0.2), ...k); add('box', at(0, 2.75, 0, 0, 0.06, 0, 4.3, 0.16, 4.8), ...dark); add('box', at(0, 2.2, 2.15, 0, 0, 0, 3.6, 0.5, 0.2), ...k); add('box', at(0, 2.2, 2.27, 0, 0, 0, 2.9, 0.12, 0.04), 1, 1, 0.95, 0.8);
          for (let i = 0; i < 4; i++) add('box', at(0, 0.02 - i * 0.004, 1.7 - i * 0.55, 0, 0, 0, 3.3, 0.08, 0.3), 0.3 - i * 0.07, 0.3 - i * 0.07, 0.32 - i * 0.07);
          add('box', at(0, 1, -0.4, 0, 0, 0, 3.3, 2.5, 0.1), 0.02, 0.02, 0.03); add('cyl', at(1.75, 3.7, 2.1, 0, 0, 0, 0.06, 1.8, 0.06), ...dark); add('sphere', at(1.75, 4.8, 2.1, 0, 0, 0, 0.42), ...W.glass.map(v => 0.3 + v * 0.7), 0.9);
          solid({ x, z, r: 2.6, h: y + 2.8 }); continue;
        } else if (W.biome === 'forest') {
          add('box', at(0, 0.8, 0, 0, 0, 0, 4.5, 3, 4.3), ...dark);
          for (let i = 0; i < 6; i++) { for (const q of [-1, 1]) { add('cyl', at(0, 0.2 + i * 0.4, q * 2.17, 0, 0, Math.PI / 2, 0.2, 5, 0.2), ...k, -14); add('cyl', at(q * 2.27, 0.4 + i * 0.4, 0, 0, Math.PI / 2, 0, 0.2, 4.8, 0.2), ...k, -14); for (const e of [-1, 1]) add('cyl', at(e * 2.5, 0.2 + i * 0.4, q * 2.17, 0, 0, Math.PI / 2, 0.16, 0.03, 0.16), 0.74, 0.58, 0.38); } }
          for (const q of [-1, 1]) add('wedge', at(q * 1.12, 3.2, 0, q * Math.PI / 2, 0, 0, 4.1, 1.9, 2.24), ...k, -11);
          for (const q of [-1, 1]) { add('box', at(q * 1.35, 3.25, 0, 0, 0, q * -0.72, 3.7, 0.16, 5.4), 0.34, 0.23, 0.16, -16); add('box', at(q * 1.35, 3.36, 0, 0, 0, q * -0.72, 3.5, 0.08, 5.2), ...SNOW); }
          add('box', at(1.4, 3.8, -1, 0, 0, 0, 0.6, 2, 0.6), 0.5, 0.48, 0.45, -15);
        } else {
          add('box', at(0, 1.3, 0, 0, 0, 0.04, 4.3, 2.4, 4.1), ...k, -11); for (const [w, Y, h] of [[3.9, 3.1, 1.5], [3, 3.8, 1.5]]) add('cone', at(0, Y, 0, 0.78, 0, 0, w, h, w), 0.84 - Y * 0.03, 0.66, 0.36, -7); for (let i = 0; i < 34; i++) { const q = i / 34 * TAU; add('grass', at(Math.sin(q) * 3.2, 2.8, Math.cos(q) * 3.2, q, 2.5, 0, 0.9, 0.95, 0.9), 0.8, 0.64, 0.34); }
          for (let i = -4; i <= 4; i++) add('box', at(i * 0.48, 1.3, 2.07, 0, 0, 0.04, 0.05, 2.3, 0.05), ...dark);
          for (const q of [-1, 1]) for (const j of [-1, 1]) add('cyl', at(q * 1.9, 0, j * 1.9, 0, 0, 0, 0.13, 2.4, 0.13), ...wood);
        }
        const front = W.biome === 'tropics' ? 2.1 : W.biome === 'forest' ? 2.4 : 2.27;
        add('box', at(0, 0.95, front, 0, 0, 0, 1.3, 2.1, 0.08), 0.05, 0.04, 0.04); for (const q of [-1, 1]) { add('box', at(q * 1.5, 1.5, front, 0, 0, 0, 0.7, 0.6, 0.08), 1, 0.72, 0.32, night); add('box', at(q * 0.72, 1, front + 0.03, 0, 0, 0, 0.14, 2.2, 0.12), ...wood); }
        solid({ x, z, r: 3, h: y + 2.8 }); continue;
      }
      add('sphere', at(0, 0, 0, 0, 0, 0, 2.93, 2.63, 2.93), ...c.map(v => v * 0.72));
      for (let j = 0; j < 7; j++) {                        // blocks of snow in shrinking rings, joints staggered
        const a = (j + 0.5) / 7.4 * Math.PI / 2, R0 = Math.cos(a) * 2.94, Y = Math.sin(a) * 2.64, n = Math.max(5, Math.round(R0 * 5));
        for (let i = 0; i < n; i++) { const q = (i + (j % 2) / 2) / n * TAU, k = rnd(0.9, 1.08); if (Math.cos(q) * R0 > 2 && Math.abs(Math.sin(q) * R0) < 1.2 && Y < 1.7) continue; add('soft', mul(at(Math.sin(q) * R0, Y, Math.cos(q) * R0, q), trs(0, 0, 0, 0, -a, 0, R0 * TAU / n - 0.05, 0.57, 0.26)), ...c.map(v => v * k)); }
      }
      add('sphere', at(0, 2.5, 0, 0, 0, 0, 0.75, 0.32, 0.75), ...c); add('cyl', at(0, 0.35, 3, 0, Math.PI / 2, 0, 1.2, 1.76, 1.2), ...c.map(v => v * 0.75));
      for (let j = 0; j < 3; j++) for (let i = 0; i < 9; i++) { const q = (i / 8 - 0.5) * 3.7; add('soft', mul(at(Math.sin(q) * 1.17, 0.35 + Math.cos(q) * 1.17, 2.42 + j * 0.6), trs(0, 0, 0, 0, 0, -q, 0.5, 0.2, 0.57)), ...c.map(v => v * rnd(0.9, 1.08))); }
      for (const q of [-1, 1]) { add('cylFar', at(q * 1.6, 0.8, 3.7, 0, 0, 0, 0.05, 2, 0.05), 0.35, 0.24, 0.16); add('sphere', at(q * 1.6, 1.85, 3.7, 0, 0, 0, 0.14, 0.18, 0.14), 1, 0.7, 0.3, 0.9); } for (const q of [-1, 1]) add('soft', at(2.3 + q * 0.16, 0.8, 3.1, 0, -0.2, q * 0.05, 0.13, 2.1, 0.04), ...[0.8, 0.25, 0.15]);        // lanterns, and somebody's skis
      add('cyl', at(0, 0.35, 3.05, 0, Math.PI / 2, 0, 0.95, 1.82, 0.95), 0.04, 0.07, 0.14);
      solid({ x, z, r: 3, h: y + 2.7 });
    }
    const joiner = rngOf(W.key + '|ramps');
    for (const k of W.ramps) {
      k.from = scenery.length; const { m } = k, yaw = Math.atan2(k.dx, k.dz), side = RAMP * m, roll = Math.atan(k.tilt), wood = joiner.pick([[0.6, 0.43, 0.26], [0.52, 0.36, 0.22], [0.66, 0.5, 0.32], [0.46, 0.35, 0.26]]), dark = wood.map(v => v * 0.66), trim = joiner.pick([[0.85, 0.3, 0.12], [0.9, 0.68, 0.14], [0.86, 0.86, 0.82]]);
      const spot = (u, v) => [k.x + (k.dx * u + k.dz * v) * m, k.z + (k.dz * u - k.dx * v) * m], tint = c => { const q = joiner(0.84, 1.12); return c.map(v => v * q); };
      const wide = (u, v, y, w, h, d, c, pitch = 0, tip = 0) => { const [x, z] = spot(u, v); add('box', trs(x, y, z, yaw, pitch, tip, w, h, d), ...c, -5); };
      const beam = (u0, v0, y0, u1, v1, y1, t, c) => { const l = hypot(u1 - u0, v1 - v0) * m, a = Math.atan2(u1 - u0, v0 - v1), [x, z] = spot((u0 + u1) / 2, (v0 + v1) / 2); add('box', trs(x, (y0 + y1) / 2, z, yaw + (Math.abs(u1 - u0) > Math.abs(v1 - v0) ? 0 : Math.PI / 2), -Math.atan2(u1 > u0 || v1 > v0 ? y1 - y0 : y0 - y1, l), 0, t, t, hypot(l, y1 - y0)), ...c, -5); };
      const low = (u, v) => { const [x, z] = spot(u, v); return ground(x, z) - 0.25; };
      const n = clamp(Math.round(7 * m / 0.36), 18, 32), step = 7 / n, slope = u => Math.atan((deck(k, u + step / 2, 0) - deck(k, u - step / 2, 0)) / (step * m));
      for (let i = 0; i < n; i++) {                        // the boards you drive on, the last one painted
        const u = -7 + (i + 0.5) * step, a = slope(u); wide(u, joiner(-0.015, 0.015), deck(k, u, 0) - 0.05, side * 2 + joiner(0.02, 0.14), 0.1, step * m / Math.cos(a) * 0.95, i === n - 1 ? trim : tint(wood), -a, roll);
      }
      for (const s of [-1, 1]) {
        const v = s * (RAMP - 0.05), edge = u => deck(k, u, v), boards = Math.round(n * 0.7), w = 7 / boards;
        for (let i = 0; i < boards; i++) { const u = -7 + (i + 0.5) * w, y1 = edge(u - w / 2) - 0.08, y0 = low(u, v); if (y1 - y0 > 0.3) wide(u, v, (y0 + y1) / 2, 0.05, y1 - y0, w * m * 0.93, tint(wood.map(q => q * 0.86))); }
        for (let i = 0; i < 6; i++) { const a = -7 + i * 7 / 6, b = a + 7 / 6; beam(a, v + s * 0.05 / m, edge(a) - 0.12, b, v + s * 0.05 / m, edge(b) - 0.12, 0.15, dark); }       // the curve down the edge
        const o = s * (RAMP + 0.04 / m); for (const u of [-3.2, -1.6, -0.06]) { const y0 = low(u, o), y1 = edge(u) - 0.1; wide(u, o, (y0 + y1) / 2, 0.14, y1 - y0, 0.16, dark); }
        beam(-3.2, o, low(-3.2, o) + 0.35, -1.6, o, edge(-1.6) - 0.25, 0.1, dark); beam(-1.6, o, low(-1.6, o) + 0.35, -0.06, o, edge(-0.06) - 0.25, 0.1, dark);
      }
      const bottom = Math.min(low(0, -RAMP), low(0, RAMP)), top = deck(k, 0, 0) - 0.1 - Math.abs(k.tilt) * side, rows = Math.max(3, Math.round((top - bottom) / 0.34)), tall = (top - bottom) / rows;
      for (let i = 0; i < rows; i++) wide(-0.03 / m, 0, bottom + (i + 0.5) * tall, side * 2 - 0.06, tall * 0.92, 0.05, tint(wood.map(q => q * 0.8)));        // boarded up behind
      for (const s of [-1, 1]) beam(0.02 / m, -s * RAMP * 0.95, bottom + 0.35, 0.02 / m, s * RAMP * 0.95, top - 0.1, 0.12, dark);
      k.to = scenery.length;
    }
    for (const k of W.ramps) for (const s of [-1, 1]) {    // flags either side of each lip
      const x = k.x - k.dz * (RAMP * k.m + 0.35) * s, z = k.z + k.dx * (RAMP * k.m + 0.35) * s, y = terrain(x, z);
      const n0 = scenery.length; add('cyl', trs(x, y + 1, z, 0, 0, 0, 0.04, 2.4, 0.04), 0.2, 0.22, 0.28);
      add('box', trs(x - k.dx * 0.35, y + 1.95, z - k.dz * 0.35, Math.atan2(k.dx, k.dz), 0, 0, 0.03, 0.4, 0.7), 1, 0.45, 0.12, 0.3);
      prop('light', n0, { x, z, r: 0.1, h: y + 2.2 });
    }

    const free = (x, z, r) => hypot(x, z) < A - 5 - r && W.clear(x, z, r) &&
      around(x, z).every(s => (s.box ? hypot(Math.max(0, Math.abs(s.x - x) - s.hx), Math.max(0, Math.abs(s.z - z) - s.hz)) : hypot(s.x - x, s.z - z) - s.r) > r + 1.3);
    const inside = R => { const q = rnd(0, TAU), d = Math.sqrt(rnd(0.001, 1)) * R; return [Math.cos(q) * d, Math.sin(q) * d, rnd.chance(0.5)]; };
    const solidH = rnd(0.9, 1.5);
    const wall = (x, z, alongX) => {
      if (!free(x, z, 2)) return false;
      const long = rnd(1.5, 2.6), thin = rnd(0.5, 0.9), h = solidH * rnd(0.8, 1.6), hx = alongX ? long : thin, hz = alongX ? thin : long, y = terrain(x, z), n0 = scenery.length;
      if (B.wall === 'log') {                              // a stack of felled trunks
        const n = Math.max(1, Math.round(h / (thin * 1.7))), top = y + (n * 1.7 + 0.2) * thin, lie = alongX ? [0, 0, Math.PI / 2] : [0, Math.PI / 2, 0];
        for (let i = 0; i < n; i++) { const k = rnd(0.85, 1.15), len = long * 2 + rnd(-0.3, 0.3), Y = y + (0.9 + i * 1.7) * thin; add('cyl', trs(x, Y, z, ...lie, thin * 0.97, len, thin * 0.97), ...W.ice.map(v => v * k), -14); add('cyl', trs(x, Y, z, ...lie, thin * 0.86, len + 0.03, thin * 0.86), 0.74, 0.58, 0.38); for (const [q, g] of [[0.62, 0.78], [0.4, 1.05], [0.16, 0.7]]) add('cyl', trs(x, Y, z, ...lie, thin * q, len + 0.06 - q * 0.02, thin * q), 0.74 * g, 0.56 * g, 0.36 * g); }
        for (let i = 0; i < 3; i++) { const t = rnd(-0.8, 0.8) * long, s = i % 2 ? 1 : -1; add('leafyFar', trs(x + (alongX ? t : s * thin * 0.7), y + rnd(0.3, 0.9) * thin, z + (alongX ? s * thin * 0.7 : t), i, 0, 0, 0.3, 0.16, 0.3), ...SNOW.map(v => v * 0.85), -13); }
        add('sphere', trs(x, top - 0.06, z, 0, 0, 0, alongX ? hx * 0.6 : hx * 0.7, 0.14, alongX ? hz * 0.7 : hz * 0.6), ...SNOW);
        prop('wall', n0, solid({ box: true, x, z, hx, hz, h: top })); return true;
      }
      const u = (t, Y, out, l, H0, w, ...c) => add('soft', trs(x + (alongX ? t : out), y + Y, z + (alongX ? out : t), 0, 0, 0, alongX ? l : w, H0, alongX ? w : l), ...c), L2 = long * 2, T2 = thin * 2;
      if (B.wall === 'adobe') {
        const c = W.ice, brick = rnd.chance(0.35), m = brick ? -9 : -10; add('box', trs(x, y + h / 2 - 1, z, 0, 0, 0, hx * 2, h + 2, hz * 2), ...(brick ? c.map((v, i) => v * [0.95, 0.75, 0.68][i]) : c), m);
        u(0, h, 0, L2 + 0.16, 0.16, T2 + 0.16, ...c.map(v => v * 0.72), brick ? -15 : -10); u(0, 0.12, 0, L2 + 0.14, 0.34, T2 + 0.14, ...c.map(v => v * 0.62), -15);
        if (!brick) { for (const s of [-1, 1]) u(s * long * rnd(0.3, 0.6), h * rnd(0.35, 0.65), (rnd.chance(0.5) ? 1 : -1) * (thin + 0.002), rnd(0.5, 0.9), rnd(0.3, 0.55), 0.02, ...c.map((v, i) => v * [0.85, 0.62, 0.52][i]), -9); for (let i = -1; i < 2; i++) add('cyl', trs(x + (alongX ? i * long * 0.6 : 0), y + h - 0.32, z + (alongX ? 0 : i * long * 0.6), 0, alongX ? Math.PI / 2 : 0, alongX ? 0 : Math.PI / 2, 0.07, T2 + 0.35, 0.07), 0.36, 0.25, 0.17, -14); }      // plaster off the bricks, beam ends
        else for (let i = -3; i <= 3; i++) if (i & 1) u(i * long / 3.6, h + 0.18, 0, long * 0.3, 0.22, T2, ...c.map((v, j) => v * [0.95, 0.75, 0.68][j]), -9);
        prop('wall', n0, solid({ box: true, x, z, hx, hz, h: y + h + 0.08 })); return true;
      }
      const make = rnd(0, 1);
      if (make < 0.25) {                                   // half a shipping container, ribs and all
        const c = rnd.pick([[0.72, 0.24, 0.14], [0.14, 0.34, 0.56], [0.2, 0.46, 0.34], [0.85, 0.6, 0.16]]); add('box', trs(x, y + h / 2 - 1, z, 0, 0, 0, hx * 2, h + 2, hz * 2), ...c, -12); for (const Y of [0.08, h - 0.07]) u(0, Y, 0, L2 + 0.08, 0.16, T2 + 0.08, ...c.map(v => v * 0.6), -4); for (const s of [-1, 1]) for (const q of [-1, 1]) u(s * long, h / 2, q * thin, 0.14, h, 0.14, ...c.map(v => v * 0.6), -4);
        for (const q of [-0.5, 0.5]) add('cyl', trs(x + (alongX ? long + 0.04 : q * thin), y + h / 2, z + (alongX ? q * thin : long + 0.04), 0, 0, 0, 0.03, h * 0.9, 0.03), 0.7, 0.72, 0.75, -4); u(long + 0.06, h * 0.45, 0, 0.05, 0.06, thin, 0.7, 0.72, 0.75, -4);
      } else if (make < 0.45) {                            // crates and drums under a tarpaulin's worth of snow
        const n = Math.max(2, Math.round(long * 1.4)); for (let i = 0; i < n; i++) { const w = L2 / n, t = -long + (i + 0.5) * w, H0 = h * (i % 2 ? 1 : 0.92), c = rnd.pick([[0.5, 0.35, 0.22], [0.56, 0.41, 0.27], [0.3, 0.38, 0.3]]); u(t, H0 / 2, 0, w * 0.97, H0, T2, ...c, -5); for (const Y of [0.09, H0 - 0.08]) u(t, Y, 0, w, 0.12, T2 + 0.06, ...c.map(v => v * 0.7), -5); for (const s of [-1, 1]) u(t + s * w * 0.42, H0 / 2, 0, 0.1, H0, T2 + 0.06, ...c.map(v => v * 0.7), -5); }
      } else {                                             // cut blocks of ice, in courses, with a few missing or knocked askew
        const k = make < 0.75 ? 1 : 0.8; add('box', trs(x, y + h / 2 - 1, z, 0, 0, 0, hx * 2 - 0.12, h + 1.9, hz * 2 - 0.12), ...W.ice.map(v => v * 0.82), -18); const rows = Math.max(2, Math.round(h / 0.62)), n = Math.max(2, Math.round(long * 1.5)), H0 = h / rows;
        for (let j = 0; j < rows; j++) for (let i = 0; i < n + (j & 1); i++) { const w = L2 / n, a = Math.max(-long, -long + (i - (j & 1) * 0.5) * w), b = Math.min(long, -long + (i + 1 - (j & 1) * 0.5) * w), q = rnd(0.86, 1.12); if (b - a > 0.1) u((a + b) / 2, (j + 0.5) * H0, rnd(-0.03, 0.03), b - a - 0.035, H0 - 0.03, T2, ...W.ice.map(v => v * q * k), -2); }
      }
      for (let i = 0; i < 5; i++) {
        const q = (i / 4 - 0.5) * 1.6;
        add('sphere', trs(x + (alongX ? q * hx : 0), y + h, z + (alongX ? 0 : q * hz), 0, 0, 0, alongX ? hx * 0.36 : hx * 1.1, rnd(0.14, 0.28), alongX ? hz * 1.1 : hz * 0.36), ...SNOW);
      }
      for (let i = 0; i < 6; i++) { const t = rnd(-0.95, 0.95) * long, o = (i % 2 ? 1 : -1) * (thin + 0.03), l = rnd(0.15, 0.42); add('coneFar', trs(x + (alongX ? t : o), y + h - l / 2, z + (alongX ? o : t), 0, Math.PI, 0, 0.045, l, 0.045), 0.85, 0.94, 1, 0.12); }        // icicles
      prop('wall', n0, solid({ box: true, x, z, hx, hz, h: y + h }));
      return true;
    };
    const plant = (x, z, sort) => {
      const s = rnd(0.85, 1.6);
      if (!free(x, z, 0.9) || (Math.abs(x) < 7 && z < W.start.z - 4 && z > W.sign)) return false;       // keep the monument in view
      const n0 = scenery.length, kind = sort || (rnd.chance(W.flora === 'toadstools' ? 0.35 : 0.8) ? W.flora : B.second), o = tall[kind](x, z, s);
      prop({ hoodoo: 'rock', stones: 'rock', crystals: 'rock', snowmen: 'bulky', ferns: 'light', reeds: 'light' }[kind] || 'tree', n0, solid({ x, z, r: o.r, h: terrain(x, z) + o.h, tall: true }));
      return true;
    };
    const fill = (count, make, tries = count * 14) => { while (count > 0 && tries-- > 0) if (make()) count--; };

    // A building on a street or beside a road. Each map has its own kinds: adobe, brick and false-fronted saloons in the
    // desert, painted cabins in the snow, cottages in the woods, beach huts on the coast
    const house = (x, z, toward) => {
      const hx = rnd(3, 4.8), hz = rnd(3, 4.8), y = terrain(x, z), n = toward === undefined ? rnd.int(0, 3) : toward, night = W.stars > 0 ? 0.95 : 0.12, desert = W.biome === 'desert';
      if (!free(x, z, Math.max(hx, hz) + 0.6)) return false;
      const kind = desert ? rnd.pick(['adobe', 'adobe', 'saloon', 'saloon', 'brick', 'barn']) : { arctic: 'cabin', forest: rnd.pick(['cottage', 'cottage', 'barn']), tropics: 'hut' }[W.biome], gable = !desert || kind === 'barn', h = gable ? rnd.pick([2.9, 3.2, 3.2, 5.4]) : rnd.pick([3.4, 3.8, 4.4, 6.4]);
      const skin = { adobe: [B.blocks || [[0.8, 0.6, 0.4]], -10], saloon: [[[0.5, 0.33, 0.22], [0.62, 0.5, 0.38], [0.44, 0.24, 0.2], [0.38, 0.46, 0.44]], -11], brick: [[[0.6, 0.32, 0.24], [0.68, 0.42, 0.3], [0.52, 0.3, 0.26]], -9], barn: [[[0.55, 0.14, 0.1], [0.4, 0.27, 0.19], [0.32, 0.36, 0.3]], -11], cabin: [[[0.66, 0.13, 0.11], [0.82, 0.6, 0.18], [0.16, 0.3, 0.45], [0.2, 0.38, 0.28], [0.85, 0.85, 0.82]], -11], cottage: [[[0.8, 0.74, 0.6], [0.5, 0.48, 0.44], [0.62, 0.36, 0.26], [0.86, 0.84, 0.78]], rnd.pick([-10, -15, -9])], hut: [[[0.98, 0.66, 0.6], [0.5, 0.82, 0.82], [1, 0.86, 0.5], [0.94, 0.94, 0.9], [0.62, 0.8, 0.5]], -11] }[kind];
      const c = rnd.pick(skin[0]).map(v => v * rnd(0.92, 1.08)), mat = skin[1], dark = c.map(v => v * 0.6), wood = [0.36, 0.25, 0.17], trim = kind === 'cabin' || kind === 'hut' ? [0.93, 0.93, 0.9] : kind === 'cottage' ? [0.3, 0.2, 0.13] : wood, sign = hsl(rnd(0, 1), 0.55, 0.42), glass = [1, 0.74, 0.36, night], STONE = B.rock.map(v => v * 1.15 + 0.06);
      const F = n % 2 ? hx : hz, wide = n % 2 ? hz : hx, at = (px, py, pz, ...q) => mul(trs(x, y, z, n * Math.PI / 2), trs(px, py, pz, ...q)), box = (px, py, pz, w, H0, d, col, e = 0, mesh = 'soft') => add(mesh, at(px, py, pz, 0, 0, 0, w, H0, d), ...col, e);       // +z is the street side
      box(0, h / 2 - 1, 0, wide * 2, h + 2, F * 2, c, mat, 'box'); box(0, -0.2, 0, wide * 2 + 0.25, 1.1, F * 2 + 0.25, STONE, -15, 'box');
      if (kind !== 'adobe') for (const s of [-1, 1]) for (const k of [-1, 1]) { if (mat === -9 || mat === -15) for (let i = 0; i < h / 0.5 - 1; i++) box(s * (wide - (i % 2 ? 0.16 : 0.26)), 0.6 + i * 0.5, k * (F - (i % 2 ? 0.26 : 0.16)), i % 2 ? 0.38 : 0.58, 0.44, i % 2 ? 0.58 : 0.38, STONE.map(v => v * (1.1 + (i % 3) * 0.06)), -18); else box(s * wide, h / 2 + 0.2, k * F, 0.2, h - 0.4, 0.2, trim, -5); }
      // A window in the wall q quarter turns round from the front
      const lamp = rnd.chance(0.75), shut = kind === 'cottage' || kind === 'cabin' || kind === 'hut' || (kind === 'adobe' && rnd.chance(0.5)), shutter = hsl(rnd(0, 1), 0.4, 0.34), flowers = !desert && W.biome !== 'arctic';
      const win = (q, u, Y, w = 1.05, H0 = 1.05) => {
        const P = mul(at(0, 0, 0, q * Math.PI / 2), trs(u, Y, q % 2 ? wide : F)), p = (px, py, pz, a, b, d, col, e = 0, pitch = 0, yaw = 0) => add('soft', mul(P, trs(px, py, pz, yaw, pitch, 0, a, b, d)), ...col, e);
        add('box', mul(P, trs(0, 0, 0.01, 0, 0, 0, w, H0, 0.06)), ...(lamp || rnd.chance(0.5) ? glass : [0.08, 0.11, 0.15, -2]));
        for (const s of [-1, 1]) { p(s * w * 0.53, 0, 0.05, 0.11, H0 + 0.2, 0.12, trim, -5); p(0, s * H0 * 0.53, 0.05, w + 0.2, 0.11, 0.12, trim, -5); if (shut) { p(s * (w * 0.5 + 0.34), 0, 0.05, 0.5, H0 + 0.08, 0.05, shutter, -5, 0, s * 0.12); for (let i = -2; i < 3; i++) p(s * (w * 0.5 + 0.34), i * H0 * 0.18, 0.085, 0.4, 0.05, 0.03, shutter.map(v => v * 0.7), 0, 0, s * 0.12); } }
        p(0, 0, 0.045, 0.05, H0, 0.05, trim); p(0, H0 * 0.1, 0.045, w, 0.05, 0.05, trim); p(0, -H0 * 0.53 - 0.08, 0.13, w + 0.34, 0.09, 0.3, mat === -10 ? dark : trim, -5);
        if (flowers && rnd.chance(0.6)) { p(0, -H0 * 0.53 + 0.04, 0.24, w + 0.1, 0.2, 0.24, wood, -5); for (let i = 0; i < 5; i++) { add('leafy', mul(P, trs((i - 2) * w * 0.22, -H0 * 0.53 + 0.2, 0.26, i, 0, 0, 0.16, 0.13, 0.14)), ...W.leaf, -13); add('daisy', mul(P, trs((i - 2) * w * 0.22 + 0.04, -H0 * 0.53 + 0.31, 0.3, i, 0.3, 0, 0.08, 0.12, 0.08)), ...hsl((i * 0.13 + 0.92) % 1, 0.85, 0.62)); } }
        if (kind === 'adobe' || kind === 'brick') p(0, H0 * 0.53 + 0.16, 0.04, w + 0.5, 0.2, 0.14, kind === 'brick' ? STONE : wood, kind === 'brick' ? -18 : -5);
      };
      const levels = h > 5 ? [1.55, h - 1.55] : [1.55];
      for (const Y of levels) { for (const s of [-1, 1]) { win(0, s * wide * 0.6, Y); win(2, s * wide * 0.5, Y, 0.9, 0.95); } for (const q of [1, 3]) if (rnd.chance(0.7)) win(q, rnd(-0.4, 0.4) * F, Y, 0.95, 0.95); } if (levels.length > 1) win(0, 0, levels[1]);
      // The way in
      box(0, 1.05, F + 0.02, 1.4, 2.3, 0.08, [0.06, 0.05, 0.05], 0, 'box'); for (const q of [-1, 1]) box(q * 0.78, 1.1, F + 0.07, 0.18, 2.4, 0.16, trim, -5); box(0, 2.33, F + 0.07, 1.86, 0.2, 0.18, trim, -5);
      if (kind === 'saloon' || kind === 'adobe') for (const q of [-1, 1]) { add('soft', at(q * 0.34, 1.1, F + 0.1, q * 0.3, 0, 0, 0.6, 1.1, 0.06), ...wood, -5); for (let i = -2; i < 3; i++) add('box', at(q * 0.34, 1.1 + i * 0.18, F + 0.14, q * 0.3, 0, 0, 0.44, 0.06, 0.03), ...wood.map(v => v * 1.5)); }
      else { box(0, 1.08, F + 0.06, 1.28, 2.2, 0.08, kind === 'barn' ? dark : sign, -5); for (const q of [-1, 1]) for (const Y of [0.62, 1.55]) box(q * 0.3, Y, F + 0.11, 0.44, 0.7, 0.03, (kind === 'barn' ? dark : sign).map(v => v * 0.75), -5); add('sphere', at(0.5, 1.05, F + 0.15, 0, 0, 0, 0.05), 0.9, 0.7, 0.25, -4); }
      add('cylFar', at(1.12, 2.05, F + 0.14, 0, 0, 0, 0.09, 0.05, 0.09), 0.12, 0.12, 0.14); add('sphere', at(1.12, 1.92, F + 0.16, 0, 0, 0, 0.08, 0.11, 0.08), 1, 0.82, 0.5, 0.35 + night * 0.6); box(0, 0.03, F + 0.75, 1.9, 0.16, 0.5, STONE, -15);
      // The roof
      let top = h;
      if (gable) {
        const R0 = kind === 'hut' ? F * 0.62 : F * 0.78, out = 0.55, run = F + out, up = R0 * run / F, l = hypot(run, up), a = Math.atan2(up, run), snowy = W.biome === 'arctic', tin = kind === 'barn' || (kind === 'hut' && rnd.chance(0.5)), thatch = kind === 'hut' && !tin, rc = snowy ? [0.24, 0.22, 0.24] : tin ? rnd.pick([[0.55, 0.56, 0.58], [0.5, 0.3, 0.22], [0.36, 0.48, 0.44]]) : thatch ? [0.72, 0.58, 0.32] : rnd.pick([[0.5, 0.24, 0.17], [0.3, 0.3, 0.34], [0.42, 0.3, 0.22]]);
        top = h + R0 + 0.15; for (const s of [-1, 1]) {
          add('wedge', at(0, h + R0 / 2, s * F / 2, s > 0 ? 0 : Math.PI, 0, 0, wide * 2 - 0.02, R0, F), ...c, mat); add('box', at(0, h + R0 - up / 2 + 0.1, s * run / 2, 0, s * a, 0, wide * 2 + 0.9, thatch ? 0.34 : 0.16, l + 0.1), ...rc, tin ? -12 : thatch ? -7 : -16);
          if (snowy) { add('soft', at(0, h + R0 - up / 2 + 0.26, s * run / 2, 0, s * a, 0, wide * 2 + 0.8, 0.2, l * 0.96), ...SNOW); for (let i = 0; i < 7; i++) { const I = rnd(0.15, 0.45); add('coneFar', at((i - 3) * wide * 0.3, h + R0 - up - I / 2 + 0.02, s * run, 0, Math.PI, 0, 0.045, I, 0.045), 0.85, 0.94, 1, 0.12); } }
          for (const e of [-1, 1]) add('soft', at(e * (wide + 0.44), h + R0 - up / 2 + 0.06, s * run / 2, 0, s * a, 0, 0.09, 0.3, l + 0.12), ...trim, -5); if (!thatch) add('cyl', at(0, h + R0 - up - 0.02, s * (run + 0.04), 0, 0, Math.PI / 2, 0.08, wide * 2 + 0.9, 0.08), ...(tin ? rc : dark), -4);
          for (let i = 1; i < 4; i++) { const w = F * (1 - i / 4), sx = n % 2 ? w : wide, sz = n % 2 ? wide : w; if (s > 0) solid({ box: true, x, z, hx: sx, hz: sz, h: y + h + R0 * i / 4 + 0.15 }); }
        }
        add('cyl', at(0, h + R0 + 0.2, 0, 0, 0, Math.PI / 2, thatch ? 0.26 : 0.13, wide * 2 + 0.95, thatch ? 0.26 : 0.13), ...(snowy ? SNOW : rc.map(v => v * 0.8)), thatch ? -7 : 0);
        for (const s of [-1, 1]) { const P = mul(at(0, 0, 0, s * Math.PI / 2), trs(0, h + R0 * 0.36, wide)); add('cyl', mul(P, trs(0, 0, 0, 0, Math.PI / 2, 0, 0.38, 0.1, 0.38)), ...trim, -5); add('cyl', mul(P, trs(0, 0, 0.02, 0, Math.PI / 2, 0, 0.29, 0.1, 0.29)), ...glass); for (const [w, H0] of [[0.05, 0.6], [0.6, 0.05]]) add('box', mul(P, trs(0, 0, 0.08, 0, 0, 0, w, H0, 0.03)), ...trim); }      // round window under the ridge
        if (!thatch) { const u = rnd.pick([-1, 1]) * wide * 0.55, v = -F * 0.4; box(u, h + R0 * 0.75, v, 0.75, R0 + 1.3, 0.75, kind === 'cottage' ? STONE : [0.52, 0.3, 0.24], kind === 'cottage' ? -15 : -9, 'box'); box(u, h + R0 * 1.25 + 0.7, v, 0.95, 0.16, 0.95, STONE, -15); add('tube', at(u, h + R0 * 1.25 + 0.95, v, 0, 0, 0, 0.18, 0.4, 0.18), 0.6, 0.34, 0.24); if (snowy) add('sphere', at(u, h + R0 * 1.25 + 0.8, v, 0, 0, 0, 0.5, 0.12, 0.5), ...SNOW); }
        if (kind === 'barn') { box(0, h - 0.4, F + 0.06, 1.5, 1.3, 0.1, dark, -11); for (const s of [-1, 1]) add('soft', at(0, h - 0.4, F + 0.13, 0, 0, s * 0.72, 1.85, 0.12, 0.05), ...trim, -5); add('cyl', at(0, h + 0.75, F + 0.7, 0, Math.PI / 2, 0, 0.07, 1.5, 0.07), ...wood, -5); }
      } else {
        box(0, h, 0, wide * 2 + 0.3, 0.3, F * 2 + 0.3, dark, mat === -11 ? -5 : -10); box(0, h + 0.13, 0, wide * 2 - 0.5, 0.1, F * 2 - 0.5, c.map(v => v * 0.75), -10);
        for (const s of [-1, 1]) { box(s * (wide - 0.05), h + 0.35, 0, 0.3, 0.5, F * 2 + 0.1, c, mat); box(0, h + 0.35, s * (F - 0.05), wide * 2 + 0.1, 0.5, 0.3, c, mat); if (kind === 'adobe') for (let i = -2; i <= 2; i++) if (rnd.chance(0.7)) box(i * wide * 0.45, h + 0.72, s * (F - 0.05), wide * 0.24, 0.3, 0.3, c, -10); }
        if (kind === 'saloon') { box(0, h + 0.85, F, wide * 2 + 0.3, 1.7, 0.25, c.map(v => v * 1.12), -11); box(0, h + 1.75, F, wide * 1.1, 0.4, 0.27, c.map(v => v * 1.12), -11); for (const [w, Y] of [[wide * 2 + 0.6, 1.62], [wide * 1.1 + 0.3, 1.98]]) box(0, h + Y, F + 0.04, w, 0.14, 0.42, trim, -5); box(0, h + 0.8, F + 0.16, wide * 1.45, 0.86, 0.08, trim, -5); box(0, h + 0.8, F + 0.19, wide * 1.35, 0.72, 0.08, sign); for (let i = 0; i < 6; i++) box((i - 2.5) * wide * 0.19, h + 0.8, F + 0.25, wide * 0.11, 0.34 - (i * 7 % 3) * 0.05, 0.03, [0.95, 0.9, 0.75]); for (let i = -4; i <= 4; i++) box(i * wide * 0.24, h - 0.2, F + 0.14, 0.1, 0.32, 0.22, trim, -5); }
        else if (kind === 'brick') for (let i = -5; i <= 5; i++) box(i * wide * 0.18, h - 0.26, F + 0.1, wide * 0.09, 0.24, 0.16, STONE, -18); else for (let i = -2; i <= 2; i++) add('cyl', at(i * wide * 0.4, h - 0.45, F, 0, Math.PI / 2, 0, 0.11, 0.9, 0.11), ...wood, -14);
        if (rnd.chance(0.5)) { const u = rnd(-0.5, 0.5) * wide; add('cyl', at(u, h + 0.75, -F * 0.4, 0, 0, 0, 0.55, 1.1, 0.55), 0.46, 0.3, 0.18, -5); for (const k of [0.45, 1.05]) add('cyl', at(u, h + k, -F * 0.4, 0, 0, 0, 0.57, 0.07, 0.57), 0.25, 0.25, 0.28, -4); }
      }
      // Porch, if there's one: decking, posts with braces, a rail, a rocking chair
      if (kind === 'saloon' || kind === 'barn' ? rnd.chance(0.9) : kind === 'hut' || rnd.chance(0.55)) {
        const pc = kind === 'saloon' || gable ? (W.biome === 'arctic' ? [0.24, 0.22, 0.24] : dark) : sign; add('soft', at(0, 2.75, F + 0.78, 0, 0.14, 0, wide * 2, 0.1, 1.7), ...pc, gable ? -16 : -11); if (W.biome === 'arctic') add('soft', at(0, 2.86, F + 0.78, 0, 0.14, 0, wide * 1.96, 0.14, 1.6), ...SNOW); box(0, 0.06, F + 0.85, wide * 2, 0.2, 1.6, wood, -11);
        for (const q of [-1, 1]) { box(q * (wide - 0.15), 1.35, F + 1.5, 0.15, 2.6, 0.15, trim, -5); add('soft', at(q * (wide - 0.42), 2.36, F + 1.5, 0, 0, q * 0.78, 0.08, 0.75, 0.08), ...trim, -5); box(q * (wide * 0.5 + 0.55), 0.95, F + 1.5, wide - 1.25, 0.08, 0.1, trim, -5); for (let i = 0; i < 5; i++) box(q * (1.2 + i * (wide - 1.45) / 4), 0.55, F + 1.5, 0.05, 0.78, 0.05, trim); }
        const u = rnd.pick([-1, 1]) * wide * 0.55; box(u, 0.55, F + 0.6, 0.55, 0.07, 0.5, wood, -5); add('soft', at(u, 0.95, F + 0.38, 0, -0.2, 0, 0.55, 0.8, 0.06), ...wood, -5); for (const q of [-1, 1]) add('soft', at(u + q * 0.25, 0.32, F + 0.6, 0, 0, 0, 0.05, 0.5, 0.5), ...wood, -5);
      }
      const back = rnd(0, 1); if (back < 0.4) { for (let i = 0; i < 12; i++) add('cyl', at((i % 4 - 1.5) * 0.3 + (Math.floor(i / 4) % 2) * 0.12 + wide * 0.35, 0.25 + Math.floor(i / 4) * 0.26, -F - 0.4, 0, Math.PI / 2, 0, 0.14, 0.7, 0.14), 0.46 + (i % 3) * 0.05, 0.33, 0.21, -14); }      // firewood
      else if (back < 0.7) { add('cyl', at(-wide * 0.7, 0.6, -F - 0.45, 0, 0, 0, 0.36, 1.1, 0.36), 0.42, 0.29, 0.18, -5); for (const k of [0.3, 0.9]) add('cyl', at(-wide * 0.7, k, -F - 0.45, 0, 0, 0, 0.375, 0.06, 0.375), 0.25, 0.25, 0.28, -4); add('cyl', at(-wide * 0.7, h / 2 + 0.6, -F - 0.12, 0, 0, 0, 0.05, h - 1.2, 0.05), 0.4, 0.42, 0.45, -4); }
      solid({ box: true, x, z, hx, hz, h: y + h + 0.15 });
      for (let i = rnd.int(0, 3); i > 0; i--) {             // barrels and crates to hide behind
        const s = rnd(0.4, 0.6), P = at(rnd(-wide, wide), 0, F + rnd(2.2, 3.4)), X = P[12], Z = P[14], Y = terrain(X, Z), n0 = scenery.length; if (!free(X, Z, 0.7)) continue;
        if (rnd.chance(0.5)) { add('cyl', trs(X, Y + s, Z, 0, 0, 0, s * 0.74, s * 2.1, s * 0.74), 0.46, 0.3, 0.18, -5); add('cyl', trs(X, Y + s, Z, 0, 0, 0, s * 0.81, s * 1.1, s * 0.81), 0.46, 0.3, 0.18, -5); for (const k of [0.2, 0.62, 1.38, 1.82]) add('cyl', trs(X, Y + s * k, Z, 0, 0, 0, s * (k > 0.5 && k < 1.5 ? 0.84 : 0.77), 0.07, s * (k > 0.5 && k < 1.5 ? 0.84 : 0.77)), 0.24, 0.24, 0.27, -4); prop('light', n0, solid({ x: X, z: Z, r: s * 0.8, h: Y + s * 2 })); }
        else { crate(X, Y, Z, s); prop('light', n0, solid({ box: true, x: X, z: Z, hx: s, hz: s, h: Y + s * 2.05 })); }
      }
      return true;
    };
    function crate(X, Y, Z, s, c = [0.6, 0.44, 0.27]) {
      add('box', trs(X, Y + s, Z, 0, 0, 0, s * 1.94, s * 2, s * 1.94), ...c, -11); const d = c.map(v => v * 0.68), w = s * 0.26;
      for (const a of [-1, 1]) { for (const b of [-1, 1]) { add('soft', trs(X + a * s * 0.9, Y + s, Z + b * s * 0.9, 0, 0, 0, w, s * 2.05, w), ...d, -5); add('soft', trs(X, Y + s + a * s * 0.9, Z + b * s * 0.93, 0, 0, 0, s * 2, w, w * 0.8), ...d, -5); add('soft', trs(X + b * s * 0.93, Y + s + a * s * 0.9, Z, 0, 0, 0, w * 0.8, w, s * 2), ...d, -5); } add('soft', trs(X, Y + s, Z + a * s * 0.96, 0, 0, a * 0.78, s * 2.3, w * 0.8, w * 0.4), ...d, -5); add('soft', trs(X + a * s * 0.96, Y + s, Z, 0, a * 0.78, 0, w * 0.4, w * 0.8, s * 2.3), ...d, -5); }
    }
    const tower = (x, z) => {
      if (!free(x, z, 2)) return false;
      const y = terrain(x, z), wood = [0.4, 0.28, 0.19], mill = rnd.chance(0.5), q = rnd(0, TAU), top = mill ? 8 : 5.4, n0 = scenery.length;
      for (const a of [-1, 1]) for (const b of [-1, 1]) add('cyl', between([x + a * 1.4, y - 0.4, z + b * 1.4], [x + a * (mill ? 0.25 : 1.05), y + top, z + b * (mill ? 0.25 : 1.05)], 0.11), ...wood);
      for (const k of [1.6, 3.4]) add('box', trs(x, y + k, z, 0, 0, 0, 2.3 - k * (mill ? 0.27 : 0.1), 0.12, 2.3 - k * (mill ? 0.27 : 0.1)), ...wood);
      if (mill) { const M = trs(x, y + top, z, q); for (let i = 0; i < 10; i++) add('box', mul(M, mul(trs(0, 0, 0.5, 0, 0, i / 10 * TAU), trs(0, 0.85, 0, 0.4, 0, 0, 0.34, 1.3, 0.04))), 0.75, 0.74, 0.7); add('sphere', mul(M, trs(0, 0, 0.5, 0, 0, 0, 0.2)), 0.5, 0.2, 0.15); add('box', mul(M, trs(0, 0, -0.9, 0, 0, 0, 0.05, 0.8, 1)), 0.7, 0.2, 0.15); }
      else { add('cyl', trs(x, y + 6.7, z, 0, 0, 0, 1.6, 2.6, 1.6), 0.5, 0.36, 0.25); for (const k of [5.8, 7.5]) add('cyl', trs(x, y + k, z, 0, 0, 0, 1.64, 0.1, 1.64), 0.22, 0.22, 0.24); add('cone', trs(x, y + 8.5, z, 0, 0, 0, 1.8, 1.1, 1.8), 0.4, 0.2, 0.15); }
      prop('rock', n0, solid({ x, z, r: 1.5, h: y + top, tall: true })); return true;
    };
    // The city: a grid of blocks. The ground shader paints the streets, and glow -3 gives a box its windows.
    const downtown = () => {
      W.parks = [];
      const { every: E, half, path } = W.city, L = E / 2 - half - path, U = 2.4, FLOOR = 3.2, night = W.stars > 0 ? 0.95 : 0.2, lamps = W.stars > 0 ? 1 : 0.15, STEEL = [0.2, 0.21, 0.24], n = Math.ceil(A / E);
      const cube = (x, y, z, w, h, d, c, e) => add('box', trs(x, y + h / 2, z, 0, 0, 0, w, h, d), ...c, e), neon = () => hsl(rnd(0, 1), 0.85, 0.58);
      const paint = () => { const k = rnd(0.85, 1.12); return rnd.pick([[0.5, 0.27, 0.21], [0.62, 0.55, 0.46], [0.42, 0.44, 0.48], [0.27, 0.31, 0.38], [0.72, 0.7, 0.66], [0.36, 0.25, 0.22], [0.24, 0.36, 0.42]]).map(v => v * k); };
      // Corners in metres, `sides` the ones with shops on: [[x, z] outward directions]
      const rise = (x0, x1, z0, z1, floors, sides) => {
        x0 = Math.ceil(x0 / U - 0.01) * U; z0 = Math.ceil(z0 / U - 0.01) * U; x1 = Math.floor(x1 / U + 0.01) * U; z1 = Math.floor(z1 / U + 0.01) * U;      // whole windows only
        { const lid = (W.lid(Math.max(Math.abs(x0), Math.abs(x1)), Math.max(Math.abs(z0), Math.abs(z1))) - 9) / FLOOR; floors = Math.max(2, Math.min(floors, Math.floor(lid > 14 ? lid - 6 : Math.min(8, lid)))); }       // nothing pokes through the glass
        let hx = (x1 - x0) / 2, hz = (z1 - z0) / 2; const x = (x0 + x1) / 2, z = (z0 + z1) / 2; if (hx < 2 || hz < 2 || !W.fits(x, z, hx + 0.4, hz + 0.4)) return false;
        const y = terrain(x, z), c = paint(), dark = c.map(v => v * 0.55), h = floors * FLOOR + 0.8, shop = rnd.pick([STEEL, dark, c.map(v => v * 0.8)]);
        cube(x, y - 1, z, hx * 2, h + 1, hz * 2, c, -3); cube(x, y - 1, z, hx * 2 + 0.3, 4.6, hz * 2 + 0.3, shop, rnd.pick([-15, -9, -4, -18])); cube(x, y + h - 0.2, z, hx * 2 + 0.5, 0.5, hz * 2 + 0.5, dark, -18);
        // No two fronts alike: piers, string courses, balconies, a fire escape, air-conditioning, a heavy cornice, corner turrets
        const look = rnd(0, 1), pale = rnd.pick([c.map(v => Math.min(1, v * 1.3)), [0.74, 0.71, 0.64], dark]), walls = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([sx, sz]) => ({ w: sx ? hz : hx, at: (u, Y, out, ...q) => mul(trs(x + sx * hx, y, z + sz * hz, Math.atan2(sx, sz)), trs(u, Y, out, ...q)) })), slab = (M, w, H0, d, col, e = 0, mesh = 'box') => add(mesh, mul(M, trs(0, 0, 0, 0, 0, 0, w, H0, d)), ...col, e);
        cube(x, y + 3.62, z, hx * 2 + 0.6, 0.22, hz * 2 + 0.6, pale, -18);
        for (const { w, at } of walls) {
          if (look < 0.38) for (let u = -w; u <= w + 0.01; u += U * 2) slab(at(u, 3.8 + (h - 3.8) / 2, 0.08), 0.5, h - 3.8, 0.36, pale, -18);
          if (look > 0.3 && look < 0.75) for (let k = 2; k < floors; k += look < 0.5 ? 3 : 2) slab(at(0, k * FLOOR + 0.55, 0.06), w * 2 + 0.3, 0.2, 0.3, pale, -18);
          if (look > 0.55 && w > 3.5) for (let k = 1; k < Math.min(floors, 9); k++) for (let u = -w + U * 1.5; u < w - U; u += U * 2) if (rnd.chance(0.55)) { const Y = k * FLOOR + 1.02; slab(at(u, Y, 0.55), U * 0.94, 0.12, 1.1, pale, -18); slab(at(u, Y + 0.9, 1.06), U * 0.94, 0.06, 0.06, STEEL, -4); for (const q of [-1, 1]) { slab(at(u + q * U * 0.45, Y + 0.45, 1.06), 0.05, 0.9, 0.05, STEEL, -4); slab(at(u + q * U * 0.45, Y + 0.9, 0.55), 0.05, 0.05, 1.1, STEEL, -4); } slab(at(u, Y + 0.45, 1.06), U * 0.86, 0.72, 0.02, look > 0.8 ? [0.5, 0.62, 0.68] : STEEL, look > 0.8 ? -2 : -4); if (rnd.chance(0.35)) for (let i = -1; i < 2; i++) add('leafyFar', at(u + i * 0.55, Y + 0.35, 0.8, i, 0, 0, 0.32, 0.36, 0.24), ...W.leaf, -13); }
          for (let i = Math.round(w * 0.6); i > 0; i--) if (rnd.chance(0.45)) { const u = (Math.floor(rnd(-w / U, w / U)) + 0.5) * U, Y = rnd.int(1, Math.min(floors - 1, 8)) * FLOOR + 1.1; if (Math.abs(u) < w - 0.6) { slab(at(u, Y, 0.22), 0.9, 0.55, 0.5, [0.66, 0.68, 0.7]); slab(at(u, Y, 0.48), 0.74, 0.4, 0.03, [0.3, 0.31, 0.34]); } }
          slab(at(0, h - 0.6, 0.2), w * 2 + 0.7, 0.34, 0.5, pale, -18); if (look < 0.6) for (let u = -w + 0.4; u < w; u += 0.95) slab(at(u, h - 0.95, 0.18), 0.3, 0.42, 0.42, pale, -18);
        }
        if (floors > 3 && floors < 12 && rnd.chance(0.5)) {              // a zigzag of iron stairs down one side
          const { w, at } = rnd.pick(walls), u = rnd(-0.4, 0.4) * w, RUST = rnd.pick([[0.3, 0.17, 0.12], STEEL, [0.16, 0.24, 0.2]]);
          for (let k = 1; k < floors; k++) { const Y = k * FLOOR + 1, s = k % 2 ? 1 : -1; slab(at(u, Y, 0.65), 3.8, 0.07, 1.15, RUST, -4); slab(at(u, Y + 0.95, 1.2), 3.8, 0.05, 0.05, RUST, -4); slab(at(u, Y + 0.5, 1.2), 3.8, 0.04, 0.04, RUST, -4); for (let i = -2; i <= 2; i++) slab(at(u + i * 0.94, Y + 0.48, 1.2), 0.045, 0.95, 0.045, RUST, -4); if (k < floors - 1) for (const o of [0.35, 0.95]) add('box', at(u, Y + FLOOR / 2, o, 0, 0, s * 0.86, 4.1, 0.12, 0.06), ...RUST, -4); if (k < floors - 1) for (let i = -4; i <= 4; i++) slab(at(u + i * 0.29, Y + FLOOR / 2 + i * s * 0.335, 0.65), 0.28, 0.04, 0.6, RUST, -4); }
        }
        if (floors < 9 && rnd.chance(0.22)) for (const a of [-1, 1]) { add('cyl', trs(x + a * hx, y + h * 0.55 + 1.9, z + hz, 0, 0, 0, 1.15, h * 0.9 - 3.4, 1.15), ...pale, -18); for (let k = 1; k < floors; k++) add('cyl', trs(x + a * hx, y + k * FLOOR + 2, z + hz, 0, 0, 0, 1.17, 1.3, 1.17), 0.07, 0.1, 0.14, -2); add('cone', trs(x + a * hx, y + h + 1.15, z + hz, 0, 0, 0, 1.4, 2.3, 1.4), ...rnd.pick([[0.3, 0.5, 0.42], [0.32, 0.2, 0.18]]), -4); }      // turrets with copper hats
        solid({ box: true, x, z, hx: hx + 0.1, hz: hz + 0.1, h: y + h + 0.3 });
        for (const [sx, sz] of sides) {
          const w = sx ? hz : hx, at = (u, Y, out, ...q) => mul(trs(x + sx * hx, y, z + sz * hz, Math.atan2(sx, sz)), trs(u, Y, out, ...q)), sign = neon(), door = rnd.pick([-1, 1]) * w * 0.55;
          add('box', at(-Math.sign(door) * w * 0.28, 1.45, 0.15, 0, 0, 0, w * 1.1, 1.9, 0.1), 1, 0.86, 0.6, night * 0.85); add('box', at(door, 1.2, 0.15, 0, 0, 0, 1.5, 2.4, 0.12), 0.05, 0.06, 0.08, -2);
          { const u0 = -Math.sign(door) * w * 0.28, sw = w * 1.1, n = Math.max(2, Math.round(sw / 1.5)); for (let i = 0; i <= n; i++) slab(at(u0 + (i / n - 0.5) * sw, 1.45, 0.22), 0.09, 2.05, 0.1, STEEL, -4); for (const Y of [0.45, 2.42]) slab(at(u0, Y, 0.22), sw + 0.1, 0.1, 0.12, STEEL, -4); slab(at(u0, 0.2, 0.2), sw + 0.1, 0.45, 0.16, sign, -18); for (let i = 0; i < n; i++) { const X = u0 + ((i + 0.5) / n - 0.5) * sw, q = rnd.int(0, 2); if (q === 0) { add('capsule', at(X, 1.15, 0.22, 0, 0, 0, 0.2, 1, 0.08), ...neon()); add('sphereFar', at(X, 1.78, 0.22, 0, 0, 0, 0.12, 0.15, 0.06), 0.85, 0.68, 0.55); } else for (let j = 0; j < 3; j++) add(q > 1 ? 'soft' : 'sphereFar', at(X + (j - 1) * 0.36, 0.72 + (j % 2) * 0.12, 0.22, 0, 0, 0, 0.24, 0.3, 0.06), ...hsl(rnd(0, 1), 0.6, 0.5)); }
            for (const q of [-1, 1]) { slab(at(door + q * 0.82, 1.25, 0.2), 0.14, 2.55, 0.2, pale, -18); slab(at(door + q * 0.08, 1.15, 0.24), 0.04, 0.7, 0.05, [0.8, 0.8, 0.84], -4); } slab(at(door, 2.52, 0.2), 1.8, 0.14, 0.2, pale, -18); slab(at(door, 0.06, 0.5), 1.9, 0.12, 0.7, [0.5, 0.5, 0.5], -18); }
          add('box', at(0, 3.05, 0.2, 0, 0, 0, w * rnd(1, 1.7), 0.7, 0.16), ...sign, night * 0.8); if (rnd.chance(0.6)) add('box', at(-Math.sign(door) * w * 0.28, 2.6, 0.75, 0, 0.22, 0, w * 1.15, 0.1, 1.3), ...hsl(rnd(0, 1), 0.6, 0.4));
          if (floors > 3 && rnd.chance(0.4)) { const t = rnd(3, Math.min(9, h - 6)); add('box', at(rnd.pick([-1, 1]) * (w - 0.5), 4.6 + t / 2, 0.75, 0, 0, 0, 0.22, t, 1.1), ...STEEL); const m = scenery[scenery.length - 1][1]; add('box', mul(m, trs(0, 0, 0, 0, 0, 0, 1.25, 0.94, 0.8)), ...sign, night); }
        }
        let top = y + h + 0.3;
        if (floors > 8 && Math.min(hx, hz) > U * 2.4 && rnd.chance(0.7)) {                // steps in towards the top
          const up = rnd.int(2, 5) * FLOOR; hx -= U; hz -= U;
          cube(x, top - 0.3, z, hx * 2, up, hz * 2, c, -3); cube(x, top - 0.3 + up, z, hx * 2 + 0.4, 0.4, hz * 2 + 0.4, dark); top += up + 0.1; solid({ box: true, x, z, hx: hx + 0.1, hz: hz + 0.1, h: top });
          const crown = rnd(0, 1); if (crown < 0.3) { const q = Math.min(hx, hz); for (const s of [0, 1, 2, 3]) add('wedge', trs(x + [0, 1, 0, -1][s] * q * 0.45, top + q * 0.5, z + [1, 0, -1, 0][s] * q * 0.45, s * Math.PI / 2, 0, 0, q * 0.9, q, q * 0.9), ...rnd.pick([[0.3, 0.5, 0.42], dark]), -4); add('spike', trs(x, top + q * 1.3, z, 0, 0, 0, 0.4, q * 1.4, 0.4), ...STEEL, -4); } else if (crown < 0.5) { const q = Math.min(hx, hz) * 0.8; add('cyl', trs(x, top + 0.6, z, 0, 0, 0, q * 1.04, 1.2, q * 1.04), ...pale, -18); add('sphere', trs(x, top + 1.2, z, 0, 0, 0, q, q * 0.75, q), 0.3, 0.5, 0.42, -4); add('spike', trs(x, top + 1.4 + q * 0.75, z, 0, 0, 0, 0.2, 1.8, 0.2), 0.8, 0.65, 0.25, -4); }
        } else if (rnd.chance(0.4)) {                      // a roof garden
          for (const a of [-1, 1]) for (const b of [-1, 1]) if (rnd.chance(0.7)) { const X = x + a * hx * 0.62, Z = z + b * hz * 0.62; cube(X, top - 0.1, Z, hx * 0.5, 0.5, hz * 0.5, [0.45, 0.32, 0.2], -11); for (let i = 0; i < 4; i++) add('leafy', trs(X + rnd(-0.18, 0.18) * hx, top + 0.65, Z + rnd(-0.18, 0.18) * hz, i, 0, 0, 0.7, 0.6, 0.7), ...W.leaf.map(v => v * rnd(0.8, 1.25)), -13); }
        } else if (rnd.chance(0.3)) { const s = rnd.pick([-1, 1]), col = neon(); for (const q of [-1, 0, 1]) cube(x + q * hx * 0.6, top - 0.2, z + s * hz * 0.6, 0.14, 3.6, 0.14, STEEL, -4); cube(x, top + 1.2, z + s * hz * 0.6, hx * 1.5, 2.3, 0.2, [0.1, 0.1, 0.12]); cube(x, top + 1.32, z + s * hz * 0.6, hx * 1.42, 2.06, 0.26, col, night * 0.7); for (let i = 0; i < 5; i++) cube(x + (i - 2) * hx * 0.24, top + 1.9, z + s * hz * 0.6, hx * 0.14, 0.9 - (i * 7 % 3) * 0.2, 0.32, [1, 1, 0.96], night); }
        const kit = rnd(0, 1), X = x + rnd(-0.4, 0.4) * hx, Z = z + rnd(-0.4, 0.4) * hz;
        if (kit < 0.35) { for (const a of [-1, 1]) for (const b of [-1, 1]) cube(X + a * 0.8, top, Z + b * 0.8, 0.14, 1.6, 0.14, STEEL); add('cyl', trs(X, top + 2.7, Z, 0, 0, 0, 1.3, 2.3, 1.3), 0.44, 0.31, 0.21); add('cone', trs(X, top + 4.3, Z, 0, 0, 0, 1.45, 0.9, 1.45), 0.3, 0.2, 0.14); solid({ x: X, z: Z, r: 1.3, h: top + 3.85 }); }
        else if (kit < 0.75) { cube(X, top, Z, 2.2, 1.1, 1.6, [0.62, 0.64, 0.67]); add('cyl', trs(X, top + 1.15, Z, 0, 0, 0, 0.6, 0.12, 0.6), ...STEEL); solid({ box: true, x: X, z: Z, hx: 1.1, hz: 0.8, h: top + 1.1 }); }
        if (floors > 9) { add('cyl', trs(x, top + 3.5, z, 0, 0, 0, 0.09, 7, 0.09), ...STEEL); add('sphere', trs(x, top + 7, z, 0, 0, 0, 0.25), 1, 0.15, 0.1, 1); }
        return true;
      };
      const small = (x, z, hx, hz, h, make, kind, H) => { if (!W.fits(x, z, hx, hz) || blocked(x, terrain(x, z) + 0.3, z)) return false; const y = terrain(x, z), n0 = scenery.length; make(y); const o = { box: true, x, z, hx, hz, h: y + (h || H) }; if (h) solid(o); if (kind) prop(kind, n0, o); return true; };
      const bench = (x, z, q) => small(x, z, 0.8, 0.8, 0, y => { const M = trs(x, y, z, q); add('box', mul(M, trs(0, 0.48, 0, 0, 0, 0, 1.9, 0.08, 0.5)), 0.45, 0.3, 0.18); add('box', mul(M, trs(0, 0.82, -0.25, 0, -0.15, 0, 1.9, 0.4, 0.07)), 0.45, 0.3, 0.18); for (const s of [-1, 1]) add('box', mul(M, trs(s * 0.75, 0.22, 0, 0, 0, 0, 0.1, 0.46, 0.46)), ...STEEL); }, 'light', 1);
      const tree = (x, z, s = rnd(0.75, 1.05)) => { if (!W.fits(x, z, 0.6, 0.6)) return; const n0 = scenery.length, o = tall[rnd.chance(0.6) ? W.flora : B.second](x, z, s); prop('tree', n0, solid({ x, z, r: o.r, h: terrain(x, z) + o.h, tall: true })); };
      // Things on the pavement. q turns them to face the road.
      const kerb = [
        (x, z) => small(x, z, 0.3, 0.3, 0.95, y => { add('cyl', trs(x, y + 0.4, z, 0, 0, 0, 0.2, 0.8, 0.2), 0.85, 0.12, 0.08); add('sphere', trs(x, y + 0.82, z, 0, 0, 0, 0.21), 0.85, 0.12, 0.08); add('cyl', trs(x, y + 0.56, z, 0, 0, Math.PI / 2, 0.1, 0.6, 0.1), 0.9, 0.75, 0.2); }, 'hydrant'),
        (x, z) => small(x, z, 0.36, 0.36, 1.05, y => { cube(x, y, z, 0.66, 0.95, 0.66, [0.14, 0.24, 0.2]); cube(x, y + 0.95, z, 0.74, 0.1, 0.74, STEEL); add('sphereFar', trs(x + 0.5, y + 0.2, z + 0.3, 0, 0, 0, 0.32, 0.28, 0.3), 0.08, 0.08, 0.1); }, 'light'),
        (x, z, q) => bench(x, z, q),
        (x, z, q) => small(x, z, 0.55, 0.55, 2.6, y => { const c = [0.78, 0.07, 0.07], M = trs(x, y, z, q); add('box', mul(M, trs(0, 1.25, 0, 0, 0, 0, 1.05, 2.5, 1.05)), ...c); for (const [a, b, r] of [[0.5, 0, 1], [-0.5, 0, 1], [0, 0.5, 0]]) add('box', mul(M, trs(a * 1.06, 1.25, b * 1.06, 0, 0, 0, r ? 0.04 : 0.78, 1.8, r ? 0.78 : 0.04)), 0.6, 0.72, 0.75, -2); add('box', mul(M, trs(0, 2.35, 0.54, 0, 0, 0, 0.8, 0.18, 0.04)), 1, 0.96, 0.85, night); add('sphere', mul(M, trs(0, 2.5, 0, 0, 0, 0, 0.5, 0.16, 0.5)), ...c); }, 'bulky'),
        (x, z, q) => small(x, z, 0.4, 0.4, 1.4, y => { const M = trs(x, y, z, q); add('cyl', mul(M, trs(0, 0.65, 0, 0, 0, 0, 0.34, 1.3, 0.34)), 0.1, 0.2, 0.5); add('sphere', mul(M, trs(0, 1.3, 0, 0, 0, 0, 0.38, 0.16, 0.38)), 0.1, 0.2, 0.5); add('box', mul(M, trs(0, 1.05, 0.33, 0, 0, 0, 0.36, 0.06, 0.06)), 0.02, 0.02, 0.03); }, 'light'),
        (x, z) => tree(x, z, rnd(0.6, 0.8)), (x, z) => tree(x, z, rnd(0.6, 0.8)),
        (x, z, q) => small(x, z, 1.2, 1.2, 0, y => { const M = trs(x, y, z, q); add('box', mul(M, trs(0, 1.25, -0.7, 0, 0, 0, 3.6, 2.1, 0.06)), 0.55, 0.68, 0.74, -2); add('box', mul(M, trs(0, 2.45, -0.1, 0, 0, 0, 3.9, 0.12, 1.6)), ...STEEL); for (const s of [-1, 1]) add('box', mul(M, trs(s * 1.8, 1.2, -0.7, 0, 0, 0, 0.1, 2.5, 0.1)), ...STEEL); add('box', mul(M, trs(1.8, 1.3, 0, 0, 0, 0, 0.12, 1.8, 1.1)), ...neon(), night); add('box', mul(M, trs(-0.3, 0.5, -0.4, 0, 0, 0, 2.2, 0.07, 0.4)), 0.8, 0.2, 0.15); }, 'bulky', 2.5)
      ];
      const plots = {
        tower(x, z, far) { const k = Math.round(rnd(9, 18) * (1.25 - far * 0.6)); return rise(x - L, x + L, z - L, z + L, k, [[1, 0], [-1, 0], [0, 1], [0, -1]]) || plots.row(x, z, far); },
        row(x, z, far) {                                   // four corners, with alleys between them
          let any = false; const cut = () => rnd(1.4, 2.4);
          for (const a of [-1, 1]) for (const b of [-1, 1]) {
            const g = cut(), k = cut(), floors = Math.max(2, Math.round(rnd(2.6, 8) * (1.2 - far * 0.4)));
            any = rise(Math.min(x + a * g, x + a * L), Math.max(x + a * g, x + a * L), Math.min(z + b * k, z + b * L), Math.max(z + b * k, z + b * L), floors, [[a, 0], [0, b]]) || any;
          }
          for (let i = rnd.int(0, 2); i > 0; i--) { const q = rnd(-L + 3, L - 3), along = rnd.chance(0.5), X = x + (along ? q : 0), Z = z + (along ? 0 : q), c = rnd.pick([[0.14, 0.36, 0.22], [0.2, 0.28, 0.42], [0.45, 0.24, 0.14]]); small(X, Z, 0.9, 0.9, 1.3, y => { cube(X, y, Z, 1.7, 1.15, 1.7, c); cube(X, y + 1.15, Z, 1.8, 0.12, 1.8, STEEL); add('sphereFar', trs(X + 0.3, y + 1.35, Z, 0, 0, 0, 0.45, 0.35, 0.4), 0.08, 0.08, 0.1); }, 'bulky'); }
          return any;
        },
        park(x, z) {
          const y = terrain(x, z); if (!W.pads.some(p => hypot(p.x - x, p.z - z) < 5)) { W.parks.push({ x, z, r: L }); cube(x, y - 1, z, L * 2, 1.07, L * 2, SNOW); for (const a of [0, 1]) cube(x, y - 1, z, a ? 2.4 : L * 2, 1.1, a ? L * 2 : 2.4, [0.6, 0.53, 0.42]); }
          small(x, z, 3, 3, 0, Y => { add('cyl', trs(x, Y + 0.3, z, 0, 0, 0, 3, 0.7, 3), 0.62, 0.6, 0.57); add('cyl', trs(x, Y + 0.62, z, 0, 0, 0, 2.7, 0.1, 2.7), 0.2, 0.5, 0.62, -2); add('cyl', trs(x, Y + 1.2, z, 0, 0, 0, 0.35, 1.8, 0.35), 0.62, 0.6, 0.57); add('cyl', trs(x, Y + 2, z, 0, 0, 0, 1.2, 0.18, 1.2), 0.62, 0.6, 0.57); add('sphere', trs(x, Y + 2.6, z, 0, 0, 0, 0.42, 0.6, 0.38), 0.3, 0.5, 0.42); add('sphere', trs(x, Y + 3.3, z, 0, 0, 0, 0.27), 0.3, 0.5, 0.42); add('cone', trs(x, Y + 3.28, z + 0.33, 0, Math.PI / 2, 0, 0.08, 0.3, 0.08), 0.3, 0.5, 0.42); for (const s of [-1, 1]) add('sphere', trs(x + s * 0.45, Y + 2.6, z, 0, 0, s * 0.5, 0.1, 0.42, 0.2), 0.3, 0.5, 0.42); solid({ x, z, r: 3, h: Y + 0.66 }); solid({ x, z, r: 0.5, h: Y + 3.5, tall: true }); });
          for (let i = 0; i < 8; i++) { const a = rnd.pick([-1, 1]) * rnd(4.5, L - 1.5), b = rnd.pick([-1, 1]) * rnd(4.5, L - 1.5); if (!around(x + a, z + b).some(s => hypot(s.x - x - a, s.z - z - b) < 3)) tree(x + a, z + b, rnd(0.8, 1.3)); }
          for (const a of [-1, 1]) { bench(x + a * 6, z + 1.9, Math.PI); bench(x - 1.9, z + a * 6, Math.PI / 2); } return true;
        },
        yard(x, z) {                                       // shipping containers, some of them stacked
          for (let i = 0; i < 7; i++) {
            const along = rnd.chance(0.5), X = x + rnd(-L + 3.2, L - 3.2), Z = z + rnd(-L + 3.2, L - 3.2), hx = along ? 3 : 1.25, hz = along ? 1.25 : 3; if (around(X, Z).some(s => Math.abs(s.x - X) < hx + (s.hx || s.r) + 1.3 && Math.abs(s.z - Z) < hz + (s.hz || s.r) + 1.3)) continue;
            const two = rnd.chance(0.35); small(X, Z, hx, hz, two ? 5.2 : 2.6, y => { for (let k = 0; k <= +two; k++) { const c = rnd.pick([[0.72, 0.24, 0.14], [0.14, 0.34, 0.56], [0.2, 0.46, 0.34], [0.85, 0.6, 0.16], [0.6, 0.6, 0.62]]); cube(X, y + k * 2.6, Z, hx * 2, 2.6, hz * 2, c); for (const Y of [0, 2.42]) cube(X, y + k * 2.6 + Y, Z, hx * 2 + 0.1, 0.18, hz * 2 + 0.1, c.map(v => v * 0.6)); for (const s of [-0.6, 0, 0.6]) cube(X + (along ? s * hx : 0), y + k * 2.6 + 0.2, Z + (along ? 0 : s * hz), along ? 0.14 : hx * 2 + 0.08, 2.2, along ? hz * 2 + 0.08 : 0.14, c.map(v => v * 0.8)); } });
          } return true;
        }
      };
      for (let i = -n; i < n; i++) for (let j = -n; j < n; j++) {
        const x = (i + 0.5) * E, z = (j + 0.5) * E, far = hypot(x, z) / A; if (far > 1.02) continue;
        const kind = rnd(0, 1); if (!W.pads.some(p => p.x === x && p.z === z)) plots[kind < 0.36 ? 'tower' : kind < 0.76 ? 'row' : kind < 0.89 ? 'park' : 'yard'](x, z, far);
        const R = L + path - 0.7;
        for (const s of [-1, 1]) {                          // street lamps on two corners, traffic lights on the others
          const X = x + s * R, Z = z + s * (R - 3), y = terrain(X, Z); if (!W.fits(X, Z, 0.2, 0.2)) continue;
          let n0 = scenery.length; add('cylFar', trs(X, y + 3, Z, 0, 0, 0, 0.09, 6, 0.09), ...STEEL); cube(X + s * 0.8, y + 5.95, Z, 1.8, 0.1, 0.12, STEEL); cube(X + s * 1.4, y + 5.82, Z, 0.8, 0.12, 0.3, [1, 0.86, 0.6], lamps); prop('post', n0, { x: X, z: Z, r: 0.12, h: y + 6 });
          const TX = x + s * R, TZ = z - s * R, Y = terrain(TX, TZ), go = rnd.int(0, 2); if (!W.fits(TX, TZ, 0.2, 0.2)) continue;
          n0 = scenery.length; add('cylFar', trs(TX, Y + 1.8, TZ, 0, 0, 0, 0.08, 3.6, 0.08), ...STEEL); cube(TX, Y + 2.9, TZ, 0.36, 1, 0.36, [0.06, 0.06, 0.07]); const c = [[0.2, 1, 0.4], [1, 0.7, 0.1], [1, 0.15, 0.1]][go]; cube(TX, Y + 3 + go * 0.29, TZ, 0.4, 0.2, 0.4, c, 1); prop('post', n0, { x: TX, z: TZ, r: 0.12, h: Y + 3.9 });
        }
        for (let k = rnd.int(3, 5); k > 0; k--) { const u = rnd(-R + 4, R - 4), s = rnd.pick([-1, 1]), on = rnd.chance(0.5); rnd.pick(kerb)(x + (on ? s * (R - 0.4) : u), z + (on ? u : s * (R - 0.4)), on ? s * Math.PI / 2 : s > 0 ? 0 : Math.PI); }
      }
      // Gridlock: taxis, vans and buses going nowhere, handy to hide behind or land on
      fill(Math.round(A * A / 5200), () => {
        const lane = rnd.pick([-1, 1]), upright = rnd.chance(0.5), line = rnd.int(-n, n) * E + lane * 2.6, u = rnd(-A, A), x = upright ? line : u, z = upright ? u : line, kind = rnd(0, 1), [w, h, l] = kind < 0.3 ? [1.25, 3.5, 5] : kind < 0.55 ? [1.05, 2.5, 2.7] : [0.95, 1.5, 2.25];
        if (hypot(x, z - W.start.z) < 16 || !W.fits(x, z, upright ? w + 0.8 : l + 0.8, upright ? l + 0.8 : w + 0.8) || around(x, z).some(s => hypot(s.x - x, s.z - z) < l + (s.box ? Math.max(s.hx, s.hz) : s.r) + 1)) return false;
        const n0 = scenery.length, y = terrain(x, z), M = trs(x, y, z, upright ? (lane > 0 ? 0 : Math.PI) : (lane > 0 ? -1 : 1) * Math.PI / 2), put = (px, py, pz, a, b, d, c, e) => add('box', mul(M, trs(px, py, pz, 0, 0, 0, a, b, d)), ...c, e), GLASS = [0.05, 0.07, 0.1];
        for (const s of [-1, 1]) { for (const q of [-0.6, 0.6]) add('cyl', mul(M, trs(s * (w - 0.12), 0.38, q * l, 0, 0, Math.PI / 2, 0.38, 0.26, 0.38)), 0.05, 0.05, 0.06); put(s * w * 0.7, 0.75, l, 0.3, 0.2, 0.06, [1, 0.95, 0.8], 0.9); put(s * w * 0.7, 0.75, -l, 0.3, 0.2, 0.06, [1, 0.1, 0.08], 0.7); }
        if (h > 3) { const c = rnd.pick([[0.78, 0.08, 0.07], [0.1, 0.36, 0.6], [0.92, 0.72, 0.12]]); put(0, 1.9, 0, w * 2, 3.1, l * 2, c); put(0, 2.35, 0, w * 2 + 0.04, 1, l * 1.8, GLASS, -2); put(0, 2.1, l, w * 1.8, 1.5, 0.06, GLASS, -2); put(0, 3.2, l + 0.02, w * 1.2, 0.3, 0.06, [1, 0.65, 0.15], 0.9); put(0, 3.48, 0, w * 1.9, 0.1, l * 1.96, c.map(v => v * 0.7)); }
        else if (h > 2) { const c = rnd.pick([[0.9, 0.9, 0.9], [0.45, 0.3, 0.16], [0.2, 0.24, 0.3]]); put(0, 1.4, -0.5, w * 2, 2.1, l * 2 - 1, c); put(0, 0.9, l - 0.55, w * 1.96, 1.1, 1.1, c); put(0, 1.85, l - 1, w * 1.8, 0.85, 0.7, GLASS, -2); }
        else { const c = [0.95, 0.68, 0.06]; put(0, 0.68, 0, w * 2, 0.68, l * 2, c); put(0, 1.2, -0.2, w * 1.7, 0.5, l * 1.05, GLASS, -2); put(0, 1.46, -0.2, w * 1.6, 0.08, l * 0.95, c); put(0, 1.6, -0.1, 0.7, 0.22, 0.26, [1, 0.95, 0.75], 0.9); for (let i = -4; i < 4; i++) for (const s of [-1, 1]) put(s * w, 0.8 + (i & 1) * 0.12, i * 0.24, 0.03, 0.12, 0.24, [0.05, 0.05, 0.05]); }
        prop(h > 3 ? 'bus' : 'car', n0, solid({ box: true, x, z, hx: upright ? w : l, hz: upright ? l : w, h: y + h })); return true;
      });
      // The rest of the city, out of reach
      for (let k = 0; k < 3; k++) for (let i = 0, m = Math.round(A * 0.5); i < m; i++) {
        const q = (i + rnd(-0.3, 0.3) + k * 0.4) / m * TAU, d = A + 13 + k * 15 + rnd(0, 6), x = Math.cos(q) * d, z = Math.sin(q) * d, h = rnd(4, 9 + k * 5) * FLOOR, w = rnd.int(4, 7) * U, y = terrain(x, z) - 4;
        cube(x, y, z, w, h + 4, w, paint(), -3); if (k && rnd.chance(0.4)) { cube(x, y + h + 4, z, w * 0.6, rnd(3, 9), w * 0.6, STEEL); }
      }
    };
    const town = zone => {
      const n = Math.floor((zone.r - 6) / 14.5);
      for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) if (hypot(i, j) * 14.5 < zone.r && rnd.chance(0.85)) for (let t = 0; t < 4; t++) if (house(zone.x + i * 14.5 + rnd(-1.5, 1.5), zone.z + j * 14.5 + rnd(-1.5, 1.5))) break;
      fill(2, () => { const [x, z] = inside(zone.r); return tower(zone.x + x, zone.z + z); }); fill(5, () => { const [x, z] = inside(zone.r); return plant(zone.x + x, zone.z + z); });
    };
    for (const { P, bend, meets } of W.roads.lines) for (let i = 0, last = -9; i < P.length - 1; i++) {
      if (Math.abs(bend[i]) < 0.62 || meets[i] || i - last < 5) continue; last = i;
      const [x0, z0] = P[i], [x1, z1] = P[i + 1], l = hypot(x1 - x0, z1 - z0) || 1, s = -Math.sign(bend[i]), x = x0 + (z1 - z0) / l * s * (ROAD + 1.5), z = z0 - (x1 - x0) / l * s * (ROAD + 1.5);
      if (hypot(x, z) > A - 3 || W.roads.gap(x, z) < ROAD + 1 || around(x, z).some(o => hypot(Math.max(0, Math.abs(o.x - x) - (o.hx || o.r)), Math.max(0, Math.abs(o.z - z) - (o.hz || o.r))) < 1)) continue;
      const n0 = scenery.length, y = terrain(x, z), M = trs(x, y, z, Math.atan2(-(z1 - z0) * s, (x1 - x0) * s));
      add('cyl', mul(M, trs(0, 0.5, -0.05, 0, 0, 0, 0.04, 1.1, 0.04)), 0.4, 0.42, 0.45); add('box', mul(M, trs(0, 1.05, 0, 0, 0, 0, 1.1, 0.62, 0.05)), 0.05, 0.05, 0.06);
      for (const k of [-0.24, 0.24]) for (const u of [-1, 1]) add('box', mul(M, trs(k, 1.05 + u * 0.12, 0.03, 0, 0, u * s * 0.75, 0.13, 0.36, 0.03)), 0.98, 0.75, 0.1, 0.25);
      prop('light', n0, { x, z, r: 0.35, h: y + 1.4 });
    }
    if (W.city) { downtown(); greenery(); return; }
    // Fill in each district to its own plan. The last value lays a wall along x instead of z.
    for (const zone of W.zones) {
      if (zone.layout === 'town') { town(zone); continue; }
      const Z = zone.r, across = rnd.chance(0.5), half = Z * rnd(0.36, 0.6), size = (Z / 45) ** 2;
      const suggest = {
        scatter: () => inside(Z), forest: () => inside(Z),
        rings() { const q = rnd(0, TAU), d = Z * rnd.pick([0.28, 0.55, 0.82]), x = Math.cos(q) * d, z = Math.sin(q) * d; return [x, z, Math.abs(x) < Math.abs(z)]; },
        grid() { const n = Math.floor(Z / 10); return [rnd.int(-n, n) * 10 + rnd(-1, 1), rnd.int(-n, n) * 10 + rnd(-1, 1), rnd.chance(0.5)]; },
        lanes() { const n = Math.floor(Z / 9), row = rnd.int(-n, n) * 9, along = rnd(-Z, Z); return across ? [along, row, true] : [row, along, false]; },
        fort() { if (rnd.chance(0.2)) return inside(Z); const t = rnd.pick([-0.68, -0.42, 0.42, 0.68]) * half, s = rnd.pick([-half, half]); return rnd.chance(0.5) ? [t, s, true] : [s, t, false]; }
      }[zone.layout];
      const walls = { scatter: [10, 18], forest: [2, 6], rings: [14, 22], grid: [14, 24], lanes: [14, 22], fort: [14, 19] }[zone.layout];
      fill(Math.round(rnd.int(...walls) * size), () => { const [x, z, along] = suggest(); return wall(zone.x + x, zone.z + z, along); });
      fill(Math.round((zone.layout === 'forest' ? rnd.int(38, 56) : rnd.int(4, 14)) * size), () => { const [x, z] = inside(Z); return plant(zone.x + x, zone.z + z); });
    }
    // Open country between them
    fill(Math.round(A * A * 0.0028 * B.trees * rnd(0.5, 1.5)), () => { const [x, z] = inside(A); return plant(x, z); });
    fill(Math.round(A * A * 0.0004), () => { const [x, z, along] = inside(A); return wall(x, z, along); });
    for (let i = 0; i < A; i++) { const q = rnd(0, TAU), d = A + rnd(4.5, 44); (rnd.chance(0.85) || W.flora === 'snowmen' ? tall[B.edge] : tall[W.flora])(Math.cos(q) * d, Math.sin(q) * d, rnd(1.4, 3.4)); }
    // A few homes looking out over the roads
    if (W.biome !== 'desert') fill(rnd.int(8, 15), () => {
      const { P } = rnd.pick(W.roads.lines), i = rnd.int(0, P.length - 2), s = rnd.pick([-1, 1]), [x0, z0] = P[i], [x1, z1] = P[i + 1], l = hypot(x1 - x0, z1 - z0) || 1, nx = (z1 - z0) / l * s, nz = -(x1 - x0) / l * s, d = ROAD + rnd(7.5, 11);
      return house(x0 + nx * d, z0 + nz * d, Math.abs(nx) > Math.abs(nz) ? (nx > 0 ? 3 : 1) : nz > 0 ? 2 : 0);
    }, 500);
    greenery();

    // Undergrowth: everything here can be walked, driven and shot through. It has its own dice, so it never moves the rest of the map
    function greenery() {
      const g = rngOf(W.key + '|green'), LEAF = W.biome === 'arctic' ? [0.17, 0.33, 0.22] : W.leaf, tint = (c, a = 0.8, b = 1.25) => { const k = g(a, b); return c.map(v => v * k); }, arctic = W.biome === 'arctic', DRY = W.biome === 'desert' ? [0.78, 0.62, 0.34] : arctic ? [0.7, 0.64, 0.46] : LEAF.map((v, i) => v * [1.3, 1.25, 1][i]), PETALS = [[0.96, 0.3, 0.36], [1, 0.8, 0.2], [0.96, 0.95, 0.92], [0.62, 0.36, 0.85], [1, 0.52, 0.18], [0.95, 0.5, 0.72], [0.35, 0.5, 0.95]];
      const flower = (x, y, z, r, c, h = 0) => { if (h) { add('cylFar', trs(x, y + h / 2, z, 0, 0, 0, 0.014, h, 0.014), ...LEAF); } add('daisy', trs(x, y + h, z, g(0, 6), g(-0.25, 0.25), 0, r, r * 1.2, r), ...c); add('sphereFar', trs(x, y + h + r * 0.12, z, 0, 0, 0, r * 0.28, r * 0.2, r * 0.28), 1, 0.78, 0.2); };
      const clump = (x, y, z, w, h, c, n = 5, m = 'leafy') => { for (let i = 0; i < n; i++) { const q = g(0, TAU) + i * 2.4, d = i ? w * g(0.4, 0.72) : 0, k = w * (i ? g(0.42, 0.62) : 0.72); add(m, trs(x + Math.cos(q) * d, y + h * (i ? g(0.28, 0.5) : 0.55), z + Math.sin(q) * d, q, 0, 0, k, h * (i ? 0.42 : 0.55), k), ...tint(c, 0.8, 1.2), -13); }
        for (let i = 0; i < n * 2; i++) { const q = i * 2.4, d = w * 0.95 * Math.sqrt((i + 0.5) / n / 2); add('grass', trs(x + Math.cos(q) * d, y + h * (0.86 - 0.62 * (d / w) ** 2), z + Math.sin(q) * d, q, 0.5 * d / w * 1.6, 0, w * 0.75, w * g(0.38, 0.6), w * 0.75), ...tint(c, 0.95, 1.45), -13); } };
      const make = {
        bush(x, y, z, s) {
          clump(x, y, z, 0.95 * s, 1.25 * s, LEAF, 6); for (let i = 0; i < 3; i++) { const q = g(0, TAU); add('cylFar', between([x, y, z], [x + Math.cos(q) * 0.5 * s, y + 0.6 * s, z + Math.sin(q) * 0.5 * s], 0.03 * s), ...BARK); }
          const what = g(0, 1), c = g.pick(arctic ? [[0.85, 0.08, 0.1]] : PETALS); if (what < 0.55) for (let i = 0; i < 9; i++) { const q = i * 2.4, k = g(0.35, 0.95), p = [x + Math.cos(q) * 0.92 * s * k, y + (1.22 - 0.72 * k * k) * s, z + Math.sin(q) * 0.92 * s * k]; if (arctic || what < 0.15) add('sphereFar', trs(...p, 0, 0, 0, 0.055 * s), ...c); else flower(...p, 0.12 * s, c); }
          if (arctic) for (let i = 0; i < 3; i++) add('sphere', trs(x + g(-0.4, 0.4) * s, y + g(0.95, 1.15) * s, z + g(-0.4, 0.4) * s, 0, 0, 0, g(0.35, 0.6) * s, 0.16 * s, g(0.35, 0.6) * s), ...SNOW);
        },
        tuft(x, y, z, s) { const c = tint(arctic ? DRY : g.chance(0.6) ? LEAF.map(v => v * 1.15) : DRY); for (let i = 0; i < 2; i++) add('grass', trs(x + g(-0.5, 0.5) * s, y - 0.03, z + g(-0.5, 0.5) * s, g(0, 6), 0, 0, g(0.7, 1.3) * s, g(0.5, 0.9) * s, g(0.7, 1.3) * s), ...c, -13); },
        flowers(x, y, z, s) { const c = g.pick(PETALS); add('grass', trs(x, y, z, g(0, 6), 0, 0, s, 0.55 * s, s), ...tint(LEAF), -13); for (let i = 0; i < 7; i++) { const q = i * 2.4, d = 0.16 * i * s; const X = x + Math.cos(q) * d, Z = z + Math.sin(q) * d; flower(X, terrain(X, Z), Z, g(0.07, 0.11) * s, g.chance(0.8) ? c : g.pick(PETALS), g(0.25, 0.5) * s); } },
        fern(x, y, z, s) { const c = tint(LEAF, 0.9, 1.3); for (let i = 0; i < 8; i++) add('frond', trs(x, y, z, i * 2.4, -0.95 + (i % 3) * 0.25, 0, 0.8 * s, 0.85 * s, g(0.7, 0.95) * s), ...tint(c), -13); },
        rocks(x, y, z, s) { for (let i = 0; i < 4; i++) { const q = g(0, TAU), k = (i ? g(0.14, 0.32) : 0.42) * s, d = i ? g(0.4, 0.8) * s : 0, X = x + Math.cos(q) * d, Z = z + Math.sin(q) * d; add('rock', trs(X, y + k * 0.25, Z, q, g(-0.2, 0.2), 0, k * g(0.9, 1.3), k, k), ...tint(B.rock, 0.95, 1.35), -18); if (!i) add(arctic ? 'sphere' : 'leafyFar', trs(X, y + k * 0.85, Z, q, 0, 0, k * 0.8, k * 0.24, k * 0.7), ...(arctic ? SNOW : W.biome === 'desert' ? B.rock : LEAF), arctic ? 0 : -13); } add('grass', trs(x + 0.4 * s, y, z, 0, 0, 0, 0.6 * s), ...tint(DRY), -13); },
        log(x, y, z, s) {
          const q = g(0, TAU), l = g(1.1, 1.9) * s, w = 0.26 * s, M = trs(x, y + w * 0.7, z, q), end = [0.72, 0.56, 0.38]; add('cyl', mul(M, trs(0, 0, 0, 0, Math.PI / 2, 0, w, l * 2, w)), ...BARK.map(v => v * 1.15), -14); for (const [k, d] of [[0.85, 1], [0.55, 0.75], [0.25, 1.05]]) add('cyl', mul(M, trs(0, 0, 0, 0, Math.PI / 2, 0, w * k, l * 2 + 0.05 - k * 0.03, w * k)), ...end.map(v => v * d));
          add('spike', mul(M, trs(w, w * 0.8, l * 0.3, 0, 0, -0.8, 0.09 * s, 0.6 * s, 0.09 * s)), ...BARK, -14); for (let i = 0; i < 3; i++) add(arctic ? 'sphere' : 'leafy', mul(M, trs(g(-0.1, 0.1) * s, w * 0.8, (i - 1) * l * 0.6, i, 0, 0, w * 0.9, w * 0.4, l * 0.26)), ...(arctic ? SNOW : tint(LEAF)), arctic ? 0 : -13); if (!arctic) for (let i = 0; i < 4; i++) add('cone', mul(M, trs(w * 0.95, w * 0.2 + (i % 2) * 0.1, (i - 1.5) * 0.24 * s, 0, 0, 0, 0.12 * s, 0.07 * s, 0.12 * s)), 0.9, 0.66, 0.4);
        },
        stump(x, y, z, s) { add('cyl', trs(x, y + 0.24 * s, z, 0, 0, 0, 0.34 * s, 0.56 * s, 0.34 * s), ...BARK, -14); add('spike', trs(x, y + 0.12 * s, z, g(0, 6), 0, 0, 0.58 * s, 0.4 * s, 0.58 * s), ...BARK, -14); for (const [k, d] of [[0.9, 1], [0.62, 0.76], [0.34, 1.05], [0.12, 0.7]]) add('cyl', trs(x, y + (0.545 - k * 0.012) * s, z, 0, 0, 0, 0.34 * k * s, 0.02, 0.34 * k * s), 0.74 * d, 0.57 * d, 0.38 * d); if (arctic) add('sphere', trs(x, y + 0.55 * s, z, 0, 0, 0, 0.36 * s, 0.13 * s, 0.36 * s), ...SNOW); else add('grass', trs(x + 0.4 * s, y, z, 0, 0, 0, 0.8 * s), ...tint(LEAF), -13); },
        mushrooms(x, y, z, s) { const c = g.pick([[0.8, 0.12, 0.08], [0.72, 0.46, 0.24], [0.9, 0.82, 0.62], [0.5, 0.3, 0.62]]); for (let i = 0; i < 6; i++) { const q = i * 2.4, d = 0.13 * i * s, k = g(0.1, 0.24) * s, X = x + Math.cos(q) * d, Z = z + Math.sin(q) * d; add('cylFar', trs(X, y + k * 0.6, Z, 0, 0, 0, k * 0.28, k * 1.4, k * 0.28), 0.92, 0.88, 0.78); add('sphere', trs(X, y + k * 1.25, Z, 0, 0, 0, k, k * 0.6, k), ...c, -2); } },
        sage(x, y, z, s) { clump(x, y, z, 0.7 * s, 0.75 * s, [0.44, 0.48, 0.36], 5); for (let i = 0; i < 6; i++) { const q = i * 2.4; add('coneFar', between([x, y, z], [x + Math.cos(q) * 0.7 * s, y + g(0.5, 0.85) * s, z + Math.sin(q) * 0.7 * s], 0.03 * s), 0.46, 0.38, 0.3); } },
        agave(x, y, z, s) { const c = tint([0.36, 0.52, 0.42]); for (let i = 0; i < 15; i++) { const lean = 0.25 + (i % 3) * 0.42, l = g(0.65, 0.95) * s; add('coneFar', mul(trs(x, y, z, i * 2.4, lean), trs(0, l / 2, 0, 0, 0, 0, 0.1 * s, l, 0.035 * s)), ...tint(c, 0.85, 1.2)); } if (g.chance(0.25)) { add('cylFar', trs(x, y + 1.3 * s, z, 0, 0, 0, 0.05 * s, 2.6 * s, 0.05 * s), 0.5, 0.42, 0.26); for (let i = 0; i < 6; i++) add('leafyFar', trs(x + Math.cos(i * 2.4) * 0.28 * s, y + (1.7 + i * 0.16) * s, z + Math.sin(i * 2.4) * 0.28 * s, 0, 0, 0, 0.22 * s, 0.1 * s, 0.22 * s), 0.9, 0.76, 0.3, -13); } },
        barrel(x, y, z, s) { const r0 = 0.36 * s; add('sphere', trs(x, y + r0 * 0.9, z, 0, 0, 0, r0, r0 * 1.1, r0), ...LEAF); for (let i = 0; i < 12; i++) { const q = i / 12 * TAU; for (const [e, k] of [[0.45, 0.89], [-0.25, 0.97], [0.85, 0.5]]) add('coneFar', mul(trs(x + Math.cos(q) * r0 * k, y + r0 * (0.9 + e), z + Math.sin(q) * r0 * k, -q, 0, -1.2), trs(0, 0.05, 0, 0, 0, 0, 0.014, 0.15 * s, 0.014)), 0.96, 0.9, 0.7); } for (let i = 0; i < 4; i++) flower(x + Math.cos(i * 1.6) * r0 * 0.35, y + r0 * 1.95, z + Math.sin(i * 1.6) * r0 * 0.35, 0.09 * s, [0.98, 0.42, 0.5]); },
        pear(x, y, z, s) { const c = tint([0.32, 0.5, 0.26]), pad0 = (X, Y, Z, q, r0) => { add('sphere', trs(X, Y, Z, q, 0, 0, r0 * 0.85, r0, r0 * 0.24), ...tint(c)); if (g.chance(0.6)) add('sphereFar', trs(X, Y + r0, Z, 0, 0, 0, 0.055 * s, 0.09 * s, 0.055 * s), 0.8, 0.14, 0.3); }; for (let i = 0; i < 4; i++) { const q = g(0, TAU), X = x + Math.cos(q) * i * 0.18 * s, Z = z + Math.sin(q) * i * 0.18 * s, a = g(0, 3), r0 = 0.3 * s; pad0(X, y + r0 * 0.9, Z, a, r0); for (const k of [-1, 1]) if (g.chance(0.75)) pad0(X + Math.cos(a) * k * 0.2 * s, y + r0 * 2.3, Z - Math.sin(a) * k * 0.2 * s, a + k * 0.4, r0 * 0.78); } },
        bones(x, y, z, s) { const M = trs(x, y, z, g(0, 6), 0, 0, s), B0 = [0.93, 0.89, 0.78], p = (m, t, c = B0) => add(m, mul(M, t), ...c); p('sphere', trs(0, 0.17, 0, 0, 0.2, 0, 0.17, 0.15, 0.2)); p('soft', trs(0, 0.1, 0.24, 0, 0.2, 0, 0.15, 0.13, 0.3)); for (const q of [-1, 1]) { p('sphere', trs(q * 0.09, 0.2, 0.14, 0, 0, 0, 0.045), [0.08, 0.06, 0.05]); p('spike', trs(q * 0.27, 0.26, -0.02, 0, 0, q * -1.15, 0.045, 0.32, 0.045)); p('cone', trs(q * 0.46, 0.41, -0.02, 0, 0, q * -0.35, 0.03, 0.26, 0.03)); for (let i = 0; i < 4; i++) p('torusFar', trs(q * 0.03, 0.02, -0.6 - i * 0.17, 0, Math.PI / 2, 0, 0.28 - i * 0.03, 0.12, 0.28 - i * 0.03)); } p('cylFar', trs(0, 0.27, -0.85, 0, Math.PI / 2, 0, 0.04, 0.9, 0.04)); },
        banana(x, y, z, s) { const h = g(0.9, 1.6) * s, c = [LEAF[0] * 1.15, LEAF[1] * 1.2, LEAF[2]]; add('spike', trs(x, y + h / 2, z, 0, 0, 0, 0.15 * s, h, 0.15 * s), 0.5, 0.56, 0.28, -14); for (let i = 0; i < 8; i++) { const M = trs(x, y + h * 0.95, z, i * 2.4), l = g(1.2, 1.7) * s, up = -0.95 + (i % 4) * 0.27; add('leafyFar', mul(M, mul(trs(0, 0, 0, 0, up), trs(0, -0.02, l * 0.48, 0, 0, 0, 0.24 * s, 0.025, l * 0.52))), ...tint(c), -13); add('coneFar', mul(M, mul(trs(0, 0, 0, 0, up + Math.PI / 2), trs(0, l * 0.48, 0, 0, 0, 0, 0.022, l, 0.022))), 0.72, 0.78, 0.4); } if (g.chance(0.6)) for (let i = 0; i < 8; i++) add('capsule', trs(x + 0.24 * s + Math.cos(i * 1.6) * 0.09 * s, y + h * 0.8 - Math.floor(i / 4) * 0.16 * s, z + Math.sin(i * 1.6) * 0.09 * s, i * 1.6, 0.35, 0, 0.038 * s, 0.22 * s, 0.038 * s), 0.98, 0.82, 0.2); },
        hedge(x, y, z, s, q = g(0, TAU)) { const M = trs(x, y, z, q), l = 1.2 * s; add('box', mul(M, trs(0, 0.42, 0, 0, 0, 0, l * 2, 0.86, 0.62)), ...tint(LEAF), -13); for (let i = 0; i < 6; i++) add('leafy', mul(M, trs((i - 2.5) * l * 0.38, 0.72 + g(-0.05, 0.08), g(-0.08, 0.08), i, 0, 0, 0.36, 0.26, 0.38)), ...tint(LEAF, 0.9, 1.2), -13); }
      };
      const MIX = { arctic: ['bush', 'bush', 'bush', 'tuft', 'tuft', 'rocks', 'rocks', 'log', 'stump'], desert: ['sage', 'sage', 'sage', 'agave', 'agave', 'barrel', 'pear', 'pear', 'rocks', 'rocks', 'bones', 'tuft'], forest: ['bush', 'bush', 'bush', 'fern', 'fern', 'fern', 'flowers', 'flowers', 'log', 'stump', 'mushrooms', 'rocks'], tropics: ['bush', 'bush', 'fern', 'fern', 'banana', 'banana', 'flowers', 'flowers', 'rocks', 'log'], city: ['bush', 'flowers', 'flowers', 'hedge', 'bush'] }[W.biome];
      const lawn = { arctic: 0.25, desert: 0.5, forest: 1.3, tropics: 1.1 }[W.biome];
      const at = (x, z, r0) => hypot(x, z) < A + 6 && terrain(x, z) > W.wet + 0.15 && !(Math.abs(x) < 8 && z < W.start.z + 1 && z > W.sign - 2) && W.roads.gap(x, z) > ROAD + 0.7 + r0 && !W.pads.some(p => hypot(p.x - x, p.z - z) < hypot(p.a, p.b) + 2) && !around(x, z).some(o => hypot(Math.max(0, Math.abs(o.x - x) - (o.hx || o.r)), Math.max(0, Math.abs(o.z - z) - (o.hz || o.r))) < r0 * 0.6) && !W.ramps.some(k => hypot(k.x - x, k.z - z) < 9 * k.m);
      const sow = (kind, x, z, s) => {
        const big = { bush: 0.9, banana: 0.8, log: 1.2, hedge: 1.2, sage: 0.6, rocks: 0.6 }[kind] || 0.4; if (!at(x, z, big * s)) return false;
        const n0 = scenery.length; make[kind](x, terrain(x, z) - 0.04, z, s); if (kind !== 'tuft' && kind !== 'flowers') prop('light', n0, { x, z, r: big * s * 0.6, h: terrain(x, z) + s }); return true;
      };
      if (W.city) {                                        // parks get beds, bushes and hedges; pavements get planters
        for (const p of W.parks) { for (let i = 0; i < 30; i++) { const a = g.pick([-1, 1]) * g(2.4, p.r - 1), b = g.pick([-1, 1]) * g(2.4, p.r - 1), n0 = scenery.length, kind = g.pick(['bush', 'flowers', 'flowers', 'tuft', 'tuft', 'rocks']), X = p.x + a, Z = p.z + b; if (hypot(a, b) < 4 || around(X, Z).some(o => hypot(o.x - X, o.z - Z) < 1.2 + (o.r || 1))) continue; make[kind](X, terrain(X, Z) + 0.04, Z, g(0.7, 1.05)); if (kind === 'bush') prop('light', n0, { x: X, z: Z, r: 0.6, h: terrain(X, Z) + 1 }); }
          for (const [dx, dz, q] of [[1, 0, Math.PI / 2], [-1, 0, Math.PI / 2], [0, 1, 0], [0, -1, 0]]) for (let i = -p.r + 1.4; i < p.r - 1; i += 2.5) if (Math.abs(i) > 2.4) { const X = p.x + dx * (p.r - 0.5) + dz * i, Z = p.z + dz * (p.r - 0.5) + dx * i; if (W.fits(X, Z, 0.5, 0.5)) { const n0 = scenery.length; make.hedge(X, terrain(X, Z) + 0.03, Z, 1, q); prop('light', n0, { x: X, z: Z, r: 0.5, h: terrain(X, Z) + 0.9 }); } } }
        const { every: E, half, path } = W.city, R1 = E / 2 - half - 0.75, n = Math.ceil(A / E);
        for (let i = -n; i < n; i++) for (let j = -n; j < n; j++) for (let k = 0; k < 5; k++) {
          const x = (i + 0.5) * E, z = (j + 0.5) * E, on = g.chance(0.5), s = g.pick([-1, 1]), u = g(-R1 + 3, R1 - 3), X = x + (on ? s * R1 : u), Z = z + (on ? u : s * R1), hx = on ? 0.4 : 1, hz = on ? 1 : 0.4; if (hypot(X, Z) > A || !W.fits(X, Z, hx, hz) || blocked(X, terrain(X, Z) + 0.3, Z) || around(X, Z).some(o => Math.abs(o.x - X) < hx + (o.hx || o.r) + 0.3 && Math.abs(o.z - Z) < hz + (o.hz || o.r) + 0.3)) continue;
          const n0 = scenery.length, y = terrain(X, Z); add('soft', trs(X, y + 0.24, Z, 0, 0, 0, hx * 2, 0.5, hz * 2), 0.6, 0.58, 0.55, -18); add('soft', trs(X, y + 0.47, Z, 0, 0, 0, hx * 2 + 0.08, 0.08, hz * 2 + 0.08), 0.68, 0.66, 0.62, -18); for (const t of [-0.62, 0, 0.62]) clump(X + (on ? 0 : t), y + 0.45, Z + (on ? t : 0), 0.34, 0.5, LEAF, 3); const c = g.pick(PETALS); for (let q = 0; q < 6; q++) { const t = g(-0.85, 0.85); flower(X + (on ? g(-0.28, 0.28) : t), y + g(0.78, 0.95), Z + (on ? t : g(-0.28, 0.28)), 0.09, c); }
          prop('light', n0, solid({ box: true, x: X, z: Z, hx, hz, h: y + 0.55 }));
        }
        return;
      }
      // Copses: a few trees standing together
      for (let i = Math.round(A * A * { arctic: 0.0011, desert: 0.0006, forest: 0.0016, tropics: 0.0012 }[W.biome]); i > 0; i--) {
        const q = g(0, TAU), d = Math.sqrt(g(0, 1)) * (A - 12), x = Math.cos(q) * d, z = Math.sin(q) * d, sort = g.chance(0.6) ? { arctic: 'pines', desert: 'cactus', forest: g.pick(['oaks', 'birches', 'pines']), tropics: 'palms' }[W.biome] : W.B.second;
        for (let k = g.int(1, 4); k > 0; k--) plant(x + g(-7, 7), z + g(-7, 7), sort);
      }
      // Drifts of the same thing, thicker in some places than others, then grass everywhere
      for (let i = Math.round(A * A * 0.0085); i > 0; i--) { const q = g(0, TAU), d = Math.sqrt(g(0, 1)) * (A + 4), x = Math.cos(q) * d, z = Math.sin(q) * d, kind = g.pick(MIX), n = { log: 1, stump: 1, bones: 1, rocks: 2, barrel: 3 }[kind] || g.int(2, 5); for (let k = 0; k < n; k++) sow(kind, x + (k ? g(-4.5, 4.5) : 0), z + (k ? g(-4.5, 4.5) : 0), g(0.75, 1.3)); }
      for (let i = Math.round(A * A * 0.05 * lawn); i > 0; i--) { const q = g(0, TAU), d = Math.sqrt(g(0, 1)) * A; sow('tuft', Math.cos(q) * d, Math.sin(q) * d, g(0.6, 1.15)); }
    }
  }

  // A building: doors front and back, stairs up one side to every floor and the roof, windows big enough to leap through
  const STYLES = {
    arctic: { wall: [[0.82, 0.86, 0.9], [0.62, 0.72, 0.8], [0.86, 0.62, 0.36]], skin: [-12, -11, -11], boards: -10, trim: [0.86, 0.32, 0.12], floor: [0.42, 0.47, 0.54], names: 'RESEARCH' },
    desert: { wall: [[0.88, 0.7, 0.5], [0.78, 0.46, 0.32], [0.9, 0.82, 0.66]], skin: [-10, -9, -10], boards: -11, trim: [0.42, 0.26, 0.16], floor: [0.55, 0.4, 0.27] },
    forest: { wall: [[0.5, 0.33, 0.21], [0.42, 0.36, 0.28], [0.36, 0.42, 0.32]], skin: [-11, -15, -11], boards: -11, trim: [0.24, 0.16, 0.1], floor: [0.52, 0.38, 0.25] },
    city: { wall: [[0.55, 0.3, 0.23], [0.5, 0.51, 0.54], [0.74, 0.64, 0.5], [0.3, 0.35, 0.42]], skin: [-9, -15, -15, -9], boards: -11, trim: [0.15, 0.16, 0.19], floor: [0.44, 0.41, 0.4] },
    tropics: { wall: [[0.98, 0.72, 0.68], [0.6, 0.87, 0.85], [1, 0.9, 0.6], [0.95, 0.95, 0.92]], skin: [-10, -11, -10, -11], boards: -11, trim: [1, 1, 0.97], floor: [0.8, 0.68, 0.5] }
  };
  function block(p, add) {
    const { a, b, storeys: N, turn } = p, look = STYLES[W.biome], of = (c, k = 1, m = c.m) => Object.assign(c.map(v => v * k), { m }), pickAt = Math.floor(p.look * look.wall.length), C = of(look.wall[pickAt], 1, look.skin[pickAt]), TRIM = of(look.trim, 1, -5), FLOOR = of(look.floor, 1, look.boards), t = 0.3, H = STOREY, rnd = rngOf(`${W.key}|block ${Math.round(p.x)},${Math.round(p.z)}`), sign = hsl(p.look, 0.7, 0.5);
    // px, py, pz: middle of the underside. w, h, d: size.
    const put = (px, py, pz, w, h, d, c, hard = true, e = c.m || 0) => {
      const [x, z] = quarter(turn, px, pz), X = turn % 2 ? d : w, Z = turn % 2 ? w : d;
      add('box', trs(p.x + x, p.y + py + h / 2, p.z + z, 0, 0, 0, X, h, Z), ...c, e);
      if (hard) solid({ box: true, x: p.x + x, z: p.z + z, hx: X / 2, hz: Z / 2, h: p.y + py + h, lo: p.y + py - (py ? 0 : 3) });
    };
    const side = -a + t + STAIR, shade = of(C, 0.86), dark = of(C, 0.5, -5), night = W.stars > 0 ? 0.9 : 0.25, STONE = of(W.B.rock.map(v => v * 1.1 + 0.08), 1, -15), IRON = of([0.2, 0.21, 0.24], 1, -4);
    // The same frame, for parts that are only for show and can lie at an angle
    const [ax, az] = quarter(turn, 0, 1), base = trs(p.x, p.y, p.z, Math.atan2(ax, az)), on = (mesh, m, c, e = c.m || 0) => add(mesh, mul(base, m), ...c, e), bit = (px, py, pz, w, h, d, c, e) => on('soft', trs(px, py, pz, 0, 0, 0, w, h, d), c, e);
    // Dress a wall. face: 0 front, 1 the a side, 2 back, 3 the stairs side. u runs along it, out is away from the building
    const face = (f, u, Y, out = 0) => mul([trs(0, 0, b), trs(a, 0, 0, Math.PI / 2), trs(0, 0, -b, Math.PI), trs(-a, 0, 0, -Math.PI / 2)][f], trs(u, Y, out)), stick = (P, px, py, pz, w, h, d, c, e, roll = 0, mesh = 'soft') => on(mesh, mul(P, trs(px, py, pz, 0, 0, roll, w, h, d)), c, e);
    const awn = hsl((p.look * 3.7) % 1, 0.55, 0.45), leafy = W.biome === 'tropics' || W.biome === 'forest', shutters = W.biome !== 'arctic' && W.biome !== 'city';
    const opening = (f, u, y0, w, low, high) => {          // frame, sill, lintel, and whatever hangs round it
      const P = face(f, u, y0), mid = (low + high) / 2, H0 = high - low, ply = W.biome === 'city' || W.biome === 'arctic' ? IRON : TRIM;
      for (const s of [-1, 1]) stick(P, s * (w + 0.06), mid, 0.02, 0.14, H0 + 0.24, 0.42, ply); stick(P, 0, high + 0.08, 0.02, w * 2 + 0.36, 0.18, 0.42, ply); stick(P, 0, low - 0.06, 0.1, w * 2 + 0.5, 0.12, 0.5, STONE);
      if (shutters) for (const s of [-1, 1]) { stick(P, s * (w + 0.56), mid, 0.05, 0.84, H0, 0.07, of(awn, 0.8, -5)); for (let i = -4; i < 5; i++) stick(P, s * (w + 0.56), mid + i * H0 * 0.1, 0.1, 0.66, 0.06, 0.04, of(awn, 0.55)); }
      if (leafy) { stick(P, 0, low + 0.05, 0.42, w * 1.9, 0.26, 0.3, of([0.4, 0.27, 0.17], 1, -5)); for (let i = 0; i < 6; i++) { on('leafy', mul(P, trs((i - 2.5) * w * 0.33, low + 0.24, 0.44, i, 0, 0, 0.27, 0.2, 0.2)), W.leaf, -13); on('daisy', mul(P, trs((i - 2.5) * w * 0.33, low + 0.42, 0.52, i, 0.4, 0, 0.11, 0.16, 0.11)), hsl((p.look + i * 0.07) % 1, 0.85, 0.62)); } }
      else if (rnd.chance(0.4)) { on('soft', mul(P, trs(0, high + 0.1, 0.55, 0, 0.5, 0, w * 2 + 0.3, 0.06, 1)), of(awn, 1)); for (let i = -2; i < 3; i++) if (i & 1) on('soft', mul(P, trs(i * w * 0.45, high + 0.105, 0.55, 0, 0.5, 0, w * 0.3, 0.07, 1.01)), [0.95, 0.94, 0.9]); }
      else if (W.biome === 'city' && rnd.chance(0.35)) { stick(P, w * 0.35, low + 0.32, 0.3, 0.9, 0.55, 0.6, [0.66, 0.68, 0.7]); for (let i = 0; i < 5; i++) stick(P, w * 0.35, low + 0.14 + i * 0.09, 0.61, 0.76, 0.03, 0.02, IRON); }
    };
    put(0, -0.6, 0, a * 2 + 0.5, 0.64, b * 2 + 0.5, of(FLOOR, 0.8), false);
    for (let k = 0; k <= N; k++) {
      const y = k * H;
      if (k) {                                             // the floor, with a hole over the stairs
        const c = k === N ? of(FLOOR, 0.85, -10) : FLOOR;
        put((side + a - 0.05) / 2, y - 0.25, 0, a - 0.05 - side, 0.25, b * 2 - 0.1, c);
        for (const s of [-1, 1]) put((side - a + 0.05) / 2, y - 0.25, s * (RUN + b - 0.05) / 2, side + a - 0.05, 0.25, b - 0.05 - RUN, c);
        put(side + 0.05, y, 0, 0.1, 0.95, RUN * 2, TRIM);
      }
      if (k === N) break;
      for (let i = 0; i < 11; i++) put(-a + t + STAIR / 2, y + (i + 1) * H / 11 - 0.3, -RUN + (i + 0.5) * RUN * 2 / 11, STAIR, 0.3, RUN * 2 / 11 + 0.02, of(FLOOR, i % 2 ? 0.75 : 0.9, -5));
      // Outside walls. `u` runs along the wall; gaps are [from, to, bottom, top]
      const wall = (along, at, half, gaps) => {
        const piece = (u0, u1, y0, y1, c = C) => { if (u1 - u0 < 0.02 || y1 - y0 < 0.02) return; const u = (u0 + u1) / 2, l = u1 - u0; along ? put(u, y + y0, at, l, y1 - y0, t, c) : put(at, y + y0, u, t, y1 - y0, l, c); };
        let from = -half;
        for (const [g0, g1, lo, hi] of gaps) { piece(from, g0, 0, H); piece(g0, g1, 0, lo, shade); piece(g0, g1, hi, H, shade); from = g1; }
        piece(from, half, 0, H);
      };
      const w = 1.15, low = 0.85, high = 2.75;
      for (const s of [-1, 1]) wall(true, s * (b - t / 2), a, k ? [[-a * 0.05 - w, -a * 0.05 + w, low, high], [a * 0.55 - w, a * 0.55 + w, low, high]] : [[-1.6, 1.6, 0, 2.7]]);
      wall(false, a - t / 2, b - t, [[-b * 0.45 - w, -b * 0.45 + w, low, high], [b * 0.45 - w, b * 0.45 + w, low, high]]);
      if (k) for (const f of [0, 2]) for (const u of [-a * 0.05, a * 0.55]) opening(f, f ? -u : u, y, w, low, high); for (const u of [-1, 1]) opening(1, u * b * 0.45, y, w, low, high);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let i = 0; i < 6; i++) { const j = i % 2, q = (i + 0.5) * H / 6; if (C.m === -11 || C.m === -12) { if (!i) bit(sx * a, y + H / 2, sz * b, 0.34, H, 0.34, TRIM); } else bit(sx * (a - (j ? 0.12 : 0.26)), y + q, sz * (b - (j ? 0.26 : 0.12)), j ? 0.36 : 0.64, H / 6 - 0.04, j ? 0.64 : 0.36, of(STONE, 1.12 + (i % 3) * 0.05, -18)); }      // cornerstones
      // The blank side, up the stairs: pipes, a vent, creeper or a painted sign
      for (const u of [-b * 0.7, b * 0.72]) stick(face(3, u, y), 0, H / 2, 0.12, 0.05, H, 0.05, IRON, undefined, 0, 'cyl'); for (const q of [0.4, H - 0.4]) stick(face(3, b * 0.72, y), 0, q, 0.12, 0.2, 0.08, 0.16, IRON);
      for (const s of [-1, 1]) { stick(face(3, 0, y), s * (b * 0.5 + 0.06), 1.6, 0.03, 0.14, 1.44, 0.16, TRIM); stick(face(3, 0, y), 0, 1.6 + s * 0.66, 0.03, b + 0.26, 0.14, 0.16, TRIM); } for (let i = -2; i < 3; i++) stick(face(3, 0, y), i * b / 5, 1.6, 0.05, 0.07, 1.2, 0.08, TRIM);
      if (leafy || rnd.chance(0.3)) { const u0 = rnd.pick([-1, 1]) * b * 0.8; for (let i = 0; i < 9; i++) on('leafyFar', mul(face(3, u0 + rnd(-0.6, 0.6), y + i * H / 9 + 0.2, 0.05), trs(0, 0, 0, 0, 0, 0, rnd(0.35, 0.6), rnd(0.3, 0.5), 0.16)), W.leaf.map(v => v * rnd(0.8, 1.2)), -13); }
      // Indoors: skirting, a rug, shelves, pictures and a proper light fitting
      put(a - t - 0.04, y + 0.02, 0, 0.08, 0.18, b * 2 - t * 2, TRIM, false); for (const s of [-1, 1]) if (k) put((side + a - t) / 2, y + 0.02, s * (b - t - 0.04), a - t - side, 0.18, 0.08, TRIM, false);
      { const rc = hsl((p.look + k * 0.23) % 1, 0.45, 0.36), rx = a * 0.36; bit(rx, y + 0.015, 0, 3.4, 0.03, 2.3, of(rc, 1, -7)); for (const q of [0.88, 0.62]) bit(rx, y + 0.02 + (1 - q) * 0.02, 0, 3.4 * q, 0.03, 2.3 * q, of(rc, q > 0.7 ? 1.7 : 0.7, -7)); }
      { const z0 = 0, X = a - t - 0.18; for (const s of [-1, 1]) bit(X, y + 1.05, z0 + s * 0.8, 0.34, 2.1, 0.06, of(dark, 1.2, -5)); for (let j = 0; j < 5; j++) { bit(X, y + 0.1 + j * 0.49, z0, 0.34, 0.05, 1.6, of(dark, 1.2, -5)); if (j < 4) for (let i = 0; i < 9; i++) if (rnd.chance(0.75)) { const bh = rnd(0.22, 0.38); bit(X, y + 0.13 + j * 0.49 + bh / 2, z0 - 0.66 + i * 0.165, 0.24, bh, rnd(0.07, 0.13), hsl(rnd(0, 1), 0.45, rnd(0.25, 0.5))); } } }
      if (k) for (const s of [-1, 1]) { const X = a * 0.25, Z = s * (b - t - 0.03); bit(X, y + 1.8, Z, 0.95, 0.7, 0.05, of([0.6, 0.45, 0.2], 1, -5)); bit(X, y + 1.8, Z - s * 0.02, 0.8, 0.55, 0.05, hsl(rnd(0, 1), 0.4, 0.45)); bit(X, y + 1.68, Z - s * 0.025, 0.8, 0.3, 0.05, W.B.top.map(v => v * 0.8)); }
      on('cylFar', trs(a * 0.4, y + H - 0.4, 0, 0, 0, 0, 0.015, 0.3, 0.015), IRON); on('cone', trs(a * 0.4, y + H - 0.62, 0, 0, 0, 0, 0.42, 0.26, 0.42), of(awn, 0.8), -4); on('sphere', trs(a * 0.4, y + H - 0.73, 0, 0, 0, 0, 0.12), [1, 0.93, 0.75], 0.95);
      wall(false, -a + t / 2, b - t, []);
      put(-a - 0.02, y + 1, 0, 0.06, 1.2, b, [1, 0.8, 0.45], false, W.stars > 0 ? 0.9 : 0.25);
      if (k) for (const s of [-1, 1]) put(0, y - 0.18, s * b, a * 2 + 0.14, 0.24, 0.16, TRIM, false);
      if (k) for (const s of [-1, 1]) put(s * a, y - 0.18, 0, 0.16, 0.24, b * 2, TRIM, false);
      for (let i = rnd.int(2, 3), tries = 0; i > 0 && tries < 20; tries++) {        // crates and counters to duck behind
        const x = rnd(1.2, a - 2.9), z = rnd(-b + 2.6, b - 2.6), wide = rnd(0.8, 2), deep = rnd(0.8, 1.2); if (!k && Math.abs(x) < 2 + wide / 2) continue;
        const tall = rnd(0.8, 1.15), what = rnd(0, 1), c = what < 0.5 ? dark : of([0.55, 0.42, 0.28], 1, -5); put(x, y, z, wide, tall, deep, c);
        if (what < 0.5) { bit(x, y + tall, z, wide + 0.14, 0.08, deep + 0.14, of(TRIM, 0.9)); for (const s of [-1, 1]) for (let q = 0; q < 3; q++) { bit(x, y + 0.2 + q * tall * 0.3, z + s * deep / 2, wide - 0.14, tall * 0.25, 0.04, of(c, 1.35, -5)); on('sphere', trs(x, y + 0.2 + q * tall * 0.3, z + s * (deep / 2 + 0.04), 0, 0, 0, 0.035), [0.85, 0.7, 0.3], -4); } on('cyl', trs(x + wide * 0.25, y + tall + 0.14, z, 0, 0, 0, 0.06, 0.16, 0.06), [0.85, 0.3, 0.2], -2); bit(x - wide * 0.15, y + tall + 0.055, z + 0.05, 0.32, 0.02, 0.24, [0.95, 0.94, 0.9]); }      // drawers, with a mug and some paperwork
        else for (const s of [-1, 1]) { for (const q of [-1, 1]) { bit(x + s * wide * 0.46, y + tall / 2, z + q * deep * 0.46, 0.14, tall + 0.04, 0.14, of(c, 0.7, -5)); } for (const Y of [0.07, tall - 0.06]) { bit(x, y + Y, z + s * deep * 0.48, wide, 0.12, 0.1, of(c, 0.7, -5)); bit(x + s * wide * 0.48, y + Y, z, 0.1, 0.12, deep, of(c, 0.7, -5)); } } i--;
      }
    }
    // The roof: a parapet, something to hide behind, and a light to find it by
    const top = N * H;
    for (const s of [-1, 1]) { put(0, top, s * (b - t / 2), a * 2, 0.75, t, C); put(0, top + 0.75, s * (b - t / 2), a * 2 + 0.1, 0.1, t + 0.14, TRIM, false); put(s * (a - t / 2), top, 0, t, 0.75, b * 2 - t * 2, C); put(s * (a - t / 2), top + 0.75, 0, t + 0.14, 0.1, b * 2, TRIM, false); }
    put(a * 0.55, top, -b * 0.45, 1.8, 1.5, 1.8, of(IRON, 2.2)); put(a * 0.2, top, b * 0.5, 2.4, 1, 0.9, shade);
    for (const [q, dx, dz] of [[0, 0, 1], [1, 1, 0], [2, 0, -1], [3, -1, 0]]) { const P = mul(trs(a * 0.55 + dx * 0.9, top + 0.75, -b * 0.45 + dz * 0.9, [0, 1, 2, -1][q] * Math.PI / 2), trs(0, 0, 0.02)); for (let i = -3; i < 4; i++) stick(P, 0, i * 0.18, 0.02, 1.5, 0.05, 0.05, IRON); }
    on('cyl', trs(a * 0.55, top + 1.54, -b * 0.45, 0, 0, 0, 0.7, 0.12, 0.7), IRON); for (let i = 0; i < 4; i++) on('soft', trs(a * 0.55, top + 1.6, -b * 0.45, i * 0.785, 0, 0, 1.2, 0.03, 0.12), of(IRON, 2.6)); bit(a * 0.2, top + 1.03, b * 0.5, 2.6, 0.08, 1.1, TRIM);
    if (W.biome === 'desert') for (const s of [-1, 1]) { for (let i = -3; i <= 3; i++) { bit(i * a * 0.3, top + 0.95, s * (b - t / 2), a * 0.16, 0.36, t, C); on('cyl', trs(i * a * 0.3, top - 0.5, s * b, 0, Math.PI / 2, 0, 0.11, 0.8, 0.11), of([0.36, 0.25, 0.17], 1, -14)); } }
    else if (leafy) for (const s of [-1, 1]) for (let i = -4; i <= 4; i++) { on('leafyFar', trs(i * a * 0.22, top + 0.85 - Math.abs(i % 2) * 0.35, s * (b + 0.05), i, 0, 0, 0.55, 0.4, 0.28), W.leaf.map(v => v * rnd(0.85, 1.2)), -13); }
    else for (const s of [-1, 1]) for (let i = -6; i <= 6; i++) bit(i * a * 0.15, top + 0.52, s * (b + 0.06), a * 0.07, 0.24, 0.2, TRIM);       // dentils under the coping
    { const X = a * 0.75, Z = b * 0.05; on('cylFar', trs(X, top + 0.6, Z, 0, 0, 0, 0.05, 1.2, 0.05), IRON); on('sphere', trs(X, top + 1.35, Z, 0.7, -0.6, 0, 0.62, 0.62, 0.14), [0.85, 0.86, 0.88], -4); on('sphere', trs(X + 0.3, top + 1.65, Z + 0.35, 0, 0, 0, 0.08), [0.8, 0.15, 0.1]); }
    for (const f of [0, 2]) {                              // each doorway: frame, step, lanterns, pots, a striped awning on brackets
      const P = face(f, 0, 0); for (const s of [-1, 1]) { stick(P, s * 1.72, 1.4, 0.04, 0.26, 2.8, 0.46, STONE); stick(P, s * 2.15, 2.1, 0.12, 0.16, 0.3, 0.2, IRON); on('sphere', mul(P, trs(s * 2.15, 2.05, 0.28, 0, 0, 0, 0.11, 0.15, 0.11)), [1, 0.85, 0.5], 0.35 + night * 0.6); on('cylFar', mul(P, trs(s * 1.9, 2.8, 0.75, 0, 1.15, 0, 0.035, 1.5, 0.035)), IRON);
        on('spike', mul(P, trs(s * 2.4, 0.3, 0.55, 0, Math.PI, 0, 0.42, 0.62, 0.42)), of([0.62, 0.34, 0.24], 1)); if (W.biome === 'desert') { on('sphere', mul(P, trs(s * 2.4, 0.85, 0.55, 0, 0, 0, 0.26, 0.4, 0.26)), W.leaf); on('daisy', mul(P, trs(s * 2.4, 1.24, 0.55, 0, 0, 0, 0.16)), [0.98, 0.42, 0.5]); } else { on('leafy', mul(P, trs(s * 2.4, 0.95, 0.55, s, 0, 0, 0.42, 0.45, 0.42)), W.leaf, -13); if (W.biome === 'arctic') on('sphere', mul(P, trs(s * 2.4, 1.35, 0.55, 0, 0, 0, 0.34, 0.14, 0.34)), W.B.top); } }
      stick(P, 0, 0.03, 0.5, 3.9, 0.12, 0.95, STONE); for (let i = -4; i <= 4; i++) if (i & 1) stick(P, i * 0.49, 2.92, 0.7, 0.48, 0.14, 1.54, [0.95, 0.94, 0.9]);
      for (let i = 0; i < 6; i++) stick(P, (i - 2.5) * 0.5, 3.52, 0.2, 0.3, 0.34 - (i * 7 % 3) * 0.06, 0.05, [1, 1, 0.95], 0.9);
    }
    const [mx, mz] = quarter(turn, a - 0.8, b - 0.8); add('cyl', trs(p.x + mx, p.y + top + 2, p.z + mz, 0, 0, 0, 0.06, 4, 0.06), 0.3, 0.3, 0.34); add('sphere', trs(p.x + mx, p.y + top + 4.1, p.z + mz, 0, 0, 0, 0.2), 1, 0.25, 0.15, 1);
    for (const s of [-1, 1]) { put(0, 2.85, s * (b + 0.7), 4.4, 0.12, 1.5, sign, false); put(0, 3.1, s * (b + 0.08), 5.4, 0.7, 0.16, sign, false, 0.35); }
  }
  // Which way a hunter should walk when stairs or doors stand between it and you: a direction, or null for straight there
  const storeyOf = (p, y) => clamp(Math.floor((y - p.y + 0.35) / STOREY), 0, p.storeys);
  function wayTo(f, to3 = me) {
    const P = padAt(to3.x, to3.z), Q = padAt(f.x, f.z), p = Q || P;
    if (!p) return null;
    const back = (4 - p.turn) % 4, [x, z] = quarter(back, f.x - p.x, f.z - p.z), [mx, mz] = quarter(back, to3.x - p.x, to3.z - p.z), { a, b } = p, sx = -a + 0.3 + STAIR / 2, edge = -a + 0.3 + STAIR;
    let g;
    if (!Q) {                                              // outside, and you're in: round to the nearest door, then through it
      const s = z > 0 ? 1 : -1;
      if (Math.abs(x) < 1.3 && Math.abs(z) < b + 3.2) g = [0, s * (b - 1.6)];
      else if (Math.abs(z) < b + 1) g = [(x > 0 ? 1 : -1) * (a + 1.6), s * (b + 2.4)]; else g = [0, s * (b + 2)];
    } else {
      const door = z > 0 ? 1 : -1, from = storeyOf(p, f.y), to = P === Q ? storeyOf(p, to3.y) : 0, flight = x < edge && Math.abs(z) < RUN + 0.1;
      if (P === Q && !from && Math.abs(z) > b - 1.2 && Math.abs(x) < 1.7) g = [x * 0.5, door * (b - 1.8)];       // clear the door frame first
      else if (from < to) g = flight || (x < edge && z < -RUN) ? [sx, z < -RUN - 0.7 && Math.abs(x - sx) > 0.4 ? -RUN - 1.2 : RUN + 0.9] : z > RUN + 0.1 && x < edge + 0.7 ? [edge + 1, RUN + 0.9] : z > -RUN - 0.7 ? [edge + 1, -RUN - 1.4] : [sx, -RUN - 1.2];
      else if (x < edge + 0.6 && z < -RUN - 0.1 && z > -RUN - 2 && (P !== Q || from > to)) g = [edge + 1.2, -RUN - 1.3];       // just off the bottom step: get clear of the stairs
      else if (from > to || (flight && f.y - p.y - from * STOREY > 0.25)) g = flight || (x < edge && z > RUN) ? [sx, -RUN - 0.9] : z < RUN + 0.7 ? [edge + 1, RUN + 1.4] : [sx, RUN + 1.2];
      else if (P === Q) {                                  // same floor: only the railing round the stairs to think about
        const strip = x < edge + 0.1, yours = mx < edge + 0.1;
        if (flight && f.y - p.y - from * STOREY < -0.05) g = [sx, RUN + 0.9];
        else if (from && strip !== yours && Math.abs(strip ? mz : z) < RUN + 0.6 && Math.abs(x - edge) < 3) g = strip && Math.abs(z) < RUN + 0.6 ? [sx, (z > 0 ? 1 : -1) * (RUN + 1)] : [edge + (strip || Math.abs(z) < RUN + 0.6 ? 1 : -1), (strip ? z : mz) > 0 ? RUN + 1 : -RUN - 1];
        else return null;
      }
      else { const s = mz > 0 ? 1 : -1; g = Math.abs(x) > 1.1 ? [0, s * (b - 1.6)] : [0, s * (b + 3.4)]; }
    }
    const [dx, dz] = quarter(p.turn, g[0] - x, g[1] - z), l = hypot(dx, dz) || 1;
    return [dx / l, dz / l];
  }

  // Push something round out of every obstacle; true if it was touching one. Solids with a `lo` have a gap beneath.
  function unstick(o, r, feet, limit = W.arena, tall = 1.7, giant = false) {        // giant: only buildings count, not trees and posts
    let touched = false;
    for (const s of around(o.x, o.z)) {
      if (giant && !s.box) continue;
      if ((feet > s.h - 0.35 && !s.tall) || feet + tall <= s.lo) continue;
      const dx = o.x - s.x, dz = o.z - s.z;
      if (s.box) {
        const px = s.hx + r - Math.abs(dx), pz = s.hz + r - Math.abs(dz);
        if (px <= 0 || pz <= 0) continue;
        if (px < pz) o.x += px * (Math.sign(dx) || 1); else o.z += pz * (Math.sign(dz) || 1);
        touched = true;
      } else {
        const d = hypot(dx, dz) || 0.01;
        if (d >= s.r + r) continue;
        o.x = s.x + dx / d * (s.r + r); o.z = s.z + dz / d * (s.r + r);
        touched = true;
      }
    }
    if (!giant) {                                          // the sides and back of a ramp, unless you're on it (or `o.on` it) already
      const here = W.cells.get(Math.floor(o.x / 32) * 4096 + Math.floor(o.z / 32));
      if (here) for (const k of here.ramps) {
        const [u, v] = onRamp(k, o.x, o.z), R = r / k.m, side = RAMP + R - Math.abs(v), back = R - u;
        if (k === o.on || u < -7 || side <= 0 || back <= 0 || deck(k, Math.min(u, 0), clamp(v, -RAMP, RAMP)) - feet < 0.5) continue;
        const p = (side < back ? side * (Math.sign(v) || 1) : back) * k.m; touched = true;
        if (side < back) { o.x += k.dz * p; o.z -= k.dx * p; } else { o.x += k.dx * p; o.z += k.dz * p; }
      }
    }
    const far = hypot(o.x, o.z);
    if (far > limit) { o.x *= limit / far; o.z *= limit / far; touched = touched || limit > W.arena; }
    return touched;
  }
  // Keeps an animal's head on the same side of the wall as the rest of it
  function headClear(f, reach, feet, giant) {
    const x = f.x + Math.sin(f.yaw) * reach, z = f.z + Math.cos(f.yaw) * reach, q = { x, z }; if (!unstick(q, 0.12, feet, 1e9, 1.7, giant)) return false;
    f.x += clamp(q.x - x, -reach, reach); f.z += clamp(q.z - z, -reach, reach); return true;
  }
  function floorAt(x, z, feet) {
    let y = terrain(x, z);
    for (const s of around(x, z)) {
      if (s.tall || feet < s.h - 0.4) continue;
      if (s.box ? Math.abs(x - s.x) < s.hx + 0.2 && Math.abs(z - s.z) < s.hz + 0.2 : hypot(x - s.x, z - s.z) < s.r * 0.6) y = Math.max(y, s.h);
    }
    return y;
  }
  const blocked = (x, y, z) => y < terrain(x, z) || around(x, z).some(s => y < s.h && !(y < s.lo) &&
    (s.box ? Math.abs(x - s.x) < s.hx && Math.abs(z - s.z) < s.hz : hypot(x - s.x, z - s.z) < s.r));

  // Distance along a ray to the first wall, tree or hill
  function rayWorld(o, d, max = 420) {
    let best = max;
    const seen = new Set(), flat = hypot(d[0], d[2]);
    let list = null;
    for (let q = 0; q <= best + 4; q += 4 / Math.max(flat, 0.05)) {
      const next = around(o[0] + d[0] * q, o[2] + d[2] * q);
      if (next === list) continue;
      list = next;
      for (const s of list) {
      if (seen.has(s)) continue;
      seen.add(s);
      let t0 = 0, t1 = best;
      const slab = (p, v, lo, hi) => {
        if (Math.abs(v) < 1e-6) { if (p < lo || p > hi) t1 = -1; return; }
        const a = (lo - p) / v, b = (hi - p) / v;
        t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
      };
      slab(o[1], d[1], s.lo ?? -20, s.h);
      if (s.box) { slab(o[0], d[0], s.x - s.hx, s.x + s.hx); slab(o[2], d[2], s.z - s.hz, s.z + s.hz); }
      else {
        const x = o[0] - s.x, z = o[2] - s.z, a = d[0] * d[0] + d[2] * d[2], b = x * d[0] + z * d[2], q = b * b - a * (x * x + z * z - s.r * s.r);
        if (q < 0 || a < 1e-9) continue;
        t0 = Math.max(t0, (-b - Math.sqrt(q)) / a); t1 = Math.min(t1, (-b + Math.sqrt(q)) / a);
      }
      if (t0 <= t1) best = Math.min(best, t0);
      }
    }
    for (let t = 0.5; t < best; t += t < 40 ? 0.5 : 1.2) {
      if (o[1] + d[1] * t < terrain(o[0] + d[0] * t, o[2] + d[2] * t)) return t;
    }
    return best;
  }

  /* ================= Renderer ================= */
  let gl, R = null;
  // The air. Far things fade into exactly the colour of the sky behind them, so nothing needs drawing past THICK / haze.
  // Towards the sun it glows; away from it, it darkens. The fog starts slowly, then closes in
  const THICK = 1.75, AIR = `
  uniform vec3 fog, hor, zen, sun, sunlight; uniform float haze;
  vec3 airAt(vec3 v) {
    float y = max(v.y, 0.), s = dot(v, sun), m = max(s, 0.), m4 = m * m * m * m; vec3 c = mix(mix(fog, hor, smoothstep(0., .28, y)), zen, smoothstep(.2, .8, y));
    return c * (.9 + .14 * s) + sunlight * (m4 * .13 + m4 * m4 * m4 * .24) * (1. - .55 * y);
  }
  float clear(float dist) { float f = dist * haze; return f > 1.75 ? 0. : exp(-f * f * f - .3 * f); }
`;
  const VS = `#version 300 es
  layout(location=0) in vec3 p; layout(location=1) in vec3 n;
  layout(location=2) in vec4 m0; layout(location=3) in vec4 m1; layout(location=4) in vec4 m2; layout(location=5) in vec4 m3;
  layout(location=6) in vec4 c;
  uniform mat4 VP; uniform vec3 eye; out vec3 vN, vL; out vec4 vP; flat out vec4 vC; flat out vec3 vK;        // vP: where it is, and how far it has faded in
  void main() {
    vK = vec3(length(m0.xyz), length(m1.xyz), length(m2.xyz)); vL = p * vK;       // where on the part this is, in metres
    // m0.w: how far off this part can be seen, or 0 for no limit. Coming into range, big things fade up out of the haze and small ones grow from nothing
    float in1 = m0.w > 0. ? clamp((m0.w - distance(m3.xz, eye.xz)) / (m0.w * .14), 0., 1.) : 1.; bool big = m0.w > 200.;
    vec4 w = vec4((m0.xyz * p.x + m1.xyz * p.y + m2.xyz * p.z) * (big ? step(.001, in1) : in1) + m3.xyz, 1.);
    vN = m0.xyz * (n.x / dot(m0.xyz, m0.xyz)) + m1.xyz * (n.y / dot(m1, m1)) + m2.xyz * (n.z / dot(m2, m2));
    vP = vec4(w.xyz, big ? in1 : 1.); vC = c; gl_Position = VP * w;
  }`;
  const SHADOW_VS = `#version 300 es
  layout(location=0) in vec3 p; layout(location=2) in vec4 m0; layout(location=3) in vec4 m1; layout(location=4) in vec4 m2; layout(location=5) in vec4 m3;
  uniform mat4 VP; uniform vec3 eye; void main() { gl_Position = VP * vec4((m0.xyz * p.x + m1.xyz * p.y + m2.xyz * p.z) * (m0.w > 0. ? clamp((m0.w - distance(m3.xz, eye.xz)) / (m0.w * .14), 0., 1.) : 1.) + m3.xyz, 1.); }`;
  // QUICK leaves out materials, reflections and other finery: it's ready in a moment, and stands in until the full one is.
  // Built four ways: LAND for the ground (with CITY for streets, without for country roads), GLOW for light, and neither for everything else. Each carries only what it needs
  const FS = `#version 300 es
  precision highp float; precision highp sampler2DShadow;
  in vec3 vN, vL; in vec4 vP; flat in vec4 vC; flat in vec3 vK; out vec4 o; uniform mat4 LP;
  #define vW vP.xyz
  ${AIR}
  uniform vec3 eye, low, high; uniform float now, mist; uniform vec4 lp[2]; uniform vec3 lc[2]; uniform sampler2DShadow sm; uniform mediump sampler2D grains; uniform float grain, wet; uniform vec3 rock, alt, bounce; uniform vec4 city; uniform sampler2D roads; uniform vec2 road; uniform samplerCube around; uniform float mirror;
  float hash(vec2 p) { p = fract(p * vec2(.1031, .1137)); p += dot(p, p.yx + 33.3); return fract((p.x + p.y) * p.x * 7.3); }
  float noise(vec2 p) { return textureLod(grains, p / 256., 0.).r; }        // a random height at every whole number, and smooth in between
  #ifndef QUICK
  // Tilts a surface by how fast a height changes across it, so patterns stand out in the light
  vec3 relief(vec3 n, float h, float k) { vec3 x = dFdx(vW), y = dFdy(vW), a = cross(y, n), b = cross(n, x); float d = dot(x, a); return normalize(abs(d) * n - sign(d) * k * (dFdx(h) * a + dFdy(h) * b) + n * 1e-9); }
  #endif
  // What a part is made of. The patterns are drawn once into the layers of a texture (see skin()), and only looked up here. Working them
  // out on the spot looked the same, but took Firefox 15 seconds to get ready. u: along and up a wall. gl: how shiny it is.
  // how: repeats across and up, how many dots to a metre, and how much lighter it gets on top
  #if !defined(QUICK) && !defined(LAND)
  uniform mediump sampler2DArray skins; uniform vec4 how[19];
  vec3 made(int mat, vec3 c, inout vec3 n, float dist, vec2 u, float px, inout float gl) {
    vec3 q = vL, big = vK; vec4 h = how[mat]; float seenAt = dist * .0018;
    if (mat < 9 || mat == 13 || mat == 14 || mat > 16) {
      vec3 g = mat == 5 && big.x > max(big.y, big.z) ? q.yzx : big.z > big.y ? q : q.xzy;                // the long way is up
      u = mat == 4 ? vec2(g.x + g.y, g.z) : mat == 5 ? vec2(g.x + g.y * .56, g.z) : mat == 13 ? vW.xz + vW.y * .74 : mat == 18 ? q.xz + q.y * .7 : vec2(atan(g.x, g.y) * .159155, g.z);
      if (mat == 6) { vec3 a = abs(n); u = a.y > .6 ? q.xz : a.x > a.z ? q.zy : q.xy; }
    } else { seenAt = px * .5; c *= .92 + .16 * noise(u * vec2(.7, .35)); }
    vec4 m = textureLod(skins, vec3(u * h.xy, float(mat)), log2(1. + seenAt * h.z));
    gl = m.b; c = c * (m.r * 2. + h.w * n.y - vec3(0., .12, .16) * m.a) + m.g;
    n = relief(n, m.r, (mat == 4 ? .0006 : mat == 6 ? .0008 : mat == 5 ? .006 : mat == 7 ? .0035 : mat < 9 || mat == 17 ? .008 : mat == 12 ? .09 : mat == 9 ? .03 : .045) * exp(-dist * .045)); return c;
  }
  #endif
  vec3 lampAt(vec4 p, vec3 c, vec3 n) {
    vec3 d = p.xyz - vW; float q = dot(d, d), a = p.w / (1. + q * .35);
    return c * a / (1. + a * .45) * (max(dot(n, d) * inversesqrt(q), 0.) * .8 + .2);       // levels off, so nothing bleaches out
  }
  void main() {
    vec3 n = normalize(vN), v = normalize(eye - vW); float dist = length(eye - vW);
  #ifdef GLOW
    float k = abs(dot(n, v)); o = vec4(vC.rgb * vC.a * k * k * 1.15, 1.);
  #else
    float seen = clear(dist) * vP.w; vec3 air = airAt(-v); if (seen < .03) { o = vec4((mix(air, vC.rgb * low, seen)), 1.); return; }       // as good as gone: don't waste any more work on it
    vec3 base = vC.rgb;
    int mat = vC.a < 0. ? int(.5 - vC.a) : 0; bool facade = mat == 3, glass = mat == 1, shiny = mat == 2 || glass; if (glass && dot(n, v) < 0.) n = -n;
  #ifdef LAND
    const bool land = true;
  #else
    const bool land = false;
  #endif
     float gloss = shiny ? 1. : 0., lit = 0.; vec3 lamp = vec3(0.), fw = fwidth(vW);
  #if !defined(LAND) && !defined(QUICK)
    vec3 g = abs(cross(dFdx(vL), dFdy(vL)));
  #endif
  #ifdef QUICK
   #ifdef LAND
    float px = fw.x + fw.z + .002; if (grain > 0.) base *= .8 + .4 * noise(vW.xz * .8); base = mix(rock, base, smoothstep(.42, .62, n.y)); base = mix(base, vec3(.12, .5, .6), step(vW.y, wet));
    #ifdef CITY
    vec2 q = abs(mod(vW.xz + city.x * .5, city.x) - city.x * .5); if (length(vW.xz) < city.z && min(q.x, q.y) < city.y) base = rock;
    #else
    if (road.x > 0. && n.y > .5 && max(abs(vW.x), abs(vW.z)) < road.x * .5 - 1.) base = mix(vec3(.17, .173, .185), base, smoothstep(road.y - .02, road.y + .12 + px, textureLod(roads, vW.xz / road.x + .5, 0.).x));
    #endif
   #else
    if (facade && abs(n.y) < .5) { vec2 f = abs(fract((vec2(abs(n.x) > .5 ? vW.z : vW.x, vW.y - .3)) / vec2(2.4, 3.2)) - .5); base = mix(base, vec3(.09, .12, .17), step(f.x, .3) * step(f.y, .28)); }
   #endif
  #elif !defined(LAND)
    // The material comes first, called from this one place: every extra call adds seconds to how long this takes to build
    vec2 e2 = normalize(n.xz + 1e-5), wu = abs(n.y) > .7 ? vW.xz : vec2(vW.x * e2.y - vW.z * e2.x, vW.y); float wpx = fwidth(wu.x) + fwidth(wu.y) + .001;
    bool windows = facade && abs(n.y) < .5; float id = floor(fract(dot(base, vec3(37.1, 91.7, 53.3))) * 64.), kind = floor(id / 9.); vec3 wall = base;
    int stuff = windows ? (kind == 1. || kind == 2. || kind == 5. ? 9 : kind == 4. ? 15 : 10) : mat > 3 && seen > .22 ? mat : 0;
    if (stuff > 0) wall = made(stuff, base, n, dist, wu, wpx, gloss);
    if (!windows) base = wall; else {                         // rows of windows, some with the lights on
        vec2 u = vec2(abs(n.x) > .5 ? vW.z : vW.x, vW.y - .3) / vec2(2.4, 3.2), f = fract(u); vec4 k = textureLod(skins, vec3(u, 19. + kind), log2(1. + wpx * 90.));       // the whole window, its panes, its sill
        float blur = clamp(wpx * .8 - .5, 0., 1.), z = noise(floor(u) + floor(id * 3.7)); vec3 luck = fract(z * vec3(7.31, 31.7, 91.1));
        float on = mix(step(1. - city.w, z), city.w, blur), blind = step(.55, luck.x) * step(.84 - .48 * luck.y, f.y) * (1. - blur);                              // some blinds are down
        base = mix(mix(wall, wall * .45 + .1, k.r), vec3(.62, .61, .58), k.b * .8) * (1. - .12 * k.a);
        lamp = mix(vec3(1., .78, .42), vec3(.72, .86, 1.), step(.72, luck.z)) * (.65 + .35 * luck.y) * (1. - .45 * blind);
        lit = k.g * on * .92; gloss = k.g * (1. - on) * .8 * (1. - blind); base = mix(base, mix(vec3(.08, .11, .16), vec3(.55, .53, .47), blind * (1. - on)), k.g);
    }
  #else
    float broad = noise(vW.xz * .3), grit = noise(vW.xz * 7.) * exp(-dist * .06), px = fw.x + fw.z + .002;
  #ifdef CITY
    if (length(vW.xz) < city.z) {        // streets, pavements and painted lines
      vec2 q = abs(mod(vW.xz + city.x * .5, city.x) - city.x * .5); bool swap = q.x > q.y; float H = city.y, a = swap ? q.y : q.x, b = swap ? q.x : q.y;
      float across = swap ? vW.z : vW.x, along = swap ? vW.x : vW.z, big = broad;
      if (a < H) {
        base = rock * (.8 + .3 * big + .35 * grit); float line = 0., edge = 0.;
        if (b > H + .4) {
          line = (1. - smoothstep(.07, .07 + px, a)) * step(.5, fract(along / 5.)) * step(H + 5., b);
          line = max(line, step(H + .9, b) * step(b, H + 3.7) * step(.5, fract(across / 1.1)) * (1. - clamp(px - .3, 0., .6)));
          line = max(line, step(H + 4.4, b) * step(b, H + 4.8)); edge = (1. - smoothstep(.05, .05 + px, abs(a - H + .4))) / (1. + px * 6.);
        }
        base = mix(base, vec3(.78, .78, .74), line * (.55 + .35 * noise(vW.xz * 3.))); base = mix(base, vec3(.8, .6, .12), edge * .8);
        gloss = smoothstep(.6, .72, noise(vW.xz * .17 + 31.)) * (city.w > .2 ? .85 : .3); if (gloss > 0.) base *= 1. - .35 * gloss;
      } else {
        vec2 s = abs(fract(vW.xz / 1.5) - .5); float joint = smoothstep(.48 - px, .485, max(s.x, s.y)) / (1. + px * 14.);
        base = mix(base, alt, step(H + 3., a)) * (.84 + .16 * big + .25 * grit) * (1. - .3 * joint); if (a < H + .28) base = vec3(.62, .62, .63) * (.9 + .2 * grit);
      }
      base = mix(rock, base, smoothstep(.42, .62, n.y));
    } else
  #endif
    {                                                 // the ground: patches, texture, rock on steep slopes, water in the dips
      if (grain > 0.) base = mix(alt, base, smoothstep(.32, .62, noise(vW.xz * .06) * .7 + noise(vW.xz * .23) * .3)) * (1. + grain * (noise(vW.xz * 1.6) + (dist < 90. ? noise(vW.xz * 6.) * exp(-dist * .05) : 0.) - 1.));
      base = mix(rock, base, smoothstep(.42, .62, n.y));
      float deep = wet - vW.y; if (deep > -.06) deep += (noise(vW.xz * .5) - .5) * .1;
      if (deep > 0.) { gloss = 1.; base = mix(vec3(.38, .78, .7), vec3(.03, .46, .58), min(1., deep * 3.)); n = normalize(vec3((noise(vW.xz * 2.2) - .5) * .09, 1., (noise(vW.zx * 2.2 + 9.) - .5) * .09)); }
    }
  #ifndef CITY
    if (road.x > 0. && n.y > .5 && max(abs(vW.x), abs(vW.z)) < road.x * .5 - 1.) {        // tarmac
      vec4 q = textureLod(roads, vW.xz / road.x + .5, 0.); float H = road.y, big = broad, a = q.x + (noise(vW.xz * 1.3) - .5) * .35;
      float on = 1. - smoothstep(H - .02, H + .12 + px, a);
      if (q.x < H + 2.) {
        vec3 tar = vec3(.17, .173, .185) * (.8 + .3 * big + .35 * grit); tar = mix(tar, base, .3 * smoothstep(.62, .85, noise(vW.xz * .45 + 7.)) + .35 * smoothstep(H - 1.3, H, a));       // some of the land blows across it
        float fade = 1. / (1. + px * 5.), join = 1. - smoothstep(1.3, 1.8, abs(q.w)), line = (1. - smoothstep(.08, .08 + px, abs(q.y))) * step(q.x, 1.) * smoothstep(-.15, .15, q.z);
        line = max(line, 1. - smoothstep(.07, .07 + px, abs(q.x - H + .55))) * fade * join;
        tar = mix(tar, vec3(.82, .82, .78), line * (.6 + .35 * noise(vW.xz * 3.)));
        base = mix(base, tar, on); gloss *= 1. - on;
        float kerb = smoothstep(.5, .6, abs(q.w)) * join * smoothstep(H - .12, H - .12 + px, q.x) * (1. - smoothstep(H + .75, H + .75 + px, q.x));       // red and white round the bends
        base = mix(base, mix(vec3(.82, .82, .8), vec3(.72, .08, .06), smoothstep(-.2, .2, q.z)) * (.85 + .25 * grit), kerb);
      }
    }
   #endif
  #endif
    float e = max(vC.a, 0.), sh = 1.;
    vec3 s = (LP * vec4(vW, 1.)).xyz * .5 + .5;
    if ((dot(n, sun) > 0. || gloss > 0.) && all(greaterThan(s.xy, vec2(.01))) && all(lessThan(s.xy, vec2(.99)))) {
      sh = 0.; float z = s.z - .0012;
      vec2 a = vec2(.00045, -.00045);        // written out, as loops are slow to build
  #ifdef QUICK
      sh = .25 * (textureLod(sm, vec3(s.xy + a.xx, z), 0.) + textureLod(sm, vec3(s.xy + a.xy, z), 0.) + textureLod(sm, vec3(s.xy + a.yx, z), 0.) + textureLod(sm, vec3(s.xy + a.yy, z), 0.));
  #else
      vec2 b; float th = fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584)))) * 1.5708; mat2 R = mat2(cos(th), sin(th), -sin(th), cos(th)); a = vec2(.0003, -.0003); b = vec2(.00068, 0.);
      sh = .125 * (textureLod(sm, vec3(s.xy + R * a.xx, z), 0.) + textureLod(sm, vec3(s.xy + R * a.xy, z), 0.) + textureLod(sm, vec3(s.xy + R * a.yx, z), 0.) + textureLod(sm, vec3(s.xy + R * a.yy, z), 0.) + textureLod(sm, vec3(s.xy + R * b, z), 0.) + textureLod(sm, vec3(s.xy - R * b, z), 0.) + textureLod(sm, vec3(s.xy + R * b.yx, z), 0.) + textureLod(sm, vec3(s.xy - R * b.yx, z), 0.));
  #endif
      vec2 q = abs(s.xy - .5); sh = mix(sh, 1., smoothstep(.38, .485, max(q.x, q.y)));
    }
  #if defined(LAND) && !defined(QUICK)
    if (dist < 60. && gloss <= 0.) {       // little lumps and hollows catch the low sun
      n = relief(n, noise(vW.xz * 5.) + .5 * noise(vW.xz * 13.), .038 * exp(-dist * .07) * (.35 + min(grain, 1.)));
    }
  #endif
    vec3 light = mix(low, high, n.y * .5 + .5) + sunlight * max(dot(n, sun), 0.) * sh;
    light += lampAt(lp[0], lc[0], n) + lampAt(lp[1], lc[1], n);
    vec3 col = base * light + high * .85 * pow(1. - max(dot(n, v), 0.), 3.) * .35;
  #ifndef QUICK
    if (gloss > 0.) {                                         // water, car paint and glass: reflect sky, snow and sun
  #ifndef LAND
      float camo = mat == 2 && vC.a > -1.95 ? 1. - vC.a : 0.;       // weapon camos. 2.6: metals, 2.7: diamond, 2.8: dark matter
      if (camo > 0.) {
        vec2 c = g.y > max(g.x, g.z) ? vL.xz : g.x > g.z ? vL.zy : vL.xy;
        if (camo < 2.75) {                                    // cut into triangles, each facing its own way: slightly for metals, a lot for diamond
          bool gem = camo > 2.65; vec2 u = c * (gem ? 62. : 34.), i = floor(u + (u.x + u.y) * .366), f = u - i + (i.x + i.y) * .2113; float up = step(f.y, f.x); vec3 k = fract(hash(i * 1.7 + up * 9.3 + 40.) * vec3(1., 17.3, 61.7));
          n = normalize(n + (k - .5) * (gem ? .8 : .16 * exp(-dist * .3)));
          if (gem) base = mix(base, .55 + .45 * cos(6.283 * (vec3(0., .33, .67) + dot(n, v) * 1.6 + k.y)), .2) * (.75 + .7 * k.x);
          else base *= k.x < .3 ? .74 : k.x < .6 ? .9 : 1.06;
        } else {                                              // something alive under black glass
          vec2 u = c * 20. + now * vec2(.12, -.07); float a = noise(u * .8 + 3.), w = noise(u + a * 5. + now * .22), b = noise(u * 2.3 - a * 4. - now * .3), k = pow(1. - abs(w * 2. - 1.), 7.) + .45 * pow(1. - abs(b * 2. - 1.), 10.);
          lamp = mix(vec3(.3, .05, 1.), vec3(1., .08, .7), smoothstep(.3, .7, a)) * (.35 + k) + vec3(.7, .8, 1.) * step(.985, hash(floor(c * 420.))) * (.5 + .5 * sin(now * 3. + a * 40.)); lit = min(.92, k + .08); base *= .25;
        }
      }
  #endif
      vec3 q = reflect(-v, n); float fr = .05 + .75 * pow(1. - max(dot(n, v), 0.), 4.);
      vec3 env = mix(bounce, mix(fog, zen * 1.3, smoothstep(0., .7, q.y)), smoothstep(-.06, .05, q.y));
  #ifndef LAND
      if (mirror > 0.) {                                      // what's really round here, blurred on duller things
        env = mix(env, textureLod(around, q, shiny ? 0. : 5.2 - 2. * gloss).rgb, mirror); fr = shiny ? .13 + .82 * pow(1. - max(dot(n, v), 0.), 3.5) : fr;
        if (shiny) { float m = max(dot(q, sun), 0.); env += sunlight * sh * (pow(m, 900.) * 26. + pow(m, 40.) * .35); }
      }
      if (camo > 0. && camo < 2.75) { if (camo < 2.65) { float l = dot(env, vec3(.3, .55, .15)); l = l * l * 1.6 / (1. + .8 * l * l) + l * .1 + (1.5 * smoothstep(.17, .03, abs(q.y - .4)) + .35 * smoothstep(.09, .0, abs(q.y + .3))) * min(1., .04 + dot(light, vec3(.5))) + .5 * sh * pow(max(dot(q, sun), 0.), 14.); env = mix(base * 1.25, vec3(1.), smoothstep(.9, 2.4, l) * .75) * l; fr = .93; } else { env *= mix(vec3(1.), base * 1.9, .3); fr = max(fr, .42); } }
  #endif
  #ifndef LAND
      if (glass) { o = vec4(vec3(0.), clamp(.3 - (vC.a + 1.) * 1.4 + fr, 0., 1.)); o.rgb = base * light * o.a + env * fr; o.rgb = mix(air * o.a, o.rgb, seen); return; }
      if (vC.a < -2.2 && vC.a > -2.9 && dist < 22.) { vec2 f = (abs(n.y) > .6 ? vL.xz : abs(n.x) > .5 ? vL.zy : vL.xy) * 110., c = floor(f); float t = step(1.5, mod(c.x + c.y, 4.)), k = t > .5 ? fract(f.x) : fract(f.y); base *= mix(1., (t > .5 ? 1.9 : .75) * (.6 + 1.6 * k * (1. - k)), exp(-dist * .16)); }        // carbon weave
      else if (shiny && vC.a > -2.05 && vC.a < -1.95 && dist < 25.) { vec2 f = floor((abs(n.y) > .6 ? vL.xz : abs(n.x) > .5 ? vL.zy : vL.xy) * 420.); float t = hash(f), m = max(dot(normalize(n + (fract(t * vec3(1., 17.3, 61.7)) - .5) * .55), normalize(v + sun)), 0.); base *= 1. + (pow(m, 40.) * .7 * sh + (t - .5) * .05) * exp(-dist * .28) * step(.03, dot(base, vec3(.33))) * step(min(base.r, min(base.g, base.b)), .7); }        // metal flake
  #endif
      col = mix(col, base * light * (1. - fr * .6) + env * fr + (mirror > 0. && shiny ? vec3(0.) : vec3(1., .93, .8) * pow(max(dot(q, sun), 0.), 90.) * 1.6 * sh), gloss);
    }
  #endif
    col = mix(mix(col, vC.rgb * (1. + 1.1 * e * e), e), lamp * 1.5, lit);
    // Mist lies along the ground in slow drifting banks, thinning out over a couple of metres
    if (mist > 0. && vW.y < 9.) { float b = noise(vW.xz * .06 + now * vec2(.06, .04)); col = mix(col, air, mist * (.25 + .75 * b) * (1. - exp(-dist * .03)) * exp(-max(vW.y, 0.) * .34)); }
    o = vec4((mix(air, col, seen)), 1.);
  #endif
  }`;
  const SHADOW_FS = `#version 300 es
  precision mediump float; void main() {}`;
  const SKY_VS = `#version 300 es
  uniform mat4 inv; uniform vec2 k; out vec3 d;
  void main() { vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); gl_Position = vec4(p, 1., 1.); d = mat3(inv) * vec3(p * k, -1.); }`;
  const SKY_FS = `#version 300 es
  precision highp float; in vec3 d; out vec4 o; uniform float t, stars, clouds; uniform vec3 aurora; uniform mediump sampler2D grains; ${AIR}
  float noise(vec2 p) { return textureLod(grains, p / 256., 0.).r; }
  float h(vec3 p) { return fract(sin(dot(p, vec3(12.99, 78.23, 37.72))) * 43758.55); }
  void main() {
    vec3 v = normalize(d); float y = max(v.y, 0.);
    vec3 c = airAt(v);
    float a = v.x * 3. + sin(v.z * 4. + t * .12) * .7;
    float band = exp(-pow((y - .42 - sin(a + t * .08) * .09) * 9., 2.));
    c += aurora * band * (.55 + .45 * sin(a * 9. + t * .5)) * .7;
    float m = dot(v, sun), over = 0.;
    if (y > .05) {                                         // clouds, lit through from behind near the sun
      vec2 p = v.xz / (y + .16) * 1.6 + t * vec2(.011, .006); float d = noise(p) * .54 + noise(p * 2.1 + 7.) * .29 + noise(p * 4.6 + 3.) * .17;
      over = smoothstep(.72 - clouds * .3, .92 - clouds * .12, d) * smoothstep(.05, .24, y) * .8;
      c = mix(c, mix(zen, fog, .45) * (.72 + .3 * d) + sunlight * (.12 + .5 * pow(max(m, 0.), 6.)) * (1.15 - d), over);
    }
    vec3 g = floor(v * 170.); c += (1. - over) * step(.9982, h(g)) * smoothstep(.12, .4, y) * .75 * stars;
    c += (1. - over * .75) * ((sunlight + .45) * smoothstep(.9982, .9988, m) + sunlight * (pow(max(m, 0.), 60.) * .4 + pow(max(m, 0.), 500.) * .4));
    c *= 1. + (fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584)))) - .5) * vec3(.016, .016, .031);        // a fine grain, so there are no bands of colour
    o = vec4((c), 1.);
  }`;
  // The dome: glass triangles in a steel frame. Corners come in threes, so each knows how far it is from its edges
  const DOME_VS = `#version 300 es
  layout(location=0) in vec3 p; uniform mat4 VP; out vec3 w, b;
  void main() { int i = gl_VertexID % 3; b = vec3(i == 0, i == 1, i == 2); w = p; gl_Position = VP * vec4(p, 1.); }`;
  const DOME_FS = `#version 300 es
  precision highp float; in vec3 w, b; out vec4 o; uniform vec3 eye, size; ${AIR}
  void main() {
    vec3 e = b * size.z, px = fwidth(e) + 1e-4, n = normalize(w / vec3(size.x * size.x, size.y * size.y, size.x * size.x)), v = eye - w; float dist = length(v), far = exp(-pow(dist * haze * .5, 2.)); v /= dist; vec3 air = airAt(-v);
    vec3 h = max(vec3(.17), px * .55), s = (1. - smoothstep(h, h + px, e)) * clamp(.5 + .4 / px, .3, 1.); float bar = max(s.x, max(s.y, s.z)), hub = 1. - smoothstep(.55, .55 + px.x, size.z - max(e.x, max(e.y, e.z))); bar = max(bar, hub);
    float edge = pow(1. - abs(dot(n, v)), 3.), glint = pow(max(dot(reflect(-v, -n), sun), 0.), 60.);
    vec3 steel = mix(air, vec3(.5, .55, .62) * (.45 + .55 * max(dot(n, sun), 0.)) + sunlight * .12, .35 + .5 * far), glass = air + .1 + sunlight * glint;
    float g = .045 + .3 * edge + .5 * glint, a = max(bar * (.1 + .7 * far), g * far);
    o = vec4((mix(glass, steel, bar)), a);
  }`;
  // Finishing. The picture is drawn into a buffer that can hold light brighter than white; these turn that into what you see
  const FULL_VS = `#version 300 es
  out vec2 u; void main() { vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); u = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;
  // How far off everything is, at half size: much quicker to look things up in than the full picture
  const FAR_FS = `#version 300 es
  precision highp float; out vec4 o; uniform highp sampler2D z; uniform vec2 k;       // near, far
  void main() { float d = texelFetch(z, ivec2(gl_FragCoord.xy) * 2, 0).r * 2. - 1.; o = vec4(2. * k.x * k.y / (k.y + k.x - d * (k.y - k.x)), 0., 0., 1.); }`;
  // Soft shade where things meet: looks a little way round each dot for anything standing in front of it
  const NOOK_FS = `#version 300 es
  precision highp float; in vec2 u; out vec4 o; uniform highp sampler2D z, wide; uniform vec4 k; uniform vec2 px;      // k: lens across and up, near, far
  float deep(vec2 p) { float d = textureLod(z, p, 0.).r * 2. - 1.; return 2. * k.z * k.w / (k.w + k.z - d * (k.w - k.z)); }
  vec3 at(vec2 p) { float d = deep(p); return vec3((p * 2. - 1.) * k.xy * d, -d); }
  float one(vec3 c, vec3 n, vec2 q, float r) { vec2 p = u + q; float w = textureLod(wide, p, 0.).r; vec3 v = vec3((p * 2. - 1.) * k.xy * w, -w) - c; float d = dot(v, v); return max(dot(v, n) - .012 * -c.z * .12 - .01, 0.) / (d + .02) * max(0., 1. - d / (r * r)); }
  void main() {
    vec3 c = at(u); float far = -c.z; if (far > 50. || far < .123) { o = vec4(1., far, 0., 1.); return; }
    vec3 l = c - at(u - vec2(px.x, 0.)), m = at(u + vec2(px.x, 0.)) - c, b = c - at(u - vec2(0., px.y)), t = at(u + vec2(0., px.y)) - c;
    vec3 n = normalize(cross(abs(l.z) < abs(m.z) ? l : m, abs(b.z) < abs(t.z) ? b : t));
    float r = .85, a = (mod(gl_FragCoord.x, 4.) * 5. + mod(gl_FragCoord.y, 4.) * 7.) * .0982; vec2 s = min(vec2(r / far) / k.xy * .5, .16);
    vec2 e = vec2(cos(a), sin(a)), f = vec2(-e.y, e.x), g = (e + f) * .7071, h = (e - f) * .7071;
    float v = one(c, n, e * s * .25, r) + one(c, n, -e * s * .55, r) + one(c, n, f * s * .4, r) + one(c, n, -f * s * .8, r) + one(c, n, g * s * .95, r) + one(c, n, -g * s * .35, r) + one(c, n, h * s * .65, r) + one(c, n, -h * s * .15, r);
    o = vec4(mix(pow(max(0., 1. - v * .24), 1.5), 1., max(smoothstep(28., 50., far), .8 * smoothstep(3., 1., far))), far, 0., 1.);
  }`;
  // Smoothed out, but not across edges. The pattern above repeats every four dots, so an average of 4 x 4 clears it away
  const EVEN_FS = `#version 300 es
  precision highp float; out vec4 o; uniform sampler2D a;
  void main() {
    ivec2 i = ivec2(gl_FragCoord.xy), end = textureSize(a, 0) - 1; vec2 c = texelFetch(a, i, 0).rg; if (c.g > 50.) { o = vec4(1., c.g, 0., 1.); return; }
    vec2 t = vec2(c.r, 1.) * .05; float k = 1. / (.04 * c.g + .05);
  #define T(A, B) { vec2 q = texelFetch(a, clamp(i + ivec2(A, B), ivec2(0), end), 0).rg; t += vec2(q.x, 1.) * max(0., 1. - abs(q.y - c.g) * k); }
    T(-1, -1) T(0, -1) T(1, -1) T(2, -1) T(-1, 0) T(0, 0) T(1, 0) T(2, 0) T(-1, 1) T(0, 1) T(1, 1) T(2, 1) T(-1, 2) T(0, 2) T(1, 2) T(2, 2)
    o = vec4(t.x / t.y, c.g, 0., 1.);
  }`;
  // Laid over the picture. It's half the size, so each dot takes from the four nearest that are as far away as it is
  const SHADE_FS = `#version 300 es
  precision highp float; in vec2 u; out vec4 o; uniform sampler2D a; uniform highp sampler2D z; uniform vec2 k;       // k: near, far
  void main() {
    float d = texelFetch(z, ivec2(gl_FragCoord.xy), 0).r * 2. - 1.; d = 2. * k.x * k.y / (k.y + k.x - d * (k.y - k.x)); if (d > 50.) discard;
    ivec2 end = textureSize(a, 0) - 1; vec2 p = u * vec2(end + 1) - .5, f = fract(p); ivec2 i = ivec2(floor(p)); vec2 t = vec2(0.); float e = 1. / (.02 * d + .03);
  #define T(A, B, W) { vec2 q = texelFetch(a, clamp(i + ivec2(A, B), ivec2(0), end), 0).rg; t += vec2(q.x, 1.) * (W) * max(.002, 1. - abs(q.y - d) * e); }
    T(0, 0, (1. - f.x) * (1. - f.y)) T(1, 0, f.x * (1. - f.y)) T(0, 1, (1. - f.x) * f.y) T(1, 1, f.x * f.y)
    float v = t.x / t.y; if (v > .995) discard; o = vec4(vec3(mix(.25, 1., v)), 1.);
  }`;
  // Glare: the bright parts, halved in size over and over, then spread back up again
  const GLARE_FS = `#version 300 es
  precision highp float; in vec2 u; out vec4 o; uniform sampler2D a; uniform vec3 px;        // z: 1 to pick out the bright parts, 0 to shrink, -1 to spread
  vec3 g(float x, float y) { return min(textureLod(a, u + vec2(x, y) * px.xy, 0.).rgb, vec3(12.)); }
  void main() {
    vec3 c = px.z < 0. ? (g(0., 0.) * 4. + (g(-1., 0.) + g(1., 0.) + g(0., 1.) + g(0., -1.)) * 2. + g(-1., -1.) + g(1., 1.) + g(-1., 1.) + g(1., -1.)) / 16. : (g(-1., -1.) + g(1., -1.) + g(-1., 1.) + g(1., 1.)) * .125 + g(0., 0.) * .5;
    if (px.z > 0.) { float b = max(c.r, max(c.g, c.b)); c *= clamp((b - 1.05) * 1.2, 0., 1.); }
    o = vec4(c, 1.);
  }`;
  // Shafts of light: from each dot, how much open sky lies between it and the sun
  const RAYS_FS = `#version 300 es
  precision highp float; in vec2 u; out vec4 o; uniform highp sampler2D far; uniform vec3 sun;        // where it is on screen, and how wide the screen is for its height
  void main() {
    vec2 d = (sun.xy - u) / 30., p = u; float t = 0., w = 1.;
    for (int i = 0; i < 30; i++) { p += d; vec2 q = (p - sun.xy) * vec2(sun.z, 1.); t += step(1400., textureLod(far, clamp(p, .001, .999), 0.).r) * max(0., 1. - length(q) * 1.6) * w; w *= .985; }
    vec2 q = (u - sun.xy) * vec2(sun.z, 1.); t = t / 24. * max(0., 1. - length(q) * .75); o = vec4(t * t * 1.6, 0., 0., 1.);
  }`;
  const LAST_FS = `#version 300 es
  precision highp float; in vec2 u; out vec4 o; uniform sampler2D a, b, rays; uniform float glare; uniform vec3 beam; uniform vec3 px;
  // The picture is often made smaller than the screen and stretched by the browser, so it's sharpened a touch first. Never brighter or darker than what's around, so no halos
  vec3 crisp() {
    vec2 i = 1. / px.xy; vec3 k = textureLod(a, u, 0.).rgb, A = textureLod(a, u + vec2(i.x, 0.), 0.).rgb, B = textureLod(a, u - vec2(i.x, 0.), 0.).rgb, C = textureLod(a, u + vec2(0., i.y), 0.).rgb, D = textureLod(a, u - vec2(0., i.y), 0.).rgb;
    return clamp(k + (k * 4. - A - B - C - D) * .18, min(k, min(min(A, B), min(C, D))), max(k, max(max(A, B), max(C, D))));
  }
  void main() {
    vec3 c = (px.z > 0. ? crisp() : textureLod(a, u, 0.).rgb) + textureLod(b, u, 0.).rgb * glare; c = c * 1.05 + beam * textureLod(rays, u, 0.).r;
    c = mix(c, .72 + .28 * (1. - exp(-(c - .72) * 2.6)), step(.72, c));                 // highlights roll off instead of clipping
    c = clamp(c, 0., 1.); c = mix(c, c * c * (3. - 2. * c), .4); c = max(mix(vec3(dot(c, vec3(.3, .59, .11))), c, 1.2), 0.);
    vec2 q = u - .5; c *= 1. - dot(q, q) * .2;
    o = vec4(c + (fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584)))) - .5) / 255., 1.);
  }`;
  const FLAKE_VS = `#version 300 es
  layout(location=0) in vec3 p; uniform mat4 VP; uniform vec3 eye; uniform float t, size, wind, fall; out float a;
  void main() {
    vec3 w = p * 36. + vec3(t * wind + sin(t * .7 + p.y * 40.) * .4, -t * fall * (1.6 + p.x * 1.4), t * .5);
    w = eye + mod(w - eye, 36.) - 18.; float d = distance(w, eye);
    gl_Position = VP * vec4(w, 1.); gl_PointSize = clamp(size * (.6 + p.z) / d, 1., 14.); a = smoothstep(18., 9., d) * smoothstep(.4, 1.5, d);
  }`;
  const FLAKE_FS = `#version 300 es
  precision mediump float; in float a; out vec4 o; uniform vec3 color;
  void main() { float r = length(gl_PointCoord - .5); if (r > .5) discard; o = vec4(color, a * .85); }`;
  const SIGN_VS = `#version 300 es
  layout(location=0) in vec3 p; uniform mat4 VP; uniform vec4 rect; uniform float z; out vec2 u; out vec3 dz; uniform vec3 eye;
  void main() { vec3 w = vec3(rect.x + p.x * rect.z, rect.y + p.y * rect.w, z); u = vec2(p.x + .5, .5 - p.y); dz = w - eye; gl_Position = VP * vec4(w, 1.); }`;
  const SIGN_FS = `#version 300 es
  precision mediump float; in vec2 u; in vec3 dz; out vec4 o; uniform sampler2D tx; ${AIR}
  void main() { vec4 c = texture(tx, u); if (c.a < .02) discard; float d = length(dz); o = vec4((mix(airAt(dz / d), c.rgb / c.a, clear(d))), c.a); }`;

  let bodywork = null;
  function* meshes() {
    const quad = (out, a, b, c, d, na, nb, nc, nd) => out.push(...a, ...na, ...b, ...nb, ...c, ...nc, ...a, ...na, ...c, ...nc, ...d, ...nd);
    const lathe = (profile, seg) => {
      const out = [];
      for (let i = 0; i < profile.length - 1; i++) {
        const [r0, y0] = profile[i], [r1, y1] = profile[i + 1], l = hypot(r1 - r0, y1 - y0), nr = (y1 - y0) / l, ny = (r0 - r1) / l;
        for (let k = 0; k < seg; k++) {
          const a = k / seg * TAU, b = (k + 1) / seg * TAU, P = (r, y, q) => [Math.cos(q) * r, y, Math.sin(q) * r], N = q => [Math.cos(q) * nr, ny, Math.sin(q) * nr];
          quad(out, P(r0, y0, a), P(r1, y1, a), P(r1, y1, b), P(r0, y0, b), N(a), N(a), N(b), N(b));
        }
      }
      return out;
    };
    const ball = (U, V) => {
      const out = [], S = (i, j) => { const a = i / U * TAU, b = j / V * Math.PI; return [Math.cos(a) * Math.sin(b), Math.cos(b), Math.sin(a) * Math.sin(b)]; };
      for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) { const q = [S(i, j), S(i, j + 1), S(i + 1, j + 1), S(i + 1, j)]; quad(out, ...q, ...q); }
      return out;
    }, sphere = ball(24, 16);
    const box = [];
    for (let ax = 0; ax < 3; ax++) for (const s of [-0.5, 0.5]) {
      const v = (a, b) => { const p = [0, 0, 0]; p[ax] = s; p[(ax + 1) % 3] = a; p[(ax + 2) % 3] = b; return p; }, n = [0, 0, 0];
      n[ax] = s * 2;
      quad(box, v(-0.5, -0.5), v(0.5, -0.5), v(0.5, 0.5), v(-0.5, 0.5), n, n, n, n);
    }
    // A box with its edges taken off, so they catch the light
    const soft = [], cut = (k, u, v, w) => { const p = [0, 0, 0]; p[k] = u; p[(k + 1) % 3] = v; p[(k + 2) % 3] = w; return p; }, H = 0.5, I = 0.43;
    for (let ax = 0; ax < 3; ax++) for (const t of [-1, 1]) { const N = cut(ax, t, 0, 0); quad(soft, cut(ax, t * H, -I, -I), cut(ax, t * H, I, -I), cut(ax, t * H, I, I), cut(ax, t * H, -I, I), N, N, N, N);
      for (const u of [-1, 1]) { const E = cut(ax, 0, t, u).map(q => q * 0.7071); quad(soft, cut(ax, -I, t * H, u * I), cut(ax, I, t * H, u * I), cut(ax, I, t * I, u * H), cut(ax, -I, t * I, u * H), E, E, E, E); } }
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) for (const q of [[x * H, y * I, z * I], [x * I, y * H, z * I], [x * I, y * I, z * H]]) soft.push(...q, x * 0.577, y * 0.577, z * 0.577);
    const flatSides = (n, top = 1) => { const out = []; for (let i = 0; i < n; i++) { const a = (i - 0.5) / n * TAU, b = (i + 0.5) / n * TAU, m = i / n * TAU, N = [Math.cos(m), 0, Math.sin(m)], P = (q, r, y) => [Math.cos(q) * r, y, Math.sin(q) * r]; quad(out, P(a, 1, -0.5), P(b, 1, -0.5), P(b, top, 0.5), P(a, top, 0.5), N, N, N, N); for (const y of [-0.5, 0.5]) for (const c of [[0, y, 0], P(a, y > 0 ? top : 1, y), P(b, y > 0 ? top : 1, y)]) out.push(...c, 0, y * 2, 0); } return out; };
    const torus = (U, V, r) => { const out = [], P = (i, j) => { const a = i / U * TAU, b = j / V * TAU; return [[Math.cos(a) * (1 + r * Math.cos(b)), r * Math.sin(b), Math.sin(a) * (1 + r * Math.cos(b))], [Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)]]; }; for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) { const q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]; quad(out, ...q.map(v => v[0]), ...q.map(v => v[1])); } return out; };
    // Lumps of leaf and rock: a ball pushed in and out. Rocks keep hard faces
    const lump = (U, V, deep, hard, flat = 1) => {
      const wob = (x, y, z) => 1 + deep * (Math.sin(x * 5.1 + y * 3.3) * 0.5 + Math.sin(y * 6.7 - z * 4.1 + 1) * 0.35 + Math.sin(z * 8.3 + x * 7.7 + 2) * 0.3), src = ball(U, V), out = [];
      for (let i = 0; i < src.length; i += 18) {
        const q = [0, 1, 2].map(j => { const [x, y, z] = src.slice(i + j * 6, i + j * 6 + 3), k = wob(x, y, z); return [x * k, y * k * flat, z * k]; }), u = q[1].map((v, j) => v - q[0][j]), w = q[2].map((v, j) => v - q[0][j]);
        let N = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const l = hypot(...N); if (l < 1e-9) continue; const way = N[0] * q[0][0] + N[1] * q[0][1] + N[2] * q[0][2] < 0 ? -1 : 1; N = N.map(v => v / l * way);
        for (const p of q) { const m = hypot(...p); out.push(...p, ...(hard ? N : N.map((v, j) => v * 0.45 + p[j] / m * 0.55))); }
      }
      return out;
    };
    // Leaves on their own: flat, seen from both sides, and lit from above
    const blade = (out, base, dir, side, long, wide, droop, up = [0, 1, 0], steps = 2) => { let a = base; for (let i = 0; i < steps; i++) { const w0 = wide * (1 - i / steps), w1 = wide * (1 - (i + 1) / steps), t = (i + 1) / steps, b = base.map((v, j) => v + dir[j] * long * t - (j === 1 ? droop * t * t : 0)), S = (p, w) => p.map((v, j) => v + side[j] * w); quad(out, S(a, -w0), S(a, w0), S(b, w1), S(b, -w1), up, up, up, up); a = b; } };
    const grass = [], grassFar = [], frond = [], frondFar = [], fir = [], daisy = [];
    for (let i = 0; i < 7; i++) { const P = (u, out, drop) => [out, 0.42 * u - 0.75 * u * u - drop, u], a = i / 7, b = (i + 1) / 7, w = 0.3 * Math.sin(Math.PI * Math.min(1, 0.16 + a * 0.9)) + 0.04; for (const q of [-1, 1]) for (const c of [P(a, 0, 0), P(b, 0, 0), P(b + 0.05, q * w, w * 0.35)]) frondFar.push(...c, q * -0.25, 0.95, 0.1); }        // from further off: a saw-edged leaf
    for (let i = 0; i < 15; i++) { const a = i * 2.4, d = 0.07 + 0.3 * ((i * 0.37) % 1), lean = 0.35 + (i % 4) * 0.12; blade(grass, [Math.cos(a) * d, 0, Math.sin(a) * d], [Math.cos(a) * lean, 1, Math.sin(a) * lean], [-Math.sin(a), 0, Math.cos(a)], 0.6 + 0.4 * ((i * 0.61) % 1), 0.05, 0.16, [Math.cos(a) * 0.3, 0.95, Math.sin(a) * 0.3]); }
    for (let i = 0; i < 7; i++) { const a = i * 2.4, d = 0.07 + 0.3 * ((i * 0.37) % 1), lean = 0.35 + (i % 4) * 0.12; blade(grassFar, [Math.cos(a) * d, 0, Math.sin(a) * d], [Math.cos(a) * lean, 1, Math.sin(a) * lean], [-Math.sin(a), 0, Math.cos(a)], 0.6 + 0.4 * ((i * 0.61) % 1), 0.095, 0.16, [Math.cos(a) * 0.3, 0.95, Math.sin(a) * 0.3], 1); }
    for (let i = 0; i < 17; i++) { const t = i / 16, P = u => [0, 0.42 * u - 0.75 * u * u, u], w = 0.34 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.95)) + 0.03; for (const q of [-1, 1]) blade(frond, P(t), [q * 0.86, 0.12, 0.5], [0, 0, 1], w, 0.034, w * 0.4, [q * -0.25, 0.95, 0.1], 1); if (i < 16) blade(frond, P(t), P(t + 1 / 16).map((v, j) => (v - P(t)[j]) * 16), [1, 0, 0], 1 / 16, 0.014, 0, undefined, 1); }
    for (let i = 0; i < 11; i++) { const a = i / 11 * TAU, b = (i + 0.5) / 11 * TAU, r = i % 2 ? 0.94 : 1.06, tip = [Math.cos(a) * r, -0.5 - (i % 3) * 0.04, Math.sin(a) * r], in0 = (q, y) => [Math.cos(q) * 0.6, y, Math.sin(q) * 0.6], N = [Math.cos(a) * 0.75, 0.66, Math.sin(a) * 0.75], p = b - TAU / 11; for (const c of [[0, 0.5, 0], in0(p, -0.27), tip, [0, 0.5, 0], tip, in0(b, -0.27)]) fir.push(...c, ...N); for (const c of [[0, -0.1, 0], tip, in0(p, -0.27), [0, -0.1, 0], in0(b, -0.27), tip]) fir.push(...c, N[0] * 0.5, -0.4, N[2] * 0.5); }
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; blade(daisy, [0, 0, 0], [Math.cos(a), 0.3, Math.sin(a)], [-Math.sin(a), 0, Math.cos(a)], 1, 0.42, 0.1, undefined, 2); }
    // A ball of foliage: a rough core, thickly covered in separate leaves that catch the light differently
    const foliage = (count, wide, long) => { const leaves = []; for (let i = 0; i < count; i++) {
      const y = 1 - (i + 0.5) / count * 1.85, a = i * 2.39996, r0 = Math.sqrt(1 - y * y), N = [Math.cos(a) * r0, y, Math.sin(a) * r0], wob = k => ((i * k) % 1) - 0.5, d = [N[0] + wob(0.371) * 1.5, N[1] * 0.4 + 0.25 + wob(0.733), N[2] + wob(0.557) * 1.5], l = hypot(...d), D = d.map(v => v / l);
      let S = [N[1] * D[2] - N[2] * D[1], N[2] * D[0] - N[0] * D[2], N[0] * D[1] - N[1] * D[0]]; const m = hypot(...S) || 1; S = S.map(v => v / m);
      const o = 0.76 + 0.1 * wob(0.219), len = (0.36 + 0.14 * wob(0.619)) * long, P = (k, w) => N.map((v, j) => v * o + D[j] * len * k + S[j] * w), n = N.map((v, j) => v * 0.75 + S[j] * wob(0.443) * 0.9 + (j === 1 ? 0.25 : 0)), q = hypot(...n), up = n.map(v => v / q);
      quad(leaves, P(0, 0), P(0.45, 0.115 * wide), P(1, 0), P(0.45, -0.115 * wide), up, up, up, up);
    } return leaves; };
    const wedge = []; { const A = [-0.5, -0.5, 0.5], B0 = [0.5, -0.5, 0.5], C = [-0.5, -0.5, -0.5], D = [0.5, -0.5, -0.5], E = [-0.5, 0.5, -0.5], F0 = [0.5, 0.5, -0.5], up = [0, 0.7071, 0.7071]; quad(wedge, A, B0, F0, E, up, up, up, up); quad(wedge, C, D, F0, E, ...Array(4).fill([0, 0, -1])); quad(wedge, A, B0, D, C, ...Array(4).fill([0, -1, 0])); for (const [x, ...t] of [[-1, A, C, E], [1, B0, D, F0]]) for (const p of t) wedge.push(...p, x, 0, 0); }
    // A smooth skin over a row of cross-sections; each is half a section, bottom centre to top centre
    const loft = sections => {
      const out = [], rows = sections.map(({ z, pts }) => [...pts, ...pts.slice(1, -1).reverse().map(([x, y]) => [-x, y])].map(([x, y]) => [x, y, z]));
      const n = rows[0].length, sub = (a, b) => a.map((v, i) => v - b[i]);
      const mids = rows.map(q => [0, (Math.min(...q.map(v => v[1])) + Math.max(...q.map(v => v[1]))) / 2, q[0][2]]);
      const normal = rows.map((q, i) => q.map((v, j) => {
        const a = sub(rows[Math.min(i + 1, rows.length - 1)][j], rows[Math.max(i - 1, 0)][j]), b = sub(q[(j + 1) % n], q[(j + n - 1) % n]);
        let c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
        const l = hypot(...c) || 1, o = sub(v, mids[i]), f = c[0] * o[0] + c[1] * o[1] < 0 ? -1 : 1;
        return c.map(k => k / l * f);
      }));
      for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n; j++) {
        const k = (j + 1) % n;
        quad(out, rows[i][j], rows[i + 1][j], rows[i + 1][k], rows[i][k], normal[i][j], normal[i + 1][j], normal[i + 1][k], normal[i][k]);
      }
      for (const [i, d] of [[0, -1], [rows.length - 1, 1]]) for (let j = 0; j < n; j++) out.push(...mids[i], 0, 0, d, ...rows[i][j], 0, 0, d, ...rows[i][(j + 1) % n], 0, 0, d);
      return out;
    };
    // Gun parts: rounded cross-sections, all one skin. Each fits a box one across
    const sweep = (rows, sides = 10) => loft(rows.map(([z, top, low, w, n = 3]) => ({ z, pts: Array.from({ length: sides + 1 }, (_, i) => { const a = (i / sides - 0.5) * Math.PI, c = i % sides ? Math.cos(a) : 0, s = Math.sin(a), e = 2 / n; return [w * c ** e, (top + low) / 2 + (top - low) / 2 * Math.sign(s) * Math.abs(s) ** e]; }) })));
    const upright = list => { for (let i = 0; i < list.length; i += 3) { const y = list[i + 1]; list[i + 1] = -list[i + 2]; list[i + 2] = y; } return list; };       // swept downwards, not backwards
    const ware = {}; for (const k in WARE) { const { rows, down } = WARE[k], { at: [, y, z], size: [w, h, l] } = wareBox(k), m = sweep(rows.map(q => [(q[0] - z) / l, (q[1] - y) / h, (q[2] - y) / h, q[3] / w, q[4]])); ware[k] = down ? upright(m) : m; }
    const ends = n => [[-0.5, 0.42, -0.42, 0.42, n], [-0.492, 0.468, -0.468, 0.468, n], [-0.47, 0.5, -0.5, 0.5, n], [0.47, 0.5, -0.5, 0.5, n], [0.492, 0.468, -0.468, 0.468, n], [0.5, 0.42, -0.42, 0.42, n]];
    ware.pill = sweep(ends(5)); ware.oval = sweep(ends(2.4)); ware.nose = sweep([[-0.5, 0.5, -0.5, 0.5, 5], [-0.2, 0.46, -0.5, 0.49, 4.5], [0.1, 0.34, -0.49, 0.46, 4], [0.36, 0.14, -0.46, 0.4, 3.6], [0.47, 0.0, -0.42, 0.34, 3.4], [0.5, -0.08, -0.38, 0.28, 3.2]]);
    const few = n => [[-0.5, 0.43, -0.43, 0.43, n], [-0.475, 0.5, -0.5, 0.5, n], [0.475, 0.5, -0.5, 0.5, n], [0.5, 0.43, -0.43, 0.43, n]], small = { finePill: sweep(few(5), 6), fineOval: sweep(few(2.4), 6) };        // the same for ribs, slots and catches
    ware.curve = upright(sweep(Array.from({ length: 10 }, (_, i) => { const t = i / 9, c = -0.75 * t * t; return [t - 0.5, 0.5 + c, -0.5 + c, 0.5, 5]; })));
    { const out = ware.guard = [], P = (i, j) => { const a = i / 24 * TAU, b = j / 6 * TAU, f = v => Math.sign(v) * Math.abs(v) ** 0.62, y = f(Math.sin(a)), z = f(Math.cos(a)), l = hypot(y, z), q = 0.46 + 0.04 * Math.cos(b); return [[0.5 * Math.sin(b), y * q, z * q], [Math.sin(b), Math.cos(b) * y / l, Math.cos(b) * z / l]]; }; for (let i = 0; i < 24; i++) for (let j = 0; j < 6; j++) { const q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]; quad(out, ...q.map(v => v[0]), ...q.map(v => v[1])); } }
    /* The bodies you see up close. A fine grid is stretched over each car: rows across it, columns along it. Each cell goes to
       the paint, the glass or the dark trim, so wheel arches are real holes and pillars run up into the roof. */
    const coachwork = function* (M, outline) {               // outline: only work out its curves, which is quick. It pauses often, so it can be spread over several frames
      const paint = [], glass = [], dark = [], put = { paint, glass, dark };
      const skin = function* (rows, pick) {                       // rows: from tail to nose, each running from the bottom, round the +x side and back
        const n = rows[0].length, F = [], unit = v => { const l = hypot(...v); return l > 1e-9 ? v.map(k => k / l) : null; };
        for (let i = 0; i < rows.length - 1; i++) { yield; F.push([]); for (let j = 0; j < n; j++) { const a = rows[i][j], b = rows[i + 1][j], c = rows[i + 1][(j + 1) % n], d = rows[i][(j + 1) % n], p = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], q = [d[0] - b[0], d[1] - b[1], d[2] - b[2]]; F[i].push(unit([q[1] * p[2] - q[2] * p[1], q[2] * p[0] - q[0] * p[2], q[0] * p[1] - q[1] * p[0]])); } }
        const N = (i, j, f) => { const s = [0, 0, 0]; for (const a of [i - 1, i]) for (const b of [(j + n - 1) % n, j % n]) { const g = F[a] && F[a][b]; if (g && g[0] * f[0] + g[1] * f[1] + g[2] * f[2] > 0.72) for (let k = 0; k < 3; k++) s[k] += g[k]; } return unit(s) || f; };       // rounded, but edges stay edges
        for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n; j++) {
          if (!j) yield; const f = F[i][j], to = f && pick(i, Math.min(j, n - 1 - j)); if (!to) continue;
          quad(put[to], rows[i][j], rows[i + 1][j], rows[i + 1][(j + 1) % n], rows[i][(j + 1) % n], N(i, j, f), N(i + 1, j, f), N(i + 1, j + 1, f), N(i, j + 1, f));
        }
        for (const [i, d] of [[0, -1], [rows.length - 1, 1]]) if (pick(-1, 0)) { const y = rows[i].reduce((t, q) => t + q[1], 0) / n; for (let j = 0; j < n; j++) put[pick(-1, 0)].push(0, y, rows[i][0][2], 0, 0, d, ...rows[i][j], 0, 0, d, ...rows[i][(j + 1) % n], 0, 0, d); }
      };
      const round = (half, z) => [...half, ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y])].map(([x, y]) => [x, y, z]), spread = (list, gap) => list.sort((a, b) => a - b).filter((z, i, l) => !i || z - l[i - 1] > gap);
      // --- the body. Arches: R0 across, centred a wheel's height up, with a lip flared out round them
      const R0 = 0.392, CY = 0.5, FLARE = M.cls === 'super' ? 0.045 : M.wide ? 0.07 : 0.032, ends = [M.shell[0][0], M.shell[M.shell.length - 1][0]];
      const SIDE = [[0, 0.95], [0.08, 0.974], [0.2, 0.988], [0.38, 0.996], [0.5, 1.001], [0.6, 1.005], [0.625, 0.991], [0.8, 0.978], [0.9, 0.955], [0.96, 0.925]], round1 = flowing(SIDE), LEVELS = [0, 0.04, 0.08, 0.16, 0.28, 0.42, 0.55, 0.6, 0.625, 0.7, 0.8, 0.88, 0.935, 0.96], TOPS = [0.9, 0.875, 0.835, 0.78, 0.72, 0.65, 0.58, 0.52, 0.465, 0.45, 0.3, 0.15, 0];
      const form = z => {
        let [w, lo, wing, mid] = M.at(z); for (const a of M.axles) { const k = clamp(1 - Math.abs(z - a) / 0.62, 0, 1); wing += Math.max(0, 0.93 - M.at(a)[2]) * k * k * (3 - 2 * k); }        // low noses bulge up over the wheels
        const e = 1 - Math.min(z - ends[0], ends[1] - z) / 0.08; if (e > 0) { const s = 0.07 * (1 - Math.sqrt(Math.max(0, 1 - e * e))); w -= s; wing -= s * 0.6; mid -= s * 0.6; lo += s * 0.4; }
        const dz = Math.min(...M.axles.map(a => Math.abs(z - a)));
        const flare = y => { const r = y > CY ? hypot(dz, y - CY) : dz, k = clamp(1 - (r - R0) / 0.16, 0, 1); return FLARE * k * k * (3 - 2 * k); };
        const x = y => { const t = clamp((y - lo) / (wing - lo), 0, 1); return w * round1(t)[0] + flare(y); };
        const over = f => { const k = clamp((f - 0.45) / 0.42, 0, 1); return lerp(mid, wing, k * k * (3 - 2 * k)) + 0.012 * Math.max(0, 1 - (f / 0.5) ** 2) + (f < 0.46 ? 0.007 : 0); };
        return { w, lo, wing, dz, x, over, flare };
      };
      M.form = form; if (outline) return;                  // whatever's fitted later follows the same curves
      const bodyRow = (z, open) => {
        const q = form(z), ay = open ? Math.max(q.lo, Math.min(q.wing - 0.045, CY + Math.sqrt(Math.max(0, R0 * R0 - q.dz * q.dz)))) : q.lo, xi = q.w - 0.33, half = [[0, q.lo], [xi, q.lo], [xi, ay]];
        for (const t of LEVELS) { const y = Math.max(ay, lerp(q.lo, q.wing, t)); half.push([q.x(y), y]); }
        const f = q.flare(q.wing); for (const k of TOPS) half.push([q.w * k + f * clamp((k - 0.7) * 4, 0, 1), q.over(k) - (k > 0.87 ? 0.004 : 0)]);
        return round(half, z);
      };
      const plan = []; for (let z = ends[0]; z < ends[1]; z += 0.1) plan.push([z, 0]);
      for (const e of [0, 0.003, 0.01, 0.022, 0.038, 0.058, 0.08]) plan.push([ends[0] + e, 0], [ends[1] - e, 0]);
      let rowsAt = plan.map(q => q[0]).filter(z => M.axles.every(a => Math.abs(z - a) > R0 + 0.03)); for (const a of M.axles) for (const d of [0.04, 0.075, 0.115, 0.16]) for (const s of [-1, 1]) rowsAt.push(a + s * (R0 + d));
      const stops = spread(rowsAt, 0.004).map(z => [z, 0]); for (const a of M.axles) { stops.push([a - R0 - 0.0008, 0], [a + R0 + 0.0008, 0]); for (let i = 0; i <= 18; i++) stops.push([a - Math.cos(i / 18 * Math.PI) * R0, 1]); }
      stops.sort((a, b) => a[0] - b[0]);
      // The body's open under the cabin, so you can see in: a tub with a floor and sides, for the seats to sit in
      const inside = [M.cabin[0][0] - 0.16, M.cabin[M.cabin.length - 1][0] + 0.12], hole = z => { const k = (M.roofAt(z)[0] - 0.035) / form(z).w; return TOPS.find(q => q <= k) ?? 0; }, first = 3 + LEVELS.length, open = z => z < inside[0] && z > inside[1];
      yield* skin(stops.map(q => bodyRow(...q)), (i, j) => i >= 0 && j >= first && open((stops[i][0] + stops[i + 1][0]) / 2) && TOPS[j - first] <= Math.min(hole(stops[i][0]), hole(stops[i + 1][0])) ? null : i >= 0 && (j < 5 || stops[i][1] !== stops[i + 1][1]) ? 'dark' : 'paint');
      { const Z = stops.map(q => q[0]).filter((z, i, l) => (z > inside[1] - 0.07 && z < inside[0] + 0.07) && (!i || z - l[i - 1] > 0.002)), F = 0.34, X = 0.53, edge = z => { const q = form(z), k = hole(z); return [q.w * k, q.over(k) - 0.004]; };
        for (let i = 1; i < Z.length; i++) { const a = Z[i - 1], b = Z[i], [p, h] = edge(a), [q, g] = edge(b), U = [0, 1, 0]; quad(dark, [-X, F, a], [X, F, a], [X, F, b], [-X, F, b], U, U, U, U); for (const s of [-1, 1]) { const N = [-s * 0.9, 0.44, 0]; quad(dark, [s * X, F, a], [s * X, F, b], [s * q, g, b], [s * p, h, a], N, N, N, N); } }
        for (const [z, d] of [[Z[0], 1], [Z[Z.length - 1], -1]]) { const [p, h] = edge(z), N = [0, 0.3, d]; quad(dark, [-X, F, z], [X, F, z], [p, h, z], [-p, h, z], N, N, N, N); } }
      // --- the cabin
      const zs = M.cabin.map(q => q[0]), front = zs[0], back = zs[zs.length - 1], [r0, r1] = M.roof, S = M.sides, four = M.doors === 4, post = four ? -0.22 : !S || S[0] < -0.9 ? -0.66 : null, light = (M.hatch || M.diesel) && !['golf', 'mk4r32', 'delta'].includes(M.id) ? M.quarter || [S[0] - 0.13, S[0] - 0.45] : null, UP = [0, 0.05, 0.18, 0.31, 0.44, 0.57, 0.7, 0.83, 0.93, 1], J = UP.length;
      const cabinRow = (z, g) => {
        const [a, b, h] = M.roofAt(z), y0 = M.base - 0.02, y1 = h - 0.06, m = (a + b) / 2 + 0.022, half = [[0, y0]];
        for (const u of UP) half.push([(1 - u) * (1 - 2 * u) * a + 4 * u * (1 - u) * m + u * (2 * u - 1) * b + g, lerp(y0, y1, u)]);
        half.push([b - 0.008 + g * 0.8, h - 0.034 + g * 0.6], [b - 0.03 + g * 0.6, h - 0.015 + g * 0.8]); for (const k of [0.95, 0.88, 0.78, 0.65, 0.5, 0.33, 0.16, 0]) half.push([(b - 0.008) * k, h + 0.022 * (1 - k * k) + g]);
        return round(half, z);
      };
      const cuts = [r0, r1, ...(S || []), ...(M.band || []), ...(light || []), ...(post ? [post + 0.045, post - 0.045] : []), front, back], cz = spread([...cuts, ...Array.from({ length: 56 }, (_, i) => back + (i + 0.5) * 0.09).filter(z => z < front && cuts.every(c => Math.abs(c - z) > 0.02))], 0.004), within = (z, q) => q && z < Math.max(...q) && z > Math.min(...q);
      yield* skin(cz.map(z => cabinRow(z, 0)), (i, j) => i < 0 ? 'dark' : j ? 'glass' : null);
      yield* skin(cz.map(z => cabinRow(z, 0.012)), (i, j) => {
        if (i < 0) return 'dark'; const z = (cz[i] + cz[i + 1]) / 2;
        if (!j) return null; if (j === 1) return within(z, S) || within(z, M.band) ? 'paint' : 'dark';       // rubber along the bottom of the glass
        if (j >= J && j <= J + 2) return 'paint';                // pillars and gutters, one line from the bonnet to the boot
        if (j > J + 2) return z < r0 && z > r1 || within(z, M.band) ? 'paint' : null;
        if (within(z, S)) return within(z, light) && j > 1 && j < J ? 'glass' : 'paint';
        return within(z, M.band) ? 'paint' : post && Math.abs(z - post) < 0.045 ? 'dark' : null;
      });
      // --- shut lines: thin strips laid just proud of the paint
      const seam = (pts, N, across, wide = 0.011) => { for (let i = 1; i < pts.length; i++) { const at = (p, k) => p.map((v, c) => v + N[c] * 0.0055 + across[c] * k * wide / 2); quad(dark, at(pts[i - 1], -1), at(pts[i], -1), at(pts[i], 1), at(pts[i - 1], 1), N, N, N, N); } };
      const run = (a, b, n, f) => Array.from({ length: n + 1 }, (_, i) => f(lerp(a, b, i / n))), zf = 0.52, zb = Math.max(M.kit === 'muscle' || four ? -0.8 : -0.7, M.axles[1] + (four ? 0.5 : 0.57)), bonnet = [Math.max(front - 0.05, 0.7), ends[1] - 0.2];
      for (const s of [-1, 1]) {
        const N = [s, 0, 0], side = (z, t) => { const q = form(z), y = lerp(q.lo, q.wing, t); return [s * q.x(y), y, z]; };
        seam(run(0.17, 0.955, 14, t => side(zf + 0.05 * (1 - t), t)), N, [0, 0, 1]); seam(run(0.17, 0.955, 14, t => side(zb - 0.03 * t, t)), N, [0, 0, 1]); seam(run(zf + 0.04, zb, 10, z => side(z, 0.17)), N, [0, 1, 0]); if (four) seam(run(0.17, 0.955, 14, t => side(-0.2 - 0.02 * t, t)), N, [0, 0, 1]);
        if (M.wide || M.modern) for (const [a, b] of [[ends[1] - 0.09, M.axles[0] + 0.44], [ends[0] + 0.09, M.axles[1] - 0.44]]) seam(run(a, b, 8, z => { const q = form(z); return [s * q.x(0.58), 0.58, z]; }), N, [0, 1, 0]);        // where the bumpers meet the wings
        const lid = f => z => { const q = form(z); return [s * q.w * f, q.over(f), z]; }; seam(run(...bonnet, 16, lid(0.77)), [0, 1, 0], [1, 0, 0]);
        if (back - ends[0] > 0.3) seam(run(ends[0] + 0.1, back + 0.02, 6, lid(0.75)), [0, 1, 0], [1, 0, 0]);
      }
      const acrossAt = (z, f, wide) => seam(run(-f, f, 18, x => { const q = form(z); return [q.w * x, q.over(Math.abs(x)), z]; }), [0, 1, 0], [0, 0, 1], wide);
      acrossAt(bonnet[1], 0.77); if (back - ends[0] > 0.3) acrossAt(ends[0] + 0.1, 0.75); acrossAt(front + 0.05, 0.68, 0.07);        // and the vent under the wipers
      return put;
    };
    bodywork = coachwork; for (const k in MODELS) coachwork(MODELS[k], true).next();
    // Car bodies, nose towards +z, in metres. These are the simple ones for a distance; the detailed ones are made for the cars on the map
    const cars = {};
    for (const [id, m] of Object.entries(MODELS)) {
      const base = m.base, shell = m.shell.map(([z, w, lo, wing, mid]) => ({ z, pts: [[0, lo], [w * 0.86, lo], [w * 0.97, lo + 0.08], [w, lerp(lo, wing, 0.55)], [w * 0.985, wing - 0.09], [w * 0.9, wing - 0.01], [w * 0.74, lerp(wing, mid, 0.35)], [w * 0.45, mid], [0, mid + 0.01]] }));
      const glassAt = ([z, a, b, h], g = 0) => ({ z, pts: [[0, base], [a + g, base], [lerp(a, b, 0.5) + g + 0.02, lerp(base + 0.04, h, 0.5)], [b + g, h - 0.05], [b * 0.72, h + g], [0, h + 0.02 + g]] });
      const roofAt = ([z, , b, h]) => ({ z, pts: [[0, h - 0.07], [b + 0.022, h - 0.075], [b + 0.016, h - 0.035], [b * 0.74, h + 0.014], [0, h + 0.034]] });
      // Painted sides around a rear window: proud of the glass at the edges, sunk beneath it in the middle
      const sideAt = ([z, a, b, h]) => ({ z, pts: [[0, base - 0.02], [a + 0.014, base - 0.02], [lerp(a, b, 0.5) + 0.034, lerp(base + 0.04, h, 0.5)], [b + 0.014, h - 0.045], [b * 0.86, h + 0.012], [b * 0.8, h - 0.06], [0, h - 0.07]] });
      const stretch = ([from, to]) => {                    // cabin sections between two points, with cut ones at each end
        const at = z => { const i = Math.max(1, m.cabin.findIndex(q => q[0] <= z)), p = m.cabin[i - 1], q = m.cabin[i], t = (p[0] - z) / (p[0] - q[0]); return p.map((v, k) => lerp(v, q[k], t)); };
        return [at(from), ...m.cabin.filter(q => q[0] < from - 0.02 && q[0] > to + 0.02), at(to)];
      };
      cars[id + 'PaintFar'] = [...loft(shell), ...loft(stretch(m.roof).map(roofAt)), ...(m.band ? loft(stretch(m.band).map(q => glassAt(q, 0.014))) : []), ...(m.sides ? loft(stretch(m.sides).map(sideAt)) : [])];
      cars[id + 'GlassFar'] = loft(m.cabin.map(q => glassAt(q)));
      yield;
    }
    /* Wheels. Outside faces +y, sizes in metres: a turned lip and barrel, a hub, and spokes swept in towards the middle.
       wide(t), t from hub to lip: half the width of a spoke there. Pairs lean apart by `split` */
    const wheel = (n, wideAt, { split = 0, thick = 0.034, dish = 0.036, pow = 1.6 } = {}, plain = false) => {        // plain: for a few cars' lengths away
      const SEG = plain ? 18 : 36, ROWS = plain ? 4 : 7;
      const out = lathe(plain ? [[0.276, -0.02], [0.2755, 0], [0.262, -0.008], [0.246, -0.032], [0.238, -0.2]] : [[0.27, -0.2], [0.276, -0.02], [0.279, -0.005], [0.2755, 0], [0.268, -0.001], [0.262, -0.008], [0.257, -0.022], [0.246, -0.032], [0.241, -0.05], [0.238, -0.2]], SEG);
      out.push(...lathe([[0.058, -0.1], [0.058, -0.012 - dish - 0.004], [0.053, -0.012 - dish + 0.002], [0.026, -0.012 - dish + 0.002], [0.024, -0.012 - dish - 0.006], [0, -0.012 - dish - 0.006]].slice(plain ? 1 : 0), plain ? 8 : 16));
      for (let i = 0; i < n; i++) for (const q of split ? [-1, 1] : [0]) {
        const a = i / n * TAU, rows = Array.from({ length: ROWS }, (_, k) => { const t = k / (ROWS - 1), r = lerp(0.04, 0.256, t), b = a + q * split * t, w = wideAt(t), y = -0.012 - dish * (1 - t ** pow), c = Math.min(0.007, w * 0.45), S = [-Math.sin(b), Math.cos(b)], R = [Math.cos(b), Math.sin(b)]; return [[-w, -thick], [-w, -c], [-w + c, 0], [w - c, 0], [w, -c], [w, -thick]].map(([u, v]) => [R[0] * r + S[0] * u, y + v, R[1] * r + S[1] * u]); });
        for (let k = 1; k < rows.length; k++) for (let j = 1; j < 6; j++) { const A = rows[k - 1][j - 1], B = rows[k][j - 1], C = rows[k][j], D = rows[k - 1][j], p = C.map((v, m) => v - A[m]), o = D.map((v, m) => v - B[m]); let N = [p[1] * o[2] - p[2] * o[1], p[2] * o[0] - p[0] * o[2], p[0] * o[1] - p[1] * o[0]]; const l = hypot(...N) || 1, side = j === 3 ? N[1] : (N[0] * -Math.sin(a) + N[2] * Math.cos(a)) * (j < 3 ? -1 : 1); N = N.map(v => v / l * (side < 0 ? -1 : 1)); quad(out, A, B, C, D, N, N, N, N); }
      }
      return out;
    };
    const TREAD = [[1, -0.34], [1, -0.21], [0.972, -0.2], [0.972, -0.15], [1, -0.14], [1, -0.03], [0.972, -0.022], [0.972, 0.022], [1, 0.03], [1, 0.14], [0.972, 0.15], [0.972, 0.2], [1, 0.21], [1, 0.34]], tyre = (r, plain) => plain ? lathe([[r, 0.4], [r, -0.4], [lerp(r, 1, 0.3), -0.497], [lerp(r, 1, 0.75), -0.48], [1, -0.36], [1, 0.36], [lerp(r, 1, 0.75), 0.48], [lerp(r, 1, 0.3), 0.497], [r, 0.4]], 20) : lathe([[r, 0.4], [r, -0.4], [r + 0.012, -0.46], [lerp(r, 1, 0.3), -0.497], [lerp(r, 1, 0.42), -0.505], [lerp(r, 1, 0.46), -0.499], [lerp(r, 1, 0.75), -0.48], [0.975, -0.43], ...TREAD, [0.975, 0.43], [lerp(r, 1, 0.75), 0.48], [lerp(r, 1, 0.46), 0.499], [lerp(r, 1, 0.42), 0.505], [lerp(r, 1, 0.3), 0.497], [r + 0.012, 0.46], [r, 0.4]], 36);
    const RIMS = {
      rim5: [5, t => 0.013 + 0.004 * t, { split: 0.2, dish: 0.04 }],
      rim5w: [5, t => 0.04 - 0.012 * Math.sin(t * Math.PI) + 0.004 * t, { dish: 0.024, pow: 2.4, thick: 0.045 }],
      rim6: [6, t => 0.021 - 0.004 * Math.sin(t * Math.PI) + 0.01 * t ** 3, { dish: 0.042 }],
      rim7: [7, t => 0.02 - 0.004 * t, { dish: 0.03 }],
      rim8: [8, t => 0.017 + 0.008 * t ** 2, { dish: 0.05, pow: 1.2 }],
      rim10: [10, t => 0.0095 + 0.003 * (1 - t), { dish: 0.046, pow: 1.9 }],
      rim10w: [10, t => 0.017 + 0.006 * t, { dish: 0.022, pow: 2.4 }],
    }, rims = {}; for (const k in RIMS) { rims[k] = wheel(...RIMS[k]); rims[k + 'Mid'] = wheel(...RIMS[k], true); }
    const more = {
      ...rims, tyreMid: tyre(0.815, true), tyreTallMid: tyre(0.7, true), tyreTall: tyre(0.7),
      soft, wedge, grass, frond, frondFar, fir, daisy, hex: flatSides(6), spike: flatSides(6, 0.25), torus: torus(30, 8, 0.2), leafy: [...lump(7, 5, 0.12).map((v, i) => i % 6 < 3 ? v * 0.84 : v), ...foliage(150, 1, 1)], leafyMid: [...lump(6, 4, 0.12).map((v, i) => i % 6 < 3 ? v * 0.88 : v), ...foliage(48, 1.75, 1.1)], leafyTiny: lump(5, 4, 0.18), grassFar, rock: lump(8, 6, 0.2, true, 0.8),
      tube: lathe([[0.72, -0.5], [1, -0.5], [1, 0.5], [0.72, 0.5], [0.72, -0.5]], 20), capsule: lathe([[0, -0.5], [0.55, -0.46], [0.9, -0.36], [1, -0.24], [1, 0.24], [0.9, 0.36], [0.55, 0.46], [0, 0.5]], 16),
      fender: (() => { const out = [], P = [[0.392, 0], [0.392, 0.098], [0.4, 0.108], [0.414, 0.106], [0.432, 0.078], [0.468, 0.056], [0.476, -0.02]], n = 24, at = (i, [r, x]) => { const a = lerp(-0.42, Math.PI + 0.42, i / n); return [x, Math.sin(a) * r, Math.cos(a) * r]; };
        for (let i = 0; i < n; i++) for (let j = 0; j < P.length - 1; j++) { const [r0, x0] = P[j], [r1, x1] = P[j + 1], l = hypot(r1 - r0, x1 - x0), nr = -(x1 - x0) / l, nx = (r1 - r0) / l, N = k => { const a = lerp(-0.42, Math.PI + 0.42, k / n); return [nx, Math.sin(a) * nr, Math.cos(a) * nr]; }; quad(out, at(i, P[j]), at(i + 1, P[j]), at(i + 1, P[j + 1]), at(i, P[j + 1]), N(i), N(i + 1), N(i + 1), N(i)); }
        return out; })(),
      tyre: tyre(0.815), sphereMid: ball(14, 9), leafyFar: lump(7, 5, 0.18), torusFar: torus(10, 4, 0.2), fineRing: torus(18, 6, 0.2), fineFinger: lathe([[0, -0.5], [0.72, -0.43], [1, -0.27], [1, 0.27], [0.72, 0.43], [0, 0.5]], 10), ...small, sphereDot: ball(5, 3), sphereOk: ball(20, 13), cylMid: lathe([[0, -0.5], [1, -0.5], [1, 0.5], [0, 0.5]], 14), torusMid: torus(18, 6, 0.2), fineBall: ball(36, 24), fineCyl: lathe([[0, -0.5], [0.95, -0.5], [1, -0.485], [1, 0.485], [0.95, 0.5], [0, 0.5]], 40)
    };
    return { ...cars, ...more, ...ware, sphere, box, cone: lathe([[0, -0.5], [1, -0.5], [0, 0.5]], 20), cyl: lathe([[0, -0.5], [1, -0.5], [1, 0.5], [0, 0.5]], 32),
      sphereFar: ball(9, 6), coneFar: lathe([[1, -0.5], [0, 0.5]], 7), cylFar: lathe([[1, -0.5], [1, 0.5]], 8) };      // plain stand-ins for distant things
  }
  const FAR = { soft: 'box', wedge: 'wedge', hex: 'cylFar', spike: 'coneFar', torus: 'torusFar', torusFar: 'torusFar', leafy: 'leafyFar', leafyMid: 'leafyFar', leafyFar: 'leafyTiny', leafyTiny: 'leafyTiny', rock: 'rock', tube: 'cylFar', capsule: 'cylFar', grass: 'grassFar', grassFar: 'grassFar', frond: 'frondFar', frondFar: 'frondFar', fir: 'fir', daisy: 'daisy', sphere: 'sphereFar', cone: 'coneFar', cyl: 'cylFar', box: 'box', sphereMid: 'sphereFar', sphereFar: 'sphereFar', coneFar: 'coneFar', cylFar: 'cylFar', sphereOk: 'sphereFar', cylMid: 'cylFar' };

  // Smooth gun parts, in metres, as [how far back, top, bottom, half width, squareness]. down: runs from top to bottom instead, with rear and front edges
  const WARE = {
    butt: { rows: [[0.085, 0.022, -0.026, 0.021, 3], [0.105, 0.0195, -0.038, 0.0205, 2.7], [0.122, 0.016, -0.06, 0.0195, 2.5], [0.138, 0.0125, -0.083, 0.019, 2.5], [0.155, 0.009, -0.098, 0.0185, 2.5], [0.17, 0.006, -0.099, 0.018, 2.5], [0.184, 0.004, -0.088, 0.0175, 2.4], [0.2, 0.003, -0.074, 0.0175, 2.4], [0.22, 0.003, -0.069, 0.0185, 2.5], [0.25, 0.003, -0.075, 0.02, 2.6], [0.29, 0.0015, -0.088, 0.0215, 2.7], [0.34, -0.002, -0.106, 0.023, 2.8], [0.385, -0.006, -0.121, 0.0235, 3], [0.398, -0.0075, -0.1235, 0.023, 3], [0.402, -0.01, -0.121, 0.0215, 3]] },
    chassis: { rows: [[0.186, 0.012, -0.018, 0.014, 4], [0.192, 0.018, -0.026, 0.0175, 4], [0.215, 0.022, -0.036, 0.0195, 4], [0.25, 0.023, -0.044, 0.0205, 4], [0.29, 0.022, -0.056, 0.0205, 4], [0.325, 0.02, -0.076, 0.02, 4], [0.35, 0.018, -0.092, 0.0195, 4], [0.366, 0.0165, -0.097, 0.019, 4], [0.37, 0.013, -0.093, 0.0175, 4]] },
    palm: { down: true, rows: [[-0.056, 0.03, -0.019, 0.0145, 3], [-0.046, 0.0285, -0.02, 0.016, 2.8], [-0.03, 0.024, -0.0205, 0.0168, 2.6], [-0.016, 0.0225, -0.0235, 0.0178, 2.6], [-0.004, 0.0225, -0.0215, 0.0185, 2.6], [0.01, 0.0235, -0.024, 0.0185, 2.6], [0.024, 0.0245, -0.0215, 0.018, 2.6], [0.038, 0.0255, -0.0225, 0.0172, 2.7], [0.05, 0.027, -0.023, 0.0172, 3], [0.054, 0.025, -0.021, 0.0155, 3]] }
  };
  const wareBox = k => WARE[k].box ||= (() => { const R = WARE[k].rows, col = i => R.map(q => q[i]), top = Math.max(...col(1)), low = Math.min(...col(2)), a = R[0][0], b = R[R.length - 1][0]; return { at: [0, (top + low) / 2, (a + b) / 2], size: [Math.max(...col(3)) * 2, top - low, b - a] }; })();
  const GUNWARE = [...Object.keys(WARE), 'pill', 'oval', 'nose', 'curve', 'guard'];
  class Batch {                       // many copies of one mesh, drawn in a single call
    constructor({ vbo, ibo, count, closed }, cap) {
      this.mesh = { vbo, ibo, count }; this.closed = closed; this.count = count; this.n = 0; this.data = new Float32Array(cap * 20); this.cap = cap;
      this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
      for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12); }
      this.buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
      gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
      for (let i = 0; i < 5; i++) { gl.enableVertexAttribArray(2 + i); gl.vertexAttribPointer(2 + i, 4, gl.FLOAT, false, 80, i * 16); gl.vertexAttribDivisor(2 + i, 1); }
    }
    add(m, r, g, b, e = 0) {
      if (this.slim) {                                     // in your hands it goes by the size of the part: a fingertip needs far fewer corners than a scope
        const x = m[0] * m[0] + m[1] * m[1] + m[2] * m[2], y = m[4] * m[4] + m[5] * m[5] + m[6] * m[6], z = m[8] * m[8] + m[9] * m[9] + m[10] * m[10], w = this.round ? Math.max(x, y, z) : this.slab ? x + y + z - Math.max(x, y, z) - Math.min(x, y, z) : x;        // slab: goes by its middling side
        for (const [most, other] of this.slim) if (w < most * most) return other.add(m, r, g, b, e);
      }
      if (this.far || this.bit) {                          // things that look small on screen get a simpler mesh
        const [x, y, z, k] = Batch.eye, dx = m[12] - x, dy = m[13] - y, dz = m[14] - z, wide = Math.max(m[0] * m[0] + m[1] * m[1] + m[2] * m[2], m[8] * m[8] + m[9] * m[9] + m[10] * m[10]), long = Math.max(wide, m[4] * m[4] + m[5] * m[5] + m[6] * m[6]), off = (dx * dx + dy * dy + dz * dz) * k * k + 1e-6, size = long / off;
        if (this.far && size < (this.least || 0.0004)) { if (size > 5e-7) this.far.add(m, r, g, b, e); return; }       // under a dot across: nobody would see it
        if (this.steps) { const s = (this.thin ? wide : long) / off; for (const [most, other] of this.steps) if (s < most) return other.add(m, r, g, b, e); }       // fewer sides, as long as that moves its outline by less than a dot or so
        if (this.bit && long < this.speck) return this.bit.add(m, r, g, b, e);        // bolts and the like, too small to cast a shadow
      }
      if (this.n >= this.cap) return;
      const o = this.n++ * 20, d = this.data;
      for (let i = 0; i < 16; i++) d[o + i] = m[i];
      d[o + 16] = r; d[o + 17] = g; d[o + 18] = b; d[o + 19] = e;
      if (Batch.tape) Batch.tape.note(this, o);
    }
    upload() { if (!this.n) return; gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, this.n * 20); }
    // Draw copies from..to only
    range(from, to) {
      if (to <= from) return;
      const aim = o => { for (let i = 0; i < 5; i++) gl.vertexAttribPointer(2 + i, 4, gl.FLOAT, false, 80, o * 80 + i * 16); };
      Batch.oneSided(this.closed); gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
      if (from) aim(from); gl.drawElementsInstanced(gl.TRIANGLES, this.count, gl.UNSIGNED_SHORT, 0, to - from); if (from) aim(0);
    }
    // Casts its shadow with a simpler mesh, in the same places
    shadeWith({ mesh }) {                                  // mesh: buffers, or another batch's
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vbo); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.ibo);
      for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12); }
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); for (let i = 0; i < 5; i++) { gl.enableVertexAttribArray(2 + i); gl.vertexAttribPointer(2 + i, 4, gl.FLOAT, false, 80, i * 16); gl.vertexAttribDivisor(2 + i, 1); }
      gl.bindVertexArray(null); this.dim = { vao, count: mesh.count };
    }
    // Whether any of a few copies is near enough to land in the shadow map, which only covers the ground around you
    lands(P) {
      if (this.n > 6) return true;
      for (let i = 0, d = this.data; i < this.n; i++) {
        const o = i * 20, x = d[o + 12], y = d[o + 13], z = d[o + 14], room = 1 + 0.14 * Math.max(1, hypot(d[o], d[o + 1], d[o + 2]), hypot(d[o + 4], d[o + 5], d[o + 6]), hypot(d[o + 8], d[o + 9], d[o + 10]));
        if (Math.abs(P[0] * x + P[4] * y + P[8] * z + P[12]) < room && Math.abs(P[1] * x + P[5] * y + P[9] * z + P[13]) < room) return true;
      }
      return false;
    }
    shade(n = this.n) { if (n) { const { vao, count } = this.dim || this; Batch.oneSided(this.closed); gl.bindVertexArray(vao); gl.drawElementsInstanced(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0, n); } }
    draw() { if (this.n) { Batch.oneSided(this.closed); gl.bindVertexArray(this.vao); gl.drawElementsInstanced(gl.TRIANGLES, this.count, gl.UNSIGNED_SHORT, 0, this.n); } }
  }

  /* What an enemy was made of when it was last posed: which meshes, where and in what colours. Working a pose out takes far longer
     than drawing it, so enemies further off are only posed 15 to 30 times a second. In between, the last pose is moved along with them */
  class Pose {
    constructor() { this.n = 0; this.on = []; this.data = new Float32Array(20 * 64); this.at = -1; }
    note(batch, o) {
      const to = this.n * 20; if (to === this.data.length) { const more = new Float32Array(to * 2); more.set(this.data); this.data = more; }
      for (let i = 0, d = batch.data; i < 20; i++) this.data[to + i] = d[o + i]; this.on[this.n++] = batch;
    }
    take(M, draw) { this.n = 0; this.M = M; Batch.tape = this; try { draw(); } finally { Batch.tape = null; } }
    // The same again, in the same place
    still() {
      const D = this.data;
      for (let k = 0; k < this.n; k++) { const B = this.on[k]; if (B.n >= B.cap) continue; const to = B.data; for (let o = B.n++ * 20, p = k * 20, end = p + 20; p < end;) to[o++] = D[p++]; }
    }
    // The same again, but standing at M
    again(M) {
      const A = this.M, s = 1 / (A[0] * A[0] + A[1] * A[1] + A[2] * A[2]), D = this.data, m = [];          // m: back from where it was, then on to where it is. A only turns, moves and scales evenly, so its reverse is easy
      for (let r = 0; r < 3; r++) { for (let c = 0; c < 3; c++) m[c * 4 + r] = (M[r] * A[c] + M[4 + r] * A[4 + c] + M[8 + r] * A[8 + c]) * s; m[12 + r] = M[12 + r] - m[r] * A[12] - m[4 + r] * A[13] - m[8 + r] * A[14]; }
      const [a, b, c, , d, e, f, , g, h, i, , X, Y, Z] = m;
      for (let k = 0; k < this.n; k++) {
        const B = this.on[k]; if (B.n >= B.cap) continue; const to = B.data; let o = B.n++ * 20, p = k * 20;
        for (let q = 0; q < 4; q++, o += 4, p += 4) { const x = D[p], y = D[p + 1], z = D[p + 2]; to[o] = a * x + d * y + g * z; to[o + 1] = b * x + e * y + h * z; to[o + 2] = c * x + f * y + i * z; to[o + 3] = D[p + 3]; }
        to[o - 4] += X; to[o - 3] += Y; to[o - 2] += Z; to[o] = D[p]; to[o + 1] = D[p + 1]; to[o + 2] = D[p + 2]; to[o + 3] = D[p + 3];
      }
    }
  }

  // Closed shapes only need the side that faces you. Leaves and open tubes need both, and so does light
  Batch.cull = false; Batch.allow = true;
  Batch.oneSided = on => { on = on && Batch.allow; if (on !== Batch.cull) { Batch.cull = on; if (on) gl.enable(gl.CULL_FACE); else gl.disable(gl.CULL_FACE); } };

  // Hand a pair of shaders over to be built, which the browser does on the side, and collect the result later
  function program(vs, fs) {
    const p = gl.createProgram(), parts = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([type, src]) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); return s; });
    gl.linkProgram(p); return { p, parts };
  }
  function built({ p, parts }) {
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(parts.map(s => gl.getShaderInfoLog(s)).join(' ') + gl.getProgramInfoLog(p));
    const u = {};
    for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const name = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[name] = gl.getUniformLocation(p, name); }
    return { p, u };
  }
  // A list of loose triangles (six numbers a corner: place, then normal) turned into one where shared corners are only stored once.
  // Slivers with no area are dropped, and unless it's an open shape every triangle is wound the same way round, going by its normals
  function indexed(flat, open) {
    const all = new Float32Array(flat.length), list = new Uint16Array(flat.length / 6); let kept = 0;
    const same = (a, b) => flat[a] === flat[b] && flat[a + 1] === flat[b + 1] && flat[a + 2] === flat[b + 2];
    for (let i = 0; i < flat.length; i += 18) {
      let a = i, b = i + 6, c = i + 12; if (same(a, b) || same(b, c) || same(c, a)) continue;
      if (!open) {
        const ux = flat[b] - flat[a], uy = flat[b + 1] - flat[a + 1], uz = flat[b + 2] - flat[a + 2], wx = flat[c] - flat[a], wy = flat[c + 1] - flat[a + 1], wz = flat[c + 2] - flat[a + 2];
        const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; let t = 0; for (const q of [a, b, c]) t += nx * flat[q + 3] + ny * flat[q + 4] + nz * flat[q + 5]; if (t < 0) { const q = b; b = c; c = q; }
      }
      for (const q of [a, b, c]) { for (let k = 0; k < 6; k++) all[kept * 6 + k] = flat[q + k] + 0; kept++; }
    }
    const bits = new Int32Array(all.buffer), size = 2 ** Math.ceil(Math.log2(kept * 2 + 2)), table = new Int32Array(size).fill(-1); let n = 0;
    for (let i = 0; i < kept; i++) {
      const o = i * 6; let h = 0; for (let k = 0; k < 6; k++) h = Math.imul(h ^ bits[o + k], 0x9E3779B1) ^ (h >>> 15);
      for (h = (h ^ (h >>> 16)) & (size - 1); ; h = (h + 1) & (size - 1)) {
        const at = table[h]; if (at < 0) { table[h] = n; all.copyWithin(n * 6, o, o + 6); list[i] = n++; break; }
        const q = at * 6; if (all[q] === all[o] && all[q + 1] === all[o + 1] && all[q + 2] === all[o + 2] && all[q + 3] === all[o + 3] && all[q + 4] === all[o + 4] && all[q + 5] === all[o + 5]) { list[i] = at; break; }
      }
    }
    return { corners: all.subarray(0, n * 6), list: list.subarray(0, kept) };
  }

  const SHADOW = 2048;

  /* Everything the picture needs that is the same on every map: shapes, shaders and textures. It's made in small steps while
     the search page sits there. Searching doesn't wait for it: the results come up straight away and say "Loading" until it's done.
     Building a shader can take seconds. It happens away from the page, but asking how it's going before it has finished freezes
     everything until it has, so nothing here asks until it knows. Chrome can say (KHR_parallel_shader_compile). Firefox can't, so
     there a marker is dropped in the queue behind the shader, and once that has been reached the shader must be done too */
  let making = null, made = false, broken = null, stage = 'not started', stages = 0;
  const at = what => { stage = what; stages++; };           // shown if loading drags on, to say where it's got to
  // Steps are passed on by message, not by timer: browsers cut a page's timers to one a second if they think nobody's looking, and there are hundreds of steps
  const next = new MessageChannel(); next.port1.onmessage = () => warmUp();
  const breathe = (ms = 20) => new Promise(done => setTimeout(done, ms));
  function warmUp() {
    broken = null; making ||= initRenderer();
    const t = performance.now(); let step;
    try { do step = making.next(); while (!step.done && !step.value && performance.now() - t < 7); } catch (e) { making = null; made = false; broken = e; return; }        // searching tries again, and says what's wrong
    if (step.done) return; if (step.value) setTimeout(warmUp, 30); else next.port2.postMessage(0);
  }
  const FULL = { main: '', land: 'LAND', city: 'LAND CITY' };
  const kind = names => program(VS, FS.replace('\n', '\n' + names.split(' ').map(n => n && `#define ${n}\n`).join('')));
  const marker = () => { const m = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); return m; };
  let patience = 8000;         // if a marker's never reached, stop waiting and go on regardless, and don't wait long for the next
  function* reach(m) {
    const from = performance.now();
    while (gl.getSyncParameter(m, gl.SYNC_STATUS) !== gl.SIGNALED && performance.now() - from < patience) { if (gl.isContextLost()) throw new Error('The graphics card stopped responding.'); yield true; }
    if (performance.now() - from >= patience) patience = 1000;
  }
  // One detailed shader. Where they can be swapped in later it's only put in the queue; otherwise this lasts until it's ready to use
  function* detailed(k) {
    if (R.slow) { if (!R.asked[k]) { R.asked[k] = true; R.full[k] = kind(FULL[k]); } return; }
    if (R[k]) return;
    const q = R.asked[k] ||= { shader: kind(FULL[k]), at: marker() };
    yield* reach(q.at); R[k] ||= built(q.shader);
  }
  /* The patterns. Each fills one square that repeats without a seam, so everything in it has to fit a whole number of times.
     across, up: metres covered (for round things, how much of the way round). at(u, v) gets places from 0 to 1 and fills in
     P: brightness, colour added on top (for mortar), shine and rust */
  const SKIN = 512, P = [1, 0, 0, 0];
  function skins(grains) {
    const mix = (a, b, k) => a + (b - a) * k, soft = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }, part = v => v - Math.floor(v), { abs, sin, floor } = Math;
    const cell = (x, y, nx, ny, seed) => grains[((y % ny) + seed * 37 & 255) << 8 | (x % nx) + seed * 91 & 255] / 255;
    const noise = (u, v, nx, ny, seed = 1) => {                // nx by ny blobs in the square
      let x = u * nx, y = v * ny; const i = floor(x), j = floor(y); x -= i; y -= j; x *= x * (3 - 2 * x); y *= y * (3 - 2 * y);
      return mix(mix(cell(i, j, nx, ny, seed), cell(i + 1, j, nx, ny, seed), x), mix(cell(i, j + 1, nx, ny, seed), cell(i + 1, j + 1, nx, ny, seed), x), y);
    };
    const grime = (u, v) => noise(u, v, 12, 12, 9) * 0.1 + 0.08;
    const blocks = (nx, ny, u, v, at) => { const y = v * ny, x = u * nx + 0.5 * (floor(y) % 2); at(abs(part(x) - 0.5), abs(part(y) - 0.5), cell(floor(x), floor(y), nx, ny, 5), part(y)); };
    const KIND = {
      4: [0.142, 0.64, 0, (u, v) => { P[0] = 0.92 + 0.16 * noise(u, v, 128, 16) + 0.22 * soft(0.62, 0.8, noise(u, v, 8, 38, 2)); P[2] = 0.75; }],                                                        // machined metal: fine lines, worn edges
      5: [0.148, 1.14, 0, (u, v) => { P[0] = 0.8 + 0.2 * sin(u * 4 * TAU + noise(u, v, 2, 4) * 6) + 0.34 * noise(u, v, 24, 8, 2); P[2] = 0.2; }],                                                          // wood
      6: [0.0381, 0.0381, 0, (u, v) => { const a = (u + v) * 8, b = (u - v + 1) * 8; P[0] = 1 + 0.5 * (soft(0.1, 0.3, abs(part(a) - 0.5)) * soft(0.1, 0.3, abs(part(b) - 0.5)) - 0.55); P[2] = 0.1; }],     // grippy polymer
      7: [0.25, 0.2, 0, (u, v) => { const y = v * 26, t = abs(part(u * 14 + 0.5 * (floor(y) % 2)) - 0.5); P[0] = 0.7 + 0.5 * soft(0.45, 0.1, abs(part(y) - 0.5 + t * 0.5 - 0.12)); }],                        // knitting
      8: [0.25, 1.23, 0, (u, v) => { P[0] = 0.73 + 0.324 * noise(u, v, 41, 16) + 0.216 * noise(u, v, 94, 30, 2); }],                                                                                        // fur
      9: [3.68, 3.84, 0, (u, v) => blocks(8, 24, u, v, (x, y, h) => { const k = 0.55 * Math.max(soft(0.445, 0.48, x), soft(0.37, 0.44, y)), g = 0.88 + grime(u, v); P[0] = mix(0.84 + 0.32 * h, 0.35, k) * g; P[1] = 0.33 * k * g; })],        // brick
      10: [3.68, 3.68, 0, (u, v) => { P[0] = 0.86 + grime(u, v) * 1.2 + 0.06 * noise(u, v, 52, 52, 2) - 0.3 * soft(0.022, 0, abs(noise(u, v, 4, 4, 3) - 0.5)) * soft(0.58, 0.64, noise(u, v, 3, 3, 4)); }],   // plaster, with a crack here and there
      11: [5.2, 3.84, 0, (u, v) => { const y = v * 16, l = floor(y), x = u * 2 + cell(l, 2, 16, 16, 6), gap = soft(0.44, 0.49, abs(part(y) - 0.5)), end = abs(part(x) - 0.5) < 0.004 ? 1 : 0; P[0] = (0.72 + 0.32 * cell(l, floor(x) % 2, 16, 2, 7) + 0.22 * noise(u, v, 13, 154, 2)) * (1 - 0.55 * Math.max(gap, end)); }],     // planks
      12: [4.189, 5.2, 0, (u, v) => { P[0] = 0.98 + grime(u, v) + 0.12 * sin(u * 16 * TAU) - 0.15 * soft(0.96, 1, abs(part(v * 2) * 2 - 1)); P[2] = 0.25; P[3] = soft(0.62, 0.8, noise(u, v, 5, 3, 2)); }],      // corrugated metal, rusting
      13: [3.5, 3.5, 0.22, (u, v) => { P[0] = 0.62 + 0.372 * noise(u, v, 8, 8) + 0.248 * noise(u, v, 28, 28, 2) * 0.8; }],                                                                                 // leaves: light and dark clumps
      14: [0.25, 5, 0, (u, v) => { P[0] = 0.4 + 0.9 * noise(u, v, 19, 10) + 0.3 * noise(u, v, 55, 16, 2); }],                                                                                              // bark
      15: [4.4, 4.4, 0, (u, v) => blocks(4, 8, u, v, (x, y, h) => { P[0] = (0.85 + 0.24 * h) * (0.86 + grime(u, v) * 1.2) * (1 - 0.4 * Math.max(soft(0.465, 0.49, x), soft(0.43, 0.48, y))); })],             // cut stone
      16: [4.2, 4.08, 0, (u, v) => blocks(10, 12, u, v, (x, y, h, t) => { P[0] = (0.8 + 0.3 * h + grime(u, v)) * (1 - 0.45 * Math.max(soft(0.2, 0, t), soft(0.44, 0.5, x))); })],                              // roof tiles
      17: [0.25, 0.385, 0, (u, v) => { const y = v * 10, a = part(u * 11 + 0.5 * (floor(y) % 2)) - 0.5, b = part(y) - 0.15; P[0] = 1.34 - 1.105 * (a * a + b * b); P[2] = 0.3; }],                           // scales
      18: [2.67, 2.67, 0.1, (u, v) => { P[0] = 0.72 + 0.42 * noise(u, v, 8, 8) + 0.2 * noise(u, v, 29, 29, 2); }]                                                                                           // stone
    };
    // Eight sorts of window. Gaps at the sides and top, whether it has an upright and a crossbar, and whether the top's round
    const W8 = [[0.03, 0.27, 1, 0], [0.14, 0.14, 1, 1], [0.24, 0.2, 1, 0], [0.015, 0.05, 0, 0], [0.33, 0.06, 1, 0], [0.2, 0.16, 1, 1, 1], [0.1, 0.22, 1, 0], [0.1, 0.22, 1, 0]], E = 0.004;
    W8.forEach(([mx, my, up, over, round], i) => {
      const box = (m, x) => soft(m - E, m + E, x) * soft(m - E, m + E, 1 - x);
      KIND[19 + i] = [2.4, 3.2, 0, (u, v) => {
        const rise = round ? soft(-0.02, 0.02, 0.3 - hypot(u - 0.5, Math.max(v - 0.54, 0))) : 1, kx = box(mx, u); P[0] = kx * box(my, v) * rise;
        P[1] = P[0] * box(mx + 0.02, u) * box(my + 0.02, v) * (1 - Math.max(up * (1 - soft(0.012, 0.016, abs(u - 0.5))), over * (1 - soft(0.012, 0.016, abs(v - 0.56)))));
        P[2] = v > my - 0.07 && v < my ? kx : 0; P[3] = v < 0.06 ? 1 : 0;
      }];
    });
    const round = { 7: 1, 8: 1, 14: 1, 17: 1 }, how = new Float32Array(19 * 4); for (let k = 4; k < 19; k++) { const [a, b, top] = KIND[k]; how.set([1 / a, 1 / b, SKIN / (round[k] ? b : Math.min(a, b)), top], k * 4); }
    return { how, layers: 27, *paint(k, out) {
      const at = KIND[k] && KIND[k][3], glass = k > 18;
      for (let y = 0, o = 0; y < SKIN; y++) {
        for (let x = 0; x < SKIN; x++, o += 4) { P[0] = 1; P[1] = P[2] = P[3] = 0; at((x + 0.5) / SKIN, (y + 0.5) / SKIN); out[o] = P[0] * (glass ? 255 : 127.5); out[o + 1] = P[1] * 255; out[o + 2] = P[2] * 255; out[o + 3] = P[3] * 255; }
        if (y % 16 === 15) yield;
      }
    } };
  }
  function* initRenderer() {
    stages = 0; at('starting WebGL'); gl = view.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('This browser has no WebGL2.');
    const buffer = data => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data instanceof Float32Array ? data : new Float32Array(data), gl.STATIC_DRAW); return b; };
    const slow = gl.getExtension('KHR_parallel_shader_compile'), shaders = {};
    if (slow) for (const k in FULL) shaders[k] = kind(FULL[k] + ' QUICK');        // first in the queue
    Object.assign(shaders, { glowing: kind('GLOW'), shadow: program(SHADOW_VS, SHADOW_FS), sky: program(SKY_VS, SKY_FS), flake: program(FLAKE_VS, FLAKE_FS), dome: program(DOME_VS, DOME_FS), sign: program(SIGN_VS, SIGN_FS), far: program(FULL_VS, FAR_FS), nook: program(FULL_VS, NOOK_FS), even: program(FULL_VS, EVEN_FS), shade: program(FULL_VS, SHADE_FS), glare: program(FULL_VS, GLARE_FS), last: program(FULL_VS, LAST_FS), rays: program(FULL_VS, RAYS_FS) });
    const asked = {}; at('small shaders');
    if (!slow) {        // get the small ones out of the way, then leave the big one building while the shapes are made
      yield* reach(marker()); for (const k in shaders) shaders[k] = built(shaders[k]);
      asked.main = { shader: kind(FULL.main), at: marker() };
    }
    yield;
    at('shapes'); const shape = yield* meshes(), vbo = {}, parts = {};
    const OPEN = /Paint|Glass|Trim|^rim|^(fender|grass|frond|frondFar|fir|daisy|grassFar|leafy|leafyMid|cylFar|coneFar)$/;
    for (const k in shape) {                               // corners shared between triangles are only worked out once
      const open = OPEN.test(k); parts[k] = { open, ...indexed(shape[k], open) };
      yield;
    }
    const grains = new Uint8Array(65536), part = v => v - Math.floor(v);
    for (let i = 0; i < 65536; i++) { let x = part((i & 255) * 0.1031), y = part((i >> 8) * 0.1137); const k = x * (y + 33.3) + y * (x + 33.3); x += k; y += k; grains[i] = part((x + y) * x * 7.3) * 255; }
    // smoothed out, eight dots from one height to the next
    const n = 2048, all = new Uint8Array(n * n), ease = Float32Array.from({ length: 8 }, (_, i) => { const f = (i + 0.5) / 8; return f * f * (3 - 2 * f); });
    for (let y = 0, o = 0; y < n; y++) {
      const a = (y >> 3) * 256, b = ((y >> 3) + 1 & 255) * 256, v = ease[y & 7];
      for (let i = 0; i < 256; i++) { const j = i + 1 & 255, l = grains[a + i] + (grains[b + i] - grains[a + i]) * v, m = grains[a + j] + (grains[b + j] - grains[a + j]) * v; for (let k = 0; k < 8; k++) all[o++] = l + (m - l) * ease[k] + 0.5; }
      if (y % 256 === 255) yield;
    }
    at('patterns'); const sheet = skins(grains), painted = [];
    for (let k = 4; k < sheet.layers; k++) { const dots = new Uint8ClampedArray(SKIN * SKIN * 4); yield* sheet.paint(k, dots); painted[k] = new Uint8Array(dots.buffer); }
    at('main shader'); if (!slow) yield* reach(asked.main.at);                   // Firefox only queues so much behind a shader that's building, then holds the page up. So everything's worked out first, and sent after
    for (const k in shape) {
      const { open, corners, list } = parts[k];
      const ibo = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, list, gl.STATIC_DRAW);
      vbo[k] = { vbo: buffer(corners), ibo, count: list.length, closed: !open };
      yield;
    }
    at('buffers'); const layer = (cap, only) => Object.fromEntries(Object.keys(shape).filter(k => only ? k in FAR : !/^fine/.test(k) && !(cap === 700 && GUNWARE.includes(k))).map(k => [k, new Batch(vbo[k], GUNWARE.includes(k) ? 250 : /Paint|Glass|Trim/.test(k) ? 48 : /^(tyre|fender|rim)/.test(k) ? 200 : cap)]));
    const still = { ...layer(12000, true), box: new Batch(vbo.box, 24000) }; yield; const spare = { ...layer(12000, true), box: new Batch(vbo.box, 24000) }; yield; const moving = { ...layer(4000), box: new Batch(vbo.box, 9000) }; yield;
    const hands = { ...layer(500), sphere: new Batch(vbo.fineBall, 500), cyl: new Batch(vbo.fineCyl, 500), box: new Batch(vbo.soft, 700) }; yield; const glow = layer(700); yield;
    hands.finger = new Batch(vbo.fineFinger, 300); hands.sphere.round = hands.pill.slab = hands.oval.slab = true; hands.sphere.slim = [[0.007, hands.sphereFar], [0.03, hands.sphereMid], [0.08, hands.sphereOk]]; hands.capsule.slim = [[0.009, hands.finger]];
    hands.torus.slim = [[0.011, hands.torusFar], [0.06, hands.ring = new Batch(vbo.fineRing, 300)]]; hands.cyl.slim = [[0.009, hands.cylMid], [0.03, hands.cylSlim = new Batch(vbo.cyl, 400)]]; hands.pill.slim = [[0.034, hands.pillSmall = new Batch(vbo.finePill, 250)]]; hands.oval.slim = [[0.032, hands.ovalSmall = new Batch(vbo.fineOval, 250)]];
    at('shaders'); if (slow) for (const k in shaders) { while (slow && !gl.getProgramParameter(shaders[k].p, slow.COMPLETION_STATUS_KHR)) yield true; shaders[k] = built(shaders[k]); yield; }
    R = { ...shaders, slow, how: sheet.how, full: {}, asked, still, spare, moving, hands, glow, empty: gl.createVertexArray() };
    R.close = Object.fromEntries(MESHES.map(k => [k, new Batch(vbo[k], k === 'box' ? 5000 : 1500)])); yield;       // what's in sight of the scenery nearest you
    R.lawn = { sets: [new Batch(vbo.grass, 1500), new Batch(vbo.grassFar, 3500)], of: null };
    // One index list each for near (1.25 m) and far (5 m) ground squares
    R.lod = [32, 8].map(n => {
      const list = [], w = n + 3;
      for (let i = 0; i < n + 2; i++) for (let j = 0; j < n + 2; j++) { const a = i * w + j, b = a + w; list.push(a, a + 1, b + 1, a, b + 1, b); }
      const buf = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buf); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(list), gl.STATIC_DRAW);
      return { n, buf, count: list.length };
    });
    for (const k in FAR) if (FAR[k] !== k) R.moving[k].far = R.moving[FAR[k]]; for (const k of GUNWARE) R.moving[k].far = R.moving.box; R.moving.sphereFar.far = R.moving.sphereDot; R.moving.sphereFar.least = 0.00005; R.moving.soft.least = 0.001;
    { // Fewer sides when small, plainer shapes for shadows, and none at all for specks: a dot of shadow is 4.5 cm across
      const M = R.moving, dim = { soft: 'box', cyl: 'cylMid', sphere: 'sphereMid', sphereOk: 'sphereMid', sphereMid: 'sphereFar', torus: 'torusFar', torusMid: 'torusFar', capsule: 'cylMid', tyre: 'cylMid', tyreTall: 'cylMid', tyreMid: 'cylMid', tyreTallMid: 'cylMid', leafy: 'leafyMid' };
      M.sphere.steps = [[0.0016, M.sphereMid], [0.0065, M.sphereOk]]; M.cyl.steps = [[0.0016, M.cylMid]]; M.cyl.thin = true; M.torus.steps = [[0.004, M.torusMid]]; M.torusMid.far = M.torusFar;
      for (const k in M) if (/^rim.*Mid$|^tyre.*Mid$/.test(k)) M[k.slice(0, -3)].steps = [[k[0] === 'r' ? 0.01 : 0.00112, M[k]]];         // from 10 m
      for (const k in dim) for (const l of [M, still, spare]) if (l[k]) l[k].shadeWith({ mesh: vbo[dim[k]] });
      for (const k of ['soft', 'box', 'cyl', 'cylMid', 'cylFar', 'hex', 'sphereMid', 'sphereFar', 'torusMid', 'torusFar']) { const b = M[k]; b.speck = /soft|box/.test(k) ? 0.0036 : 0.0009; b.bit = M[k + 'Bit'] = new Batch(vbo[k], 3000); }
    }
    R.chunks = []; R.simple = Object.fromEntries(Object.entries(FAR).map(([k, v]) => [k, R.moving[v]])); for (const k of GUNWARE) R.simple[k] = R.moving.box;

    R.flakeVao = gl.createVertexArray(); gl.bindVertexArray(R.flakeVao); buffer(Array.from({ length: 2600 * 3 }, Math.random));
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    R.quadVao = gl.createVertexArray(); gl.bindVertexArray(R.quadVao);
    buffer([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

    R.depth = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, R.depth);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW, SHADOW);
    for (const [k, v] of [['MIN_FILTER', 'LINEAR'], ['MAG_FILTER', 'LINEAR'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE'], ['COMPARE_MODE', 'COMPARE_REF_TO_TEXTURE']]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl[v]);
    R.fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, R.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, R.depth, 0);
    gl.drawBuffers([gl.NONE]); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    R.grains = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, R.grains); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, n, n, 0, gl.RED, gl.UNSIGNED_BYTE, all);
    for (const [k, v] of [['MIN_FILTER', 'LINEAR'], ['MAG_FILTER', 'LINEAR'], ['WRAP_S', 'REPEAT'], ['WRAP_T', 'REPEAT']]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl[v]);
    R.skins = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, R.skins); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 10, gl.RGBA8, SKIN, SKIN, sheet.layers);
    for (const [k, v] of [['MIN_FILTER', 'LINEAR_MIPMAP_LINEAR'], ['MAG_FILTER', 'LINEAR'], ['WRAP_S', 'REPEAT'], ['WRAP_T', 'REPEAT']]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl['TEXTURE_' + k], gl[v]);
    for (let k = 4; k < sheet.layers; k++) { gl.bindTexture(gl.TEXTURE_2D_ARRAY, R.skins); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, k, SKIN, SKIN, 1, gl.RGBA, gl.UNSIGNED_BYTE, painted[k]); yield; }
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    R.signTex = gl.createTexture(); R.roadTex = gl.createTexture();
    R.deep = !!gl.getExtension('EXT_color_buffer_float');                        // can it draw light brighter than white?
    // Two pictures of the surroundings, a square for each way you can look: one to reflect while the other's being redrawn
    R.around = [0, 1].map(() => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_CUBE_MAP, x); gl.texStorage2D(gl.TEXTURE_CUBE_MAP, 7, R.deep ? gl.R11F_G11F_B10F : gl.RGBA8, ROUND, ROUND); for (const [k, v] of [['MIN_FILTER', 'LINEAR_MIPMAP_LINEAR'], ['MAG_FILTER', 'LINEAR'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE']]) gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl['TEXTURE_' + k], gl[v]); return x; });
    R.roundFbo = gl.createFramebuffer(); R.roundZ = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, R.roundZ); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, ROUND, ROUND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, R.roundFbo); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, R.roundZ); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    R.face = 0; R.roundOf = null;
    at('main shader, finishing'); yield* detailed('main'); made = true; at('ground shader');
    yield* detailed(W && W.city ? 'city' : 'land'); at('done');           // most maps want the second. If a search has already turned up a city, that instead
  }

  /* Where the picture is made before it's shown: at full size with smoothed edges, then plain (so it can be read back), then
     smaller and smaller for the shade and the glare. Made again whenever the window changes size */
  const ROUND = 256;
  function canvases(w, h) {
    const fine = fancy ? 4 : 2, T = R.pics; if (T && T.w === w && T.h === h && T.fine === fine) return T;       // samples for each dot. All this takes a good deal of the card's memory, and once that's full everything crawls
    if (T) { for (const x of T.tex) gl.deleteTexture(x); for (const x of T.fbo) gl.deleteFramebuffer(x); for (const x of T.rb) gl.deleteRenderbuffer(x); }
    const N = R.pics = { w, h, fine, tex: [], fbo: [], rb: [] }, color = R.deep ? gl.R11F_G11F_B10F : gl.RGBA8, most = Math.min(fine, ...[color, gl.DEPTH_COMPONENT24].map(f => (gl.getInternalformatParameter(gl.RENDERBUFFER, f, gl.SAMPLES) || [0])[0] || 0));
    const pic = (a, b, f, soft) => { const x = gl.createTexture(); N.tex.push(x); gl.bindTexture(gl.TEXTURE_2D, x); gl.texStorage2D(gl.TEXTURE_2D, 1, f, a, b); for (const k of ['MIN', 'MAG']) gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${k}_FILTER`], soft ? gl.LINEAR : gl.NEAREST); for (const k of 'ST') gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_WRAP_' + k], gl.CLAMP_TO_EDGE); return x; };
    const onto = (tex, z) => { const f = gl.createFramebuffer(); N.fbo.push(f); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); if (z) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, z, 0); return f; };
    const f = N.scene = gl.createFramebuffer(); N.fbo.push(f); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    for (const [at, kind] of [[gl.COLOR_ATTACHMENT0, color], [gl.DEPTH_ATTACHMENT, gl.DEPTH_COMPONENT24]]) { const x = gl.createRenderbuffer(); N.rb.push(x); gl.bindRenderbuffer(gl.RENDERBUFFER, x); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, most, kind, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, x); }
    N.flat = pic(w, h, color, true); N.z = pic(w, h, gl.DEPTH_COMPONENT24, false); N.plain = onto(N.flat, N.z);
    N.hw = Math.max(1, w >> 1); N.hh = Math.max(1, h >> 1); if (R.deep) { N.far = pic(N.hw, N.hh, gl.R32F, false); N.farOn = onto(N.far); N.nook = pic(N.hw, N.hh, gl.RG16F, false); N.nookOn = onto(N.nook); N.even = pic(N.hw, N.hh, gl.RG16F, false); N.evenOn = onto(N.even); }
    N.rays = pic(Math.max(1, w >> 3), Math.max(1, h >> 3), R.deep ? gl.R16F : gl.RGBA8, true); N.raysOn = onto(N.rays); N.glare = []; for (let i = 0, a = w, b = h; i < 6; i++) { a = Math.max(1, a >> 1); b = Math.max(1, b >> 1); const x = pic(a, b, color, true); N.glare.push({ w: a, h: b, x, on: onto(x) }); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); return N;
  }
  const cover = () => { gl.bindVertexArray(R.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  // Darkens the corners and undersides of everything drawn so far
  function shadeNooks(N, t, aspect) {
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, N.scene); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, N.plain); gl.blitFramebuffer(0, 0, N.w, N.h, 0, 0, N.w, N.h, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(false); gl.activeTexture(gl.TEXTURE0);
    let u = R.far.u; gl.bindFramebuffer(gl.FRAMEBUFFER, N.farOn); gl.viewport(0, 0, N.hw, N.hh); gl.useProgram(R.far.p); gl.bindTexture(gl.TEXTURE_2D, N.z); gl.uniform1i(u.z, 0); gl.uniform2f(u.k, 0.12, 1600); cover();
    u = R.nook.u; gl.bindFramebuffer(gl.FRAMEBUFFER, N.nookOn); gl.useProgram(R.nook.p); gl.uniform1i(u.z, 0); gl.uniform1i(u.wide, 5); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, N.far); gl.activeTexture(gl.TEXTURE0); gl.uniform4f(u.k, t * aspect, t, 0.12, 1600); gl.uniform2f(u.px, 1 / N.w, 1 / N.h); cover();
    gl.bindFramebuffer(gl.FRAMEBUFFER, N.evenOn); gl.useProgram(R.even.p); gl.bindTexture(gl.TEXTURE_2D, N.nook); gl.uniform1i(R.even.u.a, 0); cover();
    u = R.shade.u; gl.bindFramebuffer(gl.FRAMEBUFFER, N.scene); gl.viewport(0, 0, N.w, N.h); gl.useProgram(R.shade.p); gl.bindTexture(gl.TEXTURE_2D, N.z); gl.uniform1i(u.z, 0); gl.uniform1i(u.a, 5); gl.uniform2f(u.k, 0.12, 1600); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, N.even); gl.activeTexture(gl.TEXTURE0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ZERO, gl.SRC_COLOR); cover(); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.bindTexture(gl.TEXTURE_2D, R.depth);
  }
  // Adds the glare, sets the contrast, and puts it on the screen
  function finish(N, glare, sun) {
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(false); gl.activeTexture(gl.TEXTURE0);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, N.scene); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, N.plain); gl.blitFramebuffer(0, 0, N.w, N.h, 0, 0, N.w, N.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, N.scene); gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
    const G = N.glare, u = R.glare.u, pass = (from, a, b, to, mode) => { gl.bindFramebuffer(gl.FRAMEBUFFER, to.on); gl.viewport(0, 0, to.w, to.h); gl.bindTexture(gl.TEXTURE_2D, from); gl.uniform3f(u.px, 1 / a, 1 / b, mode); cover(); };
    if (glare) {
      gl.useProgram(R.glare.p); gl.uniform1i(u.a, 0); pass(N.flat, N.w, N.h, G[0], 1); for (let i = 1; i < G.length; i++) pass(G[i - 1].x, G[i - 1].w, G[i - 1].h, G[i], 0);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = G.length - 1; i > 0; i--) pass(G[i].x, G[i].w, G[i].h, G[i - 1], -1); gl.disable(gl.BLEND);
    }
    if (sun) { const v = R.rays.u; gl.bindFramebuffer(gl.FRAMEBUFFER, N.raysOn); gl.viewport(0, 0, Math.max(1, N.w >> 3), Math.max(1, N.h >> 3)); gl.useProgram(R.rays.p); gl.uniform1i(v.far, 0); gl.uniform3f(v.sun, sun[0], sun[1], N.w / N.h); gl.bindTexture(gl.TEXTURE_2D, N.far); cover(); }
    const q = R.last.u; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, view.width, view.height); gl.useProgram(R.last.p); gl.uniform3f(q.px, N.w, N.h, sharp < 1 ? 1 : 0); gl.uniform1i(q.a, 0); gl.uniform1i(q.b, 1); gl.uniform1f(q.glare, glare); gl.uniform1i(q.rays, 2); gl.uniform3fv(q.beam, W.sunlight.map(v => sun ? v * sun[2] : 0)); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, N.rays);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, G[0].x); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, N.flat); cover();
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
  }

  // Detailed bodies for the cars on this map, nearest first, spread over as many frames as it takes. Until the results are up, and
  // once you're playing, only for those near you. Says whether there's more to do
  let fitting = null;
  function fitBodies(most = mode === 'playing' ? 2 : 12) {
    const until = performance.now() + most;
    if (!fitting) {
      let next = null, least = mode === 'paused' ? 1e9 : 80;
      for (const c of cars) if (!R.moving[c.id + 'Paint']) { const d = hypot(c.x - me.x, c.z - me.z); if (d < least) { least = d; next = c.id; } }
      if (!next) return false;
      fitting = { id: next, work: bodywork(MODELS[next]), done: {} };
    }
    const F = fitting, send = (kind, data) => { const b = gl.createBuffer(); gl.bindBuffer(kind, b); gl.bufferData(kind, data, gl.STATIC_DRAW); return b; };
    do {
      if (!F.left) { const step = F.work.next(); if (step.done) F.left = [['Paint', step.value.paint], ['Glass', step.value.glass], ['Trim', step.value.dark]]; continue; }
      const [part, flat] = F.left.pop(), { corners, list } = indexed(flat, true); gl.bindVertexArray(null);
      F.done[F.id + part] = new Batch({ vbo: send(gl.ARRAY_BUFFER, corners), ibo: send(gl.ELEMENT_ARRAY_BUFFER, list), count: list.length, closed: false }, 48); gl.bindVertexArray(null);
      if (!F.left.length) { F.done[F.id + 'Paint'].shadeWith(R.moving[F.id + 'PaintFar']); Object.assign(R.moving, F.done); fitting = null; return true; }       // all at once, so it's never half a car
    } while (performance.now() < until);
    return true;
  }
  // Swap in the detailed shaders as each one is ready
  function up() {
    fitBodies(); refine();
    for (const k in R.full) if (gl.getProgramParameter(R.full[k].p, R.slow.COMPLETION_STATUS_KHR)) {
      const next = R.full[k]; delete R.full[k];
      try { const p = built(next); gl.deleteProgram(R[k].p); R[k] = p; } catch (e) { console.warn('Keeping the plain shader:', e.message); }
    }
  }

  const CHUNK = 40;
  function groundPiece(cx, cz, lod) {
    const land = (x, z) => { const y = ground(x, z), k = rampAt(x, z); return k ? Math.min(y, deck(k, ...onRamp(k, x, z)) - 0.2) : y; };       // kept under the boards
    const { n, buf } = R.lod[lod], e = 0.4, out = new Float32Array((n + 3) ** 2 * 6);
    const w = n + 3;
    for (let a = 0; a <= n; a++) for (let b = 0; b <= n; b++) {
      const o = ((a + 1) * w + b + 1) * 6, x = cx + a / n * CHUNK, z = cz + b / n * CHUNK;
      const nx = ground(x - e, z) - ground(x + e, z), nz = ground(x, z - e) - ground(x, z + e), l = hypot(nx, 2 * e, nz);
      out[o] = x; out[o + 1] = land(x, z); out[o + 2] = z; out[o + 3] = nx / l; out[o + 4] = 2 * e / l; out[o + 5] = nz / l;
    }
    for (let i = 0; i < w; i++) for (let j = 0; j < w; j += i && i < w - 1 ? w - 1 : 1) {        // the rim is the edge again, hanging down to hide seams
      const o = (i * w + j) * 6, from = (clamp(i, 1, n + 1) * w + clamp(j, 1, n + 1)) * 6; out.copyWithin(o, from, from + 6); out[o + 1] -= 2.5;
    }
    const vao = gl.createVertexArray(), vbo = gl.createBuffer();
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, out, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buf);
    for (const k of [0, 1]) { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, 3, gl.FLOAT, false, 24, k * 12); }
    gl.bindVertexArray(null);
    return { vao, vbo };
  }
  // Twenty big triangles, each split into many and pushed out on to the curve
  function raiseDome() {
    const { r, h } = W.dome, n = Math.round(1.1 * r / (12 + r * 0.045)), out = [], q = Math.atan(0.5), top = [0, 1, 0], ring = (y, o) => [0, 1, 2, 3, 4].map(i => { const a = (i + o) / 5 * TAU; return [Math.cos(a) * Math.cos(q), y * Math.sin(q), Math.sin(a) * Math.cos(q)]; }), U = ring(1, 0), D = ring(-1, 0.5);
    const at = (T, i, j) => { const k = n - i - j, p = [0, 1, 2].map(c => T[0][c] * k + T[1][c] * i + T[2][c] * j), l = hypot(...p); return [p[0] / l * r, p[1] < 0 ? -9 : p[1] / l * h, p[2] / l * r]; };
    const faces = [0, 1, 2, 3, 4].flatMap(i => { const e = (i + 1) % 5; return [[top, U[i], U[e]], [U[i], D[i], U[e]], [D[i], D[e], U[e]]]; });
    for (const T of faces) for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) {
      const a = at(T, i, j), b = at(T, i + 1, j), c = at(T, i, j + 1); if (Math.max(a[1], b[1], c[1]) > -9) out.push(...a, ...b, ...c);
      if (i + j < n - 1) { const d = at(T, i + 1, j + 1); if (Math.max(b[1], c[1], d[1]) > -9) out.push(...b, ...d, ...c); }
    }
    if (R.dome.vao) { gl.deleteVertexArray(R.dome.vao); gl.deleteBuffer(R.dome.buf); }
    R.dome.vao = gl.createVertexArray(); R.dome.buf = gl.createBuffer(); R.dome.count = out.length / 3; R.dome.tall = 1.1 * r / n * 0.87;
    gl.bindVertexArray(R.dome.vao); gl.bindBuffer(gl.ARRAY_BUFFER, R.dome.buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
  }
  function uploadWorld() {
    raiseDome();
    for (const c of R.chunks) for (const p of [c.far, c.near]) if (p) { gl.deleteVertexArray(p.vao); gl.deleteBuffer(p.vbo); }
    R.chunks = [];
    const n = Math.ceil((W.arena + 70) / CHUNK);
    for (let i = -n; i < n; i++) for (let j = -n; j < n; j++) {
      const x = i * CHUNK, z = j * CHUNK, mx = x + CHUNK / 2, mz = z + CHUNK / 2;
      if (hypot(mx, mz) > W.arena + 95) continue;
      R.chunks.push({ x, z, mx, mz, far: groundPiece(x, z, 1), near: null });
    }
    gl.bindTexture(gl.TEXTURE_2D, R.roadTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, W.roads.size, W.roads.size, 0, gl.RGBA, gl.FLOAT, W.roads.paint); W.roads.paint = null;
    for (const [k, v] of [['MIN_FILTER', 'LINEAR'], ['MAG_FILTER', 'LINEAR'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE']]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl[v]);
    packScenery(); detail(W.start.x, W.start.z, 40); stock(W.start.x, W.start.z);
  }
  // Swap in fine ground around the player, nearest first, one square per frame so it never stalls
  function detail(x, z, most = 1) {
    while (most--) {
      let best = null;
      for (const c of R.chunks) { c.d = hypot(c.mx - x, c.mz - z); if (!c.near && c.d < 85 && (!best || c.d < best.d)) best = c; }
      if (!best) return;
      best.near = groundPiece(best.x, best.z, 0);
    }
  }
  /* Grass underfoot, on top of the scenery: worked out in 8 m squares as you come near them, and kept. It has no effect on play */
  const LAWN = { forest: [26, 0.5, 0.95], tropics: [20, 0.5, 1.05], desert: [3, 0.4, 0.8], city: [30, 0.3, 0.5] }, TILE = 8;
  function lawnTile(i, j) {
    const [many, low, tall] = LAWN[W.biome], g = rngOf(`${W.key}|lawn|${i},${j}`), out = [], G = W.city ? W.B.top : W.biome === 'desert' ? [0.74, 0.6, 0.34] : W.leaf.map((v, k) => lerp(v, W.ground[k], W.biome === 'forest' ? 0.55 : 0.35)), A = W.city ? W.B.top : W.alt;
    for (let n = 0; n < many; n++) {
      const x = (i + g(0, 1)) * TILE, z = (j + g(0, 1)) * TILE, bare = Math.sin(x * 0.21 + 1) * Math.sin(z * 0.17) + Math.sin(x * 0.07 - z * 0.09), a = g(0, 6), w = g(0.8, 1.35), h = g(low, tall), t = g(0, 0.5), k = g(0.85, 1.3); if (bare < -0.35 || hypot(x, z) > W.arena - 2 || onRoad(x, z) || rampAt(x, z) || padAt(x, z)) continue;
      const y = terrain(x, z); if (y < W.wet + 0.12 || Math.abs(terrain(x + 0.6, z) - y) + Math.abs(terrain(x, z + 0.6) - y) > 0.5) continue;
      const m = trs(x, y - 0.03, z, a, 0, 0, w, h, w); m[3] = 40; out.push(...m, lerp(G[0], A[0], t) * k, lerp(G[1], A[1], t) * k, lerp(G[2], A[2], t) * k, -13);
    }
    return new Float32Array(out);
  }
  function lawn(x, z) {
    const L = R.lawn; if (!LAWN[W.biome]) { for (const b of L.sets) b.n = 0; return; }
    if (L.of !== W) { L.of = W; L.tiles = new Map(); L.at = [1e9, 0]; } if (hypot(x - L.at[0], z - L.at[1]) < 2.5 && !L.short) return;
    const R0 = 42, near = [], ci = Math.floor(x / TILE), cj = Math.floor(z / TILE), first = !L.tiles.size, t0 = performance.now(); L.short = false;
    for (let i = ci - 6; i <= ci + 6; i++) for (let j = cj - 6; j <= cj + 6; j++) { const d = hypot((i + 0.5) * TILE - x, (j + 0.5) * TILE - z); if (d < R0 + 5) near.push([d, i, j]); }
    near.sort((a, b) => a[0] - b[0]); for (const b of L.sets) b.n = 0;
    for (const [d, i, j] of near) {
      const key = i * 4096 + j; let t = L.tiles.get(key); if (!t) { if (!first && performance.now() - t0 > 1) { L.short = true; continue; } L.tiles.set(key, t = lawnTile(i, j)); }
      const b = L.sets[d < 15 ? 0 : 1], n = Math.min(t.length / 20, b.cap - b.n); b.data.set(n * 20 === t.length ? t : t.subarray(0, n * 20), b.n * 20); b.n += n;
    }
    for (const b of L.sets) b.upload(); L.at = [x, z];
  }
  // Load the scenery within sight. Group 0 is all around you (or enormous) and always drawn, then come 16 slices of
  // the compass for nearby things and 16 for distant ones, so whatever is behind you can be skipped. Groups 0 to 16 cast shadows.
  // Trimmings (grass, petals, window frames, railings) come last, all round you and then by slice, and cast none.
  const SLICES = 16, MESHES = Object.keys(FAR);
  function packScenery() {                                 // everything in flat arrays, so that reloading on the move is quick
    const n = scenery.length, P = R.pack = { n, x: new Float32Array(n), z: new Float32Array(n), big: new Float32Array(n), see: new Float32Array(n), reach: new Float32Array(n), kind: new Uint8Array(n), into: new Uint8Array(n), slot: new Int32Array(n).fill(-1), into2: new Uint8Array(n), slot2: new Int32Array(n).fill(-1), gone: new Uint8Array(n), group: new Uint8Array(n), data: new Float32Array(n * 20) };
    const number = Object.fromEntries(MESHES.map((k, i) => [k, i])), D = P.data;
    scenery.forEach((piece, i) => {
      const m = piece[1], o = i * 20; P.x[i] = m[12]; P.z[i] = m[14]; P.kind[i] = number[piece[0]];
      const u = Math.sqrt(m[0] * m[0] + m[1] * m[1] + m[2] * m[2]), v = Math.sqrt(m[4] * m[4] + m[5] * m[5] + m[6] * m[6]), w = Math.sqrt(m[8] * m[8] + m[9] * m[9] + m[10] * m[10]);
      P.big[i] = Math.max(u, v, w); P.see[i] = Math.sqrt(u <= v && u <= w ? v * w : v <= w ? u * w : u * v);        // how much of the view it fills: a long thin rail counts for less than a crate
      for (let k = 0; k < 16; k++) D[o + k] = m[k]; for (let k = 0; k < 4; k++) D[o + 16 + k] = piece[2 + k];
    });
    // How far off each part can be seen. The main parts of one object all share the distance of its largest,
    // so a sign never turns up before the post it stands on
    const seen = P.see.slice(), touch = (i, j) => hypot(P.x[i] - P.x[j], P.z[i] - P.z[j], P.data[i * 20 + 13] - P.data[j * 20 + 13]) < (P.big[i] + P.big[j]) * 0.6 + 0.4, owned = new Uint8Array(n);
    for (const p of props) {
      let see = 0, big = 0; for (let i = p.from; i < p.to; i++) { see = Math.max(see, P.see[i]); big = Math.max(big, P.big[i]); owned[i] = 1; }
      for (let i = p.from; i < p.to; i++) if (P.big[i] > big * 0.3) seen[i] = see;
    }
    for (const k of W.ramps) for (let i = k.from; i < k.to; i++) { seen[i] = 3 * k.m; owned[i] = 1; }       // a ramp comes into view whole
    for (let i = 0; i < n; i++) if (!owned[i] && P.big[i] > 0.8 && P.see[i] < P.big[i] * 0.5) {      // posts and legs of everything else: long, thin and standing on the ground
      const d = P.data, o = i * 20, half = (Math.abs(d[o + 1]) + Math.abs(d[o + 5]) + Math.abs(d[o + 9])) / 2; if (d[o + 13] - half > terrain(P.x[i], P.z[i]) + 0.8) continue;
      for (let j = Math.max(0, i - 12); j < Math.min(n, i + 13); j++) if (!owned[j] && P.see[j] > seen[i] && touch(i, j)) seen[i] = Math.min(P.big[i], P.see[j]);
    }
    const sight = Math.min(430, THICK / W.haze), tuft = MESHES.indexOf('grass'), bloom = MESHES.indexOf('daisy');
    for (let i = 0; i < n; i++) { const s = seen[i] / 0.0135; P.data[i * 20 + 3] = P.reach[i] = clamp(s < 80 ? s : Math.max(80, seen[i] / 0.021), 20, P.kind[i] === tuft || P.kind[i] === bloom ? 64 : sight); }
  }
  // It is worked out a bit at a time into a spare set of batches, which is swapped in once it's all there, so no frame has to wait
  let stocking = null;
  function stock(x, z) { stocking = null; for (const _ of fill(x, z)); }
  function restock(x, z) {
    if (!stocking && hypot(x - R.stockedAt[0], z - R.stockedAt[1]) > (R.pack.n > 2e5 ? 8 : 11)) stocking = fill(x, z);
    if (!stocking) return false;
    const t = performance.now(); const most = R.pack.n > 2e5 ? 1.5 : 0.7; while (performance.now() - t < most) if (stocking.next().done) { stocking = null; break; }
    return true;
  }
  function* fill(x, z) {
    const P = R.pack, G = SLICES * 3 + 2, SMALL = SLICES * 2 + 1, K = MESHES.length, plain = MESHES.map(k => MESHES.indexOf(FAR[k])), counts = new Int32Array(G * K), leafy = MESHES.indexOf('leafy'), tuft = MESHES.indexOf('grass'), bloom = MESHES.indexOf('daisy'), palm = MESHES.indexOf('frond'), round = MESHES.indexOf('sphere'), less = MESHES.indexOf('sphereMid'), ok = MESHES.indexOf('sphereOk');
    P.slot2.fill(-1);
    for (let i = 0; i < P.n; i++) {
      if (i % 8192 === 8191) yield;
      const dx = P.x[i] - x, dz = P.z[i] - z, d = Math.sqrt(dx * dx + dz * dz), D = d * rough, big = P.big[i], see = P.see[i], kind = P.kind[i], green = kind === tuft || kind === bloom;
      P.group[i] = 255; if (P.gone[i] || d > P.reach[i] + 18) continue;       // loaded a little before it can be seen, so nothing pops up
      const small = d < 75 && (green || see < 0.24), way = small ? d < 24 : d < 45 || big > 12, g = (small ? SMALL : 0) + (way ? 0 : 1 + (d < 75 ? 0 : SLICES) + Math.floor((Math.atan2(dx, dz) / TAU + 1) * SLICES) % SLICES);
      P.group[i] = g; counts[(P.into2[i] = kind === leafy ? (D < 22 ? leafy : D < 46 && big > D * 0.026 ? leafy + 1 : D < 88 && big > D * 0.024 ? leafy + 2 : leafy + 3) : kind === tuft ? (D < 20 ? tuft : tuft + 1) : d >= 65 || (kind === palm && D > 20) || big < d * 0.028 || see < d * 0.015 ? plain[kind] : kind === round && big < D * 0.09 ? (big < D * 0.045 ? less : ok) : kind) * G + g]++;
    }
    const at = new Int32Array(G * K);
    MESHES.forEach((k, j) => {
      const b = R.spare[k]; let n = 0; b.cuts = [0];
      for (let g = 0; g < G; g++) { at[j * G + g] = n; n += counts[j * G + g]; b.cuts.push(Math.min(n, b.cap)); }
      b.n = Math.min(n, b.cap); b.close = b.cuts[SLICES + 1];
    });
    const into = MESHES.map(k => R.spare[k].data), room = MESHES.map(k => R.spare[k].cap);
    for (let i = 0; i < P.n; i++) {
      if (i % 8192 === 8191) yield;
      if (P.group[i] === 255) continue;
      const k = P.into2[i], n = at[k * G + P.group[i]]++; if (n >= room[k]) continue; P.slot2[i] = n;
      const to = into[k]; for (let a = n * 20, b = i * 20, e = b + 20; b < e; a++, b++) to[a] = P.data[b];
      if (P.gone[i]) to.fill(0, n * 20, n * 20 + 16);
    }
    for (const k of MESHES) if (R.spare[k].n) { R.spare[k].upload(); yield; }
    [R.still, R.spare] = [R.spare, R.still]; [P.slot, P.slot2] = [P.slot2, P.slot]; [P.into, P.into2] = [P.into2, P.into];
    R.stockedAt = [x, z];
  }
  // Hide one piece (while it's in the air) or move it, without reloading the rest
  function patch(i, m) {
    const P = R.pack; P.gone[i] = m ? 0 : 1; if (m) { P.data.set(m, i * 20); P.data[i * 20 + 3] = P.reach[i]; P.x[i] = m[12]; P.z[i] = m[14]; }
    if (stocking) stocking = fill(me.x, me.z);             // whatever was half loaded is now out of date
    if (P.slot[i] < 0) return;
    const b = R.still[MESHES[P.into[i]]], o = P.slot[i] * 20; for (let k = 0; k < 16; k++) b.data[o + k] = m ? P.data[i * 20 + k] : 0;
    gl.bindBuffer(gl.ARRAY_BUFFER, b.buf); gl.bufferSubData(gl.ARRAY_BUFFER, o * 4, b.data, o, 16);
  }
  // The pieces all round you are too close to sort by direction beforehand, so each picture takes only those it can see. VP: where it's taken from
  function inSight(b, k, VP, SMALL) {
    const D = b.data, out = R.close[k], O = out.data, cap = out.cap, P = [];
    for (const [a, s] of [[0, 1], [0, -1], [1, 1], [1, -1], [3, 0]]) { const p = [0, 1, 2, 3].map(j => (a === 3 ? 0 : VP[j * 4 + 3]) + (a === 3 ? VP[j * 4 + 3] : s * VP[j * 4 + a])), l = hypot(p[0], p[1], p[2]); P.push(p[0] / l, p[1] / l, p[2] / l, p[3] / l); }
    let n = 0;
    for (const g of [0, SMALL]) for (let i = b.cuts[g], e = b.cuts[g + 1]; i < e; i++) {
      const o = i * 20, x = D[o + 12], y = D[o + 13], z = D[o + 14], m = D[o] * D[o] + D[o + 1] * D[o + 1] + D[o + 2] * D[o + 2] + D[o + 4] * D[o + 4] + D[o + 5] * D[o + 5] + D[o + 6] * D[o + 6] + D[o + 8] * D[o + 8] + D[o + 9] * D[o + 9] + D[o + 10] * D[o + 10], q = -1.3 * Math.sqrt(m);
      if (P[0] * x + P[1] * y + P[2] * z + P[3] < q || P[4] * x + P[5] * y + P[6] * z + P[7] < q || P[16] * x + P[17] * y + P[18] * z + P[19] < q || P[8] * x + P[9] * y + P[10] * z + P[11] < q || P[12] * x + P[13] * y + P[14] * z + P[15] < q) continue;
      if (n === cap) return false; for (let j = 0, t = n++ * 20; j < 20; j++) O[t + j] = D[o + j];
    }
    out.n = n; out.upload(); out.draw(); return true;
  }
  function drawStill(yaw, halfWidth, far, VP) {           // near things first, then far ones, so what's hidden costs little
    const off = i => { const a = (i + 0.5) / SLICES * TAU - yaw; return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) - halfWidth - Math.PI / SLICES; };
    const seen = [true]; for (let i = 0; i < SLICES * 2; i++) seen.push(off(i % SLICES) < (i < SLICES ? 0.7 : 0.42)); seen.push(true); for (let i = 0; i < SLICES; i++) seen.push(off(i) < 0.7);
    for (let i = 0; i < seen.length; i++) if ((i > SLICES && i <= SLICES * 2) !== far) seen[i] = false;
    for (const k of MESHES) {
      const b = R.still[k]; if (!b.n) continue;
      const S = SLICES * 2 + 1, some = !far && VP && b.cuts[1] + b.cuts[S + 1] - b.cuts[S] > 12 && inSight(b, k, VP, S); if (!far) seen[0] = seen[S] = !some;
      for (let i = 0; i < seen.length; i++) if (seen[i]) { let e = i; while (seen[e + 1]) e++; b.range(b.cuts[i], b.cuts[e + 1]); i = e; }
    }
  }

  // The words on the monument: the title, and whatever was typed on the menu
  function paintSign(query) {
    const c = document.createElement('canvas'); c.width = 2048; c.height = 640;
    const g = c.getContext('2d'); g.textBaseline = 'middle';
    g.font = '600 150px "Segoe UI", system-ui, sans-serif'; g.textAlign = 'center'; g.fillStyle = '#c4deff';
    g.lineJoin = 'round'; g.lineWidth = 22; g.strokeStyle = '#16243d';
    g.strokeText("Grimsby's Finest Search Engine", 1024, 150, 1960); g.fillText("Grimsby's Finest Search Engine", 1024, 150, 1960);
    g.strokeStyle = '#68758a'; g.lineWidth = 13; g.lineCap = 'round';
    g.beginPath(); g.arc(165, 490, 40, 0, TAU); g.moveTo(195, 520); g.lineTo(225, 550); g.stroke();
    g.font = '110px "Segoe UI", system-ui, sans-serif'; g.textAlign = 'left'; g.fillStyle = '#1c2636';
    g.fillText(query, 290, 495, 1620);
    gl.bindTexture(gl.TEXTURE_2D, R.signTex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  function lightMatrix(cx, cz) {
    const yaw = Math.atan2(W.sun[0], W.sun[2]), pitch = -Math.asin(W.sun[1]), half = 46;
    const v = rigidInverse(trs(0, 0, 0, yaw, pitch));
    const step = half * 2 / SHADOW;                 // move in whole texels so edges don't shimmer
    const lx = Math.round((v[0] * cx + v[8] * cz) / step) * step, ly = Math.round((v[1] * cx + v[9] * cz) / step) * step, lz = v[2] * cx + v[10] * cz;
    v[12] = -lx; v[13] = -ly; v[14] = -lz;
    return mul(new Float32Array([1 / half, 0, 0, 0, 0, 1 / half, 0, 0, 0, 0, -1 / 130, 0, 0, 0, 0, 1]), v);
  }

  /* ================= Sound, all synthesised ================= */
  let ac = null, out = null, noise = null, hum = null, engine = null, skid = null, muted = false;
  function initAudio() {
    if (ac) { ac.resume(); return; }
    try {
      ac = new AudioContext(); out = ac.createGain(); out.gain.value = muted ? 0 : config.volume; out.connect(ac.destination);
      noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const o = ac.createOscillator(), o2 = ac.createOscillator(), f = ac.createBiquadFilter(); hum = ac.createGain();
      o.type = o2.type = 'sawtooth'; o.frequency.value = 92; o2.frequency.value = 94.5; f.type = 'lowpass'; f.frequency.value = 420; hum.gain.value = 0;
      o.connect(f); o2.connect(f); f.connect(hum); hum.connect(out); o.start(); o2.start();
      const e1 = ac.createOscillator(), e2 = ac.createOscillator(), ef = ac.createBiquadFilter(), g = ac.createGain();     // small-block V8, roughly
      e1.type = 'sawtooth'; e2.type = 'square'; ef.type = 'lowpass'; g.gain.value = 0;
      e1.connect(ef); e2.connect(ef); ef.connect(g); g.connect(out); e1.start(); e2.start();
      const w = ac.createOscillator(), wg = ac.createGain(); wg.gain.value = 0; w.connect(wg); wg.connect(out); w.start();      // turbo whistle or blower whine
      const n = ac.createBufferSource(), nf = ac.createBiquadFilter(); skid = ac.createGain();
      n.buffer = noise; n.loop = true; nf.type = 'bandpass'; nf.frequency.value = 1300; skid.gain.value = 0; skid.tone = nf.frequency;
      n.connect(nf); nf.connect(skid); skid.connect(out); n.start();
      const jf = ac.createBiquadFilter(), jet = ac.createGain(); jf.type = 'bandpass'; jf.frequency.value = 3400; jf.Q.value = 0.6; jet.gain.value = 0; n.connect(jf); jf.connect(jet); jet.connect(out);        // the hiss of the bottle
      engine = { e1, e2, ef, g, w, wg, jet };
    } catch { ac = null; }
  }
  function hiss(freq, to, time, gain, type = 'lowpass', delay = 0) {
    if (!ac) return;
    const t = ac.currentTime + delay, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noise; f.type = type; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(to, t + time);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + time);
    s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * 0.4, time);
  }
  function tone(type, from, to, time, gain, delay = 0) {
    if (!ac) return;
    const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + time);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + time);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + time);
  }
  const sound = {
    shot() { hiss(7000, 160, 0.55, 1); tone('sine', 170, 38, 0.3, 0.9); hiss(1200, 200, 1.1, 0.18, 'lowpass', 0.12); },
    gun([a, b, l, g]) { hiss(a, 160, l, g); tone('sine', b, 38, l * 0.55 + 0.04, 0.85 * g); },
    medal(n) { const f = [784, 880, 988, 1175][n]; tone('triangle', f, f, 0.32, 0.17); tone('sine', f * 2.01, f * 2, 0.45, 0.1, 0.02); tone('triangle', f * 1.5, f * 1.5, 0.4, 0.13, 0.08); if (n > 2) tone('triangle', f * 2, f * 2, 0.5, 0.12, 0.16); hiss(6000, 4000, 0.04, 0.12, 'bandpass'); },
    // Something else's reload, fainter the further off it is
    distant(d, k) { const g = clamp(6 / d, 0, 0.5); if (g > 0.12) { hiss(k ? 2700 : 1500, k ? 1300 : 2600, 0.06, g, 'bandpass'); tone('square', k ? 220 : 160, 110, 0.03, g * 0.2); } },
    // The clicks and clacks of working a gun, one at a time, so that each lands with what you see
    part(k) {
      const n = (f, to, t, g) => hiss(f, to, t, g, 'bandpass');
      if (k === 'back') { n(1500, 2900, 0.07, 0.5); tone('square', 170, 110, 0.03, 0.1); } else if (k === 'home') { n(2900, 1300, 0.06, 0.6); tone('square', 230, 120, 0.04, 0.14); } else if (k === 'lock') n(3800, 2600, 0.03, 0.45);
      else if (k === 'out') { n(2400, 1500, 0.05, 0.45); n(700, 1800, 0.12, 0.15); } else if (k === 'in') { n(1900, 1100, 0.06, 0.55); tone('sine', 180, 90, 0.06, 0.3); } else if (k === 'slam') { n(1300, 500, 0.08, 0.6); tone('sine', 150, 60, 0.09, 0.4); }
      else if (k === 'shell') { n(2200, 1500, 0.045, 0.4); tone('sine', 260, 150, 0.04, 0.18); } else if (k === 'ping') { tone('sine', 2960, 2930, 0.7, 0.2); tone('sine', 4470, 4440, 0.45, 0.11); tone('triangle', 6900, 6800, 0.16, 0.06); n(4200, 3000, 0.04, 0.3); } else if (k === 'ratchet') for (let i = 0; i < 7; i++) hiss(3600, 3000, 0.018, 0.22, 'bandpass', i * 0.026 * (1 + i * 0.12)); else if (k === 'tink') { const f = rand(2600, 3800); tone('sine', f, f * 0.97, 0.09, 0.035); } else n(700, 1500, 0.1, 0.18);
    },
    hop() { hiss(500, 2400, 0.2, 0.4, 'bandpass'); tone('sine', 150, 330, 0.13, 0.16); },
    climb() { hiss(700, 300, 0.09, 0.6); hiss(1500, 600, 0.24, 0.22, 'bandpass', 0.08); },
    slide() { hiss(2600, 500, 0.6, 0.45, 'bandpass'); hiss(700, 200, 0.35, 0.4); },
    baa(g) { for (let i = 0; i < 7; i++) tone('sawtooth', i % 2 ? 205 : 245, i % 2 ? 190 : 225, 0.1, 0.22 * g, i * 0.085); },
    twirl() { for (const t of [0, 0.13, 0.26]) hiss(700, 1900, 0.11, 0.14, 'bandpass', t); },
    hit(k) { tone('triangle', k > 1 ? 1250 : k ? 2300 : 1700, k > 1 ? 520 : k ? 1900 : 1300, k > 1 ? 0.11 : 0.045, k > 1 ? 0.3 : 0.18); hiss(5200, 3000, 0.03, 0.12, 'bandpass'); },
    scope() { hiss(4500, 6500, 0.09, 0.07, 'bandpass'); },
    empty() { hiss(3500, 3000, 0.03, 0.3, 'bandpass'); },
    quick() { tone('triangle', 1320, 1320, 0.25, 0.3); tone('triangle', 1980, 1980, 0.35, 0.25, 0.06); },
    squawk(gain) { const f = rand(500, 760); tone('sawtooth', f, f * 0.45, 0.22, 0.2 * gain); tone('square', f * 1.5, f * 0.8, 0.12, 0.08 * gain, 0.05); },
    flump(gain) { hiss(900, 120, 0.2, 0.5 * gain); },
    saber() { hiss(700, 2800, 0.25, 0.22, 'bandpass'); tone('sawtooth', 130, 260, 0.2, 0.12); },
    till() { tone('square', 1320, 1320, 0.05, 0.08); tone('triangle', 1760, 1760, 0.3, 0.16, 0.06); hiss(5200, 3000, 0.06, 0.25, 'bandpass'); },
    chest() { tone('sawtooth', 70, 130, 0.4, 0.12); hiss(900, 2400, 0.35, 0.2, 'bandpass'); hiss(400, 150, 0.12, 0.6, 'lowpass', 0.02); },
    tick(k) { tone('square', 500 + k * 500, 480 + k * 500, 0.03, 0.09); },
    prize(n) { [0, 4, 7, 12, 16].slice(0, n + 1).forEach((q, i) => tone('triangle', 392 * 2 ** (q / 12), 392 * 2 ** (q / 12), 0.35 + n * 0.12, 0.2, i * 0.08)); if (n > 2) hiss(6000, 9000, 0.9, 0.12, 'bandpass', 0.1); },
    catch() { tone('sine', 320, 160, 0.1, 0.3); hiss(1500, 700, 0.06, 0.3, 'bandpass'); },
    slice() { hiss(5200, 700, 0.22, 0.5, 'bandpass'); tone('sawtooth', 420, 90, 0.18, 0.18); },
    growl(g) { tone('sawtooth', 95, 48, 0.55, 0.4 * g); hiss(420, 140, 0.5, 0.45 * g); },
    yip() { tone('triangle', 900, 1500, 0.09, 0.25); tone('triangle', 1300, 600, 0.14, 0.2, 0.1); },
    hoot() { tone('sine', 420, 340, 0.22, 0.28); tone('sine', 400, 300, 0.3, 0.24, 0.28); },
    aim() { tone('sine', 700, 1100, 0.5, 0.07); },
    lock() { tone('square', 1500, 1500, 0.07, 0.1); tone('square', 1500, 1500, 0.07, 0.1, 0.11); },
    crack(g) { hiss(9000, 500, 0.25, 0.8 * g); tone('sine', 240, 60, 0.15, 0.4 * g); },
    door() { hiss(420, 120, 0.12, 0.8); hiss(2400, 1500, 0.04, 0.25, 'bandpass'); },
    pop() { hiss(2200, 500, 0.1, 0.6, 'bandpass'); tone('sine', 120, 260, 0.14, 0.4); },
    crash(g) { hiss(2600, 200, 0.28, 0.7 * g); tone('square', 110, 45, 0.18, 0.3 * g); },
    horn() { for (const f of [58, 87, 116]) tone('sawtooth', f, f * 0.94, 1.5, 0.2); hiss(300, 90, 1.4, 0.3); },
    stomp() { tone('sine', 75, 24, 0.6, 1); hiss(500, 70, 0.5, 0.9); },
    snap(g) { for (let i = 0; i < 3; i++) hiss(3200 - i * 700, 500, 0.07, 0.6 * g, 'bandpass', i * rand(0.03, 0.07)); tone('sawtooth', 130, 40, 0.16, 0.2 * g); },       // timber
    clank() { tone('square', rand(280, 420), 160, 0.06, 0.1); hiss(3500, 1500, 0.05, 0.2, 'bandpass'); },
    shift() { for (let i = 0; i < 6; i++) { hiss(rand(1500, 3500), 700, 0.09, 0.4, 'bandpass', i * 0.19); tone('sawtooth', 90 + i * 28, 130 + i * 28, 0.16, 0.14, i * 0.19); } },
    hook() { hiss(5200, 1200, 0.16, 0.45, 'bandpass'); tone('triangle', 420, 900, 0.14, 0.18); },
    stick() { tone('square', 900, 500, 0.05, 0.16); hiss(2600, 500, 0.12, 0.35, 'bandpass'); hiss(700, 1900, 0.5, 0.16, 'bandpass', 0.04); },
    boom(g) { hiss(900, 40, 1.6, 1.3 * g); hiss(4000, 200, 0.35, 0.8 * g); tone('sine', 85, 18, 1.3, 1.2 * g); for (let i = 0; i < 5; i++) hiss(2600 - i * 300, 900, 0.09, 0.3 * g, 'bandpass', 0.35 + i * 0.11); },
    nitrous() { hiss(900, 6500, 0.22, 0.55, 'bandpass'); tone('sine', 70, 38, 0.3, 0.35); },
    dump(g, n) { hiss(5200, 1500, 0.28, 0.4 * g, 'bandpass'); for (let i = 0; i < n; i++) hiss(3000 - i * 260, 1200, 0.045, 0.32 * g * (1 - i / n * 0.6), 'bandpass', 0.05 + i * 0.055); },        // blow-off valve, with n flutters after it
    bang(g) { hiss(2600, 180, 0.09, 0.8 * g); tone('square', 150, 45, 0.08, 0.22 * g); hiss(700, 200, 0.16, 0.35 * g, 'lowpass', 0.02); },
    rattle(g) { for (let i = 0; i < 9; i++) hiss(6200, 5200, 0.025, 0.22 * g, 'bandpass', i * 0.036); },
    croak(g) { for (let i = 0; i < 5; i++) tone('sawtooth', 150 + i * 6, 105, 0.045, 0.24 * g, i * 0.05); },
    whine(g) { tone('sawtooth', 620, 760, 0.35, 0.06 * g); },
    click(g) { for (let i = 0; i < 4; i++) hiss(2400 - i * 250, 900, 0.03, 0.3 * g, 'bandpass', i * 0.05); },
    honk() { for (const f of [392, 494]) tone('sawtooth', f, f * 0.995, 0.35, 0.12); },
    trick() { [660, 880, 1320].forEach((f, i) => tone('triangle', f, f, 0.18, 0.2, i * 0.07)); },
    light() { hiss(5200, 3000, 0.05, 0.4, 'bandpass'); hiss(3000, 900, 0.35, 0.16, 'bandpass', 0.09); },
    cough() { for (const t of [0, 0.17, 0.3]) { hiss(1100, 350, 0.12, 0.45, 'bandpass', t); tone('sawtooth', 150, 85, 0.1, 0.13, t); } },
    gulp() { for (const t of [0.15, 0.4, 0.65]) tone('sine', 170, 330, 0.11, 0.3, t); },
    burp() { tone('sawtooth', 95, 62, 0.5, 0.25); tone('square', 71, 50, 0.45, 0.1, 0.03); },
    hurt() { tone('square', 150, 70, 0.16, 0.25); },
    wave() { [392, 523, 659].forEach((f, i) => tone('triangle', f, f, 0.3, 0.22, i * 0.12)); }
  };

  /* ================= Game state ================= */
  const ENDINGS = ['how to apologise to a penguin', 'can penguins hold a grudge', 'nearest exit from an igloo'];
  let mode = 'menu';           // menu, loading, playing, paused, dead
  let chests = [], nearChest = null, loot = [], shells = [], rings = [], fields = [], nearLoot = null, me, car, cars = [], tracks, gun, saber, foes, balls, bits, corpses, trails, wave, stats, clock = 0, flash = 0, shake = 0;
  const keys = new Set();

  const makeCar = o => { const y = terrain(o.x, o.z); return { kit: kitAt(o.id, o.x, o.z), x0: Math.abs(o.x * 3.7 + o.z), ...o, y, hp: MODELS[o.id].hp * config.carHealth, fuse: 0, vx: 0, vy: 0, vz: 0, pitch: 0, roll: 0, lean: 0, steer: 0, wheel: 0, flip: 0, flipTo: 0, pop: 0, spun: 0, boost: 0, nos: 1, nosAt: -9, juice: 0, dry: false, gear: 0, revs: 0.22, bangs: 0, bangAt: 0, flameAt: -9,
    ground: true, trickAt: -9, hitAt: -9, gas: 0, brake: false, sliding: 0, drift: 0, lock: 0, yawV: 0, push: 0, trail: 0, marks: {}, load: 1, sag: 0, dive: 0, diveV: 0, leanV: 0, camY: y, tar: onRoad(o.x, o.z) ? 1 : 0 }; };
  // Tarmac under this spot? The whole city's paved, bar the grass in its parks
  const onRoad = (x, z) => W.city ? !W.parks.some(p => Math.abs(x - p.x) < p.r && Math.abs(z - p.z) < p.r) : W.roads.gap(x, z) < ROAD + 0.4;
  // Stand the chests up, shuffling any that would be inside something to the nearest clear spot (on the same floor)
  function placeChests() {
    return W.loot.map(o => {
      const y = (x, z) => o.pad ? o.pad.y + o.level * STOREY : terrain(x, z);
      for (let i = 0; i < 60; i++) {
        const l = 0.62 * Math.sqrt(i), x = o.x + Math.cos(i * 2.4) * l, z = o.z + Math.sin(i * 2.4) * l;
        if (o.pad && (Math.abs(x - o.pad.x) > o.pad.ex - 1.2 || Math.abs(z - o.pad.z) > o.pad.ez - 1.2 || floorAt(x, z, y() + 0.1) < y() - 0.3)) continue;
        if ([[0, 0], [0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8]].every(([a, b]) => !blocked(x + a, y(x, z) + 0.5, z + b))) return newChest(x, z, o.golden, y(x, z));
      }
    }).filter(Boolean);
  }
  function reset() {
    if (props.some(p => p.hit)) { build(); packScenery(); stock(W.start.x, W.start.z); }        // stand everything back up
    me = { x: W.start.x, y: terrain(W.start.x, W.start.z), z: W.start.z, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, hp: 100, hurtAt: -9, ground: true, step: 0, kick: 0, swayX: 0, swayY: 0, driving: false, lookAt: -9, turnX: 0, turnY: 0, spin: 0, bank: 0, wide: 0, eyeY: terrain(W.start.x, W.start.z), dip: 0, dipV: 0, slide: 0, slideAt: -9, slideWant: -9, jumpWant: -9, hops: 1, wall: null, wallAt: -9, wallOff: null, climb: null, lean: 0, sdx: 0, sdz: 0, low: 0, lagX: 0, lagY: 0,
      hooks: HOOK.charges, on: {}, cash: 0, safe: -9, fxAt: -9, cigs: 5, drinks: 2, cig: 0, cough: 0, drunk: 0, sip: 0 };
    wrecks = []; flares = []; hook = null;
    loot = []; nearChest = null;
    cars = W.cars.map(o => makeCar(o)); car = cars[0]; tracks = [];
    gun = { cls: 'Sniper', bolt: 0, reload: 0, todo: [], scope: 0, want: false, mustRelease: false, upAt: -9, trigger: false, draw: 0, spin: 0, wheel: false, wx: 0, wy: 0, hiss: 0 };
    me.arms = { Sniper: { id: 'bolt', ammo: config.magazine, spare: Infinity }, Thrown: { id: 'saber' } };
    chests = placeChests(); openShops(); spells = []; via = null; shells = []; rings = []; fields = []; nearLoot = null;
    saber = { state: 'held', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, spin: 0, cut: new Set() };
    foes = []; balls = []; bits = []; corpses = []; trails = []; bursts = []; $.aura.style.opacity = 0; aura = 0;
    wave = { n: 0, queue: [], next: 0, rest: 2.2, soon: 0 }; Object.assign(hunt, { wait: 0, calm: 0, lonely: false, peace: -9 });
    stats = { score: 0, kills: 0, quick: 0, combo: 0, comboAt: -9, start: clock, shots: 0, medals: {}, multi: 0, multiAt: -9, multiDone: 0, clean: 0, heads: 0, road: 0, roadAt: -9, hit: false, pageKills: 0 }; blow = null;
    keys.clear(); flash = shake = 0;
    $.pops.textContent = $.splats.textContent = $.medals.textContent = '';
    if (W.lab) { me.cash = Infinity; me.cigs = me.drinks = 99; for (const o of [...W.lab.posts, ...W.lab.powers]) { o.is = null; o.wait = 0; } }
    banner(`Searching for "${W.query}"`, W.lab ? 'Test map' : W.B.title);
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
    const [name, , points, metal] = MEDALS[id], bonus = earn(points), row = $.medals; stats.medals[id] = (stats.medals[id] || 0) + 1;
    const old = [...row.children].find(e => e.dataset.id === id || (instead && e.dataset.set === instead)); if (old) old.remove();       // a bigger multikill takes the smaller one's place
    const d = document.createElement('div'), small = document.createElement('small'); d.dataset.id = id; d.dataset.set = instead || ''; d.innerHTML = badge(id); d.append(name); small.textContent = `+${bonus}`; d.append(small); row.append(d);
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
    if (foot && f.aim > 0) medal('sniper'); else if (foot && !T.roam && (f.wind > 0 || f.slide > 0 || f.dive > 0 || f.fuse > 0 || (f.atk > 0 && f.atk < BLOW) || (T.body !== 'owl' && f.air > 0))) medal('buzz'); else if (foot && f.load > 0) medal('caught');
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

  /* ---------- Loose snow, feathers and sparks ---------- */
  function puff(x, y, z, n, speed, color = W.dust, glow = 0, size = 0.09) {
    for (let i = 0; i < n && bits.length < 600; i++) {
      const a = rand(0, TAU), u = rand(-0.4, 1), v = speed * rand(0.3, 1);
      bits.push({ x, y, z, vx: Math.cos(a) * v, vy: u * v + 1.5, vz: Math.sin(a) * v, r: size * rand(0.5, 1.3), t: 0, life: rand(0.5, 1.2), color, glow });
    }
  }

  /* ---------- Penguins ---------- */
  // Somewhere fair to arrive: a nearby igloo, or straight up out of the snow
  function arrival() {
    const doors = igloos.filter(o => { const d = hypot(o.x - me.x, o.z - me.z); return d > 38 && d < 95; });
    if (doors.length && Math.random() < 0.6) return pick(doors);
    const moving = hypot(me.vx, me.vz) > 8 && (me.driving || Math.random() < 0.6), ahead = Math.atan2(me.vz, me.vx);
    for (let t = 0; t < 30; t++) {
      const a = moving ? ahead + rand(-0.9, 0.9) : rand(0, TAU), d = me.driving && moving ? rand(65, 110) : rand(42, 80), x = me.x + Math.cos(a) * d, z = me.z + Math.sin(a) * d;
      if (hypot(x, z) < W.arena - 5 && !blocked(x, terrain(x, z) + 0.5, z)) return { x, z };
    }
    return doors[0] || { x: me.x * 0.5, z: me.z * 0.5 + (me.z > 0 ? -40 : 40) };
  }
  // Animals arrive in herds, which wander about together until one of them spots you
  const herdAt = o => ({ x: o.x, z: o.z, gx: o.x, gz: o.z, rest: rand(0, 2), t: -1, moved: -9, hunt: -9, tired: -9, aimAt: 0 });
  const hunt = { wait: 0, calm: 0, lonely: false, peace: -9 };
  const sightOf = T => config.sight * (T.boss ? 42 : { fox: 55, seal: 50, lob: 32 }[T.kind] || (T.body === 'owl' ? 36 : 26));
  function lockOn(f, T = TYPES[f.type]) {
    if (f.on || T.roam || f.turned > 0 || me.on.camo > 0 || W.lab) return;
    f.on = true; f.lostAt = clock; f.cool = Math.max(f.cool, rand(0.4, 1.1));
    if (clock - (me.heardAt ?? -9) > 0.35) { me.heardAt = clock; cry(T, 0.7); }
  }
  const dxOf = f => me.x - f.x, dzOf = f => me.z - f.z;
  // Decides whether this one is hunting you or minding its own business
  function track(f, T, d) {
    if (W.lab) return;
    if (me.on.camo > 0) { f.on = false; return; }
    const sight = sightOf(T);
    if (!f.on) {
      if (d < sight) { lockOn(f, T); for (const g of foes) if (g.herd === f.herd && !g.on && hypot(g.x - f.x, g.z - f.z) < 7) lockOn(g); }
      return;
    }
    const busy = f.fuse > 0 || f.slide > 0 || f.dive > 0 || (f.air > 0 && T.body !== 'owl');
    // Out of sight counts for a lot: past half their range, a building between you is as good as distance
    if (d > sight * 0.5 && !(clock < f.lookAt)) { f.lookAt = clock + 0.3; const v = [dxOf(f), me.y - f.y, dzOf(f)], l = hypot(...v) || 1; f.unseen = rayWorld([f.x, f.y + 1.1, f.z], v.map(q => q / l), l) < l - 1; }
    if ((d < sight + config.escape && !(f.unseen && d > sight * 0.5)) || clock < (f.grudge || 0)) f.lostAt = clock;
    else if (!busy && clock - f.lostAt > config.forget) {  // you got away: they settle down where they are
      f.on = f.locked = false; f.aim = f.wind = 0; f.herd.tired = clock + 14; hunt.calm = Math.min(hunt.calm, -2); if (!foes.some(g => g.on)) hunt.peace = clock + 7;        // and don't pick the trail straight back up
      if (hypot(f.herd.x - f.x, f.herd.z - f.z) > 15) Object.assign(f.herd, { x: f.x, z: f.z, gx: f.x, gz: f.z, rest: rand(1, 3) });
    }
  }
  // Round the block: when buildings are in the way, make for whichever street corner is on the way there. Null for straight ahead.
  function streets(f, tx, tz) {
    const E = W.city.every, H = W.city.half + 0.5, go = (x, z) => { const l = hypot(x - f.x, z - f.z) || 1; return [(x - f.x) / l, (z - f.z) / l, l]; };
    if (!(clock < f.mapAt)) {
      f.mapAt = clock + rand(0.35, 0.6); f.map = null;
      const [dx, dz, l] = go(tx, tz), far = Math.min(l, 45);
      f.hid = rayWorld([f.x, f.y + 1.2, f.z], [dx, 0, dz], far) < far - 0.8;
      if (f.hid && l > 34) {
        const X = Math.round(f.x / E), Z = Math.round(f.z / E), ox = f.x - X * E, oz = f.z - Z * E, inX = Math.abs(ox) < H, inZ = Math.abs(oz) < H, u = Math.sign(ox) || 1, v = Math.sign(oz) || 1;
        if (!inX && !inZ) f.map = Math.abs(ox) < Math.abs(oz) ? [X * E, f.z] : [f.x, Z * E];              // out of the yard and on to the nearest street
        else {
          const ways = inX && inZ ? [[X + 1, Z], [X - 1, Z], [X, Z + 1], [X, Z - 1]] : inX ? [[X, Z], [X, Z + v]] : [[X, Z], [X + u, Z]]; let best = 1e9;
          for (const [i, j] of ways) { const x = i * E, z = j * E, c = hypot(x - f.x, z - f.z) + Math.abs(x - tx) + Math.abs(z - tz) + (hypot(x, z) > W.arena - 6 ? 200 : 0) + (i !== X ? 0 : Math.sin(f.phase0 || 0)); if (c < best) { best = c; f.map = [x, z]; } }
        }
      }
    }
    return f.map ? go(...f.map) : null;
  }
  /* Keeps you under threat. Herds still roam, spot you for themselves and lose you if you get away. But when too few are
     after you, the nearest herd picks up your trail and comes looking. After a clean getaway you're owed a few seconds' peace. */
  function direct(dt) {
    if ((hunt.wait -= dt) > 0 || me.on.camo > 0) return; hunt.wait = 0.5;
    let after = 0, near = 0, total = 0; const herds = new Map(), v = hypot(me.vx, me.vz), go = me.driving ? [car.vx, car.vz] : [me.vx, me.vz], pace = hypot(...go) || 1;
    for (const f of foes) {
      const T = TYPES[f.type]; if (T.roam || f.turned > 0) continue;
      const dx = f.x - me.x, dz = f.z - me.z, d = hypot(dx, dz); total++; if (d < 75) near++;
      if (f.on ? d < 60 : clock < f.herd.hunt && d < (W.city ? 60 : 80)) { after++; continue; }
      if (f.on || isSniper(f.type) || clock < f.herd.hunt || clock < f.herd.tired) continue;
      const cost = d - (pace > 6 ? 30 * (dx * go[0] + dz * go[1]) / (d || 1) / pace : 0); if (d < 175 && !(herds.get(f.herd) <= cost)) herds.set(f.herd, cost);       // ones up ahead first
    }
    hunt.lonely = near < 7;
    const want = Math.min(total, Math.round((3 + Math.min(5, wave.n * 0.6)) * config.pressure));
    if (after >= want) { hunt.calm = 0; return; }
    if ((hunt.calm += 0.5) < (after ? 1.5 : 3.5) / Math.max(0.2, config.pressure)) return;
    const next = [...herds].sort((a, b) => a[1] - b[1])[0]; if (!next) return;
    next[0].hunt = clock + (W.city ? 18 : 11); next[0].aimAt = 0; hunt.calm = 0;
  }
  function wander(h, dt) {
    if (h.t === clock || W.lab) return;                             // once a frame, whoever asks first
    h.t = clock; const hunting = clock < h.hunt;
    const x = h.gx - h.x, z = h.gz - h.z, l = hypot(x, z);
    if (l > 1 && !(hunting && !W.city && clock > h.aimAt)) { const v = (hunting ? 12 : 2.4) * dt; h.x += x / l * Math.min(l, v); h.z += z / l * Math.min(l, v); return; }
    if (!hunting && (h.rest -= dt) > 0) return;
    h.aimAt = clock + 0.7;
    // Mostly anywhere nearby, sometimes over towards you. The last few of a round come looking.
    const few = !wave.queue.length && foes.length < 9, near = hunting || few || Math.random() < 0.35, a = rand(0, TAU), q = hunting ? rand(0, 8) : near ? rand(10, few ? 22 : 45) : rand(20, 55);
    const lead = hunting ? 2 : 0, by = me.driving ? car : me;                  // hunters head you off rather than follow you round
    let gx = (near ? me.x + by.vx * lead : h.x) + Math.cos(a) * q, gz = (near ? me.z + by.vz * lead : h.z) + Math.sin(a) * q; const out = hypot(gx, gz) / (W.arena - 12);
    if (out > 1) { gx /= out; gz /= out; }
    if (W.city) {                                          // herds keep to the streets, a block at a time
      const E = W.city.every, X = Math.round(h.x / E), Z = Math.round(h.z / E), inX = Math.abs(h.x - X * E) < 3, inZ = Math.abs(h.z - Z * E) < 3;
      if (inX && (!inZ || Math.abs(gz - h.z) > Math.abs(gx - h.x))) { gx = X * E; gz = (gz > h.z ? Math.floor(h.z / E + 1.1) : Math.ceil(h.z / E - 1.1)) * E; }
      else if (inZ) { gz = Z * E; gx = (gx > h.x ? Math.floor(h.x / E + 1.1) : Math.ceil(h.x / E - 1.1)) * E; }
      else if (Math.abs(h.x - X * E) < Math.abs(h.z - Z * E)) { gx = X * E; gz = h.z; } else { gx = h.x; gz = Z * E; }
      if (hypot(gx, gz) > W.arena - 8) { gx = X * E; gz = Z * E; }
      h.gx = gx; h.gz = gz; h.rest = few || hunting ? 0 : rand(0, 1.5); return;
    }
    h.gx = gx; h.gz = gz; h.rest = few ? 0.5 : rand(1.5, 6);
  }
  const isSniper = type => TYPES[type].kind === 'fox', sniping = () => foes.reduce((n, f) => n + isSniper(f.type), 0);
  function spawn(type, home = arrival(), herd = herdAt(home)) {
    // Never more than a couple of snipers: any others are swapped for something ordinary, so rounds stay the same size
    if (!W.lab && isSniper(type) && sniping() >= config.snipers) type = pick(W.species.filter(o => !isSniper(o.id) && !o.few && !FEW[o.id] && o.from <= Math.max(1, wave.n))).id;
    const T = TYPES[type];
    const f = { type, herd, on: false, x: home.x + rand(-1.6, 1.6), z: home.z + rand(-1.6, 1.6), y: 0, hp: T.hp, scale: T.scale, yaw: rand(0, TAU), speed: T.speed * (T.body === 'owl' ? 1 : (T.boss ? 1.25 : 1.4) * config.enemyPace) * rand(0.85, 1.15) * (1 + Math.min(10, wave.n) * 0.03),
      phase: rand(0, TAU), hurt: 0, slide: 0, phase0: T.body === 'owl' ? undefined : rand(0, TAU), cool: T.boss ? 1.5 : rand(2, 4), callAt: 0, aim: 0, ax: 0, ay: 0, az: 0, dive: 0, wind: 0, air: 0, rise: 0, hopV: 0, fuse: 0, dodge: 0, side: 1, peck: 0, atk: 0, load: 0, loadFor: 1, jobs: 0, grab: 0, flap: 0, dx: 0, dz: 0, lx: 0, lz: 0 };
    for (let t = 0; t < 8 && blocked(f.x, terrain(f.x, f.z) + 0.6, f.z); t++) { f.x = home.x + rand(-1.6, 1.6); f.z = home.z + rand(-1.6, 1.6); }
    if (T.body === 'owl') f.air = 13;
    f.y = terrain(f.x, f.z) + f.air;
    foes.push(f);
    puff(f.x, f.y + 0.3, f.z, 14, 3);
  }

  function nextWave() {
    if (wave.n && !stats.hit && stats.kills > stats.pageKills + 9) medal('flawless'); stats.hit = false; stats.pageKills = stats.kills;
    const q = W.round(++wave.n), n = q.list.length;
    wave.queue = q.list; wave.next = 0; wave.gap = q.gap;
    if (wave.n > 1) { me.cigs += 2; me.drinks++; pop('Two smokes and a drink, on the house'); }
    banner(`Page ${wave.n}`, `About ${n} results (${q.seconds} seconds)${q.note ? '. ' + q.note : ''}`);
    sound.wave();
    if (wave.n > 1 && Math.random() < 0.7) deliver();
    for (const id of W.roam(wave.n)) if (foes.filter(f => TYPES[f.type].roam).length < 3) arrive(id);
  }
  // A car falls out of the sky, somewhere ahead of you
  function deliver(id = rollCar(Math.random, cars, 'drop')) {
    for (let t = 0; t < 40; t++) {
      const a = -me.yaw - Math.PI / 2 + rand(-0.9, 0.9) * (1 + t / 12), d = rand(18, 45), x = me.x + Math.cos(a) * d, z = me.z + Math.sin(a) * d;
      if (hypot(x, z) > W.arena - 8 || around(x, z).some(s => hypot(Math.max(0, Math.abs(s.x - x) - (s.hx || s.r)), Math.max(0, Math.abs(s.z - z) - (s.hz || s.r))) < 3.2) || cars.some(o => hypot(o.x - x, o.z - z) < 6)) continue;
      const c = Object.assign(makeCar(painted({ id, x, z, yaw: rand(0, TAU), paint: pick(PAINTS) })), { ground: false, vy: -4, dropped: true }); c.y = c.camY = terrain(x, z) + 45;
      cars.push(c); pop(`Free delivery: ${MODELS[id].name} (${CAR_TIERS[MODELS[id].tier].name})`, 'gold'); sound.honk();
      if (cars.length > 34) { let far = null; for (const o of cars) if (o !== car && (!far || hypot(o.x - me.x, o.z - me.z) > hypot(far.x - me.x, far.z - me.z))) far = o; cars.splice(cars.indexOf(far), 1); }
      return c;
    }
  }
  // A giant wanders in from somewhere far off
  function arrive(id) {
    spawn(id);
    const f = foes[foes.length - 1], T = TYPES[id];
    for (let t = 0; t < 60; t++) {
      const a = rand(0, TAU), d = rand(110, 190); f.x = me.x + Math.cos(a) * d; f.z = me.z + Math.sin(a) * d;
      if (hypot(f.x, f.z) < W.arena - 15) break;
    }
    Object.assign(f, { state: id === 'slop' ? 'truck' : id === 'narwhal' ? 'dig' : 'walk', st: 0, morph: 0, awake: false, struck: false, gx: 0, gz: 0, goalAt: -1, air: id === 'narwhal' ? -3 : 0, speed: 1, cool: 2, yaw: rand(0, TAU) });
    setTimeout(() => { if (mode === 'playing' && foes.includes(f)) { banner(T.name, 'is roaming the map'); sound.horn(); } }, 3200);
    return f;
  }

  // A close-up attack: drawn back, landed after BLOW seconds, over after BLOW_END. Get out of reach in time and it misses
  const BLOW = 0.17, BLOW_END = 0.52;
  // Ranged animals reload while they wait for their next shot, so it never slows them down
  function loadUp(f, most, share = 0.88) { f.load = f.loadFor = Math.max(0.3, Math.min(most, f.cool * share)); f.jobs = 0; }
  function stepLoad(f, T, dt, d) {
    if (!(f.load > 0)) return;
    f.load -= dt; const p = 1 - f.load / f.loadFor, due = T.kind === 'fox' ? f.snap ? [0.3, 0.6] : [0.2, 0.56, 0.8] : T.kind === 'seal' ? [0.8] : T.body === 'penguin' || T.body === 'snowman' ? [] : [0.5];
    while (f.jobs < due.length && p >= due[f.jobs]) {
      f.jobs++; sound.distant(d, f.jobs > 1 || due.length < 2);
      if (T.kind === 'fox' && f.jobs === 1 && d < 60) { const s = f.scale, x = Math.cos(f.yaw), z = -Math.sin(f.yaw); bits.push({ case: 'rifle', x: f.x + x * 0.25 * s, y: f.y + s, z: f.z + z * 0.25 * s, vx: x * 2, vy: 2.4, vz: z * 2, r: 0, t: 0, life: 1.6, spin: 18, yaw: rand(0, TAU), hit: true, color: [1, 1, 1], glow: 0 }); }
    }
  }
  // In a crowd only so many can get a bite in
  function bite(amount, f) {
    if (clock - (me.bitAt ?? -9) < 0.22) return false;
    me.bitAt = clock; hurtMe(amount, f.x, f.z); return true;
  }
  function hurtMe(amount, fx, fz) {
    if (mode !== 'playing') return;
    if (clock < me.safe) return;                           // your own nuke doesn't get you
    if (me.driving) { hurtCar(car, amount, fx, fz); return; }       // the car takes it for you
    amount *= 1 - 0.4 * me.drunk;                          // can't feel a thing
    stats.clean = 0; stats.hit = true;
    me.hp -= amount; me.hurtAt = clock; shake = Math.max(shake, 0.35);
    const d = hypot(me.x - fx, me.z - fz) || 1;
    me.vx += (me.x - fx) / d * amount * 0.35; me.vz += (me.z - fz) / d * amount * 0.35;
    sound.hurt();
    if (W.lab) me.hp = Math.max(1, me.hp);                 // nobody dies on the test map
    if (me.hp <= 0) { me.hp = 0; die(); }
  }

  // Where a penguin can be hit, as spheres: head first, then body
  function hitSpheres(f) {
    const s = f.scale, fx = Math.sin(f.yaw), fz = Math.cos(f.yaw), at = (y, along, r) => [f.x + fx * along * s, f.y + y * s, f.z + fz * along * s, r * s];
    switch (TYPES[f.type].body) {
      case 'fox': return [at(0.97, 0.5, 0.27), at(0.64, 0.12, 0.36), at(0.64, -0.35, 0.34)];
      case 'bear': return [at(1.14, 1.15, 0.38), at(0.98, 0.4, 0.62), at(0.95, -0.45, 0.6)];
      case 'robot': return f.morph > 0.5 ? [at(10.1, 0.2, 1.15), at(7.6, 0, 2.2), at(5.6, 0, 1.9), at(3.4, 0, 1.6), at(1.3, 0, 1.6)] : [at(2.2, 3.1, 1.5), at(2.3, 0.4, 2), at(2.4, -2.4, 2.1)];
      case 'mammoth': return [at(3.3, 2.1, 1.1), at(2.9, 0.4, 1.7), at(2.5, -1.2, 1.6), at(1, 0, 1.2)];
      case 'ram': return [at(3.75, 0.45, 0.72), at(2.5, 0, 1.2), at(1.1, 0, 0.95)];
      case 'yeti': return [at(4.1, 0.25, 0.75), at(2.9, 0, 1.25), at(1.2, 0, 0.95)];
      case 'narwhal': return f.air < -1.2 ? [] : [at(0.9, 2.2, 0.95), at(0.9, 0.4, 1.15), at(0.9, -1.6, 0.9)];
      case 'wolf': return [at(1.05, 0.62, 0.28), at(0.75, 0.15, 0.38), at(0.75, -0.4, 0.36)];
      case 'hare': return [at(0.95, 0.15, 0.27), at(0.5, 0, 0.36)];
      case 'snowman': return [at(1.62, 0, 0.32), at(1.1, 0, 0.42), at(0.45, 0, 0.56)];
      case 'crab': return [at(0.95, 0.4, 0.24), at(0.5, 0, 0.72)];
      case 'seal': return [at(1, 0.35, 0.33), at(0.5, 0, 0.5), at(0.35, -0.7, 0.36)];
      case 'snake': return [at(0.62, 0.55, 0.24), at(0.2, 0.05, 0.42)];
      case 'dillo': return f.slide > 0 ? [at(0.45, 0, 0.48)] : [at(0.42, 0.62, 0.25), at(0.46, 0, 0.5)];
      case 'scorpion': return [at(0.45, 0.4, 0.3), at(0.42, 0, 0.55), at(1.2, -0.3, 0.3)];
      case 'cactus': return [at(1.55, 0, 0.36), at(1, 0, 0.44), at(0.4, 0, 0.42)];
      case 'critter': return [at(1.02, 0.06, 0.27), at(0.5, 0, 0.38)];
      case 'bin': return [at(1.18, 0.1, 0.36), at(0.6, 0, 0.5)];
      case 'cone': return [at(0.85, 0, 0.3), at(0.32, 0, 0.42)];
      case 'meter': return [at(1.42, 0, 0.34), at(0.75, 0, 0.3), at(0.2, 0, 0.32)];
      case 'cat': return [at(1.02, 0.72, 0.27), at(0.75, 0.25, 0.38), at(0.75, -0.4, 0.36)];
      case 'frog': return [at(0.68, 0.15, 0.32), at(0.36, 0, 0.44)];
      case 'gator': return [at(0.42, 1.05, 0.33), at(0.36, 0.2, 0.46), at(0.34, -0.6, 0.42)];
      case 'turtle': return [at(0.55, 0.85, 0.24), at(0.5, 0, 0.66)];
      case 'walrus': return [at(1.62, 0.08, 0.34), at(0.95, 0, 0.6), at(0.4, 0, 0.45)];
      case 'owl': return [at(0.12, 0.42, 0.27), at(0, 0, 0.52)];
    }
    return f.slide > 0 ? [at(0.45, 0.75, 0.33), at(0.4, 0, 0.52)] : [at(1.28, 0, 0.31), at(0.68, 0, 0.52)];
  }

  // Each sort of animal has its own voice
  function cry(T, g) {
    switch (T.body) {
      case 'snake': return sound.rattle(g);
      case 'frog': return sound.croak(g);
      case 'cat': case 'gator': case 'bear': return sound.growl(g * 0.7);
      case 'critter': case 'fox': case 'wolf': case 'hare': return sound.yip();
      case 'owl': return T.skin === 'mozzie' || T.skin === 'drone' ? sound.whine(g) : sound.hoot();
      case 'bin': case 'cone': case 'meter': return sound.clank();
      case 'cactus': case 'scorpion': case 'turtle': case 'dillo': return sound.click(g);
      default: return sound.squawk(g);
    }
  }
  function throwSnowball(f, spread) {
    const T = TYPES[f.type], x = f.x, y = f.y + 1.3 * f.scale, z = f.z, speed = 17;
    let tx = me.x, tz = me.z;
    const t = hypot(tx - x, tz - z) / speed;
    tx += me.vx * t * 0.6 + rand(-spread, spread); tz += me.vz * t * 0.6 + rand(-spread, spread);
    const time = Math.max(0.2, hypot(tx - x, tz - z) / speed);
    balls.push({ x, y, z, vx: (tx - x) / time, vz: (tz - z) / time, vy: (me.y + 1.1 - y) / time + 4.5 * time, r: T.ball, dmg: Math.round(T.dmg * (T.boss ? 0.6 : 0.9)), t: 0, color: T.toss });
    cry(T, 0.4);
  }

  // Start whichever special move suits the distance; false if none does
  function makeMove(f, T, d, dx, dz) {
    const close = T.boss ? 0 : 1, near = { throw: [4 * close, 34], slide: [1.5 + 2.5 * close, T.body === 'bear' ? 30 : 19], hop: [3 * close, 15], summon: [0, 60] }, can = T.moves.filter(m => d > near[m][0] && d < near[m][1] && (m !== 'throw' || T.boss || balls.length + foes.reduce((n, g) => n + (g.wind > 0), 0) < 7) && (m !== 'summon' || (foes.length < W.most && clock > f.callAt)));
    if (!can.length) return false;
    const m = pick(can);
    if (m === 'throw') {
      const o = [f.x, f.y + 1.3 * f.scale, f.z], h = me.y + 1.3 - o[1], l = hypot(dx, h, dz);
      if (rayWorld(o, [dx / l, h / l, dz / l], l) < l - 0.6) { f.cool = 0.4; return false; }
      f.wind = 0.55;
    } else if (m === 'slide') { f.slide = 1.7; f.dx = dx / d; f.dz = dz / d; f.yaw = Math.atan2(dx, dz); if (T.body === 'bear') sound.growl(0.9); else cry(T, 0.6); }
    else if (m === 'hop') {
      const time = T.boss ? 1.05 : 0.8, tx = dx + me.vx * time * 0.5, tz = dz + me.vz * time * 0.5, l = hypot(tx, tz) || 1;
      f.rise = 8 * time; f.air = 0.01; f.hopV = Math.min(l, 13) / time; f.dx = tx / l; f.dz = tz / l; cry(T, 0.6); puff(f.x, f.y, f.z, 8, 2.5);
    } else {
      for (let i = 0; i < 2; i++) spawn(pick(W.species.filter(o => o.from <= Math.max(1, wave.n))).id);
      f.callAt = clock + 9; f.cool = T.rest; f.flap = 2.4; cry(T, 1); pop(`${T.name} calls for backup`);
    }
    return true;
  }

  // A Popper going off: hurts you, and sets off or flattens its neighbours
  function explode(f) {
    const T = TYPES[f.type], y = f.y + 0.7 * f.scale, reach = T.reach || 2.8 + f.scale;
    if (T.reach) { puff(f.x, y, f.z, 40, 12, [0.72, 0.52, 0.32], 0, 0.12); puff(f.x, y, f.z, 30, 10, [1, 0.55, 0.15], 1, 0.14); shake = 1; sound.crash(1); }
    puff(f.x, y, f.z, 45, 9, W.dust, 0, 0.13); puff(f.x, y, f.z, 16, 7, [1, 0.6, 0.2], 1, 0.08);
    sound.crash(1); sound.flump(1); shake = Math.max(shake, 0.5);
    const d = hypot(me.x - f.x, me.y + 0.8 - y, me.z - f.z);
    if (d < reach) { splatScreen(); hurtMe(Math.round(T.dmg * 2.4 * (1 - d / reach * 0.6)), f.x, f.z); }
    for (const c of cars) { const l = hypot(c.x - f.x, c.z - f.z) - 1; if (l < reach && Math.abs(c.y - f.y) < 3 && !(c === car && me.driving)) hurtCar(c, T.dmg * 2.4 * (1 - Math.max(0, l) / reach * 0.6), f.x, f.z); }
    for (const g of [...foes]) {
      const dx = g.x - f.x, dz = g.z - f.z, l = hypot(dx, dz) || 1;
      if (g !== f && g.hp > 0 && l < reach && Math.abs(g.y - f.y) < 4 && damage(g, 150, 'blast', [dx / l, 0, dz / l])) award(TYPES[g.type].worth + 50, 'Chain reaction', 'gold');
    }
  }

  // Seals sit back and drop shells where you're heading; the ring on the snow shows where
  function mortar(f, T) {
    const time = 1.9, x = clamp(me.x + me.vx * time * 0.55 + rand(-2, 2), -W.arena, W.arena), z = clamp(me.z + me.vz * time * 0.55 + rand(-2, 2), -W.arena, W.arena), y0 = f.y + 1.2 * f.scale;
    balls.push({ x: f.x, y: y0, z: f.z, vx: (x - f.x) / time, vz: (z - f.z) / time, vy: (terrain(x, z) - y0) / time + 4.5 * time, r: 0.3, dmg: T.dmg, t: 0, color: [1, 0.5, 0.2], bomb: { x, z, time } });
    tone('sine', 200, 60, 0.25, 0.5); hiss(700, 200, 0.2, 0.4); puff(f.x, y0 + 0.4, f.z, 10, 4);
  }

  // Owls circle overhead, then swoop, or drop snowballs if that's their thing
  function stepOwl(f, T, dt, d) {
    const x0 = f.x, z0 = f.z, y0 = f.y;
    if (f.dive > 0) {
      f.dive -= dt;
      const x = me.x - f.x, y = me.y + 1.1 - f.y, z = me.z - f.z, l = hypot(x, y, z) || 0.01, v = 14 * dt;
      f.x += x / l * v; f.y += y / l * v; f.z += z / l * v;
      if (l < (me.driving ? 1.9 : 1.1) + 0.25 * f.scale) { hurtMe(T.dmg, f.x, f.z); puff(f.x, f.y, f.z, 10, 3); f.dive = 0; f.grab = 1.4; }
      else if (blocked(f.x, f.y, f.z) || blocked(f.x + x / l * 0.7 * f.scale, f.y, f.z + z / l * 0.7 * f.scale)) { f.x = x0; f.y = y0; f.z = z0; f.dive = 0; }
      if (f.dive <= 0) f.cool = T.rest * rand(0.8, 1.3);
    } else {
      if (!f.on) wander(f.herd, dt);
      const c = f.on ? me : f.herd, a = Math.atan2(f.z - c.z, f.x - c.x) + 0.5 * (f.phase0 ??= Math.random() < 0.5 ? -1 : 1), R = f.on ? 17 : 11, x = c.x + Math.cos(a) * R - f.x, z = c.z + Math.sin(a) * R - f.z, l = hypot(x, z) || 1;
      const v = f.speed * (f.on || clock < f.herd.hunt ? 1 : 0.7) * dt;
      f.x += x / l * v; f.z += z / l * v;
      const wall = (x, y, z) => blocked(x, y, z) || blocked(x + (x - x0) / (v || 1) * 0.8 * f.scale, y, z + (z - z0) / (v || 1) * 0.8 * f.scale);
      if (wall(f.x, f.y, f.z)) {              // a building: turn back, and climb a bit in case that's the way over
        f.x = x0; f.z = z0; f.lift = clock + 0.8; if (!(clock < f.bankAt)) { f.phase0 *= -1; f.bankAt = clock + 1.6; }
      }
      const high = (clock < f.lift ? 40 : 0) + Math.max(terrain(f.x, f.z), f.on ? me.y : -99) + 8.5 + Math.sin(clock + f.phase) * 1.5;
      const up = clamp(high - f.y, -7 * dt, 7 * dt); if (!blocked(f.x, f.y + up - 0.3, f.z)) f.y += up; else if (up > 0) { f.x += (x0 - c.x) / (hypot(x0 - c.x, z0 - c.z) || 1) * v; f.z += (z0 - c.z) / (hypot(x0 - c.x, z0 - c.z) || 1) * v; if (blocked(f.x, f.y, f.z)) { f.x = x0; f.z = z0; } }
      if (f.on && f.cool <= 0 && d < 30 && foes.reduce((n, g) => n + (g.dive > 0), 0) < 2) {          // never more than two at once
        if (T.drops) { throwSnowball(f, 1.2); f.cool = T.rest * rand(0.7, 1.2); loadUp(f, 1.6); } else { f.dive = 2.2; sound.hoot(); }
      }
    }
    unstick(f, 0.5 * f.scale, f.y - 0.3, W.arena, 0.8);
    f.y = Math.max(f.y, terrain(f.x, f.z) + 0.5); f.air = f.y - terrain(f.x, f.z);
    const mx = f.x - x0, mz = f.z - z0;
    if (hypot(mx, mz) > 1e-4) { const w = Math.atan2(mx, mz); f.yaw += Math.atan2(Math.sin(w - f.yaw), Math.cos(w - f.yaw)) * Math.min(1, dt * 7); }
    f.tilt = lerp(f.tilt || 0, clamp((y0 - f.y) / dt * 0.06, -0.4, 0.9), Math.min(1, dt * 6));
    f.beat = (f.beat || 0) + dt * (f.dive > 0 ? 3 : 9); f.grab = lerp(f.grab || 0, f.dive > 0 && hypot(me.x - f.x, me.y + 1 - f.y, me.z - f.z) < 8 ? 1 : 0, Math.min(1, dt * 7));
  }

  /* ---------- Giants ---------- */
  function ring(x, z, max, dmg) { rings.push({ x, z, r: 1, max, dmg, hit: false }); sound.stomp(); shake = Math.max(shake, clamp(1.4 - hypot(me.x - x, me.z - z) / 45, 0, 1)); puff(x, terrain(x, z) + 0.2, z, 40, 9, W.dust, 0, 0.2); }
  // Shockwaves roll outwards along the ground: jump them
  function stepRings(dt) {
    for (const q of rings) {
      q.r += (q.v || 13) * dt;
      const d = hypot(me.x - q.x, me.z - q.z);
      if (!q.hit && Math.abs(d - q.r) < 0.7 && (me.driving ? car.ground : me.y - terrain(me.x, me.z) < 0.45)) { q.hit = true; hurtMe(Math.round(q.dmg * (1 - q.r / q.max * 0.5)), q.x, q.z); if (!me.driving && mode === 'playing') { me.vy = 5; me.ground = false; } }
    }
    rings = rings.filter(q => q.r < q.max);
  }
  function lob(x, y, z, spread, speed, size, dmg, color) {
    const far = hypot(me.x - x, me.z - z) / speed, tx = me.x + me.vx * far * 0.7 + rand(-spread, spread), tz = me.z + me.vz * far * 0.7 + rand(-spread, spread), time = Math.max(0.3, hypot(tx - x, tz - z) / speed);
    balls.push({ x, y, z, vx: (tx - x) / time, vz: (tz - z) / time, vy: (me.y + 0.8 - y) / time + 4.5 * time, r: size, dmg, t: 0, color });
  }
  function stepGiant(f, T, dt, d, dx, dz) {
    const S = f.scale, set = state => { f.state = state; f.st = 0; f.struck = false; };
    f.hurt = Math.max(0, f.hurt - dt * 3); f.st += dt; f.cool -= dt;
    const apart = () => {                                  // you can't stand inside one
      const px = me.x - f.x, pz = me.z - f.z, l = hypot(px, pz) || 0.01, room = T.girth * S * 0.9 + 0.4;
      if (!me.driving && l < room && Math.abs(f.air) < 1.5 && me.y - f.y < T.mid * 2 * S) { me.x += px / l * (room - l); me.z += pz / l * (room - l); }
    };
    if (W.lab) {                                           // on show: stands there, and the lorry keeps changing its mind
      f.awake = false; f.air = 0; f.y = terrain(f.x, f.z);
      if (T.body === 'robot') { const goal = Math.floor(clock / 9) % 2; f.state = goal ? 'stand' : 'truck'; f.morph += clamp(goal - f.morph, -dt / 1.3, dt / 1.3); }
      apart(); return;
    }
    if (!f.awake && d < T.sight && !(me.on.camo > 0)) { f.awake = true; f.cool = 1.5; sound.horn(); }
    if (f.awake && (d > T.sight * 1.5 || me.on.camo > 0)) { f.awake = false; f.goalAt = -1; }
    if (!f.awake && (f.goalAt < clock || hypot(f.gx - f.x, f.gz - f.z) < 8)) { const a = rand(0, TAU), q = Math.sqrt(Math.random()) * (W.arena - 25); f.gx = Math.cos(a) * q; f.gz = Math.sin(a) * q; f.goalAt = clock + 60; }
    const tx = f.awake ? dx : f.gx - f.x, tz = f.awake ? dz : f.gz - f.z, round = W.city && T.body !== 'narwhal' ? streets(f, f.x + tx, f.z + tz) : null, want = (round ? Math.atan2(round[0], round[1]) : Math.atan2(tx, tz)) + (clock < f.skirt ? (f.way || 1) * 1.35 : 0);       // up against a building: go round it
    const turn = rate => { const a = Math.atan2(Math.sin(want - f.yaw), Math.cos(want - f.yaw)); f.yaw += clamp(a, -rate * dt, rate * dt); return Math.abs(a); };
    const go = v => { f.x += Math.sin(f.yaw) * v * dt; f.z += Math.cos(f.yaw) * v * dt; f.phase += v * dt / S * (T.body === 'robot' ? 0.55 : 1); };
    const bump = (reach, dmg) => { if (!f.struck && d < reach + (me.driving ? 1 : 0) && Math.abs(me.y - f.y) < 3) { f.struck = true; f.atk = BLOW; hurtMe(dmg, f.x, f.z); sound.crash(1); } };
    const at = (along, across, y) => [f.x + Math.sin(f.yaw) * along * S + Math.cos(f.yaw) * across * S, f.y + y * S, f.z + Math.cos(f.yaw) * along * S - Math.sin(f.yaw) * across * S];

    if (T.body === 'robot') {
      const goal = f.state === 'truck' ? 0 : 1;
      if (f.morph !== goal) {                              // folding up or unfolding: sparks, noise, no moving
        f.morph += clamp(goal - f.morph, -dt / 1.3, dt / 1.3); f.st = 0; f.cool = Math.max(f.cool, 0.8);
        if (Math.random() < 0.3) puff(f.x + rand(-2, 2), f.y + rand(1, 7), f.z + rand(-2, 2), 3, 5, [1, 0.7, 0.2], 1, 0.08);
      } else if (f.state === 'truck') {
        const off = f.awake && d < 13 ? 9 : turn((f.awake ? 1.3 : 0.8) * (W.city ? 2 : 1));
        go(W.city && off > 0.3 && off < 9 ? 5 : f.awake ? (off < 0.8 || off === 9 ? 18 : 9) : 10);
        if (Math.random() < 0.4) puff(...at(-4, rand(-1.5, 1.5), 0.3), 2, 4, W.dust, 0, 0.14);
        if (Math.random() < 0.12) puff(...at(-4.3, rand(-1, 1), 1.8), 1, 2, T.scarf, 0.3, 0.16);
        if (f.awake) {
          bump(3.3 * S, T.dmg); if (d < 14) f.close = true;
          if (f.st > 9 || f.struck || (f.close && d > 20)) { if (d < 60) { f.close = false; set('stand'); sound.shift(); } }
        }
      } else if (!f.awake || (f.st > 20 && f.state === 'stand') || (d > 75 && f.state === 'stand')) { set('truck'); sound.shift(); }
      else if (f.state === 'stomp') {
        if (f.st > 1.05) { ring(...[at(1.5, 1, 0)].map(q => [q[0], q[2]])[0], 19 * S, T.dmg); const t = f.since; set('stand'); f.st = t; f.cool = T.rest; }
      } else if (f.state === 'spew') {
        turn(1.2);
        if ((f.next -= dt) <= 0) { f.next = 0.13; const m = at(1.7, rand(-0.8, 0.8), 7.4); lob(...m, 5, 21, rand(0.28, 0.5), 9, T.scarf); puff(...m, 3, 4, T.scarf, 0.3, 0.14); sound.flump(0.3); }
        if (f.st > 1.9) { const t = f.since; set('stand'); f.st = t; f.cool = T.rest; loadUp(f, 1.9); }
      } else {
        turn(0.9); const was = Math.floor(f.phase / Math.PI); if (d > 7 * S) go(4.6);
        if (Math.floor(f.phase / Math.PI) !== was) { hiss(300, 60, 0.3, clamp(24 / d, 0.05, 0.7)); shake = Math.max(shake, clamp(0.5 - d / 70, 0, 0.5)); }
        if (f.cool <= 0) { const t = f.st; if (d < 13 * S) { set('stomp'); f.since = t; sound.aim(); } else if (d < 70) { set('spew'); f.since = t; f.next = 0.5; sound.growl(1); } }
      }
    } else if (T.body === 'mammoth') {
      if (f.state === 'paw') { turn(1.6); if (Math.random() < 0.3) puff(...at(1.4, 0.7, 0.1), 3, 4); if (f.st > 1) { set('charge'); sound.growl(1); } }
      else if (f.state === 'charge') { if (d > 9) turn(0.45); go(17); if (Math.random() < 0.6) puff(...at(-1, rand(-1, 1), 0.2), 2, 4, W.dust, 0, 0.14); bump(3 * S, T.dmg); if (f.st > 3) { set('walk'); f.cool = T.rest; } }
      else if (f.state === 'rear') { if (f.st > 0.9) { const q = at(2, 0, 0); ring(q[0], q[2], 13 * S, T.dmg * 0.8); set('walk'); f.cool = T.rest; } }
      else {
        const off = turn(1.1); if (!f.awake || d > 6) go(f.awake ? 5.5 : 2.6);
        if (f.awake && f.cool <= 0) { if (d < 8 * S) set('rear'); else if (d < 60 && off < 0.6) { set('paw'); sound.horn(); } }
      }
      f.tilt = lerp(f.tilt || 0, f.state === 'rear' ? -0.55 * Math.sin(Math.min(1, f.st / 0.9) * Math.PI) : f.state === 'charge' ? 0.08 : 0, Math.min(1, dt * 8));
    } else if (T.body === 'ram') {
      const say = (...t) => pop(`${T.name}: "${pick(t)}"`);
      if (f.state === 'point') {                           // a pointed finger, then a fistful of rings
        turn(3); if (f.st > 0.75) { set('fling'); f.next = 0; f.left = 6; }
      } else if (f.state === 'fling') {
        turn(2); if ((f.next -= dt) <= 0) { f.next = 0.11; f.left--; lob(...at(1.7, -0.9, 3), 2.6, 24, 0.3, 10, [1, 0.74, 0.15]); tone('triangle', rand(1500, 2300), 1400, 0.12, 0.15); }
        if (f.left <= 0) { set('walk'); f.cool = T.rest; loadUp(f, 1.4); }
      } else if (f.state === 'paw') { turn(2.4); if (Math.random() < 0.3) puff(...at(0.6, 0.5, 0.1), 3, 4); if (f.st > 0.8) { set('charge'); sound.baa(1); } }
      else if (f.state === 'charge') { if (d > 8) turn(0.6); go(18); if (Math.random() < 0.6) puff(...at(-0.6, rand(-0.6, 0.6), 0.2), 2, 4, W.dust, 0, 0.14); bump(2.6 * S, T.dmg); if (f.st > 2.4) { set('walk'); f.cool = T.rest * 0.8; } }
      else if (f.state === 'slam') { if (f.st > 0.8) { const q = at(1.6, 1.1, 0); ring(q[0], q[2], 13 * S, T.dmg * 0.8); set('walk'); f.cool = T.rest; } }
      else {
        const off = turn(1.9); if (!f.awake || d > 4) go(f.awake ? 6 : 2.8);
        if (f.awake && f.cool <= 0) {
          if (d < 7 * S) { set('slam'); sound.aim(); say('Mind the coat!', 'Off the sheepskin!'); }
          else if (d < 60 && off < 0.7) { if (Math.random() < 0.45) { set('paw'); sound.baa(0.7); } else { set('point'); sound.baa(1); say('Oi! You!', 'Ewe what?', 'Real gold, this!', "I'll ram that search bar!"); } }
        }
      }
      f.tilt = lerp(f.tilt || 0, f.state === 'charge' ? 0.42 : f.state === 'paw' ? 0.2 : 0, Math.min(1, dt * 7));
    } else if (T.body === 'yeti') {
      if (f.state === 'leap') {
        f.rise -= 16 * dt; f.air += f.rise * dt; f.x += f.dx * f.hopV * dt; f.z += f.dz * f.hopV * dt;
        if (f.air <= 0) { f.air = 0; ring(f.x, f.z, 11 * S, T.dmg); bump(3 * S, T.dmg); set('walk'); f.cool = T.rest; }
      } else if (f.state === 'heave') { turn(2); if (f.st > 0.9) { lob(...at(0.8, 0, 5), 1.2, 23, 0.75, T.dmg, [0.75, 0.85, 0.95]); sound.growl(0.7); set('walk'); f.cool = T.rest * 0.8; } }
      else if (f.state === 'swipe') { if (f.st > 0.45) { bump(4.2 * S, T.dmg); set('walk'); f.cool = 1.4; } }
      else {
        turn(2.2); if (!f.awake || d > 3.2 * S) go(f.awake ? 6.2 : 3);
        if (f.awake && f.cool <= 0) {
          if (d < 4.2 * S) { set('swipe'); sound.growl(0.8); }
          else if (d < 32 && Math.random() < 0.5) { const time = 1.2, lx = dx + me.vx * time * 0.75, lz = dz + me.vz * time * 0.75, l = hypot(lx, lz) || 1; set('leap'); f.rise = 8 * time; f.air = 0.01; f.hopV = Math.min(l, 40) / time; f.dx = lx / l; f.dz = lz / l; sound.growl(1); puff(f.x, f.y, f.z, 24, 5, W.dust, 0, 0.15); }
          else if (d < 60) { set('heave'); sound.aim(); }
        }
      }
    } else {                                               // the narwhal swims through the snow and breaches
      const y0 = f.air, spray = (n, v) => puff(f.x + rand(-1, 1), terrain(f.x, f.z) + 0.2, f.z + rand(-1, 1), n, v, W.dust, 0, 0.17);
      if (f.state === 'warn') { spray(3, 6); if (f.st > 0.85) { const time = 1.5, lx = dx + me.vx * 0.7, lz = dz + me.vz * 0.7, l = hypot(lx, lz) || 1; set('breach'); f.rise = 9 * time; f.hopV = Math.min(l + 5, 26) / time; f.dx = lx / l; f.dz = lz / l; f.yaw = Math.atan2(lx, lz); f.air = -1; spray(40, 10); sound.stomp(); } }
      else if (f.state === 'breach') {
        f.rise -= 16 * dt; f.air += f.rise * dt; f.x += f.dx * f.hopV * dt; f.z += f.dz * f.hopV * dt;
        if (!f.struck && hypot(me.x - f.x, me.y + 0.8 - terrain(f.x, f.z) - f.air - 0.9, me.z - f.z) < 2.3 * S) { f.struck = true; hurtMe(T.dmg, f.x, f.z); }
        if (f.air <= 0 && f.rise < 0) { f.air = 0; ring(f.x, f.z, 8 * S, T.dmg * 0.6); set('beached'); }
      } else if (f.state === 'beached') { if (Math.random() < 0.15) spray(3, 3); if (f.st > 3) { set('dig'); f.cool = T.rest; spray(20, 5); } }
      else { f.air = Math.max(-3, Math.min(0, f.air) - 3 * dt); turn(1.8); if (!f.awake || d > 7) go(f.awake ? 11 : 5); if (Math.random() < 0.5) spray(2, 3); if (f.awake && d < 15 && f.cool <= 0 && f.air < -2.5) { set('warn'); sound.aim(); } }
      f.tilt = f.state === 'beached' ? Math.sin(clock * 9) * 0.08 : f.state === 'breach' ? clamp((y0 - f.air) / dt * 0.07, -0.9, 0.9) : lerp(f.tilt || 0, 0, 0.1);
    }
    const edge = hypot(f.x, f.z), most = W.arena - 5; if (edge > most) { f.x *= most / edge; f.z *= most / edge; }
    if (f.air > -1 || T.body !== 'narwhal') {               // too big for the shops, but wades through the traffic. Out of town it shoves past trees as well
      const feet = terrain(f.x, f.z) + 1.6 + (W.city ? 2 : 0), wild = !W.city, body = unstick(f, Math.min(4, T.girth * S * 0.85), feet, W.arena, 3, wild), head = headClear(f, T.nose * S * 0.85, feet, wild);
      if ((body || head) && wild) { if (!(clock < f.skirt)) f.way = Math.sin(want - Math.atan2(f.x - f.wasX, f.z - f.wasZ)) > 0 ? -1 : 1; f.skirt = clock + 0.9; }
    }
    f.wasX = f.x; f.wasZ = f.z;
    f.y = terrain(f.x, f.z) + f.air;
    apart();
  }

  // Foxes: a laser swings on to you, holds still for a moment, then fires. Move once it stops.
  const muzzle = f => [f.x + Math.sin(f.yaw) * 1.1 * f.scale, f.y + 0.93 * f.scale, f.z + Math.cos(f.yaw) * 1.1 * f.scale];
  function foxAim(f, T, dt) {
    const LOCK = 0.3, lead = LOCK + 1 / 8;                 // aims where you'll be, so change direction when it goes solid
    f.aim -= dt;
    if (f.aim > LOCK) { const k = 1 - Math.exp(-8 * dt); f.ax += (me.x + me.vx * lead - f.ax) * k; f.ay += (me.y + 1.1 - f.ay) * k; f.az += (me.z + me.vz * lead - f.az) * k; }
    else if (!f.locked) { f.locked = true; sound.lock(); }
    if (f.aim > 0) return;
    const o = muzzle(f), v = [f.ax - o[0], f.ay - o[1], f.az - o[2]], l = hypot(...v), d = v.map(q => q / l), wall = rayWorld(o, d, 220);
    const c = [me.x - o[0], me.y + (me.driving ? 0.6 : 1) - o[1], me.z - o[2]], t = c[0] * d[0] + c[1] * d[1] + c[2] * d[2], miss = hypot(c[0] - d[0] * t, (c[1] - d[1] * t) * (me.driving ? 1 : 0.6), c[2] - d[2] * t);
    const hit = t > 0 && t < wall + 0.5 && miss < (me.driving ? 1.4 : 0.6), end = hit ? t : wall;
    trails.push({ a: o, b: o.map((q, i) => q + d[i] * end), t: 0, red: true });
    sound.crack(clamp(60 / l, 0.35, 1));
    if (hit) hurtMe(T.dmg, f.x, f.z); else puff(...o.map((q, i) => q + d[i] * end), 10, 3);
    f.aim = 0; f.locked = false;
    if (Math.random() < 0.4 && (f.again = (f.again || 0) + 1) < 3) { f.aim = 0.75; f.load = f.loadFor = 0.62; f.jobs = 0; f.snap = true; } else { f.again = 0; f.cool = T.rest * rand(0.35, 0.65); f.dodge = 0.7; f.side = Math.random() < 0.5 ? -1 : 1; f.snap = false; loadUp(f, 1.9, 0.95); }     // follow-up shots, then a new spot
  }

  function stepFoes(real) {
    let aiming = foes.reduce((n, f) => n + (f.aim > 0), 0);
    for (const f of [...foes]) {
      if (f.hp <= 0) continue;
      let dt = real; if (f.slow > 0) { f.slow -= real; dt *= TYPES[f.type].roam ? Math.max(0.7, f.slowBy) : f.slowBy; }       // chilled: everything it does takes longer
      const T = TYPES[f.type], dx = me.x - f.x, dz = me.z - f.z, d = hypot(dx, dz) || 0.01, near = (me.driving ? 1.7 : 1) + T.nose * f.scale;
      if (f.burn > 0) {
        f.burn -= dt; if (Math.random() < 0.3) puff(f.x, f.y + T.mid * f.scale, f.z, 1, 2.5, [1, rand(0.35, 0.7), 0.1], 1, 0.1);
        if ((f.burnAt = (f.burnAt || 0) - dt) <= 0) { f.burnAt = 0.3; if (damage(f, 16, 'blast', [0, 0, 0])) { award(T.worth + 25, 'Roasted'); continue; } }
      }
      if (f.frozen > 0) {                                  // a solid block of ice: no moves, no fuse
        f.frozen -= dt; f.hurt = 0; f.aim = f.wind = f.dive = f.slide = f.atk = 0; f.locked = false; f.rise = 0;
        const g = floorAt(f.x, f.z, f.y) + (T.body === 'owl' ? 0.35 * f.scale : 0); f.y = Math.max(g, f.y - 12 * dt); f.air = T.body === 'owl' ? f.y - terrain(f.x, f.z) : 0;
        if (f.frozen <= 0) { f.ice = false; puff(f.x, f.y + 0.6, f.z, 14, 4, [0.7, 0.9, 1], 0.3, 0.08); f.cool = 1; }
        continue;
      }
      if (f.turned > 0) { stepTurned(f, T, dt); continue; }
      f.hurt = Math.max(0, f.hurt - dt * 4); f.cool -= dt * config.temper; f.peck -= dt * config.temper; f.dodge -= dt; stepLoad(f, T, dt, d);
      if (f.atk > 0) {
        f.atk += dt;
        if (!f.struck && !T.roam && f.atk > BLOW && f.atk < BLOW + 0.17 && d < near + 0.45 && Math.abs(me.y - f.y) < 1.6 * Math.max(0.8, f.scale) && bite(T.boss ? T.dmg : Math.ceil(T.dmg * 0.65), f)) f.struck = true;
        if (f.atk > BLOW_END) { f.atk = 0; if (!f.struck) f.peck = Math.min(f.peck, 0.1); }
      }
      if (T.roam) { stepGiant(f, T, dt, d, dx, dz); continue; }
      track(f, T, d);
      if (!W.lab && !f.on && d > (hunt.lonely ? me.driving ? 120 : 105 : me.driving ? 210 : 165)) {           // a long way off and calm: the herd turns up somewhere else, still minding its own business
        const h = f.herd; if (clock - h.moved > 4) { const a = arrival(); Object.assign(h, { x: a.x, z: a.z, gx: a.x, gz: a.z, rest: rand(0, 2), moved: clock }); }
        for (let t = 0; t < 8; t++) { f.x = h.x + rand(-2, 2); f.z = h.z + rand(-2, 2); if (!blocked(f.x, terrain(f.x, f.z) + 0.6, f.z)) break; }
        f.y = terrain(f.x, f.z) + f.air; f.slide = f.aim = f.dive = 0; f.locked = false; puff(f.x, f.y + 0.3, f.z, 14, 3);
        continue;
      }
      if (f.held > 0) { f.held -= dt; if (f.held <= 0) f.air = Math.max(0, T.body === 'owl' ? f.y - terrain(f.x, f.z) : 0); continue; }      // caught in a vortex
      if (f.shove > 0.3) { f.x += f.sx * f.shove * dt; f.z += f.sz * f.shove * dt; f.shove *= Math.exp(-3.5 * dt); }
      if (T.body === 'owl') { stepOwl(f, T, dt, d); continue; }
      f.lx = f.x; f.lz = f.z;
      let vx = 0, vz = 0;
      if (f.fuse > 0) {                                    // about to pop: flashes, then bang
        if (T.reach && Math.floor(f.fuse / 0.16) !== Math.floor((f.fuse - dt) / 0.16)) sound.lock();
        f.fuse -= dt; f.hurt = Math.sin(f.fuse * 40) > 0 ? 1 : 0; f.flap = 2.2;
        if (f.fuse <= 0) { f.hp = 0; foes.splice(foes.indexOf(f), 1); explode(f); continue; }
      } else if (f.slide > 0) {                            // belly slide: fast and straight
        const dash = T.body === 'bear' ? 11.5 : 13;
        f.slide -= dt; vx = f.dx * dash; vz = f.dz * dash;
        if (Math.random() < 0.5) puff(f.x, f.y + 0.1, f.z, 1, 2);
        if (d < (me.driving ? 1.6 : 0.8) + T.nose * f.scale && me.y - f.y < 0.9 * f.scale && me.y - f.y > -1.5) { hurtMe(Math.round(T.dmg * 1.5), f.x, f.z); f.slide = 0; f.cool = T.rest + 1; f.atk = BLOW; f.struck = true; }
        if (f.slide <= 0) f.cool = Math.max(f.cool, T.rest * rand(0.8, 1.3));
      } else if (f.air > 0) {                              // mid-leap
        f.rise -= 16 * dt; f.air += f.rise * dt; vx = f.dx * f.hopV; vz = f.dz * f.hopV; f.flap = 1.8;
        if (f.air <= 0) {
          f.air = 0; f.cool = T.rest * rand(0.8, 1.3); puff(f.x, terrain(f.x, f.z) + 0.1, f.z, 10 * f.scale, 3 + f.scale); sound.flump(0.4);
          if (d < 4 + f.scale) { f.atk = BLOW; f.struck = true; }
          if (d < 0.9 + 0.75 * f.scale && Math.abs(me.y - f.y) < 1.2) bite(Math.round(T.dmg * 1.3), f);
          if (T.boss && d < 16) shake = Math.max(shake, 0.5);
        }
      } else if (!f.on) {                                  // strolling along with the herd
        wander(f.herd, dt);
        const a = f.phase0 * 7, o = W.lab ? 0 : 1.5 + (f.phase0 * 3) % 5, tx = f.herd.x + Math.cos(a) * o - f.x, tz = f.herd.z + Math.sin(a) * o - f.z, l = hypot(tx, tz) || 0.01;
        if (l > 1.2) f.strolling = true; else if (l < 0.4) f.strolling = false;
        const out = f.strolling && f.herd.x !== undefined && padAt(f.x, f.z) && wayTo(f, { x: f.herd.x, y: terrain(f.herd.x, f.herd.z), z: f.herd.z }); f.inward = !!out;
        if (out) { vx = out[0] * 3; vz = out[1] * 3; f.yaw = Math.atan2(vx, vz); if (f.dodge > 0) { vx += -out[1] * f.side * 3; vz += out[0] * f.side * 3; } }       // wandered indoors: find the way out again
        else if (f.strolling) {
          const k = clock < f.herd.hunt ? Math.min(f.speed * (l > 6 ? 1.5 : 0.95), l > 3 ? 9 : 4.5) : Math.min(f.speed * 0.6, l > 12 ? 3.6 : 2.2), side = f.dodge > 0 ? f.side : 0, go = f.dodge > 0 ? 0.3 : 1, w = Math.atan2(tx, tz);
          vx = (tx / l * go - tz / l * side) * k; vz = (tz / l * go + tx / l * side) * k;
          f.yaw += Math.atan2(Math.sin(w - f.yaw), Math.cos(w - f.yaw)) * Math.min(1, dt * 3);
        } else if (W.lab) { const w = (f.herd.yaw ?? f.yaw) + Math.sin(clock * 0.7 + f.phase0 * 5) * 0.4 - f.yaw; f.yaw += Math.atan2(Math.sin(w), Math.cos(w)) * Math.min(1, dt * 3); }
        else f.yaw += Math.sin(clock * 0.7 + f.phase0 * 5) * 0.5 * dt;       // having a look round
      } else {
        const block = W.city && !(f.aim > 0) && !padAt(f.x, f.z) ? streets(f, me.x, me.z) : null, way = block || (T.kind === 'fox' || T.kind === 'seal' || T.roam || T.girth * f.scale > 1.7 ? null : wayTo(f)), wanted = way ? Math.atan2(way[0], way[1]) : Math.atan2(dx, dz), level = Math.abs(me.y - f.y) < 2.6 * Math.max(1, f.scale); f.inward = !!way && !block;
        f.yaw += Math.atan2(Math.sin(wanted - f.yaw), Math.cos(wanted - f.yaw)) * Math.min(1, dt * 6);
        let go = 1, side = 0;
        if (T.kind === 'lob') { go = d > 20 ? 1 : d < 10 ? -0.7 : 0; side = d <= 20 ? Math.sin(clock * 0.6 + f.phase) * 0.8 : 0; }
        if (T.kind === 'lob' && block === null && W.city && f.hid && d > 5) { go = 1; side = 0; }      // no use throwing things at a wall
        if (T.kind === 'lob' && f.load > 0 && f.load < f.loadFor * 0.85 && f.load > f.loadFor * 0.4) { go *= 0.3; side *= 0.3; }       // stooping for another
        if (T.kind === 'hare') side = Math.sin(clock * 1.7 + f.phase0) * 0.4;
        if (T.kind === 'crab') { side = Math.sin(clock * 0.9 + f.phase0) > 0 ? 0.9 : -0.9; go = d > 6 ? 0.8 : 1; if (d < 5) side *= 0.3; }
        if (T.kind === 'wolf' && f.cool > 0 && d < 13) { go = d < 7 ? -0.4 : 0.15; side = f.phase0 > Math.PI ? 1 : -1; }
        if (T.kind === 'seal') { go = d > 52 ? 1 : d < 20 ? -0.8 : 0; if (f.cool <= 0 && d < 75) { mortar(f, T); f.cool = T.rest * rand(0.8, 1.3); loadUp(f, 1.8); } }
        if (T.kind === 'fox') {
          go = d > 48 ? 1 : d < 16 ? -1 : 0; side = Math.sin(clock * 0.8 + f.phase0) * (go ? 0.4 : 1); if (W.city && f.hid && d > 12) { go = 1; side *= 0.4; }
          if (f.aim > 0) { go = 0; side *= f.locked ? 0 : 0.35; foxAim(f, T, dt); }
          else if (f.cool <= 0 && d < 130) {               // a few lasers on you at once, more as the rounds go on
            const o = muzzle(f), v = [me.x - o[0], me.y + 1.1 - o[1], me.z - o[2]], l = hypot(...v);
            if (l < 1.1 / W.haze && aiming < Math.min(5, 2 + (wave.n >> 1)) && rayWorld(o, v.map(q => q / l), l) >= l - 1) { aiming++; f.aim = 1.2; f.ax = me.x + rand(-6, 6); f.ay = me.y + rand(0, 3); f.az = me.z + rand(-6, 6); sound.aim(); }
            else { f.cool = 0.3; f.dodge = 0.5; f.side = Math.random() < 0.5 ? -1 : 1; }
          }
        } else if (f.wind > 0) {                           // wind-up, then throw
          f.wind -= dt; go = side = 0; f.flap = 2.4;
          if (f.wind <= 0) {
            for (let i = 0; i < T.shots; i++) throwSnowball(f, T.shots > 1 ? 0.8 + T.shots * 0.3 : 0.8);
            f.cool = T.rest * rand(0.8, 1.4); loadUp(f, 1.5);
          }
        } else if (f.cool <= 0 && !way) makeMove(f, T, d, dx, dz);
        if (level && d < near + (T.boom ? T.trigger || 0.8 : 0)) {
          go = 0;
          if (T.boom) { f.fuse = T.fuse || 0.7; if (T.reach) pop(pick(['Nigel: "Special delivery!"', 'Nigel: "Sign here!"', 'Nigel: "Handle with care!"'])); else cry(T, 1); }
          else if (f.peck <= 0 && Math.abs(me.y - f.y) < 1.6 * Math.max(0.8, f.scale)) { if (!(f.atk > 0)) { f.atk = 0.001; f.struck = false; f.peck = 0.9; } }
        }
        if (f.dodge > 0) { side = f.side; go *= 0.3; }     // walk around whatever is in the way
        const pace = f.speed;
        if (way && f.wind <= 0 && f.fuse <= 0) { side = f.dodge > 0 ? f.side : 0; go = side ? 0.35 : 1; vx = (way[0] * go - way[1] * side) * pace; vz = (way[1] * go + way[0] * side) * pace; }
        else { vx = (dx / d * go - dz / d * side) * pace; vz = (dz / d * go + dx / d * side) * pace; }
      }
      f.x += vx * dt; f.z += vz * dt;
      for (const g of foes) {                              // personal space
        if (g === f) continue;
        const ex = f.x - g.x, ez = f.z - g.z, e = hypot(ex, ez) || 0.01, gap = (T.girth * f.scale + TYPES[g.type].girth * g.scale) * 1.15;
        if (TYPES[g.type].body === 'owl') continue;
        if (e < gap) { f.x += ex / e * (gap - e) * 0.5; f.z += ez / e * (gap - e) * 0.5; }
      }
      const gx = f.x - me.x, gz = f.z - me.z, g = hypot(gx, gz) || 0.01, room = 0.55 + T.nose * f.scale;
      if (!me.driving && g < room && f.air <= 0 && me.y - f.y < 1.2 * f.scale) { const k = Math.min(room - g, 6 * dt); f.x += gx / g * k; f.z += gz / g * k; }     // keeps its face out of yours
      const atCar = pushFromCar(f, T.girth * f.scale);
      const wide = T.girth * f.scale, tight = !T.roam && wide <= 1.7 && (padAt(f.x, f.z) || f.inward);       // breathe in: doors and stairs are narrow
      const r0 = tight ? Math.min(0.42, wide) : wide, long = T.nose * f.scale * 0.85, bumped = long > r0 && headClear(f, long, f.y);
      if (unstick(f, r0, f.y) || bumped || (atCar && !me.driving)) {
        if (f.slide > 0) { f.slide = 0; f.cool = T.rest; puff(f.x, f.y + 0.4, f.z, 16, 4); sound.flump(0.5); }
        else if (f.dodge <= 0) { if (clock - (f.dodgedAt ?? -9) > 3 || (tight && Math.random() < 0.3)) f.side = Math.random() < 0.5 ? -1 : 1; f.dodgedAt = clock; f.dodge = tight ? rand(0.25, 0.6) : rand(0.6, 1.2); }      // keeps going the same way round something big
      }
      const under = terrain(f.x, f.z), stand = floorAt(f.x, f.z, Math.max(f.base ?? under, under));
      f.base = Math.max(stand, (f.base ?? under) - 14 * dt); f.y = f.base + f.air;
      const moved = hypot(f.x - f.lx, f.z - f.lz);
      f.phase += moved * 4.2 / f.scale; f.flap = lerp(f.flap, moved > 0.005 ? 0.35 : 0.1, Math.min(1, dt * 6));
    }
  }

  function damage(f, amount, how, dir) {
    if (f.hp <= 0 || (f.turned > 0 && how !== 'nuke')) return false;
    const S = via, big = S && S.tier > 4, kind = proc(S, f); via = null;       // whatever the effect does mustn't set off another
    if (kind) announce(kind, f, big);
    if (kind === 'mutiny') { turnCoat(f, big); via = S; return false; }
    if (kind === 'snow') iceUp(f, big);
    const dead = wound(f, amount, how, dir); if (CAST[kind]) CAST[kind](f, big);
    via = S; return dead;
  }
  function wound(f, amount, how, dir) {
    if (f.frozen > 0) amount *= 2;
    const plate = TYPES[f.type].armour;                    // crabs shrug off bullets that hit them face on
    if (plate && how === 'shot' && !(f.frozen > 0) && dir[0] * Math.sin(f.yaw) + dir[2] * Math.cos(f.yaw) < -0.35) { amount *= plate; if (clock - (f.pingAt ?? -9) > 0.1) { f.pingAt = clock; sound.clank(); puff(f.x + Math.sin(f.yaw) * 0.8, f.y + 0.6 * f.scale, f.z + Math.cos(f.yaw) * 0.8, 4, 4, [1, 0.8, 0.3], 1, 0.05); } }
    const giant = TYPES[f.type].roam, voice = giant && TYPES[f.type].body !== 'robot' ? 'bear' : TYPES[f.type].body;
    f.hp -= amount; f.hurt = giant ? 0.3 : 1;
    if (giant) { if (!(me.on.camo > 0)) f.awake = true; }
    else { f.grudge = clock + 3; lockOn(f); for (const g of foes) if (g.herd === f.herd && !g.on && hypot(g.x - f.x, g.z - f.z) < 12) { g.grudge = clock + 3; lockOn(g); } }
    puff(f.x, f.y + 0.8 * f.scale, f.z, 8, 3.5, TYPES[f.type].coat);
    if (f.hp > 0 && giant) { if (clock - (f.yelpAt ?? -9) > 0.25) { f.yelpAt = clock; if (voice === 'robot') sound.clank(); else sound.growl(0.4); } return false; }
    if (f.hp > 0) { if (voice === 'bear') sound.growl(0.5); else cry(TYPES[f.type], 0.6); return false; }
    foes.splice(foes.indexOf(f), 1);
    const y = f.y, look = { type: f.type, scale: f.scale, yaw: f.yaw, slide: f.slide > 0 };
    const fling = how === 'saber' ? 2.5 : how === 'bat' ? 17 : how === 'horn' || how === 'nuke' ? 24 : how === 'car' ? 4 + hypot(car.vx, car.vz) * 0.6 : 7;
    const body = part => ({ ...look, part, x: f.x, y, z: f.z, vx: dir[0] * fling + rand(-1, 1), vy: part === 'low' ? 1 : rand(4, 6.5), vz: dir[2] * fling + rand(-1, 1),
      pitch: 0, spin: part === 'low' ? rand(-1, 1) : rand(5, 9) * (Math.random() < 0.5 ? -1 : 1), t: 0 });
    if (giant) topple(f); else if (how === 'saber') corpses.push(body('top'), body('low')); else corpses.push(body('all'));
    puff(f.x, y + 0.8 * f.scale, f.z, 26 * f.scale, 5);
    if (voice === 'bear') sound.growl(1); else if (voice === 'fox' || voice === 'wolf' || voice === 'hare') sound.yip(); else if (voice === 'owl' && TYPES[f.type].skin !== 'drone') sound.hoot(); else if (voice === 'snowman') sound.flump(1); else if (voice === 'crab') sound.crash(0.4); else cry(TYPES[f.type], 1);
    stats.kills++; if (mode === 'playing' && how !== 'nuke') decorate(f, how); if (f.ice && f.frozen > 0) frost(f.x, f.y, f.z, 5, false);
    if (corpses.length > 45) corpses.splice(corpses.findIndex(c => !c.wreck), 1);
    if (mode === 'playing') {                              // every kill keeps you going a little longer
      me.hp = Math.min(100, me.hp + 2);
      for (const c of CLASSES) { const A = me.arms[c], G = A && ARMS[A.id]; if (G && G.spare && c !== 'Wonder' && c === gun.cls) A.spare = Math.min(G.spare, A.spare + Math.ceil(G.mag * 0.1)); }
    }
    for (let i = 0; i < (TYPES[f.type].splits || 0); i++) spawn('snowkid', { x: f.x, z: f.z });
    if (TYPES[f.type].boss || Math.random() < 0.04) dropChest(f.x + 0.8, f.z, !!TYPES[f.type].boss);
    stats.combo = clock - stats.comboAt < 4 ? Math.min(config.combo, stats.combo + 1) : 1; stats.comboAt = clock;
    if (TYPES[f.type].boom) explode(f);
    if (TYPES[f.type].boss) banner(`${TYPES[f.type].name} removed`, 'This result is no longer available');
    return true;
  }
  // Giants don't fly off: they go over like a tree
  function topple(f) {
    corpses.push({ type: f.type, scale: f.scale, yaw: f.yaw, morph: f.morph, wreck: true, x: f.x, y: terrain(f.x, f.z), z: f.z, t: 0, phase: f.phase });
    sound.horn(); sound.stomp(); shake = 1;
    for (let i = 0; i < 3; i++) puff(f.x + rand(-2, 2), f.y + rand(1, 5), f.z + rand(-2, 2), 30, 10, i ? TYPES[f.type].coat : [1, 0.6, 0.2], i ? 0 : 1, 0.22);
    for (let i = 0; i < 2; i++) dropChest(f.x + rand(-4, 4), f.z + rand(-4, 4), true);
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

  /* ---------- Sniper ---------- */
  const eyePos = () => [me.x, me.eyeY + me.dip + 1.65 - me.low, me.z];
  // The flying-camera feel: look eases in, the view leans into turns and strafes, and widens with speed.
  // Rolling and zooming happen around the crosshair, so shots still go exactly where it points.
  function glide(dt) {
    if (!(dt > 0)) return;                                 // two frames can share a timestamp
    const soft = calm ? 0 : config.glide, k = soft ? 1 - Math.exp(-lerp(26, 60, gun.scope) / soft * dt) : 1, tx = me.turnX * k, was = me.pitch;
    me.turnX -= tx; me.yaw += tx; me.pitch = clamp(me.pitch + me.turnY * k, -1.5, 1.5); me.turnY -= me.turnY * k;
    me.spin += (clamp(tx / dt, -7, 7) - me.spin) * (1 - Math.exp(-9 * dt));
    const c = Math.cos(me.yaw), s = Math.sin(me.yaw), side = me.vx * c - me.vz * s, v = hypot(me.vx, me.vz), out = 1 - gun.scope * 0.85;
    const bank = me.driving ? 0 : (clamp(me.spin * 0.034 - side * 0.0062, -0.17, 0.17) + (me.slide > 0 ? 0.075 : 0)) * soft * out;
    me.lean += ((me.wall ? me.wall.nz * s - me.wall.nx * c : 0) * 0.23 * soft * out - me.lean) * (1 - Math.exp(-9 * dt));      // away from the wall you're running on
    me.low += ((me.slide > 0 && !me.driving ? 0.85 : 0) - me.low) * (1 - Math.exp(-(me.slide > 0 ? 16 : 10) * dt)); if (me.driving) me.slide = 0;
    me.bank += (bank - me.bank) * (1 - Math.exp(-6.5 * dt));
    me.wide += ((me.driving ? car.juice * 15 * soft : clamp((v - 7) / 12, 0, 1.8) * 13 * soft * (1 - gun.scope)) - me.wide) * (1 - Math.exp(-4.5 * dt));
    me.eyeY = me.driving ? me.y : clamp(me.eyeY + (me.y - me.eyeY) * (1 - Math.exp(-(me.ground ? 16 : 40) * dt)), me.y - 0.35, me.y + 0.35);      // floats over the bumps
    me.dipV += (-me.dip * 170 - me.dipV * 17) * dt; me.dip = calm ? 0 : clamp(me.dip + me.dipV * dt, -0.4, 0.15);
    me.lagX += (clamp(me.spin * 0.018 - side * 0.0022, -0.09, 0.09) - me.lagX) * (1 - Math.exp(-10 * dt)); me.lagY += (clamp((me.pitch - was) / dt * 0.012 + me.vy * 0.004, -0.06, 0.06) - me.lagY) * (1 - Math.exp(-10 * dt));
  }
  const aimYaw = () => me.yaw + me.swayX, aimPitch = () => clamp(me.pitch + me.swayY + me.kick, -1.55, 1.55);
  const scoped = () => gun.scope >= 0.9 && gun.cls === 'Sniper';
  const quickLeft = () => scoped() ? clamp(1 - (clock - gun.upAt) / (config.quickWindow * (me.cig > 0 ? 2 : 1)), 0, 1) : 0;

  const slot = () => me.arms[gun.cls], spec = () => tuned(slot());
  const full = id => ({ id, ammo: ARMS[id].mag, spare: ARMS[id].spare ?? Infinity });
  function reload() {
    const A = slot(), S = spec();
    if (gun.reload > 0) return;
    if (A.ammo === S.mag) { if (!gun.show && gun.bolt <= 0 && gun.draw <= 0) { gun.show = SHOW; flair(); sound.twirl(); } return; }      // nothing to load: show off
    if (!A.spare) {
      if (A.ammo) return;
      pop(`${S.name} is empty`); switchTo(CLASSES.find(c => me.arms[c] && (me.arms[c].ammo || me.arms[c].spare)));
      return;
    }
    if (gun.bolt > 0 && S.rate > 0.4) { gun.again = true; return; }        // finish working the action first
    const n = Math.min(S.mag - A.ammo, A.spare), H = HANDLING[A.id] || {}, singles = H.how === 'shells';
    gun.reloadFor = singles ? LEAD + n * EACH + TAIL : S.reload * config.reloadPace;
    gun.reload = gun.reloadFor; gun.dry = !A.ammo; gun.had = A.ammo; gun.toLoad = n; gun.show = 0; gun.mustRelease = !!S.bolt; flair(); gun.todo = [];
    const T = gun.reloadFor, at = (p, f) => gun.todo.push({ t: p * T, f }), brass = (n, ...a) => () => { for (let i = 0; i < n; i++) eject(...a); };
    if (singles) {
      at(0.02, () => sound.part('move'));
      for (let i = 0; i < n; i++) gun.todo.push({ t: LEAD + (i + 0.7) * EACH, f() { A.ammo++; A.spare--; gun.toLoad--; sound.part('shell'); } });
      gun.todo.push({ t: T - TAIL * 0.72, f: () => sound.part('back') }, { t: T - TAIL * 0.7, f: () => sound.twirl() }, { t: T - TAIL * 0.2, f: () => sound.part('home') });
    } else if (H.how === 'break') { at(0.08, () => sound.part('out')); at(0.2, brass(2 - A.ammo, 'shell', [0, 0.03, 0.02], [0.3, 2.6, 2.2])); at(0.48, () => sound.part('shell')); at(0.55, () => sound.part('shell')); at(0.7, () => sound.part('slam')); at(0.74, () => sound.twirl()); }
    else if (H.how === 'wheel') { at(0.1, () => sound.part('out')); at(0.26, brass(6 - A.ammo, 'case', [-0.04, 0, 0.1], [-0.5, -0.4, 1.4])); at(0.5, () => sound.part('in')); at(0.55, () => sound.part('ratchet')); at(0.68, () => sound.part('slam')); at(0.72, () => sound.twirl()); }
    else if (H.how === 'clip') { if (!gun.dry) { at(0.12, () => sound.part('back')); at(0.18, () => { sound.part('ping'); eject('clip', [0, 0.05, -0.02], [0.35, 2.6, 0.6], 2.5); }); } at(0.44, () => sound.part('in')); at(0.57, () => { sound.part('home'); sound.part('slam'); }); at(0.7, () => sound.twirl()); }
    else if (H.how === 'front') { at(0.05, () => sound.part('move')); at(0.44, () => sound.part('in')); at(0.6, () => sound.part('slam')); at(0.68, () => sound.twirl()); }
    else {
      at(0.14, () => sound.part('out')); at(0.49, () => sound.part('in')); at(0.53, () => sound.part('slam'));
      if (gun.dry && H.how === 'bolt') { at(0.66, () => sound.part('home')); at(0.73, () => sound.part('lock')); } else if (gun.dry && H.pull) { at(0.61, () => sound.part('back')); at(0.7, () => sound.part('home')); } else if (gun.dry && H.how === 'pistol') at(0.62, () => sound.part('home'));
      at(0.76, () => H.end === 'rev' ? sound.part('ratchet') : sound.twirl());
    }
  }
  // How each gun is handled. how: what kind of loading. end: the flourish it finishes on. pull: where its charging handle is.
  // hold: the bottom of its magazine, where your hand goes
  const LEAD = 0.2, EACH = 0.1, TAIL = 0.36;               // shotgun shells, in seconds
  const HANDLING = {
    bolt: { how: 'bolt', end: 'roll', hold: [-0.1, -0.03] }, marksman: { end: 'roll', pull: [-0.045, 0.03, 0.1], hold: [-0.14, -0.05] }, rail: { end: 'roll', pull: [-0.06, 0.024, -0.02], hold: [-0.11, -0.05] },
    pump: { how: 'shells', end: 'flip' }, double: { how: 'break', end: 'flip' }, sweeper: { end: 'roll', pull: [-0.06, 0.02, 0], hold: [-0.18, -0.07] },
    smg: { end: 'flip', pull: [-0.045, 0.024, -0.1], hold: [-0.18, -0.08] }, garand: { how: 'clip', end: 'roll' }, rifle: { end: 'roll', pull: [-0.02, 0.026, 0.14], hold: [-0.17, -0.1] }, minigun: { end: 'rev', hold: [-0.18, 0] },
    sidearm: { how: 'pistol', end: 'flip', hold: [-0.155, 0.155] }, revolver: { how: 'wheel', end: 'flip' }, burst: { end: 'flip', pull: [-0.04, 0.02, 0.05], hold: [-0.18, -0.02] },
    rocket: { how: 'front', end: 'turn' }, grenade: { end: 'flip', hold: [-0.075, -0.06], whirl: true }, avalanche: { end: 'turn', hold: [-0.155, -0.03] }, flame: { end: 'roll', hold: [-0.135, 0] }, freeze: { end: 'turn', hold: [-0.135, -0.06] }, laser: { end: 'roll', hold: [-0.125, -0.055] },
    arc: { end: 'roll', hold: [-0.145, -0.05] }, hole: { end: 'turn', hold: [-0.14, -0.05] }, horn: { end: 'flip', hold: [-0.15, -0.02] }, goose: { end: 'roll', hold: [-0.155, -0.04] }, sat: { end: 'turn', hold: [-0.105, -0.03] }, lucky: { end: 'turn', hold: [-0.12, -0.04] }
  };
  // Throw a spent case out of the gun. at and v are in the gun's own directions: right, up, back
  function eject(what, at, v, life = 1.6) {
    const m = gun.port; if (!m || scoped()) return;
    const w = (q, o = 0) => [0, 1, 2].map(i => m[i] * q[0] + m[4 + i] * q[1] + m[8 + i] * q[2] + o * m[12 + i]), p = w(at, 1), j = () => rand(0.8, 1.2), u = w([v[0] * j(), v[1] * j(), v[2] * j()]);
    bits.push({ case: what, x: p[0], y: p[1], z: p[2], vx: u[0] + me.vx, vy: u[1] + me.vy * 0.5, vz: u[2] + me.vz, r: 0, t: 0, life, spin: rand(14, 26), yaw: rand(0, TAU), color: [1, 1, 1], glow: 0 });
  }
  // What happens after each shot, for guns with something to work by hand
  function cycle(S, A) {
    const T = S.rate, at = (p, f) => gun.todo.push({ t: p * T, f }), H = HANDLING[A.id]; gun.dry = !A.ammo; gun.todo = [];
    if (T > 0.4) { flair(); if (gun.lastExtra && Math.random() < 0.7) gun.extra = 1; gun.lastExtra = gun.extra > 1; }
    if (H.how === 'bolt') { at(0.27, () => sound.part('lock')); at(0.45, () => { sound.part('back'); eject('rifle', [0.03, 0.03, -0.02], [1.7, 1.9, 0.5], 2.5); }); if (A.ammo) { at(0.62, () => sound.part('home')); at(0.75, () => sound.part('lock')); if (gun.extra > 1) at(0.76, () => sound.twirl()); } }
    else if (A.id === 'pump') { at(0.32, () => { sound.part('back'); eject('shell', [0.035, 0.01, -0.02], [1.9, 1.3, 0.3], 2.5); }); at(0.62, () => sound.part('home')); if (gun.extra > 1) at(0.2, () => sound.twirl()); }
    else if (A.id === 'rail') { at(0.3, () => { sound.part('back'); eject('cell', [-0.03, 0.03, -0.02], [-1.6, 1.6, 0.4], 2.5); }); at(0.5, () => sound.part('home')); }
    else if (A.id === 'revolver') at(0.6, () => sound.part('lock'));
    else if (A.id === 'grenade') at(0.4, () => sound.part('ratchet'));
    else if (A.id === 'garand') { eject('rifle', [0.03, 0.035, 0], [1.4, 1.9, 0.2], 1.4); if (!A.ammo) { sound.part('ping'); eject('clip', [0, 0.05, -0.02], [0.35, 3, 0.8], 2.5); } }
    else if (['marksman', 'sweeper', 'smg', 'rifle', 'minigun', 'sidearm', 'burst'].includes(A.id)) eject(A.id === 'sweeper' ? 'shell' : A.id === 'marksman' || A.id === 'rifle' ? 'rifle' : 'case', [0.03, 0.03, 0], [1.6, 1.5, 0.4], A.id === 'minigun' || A.id === 'smg' ? 0.8 : 1.4);
  }
  const SHOW = 0.75, flair = () => { gun.flair = Math.random() < 0.5 ? -1 : 1; gun.extra = Math.random() < 0.35 ? 2 : 1; };
  // How the weapon flies about, p from 0 to 1: [x, y, z, yaw, pitch, roll]. It always ends exactly where it started.
  function swag(S, p) {
    const ease = (a, b) => { const k = clamp((p - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }, arc = Math.sin(clamp(p, 0, 1) * Math.PI), up = Math.sin(ease(0.1, 0.9) * Math.PI), way = gun.flair || 1, more = gun.extra || 1, far = -up * S.tip * 0.75;
    switch (S.cls) {
      case 'Sniper': return [-0.05 * arc, 0.17 * up, -0.06 * arc, 0.5 * arc * way, 0.28 * arc, TAU * ease(0.15, 0.85) * more * way];                                   // tossed and barrel-rolled
      case 'Shotgun': return [0.03 * arc, 0.1 * up, far, 0, TAU * ease(0.25, 0.95), 0.35 * arc * way];                                                                // flip-cocked
      case 'Automatic': return [-0.08 * arc, 0.06 * arc, -0.05 * arc, 0.45 * Math.sin(ease(0, 0.6) * Math.PI), 0.3 * arc, -0.95 * Math.sin(ease(0, 0.65) * Math.PI) + TAU * ease(0.62, 1) * way];
      case 'Pistol': return [0, 0.05 * arc, -up * 0.16, 0, TAU * 2 * more * ease(0.08, 0.92), 0.25 * arc * way];                                                     // round the trigger finger
      case 'Launcher': return [0.05 * arc, 0.24 * up, far * 0.9, TAU * ease(0.1, 0.9) * way, 0.25 * arc, 0.5 * arc];                                                     // helicoptered overhead
    }
    return [-0.09 * arc, 0.13 * arc + Math.sin(p * 18) * 0.012 * arc, far * 0.8, TAU * ease(0.1, 0.9) * way, 0.35 * arc, TAU * ease(0.05, 0.95) * more];                    // floats and gyrates
  }
  function switchTo(cls) {
    if (!cls || !me.arms[cls] || cls === gun.cls) return;
    gun.todo = []; gun.again = false; gun.cls = cls; gun.bolt = gun.reload = gun.scope = gun.spin = 0; gun.draw = 0.28; gun.show = 0; gun.mustRelease = false; flair(); sound.scope(); hiss(1800, 1200, 0.07, 0.3, 'bandpass');
  }

  // The dynamite on a postie's chest: a box across the front of him. Distance to it along a line, or Infinity
  function vestHit(f, o, d) {
    if (TYPES[f.type].body !== 'walrus') return Infinity;
    const s = Math.sin(f.yaw), c = Math.cos(f.yaw), k = f.scale, x = o[0] - f.x, z = o[2] - f.z, from = [x * c - z * s, o[1] - f.y, x * s + z * c], dir = [d[0] * c - d[2] * s, d[1], d[0] * s + d[2] * c];
    if (dir[2] > -0.1) return Infinity;                    // from behind there's a walrus in the way
    let t0 = 0, t1 = Infinity;
    for (const [i, lo, hi] of [[0, -0.4, 0.4], [1, 0.68, 1.18], [2, 0.36, 0.6]]) {
      if (Math.abs(dir[i]) < 1e-6) { if (from[i] < lo * k || from[i] > hi * k) return Infinity; continue; }
      const a = (lo * k - from[i]) / dir[i], b = (hi * k - from[i]) / dir[i]; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
    }
    return t0 <= t1 && t0 > 0 ? t0 : Infinity;
  }
  const SET_OFF = 1e6;                                     // any bullet will do it
  // Everything a line hits before the first wall, nearest first
  function lineUp(o, d, wide = 1) {
    const wall = rayWorld(o, d), hits = [];
    for (const f of foes) {
      if (f.turned > 0) continue;                          // your shots go past your own side
      const boomAt = vestHit(f, o, d); if (boomAt < wall) { hits.push({ f, t: boomAt, head: false, vest: true }); continue; }
      for (const [i, s] of hitSpheres(f).entries()) {
        const x = o[0] - s[0], y = o[1] - s[1], z = o[2] - s[2], r = Math.max(s[3], 0.24) * wide;
        const b = x * d[0] + y * d[1] + z * d[2], q = b * b - (x * x + y * y + z * z - r * r);
        if (q < 0) continue;
        const t = -b - Math.sqrt(q);
        if (t > 0 && t < wall) { hits.push({ f, t, head: i === 0 }); break; }
      }
    }
    return { wall, hits: hits.sort((p, q) => p.t - q.t) };
  }
  const stray = loose => { const a = rand(0, TAU), k = Math.sqrt(Math.random()) * loose; return facing(aimYaw() + Math.cos(a) * k, clamp(aimPitch() + Math.sin(a) * k, -1.55, 1.55)); };
  function muzzleAt(o, d) {
    const off = scoped() ? 0.02 : 0.2 * (1 - gun.scope);
    return [o[0] + Math.cos(me.yaw) * off + d[0], o[1] - 0.12 + d[1], o[2] - Math.sin(me.yaw) * off + d[2]];
  }

  function fire() {
    if (me.climb) return;                                  // hands full
    const S = spec(), before = stats.shots;
    via = S; shoot(); via = null;
    if (stats.shots !== before) me.kick = Math.min(0.12, me.kick + S.kick);      // recoil only once the shot has left
  }
  function shoot() {
    if (gun.reload > 0 && HANDLING[slot().id].how === 'shells' && slot().ammo && gun.draw <= 0 && !gun.wheel) { gun.reload = 0; gun.todo = []; }        // a shotgun can stop loading and fire what it's got
    if (gun.bolt > 0 || gun.reload > 0 || gun.draw > 0 || gun.wheel) return;
    const S = spec(), A = slot(), o = eyePos();
    if (!A.ammo) { sound.empty(); reload(); return; }
    if (S.spinUp && gun.spin < S.spinUp) return;
    const rising = S.cls === 'Sniper' && gun.want && gun.scope > 0.45 && !scoped(), quick = quickLeft() > 0 || rising, hip = gun.scope < 0.15;     // a hair early still counts
    A.ammo--; gun.bolt = S.rate; if (S.bolt) gun.mustRelease = true; stats.shots++; if (!S.spray) cycle(S, A);
    if (S.spray) { spray(S, o); return; }
    if (S.wonder) { flash = 1; wonder(S, o); return; }
    flash = 1; shake = Math.max(shake, S.kick * 4); sound.gun(S.snd);
    if (S.shell) {
      const d = stray(0.004), m = muzzleAt(o, d);
      if (blocked(...m)) for (let i = 0; i < 3; i++) m[i] = o[i];
      shells.push({ kind: S.shell, S, x: m[0], y: m[1], z: m[2], vx: d[0] * S.speed, vy: d[1] * S.speed + (S.fall ? 2 : 0), vz: d[2] * S.speed, t: 0 });
      return;
    }
    if (S.cls === 'Sniper') { snipe(S, o, quick, hip); return; }
    // Pellets and bullets: add up what each target takes, then hurt it once
    const took = new Map();
    for (let i = 0; i < (S.pellets || 1); i++) {
      const d = stray(S.spread * lerp(1, S.pellets ? 0.75 : 0.35, gun.scope)), { wall, hits } = lineUp(o, d), stop = S.pierce ? hits.length : 1;
      for (const { f, t, head, vest } of hits.slice(0, stop)) {
        const q = took.get(f) || { dmg: 0, head: false, d };
        q.dmg += S.dmg * (head ? S.head || 1.3 : 1) * clamp(1.6 - t / S.range * 0.6, 0.25, 1); q.head ||= head; if (vest) { q.dmg = SET_OFF; q.vest = true; } took.set(f, q);
      }
      const far = hits.length && !S.pierce ? hits[0].t : wall;
      shootCars(o, d, far, S.dmg);
      if (far === wall && wall < 419 && (i < 4)) puff(o[0] + d[0] * wall, o[1] + d[1] * wall, o[2] + d[2] * wall, 4, 3);
      if (i < 6) trails.push({ a: muzzleAt(o, d), b: o.map((v, k) => v + d[k] * Math.min(far, 120)), t: S.auto ? 0.2 : 0.1, gold: true, color: S.fx && FX[S.fx].color });
    }
    for (const [f, q] of took) {
      blow = { cls: S.cls, head: q.head, vest: q.vest, last: !A.ammo && S.mag > 2 }; const dead = damage(f, q.dmg, 'shot', q.d); blow = null; hitMark(dead, q.head);
      if (dead) award(TYPES[f.type].worth + (q.vest ? 150 : q.head ? 50 : 0), q.vest ? 'Return to sender' : q.head ? 'Headshot' : `${TYPES[f.type].name} destroyed`);
    }
  }

  function snipe(S, o, quick, hip) {
    // The scope makes it true; from the hip it goes roughly that way.
    const d = stray(quick || scoped() ? 0 : 0.055 * (1 - gun.scope) + 0.01);
    let { wall, hits } = lineUp(o, d, quick ? 1.25 : 1), kills = 0;
    for (const { f, head, vest } of hits) {
      const sliding = f.slide > 0;
      blow = { cls: 'Sniper', head, vest, quick, hip: hip && !quick, last: !slot().ammo }; const dead = damage(f, vest ? SET_OFF : quick ? S.quick : head ? S.head : hip ? S.hip : S.dmg, 'shot', d); blow = null;
      hitMark(dead);
      if (!dead) continue;
      kills++;
      const worth = TYPES[f.type].worth;
      if (vest) { if (quick) { stats.quick++; sound.quick(); } award(worth + 150 + (quick ? 150 : 0), quick ? 'Quickscope, return to sender' : 'Return to sender', 'gold'); }
      else if (quick) { stats.quick++; sound.quick(); award(worth + 150 + (head ? 50 : 0), head ? 'Quickscope headshot' : 'Quickscope', 'gold'); }
      else if (hip) award(worth + 200, 'No-scope', 'gold');
      else award(worth + (head ? 75 : 0) + (sliding ? 50 : 0), head ? 'Headshot' : `${TYPES[f.type].name} destroyed`);
    }
    if (kills > 1) { medal('collateral'); pop(`${kills} in one shot +${earn(kills * 100)}`, 'gold'); }
    shootCars(o, d, wall, quick ? 400 : S.dmg);
    const end = o.map((v, k) => v + d[k] * wall);
    if (wall < 419) puff(...end, 14, 4);
    trails.push({ a: muzzleAt(o, d), b: end, t: 0, gold: quick, color: S.beam || (S.fx && FX[S.fx].color), wide: S.beam ? 2.6 : 1 });
  }

  // Flames, frost and lasers: held down, many small ticks
  function spray(S, o) {
    const d = facing(aimYaw(), aimPitch()), m = muzzleAt(o, d);
    if (clock - gun.hiss > 0.11) { gun.hiss = clock; if (S.spray === 'flame') hiss(900, 300, 0.2, 0.4); else if (S.spray === 'freeze') hiss(6500, 4200, 0.18, 0.2, 'bandpass'); else tone('sawtooth', 210, 190, 0.14, 0.1); }
    if (S.spray === 'laser') {
      const { wall, hits } = lineUp(o, d, 1.15), hit = hits[0], far = Math.min(hit ? hit.t : wall, S.range), end = o.map((v, k) => v + d[k] * far);
      trails.push({ a: m, b: end, t: 0.24, color: [0.85, 0.35, 1], wide: 2.4 });
      if (far < S.range) puff(...end, 2, 3, [1, 0.6, 1], 1, 0.05);
      shootIce(o, d, far, S.dmg);
      if (hit && hit.t < S.range) { const dead = damage(hit.f, hit.vest ? SET_OFF : S.dmg * (hit.head ? 1.5 : 1), 'shot', d); hitMark(dead, hit.head); if (dead) award(TYPES[hit.f.type].worth + 25, 'Melted'); }
      return;
    }
    const ice = S.spray === 'freeze'; shootIce(o, d, S.range, S.dmg);
    for (let i = 0; i < 8 && bits.length < 600; i++) {
      const q = stray(ice ? 0.07 : 0.13), v = S.range * rand(1.8, 2.4);
      bits.push({ x: m[0], y: m[1], z: m[2], vx: q[0] * v + me.vx, vy: q[1] * v + 1.5, vz: q[2] * v + me.vz, r: ice ? 0.045 : rand(0.05, 0.17), t: 0, life: rand(0.3, 0.5), color: ice ? [0.65, 0.9, 1] : [1, rand(0.3, 0.75), 0.08], glow: ice ? 0.6 : 1 });
    }
    for (const f of [...foes]) {
      const T = TYPES[f.type];
      if (!hitSpheres(f).some(q => {
        const v = [q[0] - o[0], q[1] - o[1], q[2] - o[2]], l = hypot(...v) || 0.01, a = (v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / l;
        return l < S.range + q[3] && a > Math.cos((ice ? 0.1 : 0.17) + Math.atan(q[3] / l)) && rayWorld(o, v.map(k => k / l), l) > l - q[3] - 0.5;
      })) continue;
      if (ice) { if (!(f.frozen > 0) && (f.chill = (f.chill || 0) + (T.roam ? 0.011 : T.boss ? 0.018 : T.body === 'bear' ? 0.05 : 0.1)) >= 1) freeze(f, T.boss ? 1.8 : 4); }
      else f.burn = 3;
      const dead = damage(f, S.dmg, 'blast', d); hitMark(dead); if (dead) award(T.worth + 25, ice ? 'Shattered' : 'Roasted');
    }
  }
  // A crackling line of light from a to b
  function zap(a, b, color, wide = 1.6, life = 0) {        // give it a life and it hangs in the air flickering, with side branches
    const l = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = clamp(Math.ceil(l / 2), 2, 9); let from = a;
    for (let i = 1; i <= n; i++) { const k = i / n, w = i < n ? 0.5 : 0, to = a.map((v, j) => lerp(v, b[j], k) + rand(-w, w)); trails.push({ a: from, b: to, t: 0, color, wide, core: true, life }); if (life && i < n && Math.random() < 0.55) { const mid = to.map((v, j) => v + (b[j] - a[j]) / n * 0.7 + rand(-1.3, 1.3)), tip = mid.map(v => v + rand(-0.9, 0.9)); trails.push({ a: to, b: mid, t: 0, color, wide: wide * 0.55, core: true, life }, { a: mid, b: tip, t: 0, color, wide: wide * 0.35, core: true, life }); } from = to; }
  }
  const heart = f => [f.x, f.y + TYPES[f.type].mid * f.scale, f.z];
  function wonder(S, o) {
    const d = facing(aimYaw(), aimPitch()), m = muzzleAt(o, d); if (blocked(...m)) for (let i = 0; i < 3; i++) m[i] = o[i];
    if (S.wonder === 'lucky') { const id = pick(['arc', 'hole', 'horn', 'goose', 'sat']); pop(`Feeling lucky: ${ARMS[id].name}`, 'gold'); wonder(tuned({ ...slot(), id }), o); return; }
    if (S.wonder === 'arc') {
      hiss(9000, 1200, 0.3, 0.8, 'bandpass'); tone('sawtooth', 1400, 90, 0.28, 0.25); shake = Math.max(shake, 0.25);
      const near = (from, reach, test) => { let best = null, most = reach; for (const f of foes) { if (done.has(f) || f.turned > 0 || (TYPES[f.type].roam && f.air < -1.2)) continue; const h = heart(f), l = hypot(h[0] - from[0], h[1] - from[1], h[2] - from[2]) - TYPES[f.type].girth * f.scale; if (l < most && test(h, l)) { most = l; best = f; } } return best; };
      const done = new Set(), ahead = near(o, 55, h => { const v = h.map((k, i) => k - o[i]), l = hypot(...v) || 1; return (v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / l > 0.965 && rayWorld(o, v.map(k => k / l), l) > l - 1; });
      if (!ahead) { zap(m, o.map((k, i) => k + d[i] * Math.min(30, rayWorld(o, d))), S.glow); return; }
      let from = m, f = ahead, kills = 0;
      for (let i = 0; f && i < 12; i++) {
        done.add(f); const h = heart(f), l = hypot(h[0] - from[0], h[2] - from[2]) || 1; zap(from, h, S.glow, 2); puff(...h, 6, 5, S.glow, 1, 0.07);
        const T = TYPES[f.type], dead = damage(f, S.dmg * 0.94 ** i, 'blast', [(h[0] - from[0]) / l, 0, (h[2] - from[2]) / l]); hitMark(dead);
        if (dead) { kills++; award(T.worth + 40, 'Electrified'); }
        from = h; f = near(h, 11, () => true);
      }
      if (kills > 2) { pop(`${kills} chained +${earn(kills * 75)}`, 'gold'); }
    } else if (S.wonder === 'horn') {
      sound.horn(); sound.stomp(); shake = 0.9; fields.push({ kind: 'horn', x: m[0], y: m[1], z: m[2], d, t: 0, life: 0.55, range: S.range });
      if (!me.driving) { me.vx -= d[0] * 5; me.vz -= d[2] * 5; }
      let kills = 0;
      for (const f of [...foes]) {
        const T = TYPES[f.type], h = heart(f), v = h.map((k, i) => k - o[i]), l = hypot(...v) || 0.1;
        if (l - T.girth * f.scale > S.range || (l > 2.5 && (v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / l < 0.72)) continue;
        const n = hypot(v[0], v[2]) || 1, dead = damage(f, S.dmg * (1 - l / S.range * 0.65), 'horn', [v[0] / n, 0, v[2] / n]);
        hitMark(dead); if (dead) { kills++; award(T.worth + 40, 'Blown away'); } else if (!T.roam) { f.shove = 26; f.sx = v[0] / n; f.sz = v[2] / n; f.fuse = f.aim = 0; f.locked = false; }
      }
      if (kills > 2) { pop(`${kills} blown away +${earn(kills * 75)}`, 'gold'); }
      for (const b of balls) if (hypot(b.x - o[0], b.z - o[2]) < S.range) b.gone = true;
    } else if (S.wonder === 'geese') {
      sound.gun(S.snd); sound.honk();
      for (let i = 0; i < 5; i++) { const q = facing(aimYaw() + (i - 2) * 0.22, clamp(aimPitch() + 0.18, -1.4, 1.4)); shells.push({ kind: 'goose', S, x: m[0], y: m[1], z: m[2], vx: q[0] * S.speed, vy: q[1] * S.speed, vz: q[2] * S.speed, t: 0, n: i }); }
    } else if (S.wonder === 'beam') {
      tone('sine', 300, 1500, 0.8, 0.25); const l = Math.min(120, rayWorld(o, d));
      fields.push({ kind: 'beam', S, x: o[0] + d[0] * l, z: o[2] + d[2] * l, t: -0.5, life: S.life, tick: 0 });
    } else { sound.gun(S.snd); shells.push({ kind: S.shell, S, x: m[0], y: m[1], z: m[2], vx: d[0] * S.speed, vy: d[1] * S.speed + 2, vz: d[2] * S.speed, t: 0 }); }
  }
  // Black holes, horn blasts and beams from orbit
  function stepFields(dt) {
    for (const q of fields) {
      q.t += dt;
      if (q.kind === 'hole') {
        if (Math.random() < 0.5) { const a = rand(0, TAU), l = rand(4, 9); bits.push({ x: q.x + Math.cos(a) * l, y: q.y + rand(-1, 2), z: q.z + Math.sin(a) * l, vx: -Math.cos(a) * l * 2.2, vy: 2.5, vz: -Math.sin(a) * l * 2.2, r: 0.1, t: 0, life: 0.45, color: [0.7, 0.35, 1], glow: 1 }); }
        if (Math.floor(q.t * 5) !== Math.floor((q.t - dt) * 5)) tone('sine', 70, 45, 0.25, q.C ? 0.2 : 0.4);
        for (const f of [...foes]) {
          const T = TYPES[f.type], h = heart(f), x = q.x - h[0], y = q.y - h[1], z = q.z - h[2], l = hypot(x, z) || 0.1;
          const far = q.far || 17; if (T.roam || l > far || f.turned > 0) continue;
          const v = Math.min(l, (T.boss ? 3 : 7 + (far - l) * 0.9) * dt); f.x += (x / l * v) - (T.boss ? 0 : z / l * v * 0.8); f.z += (z / l * v) + (T.boss ? 0 : x / l * v * 0.8);
          if (T.boss) continue;
          f.held = 0.12; f.aim = f.fuse = f.slide = f.dive = 0; f.locked = false; f.yaw += dt * 9; f.phase += dt * 20; f.flap = 2.2;
          f.y = Math.max(terrain(f.x, f.z), f.y + clamp(y + Math.sin(clock * 5 + f.phase0) * 0.8, -4, 4) * dt * (l < 7 ? 2.5 : 0));
        }
        if (q.dot && (q.tick = (q.tick || 0) - dt) <= 0) { q.tick = 0.25; for (const f of [...foes]) if (hypot(f.x - q.x, f.z - q.z) < q.far * 0.7) strike(f, q.dot, FORCE.star, q.x, q.z); }
        if (q.t > q.life && q.fling) for (const f of foes) { const a = f.x - q.x, b = f.z - q.z, l = hypot(a, b) || 1; if (l > q.S.reach + 3 || TYPES[f.type].roam || f.turned > 0) continue; const w = l > 0.6 ? Math.atan2(b, a) : rand(0, TAU); f.held = 0; f.sx = Math.cos(w); f.sz = Math.sin(w); if (TYPES[f.type].body === 'owl' || TYPES[f.type].boss) f.shove = q.fling; else Object.assign(f, { air: Math.max(0.1, f.y - terrain(f.x, f.z)), rise: 6.5, dx: f.sx, dz: f.sz, hopV: q.fling }); }        // up, out and away
        if (q.t > q.life) { if (q.C) { burst(q.x, q.y, q.z, q.C, q.dot ? 6.5 : 3.5, q.dot ? 0.65 : 0.45); shock(q.x, q.z, q.dot ? 9 : 6, q.C, 18); tone('sine', 150, 32, 0.8, 0.45); } blast(q.x, q.y, q.z, q.S); puff(q.x, q.y, q.z, q.C ? 24 : 60, q.C ? 9 : 14, [0.7, 0.35, 1], 1, q.C ? 0.11 : 0.16); shake = q.C ? Math.max(shake, clamp(0.35 - hypot(me.x - q.x, me.z - q.z) / 80, 0, 0.3)) : 1; }
      } else if (q.kind === 'beam') {
        const o = eyePos(), d = facing(aimYaw(), aimPitch()), l = Math.min(120, rayWorld(o, d)), x = o[0] + d[0] * l - q.x, z = o[2] + d[2] * l - q.z, n = hypot(x, z), v = Math.min(n, 26 * dt);
        if (n > 0.01) { q.x += x / n * v; q.z += z / n * v; }
        if (q.t < 0) continue;
        const y = terrain(q.x, q.z); puff(q.x + rand(-2, 2), y + 0.2, q.z + rand(-2, 2), 2, 9, [1, rand(0.4, 0.8), 0.2], 1, 0.12); shake = Math.max(shake, clamp(0.5 - hypot(me.x - q.x, me.z - q.z) / 60, 0, 0.35));
        if ((q.tick -= dt) > 0) continue;
        q.tick = 0.1; tone('sawtooth', 95, 80, 0.13, 0.22); hiss(1600, 700, 0.12, 0.25);
        for (const f of [...foes]) {
          const T = TYPES[f.type], a = f.x - q.x, b = f.z - q.z, k = hypot(a, b) || 1;
          if (k > q.S.reach + T.girth * f.scale || (T.roam && f.air < -1.2)) continue;
          f.burn = 2; via = q.S; const dead = damage(f, q.S.dmg, 'blast', [a / k, 0, b / k]); via = null; hitMark(dead); if (dead) award(T.worth + 40, 'Seen from space');
        }
      }
    }
    fields = fields.filter(q => q.t < q.life);
  }
  function freeze(f, time) { if (f.turned > 0) return; f.chill = 0; f.frozen = time; f.burn = 0; f.fuse = 0; hiss(7000, 2500, 0.25, 0.4, 'bandpass'); puff(f.x, f.y + 0.7, f.z, 14, 3, [0.7, 0.92, 1], 0.4, 0.07); }

  function blast(x, y, z, S) {
    const snow = S.shell === 'snow', was = via; via = S.fx ? S : null;
    puff(x, y, z, snow ? 80 : 45, 10, snow ? [0.95, 0.97, 1] : W.dust, 0, snow ? 0.2 : 0.14); if (!snow) puff(x, y, z, 45, 9, [1, 0.55, 0.15], 1, 0.16);
    sound.crash(1); sound.flump(1); tone('sine', 90, 30, 0.6, 0.8);
    const d = hypot(me.x - x, me.y + 0.8 - y, me.z - z); shake = Math.max(shake, clamp(1.3 - d / 30, 0, 1));
    if (d < S.reach * 0.75 && !S.safe) hurtMe(Math.round((snow ? 12 : S.hurt || 45) * (1 - d / S.reach)), x, z);
    for (const q of spells) if (q.kind === 'ice') for (const c of q.list) if (hypot(c.x - x, c.y + 0.8 - y, c.z - z) < S.reach) crack(c, S.dmg);
    if (!snow && !S.gentle) for (const c of [...cars]) { const l = hypot(c.x - x, c.y + 0.5 - y, c.z - z) - 1; if (l < S.reach && !(c === car && me.driving)) hurtCar(c, Math.min(S.dmg, 420) * (1 - Math.max(0, l) / S.reach * 0.7), x, z, rand(0.25, 0.7)); }
    let kills = 0;
    for (const f of [...foes]) {
      const T = TYPES[f.type], dx = f.x - x, dy = f.y + T.mid * f.scale - y, dz = f.z - z, l = Math.max(0.01, hypot(dx, dy, dz) - T.girth * f.scale);
      if (f.hp <= 0 || l > S.reach || (T.roam && f.air < -1.2)) continue;
      if (S.chill) freeze(f, T.boss ? 1.5 : S.chill);
      const n = hypot(dx, dz) || 1, dead = damage(f, S.dmg * (1 - l / S.reach * 0.6) * (S.chill ? 0.5 : 1), 'blast', [dx / n, 0, dz / n]); hitMark(dead);
      if (dead) { kills++; award(T.worth + 50, snow ? 'Snowed under' : S.label || 'Blown up'); }
    }
    via = was;
    if (kills > 2) { medal('chainre'); pop(`${kills} at once +${earn(kills * 75)}`, 'gold'); }
  }
  function stepShells(dt) {
    for (const b of shells) {
      b.t += dt; b.vy -= b.S.fall * dt;
      if (b.kind === 'goose') {                            // each picks its own victim, then holds a grudge
        if (!b.prey || b.prey.hp <= 0) { let most = 60; b.prey = null; const taken = new Set(shells.map(g => g.prey)); for (const f of foes) { const l = hypot(f.x - b.x, f.z - b.z) + (taken.has(f) ? 25 : 0); if (l < most && !(f.turned > 0) && !(TYPES[f.type].roam && f.air < -1.2)) { most = l; b.prey = f; } } }
        const h = b.prey ? heart(b.prey) : [b.x + b.vx, Math.max(terrain(b.x, b.z) + 3, b.y), b.z + b.vz], v = [h[0] - b.x, h[1] - b.y, h[2] - b.z], l = hypot(...v) || 1, k = 1 - Math.exp(-(b.t < 0.25 ? 1 : 6) * dt);
        b.vx += (v[0] / l * b.S.speed - b.vx) * k; b.vy += (v[1] / l * b.S.speed + (l > 8 ? 2 : 0) - b.vy) * k; b.vz += (v[2] / l * b.S.speed - b.vz) * k;
        if (blocked(b.x + b.vx * 0.12, b.y + b.vy * 0.12, b.z + b.vz * 0.12) && l > 2) b.vy = 9;
        if (Math.random() < dt * 1.5) sound.honk();
      }
      const px = b.x, py = b.y, pz = b.z;
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      if (b.kind === 'rocket' && Math.random() < 0.6) { puff(b.x, b.y, b.z, 1, 0.8, [0.6, 0.62, 0.68], 0.3, 0.12); puff(b.x, b.y, b.z, 1, 0.8, [1, 0.6, 0.2], 1, 0.08); }
      const hit = foes.some(f => !(f.turned > 0) && hitSpheres(f).some(q => hypot(q[0] - b.x, q[1] - b.y, q[2] - b.z) < q[3] + 0.35));
      let bang = hit || b.t > (b.kind === 'grenade' ? 1.7 : b.kind === 'goose' ? 4.5 : 7);
      if (!bang && blocked(b.x, b.y, b.z)) {
        if (b.kind !== 'grenade') bang = true;
        else {                                             // bounce off whichever way is clear
          const x = b.x, z = b.z; b.x = px; b.z = pz;
          if (blocked(px, b.y, pz)) { b.y = py; b.vy = Math.abs(b.vy) > 1 ? -b.vy * 0.45 : 0; b.vx *= 0.7; b.vz *= 0.7; if (blocked(px, py, pz)) b.y = terrain(px, pz) + 0.08; }
          else { if (blocked(x, b.y, pz)) b.vx *= -0.55; if (blocked(px, b.y, z)) b.vz *= -0.55; }
          if (Math.abs(b.vy) > 1.5) tone('square', 260, 180, 0.04, 0.08);
        }
      }
      if (bang) { b.gone = true; if (b.kind === 'hole') fields.push({ kind: 'hole', S: b.S, x: px, y: Math.max(terrain(px, pz) + 2, py), z: pz, t: 0, life: 3.4 }); else { blast(b.x, b.y, b.z, b.S); if (b.kind === 'goose') puff(b.x, b.y, b.z, 24, 4, [1, 1, 1], 0.2, 0.12); } }
    }
    shells = shells.filter(b => !b.gone);
  }

  /* ---------- Chests ---------- */
  const ROLL = 1.5;                                        // seconds of suspense
  const newChest = (x, z, golden, y) => ({ x, y, z, golden: !!golden, yaw: Math.abs(x * 7.3 + z * 3.1) % TAU, state: 'shut', t: 0, open: 0 });
  function dropChest(x, z, golden) {
    if (W.lab) return;
    chests.push({ ...newChest(x, z, golden, terrain(x, z)), drop: true });
    if (chests.reduce((n, o) => n + !!o.drop, 0) > 20) chests.splice(Math.max(chests.findIndex(o => o.drop && o.state === 'spent'), chests.findIndex(o => o.drop && o.state !== 'rolling')), 1);
  }
  // A power-up now and then, otherwise a weapon: a tier by its odds, then something from it. Never a gun you already have full.
  function rollChest(golden) {
    if (Math.random() * 100 < POWER_ODDS) {
      const ids = Object.keys(POWERS).filter(id => id !== 'upgrade' || toUpgrade()); let n = Math.random() * ids.reduce((t, id) => t + POWERS[id].odds, 0);
      return ids.find(id => (n -= POWERS[id].odds) < 0) || 'ammo';
    }
    let n = Math.random() * 100; const tier = TIERS.find(t => (n -= golden ? t.golden : t.odds) < 0) || TIERS[1];
    const has = id => { const A = me.arms[ITEM(id).cls]; return A && A.id === id && (!ARMS[id]?.spare || A.spare >= ARMS[id].spare); };
    const arms = tier.arms.filter(id => !has(id));
    return pick(arms.length ? arms : tier.arms);
  }
  function openChest(c) {
    const prize = rollChest(c.golden), reel = Array.from({ length: 17 }, () => Math.random() < 0.25 ? pick(Object.keys(POWERS)) : pick(pick(TIERS).arms)); reel.push(prize);
    if (!pay(c.golden ? COST.golden : COST.chest)) return;
    Object.assign(c, { state: 'rolling', t: 0, tick: -1, prize, reel }); nearChest = null;
    sound.chest();
  }
  function stepChests(dt) {
    nearChest = null; let close = 2.4;
    for (const c of chests) {
      if (c.state !== 'shut') c.open += (1 - c.open) * (1 - Math.exp(-9 * dt)); else if (c.open) c.open *= Math.exp(-9 * dt);
      if (W.lab && c.state === 'spent') {                  // shuts itself again once it's emptied, or ignored for long enough
        c.t += dt; if (!loot.some(o => o.chest === c)) c.t = Math.max(c.t, ROLL + 9);
        if (c.t > ROLL + 10) { loot = loot.filter(o => o.chest !== c); c.state = 'shut'; c.t = 0; }
      }
      const dx = me.x - c.x, dz = me.z - c.z, d = hypot(dx, dz);
      if (!me.driving && d < 0.95 && me.y - c.y < 0.7 && me.y - c.y > -1.5) { const k = Math.min(0.95 - d, 8 * dt) / (d || 1); me.x += dx * k; me.z += dz * k; }       // they're solid
      if (c.state === 'shut') { if (!me.driving && d < close && Math.abs(me.y - c.y) < 1.8) { close = d; nearChest = c; } continue; }
      if (c.state !== 'rolling') continue;
      c.t += dt;
      const i = Math.min(17, Math.floor(17.99 * (1 - (1 - Math.min(1, c.t / ROLL)) ** 2)));
      if (i !== c.tick) { c.tick = i; if (i < 17) sound.tick(i / 17); }
      if (c.t < ROLL) continue;
      const T = tierOf(c.prize), n = T === POWER_TIER ? 3 : TIERS.indexOf(T); c.state = 'spent'; c.tier = T;
      loot.push({ id: c.prize, x: c.x, y: c.y + 0.3, z: c.z, wait: 0.5, chest: c });
      sound.prize(n); puff(c.x, c.y + 0.9, c.z, 14 + n * 14, 3 + n, T.color, 0.9, 0.05 + n * 0.012); if (n > 2) shake = Math.max(shake, 0.25);
      pop(`${T.name}: ${ITEM(c.prize).name}`, n > 2 ? 'gold' : '', css(T.color));
    }
  }
  function usePower(id) {
    const P = POWERS[id]; pop(`${P.name}: ${P.does}`, 'gold');
    if (id === 'ammo') for (const A of Object.values(me.arms)) if (A && ARMS[A.id]) Object.assign(A, full(A.id));
    if (P.time) me.on[id] = P.time;
    if (id === 'camo') for (const f of foes) {             // they forget you on the spot
      if (TYPES[f.type].roam) { f.awake = false; f.goalAt = -1; continue; }
      f.on = f.locked = false; f.grudge = f.aim = f.wind = f.dive = f.slide = f.atk = 0; f.herd.hunt = -9;
    }
    if (id === 'upgrade') { const A = toUpgrade(); if (A) tierUp(A); }
    if (id === 'nuke') {
      flash = 1; shake = 1.2; sound.boom(1); flares.push({ x: me.x, y: me.y + 1, z: me.z, t: 0 }); me.safe = clock + 1;
      let n = 0;
      for (let again = 0; again < 2; again++) for (const f of [...foes]) { const dx = f.x - me.x, dz = f.z - me.z, d = hypot(dx, dz) || 1; if (f.hp > 0 && damage(f, 1e9, 'nuke', [dx / d, 0, dz / d])) n++; }       // twice, for whatever falls out of them
      if (n) pop(`${n} cleared +${earn(n * 100)}`, 'gold');
    }
    sound.catch();
  }

  /* ---------- Weapon tiers ---------- */
  // A weapon as it is at its tier: the same thing, hitting harder, and knowing its special effect
  const tunes = {};
  function tuned({ id, tier = 1, fx = null }) {
    if (tier < 2) return ARMS[id];
    return tunes[`${id} ${tier} ${fx}`] ||= (() => {
      const S = ARMS[id], o = Object.create(S); Object.assign(o, { tier, fx });
      for (const k of S.cls === 'Sniper' ? ['dmg', 'hip', 'head', 'quick'] : ['dmg']) if (S[k]) o[k] = Math.round(S[k] * BOOST[tier]);
      return o;
    })();
  }
  const title = A => `${ITEM(A.id).name}${A.tier > 1 ? ` ${ROMAN[A.tier]}` : ''}`;
  // The gun in your hands, or if that's as good as it gets, another one of yours
  const toUpgrade = () => [slot(), ...CLASSES.map(c => me.arms[c])].find(A => A && (A.tier || 1) < 5);
  function tierUp(A) {
    A.tier = (A.tier || 1) + 1; if (A.tier > 3 && !A.fx) A.fx = pick(Object.keys(FX));
    pop(`${title(A)}: ${A.tier < 4 ? `${BOOST[A.tier]}x damage` : `${FX[A.fx].name}${A.tier > 4 ? ', at full power' : ''}`}`, 'gold', A.fx ? css(FX[A.fx].color) : ''); sound.prize(A.tier - 1);
    if (A === slot() && gun.bolt <= 0 && gun.reload <= 0) { gun.show = SHOW; flair(); }
  }

  /* ---------- Things to spend points on ---------- */
  let walls = [], machines = [], nearWall = null, nearMachine = null;
  // Two guns to a building, either side of the way in, dealt out so every sort is somewhere on the map
  function hangGuns() {
    if (W.lab) return W.lab.guns.map(o => { const y = terrain(o.x, o.z), M = trs(o.x, y + 1.55, o.z, o.yaw); return { id: o.id, M, x: M[12] + M[8], y, z: M[14] + M[10] }; });
    const g = rngOf(W.key + '|walls'), ids = Object.keys(COST.walls), first = g.int(0, 4); let n = first;
    return W.pads.flatMap(p => [1, -1].map(s => {
      const [ax, az] = quarter(p.turn, 0, 1), M = mul(trs(p.x, p.y, p.z, Math.atan2(ax, az)), trs((p.a + 1.7) / 2, 1.55, s * (p.b - 0.34), s > 0 ? Math.PI : 0));
      return { id: ids[n++ % 5], M, x: M[12] + M[8], y: p.y, z: M[14] + M[10] };       // x and z: where you'd stand
    }));
  }
  function buyWall(w) {
    const S = ITEM(w.id), mine = me.arms[S.cls], own = mine && mine.id === w.id, price = COST.walls[w.id] || 0;
    if (own) {
      if (THROWN[w.id] || mine.ammo >= S.mag && mine.spare >= (S.spare || 0)) { pop(`${S.name} is already full`); return; }
      if (pay(price * COST.refill)) { Object.assign(mine, full(w.id)); if (gun.cls === S.cls) { gun.reload = 0; gun.todo = []; } pop(`${S.name}: ammo refilled`, 'gold'); sound.part('home'); }
      return;
    }
    if (pay(price)) { takeLoot({ id: w.id, x: w.x, y: w.y, z: w.z }); if (ARMS[w.id]) switchTo(S.cls); }
  }
  // Somewhere out of the way for a machine: indoors about half the time, never close to you or to the other one
  function hideaway(g) {
    const spot = (x, y, z) => [[0, 0], [1.1, 0], [-1.1, 0], [0, 1.1], [0, -1.1], [0.8, 0.8], [-0.8, 0.8], [0.8, -0.8], [-0.8, -0.8]].every(([a, b]) => !blocked(x + a, y + 0.5, z + b) && !blocked(x + a, y + 1.8, z + b));
    const indoors = g(0, 1) < 0.5;
    for (let t = 0; t < 900; t++) {
      const apart = 70 * (1 - t / 900); let x, y, z;
      if (t < 600 ? indoors : !indoors) {
        const p = W.pads[g.int(0, W.pads.length - 1)], k = g.int(0, p.storeys - 1), [ox, oz] = quarter(p.turn, g(0.8, p.a - 2), g(-p.b + 2.6, p.b - 2.6)); x = p.x + ox; z = p.z + oz; y = p.y + k * STOREY;
        if ([[0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8]].some(([a, b]) => Math.abs(floorAt(x + a, z + b, y + 0.1) - y) > 0.3)) continue;
      } else {
        const d = Math.sqrt(g(0, 1)) * (W.arena - 12), q = g(0, TAU); x = Math.cos(q) * d; z = Math.sin(q) * d;
        if (W.city) { const E = W.city.every; x = Math.round(x / E) * E + (g(0, 1) < 0.5 ? 8.6 : -8.6); if (Math.abs(z - Math.round(z / E) * E) < 11) continue; }
        else if (W.roads.gap(x, z) < ROAD + 3) continue;
        y = terrain(x, z); if (y < W.wet + 0.3 || padAt(x, z) || hypot(x, z) > W.arena - 8) continue;
      }
      if (hypot(x - me.x, z - me.z) < apart || machines.some(m => hypot(x - m.x, z - m.z) < apart) || chests.some(c => hypot(x - c.x, z - c.z) < 3) || cars.some(c => hypot(x - c.x, z - c.z) < 4)) continue;
      if (spot(x, y, z)) return { x, y, z, yaw: g(0, TAU) };
    }
    return { x: W.start.x, y: terrain(W.start.x, W.start.z - 9), z: W.start.z - 9, yaw: 0 };
  }
  const anywhere = Object.assign((a, b) => rand(a, b), { int: (a, b) => Math.floor(rand(a, b + 1)) });
  function openShops() {
    walls = hangGuns(); machines = []; nearWall = nearMachine = null; const g = rngOf(W.key + '|machines');
    if (W.lab) { const { x, z } = W.lab.machine; machines.push({ x, y: terrain(x, z), z, yaw: 0, t: 0, busy: 0 }); return; }
    for (let i = 0; i < 2; i++) machines.push({ ...hideaway(g), t: 0, busy: 0 });
  }
  function useMachine(m, again) {
    const A = slot(), tier = A.tier || 1;
    if (again ? tier < 4 : tier > 4) return;
    if (!pay(again ? COST.reroll : COST.tier[tier + 1])) return;
    if (again) { A.tier = 4; A.fx = pick(Object.keys(FX).filter(k => k !== A.fx)); pop(`${title(A)}: ${FX[A.fx].name}`, 'gold', css(FX[A.fx].color)); sound.prize(3); if (gun.bolt <= 0 && gun.reload <= 0) { gun.show = SHOW; flair(); } }
    else tierUp(A);
    m.busy = 1.6; nearMachine = null; puff(m.x, m.y + 1.6, m.z, 40, 5, [1, 0.8, 0.3], 1, 0.07); sound.shift(); shake = Math.max(shake, 0.3);
  }
  function stepShops(dt) {
    nearWall = nearMachine = null; let close = 1.7;
    for (const m of machines) {
      m.t += dt; { const on = hypot(me.x - m.x, me.z - m.z) < BEAM && !(m.busy > 0); m.beam = clamp((m.beam || 0) + (on ? dt / 0.9 : -dt / 0.5), 0, 1); }
      const dx = me.x - m.x, dz = me.z - m.z, d = hypot(dx, dz), level = Math.abs(me.y - m.y) < 1.8;
      if (!me.driving && level && d < 1.15) { const k = Math.min(1.15 - d, 8 * dt) / (d || 1); me.x += dx * k; me.z += dz * k; }
      if (m.busy > 0) {                                    // one go, then it's off somewhere else
        if (Math.random() < 0.4) puff(m.x + rand(-0.6, 0.6), m.y + rand(0.3, 2.2), m.z + rand(-0.6, 0.6), 2, 3, [1, 0.75, 0.3], 1, 0.05);
        if ((m.busy -= dt) <= 0 && W.lab) m.busy = 0;
        else if (m.busy <= 0) { puff(m.x, m.y + 1.2, m.z, 60, 7, W.dust, 0, 0.16); sound.flump(1); m.busy = m.beam = 0; Object.assign(m, hideaway(anywhere)); pop('The machine has moved'); }
      } else if (!me.driving && level && d < 2.6) nearMachine = m;
    }
    if (!me.driving) for (const w of walls) { const d = hypot(me.x - w.x, me.z - w.z); if (d < close && Math.abs(me.y - w.y) < 1.5) { close = d; nearWall = w; } }
  }
  const short = n => me.cash < n ? `, ${(n - me.cash).toLocaleString()} short` : '', price = n => W.lab ? 'free' : `${n.toLocaleString()} points${short(n)}`;
  function offer() {                                       // what E and T would do here
    if (nearMachine) {
      const A = slot(), tier = A.tier || 1, up = tier < 5 ? `E to upgrade your ${title(A)} to tier ${tier + 1} (${price(COST.tier[tier + 1])})` : '', roll = tier > 3 ? `T to swap ${FX[A.fx].name} for another effect${tier > 4 ? ' and go back to tier 4' : ''} (${price(COST.reroll)})` : '';
      return `Press ${[up, roll].filter(Boolean).join(', or ')}`;
    }
    const S = ITEM(nearWall.id), mine = me.arms[S.cls], own = mine && mine.id === nearWall.id;
    return own && THROWN[nearWall.id] ? `You're carrying the ${S.name}` : own ? `Press E to refill your ${S.name} (${price(COST.walls[nearWall.id] * COST.refill)})` : `Press E to buy the ${S.name}${mine ? ` in place of your ${title(mine)}` : ''} (${price(COST.walls[nearWall.id])})`;
  }
  const BEAM = 30;                                         // metres from which a machine gives itself away
  function drawShops(L, S, inView, G) {
    for (const m of machines) if (m.beam > 0 && inView(m.x, m.y + 20, m.z, 26)) {         // light climbing out of the hopper
      const k = 1 - (1 - m.beam) ** 3, h = Math.min(45, W.lid(m.x, m.z) - m.y - 4) * k, y = m.y + 2.4 + h / 2, w = 1 + 0.12 * Math.sin(m.t * 5), C = [0.72, 0.35, 1];
      G.cyl.add(trs(m.x, y, m.z, 0, 0, 0, 0.42 * w, h, 0.42 * w), ...C, 0.45 * k); G.cylFar.add(trs(m.x, y, m.z, 0, 0, 0, 0.13, h, 0.13), 0.95, 0.85, 1, 0.7 * k); G.sphere.add(trs(m.x, m.y + 0.1, m.z, 0, 0, 0, 1.6 * k, 0.06, 1.6 * k), ...C, 0.5 * k);
    }
    for (const w of walls) {
      const d = hypot(w.x - me.x, w.z - me.z); if (d > 45 || !inView(w.x, w.y + 1.6, w.z, 2)) continue;
      const K = d > 22 ? S : L, put = (m, c, e = 0) => K[K === S ? 'box' : 'soft'].add(mul(w.M, m), ...c, e), chalk = [0.95, 0.96, 1];
      put(trs(0, 0, 0.02, 0, 0, 0, 1.9, 0.95, 0.05), [0.13, 0.14, 0.17], -5);
      for (const q of [-1, 1]) { put(trs(0, q * 0.45, 0.05, 0, 0, 0, 1.84, 0.025, 0.02), chalk, 0.35); put(trs(q * 0.91, 0, 0.05, 0, 0, 0, 0.025, 0.92, 0.02), chalk, 0.35); put(trs(q * 0.35, -0.16, 0.12, 0, 0, 0, 0.05, 0.05, 0.16), [0.7, 0.55, 0.25], -4); }
      if (THROWN[w.id]) drawThrown(mul(mul(w.M, trs(-0.35, 0, 0.16, 0, 0, -Math.PI / 2)), trs(0, 0, 0, w.id === 'katana' ? Math.PI / 2 : 0)), w.id, K, G);        // the sword lies flat, or all you'd see is its back
      else drawGun(mul(w.M, trs(0, 0.02, 0.16, Math.PI / 2, 0, 0, ARMS[w.id].cls === 'Pistol' ? 2.6 : 1.55)), w.id, K);
    }
    for (const m of machines) {
      const d = hypot(m.x - me.x, m.z - me.z); if (d > 130 || !inView(m.x, m.y + 1.2, m.z, 2.5)) continue;
      drawMachine(m, d > 26 ? S : L, G);
    }
  }
  // An old iron cabinet: hopper on top, gears down the side, a tray for the gun, valves and a cracked little screen
  function drawMachine(m, L, G) {
    const near = L !== R.simple, on = m.busy > 0, j = on ? Math.sin(m.t * 70) * 0.03 : 0, B = trs(m.x + j, m.y + Math.abs(j), m.z, m.yaw, 0, j * 0.6), turn = m.t * (on ? 14 : 0.5);
    const put = (mesh, t, c, e = 0) => L[near ? mesh : mesh === 'soft' ? 'box' : mesh].add(mul(B, t), ...c, e), IRON = [0.23, 0.25, 0.28], BRASS = [0.72, 0.52, 0.22], RUST = [0.42, 0.24, 0.15], DARK = [0.06, 0.06, 0.08], flat = Math.PI / 2;
    put('soft', trs(0, 0.12, 0, 0, 0, 0, 1.5, 0.24, 1.1), RUST, -4); put('soft', trs(0, 0.62, 0, 0, 0, 0, 1.3, 0.8, 0.92), IRON, -4); put('soft', trs(0, 1.62, -0.16, 0, 0, 0, 1.3, 0.9, 0.6), IRON, -4);
    put('soft', trs(0, 1.08, 0.12, 0, 0, 0, 1.36, 0.1, 0.9), BRASS, -4); put('soft', trs(0, 1.5, 0.15, 0, -0.12, 0, 0.62, 0.4, 0.04), DARK, -2); put('soft', trs(-0.08, 1.53, 0.18, 0, -0.12, 0, 0.42, 0.2, 0.02), on ? [1, 0.75, 0.3] : [0.2, 0.32, 0.24], on ? 0.9 : 0.15);
    put('cone', trs(0, 2.3, -0.16, 0, Math.PI, 0, 0.42, 0.5, 0.42), BRASS, -4); put('cyl', trs(0, 2.08, -0.16, 0, 0, 0, 0.14, 0.2, 0.14), IRON, -4);
    for (const s of [-1, 1]) { put('cyl', trs(s * 0.74, 1.05, -0.3, 0, 0, 0, 0.07, 1.8, 0.07), BRASS, -4); put('cyl', trs(s * 0.7, 1.7, 0.05, turn * s, 0, flat, 0.26, 0.08, 0.26), RUST, -4); }
    if (!near) return;
    for (const s of [-1, 1]) {
      for (let i = 0; i < 8; i++) put('box', mul(trs(s * 0.76, 1.7, 0.05, 0, turn * s + i / 8 * TAU, 0), trs(0, 0.27, 0, 0, 0, 0, 0.08, 0.1, 0.09)), RUST, -4);
      put('sphere', trs(s * 0.74, 1.98, -0.3, 0, 0, 0, 0.09), BRASS, -4); for (const y of [0.35, 0.9]) for (const z of [-0.3, 0.3]) put('sphere', trs(s * 0.655, y, z, 0, 0, 0, 0.035), BRASS, -4);
      put('torus', trs(s * 0.42, 1.32, 0.2, 0, flat, 0, 0.09, 0.2, 0.09), [0.65, 0.12, 0.1], -4); put('cyl', trs(s * 0.42, 1.32, 0.16, 0, flat, 0, 0.02, 0.1, 0.02), BRASS, -4);
      put('soft', trs(s * 0.3, 1.16, 0.38, 0, 0, 0, 0.07, 0.1, 0.2), DARK);                       // the cradle
      put('cyl', trs(s * 0.46, 1.86, 0.15, 0, flat, 0, 0.08, 0.03, 0.08), [0.9, 0.9, 0.84]); put('soft', trs(s * 0.46, 1.875, 0.17, 0, 0, on ? Math.sin(m.t * 30 + s) : 0.6 * s, 0.012, 0.06, 0.01), [0.7, 0.1, 0.1]);
    }
    for (let i = 0; i < 5; i++) put('soft', trs(0, 0.42 + i * 0.09, 0.465, 0, 0, 0, 0.7, 0.035, 0.02), DARK);
    if (on) { const A = slot(); drawGun(mul(B, trs(0, 1.32, 0.4, flat, 0, 0, 1.3)), A.id, L, { tier: A.tier }); G.sphere.add(mul(B, trs(0, 1.35, 0.35, 0, 0, 0, 0.8)), 1, 0.7, 0.25, 0.5); }
  }

  /* ---------- Special effects ---------- */
  let bursts = [], glims = [], aura = 0;                   // flashes of coloured light, everything that lights up what's around it this frame, and the tint round the screen
  let via = null, spells = [];                             // via: the weapon behind whatever damage is being done right now
  const FORCE = { sith: 'Force lightning', inferno: 'Burnt', star: 'Sent to space', mutiny: 'Mutiny' };
  // Hurt something with an effect rather than a bullet, pushed away from x, z
  function strike(f, amount, label, x, z) {
    if (f.hp <= 0 || f.turned > 0) return;
    const a = f.x - x, b = f.z - z, l = hypot(a, b) || 1; if (damage(f, amount, 'blast', [a / l, 0, b / l])) { hitMark(true); award(TYPES[f.type].worth + 25, label); }
  }
  function stun(f, t) { if (TYPES[f.type].roam) return; f.held = Math.max(f.held || 0, t); f.aim = f.wind = f.slide = f.dive = f.atk = 0; f.locked = false; }
  function chillOut(f, t, pace) { if (f.turned > 0) return; f.slowBy = f.slow > 0 ? Math.min(f.slowBy, pace) : pace; f.slow = Math.max(f.slow || 0, t); }
  const canTurn = f => !TYPES[f.type].boss && !TYPES[f.type].roam && foes.reduce((n, g) => n + (g.turned > 0), 0) < 5;
  const nearest = (x, z, most, ok) => { let best = null; for (const g of foes) { if (g.hp <= 0 || g.turned > 0 || (TYPES[g.type].roam && g.air < -1.2) || !ok(g)) continue; const l = hypot(g.x - x, g.z - z); if (l < most) { most = l; best = g; } } return best; };
  // Does this hit set it off?
  function proc(S, f) {
    if (!S || !S.fx || f.hp <= 0 || clock < me.fxAt || (S.fx === 'mutiny' && !canTurn(f))) return null;
    if (me.fxGun === S && clock < me.fxRoll) return null;  // this shot has had its go
    me.fxGun = S; me.fxRoll = clock + S.rate * 0.9;
    if (Math.random() * 100 >= fxOdds(S, S.fx)) return null;
    me.fxAt = clock + FX[S.fx].rest; return S.fx;
  }
  // The big coloured flash every special effect starts with: a ball of light, a pillar, a shockwave and a tint round the screen
  function burst(x, y, z, color, r, life = 0.5, pillar = 0) {
    bursts.push({ x, y, z, color, r, life, pillar, t: 0 }); const near = clamp(1.3 - hypot(x - me.x, z - me.z) / 32, 0, 1);
    if (near * r * 0.045 > aura) { aura = Math.min(0.28, near * r * 0.045); $.aura.style.color = css(color); } shake = Math.max(shake, near * Math.min(0.25, r * 0.03));
  }
  const shock = (x, z, r, color, v = 20) => rings.push({ x, z, r: 0.5, max: r, dmg: 0, hit: true, color, v });
  const glim = (x, y, z, w, color) => glims.push([x, y, z, w, color]);
  function announce(kind, f, big) { const F = FX[kind], H = heart(f); pop(big ? `${F.name} II` : F.name, 'gold', css(F.color)); burst(...H, F.color, big ? 3.6 : 2.2, big ? 0.55 : 0.4, big ? 9 : 0); shock(f.x, f.z, big ? 5 : 2.8, F.color, 14); tone('sine', big ? 100 : 130, 40, big ? 0.4 : 0.25, big ? 0.35 : 0.22); }
  const CAST = {
    sith(f, big) {
      const C = FX.sith.color, H = heart(f), done = new Set([f]); let from = H; hiss(9000, 1200, 0.25, 0.45, 'bandpass'); tone('sawtooth', 1200, 90, 0.22, 0.11);
      if (big) {                                           // out of a clear sky
        for (let i = 0; i < 2; i++) zap([H[0] + rand(-5, 5), H[1] + 36, H[2] + rand(-5, 5)], H, C, 4, 0.45); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + rand(-0.4, 0.4), x = f.x + Math.cos(a) * 4, z = f.z + Math.sin(a) * 4; zap(H, [x, terrain(x, z) + 0.15, z], C, 2.4, 0.45); } f.volts = clock + 1.2; flash = Math.max(flash, 0.35); sound.crash(0.6); sound.boom(0.2); shake = Math.max(shake, 0.2); puff(...H, 18, 7, C, 1, 0.09);
        for (const g of [...foes]) { const l = Math.max(0, hypot(g.x - f.x, g.z - f.z) - TYPES[g.type].girth * g.scale); if (l < 5 && Math.abs(g.y - f.y) < 6) { stun(g, 0.9); strike(g, 260 * (1 - l / 5 * 0.6), FORCE.sith, f.x, f.z); } }
      } else { stun(f, 0.7); f.volts = clock + 0.8; sound.crash(0.25); puff(...H, 12, 5, C, 1, 0.07); strike(f, 45, FORCE.sith, f.x, f.z); }
      for (let i = 0; i < (big ? 4 : 2); i++) {
        const g = nearest(from[0], from[2], big ? 11 : 7, q => !done.has(q)); if (!g) break;
        done.add(g); const h = heart(g); zap(from, h, C, big ? 3.2 : 2.2, big ? 0.5 : 0.4); g.volts = clock + (big ? 1.1 : 0.7); puff(...h, 8, 5, C, 1, 0.07); stun(g, big ? 0.8 : 0.5); strike(g, big ? 130 : 45, FORCE.sith, from[0], from[2]); from = h;
      }
    },
    inferno(f, big) {
      hiss(900, 300, 0.4, 0.4); puff(...heart(f), big ? 24 : 14, 6, [1, 0.5, 0.1], 1, 0.12); if (big) sound.boom(0.25);
      if (big) { f.burn = 4; spells.push({ kind: 'fire', f, x: f.x, y: f.y, z: f.z, t: 0, life: 4, tick: 0 }); return; }
      const g = f.hp > 0 ? f : nearest(f.x, f.z, 6, () => true); if (g) g.burn = Math.max(g.burn || 0, 3.5);                    // jumps to a neighbour if that finished it off
    },
    star(f, big) {
      const H = heart(f), top = H[1] + 0.9 + 0.6 * f.scale; tone('sine', 220, 50, 0.6, 0.35); hiss(300, 2000, big ? 1 : 0.7, 0.28, 'bandpass'); puff(H[0], top, H[2], big ? 26 : 14, 6, FX.star.color, 1, 0.09); if (big && !TYPES[f.type].boss) strike(f, 1e6, FORCE.star, f.x, f.z);
      fields.push(big ? { kind: 'hole', S: { shell: 'hole', dmg: 380, reach: 7.5, safe: true, gentle: true, label: FORCE.star }, x: H[0], y: Math.min(top, H[1] + 2.5), z: H[2], t: 0, life: 2.8, far: 18, size: 1.4, C: FX.star.color, dot: 18, fling: 11 }
        : { kind: 'hole', S: { shell: 'hole', dmg: 130, reach: 6, safe: true, gentle: true, label: FORCE.star }, x: H[0], y: Math.min(top, H[1] + 2.5), z: H[2], t: 0, life: 1.3, far: 9, size: 0.8, C: FX.star.color, fling: 8 });
    }
  };
  // Snowpiercer has to get in before the damage, so that a kill counts as a kill while frozen
  function iceUp(f, big) { f.ice = true; freeze(f, TYPES[f.type].boss ? 1.2 : 3.5); if (big) spells.push({ kind: 'ice', x: f.x, z: f.z, list: [], next: 0.2, n: 0, t: 0, life: 10 }); }
  // The cold comes out: the nearer, the worse
  function frost(x, y, z, R0, hard) {
    puff(x, y + 0.8, z, 32, 10, [0.75, 0.93, 1], 0.6, 0.12); burst(x, y + 1, z, FX.snow.color, R0 * 0.45, 0.45); hiss(7000, 1800, 0.35, 0.35, 'bandpass'); sound.crash(0.25); rings.push({ x, z, r: 0.5, max: R0, dmg: 0, hit: true, ice: true });
    for (const g of foes) { const l = hypot(g.x - x, g.z - z); if (l > R0 || g.hp <= 0 || g.turned > 0) continue; const k = 1 - l / R0; if (hard && k > 0.5 && !(g.frozen > 0)) freeze(g, TYPES[g.type].boss ? 0.8 : 1 + 1.5 * k); chillOut(g, 1.5 + 2.5 * k, lerp(0.8, 0.45, k)); }
  }
  function crack(c, dmg) { if (c.gone || (c.hp -= dmg) > 0) return; c.gone = true; frost(c.x, c.y, c.z, 5.5, true); }
  function shootIce(o, d, far, dmg) {
    for (const q of spells) if (q.kind === 'ice') for (const c of q.list) {
      const x = c.x - o[0], y = c.y + 1.4 - o[1], z = c.z - o[2], t = x * d[0] + y * d[1] + z * d[2]; if (c.gone || t < 0 || t > far + 1 || hypot(x - d[0] * t, z - d[2] * t) > 0.75 || Math.abs(y - d[1] * t) > 1.7) continue;
      hitMark(false); crack(c, dmg);
    }
  }
  function stepSpells(dt) {
    const icy = foes.filter(f => f.ice && f.frozen > 0);
    for (const f of icy) for (const g of foes) if (g !== f && !(g.frozen > 0) && hypot(g.x - f.x, g.z - f.z) < 0.9 + (TYPES[f.type].girth * f.scale + TYPES[g.type].girth * g.scale) * 1.15 && Math.abs(g.y - f.y) < 3) chillOut(g, 2.5, 0.4);
    for (const q of spells) {
      q.t += dt;
      if (q.kind === 'fire') {                             // the ring goes wherever its victim goes
        if (q.f.hp > 0) { q.x = q.f.x; q.y = q.f.y; q.z = q.f.z; }
        q.r = 4 * Math.min(1, q.t * 2.5); if ((q.tick -= dt) > 0) continue; q.tick = 0.4; hiss(700, 300, 0.3, 0.16);
        for (const g of [...foes]) if (g !== q.f && g.hp > 0 && !(g.turned > 0) && hypot(g.x - q.x, g.z - q.z) < q.r + TYPES[g.type].girth * g.scale && Math.abs(g.y - q.y) < 3.5) { g.burn = Math.max(g.burn || 0, 2); strike(g, 20, FORCE.inferno, q.x, q.z); }
        if (q.f.hp > 0) q.f.burn = Math.max(q.f.burn || 0, 0.5);
      } else {
        if (q.n < 5 && (q.next -= dt) <= 0) {
          q.next = 0.55; const a = q.n * 2.4 + q.x, l = 1.9 + q.n * 0.5, x = q.x + Math.cos(a) * l, z = q.z + Math.sin(a) * l, y = floorAt(x, z, terrain(q.x, q.z) + 0.3); q.n++;
          if (!blocked(x, y + 0.6, z)) { q.list.push({ x, y, z, hp: 60, t: 0, yaw: rand(0, TAU), size: rand(0.95, 1.4) }); puff(x, y + 0.3, z, 10, 4, [0.75, 0.93, 1], 0.5, 0.09); tone('triangle', rand(1500, 2200), 2600, 0.12, 0.06); }
        }
        for (const c of q.list) { c.t += dt; if (!c.gone) for (const g of foes) if (hypot(g.x - c.x, g.z - c.z) < 0.7 + TYPES[g.type].girth * g.scale && Math.abs(g.y - c.y) < 2.5) chillOut(g, 1.5, 0.45); }
        q.list = q.list.filter(c => !c.gone);
      }
    }
    spells = spells.filter(q => q.t < q.life);
  }
  /* Mutineers: on your side for two minutes. They go for whatever's nearest, nobody goes for them, and they leave you alone */
  function turnCoat(f, big) {
    Object.assign(f, { turned: 120, torch: big, prey: null, preyAt: 0, on: false, locked: false, aim: 0, wind: 0, dive: 0, slide: 0, fuse: 0, atk: 0, peck: 0, burn: 0, frozen: 0, slow: 0, held: 0 });
    f.herd = herdAt(f); f.lookX = f.x; puff(...heart(f), 22, 5, FX.mutiny.color, 1, 0.08); pop(`${TYPES[f.type].name} has switched sides`, 'gold', css(FX.mutiny.color)); sound.prize(1);
  }
  function stepTurned(f, T, dt) {
    f.hurt = Math.max(0, f.hurt - dt * 4); f.peck -= dt; f.dodge -= dt; f.load = 0;
    if ((f.turned -= dt) <= 0) { f.turned = 0; f.cool = 1.5; puff(...heart(f), 20, 4, [1, 0.4, 0.3], 1, 0.07); return; }
    if (clock > f.preyAt || !f.prey || f.prey.hp <= 0 || f.prey.turned > 0) { f.preyAt = clock + 0.5; f.prey = nearest(f.x, f.z, 30, g => g !== f && Math.abs(g.y - f.y) < 14); }
    const P = f.prey, bird = T.body === 'owl', goal = P || { x: me.x, y: me.y, z: me.z }, dx = goal.x - f.x, dz = goal.z - f.z, d = hypot(dx, dz) || 0.01, up = Math.abs(goal.y - f.y), touch = P ? 0.7 + T.nose * f.scale + TYPES[P.type].girth * P.scale : 8, stop = P && f.torch ? Math.max(touch, 4.5) : touch;
    const way = bird ? null : W.city && !padAt(f.x, f.z) ? streets(f, goal.x, goal.z) : wayTo(f, goal), want = way ? Math.atan2(way[0], way[1]) : Math.atan2(dx, dz); f.lx = f.x; f.lz = f.z; f.inward = !!way;
    f.yaw += Math.atan2(Math.sin(want - f.yaw), Math.cos(want - f.yaw)) * Math.min(1, dt * 8);
    if (d > stop || way) { const v = Math.max(4.2, f.speed * 1.2) * dt, a = way ? way[0] : dx / d, b = way ? way[1] : dz / d, side = f.dodge > 0 ? f.side : 0, go = side ? 0.35 : 1; f.x += (a * go - b * side) * v; f.z += (b * go + a * side) * v; }
    if (P && f.torch && d < 9 && up < 4) {                 // where did it get that
      const m = [f.x + Math.sin(f.yaw) * 0.9 * f.scale, f.y + T.mid * f.scale * 1.1 + 0.1, f.z + Math.cos(f.yaw) * 0.9 * f.scale], v = P.y + 0.6 - m[1];
      if (bits.length < 520) for (let i = 0; i < 4; i++) { const a = f.yaw + rand(-0.2, 0.2), k = rand(15, 21); bits.push({ x: m[0], y: m[1], z: m[2], vx: Math.sin(a) * k, vy: v * 2 + rand(0, 2), vz: Math.cos(a) * k, r: rand(0.1, 0.3), t: 0, life: rand(0.3, 0.5), color: [1, rand(0.3, 0.75), 0.08], glow: 1 }); }
      if ((f.torchAt = (f.torchAt || 0) - dt) <= 0) {
        f.torchAt = 0.25; hiss(900, 300, 0.2, clamp(5 / hypot(me.x - f.x, me.z - f.z), 0, 0.25));
        for (const g of [...foes]) { const a = g.x - f.x, b = g.z - f.z, l = hypot(a, b) || 1; if (g === f || g.turned > 0 || l > 9 || (a * Math.sin(f.yaw) + b * Math.cos(f.yaw)) / l < 0.88 || Math.abs(g.y - f.y) > 4) continue; g.burn = Math.max(g.burn || 0, 2); strike(g, 14, FORCE.mutiny, f.x, f.z); }
      }
    } else if (P && d < touch + 0.4 && up < 2.4 && f.peck <= 0 && !(f.atk > 0)) { f.atk = 0.001; f.struck = false; f.peck = 0.8; cry(T, 0.3); }
    if (f.atk > 0) { f.atk += dt; if (!f.struck && f.atk > BLOW) { f.struck = true; if (P && P.hp > 0 && d < touch + 0.9) strike(P, 30 + T.dmg * 2, FORCE.mutiny, f.x, f.z); } if (f.atk > BLOW_END) f.atk = 0; }
    if (bird) {
      const x = f.x, z = f.z; f.y += clamp((P ? goal.y + 0.7 : Math.max(terrain(f.x, f.z), me.y) + 5) - f.y, -9 * dt, 9 * dt); if (blocked(f.x, f.y, f.z)) { f.x = f.lx; f.z = f.lz; f.y += 9 * dt; } f.y = Math.max(f.y, terrain(x, z) + 0.5); f.air = f.y - terrain(f.x, f.z);
      f.beat = (f.beat || 0) + dt * 9; f.tilt = lerp(f.tilt || 0, 0, Math.min(1, dt * 6)); f.grab = f.atk > 0 ? 1 : 0; return;
    }
    const wide = T.girth * f.scale, tight = wide <= 1.7 && (padAt(f.x, f.z) || f.inward); if (unstick(f, tight ? Math.min(0.42, wide) : wide, f.y) && f.dodge <= 0) { f.side = Math.random() < 0.5 ? -1 : 1; f.dodge = rand(0.4, 0.9); }
    const under = terrain(f.x, f.z), stand = floorAt(f.x, f.z, Math.max(f.base ?? under, under)); f.air = Math.max(0, f.air - 9 * dt); f.base = Math.max(stand, (f.base ?? under) - 14 * dt); f.y = f.base + f.air;
    const moved = hypot(f.x - f.lx, f.z - f.lz); f.phase += moved * 4.2 / f.scale; f.flap = lerp(f.flap, moved > 0.005 ? 0.35 : 0.1, Math.min(1, dt * 6));
  }
  // Six-sided spikes of ice, each with a paler heart
  function spike(M, h, w, L, G) { L.spike.add(mul(M, trs(0, h / 2, 0, 0, 0, 0, w, h, w)), 0.55, 0.85, 1, 0.22); G.spike.add(mul(M, trs(0, h / 2, 0, 0.5, 0, 0, w * 1.12, h * 1.06, w * 1.12)), 0.12, 0.3, 0.45, 0.5); }
  // Flames licking round something. n teardrops in a ring of radius r, tall metres high
  function flames(x, y, z, r, tall, n, fat, L, G, id = 0) {
    for (let i = 0; i < n; i++) {
      const k = (clock * 1.7 + i * 0.37 + id) % 1, a = i * 2.4 + clock * 1.3, l = r * (1 - k * 0.55) * (0.75 + 0.35 * Math.sin(i * 7.3)), w = fat * Math.sin(Math.min(1, k * 1.5 + 0.12) * Math.PI) * (0.8 + (i % 3) * 0.25), M = trs(x + Math.cos(a) * l, y + k * tall, z + Math.sin(a) * l, a * 3, Math.sin(clock * 8 + i) * 0.3, Math.cos(clock * 7 + i * 2) * 0.3), C = [1, 0.78 - 0.62 * k, 0.14 * (1 - k)];
      if (w > 0.01) L.coneFar.add(mul(M, trs(0, w * 1.2, 0, 0, 0, 0, w, w * 3.4, w)), ...C, 0.95);
    }
    G.sphereFar.add(trs(x, y + tall * 0.45, z, 0, 0, 0, r * 2.1, tall * 0.95, r * 2.1), 1, 0.38, 0.07, 0.2 + 0.05 * Math.sin(clock * 23 + id * 9));
  }
  function drawBursts(L, G) {
    for (const q of bursts) {
      const k = q.t / q.life, out = 1 - (1 - k) ** 3, a = (1 - k) ** 1.5, [r, g, b] = q.color; glim(q.x, q.y + 0.6, q.z, Math.min(6, 1.2 * q.r) * a, q.color);
      G.sphere.add(trs(q.x, q.y, q.z, 0, 0, 0, q.r * out), r, g, b, 0.2 * a); G.sphere.add(trs(q.x, q.y, q.z, 0, 0, 0, q.r * 0.45 * out + 0.2), r * 0.5 + 0.5, g * 0.5 + 0.5, b * 0.5 + 0.5, 0.55 * a);
      G.torus.add(trs(q.x, q.y, q.z, 0, 0, 0, q.r * 1.5 * out), r, g, b, 0.5 * a);
      if (q.pillar) { const w = q.r * 0.16 * (1 - k * 0.7); G.cyl.add(trs(q.x, q.y + q.pillar / 2 - 1, q.z, 0, 0, 0, w, q.pillar, w), r * 0.6 + 0.4, g * 0.6 + 0.4, b * 0.6 + 0.4, 0.5 * a); G.cyl.add(trs(q.x, q.y + q.pillar / 2 - 1, q.z, 0, 0, 0, w * 2.6, q.pillar, w * 2.6), r, g, b, 0.2 * a); }
    }
  }
  function drawSpells(L, G) {
    drawBursts(L, G);
    const many = spells.reduce((n, q) => n + (q.kind === 'fire'), 0) > 1 ? 32 : 56;
    for (const q of spells) if (q.kind === 'fire') {
      const r = q.r || 0.1, fade = Math.min(1, (q.life - q.t) * 2);
      for (let i = 0; i < many; i++) {                     // teardrops: they swell, climb, lean and go out
        const a = i / many * TAU + clock * 0.35, k = (clock * 1.9 + i * 0.37) % 1, l = r + Math.sin(i * 7.3) * 0.35, x = q.x + Math.cos(a) * l, z = q.z + Math.sin(a) * l, y = Math.max(terrain(x, z), q.y - 0.6), close = clamp((hypot(x - Batch.eye[0], z - Batch.eye[2]) - 1.2) / 10, 0.06, 1), w = (0.07 + 0.11 * Math.sin(Math.min(1, k * 1.6) * Math.PI)) * fade * close * (1 + (i % 3) * 0.3), M = trs(x, y + 0.12 + k * 2.1, z, a * 3, Math.sin(clock * 8 + i) * 0.3, Math.cos(clock * 7 + i * 2) * 0.3), C = [1, 0.75 - 0.6 * k, 0.12 * (1 - k)];
        L.sphereFar.add(mul(M, trs(0, 0, 0, 0, 0, 0, w, w * 1.1, w)), ...C, 0.95); L.coneFar.add(mul(M, trs(0, w * 1.7, 0, 0, 0, 0, w * 0.9, w * 3.2, w * 0.9)), ...C, 0.95);
        if (i % 3 === 0) if (close > 0.45) G.sphereFar.add(trs(x, y + 0.9, z, 0, 0, 0, 1 * fade, 1.7 * fade, 1 * fade), 1, 0.35, 0.06, 0.13);
      }
      G.cylFar.add(trs(q.x, Math.max(terrain(q.x, q.z), q.y) + 0.1, q.z, 0, 0, 0, r, 0.05, r), 1, 0.35, 0.05, 0.22 * fade);
      // the tower in the middle: a small twister of fire
      const y0 = Math.max(terrain(q.x, q.z), q.y - 0.4), room = clamp((hypot(q.x - Batch.eye[0], q.z - Batch.eye[2]) - 1.5) / 9, 0.12, 1); glim(q.x, y0 + 1.6, q.z, 6 * fade * (0.85 + 0.15 * Math.sin(clock * 19)), [1, 0.45, 0.12]);
      for (let i = 0; i < 20; i++) { const k = (clock * 0.85 + i / 20) % 1, a = i * 2.1 + clock * 5 + k * 4, l = 0.45 + k * 0.6, w = (0.27 - 0.16 * k) * fade * room; L.coneFar.add(trs(q.x + Math.cos(a) * l, y0 + k * 4.2, q.z + Math.sin(a) * l, a, 0.35, 0.3, w, w * 3.4, w), 1, 0.8 - 0.65 * k, 0.16 * (1 - k), 0.95); }
      G.cyl.add(trs(q.x, y0 + 2.2, q.z, 0, 0, 0, 1.1 * fade, 4.4, 1.1 * fade), 1, 0.36, 0.06, 0.2 * room);
    } else for (const c of q.list) { G.cylFar.add(trs(c.x, c.y + 0.07, c.z, 0, 0, 0, 1.5 * c.size * Math.min(1, c.t * 3), 0.04, 1.5 * c.size * Math.min(1, c.t * 3)), 0.45, 0.8, 1, 0.22 * Math.min(1, q.life - q.t)); glim(c.x, c.y + 1.6, c.z, 2, FX.snow.color); const h = 1.9 * c.size * Math.min(1, c.t * 3) * Math.min(1, (q.life - q.t) * 2), M = trs(c.x, c.y - 0.1, c.z, c.yaw); if (h < 0.02) continue; spike(M, h, 0.34 * c.size, L, G); for (let i = 0; i < 3; i++) spike(mul(M, trs(0, 0, 0, i * 2.1, 0.55)), h * (0.6 - i * 0.1), 0.2 * c.size, L, G); }
    let alight = 0;
    for (const f of foes) {
      const T = TYPES[f.type], from = hypot(f.x - me.x, f.z - me.z); if (from > 110) continue;
      if (f.burn > 0 && alight < 10 && !T.roam) { alight++; const w = T.girth * f.scale; flames(f.x, f.y, f.z, w + 0.2, T.mid * f.scale * 2 + 0.7, from < 45 ? 9 : 5, 0.1 + w * 0.13, L, G, f.phase0 || 0); glim(f.x, f.y + 1, f.z, 3.2 + Math.sin(clock * 21) * 0.7, [1, 0.45, 0.12]); }
      if (f.volts > clock && from < 80) {                  // still live: sparks crawl all over it
        const H = heart(f), w = (T.girth + 0.35) * f.scale, C = FX.sith.color; glim(...H, 3 * Math.random() + 1.5, C); G.sphere.add(trs(...H, 0, 0, 0, w * 1.4), ...C, 0.12 + Math.random() * 0.12);
        for (let i = 0; i < 4; i++) { const at = () => { const a = rand(0, TAU); return [H[0] + Math.cos(a) * w, H[1] + rand(-0.9, 1) * T.mid * f.scale, H[2] + Math.sin(a) * w]; }, a = at(), b = a.map((v, j) => lerp(v, at()[j], 0.6)); L.cylFar.add(between(a, b, 0.022), 0.75, 0.85, 1, 1); G.cyl.add(between(a, b, 0.07), ...C, 0.5); }
      }
      if (f.ice && f.frozen > 0) { const w = T.girth * f.scale; glim(f.x, f.y + 1, f.z, 2.5, FX.snow.color); G.cylFar.add(trs(f.x, f.y + 0.06, f.z, 0, 0, 0, w + 0.9, 0.04, w + 0.9), 0.45, 0.8, 1, 0.25); G.sphere.add(trs(f.x, f.y + T.mid * f.scale, f.z, 0, 0, 0, w * 2, T.mid * f.scale * 2, w * 2), 0.4, 0.75, 1, 0.2); for (let i = 0; i < 8; i++) { const a = i * 2.4 + f.phase, l = w * (0.7 + (i % 3) * 0.25); spike(trs(f.x + Math.cos(a) * l, f.y + (i > 4 ? T.mid * f.scale : -0.05), f.z + Math.sin(a) * l, -a + Math.PI / 2, 0.5), (0.75 + (i * 5 % 4) * 0.22) * Math.max(0.8, f.scale), 0.23 * Math.max(0.8, f.scale), L, G); } }
      if (f.turned > 0) {
        const C = FX.mutiny.color, low = f.y - f.air; G.cylFar.add(trs(f.x, (T.body === 'owl' ? f.y - 0.6 * f.scale : low) + 0.06, f.z, 0, 0, 0, T.girth * f.scale + 0.45, 0.04, T.girth * f.scale + 0.45), ...C, 0.4);
        // a halo, an arrow over its head and motes rising round it, so you can pick your own side out of a crowd
        const top = f.y + T.mid * f.scale * 2 + 0.7, w = T.girth * f.scale + 0.45, beat = 0.5 + 0.5 * Math.sin(clock * 5); glim(f.x, f.y + 1, f.z, 1.6, C);
        G.torus.add(trs(f.x, low + 0.1, f.z, 0, 0, 0, w * (1.1 + 0.15 * beat), 1, w * (1.1 + 0.15 * beat)), ...C, 0.45 - 0.2 * beat);
        for (const [y, s] of f.torch ? [[0.35, 0.24], [0.8, 0.24]] : [[0.35, 0.24]]) L.coneFar.add(trs(f.x, top + y + beat * 0.12, f.z, clock * 3, Math.PI, 0, s, s * 1.7, s), ...C, 0.9);
        for (let i = 0; i < 3; i++) { const k = (clock * 0.5 + i / 3) % 1, a = i * 2.4 + clock * 2; L.sphereFar.add(trs(f.x + Math.cos(a) * w, low + k * (T.mid * f.scale * 2 + 0.6), f.z + Math.sin(a) * w, 0, 0, 0, 0.07 * (1 - k)), ...C, 1); }
        G.sphere.add(trs(...heart(f), 0, 0, 0, w * 1.4), ...C, 0.09 + 0.04 * beat);
        if (f.torch) drawGun(mul(trs(f.x, f.y + T.mid * f.scale, f.z, f.yaw + Math.PI), trs(T.girth * f.scale * 0.9, 0.05, -0.15, 0, 0, 0, 1.25 * f.scale)), 'flame', L, { tier: 0 });
      }
      if (f.slow > 0 && !(f.frozen > 0)) for (let i = 0; i < 4; i++) { const a = i * 1.57 + f.phase * 0.2; L.sphereFar.add(trs(f.x + Math.cos(a) * T.girth * f.scale, f.y + 0.12, f.z + Math.sin(a) * T.girth * f.scale, a, 0, 0, 0.17, 0.12, 0.17), 0.7, 0.92, 1, 0.3); }
    }
  }

  /* ---------- Picking weapons up ---------- */
  function takeLoot(o) {
    const I = ITEM(o.id), old = me.arms[I.cls];
    if (I.cls === 'Thrown' && saber.state !== 'held') { pop('Catch the other one first'); return; }
    o.gone = true; sound.catch(); sound.part('home');
    if (old && !W.lab) loot.push({ ...old, x: o.x, y: o.y, z: o.z, shy: true });      // the old one stays where the new one was
    me.arms[I.cls] = I.cls === 'Thrown' ? { id: o.id } : { ...full(o.id), ...(o.ammo === undefined ? {} : { ammo: o.ammo, spare: o.spare, tier: o.tier, fx: o.fx }) };
    pop(`${I.name}: ${I.does}`, 'gold');
    if (I.cls === gun.cls) { gun.todo = []; gun.again = false; gun.bolt = gun.reload = gun.scope = gun.spin = 0; gun.draw = 0.28; } else if (I.cls !== 'Thrown' && !old && !gun.trigger) switchTo(I.cls);
    loot = loot.filter(q => !q.gone); nearLoot = null;
  }
  function stepLoot(dt) {
    nearLoot = null; stepChests(dt); stepShops(dt);
    for (const o of loot) if (o.wait > 0) o.wait -= dt;
    if (me.driving) return;
    let close = 2.1;
    for (const o of [...loot]) {
      const d = hypot(o.x - me.x, o.z - me.z);
      if (d > close || Math.abs(o.y - me.y) > 2 || o.wait > 0) continue;
      if (POWERS[o.id]) { o.gone = true; usePower(o.id); continue; }
      const I = ITEM(o.id), mine = me.arms[I.cls];
      if (!mine) { takeLoot(o); return; }
      if (mine.id !== o.id || (o.tier || 1) > (mine.tier || 1)) { close = d; nearLoot = o; continue; }
      const most = I.spare;                                // same gun again: just take the ammo
      if (most && mine.spare < most) { mine.spare = most; o.gone = true; sound.catch(); pop(`${I.name} ammo`); }
    }
    loot = loot.filter(o => !o.gone);
  }
  // White for a hit, yellow for a headshot, red for a kill. A lesser one never cuts a better one short
  let marked = { at: -9, rank: 0 };
  function hitMark(kill, head) {
    const rank = kill ? 2 : head ? 1 : 0; if (rank < marked.rank && clock - marked.at < 0.18) return;
    if (clock - marked.at > 0.045 || rank > marked.rank) sound.hit(rank);
    marked = { at: clock, rank }; $.hit.style.color = ['#fff', '#ffd34d', '#ff4a3d'][rank];
    $.hit.getAnimations().forEach(a => a.cancel());
    $.hit.animate([{ opacity: 1, transform: `scale(${[0.95, 1.1, 1.45][rank]}) rotate(${kill ? 8 : 0}deg)` }, { opacity: 1, transform: 'scale(.8)', offset: 0.45 }, { opacity: 0, transform: 'scale(.72)' }], { duration: [240, 300, 460][rank], easing: 'ease-out' });
  }

  /* ---------- Lightsaber ---------- */
  function throwSaber() {
    if (saber.state === 'out') { comeBack(); return; }
    if (saber.state !== 'held') return;
    const d = facing(aimYaw(), aimPitch()), o = eyePos(), v = config.saberSpeed * THROWN[me.arms.Thrown.id].speed;
    Object.assign(saber, { state: 'out', t: 0, x: o[0] + d[0] * 0.8, y: o[1] - 0.25 + d[1] * 0.8, z: o[2] + d[2] * 0.8,
      vx: d[0] * v, vy: d[1] * v, vz: d[2] * v });
    saber.cut.clear();
    if (me.arms.Thrown.id === 'saber') sound.saber(); else hiss(500, 1800, 0.22, 0.35, 'bandpass');
  }
  function comeBack() { saber.state = 'back'; saber.t = 0; saber.cut.clear(); }   // it cuts again on the way home

  function stepSaber(dt) {
    if (saber.state === 'held') return;
    const S = THROWN[me.arms.Thrown.id], isSaber = me.arms.Thrown.id === 'saber';
    saber.t += dt; saber.spin += dt * (isSaber ? 26 : 17);
    const steps = 3, h = dt / steps;
    for (let s = 0; s < steps; s++) {
      if (saber.state === 'out') {
        const px = saber.x, py = saber.y, pz = saber.z;
        saber.x += saber.vx * h; saber.y += saber.vy * h; saber.z += saber.vz * h;
        if (blocked(saber.x, saber.y, saber.z)) {          // sparks, then home
          saber.x = px; saber.y = py; saber.z = pz;
          puff(px, py, pz, 14, 5, isSaber ? W.saber : [0.9, 0.95, 1], isSaber ? 1 : 0, 0.05); hiss(4200, 900, 0.18, 0.4, 'bandpass'); comeBack();
        } else if (saber.t > config.saberTime * S.time) comeBack();
      } else {
        const tx = me.x - saber.x, ty = me.y + 1.3 - saber.y, tz = me.z - saber.z, d = hypot(tx, ty, tz) || 0.01;
        const v = Math.min(config.saberSpeed * (0.35 + saber.t * 2.2), 46);
        if (d < 1.1 + v * h) { saber.state = 'held'; sound.catch(); return; }
        saber.x += tx / d * v * h; saber.y += ty / d * v * h; saber.z += tz / d * v * h;
      }
      for (const f of [...foes]) {
        const T = TYPES[f.type], m = T.mid * f.scale;
        if (saber.cut.has(f) || hypot(f.x - saber.x, f.z - saber.z) > S.reach + T.girth * f.scale || Math.abs(f.y + m - saber.y) > Math.max(m, 0.4) + 0.3 + S.reach * 0.2) continue;
        saber.cut.add(f);
        const l = hypot(saber.vx, saber.vz) || 1;
        const bat = S === THROWN.bat; if (bat) { sound.flump(1); tone('square', 520, 210, 0.07, 0.25); } else sound.slice();
        puff(f.x, f.y + m, f.z, 10, 4, isSaber ? [1, 0.6, 0.2] : [0.9, 0.95, 1], isSaber ? 1 : 0, 0.05);
        const dead = damage(f, S.dmg, bat ? 'bat' : 'saber', [saber.vx / l, 0, saber.vz / l]); if (bat && !dead) stun(f, 0.8);
        hitMark(dead);
        if (dead && saber.state === 'back') medal('back');
        if (dead) award(TYPES[f.type].worth + 75, saber.state === 'back' ? `${S.verb} on the return` : S.verb, 'green');
      }
      for (const b of balls) {
        if (!b.gone && hypot(b.x - saber.x, b.y - saber.y, b.z - saber.z) < 1.3) { b.gone = true; puff(b.x, b.y, b.z, 16, 4); pop(`Snowball sliced +${earn(25)}`, 'green'); sound.slice(); }
      }
    }
  }

  /* ---------- Everything else that moves ---------- */
  /* ---------- Grappling hook ---------- */
  let hook = null;                                         // {x, y, z, t, time, on, top} while it's out
  const HOOK = config.hook;
  function reachable() {                                   // what the hook would catch if you fired now
    const o = eyePos(), d = facing(aimYaw(), aimPitch()), t = rayWorld(o, d, HOOK.range + 1);
    return t <= HOOK.range && t > 2.5 ? { o, d, t } : null;
  }
  function grapple() {
    if (me.driving) return;
    if (hook) { letGo(); return; }
    if (me.hooks < 1) { sound.empty(); return; }
    const q = reachable();
    if (!q) { sound.empty(); return; }
    me.hooks--; const [x, y, z] = q.o.map((v, i) => v + q.d[i] * q.t);
    // If it bit near the top of something you could stand on, you'll be hauled over the edge
    const ledge = around(x, z).filter(s => !s.tall && s.h > y - 0.1 && s.h - y < 3.2 && (s.box ? Math.abs(x - s.x) < s.hx + 0.3 && Math.abs(z - s.z) < s.hz + 0.3 : hypot(x - s.x, z - s.z) < s.r + 0.3)).reduce((m, s) => Math.max(m, s.h), -1e9);
    hook = { x, y, z, t: 0, time: q.t / 130, on: false, top: ledge, stuck: 0 };
    sound.hook();
  }
  function letGo() {
    if (!hook) return;
    const lift = hook.top - me.y;
    if (hook.on && lift > -0.5 && lift < 4.5 && hypot(hook.x - me.x, hook.z - me.z) < 3) me.vy = Math.max(me.vy, Math.sqrt(2 * W.gravity * Math.max(0.3, lift + 0.9)));       // over the top
    hook = null; me.ground = false; me.off = 1; me.hops = 1;
  }
  function stepHook(dt) {
    if (me.hooks < HOOK.charges) { me.hooks = Math.min(HOOK.charges, me.hooks + dt / HOOK.recharge); if (Math.floor(me.hooks) > Math.floor(me.hooks - dt / HOOK.recharge)) sound.catch(); }
    if (!hook) return;
    if (me.driving) { hook = null; return; }
    hook.t += dt;
    if (!hook.on && hook.t >= hook.time) { hook.on = true; hook.t = 0; me.slide = 0; sound.stick(); puff(hook.x, hook.y, hook.z, 10, 3); if (me.ground) { me.vy = 4; me.ground = false; } }
  }
  function reel(dt) {
    const x = hook.x - me.x, y = hook.y - me.y - 1.1, z = hook.z - me.z, l = hypot(x, y, z) || 1, k = 1 - Math.exp(-7 * dt), v = HOOK.speed;
    const slow = hypot(me.x - (hook.px ?? me.x - 1), me.y - (hook.py ?? 0), me.z - (hook.pz ?? 0)) < 4 * dt; hook.stuck = slow ? hook.stuck + dt : 0; Object.assign(hook, { px: me.x, py: me.y, pz: me.z });
    if (l < 1.9 || hook.t > 3 || hook.stuck > 0.18) { letGo(); return; }
    me.vx += (x / l * v - me.vx) * k; me.vy += (y / l * v + 1.5 - me.vy) * k; me.vz += (z / l * v - me.vz) * k; me.ground = false;
  }

  /* ---------- Walls and ledges ---------- */
  // The wall you're brushing against at (x, z), if any: which way it faces, how far off it is, and where its face lies.
  // high: it must reach at least this far above your feet
  function wallBy(x, z, high, side = null) {
    let best = null;
    for (const s of around(x, z)) {
      if (!s.box || s.h < me.y + high || s.lo > me.y + 1.75) continue;
      const dx = x - s.x, dz = z - s.z, gx = Math.abs(dx) - s.hx - 0.4, gz = Math.abs(dz) - s.hz - 0.4, onX = gx > gz, gap = onX ? gx : gz;
      if (gap > 0.32 || gap < -0.3 || (onX ? Math.abs(dz) > s.hz + 0.15 : Math.abs(dx) > s.hx + 0.15) || (best && best.gap <= gap)) continue;
      const w = { nx: onX ? Math.sign(dx) || 1 : 0, nz: onX ? 0 : Math.sign(dz) || 1, gap }; w.at = onX ? s.x + w.nx * s.hx : s.z + w.nz * s.hz;
      if (!side || same(w, side)) best = w;
    }
    return best;
  }
  const same = (a, b) => a && b && a.nx === b.nx && a.nz === b.nz && Math.abs(a.at - b.at) < 0.6;
  // Along a wall in the direction you want to go, as long as there's enough of it
  function wallRun(dx, dz) {
    if (me.vy > 5.5 || me.y - floorAt(me.x, me.z, me.y) < 0.45) return false;
    const w = wallBy(me.x, me.z, 1.3); if (!w || same(w, me.wallOff) || dx * w.nx + dz * w.nz > 0.25) return false;
    const along = w.nx ? dz : dx, way = Math.sign(along), ux = w.nx ? 0 : way, uz = w.nx ? way : 0, pace = me.vx * ux + me.vz * uz;
    if (Math.abs(along) < 0.5 || pace < 6 || !wallBy(me.x + ux * 1.6, me.z + uz * 1.6, 1.3, w)) return false;
    me.wall = { ...w, ux, uz, t: 0, lost: 0, v: clamp(Math.max(pace, config.sprint), 0, config.wallSpeed + 3) }; me.vy = clamp(me.vy * 0.4 + 1.6, 0.8, 3.2); me.hops = 1; me.slide = 0;
    sound.climb(); puff(me.x - w.nx * 0.35, me.y + 0.1, me.z - w.nz * 0.35, 8, 2.5); return true;
  }
  function offWall(leap) {
    const w = me.wall || me.wallWas; me.wall = null; me.wallOff = me.wallWas = w; me.wallAt = clock;
    if (!leap) return;
    me.wallAt = -9; me.vx = w.ux * w.v + w.nx * config.wallKick; me.vz = w.uz * w.v + w.nz * config.wallKick; me.vy = config.jump * 1.05; me.hops = 1; me.off = 1;
    sound.hop(); puff(me.x - w.nx * 0.35, me.y + 0.1, me.z - w.nz * 0.35, 12, 3.5);
  }
  // Up on to whatever you're pushing against, if the top is within reach and there's room to stand on it
  function mantle(dx, dz) {
    const w = wallBy(me.x, me.z, 0.4); if (w) { if (dx * w.nx + dz * w.nz > -0.6) return false; dx = -w.nx; dz = -w.nz; }
    let last = me.y;
    for (let d = 0.3; d < 1.7; d += 0.2) {
      const x = me.x + dx * d, z = me.z + dz * d, h = floorAt(x, z, me.y + config.reach - 0.4);
      if (h - last < 0.5) { if (h - me.y > 0.4) return false; continue; }       // a slope, not a ledge
      const X = x + dx * 0.25, Z = z + dz * 0.25, rise = h - me.y, room = (px, pz, lo, hi) => !around(px, pz).some(s => s.h > lo + 0.36 && !(s.lo >= hi) && (s.box ? Math.abs(px - s.x) < s.hx + 0.3 && Math.abs(pz - s.z) < s.hz + 0.3 : hypot(px - s.x, pz - s.z) < s.r + 0.3));
      if (rise > config.reach || hypot(X, Z) > W.arena - 0.6 || me.vy > 0 && me.vy * me.vy / 2 / W.gravity > rise - 0.3) return false;       // too high, off the map, or you'll clear it anyway
      if (Math.abs(floorAt(X, Z, h) - h) > 0.45 && floorAt(X, Z, h) > h || !room(X, Z, h, h + 1.7) || around(me.x, me.z).some(s => s.lo > me.y + 1 && s.lo < h + 1.7 && Math.abs(me.x - s.x) < s.hx + 0.25 && Math.abs(me.z - s.z) < s.hz + 0.25)) return false;
      me.climb = { t: 0, time: 0.2 + rise * 0.085, x: me.x, y: me.y, z: me.z, X, Z, h, dx, dz, v: clamp(hypot(me.vx, me.vz), 7, 13) };
      me.wall = null; me.vx = me.vy = me.vz = 0; me.ground = false; me.slide = 0; me.hops = 1; me.wallOff = null; sound.climb(); return true;
    }
    return false;
  }
  function climbOn(dt) {
    const c = me.climb; c.t += dt; const p = Math.min(1, c.t / c.time), up = 1 - (1 - Math.min(1, p / 0.72)) ** 2, over = clamp((p - 0.5) / 0.5, 0, 1);
    me.y = lerp(c.y, c.h + 0.02, up); me.x = lerp(c.x, c.X, over * over); me.z = lerp(c.z, c.Z, over * over); me.ground = false; me.off = 1;
    if (p < 1) return;
    me.climb = null; me.vx = c.dx * c.v; me.vz = c.dz * c.v; me.y = c.h; me.vy = 0; me.ground = true; me.off = 0; me.dipV -= 0.9; puff(me.x, me.y + 0.05, me.z, 6, 2);
  }
  function walk(dt) {
    if (me.climb) { if (hook && hook.on) me.climb = null; else { climbOn(dt); return; } }
    const f = (keys.has('KeyW') || keys.has('ArrowUp')) - (keys.has('KeyS') || keys.has('ArrowDown'));
    const r = (keys.has('KeyD') || keys.has('ArrowRight')) - (keys.has('KeyA') || keys.has('ArrowLeft'));
    const l = hypot(f, r) || 1, stagger = f || r ? me.drunk * Math.sin(clock * 1.4) * 0.55 : 0, s = Math.sin(me.yaw + stagger), c = Math.cos(me.yaw + stagger);
    const fast = keys.has('ShiftLeft') || keys.has('ShiftRight');
    const speed = (gun.want && !gun.mustRelease ? config.walk * 0.65 : fast ? config.sprint : config.walk) * (gun.trigger && spec().slow || 1) * (me.on.speed > 0 ? 1.3 : 1);
    const tx = (-s * f + c * r) / l * speed, tz = (-c * f - s * r) / l * speed, grip = 1 - Math.exp(-(!me.ground ? f || r ? 3.4 : 0.6 : f || r ? 8 : 5) * dt);     // builds up, glides out
    const pace = hypot(me.vx, me.vz);
    if (clock - me.slideWant < 0.25 && me.ground && !me.slide && pace > 7 && clock - me.slideAt > 0.2) {      // pressed in the air, it goes off as you land
      const k = hypot(tx, tz) > 1 ? [tx, tz] : [me.vx, me.vz], n = hypot(...k);
      me.slide = config.slideTime; me.slideWant = -9; me.sdx = k[0] / n; me.sdz = k[1] / n; me.slideFrom = Math.min(config.slideSpeed + 3, Math.max(config.slideSpeed, pace + 2));
      sound.slide(); puff(me.x, me.y + 0.1, me.z, 18, 5);
    }
    const go = f || r ? [tx / speed, tz / speed] : null, air = !me.ground && !(hook && hook.on), wall = me.wall;
    if (wall) {
      const w = wallBy(me.x, me.z, 0.5, wall), into = go ? go[0] * wall.ux + go[1] * wall.uz : 0; wall.t += dt; wall.lost = w ? 0 : wall.lost + dt; if (w) wall.gap = w.gap;
      if (!air || wall.t > config.wallTime || wall.lost > 0.22 || into < 0.3 || go[0] * wall.nx + go[1] * wall.nz > 0.6 || clock - me.slideWant < 0.05 || (wall.t > 0.1 && wall.moved < wall.v * 0.4)) offWall(false);
    } else if (air && go) wallRun(...go);
    if (hook && hook.on) { /* the rope is doing the work */ }
    else if (me.wall) {
      const w = me.wall, late = w.t / config.wallTime; w.v += (Math.max(w.v, config.wallSpeed) - w.v) * Math.min(1, dt * 4);
      me.vx = w.ux * w.v - w.nx * (w.lost ? 0 : (w.gap - 0.12) * 9); me.vz = w.uz * w.v - w.nz * (w.lost ? 0 : (w.gap - 0.12) * 9); me.vy -= W.gravity * lerp(0.1, 0.32, late) * dt;
      const before = Math.floor(me.step); me.step += w.v * dt * 0.36; if (Math.floor(me.step) !== before) { hiss(1300, 600, 0.08, 0.16, 'bandpass'); puff(me.x - w.nx * 0.4, me.y + 0.1, me.z - w.nz * 0.4, 3, 2); }
    }
    else if (me.slide > 0) {
      me.slide = Math.max(0, me.slide - dt); if (!me.slide) me.slideAt = clock;
      const k = 1 - me.slide / config.slideTime, v = lerp(me.slideFrom, config.sprint * 0.95, k * k), bend = hypot(tx, tz) > 1 ? 2.2 * dt : 0;     // steers a little
      me.sdx += (tx / speed - me.sdx) * bend; me.sdz += (tz / speed - me.sdz) * bend; const n = hypot(me.sdx, me.sdz) || 1; me.sdx /= n; me.sdz /= n;
      me.vx = me.sdx * v; me.vz = me.sdz * v;
      if (Math.random() < dt * 45) puff(me.x + me.sdx * 0.6, me.y + 0.05, me.z + me.sdz * 0.6, 2, 3.5);
    } else {
      const hold = !me.ground && pace > speed + 1 ? 0.3 : 1;       // jumping out of a slide carries its speed
      me.vx += (tx - me.vx) * grip * hold; me.vz += (tz - me.vz) * grip * hold;
    }
    if (me.ground) me.off = 0; else me.off = (me.off || 0) + dt;
    if (keys.has('Space') && me.vy <= 0.01 && (me.ground || me.off < 0.1)) { me.vy = config.jump; me.ground = false; me.off = 1; me.jumpWant = -9; if (me.slide > 0) { me.slide = 0; me.slideAt = clock; } }
    else if (clock - me.jumpWant < 0.16 && air) {          // a fresh press in the air: off the wall, or a second jump
      if (me.wall || clock - me.wallAt < 0.16) { me.jumpWant = -9; offWall(true); }
      else if (me.hops > 0 && !(me.vy < -2 && me.y + me.vy * 0.11 < floorAt(me.x, me.z, me.y)) && !(go && mantle(...go))) {      // about to land: save it for the ground
        me.jumpWant = -9; me.hops--; me.vy = config.hop; const v = Math.max(pace, speed * 0.8); if (go) { me.vx += (go[0] * v - me.vx) * 0.6; me.vz += (go[1] * v - me.vz) * 0.6; }
        me.dipV -= 1.1; sound.hop(); puff(me.x, me.y + 0.1, me.z, 14, 3.5);
      }
      if (me.climb) { me.jumpWant = -9; return; }
    }
    if (hook && hook.on) reel(dt); else if (!me.wall) me.vy -= W.gravity * dt;
    const X0 = me.x, Z0 = me.z; me.x += me.vx * dt; me.z += me.vz * dt; me.y += me.vy * dt;
    pushFromCar(me, 0.4);
    if (me.vy > 0) for (const s of around(me.x, me.z)) if (s.lo > me.y && me.y + 1.8 > s.lo && me.y + 1.8 - me.vy * dt < s.lo + 0.15 && Math.abs(me.x - s.x) < s.hx + 0.1 && Math.abs(me.z - s.z) < s.hz + 0.1) { me.y = s.lo - 1.8; me.vy = 0; }      // mind your head
    const bumped = unstick(me, 0.4, me.y); if (me.wall && dt > 0) me.wall.moved = hypot(me.x - X0, me.z - Z0) / dt;
    if (bumped && go && air && !me.wall && mantle(...go)) return;
    { const lid = W.lid(me.x, me.z) - 2.2; if (me.y > lid) { me.y = lid; me.vy = Math.min(0, me.vy); } }       // bumped your head on the glass
    const floor = floorAt(me.x, me.z, me.y);
    if (me.y <= floor || (me.ground && me.y - floor < 0.36 && me.vy <= 0)) {
      if (me.vy < -3) me.dipV -= Math.min(3.2, -me.vy * 0.22);     // knees
      if (me.vy < -9) { puff(me.x, floor, me.z, 10, 2.5); sound.flump(0.4); }
      me.y = floor; me.vy = 0; me.ground = true; me.hops = 1; me.wall = me.wallOff = null; me.wallAt = -9;
    } else me.ground = false;
    const v = hypot(me.vx, me.vz);
    if (me.ground && v > 1 && !me.slide) {
      const before = Math.floor(me.step); me.step += v * dt * 0.42;
      if (Math.floor(me.step) !== before) hiss(1900, 900, 0.07, 0.07, 'bandpass');
    }
  }
  function stepMe(dt) {
    stepVices(dt); glide(dt); stepHook(dt);
    if (me.driving) {                                      // you are wherever the car is
      me.climb = me.wall = null;
      Object.assign(me, { x: car.x, y: car.y, z: car.z, vx: car.vx, vy: 0, vz: car.vz });
      if (clock - me.lookAt > 1 && hypot(car.vx, car.vz) > 3) {     // camera drifts back behind the car
        const d = car.yaw + Math.PI - me.yaw, k = Math.min(1, dt * 3.5);
        me.yaw += Math.atan2(Math.sin(d), Math.cos(d)) * k; me.pitch += (-0.13 - me.pitch) * k;
      }
    } else walk(dt);
    if (clock - me.hurtAt > 3.5 && !me.cig) me.hp = Math.min(100, me.hp + 12 * dt);

    // Scope: up takes scopeTime, and every shot drops it so you must scope again
    const up = !me.driving && !me.climb && gun.want && !gun.mustRelease && gun.reload <= 0 && gun.draw <= 0 && !gun.wheel && (gun.bolt <= 0 || !spec().bolt), was = scoped();
    gun.scope = clamp(gun.scope + (up ? dt : -dt * 1.4) / config.scopeTime, 0, 1);
    if (scoped() && !was) { gun.upAt = clock; sound.scope(); }
    const held = scoped() ? clock - gun.upAt : 0, sway = calm || me.cig > 0 ? 0 : clamp(held - 0.6, 0, 2.5) * 0.0026;     // lingering costs you
    me.swayX = Math.sin(clock * 1.3) * sway; me.swayY = Math.sin(clock * 2.1) * sway * 0.7;
    const wobble = calm ? 0 : me.drunk * me.drunk * lerp(0.07, 0.014, gun.scope) * (me.cig > 0 ? 0.5 : 1);
    me.swayX += Math.sin(clock * 0.9) * wobble + Math.sin(clock * 1.7 + 1) * wobble * 0.5; me.swayY += Math.sin(clock * 1.2 + 2) * wobble * 0.6;
    me.kick *= Math.exp(-7 * dt);
    gun.bolt = Math.max(0, gun.bolt - dt);
    gun.draw = Math.max(0, gun.draw - dt); gun.show = up || gun.bolt > 0 ? 0 : Math.max(0, (gun.show || 0) - dt);
    const A = slot(), S = spec();
    if (gun.reload > 0 && (gun.reload -= dt) <= 0) { gun.reload = 0; for (const q of gun.todo) q.f(); gun.todo = []; const n = Math.min(S.mag - A.ammo, A.spare); A.ammo += n; A.spare -= n; }
    if (gun.todo.length) { const due = gun.todo.filter(q => (q.t -= dt) <= 0); if (due.length) { gun.todo = gun.todo.filter(q => q.t > 0); for (const q of due) q.f(); } }
    if (gun.again && gun.bolt <= 0) { gun.again = false; reload(); }
    const pull = gun.trigger && !me.driving && !gun.wheel && gun.reload <= 0 && gun.draw <= 0;
    gun.spin = clamp(gun.spin + (pull ? dt : -dt * 1.5), 0, S.spinUp || 1); gun.turn = (gun.turn || 0) + gun.spin * dt * 40;
    if (pull && S.auto) fire();
    if (!slot().ammo && gun.bolt <= 0 && gun.reload <= 0) reload();
    stepLoot(dt);
  }

  /* ---------- Ciggies and booze ---------- */
  // A cigarette steadies the scope and doubles the quickscope window, but stops you healing and nibbles your health.
  // A drink heals and numbs, but you sway, the car stops listening, and crashes hurt and cost points.
  const DRUNK = ['', 'Tipsy', 'Drunk', 'Hammered'], drunkLevel = () => me.drunk < 0.08 ? 0 : me.drunk < 0.4 ? 1 : me.drunk < 0.75 ? 2 : 3;
  const tipsy = () => me.driving ? 1 + drunkLevel() : 1;                  // points multiplier behind the wheel
  const underInfluence = () => tipsy() > 1 ? `Drink driving x${tipsy()}: ` : '';
  function smoke() {
    if (me.cig > 0) return;
    if (!me.cigs) { pop(`Out of ${W.ciggies}`); return; }
    me.cigs--; me.cig = 14; me.cough = rand(4, 7); sound.light(); pop(`${W.ciggies}: steady hands`, 'gold');
  }
  function drink() {
    if (me.sip > 0) return;
    if (!me.drinks) { pop(`Out of ${W.booze}`); return; }
    me.drinks--; me.sip = 1; sound.gulp();
  }
  function stepVices(dt) {
    if (me.sip > 0 && (me.sip -= dt) <= 0) {
      me.sip = 0;
      if (me.drunk > 0.85) {                               // one too many
        me.drunk = 0.45; me.hp = Math.max(5, me.hp - 15); me.hurtAt = clock; shake = 0.7; sound.burp(); pop('One too many');
        const d = facing(me.yaw, 0); puff(me.x + d[0] * 0.9, me.y + 1.2, me.z + d[2] * 0.9, 45, 3, [0.55, 0.72, 0.2], 0, 0.09);
      } else { me.drunk = Math.min(1, me.drunk + 0.3); me.hp = Math.min(100, me.hp + 25); pop(`${W.booze} +25 health`, 'gold'); if (drunkLevel() > 1) sound.burp(); }
    }
    me.drunk = Math.max(0, me.drunk - dt / 90);
    if (me.cig > 0) {
      me.cig = Math.max(0, me.cig - dt); me.hp = Math.max(Math.min(me.hp, 20), me.hp - 1.2 * dt);
      if ((me.cough -= dt) < 0) { me.cough = rand(5, 9); sound.cough(); if (!calm) me.kick += 0.02; }
    }
    if (me.on.regen > 0) me.hp = Math.min(100, me.hp + 10 * dt);
    for (const k in me.on) if (me.on[k] > 0 && (me.on[k] -= dt) <= 0) { me.on[k] = 0; pop(`${POWERS[k].name} over`); }
  }
  function showItem(id, x, y, z, L, G, tier) {
    const M = trs(x, y, z, clock * 1.1 + x, 0.1, 0, 2.1);
    if (ARMS[id]) drawGun(M, id, L, { tier }); else if (THROWN[id]) drawThrown(mul(M, trs(0, -0.25, 0, 0, 0, 0.5, 0.7)), id, L, G);
    else drawPower(trs(x, y, z, clock * 1.6, 0.1, 0, 1), id, L);
  }
  function drawPower(M, id, L) {
    const put = (mesh, m, r, g, b, e = 0.25) => L[mesh].add(mul(M, m), r, g, b, e), flat = Math.PI / 2, STEEL = [0.6, 0.62, 0.68, -4], INK = [0.08, 0.08, 0.1, 0];
    if (id === 'regen') {                                    // first aid box: clasps, hinges, handle, ribs
      put('soft', trs(0, 0, 0, 0, 0, 0, 0.56, 0.42, 0.24), 0.95, 0.95, 0.95, 0.12); put('soft', trs(0, 0.03, 0, 0, 0, 0, 0.57, 0.012, 0.25), ...INK); put('soft', trs(0, 0.262, 0, 0, 0, 0, 0.2, 0.03, 0.05), ...INK);
      for (const s of [-1, 1]) { put('soft', trs(0, -0.03, s * 0.125, 0, 0, 0, 0.26, 0.085, 0.02), 0.9, 0.08, 0.1); put('soft', trs(0, -0.03, s * 0.125, 0, 0, 0, 0.085, 0.26, 0.02), 0.9, 0.08, 0.1); put('soft', trs(s * 0.09, 0.235, 0, 0, 0, 0, 0.03, 0.06, 0.05), ...INK); put('soft', trs(s * 0.19, 0.04, 0.128, 0, 0, 0, 0.05, 0.075, 0.02), ...STEEL); put('cyl', trs(s * 0.18, 0.03, -0.126, 0, 0, flat, 0.016, 0.09, 0.016), ...STEEL); for (const y of [-0.21, 0.21]) for (const z of [-0.12, 0.12]) put('sphere', trs(s * 0.28, y, z, 0, 0, 0, 0.032), 0.85, 0.12, 0.12, -2); }
    }
    if (id === 'ammo') {                                   // an ammo tin with the lid off
      put('soft', trs(0, -0.12, 0, 0, 0, 0, 0.56, 0.28, 0.32), 0.28, 0.36, 0.18, -4); put('soft', trs(0, 0.025, 0, 0, 0, 0, 0.59, 0.03, 0.35), 0.22, 0.29, 0.14, -4); put('soft', trs(0, 0.03, 0, 0, 0, 0, 0.5, 0.03, 0.27), ...INK); put('soft', trs(0, -0.12, 0.163, 0, 0, 0, 0.34, 0.09, 0.005), 0.95, 0.85, 0.3, 0.1); for (const s of [-1, 1]) { put('soft', trs(s * 0.285, -0.1, 0, 0, 0, 0, 0.02, 0.05, 0.16), ...INK); for (const z of [-1, 1]) put('soft', trs(s * 0.25, -0.12, z * 0.163, 0, 0, 0, 0.03, 0.26, 0.012), 0.22, 0.29, 0.14, -4); }
      for (let i = 0; i < 8; i++) { const x = -0.19 + (i % 4) * 0.127, z = i < 4 ? -0.065 : 0.065; put('cyl', trs(x, 0.1, z, 0, 0, 0, 0.044, 0.24, 0.044), 0.95, 0.68, 0.2, -4); put('spike', trs(x, 0.27, z, 0, 0, 0, 0.04, 0.12, 0.04), 0.82, 0.42, 0.22, -4); put('cyl', trs(x, 0.205, z, 0, 0, 0, 0.046, 0.015, 0.046), 0.75, 0.5, 0.15, -4); }
    }
    if (id === 'points') for (const s of [-1, 1]) { const C = trs(s * 0.17, s * 0.07, s * 0.05, 0, flat); put('cyl', mul(C, trs(0, 0, 0, 0, 0, 0, 0.26, 0.06, 0.26)), 1, 0.76, 0.15, 0.3); put('torus', mul(C, trs(0, 0, 0, 0, 0, 0, 0.24, 0.42, 0.24)), 1, 0.8, 0.25, 0.4); for (let i = 0; i < 20; i++) put('box', mul(C, trs(Math.cos(i / 20 * TAU) * 0.262, 0, Math.sin(i / 20 * TAU) * 0.262, -i / 20 * TAU, 0, 0, 0.012, 0.06, 0.02)), 0.8, 0.55, 0.08, 0.2); for (const y of [-0.035, 0.035]) { put('box', mul(C, trs(-0.03, y, 0, 0, 0, 0, 0.03, 0.02, 0.24)), 1, 0.95, 0.6, 0.6); for (const z of [-0.1, 0]) put('box', mul(C, trs(0.03, y, z, 0, 0, 0, 0.12, 0.02, 0.03)), 1, 0.95, 0.6, 0.6); put('box', mul(C, trs(-0.02, y, 0.05, 0, 0, 0, 0.11, 0.02, 0.025)), 1, 0.95, 0.6, 0.6); } }
    if (id === 'speed') { for (const y of [-0.2, 0.03, 0.26]) for (const s of [-1, 1]) { put('soft', trs(s * 0.13, y, 0, 0, 0, -s * 0.75, 0.4, 0.1, 0.12), 0.25, 0.7, 1, 0.5); put('soft', trs(s * 0.13, y + 0.004, 0, 0, 0, -s * 0.75, 0.32, 0.035, 0.14), 0.85, 0.96, 1, 0.9); } put('torus', trs(0, 0.03, 0, 0, flat, 0, 0.42, 0.18, 0.42), ...STEEL); }
    if (id === 'camo') {                                   // a hooded cloak with nobody in it
      const CLOTH = [0.16, 0.5, 0.42]; put('cone', trs(0, -0.06, 0, 0, 0, 0, 0.3, 0.52, 0.24), ...CLOTH, -7); put('sphere', trs(0, 0.2, 0, 0, 0, 0, 0.19, 0.21, 0.19), ...CLOTH, -7); put('sphere', trs(0, 0.18, 0.07, 0, 0, 0, 0.135, 0.15, 0.135), ...INK); put('torus', trs(0, 0.03, 0.02, 0, 0, 0, 0.15, 0.3, 0.14), 0.95, 0.75, 0.25, -4);
      for (const s of [-1, 1]) put('sphere', trs(s * 0.055, 0.19, 0.19, 0, 0, 0, 0.026), 0.6, 1, 0.85, 1); for (let i = 0; i < 7; i++) { const a = i * 2.4; put('soft', trs(Math.cos(a) * 0.17, -0.2 + i * 0.035, Math.sin(a) * 0.14, -a, 0, 0, 0.1, 0.07, 0.1), 0.28, 0.72, 0.5, 0.15); }
    }
    if (id === 'upgrade') {                                // an arrow going up through a gear
      put('cyl', trs(0, -0.05, 0, 0, flat, 0, 0.25, 0.09, 0.25), ...STEEL); put('cyl', trs(0, -0.05, 0, 0, flat, 0, 0.15, 0.11, 0.15), ...INK); for (let i = 0; i < 9; i++) put('soft', mul(trs(0, -0.05, 0, 0, 0, i / 9 * TAU + clock), trs(0, 0.28, 0, 0, 0, 0, 0.1, 0.1, 0.09)), ...STEEL);
      put('soft', trs(0, 0.05, 0.02, 0, 0, 0, 0.13, 0.42, 0.16), 1, 0.74, 0.18, 0.4); for (const s of [-1, 1]) put('soft', trs(s * 0.1, 0.26, 0.02, 0, 0, s * 0.8, 0.32, 0.11, 0.16), 1, 0.74, 0.18, 0.4);
    }
    if (id === 'nuke') {
      put('sphere', trs(0, 0, 0, 0, 0, 0, 0.25, 0.36, 0.25), 1, 0.7, 0.12, 0.2); for (const y of [0.09, -0.05]) put('cyl', trs(0, y, 0, 0, 0, 0, 0.247, 0.035, 0.247), ...INK); put('cyl', trs(0, 0.3, 0, 0, 0, 0, 0.13, 0.12, 0.13), 0.25, 0.26, 0.3, -4); put('tube', trs(0, 0.46, 0, 0, 0, 0, 0.21, 0.08, 0.21), 0.25, 0.26, 0.3, -4); put('spike', trs(0, -0.36, 0, 0, Math.PI, 0, 0.05, 0.1, 0.05), ...STEEL);
      for (let i = 0; i < 4; i++) { const a = i * flat; put('wedge', trs(Math.cos(a) * 0.15, 0.37, Math.sin(a) * 0.15, -a + flat, 0, 0, 0.02, 0.22, 0.14), 0.25, 0.26, 0.3, -4); } for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; put('sphere', trs(Math.cos(a) * 0.238, 0.125, Math.sin(a) * 0.238, 0, 0, 0, 0.012), ...STEEL); }
      for (let i = 0; i < 3; i++) put('wedge', mul(trs(0, 0.02, 0.247, 0, 0, i * TAU / 3), trs(0, 0.045, 0, 0, 0, 0, 0.05, 0.055, 0.02)), ...INK); put('sphere', trs(0, 0.02, 0.25, 0, 0, 0, 0.014), ...INK);
    }
  }
  function drawChest(c, L, G, d) {
    const B = trs(c.x, c.y, c.z, c.yaw), near = L !== R.simple && hypot(c.x - me.x, c.z - me.z) < 30, put = (m, col, e = 0) => L[near ? 'soft' : 'box'].add(mul(B, m), ...col, e), lid = mul(trs(0, 0.6, -0.39), trs(0, 0, 0, 0, -1.95 * c.open));
    const wood = c.golden ? [0.95, 0.66, 0.14] : [0.46, 0.27, 0.13], trim = c.golden ? [0.42, 0.12, 0.5] : [0.3, 0.32, 0.36], shine = c.golden ? -4 : -5, top = (m, col, e) => put(mul(lid, m), col, e);
    if (c.open < 0.05) put(trs(0, 0.2, 0, 0, 0, 0, 1.2, 0.8, 0.78), wood, shine);
    else { put(trs(0, 0.1, 0, 0, 0, 0, 1.2, 0.6, 0.78), wood, shine); for (const s of [-1, 1]) { put(trs(s * 0.56, 0.5, 0, 0, 0, 0, 0.08, 0.2, 0.78), wood, shine); put(trs(0, 0.5, s * 0.35, 0, 0, 0, 1.2, 0.2, 0.08), wood, shine); } }
    top(trs(0, 0.1, 0.39, 0, 0, 0, 1.24, 0.2, 0.82), wood, shine); top(trs(0, 0.23, 0.39, 0, 0, 0, 1.24, 0.08, 0.56), wood, shine);
    for (const s of [-1, 1]) { put(trs(s * 0.42, 0.2, 0, 0, 0, 0, 0.12, 0.81, 0.83), trim, -2); top(trs(s * 0.42, 0.11, 0.39, 0, 0, 0, 0.12, 0.23, 0.87), trim, -2); }
    top(trs(0, 0.02, 0.82, 0, 0, 0, 0.18, 0.24, 0.06), [1, 0.8, 0.25], -2);
    if (near) {                                            // planks, rivets, corner irons, ring handles and a keyhole
      const add = (mesh, m, col, e = 0) => L[mesh].add(mul(B, m), ...col, e), RIVET = c.golden ? [1, 0.85, 0.4] : [0.62, 0.64, 0.7];
      for (const s of [-1, 1]) { for (const y of [-0.02, 0.2, 0.41]) { put(trs(0, y, s * 0.391, 0, 0, 0, 1.19, 0.018, 0.006), wood.map(v => v * 0.4)); put(trs(s * 0.601, y, 0, 0, 0, 0, 0.006, 0.018, 0.77), wood.map(v => v * 0.4)); } for (const x of [-0.42, 0.42]) for (const y of [-0.12, 0.06, 0.24, 0.42]) add('sphere', trs(x, y, s * 0.42, 0, 0, 0, 0.025), RIVET, -4); add('torus', trs(s * 0.635, 0.28, 0, 0, 0, Math.PI / 2, 0.1, 0.1, 0.1), RIVET, -4); put(trs(s * 0.615, 0.38, 0, 0, 0, 0, 0.03, 0.07, 0.14), trim, -4); for (const z of [-0.36, 0.36]) put(trs(s * 0.57, 0.2, z, 0, 0, 0, 0.09, 0.82, 0.09), trim, -4); }
      const on = (mesh, m, col, e) => add(mesh, mul(lid, m), col, e); on('sphere', trs(0, 0.03, 0.853, 0, 0, 0, 0.026, 0.026, 0.01), [0.05, 0.03, 0.02]); on('box', trs(0, -0.01, 0.855, 0, 0, 0, 0.018, 0.07, 0.01), [0.05, 0.03, 0.02]); for (const s of [-1, 1]) for (const z of [0.05, 0.25, 0.53, 0.73]) on('sphere', trs(s * 0.42, z > 0.1 && z < 0.7 ? 0.272 : 0.228, z, 0, 0, 0, 0.025), RIVET, -4);
      for (const x of [-0.2, 0, 0.2]) on('soft', trs(x, 0.272, 0.39, 0, 0, 0, 0.018, 0.006, 0.55), wood.map(v => v * 0.4));
      if (c.golden) for (let i = 0; i < 5; i++) on('hex', trs((i - 2) * 0.13, 0.12, 0.81, 0, Math.PI / 2, 0, 0.035, 0.03, 0.035), [[0.9, 0.1, 0.15], [0.1, 0.5, 0.95], [0.2, 0.85, 0.35]][i % 3], 0.35);
    }
    if (c.state === 'shut') {
      const C = c.golden ? [1, 0.75, 0.2] : [0.75, 0.85, 1]; G.sphereFar.add(trs(c.x, c.y + 0.06, c.z, 0, 0, 0, 1.15, 0.05, 1.15), ...C, c.golden ? 0.6 : 0.3);
      if (c.golden) G.cylFar.add(trs(c.x, c.y + 7, c.z, 0, 0, 0, 0.16, 14, 0.16), ...C, 0.6);
    } else if (c.state === 'rolling') {
      const id = c.reel[Math.max(0, c.tick)], C = tierOf(id).color, k = Math.min(1, c.t / ROLL); showItem(id, c.x, c.y + 0.6 + 0.55 * k, c.z, L, G);
      G.cylFar.add(trs(c.x, c.y + 2.5, c.z, 0, 0, 0, 0.4, 4, 0.4), ...C, 0.55); G.sphere.add(trs(c.x, c.y + 0.7, c.z, 0, 0, 0, 0.7), ...C, 0.6);
    } else if (loot.some(o => o.chest === c)) { G.cylFar.add(trs(c.x, c.y + 4, c.z, 0, 0, 0, 0.3, 7, 0.3), ...c.tier.color, 0.55); G.sphere.add(trs(c.x, c.y + 0.7, c.z, 0, 0, 0, 0.65), ...c.tier.color, 0.45); }
  }
  function drawSupply(M, kind, L) {
    const put = (mesh, m, c, e = 0) => L[mesh].add(mul(M, m), ...c, e);
    if (kind === 'cig') {                                  // flip-top packet with the foil showing
      const CARD = [0.95, 0.95, 0.93]; put('soft', trs(0, -0.03, 0, 0, 0, 0, 0.3, 0.37, 0.13), CARD); put('soft', trs(0, 0.06, 0, 0, 0, 0, 0.304, 0.17, 0.134), W.packet); put('soft', trs(0, -0.12, 0, 0, 0, 0, 0.304, 0.02, 0.134), W.packet); put('soft', trs(0, 0.21, -0.105, 0, -0.95, 0, 0.3, 0.13, 0.13), W.packet); put('soft', trs(0, 0.165, 0, 0, 0, 0, 0.28, 0.05, 0.11), [0.85, 0.75, 0.4], -4);
      for (const s of [-1, 1]) { put('hex', trs(0, 0.06, s * 0.068, 0, Math.PI / 2, 0, 0.05, 0.01, 0.05), [0.95, 0.8, 0.35], -4); put('soft', trs(0, -0.17, s * 0.066, 0, 0, 0, 0.26, 0.075, 0.004), [0.06, 0.06, 0.07]); for (const y of [-0.155, -0.185]) put('soft', trs(0, y, s * 0.069, 0, 0, 0, 0.2, 0.01, 0.003), CARD); }
      for (let i = 0; i < 9; i++) { const x = -0.11 + (i % 5) * 0.055 + (i > 4 ? 0.027 : 0), z = i > 4 ? -0.025 : 0.025, up = i === 2 ? 0.06 : (i * 7 % 3) * 0.006; put('cyl', trs(x, 0.2 + up, z, 0, 0, 0, 0.0235, 0.1, 0.0235), [0.93, 0.6, 0.3]); put('cyl', trs(x, 0.251 + up, z, 0, 0, 0, 0.019, 0.004, 0.019), [0.98, 0.93, 0.8]); }
    } else {                                               // a proper bottle: shoulders, neck, label, seal
      put('cyl', trs(0, -0.06, 0, 0, 0, 0, 0.11, 0.34, 0.11), W.glass, -2); put('sphere', trs(0, 0.11, 0, 0, 0, 0, 0.11, 0.075, 0.11), W.glass, -2); put('cyl', trs(0, 0.23, 0, 0, 0, 0, 0.036, 0.2, 0.036), W.glass, -2); put('torus', trs(0, -0.225, 0, 0, 0, 0, 0.096, 0.13, 0.096), W.glass, -2);
      put('cyl', trs(0, -0.07, 0, 0, 0, 0, 0.1125, 0.19, 0.1125), [0.96, 0.94, 0.86]); for (const y of [0.015, -0.155]) put('cyl', trs(0, y, 0, 0, 0, 0, 0.1135, 0.012, 0.1135), [0.9, 0.72, 0.25], -4); put('cyl', trs(0, -0.07, 0, 0, 0, 0, 0.1132, 0.05, 0.1132), W.packet); for (const a of [0, Math.PI]) put('hex', mul(trs(0, 0, 0, a), trs(0, -0.07, 0.112, 0, Math.PI / 2, 0, 0.04, 0.012, 0.04)), [0.9, 0.72, 0.25], -4);
      put('cyl', trs(0, 0.2, 0, 0, 0, 0, 0.0385, 0.05, 0.0385), W.packet); put('torus', trs(0, 0.31, 0, 0, 0, 0, 0.038, 0.05, 0.038), W.glass, -2); put('cyl', trs(0, 0.35, 0, 0, 0, 0, 0.042, 0.055, 0.042), [0.9, 0.72, 0.25], -4); for (let i = 0; i < 12; i++) put('box', trs(Math.cos(i / 12 * TAU) * 0.042, 0.35, Math.sin(i / 12 * TAU) * 0.042, -i / 12 * TAU, 0, 0, 0.006, 0.05, 0.006), [0.7, 0.55, 0.18], -4);
    }
  }

  /* ---------- The Corvette ---------- */
  const carReach = () => hypot(car.x - me.x, car.z - me.z);
  const nearCar = () => !me.driving && !car.fuse && carReach() < 3.6 && Math.abs(me.y - car.y) < 2;
  // Position relative to the car: along it, and across it
  function carLocal(x, z, o = car) {
    const a = Math.cos(o.yaw), b = Math.sin(o.yaw), dx = x - o.x, dz = z - o.z;
    return { a, b, along: dx * b + dz * a, across: dx * a - dz * b };
  }
  function pushFromCar(o, r) {
    let touched = false;
    for (const k of cars) {
      if (Math.abs(o.x - k.x) > 3.6 + r || Math.abs(o.z - k.z) > 3.6 + r || o.y > k.y + 1.1 || k.y > o.y + 1.6) continue;
      const l = carLocal(o.x, o.z, k), px = 0.93 + r - Math.abs(l.across), pz = MODELS[k.id].len + r - Math.abs(l.along);
      if (px <= 0 || pz <= 0) continue;
      touched = true;
      if (px < pz) { const q = px * (Math.sign(l.across) || 1); o.x += l.a * q; o.z -= l.b * q; }
      else { const q = pz * (Math.sign(l.along) || 1); o.x += l.b * q; o.z += l.a * q; }
    }
    return touched;
  }
  // Vehicles take damage, smoke, catch fire, and then go up with everything near them
  let wrecks = [];
  function hurtCar(c, amount, fx = c.x, fz = c.z, fuse = 2.2) {
    if (c.fuse > 0 || amount <= 0) return;
    const mine = c === car && me.driving;
    c.hp -= amount; c.hurtAt = clock;
    const d = hypot(fx - c.x, fz - c.z) || 1; puff(c.x + (fx - c.x) / d, c.y + 0.6, c.z + (fz - c.z) / d, 6, 4, [1, 0.62, 0.2], 1, 0.035);
    if (mine) { shake = Math.max(shake, clamp(amount / 60, 0.12, 0.6)); if (clock - (c.clangAt ?? -9) > 0.15) { c.clangAt = clock; sound.crash(clamp(amount / 60, 0.15, 0.7)); } }
    if (c.hp > 0) return;
    c.hp = 0; c.fuse = fuse;
    if (mine) { pop("It's going to blow! Press E to bail out"); sound.lock(); }
  }
  const CAR_BOMB = { reach: 12, dmg: 1500, hurt: 60, label: 'Car bomb', big: true };
  function boom(c) {
    const mine = c === car && me.driving, y = c.y + 0.7;
    cars.splice(cars.indexOf(c), 1);
    if (mine) { me.driving = false; Object.assign(me, { x: c.x, y: c.y + 1.2, z: c.z, vx: c.vx * 0.4, vy: 12, vz: c.vz * 0.4, ground: false, off: 1 }); me.eyeY = me.y; }
    if (c === car) { if (!cars.length) cars.push(makeCar({ ...W.parked })); car = cars[0]; }
    wrecks.push({ ...c, hp: 0, fuse: 0, wreck: true, paint: ['burnt', 0.035, 0.03, 0.03], t: 0, vy: 9.5, vx: c.vx * 0.4 + rand(-2, 2), vz: c.vz * 0.4 + rand(-2, 2), spin: rand(3.5, 6) * (Math.random() < 0.5 ? -1 : 1), flipTo: 0, boost: 0, brake: false });
    puff(c.x, y, c.z, 70, 17, [1, 0.5, 0.1], 1, 0.3); puff(c.x, y, c.z, 40, 12, [1, 0.8, 0.3], 1, 0.22); puff(c.x, y + 1, c.z, 60, 8, [0.1, 0.09, 0.09], 0, 0.4); puff(c.x, y, c.z, 24, 15, c.paint.slice(1), 0, 0.12);
    flares.push({ x: c.x, y, z: c.z, t: 0 });
    const far = hypot(me.x - c.x, me.z - c.z); shake = Math.max(shake, clamp(1.8 - far / 40, 0, 1.4)); sound.boom(clamp(1.2 - far / 120, 0.15, 1));
    blast(c.x, y, c.z, CAR_BOMB);
    if (cars.length < 8 && mode === 'playing') deliver();
  }
  function stepBurning(dt) {
    for (const c of [...cars]) {
      const k = c.hp / (MODELS[c.id].hp * config.carHealth); if (k >= 0.55 && !c.fuse) continue;
      const s = Math.sin(c.yaw), q = Math.cos(c.yaw), at = [c.x + s * 1.5 + q * rand(-0.5, 0.5), c.y + 0.85, c.z + q * 1.5 - s * rand(-0.5, 0.5)];
      if (Math.random() < dt * (k < 0.25 ? 26 : 11)) puff(...at, 1, 1, k < 0.25 ? [0.12, 0.11, 0.11] : [0.45, 0.45, 0.47], 0, 0.22);
      if (k < 0.25 && Math.random() < dt * (c.fuse ? 90 : 24)) puff(...at, 1, 1.6, [1, rand(0.3, 0.7), 0.1], 1, c.fuse ? 0.2 : 0.12);
      if (!c.fuse) continue;
      if (c === car && me.driving && Math.floor(c.fuse / 0.3) !== Math.floor((c.fuse - dt) / 0.3)) sound.lock();
      if ((c.fuse -= dt) <= 0) { c.fuse = 0; boom(c); if (mode !== 'playing') return; }
    }
    for (const w of wrecks) {
      w.t += dt; w.vy -= W.gravity * dt; w.x += w.vx * dt; w.z += w.vz * dt; w.y += w.vy * dt;
      const g = floorAt(w.x, w.z, w.y);
      if (w.y <= g) { if (w.vy < -5) { sound.crash(0.8); puff(w.x, g + 0.2, w.z, 24, 6); } w.y = g; w.vy = w.vy < -5 ? -w.vy * 0.25 : 0; w.vx *= 0.4; w.vz *= 0.4; w.spin = 0; }
      if (w.spin) w.flip += w.spin * dt; else w.flip += (Math.round(w.flip / Math.PI) * Math.PI - w.flip) * Math.min(1, dt * 7);
      if (w.t < 10 && Math.random() < dt * 30) { puff(w.x + rand(-0.8, 0.8), w.y + 0.7, w.z + rand(-0.8, 0.8), 1, 1.5, [1, rand(0.3, 0.6), 0.1], 1, 0.16); if (Math.random() < 0.5) puff(w.x, w.y + 1.2, w.z, 1, 1, [0.1, 0.1, 0.1], 0, 0.28); }
    }
    wrecks = wrecks.filter(w => w.t < 15);
    for (const q of flares) q.t += dt; flares = flares.filter(q => q.t < 0.45);
  }
  let flares = [];
  // Bullets that pass through a parked car do it no good at all
  function shootCars(o, d, far, dmg) {
    shootIce(o, d, far, dmg);
    for (const c of cars) {
      const cx = c.x - o[0], cy = c.y + 0.55 - o[1], cz = c.z - o[2]; if (cx * d[0] + cy * d[1] + cz * d[2] < -3) continue;
      for (const q of [1.3, 0, -1.3]) {
        const x = cx + Math.sin(c.yaw) * q, z = cz + Math.cos(c.yaw) * q, t = x * d[0] + cy * d[1] + z * d[2];
        if (t < 0 || t > far + 1 || hypot(x - d[0] * t, cy - d[1] * t, z - d[2] * t) > 0.85) continue;
        hurtCar(c, dmg, o[0], o[2], 1); hitMark(false); break;
      }
    }
  }
  // `car` is the one you're in, or else the nearest. The rest only need moving if something set them going.
  function stepCars(dt) {
    stepProps(dt); stepBurning(dt); if (mode !== 'playing') return;
    if (!me.driving) for (const o of cars) if (hypot(o.x - me.x, o.z - me.z) < carReach()) car = o;
    const mine = car, driving = me.driving;
    me.driving = false;
    for (const o of cars) if (o !== mine && (!o.ground || Math.abs(o.vx) + Math.abs(o.vz) > 0.05 || Math.abs(o.flip) > 0.01)) { car = o; stepCar(dt); }
    car = mine; me.driving = driving; stepCar(dt);
    for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) {      // bumping into each other
      const a = cars[i], b = cars[j];
      if (Math.abs(a.x - b.x) > 5 || Math.abs(a.z - b.z) > 5 || Math.abs(a.y - b.y) > 1.2) continue;
      for (const p of [1.2, 0, -1.2]) for (const q of [1.2, 0, -1.2]) {
        const dx = b.x + Math.sin(b.yaw) * q - a.x - Math.sin(a.yaw) * p, dz = b.z + Math.cos(b.yaw) * q - a.z - Math.cos(a.yaw) * p, d = hypot(dx, dz) || 0.01, over = 1.8 - d;
        if (over <= 0) continue;
        const nx = dx / d, nz = dz / d, into = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
        a.x -= nx * over / 2; a.z -= nz * over / 2; b.x += nx * over / 2; b.z += nz * over / 2;
        if (into <= 0) continue;
        a.vx -= nx * into * 0.6; a.vz -= nz * into * 0.6; b.vx += nx * into * 0.6; b.vz += nz * into * 0.6;
        a.yaw += (nx * Math.cos(a.yaw) - nz * Math.sin(a.yaw)) * p * into * 0.006; b.yaw -= (nx * Math.cos(b.yaw) - nz * Math.sin(b.yaw)) * q * into * 0.012;
        if (into > 3 && clock - mine.hitAt > 0.25) { mine.hitAt = clock; sound.crash(clamp(into / 18, 0.2, 1)); shake = Math.max(shake, clamp(into / 30, 0, 0.7)); puff((a.x + b.x) / 2, a.y + 0.6, (a.z + b.z) / 2, 14, 6, [1, 0.62, 0.2], 1, 0.035); }
      }
    }
  }

  function useCar() {
    if (me.driving) {
      if (!car.ground && !car.fuse) return;                // not while upside down, unless it's that or the fireball
      me.driving = false; sound.door();
      me.x = car.x + Math.cos(car.yaw) * 1.5; me.z = car.z - Math.sin(car.yaw) * 1.5;      // out of the driver's side
      unstick(me, 0.4, car.y);
      me.y = floorAt(me.x, me.z, car.y + 0.5); me.vx = car.vx * 0.5; me.vz = car.vz * 0.5; me.vy = 0;
    } else if (nearCar()) {
      me.driving = true; me.pitch = -0.13; me.lookAt = -9; me.kick = 0; gun.want = gun.trigger = gun.wheel = false; gun.scope = 0;
      me.yaw = car.yaw + Math.PI; car.camY = car.y;
      sound.door(); hiss(300, 90, 0.5, 0.5);
    }
  }

  function kickflip() {
    const dir = keys.has('KeyD') || keys.has('ArrowRight') ? -1 : 1;
    if (car.ground) {
      car.vy = Math.max(car.vy, 0) + config.carJump; car.ground = false; car.y += 0.05;
      car.flip = 0; car.flipTo = dir * TAU; car.pop = 1; car.spun = 0;
      sound.pop();
      for (const s of [-1, 1]) puff(car.x - Math.sin(car.yaw) * 1.4 + s * 0.8, car.y + 0.1, car.z - Math.cos(car.yaw) * 1.4, 8, 3.5);
    } else if (!car.flipTo) { car.flip = 0; car.flipTo = dir * TAU; sound.pop(); }          // off a ramp
    else if (Math.abs(car.flipTo) < TAU * 2.9) { car.flipTo += Math.sign(car.flipTo) * TAU; sound.pop(); }     // go again: needs more air
  }

  function touchDown(speed) {
    const flips = Math.round(Math.abs(car.flipTo) / TAU), clean = Math.abs(car.flipTo - car.flip) < 0.9, turns = Math.round(Math.abs(car.spun) / Math.PI) * 180;
    if (-speed > 4) {
      if (MODELS[car.id].low > 0.1) for (const e of [1.9, -1.9]) puff(car.x + Math.sin(car.yaw) * e, car.y + 0.12, car.z + Math.cos(car.yaw) * e, 9, 6, [1, 0.62, 0.2], 1, 0.035);       // no ground clearance: it scrapes
      puff(car.x, car.y + 0.1, car.z, 26, 5); if (carReach() < 60) { sound.flump(1); shake = Math.max(shake, 0.4); }
    }
    if (flips && clean) {
      const name = `${turns >= 180 ? turns + ' ' : ''}${['', 'double ', 'triple '][flips - 1]}${car.flipTo > 0 ? 'kickflip' : 'heelflip'}`;
      const points = hypot(car.vx, car.vz) > 5 ? earn((150 * flips * flips + turns / 2) * tipsy()) : 0;       // no points for standing still
      car.trickAt = clock; sound.trick();
      pop((points ? underInfluence() : '') + name[0].toUpperCase() + name.slice(1) + (points ? ` +${points}` : ''), 'gold');
    } else if (flips) {
      car.vx *= 0.35; car.vz *= 0.35; shake = 0.8; sound.crash(1); pop('Bailed'); hurtCar(car, 30);
      puff(car.x, car.y + 0.6, car.z, 20, 5, car.paint.slice(1), 0, 0.06);
    }
    car.flip -= Math.round(car.flip / TAU) * TAU; car.flipTo = 0; car.spun = 0;
  }

  // Called before the car is stopped by anything: if it's going fast enough, what's in the way goes over instead
  function ram(on) {
    const v = hypot(car.vx, car.vz); if (v < 2.5) return;
    const M = MODELS[car.id], dx = car.vx / v, dz = car.vz / v, seen = [];
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const set = propCells.get(propCell(car.x + i * 16, car.z + j * 16)); if (set && !seen.includes(set)) seen.push(set); }
    for (const set of seen) for (const p of [...set]) {
      const K = PROPS[p.kind];
      if (v < K.need || clock - (p.hitAt ?? -9) < 0.5 || car.y > p.y + p.h - 0.25 || car.y + 1.2 < p.y) continue;
      let hit = false;                                     // the same three circles down the car that bump into other cars, a touch bigger
      for (const e of [M.len - 0.85, 0, 0.85 - M.len]) {
        const x = car.x + Math.sin(car.yaw) * e, z = car.z + Math.cos(car.yaw) * e, ox = p.box ? Math.max(0, Math.abs(p.x - x) - p.hx) * Math.sign(p.x - x) : p.x - x, oz = p.box ? Math.max(0, Math.abs(p.z - z) - p.hz) * Math.sign(p.z - z) : p.z - z;
        if (hypot(ox, oz) < 1.12 + (p.box ? 0 : p.r) && (p.x - x) * dx + (p.z - z) * dz > -0.2) { hit = true; break; }
      }
      if (hit) knock(p, v, dx, dz, on);
    }
  }
  function knock(p, v, dx, dz, on) {
    const K = PROPS[p.kind], first = !p.hit, col = scenery[p.from], s = Math.sin(car.yaw), c = Math.cos(car.yaw), side = (p.x - car.x) * c - (p.z - car.z) * s;
    const out = (Math.abs(side) < 0.15 ? (p.from % 2 ? 0.5 : -0.5) : clamp(side, -1.2, 1.2)) * (p.kind === 'tree' || p.kind === 'post' ? 0.75 : 0.3), l0 = hypot(dx + c * out, dz - s * out);       // it goes off to whichever side you clipped it
    [dx, dz] = [(dx + c * out) / l0, (dz - s * out) / l0]; p.hitAt = clock;
    if (!p.live) {
      if (tumbling.length > 45) land(tumbling[0]);
      p.live = true; p.age = 0; tumbling.push(p); propCells.get(p.cell).delete(p);
      if (first) {
        p.hit = true; p.th = 0;
        if (p.solid) { for (const list of squares.values()) { const i = list.indexOf(p.solid); if (i >= 0) list.splice(i, 1); } solids.splice(solids.indexOf(p.solid), 1); }
        for (let i = p.from; i < p.to; i++) {              // walls are sunk into the ground: cut them off at the surface
          const m = scenery[i][1]; if (scenery[i][0] !== 'box' || m[4] || m[6] || m[13] - m[5] / 2 > p.y - 0.4) continue;
          const top = m[13] + m[5] / 2, low = p.y - 0.1; scenery[i][1] = m.map((q, k) => k === 5 ? top - low : k === 13 ? (top + low) / 2 : q);
        }
      }
      // Its own frame of reference: middle, half its height, and how thick it is in the direction it'll fall
      p.base = scenery.slice(p.from, p.to).map(q => q[1]); p.c0 = first ? [p.x, p.y + p.h / 2, p.z] : [p.x, p.cy, p.z]; p.cx = p.x; p.cy = p.c0[1]; p.cz = p.z; p.spun = 0;
      if (first) { p.H = p.h / 2; p.R = p.box ? Math.abs(dx) * p.hx + Math.abs(dz) * p.hz : clamp(p.r, p.h * 0.06, p.h); }
      else { const lying = Math.abs(Math.sin(p.th)) > 0.5; if (lying) { const along = Math.abs(Math.cos(Math.atan2(dx, dz) - p.lies)), t = p.H; p.H = p.R; p.R = lerp(p.R, t, along); } p.th = 0; }      // something long rolls when hit from the side
      p.ax = dz; p.az = -dx;                               // the axis it goes over
      for (let i = p.from; i < p.to; i++) patch(i, null);
    }
    const kick = v * K.go * rand(0.9, 1.15), aside = p.kind === 'tree' || p.kind === 'post' ? Math.sign(out) * Math.min(10, v * 0.42) : 0;       // tall things get swept aside, or they'd land on the camera
    p.vx = dx * kick + c * (side * v * 0.06 + aside); p.vz = dz * kick - s * (side * v * 0.06 + aside); p.vy = K.up * clamp(v / 18, 0.4, 1.6); p.turn = clamp(side, -1, 1) * rand(0.6, 1.6) * Math.min(1, v / 20);
    p.om = clamp(v / (p.H + p.R) * (p.H > p.R ? 0.5 : 0.28), 0.6, 9);
    const keep = 1 - K.weight / MODELS[car.id].mass * (first ? 1 : 0.4); car.vx *= keep; car.vz *= keep; car.yawV += side * K.weight * -1.2;
    const g = clamp(K.weight * 2 + v / 60, 0.2, 1);
    puff(p.x, p.y + 0.7, p.z, Math.round(8 + 14 * g), 4 + v * 0.1, [col[2], col[3], col[4]], 0, 0.1); puff(p.x, p.y + 0.2, p.z, 8, 3);
    if (carReach() < 60 && clock - (car.smashAt ?? -9) > 0.07) { car.smashAt = clock; sound.crash(g * 0.8); if (p.kind === 'tree') sound.snap(g); else if (K.jet || p.kind === 'post' || p.kind === 'light') sound.clank(); if (on) shake = Math.max(shake, g * 0.45); }
    if (on && first && K.weight > 0.3) hurtCar(car, K.weight * v * 0.55, p.x, p.z);
    if (first && K.jet) spouts.push({ x: p.x, y: p.y, z: p.z, t: 0 });
  }
  const tilt = p => { const n = Math.cos(p.th), s = Math.sin(p.th), t = 1 - n, x = p.ax, z = p.az, a = Math.cos(p.spun), b = Math.sin(p.spun);       // over about a level axis, then round
    return mul([a, 0, -b, 0, 0, 1, 0, 0, b, 0, a, 0, p.cx, p.cy, p.cz, 1], mul([t * x * x + n, s * z, t * x * z, 0, -s * z, n, s * x, 0, t * x * z, -s * x, t * z * z + n, 0, 0, 0, 0, 1], trs(-p.c0[0], -p.c0[1], -p.c0[2]))); };
  // Lying still: put it back into the scenery where it ended up. It can be hit again
  function land(p) {
    const G = tilt(p); tumbling.splice(tumbling.indexOf(p), 1); p.live = false;
    for (let i = p.from; i < p.to; i++) { scenery[i][1] = mul(G, p.base[i - p.from]); patch(i, scenery[i][1]); }
    p.x = p.cx; p.z = p.cz; p.box = false; const lying = Math.abs(Math.sin(p.th)) > 0.5; p.lies = Math.atan2(-p.az, p.ax) + p.spun; p.r = Math.min(1.1, Math.max(p.H, p.R)); p.h = 2 * (lying ? p.R : p.H); p.y = p.cy - p.h / 2; p.base = null; file(p);
  }
  function stepProps(dt) {
    for (const p of [...tumbling]) {
      p.age += dt; p.vy -= 16 * dt;
      const x = p.cx + p.vx * dt, z = p.cz + p.vz * dt, drag = Math.exp(-PROPS[p.kind].drag * 0.12 * dt);
      if (hypot(x, z) > W.arena + 3 || around(x, z).some(s => p.cy < s.h && !(p.cy < s.lo) && (s.box ? Math.abs(x - s.x) < s.hx && Math.abs(z - s.z) < s.hz : hypot(x - s.x, z - s.z) < s.r))) { p.vx *= -0.25; p.vz *= -0.25; }
      else { p.cx = x; p.cz = z; }
      p.vx *= drag; p.vz *= drag; p.cy += p.vy * dt;
      const n = Math.cos(p.th), s = Math.sin(p.th), floor = terrain(p.cx, p.cz) + p.H * Math.abs(n) + p.R * Math.abs(s);
      if (p.cy <= floor) {                                 // touching: gravity tips it on to its nearest flat side, and it scrapes to a stop
        if (p.vy < -5) { puff(p.cx, floor - p.H * Math.abs(n), p.cz, 10, 3); if (hypot(p.cx - me.x, p.cz - me.z) < 45) sound.flump(clamp(-p.vy / 14, 0.2, 0.8)); }
        p.cy = floor; p.vy = p.vy < -4 ? -p.vy * 0.22 : 0;
        const slope = -p.H * s * Math.sign(n || 1) + p.R * n * Math.sign(s || 1), flat = Math.round(p.th / (Math.PI / 2)) * Math.PI / 2;
        p.om += -slope * 16 / ((p.H * p.H + p.R * p.R) * 1.35 + 0.05) * dt;
        const v = hypot(p.vx, p.vz), k = Math.max(0, 1 - PROPS[p.kind].drag * dt / (v || 1)); p.vx *= k; p.vz *= k; p.turn *= Math.exp(-2.5 * dt); p.om *= Math.exp(-0.7 * dt);
        const next = p.th + p.om * dt;
        if (Math.sign(p.th - flat) !== Math.sign(next - flat) && p.age > 0.1) {                 // slaps down flat: most of the tumble goes out of it
          if (Math.abs(p.om) > 1.6 && p.H + p.R > 1.2) { const e = Math.max(p.H, p.R); puff(p.cx + p.az * -e * 0.5, terrain(p.cx, p.cz) + 0.2, p.cz + p.ax * e * 0.5, 14, 3.5); if (hypot(p.cx - me.x, p.cz - me.z) < 45) sound.flump(clamp((p.H + p.R) / 5, 0.25, 0.9)); }
          p.om *= 0.45;
        }
        if ((v < 0.4 && Math.abs(p.om) < 0.5 && Math.abs(p.th - flat) < 0.09) || p.age > 7) { p.th = flat; p.cy = terrain(p.cx, p.cz) + (Math.abs(Math.sin(flat)) > 0.5 ? p.R : p.H); land(p); continue; }
      }
      p.th += p.om * dt; p.spun += p.turn * dt;
    }
    for (const q of spouts) {                              // a snapped-off hydrant
      q.t += dt; if (q.t > 9 || bits.length > 520 || hypot(q.x - me.x, q.z - me.z) > 70) continue;
      const k = Math.min(1, (9 - q.t) / 2); if (Math.random() < dt * 110) bits.push({ x: q.x, y: q.y + 0.2, z: q.z, vx: rand(-1, 1), vy: rand(9, 12) * k, vz: rand(-1, 1), r: rand(0.07, 0.16), t: 0, life: rand(1.2, 2), color: [0.62, 0.8, 0.95], glow: 0.15 });
    }
    spouts = spouts.filter(q => q.t < 9);
  }
  function drawProps(L, inView) {
    for (const p of tumbling) {
      if (!inView(p.cx, p.cy, p.cz, p.H + p.R + 1.5)) continue;
      const G = tilt(p); for (let i = p.from; i < p.to; i++) { const q = scenery[i]; L[q[0]].add(mul(G, p.base[i - p.from]), q[2], q[3], q[4], q[5]); }
    }
  }
  // Where the exhausts come out: x, y, z of the end of each pipe, how wide it is, and which way it's turned out. Every pipe that's drawn
  // notes its own end in M.tips, so the flames always match the car. The guess is only for a car that hasn't been seen close up yet
  const exhausts = M => M.tips || [[-0.5, 0.33, -M.len, 0.07, 0], [0.5, 0.33, -M.len, 0.07, 0]];
  function stepCar(dt) {
    const on = me.driving && mode === 'playing', has = (...k) => k.some(c => keys.has(c));
    let gas = on ? has('KeyW', 'ArrowUp') - has('KeyS', 'ArrowDown') : 0; const turn = on ? has('KeyD', 'ArrowRight') - has('KeyA', 'ArrowLeft') : 0;
    const hand = on ? has('KeyC') : false;
    // Nitrous: a four-second bottle that tops itself up once you leave it alone. Shift puts your foot down as well.
    // Run it dry and it needs a quarter of a bottle, and a fresh press, before it will fire again
    const press = on && has('ShiftLeft', 'ShiftRight'), spray = press && config.nitrous > 0 && gas >= 0 && !car.dry && car.nos > 0 && !(hand && hypot(car.vx, car.vz) < 4);
    if (spray) {
      if (clock - car.nosAt > 0.15) { sound.nitrous(); shake = Math.max(shake, 0.12); }
      gas = 1; car.nosAt = clock; car.nos -= dt / 4; if (car.nos <= 0) { car.nos = 0; car.dry = true; }
    } else { if (clock - car.nosAt > 1.2) car.nos = Math.min(1, car.nos + dt / 12); if (car.dry && !press && car.nos > 0.25) car.dry = false; }
    car.juice += ((spray ? 1 : 0) - car.juice) * Math.min(1, dt * (spray ? 12 : 7)); const juice = car.juice * config.nitrous;
    car.gas = gas; 
    const sauce = me.driving ? me.drunk : 0, veer = car.ground && hypot(car.vx, car.vz) > 4 ? sauce * (Math.sin(clock * 1.1) + Math.sin(clock * 2.3 + 1)) * 0.34 : 0;
    car.steer += (clamp(turn + veer, -1.2, 1.2) - car.steer) * Math.min(1, dt * lerp(lerp(7, 4.5, car.drift), 2, sauce));       // slow hands, wandering car
    let s = Math.sin(car.yaw), c = Math.cos(car.yaw), fwd = car.vx * s + car.vz * c;
    car.brake = hand || (gas < 0 && fwd > 1);
    const M = MODELS[car.id];
    car.tar += ((onRoad(car.x, car.z) || rampAt(car.x, car.z) ? 1 : 0) - car.tar) * Math.min(1, dt * 7);
    const v0 = hypot(car.vx, car.vz), launch = hand && gas > 0 && car.ground && Math.abs(fwd) < 4 && Math.abs(turn) < 0.5;       // C and W together at a standstill: sit there and build boost
    const gear = gearAt(v0), up = gear > car.gear && gas > 0; car.gear = gear;
    car.revs = launch ? Math.min(1, car.revs + dt * 1.6) : car.ground ? revsAt(v0, gear) : gas ? 0.95 : 0.4;
    const heard = on || (!me.driving && carReach() < 40), was = car.boost;
    const bang = (n, wait) => { if (!M.diesel) { car.bangs = Math.max(car.bangs, n); car.bangAt = clock + wait; } };
    if (M.turbo) {
      // Exhaust gas spins it up: nothing much at first, then it runs away. Lifting off dumps the lot, and changing up costs a little
      const want = gas > 0 ? clamp(0.3 + car.revs * 1.15, 0, 1) : 0;
      car.boost = car.boost < want ? Math.min(want, car.boost + dt * (0.3 + 1.7 * car.boost) / M.turbo[0] * (1 + 2 * juice)) : Math.max(want, car.boost - dt * (gas > 0 ? 0.5 : 4.5));
      if (gas <= 0 && !car.dumped && was > 0.45) { car.dumped = true; if (heard) sound.dump(was, M.kit === 'super' ? 2 : 6); }
      if (gas > 0) { car.dumped = false; if (up && was > 0.6) { car.boost *= 0.78; if (heard) sound.dump(0.35, 1); } }
    } else if (M.blower) car.boost += ((gas > 0 ? 0.35 + 0.65 * car.revs : 0) - car.boost) * Math.min(1, dt * 14);       // geared to the crank: there as soon as you ask
    // Unburnt fuel going off in the exhaust: a volley when you lift after a good run, one on a hard change up
    if (gas <= 0 && car.loaded > 0.55) bang(M.kit === 'muscle' ? 6 : Math.round(2 + 4 * (M.turbo ? car.peak : 0.6)), 0.05);
    else if (up && car.loaded > 0.3 && gear > 1) bang(1, 0);
    car.loaded = gas > 0 ? Math.min(1, (car.loaded || 0) + dt * 0.9) : 0; car.peak = gas > 0 ? car.boost : 0;
    if (car.bangs > 0 && clock >= car.bangAt) {
      car.bangs--; car.bangAt = clock + rand(0.045, 0.17); car.flameAt = clock; car.flameBig = rand(0.55, 1.1); if (heard) sound.bang(car.flameBig * (M.kit === 'muscle' ? 1 : 0.75));
      for (const [x, y, z] of exhausts(M)) puff(car.x + c * x + s * (z - 0.12), car.y + y - M.low, car.z - s * x + c * (z - 0.12), exhausts(M).length > 2 ? 2 : 4, 2.2, [1, rand(0.3, 0.6), 0.08], 1, 0.07);
    }
    const tar = lerp(car.tar, 1, M.dirt);                   // how much like tarmac it feels: rally cars hardly notice the difference
    const push = M.turbo ? lerp(0.74, 1 + M.turbo[1], car.boost) : M.blower ? 1 + M.blower[0] * car.boost : 1, top = config.topSpeed * M.top * (1 + 0.06 * car.boost) * lerp(1, 1.05, tar) * (1 + 0.24 * juice);
    const shove = config.engine * M.power * push * (1 + 0.85 * juice) * lerp(lerp(0.94, 1.12, car.tar), 1.1, M.dirt) * (M.diesel ? lerp(1.7, 1, clamp(fwd / 14, 0, 1)) : 1) * (launch ? 0.04 : 1);       // the diesel is all torque and no top end
    if (M.diesel && on && gas > 0 && Math.random() < dt * (car.boost < 0.9 ? 90 : 20)) puff(car.x - s * 2.1, car.y + 0.35, car.z - c * 2.1, 1, 1.6, [0.13, 0.13, 0.14], 0, 0.1);
    if (launch && Math.random() < dt * 60) for (const w of [-0.8, 0.8]) puff(car.x - s * 1.4 + c * w, car.y + 0.2, car.z - c * 1.4 - s * w, 1, 1.8, [0.86, 0.87, 0.9], 0, rand(0.16, 0.3));

    if (car.ground) {
      const grade = [terrain(car.x + 0.5, car.z) - terrain(car.x - 0.5, car.z), terrain(car.x, car.z + 0.5) - terrain(car.x, car.z - 0.5)];
      const pull = gas > 0 ? shove * (fwd < 0 ? 1.6 : Math.max(0, 1 - (fwd / top) ** 2)) : gas < 0 ? (fwd > 0.5 ? -26 * lerp(0.82, 1.2, tar) / Math.sqrt(M.mass) : fwd > -9 ? -9 : 0) : 0;
      car.push += (pull - car.push) * Math.min(1, dt * (pull * car.push < 0 || !pull ? 14 : 6));        // the drivetrain takes a moment to load up
      const drive = car.push * (gas > 0 ? (1 - (M.drive === '4WD' ? 0.12 : 0.3) * car.drift) * lerp({ '4WD': 1.12, FWD: 0.84, RWD: 0.9 }[M.drive], 1, clamp(fwd / 14, 0, 1)) : 1);                                        // and spinning tyres push less
      const L = clamp(car.load, 0.05, 1.25);                               // tyres only work as hard as they're pressed down: light over a crest, heavy in a dip
      car.vx += (s * drive * Math.min(1, L) - grade[0] * 13) * dt; car.vz += (c * drive * Math.min(1, L) - grade[1] * 13) * dt;
      // Turning. With grip, the tyres pull the car back in line. Hold a turn on the throttle at speed, or pull the
      // handbrake, and the tail lets go: then steering leans on how far sideways it hangs. The car has to be spun up and
      // caught again, so slides build, overshoot a touch and swing across like something that weighs a ton and a half.
      const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), slip = () => wrap(Math.atan2(car.vx, car.vz) - car.yaw);       // + = nose to the right of where it's going
      const speed = hypot(car.vx, car.vz), D = config.drift, steer = car.steer, loose = M.loose;
      let A = slip();
      const front = M.drive === 'FWD', ask = Math.abs(steer) > 0.45 && fwd > (hand ? 5 : front ? 16 : 9) && (hand || (loose > 0.3 && (front ? gas <= 0 : gas > 0))), able = D > 0 && fwd > 1 && speed > 4.5 && Math.abs(A) < 1.5;
      if (front && gas > 0 && !hand && car.drift > 0) car.drift = Math.max(0, car.drift - dt * 0.9);       // the front wheels drag it straight again
      if (able && ask) car.drift = Math.min(1, car.drift + dt * (hand ? 8 : (2.6 + 1.6 * loose) * lerp(1.6, 0.6, car.tar)));
      else if (!able || !(gas > 0 || hand) || (loose < 0.3 && !hand) || Math.abs(A) < 0.06) car.drift = Math.max(0, car.drift - dt * (able ? M.stay * lerp(0.75, 2, tar) : 6));       // lift off and it still slides a good way
      /* What's under the tyres: 1 on tarmac, 0 on the loose. Tarmac bites: more drive and shorter stops, the tail has to be
         provoked, a slide pulls round tighter and scrubs off speed, how far it hangs follows the power, and lifting off
         brings it back in line. On the loose it lets go early, runs wide, and keeps on going. */
      const kit = M.angle, bite = M.bite, k = car.drift, sticks = loose < 0.3 && !hand;
      let yawRate = steer * 2.5 * kit * M.turn * clamp(fwd / 7, -1, 1) * (hand ? 1.45 : 1) / (1 + Math.max(0, Math.abs(fwd) - 14) * 0.035);
      if (sticks) { const most = lerp(29, 40, tar) * bite / Math.max(8, speed); yawRate = clamp(yawRate, -most, most); }        // as hard as sticky tyres will pull, and no harder
      else if (!hand) { const most = lerp(20, 30, tar) * bite * (front && gas > 0 ? 0.72 : 1) / Math.max(7, speed); yawRate = clamp(yawRate, -most, most); }        // turn in too fast and the nose washes wide
      const mass = M.mass * config.carWeight;
      let spin = (-yawRate - car.yawV) * 5.5 / mass;           // rad/s^2 the tyres can put into turning the car
      if (k > 0) {
        const round = Math.min((1.4 - 0.25 * loose) * Math.abs(A) * clamp(22 / speed, 0.7, 1.5) * lerp(0.78, 1.25, tar) * bite, lerp(11.5, 19, tar) * bite / speed) * Math.sign(A) * k;       // tyres drag its path round, but only so hard
        const most = Math.min(1.2, (0.78 + 0.16 * loose) * M.hang * D * (hand ? 1.25 : 1)), idle = Math.abs(steer) < 0.25, power = gas > 0 ? 0.86 + 0.18 * (M.turbo || M.blower ? car.boost : 0.7) : 0.6, want = idle ? 0 : clamp(steer, -1, 1) * most * lerp(1.06, hand ? 1 : power, tar) * (front && gas > 0 && !hand ? 0.55 : 1);
        const w = (idle ? 1.7 : 2.5) * lerp(0.9, 1.1, tar) / Math.sqrt(mass), most2 = (hand ? 9.5 : 5) / mass;
        spin = lerp(spin, clamp(-w * w * (want - A) - 1.55 * w * (round + car.yawV), -most2, most2), k);
        const a = Math.atan2(car.vx, car.vz) - round * Math.min(1, L) * dt, v = speed * Math.exp(-M.scrub * lerp(0.8, 1.2, tar) * Math.abs(Math.sin(A)) * k * dt);
        car.vx = Math.sin(a) * v; car.vz = Math.cos(a) * v;
      }
      car.yawV += spin * L * dt; const turned = car.yawV;
      car.yaw += turned * dt;
      s = Math.sin(car.yaw); c = Math.cos(car.yaw);
      fwd = car.vx * s + car.vz * c;
      let side = car.vx * c - car.vz * s; const side0 = side;
      side *= Math.exp(-(hand ? 1.1 : M.grip * lerp(0.62, 1.35, tar) * (front && gas > 0 ? 1.7 : gas > 0 ? 0.6 : 0.75)) * (1 - k) ** 2 * L * dt);
      if (sticks && fwd > 3) fwd = Math.sqrt(fwd * fwd + (side0 * side0 - side * side) * 0.75);       // grip turns the car, it doesn't slow it
      fwd *= Math.exp(-(hand ? lerp(0.9, 0.35, k) : gas ? 0.05 : on ? 0.5 : 2.5) * dt);
      if (!gas && Math.abs(fwd) < 0.3) { fwd *= Math.exp(-12 * dt); side *= Math.exp(-12 * dt); }
      car.vx = s * fwd + c * side; car.vz = c * fwd - s * side;
      A = slip(); car.lock += (clamp(k > 0.3 && speed > 5 ? lerp(steer * 0.6, -A, k) : steer * lerp(M.lock, 0.32, clamp((speed - 4) / 22, 0, 1)), -M.lock, M.lock) - car.lock) * Math.min(1, dt * 10);       // front wheels point where it's going
      car.sliding = Math.abs(side);
      car.leanV += ((clamp((-turned * fwd * 0.0026 + A * k * 0.05) * M.soft, -0.11 * M.soft, 0.11 * M.soft) - car.lean) * 75 / M.soft - car.leanV * 8 / Math.sqrt(M.soft)) * dt;        // body roll, on springs: a beat behind, and a touch too far
    } else { car.vx += s * 7 * juice * dt; car.vz += c * 7 * juice * dt; car.yawV += (-car.steer * 2.6 - car.yawV) * Math.min(1, dt * 4); car.yaw += car.yawV * dt; car.spun -= car.yawV * dt; car.sliding = 0; car.lock += (car.steer - car.lock) * Math.min(1, dt * 10); }

    car.x += car.vx * dt; car.z += car.vz * dt;
    ram(on);
    // Two circles, nose and tail, against walls, trees and the edge of the arena
    const boards = rampAt(car.x, car.z), riding = boards && car.y > terrain(car.x, car.z) - 0.6 ? boards : null;
    for (const end of [1.25, -1.25]) {
      const q = { x: car.x + s * end, z: car.z + c * end, on: riding }, x = q.x, z = q.z;
      if (!unstick(q, 0.95, car.y, W.arena + 3, 1.2)) continue;
      const nx = q.x - x, nz = q.z - z, l = hypot(nx, nz);
      if (l < 1e-6) continue;
      car.x += nx; car.z += nz;
      const into = (car.vx * nx + car.vz * nz) / l;
      if (into >= 0) continue;
      car.vx -= nx / l * into * 1.25; car.vz -= nz / l * into * 1.25;
      if (into < -4 && clock - car.hitAt > 0.25) {
        car.hitAt = clock; car.yawV *= 0.4; const g = clamp(-into / 18, 0.2, 1);
        sound.crash(g); if (on) shake = Math.max(shake, g * 0.7);
        if (on && into < -11) hurtCar(car, (-into - 9) * 2.4, q.x - nx, q.z - nz);
        if (on && drunkLevel() && into < -7) {
          const fine = Math.min(me.cash, 100 * drunkLevel()); me.cash -= fine; pop(fine ? `Drink driving fine -${fine}` : 'Drink driving crash');
          hurtMe(Math.round(g * 24 * (1 + drunkLevel())), q.x - nx, q.z - nz);
          if (mode !== 'playing') return;
        }
        puff(q.x - nx / l * 0.9, car.y + 0.6, q.z - nz / l * 0.9, 22 * g, 5);
      }
    }

    // Up and down: follow the snow, and leave it when it drops away faster than the car can fall
    const climb = () => clamp((terrain(car.x, car.z) - terrain(car.x - car.vx * 0.03, car.z - car.vz * 0.03)) / 0.03, -18, 17);     // slope just driven, so a lip throws you
    const floor = floorAt(car.x, car.z, car.y), raised = floor > terrain(car.x, car.z) + 0.05;
    /* The body rides on springs, with 13 cm of droop. In a dip they squash and the tyres bite; over a crest they stretch, the
       car goes light, and if the ground falls away faster than the car can, it's flying. `load` is how hard it sits: 1 at rest. */
    const DROOP = 0.13 * M.soft, BUMP = 0.09 * Math.min(1.5, M.soft);
    if (car.ground) {
      const rate = raised ? 0 : climb(), squash = DROOP - (car.y - floor), force = squash > 0 ? Math.max(0, W.gravity / DROOP * squash + 10 * (rate - car.vy)) : 0;
      car.vy += (force - W.gravity) * dt; car.y += car.vy * dt; car.load += (force / W.gravity - car.load) * Math.min(1, dt * 30);
      if (car.y < floor - BUMP) { car.y = floor - BUMP; car.vy = Math.max(car.vy, rate); }        // on the bump stops
      if (car.y - floor > DROOP + 0.19) { car.ground = false; car.spun = 0; car.load = 0; }
    } else {
      car.vy -= W.gravity * dt; car.y += car.vy * dt;
      if (car.y <= floor) { const v = car.vy; car.y = floor; car.ground = true; touchDown(v); if (on && config.drift > 0 && hypot(car.vx, car.vz) > 9) { const a = Math.abs(Math.atan2(car.vx * c - car.vz * s, car.vx * s + car.vz * c)); if (a > 0.12 && a < 1.5) car.drift = 1; } }       // land crooked and it slides on from there
    }

    const ease = 1 - Math.exp(-(car.ground ? 12 : 1.2) * dt), under = rampAt(car.x, car.z), at = (a, x) => { if (raised) return 0; const X = car.x + s * a + c * x, Z = car.z + c * a - s * x; if (!under) return terrain(X, Z); const [u, v] = onRamp(under, X, Z); return u < -7 ? ground(X, Z) : deck(under, u, v); };        // half over the lip, it still sits on the boards
    car.sag = clamp(car.y - floor, -BUMP, 0.1 * M.soft); car.lean += car.leanV * dt; if (!car.ground) car.leanV -= (car.lean * 40 + car.leanV * 5) * dt;
    car.diveV += (((car.ground ? -clamp(car.push * 0.0028 * M.soft * Math.min(1, car.load), -0.065 * M.soft, 0.045 * M.soft) : 0) - car.dive) * 85 / M.soft - car.diveV * 8 / Math.sqrt(M.soft)) * dt; car.dive += car.diveV * dt;        // squats under power, dips its nose on the brakes
    const pitch = car.ground ? -Math.atan2(at(1.35, 0) - at(-1.35, 0), 2.7) : clamp(-car.vy * 0.02, -0.25, 0.3);
    car.pitch += (pitch - car.pitch) * ease;
    car.roll += ((car.ground ? Math.atan2(at(0, 0.8) - at(0, -0.8), 1.6) : 0) - car.roll) * ease;
    if (car.flipTo) { const step = TAU / config.flipTime * dt, d = car.flipTo - car.flip; car.flip += clamp(d, -step, step); }
    else car.flip *= Math.exp(-9 * dt);
    car.pop *= Math.exp(-5 * dt);
    const v = hypot(car.vx, car.vz);
    car.wheel += (car.ground ? fwd : fwd + gas * 14) / 0.335 * dt;
    { const lid = W.lid(car.x, car.z) - 1.8; if (car.y > lid) { car.y = lid; car.vy = Math.min(0, car.vy); } }
    car.camY += (car.y - car.camY) * (1 - Math.exp(-6 * dt));

    if (car.ground && !raised && v > 1.5 && (car.trail += v * dt) > 0.45) {
      car.trail = 0;
      for (const w of [-1, 1]) {
        const x = car.x - s * 1.34 + c * 0.8 * w, z = car.z - c * 1.34 - s * 0.8 * w;
        const y = terrain(x, z), from = car.marks[w], dx = from ? x - from.x : 9, dz = from ? z - from.z : 9, l = hypot(dx, dz);
        const hard = onRoad(x, z); if (l < 1.3 && (!hard || car.sliding > 2.5 || car.brake)) tracks.push({ hard, x: x - dx / 2, y: (y + from.y) / 2, z: z - dz / 2, yaw: Math.atan2(dx, dz), pitch: -Math.atan2(y - from.y, l), l });
        car.marks[w] = { x, y, z };
        if (!hard && (car.sliding > 3 || (gas > 0 && v < 12))) puff(x, terrain(x, z) + 0.15, z, 2, 3);
        if (gas > 0 && v < 10 && M.drive !== 'RWD') { const X = car.x + s * 1.3 + c * 0.8 * w, Z = car.z + c * 1.3 - s * 0.8 * w; puff(X, terrain(X, Z) + 0.15, Z, 2, 2.4, onRoad(X, Z) ? [0.86, 0.87, 0.9] : W.dust, 0, 0.13); }       // front wheels scrabbling
        if (car.drift > 0.4 && car.sliding > 3.5) { if (hard) puff(x, y + 0.25, z, 2, 1.8, [0.86, 0.87, 0.9], 0, rand(0.16, 0.3)); else puff(x, y + 0.2, z, 2, 2.6, W.dust, 0, rand(0.12, 0.26)); }       // tyre smoke
      }
      if (tracks.length > 500) tracks.splice(0, 2);
    }

    for (const f of [...foes]) {
      const l = carLocal(f.x, f.z), m = TYPES[f.type].girth * 0.85 * f.scale, falling = !car.ground && car.vy < -2;
      if (Math.abs(l.across) > 0.95 + m || Math.abs(l.along) > M.len + 0.05 + m || car.y > f.y + 1.4 * f.scale || car.y < f.y - 1.5) continue;
      if ((v < 5 && !falling) || clock - (f.carAt ?? -9) < 0.5) continue;
      f.carAt = clock;
      const trick = car.flipTo || clock - car.trickAt < 0.3, dead = damage(f, v * 11 + (falling ? 150 : 0), 'car', [car.vx / (v || 1), 0, car.vz / (v || 1)]);
      sound.crash(0.35); if (on) { shake = Math.max(shake, 0.2); hitMark(dead); }
      const keep = TYPES[f.type].roam ? -0.35 : TYPES[f.type].boss ? 0.45 : TYPES[f.type].body === 'bear' ? 0.65 : 0.96; car.vx *= keep; car.vz *= keep;
      if (dead) { const tag = underInfluence(); if (trick) medal('flip'); if (trick) award((TYPES[f.type].worth + 250) * tipsy(), `${tag}${tag ? 'k' : 'K'}ickflip kill`, 'gold'); else award((TYPES[f.type].worth + 50) * tipsy(), tag + (falling ? tag ? 'flattened' : 'Flattened' : tag ? 'roadkill' : 'Roadkill'), tag ? 'gold' : ''); }
    }
  }

  function carSound() {
    if (!engine) return;
    const t = ac.currentTime, on = me.driving && mode === 'playing', M = MODELS[car.id], revs = car.revs, B = car.boost;
    engine.w.type = M.blower ? 'triangle' : 'sine';        // a turbo whistles, a blower whines with the revs
    engine.w.frequency.setTargetAtTime(M.blower ? 420 + revs * 1250 : 1900 + B * 5200, t, 0.05);
    engine.wg.gain.setTargetAtTime(!on ? 0 : M.blower ? 0.012 + 0.06 * B : M.turbo ? 0.035 * B * B : 0, t, 0.05);
    const [low, span, second, bright] = MODELS[car.id].note, f = (low + Math.min(revs, 1.1) * span) * (MODELS[car.id].diesel ? 1 + Math.sin(clock * 90) * 0.06 : 1);      // V8, straight six, rotary or tractor
    engine.e1.frequency.setTargetAtTime(f, t, 0.05); engine.e2.frequency.setTargetAtTime(f * second, t, 0.05);
    engine.ef.frequency.setTargetAtTime(car.gas > 0 ? bright : bright * 0.42, t, 0.08);
    engine.g.gain.setTargetAtTime(on ? (car.gas > 0 ? 0.24 : 0.14) : 0, t, 0.08);
    engine.jet.gain.setTargetAtTime(on ? 0.2 * car.juice : 0, t, 0.04);
    skid.gain.setTargetAtTime(on && car.ground ? clamp((car.sliding - 2) * 0.05, 0, 0.3) : 0, t, 0.05); skid.tone.setTargetAtTime(lerp(480, 1450, car.tar), t, 0.08);       // tyres squeal on tarmac and tear at the dirt
  }

  function stepThings(dt) {
    for (const b of balls) {
      b.t += dt; b.vy -= 9 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      if (mode === 'playing' && hypot(b.x - me.x, b.z - me.z) < (me.driving ? 1.3 : 0.45) + b.r && b.y > me.y - 0.1 && b.y < me.y + 1.9 - me.low) {
        b.gone = true; splatScreen(); sound.flump(1); hurtMe(b.dmg, b.x - b.vx, b.z - b.vz);
      } else if (blocked(b.x, b.y, b.z) || b.t > 6) { b.gone = true;
        if (b.bomb) { puff(b.x, b.y, b.z, 22, 7, [1, 0.55, 0.15], 1, 0.13); puff(b.x, b.y, b.z, 22, 7); sound.crash(0.6); const d = hypot(b.x - me.x, b.y - me.y - 0.6, b.z - me.z); if (d < 3.4 && mode === 'playing') hurtMe(Math.round(b.dmg * (1 - d / 5)), b.x, b.z); shake = Math.max(shake, clamp(0.7 - d / 30, 0, 0.7)); } puff(b.x, b.y + 0.1, b.z, 14, 2.5); sound.flump(0.3); }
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
      if (TYPES[p.type].roam) Object.assign(f, { state: p.type === 'slop' ? 'truck' : p.type === 'narwhal' ? 'beached' : 'walk', st: 0, morph: 0, awake: false, struck: false, air: 0, speed: 1 });
    }
    for (const p of W.lab.powers) { if (loot.includes(p.is)) p.wait = 4; else if ((p.wait -= dt) <= 0) loot.push(p.is = { id: p.id, x: p.x, y: terrain(p.x, p.z) + 0.3, z: p.z, wait: 0 }); }
    for (const o of W.cars) if (cars.some(c => c.slot === o.slot)) o.wait = 5; else if ((o.wait -= dt) <= 0 && !cars.some(c => hypot(c.x - o.x, c.z - o.z) < 4.5) && hypot(me.x - o.x, me.z - o.z) > 3) cars.push(makeCar(o));
    const kids = foes.filter(f => f.type === 'snowkid'); if (kids.length > 12) foes.splice(foes.indexOf(kids[0]), 1);
  }
  // Whatever you're pointing at on the test map, and how it's doing
  let spied = '', spiedAt = -9;
  function spy() {
    if (me.driving) return '';
    if (clock - spiedAt > 0.1 || clock < spiedAt) { spiedAt = clock; const h = lineUp(eyePos(), facing(aimYaw(), aimPitch())).hits[0], T = h && TYPES[h.f.type]; spied = T ? `${T.name}: ${T.does || 'boss'}. ${Math.ceil(h.f.hp).toLocaleString()} / ${T.hp.toLocaleString()} health` : ''; }
    return spied;
  }
  function stepWave(dt) {
    stepMedals(); if (W.lab) { stepLab(dt); return; }
    const small = foes.reduce((n, f) => n + !(TYPES[f.type].roam || f.turned > 0), 0);       // mutineers and giants don't hold a round up
    if (!small && !wave.queue.length) {
      if ((wave.rest -= dt) <= 0) { nextWave(); wave.rest = 3.2; }
      return;
    }
    direct(dt);
    // Don't make anyone mop up an empty map: once it thins out, the next page loads on top of what's left
    if (!wave.queue.length && small <= Math.round((12 + Math.min(6, wave.n)) * config.pressure)) { if ((wave.soon = (wave.soon || 0) + dt) > 4) { wave.soon = 0; nextWave(); } } else wave.soon = 0;
    wave.next -= dt;
    if (wave.queue.length && wave.next <= 0 && clock > hunt.peace && small < Math.min(W.most, 26 + wave.n * 5)) {
      const home = arrival(), herd = herdAt(home);         // a clump at a time, all out of the same hole
      for (let i = Math.min(wave.queue.length, 3 + Math.floor(rand(0, 5))); i > 0; i--) {
        const scarce = q => TYPES[q].few || FEW[q], id = wave.queue.shift(), most = scarce(id);
        if (most && wave.queue.some(q => !scarce(q)) && (isSniper(id) ? sniping() >= config.snipers : foes.reduce((n, f) => n + (f.type === id), 0) >= most)) wave.queue.push(id); else spawn(id, home, herd);
      }
      wave.next = wave.gap * rand(0.7, 1.3);
    }
  }

  /* ================= Sculpting ================= */
  /* Animals are modelled in clay: balls, limbs and slabs melted into each other, then covered in a smooth skin. Each shape is a function
     giving the distance to its surface, less than 0 inside. x is always positive, as both sides are the same.
     A model has: o, the point it turns about; add, shapes blended over a distance k; tight, ones that keep more of an edge; cut, ones taken away;
     bump, how far the surface is raised; paint, [colour number, where] for markings (first come, first served); fur, [tufts, length, width, which way it lies];
     long, if it runs front to back; fine, how many cells across; make, for things that aren't clay at all */
  // All of it is in one function that uses nothing but what it's handed, as its text is also sent to a background thread (see refine)
  function pottery(hypot, TAU, rngOf, indexed) {
    const ball = (x0, y0, z0, a, b = a, c = a, pitch = 0, roll = 0) => {
      const cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll), least = Math.min(a, b, c);
      const f = (X, Y, Z) => {
        const p = X - x0, y = Y - y0, z = Z - z0, q = y * cp + z * sp, w = (-y * sp + z * cp) / c, u = (p * cr + q * sr) / a, v = (-p * sr + q * cr) / b, k = Math.sqrt(u * u + v * v + w * w), l = Math.sqrt(u * u / (a * a) + v * v / (b * b) + w * w / (c * c));
        return l > 1e-9 ? k * (k - 1) / l : -least;
      };
      const r = Math.max(a, b, c); f.reach = [[x0, y0, z0, r]]; return f;
    };
    const limb = (x0, y0, z0, x1, y1, z1, r0, r1 = r0) => {
      const a = x1 - x0, b = y1 - y0, c = z1 - z0, l = a * a + b * b + c * c || 1;
      const f = (X, Y, Z) => { const x = X - x0, y = Y - y0, z = Z - z0, t = Math.max(0, Math.min(1, (x * a + y * b + z * c) / l)), p = x - a * t, q = y - b * t, w = z - c * t; return Math.sqrt(p * p + q * q + w * w) - r0 - (r1 - r0) * t; };
      f.reach = [[x0, y0, z0, r0], [x1, y1, z1, r1]]; return f;
    };
    const slab = (x0, y0, z0, a, b, c, r = 0.03, taper = 0) => {      // half-sizes, how rounded, and how much narrower it is at the bottom
      const f = (X, Y, Z) => { const n = 1 + taper * (Y - y0) / b, x = Math.abs(X - x0) - a * n + r, y = Math.abs(Y - y0) - b + r, z = Math.abs(Z - z0) - c * n + r, p = Math.max(x, 0), q = Math.max(y, 0), w = Math.max(z, 0); return Math.sqrt(p * p + q * q + w * w) + Math.min(Math.max(x, y, z), 0) - r; };
      f.reach = [[x0, y0, z0, Math.hypot(a, b, c) * (1 + Math.abs(taper))]]; return f;
    };
    const melt = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
    const LIE = { back: [0, -0.3, -1], down: [0, -1, -0.12], out: null };
    // Puts the skin on. Gives back corners for each colour, as position and normal
    function* carve(M) {
      const { add, tight = [], cut = [], bump, paint = [], k = 0.08, o = [0, 0, 0] } = M;
      const field = (X, y, z) => { const x = X < 0 && !M.solo ? -X : X; let d = 1e3; for (const f of add) d = melt(d, f(x, y, z), k); for (const f of tight) d = melt(d, f(x, y, z), k * 0.22); for (const f of cut) d = -melt(-d, f(x, y, z), k * 0.3); return bump ? d - bump(x, y, z) : d; };
      const lo = [1e3, 1e3, 1e3], hi = [-1e3, -1e3, -1e3];
      for (const f of [...add, ...tight]) for (const [x, y, z, r] of f.reach) for (const s of M.solo ? [1] : [1, -1]) [x * s, y, z].forEach((v, i) => { lo[i] = Math.min(lo[i], v - r); hi[i] = Math.max(hi[i], v + r); });
      const s = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / (M.fine || 36), n = lo.map((v, i) => Math.ceil((hi[i] - v) / s / 4 + 0.6) * 4 + 1); for (let i = 0; i < 3; i++) lo[i] -= ((n[i] - 1) * s - (hi[i] - lo[i])) / 2;
      const [nx, ny, nz] = n, row = nx, layer = nx * ny, D = new Float32Array(layer * nz), far = s * 6.5;
      for (let c = 0; c < nz; c += 4) {                      // only the squares near the surface are looked at closely
        for (let b = 0; b < ny; b += 4) for (let a = 0; a < nx; a += 4) {
          const m = field(lo[0] + (a + 1.5) * s, lo[1] + (b + 1.5) * s, lo[2] + (c + 1.5) * s), near = Math.abs(m) < far;
          for (let z = c; z < Math.min(nz, c + 4); z++) for (let y = b; y < Math.min(ny, b + 4); y++) for (let x = a; x < Math.min(nx, a + 4); x++) D[z * layer + y * row + x] = near ? field(lo[0] + x * s, lo[1] + y * s, lo[2] + z * s) : m;
        }
        yield;
      }
      const at = new Int32Array(layer * nz).fill(-1), P = [], e = s * 0.4;
      for (let z = 0; z < nz - 1; z++) {
        for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
          const i = z * layer + y * row + x; let c = 0, px = 0, py = 0, pz = 0, neg = 0; for (let j = 0; j < 8; j++) if (D[i + (j & 1) + (j >> 1 & 1) * row + (j >> 2) * layer] < 0) neg++; if (!neg || neg === 8) continue;
          for (let j = 0; j < 8; j++) for (let b = 1; b < 8; b <<= 1) if (!(j & b)) { const h = j | b, u = D[i + (j & 1) + (j >> 1 & 1) * row + (j >> 2) * layer], v = D[i + (h & 1) + (h >> 1 & 1) * row + (h >> 2) * layer]; if (u < 0 !== v < 0) { const t = u / (u - v); px += (j & 1) + (b === 1 ? t : 0); py += (j >> 1 & 1) + (b === 2 ? t : 0); pz += (j >> 2) + (b === 4 ? t : 0); c++; } }
          let X = lo[0] + (x + px / c) * s, Y = lo[1] + (y + py / c) * s, Z = lo[2] + (z + pz / c) * s, gx, gy, gz, l;
          for (let r = 0; r < 2; r++) { gx = field(X + e, Y, Z) - field(X - e, Y, Z); gy = field(X, Y + e, Z) - field(X, Y - e, Z); gz = field(X, Y, Z + e) - field(X, Y, Z - e); l = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1; if (!r) { const d = Math.max(-s * 0.6, Math.min(s * 0.6, field(X, Y, Z) * 2 * e / l)) / l; X -= gx * d; Y -= gy * d; Z -= gz * d; } }
          at[i] = P.length; P.push([X, Y, Z, gx / l, gy / l, gz / l]);
        }
        if (z % 4 === 3) yield;
      }
      const tris = [];
      for (let z = 1; z < nz - 1; z++) { if (z % 6 === 5) yield; for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
        const i = z * layer + y * row + x, u = D[i] < 0; for (const [d, p, q] of [[1, row, layer], [row, layer, 1], [layer, 1, row]]) { if (D[i + d] < 0 === u) continue; const a = at[i - p - q], b = at[i - q], c = at[i], g = at[i - p]; if (a < 0 || b < 0 || c < 0 || g < 0) continue; if (u) tris.push([P[a], P[b], P[c]], [P[a], P[c], P[g]]); else tris.push([P[a], P[c], P[b]], [P[a], P[g], P[c]]); }
      } }
      yield;
      // Markings: triangles that cross the edge of one are cut along it
      const parts = [], give = (g, t) => (parts[g] ||= []).push(t), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t); let left = tris;
      for (const [g, where] of paint) {
        const seen = new Map(), val = p => { let v = seen.get(p); if (v === undefined) seen.set(p, v = where(M.solo ? p[0] : Math.abs(p[0]), p[1], p[2]) || 1e-9); return v; }, rest = []; let nth = 0;
        for (const t of left) {
          if (++nth % 3000 === 0) yield;
          const v = t.map(val), inside = v.filter(q => q < 0).length; if (inside === 3) { give(g, t); continue; } if (!inside) { rest.push(t); continue; }
          const j = v.findIndex(q => q < 0 === (inside === 1)), a = t[j], b = t[(j + 1) % 3], c = t[(j + 2) % 3], ab = mix(a, b, v[j] / (v[j] - v[(j + 1) % 3])), ac = mix(a, c, v[j] / (v[j] - v[(j + 2) % 3])), one = [[a, ab, ac]], two = [[ab, b, c], [ab, c, ac]];
          for (const q of one) inside === 1 ? give(g, q) : rest.push(q); for (const q of two) inside === 1 ? rest.push(q) : give(g, q);
        }
        left = rest; yield;
      }
      for (const t of left) give(0, t);
      // Tufts, scattered over it and combed one way
      if (M.fur) {
        const [many, long, wide, way] = M.fur, lie = LIE[way], g0 = rngOf('fur' + many + long), all = parts.flatMap((l, g) => (l || []).map(t => [g, t])); yield; const size = all.map(([, t]) => { const u = t[1].map((v, i) => v - t[0][i]), v = t[2].map((q, i) => q - t[0][i]); return hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]); }), total = size.reduce((a, b) => a + b, 0);
        for (let i = 0, j = 0, run = size[0]; i < many; i++) {
          if (i % 400 === 399) yield;
          const aim = (i + g0(0, 1)) / many * total; while (run < aim && j < all.length - 1) run += size[++j];
          const [g, t] = all[j], u = g0(0, 1), v = g0(0, 1 - u), p = t[0].map((q, c) => q + (t[1][c] - q) * u + (t[2][c] - q) * v); if (M.only !== undefined && g !== M.only || M.bare && hypot(Math.abs(p[0]) - M.bare[0], p[1] - M.bare[1], p[2] - M.bare[2]) < M.bare[3]) continue; const N = p.slice(3), d = lie ? lie.map((q, c) => q + g0(-0.3, 0.3) - 0) : N.map(q => q + g0(-0.3, 0.3)), up = d[0] * N[0] + d[1] * N[1] + d[2] * N[2];
          let T = lie ? d.map((q, c) => q - N[c] * up) : d; const tl = hypot(...T) || 1; if (lie && tl < 0.25) continue; T = T.map(q => q / tl); const S = [T[1] * N[2] - T[2] * N[1], T[2] * N[0] - T[0] * N[2], T[0] * N[1] - T[1] * N[0]], L = long * g0(0.6, 1.25), w = wide * g0(0.7, 1.2), rise = lie ? 0.34 : 0, tilt = g0(-0.3, 0.3);
          const n1 = N.map((q, c) => q + S[c] * tilt - T[c] * 0.18), l = hypot(...n1), F = n1.map(q => q / l), spot = (a, b, c) => [...[0, 1, 2].map(q => p[q] + S[q] * a + T[q] * b + N[q] * c), ...F]; give(g, [spot(-w, 0, -wide * 0.25), spot(w, 0, -wide * 0.25), spot(0, L, L * rise)]);
        }
        yield;
      }
      const done = []; for (let g = 0; g < parts.length; g++) { const l = parts[g]; if (!l) continue; const out = done[g] = new Float32Array(l.length * 18); let j = 0; for (const t of l) for (const p of t) { out[j++] = p[0] - o[0]; out[j++] = p[1] - o[1]; out[j++] = p[2] - o[2]; out[j++] = p[3]; out[j++] = p[4]; out[j++] = p[5]; } yield; }
      return done;
    }
    // A profile, as [radius, height] going up, spun round
    function turned(line, N = 28) {
      const out = [], face = line.slice(1).map(([r, y], i) => { const a = y - line[i][1], b = line[i][0] - r, l = hypot(a, b) || 1; return [a / l, b / l]; });
      for (let j = 0; j < face.length; j++) for (let i = 0; i < N; i++) { const at = (i, [r, y]) => { const a = i / N * TAU, c = Math.cos(a), s = Math.sin(a); return [c * r, y, s * r, c * face[j][0], face[j][1], s * face[j][0]]; }, a = at(i, line[j]), b = at(i + 1, line[j]), c = at(i + 1, line[j + 1]), d = at(i, line[j + 1]); out.push(...a, ...b, ...c, ...a, ...c, ...d); }
      return [new Float32Array(out)];
    }
    // Wings and tails: rows of overlapping feathers, each [root x, z, how far it reaches out in x and z, width, colour, height]
    function plumes(list) {
      const parts = [];
      for (const [x, z, dx, dz, w, g, y = 0] of list) {
        const out = parts[g] ||= [], l = hypot(dx, dz), sx = dz / l, sz = -dx / l, N = 7, at = (i, s) => { const t = i / N, a = Math.pow(Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.72)), 0.7) * (t > 0.86 ? Math.sqrt(Math.max(0, 1 - ((t - 0.86) / 0.14) ** 2)) : 1) * w / 2, h = y - 0.05 * l * t * t - Math.abs(s) * 0.12 * w, n = [sx * s * 0.45, 1, sz * s * 0.45], q = hypot(...n); return [x + dx * t + sx * s * a, h, z + dz * t + sz * s * a, ...n.map(v => v / q)]; };
        for (let i = 0; i < N; i++) for (const s of [-1, 1]) { const a = at(i, 0), b = at(i + 1, 0), c = at(i + 1, s), d = at(i, s); out.push(...a, ...b, ...c, ...a, ...c, ...d); }
      }
      return Array.from(parts, l => new Float32Array(l || []));
    }
    // Four-legged animals' legs, each in two parts from a hip L above the ground: f front, h hind, u upper, l lower
    const LEGS = (w, L, { thigh = 1.5, paw = 1.15, toes = 0.42, fur = [170, 0.07, 0.014, 'down'], sock = null } = {}) => {
      const foot = (y, z) => [ball(0, y + w * 0.5, z + w * 0.25, w * paw, w * 0.52, w * paw * 1.25), ball(w * 0.55, y + w * 0.36, z + w * 1.35, w * toes, w * 0.36, w * 0.55), ball(0, y + w * 0.38, z + w * 1.5, w * toes, w * 0.38, w * 0.55)], paint = sock ? [[2, (x, y) => y + L * sock]] : [];
      return {
        fu: { k: w * 0.7, fine: 20, fur, add: [limb(0, 0.02, 0, 0, -L * 0.5, -L * 0.04, w * thigh, w * 0.92)] },
        fl: { k: w * 0.4, fine: 26, fur: [fur[0] * 0.5, fur[1] * 0.6, fur[2], 'down'], paint, add: [limb(0, 0, 0, 0, -L * 0.5 + w * 0.6, L * 0.04, w * 0.94, w * 0.74), ...foot(-L * 0.5, L * 0.04)] },
        hu: { k: w * 0.7, fine: 20, fur, add: [limb(0, 0.02, 0, 0, -L * 0.4, L * 0.13, w * thigh * 1.25, w * 0.95)] },
        hl: { k: w * 0.4, fine: 28, fur: [fur[0] * 0.5, fur[1] * 0.6, fur[2], 'down'], paint, add: [limb(0, 0, 0, 0, -L * 0.28, -L * 0.17, w * 0.95, w * 0.66), limb(0, -L * 0.28, -L * 0.17, 0, -L * 0.6 + w * 0.6, -L * 0.1, w * 0.66, w * 0.7), ...foot(-L * 0.6, -L * 0.1)] }
      };
    };
    const under = y0 => (x, y, z) => y - y0 - Math.sin(z * 31 + x * 17) * 0.012, within = f => (x, y, z) => f(x, y, z) + Math.sin(x * 60 + y * 47 + z * 53) * 0.006;
    const PRONG = (r, l) => ({ solo: true, k: 0.02, fine: 26, add: [limb(0, -0.02, 0, 0, l * 0.55, 0, r, r * 0.75), limb(0, l * 0.55, 0, 0, l, -l * 0.08, r * 0.72, r * 0.16)], cut: [ball(0, l * 0.42, r * 0.95, r * 0.55, l * 0.42, r * 0.6)], paint: [[1, (x, y, z) => Math.max(Math.abs(x) - r * 0.55, r * 0.05 - z, y - l * 0.82)]] });       // a pointed ear, hollow in front
    const ROUND_EAR = (r, d = 0.4) => ({ solo: true, k: 0.02, fine: 24, add: [ball(0, r * 0.6, 0, r, r, r * d)], cut: [ball(0, r * 0.62, r * d * 1.1, r * 0.66, r * 0.66, r * d * 0.8)], paint: [[1, (x, y, z) => Math.max(hypot(x, y - r * 0.62) - r * 0.66, -z)]] });
    const WINGS = (long, wide, fat = 1) => {
      const inner = [], outer = [], near = 9;
      for (let i = 0; i < near; i++) inner.push([i / near * long * 1.02, wide * 0.2, 0.05, -wide * 0.85, long * 0.17, 1, 0]);
      for (let j = 0; j < 2; j++) for (let i = 0; i < near + 1; i++) inner.push([(i - 0.3 + j * 0.5) / near * long, wide * (0.36 + j * 0.1), 0.04, -wide * (0.5 - j * 0.18), long * 0.16, j ? 0 : 2, 0.014 + j * 0.012]);
      for (let i = 0; i < 9; i++) { const k = i / 8; outer.push([long * (0.02 + k * 0.5), wide * (0.18 + k * 0.05), long * (0.06 + k * k * 0.62), -wide * (0.86 - k * 0.42), long * 0.15 * fat, i > 3 ? 3 : 1, 0.002 * i]); }
      for (let i = 0; i < 8; i++) { const k = i / 7; outer.push([long * k * 0.52, wide * 0.34, long * (0.05 + k * 0.2), -wide * (0.46 - k * 0.2), long * 0.14, i % 2 ? 0 : 2, 0.018 + i * 0.001]); }
      return { wing: { make: () => plumes(inner) }, tip: { make: () => plumes(outer) }, bone: { solo: true, fine: 24, k: 0.04, add: [limb(0, 0, 0, long, 0, 0.02, 0.05 * fat, 0.034 * fat)] }, bone2: { solo: true, fine: 20, k: 0.04, add: [limb(0, 0, 0, long * 0.52, 0, 0.02, 0.034 * fat, 0.012)] } };
    };
    const TAIL_OF = (long, n, wide, spread) => ({ make: () => plumes(Array.from({ length: n * 2 - 1 }, (_, i) => { const under = i >= n, k = under ? (i - n + 0.5) / (n - 1) * 2 - 1 : i / (n - 1) * 2 - 1; return [k * 0.05, 0, k * spread, -long * (under ? 0.62 : 1 - k * k * 0.12), wide, under ? 0 : i % 2 ? 1 : 3, (under ? 0.02 : 0) + (1 - Math.abs(k)) * 0.012]; })) });
    const LIMB2 = (a, b, r0, r1, r2, extra = {}) => ({ solo: true, k: 0.03, fine: 26, add: [limb(0, 0, 0, ...a, r0, r1), limb(...a, ...b, r1, r2)], ...extra });
    const BIRD = (x, tail) => ({ body: { o: [0, 0, 0], long: 1, k: 0.1, fine: 44, bare: [0.093, 0.135, 0.53, 0.1], fur: [620, 0.075, 0.026, 'back'], ...x }, tail, foot: { solo: true, k: 0.012, fine: 26, add: [limb(0, 0, 0, 0, -0.1, 0.02, 0.026, 0.016), ...[-0.5, 0, 0.5].map(a => limb(0, -0.1, 0.02, Math.sin(a) * 0.1, -0.12, 0.02 + Math.cos(a) * 0.1, 0.015, 0.008)), limb(0, -0.1, 0.02, 0, -0.12, -0.05, 0.015, 0.008)] } });

    const CRITTER = (snout, nose, ears, masks = [], lean = 1) => ({
      body: { o: [0, 0.5, 0], k: 0.11, fine: 38, fur: [620, 0.075, 0.015, 'down'], add: [ball(0, 0.41, 0, 0.225 * lean, 0.3, 0.21), ball(0, 0.68, 0.02, 0.165 * lean, 0.22, 0.155), limb(0, 0.78, 0.02, 0, 0.94, 0.05, 0.125 * lean, 0.12), ball(0.14 * lean, 0.23, 0.05, 0.1, 0.17, 0.155), ball(0.13 * lean, 0.76, 0.04, 0.07, 0.09, 0.08)], paint: [[1, within(ball(0, 0.52, 0.22, 0.15 * lean, 0.36, 0.14))]] },
      head: { o: [0, 0.88, 0.02], k: 0.075, fine: 42, bare: [0.078, 1.062, 0.205, 0.07], fur: [520, 0.05, 0.011, 'back'], add: [ball(0, 1.03, 0.04, 0.178, 0.162, 0.168), ball(0.075, 0.965, 0.13, 0.1, 0.08, 0.1), limb(0, 1, 0.16, 0, 0.97, snout, nose, nose * 0.55)], tight: [ball(0.07, 1.115, 0.17, 0.05, 0.026, 0.045)], paint: masks },
      jaw: { o: [0, 0.94, 0.14], k: 0.03, fine: 20, add: [limb(0, 0.925, 0.13, 0, 0.92, snout - 0.06, nose * 0.8, nose * 0.4)] }, ear: ears,
      arm: LIMB2([0.0, -0.17, 0.02], [0, -0.31, 0.09], 0.066, 0.05, 0.036, { k: 0.035, only: 0, fur: [130, 0.05, 0.012, 'down'], tight: [ball(0, -0.33, 0.12, 0.045, 0.03, 0.05), limb(-0.022, -0.34, 0.15, -0.03, -0.355, 0.19, 0.013, 0.007), limb(0.022, -0.34, 0.15, 0.03, -0.355, 0.19, 0.013, 0.007), limb(0, -0.34, 0.15, 0, -0.36, 0.2, 0.013, 0.007)], paint: [[2, (x, y) => y + 0.3]] }),
      foot: { solo: true, k: 0.03, fine: 24, add: [ball(0, 0, 0, 0.068, 0.045, 0.14), ball(-0.045, -0.008, 0.125, 0.026, 0.026, 0.045), ball(0, -0.008, 0.14, 0.026, 0.026, 0.045), ball(0.045, -0.008, 0.125, 0.026, 0.026, 0.045)] }
    });
    const PLUME = paint => ({ solo: true, o: [0, 0.3, -0.2], k: 0.12, fine: 36, fur: [900, 0.15, 0.02, 'out'], paint, add: [limb(0, 0.26, -0.18, 0, 0.42, -0.38, 0.07, 0.13), limb(0, 0.42, -0.38, 0, 0.88, -0.44, 0.13, 0.17), limb(0, 0.88, -0.44, 0, 1.12, -0.3, 0.17, 0.12), limb(0, 1.12, -0.3, 0, 1.13, -0.17, 0.12, 0.05)] });
    const MASK = [2, within(ball(0.1, 1.035, 0.19, 0.095, 0.05, 0.1))];
    const CLAW = (fat, long) => ({ hand: { solo: true, k: 0.05, fine: 32, add: [limb(0, 0, -0.14, 0, 0, 0, 0.07 * fat, 0.1 * fat), ball(0, 0, 0.12, 0.17 * fat, 0.14 * fat, 0.22), limb(0.07 * fat, 0.01, 0.24, 0.1 * fat, 0.01, 0.24 + long * 0.6, 0.085 * fat, 0.055 * fat), limb(0.1 * fat, 0.01, 0.24 + long * 0.6, 0.015, 0, 0.24 + long, 0.052 * fat, 0.014)], tight: [0, 1, 2, 3].map(i => ball(0.045 * fat, 0.01, 0.3 + i * long * 0.17, 0.022, 0.02, 0.022)), bump: (x, y, z) => Math.max(0, Math.sin(x * 55) * Math.sin(y * 55 + 1) * Math.sin(z * 50)) * 0.012 * fat, paint: [[1, (x, y, z) => 0.24 + long * 0.62 - z]] }, nip: { solo: true, k: 0.04, fine: 26, add: [ball(0, 0, 0, 0.055 * fat), limb(0, 0, 0, -0.03 * fat, 0, long * 0.5, 0.06 * fat, 0.045 * fat), limb(-0.03 * fat, 0, long * 0.5, 0.04 * fat, 0, long * 0.9, 0.045 * fat, 0.012)], paint: [[1, (x, y, z) => long * 0.5 - z]] } });
    const HEXES = [[0, 0], [0, 0.31], [0, -0.33], [0.27, 0.15], [0.27, -0.17], [0.24, 0.45], [0.25, -0.48], [0.49, 0.0], [0.47, 0.32], [0.47, -0.34], [0, 0.58], [0, -0.62]], groove = (x, z) => { let a = 9, b = 9; for (const [p, q] of HEXES) for (const s of p ? [1, -1] : [1]) { const d = hypot(x - p * s, z - q); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return b - a; };
    const LUMPY = r => (x, y, z) => (Math.sin(x * 9 / r + 1) * Math.sin(y * 8 / r) * Math.sin(z * 9 / r + 2)) * 0.02 + Math.sin(x * 31 + y * 17) * Math.sin(z * 29 - y * 13) * 0.004;

    const CLAY = {
      bear: {
        body: { o: [0, 1, 0], long: 1, k: 0.2, fine: 44, fur: [2500, 0.13, 0.017, 'back'], add: [ball(0, 0.96, -0.1, 0.44, 0.42, 0.72), ball(0, 1, -0.6, 0.44, 0.45, 0.46), ball(0, 1.2, 0.42, 0.38, 0.4, 0.42), ball(0, 0.78, -0.12, 0.38, 0.3, 0.6), limb(0, 1.12, 0.6, 0, 1.14, 1.02, 0.34, 0.24), ball(0.27, 0.86, -0.6, 0.19, 0.36, 0.32), ball(0.28, 0.92, 0.46, 0.17, 0.34, 0.24), ball(0, 1.08, -1.06, 0.1)] },
        head: { o: [0, 1.1, 0.95], long: 1, k: 0.12, fine: 46, bare: [0.1, 1.232, 1.38, 0.085], fur: [1100, 0.07, 0.012, 'back'], add: [ball(0, 1.18, 1.13, 0.25, 0.23, 0.26), ball(0.13, 1.09, 1.14, 0.15, 0.16, 0.17), limb(0, 1.1, 1.3, 0, 1.085, 1.52, 0.135, 0.098)], tight: [ball(0.1, 1.275, 1.31, 0.08, 0.036, 0.06), ball(0.19, 1.39, 1.05, 0.085, 0.092, 0.042), ball(0.05, 1.055, 1.52, 0.055, 0.045, 0.06)], cut: [ball(0.19, 1.395, 1.1, 0.05, 0.056, 0.036)], paint: [[1, within(ball(0, 1.05, 1.52, 0.2, 0.15, 0.2))], [2, ball(0.19, 1.395, 1.09, 0.054, 0.06, 0.04)]] },
        jaw: { o: [0, 1.03, 1.22], k: 0.05, fine: 24, add: [limb(0, 1, 1.24, 0, 0.985, 1.48, 0.085, 0.06)] }, ...LEGS(0.155, 0.8, { thigh: 1.35, fur: [430, 0.11, 0.016, 'down'] })
      },
      fox: {
        body: { o: [0, 0.66, 0], long: 1, k: 0.1, fine: 44, fur: [900, 0.085, 0.014, 'back'], add: [ball(0, 0.68, 0.24, 0.14, 0.18, 0.2), ball(0, 0.66, -0.05, 0.125, 0.14, 0.32), ball(0, 0.66, -0.3, 0.13, 0.155, 0.18), limb(0, 0.76, 0.3, 0, 0.93, 0.45, 0.125, 0.1), ball(0, 0.75, 0.36, 0.14, 0.17, 0.12), ball(0.09, 0.6, -0.31, 0.065, 0.14, 0.12), ball(0.09, 0.62, 0.27, 0.06, 0.14, 0.09)], paint: [[1, within(ball(0, 0.7, 0.5, 0.12, 0.24, 0.16))], [1, under(0.555)]] },
        head: { o: [0, 0.86, 0.38], long: 1, k: 0.07, fine: 44, fur: [560, 0.05, 0.011, 'back'], add: [ball(0, 0.97, 0.49, 0.145, 0.128, 0.14), ball(0.1, 0.915, 0.52, 0.1, 0.08, 0.095), limb(0, 0.945, 0.6, 0, 0.915, 0.84, 0.072, 0.031)], paint: [[1, (x, y, z) => y - 0.93 + (z - 0.5) * 0.06 + Math.sin(z * 50) * 0.006]] },
        jaw: { o: [0, 0.89, 0.62], k: 0.02, fine: 20, add: [limb(0, 0.885, 0.62, 0, 0.88, 0.79, 0.045, 0.02)] }, ear: PRONG(0.066, 0.25), ...LEGS(0.054, 0.5, { fur: [130, 0.055, 0.011, 'down'], sock: 0.12 }),
        tail: { o: [0, 0.72, -0.42], long: 1, solo: true, k: 0.1, fine: 36, fur: [700, 0.13, 0.018, 'back'], add: [limb(0, 0.71, -0.4, 0, 0.76, -0.68, 0.055, 0.12), limb(0, 0.76, -0.68, 0, 0.88, -0.98, 0.135, 0.1), limb(0, 0.88, -0.98, 0, 0.96, -1.14, 0.1, 0.03)], paint: [[1, (x, y, z) => z + 0.96 + Math.sin(x * 60) * 0.02]] }
      },
      wolf: {
        body: { o: [0, 0.8, 0], long: 1, k: 0.14, fine: 46, fur: [1300, 0.12, 0.017, 'back'], add: [ball(0, 0.83, 0.28, 0.2, 0.26, 0.3), ball(0, 0.81, -0.1, 0.18, 0.2, 0.44), ball(0, 0.82, -0.47, 0.175, 0.2, 0.24), limb(0, 0.92, 0.34, 0, 1.03, 0.56, 0.2, 0.15), ball(0, 0.92, 0.42, 0.2, 0.22, 0.17), ball(0.12, 0.73, -0.45, 0.09, 0.2, 0.16), ball(0.14, 0.76, 0.34, 0.08, 0.2, 0.13)], paint: [[2, (x, y, z) => 0.95 + x * 0.35 - y + Math.sin(z * 34 + x * 21) * 0.018], [1, under(0.68)]] },
        head: { o: [0, 0.98, 0.45], long: 1, k: 0.08, fine: 46, bare: [0.073, 1.106, 0.77, 0.07], fur: [900, 0.06, 0.011, 'back'], add: [ball(0, 1.07, 0.59, 0.15, 0.142, 0.17), ball(0.115, 1.01, 0.54, 0.11, 0.115, 0.1), limb(0, 1.05, 0.72, 0, 1.015, 0.98, 0.09, 0.054)], tight: [ball(0.072, 1.135, 0.715, 0.055, 0.026, 0.055), ball(0.03, 0.985, 0.96, 0.035, 0.032, 0.045)], paint: [[1, (x, y, z) => y - 1.02 + (z - 0.6) * 0.07 + Math.sin(z * 47) * 0.007], [2, (x, y, z) => 1.13 + Math.max(0, z - 0.7) * -0.25 + x * 0.3 - y]] },
        jaw: { o: [0, 0.965, 0.68], long: 1, k: 0.03, fine: 24, add: [limb(0, 0.945, 0.66, 0, 0.94, 0.93, 0.062, 0.036)] }, ear: PRONG(0.066, 0.23), ...LEGS(0.074, 0.62, { fur: [190, 0.08, 0.014, 'down'] }),
        tail: { o: [0, 0.86, -0.64], long: 1, solo: true, k: 0.1, fine: 34, fur: [620, 0.15, 0.018, 'back'], add: [limb(0, 0.85, -0.6, 0, 0.72, -0.92, 0.06, 0.105), limb(0, 0.72, -0.92, 0, 0.52, -1.16, 0.105, 0.03)], paint: [[2, (x, y, z) => 0.64 - y + (z + 1) * -0.4 - 0.06]] }
      },
      cat: {
        body: { o: [0, 0.76, 0], long: 1, k: 0.13, fine: 46, fur: [1000, 0.06, 0.013, 'back'], add: [ball(0, 0.75, -0.05, 0.17, 0.18, 0.5), ball(0, 0.79, 0.38, 0.185, 0.22, 0.24), ball(0, 0.77, -0.47, 0.175, 0.205, 0.23), limb(0, 0.86, 0.42, 0, 0.97, 0.62, 0.155, 0.13), ball(0.125, 0.82, 0.38, 0.075, 0.21, 0.13), ball(0.12, 0.72, -0.47, 0.085, 0.2, 0.18)], paint: [[1, under(0.63)], [2, (x, y, z) => Math.max(0.5 - Math.sin(z * 27 + Math.sin(y * 14) * 0.9), (0.72 - y) * 6)]] },
        head: { o: [0, 0.88, 0.55], long: 1, k: 0.07, fine: 46, bare: [0.076, 1.045, 0.81, 0.07], fur: [620, 0.042, 0.01, 'back'], add: [ball(0, 1.01, 0.66, 0.165, 0.148, 0.155), ball(0.085, 0.95, 0.74, 0.085, 0.078, 0.085), limb(0, 0.985, 0.78, 0, 0.965, 0.88, 0.07, 0.05)], tight: [ball(0.042, 0.932, 0.882, 0.052, 0.042, 0.05), ball(0.08, 1.085, 0.785, 0.052, 0.024, 0.045)], paint: [[1, within(ball(0, 0.905, 0.88, 0.12, 0.075, 0.12))], [2, (x, y, z) => Math.max(0.3 - Math.sin(x * 62), 1.08 - y, z - 0.76)]] },
        jaw: { o: [0, 0.9, 0.74], k: 0.03, fine: 20, add: [limb(0, 0.885, 0.75, 0, 0.88, 0.86, 0.055, 0.038)] }, ear: ROUND_EAR(0.07), sharp: PRONG(0.06, 0.17), ...LEGS(0.076, 0.62, { fur: [130, 0.045, 0.011, 'down'] })
      },
      hare: {
        body: { o: [0, 0.45, 0], k: 0.13, fine: 40, fur: [760, 0.075, 0.014, 'down'], add: [ball(0, 0.4, 0, 0.23, 0.31, 0.24), ball(0, 0.63, 0.04, 0.17, 0.2, 0.16), limb(0, 0.72, 0.05, 0, 0.88, 0.1, 0.12, 0.11), ball(0.16, 0.25, -0.01, 0.12, 0.19, 0.2), ball(0, 0.32, -0.29, 0.1)], paint: [[1, within(ball(0, 0.5, 0.22, 0.16, 0.32, 0.14))], [1, (x, y, z) => z + 0.27]] },
        head: { o: [0, 0.85, 0.08], k: 0.07, fine: 40, bare: [0.098, 1, 0.255, 0.075], fur: [430, 0.045, 0.011, 'back'], add: [ball(0, 0.98, 0.11, 0.17, 0.162, 0.17), ball(0.07, 0.9, 0.21, 0.09, 0.075, 0.08), limb(0, 0.97, 0.2, 0, 0.925, 0.29, 0.085, 0.05)], paint: [[1, within(ball(0, 0.87, 0.27, 0.13, 0.065, 0.12))]] },
        ear: { solo: true, k: 0.03, fine: 34, add: [ball(0, 0.27, 0, 0.066, 0.28, 0.034), limb(0, -0.03, 0, 0, 0.1, 0, 0.045, 0.05)], cut: [ball(0, 0.28, 0.034, 0.036, 0.22, 0.024)], paint: [[1, (x, y, z) => Math.max(Math.abs(x) - 0.038, 0.002 - z, 0.06 - y)]] },
        foot: { solo: true, k: 0.05, fine: 30, fur: [90, 0.04, 0.011, 'back'], add: [ball(0, 0, 0.02, 0.075, 0.055, 0.2), ball(0, 0.03, -0.12, 0.07, 0.08, 0.08), ball(-0.04, -0.008, 0.2, 0.034, 0.034, 0.06), ball(0.04, -0.008, 0.2, 0.034, 0.034, 0.06)] },
        glove: { solo: true, k: 0.045, fine: 32, add: [ball(0, 0, 0.02, 0.125, 0.115, 0.13), limb(0, 0, -0.06, 0, 0, -0.17, 0.085, 0.075), limb(-0.07, 0.06, -0.02, -0.02, 0.09, 0.08, 0.044, 0.04)], paint: [[1, (x, y, z) => z + 0.115]] }
      },
      snowman: {
        base: { o: [0, 0.45, 0], fine: 34, k: 0.1, bump: LUMPY(1), add: [ball(0, 0.45, 0, 0.55), ball(0.25, 0.2, 0.1, 0.35, 0.18, 0.35)] }, chest: { o: [0, 1.12, 0], fine: 32, k: 0.1, bump: LUMPY(0.8), add: [ball(0, 1.12, 0, 0.41, 0.4, 0.4), ball(0.2, 1, 0.12, 0.2)] },
        head: { o: [0, 1.62, 0], fine: 32, k: 0.06, bump: LUMPY(0.7), add: [ball(0, 1.62, 0, 0.29), ball(0.13, 1.55, 0.14, 0.13, 0.1, 0.12)], tight: [ball(0.1, 1.75, 0.23, 0.08, 0.03, 0.05)], cut: [ball(0.1, 1.695, 0.29, 0.055, 0.05, 0.05)] }
      },
      crab: {
        body: { o: [0, 0.5, 0], k: 0.1, fine: 48, add: [ball(0, 0.5, -0.02, 0.68, 0.25, 0.44), ball(0, 0.6, -0.06, 0.48, 0.2, 0.34), limb(0, 0.52, 0.32, 0.48, 0.53, 0.2, 0.12, 0.1)], tight: [0, 1, 2, 3].map(i => limb(0.42 + i * 0.075, 0.54, 0.24 - i * 0.11, 0.52 + i * 0.08, 0.58, 0.32 - i * 0.14, 0.05, 0.01)).concat([limb(0.12, 0.76, 0.1, 0.12, 0.76, -0.3, 0.05, 0.04), limb(0.33, 0.7, 0.08, 0.36, 0.7, -0.2, 0.05, 0.03)]), bump: (x, y, z) => y > 0.5 ? Math.max(0, Math.sin(x * 32) * Math.sin(z * 30 + 1)) * 0.016 : 0, paint: [[1, (x, y) => y - 0.42], [2, (x, y, z) => 0.62 - Math.sin(x * 32) * Math.sin(z * 30 + 1) - (y > 0.6 ? 0 : 1)]] },
        ...CLAW(1.12, 0.44), leg: LIMB2([0.3, 0.15, 0], [0.47, -0.34, 0.03], 0.065, 0.05, 0.012, { fine: 32, paint: [[2, (x, y) => y + 0.12]] })
      },
      scorpion: {
        body: { o: [0, 0.38, 0], long: 1, k: 0.05, fine: 48, add: [ball(0, 0.38, 0.22, 0.27, 0.14, 0.26), ball(0, 0.42, 0.3, 0.15, 0.12, 0.17), ...[0, 1, 2, 3, 4, 5].map(i => ball(0, 0.38, -0.03 - i * 0.115, 0.3 - i * 0.03 - (i === 0 ? 0.02 : 0), 0.155 - i * 0.008, 0.085))], tight: [limb(0.06, 0.52, 0.36, 0.09, 0.53, 0.16, 0.03, 0.02)], paint: [[1, (x, y, z) => Math.max(y - 0.33, -1)], [1, (x, y, z) => Math.max(0.55 - Math.sin((z + 0.03) * 54.6 - 1.2), z - 0.06)]] },
        ...CLAW(0.74, 0.36), leg: LIMB2([0.26, 0.13, 0], [0.45, -0.36, 0.02], 0.042, 0.034, 0.008, { fine: 32, paint: [[1, (x, y) => y + 0.1]] }),
        bead: { solo: true, k: 0.03, fine: 22, add: [limb(0, -0.45, 0, 0, 0.4, 0, 0.62, 0.86), ball(0, 0.42, 0, 0.98, 0.3, 0.98)], paint: [[1, (x, y) => 0.22 - y]] }, sting: { solo: true, k: 0.05, fine: 30, add: [ball(0, 0, 0, 0.13, 0.12, 0.15), limb(0, 0, 0.08, 0, 0.0, 0.22, 0.07, 0.035), limb(0, 0, 0.22, 0, -0.12, 0.33, 0.035, 0.006)], paint: [[1, (x, y, z) => 0.19 - z]] }
      },
      dillo: {
        body: { o: [0, 0.42, 0], long: 1, k: 0.07, fine: 50, add: [ball(0, 0.43, -0.04, 0.35, 0.32, 0.54), ball(0, 0.45, 0.24, 0.33, 0.29, 0.26), ball(0, 0.45, -0.32, 0.33, 0.29, 0.26), limb(0, 0.42, 0.42, 0, 0.45, 0.58, 0.14, 0.12)], bump: (x, y, z) => y > 0.26 && z < 0.46 ? (Math.abs(z + 0.02) < 0.26 ? Math.max(0, Math.sin(z * 52)) * 0.022 : Math.max(0, Math.sin(Math.atan2(x, y - 0.3) * 13) * Math.sin(z * 62)) * 0.014) : 0, paint: [[1, (x, y, z) => Math.min(y - 0.26, 0.5 - z)], [2, (x, y, z) => Math.max(Math.abs(z + 0.02) - 0.26, 0.1 - Math.sin(z * 52) * -1)]] },
        head: { o: [0, 0.42, 0.45], long: 1, k: 0.06, fine: 38, add: [ball(0, 0.47, 0.57, 0.135, 0.125, 0.17), limb(0, 0.45, 0.66, 0, 0.385, 0.95, 0.09, 0.032)], tight: [slab(0, 0.565, 0.56, 0.1, 0.025, 0.12, 0.022)], bump: (x, y, z) => y > 0.55 ? Math.max(0, Math.sin(x * 60) * Math.sin(z * 55)) * 0.01 : 0, paint: [[2, (x, y) => 0.552 - y]] },
        ear: PRONG(0.056, 0.2), roll: { solo: true, fine: 42, k: 0.05, add: [ball(0, 0, 0, 0.44, 0.47, 0.47)], bump: (x, y, z) => Math.max(0, Math.sin(Math.atan2(y, z) * 11)) * 0.022 * (1 - Math.min(1, Math.abs(x) * 1.8)) + Math.max(0, Math.sin(Math.atan2(y, z) * 18) * Math.sin(x * 38)) * 0.012, paint: [[2, (x, y, z) => 0.2 - Math.sin(Math.atan2(y, z) * 11)]] },
        tail: { o: [0, 0.34, -0.5], long: 1, solo: true, k: 0.04, fine: 40, add: [limb(0, 0.36, -0.5, 0, 0.2, -1.02, 0.1, 0.014)], bump: (x, y, z) => Math.max(0, Math.sin(z * 62)) * 0.012, paint: [[2, (x, y, z) => 0.3 - Math.sin(z * 62)]] }, ...LEGS(0.072, 0.32, { thigh: 1.2, fur: [50, 0.03, 0.01, 'down'] })
      },
      gator: {
        body: { o: [0, 0.36, 0], long: 1, k: 0.11, fine: 54, add: [ball(0, 0.36, 0, 0.38, 0.2, 0.68), ball(0.24, 0.34, 0.4, 0.17, 0.15, 0.17), ball(0.24, 0.34, -0.45, 0.17, 0.15, 0.18), limb(0, 0.36, 0.5, 0, 0.4, 0.82, 0.25, 0.22), limb(0, 0.34, -0.5, 0, 0.32, -0.86, 0.25, 0.2)], tight: [0, 1, 2, 3, 4, 5, 6, 7].flatMap(i => { const z = 0.62 - i * 0.18, h = 0.045 * Math.sin((i + 1) / 9 * Math.PI) + (i > 6 ? -0.02 : 0); return [limb(0.08, 0.5 + h, z, 0.1, 0.62 + h, z - 0.06, 0.055, 0.012), limb(0.23, 0.47 + h, z - 0.08, 0.26, 0.55 + h, z - 0.13, 0.045, 0.01)]; }), paint: [[1, under(0.27)], [2, (x, y, z) => Math.max(0.35 - Math.sin(z * 13 + x * 5), 0.42 - y)]] },
        head: { o: [0, 0.44, 0.85], long: 1, k: 0.07, fine: 50, add: [ball(0, 0.47, 0.88, 0.235, 0.115, 0.2), limb(0.1, 0.46, 1, 0.075, 0.46, 1.48, 0.1, 0.078), ball(0, 0.46, 1.54, 0.13, 0.075, 0.09)], tight: [ball(0.14, 0.575, 0.86, 0.075, 0.06, 0.1), ball(0.05, 0.535, 1.55, 0.045, 0.035, 0.05), ...[0, 1, 2, 3].map(i => ball(0.05, 0.535, 1.06 + i * 0.1, 0.03, 0.022, 0.035))], cut: [ball(0.05, 0.57, 1.56, 0.016)], paint: [[1, (x, y) => y - 0.41]] },
        jaw: { o: [0, 0.36, 0.85], long: 1, k: 0.06, fine: 40, add: [limb(0.1, 0.345, 0.86, 0.06, 0.345, 1.5, 0.088, 0.055)], paint: [[1, (x, y) => y - 0.345]] }, ...LEGS(0.088, 0.32, { thigh: 1.25, paw: 1.1, fur: [1, 0.001, 0.001, 'down'] })
      },
      turtle: {
        body: { o: [0, 0.42, 0], k: 0.05, fine: 56, add: [ball(0, 0.36, -0.02, 0.6, 0.46, 0.69)], cut: [slab(0, 0.02, 0, 0.9, 0.27, 0.95)], tight: [ball(0, 0.33, 0, 0.68, 0.06, 0.77)], bump: (x, y, z) => { if (y < 0.37) return Math.sin(Math.atan2(x, z) * 22) * 0.01; const g = groove(x, z + 0.02); return Math.min(1, g / 0.06) * 0.035 + Math.min(1, g / 0.3) * 0.03; }, paint: [[1, (x, y) => y - 0.275], [2, (x, y, z) => Math.min(y - 0.37, groove(x, z + 0.02) - 0.045)]] },
        head: { o: [0, 0.47, 0.6], long: 1, k: 0.07, fine: 40, add: [limb(0, 0.44, 0.52, 0, 0.53, 0.86, 0.12, 0.115), ball(0, 0.57, 0.96, 0.155, 0.135, 0.18)], tight: [limb(0, 0.55, 1.08, 0, 0.47, 1.19, 0.075, 0.018), ball(0.1, 0.645, 1.03, 0.055, 0.025, 0.06)], cut: [slab(0, 0.485, 1.12, 0.2, 0.006, 0.1, 0.004)], paint: [[1, (x, y, z) => 1.085 - z], [2, (x, y, z) => 0.45 - Math.sin(x * 48) * Math.sin(z * 44) * Math.sin(y * 45 + 1.3)]] },
        leg: { solo: true, k: 0.07, fine: 34, add: [limb(0, 0, 0, 0.17, -0.08, 0.04, 0.12, 0.11), limb(0.17, -0.08, 0.04, 0.36, -0.19, -0.05, 0.1, 0.045)], tight: [0, 1, 2].map(i => limb(0.34, -0.2, i * 0.05 - 0.06, 0.4, -0.22, i * 0.055 - 0.07, 0.026, 0.006)), paint: [[2, (x, y, z) => 0.4 - Math.sin(x * 52) * Math.sin(z * 46 + 1)]] }
      },
      frog: {
        body: { o: [0, 0.37, 0], k: 0.11, fine: 48, add: [ball(0, 0.36, -0.03, 0.33, 0.25, 0.42, -0.3), ball(0, 0.47, 0.23, 0.29, 0.17, 0.22), ball(0, 0.36, 0.22, 0.24, 0.16, 0.2)], tight: [ball(0.18, 0.645, 0.2, 0.108), limb(0.2, 0.56, 0.05, 0.12, 0.46, -0.36, 0.035, 0.02)], paint: [[3, (x, y, z) => Math.max(Math.abs(y - 0.492 - x * x * 0.35) - 0.012, 0.2 - z)], [1, (x, y, z) => y - 0.47 + (0.4 - z) * 0.32], [2, (x, y, z) => Math.max(0.55 - Math.sin(x * 21 + 0.5) * Math.sin(z * 17), 0.46 - y)]] },
        wart: { solo: true, fine: 16, add: [ball(0, 0, 0, 0.05, 0.035, 0.05)] },
        thigh: LIMB2([0.19, 0.04, 0.27], [0.12, -0.17, -0.1], 0.14, 0.1, 0.06, { k: 0.05, fine: 34, paint: [[2, (x, y, z) => Math.max(0.5 - Math.sin(z * 30), 0.02 - y)]] }),
        foot: { solo: true, k: 0.02, fine: 34, add: [limb(0, 0.03, -0.12, 0, 0.0, 0.04, 0.05, 0.034), ...[-0.55, -0.18, 0.18, 0.55].map(a => limb(0, 0, 0.02, Math.sin(a) * 0.2, -0.012, 0.02 + Math.cos(a) * 0.22, 0.024, 0.014)), ...[-0.55, -0.18, 0.18, 0.55].map(a => ball(Math.sin(a) * 0.21, -0.008, 0.02 + Math.cos(a) * 0.23, 0.03, 0.018, 0.03))] },
        arm: LIMB2([0.07, -0.15, -0.03], [0.04, -0.3, 0.08], 0.07, 0.052, 0.036, { fine: 30, tight: [-0.6, 0, 0.6].map(a => limb(0.04, -0.31, 0.09, 0.04 + Math.sin(a) * 0.1, -0.325, 0.09 + Math.cos(a) * 0.1, 0.02, 0.022)) })
      },
      seal: {
        body: { o: [0, 0.45, 0], long: 1, k: 0.18, fine: 46, add: [ball(0, 0.5, 0.02, 0.41, 0.42, 0.58, -0.35), limb(0, 0.4, -0.3, 0, 0.2, -1.12, 0.32, 0.1), limb(0, 0.72, 0.2, 0, 0.98, 0.33, 0.29, 0.22)], paint: [[1, within(ball(0, 0.5, 0.36, 0.28, 0.44, 0.42, -0.3))], [2, (x, y, z) => Math.max(0.62 - Math.sin(x * 15 + 1) * Math.sin(z * 14) - Math.sin(y * 21) * 0.2, 0.5 - y, z - 0.1)]] },
        head: { o: [0, 0.9, 0.2], long: 1, k: 0.1, fine: 40, add: [ball(0, 1.01, 0.36, 0.255, 0.24, 0.27), ball(0.065, 0.925, 0.59, 0.095, 0.08, 0.09), limb(0, 1, 0.5, 0, 0.97, 0.66, 0.12, 0.05)], tight: [ball(0.12, 1.095, 0.57, 0.06, 0.03, 0.05)], paint: [[1, within(ball(0, 0.89, 0.62, 0.2, 0.09, 0.16))]] },
        fin: { solo: true, k: 0.05, fine: 34, add: [limb(0, 0, 0, 0.18, -0.08, 0.02, 0.09, 0.07), ball(0.32, -0.16, 0.02, 0.22, 0.035, 0.13, 0, -0.35)], bump: (x, y, z) => x > 0.2 ? Math.sin(z * 60) * 0.007 : 0 }
      },
      walrus: {
        body: { o: [0, 0.8, 0], k: 0.14, fine: 44, add: [ball(0, 0.62, 0, 0.51, 0.46, 0.45), ball(0, 1.05, 0, 0.44, 0.5, 0.4), limb(0.2, 1.36, 0, 0.36, 1.26, 0.02, 0.15, 0.13)], tight: [ball(0, 0.33, 0, 0.5, 0.05, 0.445), limb(0, 1.45, 0.06, 0.2, 1.46, 0, 0.1, 0.09)], bump: (x, y, z) => y < 0.75 ? Math.sin(Math.atan2(x, z) * 13) * 0.014 * (0.75 - y) * 2 : 0, paint: [[1, (x, y) => y - 0.345], [1, (x, y, z) => Math.abs(y - 1.48) - 0.03]] },
        head: { o: [0, 1.45, 0.03], k: 0.1, fine: 42, fur: [140, 0.03, 0.01, 'down'], add: [ball(0, 1.6, 0.02, 0.32, 0.3, 0.31), ball(0, 1.42, 0.02, 0.3, 0.16, 0.28), ball(0.115, 1.5, 0.3, 0.145, 0.115, 0.12), limb(0, 1.6, 0.25, 0, 1.58, 0.36, 0.13, 0.08)], tight: [ball(0.13, 1.745, 0.27, 0.07, 0.03, 0.05)], bump: (x, y, z) => z < 0.1 ? Math.max(0, Math.sin(y * 48)) * 0.012 : 0, paint: [[1, ball(0.115, 1.49, 0.36, 0.15, 0.115, 0.1)]] },
        tusk: { solo: true, k: 0.03, fine: 30, add: [limb(0, 0, 0, 0, -0.18, 0.05, 0.042, 0.034), limb(0, -0.18, 0.05, 0, -0.36, 0.03, 0.034, 0.008)] },
        arm: { solo: true, k: 0.07, fine: 34, add: [limb(0, 0.02, 0, 0, -0.26, 0.02, 0.13, 0.1), ball(0, -0.46, 0.06, 0.085, 0.17, 0.13)], tight: [-1, 0, 1].map(i => limb(0, -0.58, 0.06 + i * 0.07, 0, -0.64, 0.07 + i * 0.085, 0.036, 0.02)), paint: [[1, (x, y) => -0.27 - y], [2, (x, y) => -0.32 - y]] }, foot: { solo: true, k: 0.05, fine: 26, add: [ball(0, 0, 0, 0.15, 0.085, 0.25), ...[-1, 0, 1].map(i => limb(i * 0.07, -0.02, 0.18, i * 0.11, -0.03, 0.3, 0.05, 0.035))] }
      },
      cactus: {
        body: { o: [0, 0.4, 0], k: 0.08, fine: 54, fur: [620, 0.055, 0.004, 'out'], add: [limb(0, 0.45, 0, 0, 1.62, 0, 0.27, 0.255), ball(0, 0.95, 0, 0.285, 0.45, 0.285)], bump: (x, y, z) => Math.cos(Math.atan2(z, x) * 12) * 0.024 * Math.min(1, (1.92 - y) * 4), paint: [[1, (x, y, z) => Math.cos(Math.atan2(z, x) * 12) * -1 + 0.72]] },
        arm: { solo: true, k: 0.06, fine: 42, fur: [200, 0.045, 0.004, 'out'], add: [limb(0, 0, 0, 0.34, 0, 0, 0.11, 0.115), limb(0.36, 0.02, 0, 0.36, 0.44, 0, 0.12, 0.105)], bump: (x, y, z) => x > 0.24 && y > 0.02 ? Math.cos(Math.atan2(z, x - 0.36) * 9) * 0.014 : 0, paint: [[1, (x, y, z) => Math.max(0.72 - Math.cos(Math.atan2(z, x - 0.36) * 9), 0.06 - y)]] },
        pot: { make: () => turned([[0, -0.2], [0.22, -0.2], [0.235, -0.18], [0.3, 0.14], [0.355, 0.145], [0.37, 0.16], [0.375, 0.25], [0.36, 0.27], [0.335, 0.265], [0.325, 0.22]]) }
      },
      'critter.meerkat': { ...CRITTER(0.36, 0.068, ROUND_EAR(0.055), [[2, within(ball(0.095, 1.045, 0.19, 0.06, 0.045, 0.09))], [1, within(ball(0, 0.94, 0.26, 0.13, 0.07, 0.14))]], 0.84), tail: { solo: true, o: [0, 0.28, -0.16], long: 1, k: 0.04, fine: 34, fur: [120, 0.05, 0.012, 'back'], add: [limb(0, 0.28, -0.14, 0, 0.1, -0.42, 0.05, 0.034), limb(0, 0.1, -0.42, 0, 0.05, -0.72, 0.034, 0.016)], paint: [[2, (x, y, z) => z + 0.6]] } },
      'critter.squirrel': { ...CRITTER(0.3, 0.085, PRONG(0.058, 0.23), [[1, within(ball(0, 0.92, 0.24, 0.15, 0.07, 0.14))]]), tail: PLUME([[1, (x, y, z) => -0.53 - z]]) },
      'critter.skunk': { ...CRITTER(0.34, 0.075, ROUND_EAR(0.05), [[1, (x, y, z) => Math.max(x - 0.035, 1.02 - y)]]), tail: PLUME([[1, (x, y, z) => Math.max(Math.abs(x) - 0.075, z + 0.3 + (y > 1 ? -0.1 : 0))], [1, (x, y) => 1.14 - y]]) },
      'critter.rat': { ...CRITTER(0.4, 0.074, { solo: true, k: 0.02, fine: 26, add: [ball(0, 0.09, 0, 0.122, 0.125, 0.026)], cut: [ball(0, 0.095, 0.03, 0.09, 0.092, 0.02)], paint: [[1, (x, y, z) => Math.max(hypot(x, y - 0.095) - 0.09, -z)]] }) },
      'critter.raccoon': { ...CRITTER(0.36, 0.076, ROUND_EAR(0.068), [MASK, [1, within(ball(0.1, 1.085, 0.17, 0.12, 0.06, 0.11))], [1, within(ball(0, 0.95, 0.3, 0.09, 0.075, 0.12))]]), tail: { solo: true, o: [0, 0.28, -0.18], k: 0.09, fine: 36, fur: [620, 0.12, 0.018, 'out'], add: [limb(0, 0.26, -0.18, 0, 0.42, -0.42, 0.075, 0.12), limb(0, 0.42, -0.42, 0, 0.86, -0.5, 0.125, 0.12), limb(0, 0.86, -0.5, 0, 1.02, -0.44, 0.11, 0.04)], paint: [[2, (x, y, z) => 0.05 - Math.sin((y - z * 0.6) * 33)]] } },
      owl: { ...BIRD({ add: [ball(0, 0, 0.02, 0.215, 0.215, 0.38), ball(0, 0.12, 0.36, 0.205, 0.195, 0.18), ball(0, -0.05, 0.12, 0.19, 0.19, 0.26)], tight: [limb(0.1, 0.27, 0.36, 0.16, 0.42, 0.32, 0.05, 0.01), limb(0.02, 0.18, 0.53, 0.17, 0.255, 0.47, 0.03, 0.02)], cut: [ball(0.095, 0.12, 0.6, 0.09, 0.09, 0.05)], paint: [[2, (x, y, z) => Math.max(Math.abs(hypot(x - 0.095, y - 0.13) - 0.115) - 0.012, 0.42 - z)], [1, (x, y, z) => Math.max(hypot(x - 0.095, y - 0.13) - 0.11, 0.42 - z)], [1, within(ball(0, -0.14, 0.12, 0.17, 0.15, 0.34))]] }, TAIL_OF(0.42, 7, 0.09, 0.2)), ...WINGS(0.8, 0.44) },
      'owl.parrot': { ...BIRD({ add: [ball(0, 0, 0, 0.18, 0.19, 0.36), ball(0, 0.1, 0.36, 0.155, 0.165, 0.16), limb(0, 0.02, 0.2, 0, 0.08, 0.34, 0.16, 0.15)], paint: [[1, within(ball(0.1, 0.1, 0.45, 0.075, 0.085, 0.08))]] }, TAIL_OF(0.85, 7, 0.085, 0.13)), ...WINGS(0.74, 0.4), beak: { o: [0, 0.1, 0.46], k: 0.04, fine: 34, add: [limb(0, 0.13, 0.47, 0, 0.08, 0.63, 0.078, 0.045), limb(0, 0.08, 0.63, 0, -0.03, 0.62, 0.045, 0.01)], tight: [limb(0, 0.02, 0.48, 0, 0.0, 0.55, 0.045, 0.025)], paint: [[2, (x, y) => y - 0.045]] } },
      'owl.pigeon': { ...BIRD({ add: [ball(0, 0, 0, 0.205, 0.205, 0.38), ball(0, 0.0, 0.18, 0.19, 0.19, 0.2), limb(0, 0.05, 0.25, 0, 0.25, 0.38, 0.16, 0.115), ball(0, 0.285, 0.41, 0.125, 0.12, 0.135)], paint: [[2, (x, y, z) => Math.max(Math.abs(y - 0.14 + (z - 0.3) * 0.4) - 0.075, 0.05 - z)], [3, (x, y, z) => Math.max(Math.abs(y - 0.02 + (z - 0.3) * 0.4) - 0.05, 0.12 - z)], [1, (x, y) => y + 0.06]] }, TAIL_OF(0.42, 7, 0.085, 0.13)), ...WINGS(0.7, 0.38) },
      'owl.vulture': { ...BIRD({ add: [ball(0, 0, 0, 0.215, 0.21, 0.42), limb(0, 0.06, 0.3, 0, 0.05, 0.36, 0.17, 0.12)] }, TAIL_OF(0.5, 7, 0.12, 0.24)), ...WINGS(0.95, 0.5, 1.25), ruff: { o: [0, 0.07, 0.34], k: 0.05, fine: 30, fur: [260, 0.09, 0.02, 'out'], add: [ball(0, 0.07, 0.34, 0.17, 0.14, 0.09)] }, head: { o: [0, 0.08, 0.36], k: 0.05, fine: 38, add: [limb(0, 0.07, 0.36, 0, 0.15, 0.52, 0.068, 0.06), ball(0, 0.19, 0.61, 0.095, 0.085, 0.12)], tight: [ball(0.055, 0.235, 0.66, 0.035, 0.018, 0.04)], bump: (x, y, z) => z < 0.52 ? Math.sin(z * 90) * 0.005 : 0 }, beak: { o: [0, 0.16, 0.7], k: 0.03, fine: 30, add: [limb(0, 0.17, 0.7, 0, 0.16, 0.82, 0.052, 0.036), limb(0, 0.16, 0.82, 0, 0.06, 0.88, 0.036, 0.007)] } },
      penguin: {
        body: { o: [0, 0.6, 0], k: 0.13, fine: 44, fur: [520, 0.06, 0.016, 'down'], add: [ball(0, 0.54, 0, 0.375, 0.47, 0.335), ball(0, 0.8, 0.01, 0.295, 0.3, 0.27), limb(0, 0.92, 0, 0, 1.1, 0.01, 0.245, 0.215), limb(0, 0.24, -0.25, 0, 0.1, -0.47, 0.1, 0.03), ball(0.16, 0.2, 0.06, 0.13, 0.13, 0.16)], paint: [[1, within(ball(0, 0.56, 0.3, 0.295, 0.53, 0.26))]] },
        head: { o: [0, 1.1, 0], k: 0.08, fine: 42, bare: [0.112, 1.278, 0.243, 0.1], fur: [360, 0.035, 0.012, 'back'], add: [ball(0, 1.25, 0.015, 0.262, 0.25, 0.255), ball(0.09, 1.2, 0.12, 0.13, 0.12, 0.12)], tight: [ball(0.115, 1.355, 0.215, 0.085, 0.03, 0.05, 0, 0.35)], paint: [[1, within(ball(0.115, 1.235, 0.21, 0.125, 0.115, 0.15))]] },
        beak: { o: [0, 1.2, 0.22], k: 0.03, fine: 34, add: [limb(0, 1.225, 0.23, 0, 1.2, 0.42, 0.076, 0.03), limb(0, 1.2, 0.42, 0, 1.165, 0.465, 0.028, 0.008)], tight: [limb(0, 1.165, 0.24, 0, 1.155, 0.4, 0.05, 0.018)], cut: [slab(0, 1.18, 0.4, 0.12, 0.004, 0.16, 0.003)], paint: [[1, (x, y) => y - 1.172]] },
        wing: { solo: true, k: 0.05, fine: 36, fur: [150, 0.05, 0.014, 'down'], add: [limb(0, 0.01, 0, 0, -0.1, 0, 0.075, 0.07), ball(0, -0.3, 0, 0.05, 0.31, 0.14)], bump: (x, y, z) => z < -0.04 ? Math.sin(y * 70) * 0.006 : 0 },
        foot: { solo: true, k: 0.035, fine: 34, add: [ball(0, 0, -0.03, 0.09, 0.05, 0.11), ...[-0.42, 0, 0.42].map(a => limb(0, 0, 0, Math.sin(a) * 0.2, -0.016, Math.cos(a) * 0.21, 0.046, 0.026)), ball(0, -0.02, 0.09, 0.1, 0.018, 0.1)] }
      },
      bin: { body: { o: [0, 0.52, 0.32], k: 0.03, fine: 46, add: [slab(0, 0.52, 0.32, 0.35, 0.5, 0.38, 0.06, 0.09)], tight: [slab(0, 0.98, 0.32, 0.4, 0.055, 0.43, 0.03)], bump: (x, y, z) => Math.abs(y - 0.45) < 0.36 && (x > 0.25 || z < 0.05) ? Math.max(0, Math.sin((x > 0.25 ? z : x) * 42)) * 0.018 : 0, paint: [[1, (x, y) => 0.935 - y]] }, lid: { o: [0, 0, 0], k: 0.05, fine: 44, add: [slab(0, 0.035, 0.42, 0.4, 0.05, 0.45, 0.045), ball(0, 0.06, 0.42, 0.33, 0.07, 0.36)], tight: [limb(0, 0.05, 0.88, 0.22, 0.05, 0.88, 0.035)], bump: (x, y) => y > 0.05 && x > 0.05 && x < 0.32 ? Math.max(0, Math.sin(x * 48)) * 0.012 : 0 } },
      meter: { body: { o: [0, 1.3, 0], k: 0.04, fine: 46, add: [slab(0, 1.27, 0, 0.26, 0.23, 0.15, 0.06), limb(0, 1.5, -0.03, 0, 1.5, 0.03, 0.262, 0.262)], cut: [slab(0, 1.9, 0.27, 0.6, 0.9, 0.1, 0.03), slab(0, 1.9, -0.27, 0.6, 0.9, 0.1, 0.03)], tight: [slab(0, 1.05, 0, 0.29, 0.035, 0.18, 0.02), slab(0, 1.58, 0.15, 0.19, 0.1, 0.03, 0.02)], paint: [[1, (x, y) => y - 1.085]] } },
      snake: { head: { o: [0, 0, 0], long: 1, k: 0.05, fine: 44, add: [ball(0, 0.03, 0, 0.125, 0.075, 0.13), ball(0.075, 0.02, -0.04, 0.07, 0.062, 0.09), limb(0, 0.035, 0.08, 0, 0.02, 0.2, 0.08, 0.055)], tight: [limb(0.055, 0.105, -0.02, 0.07, 0.1, 0.1, 0.026, 0.02), ball(0.03, 0.045, 0.24, 0.012)], paint: [[1, (x, y) => y - 0.0], [2, (x, y, z) => Math.max(0.35 - Math.cos(x * 55), 0.07 - y)]] }, jaw: { o: [0, 0, 0], long: 1, k: 0.04, fine: 30, add: [limb(0, -0.015, -0.02, 0, -0.01, 0.2, 0.075, 0.045)], cut: [slab(0, 0.06, 0.1, 0.2, 0.06, 0.3, 0.01)] } },
      // The giants
      mammoth: {
        body: { o: [0, 2.7, 0], long: 1, k: 0.6, fine: 46, fur: [3400, 0.62, 0.075, 'down'], add: [ball(0, 2.65, -0.5, 1.3, 1.2, 1.9), ball(0, 3.45, 0.5, 0.95, 0.95, 1.05), ball(0, 2.55, -1.6, 1.08, 1.15, 0.95), limb(0, 3.2, 1, 0, 3.3, 1.75, 0.98, 0.78), ball(0.75, 2.2, 1.1, 0.5, 0.75, 0.6), ball(0.72, 2.1, -1.3, 0.52, 0.8, 0.65)], paint: [[1, (x, y) => y - 2.05 - Math.sin(x * 9) * 0.1]] },
        head: { o: [0, 3.4, 2], k: 0.3, fine: 46, bare: [0.5, 3.62, 2.56, 0.3], fur: [1500, 0.36, 0.045, 'down'], add: [ball(0, 3.4, 2, 0.78, 0.86, 0.74), ball(0, 4.02, 1.9, 0.52, 0.55, 0.5), limb(0, 3.2, 2.45, 0, 2.95, 2.82, 0.44, 0.35), limb(0.36, 2.98, 2.35, 0.48, 2.82, 2.6, 0.26, 0.21)], tight: [ball(0.46, 3.74, 2.6, 0.26, 0.1, 0.18)], paint: [[1, ball(0, 4.2, 1.85, 0.62, 0.42, 0.62)]] },
        leg: { solo: true, k: 0.18, fine: 34, only: 0, fur: [520, 0.34, 0.045, 'down'], add: [limb(0, 0.1, 0, 0, -0.85, 0.02, 0.55, 0.42), limb(0, -0.85, 0.02, 0, -1.6, 0.03, 0.42, 0.42), ball(0, -1.72, 0.06, 0.48, 0.18, 0.5)], paint: [[2, (x, y) => y + 1.62]] },
        ear: { solo: true, k: 0.12, fine: 34, fur: [260, 0.2, 0.035, 'down'], add: [ball(0.18, -0.22, -0.05, 0.34, 0.56, 0.1), limb(0, 0.05, 0, 0.12, 0, 0, 0.16, 0.12)] }
      },
      yeti: {
        body: { o: [0, 2.6, 0], k: 0.45, fine: 48, fur: [3200, 0.42, 0.055, 'down'], add: [ball(0, 2.5, 0, 0.95, 1.05, 0.78), ball(0, 3.05, 0, 1.05, 0.75, 0.78), ball(0.42, 3.05, 0.42, 0.45, 0.42, 0.36), ball(0, 2.1, 0.18, 0.8, 0.65, 0.7), ball(0.95, 3.4, 0.05, 0.42, 0.42, 0.42), limb(0, 3.5, 0, 0, 3.95, 0.12, 0.5, 0.42), ball(0.42, 1.6, 0, 0.45, 0.45, 0.45)], paint: [[1, within(ball(0, 2.6, 0.75, 0.55, 0.85, 0.5))]] },
        head: { o: [0, 3.9, 0.15], k: 0.22, fine: 50, bare: [0.2, 4.1, 0.78, 0.3], fur: [1300, 0.24, 0.035, 'back'], add: [ball(0, 4.15, 0.16, 0.66, 0.64, 0.6), ball(0, 3.92, 0.48, 0.42, 0.34, 0.36), ball(0.3, 3.95, 0.3, 0.28, 0.32, 0.28)], tight: [limb(0, 4.31, 0.74, 0.34, 4.27, 0.6, 0.12, 0.1), ball(0, 4.06, 0.86, 0.13, 0.09, 0.08), ball(0.55, 4.12, 0.1, 0.09, 0.16, 0.12)], cut: [ball(0.2, 4.15, 0.84, 0.12, 0.09, 0.09)], paint: [[1, within(ball(0, 4.0, 0.8, 0.46, 0.36, 0.42))]] },
        jaw: { o: [0, 3.82, 0.4], k: 0.12, fine: 32, fur: [240, 0.28, 0.03, 'down'], add: [limb(0, 3.7, 0.62, 0.24, 3.72, 0.5, 0.15, 0.14)], paint: [[1, (x, y) => 3.75 - y]] },
        horn: { solo: true, k: 0.08, fine: 36, add: [limb(0, -0.05, 0, 0.22, 0.25, 0, 0.17, 0.13), limb(0.22, 0.25, 0, 0.24, 0.6, 0.05, 0.13, 0.08), limb(0.24, 0.6, 0.05, 0.1, 0.9, 0.12, 0.08, 0.015)], bump: (x, y) => Math.max(0, Math.sin(y * 42)) * 0.018 },
        arm: { solo: true, k: 0.2, fine: 32, fur: [640, 0.34, 0.045, 'down'], add: [limb(0, 0, 0, 0, -1.25, 0, 0.42, 0.33), ball(0, -0.45, 0.06, 0.38, 0.45, 0.36)] },
        fore: { solo: true, k: 0.16, fine: 40, fur: [420, 0.36, 0.045, 'down'], add: [limb(0, 0, 0, 0, -0.75, 0.05, 0.37, 0.34), limb(0, -0.75, 0.05, 0, -1.25, 0.08, 0.34, 0.24)] },
        hand: { solo: true, k: 0.09, fine: 40, add: [ball(0, -0.08, 0.04, 0.27, 0.28, 0.17), ...[-0.2, -0.07, 0.07, 0.2].flatMap(x => [limb(x, -0.24, 0.05, x * 1.15, -0.5, 0.12, 0.085, 0.075), limb(x * 1.15, -0.5, 0.12, x * 1.1, -0.68, 0.26, 0.075, 0.055)]), limb(-0.22, -0.02, 0.1, -0.3, -0.24, 0.26, 0.085, 0.06)] },
        leg: { solo: true, k: 0.18, fine: 34, fur: [620, 0.34, 0.045, 'down'], add: [limb(0, 0.1, 0, 0, -0.7, 0.08, 0.5, 0.38), limb(0, -0.7, 0.08, 0, -1.3, 0, 0.38, 0.32)] }, foot: { solo: true, k: 0.1, fine: 34, add: [ball(0, 0, 0, 0.32, 0.2, 0.52), ...[-0.24, -0.08, 0.08, 0.24].map(x => ball(x, -0.03, 0.52 - Math.abs(x) * 0.4, 0.105, 0.105, 0.15))] }
      },
      narwhal: {
        body: { o: [0, 0.95, 0], long: 1, k: 0.5, fine: 80, add: [ball(0, 0.95, 0.5, 1.02, 0.95, 2.1), ball(0, 1.05, 2.25, 0.82, 0.8, 0.88), ball(0, 1.32, 2.55, 0.55, 0.5, 0.6), limb(0, 0.95, -1, 0, 0.98, -2.9, 0.72, 0.2)], tight: [limb(0, 1.86, 0.4, 0, 1.6, -1.2, 0.13, 0.06), limb(0, 0.76, 3.08, 0.5, 0.86, 2.75, 0.1, 0.06)], paint: [[3, (x, y, z) => Math.max(Math.abs(y - 0.84 - x * x * 0.35) - 0.05, 2.35 - z)], [1, (x, y, z) => y - 0.72 - Math.sin(z * 3.1) * 0.05], [2, (x, y, z) => 0.62 - Math.sin(x * 9 + z * 2) * Math.sin(z * 6.5 + y) - Math.sin(x * 21 + z * 17) * 0.25 + Math.max(0, 1.2 - y)]] },
        fin: { solo: true, k: 0.16, fine: 38, add: [limb(0, 0, 0, 0.35, -0.12, -0.05, 0.22, 0.17), ball(0.62, -0.24, -0.18, 0.42, 0.075, 0.27, 0, -0.3)] },
        fluke: { solo: true, k: 0.16, fine: 40, add: [limb(0, 0, 0.1, 0.3, 0, -0.1, 0.16, 0.13), limb(0.3, 0, -0.1, 0.95, 0, -0.5, 0.13, 0.03), ball(0.45, 0, -0.3, 0.45, 0.06, 0.26)] },
        tusk: { solo: true, long: 1, k: 0.02, fine: 110, add: [limb(0, 0, 0, 0, 0, 3, 0.14, 0.012)], bump: (x, y, z) => Math.sin(Math.atan2(y, x) * 2 + z * 17) * 0.016 * (1 - z / 3.3), paint: [[1, (x, y, z) => Math.sin(Math.atan2(y, x) * 2 + z * 17) + 0.55]] }
      },
      ram: {
        body: { o: [0, 2.2, 0], k: 0.3, fine: 52, add: [ball(0, 2.4, 0, 0.98, 0.98, 0.76), ball(0, 2.9, 0, 0.85, 0.5, 0.65), limb(0.6, 3.05, 0, 0.95, 2.95, 0.03, 0.4, 0.34), limb(0, 1.9, 0, 0, 1.1, 0, 0.86, 0.9)], cut: [slab(0, 0.2, 0, 2, 0.62, 2, 0.02)], tight: [limb(0.1, 2.75, 0.68, 0.5, 3.1, 0.45, 0.1, 0.13), limb(0.42, 1.55, 0.74, 0.66, 1.62, 0.6, 0.09, 0.08)], bump: (x, y, z) => (y < 1.9 ? Math.sin(Math.atan2(x, z) * 9) * 0.035 * (1.9 - y) : 0) + Math.max(0, Math.sin(y * 13 + x * 3) - 0.75) * 0.03 },
        head: { o: [0, 3.72, 0.35], k: 0.14, fine: 48, bare: [0.21, 3.85, 0.76, 0.18], fur: [500, 0.09, 0.018, 'back'], add: [ball(0, 3.78, 0.33, 0.42, 0.44, 0.44), limb(0, 3.7, 0.6, 0, 3.52, 1.02, 0.31, 0.2), ball(0.2, 3.62, 0.5, 0.2, 0.2, 0.22)], tight: [ball(0.2, 3.94, 0.68, 0.17, 0.06, 0.1), ball(0.07, 3.56, 1.16, 0.1, 0.085, 0.09)], cut: [ball(0.085, 3.585, 1.25, 0.03, 0.022, 0.04)], paint: [[1, within(ball(0, 3.48, 1.12, 0.3, 0.17, 0.25))]] },
        ear: { solo: true, k: 0.05, fine: 28, fur: [90, 0.07, 0.018, 'out'], add: [ball(0.2, -0.03, 0, 0.22, 0.09, 0.05, 0, -0.25), limb(0, 0, 0, 0.1, 0, 0, 0.06, 0.07)] },
        wool: { solo: true, k: 0.06, fine: 20, fur: [170, 0.5, 0.16, 'out'], bump: (x, y, z) => (Math.sin(x * 9) * Math.sin(y * 8 + 1) + Math.sin(z * 9 + y * 4)) * 0.06, add: [ball(0, 0, 0, 0.86)] },
        arm: { solo: true, k: 0.16, fine: 34, add: [limb(0, 0, 0, 0, -0.75, 0, 0.36, 0.3), limb(0, -0.75, 0, 0, -1.3, 0.02, 0.3, 0.27)], bump: (x, y) => Math.max(0, Math.sin(y * 19) - 0.3) * 0.03 }, hand: { solo: true, k: 0.05, fine: 34, add: [ball(0, 0.02, 0, 0.19, 0.2, 0.13), limb(-0.16, 0.05, 0.05, -0.2, -0.1, 0.17, 0.055, 0.045)] },
        leg: { solo: true, k: 0.12, fine: 28, add: [limb(0, 0.05, 0, 0, -0.95, 0, 0.27, 0.22)], bump: (x, y) => Math.max(0, Math.sin(y * 22)) * 0.012 }, shoe: { solo: true, k: 0.07, fine: 32, add: [ball(0, 0, 0, 0.19, 0.12, 0.22), ball(0, -0.03, 0.2, 0.18, 0.1, 0.22)], tight: [slab(0, -0.12, 0.09, 0.19, 0.03, 0.4, 0.03)], paint: [[1, (x, y) => y + 0.09]] }
      }
    };
    CLAY.eye = { lid: { make: () => {                         // a cap over the top of the eye, turned in at the edge
      const out = [], N = 20, ring = (i, j) => { const a = i / N * TAU, [w, y, u, v] = [[0, 1.16, 0, 1], [0.6, 0.99, 0.52, 0.85], [0.99, 0.6, 0.85, 0.52], [1.14, 0.27, 0.98, 0.18], [1.15, 0.19, 0.9, -0.4], [1.1, 0.14, 0.3, -0.95], [0.9, 0.16, 0, -1]][j]; return [Math.cos(a) * w, y, Math.sin(a) * w, Math.cos(a) * u, v, Math.sin(a) * u]; };
      for (let j = 0; j < 6; j++) for (let i = 0; i < N; i++) { const a = ring(i, j), b = ring(i + 1, j), c = ring(i + 1, j + 1), d = ring(i, j + 1); out.push(...a, ...b, ...c, ...a, ...c, ...d); }
      return [new Float32Array(out)];
    } } };
    const HEAVY = /^(mammoth|yeti|narwhal|ram|eye)$/;
    function halve(flat, axis, at) {                         // cuts a skin in two, for the lightsaber
      const out = [[], []], mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
      for (let i = 0; i < flat.length; i += 18) {
        const t = [0, 6, 12].map(o => Array.from(flat.subarray(i + o, i + o + 6))), v = t.map(p => p[axis] - at), n = v.filter(q => q < 0).length;
        if (!n || n === 3) { out[n ? 0 : 1].push(...t[0], ...t[1], ...t[2]); continue; }
        const j = v.findIndex(q => q < 0 === (n === 1)), k = (j + 1) % 3, l = (j + 2) % 3, b = mix(t[j], t[k], v[j] / (v[j] - v[k])), c = mix(t[j], t[l], v[j] / (v[j] - v[l]));
        out[n === 1 ? 0 : 1].push(...t[j], ...b, ...c); out[n === 1 ? 1 : 0].push(...b, ...t[k], ...t[l], ...b, ...t[l], ...c);
      }
      return out.map(l => new Float32Array(l));
    }
    // How finely each level is made, the fewest cells it may have, and its fur: how much of it, how long and how wide
    const LEVEL = { close: [1, 0, 1, 1, 1], half: [0.66, 16, 0.5, 1.04, 1.7], plain: [0.44, 13, 1 / 8, 1.1, 2.8], tiny: [0.21, 8, 1 / 32, 1.2, 5] };
    function* sculpt(name, level) {
      const made = {};
      for (const part in CLAY[name]) {
        const M = CLAY[name][part], [fine, least, many, long, wide] = LEVEL[level], fur = M.fur && [Math.floor(M.fur[0] * many), M.fur[1] * long, M.fur[2] * wide, M.fur[3]], skin = M.make ? M.make() : yield* carve(level === 'close' ? M : { ...M, fine: Math.max(least, (M.fine || 36) * fine), fur }); yield;
        const pack = function* (list) { const out = []; for (let g = 0; g < list.length; g++) { const f = list[g]; out[g] = f && f.length ? indexed(f, true) : null; yield; } return out; };
        if (part === 'body' && !HEAVY.test(name)) { const o = M.o, two = []; for (let g = 0; g < skin.length; g++) { const f = skin[g]; two[g] = f && f.length ? name === 'penguin' ? halve(f, 1, 0.64 - o[1]) : halve(f, 2, -o[2]) : []; yield; } made.low = yield* pack(two.map(t => t[0])); made.top = yield* pack(two.map(t => t[1])); } else made[part] = yield* pack(skin);
        yield;
      }
      return made;
    }
    return { CLAY, HEAVY, sculpt };
  }
  const { CLAY, HEAVY, sculpt } = pottery(hypot, TAU, rngOf, indexed);
  const kin = T => T.body === 'critter' ? 'critter.' + T.skin : T.body === 'owl' ? T.skin ? 'owl.' + T.skin : T.noun === 'Parrot' || T.id === 'parrot' ? 'owl.parrot' : 'owl' : T.body;
  // Each kind of body on this map has a plain set of parts, made while it loads. Three more are made as you play: one for far off, one for a few metres away and one for close up
  const MANY = /wool|bead|wart|lid/, models = {};
  const wanted = () => ['eye', ...new Set(Object.values(TYPES).map(kin))].filter(k => CLAY[k]);
  // Onto the graphics card
  function cast(name, kind, made, set = {}, last = true) {  // last: false while there are more parts to come
    const send = (type, data) => { const b = gl.createBuffer(); gl.bindBuffer(type, b); gl.bufferData(type, data, gl.STATIC_DRAW); return b; };
    for (const part in made) set[part] = made[part].map((m, g) => { if (!m || !m.list.length) return null; gl.bindVertexArray(null); const mesh = { vbo: send(gl.ARRAY_BUFFER, m.corners), ibo: send(gl.ELEMENT_ARRAY_BUFFER, m.list), count: m.list.length, closed: false }, b = R.moving[`${name}~${kind}~${part}${g}`] = new Batch(mesh, MANY.test(part) ? 600 : HEAVY.test(name) ? 40 : 260); b.mesh = mesh; return b; });
    gl.bindVertexArray(null); if (!last) return;
    const all = models[name] ||= {}; all[kind] = set;
    for (const [a, b] of [['close', 'plain'], ['half', 'plain'], ['plain', 'tiny']]) for (const part in all[a] || {}) all[a][part].forEach((x, g) => { const y = all[b]?.[part]?.[g]; if (x && y && !x.dim) x.shadeWith(y); });
    gl.bindVertexArray(null);
  }
  function uncast(name) {
    for (const k in R.moving) if (k.startsWith(name + '~')) { const b = R.moving[k]; for (const v of [b.mesh.vbo, b.mesh.ibo, b.buf]) gl.deleteBuffer(v); gl.deleteVertexArray(b.vao); if (b.dim) gl.deleteVertexArray(b.dim.vao); delete R.moving[k]; }
    delete models[name]; if (bench?.name === name) bench = null;
  }
  // The detailed ones are made on a background thread, starting with whatever's closest, so the game only has to hand them to the
  // graphics card. If the browser won't allow that, they're made here instead, a few milliseconds a frame
  let bench = null, potter;
  function hire() {
    const quitting = () => { potter?.terminate(); potter = null; if (bench && !bench.made) bench = null; };
    try {
      potter = new Worker(URL.createObjectURL(new Blob([`'use strict';
        const { sculpt } = (${pottery})(${hypot}, ${TAU}, ${rngOf}, ${indexed});
        onmessage = ({ data: { name, level, id } }) => {
          const work = sculpt(name, level), send = []; let step; while (!(step = work.next()).done);
          for (const part of Object.values(step.value)) for (const m of part) if (m) { m.corners = m.corners.slice(); m.list = m.list.slice(); send.push(m.corners.buffer, m.list.buffer); }
          postMessage({ id, made: step.value }, send);
        };`], { type: 'text/javascript' })));
      potter.onmessage = ({ data }) => { if (bench?.id === data.id) finished(data.made); };       // not if the map has changed since
      potter.onerror = e => { e.preventDefault(); quitting(); };
      potter.quitting = quitting;
    } catch { potter = null; }
  }
  const finished = made => { bench.made = made; bench.left = Object.keys(made); bench.set = {}; };
  let jobs = 0;
  function refine() {
    if (!W || mode === 'menu' || mode === 'loading') return;
    if (!bench || !models[bench.name]) {
      const all = wanted().filter(k => models[k]), kind = ['tiny', 'plain', 'half', 'close'].find(l => all.some(k => !models[k][l])) || 'close', todo = all.filter(k => !models[k][kind]); if (!todo.length) return;
      let name = todo[0], least = 1e9; for (const f of foes) { const k = kin(TYPES[f.type]), d = hypot(f.x - me.x, f.z - me.z); if (d < least && todo.includes(k)) { least = d; name = k; } }
      if (potter === undefined) hire();
      bench = { name, kind, id: ++jobs, from: performance.now() }; if (potter) potter.postMessage({ name, level: kind, id: jobs }); else bench.work = sculpt(name, kind);
    }
    const until = performance.now() + (mode === 'playing' ? 1.5 : 12); let step;
    if (bench.made) {                                      // finished: onto the graphics card, one part a frame while you play, as several at once can be felt
      do { const part = bench.left.pop(), last = !bench.left.length; cast(bench.name, bench.kind, { [part]: bench.made[part] }, bench.set, last); if (last) { bench = null; return; } } while (mode !== 'playing' && performance.now() < until);
      return;
    }
    if (!bench.work) { if (performance.now() - bench.from > 20000) potter?.quitting(); return; }       // never answered: do it here
    do step = bench.work.next(); while (!step.done && performance.now() < until);
    if (step.done) finished(step.value);
  }

  /* ================= Drawing ================= */
  const ORANGE = [1, 0.55, 0.16];

  // What each kind of body is covered in
  const FUR = -8, COATS = { penguin: FUR, bear: FUR, fox: FUR, wolf: FUR, hare: FUR, critter: FUR, cat: FUR, owl: FUR, walrus: -2.1, mammoth: FUR, yeti: FUR, ram: -7, snake: -17, gator: -17, dillo: -17, turtle: -17, frog: -2.1, seal: -2.1, narwhal: 0, crab: -2.1, scorpion: -2.1, bin: -6, cone: -6, meter: -4, robot: -4 };
  const GLINT = trs(0.32, 0.42, 0.72, 0, 0, 0, 0.3), HEADY = /^(head|jaw|ear|sharp|beak|tusk|horn)$/, TEETH = [1, 0.98, 0.9], GOLD = [1, 0.78, 0.22], dim = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
  /* The tools for putting one together.
     put: a plain shape. clay: a sculpted part, with a colour for each number it's painted in ([r, g, b, surface]).
     eye: an eyeball with a pupil, a glint and a heavy lid. rope: a smooth, tapering line through some points. crown: for bosses */
  function dressed(M, q, L, T, turn = m => m, blush = 0.7) {
    const hurt = (q.hurt || 0) * blush, near = L !== R.simple, hide = T.skin === 'drone' ? -6 : COATS[T.body] || 0, [ex, ey, ez, zoom] = Batch.eye, big = hypot(M[0], M[1], M[2]);
    // kit: the set of parts for how far off it is. many: one step plainer, for small parts there are lots of
    const mine = models[kin(T)] || {}, away = hypot(M[12] - ex, M[13] - ey, M[14] - ez) * zoom / Math.max(0.8, big) / (T.roam ? 3 : 1), close = near && away < 9 && q.lead !== false, far = away > 12 || !near, kit = close && (away < 5 ? mine.close || mine.half : mine.half || mine.close) || far && mine.tiny || mine.plain || mine.tiny || {}, many = close && away < 5 ? kit : close && mine.plain || mine.tiny || kit, lids = away > 24 ? null : close && models.eye?.close || models.eye?.plain;
    const add = (b, m, c, e) => b.add(m, lerp(c[0], 1, hurt), lerp(c[1], 0.35, hurt), lerp(c[2], 0.3, hurt), e);
    const put = (mesh, m, c, e = 0) => {
      const W0 = mul(M, turn(m, mesh)); if (!near) { add(L[mesh], W0, c, e); return; }
      const dark = c[0] + c[1] + c[2] < 0.3, skin = !e && (c === T.coat || c === T.belly || hide <= -4 && hide >= -6);
      add(L[mesh === 'box' ? 'soft' : mesh], W0, c, e || (c === T.scarf && mesh !== 'cone' && hide !== -4 && hide !== -6 ? -7 : skin && !dark ? hide : dark ? -2.1 : 0));
    };
    const clay = (part, m, ...cols) => { const set = (part === 'wart' ? mine.tiny || kit : part === 'wool' ? close && away < 5 && mine.half || mine.tiny || kit : MANY.test(part) ? many : kit)[part]; if (!set) return; const W0 = mul(M, turn(m, part)); for (let i = 0; i < set.length; i++) if (set[i]) { const c = cols[i] || cols[0]; add(set[i], W0, c, c[3] ?? hide); } };
    const eye = (x, y, z, r, c, { e = 0, slit = 0, tilt = 0.45, lid = dim(T.coat, 0.82), ball = null, look = 0.35, frame = null, shut = 0.1 } = {}) => {
      const s = Math.sign(x) || 1, P = trs(x, y, z, s * look, 0, 0, r), B = frame ? mul(frame, P) : P, W0 = mul(M, turn(B, 'eye'));
      add(L.sphere, W0, ball || c, ball || !near ? 0 : e || -2.1); if (ball) add(L.sphere, mul(W0, trs(-s * 0.12, 0, 0.42, 0, 0, 0, 0.62)), c, near ? e || -2.1 : e);
      const k = ball ? 0.36 : 0.52, d = ball ? 0.74 : 0.6; add(L.sphere, mul(W0, trs(ball ? -s * 0.12 : 0, 0, d, 0, 0, 0, slit > 0 ? k * 0.42 : k, slit < 0 ? k * 0.5 : k * 1.1, 0.42)), [0.01, 0.01, 0.015], near ? -2.1 : 0);
      if (close) add(L.sphereFar, mul(W0, GLINT), [1, 1, 1], 1);
      if (lids && lid) add(lids.lid[0], mul(W0, trs(0, 0, 0, 0, shut, s * tilt)), lid, lid[3] ?? (hide === -7 ? 0 : hide));
    };
    const rope = (pts, wide, c, e, step) => { for (let i = 0; i < pts.length; i++) { const r = wide(i / (pts.length - 1)), k = step ? step(i) : c; put('sphere', trs(...pts[i], 0, 0, 0, r), k, e); if (i) { const v = wide((i - 0.5) / (pts.length - 1)); put('cyl', between(pts[i - 1], pts[i], v), k, e); } } };
    const crown = (y, z, w) => {
      put('cyl', trs(0, y, z, 0, 0, 0, w, 0.08, w), GOLD, -4); if (near) for (const h of [-0.04, 0.04]) put('torus', trs(0, y + h, z, 0, 0, 0, w, w * 0.9, w), GOLD, -4);
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, x = Math.sin(a), v = Math.cos(a); put('cone', trs(x * w * 0.86, y + 0.1, z + v * w * 0.86, 0, 0, 0, 0.045, 0.14, 0.045), GOLD, near ? -4 : 0.25); if (near) { put('sphere', trs(x * w * 0.86, y + 0.175, z + v * w * 0.86, 0, 0, 0, 0.022), GOLD, 0.3); put('sphere', trs(x * w * 0.98, y, z + v * w * 0.98, 0, 0, 0, 0.026), i % 2 ? [0.1, 0.35, 1] : [0.95, 0.08, 0.15], 0.35); } }
    };
    return { put, clay, eye, rope, crown, near, close, hide };
  }
  // Sticks of dynamite: x, y, z of each one, with caps, a fuse and tape
  const sticks = (put, near, list, w, h, tilt = 0) => { for (const [x, y, z] of list) { put('cyl', trs(x, y, z, 0, tilt, 0, w, h, w), [0.85, 0.12, 0.1], 0.2); if (near) { for (const k of [-1, 1]) put('cyl', mul(trs(x, y, z, 0, tilt), trs(0, k * h * 0.47, 0, 0, 0, 0, w * 1.05, h * 0.07, w * 1.05)), [0.85, 0.75, 0.5], -7); put('cylFar', mul(trs(x, y, z, 0, tilt), trs(0, h * 0.58, 0, 0, 0.5, 0.3, 0.006, h * 0.2, 0.006)), [0.9, 0.85, 0.7]); } } };

  // How each body fights up close. lunge: metres forward. rear, dip: lean drawing back, then striking (radians, down is +).
  // head: the parts that move with it, turning about [y, z]; nod: how far, drawing back then striking. claws: how much it uses its front paws
  const FIGHT = {
    penguin: { lunge: 0.35, rear: -0.22, dip: 0.3, neck: [1, 0], head: m => m[13] > 1.1, nod: [-0.25, 0.5] }, bear: { lunge: 0.35, rear: -0.42, dip: -0.16, neck: [1.1, 0.85], head: m => m[14] > 0.95 && m[13] > 0.9, nod: [0.1, 0.35], claws: 1 },
    fox: { lunge: 0.35, rear: -0.12, dip: 0.05, neck: [0.85, 0.35], head: m => m[14] > 0.42 && m[13] > 0.85 && Math.abs(m[12]) < 0.19, nod: [-0.3, 0.35], claws: 0.3 }, wolf: { lunge: 0.5, rear: -0.15, dip: 0.06, neck: [0.9, 0.4], head: m => m[14] > 0.45 && m[13] > 0.85, nod: [-0.4, 0.3], claws: 0.35 },
    cat: { lunge: 0.4, rear: -0.45, dip: -0.12, neck: [0.85, 0.5], head: m => m[14] > 0.6 && m[13] > 0.82, nod: [0.15, 0.3], claws: 1 }, hare: { lunge: 0.2, rear: -0.1, dip: 0.14 }, snowman: { lunge: 0.2, rear: -0.14, dip: 0.24 }, crab: { lunge: 0.3, rear: -0.14, dip: 0.06 },
    seal: { lunge: 0.4, rear: -0.25, dip: 0.08, neck: [0.75, 0.1], head: m => m[14] > 0.2 && m[13] > 0.85, nod: [-0.35, 0.4] }, snake: { lunge: 0.1, rear: 0, dip: 0 }, dillo: { lunge: 0.45, rear: 0.12, dip: -0.16, neck: [0.42, 0.4], head: m => m[14] > 0.5 && m[13] > 0.3, nod: [0.45, -0.4] },
    scorpion: { lunge: 0.2, rear: 0.08, dip: -0.06, neck: [0.6, -0.75], head: m => m[13] > 0.62 && m[14] < 0.15 && Math.abs(m[12]) < 0.05, nod: [-0.3, 0.6] }, critter: { lunge: 0.4, rear: -0.18, dip: 0.24, neck: [0.8, 0], head: m => m[13] > 0.87 && m[14] > -0.05, nod: [-0.2, 0.35] },
    bin: { lunge: 0.4, rear: -0.3, dip: 0.34 }, meter: { lunge: 0.25, rear: -0.16, dip: 0.34 }, frog: { lunge: 0.1, rear: -0.25, dip: 0.08 }, gator: { lunge: 0.5, rear: -0.1, dip: 0.04 }, turtle: { lunge: 0.15, rear: 0, dip: 0 }
  };
  const throws = T => T.moves.includes('throw');
  // Where an animal is in its attack, throw or reload, each from 0 to 1. wind: drawn back. hit: striking or just thrown. dip: stooping for more. fresh: how much of the next one it has
  function motion(q) {
    const a = q.atk || 0, p = q.load > 0 ? 1 - q.load / q.loadFor : 1, cock = q.wind > 0 ? span(0.55 - q.wind, 0, 0.3) : 0;
    return { p, cock, wind: a > 0 ? there(a, 0, 0.12, 0.15, 0.21) : 0, hit: a > 0 ? there(a, 0.13, 0.19, 0.28, BLOW_END) : 0, flung: p < 1 ? 1 - span(p, 0.03, 0.2) : 0, dip: p < 1 ? there(p, 0.16, 0.36, 0.48, 0.7) : 0, fresh: p < 1 ? span(p, 0.4, 0.62) : 1 };
  }
  // The same, as a lean for the whole body and a turn for the head
  function stance(M, T, q, V) {
    const F = FIGHT[T.body]; if (!F || q.part) return [M, null];
    const back = Math.max(V.wind, throws(T) ? V.cock : 0), go = Math.max(V.hit, throws(T) ? V.flung * 0.8 : 0), upright = ['penguin', 'critter', 'meter', 'snowman'].includes(T.body), z = T.nose > 0.8 && !upright ? -0.4 : 0;
    const lean = back * F.rear + go * F.dip + (throws(T) ? V.dip * (upright ? 0.5 : 0.12) : 0), N = F.neck, nod = N ? back * F.nod[0] + go * F.nod[1] : 0;
    return [lean || V.hit || V.wind ? mul(M, mul(trs(0, 0, z + V.hit * F.lunge - V.wind * 0.08, 0, lean), trs(0, 0, -z))) : M, nod ? mul(trs(0, N[0], N[1], 0, nod), trs(0, -N[0], -N[1] + V.hit * 0.08)) : null, F];
  }

  // Four legs or wings. A lightsaber cuts these into front ('top') and back ('low') halves.
  function drawBeast(M, q, L) {
    const T = TYPES[q.type], part = q.part || 'all', A = T.coat, B = T.belly, C = T.scarf, D = dim(A, 0.55), DARK = [0.05, 0.05, 0.07], PINK = [0.85, 0.5, 0.52, -2.1];
    const V = motion(q), { p: lp, wind, hit, cock, flung, dip, fresh } = V, whole = part === 'all', leap = whole && q.air > 0 && T.body !== 'owl', jaw = Math.max(wind, leap ? 0.8 : 0), [M1, J, F] = stance(M, T, q, V); M = M1;
    const tools = dressed(M, q, L, T, (m, name) => J && (HEADY.test(name) || F.head(m)) ? mul(J, m) : m), { near, close } = tools, kept = m => whole || (part === 'top') === (m[14] >= 0);
    const put = (mesh, m, c, e) => { if (kept(m)) tools.put(mesh, m, c, e); }, clay = (name, m, ...c) => { if (name === 'body') { if (part !== 'low') tools.clay('top', m, ...c); if (part !== 'top') tools.clay('low', m, ...c); } else if (kept(m)) tools.clay(name, m, ...c); };
    const eye = (x, y, z, ...o) => { if (whole || part === 'top') tools.eye(x, y, z, ...o); }, rope = (pts, ...o) => { if (kept(trs(...pts[0]))) tools.rope(pts, ...o); }, crown = (...o) => { if (part !== 'low') tools.crown(...o); };
    const walk = q.phase || 0, flat = Math.PI / 2;
    // Whiskers either side of a nose at y, z
    const whiskers = (y, z, l, x = 0.05, c = [0.93, 0.93, 0.9]) => { if (near) for (const s of [-1, 1]) for (let i = -1; i < 2; i++) put('cylFar', trs(s * (x + l / 2), y + i * 0.018, z - Math.abs(i) * 0.01, s * 0.3, 0, flat + s * i * 0.2, 0.0025, l, 0.0025), c); };
    const nose = (y, z, w, c = DARK) => { put('sphere', trs(0, y, z, 0, 0.2, 0, w, w * 0.72, w * 0.7), c, -2.1); if (close) for (const s of [-1, 1]) put('sphere', trs(s * w * 0.42, y - w * 0.12, z + w * 0.55, 0, 0, 0, w * 0.2), [0, 0, 0]); };
    const fangs = (list, c = TEETH) => { for (const [x, y, z, h, up, frame] of list) for (const s of [-1, 1]) { const P = trs(s * x, y, z, 0, up ? 0 : Math.PI, 0, h * 0.2, h, h * 0.2); put('cone', frame ? mul(frame, P) : P, c, near ? -2.1 : 0); } };
    if (!whole) put('cyl', trs(0, T.body === 'owl' ? 0 : T.mid, part === 'top' ? 0.01 : -0.01, 0, flat, 0, ...(T.body === 'bear' ? [0.45, 0.04, 0.43] : [0.17, 0.04, 0.17])), [1, 0.62, 0.2], 1);
    // Knees and hocks bend as the foot comes forward
    const legs = (x, front, back, len, ...c) => {
      for (const s of [-1, 1]) for (const [z, o, u, l, ky, kz] of [[front, 0, 'fu', 'fl', -0.5, -0.04], [back, Math.PI, 'hu', 'hl', -0.4, 0.13]]) {
        const fore = z > 0, paw = fore && F ? (wind * 2.1 + hit * 1.1) * (F.claws || 0) * (s > 0 ? 1 : 0.5) + (T.body === 'fox' && s > 0 && lp < 1 ? there(lp, 0.06, 0.2, 0.82, 0.96) * 2 : 0) : 0, turn = walk * 0.8 + o + (s > 0 ? Math.PI : 0), rest = 1 - Math.min(1, paw);
        const jump = leap && F && F.claws, swing = jump ? (fore ? -1.15 : 0.9) : Math.sin(turn) * 0.42 * rest - paw, bend = jump ? 0.3 : Math.max(0, -Math.cos(turn)) * 0.8 * rest + Math.min(1, paw) * 0.35 * (1 - hit), H = trs(s * x, len, z, 0, swing), K = mul(H, trs(0, len * ky, len * kz, 0, bend));
        clay(u, H, ...c); clay(l, K, ...c); if (close && T.body !== 'fox' && T.body !== 'dillo') { const y = len * (fore ? -0.5 : -0.6), w = T.body === 'bear' ? 0.155 : T.body === 'gator' ? 0.088 : 0.075, f = len * (fore ? 0.04 : -0.1); for (const k of [-1, 0, 1]) put('cone', mul(K, trs(k * w * 0.55, y + w * 0.3, f + w * (k ? 1.85 : 2.05), 0, 1.95, 0, w * 0.13, w * 0.6, w * 0.13)), [0.16, 0.13, 0.12], -2.1); }
      }
    };
    if (T.body === 'bear') {
      const n = Math.sin(walk * 0.8) * 0.03, H = trs(0, 1.1 + n, 0.95); legs(0.27, 0.5, -0.62, 0.8, A); clay('body', trs(0, 1, 0), A); clay('head', H, A, B, dim(B, 0.6)); clay('jaw', trs(0, 1.03 + n, 1.22, 0, 0.06 + jaw * 0.45), B);
      nose(1.135 + n, 1.6, 0.06); if (jaw > 0.05) put('sphere', trs(0, 1.03 + n, 1.4, 0, 0.2, 0, 0.075, 0.05, 0.14), [0.55, 0.12, 0.14], -2.1); fangs([[0.055, 1.01 + n, 1.53, 0.075], [0.045, 1.0 + n - jaw * 0.1, 1.47, 0.06, 1]]);
      for (const s of [-1, 1]) eye(s * 0.1, 1.232 + n, 1.375, 0.038, [0.16, 0.08, 0.04]);
      for (const z of [-0.06, 0, 0.06]) put(near ? 'torus' : 'cyl', trs(0, 1.11, 0.8 + z, 0, flat - 0.12, 0, near ? 0.345 : 0.36, near ? 0.32 : 0.12, near ? 0.34 : 0.355), C, near ? -7 : 0); put('cyl', trs(0, 0.75, 0.93, 0, flat - 0.2, 0, 0.06, 0.03, 0.06), GOLD, -4);
      if (T.boss) crown(1.45 + n, 1.08, 0.17);
    } else if (T.body === 'fox') {
      const wag = Math.sin(walk * 0.8 + clock * 2) * 0.25; legs(0.095, 0.27, -0.33, 0.5, A, B, [0.09, 0.07, 0.07, FUR]); clay('body', trs(0, 0.66, 0), A, B); clay('head', trs(0, 0.86, 0.38), A, B); clay('jaw', trs(0, 0.89, 0.62, 0, 0.05 + jaw * 0.4), B); clay('tail', trs(0, 0.72, -0.42, wag, Math.sin(clock * 1.7) * 0.08), A, B);
      nose(0.93, 0.868, 0.024); whiskers(0.905, 0.8, 0.13, 0.03);
      for (const s of [-1, 1]) {
        clay('ear', trs(s * 0.088, 1.06, 0.455, s * 0.25, -0.12, s * -0.2), A, DARK);
        put('cyl', trs(s * 0.062, 1.0, 0.63, s * 0.12, flat, 0, 0.052, 0.07, 0.048), DARK); if (near) put('torus', trs(s * 0.065, 1.0, 0.665, s * 0.12, flat, 0, 0.05, 0.06, 0.046), [0.6, 0.62, 0.66], -4); put('sphere', trs(s * 0.065, 1.0, 0.664, 0, 0, 0, 0.042, 0.038, 0.014), [1, 0.2, 0.15], q.aim > 0 ? 1 : 0.4);
      }
      put('cyl', trs(0, 1.0, 0.487, 0, 0.05, 0, 0.153, 0.034, 0.15), DARK, -7);
      // Rifle, strapped across the back. A paw comes up to work it: bolt back, magazine out, magazine in, bolt home. Between quick shots, just the bolt
      const busy = lp < 1, full = busy && !q.snap, up = full ? there(lp, 0.05, 0.18, 0.82, 0.97) : busy ? there(lp, 0.1, 0.3, 0.7, 0.95) * 0.4 : 0, pull = full ? there(lp, 0.14, 0.24, 0.74, 0.84) : busy ? there(lp, 0.2, 0.36, 0.5, 0.68) : 0, jump = busy ? 1 - span(lp, 0, 0.12) : 0;
      const G = mul(trs(0.2, 0.93, -jump * 0.12, 0, -up * 0.42 - jump * 0.12, up * 0.3), trs(-0.2, -0.93, 0)), rifle = (mesh, m, c, e) => put(mesh, mul(G, m), c, e), out = full ? span(lp, 0.26, 0.44) : 0, back = full ? 1 - span(lp, 0.48, 0.64) : 0, STEEL = [0.75, 0.77, 0.8];
      rifle('sphere', trs(0.265, 0.965, -0.02 - pull * 0.17, 0, 0, 0, 0.022), STEEL, -4); rifle('cylFar', trs(0.235, 0.96, -0.02 - pull * 0.17, 0, 0, flat, 0.01, 0.07, 0.01), STEEL, -4);
      if (out < 1) put('box', mul(G, trs(0.2 + out * 0.12, 0.84 - out * out * 0.8, 0.1, 0, out * 2, 0, 0.034, 0.13, 0.085)), DARK); else rifle('box', trs(0.2, 0.84 - back * 0.35, 0.1, 0, 0, 0, 0.034, 0.13, 0.085), DARK);
      rifle('box', trs(0.2, 0.925, 0.1, 0, 0, 0, 0.046, 0.055, 0.62), C, -6); rifle('box', trs(0.2, 0.895, -0.32, 0, 0.1, 0, 0.04, 0.1, 0.24), C, -6); rifle('box', trs(0.2, 0.89, -0.45, 0, 0.1, 0, 0.044, 0.115, 0.03), DARK); rifle('box', trs(0.2, 0.86, -0.13, 0, 0.45, 0, 0.034, 0.1, 0.05), C, -6); rifle('box', trs(0.2, 0.955, 0.02, 0, 0, 0, 0.036, 0.04, 0.34), DARK, -4);
      rifle('cyl', trs(0.2, 0.955, 0.7, 0, flat, 0, 0.013, 0.8, 0.013), DARK, -4); rifle('cyl', trs(0.2, 0.955, 1.09, 0, flat, 0, 0.022, 0.1, 0.022), DARK, -4);
      rifle('cyl', trs(0.2, 1.02, 0.08, 0, flat, 0, 0.022, 0.26, 0.022), DARK, -4); for (const z of [-0.06, 0.22]) rifle('cyl', trs(0.2, 1.02, z, 0, flat, 0, 0.031, 0.06, 0.031), DARK, -4); if (near) for (const z of [0, 0.15]) rifle('box', trs(0.2, 0.99, z, 0, 0, 0, 0.02, 0.05, 0.03), DARK, -4);
      put('box', trs(0.1, 0.84, 0.05, 0, 0, 0.5, 0.22, 0.02, 0.05), DARK, -7);
    } else if (T.body === 'wolf') {
      const lope = q.air > 0 ? 0 : Math.sin(walk * 0.8) * 0.04, g = 0.08 + jaw * 0.5 - hit * 0.08, H = trs(0, 0.98 + lope, 0.45), Q = trs(0, 0.965 + lope, 0.68, 0, g);
      legs(0.13, 0.34, -0.45, 0.66, A); clay('body', trs(0, 0.8 + lope, 0), A, B, D); clay('head', H, A, B, D); clay('jaw', Q, B); clay('tail', trs(0, 0.86 + lope, -0.64, Math.sin(clock * 5) * 0.2, leap ? -0.7 : 0), A, B, D);
      nose(1.042 + lope, 1.022, 0.034); put('sphere', mul(Q, trs(0, 0.025, 0.13, 0, 0, 0, 0.032, 0.012, 0.13)), [0.95, 0.42, 0.45], -2.1); fangs([[0.04, 0.965 + lope, 0.965, 0.07], [0.036, 0.035, 0.24, 0.05, 1, Q]]);
      if (close) for (let i = 0; i < 4; i++) fangs([[0.052 + i * 0.004, 0.978 + lope, 0.92 - i * 0.045, 0.032]]);
      for (const s of [-1, 1]) { clay('ear', trs(s * 0.085, 1.165 + lope, 0.545, s * 0.3, -0.12 - jaw * 0.6, s * -0.16), D, [0.45, 0.28, 0.27, 0]); eye(s * 0.073, 1.106 + lope, 0.762, 0.03, [1, 0.72, 0.1], { e: 0.45, lid: [...D, FUR] }); }
    } else if (T.body === 'hare') {
      const hop = Math.abs(Math.sin(walk * 0.5)) * 0.35, at = q.atk || 0, jab = s => at > 0 ? (s > 0 ? there(at, 0.1, 0.16, 0.19, 0.27) : there(at, 0.2, 0.26, 0.3, 0.42)) * 0.5 - wind * 0.1 : 0;
      clay('body', trs(0, 0.45 + hop, 0, 0, 0.1), A, B); clay('head', trs(0, 0.85 + hop, 0.08), A, B); nose(0.955 + hop, 0.332, 0.022, [1, 0.5, 0.55]); whiskers(0.925 + hop, 0.31, 0.16, 0.03);
      put('box', trs(0, 0.862 + hop, 0.312, 0, 0.1, 0, 0.05, 0.062, 0.02), TEETH); if (near) put('box', trs(0, 0.862 + hop, 0.323, 0, 0.1, 0, 0.004, 0.06, 0.004), DARK);
      put('cyl', trs(0, 1.055 + hop, 0.11, 0, 0.1, 0, 0.163, 0.05, 0.163), C); if (near) for (const k of [-1, 1]) put('box', trs(k * 0.05, 1.03 + hop, -0.09, k * 0.4, -0.6, k * 0.3, 0.04, 0.14, 0.012), C);
      put('cyl', trs(0, 0.3 + hop, 0, 0, 0.1, 0, 0.31, 0.16, 0.29), [0.85, 0.1, 0.1], -7); if (near) put('torus', trs(0, 0.385 + hop, 0.01, 0, 0.1, 0, 0.285, 0.24, 0.272), [1, 0.95, 0.85], -7);
      for (const s of [-1, 1]) {
        const gz = 0.32 + jab(s) + Math.sin(clock * 9 + s) * 0.04, G = [s * 0.24, 0.66 + hop, gz], elbow = [s * 0.27, 0.56 + hop, 0.1 + jab(s) * 0.5];
        clay('ear', trs(s * 0.075, 1.09 + hop, 0.08, s * 0.35, -0.18 - hop * 0.7, s * -0.14), A, [0.95, 0.6, 0.62, 0]); eye(s * 0.098, 1.0 + hop, 0.25, 0.04, [0.35, 0.12, 0.06]);
        clay('foot', trs(s * 0.14, 0.055 + hop * 0.7, 0.08, s * 0.12, hop), A); clay('glove', trs(...G, s * -0.25, -0.1, 0, s, 1, 1), [0.85, 0.06, 0.06, -2.1], [0.95, 0.93, 0.88, 0]);     // boxing gloves
        put('cyl', between([s * 0.15, 0.71 + hop, 0.05], elbow, 0.052), A); put('sphere', trs(...elbow, 0, 0, 0, 0.052), A); put('cyl', between(elbow, [G[0], G[1], gz - 0.13], 0.046), A);
      }
    } else if (T.body === 'snowman') {
      const wob = Math.sin(walk) * 0.06, COAL = [0.07, 0.07, 0.09], X = wob * 1.6, BARK = [0.3, 0.2, 0.12], H = trs(X, 1.62, 0, 0, 0, wob);
      const arm = s => { const a = 0.5 + (q.flap || 0) * 0.2 + cock * 0.8 - dip * 0.7, round = hit * 1.4 + (throws(T) && whole ? 0.75 * (1 - cock) : 0) - wind * 0.5; return mul(trs(s * 0.36, 1.2, 0.04, -s * round), trs(s * 0.27, a * 0.18, 0.02, 0, 0, s * (a - flat))); };
      clay('base', trs(0, 0.45, 0, walk * 0.4), A); clay('chest', trs(wob, 1.12, 0), A); clay('head', H, A);
      put('cone', trs(X, 1.6, 0.42, 0, flat, 0, 0.055, 0.34, 0.055), ORANGE); if (near) for (let i = 0; i < 4; i++) put('torus', trs(X, 1.6 - i * 0.002, 0.29 + i * 0.07, 0, flat, 0, 0.05 - i * 0.011, 0.05, 0.05 - i * 0.011), dim(ORANGE, 0.8));
      if (near) for (const y of [1.36, 1.4, 1.44]) put('torus', trs(wob * 1.3, y, 0, 0, 0.04, 0, 0.25, 0.3, 0.25), C); else put('cyl', trs(wob * 1.3, 1.4, 0, 0, 0, 0, 0.27, 0.1, 0.27), C);
      put('box', trs(0.16 + wob, 1.2, 0.36, 0, -0.16, 0.15, 0.1, 0.32, 0.03), C); if (near) for (let i = 0; i < 5; i++) put('cylFar', trs(0.145 + wob + i * 0.02, 1.02, 0.4, 0, -0.1, 0.15, 0.007, 0.08, 0.007), C);
      put('cyl', trs(X, 1.86, 0, 0, 0, 0, 0.33, 0.025, 0.33), COAL, -7); if (near) put('torus', trs(X, 1.865, 0, 0, 0, 0, 0.32, 0.24, 0.32), COAL, -7); put('cyl', trs(X, 2.02, 0, 0, 0, 0, 0.2, 0.32, 0.2), COAL, -7); put('cyl', trs(X, 1.92, 0, 0, 0, 0, 0.206, 0.07, 0.206), C); put('box', trs(X + 0.2, 1.97, 0.04, 0, 0, -0.3, 0.012, 0.24, 0.05), [0.85, 0.2, 0.2]);
      for (const y of [0.98, 1.14, 1.29]) put(near ? 'rock' : 'sphere', trs(wob, y, 0.385, y * 9, 0, 0, 0.042), COAL, near ? -2.1 : 0);
      for (let i = -2.1; i <= 2; i++) put('sphere', trs(X + i * 0.05, 1.49 + (2 - Math.abs(i)) * -0.012 + 0.012, 0.262, 0, 0, 0, 0.02), COAL);
      for (const s of [-1, 1]) {
        put(near ? 'rock' : 'sphere', trs(X + s * 0.1, 1.695, 0.25, s, 0, 0, 0.045), COAL, near ? -2.1 : 0); put('box', trs(X + s * 0.105, 1.775, 0.262, 0, 0, s * 0.5, 0.13, 0.028, 0.035), BARK);
        const h = arm(s); put('cyl', mul(h, trs(0, 0, 0, 0, 0, 0, 0.022, 0.6, 0.022)), BARK, near ? -5 : 0); if (near) { put('cylFar', mul(h, trs(s * 0.05, 0.08, 0, 0, 0, s * -0.8, 0.011, 0.16, 0.011)), BARK); for (let i = -1; i < 2; i++) put('cylFar', mul(h, trs(i * 0.045, 0.36, 0, i * 0.6, i * 0.5, i * -0.55, 0.012, 0.18, 0.012)), BARK); }
      }
      if (throws(T) && whole && fresh > 0.05) put('sphere', trs(cock * 0.5, 1.12 - dip * 0.4 + cock * 0.85, 0.66 - cock * 0.75, 0, 0, 0, 0.19 * fresh), A);
    } else if (T.body === 'crab') {
      const snap = 0.28 + Math.max(0, Math.sin(clock * 6 + (q.phase0 || 0))) * 0.35 * (1 - hit) + wind * 0.5, jab = hit * 0.42 - wind * 0.16, E = dim(A, 0.62), S0 = trs(0, 0.5, 0.56, 0, -0.25), IRON = [0.3, 0.33, 0.39];
      clay('body', trs(0, 0.5, 0), A, B, E);
      put('box', S0.map((v, i) => i < 4 ? v * 1.15 : i < 8 ? v * 0.5 : i < 12 ? v * 0.05 : v), [0.5, 0.55, 0.62], near ? -4 : 0); put('box', mul(S0, trs(0, 0, 0.03, 0, 0, 0, 0.22, 0.48, 0.02)), [0.9, 0.7, 0.15], near ? -6 : 0);        // riot shield
      if (near) for (const s of [-1, 1]) { put('box', mul(S0, trs(s * 0.555, 0, 0.01, 0, 0, 0, 0.045, 0.53, 0.07)), IRON, -4); put('box', mul(S0, trs(0, s * 0.24, 0.01, 0, 0, 0, 1.15, 0.04, 0.07)), IRON, -4); for (let i = 0; i < 3; i++) for (const y of [-0.17, 0.17]) put('sphere', mul(S0, trs(s * (0.2 + i * 0.14), y, 0.026, 0, 0, 0, 0.017)), [0.75, 0.77, 0.8], -4); put('box', mul(S0, trs(s * 0.34, -0.03, 0.026, 0, 0, s * 0.7, 0.008, 0.2, 0.004)), IRON); }
      for (const s of [-1, 1]) {
        put('cyl', trs(s * 0.17, 0.85, 0.3, 0, 0.12, 0, 0.032, 0.26, 0.032), E, -2.1); eye(s * 0.17, 1.0, 0.33, 0.072, [0.1, 0.05, 0.03], { ball: [1, 1, 0.97], lid: [...A, -2.1], look: 0 });
        for (let i = 0; i < 3; i++) { const k = Math.sin(walk * 1.6 + i * 2 + s) * 0.14; clay('leg', trs(s * 0.52, 0.42 + Math.max(0, k) * 0.4, -0.28 + i * 0.2, s * (0.45 - i * 0.4) + k * s, 0, 0, s, 1, 1), A, B, E); }
        const wrist = [s * 0.84, 0.66, 0.7 + jab], elbow = [s * 0.86, 0.6, 0.38 + jab * 0.4], H = trs(s * 0.84, 0.68, 0.84 + jab, s * -0.25, -0.12, 0, s, 1, 1);
        put('cyl', between([s * 0.55, 0.52, 0.22], elbow, 0.08), A); put('sphere', trs(...elbow, 0, 0, 0, 0.1), A); put('cyl', between(elbow, wrist, 0.085), A); clay('hand', H, A, B); clay('nip', mul(H, trs(-0.1, 0, 0.24, -snap)), A, B);
      }
    } else if (T.body === 'seal') {
      const ink = [0.25, 0.3, 0.2], pump = Math.sin(walk) * 0.05, S2 = [...dim(A, 0.6), -2.1], TUBE = [0.2, 0.24, 0.17];
      clay('body', trs(0, 0.45 + pump, 0), A, B, S2); clay('head', trs(0, 0.9 + pump, 0.2), A, B); nose(0.995 + pump, 0.7, 0.045);
      put('sphere', trs(0, 1.13 + pump, 0.33, 0, -0.06, 0, 0.3, 0.2, 0.31), ink, near ? -4 : 0); put('cyl', trs(0, 1.11 + pump, 0.34, 0, -0.06, 0, 0.355, 0.025, 0.36), ink, near ? -4 : 0);     // tin hat
      whiskers(0.94 + pump, 0.68, 0.2, 0.06); if (near) { put('torus', trs(0, 1.11 + pump, 0.34, 0, -0.06, 0, 0.35, 0.28, 0.355), dim(ink, 0.7), -4); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) put('sphere', trs(s * (0.07 + (i % 2) * 0.04), 0.93 + pump + Math.floor(i / 2) * 0.03, 0.665 - (i % 2) * 0.015, 0, 0, 0, 0.008), DARK); }
      for (const s of [-1, 1]) { eye(s * 0.125, 1.06 + pump, 0.59, 0.05, [0.07, 0.04, 0.03]); clay('fin', trs(s * 0.3, 0.38 + pump, 0.2, s * (0.35 + Math.sin(walk) * 0.35), 0, s * -0.12, s, 1, 1), S2); clay('fin', trs(s * 0.05, 0.2, -1.05, s * 1.25, 0, s * (0.25 + Math.sin(walk) * 0.2), s * 0.8, 0.8, 0.8), S2); }
      const P0 = trs(0, 0.95 - flung * 0.1, -0.38, 0, -0.35); put('cyl', mul(P0, trs(0, 0, 0, 0, 0, 0, 0.15, 0.85, 0.15)), TUBE, near ? -4 : 0); if (near) { for (const y of [-0.36, -0.1, 0.16]) put('torus', mul(P0, trs(0, y, 0, 0, 0, 0, 0.152, 0.2, 0.152)), ink, -4); for (const s of [-1, 1]) put('cyl', between([s * 0.12, 1.1, -0.42], [s * 0.3, 0.55, -0.62], 0.02), [0.3, 0.33, 0.39], -4); }
      if (lp < 1 && lp > 0.14 && lp < 0.88) { const g = span(lp, 0.14, 0.26), t = clamp((lp - 0.5) / 0.28, 0, 1), sink2 = span(lp, 0.78, 0.88), P = trs(Math.sin(clock * 7) * 0.03 * (1 - t), lerp(1.24 + pump, 1.5, t) + Math.sin(t * Math.PI) * 0.75 - sink2 * 0.4 - (1 - g) * 0.7, lerp(0.74, -0.58, t) + sink2 * 0.14, 0, -t * (TAU + 0.35), 0, g); put('cyl', mul(P, trs(0, 0, 0, 0, 0, 0, 0.09, 0.26, 0.09)), [0.95, 0.5, 0.15], -4); put('cone', mul(P, trs(0, 0.2, 0, 0, 0, 0, 0.09, 0.15, 0.09)), DARK); }
      put('cyl', trs(0, 1.36, -0.53, 0, -0.35, 0, 0.18, 0.08, 0.18), C); put('box', trs(0, 0.6, -0.3, 0, 0, 0, 0.6, 0.08, 0.35), DARK);
    } else if (T.body === 'snake') {
      const wild = q.air > 0 ? 0.05 : 0.2, back = Math.max(wind, cock), far = Math.max(hit, flung * 0.4), reach = far * 0.75 - back * 0.22, sway = Math.sin(clock * 2.4 + (q.phase0 || 0)) * 0.07 * (1 - far), Y = (q.air > 0 ? 0.35 : 0.62) + back * 0.16 - far * 0.08, S2 = [...dim(A, 0.5), -17];
      const N = near ? 26 : 14, on = Array.from({ length: N }, (_, i) => { const k = i / (N - 1), a = k * 12; return [Math.sin(a * 0.85 + walk * 1.3) * wild * (0.4 + k), 0.11 - k * 0.05, 0.3 - a * 0.125]; }), tail = on[N - 1];
      rope(on, k => 0.128 - k * k * 0.07 - k * 0.018, A, near ? -17 : 0, i => i % 4 === 1 ? S2 : A);
      for (let i = 0; i < 4; i++) put('sphere', trs(tail[0], 0.12 + i * 0.045, tail[2] - 0.06 - i * 0.035, 0, -0.9 + Math.sin(clock * 50) * 0.15, 0, 0.05 - i * 0.007, 0.03, 0.05 - i * 0.007), [0.86, 0.76, 0.5], -2.1);
      // The raised part: an S up from the ground to the back of the head
      const up = Array.from({ length: 11 }, (_, i) => { const k = i / 10, e = k * k * (3 - 2 * k); return [sway * e, lerp(0.11, Y, e) + Math.sin(k * Math.PI) * 0.02, 0.3 + Math.sin(k * Math.PI) * (0.17 - reach * 0.1) - Math.sin(k * TAU) * 0.05 + e * (0.18 + reach)]; });
      rope(up, k => 0.128 - k * 0.042, A, near ? -17 : 0, i => i % 4 === 2 ? S2 : A); if (near) for (let i = 1; i < 10; i++) put('sphere', trs(up[i][0], up[i][1] - 0.02, up[i][2] + 0.05, 0, 0.3, 0, 0.074, 0.05, 0.062), [0.88, 0.8, 0.58], -17);
      const H = trs(sway, Y + 0.02, 0.57 + reach, 0, 0.1 - jaw * 0.35), Q = trs(sway, Y, 0.57 + reach, 0, 0.12 + jaw * 0.75); clay('head', H, A, [0.88, 0.8, 0.58], S2); clay('jaw', Q, [0.88, 0.8, 0.58]);
      if (jaw || hit) { put('sphere', mul(Q, trs(0, 0.025, 0.09, 0, 0, 0, 0.05, 0.012, 0.1)), [0.9, 0.35, 0.4], -2.1); } for (const s of [-1, 1]) put('cone', mul(H, trs(s * 0.042, -0.035 - jaw * 0.03, 0.17, 0, Math.PI - 0.4 * jaw, 0, 0.012, 0.07 + jaw * 0.08, 0.012)), TEETH, -2.1);
      if (lp < 1 && lp > 0.25) { const k = span(lp, 0.25, 0.85); put('sphere', trs(sway * k, lerp(0.12, Y, k), lerp(0.2, 0.5, k), 0, 0, 0, 0.17 * (1 - span(lp, 0.85, 1))), T.toss || B, 0.5); }
      if (Math.sin(clock * 9 + (q.phase0 || 0)) > 0) { put('box', mul(H, trs(0, 0.005, 0.27, 0, 0, 0, 0.01, 0.006, 0.14)), [0.9, 0.1, 0.15]); for (const s of [-1, 1]) put('box', mul(H, trs(s * 0.014, 0.005, 0.37, s * 0.35, 0, 0, 0.008, 0.006, 0.08)), [0.9, 0.1, 0.15]); }
      for (const s of [-1, 1]) eye(s * 0.073, 0.072, 0.099, 0.026, [1, 0.8, 0.1], { e: 0.5, slit: 1, lid: S2, look: 0.8, frame: H });
    } else if (T.body === 'dillo') {
      if (q.slide > 0) clay('roll', trs(0, 0.45, 0, 0, clock * 16), A, B, D);
      else {
        legs(0.2, 0.24, -0.3, 0.32, B); clay('body', trs(0, 0.42, 0), A, [...B, -2.1], D); clay('head', trs(0, 0.42, 0.45), [...B, -2.1], B, D); clay('tail', trs(0, 0.34, -0.5, Math.sin(walk * 0.8) * 0.2), A, B, D); nose(0.39, 0.972, 0.026);
        for (const s of [-1, 1]) { clay('ear', trs(s * 0.07, 0.56, 0.5, s * 0.3, -0.3, s * -0.28), [...B, -2.1], [0.85, 0.5, 0.5, 0]); eye(s * 0.086, 0.5, 0.703, 0.026, [0.12, 0.06, 0.04], { lid: [...dim(B, 0.7), -2.1] }); }
      }
    } else if (T.body === 'scorpion') {
      const jab = Math.max(hit, flung) * 0.5, snap = 0.28 + wind * 0.4 + Math.max(0, Math.sin(clock * 5 + (q.phase0 || 0))) * 0.35, reach = hit * 0.2 - wind * 0.08;
      clay('body', trs(0, 0.38, 0), A, B);
      for (let i = 0; i < 10; i++) { const a = i / 9 * (3.9 + jab), w = 0.112 - i * 0.004; clay('bead', trs(0, 0.92 - Math.cos(a) * 0.52, -0.6 - Math.sin(a) * 0.5, 0, Math.atan2(-0.5 * Math.cos(a), 0.52 * Math.sin(a)), 0, w, 0.13, w), A, B); }
      clay('sting', trs(0, 1.2 - jab * 0.3, -0.12 + jab * 0.2, 0, 0.35 + jab * 0.5, 0, throws(T) ? 0.6 + fresh * 0.4 + dip * Math.sin(clock * 24) * 0.12 : 1), [...C, throws(T) ? 0.05 + fresh * 0.4 : 0.3], [...DARK, -2.1]);
      for (const s of [-1, 1]) {
        for (let i = 0; i < 4; i++) { const k = Math.sin(walk * 1.6 + i * 1.7 + s) * 0.12; clay('leg', trs(s * 0.22, 0.38 + Math.max(0, k) * 0.4, 0.3 - i * 0.15, s * (0.5 - i * 0.36) + k * s, 0, 0, s, 1, 1), A, B); }
        const elbow = [s * 0.44, 0.44, 0.5 + reach * 0.4], H = trs(s * 0.42, 0.44, 0.86 + reach, s * -0.3, -0.1, 0, s, 1, 1);
        put('cyl', between([s * 0.16, 0.38, 0.4], elbow, 0.05), A); put('sphere', trs(...elbow, 0, 0, 0, 0.066), A); put('cyl', between(elbow, [s * 0.44, 0.43, 0.78 + reach], 0.055), A); clay('hand', H, A, B); clay('nip', mul(H, trs(-0.065, 0, 0.24, -snap)), A, B);
        eye(s * 0.07, 0.535, 0.385, 0.036, [1, 0.35, 0.1], { e: 0.7, lid: [...D, -2.1] }); if (near) for (let i = 0; i < 2; i++) put('sphere', trs(s * (0.13 + i * 0.03), 0.5 - i * 0.02, 0.41 - i * 0.03, 0, 0, 0, 0.016), DARK); fangs([[0.05, 0.36, 0.5, 0.09]], [0.2, 0.08, 0.05]);
      }
    } else if (T.body === 'cactus') {
      const hop = Math.abs(Math.sin(walk * 0.7)) * 0.18, RIB = [...dim(A, 1.45), -2.1], wave = 0.3 + (q.flap || 0) * 0.35, HOT = [1, 0.85, 0.2];
      clay('pot', trs(0, 0.2 + hop, 0), [...B, 0]); put('cyl', trs(0, 0.445 + hop, 0, 0, 0, 0, 0.33, 0.03, 0.33), [0.2, 0.13, 0.09]); clay('body', trs(0, 0.4 + hop, 0), [...A, -2.1], RIB);
      for (const s of [-1, 1]) { clay('arm', trs(s * 0.22, 1.05 + hop, 0, 0, 0, s * (wave - 0.3), s, 1, 1), [...A, -2.1], RIB); eye(s * 0.1, 1.55 + hop, 0.245, 0.06, [0.1, 0.05, 0.03], { ball: [1, 1, 0.97], lid: [...dim(A, 0.7), -2.1], look: 0.1 }); }
      put('sphere', trs(0, 1.38 + hop, 0.26, 0, 0, 0, 0.1, 0.05, 0.04), DARK); if (near) for (const x of [-0.05, 0, 0.05]) put('box', trs(x, 1.405 + hop, 0.293, 0, 0, 0, 0.035, 0.03, 0.015), TEETH);
      for (const [X, Y, Z, w] of near ? [[0, 1.9, 0, 1], [0.58, 1.55, 0, 0.6]] : [[0, 1.9, 0, 1]]) { for (let i = 0; i < 8; i++) put('sphere', mul(trs(X, Y + hop, Z, i * TAU / 8, 0.5), trs(0, 0, 0.09 * w, 0, 0, 0, 0.04 * w, 0.014, 0.085 * w)), C, near ? -13 : 0); put('sphere', trs(X, Y + 0.02 + hop, Z, 0, 0, 0, 0.045 * w), HOT, 0.2); }
      sticks(put, near, [-1, 0, 1].map(s => [s * 0.12, 0.92 + hop, 0.32]), 0.05, 0.32); if (near) put('torus', trs(0, 0.92 + hop, 0.02, 0, flat * 0, 0, 0.33, 0.2, 0.34), DARK, -7);
    } else if (T.body === 'critter') {                     // meerkats, squirrels and skunks: upright, with very different tails
      const bob = Math.abs(Math.sin(walk * 0.7)) * 0.12, K = T.skin, carry = throws(T) && whole, arms = 0.5 + (carry ? 0.45 + cock * 1.6 - dip * 0.5 + flung * 0.4 : (q.flap || 0) * 0.5) + wind * 1.8 + hit * 0.9, O = mul(trs(0, 0.66 + bob + cock * 0.75 - dip * 0.3, 0.38 - cock * 0.36 + dip * 0.12, 0, 0, 0, Math.max(0.05, fresh)), trs(0, -0.66 - bob, -0.36)), hold = (mesh, m, c, e) => tools.put(mesh, mul(O, m), c, e);
      const [tip, sz, col, glow] = { meerkat: [0.36, 0.028, [0.25, 0.12, 0.05], 0], squirrel: [0.31, 0.026, [0.08, 0.04, 0.03], 0], skunk: [0.35, 0.03, [0.9, 0.75, 0.4], 0], rat: [0.41, 0.026, [1, 0.2, 0.15], 0.6], raccoon: [0.37, 0.03, [0.95, 0.75, 0.35], 0.15] }[K] || [0.36, 0.028, DARK, 0], MASKED = K === 'meerkat' || K === 'raccoon' ? [0.13, 0.09, 0.08, FUR] : [...D, FUR], BARE = [0.93, 0.58, 0.6, -2.1];
      clay('body', trs(0, 0.5 + bob, 0, 0, 0.06), A, B); clay('head', trs(0, 0.88 + bob, 0.02), A, B, MASKED); clay('jaw', trs(0, 0.94 + bob, 0.14, 0, 0.06 + jaw * 0.5), K === 'skunk' ? A : B); nose(0.978 + bob, tip, 0.026, K === 'rat' ? [0.95, 0.55, 0.58] : DARK); whiskers(0.95 + bob, tip - 0.06, 0.14, 0.03);
      if (K === 'squirrel' || K === 'rat') { const Z = tip - 0.045; put('box', trs(0, 0.905 + bob, Z, 0, 0.1, 0, 0.042, 0.075, 0.016), K === 'rat' ? [1, 0.9, 0.6] : TEETH); if (near) put('box', trs(0, 0.905 + bob, Z + 0.009, 0, 0.1, 0, 0.004, 0.075, 0.003), DARK); }
      for (const s of [-1, 1]) {
        clay('ear', K === 'squirrel' ? trs(s * 0.1, 1.15 + bob, 0.02, s * 0.3, -0.1, s * -0.2) : K === 'rat' ? trs(s * 0.13, 1.1 + bob, 0.01, s * 0.3, 0, s * -0.5) : trs(s * 0.13, 1.1 + bob, 0.02, s * 0.4, 0, s * -0.55), K === 'meerkat' ? MASKED : A, K === 'rat' ? BARE : [...dim(B, 0.7), 0]);
        eye(s * 0.078, 1.062 + bob, 0.2, sz + 0.006, col, { e: glow, lid: K === 'meerkat' || K === 'raccoon' ? MASKED : [...D, FUR] });
        clay('arm', trs(s * 0.17, 0.78 + bob, 0.05, s * -0.15, -arms, s * 0.2, s, 1, 1), A, B, K === 'rat' ? BARE : MASKED); clay('foot', trs(s * 0.11, 0.05 + Math.max(0, Math.sin(walk + s)) * 0.08, 0.08, s * 0.15), K === 'rat' ? BARE : A);
      }
      const wag = Math.sin(clock * 4) * 0.08;
      if (K === 'meerkat') clay('tail', trs(0, 0.28, -0.16, wag * 2), A, B, MASKED); else if (K === 'rat') rope(Array.from({ length: near ? 16 : 7 }, (_, j) => { const i = j * (near ? 0.44 : 1.1); return [Math.sin(clock * 4 + i * 0.7) * i * 0.03, 0.2 - i * 0.02 + Math.max(0, i - 3) * 0.06, -0.18 - i * 0.12]; }), k => 0.046 - k * 0.036, BARE, -2.1);
      else clay('tail', trs(0, K === 'raccoon' ? 0.28 : 0.3 + bob, K === 'raccoon' ? -0.18 : -0.2, wag * 1.4, wag * 0.5), A, K === 'squirrel' ? [...A.map(v => Math.min(1, v * 1.7 + 0.08)), FUR] : B, [0.08, 0.07, 0.08, FUR]);
      if (K === 'skunk') { put('sphere', trs(0, 0.62 + bob, -0.13, 0, 0.1, 0, 0.09, 0.3, 0.1), B, FUR); sticks(put, near, [-1, 0, 1].map(s => [s * 0.1, 0.5 + bob, 0.26]), 0.045, 0.28); }
      if (K === 'raccoon') { if (fresh > 0.05) { hold('sphere', trs(0, 0.62 + bob, 0.4, 0, 0, 0, 0.19, 0.2, 0.17), [0.1, 0.1, 0.12], -2.1); if (near) for (let i = 0; i < 6; i++) hold('sphere', trs(Math.sin(i * 1.05) * 0.1, 0.72 + bob, 0.4 + Math.cos(i * 1.05) * 0.09, i * 1.05, -0.5, 0, 0.03, 0.12, 0.05), [0.12, 0.12, 0.14], -2.1); hold('cone', trs(0, 0.86 + bob, 0.4, 0, 0, 0, 0.07, 0.14, 0.07), [0.1, 0.1, 0.12]); hold('cyl', trs(0, 0.81 + bob, 0.4, 0, 0, 0, 0.05, 0.03, 0.05), [0.9, 0.2, 0.15]); } }
      else if ((T.kind === 'lob' || (T.boss && K === 'squirrel')) && fresh > 0.05) { hold('sphere', trs(0, 0.65 + bob, 0.36, 0, 0, 0, 0.1, 0.125, 0.1), [0.62, 0.38, 0.14], near ? -2.1 : 0); hold('sphere', trs(0, 0.745 + bob, 0.36, 0, 0, 0, 0.118, 0.055, 0.118), [0.36, 0.22, 0.1], near ? -17 : 0); hold('cylFar', trs(0, 0.81 + bob, 0.36, 0, 0.2, 0, 0.014, 0.07, 0.014), [0.3, 0.2, 0.1]); hold('cone', trs(0, 0.51 + bob, 0.36, 0, Math.PI, 0, 0.02, 0.04, 0.02), [0.3, 0.2, 0.1]); }
    } else if (T.body === 'bin') {                         // a wheelie bin with teeth
      const run = q.slide > 0, gape = Math.max(0.02, (run ? 0.75 : 0.28 + Math.max(0, Math.sin(clock * 5 + (q.phase0 || 0))) * 0.3) * (1 - hit) + wind * 0.9), IVORY = [0.97, 0.95, 0.85], R0 = trs(0, 0.14, -0.3, Math.sin(walk) * 0.06, run ? -0.42 : -0.08 + Math.sin(walk) * 0.05, 0), lid = mul(R0, trs(0, 1.12, -0.06, 0, -gape, 0));
      clay('body', mul(R0, trs(0, 0.52, 0.32)), A, dim(A, 0.6)); clay('lid', lid, dim(B, 1.5)); put('box', mul(R0, trs(0, 1.03, 0.32, 0, 0, 0, 0.64, 0.02, 0.7)), [0.03, 0.03, 0.04]);
      put('box', mul(R0, trs(0, 0.5, 0.67, 0, 0.045, 0, 0.32, 0.32, 0.02)), IVORY); for (let i = 0; i < 3; i++) put('box', mul(R0, mul(trs(0, 0.5, 0.685, 0, 0.045, i * TAU / 3), trs(0, 0.085, 0, 0, 0, 0.5, 0.045, 0.12, 0.012))), A);
      put('box', mul(lid, trs(0, -0.03, 0.42, 0, 0, 0, 0.66, 0.04, 0.76)), [0.5, 0.1, 0.12], -2.1); if (near) for (let i = 0; i < 4; i++) put('capsule', mul(lid, trs(0, -0.05, 0.2 + i * 0.14, 0, 0, flat, 0.02, 0.5, 0.02)), [0.42, 0.07, 0.1], -2.1);
      put('cyl', mul(R0, trs(0, 1.02, -0.13, 0, 0, flat, 0.028, 0.62, 0.028)), DARK); const lick = Math.sin(clock * 4) * 0.08; for (let i = 0; i < 6; i++) put('sphere', mul(R0, trs(0.05 + lick * i * 0.2, 1.07 - i * i * 0.007, 0.36 + i * 0.1, 0, i * 0.12, 0, 0.135 - i * 0.008, 0.03, 0.09)), [0.88, 0.3, 0.36], -2.1);
      for (let i = -2.1; i <= 2; i++) { put('cone', mul(R0, trs(i * 0.14, 1.1, 0.68, 0, 0.1, i * 0.06, 0.045, 0.17, 0.045)), IVORY, -2.1); put('cone', mul(lid, trs(i * 0.14 + 0.03, -0.09, 0.8, 0, Math.PI, 0, 0.045, 0.17, 0.045)), IVORY, -2.1); }
      if (near) for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { put('cone', mul(R0, trs(s * 0.32, 1.09, 0.18 + i * 0.17, 0, 0, 0, 0.035, 0.12, 0.035)), IVORY, -2.1); put('cone', mul(lid, trs(s * 0.32, -0.08, 0.28 + i * 0.16, 0, Math.PI, 0, 0.035, 0.12, 0.035)), IVORY, -2.1); }
      for (const s of [-1, 1]) { put('cyl', mul(R0, trs(s * 0.36, 0, 0, 0, 0, flat, 0.15, 0.09, 0.15)), DARK); if (near) { put('torus', mul(R0, trs(s * 0.38, 0, 0, 0, 0, flat, 0.12, 0.3, 0.12)), DARK); put('cyl', mul(R0, trs(s * 0.365, 0, 0, 0, 0, flat, 0.085, 0.1, 0.085)), [0.5, 0.52, 0.55], -4); } eye(s * 0.19, 0.12, 0.64, 0.112, [0.75, 0.2, 0.05], { ball: [1, 0.96, 0.7], lid: [...dim(A, 0.6), -6], frame: lid, look: 0.1, tilt: 0.4 }); }
    } else if (T.body === 'cone') {                        // a traffic cone, wired up
      const hop = Math.abs(Math.sin(walk * 0.7)) * 0.2, lean = Math.sin(walk * 0.7) * 0.12, M0 = trs(0, hop, 0, 0, 0, lean), on = Math.sin(clock * (q.fuse > 0 ? 45 : 6)) > 0, side = y => 0.32 * (1.385 - y) / 1.25;
      put('box', mul(M0, trs(0, 0.1, 0, 0, 0, 0, 0.8, 0.09, 0.8)), dim(A, 0.75)); put('cyl', mul(M0, trs(0, 0.16, 0, 0, 0, 0, 0.345, 0.06, 0.345)), A); if (near) { put('torus', mul(M0, trs(0, 0.18, 0, 0, 0, 0, 0.325, 0.3, 0.325)), A); for (const x of [-1, 1]) for (const z of [-1, 1]) put('box', mul(M0, trs(x * 0.33, 0.05, z * 0.33, 0, 0, 0, 0.12, 0.06, 0.12)), DARK); }
      put('cone', mul(M0, trs(0, 0.76, 0, 0, 0, 0, 0.32, 1.25, 0.32)), A); for (const [y, n] of [[0.42, 6], [1.02, 5]]) if (near) for (let i = 0; i < n; i++) { const h = y - 0.07 + i * 0.024; put('cyl', mul(M0, trs(0, h, 0, 0, 0, 0, side(h) + 0.004, 0.025, side(h) + 0.004)), B, 0.12); } else put('cyl', mul(M0, trs(0, y, 0, 0, 0, 0, side(y - 0.05), 0.12, side(y - 0.05))), B);
      put('cyl', mul(M0, trs(0, 1.29, 0, 0, 0, 0, 0.07, 0.05, 0.07)), DARK); put('sphere', mul(M0, trs(0, 1.36, 0, 0, 0, 0, 0.08, 0.095, 0.08)), [1, 0.15, 0.08], on ? 1 : 0.15);
      for (const s of [-1, 1]) { eye(s * 0.085, 0.82, 0.115, 0.075, [0.15, 0.08, 0.04], { ball: [1, 1, 0.97], frame: M0, look: 0.1, lid: [...dim(A, 0.75), -6] }); put('sphere', trs(s * 0.2, 0.05 + Math.max(0, Math.sin(walk + s)) * 0.1, 0.1, 0, 0, 0, 0.11, 0.07, 0.19), DARK); if (near) put('box', trs(s * 0.2, 0.012 + Math.max(0, Math.sin(walk + s)) * 0.1, 0.1, 0, 0, 0, 0.21, 0.03, 0.37), [0.85, 0.83, 0.78]); }
      put('capsule', mul(M0, trs(0, 0.66, 0.185, 0, 0, flat, 0.018, 0.14, 0.018)), DARK); sticks((k, m, ...o) => put(k, mul(M0, m), ...o), near, [-1, 0, 1].map(s => [s * 0.11, 0.34, 0.33]), 0.055, 0.34); put('box', mul(M0, trs(0, 0.34, 0.37, 0, 0, 0, 0.36, 0.05, 0.05)), DARK, -7);
    } else if (T.body === 'meter') {                       // a parking meter that has had enough
      const hop = Math.abs(Math.sin(walk * 0.7)) * 0.18, sway = Math.sin(walk * 0.7) * 0.1, M0 = trs(0, hop, 0, 0, 0, sway), swing = s => 0.4 + wind * 2.2 + hit * 0.9 + (s > 0 ? cock * 2.1 + flung * 0.6 + dip * 1.3 : (q.flap || 0) * 0.3), coin = (P, k) => { put('cyl', mul(P, trs(0, 0, 0, 0, flat, 0, 0.13 * k, 0.035 * k, 0.13 * k)), GOLD, near ? -4 : 0.25); if (near) for (const z of [-0.018, 0.018]) put('torus', mul(P, trs(0, 0, z * k, 0, flat, 0, 0.115 * k, 0.1 * k, 0.115 * k)), GOLD, -4); };
      if (lp < 1 && lp > 0.22 && lp < 0.5) put('cyl', mul(M0, trs(0.1 * span(lp, 0.35, 0.5), 1.13, 0.18 + 0.2 * span(lp, 0.22, 0.42), 0, 0, flat, 0.1, 0.03, 0.1)), GOLD, 0.4);        // another one out of its own slot
      put('cyl', mul(M0, trs(0, 0.05, 0, 0, 0, 0, 0.3, 0.07, 0.3)), B); if (near) { put('torus', mul(M0, trs(0, 0.085, 0, 0, 0, 0, 0.28, 0.3, 0.28)), B, -4); for (let i = 0; i < 6; i++) put('hex', mul(M0, trs(Math.cos(i * 1.047) * 0.22, 0.1, Math.sin(i * 1.047) * 0.22, 0, 0, 0, 0.03, 0.04, 0.03)), [0.7, 0.7, 0.72], -4); put('torus', mul(M0, trs(0, 0.98, 0, 0, 0, 0, 0.085, 0.2, 0.085)), B, -4); }
      put('cyl', mul(M0, trs(0, 0.57, 0, 0, 0, 0, 0.068, 1, 0.068)), dim(A, 0.7)); clay('body', mul(M0, trs(0, 1.3, 0)), A, B);
      put('box', mul(M0, trs(0, 1.58, 0.17, 0, 0, 0, 0.32, 0.15, 0.03)), DARK); put('box', mul(M0, trs(0, 1.58, 0.187, 0, 0, 0, 0.24, 0.05, 0.02)), [1, 0.15, 0.1], Math.sin(clock * 5) > -0.3 ? 1 : 0.1); put('box', mul(M0, trs(0, 1.15, 0.155, 0, 0, 0, 0.26, 0.06, 0.03)), DARK); put('box', mul(M0, trs(0, 1.15, 0.17, 0, 0, 0, 0.1, 0.02, 0.03)), GOLD, 0.3); if (near) put('cyl', mul(M0, trs(0.2, 1.2, 0.15, 0, flat, 0, 0.03, 0.05, 0.03)), GOLD, -4);
      for (const s of [-1, 1]) {
        eye(s * 0.115, 1.36, 0.145, 0.075, [0.12, 0.2, 0.35], { ball: [1, 1, 0.97], frame: M0, look: 0.08, lid: [...dim(A, 0.6), -4] });
        const arm = mul(M0, trs(s * 0.3, 1.15, 0, 0, -swing(s), s * 0.35 * (1 - (s > 0 ? dip * 1.6 : 0)))); if (near) for (let i = 0; i < 9; i++) put('torus', mul(arm, trs(0, -0.03 - i * 0.045, 0, 0, 0, 0, 0.032, 0.09, 0.032)), B, -4); else put('cyl', mul(arm, trs(0, -0.22, 0, 0, 0, 0, 0.04, 0.44, 0.04)), B);
        put('sphere', mul(arm, trs(0, -0.47, 0, 0, 0, 0, 0.085, 0.09, 0.07)), [0.95, 0.95, 0.95], -7); if (near) { for (let i = -1; i < 2; i++) put('capsule', mul(arm, trs(i * 0.045, -0.54, 0.05, 0, -0.7, 0, 0.026, 0.1, 0.026)), [0.95, 0.95, 0.95], -7); put('torus', mul(arm, trs(0, -0.4, 0, 0, 0, 0, 0.06, 0.16, 0.055)), [0.95, 0.95, 0.95], -7); }
        if (s < 0 || fresh > 0.05) coin(mul(arm, trs(0, -0.54, 0.1)), s < 0 ? 1 : fresh);
      }
    } else if (T.body === 'cat') {
      const lope = q.air > 0 ? 0 : Math.sin(walk * 0.8) * 0.04, tabby = W.city, S2 = tabby ? D : A;
      legs(0.135, 0.4, -0.49, 0.64, A); clay('body', trs(0, 0.76 + lope, 0), A, B, S2); clay('head', trs(0, 0.88 + lope, 0.55), A, B, S2); clay('jaw', trs(0, 0.9 + lope, 0.74, 0, 0.05 + jaw * 0.5), B); nose(0.985 + lope, 0.925, 0.028, [0.72, 0.34, 0.34]);
      if (jaw > 0.05) put('sphere', trs(0, 0.915 + lope, 0.82, 0, 0.2, 0, 0.05, 0.035, 0.07), [0.5, 0.1, 0.12], -2.1); fangs([[0.034, 0.905 + lope, 0.9, 0.075], [0.028, 0.9 + lope - jaw * 0.05, 0.865, 0.045, 1]]); whiskers(0.94 + lope, 0.89, 0.18, 0.05);
      for (const s of [-1, 1]) { clay(tabby ? 'sharp' : 'ear', trs(s * 0.1, tabby ? 1.12 + lope : 1.1 + lope, 0.63, s * 0.35, -0.1 - jaw * 0.6, s * -0.3), A, [0.75, 0.45, 0.42, 0]); eye(s * 0.076, 1.045 + lope, 0.803, 0.033, [0.8, 0.95, 0.25], { e: 0.4, slit: 1, lid: [...D, FUR] }); }
      const n = near ? 14 : 7; rope(Array.from({ length: n }, (_, j) => { const i = j / (n - 1) * 6; return [Math.sin(clock * 3 + i * 0.6) * i * 0.03, 0.84 + lope - i * 0.07 + Math.max(0, i - 3) ** 1.3 * 0.14, -0.62 - i * 0.125]; }), k => 0.056 - k * 0.012, A, near ? FUR : 0, i => i > n * 0.82 || tabby && i % 3 === 1 ? [...dim(A, 0.3)] : A);
    } else if (T.body === 'frog') {
      if (hit > 0.02) { const l = 0.3 + hit * 0.95; put('cyl', trs(0, 0.46, 0.35 + l / 2, 0, flat + 0.05, 0, 0.035, l, 0.035), [0.98, 0.4, 0.48], -2.1); put('sphere', trs(0, 0.45, 0.35 + l, 0, 0, 0, 0.075, 0.055, 0.09), [0.98, 0.4, 0.48], -2.1); }       // tongue first
      const toad = T.skin === 'toad', puffed = q.fuse > 0 ? 1.25 + Math.sin(clock * 30) * 0.08 : 1 + Math.sin(clock * 5 + (q.phase0 || 0)) * 0.03, up = q.air > 0, bob = up ? 0 : Math.abs(Math.sin(walk * 0.6)) * 0.16, SPOT = [...dim(A, toad ? 1.4 : 0.5), -2.1];
      const P0 = trs(0, 0.37 + bob, 0, 0, up ? 0.3 : 0, 0, puffed); clay('body', P0, A, B, SPOT, DARK); put('sphere', trs(0, 0.37 + bob, 0.32, 0, 0, 0, 0.17, 0.09 * puffed ** 2, 0.1 * puffed ** 2), B, near ? -2.1 : 0);
      for (const s of [-1, 1]) {
        eye(s * 0.2, 0.275, 0.29, 0.084, [1, 0.82, 0.18], { e: 0.2, slit: -1, frame: P0, lid: [...A, -2.1], tilt: 0.3, look: 0.5 });
        clay('thigh', trs(s * 0.2, 0.26 + bob, -0.12, s * 0.15, up ? 1.5 : 0, 0, s, 1, 1), A, B, SPOT); clay('foot', up ? trs(s * 0.32, 0.27, -0.39, 0, 2.2) : trs(s * 0.385, 0.045, -0.115, s * 0.5), A);
        clay('arm', trs(s * 0.23, 0.34 + bob * 0.8, 0.22, s * 0.2, up ? -0.7 : 0, 0, s, 1, 1), A);
      }
      if (toad) { for (let i = 0; i < (near ? 22 : 8); i++) { const a = i * 2.4, w = Math.sqrt((i + 0.5) / 22), x = Math.cos(a) * w * 0.27, z = Math.sin(a) * w * 0.3 - 0.1; clay('wart', mul(P0, trs(x, 0.235 * Math.sqrt(Math.max(0.05, 1 - (x / 0.36) ** 2 - ((z + 0.03) / 0.5) ** 2)) - z * 0.28 - 0.02, z, 0, 0, 0, 0.6 + (i % 3) * 0.25)), SPOT); } sticks((k, m, ...o) => put(k, m, ...o), near, [-1, 0, 1].map(s => [s * 0.11, 0.74 * puffed + bob, -0.14]), 0.05, 0.34, flat); if (near) put('torus', trs(0, 0.7 * puffed + bob, -0.14, 0, flat, 0, 0.17, 0.12, 0.09), DARK, -7); }
    } else if (T.body === 'gator') {
      const sway = Math.sin(walk * 0.9) * 0.16, gape = q.slide > 0 ? 0.55 : (0.1 + Math.max(0, Math.sin(clock * 1.7 + (q.phase0 || 0))) * 0.25) * (1 - hit) + wind * 0.85, IVORY = [0.97, 0.96, 0.86], S2 = [...dim(A, 0.6), -17];
      legs(0.32, 0.4, -0.45, 0.32, A); clay('body', trs(0, 0.36, 0), A, B, S2);
      const n = near ? 15 : 8, line = Array.from({ length: n }, (_, j) => { const i = j / (n - 1) * 7; return [sway * (i + 0.4) * 0.33 * Math.sin(1 + i * 0.35), 0.32 - i * 0.03, -0.72 - i * 0.2]; }), wide = k => 0.215 * (1 - k) ** 0.8 + 0.018; rope(line, wide, A, near ? -17 : 0, i => i % 3 === 1 ? S2 : A);
      for (let i = 0; i < n - 1; i++) for (const s of i < n * 0.55 ? [-1, 1] : [0]) put('cone', trs(line[i][0] + s * 0.07, line[i][1] + wide(i / (n - 1)) + 0.02, line[i][2], 0, -0.4, s * -0.25, 0.035, 0.12, 0.06), S2, near ? -17 : 0);
      const upper = trs(0, 0.44, 0.85, 0, -gape * 0.6, 0), lower = trs(0, 0.36, 0.85, 0, gape * 0.4, 0); clay('head', upper, A, B); clay('jaw', lower, A, B);
      put('sphere', mul(lower, trs(0, 0.045, 0.3, 0, 0, 0, 0.1, 0.02, 0.28)), [0.85, 0.35, 0.36], -2.1); put('sphere', mul(upper, trs(0, -0.035, 0.3, 0, 0, 0, 0.1, 0.025, 0.32)), [0.7, 0.25, 0.27], -2.1);
      const teeth = close ? 9 : 5; for (const s of [-1, 1]) { for (let i = 0; i < teeth; i++) { const k = i / (teeth - 1), h = 0.06 + (i % 3 === 1 ? 0.035 : 0); put('cone', mul(upper, trs(s * (0.155 - k * 0.04), -0.06, 0.12 + k * 0.56, 0, Math.PI, 0, 0.016, h, 0.016)), IVORY, -2.1); if (i < teeth - 1) put('cone', mul(lower, trs(s * (0.15 - k * 0.045), 0.05, 0.16 + k * 0.52, 0, 0, 0, 0.015, h * 0.9, 0.015)), IVORY, -2.1); } eye(s * 0.155, 0.142, 0.096, 0.052, [1, 0.8, 0.12], { e: 0.45, slit: 1, frame: upper, lid: S2, look: 0.7 }); }
    } else if (T.body === 'turtle') {
      const E = [...dim(A, 0.6), -17], bite2 = hit * 0.5 - wind * 0.14, CREAM = [0.8, 0.72, 0.46, -2.1];
      for (const s of [-1, 1]) for (const [z, o] of [[0.42, 0], [-0.42, 2]]) { const k = Math.sin(walk + o + s) * 0.35; clay('leg', trs(s * 0.4, 0.27, z, s * (z > 0 ? -0.3 : 0.5) + k, 0, s * Math.max(0, Math.cos(walk + o + s)) * 0.12, s, 1, z > 0 ? 1 : -1), A, B, E); }
      clay('body', trs(0, 0.42, 0), [...B, -2.1], CREAM, [...dim(B, 0.45), 0]); if (bite2 > 0.02) put('cyl', trs(0, 0.44, 0.55 + bite2 * 0.5, 0, flat, 0, 0.115, bite2 + 0.2, 0.115), A); clay('head', trs(0, 0.47, 0.6 + bite2), A, CREAM, E); put('cone', trs(0, 0.32, -0.8, 0, -flat, 0, 0.07, 0.35, 0.07), A);
      if (near) for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.39; put('cone', trs(Math.sin(a) * 0.34, 0.74, Math.cos(a) * 0.4, a, 0.35, 0, 0.05, 0.11, 0.05), dim(B, 0.8), -2.1); }
      for (const s of [-1, 1]) eye(s * 0.118, 0.608, 1.054 + bite2, 0.037, [1, 0.5, 0.1], { e: 0.4, lid: E, look: 0.6, tilt: 0.5 });
    } else if (T.body === 'walrus') {                      // Nigel: plum coat, mustard cap, far too much dynamite
      const HIDE = [0.5, 0.36, 0.3, -2.1], COAT = [0.42, 0.13, 0.34, -7], TRIM = [0.92, 0.68, 0.16, -7], IVORY = [0.97, 0.94, 0.84], sway = Math.sin(walk) * 0.08, S0 = trs(0, 0, 0, 0, 0, sway);
      for (const s of [-1, 1]) clay('foot', trs(s * 0.22, 0.09, 0.08 + s * Math.sin(walk) * 0.16, s * 0.25), HIDE);
      clay('body', mul(S0, trs(0, 0.8, 0)), COAT, TRIM); clay('head', mul(S0, trs(0, 1.45, 0.03)), HIDE, [0.68, 0.52, 0.44, -2.1]);
      for (const s of [-1, 1]) {
        clay('tusk', trs(s * 0.1, 1.45, 0.36, 0, 0, s * 0.06), IVORY); eye(s * 0.13, 1.7, 0.288, 0.045, [0.12, 0.07, 0.05], { lid: HIDE, tilt: -0.3 }); put('capsule', trs(s * 0.13, 1.775, 0.3, 0, 0, flat + s * -0.3, 0.02, 0.1, 0.022), [0.2, 0.13, 0.1], near ? FUR : 0);
        clay('arm', trs(s * 0.4, 1.25, 0.1, 0, -0.9 - (q.flap || 0) * 0.3, s * 0.3, s, 1, 1), HIDE, COAT, TRIM); put('box', trs(s * 0.2, 0.98, 0.385, 0, -0.15, 0, 0.07, 0.75, 0.05), [0.13, 0.14, 0.12], -7);
        if (near) for (let i = 0; i < 9; i++) put('cylFar', trs(s * (0.09 + (i % 3) * 0.045), 1.4 - Math.floor(i / 3) * 0.006, 0.4 - (i % 3) * 0.02, 0, -0.2, s * (0.15 + (i % 3) * 0.15), 0.005, 0.15, 0.005), [0.92, 0.88, 0.76]);
      }
      nose(1.59, 0.42, 0.062, [0.2, 0.12, 0.1]); if (near) for (let i = 0; i < 3; i++) put('cyl', trs(0, 1.32 - i * 0.12, 0.4 + i * 0.012, 0, flat, 0, 0.028, 0.03, 0.028), GOLD, -4);
      put('cyl', trs(0, 1.86, 0, 0, -0.08, 0, 0.3, 0.13, 0.3), TRIM, near ? -7 : 0); put('cyl', trs(0, 1.93, -0.01, 0, -0.08, 0, 0.34, 0.05, 0.34), TRIM, near ? -7 : 0); if (near) { put('torus', trs(0, 1.93, -0.01, 0, -0.08, 0, 0.335, 0.3, 0.335), TRIM, -7); put('torus', trs(0, 1.81, 0, 0, -0.08, 0, 0.3, 0.2, 0.3), COAT, -7); put('sphere', trs(0, 1.88, 0.29, 0, 0, 0, 0.05, 0.06, 0.025), GOLD, -4); } put('sphere', trs(0, 1.795, 0.28, 0, 0.25, 0, 0.2, 0.018, 0.16), COAT, -2.1);
      // The vest: a row of sticks, tape, a timer and a light that quickens
      put('box', trs(0, 0.92, 0.41, 0, -0.1, 0, 0.72, 0.3, 0.07), [0.17, 0.19, 0.14], -7); sticks(put, near, [-2, -1, 0, 1, 2].map(i => [i * 0.13, 0.92, 0.49 - Math.abs(i) * 0.02]), 0.055, 0.36, -0.1);
      put('box', trs(0, 0.92, 0.54, 0, -0.1, 0, 0.66, 0.05, 0.03), [0.75, 0.75, 0.7]); put('box', trs(0, 1.08, 0.54, 0, -0.1, 0, 0.2, 0.11, 0.05), DARK); if (near) { put('box', trs(-0.03, 1.08, 0.567, 0, -0.1, 0, 0.11, 0.055, 0.008), [1, 0.2, 0.1], 0.6); for (let i = -1; i < 2; i++) put('capsule', trs(i * 0.16, 1.13, 0.5, 0, 0.3, flat + i * 0.3, 0.008, 0.2, 0.008), [[0.1, 0.4, 0.9], [0.9, 0.75, 0.1], [0.1, 0.7, 0.3]][i + 1]); }
      put('sphere', trs(0.065, 1.08, 0.57, 0, 0, 0, 0.026), [1, 0.1, 0.08], Math.sin(clock * (q.fuse > 0 ? 45 : 7)) > 0 ? 1 : 0.1);
      put('box', trs(0.5, 0.72, -0.12, 0.2, 0, 0.1, 0.24, 0.42, 0.5), [0.6, 0.42, 0.25], near ? -7 : 0); if (near) { put('box', trs(0.62, 0.8, -0.1, 0.2, 0, 0.1, 0.03, 0.24, 0.52), [0.5, 0.34, 0.2], -7); put('cyl', trs(0.64, 0.74, -0.1, 0.2, 0, flat + 0.1, 0.03, 0.03, 0.03), GOLD, -4); for (let i = 0; i < 4; i++) put('box', trs(0.47 + i * 0.03, 0.95 + (i % 2) * 0.03, -0.12, 0.2, 0, 0.1 + i * 0.08, 0.012, 0.16, 0.3), [0.95, 0.94, 0.9]); } else put('box', trs(0.51, 0.94, -0.12, 0.2, 0, 0.1, 0.18, 0.12, 0.34), [0.95, 0.94, 0.9]);
    } else if (T.skin === 'mozzie') {
      const buzz = Math.sin(clock * 70 + (q.phase || 0)) * 0.7;
      put('sphere', trs(0, 0.05, 0.05, 0, 0, 0, 0.13, 0.13, 0.17), A); put('sphere', trs(0, -0.03, -0.28, 0, -0.35, 0, 0.1, 0.1, 0.28), B, 0.1); put('sphere', trs(0, 0.08, 0.27, 0, 0, 0, 0.1), A); put('cone', trs(0, 0, 0.55, 0, flat + 0.25, 0, 0.02, 0.5, 0.02), DARK);
      for (const s of [-1, 1]) {
        put('sphere', trs(s * 0.07, 0.11, 0.31, 0, 0, 0, 0.065), [0.85, 0.1, 0.1], 0.5); put('box', mul(trs(s * 0.08, 0.15, 0, s * 0.4, 0, s * buzz), trs(s * 0.34, 0, 0, 0, 0, 0, 0.68, 0.012, 0.18)), [0.8, 0.88, 0.95], 0.2);
        for (let i = 0; i < 3; i++) { put('cyl', trs(s * 0.18, -0.05, 0.12 - i * 0.12, 0, 0, s * 1, 0.012, 0.3, 0.012), DARK); put('cyl', trs(s * 0.31, -0.3, 0.12 - i * 0.14, 0, 0, s * -0.1, 0.01, 0.38, 0.01), DARK); }
      }
    } else if (T.skin === 'drone') {
      const blink = Math.sin(clock * 8 + (q.phase || 0)) > 0, GREY = [0.35, 0.37, 0.42];
      put('box', trs(0, 0, 0, 0, 0, 0, 0.44, 0.13, 0.58), A); put('sphere', trs(0, 0.06, -0.02, 0, 0, 0, 0.2, 0.11, 0.29), A); if (near) { put('box', trs(0, 0, 0, 0, 0, 0, 0.46, 0.03, 0.6), DARK); put('sphere', trs(0, 0.1, 0.12, 0, 0.2, 0, 0.13, 0.07, 0.14), DARK); for (let i = 0; i < 4; i++) put('box', trs(0, 0.165 - i * 0.004, -0.06 - i * 0.045, 0, 0, 0, 0.16, 0.012, 0.018), DARK); for (const s of [-1, 1]) put('box', trs(s * 0.225, 0.02, -0.05, 0, 0, 0, 0.012, 0.05, 0.3), C, 0.35); }
      const G = trs(0, -0.03, 0.34, Math.sin(clock * 1.3) * 0.3, 0.1); put('sphere', mul(G, trs(0, 0, 0, 0, 0, 0, 0.11)), DARK); put('cyl', mul(G, trs(0, 0, 0.09, 0, flat, 0, 0.07, 0.06, 0.07)), GREY, near ? -4 : 0); put('sphere', mul(G, trs(0, 0, 0.115, 0, 0, 0, 0.054, 0.054, 0.03)), [1, 0.15, 0.1], 1); put('sphere', trs(0, 0.2, -0.2, 0, 0, 0, 0.03), [0.2, 1, 0.4], blink ? 1 : 0.1);
      if (fresh > 0.05) for (const [w, h, l, c] of [[0.42, 0.32, 0.42, B], [0.08, 0.33, 0.43, [0.92, 0.86, 0.7]]]) put('box', trs(0, -0.13 - 0.16 * fresh, 0, (1 - fresh) * 3, 0, 0, w * fresh, h * fresh, l * fresh), c, near ? -7 : 0);        // the next parcel folds itself up
      for (const s of [-1, 1]) {
        put('cyl', trs(s * 0.24, -0.2, 0, 0, 0, s * 0.12, 0.018, 0.4, 0.018), DARK); put('capsule', trs(s * 0.265, -0.4, 0, 0, flat, 0, 0.02, 0.5, 0.02), DARK);
        for (const k of [-1, 1]) { put('cyl', between([s * 0.15, 0, k * 0.2], [s * 0.52, 0.08, k * 0.5], 0.028), DARK); put('cyl', trs(s * 0.52, 0.11, k * 0.5, 0, 0, 0, 0.055, 0.11, 0.055), GREY, near ? -4 : 0); if (near) { put('torus', trs(s * 0.52, 0.17, k * 0.5, 0, 0, 0, 0.32, 0.08, 0.32), DARK); put('cone', trs(s * 0.52, 0.22, k * 0.5, 0, 0, 0, 0.035, 0.06, 0.035), GREY, -4); put('sphere', trs(s * 0.52, 0.045, k * 0.5, 0, 0, 0, 0.022), k > 0 ? [0.2, 1, 0.3] : [1, 0.15, 0.1], 0.9); } for (const a of [0, flat]) put('box', trs(s * 0.52, 0.19, k * 0.5, clock * 38 * s * k + a, 0.1, 0, 0.6, 0.01, 0.045), GREY); }
      }
    } else {                                               // birds
      const K = kin(T), long = { 'owl.parrot': 0.74, 'owl.pigeon': 0.7, 'owl.vulture': 0.95 }[K] || 0.8, pig = K === 'owl.pigeon', vul = K === 'owl.vulture', par = K === 'owl.parrot';
      const beat = q.part ? 0.3 : q.dive > 0 ? 0.75 : pig ? Math.sin((q.beat || 0) * 1.3) * 0.75 : vul ? Math.sin((q.beat || 0) * 0.5) * 0.35 : Math.sin(q.beat || 0) * 0.6, INK = [0.07, 0.07, 0.09, FUR], late = Math.sin((q.beat || 0) * (pig ? 1.3 : vul ? 0.5 : 1) - 0.8) * (vul ? 0.3 : 0.5);
      const coat = par ? [A, [...(B[0] + B[1] + B[2] > 0.4 ? B : C), FUR], [...C, FUR], [0.08, 0.2, 0.75, FUR]] : pig ? [A, B, dim(A, 0.8), INK] : vul ? [A, B, dim(A, 1.4), INK] : [A, dim(A, 0.62), B, dim(A, 0.4)];
      if (pig) clay('body', trs(0, 0, 0), A, B, [0.16, 0.5, 0.38, FUR], [0.5, 0.25, 0.52, FUR]); else if (par) clay('body', trs(0, 0, 0), A, [0.95, 0.93, 0.88, 0]); else clay('body', trs(0, 0, 0), A, B, dim(A, 0.45));
      clay('tail', trs(0, 0.03, -0.28, 0, 0.12 + Math.max(0, q.grab || 0) * -0.4), ...coat);
      if (vul) {
        const SKIN = [0.86, 0.42, 0.36, -2.1]; clay('ruff', trs(0, 0.07, 0.34), [0.9, 0.87, 0.82, FUR]); clay('head', trs(0, 0.08, 0.36), SKIN); clay('beak', trs(0, 0.16, 0.7), [0.88, 0.78, 0.55, -2.1]); for (const s of [-1, 1]) eye(s * 0.066, 0.208, 0.688, 0.025, [0.95, 0.6, 0.1], { lid: SKIN, look: 0.8 });
      } else if (par) { clay('beak', trs(0, 0.1, 0.46), [0.93, 0.88, 0.75, -2.1], [0, 0, 0], [0.12, 0.1, 0.1, -2.1]); for (const s of [-1, 1]) eye(s * 0.112, 0.135, 0.479, 0.032, [1, 0.8, 0.15], { e: 0.2, lid: [0.8, 0.78, 0.72, 0], look: 0.9 }); }
      else if (pig) { put('cone', trs(0, 0.255, 0.57, 0, flat + 0.35, 0, 0.03, 0.13, 0.03), DARK, -2.1); for (const s of [-1, 1]) { put('sphere', trs(s * 0.016, 0.285, 0.545, 0, 0, 0, 0.02, 0.016, 0.026), [0.95, 0.95, 0.95]); eye(s * 0.092, 0.315, 0.499, 0.03, [1, 0.45, 0.08], { e: 0.4, look: 0.9 }); } }
      else { put('cone', trs(0, 0.07, 0.575, 0, flat + 0.9, 0, 0.032, 0.12, 0.036), [0.2, 0.16, 0.12], -2.1); for (const s of [-1, 1]) eye(s * 0.093, 0.135, 0.508, 0.062, [1, 0.74, 0.1], { e: 0.4, look: 0.15, lid: [...dim(A, 0.6), FUR] }); }
      for (const s of [-1, 1]) {
        const arm = trs(s * 0.13, 0.08, 0.06, 0, 0, s * beat, s, 1, 1), tip = mul(arm, trs(long, 0, 0.0, 0, 0, late * 0.8)); clay('bone', arm, A); clay('wing', arm, ...coat); if (kept(arm)) { tools.clay('bone2', tip, A); tools.clay('tip', tip, ...coat); }
        if (!(q.grab > 0.05)) clay('foot', trs(s * 0.08, -0.15, 0.02, 0, 0.9), pig ? [0.95, 0.4, 0.35, -2.1] : [0.85, 0.66, 0.3, -2.1]);
      }
    }
    if (T.body === 'owl' && whole && q.grab > 0.05 && T.skin !== 'drone' && T.skin !== 'mozzie') for (const s of [-1, 1]) {       // feet first
      const g = Math.min(1, q.grab), foot = [s * 0.12, -0.24 - g * 0.12, 0.1 + g * 0.36]; put('cyl', between([s * 0.09, -0.16, 0.05], foot, 0.03), [0.95, 0.7, 0.2]);
      for (const k of [-1, 0, 1]) put('cone', trs(foot[0] + k * 0.05, foot[1], foot[2] + 0.07, 0, flat + 0.5 - g * 0.3, k * 0.3, 0.024, 0.19 * g, 0.024), DARK);
    }
    if (whole && throws(T) && fresh > 0.05 && !['critter', 'meter', 'snowman', 'scorpion', 'snake'].includes(T.body)) put('sphere', trs(0, T.mid + 0.08, T.nose + (T.body === 'turtle' ? 0.35 : 0.08), 0, 0, 0, 0.17 * fresh), T.toss || W.B.ball, 0.15);       // carries it in its mouth
    if (T.boss && T.crown) crown(...T.crown, 0.15);
  }
  function drawGiant(M, q, L) {
    const T = TYPES[q.type], flat = Math.PI / 2, walk = q.phase || 0, st = q.st || 0, { p: lp, hit, dip, fresh } = motion(q), { put, clay, eye, rope, near, close } = dressed(M, q, L, T, m => m, 1), BLACK = [0.06, 0.06, 0.08], CHROME = [0.75, 0.77, 0.8];
    if (T.body === 'robot') {
      // Every panel has a place on the lorry and a place on the robot, and slides between the two
      const k0 = q.morph ?? 1, k = k0 * k0 * (3 - 2 * k0), MUD = T.coat, CREAM = [0.86, 0.8, 0.62], RUST = [0.62, 0.3, 0.12], SLIME = T.scarf, STEEL = [0.34, 0.36, 0.38], HAZARD = [0.95, 0.65, 0.08], SEAM = dim(MUD, 0.55);
      const mix = (a, b) => a.map((v, i) => lerp(v, b[i], k)), pose = (a, b) => { const v = mix(a, b); return trs(v[0], v[1], v[2], 0, v[3] || 0, v[4] || 0); };
      const box = (P, x, y, z, w, h, l, c, e) => put('box', mul(P, trs(x, y, z, 0, 0, 0, w, h, l)), c, e), pipe = (P, a, b, r, c = CHROME, e = -4) => put('cyl', mul(P, between(a, b, r)), c, near ? e : 0);
      const stride = k * Math.sin(walk), lift = s => q.state === 'stomp' && s > 0 ? Math.sin(Math.min(1, st / 1.05) * Math.PI) * 2.6 : k * Math.max(0, Math.cos(walk) * s) * 0.7;
      const hop = pose([0, 2.45, -1.4, 0], [0, 7.3, 0, -flat]);                                  // the hopper becomes the chest
      const bolts = (P, w, h, z, n) => { if (near) for (const s of [-1, 1]) for (let i = 0; i < n; i++) { put('hex', mul(P, trs(s * w, (i / (n - 1) - 0.5) * h, z, 0, flat, 0, 0.05, 0.05, 0.05)), STEEL, -4); put('hex', mul(P, trs((i / (n - 1) - 0.5) * w * 2, s * h / 2, z, 0, flat, 0, 0.05, 0.05, 0.05)), STEEL, -4); } };
      // An armour plate with its corners cut off, a seam round it and a raised middle
      const plate = (P, x, y, z, w, h, d, c, inner = dim(c, 0.82)) => { if (!near) { box(P, x, y, z, w, h, d, c); return; } box(P, x, y, z, w, h * 0.78, d, c); box(P, x, y, z, w * 0.8, h, d, c); box(P, x, y, z + d * 0.12, w * 0.74, h * 0.7, d, inner); box(P, x, y, z, w * 0.99, 0.05, d * 1.03, SEAM); };
      if (near) {                                          // rams, hoses, grilles, rust streaks and a number plate
        for (const s of [-1, 1]) {
          for (let i = 0; i < 6; i++) box(hop, s * 1.71, -0.35, -1.65 + i * 0.66, 0.09, 1.7, 0.1, STEEL, -4);
          for (const z of [-1, 1.1]) { pipe(hop, [s * 1.3, 1.62, z - 0.75], [s * 1.3, 1.62, z + 0.75], 0.12); pipe(hop, [s * 1.3, 1.62, z + 0.15], [s * 1.3, 1.62, z + 0.85], 0.18, RUST); put('sphere', mul(hop, trs(s * 1.3, 1.62, z - 0.78, 0, 0, 0, 0.19)), STEEL, -4); }
          for (let i = 0; i < 5; i++) box(hop, s * 1.735, -0.9 + (i * 0.37) % 0.6, -1.5 + i * 0.72, 0.02, 0.5 + (i % 3) * 0.2, 0.12, RUST);
          for (let i = 0; i < 9; i++) { const a = i / 8 * Math.PI, b = (i + 1) / 8 * Math.PI; if (i < 8) pipe(hop, [s * (0.9 + Math.sin(a) * 0.35), -1.6 - Math.sin(a) * 0.14, -1.5 + i * 0.3], [s * (0.9 + Math.sin(b) * 0.35), -1.6 - Math.sin(b) * 0.14, -1.2 + i * 0.3], 0.07, BLACK, -2.1); }
        }
        for (let i = 0; i < 7; i++) box(hop, 0, 1.55, -1.7 + i * 0.55, 2.2, 0.08, 0.16, STEEL, -4); bolts(hop, 1.62, 2.8, 2.1, 7);
        for (const x of [-1.62, 1.62]) for (const y of [-1.42, 1.42]) pipe(hop, [x, y, -2.05], [x, y, 2.05], 0.12, SEAM, 0);
        for (let i = 0; i < 8; i++) put('box', mul(hop, trs(-1.2 + i * 0.34, -1.55, 1.45, 0, 0, 0.6, 0.14, 0.05, 0.5)), i % 2 ? BLACK : HAZARD);
      }
      box(hop, 0, 0, 0, 3.4, 3, 4.2, MUD); for (const z of [-1.4, 0, 1.4]) box(hop, 0, 0, z, 3.55, 3.12, 0.18, RUST);
      box(hop, 0, -1.52, -0.3, 2.2, 0.1, 2.4, BLACK); for (let i = 0; i < 5; i++) put('sphere', mul(hop, trs(-0.8 + i * 0.4, -1.55, -0.9 + (i * 0.37) % 0.8, 0, 0, 0, ...[0.36, 0.2, 0.45].map(v => v * (0.25 + 0.75 * fresh)))), SLIME, 0.2 + dip * 0.6);        // brewing more
      if (near) for (let i = 0; i < 10; i++) put('sphere', mul(hop, trs(-0.95 + (i * 0.73) % 1.9, -1.62 - Math.max(0, Math.sin(clock * 2 + i * 1.7)) * 0.08, -1.25 + (i * 0.47) % 1.9, 0, 0, 0, 0.09 + (i % 3) * 0.04)), SLIME, 0.45);
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) box(hop, s * 1.72, 0.9, -1.5 + i, 0.06, 0.3, 0.5, i % 2 ? BLACK : HAZARD);
      const cab = pose([0, 1.95, 2.6, 0], [0, 4.6, 0.1, 0]);                                    // the cab becomes the hips
      if (near) { for (let i = 0; i < 6; i++) box(cab, 0, -0.18 - i * 0.075, 0.965, 1.5, 0.035, 0.05, BLACK); box(cab, 0, -0.76, 1.08, 0.9, 0.2, 0.03, [0.95, 0.8, 0.15]); for (let i = 0; i < 6; i++) box(cab, -0.3 + i * 0.12, -0.76, 1.1, 0.05, 0.12, 0.02, BLACK); for (const s of [-1, 1]) { put('capsule', mul(cab, trs(s * 0.55, 0.32, 1, 0, 0, s * 0.9, 0.022, 0.9, 0.022)), BLACK); pipe(cab, [s * 1.45, 0.75, 0.8], [s * 1.62, 0.5, 0.85], 0.035, BLACK); box(cab, s * 1.64, 0.4, 0.82, 0.26, 0.55, 0.12, BLACK, -2.1); box(cab, s * 1.46, -0.05, 0, 0.03, 1.6, 1.1, dim(CREAM, 0.85)); box(cab, s * 1.475, 0.45, 0, 0.02, 0.6, 0.85, [0.1, 0.14, 0.18], -2.1); box(cab, s * 1.48, -0.1, -0.35, 0.05, 0.06, 0.25, CHROME, -4); put('cyl', mul(cab, trs(s * 0.8, 1.08, 0.4, 0, 0, 0, 0.19, 0.08, 0.19)), BLACK); put('sphere', mul(cab, trs(s * 0.8, 1.14, 0.4, 0, 0, 0, 0.16, 0.2, 0.16)), [1, 0.5, 0.05], Math.sin(clock * 9 + s) > 0 ? 1 : 0.2); pipe(cab, [s * 1.35, 0.05, -1], [s * 1.35, 1.6, -1], 0.12); pipe(cab, [s * 1.35, 1.6, -1], [s * 1.35, 1.85, -1.18], 0.12); for (let i = 0; i < 5; i++) put('torus', mul(cab, trs(s * 1.35, 0.3 + i * 0.22, -1, 0, 0, 0, 0.14, 0.16, 0.14)), STEEL, -4); } }
      box(cab, 0, 0, 0, 2.9, 2.1, 1.9, CREAM); box(cab, 0, 0.4, 0.93, 2.5, 0.8, 0.1, [0.12, 0.16, 0.2], near ? -2.1 : 0); box(cab, 0, -0.75, 0.97, 3, 0.35, 0.2, STEEL, near ? -4 : 0);
      for (const s of [-1, 1]) { put('sphere', mul(cab, trs(s * 1.05, -0.35, 0.96, 0, 0, 0, 0.24, 0.24, 0.12)), [1, 0.9, 0.6], 0.9); if (near) put('torus', mul(cab, trs(s * 1.05, -0.35, 0.98, 0, flat, 0, 0.26, 0.3, 0.26)), CHROME, -4); }
      const wheel = (P, x, y, z) => {
        const at = (mesh, a, c, e) => put(mesh, mul(P, a), c, e); at('cyl', trs(x, y, z, 0, 0, flat, near ? 0.68 : 0.72, 0.5, near ? 0.68 : 0.72), BLACK); at('cyl', trs(x, y, z, 0, 0, flat, 0.34, 0.54, 0.34), CREAM); if (!near) return;
        for (const i of [-1, 1]) { at('torus', trs(x + i * 0.17, y, z, 0, 0, flat, 0.64, 0.62, 0.64), BLACK); at('torus', trs(x + i * 0.26, y, z, 0, 0, flat, 0.36, 0.3, 0.36), CHROME, -4); at('sphere', trs(x + i * 0.27, y, z, 0, 0, 0, 0.07, 0.13, 0.13), CHROME, -4); }
        for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; for (const n of [-1, 1]) at('box', mul(trs(x + n * 0.12, y + Math.cos(a + n * 0.1) * 0.71, z + Math.sin(a + n * 0.1) * 0.71, 0, a, 0), trs(0, 0, 0, n * 0.4, 0, 0, 0.26, 0.09, 0.12)), BLACK); if (i < 8) for (const n of [-1, 1]) at('hex', trs(x + n * 0.275, y + Math.cos(i * 0.785) * 0.22, z + Math.sin(i * 0.785) * 0.22, 0, 0, flat, 0.04, 0.05, 0.04), STEEL, -4); }
      };
      for (const s of [-1, 1]) {
        const up = lift(s), step = stride * s * 1.1;
        const thigh = pose([s * 0.95, 1.1, -2.6, flat], [s * 1.05, 3.2 + up * 0.8, step * 0.4 + up * 0.35, -stride * s * 0.3 - up * 0.2]); box(thigh, 0, 0, 0, 1.05, 2.3, 1.15, STEEL, near ? -4 : 0); box(thigh, 0, -0.9, 0.1, 1.2, 0.5, 1.3, RUST); plate(thigh, 0, 0.25, 0.55, 0.85, 1.2, 0.16, MUD);
        const shin = pose([s * 0.95, 1.1, -0.4, flat], [s * 1.1, 1.3 + up, step + up * 0.5, 0]); bolts(shin, 0.6, 1.8, 0.76, 5);
        if (near) { pipe(thigh, [s * 0.62, -1.1, -0.2], [s * 0.62, 0.55, -0.2], 0.1); pipe(thigh, [s * 0.62, -0.2, -0.2], [s * 0.62, 0.7, -0.2], 0.15, RUST); for (let i = 0; i < 4; i++) put('torus', mul(thigh, trs(0, 0.9 - i * 0.12, 0, 0, 0, 0, 0.62, 0.7, 0.66)), BLACK); put('cyl', mul(shin, trs(0, 1.1, 0.1, 0, 0, flat, 0.42, 1.3, 0.42)), STEEL, -4); for (const n of [-1, 1]) put('hex', mul(shin, trs(n * 0.68, 1.1, 0.1, 0, 0, flat, 0.24, 0.1, 0.24)), CHROME, -4); box(shin, 0, 0.35, 0.78, 0.8, 0.9, 0.06, RUST); for (let i = 0; i < 4; i++) box(shin, 0, 0.05 + i * 0.2, 0.82, 0.6, 0.06, 0.04, BLACK); for (let i = -1; i < 2; i++) box(shin, i * 0.5, -1.12, 1.52, 0.42, 0.36, 0.14, STEEL, -4); }
        box(shin, 0, 0.1, 0, 1.45, 2.1, 1.5, MUD); box(shin, 0, -1.05, 0.35, 1.6, 0.5, 2.3, CREAM); wheel(shin, s * 0.75, 0.1, -0.55);
        const reach = q.state === 'spew' ? -1.1 : dip * -1.5, swing = -stride * s * 0.35 + reach;
        const arm = pose([s * 1.8, 2.7, -2.1, flat], [s * 2.35, 7.7, swing * -0.5, swing]); box(arm, 0, 0, 0, 0.95, 2.4, 1.05, STEEL, near ? -4 : 0); plate(arm, s * 0.36, 0.2, 0, 0.4, 1.6, 0.9, MUD);
        const shoulder = pose([s * 1.6, 0.75, -2.9, 0], [s * 2.3, 9, 0, 0]); box(shoulder, 0, 0, 0, 0.6, 0.6, 0.6, RUST); wheel(shoulder, s * 0.35, 0, 0);
        const fore = pose([s * 1.8, 2.7, 0.4, flat], [s * 2.5, 5.5 - reach * 0.9, 0.7 - reach * 1.1, swing - 0.45]); bolts(fore, 0.48, 2.1, 0.61, 5); if (near) { for (const x of [-0.3, 0.3]) pipe(arm, [x, -0.9, 0.56], [x, 1.1, 0.56], 0.08); put('cyl', mul(fore, trs(0, 1.2, 0, 0, 0, flat, 0.4, 1.1, 0.4)), STEEL, -4); for (let i = 0; i < 3; i++) box(fore, 0, 0.15 + i * 0.28, 0.63, 0.7, 0.12, 0.06, BLACK); } box(fore, 0, 0, 0, 1.15, 2.4, 1.2, MUD); box(fore, 0, -0.6, 0, 1.25, 0.25, 1.3, HAZARD); if (near) for (let i = 0; i < 4; i++) put('box', mul(fore, trs(-0.45 + i * 0.3, -0.6, 0.645, 0, 0, 0.5, 0.12, 0.27, 0.03)), BLACK);
        if (k > 0.5) for (let i = 0; i < 7; i++) { const F = mul(fore, trs(-0.5 + i * 0.165, -1.2, 0.1 + (i % 2) * 0.25, 0, -0.15 - Math.sin(clock * 3 + i) * 0.12)); if (near) { box(F, 0, -0.2, 0, 0.13, 0.4, 0.17, CREAM); put('cyl', mul(F, trs(0, -0.42, 0, 0, 0, flat, 0.08, 0.14, 0.08)), STEEL, -4); const E = mul(F, trs(0, -0.42, 0, 0, 0.45)); box(E, 0, -0.2, 0, 0.12, 0.36, 0.15, CREAM); box(E, 0, -0.4, 0, 0.09, 0.1, 0.11, STEEL, -4); } else box(F, 0, -0.35, 0, 0.12, 0.75, 0.16, CREAM); }     // seven fingers. it's fine
        wheel(pose([s * 1.6, 0.75, 2.6, 0], [s * 1.65, 4.3, -0.5, 0]), 0, 0, 0);
      }
      const head = pose([0, 2.7, -0.4, 0], [0, 10.1, 0.15, 0]), out = clamp(k * 2 - 1, 0, 1);      // an old telly
      if (out > 0) {
        put('cyl', trs(0, 9.35, 0, 0, 0, 0, 0.4, 0.6, 0.4), STEEL, near ? -4 : 0); if (near) for (let i = 0; i < 4; i++) put('torus', trs(0, 9.12 + i * 0.13, 0, 0, 0, 0, 0.42, 0.3, 0.42), BLACK);
        box(head, 0, 0, 0, 2, 1.65, 1.4, CREAM); box(head, 0, 0, -0.85, 1.4, 1.1, 0.5, STEEL); box(head, -0.12, 0.05, 0.7, 1.5, 1.2, 0.08, [0.05, 0.13, 0.06], 0.5);
        if (near) { for (const n of [-1, 1]) { put('capsule', mul(head, trs(-0.12 + n * 0.76, 0.05, 0.72, 0, 0, 0, 0.07, 1.3, 0.07)), dim(CREAM, 0.6)); put('capsule', mul(head, trs(-0.12, 0.05 + n * 0.61, 0.72, 0, 0, flat, 0.07, 1.6, 0.07)), dim(CREAM, 0.6)); for (let i = 0; i < 5; i++) box(head, n * 1.01, 0.3 - i * 0.13, -0.1, 0.03, 0.05, 0.8, BLACK); } for (let i = 0; i < 9; i++) box(head, -0.12, -0.48 + i * 0.133, 0.745, 1.42, 0.012, 0.006, [0.02, 0.06, 0.03]); for (let i = 0; i < 4; i++) box(head, 0.82, -0.2 - i * 0.09, 0.71, 0.16, 0.03, 0.02, BLACK); box(head, 0, -0.76, 0.71, 0.5, 0.06, 0.02, GOLD, -4); }
        const cross = q.awake ? 0.45 : 0, blink = Math.sin(clock * 1.7) > 0.97 ? 0.1 : 1;
        for (const s of [-1, 1]) { put('box', mul(head, trs(-0.12 + s * 0.36, 0.22, 0.76, 0, 0, -s * cross, 0.34, 0.2 * blink, 0.04)), SLIME, 1); put('cyl', mul(head, trs(s * 0.4, 1.15, 0, 0, 0, -s * 0.5, 0.03, 0.9, 0.03)), CHROME, near ? -4 : 0); put('sphere', mul(head, trs(s * 0.62, 1.55, 0, 0, 0, 0, 0.09)), RUST); }
        for (let i = 0; i < 5; i++) box(head, -0.52 + i * 0.2, -0.27 + (q.state === 'spew' ? Math.sin(clock * 30 + i) * 0.08 : i % 2 * 0.07), 0.76, 0.17, 0.1, 0.04, SLIME, 1);
        for (const y of [0.35, 0.05]) { put('cyl', mul(head, trs(0.82, y, 0.72, 0, flat, 0, 0.09, 0.08, 0.09)), BLACK); if (near) box(head, 0.82, y + 0.03, 0.765, 0.02, 0.08, 0.02, CREAM); }
      }
    } else if (T.body === 'mammoth') {
      const HAIR = T.coat, DEEP = [...dim(HAIR, 0.65), FUR], IVORY = [0.95, 0.91, 0.78], pawing = q.state === 'paw' ? Math.sin(clock * 9) * 0.5 : 0;
      for (const [x, z, o] of [[-1, 1.1, 0], [1, 1.1, Math.PI], [-1, -1.3, Math.PI], [1, -1.3, 0]]) { const a = Math.sin(walk + o) * 0.35 + (x > 0 && z > 0 ? pawing : 0), P = trs(x * 0.78, 1.9, z, 0, a, 0); clay('leg', P, DEEP, DEEP, [0.5, 0.42, 0.34, -2.1]); if (near) for (let i = -1; i < 2; i++) put('sphere', mul(P, trs(i * 0.24, -1.78, 0.5 - Math.abs(i) * 0.09, i * 0.4, 0, 0, 0.13, 0.11, 0.08)), [0.75, 0.68, 0.55], -2.1); }
      clay('body', trs(0, 2.7, 0), HAIR, DEEP); const wag = Math.sin(clock * 1.9) * 0.2; rope(Array.from({ length: 7 }, (_, i) => [wag * i * 0.12, 3 - i * 0.2, -2.35 - Math.sin(i * 0.5) * 0.3]), t => 0.12 - t * 0.06, DEEP, near ? FUR : 0); put('sphere', trs(wag * 0.8, 1.6, -2.4, 0, 0, 0, 0.12, 0.32, 0.12), DEEP, near ? FUR : 0);
      const nod = Math.sin(walk) * 0.06, H = trs(0, 3.4 + nod, 2, 0, (q.state === 'charge' ? 0.3 : 0) - hit * 0.85, 0), at = p => { const v = mul(H, trs(...p)); return [v[12], v[13], v[14]]; };
      clay('head', H, HAIR, DEEP);
      // The trunk, ringed all the way down
      const n = near ? 20 : 10, trunk = []; let x = 0, y = -0.42, z = 0.86; for (let i = 0; i < n; i++) { const j = i / (n - 1) * 9, a = 0.12 + j * 0.17 + Math.sin(clock * 2 + j * 0.5) * 0.12, d = 0.32 * 9 / (n - 1); trunk.push(at([x, y, z])); y -= Math.cos(a) * d; z += Math.sin(a) * d * (j < 3 ? 0.5 : 1); x += Math.sin(clock * 1.4 + j * 0.4) * 0.05 * 9 / n; }
      const SKIN = dim(HAIR, 0.85), RING = dim(HAIR, 0.62); rope(trunk, t => 0.36 - t * 0.19, SKIN, near ? -2.1 : 0, i => i % 2 ? SKIN : RING); for (const s of [-1, 1]) put('sphere', trs(trunk[n - 1][0] + s * 0.07, trunk[n - 1][1], trunk[n - 1][2] + 0.1, 0, 0, 0, 0.05), BLACK);
      for (const s of [-1, 1]) {
        const tusk = [], m = near ? 32 : 9; let ty = -0.6, tz = 0.5, tx = s * 0.44; for (let i = 0; i < m; i++) { const j = i / (m - 1) * 8.4, a = -0.75 + j * 0.27, d = 0.36 * 8.4 / (m - 1); tusk.push(at([tx, ty, tz])); ty += Math.sin(a) * d; tz += Math.cos(a) * d; tx += s * (j < 4 ? 0.1 : -0.09) * 8.4 / (m - 1); }
        rope(tusk, t => 0.175 * (1 - t * t * 0.85), IVORY, near ? -2.1 : 0, i => near && i < 5 ? [0.8, 0.72, 0.55] : IVORY);
        clay('ear', mul(H, trs(s * 0.72, 0.3, -0.15, s * (0.25 + Math.sin(clock * 2) * 0.12), 0, s * 0.1, s, 1, 1)), DEEP); eye(s * 0.5, 0.22, 0.56, 0.085, q.awake ? [1, 0.3, 0.1] : [0.25, 0.12, 0.05], { e: q.awake ? 0.7 : 0, frame: H, lid: DEEP, look: 0.75 });
      }
    } else if (T.body === 'ram') {
      const COAT = [...T.coat, -7], SEAM = dim(T.coat, 0.72), FLEECE = [0.96, 0.92, 0.82, 0], WOOL = [0.66, 0.66, 0.68, 0], FACE = [0.24, 0.2, 0.2, FUR], BLING = [1, 0.74, 0.16], HORN = [0.62, 0.52, 0.38], shine = near ? -4 : 0.3;
      const step = Math.sin(walk), sway = step * 0.05, point = q.state === 'point' ? Math.min(1, st / 0.25) : q.state === 'fling' ? 0.6 + Math.sin(clock * 28) * 0.4 : 0, slam = q.state === 'slam' ? Math.min(1, st / 0.8) : 0, lift = slam < 0.75 ? slam * 1.5 : (1 - slam) * 4.5;
      const fluff = (P, x, y, z, w, c, h = w) => clay('wool', mul(P, trs(x, y, z, x * 9 + y * 5, z * 7, 0, w, h, w)), c);
      for (const s of [-1, 1]) { const P = trs(s * 0.4, 1.15, 0, 0, -step * s * 0.45, 0); clay('leg', P, [0.13, 0.16, 0.27, -7]); clay('shoe', mul(P, trs(0, -1.02, 0.03)), [0.07, 0.07, 0.08, -2.1], [0.92, 0.9, 0.85, 0]); if (near) for (let i = 0; i < 3; i++) put('capsule', mul(P, trs(0, -0.93 - i * 0.02, 0.12 + i * 0.07, 0, 0, flat, 0.016, 0.16, 0.016)), [0.92, 0.9, 0.85]); }
      // The coat: long, burnt orange, cream fleece at every edge
      const B = trs(0, 0, 0, 0, 0, sway), on = (mesh, m, c, e) => put(mesh, mul(B, m), c, e); clay('body', mul(B, trs(0, 2.2, 0)), COAT);
      for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; fluff(B, Math.cos(a) * 0.86, 0.84, Math.sin(a) * 0.88, 0.2, FLEECE, 0.16); }
      for (let i = 0; i < 9; i++) { const k = i / 8, y = 0.95 + k * 1.85; fluff(B, 0, y, y < 1.6 ? 0.9 : 0.86 - Math.max(0, y - 2.4) * 0.35, 0.15, FLEECE, 0.17); }
      for (const s of [-1, 1]) { put('box', mul(B, trs(s * 0.52, 1.6, 0.76, s * 0.5, 0, 0, 0.36, 0.06, 0.06)), SEAM, near ? -7 : 0); if (near) for (const x of [-1, 1]) put('capsule', mul(B, trs(s * 0.52 + x * 0.15, 1.44, 0.76 - s * x * 0.07, 0, 0, 0, 0.012, 0.32, 0.012)), SEAM); for (let i = 0; i < 3; i++) { on('cyl', trs(s * 0.25, 1.3 + i * 0.42, 0.9 - i * 0.02, 0, flat, 0, 0.055, 0.05, 0.055), [0.3, 0.17, 0.08], near ? -2.1 : 0); if (near) on('capsule', trs(s * 0.17, 1.3 + i * 0.42, 0.93 - i * 0.02, 0, 0, flat, 0.016, 0.2, 0.016), [0.3, 0.17, 0.08]); } }
      for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; fluff(B, Math.cos(a) * 0.6, 3.22 + Math.sin(a) * -0.08, 0.08 + Math.sin(a) * 0.5, 0.26, FLEECE, 0.23); }
      const links = near ? 27 : 13; for (let i = 0; i < links; i++) { const k = i / (links - 1) * 2 - 1, P = trs(k * 0.7, 2.22 + k * k * 0.92, 1.02 - k * k * 0.3, k * 0.4, 0, k * 1.2); on(near ? 'torus' : 'sphere', near ? mul(P, trs(0, 0, 0, 0, i % 2 ? flat : 0.5, 0, 0.09, 0.22, 0.065)) : mul(P, trs(0, 0, 0, 0, 0, 0, 0.11, 0.08, 0.08)), BLING, shine); }
      on('cyl', trs(0, 2.0, 1.05, 0, flat, 0, 0.23, 0.06, 0.23), BLING, shine); if (near) { on('torus', trs(0, 2.0, 1.085, 0, flat, 0, 0.21, 0.24, 0.21), BLING, -4); for (let i = 0; i < 12; i++) on('sphere', trs(Math.cos(i * TAU / 12) * 0.155, 2 + Math.sin(i * TAU / 12) * 0.155, 1.085, 0, 0, 0, 0.022), [0.95, 0.97, 1], 0.5); } on('box', trs(0, 2.0, 1.09, 0, 0, 0.78, 0.13, 0.13, 0.05), [0.9, 0.12, 0.2], 0.3);
      // Head, grey fleece on top, horns curling round
      const H = mul(B, trs(0, 3.72, 0.35, Math.sin(clock * 0.9) * 0.1, (q.state === 'charge' ? 0.45 : 0) - hit * 0.7, 0)), at = (mesh, m, c, e) => put(mesh, mul(H, m), c, e), talk = q.state === 'point' || q.state === 'paw' ? Math.abs(Math.sin(clock * 16)) * 0.16 : 0.02;
      clay('head', H, FACE, [0.36, 0.3, 0.3, FUR]); at('sphere', trs(0, -0.38 - talk, 0.52, 0, 0.3, 0, 0.16, 0.075, 0.27), FACE); at('box', trs(0, -0.31 - talk * 0.5, 0.72, 0, 0.3, 0, 0.2, 0.05 + talk * 0.5, 0.06), [0.95, 0.93, 0.85]); if (near) for (let i = -1; i < 2; i++) at('box', trs(i * 0.05, -0.31 - talk * 0.5, 0.75, 0, 0.3, 0, 0.004, 0.05 + talk * 0.5, 0.01), BLACK); at('box', trs(0.075, -0.31 - talk * 0.5, 0.752, 0, 0.3, 0, 0.045, 0.05 + talk * 0.4, 0.02), BLING, 0.4);
      for (let i = 0; i < 11; i++) fluff(H, ((i % 3) - 1) * 0.22, 0.4 + (i % 2) * 0.08, -0.3 + Math.floor(i / 3) * 0.2, 0.19, WOOL); for (let i = 0; i < 7; i++) fluff(H, (i - 3) * 0.075, -0.5 - talk - (3 - Math.abs(i - 3)) * 0.06, 0.52, 0.09, WOOL, 0.13);
      for (const s of [-1, 1]) {
        eye(s * 0.21, 0.13, 0.41, 0.1, [1, 0.8, 0.3], { e: 0.35, slit: -1, frame: H, lid: FACE, look: 0.5, tilt: 0.35 }); for (let i = 0; i < 3; i++) fluff(H, s * (0.12 + i * 0.08), 0.24 + i * 0.03, 0.41 - i * 0.05, 0.06, WOOL); clay('ear', mul(H, trs(s * 0.34, 0.02, -0.02, s * 0.35, 0, s * (-0.2 + Math.sin(clock * 2.3 + s) * 0.1), s, 1, 1)), FACE);
        const m = near ? 30 : 13; rope(Array.from({ length: m }, (_, j) => { const i = j / (m - 1) * 13.4, a = 1.9 - i * 0.42, R1 = 0.5 - i * 0.024, p = mul(H, trs(s * (0.34 + i * 0.038), 0.08 + Math.sin(a) * R1, -0.18 - Math.cos(a) * R1)); return [p[12], p[13], p[14]]; }), t => 0.185 * (1 - t * 0.86), HORN, near ? -18 : 0, i => i % 3 ? HORN : dim(HORN, 0.72));
        const right = s < 0, up = right ? point * 1.5 : lift, delve = right && lp < 1 ? there(lp, 0.05, 0.25, 0.65, 0.95) : 0, A = mul(B, trs(s * 0.98, 2.95, 0.05, delve * -0.9 * s, -0.25 - delve * (0.5 + Math.sin(clock * 22) * 0.07) - up - step * s * 0.3 * (1 - Math.min(1, up)), s * 0.22)), arm = (mesh, m, c, e) => put(mesh, mul(A, m), c, e);
        clay('arm', A, COAT); for (let i = 0; i < 10; i++) fluff(A, Math.cos(i / 10 * TAU) * 0.25, -1.37, Math.sin(i / 10 * TAU) * 0.25, 0.135, FLEECE); clay('hand', mul(A, trs(0, -1.62, 0, 0, 0, 0, -s, 1, 1)), FACE);
        for (let i = 0; i < 4; i++) { const out = right && i === 1 && point > 0.2 ? 0.2 : 0; if (near) { arm('capsule', trs(-0.15 + i * 0.1, -1.84 - out / 2, 0.05, 0, out ? 0 : -0.25, 0, 0.05, 0.2 + out, 0.055), FACE, FUR); arm('torus', trs(-0.15 + i * 0.1, -1.8, 0.05, 0, 0, 0, 0.058, 0.13, 0.062), BLING, -4); if (i % 2) arm('sphere', trs(-0.15 + i * 0.1, -1.8, 0.12, 0, 0, 0, 0.03), i > 2 ? [0.2, 0.9, 0.5] : [0.3, 0.6, 1], 0.4); } else { arm('cyl', trs(-0.15 + i * 0.1, -1.86 - out / 2, 0.05, 0, 0, 0, 0.05, 0.2 + out, 0.055), FACE); arm('cyl', trs(-0.15 + i * 0.1, -1.8, 0.05, 0, 0, 0, 0.075, 0.075, 0.08), BLING, 0.35); } }
        if (!right) { const S0 = trs(0, -1.7, 0.35, 0, flat - 0.35 + up * 0.5, 0); arm('cyl', mul(S0, trs(0, 0, 0, 0, 0, 0, 0.05, 2.5, 0.05)), BLACK, near ? -2.1 : 0); arm('sphere', trs(0, -1.28, -0.8, 0, 0, 0, 0.15), BLING, shine); if (near) for (const y of [-1.2, -1.05, 1.0, 1.1]) arm('torus', mul(S0, trs(0, y, 0, 0, 0, 0, 0.058, 0.2, 0.058)), BLING, -4); }
      }
    } else if (T.body === 'yeti') {
      const HAIR = T.coat, SKIN = [0.3, 0.45, 0.62, -2.1], CLAWS = [0.16, 0.15, 0.18], scoop = q.state === 'heave' ? there(st, 0, 0.14, 0.2, 0.38) : 0, raise = q.state === 'heave' ? span(st, 0.18, 0.55) * 2.7 + scoop * 0.5 : q.state === 'leap' ? 2.3 : 0, swipe = q.state === 'swipe' ? Math.sin(Math.min(1, st / 0.45) * Math.PI) * 1.6 : 0, roar = q.awake ? 0.28 + Math.max(0, Math.sin(clock * 3)) * 0.14 : 0.05;
      for (const s of [-1, 1]) {
        const a = Math.sin(walk) * s * 0.5, P = trs(s * 0.48, 1.6, 0, 0, a, 0), foot = mul(P, trs(0, -1.4, 0.16, 0, -a * 0.6)); clay('leg', P, HAIR); clay('foot', foot, SKIN); if (near) for (const x of [-0.24, -0.08, 0.08, 0.24]) put('cone', mul(foot, trs(x, -0.05, 0.7 - Math.abs(x) * 0.4, 0, 1.8, 0, 0.04, 0.16, 0.04)), CLAWS, -2.1);
        const A = trs(s * 1.0, 3.38, 0.05, 0, -raise - swipe - Math.sin(walk) * s * -0.4, s * (0.25 + raise * -0.08)), E = mul(A, trs(0, -1.25, 0, 0, -0.32 - swipe * 0.15)), P2 = mul(E, trs(0, -1.25, 0.08, 0, -0.1, 0, s, 1, 1)); clay('arm', A, HAIR); clay('fore', E, HAIR); clay('hand', P2, SKIN);
        for (const i of near ? [-0.22, -0.077, 0.077, 0.22] : [-0.2, 0, 0.2]) put('cone', mul(P2, trs(i, -0.76, 0.33, 0, 2.6, 0, 0.045, 0.24, 0.045)), CLAWS, near ? -2.1 : 0);
      }
      clay('body', trs(0, 2.6, 0, 0, 0.05), HAIR, dim(HAIR, 0.84)); clay('head', trs(0, 3.9, 0.15), HAIR, SKIN); clay('jaw', trs(0, 3.82, 0.4, 0, roar), HAIR, SKIN); put('sphere', trs(0, 3.8 - roar * 0.15, 0.62, 0, 0.1, 0, 0.27, 0.06 + roar * 0.35, 0.2), [0.2, 0.05, 0.08], near ? -2.1 : 0); if (near) put('sphere', trs(0, 3.76 - roar * 0.25, 0.7, 0, 0.25, 0, 0.13, 0.03, 0.16), [0.8, 0.35, 0.42], -2.1);
      for (const s of [-1, 1]) {
        eye(s * 0.2, 4.15, 0.745, 0.09, [1, 0.82, 0.2], { e: 0.6, lid: SKIN, look: 0.2, tilt: 0.45 }); if (near) put('sphere', trs(s * 0.055, 4.03, 0.93, 0, 0, 0, 0.03, 0.025, 0.02), BLACK); clay('horn', trs(s * 0.4, 4.52, 0.12, 0, -0.1, s * -0.35, s, 1, 1), [0.36, 0.3, 0.3, near ? -18 : 0]);
        put('cone', trs(s * 0.15, 3.78 - roar * 0.2, 0.83, 0, 0.1, 0, 0.045, 0.24, 0.045), TEETH, near ? -2.1 : 0); for (let i = 0; i < (near ? 3 : 1); i++) put('cone', trs(s * (0.05 + i * 0.075), 3.86, 0.86 - i * 0.04, 0, Math.PI, 0, 0.028, i === 2 ? 0.2 : 0.09, 0.028), TEETH, near ? -2.1 : 0);
      }
      if (q.state === 'heave') put(near ? 'rock' : 'sphere', trs(0, lerp(0.5, 5.6, span(st, 0.18, 0.55)), 0.7 + Math.sin(span(st, 0.18, 0.55) * Math.PI) * 1.6, 0, 0, 0, 0.75 * span(st, 0, 0.2)), [0.75, 0.85, 0.95], 0.1);
    } else {
      const HIDE = T.coat, PALE = [0.82, 0.86, 0.9, 0], wag = Math.sin(clock * 7) * 0.25, IVORY = [0.97, 0.94, 0.84, -2.1];
      clay('body', trs(0, 0.95, 0, 0, wag * 0.06), HIDE, PALE, [...HIDE.map(v => Math.min(1, v * 1.7)), 0], [0.1, 0.12, 0.16, 0]); clay('tusk', trs(0.12, 1.13, 2.95, 0, -0.05), IVORY, [0.72, 0.62, 0.46, -2.1]); if (near) put('torus', trs(0.12, 1.13, 3.06, 0, flat, 0, 0.14, 0.25, 0.14), dim(HIDE, 0.7), -2.1);
      for (const s of [-1, 1]) { eye(s * 0.785, 1.2, 2.58, 0.1, [0.1, 0.08, 0.08], { lid: [...HIDE, -2.1], look: 1.15, tilt: 0.3 }); clay('fin', trs(s * 0.78, 0.55, 1.0, s * 0.35, 0, s * (wag * 0.8 - 0.1), s, 1, 1), HIDE); clay('fluke', trs(0, 0.98 + wag * 0.5, -2.75, 0, -wag * 0.9, 0, s, 1, 1), HIDE); if (near) for (let i = 0; i < 3; i++) put('capsule', trs(s * (0.95 + i * 0.012), 1.0 - i * 0.1, 0.9 + i * 0.35, 0, 1.2, 0, 0.012, 0.5, 0.012), PALE); }
      if (near) put('sphere', trs(0, 1.73, 1.9, 0, 0.2, 0, 0.11, 0.05, 0.08), BLACK);
    }
  }
  const drawFoe = (M, q, L) => TYPES[q.type].body === 'penguin' ? drawPenguin(M, q, L) : drawBeast(M, q, L);

  // part: 'all', or 'top' / 'low' once a lightsaber has been through
  function drawPenguin(M, q, L) {
    const T = TYPES[q.type], NAVY = T.coat, WHITE = T.belly, part = q.part || 'all', V = motion(q), { wind, hit, cock, flung, dip, fresh } = V, carry = throws(T) && part === 'all' && !(q.slide > 0), [M1, J, F] = q.slide > 0 ? [M, null] : stance(M, T, q, V), flat = Math.PI / 2;
    const { put, clay, eye, crown, near } = dressed(M1, q, L, T, (m, name) => J && (HEADY.test(name) || F.head(m)) ? mul(J, m) : m), wear = (mesh, m, c, e) => dressed(M1, q, L, T).put(mesh, m, c, e);
    // Flippers: a slap with both, or one to throw with
    const wing = s => { const f0 = q.flap === undefined ? 1.4 : q.flap, one = carry && s > 0; return trs(s * 0.3, 0.98, 0, 0, -(hit * 1.5 + wind * 0.2 + (one ? 0.75 + cock * 2 + flung * 0.4 - dip * 0.2 : 0)), s * (0.24 + (one ? 0 : f0) * (1 - hit * 0.6) + wind * 1.3 + Math.sin(q.phase || 0) * 0.08 * s)); };
    const step = Math.sin(q.phase || 0), low = part !== 'top', top = part !== 'low';
    if (low) { clay('low', trs(0, 0.6, 0), NAVY, WHITE); for (const s of [-1, 1]) { const P = trs(s * 0.15, 0.055 + Math.max(0, step * s) * 0.09, 0.1 + step * s * 0.1, s * 0.25, -Math.max(0, step * s) * 0.35); clay('foot', P, [...ORANGE, -2.1]); if (near) for (const a of [-0.42, 0, 0.42]) put('cone', mul(P, trs(Math.sin(a) * 0.235, -0.012, Math.cos(a) * 0.24, a, 1.75, 0, 0.014, 0.05, 0.014)), [0.2, 0.12, 0.08], -2.1); } }
    if (part !== 'all') put('cyl', trs(0, 0.64, 0.01, 0, 0, 0, 0.35, 0.03, 0.32), [1, 0.62, 0.2], 1);
    if (!top) return;
    clay('top', trs(0, 0.6, 0), NAVY, WHITE); clay('head', trs(0, 1.1, 0), NAVY, WHITE); clay('beak', trs(0, 1.2, 0.22), [...ORANGE, -2.1], [0.8, 0.36, 0.08, -2.1]);
    for (const s of [-1, 1]) { eye(s * 0.112, 1.278, 0.243, 0.052, [0.16, 0.09, 0.04], { ball: [1, 1, 0.98], lid: [...NAVY, FUR], look: 0.25, tilt: 0.5 }); const W0 = wing(s); clay('wing', mul(W0, trs(0, 0, 0, 0, 0, 0, s, 1, 1)), NAVY); }
    if (near) {
      for (let i = 0; i < 4; i++) put('torus', trs(0, 0.985 + i * 0.034, 0.01, i, 0.04, 0, 0.262 - i * 0.006, 0.34, 0.25 - i * 0.006), T.scarf); put('sphere', trs(0.14, 1.02, 0.25, 0, 0, 0, 0.055, 0.05, 0.045), T.scarf, -7);
      for (let i = 0; i < 5; i++) put('cylFar', trs(0.115 + i * 0.022, 0.715, 0.365 - i * 0.003, 0, -0.2, 0.15, 0.007, 0.07, 0.007), T.scarf); for (const k of [-1, 0, 1]) if (T.hat === 'none' || T.hat === 'band') put('cone', trs(k * 0.04, 1.51, -0.03, 0, -0.5, k * -0.5, 0.018, 0.12, 0.018), NAVY);
    } else put('cyl', trs(0, 1.03, 0.01, 0, 0, 0, 0.29, 0.11, 0.275), T.scarf);
    put('box', trs(0.155, 0.87, 0.325, 0, -0.18, 0.15, 0.105, 0.27, 0.03), T.scarf);
    if (carry && fresh > 0.05) wear('sphere', mul(wing(1), trs(-0.05, -0.6, 0.06, 0, 0, 0, 0.15 * fresh)), T.toss || W.B.ball, 0.15);
    const C = T.scarf, INK = [0.05, 0.05, 0.07];
    if (T.hat === 'crown') crown(1.5, 0, 0.18);
    else if (T.hat === 'beanie') {
      put('sphere', trs(0, 1.385, 0, 0, 0, 0, 0.272, 0.19, 0.27), C, near ? -7 : 0); put('sphere', trs(0, 1.6, 0, 0, 0, 0, 0.07), [0.95, 0.96, 1], near ? FUR : 0); if (near) { for (let i = 0; i < 3; i++) put('torus', trs(0, 1.352 + i * 0.03, 0.005, i, 0, 0, 0.262 - i * 0.004, 0.3, 0.262 - i * 0.004), C); for (let i = 0; i < 14; i++) { const y = 1 - (i + 0.5) / 7, w = Math.sqrt(1 - y * y), a = i * 2.4; put('coneFar', between([0, 1.6, 0], [Math.cos(a) * w * 0.105, 1.6 + y * 0.1, Math.sin(a) * w * 0.105], 0.035), [0.95, 0.96, 1], FUR); } }
    } else if (T.hat === 'party') {
      put('cone', trs(0, 1.66, 0, 0, 0, 0, 0.15, 0.4, 0.15), C); put('sphere', trs(0, 1.87, 0, 0, 0, 0, 0.05), GOLD, near ? -4 : 0); if (near) { put('torus', trs(0, 1.475, 0, 0, 0, 0, 0.142, 0.14, 0.142), GOLD, -4); for (let i = 0; i < 10; i++) { const h = 0.05 + i * 0.026, a = i * 2.4, w = 0.15 * (1 - h / 0.4) + 0.003; put('sphere', trs(Math.cos(a) * w, 1.46 + h, Math.sin(a) * w, 0, 0, 0, 0.017), [[1, 1, 1], GOLD, [0.2, 0.9, 1]][i % 3]); } }
    } else if (T.hat === 'top') {
      put('cyl', trs(0, 1.48, 0, 0, 0, 0, 0.3, 0.022, 0.3), INK, near ? -7 : 0); if (near) put('torus', trs(0, 1.485, 0, 0, 0, 0, 0.292, 0.22, 0.292), INK, -7); put('cyl', trs(0, 1.64, 0, 0, 0, 0, 0.19, 0.32, 0.19), INK, near ? -7 : 0); put('cyl', trs(0, 1.54, 0, 0, 0, 0, 0.196, 0.07, 0.196), C);
    } else if (T.hat === 'horns') {
      for (const s of [-1, 1]) if (near) { const p = i => [s * (0.2 + Math.sin(i * 0.33) * 0.15), 1.4 + i * 0.062, 0]; for (let i = 0; i < 5; i++) { put('sphere', trs(...p(i), 0, 0, 0, 0.062 - i * 0.0115), [0.9, 0.86, 0.74], -2.1); put('cyl', between(p(i), p(i + 1), 0.056 - i * 0.0115), i % 2 ? [0.9, 0.86, 0.74] : [0.78, 0.72, 0.58], -2.1); } } else put('cone', trs(s * 0.24, 1.5, 0, 0, 0, s * -0.5, 0.06, 0.28, 0.06), [0.9, 0.86, 0.74]);
    } else if (T.hat === 'band') { put('cyl', trs(0, 1.375, 0.015, 0, 0, 0, 0.262, 0.055, 0.256), C); if (near) { put('sphere', trs(0, 1.375, -0.25, 0, 0, 0, 0.035), C, -7); for (const k of [-1, 1]) put('box', trs(k * 0.04, 1.3, -0.29, k * 0.4, 0.4, k * 0.3, 0.05, 0.16, 0.012), C); } }
    if (T.boom && near) { const on = Math.sin(clock * (q.fuse > 0 ? 40 : 6)) > 0; put('cyl', trs(0, 0.66, 0.01, 0, 0, 0, 0.4, 0.05, 0.36), [0.2, 0.17, 0.14], -7); put('box', trs(0, 0.66, 0.43, 0, 0, 0, 0.13, 0.09, 0.05), [0.12, 0.13, 0.14]); put('box', trs(-0.015, 0.665, 0.457, 0, 0, 0, 0.07, 0.04, 0.006), [1, 0.2, 0.1], 0.6); put('sphere', trs(0.042, 0.675, 0.458, 0, 0, 0, 0.011), [1, 0.15, 0.1], on ? 1 : 0.1); for (const s of [-1, 0, 1]) put('torus', trs(s * 0.065, 0.86, 0.38, 0, flat, 0, 0.065, 0.13, 0.05), s ? [0.9, 0.75, 0.1] : [0.1, 0.4, 0.9]); }
    if (T.boom) sticks(put, near, [-1, 0, 1].map(s => [s * 0.13, 0.66, 0.375]), 0.055, 0.32);     // that's dynamite
  }

  function drawCars(L, G, simple, inView) {
    for (const w of wrecks) drawCar({ ...w, y: w.y - Math.max(0, w.t - 12) * 0.6 }, L, G, simple);
    for (const q of flares) { const k = q.t / 0.45; for (const m of [1, 0.65]) G.sphere.add(trs(q.x, q.y + k * 2, q.z, 0, 0, 0, (2.5 + 9 * Math.sqrt(k)) * m), 1, 0.55, 0.2, 1.3 * (1 - k)); }
    // In a crowd of cars, only the nearest eight keep all their detail as far as they usually would
    const seen = []; for (const o of cars) { const d = o === car && me.driving ? 0 : hypot(o.x - me.x, o.z - me.z); if (d < 260 && inView(o.x, o.y + 0.6, o.z, 5)) seen.push([o, d]); }
    const crowd = seen.length > 8 ? Math.max(16, seen.map(q => q[1]).sort((a, b) => a - b)[7]) : 36;
    for (const [o, d] of seen) parkedCar(o, L, G, d > Math.min(36, crowd) && !scoped() ? simple : L, d > 120 && !scoped(), d);
    for (const t of tracks) if (inView(t.x, t.y, t.z, 0)) L.box.add(trs(t.x, t.y + 0.004, t.z, t.yaw, t.pitch, 0, 0.23, 0.012, t.l + 0.09), ...(t.hard ? [0.045, 0.045, 0.05] : W.B.track));
  }
  // Most cars are parked, and look the same as they did a frame ago. They're only worked out again once something about them has
  // changed, or you've moved enough for their parts to need different shapes
  const PARKED = ['x', 'y', 'z', 'yaw', 'pitch', 'roll', 'dive', 'lean', 'pop', 'flip', 'sag', 'lock', 'wheel', 'kit', 'brake', 'wreck'];
  function parkedCar(o, L, G, D, far, d) {
    const busy = o === mineNow() || clock - (o.flameAt ?? -9) < 0.2, P = o.pose ||= Object.assign(new Pose(), { was: [] }), k = Batch.eye[3], body = R.moving[o.id + 'Paint'];
    let same = !busy && P.n && P.D === D && P.far === far && P.paint === o.paint && P.body === body && Math.abs(d - P.d) < 0.2 + d * 0.02 && Math.abs(k - P.k) < k * 0.02 && Math.abs(P.eyeY - Batch.eye[1]) < 0.5;
    for (let i = 0; same && i < PARKED.length; i++) { const a = o[PARKED[i]], b = P.was[i]; if (a !== b && !(Math.abs(a - b) < 1e-4)) same = false; }
    if (same) { P.still(); return; }
    if (busy) { P.n = 0; drawCar(o, L, G, D, far); return; }
    P.take(null, () => drawCar(o, L, G, D, far)); Object.assign(P, { D, far, body, d, k, paint: o.paint, eyeY: Batch.eye[1] }); PARKED.forEach((q, i) => { P.was[i] = o[q]; });
  }
  // L holds the bodywork; D the small parts, which are plainer from far away
  function drawCar(car, L, G, D, far = false) {
    const M = MODELS[car.id], id = car.id, body = mul(trs(car.x, car.y, car.z, car.yaw, car.pitch + car.dive - car.pop * 0.45, car.roll + car.lean), mul(trs(0, 0.6, 0, 0, 0, car.flip), trs(0, -0.6, 0)));
    const axle = mul(trs(car.x, car.y - car.sag, car.z, car.yaw, car.pitch - car.pop * 0.45, car.roll), mul(trs(0, 0.6, 0, 0, 0, car.flip), trs(0, -0.6, 0)));        // wheels stay on the road while the body moves about over them
    const shell = mul(body, trs(0, -M.low, 0));             // the body sits down over the wheels
    const flat = Math.PI / 2, RED = [...car.paint.slice(1), -2], DARK = [0.03, 0.03, 0.04], CHROME = [0.75, 0.78, 0.82, -2], lit = car === mineNow();
    const plain = far || D === R.simple || !R.moving[id + 'Paint'];
    const put = (mesh, m, r, g, b, e = 0) => D[mesh === 'box' && near ? 'soft' : mesh].add(mul(shell, m), r, g, b, e);        // close to, no hard corners
    const lod = plain ? 'Far' : ''; L[id + 'Paint' + lod].add(shell, ...RED); if (M.black && !car.wreck) L[id + 'Glass' + lod].add(shell, 0.008, 0.009, 0.012, plain ? -2 : -1.35); else if (plain) L[id + 'GlassFar'].add(shell, 0.035, 0.05, 0.075, -2); else if (!car.wreck) L[id + 'Glass'].add(shell, 0.03, 0.045, 0.06, -1);
    if (!plain) L[id + 'Trim'].add(shell, 0.016, 0.017, 0.02);
    const LAMP = [0.95, 0.97, 1, lit ? 1 : 0.45], TAIL = car.brake && lit ? [1, 0.2, 0.16, 1] : [0.62, 0.03, 0.04, lit ? 0.8 : 0.35], AMBER = [1, 0.5, 0.08, 0.3];
    const wide = z => M.at(z)[0];
    const GOLD = car.kit && !M.black ? [...KIT_RIMS[Math.floor(Math.abs(Math.sin((car.x0 ?? 0) * 7.7 + id.length + car.kit * 2.3) * 999)) % KIT_RIMS.length], -2] : M.rim ? [...M.rim, -2] : id === 'skyline' ? [0.62, 0.64, 0.68, -2] : [0.8, 0.83, 0.88, -2];
    const near = !far && D !== R.simple && hypot(car.x - me.x, car.z - me.z) < 28;
    M.axles.forEach((z, back) => {
      const tyre = M.cls === 'rally' ? 0.24 : back && M.body === 'super' ? 0.34 : back && M.kit === 'muscle' ? 0.36 : back ? 0.29 : 0.25, fat = car.kit === 3 ? 0.05 : 0, x = wide(z) + 0.012 + fat, lip = tyre / 2;
      for (const s of [-1, 1]) {
        if (fat && !far) {                                   // bolted-on arches
          const X = M.form ? M.form(z).x(0.9) : wide(z), c = M.black ? [0.022, 0.022, 0.026, -2] : (car.x0 ?? 0) % 1 > 0.7 ? [0.05, 0.05, 0.06, -2] : RED;
          L.fender.add(mul(shell, trs(s * (X - 0.05), 0.5, z, s > 0 ? 0 : Math.PI)), ...c);
          if (near) for (let i = 0; i < 9; i++) { const a = lerp(0.12, Math.PI - 0.12, i / 8); D.cylFar.add(mul(shell, trs(s * (X + 0.012), 0.5 + Math.sin(a) * 0.451, z + Math.cos(a) * 0.451, 0, 0, flat, 0.011, 0.05, 0.011)), ...(M.black ? [0.06, 0.06, 0.07] : [0.6, 0.62, 0.66]), -4); }
        }
        if (plain && M.wide) put('cyl', trs(s * (x - 0.085), 0.3 + M.low, z, 0, 0, flat, 0.44, 0.23, 0.44), ...RED);            // bolt-on arches
        if (plain) put('cyl', trs(s * (x - 0.107 + (M.wide ? 0.032 : 0)), 0.3 + M.low, z, 0, 0, flat, 0.385, 0.214, 0.385), 0.015, 0.015, 0.02);        // wheel arch
        const hub = mul(axle, mul(trs(s * (x + 0.025 - lip), 0.335, z, back ? 0 : -(car.lock || 0), 0, flat + s * M.camber[back]), trs(0, 0, 0, -car.wheel))), rim = M.cls === 'rally' ? mul(hub, trs(0, 0, 0, 0, 0, 0, 0.86, 1, 0.86)) : hub;        // rally cars wear small wheels in tall, knobbly tyres
        if (plain) {
          D.cyl.add(mul(hub, trs(0, 0, 0, 0, 0, 0, 0.335, tyre, 0.335)), 0.06, 0.06, 0.07); D.cyl.add(mul(rim, trs(0, 0, 0, 0, 0, 0, 0.275, tyre + 0.006, 0.275)), ...GOLD); D.cyl.add(mul(rim, trs(0, 0, 0, 0, 0, 0, 0.25, tyre + 0.01, 0.25)), 0.09, 0.09, 0.11);
          if (far) continue;
          const n = M.spokes; for (let i = 0; i < n; i++) D.box.add(mul(rim, mul(trs(0, -s * (lip + 0.007), 0, i / n * TAU), trs(0.13, 0, 0, 0, 0, 0, 0.262, 0.02, n > 6 ? 0.038 : 0.055))), ...GOLD); continue;
        }
        const heavy = M.kit === 'muscle' || id === 'mustang', style = 'rim' + M.spokes + (heavy ? 'w' : ''), out = mul(rim, trs(0, -s * (lip - 0.004), 0, 0, s > 0 ? Math.PI : 0)), still = mul(axle, mul(trs(s * (x + 0.025 - lip), 0.335, z, back ? 0 : -(car.lock || 0), 0, flat + s * M.camber[back]), trs(0, -s * (lip - 0.004), 0, 0, s > 0 ? Math.PI : 0)));        // still: turns with the steering but not with the wheel
        L[M.cls === 'rally' ? 'tyreTall' : 'tyre'].add(mul(hub, trs(0, 0, 0, 0, 0, 0, 0.335, tyre, 0.335)), 0.035, 0.035, 0.04);
        L[style].add(out, ...GOLD); D.cyl.add(mul(out, trs(0, -0.16, 0, 0, 0, 0, 0.24, 0.02, 0.24)), 0.012, 0.012, 0.014);
        // Drilled discs behind the spokes, with callipers that don't turn, wheel nuts, a cap and a valve
        D.cyl.add(mul(out, trs(0, -0.095, 0, 0, 0, 0, 0.172, 0.022, 0.172)), 0.4, 0.41, 0.44, -4); D.cyl.add(mul(out, trs(0, -0.085, 0, 0, 0, 0, 0.09, 0.03, 0.09)), 0.1, 0.1, 0.115);
        const grab = M.black ? [0.05, 0.05, 0.055] : id === 'mk4r32' ? [0.02, 0.12, 0.5] : M.body === 'super' ? [0.95, 0.68, 0.04] : [0.75, 0.04, 0.04]; D[near ? 'soft' : 'box'].add(mul(still, trs(0.02, -0.088, -0.155, 0, 0, 0, 0.19, 0.055, 0.075)), ...grab, -2);
        const cap = -0.012 - ({ rim5: 0.04, rim5w: 0.024, rim6: 0.042, rim7: 0.03, rim8: 0.05, rim10: 0.046, rim10w: 0.022 })[style]; D.cyl.add(mul(out, trs(0, cap, 0, 0, 0, 0, 0.0245, 0.012, 0.0245)), ...(id === 'vette' ? [0.7, 0.05, 0.06] : [0.06, 0.06, 0.07]), -2);
        if (!near) continue;
        for (let i = 0; i < 5; i++) D.hex.add(mul(out, mul(trs(0, cap + 0.002, 0, i / 5 * TAU + 0.3), trs(0.04, 0, 0, 0, 0, 0, 0.0075, 0.014, 0.0075))), 0.62, 0.64, 0.7, -4);
        for (let i = 0; i < 16; i++) D.cylFar.add(mul(out, mul(trs(0, -0.0835, 0, i / 16 * TAU), trs(0.115 + (i % 2) * 0.03, 0, 0, 0, 0, 0, 0.0065, 0.004, 0.0065))), 0.05, 0.05, 0.06);
        for (let i = -1; i < 2; i++) D.cylFar.add(mul(still, trs(0.02 + i * 0.055, -0.058, -0.158, 0, 0, 0, 0.013, 0.006, 0.013)), ...grab.map(v => v * 0.6), -2);
        if (M.cls === 'rally') for (let i = 0; i < 24; i++) for (const q of [-1, 1]) D.box.add(mul(hub, mul(trs(0, q * tyre * 0.27, 0, (i + q * 0.25) / 24 * TAU), trs(0.336, 0, 0, 0, q * 0.3, 0, 0.018, tyre * 0.36, 0.05))), 0.035, 0.035, 0.04);        // knobbles
      }
    });
    // Flames out of the exhausts, drawn last, once every pipe has said where it ends
    const tips = [], burn = () => {
      const fire = 1 - (clock - (car.flameAt ?? -9)) * 11, jet = lit && car.juice > 0.05, pipes = exhausts(M), glow = 0.7 * Math.min(1, 2 / pipes.length); if (car.wreck) return;
      const flame = (k, tongues, rise) => { for (const [x, y, z, r, out] of pipes) { const fat = clamp(r / 0.075, 0.6, 1.35); for (const [at, l, w, ...col] of tongues) D.sphere.add(mul(shell, trs(x + out * at * k, y + at * rise, z - at * k, -out, 0, 0, w * fat * k, w * fat * k, l * k)), ...col, 1); } };
      const shine = (k, w, h, l, back, ...c) => { for (const [x, y, z, , out] of pipes) G.sphere.add(mul(shell, trs(x + out * back * k, y + 0.02, z - back * k, 0, 0, 0, w * k, h * k, l * k)), ...c, glow); };
      // Solid tongues, as light alone wouldn't show against snow: white-hot at the pipe, then orange, breaking up into red
      if (fire > 0) { const k = fire * (car.flameBig || 1); flame(k, [[0.2, 0.26, 0.1, 1, 0.93, 0.6], [0.52, 0.42, 0.15, 1, 0.55, 0.06], [1, 0.36, 0.1, 0.95, 0.2, 0.03]], 0.05); shine(k, 0.55, 0.45, 0.95, 0.5, 1, 0.4, 0.1); }
      if (jet) { const k = car.juice * rand(0.85, 1.15); flame(k, [[0.24, 0.3, 0.12, 0.9, 0.97, 1], [0.7, 0.55, 0.13, 0.25, 0.62, 1], [1.35, 0.55, 0.07, 0.2, 0.25, 1]], 0.04); shine(k, 0.6, 0.5, 1.4, 0.7, 0.2, 0.5, 1); }        // nitrous burns blue, in one long steady jet
    };
    if (far) { burn(); return; }                           // a few pixels tall: paint, glass and wheels will do
    const c0 = M.cabin[0], rf = M.cabin[2];
    for (const s of [-1, 1]) {
      if (plain) put('cyl', between([s * (c0[1] - 0.02), c0[3], c0[0] - 0.02], [s * rf[2], rf[3] - 0.015, rf[0]], 0.028), ...RED);       // windscreen pillar
      put('sphere', trs(s * (wide(0.5) + 0.055), M.base + 0.15, c0[0] - 0.48, 0, 0, 0, 0.12, 0.065, 0.07), ...RED);
      put('box', trs(s * (wide(0) + 0.005), 0.19, 0, 0, 0, 0, 0.09, 0.06, 1.8), 0.04, 0.04, 0.05);
      if (plain && id !== 'vette') for (const z of M.doors === 4 ? [0.42, -0.22, -0.75] : [0.42, -0.7]) put('box', trs(s * (wide(z) - 0.0005), 0.57, z, 0, 0, 0, 0.008, 0.56, 0.01), 0.05, 0.05, 0.06);     // door gaps
      if (id !== 'vette') for (const z of M.doors === 4 ? [-0.08, -0.66] : [-0.5]) put('box', trs(s * (wide(z) + 0.004), 0.78, z, 0, 0, 0, 0.03, 0.03, 0.17), ...(id === 'mustang' ? CHROME : RED));
      if (near) {                                          // mirror glass, wipers, side repeaters, sill bolts, window rubbers and a filler cap
        const m = [s * (wide(0.5) + 0.055), M.base + 0.15, c0[0] - 0.48]; put('soft', trs(m[0], m[1], m[2] - 0.062, 0, 0, 0, 0.19, 0.095, 0.02), 0.45, 0.55, 0.66, -2); put('cylFar', between([s * (wide(0.5) - 0.07), M.base + 0.04, m[2] + 0.02], m, 0.018), ...DARK);
        const low = [c0[0] + 0.015, c0[3] + 0.015], hi = [rf[0], rf[3]], at = (t, x) => [x, lerp(low[1], hi[1], t) + 0.012, lerp(low[0], hi[0], t)]; put('cylFar', between(at(0.02, s * 0.12 - 0.1), at(0.42, s * 0.2 + 0.2), 0.008), ...DARK); put('box', trs(...at(0.24, s * 0.16 + 0.05), 0, -0.6, 0, 0.012, 0.02, 0.02), ...DARK);
        put('soft', trs(s * (wide(1.02) + 0.002), 0.6, 1.02, 0, 0, 0, 0.014, 0.028, 0.07), ...AMBER); for (let i = 0; i < 6; i++) put('sphereFar', trs(s * (wide(0) + 0.051), 0.2, -0.78 + i * 0.31, 0, 0, 0, 0.012), 0.5, 0.5, 0.54, -4);
        put('cylFar', between([s * (c0[1] - 0.06), c0[3] + 0.012, c0[0]], [0, c0[3] + 0.022, c0[0] + 0.045], 0.011), ...DARK);
        if (s > 0) { const fz = M.axles[1] - 0.54, X = (z, y) => M.form(z).x(y), C = trs(X(fz, 0.76), 0.76, fz, Math.atan((X(fz + 0.04, 0.76) - X(fz - 0.04, 0.76)) / 0.08), 0, Math.atan((X(fz, 0.72) - X(fz, 0.8)) / 0.08) - flat); put('cyl', mul(C, trs(0, 0, 0, 0, 0, 0, 0.055, 0.014, 0.055)), ...RED); put('torus', mul(C, trs(0, 0.003, 0, 0, 0, 0, 0.056, 0.03, 0.056)), ...DARK); }
      }
      if (lit) G.sphere.add(mul(body, trs(s * 0.62, 0.71, M.len - 0.25, 0, 0, 0, 0.3, 0.22, 0.3)), 0.9, 0.95, 1, 0.45);
    }
    if (!plain && !car.wreck) {                            // what's behind the glass. The driver sits on the left
      const race = M.cls === 'rally' || (car.kit || 0) === 2, H = M.roofAt(-0.35)[2], back = M.body === 'super' || ['nsx', 'stratos', 'rwb'].includes(id) ? 0.12 : 0, pick = Math.abs(Math.sin((car.x0 ?? 0) * 3.1 + id.length)), LEAF = M.black ? [0.035, 0.035, 0.04] : race ? [[0.5, 0.03, 0.04], [0.04, 0.1, 0.42], [0.07, 0.07, 0.08]][Math.floor(pick * 3)] : [[0.42, 0.24, 0.12], [0.08, 0.08, 0.09], [0.45, 0.05, 0.05], [0.5, 0.46, 0.4]][Math.floor(pick * 4)], PLASTIC = [0.045, 0.045, 0.052];
      const top = Math.min(H - 0.24, 1.08), zs = -0.2 + back, dash = c0[0] - 0.36;
      put('box', trs(0, M.base - 0.04, dash, 0, 0.1, 0, 1.2, 0.2, 0.42), ...PLASTIC); put('box', trs(0, 0.55, dash - 0.45, 0, 0, 0, 0.18, 0.26, 0.9), ...PLASTIC); put('cyl', trs(0, 0.74, dash - 0.42, 0, -0.15, 0, 0.012, 0.16, 0.012), ...CHROME); put('sphere', trs(0, 0.82, dash - 0.43, 0, 0, 0, 0.026), ...(race ? LEAF : PLASTIC));
      put('box', trs(0.33, M.base + 0.05, dash - 0.08, 0, 0.2, 0, 0.36, 0.1, 0.16), ...PLASTIC); put('box', trs(0.33, M.base + 0.05, dash - 0.17, 0, 0.2, 0, 0.28, 0.07, 0.01), lit ? 0.3 : 0.05, lit ? 0.7 : 0.06, lit ? 0.9 : 0.07, lit ? 0.7 : 0);        // dials, lit when it's running
      const W0 = mul(trs(0.33, M.base + 0.02, dash - 0.32, 0, -1.2, 0), trs(0, 0, 0, (car.lock || 0) * -5)); put('torus', mul(W0, trs(0, 0, 0, 0, 0, 0, 0.155, 0.09, 0.155)), ...PLASTIC); for (const a of [0, 2.1, 4.2]) put('box', mul(W0, mul(trs(0, 0, 0, a), trs(0.075, 0, 0, 0, 0, 0, 0.15, 0.015, 0.03))), 0.3, 0.31, 0.33, -4); put('cyl', mul(W0, trs(0, 0, 0, 0, 0, 0, 0.035, 0.03, 0.035)), ...PLASTIC);
      for (const s of [-1, 1]) {
        put('box', trs(s * 0.33, 0.5, zs + 0.12, 0, -0.1, 0, 0.44, 0.16, 0.5), ...LEAF); put('box', trs(s * 0.33, (0.52 + top) / 2, zs - 0.2, 0, -0.2, 0, 0.4, top - 0.44, 0.12), ...LEAF); put('box', trs(s * 0.33, top + 0.045, zs - 0.2 - (top - 0.5) * 0.13, 0, -0.2, 0, race ? 0.26 : 0.22, 0.17, 0.09), ...LEAF);
        for (const q of [-1, 1]) { put('box', trs(s * 0.33 + q * 0.2, 0.86 - back * 0.5, zs - 0.15, 0, -0.2, 0, 0.07, race ? 0.42 : 0.3, 0.17), ...LEAF); put('box', trs(s * 0.33 + q * 0.2, 0.56, zs + 0.12, 0, -0.1, 0, 0.07, 0.17, 0.42), ...LEAF); if (race) put('box', trs(s * 0.33 + q * 0.07, 0.84, zs - 0.125, 0, -0.2, 0, 0.05, 0.42, 0.015), 0.85, 0.06, 0.05); }
      }
      if (!race && !back) { put('box', trs(0, 0.56, -0.78, 0, 0, 0, 1.0, 0.18, 0.4), ...LEAF); put('box', trs(0, 0.78, -1.0, 0, -0.3, 0, 1.04, 0.44, 0.13), ...LEAF); for (const x of [-0.3, 0.3]) put('box', trs(x, 1.03, -1.09, 0, -0.3, 0, 0.2, 0.11, 0.07), ...LEAF); }
      if (race) {                                          // roll cage
        const R1 = M.roofAt(-0.45), tube = (a, b) => put('cyl', between(a, b, 0.02), ...(M.black ? [0.06, 0.06, 0.07] : [0.75, 0.77, 0.8]), -2), y = R1[2] - 0.075, w = R1[1] - 0.05, F = M.roofAt(M.roof[0]), fy = F[2] - 0.075, fz = M.roof[0] - 0.02;
        for (const s of [-1, 1]) { tube([s * 0.52, 0.4, -0.5], [s * w, y, -0.45]); tube([s * w, y, -0.45], [s * (F[1] - 0.05), fy, fz]); tube([s * (F[1] - 0.05), fy, fz], [s * (c0[1] - 0.09), c0[3] - 0.06, c0[0] - 0.12]); tube([s * w * 0.9, y - 0.02, -0.46], [s * 0.42, 0.5, -1.15]); }
        tube([-w, y, -0.45], [w, y, -0.45]); tube([-(F[1] - 0.05), fy, fz], [F[1] - 0.05, fy, fz]); tube([-0.5, 0.5, -0.5], [w, y, -0.45]); tube([0.5, 0.5, -0.5], [-w, y, -0.45]);
      }
      if (lit) {                                           // you, in a lid, with both hands on the wheel
        const hy = Math.min(top + 0.05, H - 0.17), hz = zs - 0.06, BLACK = [0.05, 0.055, 0.07];
        put('sphere', trs(0.33, hy, hz, 0, 0, 0, 0.125, 0.135, 0.145), 0.9, 0.9, 0.92, -2); put('sphere', trs(0.33, hy + 0.012, hz + 0.045, 0, 0, 0, 0.108, 0.058, 0.112), 0.02, 0.025, 0.035, -2); put('box', trs(0.33, hy + 0.118, hz, 0, 0, 0, 0.05, 0.03, 0.24), 0.75, 0.05, 0.05, -2);
        put('sphere', trs(0.33, hy - 0.3, hz - 0.02, 0, 0, 0, 0.19, 0.23, 0.12), ...BLACK); for (const s of [-1, 1]) { const hand = mul(W0, trs(Math.cos(s > 0 ? 0.3 : 2.84) * 0.155, 0, Math.sin(s > 0 ? 0.3 : 2.84) * 0.155)), h = [hand[12], hand[13], hand[14]], elbow = [0.33 + s * 0.25, hy - 0.42, hz + 0.13]; put('cyl', between([0.33 + s * 0.17, hy - 0.2, hz], elbow, 0.05), ...BLACK); put('sphere', trs(...elbow, 0, 0, 0, 0.052), ...BLACK); put('cyl', between(elbow, h, 0.042), ...BLACK); put('sphere', trs(...h, 0, 0, 0, 0.045), 0.1, 0.1, 0.11); }
      }
    }
    // Yellow plate with its own made-up number
    const plate = (y, z) => { put('box', trs(0, y, z, 0, 0, 0, 0.5, 0.12, 0.02), 0.95, 0.85, 0.3); if (near) for (let i = 0; i < 7; i++) { const n = (id.charCodeAt(i % id.length) * 7 + i * 5) % 4, x = -0.185 + i * 0.058 + (i > 3 ? 0.02 : 0); put('box', trs(x - 0.013, y, z - 0.011, 0, 0, 0, 0.008, 0.07, 0.004), ...DARK); if (n) put('box', trs(x + 0.013, y + (n === 2 ? 0.018 : 0), z - 0.011, 0, 0, 0, 0.008, n === 2 ? 0.035 : 0.07, 0.004), ...DARK); for (const q of [-1, 0, 1]) if ((n + q) % 3) put('box', trs(x, y + q * 0.031, z - 0.011, 0, 0, 0, 0.032, 0.008, 0.004), ...DARK); } }, lamps = (xs, y, z, r) => {       // round tail lights
      for (const s of [-1, 1]) for (const x of xs) { put('cyl', trs(s * x, y, z, 0, flat, 0, r * 1.22, 0.06, r * 1.22), 0.05, 0.05, 0.06); put('cyl', trs(s * x, y, z - 0.01, 0, flat, 0, r, 0.07, r), ...TAIL); }
    };
    const pipe = (x, y, z, r) => { tips.push([x, y, z - 0.09, r, 0]); put('cyl', trs(x, y, z, 0, flat, 0, r, 0.18, r), ...CHROME); put('cyl', trs(x, y, z - 0.005, 0, flat, 0, r * 0.76, 0.18, r * 0.76), 0.02, 0.02, 0.03); };
    const wing = (y, z, w, chord, legs, up = 0) => { if (car.kit) return; put('box', trs(0, y, z, 0, -0.1, 0, w * 2, 0.035, chord), ...RED); for (const s of [-1, 1]) { put('box', trs(s * legs, y - 0.12, z + 0.03, 0, 0.2, 0, 0.04, 0.26, chord * 0.6), ...RED); put('box', trs(s * w, y - up, z, 0, 0, 0, 0.03, 0.09 + up * 2, chord), ...RED); } };
    // A stripe laid along the top of the car, following its curves
    const strip = (x, w, from, to, c) => {
      const h = z => { if (plain) return M.at(z)[3] + 0.013; const q = M.form(z); return q.over(Math.min(1, Math.max(0, Math.abs(x) - w * 0.3) / q.w)) + 0.005; }, n = Math.max(1, Math.ceil(Math.abs(to - from) / (plain ? 0.5 : 0.09))), line = Array.from({ length: n + 1 }, (_, i) => { const z = lerp(from, to, i / n); return [z, h(z)]; });
      for (let i = 1; i < line.length; i++) { const [z0, y0] = line[i - 1], [z1, y1] = line[i], l = hypot(z1 - z0, y1 - y0); put('box', trs(x, (y0 + y1) / 2, (z0 + z1) / 2, 0, -Math.atan2(y1 - y0, z1 - z0), 0, w, 0.014, l + 0.012), ...c); }
    };
    // The same over the roof
    const roofStrip = (x, w, from, to, c) => {
      const n = plain ? 1 : 7, h = z => { const q = M.roofAt(z); return q[2] + 0.022 * (1 - (x / q[1]) ** 2) + 0.016; };
      for (let i = 0; i < n; i++) { const z0 = lerp(from, to, i / n), z1 = lerp(from, to, (i + 1) / n), y0 = h(z0), y1 = h(z1); put('box', trs(x, (y0 + y1) / 2, (z0 + z1) / 2, 0, -Math.atan2(y1 - y0, z1 - z0), -Math.atan(0.044 * x / 0.3), w, 0.01, hypot(z1 - z0, y1 - y0) + 0.01), ...c); }
    };
    const nose = M.shell[M.shell.length - 1][0], tail = M.shell[0][0], topAt = z => M.at(z)[3];
    // Where the front (end 1) or back (end -1) of the body is, so far across and so high up
    const skinZ = (x, y, end) => { for (let i = 0; i < 90; i++) { const z = end > 0 ? nose - i * 0.01 : tail + i * 0.01, q = M.form(z); if (q.w * 0.965 >= x && y >= q.lo - 0.05 && y <= q.over(Math.min(1, x / q.w)) + 0.02) return z; } return end > 0 ? nose - 0.9 : tail + 0.9; };
    const kept = (key, make) => (M.laid ||= {})[key] ||= make(), box = (m, r, g, b, e = 0) => D.box.add(mul(shell, m), r, g, b, e);
    // A panel laid on the front or back, bent round the corner with it: from x0 to x1 across, on side s
    const patch = (x0, x1, y, h, end, s, proud) => kept(`${x0},${x1},${y},${h},${end},${s},${proud}`, () => {
      const n = Math.max(1, Math.round((x1 - x0) / 0.07)), at = i => { const x = lerp(x0, x1, i / n); return [x, skinZ(x, y, end)]; }, out = [], lean = skinZ((x0 + x1) / 2, y + h / 2, end) - skinZ((x0 + x1) / 2, y - h / 2, end);
      for (let i = 0; i < n; i++) { const [a, p] = at(i), [b, q] = at(i + 1); out.push(trs(s * (a + b) / 2, y, (p + q) / 2 + end * (proud - 0.02), -s * Math.atan2(q - p, b - a), Math.atan2(lean, h), 0, hypot(b - a, q - p) + 0.012, h, 0.04)); }
      return out;
    });
    // And on top of the bonnet, from one spot to another, d deep
    const lay = (x0, z0, x1, z1, d, s, lift) => kept(`l${x0},${z0},${x1},${z1},${d},${s},${lift}`, () => Array.from({ length: 5 }, (_, i) => {
      const on = (x, z) => { const q = M.form(z); return q.over(Math.min(1, x / q.w)); }, ax = lerp(x0, x1, i / 5), az = lerp(z0, z1, i / 5), bx = lerp(x0, x1, (i + 1) / 5), bz = lerp(z0, z1, (i + 1) / 5), x = (ax + bx) / 2, z = (az + bz) / 2;
      return trs(s * x, on(x, z) + lift, z, s * Math.atan2(az - bz, bx - ax), Math.atan2(on(x, z - 0.05) - on(x, z + 0.05), 0.1), -s * Math.atan2(on(ax, z) - on(bx, z), bx - ax), hypot(bx - ax, bz - az) + 0.012, 0.02, d);
    }));
    // The same down the side, h0 deep at the front growing to h1 at the back: the mouth of an air intake
    const gill = (z0, z1, y, h0, h1, s) => kept(`g${z0},${z1},${y},${h0},${s},${plain}`, () => Array.from({ length: plain ? 5 : 18 }, (_, i, n = plain ? 5 : 18) => { const a = lerp(z0, z1, i / n), b = lerp(z0, z1, (i + 1) / n), p = M.form(a).x(y), q = M.form(b).x(y); return trs(s * ((p + q) / 2 - 0.008), y, (a + b) / 2, s * Math.atan2(p - q, a - b), 0, 0, 0.03, lerp(h0, h1, (i + 0.5) / n), Math.abs(a - b) + 0.012); }));
    const kit = car.kit || 0, own = !kit || ['f40', 'jesko', 'rwb'].includes(id);        // a kit takes the car's usual wing off, unless it wouldn't be the same car without it
    // Big wing on uprights
    const CARBON = [0.05, 0.05, 0.058, -2.3];
    const gt = (y, w, z = tail + 0.26, fit = own) => { if (!fit) return; put('box', trs(0, y, z, 0, -0.14, 0, w * 2, 0.03, 0.3), ...CARBON); for (const s of [-1, 1]) { put('box', trs(s * w, y - 0.03, z, 0, 0, 0, 0.02, 0.19, 0.36), ...CARBON); const y0 = topAt(z + 0.1) - 0.02; put('box', trs(s * 0.42, (y0 + y) / 2, z + 0.07, 0, 0, 0, 0.025, y - y0, 0.13), ...(kit ? CARBON : CHROME)); } };
    // A roots blower standing up through the bonnet, with a belt on the front and flaps that open with the throttle
    const blower = (z, y, k = 1) => {
      put('box', trs(0, y + 0.09 * k, z, 0, 0, 0, 0.4 * k, 0.2 * k, 0.62 * k), ...CHROME); for (let i = -2; i < 3; i++) put('box', trs(0, y + 0.1 * k, z + i * 0.11 * k, 0, 0, 0, 0.43 * k, 0.17 * k, 0.03), 0.4, 0.42, 0.46, -2);
      put('box', trs(0, y + 0.03 * k, z + 0.36 * k, 0, 0, 0, 0.15 * k, 0.26 * k, 0.04), ...DARK); for (const [q, w] of [[0.12, 0.09], [-0.06, 0.07]]) put('cyl', mul(trs(0, y + q * k, z + 0.37 * k, 0, flat, 0), trs(0, 0, 0, clock * (car.revs || 0) * 40, 0, 0, w * k, 0.06, w * k)), ...CHROME);
      put('box', trs(0, y + 0.28 * k, z - 0.03, 0, -0.1, 0, 0.44 * k, 0.19 * k, 0.42 * k), ...CHROME); put('box', trs(0, y + 0.3 * k, z + 0.182 * k, 0, -0.1, 0, 0.38 * k, 0.11 * k, 0.01), ...DARK);
      const open = lit && car.gas > 0 ? 1.25 : 0.1; for (const x of [-0.125, 0, 0.125]) put('cyl', trs(x * k, y + 0.3 * k, z + 0.195 * k, 0, flat - open, 0, 0.055 * k, 0.012, 0.055 * k), 0.75, 0.06, 0.05);
    };
    if (M.blower && id !== 'vette') { const z = id === 'mustang' ? 1.1 : 1.15; blower(z, topAt(z) + { charger: 0, mustang: 0.03, camaro: 0.06, cuda: 0.1, chevelle: 0.08, transam: 0.07 }[id], id === 'mustang' ? 0.85 : id === 'charger' ? 1 : 0.9); }
    if (['ae86', 'civic', 'glanza', 'supra', 'rx7', 'nsx'].includes(id)) for (const s of [-1, 1]) {        // the mouth, and the intercooler behind it
      const w = { rx7: 0.4, nsx: 0.46 }[id] || 0.5, y = id === 'rx7' ? 0.37 : 0.36, h = id === 'supra' ? 0.17 : 0.15;
      for (const m of patch(0, w, y, h, 1, s, 0.012)) box(m, 0.012, 0.012, 0.015); if (id !== 'nsx') for (const m of patch(0, w - 0.05, y, h - 0.05, 1, s, 0.018)) box(m, 0.5, 0.53, 0.57, -2);
    }
    if (M.neon && M.cls === 'tuner' && !car.wreck) for (const w of [1.15, 1.3, 1.45, 1.6, 1.75, 1.9]) G.sphere.add(mul(body, trs(0, 0.07, 0, 0, 0, 0, w, 0.11, M.len + w - 1)), ...M.neon, 0.24);        // underglow
    // Headlights: round ones in chrome rings, and squared-off ones behind glass
    const rounds = (xs, y, r, z = nose) => { for (const s of [-1, 1]) for (const x of xs) { put('cyl', trs(s * x, y, z + 0.02, 0, flat, 0, r * 1.18, 0.05, r * 1.18), ...CHROME); put('cyl', trs(s * x, y, z + 0.03, 0, flat, 0, r, 0.05, r), ...LAMP); } };
    const eyes = (x, y, z, w, h, yaw = 0.22) => { for (const s of [-1, 1]) { const E = trs(s * x, y, z, s * yaw, 0.12, 0); put('box', mul(E, trs(0, 0, 0, 0, 0, 0, w, h, 0.1)), 0.1, 0.12, 0.16, -2); for (const k of [-1, 1]) put('sphere', mul(E, trs(k * w * 0.24, 0, 0.045, 0, 0, 0, h * 0.42, h * 0.42, 0.03)), ...LAMP); } };
    // Lines along the doors that follow the curve of the body
    const band = (y, h, z0, z1, c) => { for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const a = lerp(z0, z1, i / 4), b = lerp(z0, z1, (i + 1) / 4), p = wide(a), q = wide(b); put('box', trs(s * ((p + q) / 2 + 0.003), y, (a + b) / 2, s * Math.atan2(q - p, b - a), 0, 0, 0.014, h, b - a + 0.01), ...c); } };
    const DIGIT = [119, 36, 93, 109, 46, 107, 123, 37, 127, 111];       // seven bars each, as on a calculator
    // What every rally car carries: works stripes, race numbers, spotlights, a roof vent, mudflaps, a guard under the nose and an aerial
    const rallyKit = () => {
      const V = M.livery, [f, b] = M.axles, z0 = b + 0.6, z1 = f - 0.6, INKY = [0.02, 0.02, 0.025], SPOT = [1, 0.93, 0.62, lit ? 1 : 0.5];
      for (const [y, h, ...c] of V.bands) band(y, h, z0, z1, c);
      for (const [x, w, ...c] of V.top || []) { strip(x, w, c0[0] + 0.06, nose - 0.12, c); roofStrip(x, w, M.roof[1] + 0.03, M.roof[0] - 0.03, c); }
      for (const s of [-1, 1]) {
        const x = s * (wide(-0.05) + 0.012); put('cyl', trs(x, 0.58, -0.05, 0, 0, flat, 0.2, 0.016, 0.2), 0.95, 0.95, 0.96); if (near) put('torus', trs(x, 0.58, -0.05, 0, 0, flat, 0.2, 0.05, 0.2), ...INKY);
        [...V.no].forEach((n, i) => { const u = (i - (V.no.length - 1) / 2) * 0.15, D7 = DIGIT[+n], seg = (du, dy, w, h) => put('box', trs(x + s * 0.01, 0.58 + dy, -0.05 - s * (u + du), 0, 0, 0, 0.008, h, w), ...INKY); [[0, 0.1, 0.13, 0.03], [-0.05, 0.05, 0.03, 0.12], [0.05, 0.05, 0.03, 0.12], [0, 0, 0.13, 0.03], [-0.05, -0.05, 0.03, 0.12], [0.05, -0.05, 0.03, 0.12], [0, -0.1, 0.13, 0.03]].forEach((q, j) => { if (D7 >> j & 1) seg(...q); }); });
        for (const z of M.axles) put('box', trs(s * (wide(z) - 0.13), 0.2, z - 0.47, 0, 0.12, 0, 0.3, 0.3, 0.015), 0.72, 0.03, 0.04);
      }
      const pz = nose - (id === 'stratos' ? 0.3 : 0.2), py = topAt(pz) + 0.09; put('box', trs(0, py - 0.03, pz - 0.05, 0, 0, 0, 1.06, 0.1, 0.1), ...INKY);
      for (const x of [-0.4, -0.135, 0.135, 0.4]) { put('cyl', trs(x, py + 0.02, pz, 0, flat, 0, 0.115, 0.13, 0.115), ...INKY); put('cyl', trs(x, py + 0.02, pz + 0.012, 0, flat, 0, 0.1, 0.13, 0.1), ...SPOT); if (lit) G.sphere.add(mul(shell, trs(x, py + 0.02, pz + 0.12, 0, 0, 0, 0.2)), 1, 0.93, 0.7, 0.5); }
      const rz = lerp(M.roof[0], M.roof[1], 0.3), ry = M.roofAt(rz)[2]; put('box', trs(0, ry + 0.05, rz, 0, 0.06, 0, 0.36, 0.08, 0.3), ...RED); put('box', trs(0, ry + 0.055, rz + 0.148, 0, 0, 0, 0.3, 0.05, 0.02), ...INKY);
      put('box', trs(0, 0.23, nose - 0.3, 0, -0.18, 0, 1.1, 0.02, 0.6), 0.45, 0.46, 0.5, -4); put('cylFar', trs(0.3, ry + 0.17, M.roof[1] + 0.12, 0, -0.35, 0, 0.007, 0.4, 0.007), ...INKY);
      if (near) for (const s of [-1, 1]) { put('torus', trs(s * 0.42, 0.33, nose - 0.02, 0, flat, 0, 0.045, 0.16, 0.045), 0.8, 0.03, 0.04); for (const z of [0.3, 0.75]) put('cylFar', trs(s * M.at(nose - z)[0] * 0.68, topAt(nose - z) + 0.03, nose - z, 0, 0, 0, 0.018, 0.02, 0.018), ...CHROME); }
    };
    // Everything a body kit adds. Kinds: tuners 1 drift, 2 time attack, 3 wide; supercars 1 carbon, 2 track, 3 wide
    const bodykit = () => {
      const race = kit === 2, body = kit === 3 || (kit === 1 && M.cls === 'tuner'), C = M.black ? [0.02, 0.02, 0.024, -2] : RED, z0 = c0[0] + 0.08, hue = PAINTS[Math.floor((car.x0 ?? 0) * 13) % PAINTS.length].slice(1), zr = tail + 0.13;
      for (const s of [-1, 1]) {
        for (const m of patch(0, 0.78, 0.225, race ? 0.03 : 0.06, 1, s, race ? 0.09 : 0.05)) box(m, ...(body ? C : CARBON));        // chin
        put('box', trs(s * (wide(0) + (kit === 3 ? 0.06 : 0.03)), 0.2, 0, 0, 0, s * 0.15, kit === 3 ? 0.12 : 0.06, 0.07, 1.7), ...(body ? C : CARBON));        // skirts
        if (race) {                                        // dive planes, splitter stays and diffuser fins
          for (const [y, l] of [[0.36, 0.3], [0.47, 0.22]]) { const z = nose - 0.42; put('box', trs(s * (M.form(z).x(y) + 0.05), y, z, s * -0.3, -0.3, 0, 0.15, 0.014, l), ...CARBON); }
          put('cylFar', between([s * 0.45, 0.42, skinZ(0.45, 0.42, 1)], [s * 0.5, 0.2, nose + 0.1], 0.012), ...(M.black ? DARK : CHROME)); for (const x of [0.18, 0.4, 0.62]) put('box', trs(s * x, 0.24, tail - 0.02, 0, -0.25, 0, 0.018, 0.17, 0.4), ...CARBON);
        }
        if (kit === 3) { for (const m of patch(0.45, 0.72, 0.31, 0.12, -1, s, 0.035)) box(m, ...C); }        // spats
      }
      if (race) {
        put('box', trs(0, 0.2, nose - 0.08, 0, 0, 0, 1.56, 0.022, 0.38), ...CARBON); strip(0, 0.98, z0, nose - 0.32, CARBON);
        if (!own || id === 'rwb') { if (id !== 'rwb') gt(M.cls === 'super' ? 1.34 : M.hatch ? 1.42 : 1.4, 0.88, M.hatch ? tail + 0.06 : tail + 0.2, true); }
        if (M.cls === 'super' && id !== 'mcf1') { const z = lerp(M.roof[0], M.roof[1], 0.4), y = M.roofAt(z)[2]; put('box', trs(0, y + 0.05, z - 0.1, 0, 0.04, 0, 0.32, 0.1, 0.5), ...CARBON); put('box', trs(0, y + 0.055, z + 0.153, 0, 0, 0, 0.26, 0.065, 0.02), 0.01, 0.01, 0.012); }
        else for (let i = -3; i < 4; i++) { const z = M.roof[1] + 0.05; put('box', trs(i * 0.13, M.roofAt(z)[2] + 0.05, z, 0, -0.2, 0, 0.012, 0.06, 0.16), ...CARBON); }        // little fins along the back of the roof
      }
      if (body && !own) {                                  // a ducktail, following the boot from side to side
        if (M.hatch) { /* hatchbacks keep the spoiler they came with */ } else if (id === 'golf') put('box', trs(0, M.roofAt(M.roof[1])[2] + 0.02, M.roof[1] - 0.2, 0, 0.06, 0, 1.18, 0.04, 0.46), ...C);
        else for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const x = 0.09 + i * 0.18; put('box', trs(s * x, topAt(zr) + 0.035 - (i === 3 ? 0.012 : 0), zr + i * i * 0.008, s * -0.05 * i, 0.42, s * (i === 3 ? -0.12 : 0), 0.19, 0.035, 0.3), ...C); }
      }
      if (kit === 1 && M.cls === 'tuner') {                // drift: vented bonnet, a strip across the screen, tow straps and a bash bar
        const zv = Math.min(M.axles[0] + 0.1, nose - 0.75); if (id !== 'ae86') for (const s of [-1, 1]) for (let i = 0; i < 4; i++) put('box', trs(s * 0.28, topAt(zv - i * 0.09) + 0.014, zv - i * 0.09, s * 0.12, 0.3, 0, 0.26, 0.012, 0.045), ...DARK);
        const top = M.roof[0], q = M.roofAt(top), u = M.roofAt(top + 0.16); put('box', trs(0, (q[2] + u[2]) / 2 + 0.022, top + 0.085, 0, Math.atan2(q[2] - u[2], 0.16), 0, (q[1] + u[1]) * 0.93, 0.01, 0.19), ...(M.black ? [0.02, 0.02, 0.024] : hue));
        for (const [x, z] of [[0.42, skinZ(0.42, 0.3, 1) + 0.05], [-0.5, tail - 0.05]]) { put('box', trs(x, 0.28, z, 0, 0, 0, 0.05, 0.15, 0.03), ...(M.black ? [0.05, 0.05, 0.055] : [0.85, 0.05, 0.05])); }
        put('cyl', trs(0, 0.36, tail - 0.07, 0, 0, flat, 0.028, 1.1, 0.028), ...(M.black ? DARK : hue)); for (const s of [-1, 1]) put('cylFar', between([s * 0.4, 0.36, tail - 0.07], [s * 0.4, 0.36, tail + 0.04], 0.025), ...DARK);
      }
      if (kit === 1 && M.cls === 'super') {                // carbon: bonnet, roof, and a low lip on the tail
        strip(0, id === 'gtr' ? 0.9 : 0.72, z0, nose - 0.3, CARBON); roofStrip(0, M.roofAt(0)[1] * 1.5, M.roof[1] + 0.02, M.roof[0] - 0.02, CARBON); if (!own) put('box', trs(0, topAt(zr) + 0.03, zr, 0, 0.3, 0, 1.36, 0.02, 0.22), ...CARBON);
      }
      if (kit === 3 && M.cls === 'super' && !own) gt(1.2, 0.8, tail + 0.22, true);
    };
    if (kit) bodykit();
    if (M.wide) {
      const up = lit ? 1 : 0;
      if (M.cls === 'rally') rallyKit(); else {
      put('box', trs(0, 0.21, nose - 0.14, 0, 0, 0, 1.36, 0.025, 0.42), ...CARBON); if (id !== 'chaser') put('box', trs(0, 0.25, tail + 0.1, 0, -0.2, 0, 1.1, 0.03, 0.4), ...CARBON);       // splitter and diffuser
      if (id !== 'chaser') for (const s of [-1, 1]) { put('box', trs(s * 0.3, 0.27, tail + 0.02, 0, -0.2, 0, 0.02, 0.12, 0.3), ...CARBON); put('box', trs(s * 0.55, 0.23, tail + 0.05, 0, 0, 0, 0.02, 0.14, 0.3), ...CARBON); }
      }
      const popup = (x, y, z) => { for (const s of [-1, 1]) { put('box', trs(s * x, y + up * 0.09, z, 0, up ? 0.05 : 0.17, 0, 0.32, up ? 0.15 : 0.03, 0.22), ...RED); if (up) put('box', trs(s * x, y + 0.1, z + 0.115, 0, 0, 0, 0.26, 0.1, 0.02), ...LAMP); } };
      if (id === 'silvia') {
        for (const s of [-1, 1]) {
          put('sphere', trs(s * 0.6, 0.68, 2.0, s * 0.42, 0.45, s * -0.15, 0.2, 0.055, 0.17), 0.1, 0.12, 0.16, -2); for (const [x, z] of [[0.67, 1.98], [0.53, 2.08]]) put('sphere', trs(s * x, z > 2 ? 0.67 : 0.705, z, 0, 0, 0, 0.055), ...LAMP);
          put('box', trs(s * 0.62, 0.77, tail - 0.005, s * -0.12, 0, 0, 0.36, 0.13, 0.06), ...TAIL); put('box', trs(s * 0.25, 0.935, 1.1, s * 0.2, 0.06, 0, 0.12, 0.02, 0.36), ...DARK);
          put('box', trs(s * 0.62, 0.36, 2.09, s * 0.5, 0, 0, 0.22, 0.13, 0.08), ...DARK);
        }
        strip(0, 1.05, 0.98, 1.95, CARBON); put('box', trs(0, 0.38, 2.17, 0, 0, 0, 0.86, 0.2, 0.08), 0.02, 0.02, 0.03); put('box', trs(0, 0.38, 2.19, 0, 0, 0, 0.76, 0.14, 0.06), 0.55, 0.58, 0.62, -2);
        gt(1.33, 0.78); pipe(0.5, 0.33, tail - 0.06, 0.1); plate(0.56, tail - 0.01);
      } else if (id === 'ae86') {
        const INK = car.paint[0] === 'black' ? [0.85, 0.86, 0.88] : [0.03, 0.03, 0.035];
        for (const s of [-1, 1]) {
          put('box', trs(s * 0.803, 0.4, 0, 0, 0, 0, 0.03, 0.34, 1.5), ...INK); put('box', trs(s * 0.6, 0.72, tail, 0, 0, 0, 0.34, 0.16, 0.05), ...TAIL); put('box', trs(s * 0.6, 0.67, tail - 0.012, 0, 0, 0, 0.3, 0.04, 0.05), 0.9, 0.85, 0.82, 0.2);
          put('box', trs(s * 0.62, 0.46, 2.075, 0, 0, 0, 0.2, 0.07, 0.04), ...AMBER);
        }
        popup(0.55, 0.745, 1.8); put('box', trs(0, 0.42, 2.06, 0, 0, 0, 1.42, 0.24, 0.08), ...INK); put('box', trs(0, 0.44, tail - 0.01, 0, 0, 0, 1.52, 0.24, 0.08), ...INK); put('box', trs(0, 0.36, 2.09, 0, 0, 0, 0.7, 0.1, 0.05), 0.4, 0.42, 0.46, -2);
        if (own) put('box', trs(0, 0.95, tail + 0.07, 0, 0.35, 0, 1.26, 0.04, 0.17), ...INK); pipe(-0.5, 0.3, tail - 0.05, 0.075); plate(0.7, tail - 0.02);
      } else if (id === 'impreza') {
        for (const s of [-1, 1]) {
          put('box', trs(s * 0.58, 0.7, 2.07, s * 0.24, 0.2, 0, 0.34, 0.14, 0.12), 0.1, 0.12, 0.16, -2); for (const x of [0.65, 0.5]) put('sphere', trs(s * x, 0.7, x > 0.6 ? 2.1 : 2.135, 0, 0, 0, 0.06), ...LAMP);
          put('cyl', trs(s * 0.6, 0.38, 2.16, 0, flat, 0, 0.12, 0.1, 0.12), 0.9, 0.75, 0.25, 0.25); put('box', trs(s * 0.62, 0.8, tail - 0.005, 0, 0, 0, 0.32, 0.17, 0.05), ...TAIL);
        }
        put('box', trs(0, 1.0, 1.25, 0, 0.04, 0, 0.6, 0.12, 0.44), ...RED); put('box', trs(0, 1.0, 1.465, 0, 0, 0, 0.52, 0.075, 0.03), ...DARK);       // bonnet scoop
        put('box', trs(0, 0.7, 2.135, 0, 0, 0, 0.5, 0.09, 0.06), ...DARK); put('box', trs(0, 0.36, 2.15, 0, 0, 0, 0.7, 0.16, 0.05), 0.4, 0.42, 0.46, -2);
        gt(1.42, 0.76); pipe(0.52, 0.32, tail - 0.06, 0.1); plate(0.6, tail - 0.01);
      } else if (id === 'chaser') {
        // Always white, with the factory aero and nothing else: long flat lamps, a slim grille, a cooler in the bumper, a clean boot
        for (const s of [-1, 1]) {
          for (const m of patch(0.29, 0.7, 0.715, 0.125, 1, s, 0.012)) box(m, 0.09, 0.1, 0.13, -2); for (const [x, r] of [[0.38, 0.04], [0.52, 0.046]]) put('sphere', trs(s * x, 0.717, skinZ(x, 0.715, 1) + 0.03, 0, 0, 0, r, r, 0.022), ...LAMP);
          for (const m of patch(0.62, 0.69, 0.715, 0.09, 1, s, 0.02)) box(m, ...AMBER); for (const m of patch(0.52, 0.62, 0.37, 0.11, 1, s, 0.01)) box(m, ...DARK); put('cyl', trs(s * 0.57, 0.37, skinZ(0.57, 0.37, 1) + 0.015, 0, flat, 0, 0.05, 0.03, 0.05), ...LAMP);
          for (const m of patch(0.3, 0.77, 0.8, 0.16, -1, s, 0.01)) box(m, ...TAIL); for (const m of patch(0.32, 0.46, 0.765, 0.05, -1, s, 0.018)) box(m, 0.9, 0.85, 0.82, 0.2); for (const m of patch(0.62, 0.76, 0.765, 0.05, -1, s, 0.018)) box(m, ...AMBER);
          put('box', trs(s * (wide(0) + 0.018), 0.245, 0.02, 0, 0, s * 0.12, 0.05, 0.1, 1.9), ...RED); for (const m of patch(0.42, 0.78, 0.33, 0.09, -1, s, 0.03)) box(m, ...RED);        // side skirts and rear spats, in body colour
          put('box', trs(s * (c0[1] - 0.005), M.roofAt(-0.3)[2] - 0.06, -0.3, 0, 0, 0, 0.008, 0.012, 0.9), ...CHROME);
        }
        for (const s of [-1, 1]) { for (const m of patch(0, 0.27, 0.72, 0.09, 1, s, 0.012)) box(m, ...DARK); for (const m of patch(0, 0.27, 0.77, 0.014, 1, s, 0.02)) box(m, ...CHROME); for (const m of patch(0, 0.27, 0.72, 0.012, 1, s, 0.02)) box(m, ...CHROME); }
        for (const s of [-1, 1]) { for (const m of patch(0, 0.47, 0.37, 0.2, 1, s, 0.006)) box(m, ...DARK); for (const m of patch(0, 0.41, 0.37, 0.15, 1, s, 0.014)) box(m, 0.5, 0.53, 0.57, -2); for (const m of patch(0, 0.76, 0.235, 0.05, 1, s, 0.045)) box(m, ...RED); for (const m of patch(0, 0.3, 0.8, 0.12, -1, s, 0.006)) box(m, ...RED); }
        put('box', trs(0, 0.87, tail - 0.012, 0, 0, 0, 0.62, 0.022, 0.02), ...CHROME); pipe(0.5, 0.33, tail - 0.07, 0.095); plate(0.6, tail - 0.01);
      } else if (id === 'r32') {
        eyes(0.58, 0.7, nose - 0.11, 0.4, 0.11, 0.2); put('box', trs(0, 0.69, nose - 0.02, 0, 0.12, 0, 0.56, 0.07, 0.06), ...DARK); put('box', trs(0, 0.37, nose - 0.01, 0, 0, 0, 0.96, 0.23, 0.07), ...DARK); put('box', trs(0, 0.37, nose + 0.01, 0, 0, 0, 0.84, 0.17, 0.06), 0.5, 0.53, 0.57, -2);
        for (const s of [-1, 1]) { put('box', trs(s * 0.64, 0.38, nose - 0.12, s * 0.35, 0, 0, 0.22, 0.12, 0.07), ...DARK); put('box', trs(s * 0.3, 0.555, nose + 0.005, 0, 0, 0, 0.16, 0.045, 0.05), ...DARK); }
        lamps([0.4, 0.65], 0.77, tail - 0.005, 0.098); put('box', trs(0, 0.77, tail - 0.005, 0, 0, 0, 1.52, 0.24, 0.03), ...DARK); wing(1.2, tail + 0.26, 0.76, 0.26, 0.56, 0.03);
        pipe(0.54, 0.34, tail - 0.07, 0.1); plate(0.55, tail - 0.01);
      } else if (id === 's2000') {
        for (const s of [-1, 1]) {
          put('sphere', trs(s * 0.59, 0.66, 1.88, s * 0.42, 0.42, s * -0.15, 0.17, 0.055, 0.2), 0.1, 0.12, 0.16, -2); for (const [x, z] of [[0.65, 1.85], [0.53, 1.97]]) put('sphere', trs(s * x, z > 1.9 ? 0.65 : 0.685, z, 0, 0, 0, 0.052), ...LAMP);
          put('box', trs(s * 0.55, 0.36, nose - 0.1, s * 0.45, 0, 0, 0.24, 0.14, 0.08), ...DARK); put('box', trs(s * 0.58, 0.75, tail - 0.002, 0, 0, 0, 0.34, 0.15, 0.05), 0.12, 0.02, 0.025, -2);
          put('sphere', trs(s * 0.3, 1.1, -0.98, 0, 0, 0, 0.13, 0.09, 0.05), ...DARK); pipe(s * 0.48, 0.33, tail - 0.05, 0.075);
        }
        lamps([0.5, 0.66], 0.75, tail - 0.01, 0.058); put('box', trs(0, 0.37, nose - 0.01, 0, 0, 0, 0.74, 0.2, 0.08), ...DARK); strip(0, 0.9, 0.75, 1.75, CARBON); gt(1.24, 0.76); plate(0.55, tail - 0.01);
      } else if (id === 'e30') {
        rounds([0.67, 0.48], 0.66, 0.082); put('box', trs(0, 0.66, nose - 0.005, 0, 0, 0, 1.54, 0.22, 0.05), ...DARK); for (const s of [-1, 1]) { put('box', trs(s * 0.075, 0.66, nose + 0.025, 0, 0, 0, 0.13, 0.2, 0.05), ...CHROME); put('box', trs(s * 0.075, 0.66, nose + 0.035, 0, 0, 0, 0.095, 0.165, 0.05), ...DARK); }
        put('box', trs(0, 0.36, nose, 0, 0, 0, 0.94, 0.15, 0.06), ...DARK); for (const s of [-1, 1]) { put('box', trs(s * 0.6, 0.8, tail - 0.005, 0, 0, 0, 0.38, 0.17, 0.05), ...TAIL); put('box', trs(s * 0.6, 0.76, tail - 0.012, 0, 0, 0, 0.34, 0.04, 0.05), 0.9, 0.85, 0.82, 0.2); }
        for (const [i, c] of [[0.2, 0.5, 0.85], [0.04, 0.08, 0.35], [0.8, 0.04, 0.05]].entries()) put('box', trs(0.36 + i * 0.03, 0.72, nose + 0.024, 0, 0, 0, 0.025, 0.05, 0.02), ...c);
        if (own) put('box', trs(0, 1.24, tail + 0.16, 0, -0.1, 0, 1.5, 0.035, 0.32), ...RED); if (own) for (const s of [-1, 1]) put('box', trs(s * 0.74, 1.12, tail + 0.18, 0, 0.12, 0, 0.035, 0.28, 0.34), ...RED); pipe(-0.5, 0.32, tail - 0.05, 0.075); plate(0.6, tail - 0.01);
      } else if (id === 'stratos') {
        popup(0.56, 0.735, 1.42); put('box', trs(0, 0.4, nose - 0.01, 0, 0, 0, 1.06, 0.1, 0.06), ...DARK); lamps([0.42, 0.63], 0.74, tail - 0.005, 0.085); put('box', trs(0, 0.74, tail, 0, 0, 0, 1.5, 0.22, 0.04), ...DARK);
        for (let i = 0; i < 6; i++) put('box', trs(0, 1.13 - i * 0.02, -0.68 - i * 0.14, 0, -0.2, 0, 0.9, 0.018, 0.1), ...DARK); put('box', trs(0, 1.05, tail + 0.16, 0, 0.32, 0, 1.6, 0.035, 0.34), ...RED); put('box', trs(0, 1.24, -0.42, 0, 0.15, 0, 1.12, 0.03, 0.16), ...RED); for (const s of [-1, 1]) { put('box', trs(s * 0.54, 1.18, -0.42, 0, 0, 0, 0.03, 0.12, 0.14), ...RED); for (const m of gill(-0.38, -0.58, 0.72, 0.06, 0.13, s)) box(m, ...DARK); pipe(s * 0.16, 0.42, tail - 0.06, 0.07); }
        plate(0.55, tail - 0.02);
      } else if (id === 'quattro') {
        put('box', trs(0, 0.66, nose - 0.005, 0, 0, 0, 1.56, 0.2, 0.06), ...DARK); for (const s of [-1, 1]) for (const x of [0.66, 0.44]) put('box', trs(s * x, 0.66, nose + 0.02, 0, 0, 0, 0.19, 0.15, 0.05), ...LAMP);
        for (let i = 0; i < 4; i++) put('torus', trs((i - 1.5) * 0.065, 0.66, nose + 0.035, 0, flat, 0, 0.042, 0.1, 0.042), ...CHROME); for (const y of [0.42, 0.52]) put('box', trs(0, y, nose - 0.01, 0, 0, 0, 1.3, 0.07, 0.06), ...DARK);
        put('box', trs(0, 0.25, nose + 0.05, 0, -0.1, 0, 1.76, 0.03, 0.4), ...CARBON); for (const s of [-1, 1]) { put('box', trs(s * 0.88, 0.36, nose - 0.02, 0, 0, 0, 0.03, 0.26, 0.4), ...RED); put('box', trs(s * 0.6, 0.78, tail - 0.005, 0, 0, 0, 0.42, 0.18, 0.05), ...TAIL); put('box', trs(s * 0.86, 1.14, tail + 0.14, 0, 0, 0, 0.035, 0.5, 0.56), ...RED); for (const m of gill(-0.3, -0.5, 0.74, 0.1, 0.15, s)) box(m, ...DARK); }
        put('box', trs(0, 1.34, tail + 0.12, 0, -0.18, 0, 1.72, 0.04, 0.42), ...RED); put('box', trs(0, 1.1, tail + 0.1, 0, -0.25, 0, 1.72, 0.035, 0.34), ...RED); put('box', trs(0, 0.955, 1.35, 0, 0.05, 0, 0.8, 0.02, 0.3), ...DARK); pipe(-0.5, 0.33, tail - 0.05, 0.1); plate(0.56, tail - 0.01);
      } else if (id === 'evo') {
        eyes(0.6, 0.72, nose - 0.1, 0.36, 0.16, 0.26); put('box', trs(0, 0.7, nose - 0.02, 0, 0.1, 0, 0.6, 0.08, 0.06), ...DARK); put('box', trs(0, 0.38, nose, 0, 0, 0, 0.9, 0.26, 0.07), ...DARK); put('box', trs(0, 0.38, nose + 0.02, 0, 0, 0, 0.78, 0.19, 0.06), 0.5, 0.53, 0.57, -2);
        for (const s of [-1, 1]) { put('cyl', trs(s * 0.62, 0.38, nose - 0.06, 0, flat, 0, 0.1, 0.1, 0.1), ...LAMP); put('box', trs(s * 0.6, 0.83, tail - 0.005, 0, 0, 0, 0.36, 0.18, 0.05), ...TAIL); put('box', trs(s * 0.42, 0.965, 1.3, s * 0.1, 0.06, 0, 0.2, 0.025, 0.36), ...DARK); }
        wing(1.42, tail + 0.26, 0.8, 0.3, 0.6, 0.03); put('box', trs(0, 1.24, tail + 0.3, 0, -0.1, 0, 1.2, 0.03, 0.2), ...RED); for (const s of [-1, 1]) put('box', trs(s * 0.6, 1.12, tail + 0.3, 0, 0, 0, 0.04, 0.34, 0.18), ...RED); pipe(0.54, 0.33, tail - 0.06, 0.1); plate(0.6, tail - 0.01);
      } else if (id === 'mk2') {
        put('box', trs(0, 0.66, nose - 0.005, 0, 0, 0, 1.44, 0.2, 0.05), ...DARK); rounds([0.6], 0.66, 0.1); for (const s of [-1, 1]) { put('box', trs(s * 0.6, 0.47, nose + 0.01, 0, 0, 0, 0.32, 0.07, 0.07), ...CHROME); put('box', trs(s * 0.6, 0.74, tail - 0.005, 0, 0, 0, 0.26, 0.17, 0.05), ...TAIL); put('box', trs(s * 0.6, 0.7, tail - 0.012, 0, 0, 0, 0.22, 0.045, 0.05), 0.9, 0.85, 0.82, 0.2); }
        put('box', trs(0, 0.3, nose - 0.02, 0, -0.5, 0, 1.44, 0.03, 0.22), ...DARK); put('box', trs(0, 0.995, tail + 0.12, 0, 0.35, 0, 1.4, 0.035, 0.22), ...DARK); pipe(0.45, 0.34, tail - 0.05, 0.07); plate(0.6, tail - 0.01);
      } else if (M.hatch) {
        const back = M.cabin[M.cabin.length - 1][0], hatchWing = (y, z, w, chord, c = RED) => put('box', trs(0, y, z, 0, -0.12, 0, w * 2, 0.04, chord), ...c);
        if (id === 'civic') {
          for (const s of [-1, 1]) {
            put('box', trs(s * 0.58, 0.68, 2.0, s * 0.3, 0.3, 0, 0.4, 0.12, 0.14), 0.1, 0.12, 0.16, -2); for (const [x, z] of [[0.67, 2.04], [0.51, 2.085]]) put('sphere', trs(s * x, 0.685, z, 0, 0, 0, 0.055), ...LAMP);
            put('box', trs(s * 0.735, 0.84, back - 0.02, 0, 0.1, 0, 0.16, 0.24, 0.08), ...TAIL); put('box', trs(s * 0.735, 0.8, back - 0.05, 0, 0.1, 0, 0.12, 0.06, 0.04), 0.9, 0.85, 0.82, 0.2);
          }
          put('box', trs(0, 0.63, 2.1, 0, 0.3, 0, 0.5, 0.08, 0.08), ...DARK); put('box', trs(0, 0.64, 2.14, 0, 0.3, 0, 0.09, 0.075, 0.03), 0.8, 0.03, 0.05); put('box', trs(0, 0.9, back - 0.04, 0, 0.2, 0, 0.09, 0.075, 0.03), 0.8, 0.03, 0.05);      // the red badge
          hatchWing(1.335, -1.6, 0.58, 0.34); strip(0, 0.95, 1.2, 1.9, CARBON); pipe(0.5, 0.31, tail - 0.05, 0.085); plate(0.62, tail - 0.01);
        } else if (id === 'glanza') {
          for (const s of [-1, 1]) {
            put('sphere', trs(s * 0.56, 0.69, 1.83, s * 0.3, 0, 0, 0.19, 0.1, 0.09), 0.1, 0.12, 0.16, -2); for (const [x, z] of [[0.64, 1.88], [0.49, 1.92]]) put('sphere', trs(s * x, 0.695, z, 0, 0, 0, 0.055), ...LAMP);
            put('box', trs(s * 0.725, 0.92, back - 0.02, 0, 0.1, 0, 0.13, 0.32, 0.08), ...TAIL); put('cyl', trs(s * 0.6, 0.35, 1.9, 0, flat, 0, 0.08, 0.08, 0.08), ...LAMP);
            for (const [z, l] of [[-0.35, 0.9], [0.25, 0.2], [0.45, 0.1]]) put('box', trs(s * (wide(z) + 0.003), 0.42, z, 0, 0, 0, 0.012, 0.1, l), ...CARBON);      // side stripe, breaking up towards the front
          }
          put('box', trs(0, 0.94, 1.2, 0, 0.12, 0, 0.44, 0.09, 0.36), ...RED); put('box', trs(0, 0.945, 1.385, 0, 0, 0, 0.37, 0.055, 0.02), ...DARK);       // little bonnet scoop
          put('box', trs(0, 0.63, 1.94, 0, 0.2, 0, 0.42, 0.07, 0.05), ...DARK); hatchWing(1.4, -1.5, 0.56, 0.3); pipe(0.45, 0.31, tail - 0.06, 0.11); plate(0.62, tail - 0.01);
        } else if (id === 't16') {
          eyes(0.55, 0.66, nose - 0.09, 0.34, 0.15, 0.2); put('box', trs(0, 0.66, nose - 0.01, 0, 0.1, 0, 0.62, 0.12, 0.06), ...DARK); for (const y of [0.63, 0.67, 0.71]) put('box', trs(0, y, nose + 0.015, 0, 0.1, 0, 0.6, 0.012, 0.05), 0.4, 0.42, 0.45, -2); put('box', trs(0, 0.4, nose - 0.01, 0, 0, 0, 1.1, 0.16, 0.06), ...DARK);
          for (const s of [-1, 1]) { put('box', trs(s * 0.6, 0.76, tail - 0.005, 0, 0, 0, 0.36, 0.2, 0.05), ...TAIL); for (const m of gill(-0.46, -0.72, 0.74, 0.1, 0.24, s)) box(m, ...DARK); put('box', trs(s * 0.6, 1.36, -1.72, 0, 0, 0, 0.035, 0.26, 0.4), ...RED); }
          put('box', trs(0, 1.47, -1.72, 0, -0.16, 0, 1.24, 0.04, 0.4), ...RED); put('box', trs(0, 1.27, -1.7, 0, -0.2, 0, 1.2, 0.03, 0.26), ...RED); for (let i = 0; i < 5; i++) put('box', trs(0, 1.24 - i * 0.055, back + 0.34 - i * 0.06, 0, -0.6, 0, 1, 0.016, 0.08), ...DARK); pipe(0.4, 0.34, tail - 0.05, 0.09); plate(0.56, tail - 0.01);
        } else if (id === 'delta') {
          put('box', trs(0, 0.68, 1.99, 0, 0, 0, 1.5, 0.23, 0.06), ...DARK); for (const y of [0.565, 0.795]) put('box', trs(0, y, 2.0, 0, 0, 0, 1.5, 0.018, 0.07), 0.75, 0.04, 0.05);        // red-edged grille with four round lamps
          for (const s of [-1, 1]) {
            for (const [x, q] of [[0.62, 0.095], [0.41, 0.08]]) { put('cyl', trs(s * x, 0.68, 2.01, 0, flat, 0, q * 1.12, 0.05, q * 1.12), ...CHROME); put('cyl', trs(s * x, 0.68, 2.02, 0, flat, 0, q, 0.05, q), ...LAMP); }
            put('box', trs(s * 0.6, 0.79, tail - 0.005, 0, 0, 0, 0.38, 0.15, 0.05), ...TAIL); put('box', trs(s * 0.33, 0.97, 1.35, 0, 0.05, 0, 0.26, 0.02, 0.34), ...DARK); put('box', trs(s * 0.58, 0.42, 1.99, 0, 0, 0, 0.26, 0.1, 0.05), ...DARK);
            put('box', trs(s * (wide(0) + 0.003), 0.7, -0.05, 0, 0, 0, 0.012, 0.035, 1.6), 0.75, 0.04, 0.05); put('box', trs(s * (wide(0) + 0.003), 0.655, -0.05, 0, 0, 0, 0.012, 0.035, 1.6), 0.05, 0.12, 0.45);
          }
          put('box', trs(0, 1.53, -1.5, 0, -0.2, 0, 1.2, 0.035, 0.28), ...RED); for (const s of [-1, 1]) put('box', trs(s * 0.5, 1.47, -1.48, 0, 0, 0, 0.03, 0.12, 0.2), ...RED);       // the roof spoiler, jacked up
          pipe(-0.5, 0.31, tail - 0.05, 0.08); plate(0.6, tail - 0.01);
        } else if (id === 'rs3') {                         // murdered out: gloss black on matt black, smoked lamps, not a scrap of chrome
          const GLOSS = [0.02, 0.02, 0.024, -2], MATT = [0.028, 0.028, 0.032], SMOKE = car.brake && lit ? TAIL : [0.3, 0.012, 0.018, lit ? 0.5 : 0.12];
          put('box', trs(0, 0.55, nose - 0.005, 0, 0, 0, 0.84, 0.3, 0.06), ...MATT); for (const y of [0.405, 0.695]) put('box', trs(0, y, nose + 0.012, 0, 0, 0, y > 0.5 ? 0.74 : 0.6, 0.022, 0.06), ...GLOSS);      // the big six-sided grille
          for (let i = -4; i <= 4; i++) put('box', trs(i * 0.09, 0.55, nose + 0.022, 0, 0, i % 2 ? 0.5 : -0.5, 0.014, 0.27, 0.02), ...GLOSS);
          for (let i = 0; i < 4; i++) put('cyl', trs((i - 1.5) * 0.052, 0.635, nose + 0.036, 0, flat, 0, 0.034, 0.012, 0.034), 0.1, 0.1, 0.115, -2);       // rings, blacked out too
          for (const s of [-1, 1]) {
            put('box', trs(s * 0.41, 0.55, nose + 0.012, 0, 0, s * -0.42, 0.024, 0.32, 0.06), ...GLOSS); put('box', trs(s * 0.63, 0.7, 2.075, s * 0.34, 0.12, s * 0.08, 0.38, 0.12, 0.12), ...GLOSS);
            put('box', trs(s * 0.62, 0.655, 2.14, s * 0.34, 0, s * 0.1, 0.32, 0.018, 0.02), ...LAMP); put('sphere', trs(s * 0.66, 0.71, 2.115, 0, 0, 0, 0.036), ...LAMP);
            put('box', trs(s * 0.64, 0.4, 2.1, s * 0.36, 0, 0, 0.3, 0.2, 0.09), ...MATT); put('box', trs(s * 0.64, 0.4, 2.15, s * 0.36, 0, s * 0.5, 0.03, 0.2, 0.04), ...GLOSS);
            put('box', trs(s * 0.6, 0.82, tail - 0.005, 0, 0, 0, 0.42, 0.14, 0.05), ...GLOSS); put('box', trs(s * 0.6, 0.845, tail - 0.014, 0, 0, 0, 0.38, 0.028, 0.05), ...SMOKE); put('box', trs(s * 0.77, 0.8, tail - 0.014, 0, 0, 0, 0.03, 0.09, 0.05), ...SMOKE);
            put('sphere', trs(s * 0.5, 0.33, tail - 0.04, 0, 0, 0, 0.13, 0.085, 0.1), ...GLOSS); put('sphere', trs(s * 0.5, 0.33, tail - 0.085, 0, 0, 0, 0.1, 0.06, 0.07), 0.004, 0.004, 0.005); tips.push([s * 0.5, 0.33, tail - 0.14, 0.085, 0]);
          }
          put('box', trs(0, 0.36, tail - 0.012, 0, 0, 0, 1.4, 0.2, 0.05), ...MATT); put('box', trs(0, 1.385, -1.68, 0, -0.1, 0, 1.2, 0.05, 0.36), ...GLOSS); put('box', trs(0, 1.405, -1.86, 0, -0.35, 0, 1.12, 0.025, 0.1), ...CARBON);
          put('box', trs(0, 0.62, tail - 0.012, 0, 0, 0, 0.5, 0.12, 0.03), ...GLOSS); for (let i = 0; i < 6; i++) put('box', trs((i - 2.5) * 0.068, 0.62, tail - 0.03, 0, 0, 0, 0.042, 0.062, 0.006), 0.2, 0.2, 0.22);
        } else if (id === 'rs6') {                         // the big estate, all in black: a grille the width of a door, slim lamps, a light bar and two drainpipes
          const GLOSS = [0.02, 0.02, 0.024, -2], MATT = [0.026, 0.026, 0.03], SMOKE = car.brake && lit ? TAIL : [0.4, 0.012, 0.018, lit ? 0.6 : 0.16];
          for (const s of [-1, 1]) {
            for (const [y, h, w] of [[0.62, 0.13, 0.5], [0.5, 0.13, 0.54], [0.39, 0.12, 0.44]]) for (const m of patch(0, w, y, h, 1, s, 0.008)) box(m, ...MATT); for (const y of [0.42, 0.475, 0.53, 0.585, 0.64]) for (const m of patch(0, 0.5, y, 0.01, 1, s, 0.016)) box(m, ...GLOSS);
            if (!plain) for (let i = 0; i < 9; i++) { const x = 0.03 + i * 0.056; put('box', trs(s * x, 0.53, skinZ(x, 0.53, 1) + 0.004, 0, 0, s * (i % 2 ? 0.45 : -0.45), 0.01, 0.24, 0.02), ...GLOSS); }
            for (const m of patch(0.54, 0.86, 0.67, 0.095, 1, s, 0.006)) box(m, ...GLOSS); for (const m of patch(0.57, 0.86, 0.64, 0.014, 1, s, 0.016)) box(m, ...LAMP); for (const x of [0.62, 0.71]) put('box', trs(s * x, 0.685, skinZ(x, 0.685, 1) + 0.004, s * 0.4, 0, 0, 0.06, 0.028, 0.03), ...LAMP);
            for (const m of patch(0.58, 0.88, 0.4, 0.2, 1, s, 0.006)) box(m, ...MATT); for (const y of [0.36, 0.44]) for (const m of patch(0.58, 0.88, y, 0.016, 1, s, 0.02)) box(m, ...GLOSS);
            for (const m of patch(0, 0.86, 0.245, 0.04, 1, s, 0.07)) box(m, ...CARBON);                                                                  // ABT lip
            put('box', trs(s * (wide(0) + 0.03), 0.215, 0.02, 0, 0, s * 0.15, 0.1, 0.07, 2.1), ...CARBON); put('box', trs(s * (wide(0.86) + 0.006), 0.6, 0.86, 0, 0.2, 0, 0.014, 0.17, 0.12), ...MATT);        // sills, and the vent behind the wheel
            for (const m of patch(0, 0.86, 0.83, 0.05, -1, s, 0.012)) box(m, ...SMOKE); for (const m of patch(0.46, 0.87, 0.825, 0.13, -1, s, 0.004)) box(m, ...GLOSS); for (const m of patch(0.5, 0.86, 0.87, 0.014, -1, s, 0.014)) box(m, ...SMOKE);
            for (const m of patch(0, 0.84, 0.36, 0.2, -1, s, 0.008)) box(m, ...MATT); put('sphere', trs(s * 0.58, 0.33, tail - 0.03, 0, 0, 0, 0.145, 0.09, 0.12), ...GLOSS); put('sphere', trs(s * 0.58, 0.33, tail - 0.09, 0, 0, 0, 0.112, 0.064, 0.075), 0.004, 0.004, 0.005); tips.push([s * 0.58, 0.33, tail - 0.15, 0.09, 0]);
            const [y0, y1, y2] = [-0.1, -0.85, -1.6].map(z => M.roofAt(z)[2] + 0.028), rx = M.roofAt(-0.8)[1] - 0.05; for (const [a, b, p, q] of [[-0.1, -0.85, y0, y1], [-0.85, -1.6, y1, y2]]) put('cyl', between([s * rx, p, a], [s * rx, q, b], 0.016), ...GLOSS);        // roof rails
          }
          for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.058; put('torus', trs(x, 0.655, nose + 0.02, 0, flat, 0, 0.038, 0.12, 0.038), 0.12, 0.12, 0.135, -2); put('torus', trs(x, 0.915, tail - 0.012, 0, flat, 0, 0.032, 0.12, 0.032), 0.12, 0.12, 0.135, -2); }
          for (const x of [-0.27, -0.09, 0.09, 0.27]) put('box', trs(x, 0.27, tail - 0.01, 0, -0.2, 0, 0.018, 0.13, 0.24), ...CARBON);
          put('box', trs(0, 1.35, -1.95, 0, 0.02, 0, 1.24, 0.035, 0.28), ...GLOSS); put('box', trs(0, 1.353, -2.1, 0, -0.2, 0, 1.18, 0.02, 0.07), ...CARBON);
          put('box', trs(0, 0.66, tail - 0.012, 0, 0, 0, 0.5, 0.12, 0.03), ...GLOSS); for (let i = 0; i < 6; i++) put('box', trs((i - 2.5) * 0.068, 0.66, tail - 0.03, 0, 0, 0, 0.042, 0.062, 0.006), 0.2, 0.2, 0.22);
        } else {
          for (const s of [-1, 1]) {
            put('box', trs(s * 0.62, 0.69, 2.07, s * 0.22, 0.15, 0, 0.36, 0.16, 0.12), 0.1, 0.12, 0.16, -2); for (const x of [0.7, 0.54]) put('sphere', trs(s * x, 0.69, x > 0.6 ? 2.1 : 2.13, 0, 0, 0, 0.06), ...LAMP);
            put('box', trs(s * 0.32, 0.945, 1.3, 0, 0.06, 0, 0.22, 0.02, 0.3), ...DARK); put('box', trs(s * 0.62, 0.8, tail - 0.005, 0, 0, 0, 0.36, 0.17, 0.05), ...TAIL); put('box', trs(s * 0.62, 0.36, 2.13, s * 0.3, 0, 0, 0.26, 0.12, 0.07), ...DARK);
            put('box', trs(s * 0.42, 1.3, -1.9, 0, 0, 0, 0.04, 0.6, 0.26), ...RED); put('box', trs(s * 0.8, 1.56, -1.95, 0, 0, 0, 0.03, 0.2, 0.44), ...RED);
          }
          put('box', trs(0, 0.66, 2.15, 0, 0, 0, 0.6, 0.09, 0.05), ...DARK);
          put('box', trs(0, 1.6, -1.95, 0, -0.16, 0, 1.6, 0.045, 0.44), ...RED); put('box', trs(0, 1.04, -2.02, 0, -0.3, 0, 1.5, 0.04, 0.26), ...RED);        // the whale tail, both decks
          pipe(0.52, 0.32, tail - 0.05, 0.095); plate(0.58, tail - 0.01);
        }
      } else if (M.body === 'super') {
        const slit = (x, y, z, yaw, w, h, c) => { for (const s of [-1, 1]) put('box', trs(s * x, y, z, s * yaw, 0.12, 0, w, h, 0.08), ...c); };
        put('box', trs(0, 0.53, tail - 0.005, 0, 0, 0, 1.5, 0.24, 0.05), ...DARK); for (const s of [-1, 1]) { for (const m of patch(id === 'gtr' ? 0.5 : 0.24, 0.64, id === 'countach' ? 0.31 : 0.33, id === 'f40' ? 0.07 : 0.12, 1, s, 0.01)) box(m, ...DARK); if (id !== 'gtr') for (const m of patch(0, 0.18, 0.31, 0.06, 1, s, 0.01)) box(m, ...DARK); } plate(0.44, tail - 0.03);
        const SCOOP = { jesko: [-0.12, -0.84, 0.52, 0.05, 0.34], huracan: [-0.42, -0.84, 0.5, 0.08, 0.28], f40: [-0.48, -0.78, 0.66, 0.04, 0.13], mcf1: [-0.5, -0.86, 0.54, 0.05, 0.18], p1: [0.05, -0.84, 0.52, 0.04, 0.32], countach: [-0.1, -0.76, 0.6, 0.04, 0.2] }[id];
        for (const s of [-1, 1]) { put('box', trs(s * (wide(0) + 0.06), 0.2, 0, 0, 0, 0, 0.14, 0.02, 1.9), ...CARBON); if (SCOOP) for (const m of gill(...SCOOP, s)) box(m, ...DARK); }
        const louvres = (y0, z0, n, dy, dz, w) => { for (let i = 0; i < n; i++) put('box', trs(0, y0 - i * dy, z0 - i * dz, 0, -0.2, 0, w, 0.018, 0.1), ...DARK); };
        if (id === 'huracan') {
          for (const s of [-1, 1]) { for (const m of lay(0.42, 1.97, 0.7, 1.77, 0.13, s, 0.004)) box(m, 0.08, 0.09, 0.11, -2); for (const m of lay(0.45, 1.98, 0.69, 1.8, 0.028, s, 0.012)) box(m, ...LAMP); for (const m of lay(0.6, 1.8, 0.69, 1.73, 0.024, s, 0.012)) box(m, ...LAMP); }
          slit(0.6, 0.75, tail - 0.01, 0, 0.42, 0.04, TAIL); slit(0.72, 0.69, tail - 0.01, 0, 0.16, 0.05, TAIL); louvres(1.1, -0.85, 6, 0.028, 0.16, 0.7);
          for (const s of [-1, 1]) for (const x of [0.2, 0.36]) pipe(s * x, 0.6, tail - 0.04, 0.06); gt(1.3, 0.88);
        } else if (id === 'f40') {
          popup(0.55, 0.615, 1.72); lamps([0.42, 0.65], 0.73, tail - 0.01, 0.08); louvres(1.14, -0.72, 7, 0.024, 0.13, 0.8);
          put('box', trs(0, 1.17, tail + 0.2, 0, -0.08, 0, 1.88, 0.05, 0.4), ...RED); for (const s of [-1, 1]) put('box', trs(s * 0.915, 1.03, tail + 0.24, 0, 0, 0, 0.05, 0.3, 0.46), ...RED);
          for (const x of [-0.16, 0, 0.16]) pipe(x, 0.36, tail - 0.05, x ? 0.065 : 0.05); strip(0, 0.34, 1.35, 1.8, DARK);
        } else if (id === 'rwb') {
          for (const s of [-1, 1]) { put('sphere', trs(s * 0.67, 0.75, 1.72, 0, -0.5, 0, 0.17, 0.15, 0.17), ...RED); put('cyl', trs(s * 0.67, 0.765, 1.83, 0, flat - 0.35, 0, 0.125, 0.06, 0.125), ...LAMP); for (const z of [1.25, -1.15]) for (let i = -2; i <= 2; i++) put('sphere', trs(s * (wide(z) + 0.035), 0.3 + M.low + Math.cos(i * 0.5) * 0.415, z + Math.sin(i * 0.5) * 0.415, 0, 0, 0, 0.018), ...CHROME); }       // rivets round the arches
          put('box', trs(0, 0.73, tail - 0.005, 0, 0, 0, 1.52, 0.1, 0.06), ...TAIL); put('box', trs(0, 1, tail + 0.36, 0, 0.28, 0, 1.3, 0.04, 0.5), ...RED); louvres(0.985, -1.32, 4, 0.03, 0.08, 0.7);
          for (const s of [-1, 1]) pipe(s * 0.24, 0.32, tail - 0.05, 0.085); gt(1.52, 0.9);
        } else if (id === 'gtr') {
          slit(0.62, 0.755, 2.1, 0.32, 0.32, 0.13, [0.08, 0.09, 0.11, -2]); slit(0.6, 0.77, 2.14, 0.32, 0.22, 0.05, LAMP); put('box', trs(0, 0.5, nose - 0.01, 0, 0, 0, 0.86, 0.34, 0.07), 0.02, 0.02, 0.03); put('box', trs(0, 0.4, nose + 0.01, 0, 0, 0, 0.74, 0.14, 0.06), 0.5, 0.53, 0.57, -2);
          lamps([0.4, 0.67], 0.82, tail - 0.01, 0.1); for (const s of [-1, 1]) { put('box', trs(s * 0.36, 0.955, 1.25, s * 0.15, 0.06, 0, 0.24, 0.02, 0.2), ...DARK); for (const x of [0.48, 0.64]) pipe(s * x, 0.33, tail - 0.05, 0.075); }
          strip(0, 0.5, 1.05, 2, CARBON); gt(1.5, 0.84);
        } else if (id === 'jesko') {                       // the Attack: a great swan-necked wing, fins everywhere, and one fat pipe
          slit(0.61, 0.655, 1.95, 0.42, 0.36, 0.1, [0.08, 0.09, 0.11, -2]); for (const x of [0.52, 0.62, 0.72]) slit(x, 0.66, 2.0 - (x - 0.52) * 0.45, 0.42, 0.06, 0.05, LAMP); slit(0.5, 0.8, tail - 0.01, 0, 0.44, 0.03, TAIL); pipe(0, 0.6, tail - 0.05, 0.12); louvres(1.12, -0.95, 6, 0.024, 0.15, 0.55);
          put('box', trs(0, 1.42, tail + 0.12, 0, -0.14, 0, 1.96, 0.035, 0.42), ...CARBON); put('box', trs(0, 1.47, tail - 0.08, 0, -0.45, 0, 1.96, 0.025, 0.12), ...CARBON); for (const s of [-1, 1]) { put('box', trs(s * 0.98, 1.36, tail + 0.12, 0, 0, 0, 0.025, 0.3, 0.52), ...CARBON); put('box', trs(s * 0.34, 1.2, tail + 0.36, 0, -0.35, 0, 0.03, 0.5, 0.14), ...CARBON); for (const y of [0.34, 0.45]) put('box', trs(s * 0.84, y, nose - 0.36, s * -0.3, -0.25, 0, 0.16, 0.015, 0.24), ...CARBON); put('box', trs(s * 0.3, 0.27, tail - 0.06, 0, -0.2, 0, 0.025, 0.24, 0.4), ...CARBON); }
          strip(0, 0.42, 1.12, 2.15, CARBON); roofStrip(0, 0.42, -0.58, 0.2, CARBON); put('box', trs(0, 0.2, nose - 0.02, 0, 0, 0, 1.6, 0.025, 0.4), ...CARBON); put('box', trs(0, 1.12, -1.3, 0, 0, 0, 0.02, 0.2, 0.8), ...CARBON);
        } else if (id === 'countach') {
          popup(0.56, 0.61, 1.6); for (const s of [-1, 1]) { put('box', trs(s * 0.56, 0.74, tail - 0.01, 0, 0, s * -0.1, 0.44, 0.13, 0.05), ...TAIL); put('box', trs(s * 0.4, 0.74, tail - 0.018, 0, 0, 0, 0.1, 0.09, 0.05), 0.9, 0.85, 0.82, 0.2); put('box', trs(s * 0.7, 1.04, -0.95, s * 0.12, 0.05, 0, 0.18, 0.2, 0.6), ...RED); put('box', trs(s * 0.7, 1.05, -0.645, s * 0.12, 0, 0, 0.13, 0.13, 0.03), ...DARK); if (own) put('box', trs(s * 0.6, 1.1, tail + 0.3, 0, 0.3, 0, 0.04, 0.32, 0.2), ...RED); for (const x of [0.22, 0.36]) pipe(s * x, 0.36, tail - 0.05, 0.055); }
          louvres(1.08, -0.75, 6, 0.018, 0.14, 0.62); if (own) for (const s of [-1, 1]) put('box', trs(s * 0.46, 1.27, tail + 0.22 - 0.05, s * 0.14, -0.08, 0, 0.96, 0.04, 0.34), ...RED); strip(0, 0.7, 1.75, 1.95, DARK);
        } else if (id === 'mcf1') {
          for (const s of [-1, 1]) { put('sphere', trs(s * 0.62, 0.655, 1.76, s * 0.4, 0.45, s * -0.2, 0.13, 0.055, 0.22), 0.1, 0.12, 0.16, -2); for (const [x, z] of [[0.65, 1.7], [0.58, 1.86]]) put('sphere', trs(s * x, z > 1.8 ? 0.63 : 0.7, z, 0, 0, 0, 0.055), ...LAMP); for (const x of [0.07, 0.2]) pipe(s * x, 0.36, tail - 0.04, 0.055); }
          lamps([0.5, 0.68], 0.74, tail - 0.005, 0.07); put('box', trs(0, 1.2, 0.02, 0, 0.03, 0, 0.26, 0.1, 0.5), ...RED); put('box', trs(0, 1.205, 0.27, 0, 0, 0, 0.21, 0.07, 0.02), ...DARK); louvres(1.12, -0.7, 6, 0.022, 0.15, 0.55); if (own) put('box', trs(0, 1.0, tail + 0.16, 0, 0.2, 0, 1.2, 0.03, 0.26), ...RED);        // the snorkel, and a flap that lifts a little
        } else {
          for (const s of [-1, 1]) { for (const m of lay(0.44, 1.97, 0.72, 1.68, 0.15, s, 0.004)) box(m, 0.08, 0.09, 0.11, -2); for (const m of lay(0.44, 1.93, 0.71, 1.65, 0.026, s, 0.012)) box(m, ...LAMP); for (const m of lay(0.64, 1.82, 0.71, 1.75, 0.05, s, 0.012)) box(m, ...LAMP); }
          slit(0.55, 0.8, tail - 0.01, 0, 0.56, 0.03, TAIL); slit(0.8, 0.72, tail - 0.01, 0, 0.03, 0.18, TAIL); pipe(0, 0.7, tail - 0.04, 0.1); louvres(1.13, -0.85, 5, 0.026, 0.16, 0.5);
          strip(0, 0.5, 1.4, 1.95, CARBON); gt(1.24, 0.86);
        }
      } else {
        popup(0.52, 0.665, 1.78);
        put('box', trs(0, 0.73, tail - 0.005, 0, 0, 0, 1.44, 0.13, 0.07), ...TAIL); put('box', trs(0, 0.73, tail - 0.012, 0, 0, 0, 0.3, 0.14, 0.07), ...DARK);
        for (const s of [-1, 1]) { for (const m of gill(-0.5, -0.76, 0.62, 0.12, 0.3, s)) box(m, ...DARK); pipe(s * 0.12, 0.32, tail - 0.05, 0.07); }
        strip(0, 0.5, 1.3, 1.95, CARBON); gt(1.24, 0.8); plate(0.52, tail);
      }
    } else if (M.kit === 'muscle') {
      const INK = car.paint[0] === 'black' ? [0.88, 0.89, 0.9] : [0.03, 0.03, 0.035], WHITE = car.paint[0] === 'white' || car.paint[0] === 'silver' ? INK : [0.9, 0.9, 0.92];
      const lampAt = (x, y, r) => { for (const s of [-1, 1]) { put('cyl', trs(s * x, y, nose + 0.02, 0, flat, 0, r * 1.18, 0.05, r * 1.18), ...CHROME); put('cyl', trs(s * x, y, nose + 0.03, 0, flat, 0, r, 0.05, r), ...LAMP); } };
      const bumper = (y, z, w) => put('box', trs(0, y, z, 0, 0, 0, w, 0.1, 0.1), ...CHROME);
      if (id !== 'transam') put('box', trs(0, 0.61, nose - 0.01, 0, 0, 0, 1.56, 0.25, 0.07), ...DARK); put('box', trs(0, 0.7, tail - 0.005, 0, 0, 0, 1.6, 0.24, 0.05), ...DARK); if (id !== 'transam' && id !== 'gnx') bumper(0.5, tail - 0.03, 1.74);
      for (const s of [-1, 1]) {                           // chromed side pipes
        put('cyl', trs(s * (wide(0) + 0.045), 0.25, -0.02, 0, flat, 0, 0.055, 1.75, 0.055), ...CHROME); put('cyl', trs(s * (wide(0) + 0.045), 0.25, -0.9, 0, flat, 0, 0.042, 0.03, 0.042), 0.02, 0.02, 0.03); tips.push([s * (wide(0) + 0.045), 0.25, -0.91, 0.05, s * 0.35]);
        pipe(s * 0.52, 0.33, tail - 0.04, 0.055);
      }
      plate(0.6, tail - 0.04);
      const Y = topAt(1.15);
      if (id === 'charger') {                              // hidden headlights, a blower through the bonnet, bumblebee stripe
        if (lit) { lampAt(0.68, 0.61, 0.085); lampAt(0.49, 0.61, 0.085); }
        for (const y of [0.76, 0.45]) put('box', trs(0, y, nose + 0.02, 0, 0, 0, 1.72, 0.06, 0.08), ...CHROME); for (const s of [-1, 1]) put('box', trs(s * 0.84, 0.605, nose + 0.01, 0, 0, 0, 0.06, 0.36, 0.08), ...CHROME);
        for (const s of [-1, 1]) { put('box', trs(s * 0.46, 0.7, tail - 0.03, 0, 0, 0, 0.66, 0.11, 0.04), ...TAIL); put('box', trs(s * (wide(-1.98) + 0.003), 0.68, -2.1, 0, 0, 0, 0.012, 0.56, 0.2), ...INK); }
        strip(0, 1.6, -2.2, -2.13, INK);
      } else if (id === 'camaro') {                        // twin stripes nose to tail
        lampAt(0.64, 0.62, 0.1); bumper(0.47, nose + 0.03, 1.72); put('box', trs(0, 0.62, nose + 0.03, 0, 0, 0, 0.17, 0.08, 0.02), ...CHROME);
        for (const x of [-0.24, 0.24]) { strip(x, 0.25, 0.9, nose - 0.02, WHITE); strip(x, 0.25, tail + 0.04, -1.6, WHITE); roofStrip(x, 0.25, -0.84, 0.17, WHITE); }
        put('box', trs(0, Y + 0.05, 1.3, 0, 0.05, 0, 0.62, 0.09, 0.9), ...RED); put('box', trs(0, Y + 0.05, 1.76, 0, 0, 0, 0.54, 0.05, 0.03), ...DARK);
        for (const s of [-1, 1]) for (const x of [0.43, 0.66]) put('box', trs(s * x, 0.71, tail - 0.025, 0, 0, 0, 0.18, 0.13, 0.04), ...TAIL);
        put('box', trs(0, 1.03, tail + 0.12, 0, -0.35, 0, 1.6, 0.04, 0.2), ...RED);
      } else if (id === 'cuda') {                          // shaker scoop, fender gills, billboard on the flanks
        lampAt(0.7, 0.62, 0.085); lampAt(0.5, 0.62, 0.085); bumper(0.46, nose + 0.03, 1.78); for (let i = -3; i < 4; i++) put('box', trs(i * 0.11, 0.62, nose + 0.03, 0, 0, 0, 0.018, 0.2, 0.03), 0.7, 0.72, 0.75, -2);
        put('box', trs(0, Y + 0.08, 1.2, 0, 0.03, 0, 0.56, 0.16, 0.7), ...INK); for (const x of [-0.14, 0.14]) put('box', trs(x, Y + 0.09, 1.555, 0, 0, 0, 0.22, 0.09, 0.02), 0.75, 0.06, 0.05);
        for (const s of [-1, 1]) {
          for (let i = 0; i < 4; i++) put('box', trs(s * 0.937, 0.63, 0.84 - i * 0.075, 0, 0.25, 0, 0.012, 0.17, 0.035), ...DARK);
          put('box', trs(s * (wide(-0.95) + 0.002), 0.64, -0.62, 0, 0, 0, 0.03, 0.3, 0.75), ...INK); put('box', trs(s * 0.52, 0.71, tail - 0.025, 0, 0, 0, 0.5, 0.12, 0.04), ...TAIL);
        }
        put('box', trs(0, 1.09, tail + 0.18, 0, -0.12, 0, 1.6, 0.035, 0.26), ...INK); for (const s of [-1, 1]) put('box', trs(s * 0.5, 1.02, tail + 0.2, 0, 0, 0, 0.05, 0.13, 0.16), ...INK);
      } else if (id === 'transam') {                       // black and gold, with the big bird across the bonnet
        const GILT = [0.9, 0.62, 0.14, -2]; for (const s of [-1, 1]) { put('box', trs(s * 0.42, 0.53, nose + 0.005, 0, 0.1, 0, 0.6, 0.17, 0.06), ...DARK); for (const x of [0.6, 0.4]) put('box', trs(s * x, 0.54, nose + 0.03, 0, 0.1, 0, 0.17, 0.11, 0.05), ...LAMP); put('box', trs(s * 0.46, 0.7, tail - 0.025, 0, 0, 0, 0.74, 0.14, 0.04), ...TAIL); put('box', trs(s * (wide(0.75) + 0.002), 0.62, 0.72, 0, 0.3, 0, 0.014, 0.16, 0.1), ...GILT); }
        for (const y of [0.69, 0.82]) band(y, 0.012, -0.76, 0.85, GILT); put('box', trs(0, 1.04, tail + 0.12, 0, 0.3, 0, 1.72, 0.05, 0.24), ...RED); put('box', trs(0, 1.068, tail + 0.14, 0, 0.3, 0, 1.5, 0.01, 0.015), ...GILT);
        const by = z => topAt(z) + 0.022, feather = (x, z, yaw, l, w = 0.045) => put('box', trs(x, by(z), z, yaw, 0.08, 0, w, 0.012, l), ...GILT); feather(0, 1.82, 0, 0.36, 0.1); feather(0, 2.04, 0.4, 0.12, 0.07);
        for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) feather(s * (0.14 + i * 0.075), 1.9 - i * 0.035, s * (0.25 + i * 0.13), 0.3 - i * 0.015); for (let i = 0; i < 3; i++) feather(s * (0.05 + i * 0.05), 1.6 - i * 0.01, s * -0.3 * i, 0.16, 0.035); }
        for (const s of [-1, 1]) for (const x of [0.32]) { roofStrip(s * x, 0.02, -0.74, 0.14, GILT); }
      } else if (id === 'gnx') {                           // the Darth Vader car: all black, square as a brick, one very large turbo
        for (const s of [-1, 1]) { for (const x of [0.66, 0.45]) put('box', trs(s * x, 0.66, nose + 0.02, 0, 0, 0, 0.19, 0.13, 0.05), ...LAMP); put('box', trs(s * 0.56, 0.7, tail - 0.03, 0, 0, 0, 0.5, 0.18, 0.04), ...TAIL); for (let i = 0; i < 4; i++) put('box', trs(s * (wide(0.82) + 0.003), 0.7, 0.9 - i * 0.06, 0, 0.2, 0, 0.012, 0.13, 0.03), ...DARK); }
        for (let i = -5; i < 6; i++) put('box', trs(i * 0.055, 0.63, nose + 0.03, 0, 0, 0, 0.014, 0.22, 0.03), 0.35, 0.36, 0.4, -2); put('box', trs(0, 0.44, nose + 0.02, 0, 0, 0, 1.72, 0.12, 0.1), 0.03, 0.03, 0.035); put('box', trs(0, 0.5, tail - 0.03, 0, 0, 0, 1.72, 0.12, 0.1), 0.03, 0.03, 0.035);
        put('box', trs(0, Y + 0.04, 1.4, 0, 0.03, 0, 0.62, 0.08, 1.1), ...RED); put('box', trs(0, 1.05, tail + 0.14, 0, 0.15, 0, 1.66, 0.07, 0.2), ...RED);
      } else {                                             // Chevelle: fat stripes, cowl hood, lamps in the bumper
        lampAt(0.7, 0.65, 0.09); lampAt(0.49, 0.65, 0.09); bumper(0.48, nose + 0.03, 1.74); put('box', trs(0, 0.64, nose + 0.03, 0, 0, 0, 0.9, 0.025, 0.03), ...CHROME);
        put('box', trs(0, Y + 0.07, 1.25, 0, -0.06, 0, 0.8, 0.12, 0.95), ...RED); for (const x of [-0.26, 0.26]) { strip(x, 0.3, 1.72, nose - 0.02, INK); put('box', trs(x, Y + 0.133, 1.25, 0, -0.06, 0, 0.27, 0.014, 0.96), ...INK); strip(x, 0.3, tail + 0.04, -1.74, INK); roofStrip(x, 0.27, -0.92, 0.13, INK); }
        for (const s of [-1, 1]) put('box', trs(s * 0.58, 0.51, tail - 0.075, 0, 0, 0, 0.42, 0.075, 0.03), ...TAIL);
      }
    } else if (id === 'vette') {
      for (const s of [-1, 1]) {
        // Fixed headlights under long clear covers: the C6 was the first Corvette in decades without pop-ups
        put('sphere', trs(s * 0.63, 0.7, 1.86, s * 0.3, 0.42, s * -0.2, 0.13, 0.05, 0.25), 0.1, 0.12, 0.16, -2);
        for (const [x, z] of [[0.66, 1.8], [0.6, 1.97]]) put('sphere', trs(s * x, z > 1.9 ? 0.685 : 0.745, z, 0, 0, 0, 0.055), ...LAMP);
        for (const x of [0.055, 0.17]) pipe(s * x, 0.36, -2.2, 0.05);
        put('box', trs(s * 0.893, 0.56, 0.76, 0, 0.3, 0, 0.03, 0.24, 0.12), ...DARK);        // side gills
        put('box', trs(s * 0.88, 0.56, 0.5, 0, 0.12, 0, 0.008, 0.56, 0.01), 0.2, 0.01, 0.015); put('box', trs(s * 0.892, 0.56, -0.62, 0, -0.1, 0, 0.008, 0.6, 0.01), 0.2, 0.01, 0.015);
      }
      lamps([0.36, 0.61], 0.7, -2.18, 0.08);
      put('box', trs(0, 0.37, 2.215, 0, 0, 0, 0.74, 0.11, 0.09), 0.02, 0.02, 0.03); put('box', trs(0, 0.19, 1.98, 0, 0, 0, 1.3, 0.03, 0.36), 0.04, 0.04, 0.05);
      put('box', trs(0, 0.36, -2.13, 0, 0, 0, 1.0, 0.14, 0.13), 0.04, 0.04, 0.05); put('box', trs(0, 0.56, -2.205, 0, 0, 0, 0.34, 0.13, 0.02), 0.95, 0.85, 0.3);
    } else if (id === 'mustang') {                         // Boss 302: wide black mouth, hockey-stick stripes, matt bonnet
      const INK = car.paint[0] === 'black' ? [0.85, 0.86, 0.88] : [0.03, 0.03, 0.035];
      put('box', trs(0, 0.63, 2.4, 0, 0, 0, 1.5, 0.23, 0.06), ...DARK); put('box', trs(0, 0.44, 2.43, 0, 0, 0, 1.7, 0.09, 0.09), ...CHROME); put('box', trs(0, 0.5, -2.32, 0, 0, 0, 1.68, 0.1, 0.09), ...CHROME);
      put('box', trs(0, 0.957, 1.62, 0, 0.025, 0, 0.86, 0.016, 1.15), ...INK); put('box', trs(0, 1.0, 1.2, 0, 0.05, 0, 0.46, 0.09, 0.5), ...INK);        // bonnet scoop
      put('box', trs(0, 0.64, 2.435, 0, 0, 0, 0.13, 0.07, 0.02), ...CHROME);
      for (const s of [-1, 1]) {
        for (const [x, r] of [[0.68, 0.095], [0.48, 0.07]]) { put('cyl', trs(s * x, 0.64, 2.42, 0, flat, 0, r * 1.15, 0.05, r * 1.15), ...CHROME); put('cyl', trs(s * x, 0.64, 2.43, 0, flat, 0, r, 0.05, r), ...LAMP); }
        put('box', trs(s * 0.899, 0.78, 0.35, 0, 0, 0, 0.016, 0.07, 1.9), ...INK); put('box', trs(s * 0.902, 0.62, 1.02, 0, 0, 0, 0.016, 0.36, 0.13), ...INK);
        for (const x of [0.4, 0.53, 0.66]) put('box', trs(s * x, 0.7, -2.295, 0, 0, 0, 0.09, 0.2, 0.05), ...TAIL);
        pipe(s * 0.5, 0.33, -2.25, 0.045);
        for (let i = 0; i < 5; i++) put('box', trs(s * 0.36, 1.27 - i * 0.056 + 0.02, -1.13 - i * 0.17, 0, -0.26, 0, 0.8, 0.015, 0.1), 0.02, 0.02, 0.025);     // louvres
      }
      put('box', trs(0, 0.7, -2.29, 0, 0, 0, 1.56, 0.26, 0.03), ...DARK); wing(1.12, -2.1, 0.72, 0.22, 0.55); plate(0.62, -2.33);
    } else if (id === 'supra') {
      for (const s of [-1, 1]) {
        put('sphere', trs(s * 0.62, 0.66, 1.98, s * 0.35, 0.5, s * -0.2, 0.17, 0.05, 0.21), 0.1, 0.12, 0.16, -2);
        for (const [x, z] of [[0.68, 1.95], [0.55, 2.06]]) put('sphere', trs(s * x, z > 2 ? 0.665 : 0.7, z, 0, 0, 0, 0.058), ...LAMP);
        put('box', trs(s * 0.885, 0.42, 0.72, 0, 0, 0, 0.02, 0.12, 0.2), ...DARK);
      }
      lamps([0.32, 0.47, 0.62], 0.72, -2.205, 0.066);
      for (const s of [-1, 1]) for (const m of patch(0.54, 0.64, 0.36, 0.12, 1, s, 0.01)) box(m, ...DARK);
      // The hoop wing
      if (own) put('box', trs(0, 1.36, -1.95, 0, -0.12, 0, 1.3, 0.04, 0.27), ...RED); if (own) for (const s of [-1, 1]) { put('cyl', between([s * 0.64, 1.35, -1.95], [s * 0.78, 1.18, -1.93], 0.04), ...RED); put('cyl', between([s * 0.78, 1.18, -1.93], [s * 0.74, 0.9, -1.88], 0.04), ...RED); }
      pipe(0.52, 0.36, -2.2, 0.09); plate(0.55, -2.2);
    } else if (id === 'rx7') {
      const up = lit ? 1 : 0;                              // pop-ups wake up when you get in
      for (const s of [-1, 1]) {
        put('box', trs(s * 0.58, 0.7 + up * 0.1, 1.72, 0, up ? 0.05 : 0.24, 0, 0.3, up ? 0.15 : 0.03, 0.24), ...RED);
        if (up) put('box', trs(s * 0.58, 0.8, 1.85, 0, 0, 0, 0.24, 0.1, 0.02), ...LAMP);
        put('sphere', trs(s * 0.58, 0.42, 2.06, s * 0.5, 0, 0, 0.12, 0.05, 0.05), ...AMBER); put('box', trs(s * 0.855, 0.6, 0.72, 0, 0.3, 0, 0.02, 0.2, 0.09), ...DARK);
      }
      put('box', trs(0, 0.69, -2.07, 0, 0, 0, 1.36, 0.17, 0.09), 0.09, 0.012, 0.018, -2); lamps([0.42, 0.57], 0.69, -2.1, 0.056);
      wing(1.08, -1.86, 0.62, 0.22, 0.45); pipe(0.5, 0.35, -2.08, 0.08); plate(0.5, -2.1);
    } else if (id === 'skyline') {
      for (const s of [-1, 1]) {
        put('box', trs(s * 0.63, 0.74, 2.17, s * 0.22, 0.25, 0, 0.36, 0.13, 0.16), 0.1, 0.12, 0.16, -2); for (const x of [0.7, 0.55]) put('sphere', trs(s * x, 0.745, x > 0.6 ? 2.21 : 2.245, 0, 0, 0, 0.058), ...LAMP);
        put('box', trs(s * 0.66, 0.36, 2.23, s * 0.3, 0, 0, 0.22, 0.12, 0.08), ...DARK); put('box', trs(s * 0.3, 0.92, 1.35, 0, 0.05, 0, 0.12, 0.03, 0.4), ...RED);
      }
      put('box', trs(0, 0.37, 2.285, 0, 0, 0, 0.96, 0.24, 0.06), 0.02, 0.02, 0.03); put('box', trs(0, 0.37, 2.3, 0, 0, 0, 0.8, 0.17, 0.05), 0.5, 0.53, 0.57, -2); put('box', trs(0, 0.69, 2.27, 0, 0.2, 0, 0.7, 0.05, 0.08), ...DARK); put('box', trs(0, 0.2, 2.2, 0, 0, 0, 1.55, 0.03, 0.3), ...DARK);
      lamps([0.4, 0.66], 0.77, -2.26, 0.098); put('box', trs(0, 0.77, -2.27, 0, 0, 0, 0.2, 0.05, 0.02), ...CHROME); wing(1.27, -2, 0.76, 0.27, 0.6, 0.03);
      put('box', trs(0, 0.3, -2.22, 0, 0, 0, 1.3, 0.13, 0.1), ...DARK); pipe(0.55, 0.36, -2.28, 0.085); plate(0.55, -2.29);
    } else if (id === 'mk4r32') {                         // three deep mouths in the bumper, smoked lamps, a pipe each side and the badge
      const MESH = [0.014, 0.014, 0.017], SILVER = [0.62, 0.64, 0.68, -2], RUBY = [TAIL[0] * 0.7, TAIL[1] * 0.7, TAIL[2] * 0.7, TAIL[3]];
      for (const s of [-1, 1]) {
        for (const m of patch(0.42, 0.75, 0.705, 0.17, 1, s, 0.008)) box(m, 0.05, 0.055, 0.07, -2); for (const [x, q] of [[0.63, 0.066], [0.49, 0.056]]) { const z = skinZ(x, 0.71, 1); put('cyl', trs(s * x, 0.71, z + 0.015, s * 0.2, flat, 0, q * 1.18, 0.03, q * 1.18), ...SILVER); put('cyl', trs(s * x, 0.71, z + 0.02, s * 0.2, flat, 0, q, 0.03, q), ...LAMP); }
        for (const m of patch(0, 0.41, 0.71, 0.12, 1, s, 0.006)) box(m, ...MESH); for (const y of [0.685, 0.735]) for (const m of patch(0, 0.4, y, 0.012, 1, s, 0.014)) box(m, ...SILVER);
        for (const m of patch(0, 0.4, 0.4, 0.19, 1, s, 0.004)) box(m, ...MESH); for (const m of patch(0.47, 0.74, 0.4, 0.17, 1, s, 0.004)) box(m, ...MESH); for (const y of [0.36, 0.43]) { for (const m of patch(0, 0.39, y, 0.01, 1, s, 0.01)) box(m, 0.1, 0.1, 0.115); for (const m of patch(0.48, 0.73, y, 0.01, 1, s, 0.01)) box(m, 0.1, 0.1, 0.115); }
        for (const m of patch(0, 0.76, 0.25, 0.05, 1, s, 0.03)) box(m, ...RED); put('box', trs(s * (wide(0) + 0.022), 0.235, 0, 0, 0, s * 0.12, 0.06, 0.09, 1.75), ...RED);        // chin and skirts in body colour
        put('box', trs(s * 0.745, 0.85, -1.965, 0, 0.08, 0, 0.17, 0.3, 0.08), ...RUBY); put('box', trs(s * 0.745, 0.83, -1.995, 0, 0.08, 0, 0.13, 0.06, 0.04), 0.42, 0.36, 0.36, 0.1); put('box', trs(s * (wide(0) + 0.002), 0.5, 0, 0, 0, 0, 0.02, 0.04, 1.6), ...RED);
        pipe(s * 0.52, 0.29, tail - 0.045, 0.052);
      }
      put('cyl', trs(0, 0.71, nose + 0.012, 0, flat, 0, 0.066, 0.03, 0.066), ...CHROME); put('cyl', trs(0, 0.885, -2.0, 0, flat, 0, 0.052, 0.04, 0.052), ...CHROME); put('box', trs(0.45, 0.9, -1.975, 0, 0, 0, 0.17, 0.045, 0.02), ...CHROME); put('box', trs(0.38, 0.9, -1.982, 0, 0, 0, 0.045, 0.045, 0.02), 0.03, 0.1, 0.5);
      put('box', trs(0.27, 0.71, nose + 0.01, 0, 0, 0, 0.09, 0.045, 0.02), ...CHROME); put('box', trs(0, 1.385, -1.63, 0, 0.02, 0, 1.2, 0.035, 0.22), ...RED); put('box', trs(0, 0.33, tail - 0.012, 0, 0, 0, 1.26, 0.11, 0.05), ...MESH); plate(0.66, -2.025);
    } else {
      for (const s of [-1, 1]) {
        put('box', trs(s * 0.6, 0.73, 2.0, s * 0.24, 0.16, 0, 0.34, 0.19, 0.1), 0.12, 0.14, 0.18, -2); put('cyl', trs(s * 0.65, 0.735, 2.035, 0, flat, 0, 0.08, 0.05, 0.08), ...LAMP); put('cyl', trs(s * 0.5, 0.735, 2.065, 0, flat, 0, 0.065, 0.05, 0.065), ...LAMP);
        put('box', trs(s * 0.745, 0.85, -1.955, 0, 0.08, 0, 0.17, 0.3, 0.08), ...TAIL); put('box', trs(s * 0.745, 0.83, -1.985, 0, 0.08, 0, 0.13, 0.07, 0.04), 0.9, 0.85, 0.82, 0.2);
        put('box', trs(s * 0.862, 0.5, 0, 0, 0, 0, 0.02, 0.05, 1.7), ...DARK); put('box', trs(s * 0.55, 0.38, 2.075, s * 0.2, 0, 0, 0.26, 0.09, 0.05), ...DARK);
      }
      put('box', trs(0, 0.72, 2.045, 0, 0.12, 0, 0.72, 0.13, 0.08), ...DARK); put('cyl', trs(0, 0.725, 2.09, 0, flat, 0, 0.07, 0.03, 0.07), ...CHROME); put('box', trs(0, 0.36, 2.1, 0, 0, 0, 0.6, 0.12, 0.05), ...DARK);
      put('cyl', trs(0, 0.99, -1.945, 0, flat, 0, 0.055, 0.04, 0.055), ...CHROME); put('box', trs(0.44, 0.9, -1.965, 0, 0, 0, 0.2, 0.05, 0.02), ...CHROME); put('box', trs(0.49, 0.9, -1.972, 0, 0, 0, 0.05, 0.05, 0.02), 0.8, 0.05, 0.05);      // the red I
      put('box', trs(0, 1.0, -1.93, 0, 0.55, 0, 1.24, 0.03, 0.08), ...DARK); put('cyl', trs(0, 1.58, -1.42, 0, -0.7, 0, 0.008, 0.35, 0.008), ...DARK); plate(0.66, -2.01);
      put('box', trs(0, 0.4, -2.0, 0, 0, 0, 1.5, 0.08, 0.05), ...DARK); pipe(-0.45, 0.28, -1.95, 0.03); pipe(-0.52, 0.28, -1.95, 0.03);
    }
    if (tips.length) M.tips = tips; burn();
  }
  const mineNow = () => me.driving ? car : null;

  /* ---------- What you carry ----------
     Everything points along -z with its grip about 12 cm behind the origin. The last number of a colour is what it's made of. */
  const Q90 = Math.PI / 2, METAL = -4, WOOD = -5, GRIPPY = -6, KNIT = -7, GLOSS = -2, LENS = -2.1, shadeOf = (c, k) => c.map(v => v * k);
  const GUNMETAL = [0.2, 0.21, 0.25], COAL = [0.1, 0.105, 0.125], STEEL = [0.5, 0.52, 0.57], RUBBER = [0.07, 0.07, 0.085], BRASS = [0.85, 0.6, 0.22], COPPER = [0.8, 0.42, 0.22], VOID = [0.012, 0.012, 0.016];
  // What each tier of a weapon is finished in. The dark, bare and glowing parts, and anything small, stay as they are
  const CAMOS = [null, null, [0.74, 0.75, 0.78, -1.6], [1.0, 0.68, 0.2, -1.6], [0.7, 0.92, 1.1, -1.7], [0.16, 0.05, 0.32, -1.8]];
  const BARE = new Set([COAL, STEEL, RUBBER, BRASS, COPPER, VOID]);
  function finishOf(camo, mesh, m, c, e) {
    if (e > -2 || e === KNIT || e === LENS || BARE.has(c) || c === GUNMETAL && !/soft|pill|nose|chassis/.test(mesh)) return null;
    const v = Math.max(c[0], c[1], c[2]), [, b, a] = [0, 4, 8].map(i => hypot(m[i], m[i + 1], m[i + 2])).sort((p, q) => p - q); if (v < 0.12 || a < 0.03 || b < 0.012) return null;
    return 0.84 + 0.3 * Math.min(1, v);                     // darker parts stay a little darker
  }
  function toolkit(M, L, camo) {
    const Q = Math.PI / 2, k = {
      put(mesh, m, c, e = 0) { const f = camo && finishOf(camo, mesh, m, c, e); if (f) L[mesh].add(mul(M, m), camo[0] * f, camo[1] * f, camo[2] * f, camo[3]); else L[mesh].add(mul(M, m), c[0], c[1], c[2], e); },
      // Anything big enough to notice gets properly rounded, along whichever way it's longest
      box(x, y, z, w, h, l, c, e = 0, pitch = 0, yaw = 0, roll = 0) {
        const big = e <= -2 && e !== KNIT && Math.min(w, h, l) >= 0.018 && w + h + l - Math.min(w, h, l) - Math.max(w, h, l) >= 0.028;
        if (!big || l >= w && l >= h) k.put(big ? 'pill' : 'soft', trs(x, y, z, yaw, pitch, roll, w, h, l), c, e);
        else k.put('pill', mul(trs(x, y, z, yaw, pitch, roll), h >= w ? trs(0, 0, 0, 0, Q, 0, w, l, h) : trs(0, 0, 0, Q, 0, 0, l, h, w)), c, e);
      },
      pill(x, y, z, w, h, l, c, e = 0, pitch = 0, yaw = 0, roll = 0) { k.put('pill', trs(x, y, z, yaw, pitch, roll, w, h, l), c, e); },
      oval(x, y, z, w, h, l, c, e = 0, pitch = 0, yaw = 0, roll = 0) { k.put('oval', trs(x, y, z, yaw, pitch, roll, w, h, l), c, e); },
      wedge(x, y, z, w, h, l, c, e = 0, pitch = 0, yaw = 0, roll = 0) { k.put(e <= -2 && Math.min(w, h, l) >= 0.028 ? 'nose' : 'wedge', trs(x, y, z, yaw, pitch, roll, w, h, l), c, e); },
      // One of the ready-made shapes, m: moved to somewhere else
      ware(name, c, e, m, s = 1) { const { at, size } = wareBox(name), q = WARE[name].down ? trs(0, -at[2] * s, at[1], 0, 0, 0, size[0], size[2] * s, size[1]) : trs(...at, 0, 0, 0, ...size); k.put(name, m ? mul(m, q) : q, c, e); },
      ball(x, y, z, r, c, e = 0, ry = r, rz = r) { k.put('sphere', trs(x, y, z, 0, 0, 0, r, ry, rz), c, e); },
      rod(x, y, z, r, l, c, e = 0, mesh = 'cyl', ry = r) { k.put(mesh, trs(x, y, z, 0, Q, 0, r, l, ry), c, e); },          // lies front to back
      pin(x, y, z, r, l, c, e = 0, mesh = 'cyl') { k.put(mesh, trs(x, y, z, 0, 0, Q, r, l, r), c, e); },                      // lies left to right
      post(x, y, z, r, h, c, e = 0, mesh = 'cyl') { k.put(mesh, trs(x, y, z, 0, 0, 0, r, h, r), c, e); },
      hoop(x, y, z, r, c, e = 0, thick = 1) { k.put('torus', trs(x, y, z, 0, Q, 0, r, r * thick, r), c, e); },                // round the barrel
      link(a, b, r, c, e = 0, mesh = 'capsule') { k.put(mesh, between(a, b, r), c, e); },
      sub(m) { return toolkit(mul(M, m), L, camo); },          // the same tools, for parts that swing on a hinge
      both(f) { f(-1); f(1); },
      row(n, f) { for (let i = 0; i < n; i++) f(i, n > 1 ? i / (n - 1) : 0); },
      // Pins and screw heads right through a body w wide
      pins(w, ...at) { for (const [y, z, r = 0.0045] of at) { k.pin(0, y, z, r, w + 0.004, STEEL, METAL); k.pin(0, y, z, r * 0.45, w + 0.006, VOID, 0, 'hex'); } },
      rail(z0, z1, y, w = 0.02) { const l = z1 - z0; k.box(0, y, (z0 + z1) / 2, w * 0.72, 0.008, l, COAL, METAL); const n = Math.round(l / 0.017); k.row(n, i => k.box(0, y + 0.006, z0 + (i + 0.5) * l / n, w, 0.007, 0.0095, COAL, METAL)); },
      barrel(z, len, r, end = '', y = 0.012, c = GUNMETAL, x = 0) {
        k.rod(x, y, z - len / 2, r, len, c, METAL); const e = z - len;
        if (end === 'brake') { k.rod(x, y, e - 0.032, r * 1.7, 0.066, COAL, METAL); k.row(3, i => { k.box(x, y, e - 0.014 - i * 0.018, r * 3.5, r * 1.5, 0.008, VOID); }); k.rod(x, y, e - 0.064, r * 1.72, 0.012, c, METAL, 'tube'); k.rod(x, y, e - 0.066, r * 0.9, 0.003, VOID); }
        else if (end === 'flash') { k.rod(x, y, e - 0.02, r * 1.45, 0.044, COAL, METAL, 'tube'); k.row(4, i => { const a = i / 4 * TAU + 0.78; k.put('soft', trs(x + Math.cos(a) * r * 1.4, y + Math.sin(a) * r * 1.4, e - 0.026, 0, 0, a, 0.005, 0.005, 0.03), VOID); }); k.rod(x, y, e - 0.022, r * 0.95, 0.034, VOID); k.hoop(x, y, e + 0.004, r * 1.35, c, METAL); }
        else { k.rod(x, y, e - 0.005, r * 1.18, 0.024, c, METAL, 'tube'); k.rod(x, y, e - 0.004, r * 0.82, 0.02, VOID); }
      },
      grip(z = 0.13, y = -0.085, c = COAL, e = GRIPPY, h = 0.1) {
        const P = trs(0, y, z, 0, 0.32), n = h / 0.1; k.ware('palm', c, e, P, n); k.both(s => { k.put('oval', mul(P, trs(s * 0.0168, -0.002, 0.002, 0, Q, 0, 0.0045, 0.03, h * 0.62)), shadeOf(c, 0.72), GRIPPY); k.put('cyl', mul(P, trs(s * 0.0188, -h * 0.2, 0.004, 0, 0, Q, 0.0055, 0.003, 0.0055)), STEEL, METAL); });
      },
      trigger(z = 0.075, y = -0.045, c = COAL) {
        k.put('guard', trs(0, y - 0.017, z - 0.002, 0, 0, 0, 0.0115, 0.047, 0.07), c, METAL); k.link([0, y + 0.002, z + 0.007], [0, y - 0.016, z + 0.001], 0.0033, STEEL, METAL); k.link([0, y - 0.016, z + 0.001], [0, y - 0.029, z - 0.005], 0.003, STEEL, METAL);
      },
      scope(z = -0.02, y = 0.085, tint = [0.3, 0.5, 0.95], bell = 0.032) {
        k.rod(0, y, z, 0.0175, 0.27, COAL, METAL); k.put('cyl', trs(0, y, z - 0.115, 0, Q, 0, 0.0255, 0.03, 0.0255), COAL, METAL); k.rod(0, y, z - 0.165, bell, 0.08, COAL, METAL, 'tube'); k.rod(0, y, z - 0.166, bell * 0.8, 0.066, tint, LENS); k.hoop(0, y, z - 0.203, bell * 0.86, GUNMETAL, METAL, 0.8);
        k.rod(0, y, z + 0.1, 0.0225, 0.03, COAL, METAL); k.rod(0, y, z + 0.14, 0.027, 0.062, COAL, METAL, 'tube'); k.rod(0, y, z + 0.14, 0.022, 0.05, shadeOf(tint, 0.5), LENS); k.hoop(0, y, z + 0.17, 0.0225, RUBBER, GRIPPY, 1.1);
        k.row(12, i => { const a = i / 12 * TAU; k.box(Math.cos(a) * 0.0232, y + Math.sin(a) * 0.0232, z + 0.1, 0.003, 0.003, 0.024, GUNMETAL, METAL); });          // zoom ring
        k.box(0, y, z - 0.01, 0.042, 0.032, 0.04, COAL, METAL); k.post(0, y + 0.025, z - 0.01, 0.0125, 0.024, COAL, METAL); k.post(0, y + 0.0375, z - 0.01, 0.0095, 0.004, STEEL, METAL); k.pin(0.029, y, z - 0.01, 0.0115, 0.02, COAL, METAL); k.pin(-0.029, y, z - 0.01, 0.0115, 0.02, COAL, METAL); k.pin(-0.0395, y, z - 0.01, 0.008, 0.003, STEEL, METAL);
        k.row(10, i => { const a = i / 10 * TAU; k.box(Math.cos(a) * 0.0125, y + 0.026, z - 0.01 + Math.sin(a) * 0.0125, 0.002, 0.018, 0.002, GUNMETAL, METAL); }); k.box(0, y + 0.0405, z - 0.014, 0.0015, 0.0015, 0.008, [1, 0.95, 0.8], 0.5);
        for (const d of [-0.075, 0.055]) { k.rod(0, y, z + d, 0.0215, 0.02, GUNMETAL, METAL); k.box(0, y - 0.03, z + d, 0.024, 0.034, 0.022, GUNMETAL, METAL); k.box(0, y + 0.02, z + d, 0.012, 0.006, 0.022, GUNMETAL, METAL); k.both(s => k.pin(s * 0.0165, y - 0.032, z + d, 0.0055, 0.01, STEEL, METAL, 'hex')); }
      },
      // A little window with a dot floating in it, level with your eye when you aim
      dot(z = 0, y = 0.1, base = 0.05, c = [1, 0.12, 0.08]) {
        k.box(0, base + 0.004, z, 0.03, 0.01, 0.052, COAL, METAL); const up = y - base; k.both(s => { k.box(s * 0.0225, y - 0.004, z - 0.014, 0.005, 0.05, 0.02, COAL, METAL); k.wedge(s * 0.0165, base + 0.014, z + 0.008, 0.005, 0.022, 0.028, COAL, METAL); });
        k.box(0, y + 0.0225, z - 0.014, 0.05, 0.005, 0.022, COAL, METAL); k.box(0, y - 0.026, z - 0.012, 0.05, Math.max(0.006, up * 0.24), 0.026, COAL, METAL); k.ball(0, y, z - 0.018, 0.0024, c, 1); k.pin(0.026, y - 0.02, z - 0.012, 0.006, 0.006, GUNMETAL, METAL); k.ball(0, base + 0.012, z + 0.016, 0.003, c, 0.8);
      },
      // Notch at the back, blade at the front
      irons(back, front, y, base = y - 0.02) { const h = y - base; k.box(0, base + h * 0.3, back, 0.026, h * 0.6, 0.012, COAL, METAL); k.both(s => { k.box(s * 0.0085, y - h * 0.18, back, 0.009, h * 0.62, 0.009, COAL, METAL); k.ball(s * 0.0085, y - h * 0.2, back + 0.0048, 0.0018, [0.5, 1, 0.5], 0.9); }); k.box(0, y - h * 0.48, front, 0.005, h * 0.98, 0.012, COAL, METAL); k.ball(0, y - 0.003, front + 0.0062, 0.0022, [1, 0.35, 0.15], 0.9); },
      // A box of bullets, curving forwards by `bend` as it goes down
      mag(z, y, h, w, d, bend, c = COAL, n = 5, tip = COPPER) {
        const bent = bend > 0.2, off = d * 0.75, P = bent ? trs(0, y - h / 2, z, 0, 0, 0, w, h * 1.03, d) : trs(0, y, z, 0, -bend / 2), at = t => bent ? trs(0, y - h * t, z - off * t * t, 0, -Math.atan(2 * off * t / h)) : mul(P, trs(0, -h * t, 0));
        k.put(bent ? 'curve' : 'pill', bent ? P : mul(P, trs(0, -h / 2, 0, 0, Q, 0, w, d, h * 1.06)), c, METAL); k.row(n - 1, i => k.put('pill', mul(at((i + 1.1) / (n + 0.4)), trs(0, 0, 0, 0, 0, 0, w * 1.08, 0.006, d * 0.94)), shadeOf(c, 0.7), METAL)); k.put('pill', mul(at(1), trs(0, -0.004, 0, 0, 0, 0, w * 1.24, 0.016, d * 1.14)), RUBBER, GRIPPY);
        k.rod(0, y + 0.006, z + d * 0.08, w * 0.27, d * 0.55, BRASS, METAL); k.put('cone', trs(0, y + 0.006, z - d * 0.32, 0, -Q, 0, w * 0.26, d * 0.3, w * 0.26), tip, METAL);
      },
      drum(z, y, r, w, c = COAL) { k.pin(0, y, z, r, w, c, METAL); k.both(s => { k.pin(s * w * 0.5, y, z, r * 0.8, 0.006, shadeOf(c, 1.4), METAL); k.pin(s * w * 0.53, y, z, r * 0.24, 0.008, STEEL, METAL, 'hex'); k.row(8, i => { const a = i / 8 * TAU; k.box(s * w * 0.53, y + Math.sin(a) * r * 0.55, z + Math.cos(a) * r * 0.55, 0.004, r * 0.42, 0.006, shadeOf(c, 1.9), METAL, a + Q); }); }); k.box(0, y + r, z, w * 0.75, r * 0.7, r * 0.9, c, METAL); },
      // Bottles, canisters and glowing cells
      tank(x, y, z, r, l, c, e = GLOSS) { k.rod(x, y, z, r, l, c, e, 'capsule'); for (const d of [-0.27, 0.27]) k.hoop(x, y, z + l * d, r * 0.97, STEEL, METAL, 0.6); k.rod(x, y, z + l * 0.5, r * 0.3, 0.02, BRASS, METAL); k.box(x, y + r * 0.98, z, r * 0.6, 0.002, l * 0.2, [1, 0.85, 0.2], 0.2); },
      cell(x, y, z, r, h, c) { k.post(x, y, z, r, h, c, 0.95); k.post(x, y + h * 0.5, z, r * 1.25, h * 0.14, COAL, METAL); k.post(x, y - h * 0.5, z, r * 1.25, h * 0.14, COAL, METAL); k.row(3, i => { const a = i / 3 * TAU; k.post(x + Math.cos(a) * r * 1.12, y, z + Math.sin(a) * r * 1.12, r * 0.13, h, STEEL, METAL); }); },
      dial(x, y, z, r, v, c = [0.4, 1, 0.5]) { k.pin(x, y, z, r, 0.008, STEEL, METAL); k.pin(x + Math.sign(x) * 0.004, y, z, r * 0.84, 0.003, [0.92, 0.9, 0.82]); k.box(x + Math.sign(x) * 0.0065, y + Math.cos(v) * r * 0.3, z + Math.sin(v) * r * 0.3, 0.002, r * 0.7, 0.002, [0.8, 0.1, 0.05], 0.3, v); },
      // Ribbed hose through a list of points
      hose(points, r, c = RUBBER) { for (let i = 1; i < points.length; i++) { const a = points[i - 1], b = points[i], n = 4; k.link(a, b, r, c); k.row(n, j => { const t = (j + 0.5) / n; k.put('torus', mul(between(a, b, 1), trs(0, (t - 0.5) * hypot(...a.map((v, q) => v - b[q])), 0, 0, 0, 0, r * 0.92, r * 0.7, r * 0.92)), shadeOf(c, 1.6)); }); } },
      woodStock(c) { k.ware('butt', c, WOOD); k.pill(0, -0.0655, 0.409, 0.0465, 0.12, 0.018, RUBBER, GRIPPY); k.pill(0, -0.0655, 0.3995, 0.047, 0.119, 0.005, COAL, GRIPPY); k.oval(0, 0.001, 0.31, 0.034, 0.02, 0.13, [0.13, 0.12, 0.12], GRIPPY, 0.03); k.pin(0, -0.095, 0.325, 0.0055, 0.049, STEEL, METAL); k.put('torus', trs(0, -0.113, 0.33, 0, 0, Q, 0.011, 0.012, 0.011), STEEL, METAL); },
      polyStock(c) {
        k.rod(0, 0, 0.2, 0.0145, 0.24, COAL, METAL); k.rod(0, 0, 0.102, 0.0195, 0.012, GUNMETAL, METAL); k.row(4, i => k.pill(0, -0.013, 0.12 + i * 0.018, 0.011, 0.009, 0.008, GUNMETAL, METAL)); k.ware('chassis', c, GRIPPY); k.pill(0, -0.0395, 0.375, 0.043, 0.122, 0.018, RUBBER, GRIPPY); k.row(5, i => k.box(0, -0.084 + i * 0.022, 0.3835, 0.036, 0.005, 0.004, COAL));
        k.oval(0, 0.0215, 0.28, 0.034, 0.02, 0.13, shadeOf(c, 1.15), GRIPPY); k.both(s => { k.oval(s * 0.0195, -0.018, 0.265, 0.0045, 0.018, 0.075, COAL, GRIPPY); k.pin(s * 0.0192, -0.058, 0.338, 0.008, 0.004, STEEL, METAL); k.pin(s * 0.0192, -0.058, 0.338, 0.0045, 0.0055, VOID); });
      },
      // Bolt-on extras. A box that paints a dot, a torch, a slanted hold for your other hand, and slots down both sides
      laser(x, y, z, c = COAL) { k.pill(x, y, z, 0.036, 0.024, 0.07, c, GRIPPY); k.rod(x - 0.009, y + 0.002, z - 0.035, 0.0062, 0.006, GUNMETAL, METAL); k.rod(x - 0.009, y + 0.002, z - 0.0372, 0.0042, 0.003, [0.3, 1, 0.4], 0.8); k.rod(x + 0.009, y + 0.002, z - 0.035, 0.0072, 0.006, GUNMETAL, METAL); k.rod(x + 0.009, y + 0.002, z - 0.0372, 0.0055, 0.003, [0.25, 0.05, 0.08], LENS); k.box(x, y + 0.0125, z + 0.018, 0.014, 0.003, 0.014, [0.5, 0.12, 0.08], GRIPPY); },
      torch(x, y, z, r = 0.0115) { k.rod(x, y, z + 0.012, r * 0.86, 0.075, COAL, METAL); k.rod(x, y, z - 0.035, r * 1.18, 0.03, COAL, METAL); k.rod(x, y, z - 0.0505, r * 0.98, 0.003, [0.95, 0.97, 1], 0.7); k.row(3, i => k.hoop(x, y, z + 0.022 + i * 0.008, r * 0.85, GUNMETAL, METAL, 0.8)); k.pill(x * 0.72, y, z + 0.004, Math.abs(x) * 0.55 + 0.008, 0.012, 0.022, GUNMETAL, METAL); },
      hold(z, y, c = COAL, h = 0.075) { const P = trs(0, y, z, 0, -0.22); k.ware('palm', c, GRIPPY, mul(P, trs(0, -h * 0.5, 0, Math.PI, 0, 0, 0.86, 1, 0.8)), h / 0.11); k.pill(0, y + 0.002, z, 0.024, 0.012, 0.055, COAL, METAL); },
      slots(z0, z1, w, y, h = 0.011, n = Math.round(Math.abs(z1 - z0) / 0.046)) { k.both(s => k.row(n, i => k.oval(s * w / 2, y, z0 + (z1 - z0) * (i + 0.5) / n, 0.0035, h, 0.034, VOID))); },
      shells(x, y, z, n = 5) { k.pill(x * 0.86, y, z, 0.013, 0.036, n * 0.027 + 0.012, COAL, GRIPPY); k.row(n, i => { const q = z + (i - (n - 1) / 2) * 0.0265; k.post(x, y + 0.004, q, 0.0098, 0.052, [0.72, 0.09, 0.06], GLOSS); k.post(x, y - 0.024, q, 0.0104, 0.012, BRASS, METAL); k.put('torus', trs(x, y, q, 0, 0, 0, 0.0102, 0.02, 0.0102), COAL, GRIPPY); }); }
    };
    return k;
  }
  // Whatever holds the ammunition: it comes off while you reload
  const MAGS = {
    bolt: k => { k.mag(-0.03, -0.03, 0.075, 0.031, 0.075, 0.1); }, marksman: k => { k.mag(-0.05, -0.035, 0.11, 0.032, 0.07, 0.12, GUNMETAL); },
    rail: k => { k.box(0, -0.075, -0.05, 0.042, 0.075, 0.07, COAL, METAL); k.both(s => k.box(s * 0.0215, -0.075, -0.05, 0.003, 0.05, 0.045, [0.45, 0.8, 1], 0.95)); },
    sweeper: k => k.drum(-0.07, -0.115, 0.066, 0.062, GUNMETAL), smg: k => k.mag(-0.055, -0.04, 0.17, 0.027, 0.036, 0.25, GUNMETAL, 6), rifle: k => k.mag(-0.05, -0.04, 0.16, 0.029, 0.062, 0.65, [0.3, 0.22, 0.13], 6),
    minigun: k => { k.box(0, -0.125, 0.0, 0.12, 0.11, 0.15, [0.24, 0.28, 0.17], GRIPPY); k.box(0, -0.066, 0, 0.126, 0.012, 0.156, [0.17, 0.2, 0.12], METAL); k.box(-0.0615, -0.12, 0, 0.002, 0.03, 0.09, [0.95, 0.8, 0.2]); },
    sidearm: k => { k.box(0, -0.1, 0.137, 0.026, 0.1, 0.032, GUNMETAL, METAL, 0.32); k.box(0, -0.147, 0.153, 0.033, 0.012, 0.046, COAL, GRIPPY, 0.32); }, burst: k => k.mag(-0.02, -0.03, 0.16, 0.025, 0.032, 0.05, COAL, 5),
    grenade: (k, o) => { k.rod(0, -0.012, -0.06, 0.058, 0.1, [0.3, 0.32, 0.24], METAL); k.row(6, i => { const a = i / 6 * TAU + (6 - (o.ammo ?? 6)) / 6 * TAU + (o.whirl || 0); k.rod(Math.cos(a) * 0.036, -0.012 + Math.sin(a) * 0.036, -0.06, 0.0165, 0.108, [0.72, 0.62, 0.2], METAL); k.rod(Math.cos(a) * 0.036, -0.012 + Math.sin(a) * 0.036, -0.115, 0.0125, 0.012, COPPER, METAL); k.box(Math.cos(a + 0.52) * 0.056, -0.012 + Math.sin(a + 0.52) * 0.056, -0.06, 0.012, 0.012, 0.075, VOID, 0, 0, 0, a + 0.52); }); },
    avalanche: k => { k.tank(0, -0.105, -0.03, 0.05, 0.24, [0.55, 0.78, 0.95]); }, flame: k => { k.both(s => k.tank(s * 0.036, -0.1, 0.0, 0.034, 0.22, s < 0 ? [0.75, 0.16, 0.08] : [0.82, 0.62, 0.1])); }, freeze: k => { k.both(s => k.cell(s * 0.03, -0.085, -0.06, 0.019, 0.09, [0.45, 0.85, 1])); },
    laser: k => { k.row(3, i => k.cell(0, -0.08, -0.11 + i * 0.055, 0.018, 0.08, [0.9, 0.4, 1])); }, arc: k => k.cell(0, -0.09, -0.05, 0.034, 0.1, [0.35, 1, 0.8]), hole: k => { k.box(0, -0.09, -0.05, 0.06, 0.08, 0.09, COAL, METAL); k.ball(0, -0.09, -0.05, 0.041, [0.6, 0.2, 1], 0.9); },
    horn: k => k.tank(0, -0.1, -0.02, 0.048, 0.2, [0.92, 0.72, 0.25]), goose: k => { k.box(0, -0.105, -0.04, 0.095, 0.09, 0.15, [0.62, 0.46, 0.28], WOOD); k.row(3, i => k.box(0, -0.135 + i * 0.03, -0.04, 0.099, 0.018, 0.154, [0.72, 0.55, 0.34], WOOD)); k.row(5, i => k.ball((i % 2 - 0.5) * 0.045, -0.058, -0.09 + i * 0.025, 0.018, [0.97, 0.95, 0.88], 0, 0.015, 0.023)); },
    sat: k => { k.box(0, -0.075, -0.03, 0.06, 0.05, 0.1, [0.22, 0.24, 0.3], METAL); k.row(4, i => k.box(-0.031, -0.06 - i * 0.01, -0.03, 0.002, 0.005, 0.08, [1, 0.35, 0.25], 0.8)); }, lucky: k => { k.box(0, -0.085, -0.04, 0.07, 0.06, 0.1, [0.92, 0.26, 0.21], GLOSS); k.box(0, -0.085, -0.04, 0.074, 0.02, 0.104, [0.98, 0.74, 0.02], GLOSS); }
  };
  const boltKnob = (lift, pull) => { const a = -0.55 + lift * 1.25, bz = 0.095 + pull * 0.09; return { bz, tip: [0.075 * Math.cos(a) + 0.004, 0.014 + 0.075 * Math.sin(a), bz + 0.018] }; };
  const GUNS = {
    bolt(k, o) {
      const A = W.stock, B = shadeOf(A, 0.82), w = o.pull; k.polyStock(A); k.grip(0.13, -0.08); k.trigger(0.07, -0.035);
      k.pill(0, -0.018, 0.02, 0.048, 0.046, 0.2, A, GRIPPY); k.pill(0, -0.014, -0.27, 0.046, 0.044, 0.4, A, GRIPPY); k.wedge(0, -0.014, -0.49, 0.045, 0.043, 0.05, A, GRIPPY, 0, Math.PI); k.slots(-0.13, -0.45, 0.0465, -0.014); k.rail(-0.44, -0.3, -0.039); k.pill(0, 0.017, 0.27, 0.036, 0.024, 0.11, B, GRIPPY); k.both(s => k.rod(s * 0.013, 0.006, 0.27, 0.0045, 0.12, STEEL, METAL));
      k.both(s => { k.link([s * 0.014, -0.045, -0.4], [s * 0.021, -0.052, -0.2], 0.0055, COAL, METAL); k.link([s * 0.02, -0.0515, -0.235], [s * 0.0215, -0.0525, -0.19], 0.0072, GUNMETAL, METAL); k.ball(s * 0.0215, -0.0525, -0.185, 0.0088, RUBBER, GRIPPY); }); k.pill(0, -0.045, -0.405, 0.044, 0.018, 0.034, COAL, METAL);          // bipod, folded away
      k.rod(0, 0.014, -0.03, 0.0205, 0.3, GUNMETAL, METAL); k.pill(0, 0.004, -0.03, 0.042, 0.024, 0.29, GUNMETAL, METAL); k.box(0.012, 0.026, -0.03, 0.022, 0.014, 0.1, VOID); k.rod(0.004, 0.018, -0.03 + w * 0.09, 0.0125, 0.105, STEEL, METAL); k.rail(-0.17, 0.09, 0.037);
      k.barrel(-0.17, 0.71, 0.0125, 'brake', 0.014); k.rod(0, 0.014, -0.24, 0.0165, 0.14, GUNMETAL, METAL); k.row(6, i => { const a = i / 6 * TAU; k.rod(Math.cos(a) * 0.0108, 0.014 + Math.sin(a) * 0.0108, -0.61, 0.0026, 0.4, VOID); }); k.pins(0.049, [-0.022, -0.17], [-0.024, 0.045]);
      const { tip, bz } = boltKnob(o.lift, w); k.rod(0, 0.014, bz + 0.01, 0.0135, 0.06, STEEL, METAL); k.rod(0, 0.014, bz + 0.045, 0.0095, 0.02, [0.8, 0.12, 0.08], METAL); k.link([0.008, 0.014, bz], tip, 0.0055, STEEL, METAL); k.ball(...tip, 0.0125, COAL, METAL);
      k.scope(); k.hoop(0, 0.085, 0.108, 0.0285, GUNMETAL, METAL, 1.4);
    },
    marksman(k, o) {
      const C = [0.36, 0.4, 0.3], D = shadeOf(C, 0.75); k.polyStock(C); k.grip(); k.trigger(0.075, -0.04); k.pill(0, 0.012, -0.02, 0.046, 0.046, 0.32, C, METAL); k.pill(0, -0.022, 0.03, 0.041, 0.038, 0.19, D, METAL); k.pill(0, -0.036, -0.05, 0.044, 0.034, 0.09, D, METAL); k.rail(-0.47, 0.14, 0.036);
      k.pill(0, 0.01, -0.325, 0.046, 0.052, 0.3, C, METAL); k.slots(-0.2, -0.46, 0.0465, 0.018); k.slots(-0.2, -0.46, 0.0455, -0.003, 0.008); k.both(s => { k.link([s * 0.0245, 0.004, 0.066], [s * 0.0245, 0.009, 0.036], 0.0038, COAL, METAL); k.pin(s * 0.024, 0.004, 0.066, 0.0065, 0.005, STEEL, METAL); });
      k.box(0.0235, 0.014, -0.03, 0.002, 0.02, 0.07, VOID); k.box(-0.028, 0.03, 0.1 + o.charge * 0.07, 0.026, 0.01, 0.02, COAL, METAL); k.box(0.0225, 0.014, -0.03 + Math.max(o.charge, o.kick) * 0.05, 0.003, 0.018, 0.066, STEEL, METAL); k.oval(0.026, 0.018, 0.012, 0.012, 0.016, 0.022, D, METAL); k.barrel(-0.45, 0.32, 0.0125, 'brake'); k.rod(0, 0.012, -0.5, 0.019, 0.04, GUNMETAL, METAL); k.pins(0.047, [-0.02, 0.1], [-0.02, -0.0], [0, 0.125]);
      k.hold(-0.3, -0.02); k.laser(-0.036, 0.012, -0.4); k.both(s => k.link([s * 0.012, -0.022, -0.45], [s * 0.017, -0.027, -0.34], 0.005, COAL, METAL)); k.scope(0, 0.085, [0.95, 0.5, 0.2], 0.029); k.torch(0.036, 0.012, -0.4, 0.0105);
    },
    rail(k, o) {
      const C = [0.2, 0.25, 0.36], X = [0.45, 0.8, 1], hot = 0.7 + 0.3 * Math.sin(clock * 5); k.polyStock(C); k.grip(); k.trigger(0.075, -0.04); k.box(0, 0, -0.03, 0.056, 0.075, 0.34, C, METAL); k.box(0, 0.03, -0.02, 0.04, 0.03, 0.3, shadeOf(C, 1.5), METAL); k.wedge(0, 0.005, -0.23, 0.05, 0.062, 0.08, C, METAL, 0, Math.PI);
      k.both(s => { k.box(s * 0.0175, 0.012, -0.56, 0.011, 0.03, 0.72, GUNMETAL, METAL); k.box(s * 0.0165, 0.012, -0.56, 0.002, 0.012, 0.72, X, hot); k.row(3, i => k.box(s * 0.029, 0.005, -0.12 + i * 0.06, 0.003, 0.045, 0.03, X, 0.5 + 0.5 * Math.max(0, Math.sin(clock * 6 - i)))); k.hose([[s * 0.026, -0.03, 0.08], [s * 0.04, -0.045, -0.05], [s * 0.028, -0.02, -0.22]], 0.006); });
      k.row(7, i => { const z = -0.3 - i * 0.095; k.box(0, 0.012, z, 0.052, 0.046, 0.026, COAL, METAL); k.box(0, 0.012, z, 0.028, 0.048, 0.016, COPPER, METAL); k.both(s => k.pin(s * 0.027, 0.012, z, 0.0055, 0.004, STEEL, METAL, 'hex')); }); k.box(0, 0.012, -0.915, 0.06, 0.054, 0.025, COAL, METAL); k.rail(-0.18, 0.13, 0.046); k.dial(-0.03, -0.012, 0.09, 0.014, clock % TAU); k.box(-0.042, 0.024, -0.02 + o.charge * 0.08, 0.032, 0.014, 0.018, STEEL, METAL); k.box(-0.0285, 0.024, 0.02, 0.003, 0.01, 0.12, o.charge > 0.1 ? [1, 0.55, 0.2] : VOID, o.charge > 0.1 ? 0.9 : 0); k.scope(-0.01, 0.092, [0.2, 0.8, 1]);
    },
    pump(k, o) {
      const C = [0.42, 0.25, 0.14], z = -0.36 + o.pump * 0.11; k.woodStock(C); k.trigger(0.07, -0.035); k.pill(0, 0.001, -0.02, 0.046, 0.068, 0.26, GUNMETAL, METAL); k.oval(0, 0.014, 0.09, 0.04, 0.042, 0.09, GUNMETAL, METAL); k.rail(-0.13, 0.09, 0.036); k.box(0.0235, 0.006, -0.03, 0.002, 0.026, 0.09, VOID); k.box(0.0238, 0.006, -0.03 + o.pump * 0.08, 0.002, 0.024, 0.086 * (1 - o.pump * 0.7), STEEL, METAL); k.box(0, -0.034, -0.04, 0.03, 0.004, 0.09, VOID);
      k.barrel(-0.14, 0.56, 0.0175); k.rod(0, -0.026, -0.39, 0.0155, 0.45, GUNMETAL, METAL); k.rod(0, -0.026, -0.622, 0.0175, 0.022, STEEL, METAL); k.rod(0, 0.018, -0.29, 0.0235, 0.28, COAL, METAL); k.row(6, i => k.row(3, j => { const a = 0.5 + j * 1.07; k.oval(Math.cos(a) * 0.0225, 0.018 + Math.sin(a) * 0.0225, -0.18 - i * 0.043, 0.007, 0.005, 0.028, VOID, 0, 0, 0, a - Q90); }));          // heat shield
      k.oval(0, -0.026, z, 0.058, 0.052, 0.17, C, WOOD); k.row(8, i => k.oval(0, -0.026, z - 0.059 + i * 0.017, 0.0605, 0.0545, 0.0075, shadeOf(C, 0.62), WOOD)); k.both(s => k.box(s * 0.017, -0.014, z + 0.12, 0.004, 0.012, 0.12, STEEL, METAL)); k.hoop(0, -0.006, -0.6, 0.024, COAL, METAL, 0.8); k.torch(0.034, -0.02, -0.56, 0.0105);
      k.rod(0, 0.012, -0.715, 0.0235, 0.035, COAL, METAL, 'tube'); k.row(6, i => { const a = i / 6 * TAU; k.put('cone', trs(Math.cos(a) * 0.021, 0.012 + Math.sin(a) * 0.021, -0.738, 0, -Q90, 0, 0.004, 0.014, 0.004), COAL, METAL); });          // for doors
      k.shells(-0.033, 0, -0.03, 6); k.pins(0.047, [-0.018, 0.085], [-0.018, 0.02]); k.irons(0.08, -0.68, 0.058, 0.04); k.pill(0, 0.036, -0.68, 0.01, 0.018, 0.026, COAL, METAL);
    },
    double(k, o) {
      const C = [0.45, 0.25, 0.12], S0 = [0.62, 0.6, 0.56]; k.woodStock(C); k.trigger(0.07, -0.035, S0); k.link([0, -0.036, 0.09], [0, -0.049, 0.084], 0.003, STEEL, METAL);
      k.pill(0, -0.002, 0.03, 0.06, 0.06, 0.15, S0, METAL); k.oval(0, 0.004, 0.09, 0.05, 0.05, 0.1, S0, METAL); k.oval(0, -0.022, 0.03, 0.056, 0.034, 0.17, S0, METAL); k.oval(0, 0.0215, 0.115, 0.022, 0.014, 0.1, S0, METAL, 0.1);
      const h = k.sub(mul(trs(0, -0.022, -0.05, 0, -0.72 * o.open), trs(0, 0.022, 0.05)));
      k.both(s => { k.ball(s * 0.0185, 0.014, -0.03, 0.0215, S0, METAL, 0.0215, 0.024); h.rod(s * 0.02, 0.014, -0.043, 0.0155, 0.004, VOID); h.barrel(-0.045, 0.52, 0.0185, '', 0.014, GUNMETAL, s * 0.02); h.rod(s * 0.02, 0.014, -0.1, 0.0212, 0.11, GUNMETAL, METAL); h.rod(s * 0.02, 0.014, -0.545, 0.0215, 0.05, COAL, METAL, 'tube'); h.row(3, i => h.hoop(s * 0.02, 0.014, -0.53 - i * 0.014, 0.0213, GUNMETAL, METAL, 0.6));
        k.oval(s * 0.0295, -0.002, 0.04, 0.005, 0.038, 0.11, shadeOf(S0, 0.6), METAL); k.row(3, i => k.put('torus', trs(s * 0.032, -0.002, 0.012 + i * 0.028, 0, 0, Q90, 0.0105 - Math.abs(i - 1) * 0.003, 0.004, 0.0105 - Math.abs(i - 1) * 0.003), BRASS, METAL)); k.link([s * 0.014, 0.022, 0.092], [s * 0.017, 0.044, 0.104], 0.0055, STEEL, METAL); k.link([s * 0.017, 0.044, 0.104], [s * 0.017, 0.049, 0.118], 0.005, STEEL, METAL); });          // engraving and hammers
      h.oval(0, 0.013, -0.3, 0.018, 0.02, 0.5, GUNMETAL, METAL); h.pill(0, 0.0325, -0.36, 0.009, 0.007, 0.4, GUNMETAL, METAL); h.rail(-0.2, -0.05, 0.036); h.ball(0, 0.041, -0.55, 0.0045, [1, 0.35, 0.15], 0.9);
      h.oval(0, -0.012, -0.175, 0.066, 0.048, 0.25, C, WOOD); h.wedge(0, -0.0125, -0.315, 0.062, 0.045, 0.06, C, WOOD, 0, Math.PI); h.row(9, i => h.oval(0, -0.0122, -0.1 - i * 0.0185, 0.0685, 0.0505, 0.008, shadeOf(C, 0.6), WOOD)); h.torch(0, -0.021, -0.415, 0.0115); h.pill(0, -0.005, -0.415, 0.016, 0.022, 0.03, COAL, METAL); h.oval(0, 0.012, -0.415, 0.082, 0.043, 0.014, COAL, METAL);
      k.put('oval', mul(trs(0, 0.034, 0.07, -0.6 * clamp(o.open * 4, 0, 1)), trs(0, 0, 0.02, 0, 0.1, 0, 0.012, 0.008, 0.055)), STEEL, METAL); k.pins(0.058, [-0.026, -0.03, 0.0065]); k.irons(0.075, -0.05, 0.056, 0.036); k.shells(-0.037, 0.0, 0.03, 5);
    },
    sweeper(k, o) {
      const C = [0.25, 0.3, 0.34]; k.polyStock(C); k.grip(); k.trigger(0.075, -0.042); k.pill(0, 0.004, -0.03, 0.06, 0.07, 0.31, C, METAL); k.wedge(0, 0.004, -0.215, 0.06, 0.068, 0.07, C, METAL, 0, Math.PI); k.pill(0, -0.034, -0.07, 0.052, 0.044, 0.1, shadeOf(C, 0.7), METAL); k.pill(0, -0.026, 0.06, 0.048, 0.034, 0.13, shadeOf(C, 0.8), METAL); k.rail(-0.18, 0.13, 0.042);
      k.barrel(-0.18, 0.35, 0.0215); k.rod(0, 0.012, -0.355, 0.033, 0.23, COAL, METAL); k.row(5, i => k.row(6, j => { const a = j / 6 * TAU + 0.52; k.oval(Math.cos(a) * 0.0325, 0.012 + Math.sin(a) * 0.0325, -0.27 - i * 0.04, 0.009, 0.004, 0.027, VOID, 0, 0, 0, a - Q90); })); k.rod(0, 0.012, -0.55, 0.029, 0.05, COAL, METAL, 'spike');
      k.both(s => { k.oval(s * 0.03, 0.012, -0.04, 0.004, 0.024, 0.1, s > 0 ? VOID : shadeOf(C, 1.4), s > 0 ? 0 : METAL); k.oval(s * 0.0305, -0.012, 0.075, 0.004, 0.009, 0.035, [0.95, 0.5, 0.1], 0.1); }); k.box(-0.042, 0.02, o.charge * 0.07, 0.026, 0.012, 0.016, STEEL, METAL); k.box(0.0322, 0.012, -0.04 + Math.max(o.charge, o.kick) * 0.05, 0.002, 0.02, 0.09, STEEL, METAL); k.hold(-0.31, -0.02); k.torch(-0.044, 0.006, -0.4, 0.012); k.pins(0.06, [-0.02, 0.1], [0.02, 0.11], [-0.02, -0.15]); k.dot(-0.02, 0.1, 0.05);
    },
    smg(k, o) {
      const C = [0.2, 0.225, 0.28]; k.grip(0.13, -0.08); k.trigger(0.07, -0.036); k.pill(0, 0.004, -0.01, 0.043, 0.06, 0.31, C, METAL); k.pill(0, -0.018, 0.06, 0.039, 0.036, 0.15, shadeOf(C, 0.75), GRIPPY); k.rail(-0.14, 0.12, 0.038); k.pill(0, -0.032, -0.055, 0.036, 0.05, 0.05, C, METAL);
      k.barrel(-0.16, 0.12, 0.0115); k.rod(0, 0.012, -0.365, 0.0205, 0.15, COAL, METAL); k.rod(0, 0.012, -0.442, 0.009, 0.004, VOID); k.row(4, i => k.hoop(0, 0.012, -0.31 - i * 0.034, 0.0202, GUNMETAL, METAL, 0.5)); k.pill(0, 0.01, -0.225, 0.046, 0.05, 0.15, COAL, GRIPPY); k.slots(-0.17, -0.285, 0.0465, 0.014, 0.012, 3); k.hold(-0.235, -0.018, COAL, 0.068); k.torch(0.034, 0.014, -0.26, 0.0098);          // silenced
      k.both(s => { k.link([s * 0.019, 0.01, 0.14], [s * 0.019, 0.004, 0.33], 0.0055, STEEL, METAL); k.pin(s * 0.0225, 0.0, 0.06, 0.0075, 0.004, STEEL, METAL); k.link([s * 0.0228, 0.0, 0.06], [s * 0.0228, 0.004, 0.038], 0.003, COAL, METAL); }); k.pill(0, -0.026, 0.337, 0.046, 0.095, 0.018, RUBBER, GRIPPY); k.oval(0, 0.012, 0.255, 0.044, 0.018, 0.09, COAL, GRIPPY); k.box(0.0215, 0.018, -0.03, 0.003, 0.02, 0.06, VOID); k.box(-0.03, 0.024, -0.1 + Math.max(o.charge, o.kick * 0.4) * 0.08, 0.024, 0.012, 0.014, STEEL, METAL); k.pins(0.043, [-0.018, 0.1], [-0.018, 0.0], [-0.012, -0.12]); k.dot(0.01, 0.1, 0.047);
    },
    rifle(k, o) {
      const C = [0.3, 0.34, 0.24], T = [0.46, 0.4, 0.28]; k.polyStock(T); k.grip(0.13, -0.085, T); k.trigger(0.075, -0.042); k.pill(0, 0.013, -0.02, 0.045, 0.046, 0.3, C, METAL); k.pill(0, -0.022, 0.03, 0.04, 0.038, 0.19, C, METAL); k.pill(0, -0.037, -0.05, 0.043, 0.042, 0.085, C, METAL, -0.06); k.rail(-0.46, 0.13, 0.036);
      k.pill(0, 0.009, -0.315, 0.048, 0.052, 0.29, T, GRIPPY); k.slots(-0.19, -0.45, 0.0485, 0.017); k.slots(-0.19, -0.45, 0.0475, -0.004, 0.008); k.both(s => { k.link([s * 0.0232, 0.0, 0.086], [s * 0.0232, 0.006, 0.06], 0.0036, COAL, METAL); k.pin(s * 0.0225, 0.0, 0.086, 0.0065, 0.005, STEEL, METAL); }); k.box(0.0225, 0.014, -0.03, 0.002, 0.02, 0.065, VOID); k.box(0.0228, 0.014, -0.03 + Math.max(o.charge, o.kick) * 0.05, 0.003, 0.018, 0.062, STEEL, METAL); k.oval(0.0245, 0.016, 0.014, 0.012, 0.016, 0.024, C, METAL); k.rod(0.0215, 0.006, 0.05, 0.0085, 0.022, C, METAL); k.box(0, 0.026, 0.135 + o.charge * 0.07, 0.044, 0.009, 0.02, COAL, METAL); k.box(0, 0.026, 0.1 + o.charge * 0.07, 0.014, 0.007, 0.07, STEEL, METAL); k.oval(-0.0235, -0.008, -0.01, 0.004, 0.022, 0.012, COAL, METAL);
      k.barrel(-0.44, 0.2, 0.0115, 'flash'); k.rod(0, 0.012, -0.5, 0.0165, 0.03, GUNMETAL, METAL); k.torch(-0.037, 0.012, -0.4); k.laser(0, 0.057, -0.41); k.hold(-0.32, -0.018);
      k.pins(0.043, [-0.02, 0.1], [-0.018, 0.0], [-0.02, 0.05]); k.dot(0, 0.1, 0.048, [0.2, 1, 0.3]);
    },
    minigun(k, o) {
      const C = [0.3, 0.31, 0.34]; k.grip(0.13, -0.09); k.trigger(0.075, -0.05); k.rod(0, 0.012, 0.0, 0.056, 0.26, C, METAL); k.box(0, -0.018, 0.04, 0.08, 0.06, 0.2, shadeOf(C, 0.8), METAL); k.rod(0, 0.012, 0.14, 0.046, 0.05, COAL, METAL, 'hex'); k.row(6, i => { const a = i / 6 * TAU; k.rod(Math.cos(a) * 0.048, 0.012 + Math.sin(a) * 0.048, 0.132, 0.006, 0.02, STEEL, METAL, 'hex'); });
      k.row(6, i => { const a = i / 6 * TAU + (o.turn || 0), x = Math.cos(a) * 0.031, y = 0.012 + Math.sin(a) * 0.031; k.rod(x, y, -0.39, 0.0105, 0.56, GUNMETAL, METAL); k.rod(x, y, -0.668, 0.0125, 0.02, STEEL, METAL, 'tube'); k.rod(x, y, -0.667, 0.0075, 0.018, VOID); k.box(x * 1.35, 0.012 + (y - 0.012) * 1.35, -0.64, 0.008, 0.008, 0.014, STEEL, METAL, 0, 0, a); });
      for (const z of [-0.16, -0.38, -0.62]) { k.rod(0, 0.012, z, 0.046, 0.022, COAL, METAL); k.hoop(0, 0.012, z, 0.045, GUNMETAL, METAL, 0.8); } k.rod(0, 0.012, -0.39, 0.012, 0.5, STEEL, METAL);
      k.link([-0.02, 0.085, 0.08], [-0.02, 0.085, -0.08], 0.0115, RUBBER, GRIPPY); for (const z of [0.09, -0.09]) k.link([-0.02, 0.085, z], [-0.01, 0.045, z], 0.008, COAL, METAL); k.box(0.052, 0.03, 0.02, 0.035, 0.05, 0.11, [0.75, 0.55, 0.1], GLOSS); k.hose([[0.05, 0.03, 0.08], [0.075, -0.02, 0.1], [0.05, -0.07, 0.05]], 0.0085);
      k.row(9, i => { const t = i / 8, a = t * 2.1; k.rod(-0.062 - Math.sin(a) * 0.022, -0.075 + t * 0.09, -0.005, 0.0055, 0.055, BRASS, METAL); k.rod(-0.062 - Math.sin(a) * 0.022, -0.075 + t * 0.09, -0.04, 0.004, 0.016, COPPER, METAL, 'capsule'); });          // the belt
    },
    garand(k, o) {
      const C = [0.4, 0.2, 0.095], b = Math.max(o.charge, o.kick) * 0.075; k.woodStock(C); k.trigger(0.07, -0.036, GUNMETAL); k.pill(0, -0.034, 0.055, 0.03, 0.012, 0.13, GUNMETAL, METAL);
      k.oval(0, -0.02, -0.12, 0.052, 0.056, 0.45, C, WOOD); k.oval(0, 0.012, -0.215, 0.046, 0.044, 0.2, C, WOOD); k.oval(0, 0.0, -0.435, 0.043, 0.05, 0.2, C, WOOD); k.oval(0, -0.004, -0.332, 0.0475, 0.062, 0.018, GUNMETAL, METAL); k.oval(0, 0.0, -0.538, 0.04, 0.05, 0.016, GUNMETAL, METAL); k.both(s => k.row(5, i => k.oval(s * 0.0252, -0.024, -0.17 - i * 0.026, 0.004, 0.02, 0.011, shadeOf(C, 0.6), WOOD, 0.35)));
      k.pill(0, 0.012, 0.0, 0.046, 0.038, 0.22, GUNMETAL, METAL); k.oval(0, 0.02, 0.085, 0.044, 0.044, 0.07, GUNMETAL, METAL); k.box(0.002, 0.0292, -0.025, 0.024, 0.008, 0.115, VOID); if (o.ammo !== 0) k.row(4, i => k.rod(-0.006 + i % 2 * 0.009, 0.0285 - i % 2 * 0.002, -0.03, 0.0046, 0.07, BRASS, METAL));
      k.rod(0.003, 0.0265, -0.005 + b, 0.0098, 0.085, STEEL, METAL); k.pill(0.026, 0.017, -0.045 + b, 0.009, 0.014, 0.12, STEEL, METAL); k.link([0.026, 0.012, -0.1 + b], [0.012, -0.018, -0.33 + b * 0.4], 0.0052, STEEL, METAL); k.link([0.026, 0.02, -0.005 + b], [0.042, 0.024, -0.002 + b], 0.0055, STEEL, METAL); k.ball(0.043, 0.0245, -0.002 + b, 0.0072, STEEL, METAL);          // the rod that works it, and its handle
      k.barrel(-0.53, 0.25, 0.0098, '', 0.012); k.rod(0, -0.012, -0.625, 0.0125, 0.16, GUNMETAL, METAL); k.rod(0, -0.012, -0.712, 0.0098, 0.018, STEEL, METAL, 'hex'); k.oval(0, 0.001, -0.585, 0.026, 0.044, 0.018, GUNMETAL, METAL); k.oval(0, 0.001, -0.69, 0.026, 0.044, 0.02, GUNMETAL, METAL); k.put('torus', trs(0, -0.034, -0.585, 0, 0, Q90, 0.0105, 0.012, 0.0105), STEEL, METAL);
      k.box(0, 0.038, -0.69, 0.004, 0.038, 0.01, COAL, METAL); k.both(s => { k.link([s * 0.009, 0.026, -0.69], [s * 0.0135, 0.052, -0.69], 0.0024, COAL, METAL); k.link([s * 0.0135, 0.052, -0.69], [s * 0.019, 0.06, -0.69], 0.0022, COAL, METAL); k.pin(s * 0.025, 0.031, 0.088, 0.0105, 0.012, COAL, METAL); k.pin(s * 0.0315, 0.031, 0.088, 0.006, 0.003, STEEL, METAL); });          // winged front sight, wheels at the back
      k.box(0, 0.04, 0.088, 0.02, 0.012, 0.014, COAL, METAL); k.put('torus', trs(0, 0.057, 0.088, 0, Q90, 0, 0.0098, 0.013, 0.0098), COAL, METAL); k.pins(0.047, [-0.012, 0.06], [-0.012, -0.08]);
    },
    sidearm(k, o) {
      const C = [0.2, 0.22, 0.27], z = 0.034 * Math.max(o.kick, o.slide); k.grip(0.13, -0.082, COAL, GRIPPY, 0.105); k.trigger(0.075, -0.03); k.pill(0, -0.017, 0.045, 0.03, 0.03, 0.21, COAL, GRIPPY); k.oval(0, -0.012, 0.15, 0.024, 0.022, 0.05, COAL, GRIPPY, -0.35); k.pill(0, 0.013, 0.04 + z, 0.0335, 0.041, 0.24, C, METAL);
      k.both(s => { k.row(6, i => k.box(s * 0.0165, 0.012, 0.142 - i * 0.0085 + z, 0.002, 0.026, 0.004, VOID, 0, 0.15)); k.row(4, i => k.box(s * 0.0165, 0.012, -0.05 + i * 0.0085 + z, 0.002, 0.026, 0.004, VOID, 0, 0.15)); k.oval(s * 0.0158, -0.012, 0.09, 0.004, 0.009, 0.032, STEEL, METAL); k.oval(s * 0.0165, 0.02, 0.0 + z, 0.003, 0.012, 0.036, VOID); }); k.box(0.012, 0.025, 0.055 + z, 0.013, 0.018, 0.04, STEEL, METAL);
      k.pill(0, -0.045, -0.015, 0.028, 0.026, 0.072, COAL, GRIPPY); k.rod(-0.0, -0.045, -0.053, 0.0092, 0.012, GUNMETAL, METAL); k.rod(0, -0.045, -0.0595, 0.0075, 0.002, [0.95, 0.97, 1], 0.7); k.rod(0, 0.013, -0.09, 0.0115, 0.036, STEEL, METAL, 'tube'); k.rod(0, 0.013, -0.088, 0.0085, 0.03, VOID); k.rod(0, -0.008, -0.066, 0.006, 0.012, STEEL, METAL); k.row(3, i => k.hoop(0, 0.013, -0.09 - i * 0.006, 0.0113, GUNMETAL, METAL, 0.4)); k.link([0, 0.008, 0.16], [0, 0.026, 0.168], 0.0045, STEEL, METAL); k.box(-0.0174, 0.004, 0.03 + z, 0.001, 0.005, 0.045, [0.55, 0.85, 1], 0.5); k.irons(0.142 + z, -0.066 + z, 0.054, 0.034);
    },
    revolver(k, o) {
      const C = [0.66, 0.68, 0.72], turn = (o.whirl || 0) + (6 - (o.ammo ?? 6)) / 6 * TAU, H = [0.35, 0.16, 0.08]; k.grip(0.135, -0.085, H, WOOD, 0.105); k.trigger(0.075, -0.035, C); k.pill(0, 0.034, 0.05, 0.024, 0.014, 0.15, C, METAL); k.pill(0, -0.031, 0.055, 0.026, 0.016, 0.14, C, METAL); k.pill(0, 0, 0.115, 0.031, 0.072, 0.038, C, METAL); k.oval(0, 0.004, 0.135, 0.027, 0.056, 0.035, C, METAL, -0.3); k.pill(0, 0, -0.005, 0.03, 0.072, 0.024, C, METAL);
      const y = k.sub(mul(trs(-0.014 * o.swing, -0.034, 0, 0, 0, 1.45 * o.swing), trs(0, 0.034, 0))); y.link([0, -0.03, 0.005], [0, 0, 0.012], 0.007, STEEL, METAL); y.put('cyl', trs(0, 0.001, 0.052, 0, Q90, 0, 0.0305, 0.08, 0.0305), shadeOf(C, 0.85), METAL); k.row(6, i => { const a = i / 6 * TAU + turn, b = a + 0.52; y.rod(Math.cos(a) * 0.019, 0.001 + Math.sin(a) * 0.019, 0.053, 0.0078, 0.086, i < (o.ammo ?? 6) ? BRASS : VOID, i < (o.ammo ?? 6) ? METAL : 0); y.ball(Math.cos(b) * 0.0315, 0.001 + Math.sin(b) * 0.0315, 0.035, 0.0065, shadeOf(C, 0.4), METAL, 0.0065, 0.025); });
      k.rod(0, 0.016, -0.13, 0.0165, 0.25, C, METAL); k.pill(0, 0.012, -0.13, 0.031, 0.034, 0.25, C, METAL); k.box(0, 0.034, -0.13, 0.009, 0.01, 0.245, C, METAL); k.slots(-0.04, -0.23, 0.0318, 0.016, 0.007, 4); k.pill(0, -0.03, -0.17, 0.026, 0.022, 0.07, COAL, GRIPPY); k.rod(0, -0.03, -0.207, 0.0075, 0.004, [0.3, 1, 0.4], 0.8); k.row(6, i => k.box(0, 0.034, -0.05 - i * 0.034, 0.011, 0.005, 0.016, VOID)); k.pill(0, -0.008, -0.1, 0.018, 0.024, 0.19, C, METAL); k.rod(0, -0.014, -0.08, 0.006, 0.17, STEEL, METAL); k.rod(0, 0.016, -0.258, 0.0135, 0.008, STEEL, METAL, 'tube'); k.rod(0, 0.016, -0.257, 0.0095, 0.008, VOID);
      k.box(0, 0.028, 0.136, 0.01, 0.034, 0.012, STEEL, METAL, -0.55 + o.work * 0.6); k.box(0, 0.045 - o.work * 0.012, 0.148 + o.work * 0.014, 0.014, 0.006, 0.018, STEEL, GRIPPY, -0.2 + o.work * 0.5); k.both(s => { k.row(3, i => k.put('torus', trs(s * 0.0143, 0.0, -0.005 + i * 0.001, 0, 0, Q90, 0.006 + i * 0.004, 0.004, 0.006 + i * 0.004), shadeOf(C, 0.6), METAL)); k.pin(s * 0.0175, -0.075, 0.13, 0.009, 0.003, BRASS, METAL); }); k.irons(0.118, -0.24, 0.058, 0.04);
    },
    burst(k, o) {
      const C = [0.45, 0.2, 0.2]; k.grip(0.13, -0.08); k.trigger(0.07, -0.032); k.pill(0, 0.004, 0.02, 0.038, 0.058, 0.26, C, METAL); k.pill(0, 0.027, 0.02 + o.kick * 0.03, 0.03, 0.02, 0.22, GUNMETAL, METAL); k.pill(0, -0.026, -0.02, 0.035, 0.036, 0.048, C, METAL); k.barrel(-0.1, 0.09, 0.011, 'brake'); k.rail(-0.08, 0.1, 0.038, 0.018); k.hold(-0.085, -0.02, COAL, 0.06);
      k.both(s => { k.row(5, i => k.box(s * 0.0185, 0.004, 0.115 - i * 0.012, 0.003, 0.028, 0.005, VOID, 0, 0.12)); k.row(3, i => k.oval(s * 0.0185, 0.012, -0.04 - i * 0.022, 0.003, 0.008, 0.016, VOID)); k.oval(s * 0.0185, -0.008, 0.03, 0.003, 0.012, 0.05, [0.95, 0.85, 0.75]); k.link([s * 0.015, 0.004, 0.14], [s * 0.015, -0.004, 0.27], 0.0045, STEEL, METAL); }); k.pill(0, -0.024, 0.275, 0.038, 0.07, 0.018, RUBBER, GRIPPY); k.box(-0.026, 0.02, 0.05 + Math.max(o.charge, o.kick * 0.4) * 0.06, 0.022, 0.012, 0.016, STEEL, METAL); k.pins(0.038, [-0.014, 0.1], [-0.014, 0.05]); k.dot(0.04, 0.088, 0.048);
    },
    rocket(k, o) {
      const C = [0.26, 0.33, 0.22]; k.grip(0.13, -0.09); k.trigger(0.075, -0.05); k.rod(0, 0.022, -0.2, 0.05, 0.86, C, METAL); for (const [z, r] of [[-0.62, 0.061], [-0.4, 0.054], [-0.05, 0.054], [0.2, 0.054]]) { k.rod(0, 0.022, z, r, 0.035, COAL, METAL); k.hoop(0, 0.022, z - 0.018, r * 0.92, GUNMETAL, METAL, 0.6); }
      k.rod(0, 0.022, -0.64, 0.058, 0.05, C, METAL, 'tube'); k.rod(0, 0.022, 0.265, 0.062, 0.08, COAL, METAL, 'tube'); k.rod(0, 0.022, 0.262, 0.04, 0.07, VOID); if (o.ammo !== 0) { k.put('cone', trs(0, 0.022, -0.72, 0, -Q90, 0, 0.042, 0.13, 0.042), [0.8, 0.2, 0.15], GLOSS); k.rod(0, 0.022, -0.65, 0.0425, 0.03, [0.9, 0.85, 0.7], GLOSS); k.rod(0, 0.022, -0.787, 0.006, 0.016, BRASS, METAL); } else k.rod(0, 0.022, -0.66, 0.043, 0.012, VOID);
      k.box(0, -0.034, 0.05, 0.035, 0.04, 0.22, COAL, METAL); k.box(0, -0.06, -0.28, 0.03, 0.09, 0.04, COAL, GRIPPY, -0.1); k.box(-0.066, 0.05, -0.06, 0.036, 0.05, 0.13, C, METAL); k.rod(-0.066, 0.052, 0.012, 0.018, 0.03, RUBBER, GRIPPY, 'tube'); k.rod(-0.066, 0.052, 0.01, 0.0145, 0.022, [0.3, 0.9, 0.5], 0.5); k.rod(-0.066, 0.052, -0.13, 0.017, 0.012, [0.5, 0.2, 0.15], GLOSS); k.box(0, 0.021, -0.23, 0.1035, 0.03, 0.1, [0.95, 0.78, 0.12], GRIPPY); k.row(4, i => k.box(-0.0522, 0.021, -0.265 + i * 0.024, 0.001, 0.032, 0.009, VOID, 0, 0.5)); k.rod(0, 0.022, 0.12, 0.0535, 0.09, RUBBER, GRIPPY);
      k.row(3, i => k.both(s => k.pin(s * 0.018, -0.034, -0.03 + i * 0.07, 0.005, 0.004, STEEL, METAL, 'hex')));
    },
    grenade(k, o) {
      const C = [0.33, 0.3, 0.22]; k.polyStock(C); k.grip(); k.trigger(0.075, -0.045); k.oval(0, 0.05, -0.06, 0.034, 0.02, 0.22, C, METAL); k.pill(0, -0.012, 0.025, 0.054, 0.088, 0.05, C, METAL); k.pill(0, -0.012, -0.125, 0.058, 0.094, 0.024, C, METAL); k.pill(0, 0.0, 0.09, 0.04, 0.058, 0.14, C, METAL); k.rail(-0.15, 0.06, 0.061);
      k.barrel(-0.13, 0.24, 0.032, '', 0.016, GUNMETAL); k.rod(0, 0.016, -0.18, 0.038, 0.09, COAL, METAL); k.row(5, i => k.hoop(0, 0.016, -0.24 - i * 0.026, 0.032, COAL, METAL, 0.8)); k.hold(-0.2, -0.02); k.laser(-0.052, 0.02, -0.19); k.pins(0.052, [0.01, 0.045], [-0.03, 0.045]);
      const f = trs(-0.028, 0.06, -0.02, 0, 0.1); k.put('soft', mul(f, trs(0, 0.035, 0, 0, 0, 0, 0.004, 0.07, 0.024)), STEEL, METAL); k.row(5, i => k.put('soft', mul(f, trs(0.004, 0.012 + i * 0.012, 0, 0, 0, 0, 0.008, 0.002, 0.016)), [0.95, 0.9, 0.7], 0.3));
    },
    avalanche(k, o) {
      const C = [0.75, 0.82, 0.92], X = [0.45, 0.85, 1]; k.grip(0.13, -0.09); k.trigger(0.075, -0.052); k.box(0, 0.004, 0.0, 0.085, 0.09, 0.28, C, GLOSS); k.wedge(0, 0.004, 0.17, 0.08, 0.085, 0.08, C, GLOSS); k.rod(0, 0.016, -0.32, 0.066, 0.4, C, GLOSS); k.rod(0, 0.016, -0.52, 0.08, 0.05, [0.3, 0.42, 0.55], METAL, 'tube'); k.rod(0, 0.016, -0.505, 0.06, 0.05, VOID); if (o.ammo !== 0) k.ball(0, 0.016, -0.5, 0.054, [0.97, 0.98, 1], 0.15);
      for (const z of [-0.18, -0.3, -0.42]) { k.rod(0, 0.016, z, 0.071, 0.022, [0.3, 0.42, 0.55], METAL); k.row(8, i => { const a = i / 8 * TAU; k.ball(Math.cos(a) * 0.071, 0.016 + Math.sin(a) * 0.071, z, 0.0045, STEEL, METAL); }); } k.both(s => { k.hose([[s * 0.045, -0.06, 0.07], [s * 0.085, -0.03, -0.02], [s * 0.07, 0.01, -0.18]], 0.01, [0.2, 0.3, 0.4]); k.row(4, i => k.box(s * 0.0435, 0.022, 0.06 - i * 0.034, 0.003, 0.045, 0.016, X, 0.45 + 0.45 * Math.max(0, Math.sin(clock * 4 - i)))); });
      k.row(7, i => k.put('cone', trs((i - 3) * 0.018, -0.052 - (i * 37 % 5) * 0.004, -0.53, 0, Math.PI, 0, 0.007, 0.05 + (i * 53 % 7) * 0.006, 0.007), [0.75, 0.92, 1], 0.25));          // icicles
      k.dial(-0.046, -0.025, 0.09, 0.018, 1 + Math.sin(clock * 2) * 0.4); k.link([0, 0.085, 0.07], [0, 0.085, -0.07], 0.011, RUBBER, GRIPPY); for (const z of [0.08, -0.08]) k.link([0, 0.085, z], [0, 0.045, z], 0.009, [0.3, 0.42, 0.55], METAL);
    },
    flame(k, o) {
      const C = [0.7, 0.25, 0.12], hot = 0.7 + 0.3 * Math.sin(clock * 23); k.grip(); k.trigger(0.075, -0.045); k.box(0, 0.002, 0.01, 0.055, 0.07, 0.26, C, METAL); k.box(0, 0.04, 0.0, 0.034, 0.018, 0.22, COAL, METAL); k.barrel(-0.11, 0.44, 0.0165, '', 0.012); k.rod(0, 0.012, -0.36, 0.03, 0.26, COPPER, METAL, 'tube'); k.row(6, i => k.row(5, j => { const a = j / 5 * TAU + i * 0.6; k.ball(Math.cos(a) * 0.0295, 0.012 + Math.sin(a) * 0.0295, -0.26 - i * 0.04, 0.0065, VOID, 0, 0.0065, 0.01); }));
      k.rod(0, 0.012, -0.56, 0.032, 0.07, COAL, METAL, 'spike'); k.rod(0, 0.012, -0.6, 0.026, 0.03, STEEL, METAL, 'tube'); k.link([0, -0.036, -0.4], [0, -0.024, -0.615], 0.0055, STEEL, METAL); k.ball(0, -0.012, -0.628, 0.0085, [0.3, 0.6, 1], hot, 0.017); k.ball(0, 0.0, -0.632, 0.0055, [1, 0.8, 0.3], 1, 0.014);          // pilot light
      k.both(s => { k.hose([[s * 0.036, -0.1, -0.12], [s * 0.05, -0.06, -0.18], [s * 0.02, -0.01, -0.24]], 0.0085, [0.12, 0.1, 0.1]); k.row(5, i => k.box(s * 0.028, 0.008, 0.1 - i * 0.022, 0.002, 0.034, 0.01, VOID)); }); k.dial(-0.03, 0.03, -0.07, 0.019, 1.8 + Math.sin(clock * 3) * 0.3); k.put('torus', trs(0, 0.062, 0.05, 0, 0, 0, 0.024, 0.024, 0.024), [0.75, 0.1, 0.07], GLOSS); k.post(0, 0.056, 0.05, 0.006, 0.03, STEEL, METAL); k.box(0, -0.045, -0.25, 0.028, 0.07, 0.034, RUBBER, GRIPPY, -0.1); k.pins(0.055, [-0.02, 0.1], [0.015, -0.1]);
    },
    freeze(k) {
      const C = [0.5, 0.78, 0.95], X = [0.45, 0.85, 1], F = [0.92, 0.95, 0.98]; k.grip(0.13, -0.085, F); k.trigger(0.075, -0.045); k.box(0, 0.004, 0.02, 0.066, 0.075, 0.25, F, GLOSS); k.wedge(0, 0.012, 0.17, 0.058, 0.06, 0.07, C, GLOSS); k.rod(0, 0.014, -0.16, 0.043, 0.13, F, GLOSS, 'capsule'); k.rod(0, 0.014, -0.29, 0.02, 0.24, STEEL, METAL);
      k.row(5, i => { const r = 0.047 - i * 0.005; k.hoop(0, 0.014, -0.235 - i * 0.042, r, C, GLOSS, 1); k.hoop(0, 0.014, -0.235 - i * 0.042, r * 0.8, X, 0.4 + 0.6 * Math.max(0, Math.sin(clock * 9 - i * 1.1))); }); k.rod(0, 0.014, -0.43, 0.034, 0.05, F, GLOSS, 'spike'); k.put('spike', trs(0, 0.014, -0.485, 0, -Q90, 0, 0.018, 0.08, 0.018), X, 0.8);
      k.both(s => { k.box(s * 0.034, 0.01, 0.03, 0.004, 0.04, 0.12, C, GLOSS); k.row(3, i => k.pin(s * 0.036, 0.01, -0.01 + i * 0.04, 0.009, 0.004, X, 0.9)); k.box(s * 0.042, 0.03, -0.18, 0.006, 0.05, 0.1, C, GLOSS, 0, 0, s * -0.5); }); k.row(8, i => k.put('spike', trs(Math.cos(i * 2.4) * 0.035, 0.014 + Math.sin(i * 2.4) * 0.035, -0.41 + (i % 3) * 0.012, i, i * 0.9, 0, 0.006, 0.035, 0.006), [0.85, 0.96, 1], 0.4)); k.dial(-0.035, -0.02, 0.1, 0.014, -1); k.dot(0.02, 0.1, 0.045, X);
    },
    laser(k) {
      const C = [0.55, 0.3, 0.7], X = [0.9, 0.4, 1], p = i => 0.4 + 0.6 * Math.max(0, Math.sin(clock * 8 - i * 1.2)); k.grip(); k.trigger(0.075, -0.045); k.box(0, 0.0, 0.0, 0.062, 0.07, 0.29, C, METAL); k.box(0, 0.036, 0.0, 0.04, 0.018, 0.25, COAL, METAL); k.wedge(0, 0, 0.175, 0.056, 0.064, 0.07, C, METAL); k.box(0, 0.03, -0.24, 0.042, 0.028, 0.2, C, METAL); k.box(0, -0.018, -0.24, 0.042, 0.02, 0.2, C, METAL);
      k.rod(0, 0.008, -0.25, 0.0125, 0.22, X, 0.95); k.row(6, i => { k.box(0, 0.006, -0.17 - i * 0.034, 0.05, 0.07, 0.009, COAL, METAL); }); k.rod(0, 0.008, -0.38, 0.034, 0.05, STEEL, METAL, 'tube'); k.rod(0, 0.008, -0.38, 0.026, 0.03, X, 0.8); const turn = clock * 5; k.row(3, i => { const a = i / 3 * TAU + turn; k.link([Math.cos(a) * 0.034, 0.008 + Math.sin(a) * 0.034, -0.39], [Math.cos(a) * 0.013, 0.008 + Math.sin(a) * 0.013, -0.475], 0.0065, STEEL, METAL); }); k.ball(0, 0.008, -0.478, 0.0095, X, 1);
      k.both(s => { k.row(5, i => k.box(s * 0.032, 0.004, 0.09 - i * 0.034, 0.003, 0.034, 0.014, X, p(i))); k.hose([[s * 0.02, -0.07, -0.02], [s * 0.05, -0.05, -0.12], [s * 0.022, -0.02, -0.2]], 0.007); }); k.box(0, 0.058, 0.06, 0.05, 0.03, 0.006, COAL, METAL, -0.4); k.box(0, 0.059, 0.063, 0.042, 0.022, 0.004, [0.25, 0.1, 0.35], 0.7, -0.4); k.row(5, i => k.box(-0.016 + i * 0.008, 0.054 + p(i) * 0.004, 0.067, 0.005, 0.004 + p(i) * 0.012, 0.002, X, 1, -0.4)); k.pins(0.062, [-0.022, 0.11], [-0.022, -0.11]);
    },
    arc(k) {
      const C = [0.2, 0.34, 0.42], X = [0.35, 1, 0.8]; k.grip(0.13, -0.09, [0.35, 0.18, 0.1], WOOD); k.trigger(0.075, -0.048, BRASS); k.box(0, 0, 0.02, 0.07, 0.075, 0.25, C, METAL); k.both(s => k.box(s * 0.036, 0, 0.02, 0.003, 0.055, 0.21, BRASS, METAL)); k.rod(0, 0.012, -0.12, 0.05, 0.04, BRASS, METAL); k.rod(0, 0.012, -0.3, 0.016, 0.34, [0.75, 0.9, 0.9], GLOSS);
      k.row(9, i => k.hoop(0, 0.012, -0.155 - i * 0.03, 0.05 - i * 0.0028, COPPER, METAL, 0.9)); k.row(3, i => { const a = i / 3 * TAU + 0.5; k.link([Math.cos(a) * 0.052, 0.012 + Math.sin(a) * 0.052, -0.12], [Math.cos(a) * 0.042, 0.012 + Math.sin(a) * 0.042, -0.44], 0.0055, COAL, METAL); }); k.put('torus', trs(0, 0.012, -0.47, 0, Q90, 0, 0.05, 0.05, 0.05), STEEL, METAL); k.ball(0, 0.012, -0.48, 0.034, X, 0.9);
      const t = Math.floor(clock * 24); k.row(4, b => { let a = [0, 0.012, -0.5]; const q = b * 1.57 + t * 1.3; for (let i = 1; i < 5; i++) { const w = i / 4, n = [Math.cos(q) * 0.055 * w + Math.sin(t * 7.1 + i * 3 + b) * 0.012, 0.012 + Math.sin(q) * 0.055 * w + Math.cos(t * 5.3 + i * 5 + b) * 0.012, -0.5 + 0.02 * w - 0.05 * w * (1 - w)]; k.link(a, n, 0.0022, X, 1, 'cylFar'); a = n; } });          // sparks
      k.both(s => k.row(3, i => { k.post(s * 0.022, 0.058, 0.09 - i * 0.05, 0.0115, 0.045, [1, 0.6, 0.25], 0.55 + 0.25 * Math.sin(clock * 7 + i)); k.ball(s * 0.022, 0.081, 0.09 - i * 0.05, 0.0115, [1, 0.75, 0.45], 0.5); k.post(s * 0.022, 0.04, 0.09 - i * 0.05, 0.0135, 0.012, BRASS, METAL); })); k.dial(-0.04, 0.005, 0.08, 0.022, clock * 3 % 2); k.dial(-0.04, 0.005, 0.02, 0.016, Math.sin(clock * 9) + 1);
    },
    hole(k, o) {
      const C = [0.16, 0.1, 0.26], X = [0.6, 0.2, 1], spin = clock * 2.5; k.grip(0.13, -0.09); k.trigger(0.075, -0.052); k.box(0, -0.008, 0.05, 0.08, 0.075, 0.2, C, METAL); k.wedge(0, 0.0, 0.185, 0.07, 0.07, 0.08, C, METAL); k.ball(0, 0.026, -0.11, 0.05, [0, 0, 0]); k.ball(0, 0.026, -0.11, 0.054, [0.02, 0, 0.05], GLOSS, 0.02);
      k.row(3, i => k.put('torus', mul(trs(0, 0.026, -0.11, spin * (1 + i * 0.4), 0.5 + i * 0.7 + spin * 0.3), trs(0, 0, 0, 0, 0, 0, 0.066 + i * 0.012, 0.025, 0.066 + i * 0.012)), i % 2 ? BRASS : X, i % 2 ? METAL : 0.9)); k.row(10, i => { const a = i * 0.63 - spin * 3, r = 0.045 + (1 - (clock * 0.7 + i / 10) % 1) * 0.05; k.ball(Math.cos(a) * r, 0.026 + Math.sin(i * 2) * 0.012, -0.11 + Math.sin(a) * r, 0.0035, X, 1); });
      k.both(s => { k.link([s * 0.035, -0.03, -0.03], [s * 0.074, 0.01, -0.11], 0.012, C, METAL); k.link([s * 0.074, 0.01, -0.11], [s * 0.05, 0.012, -0.22], 0.012, C, METAL); k.row(4, i => k.box(s * 0.041, -0.005, 0.12 - i * 0.032, 0.003, 0.04, 0.013, X, 0.4 + 0.6 * Math.max(0, Math.sin(clock * 5 + i)))); }); k.rod(0, 0.012, -0.33, 0.06, 0.24, C, METAL, 'tube'); k.rod(0, 0.012, -0.31, 0.044, 0.2, VOID); k.row(4, i => k.hoop(0, 0.012, -0.24 - i * 0.065, 0.06, i % 2 ? BRASS : X, i % 2 ? METAL : 0.8, 0.7)); k.row(6, i => { const a = i / 6 * TAU; k.put('soft', trs(Math.cos(a) * 0.066, 0.012 + Math.sin(a) * 0.066, -0.46, 0, 0.0, a, 0.022, 0.014, 0.05), BRASS, METAL); });
      if (o.ammo !== 0) k.ball(0, 0.012, -0.43, 0.026, X, 0.8);
    },
    horn(k) {
      const G0 = [0.92, 0.68, 0.22], R0 = [0.55, 0.1, 0.1]; k.grip(0.13, -0.09, [0.4, 0.22, 0.12], WOOD); k.trigger(0.075, -0.05, G0); k.box(0, 0, 0.03, 0.06, 0.07, 0.21, R0, GLOSS); k.both(s => k.box(s * 0.031, 0, 0.03, 0.003, 0.045, 0.17, G0, METAL)); k.rod(0, 0.012, -0.17, 0.026, 0.24, G0, METAL); k.row(3, i => k.hoop(0, 0.012, -0.1 - i * 0.07, 0.028, G0, METAL, 1.2));
      k.row(9, i => { const t = i / 8, r = 0.03 + 0.12 * t ** 2.4; k.rod(0, 0.012, -0.29 - i * 0.021, r, 0.023, shadeOf(G0, 0.92 + (i % 2) * 0.08), METAL); }); k.hoop(0, 0.012, -0.468, 0.148, G0, METAL, 0.7); k.rod(0, 0.012, -0.472, 0.142, 0.005, [0.3, 0.12, 0.03], METAL); k.rod(0, 0.012, -0.476, 0.09, 0.004, [0.16, 0.06, 0.02]); k.rod(0, 0.012, -0.479, 0.045, 0.004, VOID);
      k.row(3, i => { k.post(-0.02, 0.055, 0.09 - i * 0.045, 0.0125, 0.06, G0, METAL); k.post(-0.02, 0.09 - (i === Math.floor(clock * 3) % 3 ? 0.01 : 0), 0.09 - i * 0.045, 0.0055, 0.03, STEEL, METAL); k.post(-0.02, 0.104 - (i === Math.floor(clock * 3) % 3 ? 0.01 : 0), 0.09 - i * 0.045, 0.0105, 0.007, [0.95, 0.93, 0.85], GLOSS); });          // valves
      k.link([0.028, 0.03, 0.1], [0.028, 0.03, -0.14], 0.0095, G0, METAL); k.put('torus', trs(0.028, 0.012, -0.15, 0, 0, Q90, 0.02, 0.05, 0.02), G0, METAL); k.link([0.028, -0.006, -0.14], [0.028, -0.006, 0.05], 0.0095, G0, METAL); k.row(4, i => k.put('leafyFar', trs(0.0 + Math.sin(i * 2) * 0.012, -0.03 - i * 0.02, -0.24, i, 0, 0, 0.014, 0.018, 0.014), R0, KNIT));
    },
    goose(k, o) {
      const C = [0.93, 0.94, 0.96], T = [0.72, 0.52, 0.3], beat = Math.sin(clock * 3); k.woodStock(T); k.grip(0.13, -0.09, T, WOOD); k.trigger(0.075, -0.052, BRASS); k.box(0, 0.0, 0.0, 0.085, 0.09, 0.3, T, WOOD); for (const z of [-0.12, 0.02, 0.13]) k.box(0, 0, z, 0.09, 0.095, 0.014, BRASS, METAL); k.rod(0, 0.012, -0.29, 0.068, 0.3, C, GLOSS); k.rod(0, 0.012, -0.44, 0.08, 0.04, BRASS, METAL, 'tube'); k.rod(0, 0.012, -0.43, 0.058, 0.03, VOID); k.row(3, i => k.hoop(0, 0.012, -0.2 - i * 0.08, 0.069, ORANGE, GLOSS, 0.7));
      // The goose in charge
      const N = [[0, 0.06, -0.06], [0, 0.1, -0.085], [0, 0.145, -0.08], [0, 0.18, -0.1 + beat * 0.004]]; k.ball(0, 0.058, -0.02, 0.036, C, -8, 0.028, 0.06); for (let i = 1; i < 4; i++) k.link(N[i - 1], N[i], 0.0165 - i * 0.001, C, -8); k.ball(0, 0.187, -0.11, 0.022, C, -8, 0.02, 0.028); k.put('cone', trs(0, 0.182, -0.148, 0, -Q90, 0, 0.0115, 0.042, 0.008), ORANGE); k.put('cone', trs(0, 0.176 - Math.max(0, beat) * 0.005, -0.145, 0, -Q90 - Math.max(0, beat) * 0.3, 0, 0.0095, 0.036, 0.006), shadeOf(ORANGE, 0.75)); k.rod(0, 0.15, -0.082, 0.019, 0.012, [0.8, 0.1, 0.1], KNIT);
      k.both(s => { k.ball(s * 0.0165, 0.193, -0.122, 0.0048, VOID, GLOSS); k.ball(s * 0.0195, 0.195, -0.124, 0.0014, [1, 1, 1], 1); k.box(s * 0.015, 0.201, -0.122, 0.014, 0.0035, 0.008, [0.5, 0.5, 0.55], 0, 0, 0, s * 0.45); k.row(3, i => k.put('capsule', trs(s * (0.036 + i * 0.003), 0.058 - i * 0.008, 0.005 + i * 0.012, 0, Q90 - 0.15, s * 0.2, 0.007, 0.075, 0.018), shadeOf(C, 0.95 - i * 0.07), -8)); }); k.row(4, i => k.box(-0.043, 0.012 - i * 0.012, 0.08 - i * 0.02, 0.002, 0.005, 0.03, [0.3, 0.2, 0.1]));
    },
    sat(k) {
      const C = [0.88, 0.9, 0.95], X = [1, 0.35, 0.25], on = Math.sin(clock * 8) > 0; k.grip(0.13, -0.085); k.trigger(0.075, -0.045); k.box(0, 0, 0.0, 0.1, 0.07, 0.25, C, GLOSS); k.box(0, 0, 0.0, 0.104, 0.03, 0.2, [0.85, 0.6, 0.2], METAL); k.box(0, 0, -0.14, 0.075, 0.055, 0.05, COAL, METAL); k.rod(0, 0.005, -0.2, 0.034, 0.09, COAL, METAL, 'tube'); k.rod(0, 0.005, -0.2, 0.026, 0.07, X, 0.6); k.row(3, i => { const a = i * 2.1; k.link([Math.cos(a) * 0.034, 0.005 + Math.sin(a) * 0.034, -0.2], [0, 0.005, -0.28], 0.003, STEEL, METAL); }); k.ball(0, 0.005, -0.28, 0.008, X, 1);
      const D = trs(0, 0.115, -0.05, Math.sin(clock * 0.8) * 0.4, -0.55), d = (mesh, m, c, e) => k.put(mesh, mul(D, m), c, e); k.post(0, 0.06, -0.05, 0.012, 0.07, STEEL, METAL); d('sphere', trs(0, 0, 0, 0, 0, 0, 0.09, 0.09, 0.022), C, GLOSS); d('torus', trs(0, 0, -0.012, 0, Q90, 0, 0.082, 0.05, 0.082), STEEL, METAL); d('cyl', trs(0, 0, -0.022, 0, Q90, 0, 0.078, 0.004, 0.078), shadeOf(C, 0.75), METAL); for (const r of [0.055, 0.03]) d('torus', trs(0, 0, -0.024, 0, Q90, 0, r, 0.012, r), shadeOf(C, 0.5), METAL); k.row(3, i => { const a = i * 2.1 + 0.5; d('capsule', between([Math.cos(a) * 0.07, Math.sin(a) * 0.07, -0.02], [0, 0, -0.095], 0.0028), COAL, METAL); }); d('sphere', trs(0, 0, -0.098, 0, 0, 0, 0.0095), X, on ? 1 : 0.2);
      k.both(s => { k.link([s * 0.05, 0, 0], [s * 0.075, 0, 0], 0.006, STEEL, METAL); k.box(s * 0.13, 0, 0, 0.11, 0.006, 0.17, COAL, METAL); k.row(4, i => k.row(3, j => k.box(s * (0.09 + i * 0.026), 0.0035, -0.053 + j * 0.053, 0.023, 0.004, 0.049, [0.06, 0.13, 0.42], GLOSS))); }); k.box(0, 0.045, 0.09, 0.07, 0.045, 0.008, COAL, METAL, -0.35); k.box(0, 0.046, 0.0945, 0.06, 0.036, 0.003, [0.04, 0.16, 0.08], 0.6, -0.35); k.put('torus', trs(0, 0.046, 0.097, 0, Q90 - 0.35, 0, 0.012, 0.006, 0.012), [0.4, 1, 0.5], 1); k.ball(Math.sin(clock) * 0.018, 0.05, 0.098, 0.0022, X, 1);
    },
    lucky(k) {
      const COL = [[0.26, 0.52, 0.96], [0.92, 0.26, 0.21], [0.98, 0.74, 0.02], [0.2, 0.66, 0.33]], C = COL[0], spin = clock * 2; k.grip(0.13, -0.09, [0.95, 0.95, 0.96], GLOSS); k.trigger(0.075, -0.052, BRASS); k.box(0, 0.002, 0.03, 0.095, 0.1, 0.23, C, GLOSS); k.box(0, 0.056, 0.03, 0.08, 0.02, 0.2, [0.95, 0.95, 0.96], GLOSS); k.wedge(0, 0.0, 0.18, 0.085, 0.09, 0.07, C, GLOSS); for (const z of [-0.08, 0.14]) k.box(0, 0.002, z, 0.1, 0.105, 0.01, BRASS, METAL);
      // A fruit machine on the side you can see
      k.box(-0.048, 0.008, 0.03, 0.006, 0.05, 0.14, BRASS, METAL); k.row(3, i => { const z = 0.075 - i * 0.045; k.box(-0.051, 0.008, z, 0.004, 0.04, 0.038, [0.97, 0.97, 0.94]); const n = Math.floor(clock * (2 + i) + i) % 4, off = (clock * (2 + i) + i) % 1; k.put(['sphere', 'soft', 'spike', 'torus'][n], trs(-0.0535, 0.008 + (off - 0.5) * 0.014, z, 0, 0, n === 3 ? Q90 : 0, 0.0035, 0.011, 0.011), COL[n], 0.3); }); k.link([-0.05, 0.02, -0.06], [-0.07, 0.07 + Math.sin(clock * 2) * 0.01, -0.06], 0.005, STEEL, METAL); k.ball(-0.071, 0.078 + Math.sin(clock * 2) * 0.01, -0.06, 0.013, COL[1], GLOSS);
      k.rod(0, 0.012, -0.12, 0.05, 0.06, BRASS, METAL); k.row(6, i => { const a = spin + i / 6 * TAU, x = Math.cos(a) * 0.052, y = 0.012 + Math.sin(a) * 0.052; k.rod(x, y, -0.24, 0.0225, 0.2, COL[i % 4], GLOSS); k.rod(x, y, -0.345, 0.0235, 0.022, BRASS, METAL, 'tube'); k.rod(x, y, -0.343, 0.016, 0.02, VOID); }); k.rod(0, 0.012, -0.25, 0.03, 0.22, STEEL, METAL); k.put('spike', trs(0, 0.012, -0.38, 0, -Q90, 0, 0.03, 0.05, 0.03), BRASS, METAL); k.row(8, i => k.ball(-0.04 + (i % 4) * 0.027, 0.068, 0.1 - Math.floor(i / 4) * 0.13, 0.0055, COL[i % 4], (Math.floor(clock * 6) + i) % 3 ? 0.15 : 1));
    }
  };
  // Any weapon, pointing along -z. o.tier picks its camo, o.work is the bolt being worked, o.turn the minigun's barrels; magazine: 'only' or 'off'
  const kept = new Map(), LIVELY = {}, LOOSE = ['work', 'kick', 'lift', 'pull', 'pump', 'charge', 'slide', 'open', 'swing', 'whirl', 'turn'];
  function drawGun(M, id, L, o = {}) {
    const lively = LIVELY[id] ??= /\bclock\b/.test(`${GUNS[id]}${MAGS[id]}`);
    if (lively || LOOSE.some(k => o[k])) { drawParts(M, id, L, o); return; }
    const key = `${id} ${o.tier ?? 1} ${o.magazine || ''} ${o.ammo} ${id === 'bolt' ? W.stock : ''}`; let list = kept.get(key);
    if (!list) {
      list = []; const S = m => Math.max(hypot(m[0], m[1], m[2]), hypot(m[4], m[5], m[6]), hypot(m[8], m[9], m[10]));
      drawParts(trs(0, 0, 0), id, new Proxy({}, { get: (_, mesh) => ({ add: (m, r, g, b, e) => list.push({ mesh, m, r, g, b, e, size: S(m) }) }) }), o); list.sort((a, b) => b.size - a.size); if (kept.size > 300) kept.clear(); kept.set(key, list);
    }
    const E = Batch.eye, least = L === R.hands || !E ? 0 : hypot(M[12] - E[0], M[13] - E[1], M[14] - E[2]) * 0.0018 / hypot(M[0], M[1], M[2]);       // biggest first, stopping at what's too small to see from here
    for (const q of list) { if (q.size < least) break; L[q.mesh].add(mul(M, q.m), q.r, q.g, q.b, q.e); }
  }
  function drawParts(M, id, L, o) {
    const k = toolkit(M, L, CAMOS[o.tier ?? 1]), full = { work: 0, kick: 0, lift: 0, pull: 0, pump: 0, charge: 0, slide: 0, open: 0, swing: 0, ...o };
    if (o.magazine !== 'only') GUNS[id](k, full);
    if (o.magazine !== 'off' && MAGS[id]) MAGS[id](k, full);
  }
  function drawThrown(M, id, L, G) {
    if (id === 'saber') { drawSaber(M, L, G); return; }
    const k = toolkit(M, L), Q = Q90;
    if (id === 'axe') {
      const ASH = [0.5, 0.31, 0.16], BLUE = [0.68, 0.76, 0.86]; k.post(0, 0.3, 0, 0.0175, 0.74, ASH, WOOD, 'capsule'); k.ball(0, -0.07, 0, 0.022, ASH, WOOD, 0.017); k.row(9, i => k.put('torus', trs(0, -0.035 + i * 0.022, 0, 0, 0.12, 0, 0.0165, 0.03, 0.0165), [0.28, 0.12, 0.07], GRIPPY)); k.hoop(0, -0.1, 0, 0.018, [0.28, 0.12, 0.07], 0, 0.5);
      k.box(0, 0.6, 0, 0.044, 0.09, 0.062, GUNMETAL, METAL); k.post(0, 0.655, 0, 0.02, 0.02, ASH, WOOD); k.box(0, 0.6, -0.085, 0.03, 0.1, 0.12, GUNMETAL, METAL); k.box(0, 0.6, -0.17, 0.02, 0.17, 0.08, BLUE, METAL); k.box(0, 0.6, -0.215, 0.009, 0.23, 0.045, [0.88, 0.93, 1], METAL); k.box(0, 0.6, -0.241, 0.003, 0.24, 0.012, [0.97, 0.99, 1], GLOSS); k.both(s => { k.box(0, 0.6 + s * 0.1, -0.19, 0.012, 0.05, 0.06, BLUE, METAL, s * 0.5); k.pin(s * 0.0225, 0.62, 0, 0.007, 0.004, STEEL, METAL, 'hex'); k.pin(s * 0.0225, 0.58, 0, 0.007, 0.004, STEEL, METAL, 'hex'); k.put('torus', trs(s * 0.0155, 0.6, -0.09, 0, 0, Q, 0.022, 0.02, 0.022), [0.45, 0.75, 1], 0.4); });
      k.put('spike', trs(0, 0.6, 0.1, 0, Q, 0, 0.026, 0.15, 0.026), GUNMETAL, METAL); k.put('spike', trs(0, 0.592, 0.19, 0, Q + 0.12, 0, 0.0135, 0.1, 0.0135), STEEL, METAL); k.row(5, i => k.put('cone', trs((i % 2 - 0.5) * 0.02, 0.53 - (i % 3) * 0.004, -0.05 - i * 0.035, 0, Math.PI, 0, 0.006, 0.045 + (i * 7 % 4) * 0.012, 0.006), [0.8, 0.94, 1], 0.2));
    } else if (id === 'katana') {                         // the edge leads (-z) and the blade sweeps back
      const WRAP = [0.1, 0.1, 0.13], SKIN = [0.86, 0.84, 0.76], RED = [0.6, 0.07, 0.09], EDGE = [0.95, 0.97, 1], N = 16, len = 0.78, bend = t => 0.1 * t * t;
      k.put('capsule', trs(0, -0.01, 0, 0, 0, 0, 0.0145, 0.27, 0.019), SKIN, 0); k.row(9, i => { for (const s of [-1, 1]) k.put('torus', trs(0, -0.115 + i * 0.026, 0, 0, s * 0.42, 0, 0.0155, 0.026, 0.0205), i % 2 ? WRAP : shadeOf(WRAP, 1.5), GRIPPY); });
      k.post(0, -0.146, 0, 0.0175, 0.018, BRASS, METAL); k.post(0, 0.112, 0, 0.0175, 0.014, BRASS, METAL); k.put('cyl', trs(0, 0.127, 0, 0, 0, 0, 0.041, 0.0085, 0.046), COAL, METAL); k.put('torus', trs(0, 0.127, 0, 0, 0, 0, 0.041, 0.05, 0.046), BRASS, METAL); k.put('soft', trs(0, 0.148, -0.001, 0, 0, 0, 0.0125, 0.036, 0.036), BRASS, METAL);
      for (let i = 0; i < N; i++) { const t = (i + 0.5) / N, y = 0.155 + len * t, a = Math.atan(0.2 * t / len), w = 0.031 * (1 - t * 0.22), h = len / N * 1.12; k.put('box', trs(0, y, bend(t), 0, a, 0, 0.0085 * (1 - t * 0.3), h, w), [0.6, 0.64, 0.7], METAL); k.put('box', trs(0, y, bend(t) - w * 0.44, 0, a, 0, 0.0035, h, w * 0.42), EDGE, GLOSS); if (i < N - 3) k.put('box', trs(0, y, bend(t) + w * 0.24, 0, a, 0, 0.0092, h, 0.004), [0.3, 0.32, 0.36], METAL); }
      for (let i = 0; i < 8; i++) { const v = (i + 0.5) / 8, w = 0.0242 * Math.sqrt(1 - v * v), y = 0.155 + len + v * 0.05, z = bend(1 + v * 0.064) + (0.0242 - w) / 2; k.put('box', trs(0, y, z, 0, 0.25, 0, 0.006 * (1 - v * 0.5), 0.0078, w), [0.6, 0.64, 0.7], METAL); k.put('box', trs(0, y, z - w * 0.44, 0, 0.25, 0, 0.0035 * (1 - v * 0.4), 0.0078, w * 0.42), EDGE, GLOSS); }        // the edge curves up to the point
      k.link([0.012, -0.142, 0.01], [0.022, -0.2, 0.034], 0.0035, RED); k.link([0.012, -0.142, 0.01], [0.004, -0.215, 0.026], 0.0035, RED); k.ball(0.022, -0.206, 0.034, 0.0075, RED, 0, 0.016); k.ball(0.004, -0.221, 0.026, 0.0075, RED, 0, 0.016);      // a cord and tassels
    } else {                                               // a baseball bat with nails and barbed wire
      const ASH = [0.72, 0.5, 0.28], TAPE = [0.1, 0.1, 0.12], RUST = [0.45, 0.3, 0.22], at = (y, a, l, c = STEEL) => k.put('cyl', mul(trs(0, y, 0, a), trs(0, 0, 0.036 + l / 2, 0, Q, 0, 0.0036, l, 0.0036)), c, METAL);
      k.post(0, 0.12, 0, 0.0155, 0.5, ASH, WOOD, 'capsule'); k.ball(0, 0.34, 0, 0.0265, ASH, WOOD, 0.24); k.ball(0, 0.56, 0, 0.0405, ASH, WOOD, 0.24); k.post(0, 0.67, 0, 0.0385, 0.25, ASH, WOOD); k.ball(0, 0.795, 0, 0.0385, ASH, WOOD, 0.021); k.ball(0, -0.135, 0, 0.026, ASH, WOOD, 0.014);
      k.row(12, i => k.put('torus', trs(0, -0.105 + i * 0.019, 0, 0, 0.16, 0, 0.0165, 0.03, 0.0165), TAPE, GRIPPY)); k.post(0, 0.45, 0, 0.0388, 0.012, [0.7, 0.1, 0.1], 0); k.post(0, 0.47, 0, 0.0398, 0.006, [0.92, 0.9, 0.84], 0);
      k.row(11, i => { const y = 0.52 + (i % 4) * 0.078 + (i % 3) * 0.012, a = i * 2.4; at(y, a, 0.05, i % 3 ? STEEL : RUST); k.put('spike', mul(trs(0, y, 0, a), trs(0, 0, 0.096, 0, Q, 0, 0.0036, 0.03, 0.0036)), [0.85, 0.87, 0.9], METAL); if (i % 2) k.put('cyl', mul(trs(0, y, 0, a), trs(0, 0, -0.041, 0, Q, 0, 0.009, 0.004, 0.009)), RUST, METAL); });
      k.row(5, i => { const y = 0.55 + i * 0.058, m = trs(0, y, 0, i, i % 2 ? 0.3 : -0.26, 0, 0.0455, 0.018, 0.0455); k.put('torus', m, RUST, METAL); for (let j = 0; j < 5; j++) { const a = j / 5 * TAU + i; k.put('box', mul(trs(0, y, 0, i, i % 2 ? 0.3 : -0.26, 0), trs(Math.cos(a) * 0.0455, 0, Math.sin(a) * 0.0455, a, 0.8, 0.6, 0.003, 0.028, 0.003)), STEEL, METAL); } });
    }
  }

  function drawSaber(M, L, G) {
    const k = toolkit(M, L), CHROME = [0.68, 0.71, 0.77], BLADE = W.saber.map(v => 0.82 + v * 0.18);
    k.post(0, 0, 0, 0.0185, 0.25, CHROME, METAL); k.post(0, -0.128, 0, 0.0225, 0.022, COAL, METAL); k.post(0, -0.143, 0, 0.0165, 0.012, CHROME, METAL); k.put('torus', trs(0, -0.158, 0, 0, Q90, 0, 0.0115, 0.012, 0.0115), CHROME, METAL);
    k.row(7, i => { const a = i / 7 * TAU; k.put('soft', trs(Math.cos(a) * 0.0195, -0.062, Math.sin(a) * 0.0195, -a, 0, 0, 0.0085, 0.1, 0.0095), RUBBER, GRIPPY); }); for (const y of [-0.112, -0.008, 0.055]) k.post(0, y, 0, 0.0222, 0.008, BRASS, METAL);
    k.put('soft', trs(0, 0.028, 0.02, 0, 0, 0, 0.018, 0.045, 0.014), COAL, METAL); k.put('sphere', trs(0, 0.04, 0.0285, 0, 0, 0, 0.0055), [0.9, 0.1, 0.08], 0.7); k.put('sphere', trs(0, 0.024, 0.0285, 0, 0, 0, 0.004), W.saber, 1); k.row(3, i => k.put('soft', trs(-0.0195, 0.014 + i * 0.012, 0, 0, 0, 0, 0.003, 0.006, 0.014), W.saber, 0.8));
    k.post(0, 0.085, 0, 0.0225, 0.045, CHROME, METAL); k.row(3, i => k.post(0, 0.073 + i * 0.012, 0, 0.0238, 0.0035, COAL, METAL)); k.put('tube', trs(0, 0.12, 0, 0, 0, 0, 0.0245, 0.03, 0.0245), CHROME, METAL); k.row(4, i => { const a = i / 4 * TAU; k.put('wedge', trs(Math.cos(a) * 0.0235, 0.135, Math.sin(a) * 0.0235, -a + Q90, 0, 0, 0.012, 0.03, 0.008), BRASS, METAL); });
    k.post(0, 0.61, 0, 0.0135, 0.96, BLADE, 1, 'capsule');
    const put = (l, mesh, m, ...c) => l[mesh].add(mul(M, m), ...c);
    for (const [r, a] of [[0.03, 0.75], [0.055, 0.35], [0.1, 0.16]]) put(G, 'sphere', trs(0, 0.6, 0, 0, 0, 0, r, 0.53 + r * 0.6, r), ...W.saber, a);
  }

  // A gloved hand round a handle that stands along y and is r thick. s: 1 for the right hand, -1 for the left. elbow: where the sleeve goes
  const GLOVE = [0.74, 0.03, 0.035], PALM = [0.2, 0.13, 0.1], SLEEVE = [0.13, 0.22, 0.39];
  function drawFist(M, L, s, r, elbow, trigger) {
    const k = toolkit(M, L), f = 0.0108;
    // Each bone runs on a little past the joint, so they overlap and the knuckles need nothing extra
    const bone = (a, b, w) => { const l = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1, d = b.map((v, i) => (v - a[i]) / l * w * 0.8); k.link(a.map((v, i) => v - d[i]), b.map((v, i) => v + d[i]), w, GLOVE, 0, 'finger'); };
    k.ball(s * (r + 0.01), 0, 0.012, 0.02, GLOVE, 0, 0.045, 0.036); k.box(s * (r * 0.6), 0.002, r + 0.012, 0.04, 0.078, 0.03, GLOVE);
    k.row(4, i => {
      const y = 0.032 - i * 0.0215, w = f * (i === 3 ? 0.88 : 1), far = r + w;
      const P = trigger && !i ? [[s * (r + 0.012), y + 0.006, -0.004], [s * (r + 0.01), y + 0.008, -0.036], [s * 0.012, y + 0.008, -0.058], [s * -0.004, y + 0.007, -0.052]] : [[s * far, y, 0.002], [s * (far - 0.003), y - 0.001, -far], [s * -(r - 0.004), y - 0.003, -far - 0.002], [s * -far, y - 0.004, 0.006]];
      for (let j = 1; j < 4; j++) bone(P[j - 1], P[j], w * (1.06 - j * 0.04));
    });
    const T = [[s * 0.006, 0.036, r + 0.024], [s * -(r + 0.007), 0.047, 0.014], [s * -(r + 0.01), 0.044, -0.022]]; bone(T[0], T[1], 0.0135); bone(T[1], T[2], 0.0125);
    const w0 = [s * (r * 0.5 + 0.006), -0.012, r + 0.026], at = t => w0.map((v, i) => lerp(v, elbow[i], t)), ring = (t, rad, c, e, thick = 1) => { const a = at(t), b = at(t + 0.02); k.put('torus', mul(between(a, b, 1), trs(0, 0, 0, 0, 0, 0, rad, rad * thick, rad)), c, e); };
    k.link(at(-0.06), at(0.24), 0.034, GLOVE, 0, 'cyl');
    k.link(at(0.22), at(1.1), 0.047, SLEEVE, 0, 'cyl'); ring(0.23, 0.044, shadeOf(SLEEVE, 0.6), GRIPPY, 1.1); for (const t of [0.4, 0.58, 0.77, 0.96]) ring(t, 0.0465, shadeOf(SLEEVE, 1.25), 0, 1.3); ring(0.31, 0.0475, [0.95, 0.8, 0.25], 0.15, 0.5);
    if (s < 0) { const m = between(at(0.13), at(0.17), 1), q = (mesh, t, c, e) => k.put(mesh, mul(m, t), c, e); q('cyl', trs(0, 0, 0, 0, 0, 0, 0.0365, 0.017, 0.0365), PALM, GRIPPY); const F = trs(-0.0385, 0, -0.004, 0, 0, Q90), g = (mesh, t, c, e) => q(mesh, mul(F, t), c, e); g('cyl', trs(0, 0, 0, 0, 0, 0, 0.0185, 0.011, 0.0185), BRASS, METAL); g('cyl', trs(0, 0.0055, 0, 0, 0, 0, 0.0155, 0.003, 0.0155), [0.04, 0.06, 0.1], GLOSS); g('soft', trs(0, 0.008, 0, clock * 0.5, 0, 0, 0.0015, 0.0015, 0.024), [1, 0.95, 0.8], 0.8); g('soft', trs(0, 0.008, 0, clock * 0.05, 0, 0, 0.002, 0.0015, 0.016), [1, 0.95, 0.8], 0.8); }          // a watch
  }

  // Where the gun, its parts and your hands are, part way through (0 to 1) a reload or between two shots.
  // pose: [x, y, z, yaw, pitch, roll] of gun and hands together. turn, flip, roll: the gun alone, spinning about its grip.
  const IDLE = { pose: [0, 0, 0, 0, 0, 0], turn: 0, flip: 0, roll: 0, part: { pump: 0 }, left: 1, right: 0 };
  const span = (p, a, b) => { const k = clamp((p - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }, there = (p, a, b, c, d) => span(p, a, b) * (1 - span(p, c, d));
  const along = (p, rows) => { let i = 1; while (i < rows.length - 1 && p > rows[i][0]) i++; const [a, ...u] = rows[i - 1], [b, ...v] = rows[i], k = span(p, a, b); return u.map((q, j) => lerp(q, v[j], k)); };
  function handle(S, id, p) {
    const H = HANDLING[id], way = gun.flair || 1, more = gun.extra > 1, h = { ...IDLE, part: { pump: 0 } };
    if (H.how === 'clip' && !slot().ammo) h.part.charge = 1;       // stays open once it's empty
    const finish = (a, b, times = 1) => {                  // the flourish. Long guns go out at arm's length to clear your nose
      const f = span(p, a, b), out = Math.sin(clamp((p - a) / (b - a), 0, 1) * Math.PI);
      if (H.end === 'roll') { h.roll = TAU * f * way; h.pose = h.pose.map((v, i) => v + out * [-0.02, 0.05, -0.05, 0.12 * way, 0.12, 0][i]); }
      else if (H.end === 'flip') { h.flip = TAU * f * times; h.pose = h.pose.map((v, i) => v + out * [0.02, 0.07, -S.tip * 0.72, 0, 0.1, 0.2 * way][i]); }
      else if (H.end === 'turn') { h.turn = TAU * f * way; h.pose = h.pose.map((v, i) => v + out * [0.02, 0.14, -S.tip * 0.7, 0, 0.12, 0.25][i]); }
      else { h.part.whirl = TAU * 3 * f; h.pose = h.pose.map((v, i) => v + out * [0, 0.03 + Math.sin(p * 90) * 0.004, 0.02, 0, 0.22, 0.12][i]); }
    };
    if (gun.reload > 0 && H.how === 'shells') {            // rolled on its side, shells thumbed in one by one, then flipped round to rack it
      const T = gun.reloadFor, t = p * T, n = Math.round((T - LEAD - TAIL) / EACH), u = (t - LEAD) / EACH, i = Math.floor(u), q = u - i, on = t > LEAD * 0.4 && u < n, tail = (t - T + TAIL) / TAIL, side = there(t, 0, LEAD, T - TAIL * 1.1, T - TAIL * 0.7);
      const push = on && u > 0 ? Math.sin(clamp((q - 0.4) / 0.5, 0, 1) * Math.PI) : 0; h.pose = [-0.07 * side, 0.09 * side + push * 0.008, 0.02 * side - push * 0.012, 0.3 * side, 0.2 * side, -1.35 * side]; h.left = Math.max(1 - span(t, 0, LEAD * 0.6), span(tail, 0.8, 1));
      if (on) h.feed = { k: span(t, LEAD * 0.4, LEAD), gone: u > 0 && q > 0.78, to: trs(0, -0.05 - 0.09 * (u > 0 ? 1 - there(q, 0, 0.4, 0.8, 1) : 1), 0.05 - 0.05 * push), grip: trs(0, -0.035, 0.02, 0, 0.3), draw: k => { k.rod(0, 0, -0.04, 0.0125, 0.05, [0.78, 0.1, 0.07], GLOSS); k.rod(0, 0, -0.012, 0.0132, 0.012, BRASS, METAL); } };
      if (tail > 0) { p = tail; finish(0.12, 0.88); h.part.pump = there(tail, 0.2, 0.42, 0.62, 0.84); }
    } else if (gun.reload > 0 && H.how === 'break') {      // snapped open, empties over the shoulder, two in, flicked shut
      h.pose = along(p, [[0, 0, 0, 0, 0, 0, 0], [0.16, -0.06, 0.05, 0.03, 0.3, 0.42, -0.22], [0.24, -0.06, 0.035, 0.05, 0.3, 0.3, -0.25], [0.6, -0.07, 0.04, 0.03, 0.32, 0.34, -0.3], [0.69, -0.03, 0.09, 0, 0.1, -0.1, 0.1], [0.76, 0, 0, 0, 0, 0, 0], [1, 0, 0, 0, 0, 0, 0]]);
      h.part.open = there(p, 0.08, 0.2, 0.61, 0.7); h.left = Math.max(1 - span(p, 0.05, 0.2), span(p, 0.9, 1));
      const hinge = mul(trs(0, -0.022, -0.05, 0, -0.72 * h.part.open), trs(0, 0.022, 0.05)); if (p > 0.22 && p < 0.64) h.feed = { k: there(p, 0.24, 0.42, 0.56, 0.64), gone: p > 0.55, to: mul(hinge, trs(0, 0.014, 0.09 - 0.1 * span(p, 0.42, 0.54))), grip: trs(0, -0.03, 0.045, 0, 0.5), draw: k => k.both(s => { k.rod(s * 0.02, 0, -0.025, 0.0145, 0.055, [0.78, 0.1, 0.07], GLOSS); k.rod(s * 0.02, 0, 0.006, 0.0155, 0.012, BRASS, METAL); }) };
      finish(0.72, 1);
    } else if (gun.reload > 0 && H.how === 'wheel') {      // cylinder out, muzzle up to tip out the brass, speedloader in, spun and flicked shut
      h.pose = along(p, [[0, 0, 0, 0, 0, 0, 0], [0.12, -0.08, 0.06, -0.04, 0.1, 0.5, -0.3], [0.24, -0.1, 0.09, -0.03, 0.15, 1.05, -0.35], [0.3, -0.1, 0.12, -0.03, 0.15, 1.1, -0.35], [0.42, -0.1, 0.06, 0, 0.35, 0.1, 0.35], [0.6, -0.1, 0.06, 0, 0.35, 0.12, 0.4], [0.68, -0.02, 0.07, -0.04, -0.1, 0.15, -0.45], [0.76, 0, 0, 0, 0, 0, 0], [1, 0, 0, 0, 0, 0, 0]]);
      h.part.swing = there(p, 0.08, 0.17, 0.61, 0.68); h.part.whirl = TAU * 4 * span(p, 0.53, 0.95); h.ammo = p < 0.25 ? slot().ammo : p < 0.5 ? 0 : null;
      if (p > 0.26 && p < 0.6) h.feed = { k: there(p, 0.28, 0.42, 0.53, 0.6), gone: false, to: trs(-0.055, -0.022, 0.12 - 0.06 * span(p, 0.42, 0.5)), grip: trs(-0.01, 0, 0.055, 0, 0.9), draw: k => { k.rod(0, 0, 0.045, 0.024, 0.022, COAL, METAL); k.rod(0, 0, 0.065, 0.01, 0.02, STEEL, METAL, 'hex'); if (p < 0.5) k.row(6, i => { const a = i / 6 * TAU; k.rod(Math.cos(a) * 0.019, Math.sin(a) * 0.019, 0.015, 0.0075, 0.05, BRASS, METAL); }); } };
      finish(0.7, 1, more ? 2 : 1);
    } else if (gun.reload > 0 && H.how === 'clip') {       // rod back, a clip of eight pressed in from above, and mind your thumb
      h.pose = along(p, [[0, 0, 0, 0, 0, 0, 0], [0.14, -0.07, 0.06, 0.06, 0.22, 0.16, 0.42], [0.4, -0.08, 0.065, 0.06, 0.24, 0.14, 0.46], [0.47, -0.08, 0.045, 0.06, 0.24, 0.09, 0.46], [0.56, -0.07, 0.06, 0.05, 0.2, 0.16, 0.36], [0.6, -0.06, 0.055, 0.03, 0.18, 0.1, 0.3], [0.7, 0, 0, 0, 0, 0, 0], [1, 0, 0, 0, 0, 0, 0]]);
      const back = gun.dry ? 1 : span(p, 0.1, 0.16); h.part.charge = back * (1 - span(p, 0.55, 0.585)); h.ammo = p > 0.46 ? null : gun.dry || p > 0.17 ? 0 : undefined; h.left = Math.max(1 - span(p, 0.06, 0.2), span(p, 0.9, 1));
      if (!gun.dry) { h.right = there(p, 0.02, 0.09, 0.17, 0.26); h.knob = [0.045, 0.026, 0.005 + h.part.charge * 0.075]; }
      if (p > 0.18 && p < 0.62) h.feed = { k: there(p, 0.2, 0.36, 0.52, 0.62), gone: p > 0.47, to: trs(0, 0.13 - 0.095 * span(p, 0.38, 0.46) + 0.05 * span(p, 0.48, 0.54), -0.025), grip: trs(-0.036, 0.012, 0.004, -0.85, 0.1), draw: k => { k.row(8, i => { const x = (i % 2 - 0.5) * 0.0105, y = -0.014 + (i >> 1) * 0.0085 + i % 2 * 0.004; k.rod(x, y, 0, 0.0048, 0.055, BRASS, METAL); k.put('cone', trs(x, y, -0.036, 0, -Q90, 0, 0.0042, 0.018, 0.0042), COPPER, METAL); }); k.both(s => k.box(s * 0.0115, -0.001, 0.012, 0.0025, 0.034, 0.034, STEEL, METAL)); k.box(0, -0.001, 0.0285, 0.024, 0.034, 0.0025, STEEL, METAL); } };
      finish(0.64, 1);
    } else if (gun.reload > 0 && H.how === 'front') {      // a rocket down the front, a slap to seat it, and round it goes
      h.pose = along(p, [[0, 0, 0, 0, 0, 0, 0], [0.2, -0.04, 0.0, 0.2, 0.42, 0.34, -0.2], [0.42, -0.04, 0.0, 0.2, 0.42, 0.32, -0.2], [0.47, -0.04, 0.01, 0.24, 0.42, 0.36, -0.2], [0.58, -0.02, 0.05, 0.1, 0.2, 0.2, 0], [0.62, -0.02, 0.02, 0.08, 0.15, 0.1, 0], [0.7, 0, 0, 0, 0, 0, 0], [1, 0, 0, 0, 0, 0, 0]]);
      h.ammo = p < 0.45 ? 0 : null; h.left = Math.max(1 - span(p, 0, 0.12), span(p, 0.92, 1));
      if (p > 0.08 && p < 0.58) h.feed = { k: there(p, 0.1, 0.3, 0.48, 0.58), gone: p > 0.45, to: trs(0, 0.022, -0.72 - 0.16 * (1 - span(p, 0.3, 0.44))), grip: trs(0, -0.045, 0.02, 0, 0.2), draw: k => { k.put('cone', trs(0, 0, 0, 0, -Q90, 0, 0.042, 0.13, 0.042), [0.8, 0.2, 0.15], GLOSS); k.rod(0, 0, 0.09, 0.0425, 0.06, [0.9, 0.85, 0.7], GLOSS); k.rod(0, 0, 0.18, 0.022, 0.14, STEEL, METAL); k.rod(0, 0, -0.067, 0.006, 0.016, BRASS, METAL); } };
      finish(0.64, 1);
    } else if (gun.reload > 0) {                           // everything with a magazine: whip the old one out, slap a new one in, rack it if it ran dry
      const small = S.cls === 'Pistol', heavy = id === 'minigun' ? 0.45 : 1, z = small ? -0.03 : 0.04;
      h.pose = along(p, [[0, 0, 0, 0, 0, 0, 0], [0.11, -0.03, 0.05, z, 0.2, 0.3, -0.5], [0.18, -0.06, 0.08, z, 0.32, 0.36, 0.42], [0.32, -0.07, 0.06, z, 0.3, 0.3, -0.42], [0.48, -0.07, 0.05, z, 0.3, 0.28, -0.42], [0.54, -0.06, 0.085, z, 0.28, 0.4, -0.38], [0.6, -0.05, 0.05, z, 0.2, 0.2, -0.3], [0.7, -0.03, 0.04, z + 0.02, 0.1, 0.16, 0.1], [0.78, 0, 0, 0, 0, 0, 0], [1, 0, 0, 0, 0, 0, 0]]).map((v, i) => v * heavy + (i === 1 ? there(p, 0.02, 0.14, 0.64, 0.78) * (small ? 0.13 : S.tip < 0.6 ? 0.06 : 0.02) : 0));       // held up where you can see it
      h.off = p > 0.14 && p < 0.5; if (h.off && p < 0.46) h.old = (p - 0.14) / 0.32; h.left = Math.max(1 - span(p, 0.04, 0.16), span(p, 0.9, 1)); h.ammo = p > 0.5 ? null : gun.dry ? 0 : undefined;
      if (p > 0.2 && p < 0.6) h.mag = { k: span(p, 0.22, 0.42), seat: span(p, 0.42, 0.5), spin: more ? span(p, 0.24, 0.42) : 0 }; if (h.mag && p > 0.52) h.mag.seat = 1 - span(p, 0.52, 0.56) * 0.6 * (1 - span(p, 0.56, 0.6));
      if (gun.dry && H.how === 'bolt') { const fwd = 1 - span(p, 0.62, 0.69); h.part.pull = fwd; h.part.lift = 1 - span(p, 0.69, 0.75); h.right = there(p, 0.5, 0.6, 0.75, 0.84); h.knob = boltKnob(h.part.lift, fwd).tip; h.left = Math.max(h.left, span(p, 0.6, 0.66) * (1 - span(p, 0.74, 0.78))); }
      if (gun.dry && H.pull && p >= 0.56 && p < 0.8) { h.mag = null; h.part.charge = there(p, 0.61, 0.67, 0.68, 0.71); h.pull = [H.pull[0], H.pull[1], H.pull[2] + h.part.charge * 0.07]; h.reach = there(p, 0.54, 0.6, 0.72, 0.8); }
      if (gun.dry && H.how === 'pistol') h.part.slide = 1 - span(p, 0.61, 0.64);
      if (H.whirl) h.part.whirl = TAU * 2 * span(p, 0.52, 0.9);
      finish(H.how === 'pistol' ? 0.68 : 0.74, 1, 1);
    } else if (gun.bolt > 0 && S.rate > 0.4) {             // between shots
      p = 1 - gun.bolt / S.rate;
      if (H.how === 'bolt') {                              // up, back, forward, down. The last round leaves it open for the reload
        const shut = slot().ammo > 0, lean = there(p, 0.1, 0.3, 0.74, 0.95), yank = there(p, 0.36, 0.48, 0.55, 0.68); h.part.lift = span(p, 0.25, 0.35) * (shut ? 1 - span(p, 0.69, 0.76) : 1); h.part.pull = span(p, 0.35, 0.47) * (shut ? 1 - span(p, 0.55, 0.68) : 1);
        h.pose = [-0.05 * lean, 0.045 * lean, 0.02 * lean + yank * 0.03, 0.14 * lean, 0.1 * lean + yank * 0.09, 0.42 * lean - yank * 0.1]; h.right = there(p, 0.08, 0.24, 0.76, 0.95); h.knob = boltKnob(h.part.lift, h.part.pull).tip; if (more && shut) finish(0.74, 1);
      } else if (id === 'pump') {
        h.part.pump = there(p, 0.22, 0.38, 0.5, 0.66); if (more) { h.left = 1 - there(p, 0.08, 0.18, 0.8, 0.98); finish(0.14, 0.86); }        // one-handed, now and then
        else { const b = h.part.pump, jolt = there(p, 0.6, 0.68, 0.7, 0.9); h.pose = [-0.03 * b, 0.05 * b - jolt * 0.012, 0.05 * b - jolt * 0.02, 0.1 * b, 0.3 * b - jolt * 0.05, (0.3 * b - jolt * 0.06) * way]; }
      } else if (id === 'rail') { const b = there(p, 0.1, 0.22, 0.5, 0.66); h.part.charge = there(p, 0.22, 0.32, 0.38, 0.44); h.pose = [-0.03 * b, 0.05 * b, 0.02 * b, 0.12 * b, 0.22 * b, -0.35 * b]; if (p < 0.6) { h.pull = [H.pull[0], H.pull[1], H.pull[2] + h.part.charge * 0.08]; h.reach = there(p, 0.05, 0.2, 0.46, 0.6); } else h.left = span(p, 0.9, 1); if (p < 0.05) h.pull = null; finish(0.62, 0.95); }
      else if (id === 'revolver') { h.part.work = there(p, 0.35, 0.65, 0.85, 1); const b = there(p, 0, 0.12, 0.3, 0.8); h.pose = [0, 0.03 * b, 0.03 * b, 0, 0.4 * b, 0.12 * b * way]; }
      else if (id === 'grenade') h.part.whirl = TAU / 6 * (span(p, 0.2, 0.7) - 1);
    }
    return h;
  }
  function drawHands(cam, H, G) {
    const s = gun.scope, ease = s * s * (3 - 2 * s), v = hypot(me.vx, me.vz), bob = me.ground ? Math.min(1, v / 6) * (1 - ease) : 0;
    const bx = Math.sin(me.step * Math.PI) * 0.012 * bob, by = -Math.abs(Math.cos(me.step * Math.PI)) * 0.014 * bob;
    const S = spec(), id = slot().id;
    const p = gun.reload > 0 ? 1 - gun.reload / gun.reloadFor : gun.show > 0 ? 1 - gun.show / SHOW : 0, busy = me.climb ? Math.sin(Math.min(1, me.climb.t / me.climb.time) * Math.PI) ** 0.7 : 0, dip = gun.draw / 0.28 + busy * 0.45, loose = 1 - ease;
    if (me.cig > 0 && !scoped()) {                          // hanging out of the corner of your mouth
      const len = 0.03 + 0.05 * me.cig / 14, C = mul(cam, trs(-0.035, -0.112 + by * 0.4, -0.17, 0.22, 0.12, 0)), at = (m, z, rad, l, c, e) => H.cyl.add(mul(C, m(trs(0, 0, z, 0, Math.PI / 2, 0, rad, l, rad))), ...c, e), same = m => m;
      at(same, 0, 0.0052, 0.03, [0.93, 0.6, 0.3], 0.1); at(same, -0.015 - len / 2, 0.005, len, [0.97, 0.97, 0.95], 0.15);
      const drag = 0.6 + 0.4 * Math.sin(clock * 1.6); at(same, -0.018 - len, 0.0053, 0.008, [1, 0.35 + drag * 0.2, 0.1], 1);
      G.sphere.add(mul(C, trs(0, 0, -0.02 - len, 0, 0, 0, 0.012)), 1, 0.4, 0.1, 0.5 * drag);
      for (let i = 0; i < 44; i++) { const k = (clock * 0.3 + i / 44) % 1, w = 0.0011 + 0.0034 * k * (1 - k * k); H.sphereFar.add(mul(C, trs(Math.sin(k * 9 - clock * 1.5) * 0.013 * k, k * 0.13, -0.022 - len - k * 0.03, 0, 0, 0, w, w * 1.9, w)), 0.8, 0.82, 0.87, 0.6); }
    }
    if (me.sip > 0 && !scoped()) {
      const k = Math.sin(clamp(1 - me.sip, 0, 1) * Math.PI), B = mul(cam, trs(-0.03, lerp(-0.5, -0.1, k), -0.36, 0, lerp(0.2, 1.75, k), 0, 0.42));
      drawSupply(B, 'drink', H); drawFist(mul(B, trs(0, -0.1, 0, 0, 0, 0, 2.6)), H, -1, 0.042, [-0.1, -0.2, 0.22]);
    }
    if (!scoped()) {
      const M = mul(cam, trs(lerp(0.24, 0, ease) + bx + me.lagX * loose, lerp(-0.23, -(S.eye || 0.1), ease) + by - dip * 0.3 - me.lagY * loose + Math.sin(clock * 1.6) * 0.003 * loose, lerp(-0.66, -0.3, ease) + me.kick * 1.6,
        lerp(0.045, 0, ease) + me.lagX * 1.6 * loose, me.kick * 2 - dip * 0.8 - me.lagY * 1.5 * loose, me.lagX * 2.4 * loose + me.low * 0.4 * loose));
      const h = gun.show > 0 ? { ...IDLE, pose: swag(S, p), left: 0, loose: true } : handle(S, id, p), twirl = dip * dip * 2.2 * (S.cls === 'Pistol' ? 2.5 : 1), about = m => mul(trs(0, -0.06, 0.1), mul(m, trs(0, 0.06, -0.1)));
      const calmer = 1 - ease * 0.8, [ax, ay, az, yw, pt, rl] = h.pose.map(v => v * calmer), P = mul(M, about(trs(ax, ay, az, yw, pt, rl + twirl))), spun = mul(P, about(trs(0, 0, 0, h.turn, h.flip, h.roll))), hand = h.loose ? M : P;       // your hands go with the gun, but not round with its spins
      const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t)), LEFT = [-0.16, -0.24, 0.32], fist = (m, s, ...a) => drawFist(m, H, s, 0.021, s < 0 ? LEFT : [0.12, -0.13, 0.3], ...a);
      gun.port = mul(M, trs(0, 0, 0));
      const tier = slot().tier || 1; drawGun(spun, id, H, { tier, ...h.part, turn: (gun.turn || 0) + (h.part.whirl || 0), ammo: h.ammo === undefined ? slot().ammo : h.ammo ?? undefined, kick: clamp(me.kick * 20, 0, 1), magazine: h.off ? 'off' : '' });
      if (h.old >= 0) { const q = h.old; drawGun(mul(P, HANDLING[id].how === 'pistol' ? trs(0, -q * 0.25 - q * q * 0.7, 0, 0, q * 0.9) : trs(-q * 0.5, -q * 0.12 - q * q * 0.8, -q * 0.1, q * 2, 0, q * -4)), id, H, { tier, magazine: 'only' }); }       // the empty one, slung out sideways
      // The working hand leaves the grip only to throw the bolt
      const grip = mul(hand, trs(0, -0.083, 0.133, 0, 0.32)); fist(h.right ? mix(grip, mul(P, trs(...h.knob, 0, 0.1, -0.5)), h.right) : grip, 1, !h.right || h.right < 0.3);
      const low = mul(M, trs(-0.17, -0.5, 0.02, 0.3, -0.4, 0.5)), fore = mul(P, trs(0, S.shell === 'rocket' ? -0.075 : -0.062, id === 'pump' ? -0.35 + h.part.pump * 0.11 : -0.27, 0, -0.12));
      const fling = saber.state === 'out' && saber.t < 0.24 ? Math.sin(saber.t / 0.24 * Math.PI) : 0;
      if (fling) drawFist(mul(cam, trs(-0.34 + fling * 0.16, -0.5 + fling * 0.3, -0.45 - fling * 0.3, -0.2, -0.5, 0.3)), H, -1, 0.024, [-0.09, -0.24, 0.2]);       // the other hand flings whatever you throw
      else if (me.climb) {                                 // a hand on the ledge, going down past you as you rise
        const q = me.climb.t / me.climb.time, y = clamp(me.climb.h - cam[13], -0.2, 0.08) - q * q * 0.3; drawFist(mul(cam, trs(-0.16, y, -0.5 + q * 0.12, -0.25, -1.1, 0.15)), H, -1, 0.024, [-0.1, -0.2, 0.24]);
      } else if (me.wall && !h.mag && !h.feed && !h.pull && me.lean < -0.06) {      // or on the wall beside you
        const pat = Math.sin(me.step * Math.PI); drawFist(mul(cam, trs(-0.42, -0.12 + pat * 0.02, -0.55 + pat * 0.05, 0.5, 0.5, 0.5)), H, -1, 0.024, [-0.02, -0.28, 0.2]);
      } else if (h.mag) {                                    // brings up a fresh magazine
        const { k, seat, spin } = h.mag, m = mix(low, mul(P, trs(0, -0.13 * (1 - seat), 0)), k), [y, z] = HANDLING[id].hold; if (k > 0.02 && h.off) drawGun(mul(m, mul(trs(0, y / 2, z), mul(trs(0, spin * (1 - spin) * 0.5, 0, 0, spin * TAU), trs(0, -y / 2, -z)))), id, H, { tier, magazine: 'only' });
        if (k > 0.02) fist(mul(m, trs(0, y - (spin * (1 - spin)) * 0.35, z)), -1);
      } else if (h.feed) {                                 // or loose rounds
        const m = mix(low, mul(P, h.feed.to), h.feed.k); if (!h.feed.gone) h.feed.draw(toolkit(m, H)); fist(mul(m, h.feed.grip), -1);
      } else if (h.pull) fist(mix(low, mul(P, trs(h.pull[0], h.pull[1], h.pull[2])), h.reach), -1);
      else if (S.cls !== 'Pistol' && h.left > 0.02 && !(me.sip > 0)) fist(h.left < 1 ? mix(low, fore, h.left) : fore, -1);       // and otherwise steadies the gun
      if (flash > 0) for (const r of [0.05, 0.12]) G.sphere.add(mul(M, trs(0, 0.012, -S.tip, 0, 0, 0, r * flash, r * flash, r * 1.7 * flash)), ...(S.glow || [1, 0.75, 0.35]), 0.9);
    }
  }

  function between(a, b, r) {           // a matrix that lays a cylinder from a to b
    const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], l = hypot(x, y, z) || 1;
    return trs((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, Math.atan2(x, z), Math.acos(clamp(y / l, -1, 1)), 0, r, l, r);
  }

  // Pixels are what slow graphics cards run out of, so if frames take too long the picture is made smaller and stretched to fit, which
  // hardly shows. After that the finishing touches go: 1 loses the soft shade and moving reflections, 0 the glare too. Once it has run
  // smoothly for a while it tries the next one up. The level that suits this computer is remembered
  // Last of all, how much sooner things switch to their simpler shapes as they get further off
  const LEVELS = [[1, 2, 1], [0.93, 2, 1.1], [0.86, 2, 1.15], [0.76, 2, 1.25], [0.68, 2, 1.45], [0.68, 1, 1.6], [0.6, 1, 1.8], [0.52, 0, 2.1]];
  let level = 0, rough = 1, fancy = 2, sharp = 1, pace = 16, paceN = 0, paceAt = 0, easyFor = 0, wait = 8000, top = null, rising = false, slowFor = 0;
  function setLevel(n) { level = clamp(n, 0, LEVELS.length - 1); [sharp, fancy, rough] = LEVELS[level]; paceN = easyFor = slowFor = 0; pace = 16.7; try { localStorage.setItem('grimsby-level', level); } catch { /* no storage here */ } }
  try { setLevel(Math.round(+localStorage.getItem('grimsby-level')) || 0); } catch { /* no storage here */ }
  function keepPace() {
    const now = performance.now(), ms = now - paceAt; paceAt = now;
    if (ms > 400 || mode !== 'playing') return;            // paused or in the background
    pace += (Math.min(ms, 50) - pace) * 0.03; paceN++;     // one long pause says nothing about how fast it usually goes
    slowFor = pace > 18.8 ? slowFor + ms : 0;
    easyFor = pace < 17.8 ? easyFor + ms : 0;
    if (paceN > 50 && slowFor > (pace > 27 ? 400 : 1500)) {
      if (!top) top = { level, pace }; const was = rising; rising = false;
      if (level < LEVELS.length - 1) { if (was) wait = Math.min(120000, wait * 2.5); setLevel(level + (pace > 27 && !was ? 2 : 1)); }       // a step up that didn't work out: longer before the next try
      else if (top.level < level && pace > top.pace * 0.9) { setLevel(top.level); paceN = -3600; }         // it made no difference, so something else is holding it up: have the good looks back
    } else if (easyFor > 3000) { top = null; if (rising && easyFor > 8000) { wait = 8000; rising = false; } if (level && easyFor > wait) { setLevel(level - 1); rising = true; } }
  }

  const aimFov = () => Math.min(spec().zoom || 58, config.fov * 0.725);       // aiming always brings things closer, however narrow the view is set
  function render() {
    up();
    keepPace();
    const dpr = Math.min(devicePixelRatio || 1, 1.5) * sharp, w = Math.round(ui.clientWidth * dpr), h = Math.round(ui.clientHeight * dpr);
    if (view.width !== w || view.height !== h) { view.width = w; view.height = h; paceN = easyFor = 0; pace = 16.7; }        // the canvas shrinks too: a big one is slow just to put on screen
    if (!w || !h) return;
    const eye = eyePos(), s = gun.scope, ease = s * s * (3 - 2 * s), fov = lerp(config.fov, aimFov(), ease), aspect = w / h;
    const slim = lens => aspect > 1.5 ? lens : Math.atan(Math.tan(lens * Math.PI / 360) * 1.5 / aspect) * 360 / Math.PI;       // tall windows see more up and down, so the sides aren't lost
    const j = calm ? 0 : shake * 0.03 * (1 - ease);         // the scope picture never shakes away from where the bullet goes
    if (mode === 'dead') eye[1] -= Math.min(1.2, (clock - stats.end) * 2);
    let lens = fov + me.wide;
    if (me.driving) {                                      // chase camera, pulled in if something is in the way
      const v = hypot(car.vx, car.vz), d = facing(me.yaw, me.pitch), back = d.map(k => -k), mid = [car.x, car.camY + 1.5, car.z];
      const far = Math.max(1.5, Math.min(6 + v * 0.05, rayWorld(mid, back, 9) - 0.4));
      for (let i = 0; i < 3; i++) eye[i] = mid[i] + back[i] * far;
      eye[1] = Math.max(eye[1], terrain(eye[0], eye[2]) + 0.4);
      lens = fov + v * 0.55;
    }
    const cam = trs(...eye, aimYaw() + Math.sin(clock * 61) * j, aimPitch() + Math.sin(clock * 53) * j, mode === 'dead' ? Math.min(0.5, clock - stats.end) : calm ? 0 : me.bank + me.lean + me.drunk * me.drunk * Math.sin(clock * 0.8) * 0.13);
    lens = slim(Math.min(lens, 125));
    const V = rigidInverse(cam), VP = mul(perspective(lens, aspect, 0.12, 1600), V), LP = lightMatrix(me.x, me.z);
    Batch.eye = [...eye, Math.tan(lens * Math.PI / 360) / 0.767 * rough];

    if (!restock(me.x, me.z)) detail(me.x, me.z);
    const { still, moving, hands, glow, simple } = R;
    // What can be seen: the four sides of the view. Close things get slack, as their shadows can still reach in
    const sides = [[0, 1], [0, -1], [1, 1], [1, -1]].map(([i, q]) => { const p = [0, 4, 8, 12].map(k => VP[k + 3] + q * VP[k + i]), l = hypot(p[0], p[1], p[2]); return p.map(v => v / l); }), lost = THICK / W.haze;
    const inView = (x, y, z, r) => { const d = hypot(x - eye[0], z - eye[2]); if (d < 62) r += 7; else if (d - r > lost) return false; for (const p of sides) if (p[0] * x + p[1] * y + p[2] * z + p[3] < -r) return false; return true; };
    for (const l of [moving, hands, glow]) for (const k in l) l[k].n = 0;
    // Nearest first, so what's behind them needn't be painted. Only the first few get every hair
    const posed = (f, d, M, L, draw) => {                   // d: how far off it looks, allowing for a scope
      const gap = d < 14 ? 0 : d < 28 ? 0.025 : d < 50 ? 0.045 : 0.06, P = f.pose ||= new Pose(), old = clock - P.at;
      if (gap && P.n && old >= 0 && old < gap && P.L === L && P.type === f.type && P.lead === f.lead && P.hurt === f.hurt > 0) { P.again(M); return; }
      const first = P.at < 0; if (gap) P.take(M, draw); else { P.n = 0; draw(); }
      P.at = first ? clock - Math.random() * gap : clock; P.L = L; P.type = f.type; P.lead = f.lead; P.hurt = f.hurt > 0;       // they start out of step, so they aren't all posed in the same frame
    };
    let leads = 0; const queue = foes.map(f => [f, hypot(f.x - eye[0], f.z - eye[2])]).sort((a, b) => a[1] - b[1]);
    for (const [f, away] of queue) {
      const seems = away * Batch.eye[3] / f.scale;
      if (TYPES[f.type].roam) {
        if (f.air < -2.4 || !inView(f.x, f.y + 5 * f.scale, f.z, 14 * f.scale)) continue;       // deep under the snow, or behind you
        drawGiant(trs(f.x, f.y, f.z, f.yaw, f.tilt || 0, 0, f.scale), f, hypot(f.x - me.x, f.z - me.z) > 90 && !scoped() ? simple : moving); continue;
      }
      const L = hypot(f.x - me.x, f.z - me.z) > (foes.length > 30 ? 15 : 24) * f.scale / rough && !scoped() ? simple : moving;
      const shown = inView(f.x, f.y + f.scale, f.z, 2.2 * f.scale + (f.air > 0 ? f.air : 0));
      if (shown) f.lead = leads++ < 4;
      if (TYPES[f.type].body !== 'penguin') {
        const run = f.slide > 0 ? Math.sin(clock * 22) * 0.1 : 0;
        if (shown) { const M = trs(f.x, f.y, f.z, f.yaw, (f.tilt || 0) + run - (f.grab || 0) * 0.55, 0, f.scale); posed(f, seems, M, L, () => drawBeast(M, f.slide > 0 ? { ...f, phase: clock * 22 } : f, L)); }
        if (f.aim > 0) {                                   // the laser: thin while it hunts, solid once it locks
          const o = muzzle(f), v = [f.ax - o[0], f.ay - o[1], f.az - o[2]], l = hypot(...v), n = v.map(k => k / l), end = rayWorld(o, n, 130);
          glow.cyl.add(between(o, o.map((k, i) => k + n[i] * end), f.locked ? 0.035 : 0.016), 1, 0.12, 0.1, f.locked ? 1 : 0.7);
          glow.sphere.add(trs(...o, 0, 0, 0, f.locked ? 0.4 : 0.16), 1, 0.25, 0.2, 1);
        }
        continue;
      }
      if (!shown) continue;
      const lean = Math.sin(f.phase) * 0.13, M = f.slide > 0
        ? trs(f.x, f.y + 0.36 * f.scale, f.z, f.yaw, Math.PI / 2, 0, f.scale) : trs(f.x, f.y, f.z, f.yaw, 0, lean, f.scale);
      const at = f.slide > 0 ? mul(M, trs(0, -0.6, 0)) : M; posed(f, seems, at, L, () => drawPenguin(at, f, L));
    }
    drawProps(moving, inView); drawCars(moving, glow, simple, inView);
    for (const c of chests) { const d = hypot(c.x - me.x, c.z - me.z); if (d < 130 && inView(c.x, c.y + 7, c.z, 8)) drawChest(c, d > 28 ? simple : moving, glow, d); }
    for (const o of loot) {
      const d = hypot(o.x - me.x, o.z - me.z); if (d > 120 || !inView(o.x, o.y + 1.5, o.z, 2)) continue;
      const C = tierOf(o.id).color; showItem(o.id, o.x, o.y + 0.85 + Math.sin(clock * 2 + o.z) * 0.08, o.z, d > 25 ? simple : moving, glow, o.tier);
      glow.cylFar.add(trs(o.x, o.y + 1.5, o.z, 0, 0, 0, 0.06, 3.4, 0.06), ...C, 0.4); if (!o.chest) glow.sphereFar.add(trs(o.x, o.y + 0.08, o.z, 0, 0, 0, 0.8, 0.05, 0.8), ...C, 0.5);
    }
    for (const q of rings) {
      const n = Math.min(90, Math.ceil(q.r * 5)), h = 0.75 * (1 - q.r / q.max) + 0.15;
      for (let i = 0; i < n; i++) { const a = i / n * TAU, x = q.x + Math.cos(a) * q.r, z = q.z + Math.sin(a) * q.r; moving.sphereFar.add(trs(x, terrain(x, z), z, -a, 0, 0, 0.45, h, 0.8), ...(q.color || (q.ice ? [0.6, 0.9, 1] : W.dust)), q.color ? 0.85 : 0.25); }
    }
    drawShops(moving, simple, inView, glow); drawSpells(moving, glow);
    for (const q of fields) {
      if (q.kind === 'hole') {
        const k = Math.min(1, q.t * 3, (q.life - q.t) * 5) * (q.size || 1), R0 = 1.15 * k * (1 + Math.sin(clock * 11) * 0.05), z = q.size || 1; glim(q.x, q.y, q.z, (q.C ? 3 : 7) * k, [0.55, 0.25, 1]); glow.sphere.add(trs(q.x, q.y, q.z, 0, 0, 0, R0 * 2.6), 0.42, 0.16, 0.9, 0.22); for (const s of [1, 1.12, 1.28]) glow.torus.add(trs(q.x, q.y, q.z, clock * 4 * s, 0.35, 0.2, R0 * 1.35 * s), 1, 0.75 - (s - 1) * 1.6, 0.95, 1.2); for (const s of [-1, 1]) glow.cyl.add(trs(q.x, q.y + s * R0 * 4, q.z, 0, 0, 0, R0 * 0.2, R0 * 7, R0 * 0.2), 0.8, 0.6, 1, (0.8 + 0.2 * Math.sin(clock * 40)) * (q.C ? 0.3 : 1)); moving.sphere.add(trs(q.x, q.y, q.z, 0, 0, 0, R0), 0.01, 0, 0.03, 0);
        for (let i = 0; i < 5; i++) glow.sphere.add(trs(q.x, q.y, q.z, clock * (3 + i), 0.3, 0.15, R0 * (1.5 + i * 0.55), 0.05, R0 * (1.5 + i * 0.55)), 0.7 - i * 0.08, 0.26, 1, 0.3 - i * 0.05);
        const motes = q.C ? 36 : 90; for (let i = 0; i < motes; i++) { const a = i * 2.4 + clock * 6, l = (1 - (clock * 0.8 + i / motes) % 1) * 7 * Math.max(1, z * 0.75); moving.sphereFar.add(trs(q.x + Math.cos(a) * l * k, q.y + Math.sin(i * 7) * l * 0.12, q.z + Math.sin(a) * l * k, 0, 0, 0, 0.09 + (i % 3) * 0.05), ...(i % 4 ? [0.55, 0.2, 1] : [1, 0.75, 1]), 0.9); }
      } else if (q.kind === 'horn') {
        for (let j = 0; j < 4; j++) { const l = (q.t / q.life - j * 0.12) * q.range, w = l * 0.6; if (l < 0) continue; const c = [q.x + q.d[0] * l, q.y + q.d[1] * l, q.z + q.d[2] * l], u = [q.d[2], 0, -q.d[0]], n = hypot(...u) || 1;
          for (let i = 0; i < 28; i++) { const a = i / 28 * TAU, x = Math.cos(a) * w / n; moving.sphereFar.add(trs(c[0] + u[0] * x, Math.max(terrain(c[0] + u[0] * x, c[2] + u[2] * x) + 0.1, c[1] + Math.sin(a) * w), c[2] + u[2] * x, 0, 0, 0, 0.3 * (1 - q.t / q.life) + 0.06), 1, 0.93, 0.75, 0.7); } }
      } else {
        const y = terrain(q.x, q.z), k = q.t < 0 ? 0.06 : Math.min(1, (q.life - q.t) * 3) * (0.92 + Math.sin(clock * 50) * 0.08);
        for (const [w, a] of [[1, 0.9], [2, 0.35], [3.2, 0.18]]) glow.cyl.add(trs(q.x, y + 90, q.z, 0, 0, 0, w * k, 180, w * k), 1, 0.5 + 0.35 / w, 0.3, a);
        glow.cylFar.add(trs(q.x, y + 0.15, q.z, 0, 0, 0, 3.8, 0.05, 3.8), 1, 0.35, 0.2, 0.5);
      }
    }
    for (const b of shells) {
      const M = trs(b.x, b.y, b.z, Math.atan2(b.vx, b.vz), Math.PI / 2 - Math.atan2(b.vy, hypot(b.vx, b.vz)));
      if (b.kind === 'goose') {
        const G = trs(b.x, b.y, b.z, Math.atan2(b.vx, b.vz), -Math.atan2(b.vy, hypot(b.vx, b.vz)) * 0.6, 0, 1.25), put = (mesh, m, ...c) => moving[mesh].add(mul(G, m), ...c, 0.1), beat = Math.sin(b.t * 26 + b.n) * 0.8;
        put('sphere', trs(0, 0, 0, 0, 0, 0, 0.2, 0.18, 0.36), 0.96, 0.97, 1); put('cyl', trs(0, 0.1, 0.42, 0, 1.2, 0, 0.055, 0.4, 0.055), 0.96, 0.97, 1); put('sphere', trs(0, 0.19, 0.64, 0, 0, 0, 0.09, 0.085, 0.11), 0.96, 0.97, 1); put('cone', trs(0, 0.17, 0.81, 0, Math.PI / 2, 0, 0.045, 0.18, 0.035), 1, 0.5, 0.1); put('cone', trs(0, 0.04, -0.42, 0, -1.4, 0, 0.12, 0.24, 0.05), 0.9, 0.92, 0.95);
        for (const s of [-1, 1]) { put('sphere', trs(s * 0.06, 0.23, 0.7, 0, 0, 0, 0.022), 0.9, 0.05, 0.05); put('box', mul(trs(s * 0.12, 0.08, 0, 0, 0, s * beat), trs(s * 0.34, 0, -0.02, 0, 0, 0, 0.68, 0.035, 0.28)), 0.93, 0.95, 0.98); }
      } else if (b.kind === 'hole') { moving.sphere.add(trs(b.x, b.y, b.z, 0, 0, 0, 0.26), 0.02, 0, 0.05, 0); glow.sphere.add(trs(b.x, b.y, b.z, clock * 9, 0.4, 0, 0.62, 0.08, 0.62), 0.6, 0.25, 1, 0.9); }
      else if (b.kind === 'snow') moving.sphere.add(trs(b.x, b.y, b.z, 0, 0, 0, 0.42), 0.95, 0.97, 1, 0.1);
      else if (b.kind === 'grenade') moving.sphere.add(trs(b.x, b.y, b.z, 0, 0, 0, 0.12), 0.2, 0.35, 0.15, Math.sin(b.t * b.t * 30) > 0.3 ? 0.9 : 0);
      else { moving.cyl.add(mul(M, trs(0, 0, 0, 0, 0, 0, 0.08, 0.5, 0.08)), 0.3, 0.36, 0.26, 0); moving.cone.add(mul(M, trs(0, 0.34, 0, 0, 0, 0, 0.09, 0.2, 0.09)), 0.85, 0.2, 0.15, 0); glow.sphere.add(trs(b.x, b.y, b.z, 0, 0, 0, 0.4), 1, 0.55, 0.2, 0.8); }
    }
    for (const f of foes) if (f.frozen > 0) {
      const F = TYPES[f.type], h = Math.max(1.5, F.mid * 2) * f.scale;
      glow.box.add(trs(f.x, F.mid ? f.y + h / 2 : f.y, f.z, f.yaw, 0, 0, F.girth * 2.5 * f.scale, F.mid ? h : f.scale, F.girth * 2.5 * f.scale + (F.nose > 0.8 ? f.scale * 1.4 : 0)), 0.02, 0.2, 0.4, 0.5);
    }
    if (me.driving && me.cig > 0) for (let i = 0; i < 7; i++) {        // smoke out of the driver's window
      const k = (clock * 0.7 + i / 7) % 1, a = Math.cos(car.yaw), b = Math.sin(car.yaw);
      moving.sphereFar.add(trs(car.x + a * (0.75 + k * 0.5) - car.vx * k * 0.12, car.y + 1 + k * 1.3, car.z - b * (0.75 + k * 0.5) - car.vz * k * 0.12, 0, 0, 0, 0.05 + k * 0.14 * (1 - k * 0.6)), 0.66, 0.68, 0.73, 0.4);
    }
    for (const c of corpses) {
      if (c.wreck) {
        if (!inView(c.x, c.y + 5 * c.scale, c.z, 18 * c.scale)) continue;
        const over = Math.min(1, c.t / 1.5) ** 2.4 * Math.PI / 2 * (c.morph > 0.5 || TYPES[c.type].body === 'yeti' || TYPES[c.type].body === 'ram' ? 1 : 0), roll = Math.min(1, c.t / 1.5) ** 2 * (over ? 0 : 1.4);
        drawGiant(trs(c.x, c.y + (over ? 0.8 * c.scale * Math.min(1, c.t / 1.5) : 0) - Math.max(0, c.t - 5) * 0.8, c.z, c.yaw, over, roll, c.scale), c, moving); continue;
      }
      if (!inView(c.x, c.y + 0.5, c.z, 2.2 * c.scale)) continue;
      const sink = Math.max(0, c.t - 2.5) * 1.1, mid = TYPES[c.type].body === 'penguin' ? 0.6 : TYPES[c.type].mid;
      drawFoe(mul(trs(c.x, c.y + (c.part === 'low' ? mid : 0.4) * c.scale - sink, c.z, c.yaw, c.pitch, 0, c.scale), trs(0, -mid, 0)), c, hypot(c.x - me.x, c.z - me.z) > 14 ? simple : moving);
    }
    for (const b of balls) if (b.bomb) { const k = b.t / b.bomb.time, y = terrain(b.bomb.x, b.bomb.z) + 0.12; glow.cylFar.add(trs(b.bomb.x, y, b.bomb.z, 0, 0, 0, 3.2, 0.03, 3.2), 1, 0.2, 0.08, 0.25 + 0.35 * (Math.sin(clock * 24) > 0)); glow.cylFar.add(trs(b.bomb.x, y, b.bomb.z, 0, 0, 0, 3.2 * Math.min(1, k), 0.05, 3.2 * Math.min(1, k)), 1, 0.4, 0.1, 0.5); }
    for (const b of balls) moving.sphere.add(trs(b.x, b.y, b.z, 0, 0, 0, b.r), ...(b.color || W.B.ball), b.color ? 0.25 : 0.15);
    for (const p of bits) if (p.case) {
      const small = Math.min(1, (p.life - p.t) * 4), P = trs(p.x, p.y + 0.012, p.z, p.yaw, p.spin ? p.t * p.spin : Math.PI / 2, 0, small), [r0, l, c, e] = p.case === 'shell' ? [0.0125, 0.055, [0.78, 0.1, 0.07], -2] : p.case === 'cell' ? [0.014, 0.05, [0.45, 0.8, 1], 0.9] : p.case === 'rifle' ? [0.0085, 0.055, [0.86, 0.62, 0.24], -4] : [0.007, 0.028, [0.86, 0.62, 0.24], -4];
      if (p.case === 'clip') { for (const q of [-1, 1]) moving.soft.add(mul(P, trs(q * 0.0105, 0, 0, 0, 0, 0, 0.0025, 0.034, 0.044)), 0.5, 0.52, 0.57, -4); moving.soft.add(mul(P, trs(0, 0, 0.021, 0, 0, 0, 0.022, 0.034, 0.0025)), 0.5, 0.52, 0.57, -4); } else moving.cyl.add(mul(P, trs(0, 0, 0, 0, 0, 0, r0, l, r0)), ...c, e); if (p.case !== 'case' && p.case !== 'clip') moving.cyl.add(mul(P, trs(0, -l * 0.42, 0, 0, 0, 0, r0 * 1.08, l * 0.2, r0 * 1.08)), 0.86, 0.62, 0.24, -4);
    } else moving.sphereFar.add(trs(p.x, p.y, p.z, 0, 0, 0, p.r * (1 - p.t / p.life * 0.7)), ...p.color, p.glow);
    if (saber.state !== 'held') {                          // spinning blade, tipped towards you, inside its own blur
      const tilt = trs(saber.x, saber.y, saber.z, me.yaw, 0.5, 0.2);
      drawThrown(mul(tilt, mul(trs(0, 0, 0, saber.spin, 0, 0, 1.9), trs(0, 0, -0.45, 0, Math.PI / 2, 0))), me.arms.Thrown.id, moving, glow);
      if (me.arms.Thrown.id === 'saber') for (const [r, a] of [[1.25, 0.3], [1, 0.25]]) glow.sphere.add(mul(tilt, trs(0, 0, 0, 0, 0, 0, r, 0.09, r)), ...W.saber, a);
    }
    for (const t of trails) { const k = (1 - t.t / (t.life || 0.35)) * (t.life ? 0.6 + 0.4 * Math.sin(clock * 90 + t.a[0] * 9) : 1); if (t.core) moving.cylFar.add(between(t.a, t.b, 0.045 * k), t.color[0] * 0.4, t.color[1] * 0.75, t.color[2] * 0.9, 0.8); glow.cyl.add(between(t.a, t.b, 0.035 * k * (t.wide || 1)), ...(t.color ? t.color : t.red ? [1, 0.25, 0.2] : t.gold ? [1, 0.75, 0.3] : [0.7, 0.85, 1]), 0.8 * k); }
    // The world's glow goes in first; the weapon's glow is drawn on its own pass.
    const worldGlow = {}; for (const k in glow) worldGlow[k] = glow[k].n;
    const armed = mode !== 'dead' && !me.driving;
    if (hook && armed) {                                   // the line, and the claw on the end of it
      const f = facing(me.yaw, me.pitch), h = [eye[0] - Math.cos(me.yaw) * 0.34 + f[0] * 0.5, eye[1] - 0.42 + f[1] * 0.5, eye[2] + Math.sin(me.yaw) * 0.34 + f[2] * 0.5], k = hook.on ? 1 : Math.min(1, hook.t / hook.time), e = h.map((v, i) => lerp(v, [hook.x, hook.y, hook.z][i], k));
      moving.cylFar.add(between(h, e, 0.022), 0.16, 0.17, 0.2, 0); moving.sphere.add(trs(...e, 0, 0, 0, 0.13), 0.75, 0.78, 0.82, 0.1);
      for (let i = 0; i < 3; i++) moving.box.add(trs(...e, i * 2.1, 0.7, 0, 0.05, 0.05, 0.5), 0.75, 0.78, 0.82, 0.1);
    }
    if (armed) drawHands(cam, hands, glow);
    for (const l of [moving, hands, glow]) for (const k in l) l[k].upload();
    const drawAll = l => { for (const k in l) if (!/Glass$/.test(k)) l[k].draw(); }, N = canvases(w, h);        // see-through glass comes later

    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, R.fbo); gl.viewport(0, 0, SHADOW, SHADOW); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(R.shadow.p); gl.uniformMatrix4fv(R.shadow.u.VP, false, LP); gl.uniform3fv(R.shadow.u.eye, eye);
    for (const k in still) { still[k].shade(still[k].close || 0); }
    for (const k in moving) if (!/Glass$|Trim$|Dot$|Bit$|^rim|^eye~|~tiny~(ear|jaw|beak|hand|glove)/.test(k) && moving[k].n && moving[k].lands(LP)) moving[k].shade();       // eyes and other specks cast nothing you'd notice

    const t = Math.tan(lens * Math.PI / 360);
    const side = [Math.cos(me.yaw), -Math.sin(me.yaw)], fw = facing(me.yaw, me.pitch), away = saber.state !== 'held' && me.arms.Thrown.id === 'saber';
    const lit = away ? [saber.x, saber.y, saber.z, 1.1] : [eye[0] - side[0] * 0.5 + fw[0] * 0.6, eye[1] - 0.1, eye[2] - side[1] * 0.5 + fw[2] * 0.6, 0];
    // Whichever effects matter most from here borrow the lights that aren't in use, and light up the ground around them
    const lc = [...W.saber, 1, 0.75, 0.4]; glims.sort((a, b) => b[3] / (9 + (b[0] - me.x) ** 2 + (b[2] - me.z) ** 2) - a[3] / (9 + (a[0] - me.x) ** 2 + (a[2] - me.z) ** 2));
    const beam = [car.x + Math.sin(car.yaw) * 4.2, car.y + 1, car.z + Math.cos(car.yaw) * 4.2, 0.28], lamps = [...lit, ...(me.driving ? beam : [eye[0] + fw[0], eye[1], eye[2] + fw[2], flash * 1.6])];
    for (const i of [away ? -1 : 0, me.driving || flash > 0.05 ? -1 : 1]) { const q = i < 0 ? null : glims.shift(); if (q) { for (let j = 0; j < 4; j++) lamps[i * 4 + j] = q[j]; for (let j = 0; j < 3; j++) lc[i * 3 + j] = q[4][j]; } }
    glims.length = 0;
    const air = u => { gl.uniform3fv(u.fog, W.fog); gl.uniform3fv(u.hor, W.hor); gl.uniform3fv(u.zen, W.zen); gl.uniform3fv(u.sun, W.sun); gl.uniform3fv(u.sunlight, W.sunlight); gl.uniform1f(u.haze, W.haze); };
    const use = ({ p, u }, VP1 = VP, eye1 = eye, mirror = R.roundOf === W ? 1 : 0) => {
      gl.useProgram(p); gl.uniform1i(u.sm, 0); gl.uniform1i(u.roads, 1); gl.uniform1i(u.grains, 2); gl.uniform1i(u.skins, 3); gl.uniform1i(u.around, 4); gl.uniform1f(u.mirror, mirror); gl.uniform4fv(u.how, R.how); gl.uniform2f(u.road, W.roads.size, ROAD);
      air(u); gl.uniform1f(u.now, clock); gl.uniform1f(u.mist, W.mist); gl.uniform3fv(u.low, W.low); gl.uniform3fv(u.high, W.high);
      gl.uniform3fv(u.rock, W.B.rock); gl.uniform3fv(u.alt, W.alt); gl.uniform3fv(u.bounce, W.B.bounce); gl.uniform1f(u.grain, W.B.grain); gl.uniform1f(u.wet, W.wet); gl.uniform4f(u.city, W.city ? W.city.every : 0, W.city ? W.city.half : 0, W.arena, W.stars > 0.3 ? 0.45 : W.stars > 0 ? 0.25 : 0.05);
      gl.uniformMatrix4fv(u.VP, false, VP1); gl.uniformMatrix4fv(u.LP, false, LP); gl.uniform3fv(u.eye, eye1);
      gl.uniform4fv(u.lp, lamps); gl.uniform3fv(u.lc, lc);
    };
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D_ARRAY, R.skins); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, R.grains); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, R.roadTex); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, R.depth);
    const ground = (from, look, reach, slack) => {
      Batch.oneSided(false); [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1], [...W.ground, 0]].forEach((q, i) => gl.vertexAttrib4f(2 + i, ...q));
      for (const c of R.chunks) {
        const x = c.mx - from[0], z = c.mz - from[2];
        if (x * look[0] + z * look[2] < -slack || x * x + z * z > reach * reach) continue;       // behind you, or lost in the haze
        const near = c.near && c.d < 90, l = R.lod[near ? 0 : 1];
        gl.bindVertexArray((near ? c.near : c.far).vao); gl.drawElements(gl.TRIANGLES, l.count, gl.UNSIGNED_SHORT, 0);
      }
    };
    const heavens = (inv, kx, ky) => {
      gl.useProgram(R.sky.p); gl.depthFunc(gl.LEQUAL); gl.bindVertexArray(R.empty); Batch.oneSided(false);
      gl.uniformMatrix4fv(R.sky.u.inv, false, inv); gl.uniform2f(R.sky.u.k, kx, ky); gl.uniform1f(R.sky.u.t, clock);
      air(R.sky.u); gl.uniform1i(R.sky.u.grains, 2); gl.uniform1f(R.sky.u.clouds, W.clouds); gl.uniform3fv(R.sky.u.aurora, W.aurora); gl.uniform1f(R.sky.u.stars, W.stars);
      gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthFunc(gl.LESS);
    };
    // One side of the surroundings each frame, for shiny things to reflect. All of them at once on the first frame of a map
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
    if (R.roundOf !== W) { for (let i = 0; i < 6; i++) lookRound(i); swapRound(); } else if (fancy > 1 && (R.turn = (R.turn || 0) + 1) % 3 === 0 && (R.face || hypot((me.driving ? car.x : me.x) - R.roundAt[0], (me.driving ? car.z : me.z) - R.roundAt[2], (me.driving ? car.y : me.y) + 1.3 - R.roundAt[1]) > 1)) { lookRound(R.face++); if (R.face === 6) swapRound(); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, N.scene); gl.viewport(0, 0, w, h); gl.clear(gl.DEPTH_BUFFER_BIT);
    use(R.main);
    // Solid things first, then the ground, then the sky, so nothing that's covered up gets painted
    const look = facing(aimYaw(), aimPitch()), reach = THICK / W.haze + 30;
    const way = Math.atan2(look[0], look[2]), wide = Math.abs(look[1]) > 0.75 ? Math.PI : Math.atan(t * aspect * (1 + Math.abs(look[1]))) + Math.abs(me.bank) * 0.7;
    const lensVP = mul(perspective(lerp(62, slim(62), 0.4), aspect, 0.02, 10), V), drawn = armed && !scoped();
    if (drawn) {                                           // the weapon goes first, in a sliver of depth of its own: it never clips into walls, and nothing behind it needs painting
      gl.uniformMatrix4fv(R.main.u.VP, false, lensVP); gl.depthRange(0, 0.02); drawAll(hands); gl.depthRange(0, 1); gl.uniformMatrix4fv(R.main.u.VP, false, VP);
    }
    drawAll(moving); drawStill(way, wide, false, VP); drawStill(way, wide, true); if (fancy) { lawn(eye[0], eye[2]); for (const b of R.lawn.sets) b.draw(); } use(W.city ? R.city : R.land);
    R.chunks.sort((a, b) => a.d - b.d); ground(eye, look, reach, 34); heavens(cam, t * aspect, t);
    if (fancy > 1 && N.nook) shadeNooks(N, t, aspect);

    gl.enable(gl.BLEND); gl.depthMask(false);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    { const u = R.dome.u; gl.useProgram(R.dome.p); gl.uniformMatrix4fv(u.VP, false, VP); gl.uniform3fv(u.eye, eye); air(u); gl.uniform3f(u.size, W.dome.r, W.dome.h, R.dome.tall); gl.bindVertexArray(R.dome.vao); gl.drawArrays(gl.TRIANGLES, 0, R.dome.count); }
    gl.useProgram(R.sign.p); gl.bindVertexArray(R.quadVao); gl.bindTexture(gl.TEXTURE_2D, R.signTex); gl.uniform1i(R.sign.u.tx, 0);
    gl.uniformMatrix4fv(R.sign.u.VP, false, VP); air(R.sign.u); gl.uniform3fv(R.sign.u.eye, eye);
    gl.uniform4f(R.sign.u.rect, 0, terrain(0, W.sign) + 3.55, 22, 6.875); gl.uniform1f(R.sign.u.z, W.sign + 0.83); gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.bindTexture(gl.TEXTURE_2D, R.depth); use(R.main); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); for (const k in moving) if (/Glass$/.test(k)) moving[k].draw();        // car windows
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); Batch.oneSided(false);
    gl.useProgram(R.flake.p); gl.bindVertexArray(R.flakeVao); gl.uniformMatrix4fv(R.flake.u.VP, false, VP); gl.uniform3fv(R.flake.u.eye, eye);
    gl.uniform1f(R.flake.u.t, clock); gl.uniform1f(R.flake.u.wind, W.wind); gl.uniform1f(R.flake.u.fall, W.B.flake[2]); gl.uniform3fv(R.flake.u.color, W.B.flake[1]); gl.uniform1f(R.flake.u.size, h * 0.035 / Math.min(1, t * 1.2)); gl.drawArrays(gl.POINTS, 0, W.flakes);

    const glowPass = own => {                              // own: what drawHands added, otherwise the world's
      Batch.allow = false; use(R.glowing); if (own) gl.uniformMatrix4fv(R.glowing.u.VP, false, lensVP); gl.blendFunc(gl.ONE, gl.ONE);
      for (const k in glow) glow[k].range(own ? worldGlow[k] : 0, own ? glow[k].n : worldGlow[k]);
      Batch.allow = true;
    };
    gl.bindTexture(gl.TEXTURE_2D, R.depth);
    glowPass(false);
    if (drawn) { gl.depthRange(0, 0.02); glowPass(true); gl.depthRange(0, 1); }
    gl.depthMask(true); gl.disable(gl.BLEND);
    Batch.oneSided(false); { const p = [0, 1, 3].map(k => VP[k] * W.sun[0] + VP[k + 4] * W.sun[1] + VP[k + 8] * W.sun[2]), x = p[0] / p[2] / 2 + 0.5, y = p[1] / p[2] / 2 + 0.5, k = clamp(1.5 - Math.max(Math.abs(x - 0.5), Math.abs(y - 0.5)) * 1.4, 0, 1); finish(N, fancy ? 0.075 : 0, fancy > 1 && N.nook && p[2] > 0 && k > 0 ? [x, y, 0.34 * k] : null); }; seeDouble(w, h);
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

  // The weapon wheel: hold Tab, push the mouse towards a slice, let go
  const wheelPick = () => hypot(gun.wx, gun.wy) < 25 ? null : CLASSES[Math.round((Math.atan2(gun.wx, -gun.wy) / TAU + 1) * CLASSES.length) % CLASSES.length];
  function openWheel(on) {
    if (on === gun.wheel || (on && (mode !== 'playing' || me.driving))) return;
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
  function drawHud() {
    setText($.cash, `${me.cash.toLocaleString()} points`); setText($.score, `Best ${Math.max(best, W.lab ? 0 : me.cash).toLocaleString()}`); $.camo.hidden = !(me.on.camo > 0);
    setText($.wave, W.lab ? 'Test map' : wave.n ? `Page ${wave.n}, ${foes.filter(f => !TYPES[f.type].roam && !(f.turned > 0)).length + wave.queue.length} left` : '');
    setText($.hp, Math.ceil(me.hp));
    setText($.stash, `${W.ciggies} ${me.cigs} (V), ${W.booze} ${me.drinks} (B)`);
    setText($.vice, [...Object.keys(me.on).filter(k => me.on[k] > 0).map(k => `${POWERS[k].name} ${Math.ceil(me.on[k])}s`), me.cig > 0 ? 'Steady hands' : '', drunkLevel() ? me.driving ? `Drink driving: points x${tipsy()}` : DRUNK[drunkLevel()] : ''].filter(Boolean).join(', '));
    $.hpbar.style.transform = `scaleX(${me.hp / 100})`; $.hpbar.style.background = me.hp < 35 ? '#ff6b5e' : '#f2f7ff';
    const S = spec(), A = slot(), ticks = S.mag <= 14 ? S.mag : 0;
    if ($.rounds.children.length !== ticks) $.rounds.innerHTML = '<i></i>'.repeat(ticks);
    [...$.rounds.children].forEach((r, i) => r.classList.toggle('spent', i >= A.ammo));
    drawWheel();
    setText($.gun, me.driving ? `${MODELS[car.id].name}  ${Math.round(hypot(car.vx, car.vz) * 2.237)} mph` : gun.reload > 0 ? 'Reloading' : `${title(A)}, ${A.ammo}${A.spare === Infinity ? '' : ` / ${A.spare}`}`);
    const F = MODELS[car.id], ink = me.driving ? css(CAR_TIERS[F.tier].color) : ''; if ($.gun.ink !== ink) $.gun.style.color = $.gun.ink = ink;
    const FXN = !me.driving && A.fx ? FX[A.fx] : null; $.fx.hidden = !FXN; if (FXN) { setText($.fx, `${FXN.name}${A.tier > 4 ? ', full power' : ''}`); $.fx.style.color = css(FXN.color.map(v => 0.4 + v * 0.6)); }
    $.boostbox.hidden = !me.driving || !(F.turbo || F.blower);
    if (!$.boostbox.hidden) { setText($.boost, `${F.turbo ? 'Turbo' : 'Supercharger'} ${Math.round(car.boost * (F.turbo ? F.turbo[2] : F.blower[1]))} psi`); $.boostbar.style.transform = `scaleX(${car.boost.toFixed(3)})`; $.boostbar.style.background = car.boost > 0.9 ? '#ff9d4d' : '#8fd0ff'; }
    $.nosbox.hidden = !me.driving || !config.nitrous;
    if (!$.nosbox.hidden) { setText($.nos, car.dry ? 'Nitrous refilling' : 'Nitrous (Shift)'); $.nosbar.style.transform = `scaleX(${car.nos.toFixed(3)})`; $.nosbar.style.background = car.dry ? '#8894a8' : '#4aa8ff'; }
    $.carbox.hidden = !me.driving; if (me.driving) { const k = car.hp / (MODELS[car.id].hp * config.carHealth); $.carbar.style.transform = `scaleX(${k})`; $.carbar.style.background = k < 0.25 ? '#ff6b5e' : k < 0.55 ? '#ffc861' : '#7fe0a0'; }
    $.gun.classList.toggle('num', me.driving); $.gun.classList.toggle('small', !me.driving); $.rounds.hidden = me.driving;
    setText($.prompt, me.driving && car.fuse ? 'Press E to bail out!' : nearLoot ? `Press E to swap your ${ITEM(me.arms[ITEM(nearLoot.id).cls].id).name} for the ${ARMS[nearLoot.id] ? title(nearLoot) : ITEM(nearLoot.id).name}` : nearMachine || nearWall ? offer() : nearChest ? `Press E to open the ${nearChest.golden ? 'golden ' : ''}chest (${price(nearChest.golden ? COST.golden : COST.chest)})` : nearCar() ? `Press E to drive the ${MODELS[car.id].name} (${CAR_TIERS[MODELS[car.id].tier].name}, ${MODELS[car.id].bhp} hp, ${MODELS[car.id].drive} ${{ super: 'supercar', muscle: 'muscle car', rally: 'rally car' }[MODELS[car.id].cls] || MODELS[car.id].cls}${kitName(car) ? `, ${kitName(car)} kit` : ''})${W.lab && kitsFor(car.id).length > 1 ? '. T to change the kit' : ''}` : W.lab ? spy() : '');
    setText($.saber, saber.state === 'held' ? `${THROWN[me.arms.Thrown.id].name} ready (F)` : saber.state === 'out' ? `${THROWN[me.arms.Thrown.id].name} out (F to recall)` : `${THROWN[me.arms.Thrown.id].name} returning`);
    $.hook.hidden = me.driving; setText($.hook, `Grapple ${'\u25CF'.repeat(Math.floor(me.hooks))}${'\u25CB'.repeat(HOOK.charges - Math.floor(me.hooks))}${me.hooks < HOOK.charges ? ` ${Math.ceil((1 - me.hooks % 1) * HOOK.recharge)}s` : ''} (Q)`);
    if (clock - (me.gauge ?? -9) > 0.08 || clock < me.gauge) { me.gauge = clock; $.aim.style.boxShadow = !me.driving && me.hooks >= 1 && reachable() ? '0 0 0 4px rgb(127 224 160 / .55)' : ''; }        // green halo: the hook would reach
    $.scope.hidden = !scoped(); $.aim.hidden = gun.wheel || (!me.driving && (gun.scope > 0.2 || gun.want && !gun.mustRelease && gun.reload <= 0));        // down the sights, the sights do the job
    if (scoped()) { $.shade.style.setProperty('--sx', clamp(-me.lagX * 60, -5, 5).toFixed(2)); $.shade.style.setProperty('--sy', clamp(me.lagY * 60, -5, 5).toFixed(2)); }     // the eye-shadow slides as you swing it
    $.ring.style.strokeDashoffset = 1 - quickLeft(); $.ring.style.opacity = quickLeft() > 0 ? 1 : 0;
    $.aura.style.opacity = clamp(aura, 0, 0.8);
    $.hurt.style.opacity = clamp(1 - (clock - me.hurtAt) * 1.6, 0, 1) * 0.8 + (me.hp < 35 ? 0.35 : 0);
    let foe = null, close = 1e9;                           // the nearest boss that's after you
    for (const f of foes) { const T = TYPES[f.type]; if (!T.boss || !(T.roam ? f.awake : f.on)) continue; const d = hypot(f.x - me.x, f.z - me.z); if (d < close) { close = d; foe = f; } }
    $.boss.hidden = !foe;
    if (foe) { const T = TYPES[foe.type]; setText($.bossname, `${T.name}  ${Math.ceil(foe.hp).toLocaleString()}`); $.bossbar.style.transform = `scaleX(${clamp(foe.hp / T.hp, 0, 1)})`; }
    if (clock > bannerUntil && $.banner.textContent) $.banner.textContent = '';
    if (tick++ % 2) return;                                // every other frame is plenty for the radar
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
    g.fillStyle = '#ffc861';
    const mark = (o, color, r) => { const dx = o.x - me.x, dz = o.z - me.z; if (hypot(dx, dz) > 78) return; g.fillStyle = color; g.save(); g.translate(110 + (dx * c - dz * s) * 1.25, 110 + (dx * s + dz * c) * 1.25); g.rotate(Math.PI / 4); g.fillRect(-r, -r, r * 2, r * 2); g.restore(); };
    for (const o of chests) if (o.state === 'shut') mark(o, o.golden ? '#ffc21f' : '#d3a878', o.golden ? 5.5 : 4);
    for (const o of loot) mark(o, css(tierOf(o.id).color), 4);
    for (const f of foes) {
      const dx = f.x - me.x, dz = f.z - me.z, x = dx * c - dz * s, y = dx * s + dz * c, k = Math.min(1.25, 98 / (hypot(x, y) || 1));
      g.fillStyle = f.turned > 0 ? '#59ff73' : `rgb(${TYPES[f.type].scarf.map(v => v * 255).join(' ')})`;
      g.beginPath(); g.arc(110 + x * k, 110 + y * k, TYPES[f.type].roam ? 16 : TYPES[f.type].boss ? 12 : 7, 0, TAU); g.fill();
    }
  }

  /* ================= Flow ================= */
  function step(dt) {
    clock += dt;
    if (mode === 'playing') { stepCars(dt); stepMe(dt); stepWave(dt); }
    if (mode === 'playing') stepFoes(dt);
    if (mode === 'playing') stepSaber(dt);
    if (mode === 'playing') stepShells(dt);
    if (mode === 'playing') { stepRings(dt); stepFields(dt); stepSpells(dt); }
    stepThings(dt);
  }
  let last = 0;
  function frame(now) {
    if (mode === 'menu' || mode === 'loading') return;
    requestAnimationFrame(frame);
    const dt = clamp((now - last) / 1000, 0, 0.05); last = now;
    if (mode !== 'paused') { const slow = gun.wheel ? 0.2 : 1; step(dt / 2 * slow); step(dt / 2 * slow); }
    if (hum) hum.gain.setTargetAtTime(mode === 'playing' && me.arms.Thrown.id === 'saber' ? (saber.state === 'held' ? 0 : 0.035 + 0.3 / (1 + hypot(saber.x - me.x, saber.z - me.z) * 0.25)) : 0, ac.currentTime, 0.05);
    carSound(); render(); drawHud();
  }

  function panel(title, text, go, showKeys) {
    setText($.ptitle, title); setText($.ptext, text); setText($.go, go);
    $.keys.hidden = !showKeys; $.set.hidden = title !== 'Paused'; if (!$.set.hidden) showSettings(); $.panel.scrollTop = 0; $.brief.hidden = title === 'Paused' || mode === 'dead'; $.ptext.hidden = !text; $.final.hidden = $.cabinet.hidden = true; $.panel.hidden = false; $.scope.hidden = true; $.banner.hidden = true;
  }

  /* Settings. cm/360 is how far the mouse travels on the desk for one full turn (from the hip: aiming slows it down). A mouse sends
     DPI counts for every 2.54 cm, so cm = a full turn / radians per count / DPI x 2.54. Browsers can't see the DPI, so that's asked for */
  const set = { dpi: 800, exact: 0, volume: config.volume, sensitivity: config.sensitivity };            // exact: the cm/360 that was typed in, if that's how it was set
  let raw = null;                                           // whether the mouse comes straight from the hardware. null: haven't tried yet
  const SLOW = 0.00004, FAST = 0.012;                       // the ends of the slider. It goes up by the same proportion all the way along
  const cmOf = k => TAU / k / set.dpi * 2.54, louder = () => { if (out) out.gain.value = muted ? 0 : config.volume; };
  try {
    const old = JSON.parse(localStorage.getItem('grimsby-settings')) || {}, ok = (v, a, b) => typeof v === 'number' && v >= a && v <= b;
    if (ok(old.dpi, 50, 50000)) set.dpi = old.dpi; if (ok(old.exact, 1, 1000)) set.exact = old.exact;
    if (ok(old.volume, 0, 1)) config.volume = set.volume = old.volume; if (ok(old.sensitivity, 1e-6, 1)) config.sensitivity = set.sensitivity = old.sensitivity;
    if (ok(old.fov, 40, 95)) config.fov = set.fov = old.fov;
  } catch { /* nothing saved, or no storage here */ }
  const across = f => Math.atan(Math.tan(f * Math.PI / 360) * 16 / 9) * 360 / Math.PI, upright = f => Math.atan(Math.tan(f * Math.PI / 360) * 9 / 16) * 360 / Math.PI;        // field of view: the slider is degrees across a 16:9 screen, as in most games
  function showSettings(typing) {                          // typing: the box being typed in, which is left alone
    const { sensitivity: k, volume } = config, cm = set.exact || cmOf(k);
    if (typing !== $.sens) $.sens.value = Math.round(clamp(Math.log(k / SLOW) / Math.log(FAST / SLOW), 0, 1) * 1000);
    if (typing !== $.cm) $.cm.value = +cm.toFixed(set.exact ? 4 : 2); if (typing !== $.dpi) $.dpi.value = set.dpi;
    $.sens.setAttribute('aria-valuetext', `${cm.toFixed(2)} centimetres for a full turn`);
    if (typing !== $.vol) $.vol.value = Math.round(volume * 100); setText($.volnote, muted ? 'Muted (M)' : `${Math.round(volume * 100)}%`);
    if (typing !== $.fov) $.fov.value = Math.round(across(config.fov)); setText($.fovnote, `${Math.round(across(config.fov))}°`);
    setText($.rawnote, raw === false ? 'Set this to match your mouse. This browser gives no raw input, so for exact cm/360 turn off "Enhance pointer precision" in Windows' : 'Set this to match your mouse, or cm/360 will be wrong');
  }
  function changed(from) {
    if (from === $.sens) { config.sensitivity = SLOW * (FAST / SLOW) ** ($.sens.value / 1000); set.exact = 0; }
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
  for (const el of [$.sens, $.cm, $.dpi, $.fov, $.vol]) { el.addEventListener('input', () => changed(el)); el.addEventListener('change', () => { showSettings(); if (el === $.vol) tone('sine', 660, 880, 0.12, 0.3); }); }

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
    if (W.lab) line('Test map:', 'everything is free, and nothing attacks you');
    else {
      line('Map:', `${W.skyName} ${W.B.title.toLowerCase()}, ${W.arena * 2} m across`);
      line('Enemies:', W.species.map(o => o.name).join(', '));
      line('First boss:', `${W.bosses[0].name}, round ${W.bossEvery}`);
    }
    line('Esc:', 'controls and settings');
  }

  let search = 0;              // counts searches, so one that's been backed out of knows to stop
  async function start() {
    if (mode !== 'menu') return;
    const box = document.querySelector('.search input'), query = box.value.trim(), status = document.getElementById('status'), mine = ++search;
    if (!query) { box.focus(); return; }
    mode = 'loading'; status.textContent = ''; document.activeElement?.blur(); initAudio();
    view.style.display = 'none';                             // showing it would make Firefox wait for whatever shader it's on
    ui.hidden = false; $.brief.textContent = ''; $.go.disabled = true;
    panel(`Searching for "${query}"`, 'Loading the map\u2026', 'Loading\u2026');
    const from = performance.now(), tell = () => { const t = (performance.now() - from) / 1000; if (t > 10) setText($.ptext, `Still loading after ${Math.round(t)} seconds. Step ${stages}: ${stage}${document.hidden ? ' (the browser thinks this tab is in the background)' : ''}`); };
    try {
      // The map is worked out while the graphics card gets on with whatever it still has to do
      await breathe(); if (mine !== search) return;
      W = makeWorld(query); TYPES = W.types;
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
      uploadWorld(); paintSign(query);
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
      mode = 'paused'; last = performance.now();
    } catch (e) {
      if (mine !== search) return;
      console.error(e); quit(); status.textContent = `The game can't start: ${e.message}`; return;
    }
    $.go.disabled = false; panel(`Results for "${W.query}"`, '', 'Start');
    requestAnimationFrame(frame);
    $.go.focus();
  }
  function go() {
    if (mode === 'loading') return;
    initAudio();
    if (mode === 'dead') reset();
    $.panel.hidden = true; $.banner.hidden = false; $.go.blur(); keys.clear(); gun.want = gun.trigger = gun.wheel = false;
    mode = 'playing'; capture();
  }
  function pause() {
    if (mode !== 'playing') return;
    mode = 'paused'; keys.clear(); gun.want = gun.trigger = gun.wheel = false;
    document.exitPointerLock?.();
    panel('Paused', `${me.cash.toLocaleString()} points`, 'Resume', true);
  }
  function die() {
    mode = 'dead'; stats.end = clock; stats.record = me.cash > best; if (stats.record) { best = me.cash; try { localStorage.setItem('grimsby-best-points', best); } catch { /* not saved, still shown */ } } keys.clear(); gun.want = gun.trigger = gun.wheel = false; gun.scope = 0; me.driving = false;
    setTimeout(() => {
      if (mode !== 'dead') return;
      document.exitPointerLock?.();
      panel('You got battered', `Page ${wave.n}. About ${stats.kills} ${W.B.crowd} (${(stats.end - stats.start).toFixed(2)} seconds), ${stats.quick} by quickscope. Did you mean: ${pick(ENDINGS).replace('penguin', W.B.one).replace('an igloo', `${W.biome === 'arctic' ? 'an' : 'a'} ${W.B.den}`)}?`, 'Play again', false);
      $.final.hidden = false; setText($.record, stats.record ? 'New high score!' : `High score ${best.toLocaleString()}`); $.record.style.color = stats.record ? '#7fe0a0' : ''; showMedals();
      const from = performance.now(), count = () => { if (mode !== 'dead') return; const k = calm ? 1 : Math.min(1, (performance.now() - from) / 1400); setText($.total, Math.round(me.cash * (1 - (1 - k) ** 3)).toLocaleString()); if (k < 1) requestAnimationFrame(count); }; count();
    }, 1100);
  }
  function quit() {
    mode = 'menu'; search++; ui.hidden = true; document.exitPointerLock?.();
    if (hum) hum.gain.value = engine.g.gain.value = engine.jet.gain.value = skid.gain.value = 0;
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
    else if (mode === 'playing' && !freeLook) pause();
  });
  ui.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('mousemove', e => {
    if (mode !== 'playing' || !(freeLook || document.pointerLockElement === view)) return;
    if (gun.wheel) {
      gun.wx += clamp(e.movementX, -80, 80); gun.wy += clamp(e.movementY, -80, 80);
      const l = hypot(gun.wx, gun.wy); if (l > 110) { gun.wx *= 110 / l; gun.wy *= 110 / l; }
      return;
    }
    // Firefox counts in page pixels, which are bigger than one count if the page or the screen is scaled up. The limits catch the odd wild jump some browsers send
    const unit = FIREFOX ? devicePixelRatio : 1, most = raw ? 5000 : 800, k = unit * config.sensitivity * lerp(1, Math.min(1, aimFov() / config.fov * 1.35), gun.scope);
    if (Math.abs(e.movementX) + Math.abs(e.movementY) > 1) me.lookAt = clock;
    me.turnX -= clamp(e.movementX, -most, most) * k; me.turnY -= clamp(e.movementY, -most, most) * k;
  });
  ui.addEventListener('mousedown', e => {
    if (mode !== 'playing') return;
    e.preventDefault();
    if (e.button === 0) { if (me.driving) sound.honk(); else if (gun.wheel) openWheel(false); else { gun.trigger = true; if (!spec().auto) fire(); } }
    if (e.button === 2 && !me.driving) { gun.want = true; gun.mustRelease = false; }
    if (e.button === 1) throwSaber();
  });
  addEventListener('mouseup', e => { if (e.button === 0 && gun) gun.trigger = false; if (e.button === 2 && gun) { gun.want = gun.trigger = gun.wheel = false; gun.mustRelease = false; } });
  addEventListener('keydown', e => {
    if (mode !== 'playing') return;
    if (e.code === 'Escape') { pause(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code.startsWith('Key') || e.code.startsWith('Arrow') || e.code.startsWith('Digit') || e.code === 'Space' || e.code === 'Tab') e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code === 'Tab') openWheel(true);
    if (e.code.startsWith('Digit') && !me.driving) { const c = CLASSES[e.code.slice(5) - 1]; if (c) switchTo(c); }
    if (e.code === 'KeyE') { if (nearLoot && !me.driving) takeLoot(nearLoot); else if (nearMachine && !me.driving) useMachine(nearMachine); else if (nearWall && !me.driving) buyWall(nearWall); else if (nearChest && !me.driving) openChest(nearChest); else useCar(); }
    if (e.code === 'KeyC' && !me.driving) me.slideWant = clock;
    if (e.code === 'KeyV') smoke();                        // C is the handbrake in a car
    if (e.code === 'KeyB') drink();
    if (e.code === 'Space' && me.driving) kickflip();
    if (e.code === 'KeyR' && !me.driving) reload();
    if (e.code === 'KeyF') throwSaber();
    if (e.code === 'KeyT' && nearMachine && !me.driving) useMachine(nearMachine, true);
    else if (e.code === 'KeyT' && W.lab && mode === 'playing' && !me.driving && nearCar()) { const list = kitsFor(car.id); car.kit = list[(list.indexOf(car.kit) + 1) % list.length]; sound.shift(); }
    if (e.code === 'KeyQ') grapple();
    if (e.code === 'Space' && !me.driving) { if (hook && hook.on) letGo(); else me.jumpWant = clock; }
    if (e.code === 'KeyM') { muted = !muted; louder(); pop(muted ? 'Sound off' : 'Sound on'); }
  });
  addEventListener('keyup', e => { keys.delete(e.code); if (e.code === 'Tab' && gun && mode === 'playing') openWheel(false); });
  ui.addEventListener('wheel', e => {                      // scroll through what you're carrying
    if (mode !== 'playing') return;
    e.preventDefault();
    if (me.driving || gun.wheel || clock - (gun.scrolled ?? -9) < 0.12) return;
    gun.scrolled = clock; const have = CLASSES.filter(c => me.arms[c]); switchTo(have[(have.indexOf(gun.cls) + (e.deltaY > 0 ? 1 : have.length - 1)) % have.length]);
  }, { passive: false });
  addEventListener('blur', pause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  setTimeout(warmUp, 60);
})();
