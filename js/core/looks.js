/* The graphics settings, behind the picture button in the search box. Every feature is set on its own, and four presets fill them all in.
   Standard is the lowest: how the game looks without any of this. Anything costly is only built into the shaders once it's asked for */
'use strict';

// name: what it's called, then its choices as [value, words], then what Standard, High definition, Ultra and Extreme set it to (as places in that list). Extreme is for big graphics cards
const OFF = [0, 'Off'], ON = [1, 'On'];
const LOOKS = {
  Picture: {
    size: ['Render resolution', [[0.5, '50%'], [0.75, '75%'], [1, '100%'], [1.25, '125%'], [1.5, '150%'], [2, '200%']], [2, 2, 4, 4]],
    edges: ['Anti-aliasing', [OFF, [2, '2x MSAA'], [4, '4x MSAA'], [8, '8x MSAA']], [2, 2, 2, 2]],
    crisp: ['Sharpening', [OFF, [0.12, 'Low'], [0.26, 'High']], [0, 1, 1, 1]],
    auto: ['Lower quality if it runs slowly', [OFF, ON], [1, 0, 0, 0]]
  },
  World: {
    far: ['Draw distance', [[0.7, 'Short'], [1, 'Medium'], [1.6, 'Long'], [2.4, 'Very long']], [1, 2, 3, 3]],
    detail: ['Level of detail', [[1.5, 'Low'], [1, 'Medium'], [0.7, 'High'], [0.45, 'Ultra']], [1, 2, 3, 3]],
    fine: ['Surface detail', [[0, 'Standard'], [1, 'High']], [0, 1, 1, 1]],
    slant: ['Texture filtering', [[0, 'Standard'], [8, '8x anisotropic'], [16, '16x anisotropic']], [0, 1, 2, 2]],
    grass: ['Grass', [OFF, [1, 'Low'], [2, 'High'], [3, 'Ultra']], [1, 2, 3, 3]],
    sky: ['Clouds', [[0, 'Standard'], [1, 'High'], [2, 'Volumetric']], [0, 1, 1, 2]],
    dust: ['Particles', [OFF, [1, 'Medium'], [2.5, 'High']], [1, 1, 2, 2]]
  },
  Lighting: {
    shadow: ['Shadow resolution', [[1024, 'Low'], [2048, 'Medium'], [4096, 'High'], [8192, 'Ultra']], [1, 2, 2, 3]],
    reach: ['Shadow distance', [[0, 'Near'], [110, 'Far'], [200, 'Very far']], [0, 1, 2, 2]],
    soft: ['Soft shadows', [OFF, ON], [0, 1, 1, 1]],
    nooks: ['Ambient occlusion', [OFF, [1, 'Low'], [2, 'High'], [3, 'Ultra']], [1, 2, 3, 3]],
    mirror: ['Reflections', [[1, 'Low'], [2, 'High'], [3, 'Screen space']], [0, 1, 2, 2]],
    lamps: ['Light from explosions and effects', [[2, 'Low'], [6, 'High'], [12, 'Ultra']], [0, 1, 2, 2]],
    lanterns: ['Light from lamps and signs', [OFF, [20, 'High'], [48, 'Ultra']], [0, 1, 1, 2]],
    shafts: ['Volumetric light', [OFF, [1, 'Low'], [2, 'High'], [3, 'Ultra']], [1, 2, 3, 2]]
  },
  Camera: {
    glow: ['Bloom', [OFF, [1, 'Low'], [1.35, 'High']], [1, 1, 2, 2]],
    focus: ['Depth of field when aiming', [OFF, ON], [0, 0, 1, 1]],
    blur: ['Motion blur', [OFF, [0.35, 'Low'], [0.8, 'High']], [0, 0, 0, 0]],
    corners: ['Vignette', [OFF, ON], [1, 1, 1, 1]],
    tone: ['Highlights', [[0, 'Standard'], [1, 'Filmic']], [0, 1, 1, 1]],
    grain: ['Film grain', [OFF, ON], [0, 0, 0, 0]],
    count: ['Frame rate counter', [OFF, ON], [0, 0, 0, 0]]
  }
};
const EVERY = Object.assign({}, ...Object.values(LOOKS)), PRESETS = ['Standard', 'High definition', 'Ultra', 'Extreme'];
const looks = {};
const preset = n => { for (const k in EVERY) if (k !== 'count') looks[k] = EVERY[k][1][EVERY[k][2][n]][0]; looks.count ??= 0; };
const presetNow = () => PRESETS.findIndex((_, n) => Object.keys(EVERY).every(k => k === 'count' || looks[k] === EVERY[k][1][EVERY[k][2][n]][0]));
preset(0);
try { const was = JSON.parse(localStorage.getItem('grimsby-graphics')) || {}, old = PRESETS.findIndex((_, n) => 'size' in was && Object.keys(EVERY).every(k => k === 'count' || !(k in was) || was[k] === EVERY[k][1][EVERY[k][2][n]][0]));
  if (old > 0) preset(old);        // settings added since it was saved go with the rest of the preset
  for (const k in EVERY) if (EVERY[k][1].some(([v]) => v === was[k])) looks[k] = was[k];
} catch { /* nothing saved, or no storage here */ }

// What the big shaders are built with
function lookDefines() {
  return (looks.fine ? '#define FINE\n' : '') + (looks.soft ? '#define SOFT\n' : '') + (looks.reach ? '#define FARSHADE\n' : '') + (looks.mirror > 2 ? '#define SCREEN\n' : '') + (looks.mirror > 1 ? '#define MORE 1.\n' : '') + (looks.lamps > 2 ? `#define LIGHTS ${looks.lamps}\n` : '') + (looks.lanterns ? `#define LANTERNS ${looks.lanterns}\n` : '') + (looks.slant ? '#define SLANT\n' : '');
}

{
  const box = document.getElementById('pictures'), rows = document.getElementById('p-rows'), sets = document.getElementById('p-presets'), picks = {};
  const show = () => { for (const k in picks) picks[k].value = String(looks[k]); const now = presetNow(); [...sets.children].forEach((b, i) => b.setAttribute('aria-pressed', i === now)); };
  const changed = () => { show(); try { localStorage.setItem('grimsby-graphics', JSON.stringify(looks)); } catch { /* lasts until the page is closed */ } refitted(); };
  PRESETS.forEach((name, n) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = name; b.addEventListener('click', () => { preset(n); changed(); }); sets.append(b); });
  for (const group in LOOKS) {
    const part = document.createElement('fieldset'), title = document.createElement('legend'); title.textContent = group; part.append(title);
    for (const k in LOOKS[group]) {
      const [name, list] = LOOKS[group][k], row = document.createElement('label'), pick = picks[k] = document.createElement('select');
      for (const [v, words] of list) pick.add(new Option(words, v)); pick.autocomplete = 'off'; pick.addEventListener('change', () => { looks[k] = +pick.value; changed(); }); row.append(name, pick); part.append(row);
    }
    rows.append(part);
  }
  document.getElementById('byimage').addEventListener('click', e => { e.preventDefault(); show(); box.showModal(); });
  document.getElementById('p-close').addEventListener('click', () => box.close());
  box.addEventListener('click', e => { if (e.target === box) box.close(); });
}
