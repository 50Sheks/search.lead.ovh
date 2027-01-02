/* The HTML of the game itself: heads-up display, menus and settings. Styled by css/game.css */
'use strict';

/* ================= Page furniture ================= */
const ui = document.createElement('div');
ui.id = 'game';
ui.hidden = true;
ui.innerHTML = `

<canvas></canvas>
<canvas data-id="ghost" style="pointer-events:none" hidden></canvas>
<div class="layer edge"></div><div class="layer perk" data-id="perk"></div><div class="layer hurt" data-id="hurt"></div><div class="layer lit" data-id="lit"></div><div class="layer numb" data-id="numb"></div><div class="sores" data-id="sores"><i hidden></i><i hidden></i><i hidden></i><i hidden></i><i hidden></i></div><div class="layer aura" data-id="aura"></div><div class="layer camo" data-id="camo" hidden></div>
<div class="layer scope" data-id="scope">
<canvas class="shade" data-id="shade"></canvas><canvas class="tube" data-id="tube"></canvas>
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
<div class="aim" data-id="aim"><i></i><i></i><i></i><i></i></div><svg class="hit" data-id="hit" viewBox="-26 -26 52 52"><path d="M-8-8-18-18M8-8 18-18M-8 8-18 18M8 8 18 18"/><path d="M-8-8-18-18M8-8 18-18M-8 8-18 18M8 8 18 18"/></svg>
<div class="corner" style="left:24px;top:20px"><div class="num" data-id="cash" style="color:#ffc861">0</div><div class="small" data-id="score"></div><div class="small" data-id="wave"></div></div>
<canvas data-id="radar" width="360" height="360" style="position:absolute;right:24px;top:20px;width:180px;height:180px"></canvas>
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
  <label for="g-aim">Aiming sensitivity</label><input id="g-aim" data-id="aimspeed" type="range" min="20" max="150" step="5"><span data-id="aimnote"></span>
  <label for="g-dpi">Mouse DPI</label><small data-id="rawnote"></small><span><input id="g-dpi" data-id="dpi" type="number" min="50" max="50000" step="any"> DPI</span>
  <label for="g-fov">Field of view</label><input id="g-fov" data-id="fov" type="range" min="70" max="125"><span data-id="fovnote"></span>
  <label for="g-vol">Volume</label><input id="g-vol" data-id="vol" type="range" min="0" max="100"><span data-id="volnote"></span>
</div>
<dl data-id="keys">
  <dt>W A S D</dt><dd>Move</dd>
  <dt>Shift</dt><dd>Sprint</dd>
  <dt>Space</dt><dd>Jump, hold in the air to boost</dd>
  <dt>Jump at a wall</dt><dd>Wall run or climb</dd>
  <dt>C</dt><dd>Slide, or crouch when standing still</dd>
  <dt>Z</dt><dd>Lie down, or get up</dd>
  <dt>Left click</dt><dd>Fire</dd>
  <dt>Right click</dt><dd>Aim</dd>
  <dt>R</dt><dd>Reload</dd>
  <dt class="alone">Tab or 1-7</dt><dd class="alone">Weapons</dd>
  <dt class="versus">1-7</dt><dd class="versus">Weapons</dd>
  <dt class="versus">Tab</dt><dd class="versus">Scores</dd>
  <dt class="alone">Space again</dt><dd class="alone">Wingsuit, once you've boosted</dd>
  <dt class="alone">Q</dt><dd class="alone">Grappling hook (S: swing, Space: let go)</dd>
  <dt class="versus">G</dt><dd class="versus">Killstreak</dd>
  <dt class="versus">Q</dt><dd class="versus">Choose guns</dd>
  <dt>F</dt><dd>Throw melee weapon</dd>
  <dt class="alone">E</dt><dd class="alone">Use, buy, get in or out</dd>
  <dt class="versus">Hold E</dt><dd class="versus">Plant or defuse</dd>
  <dt class="alone">T</dt><dd class="alone">Re-roll effect (upgrade machine)</dd>
  <dt>V</dt><dd>Smoke</dd>
  <dt>B</dt><dd>Drink</dd>
  <dt>M</dt><dd>Mute</dd>
  <dt class="alone">Shift in car</dt><dd class="alone">Nitrous</dd>
  <dt class="alone">C in car</dt><dd class="alone">Handbrake</dd>
  <dt class="alone">R in gun truck</dt><dd class="alone">Swap between wheel and gun</dd>
  <dt class="alone">Space in car</dt><dd class="alone">Kickflip</dd>
</dl>
<div data-id="first" hidden><span>Starting weapon</span><div class="firsts" role="group" aria-label="Starting weapon"></div></div>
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
