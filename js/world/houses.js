/* Houses for the towns and roadsides, with the windmills and water towers among them. Given the kit from dress in buildings.js */
'use strict';

const crateOf = ({ add }) => function crate(X, Y, Z, s, c = [0.6, 0.44, 0.27]) {
  add('box', trs(X, Y + s, Z, 0, 0, 0, s * 1.94, s * 2, s * 1.94), ...c, MAT.planks); const d = c.map(v => v * 0.68), w = s * 0.26;
  for (const a of [-1, 1]) { for (const b of [-1, 1]) { add('soft', trs(X + a * s * 0.9, Y + s, Z + b * s * 0.9, 0, 0, 0, w, s * 2.05, w), ...d, MAT.wood); add('soft', trs(X, Y + s + a * s * 0.9, Z + b * s * 0.93, 0, 0, 0, s * 2, w, w * 0.8), ...d, MAT.wood); add('soft', trs(X + b * s * 0.93, Y + s + a * s * 0.9, Z, 0, 0, 0, w * 0.8, w, s * 2), ...d, MAT.wood); } add('soft', trs(X, Y + s, Z + a * s * 0.96, 0, 0, a * 0.78, s * 2.3, w * 0.8, w * 0.4), ...d, MAT.wood); add('soft', trs(X + a * s * 0.96, Y + s, Z, 0, a * 0.78, 0, w * 0.4, w * 0.8, s * 2.3), ...d, MAT.wood); }
};
const towerOf = ({ rnd, add, free }) => (x, z) => {
  if (!free(x, z, 2)) return false;
  const y = terrain(x, z), wood = [0.4, 0.28, 0.19], mill = rnd.chance(0.5), q = rnd(0, TAU), top = mill ? 8 : 5.4, n0 = scenery.length;
  for (const a of [-1, 1]) for (const b of [-1, 1]) add('cyl', between([x + a * 1.4, y - 0.4, z + b * 1.4], [x + a * (mill ? 0.25 : 1.05), y + top, z + b * (mill ? 0.25 : 1.05)], 0.11), ...wood);
  for (const k of [1.6, 3.4]) add('box', trs(x, y + k, z, 0, 0, 0, 2.3 - k * (mill ? 0.27 : 0.1), 0.12, 2.3 - k * (mill ? 0.27 : 0.1)), ...wood);
  if (mill) { const M = trs(x, y + top, z, q); for (let i = 0; i < 10; i++) add('box', mul(M, mul(trs(0, 0, 0.5, 0, 0, i / 10 * TAU), trs(0, 0.85, 0, 0.4, 0, 0, 0.34, 1.3, 0.04))), 0.75, 0.74, 0.7); add('sphere', mul(M, trs(0, 0, 0.5, 0, 0, 0, 0.2)), 0.5, 0.2, 0.15); add('box', mul(M, trs(0, 0, -0.9, 0, 0, 0, 0.05, 0.8, 1)), 0.7, 0.2, 0.15); }
  else { add('cyl', trs(x, y + 6.7, z, 0, 0, 0, 1.6, 2.6, 1.6), 0.5, 0.36, 0.25); for (const k of [5.8, 7.5]) add('cyl', trs(x, y + k, z, 0, 0, 0, 1.64, 0.1, 1.64), 0.22, 0.22, 0.24); add('cone', trs(x, y + 8.5, z, 0, 0, 0, 1.8, 1.1, 1.8), 0.4, 0.2, 0.15); }
  prop('rock', n0, solid({ x, z, r: 1.5, h: y + top, tall: true })); return true;
};
// A building on a street or beside a road. Each map has its own kinds: adobe, brick and false-fronted saloons in the
// desert, painted cabins in the snow, cottages in the woods, beach huts on the coast
const houseOf = ({ rnd, B, TOP, add, free, crate }) => {
  const facing = (x, z) => { let best = rnd.int(0, 3), low = W.roads.gap(x, z) - 1; for (const i of [0, 1, 2, 3]) { const g = W.roads.gap(x + Math.sin(i * Math.PI / 2) * 7, z + Math.cos(i * Math.PI / 2) * 7); if (g < low) { low = g; best = i; } } return best; };        // the nearest road, if there's one about
  return (x, z, toward) => {
    const hx = rnd(3, 4.8), hz = rnd(3, 4.8), y = terrain(x, z), n = toward === undefined ? facing(x, z) : toward, night = W.stars > 0 ? 0.95 : 0.12, desert = W.biome === 'desert';
    if (!free(x, z, Math.max(hx, hz) + 0.6)) return false;
    W.homes.push({ x, z, hx, hz, n });
    const kind = desert ? rnd.pick(['adobe', 'adobe', 'saloon', 'saloon', 'brick', 'barn']) : { arctic: 'cabin', forest: rnd.pick(['cottage', 'cottage', 'barn']), tropics: 'hut' }[W.biome], gable = !desert || kind === 'barn', h = gable ? rnd.pick([2.9, 3.2, 3.2, 5.4]) : rnd.pick([3.4, 3.8, 4.4, 6.4]);
    const skin = { adobe: [B.blocks || [[0.8, 0.6, 0.4]], MAT.plaster], saloon: [[[0.5, 0.33, 0.22], [0.62, 0.5, 0.38], [0.44, 0.24, 0.2], [0.38, 0.46, 0.44]], MAT.planks], brick: [[[0.6, 0.32, 0.24], [0.68, 0.42, 0.3], [0.52, 0.3, 0.26]], MAT.brick], barn: [[[0.55, 0.14, 0.1], [0.4, 0.27, 0.19], [0.32, 0.36, 0.3]], MAT.planks], cabin: [[[0.66, 0.13, 0.11], [0.82, 0.6, 0.18], [0.16, 0.3, 0.45], [0.2, 0.38, 0.28], [0.85, 0.85, 0.82]], MAT.planks], cottage: [[[0.8, 0.74, 0.6], [0.5, 0.48, 0.44], [0.62, 0.36, 0.26], [0.86, 0.84, 0.78]], rnd.pick([MAT.plaster, MAT.blocks, MAT.brick])], hut: [[[0.98, 0.66, 0.6], [0.5, 0.82, 0.82], [1, 0.86, 0.5], [0.94, 0.94, 0.9], [0.62, 0.8, 0.5]], MAT.planks] }[kind];
    const c = rnd.pick(skin[0]).map(v => v * rnd(0.92, 1.08)), mat = skin[1], dark = c.map(v => v * 0.6), wood = [0.36, 0.25, 0.17], trim = kind === 'cabin' || kind === 'hut' ? [0.93, 0.93, 0.9] : kind === 'cottage' ? [0.3, 0.2, 0.13] : wood, sign = hsl(rnd(0, 1), 0.55, 0.42), glass = [1, 0.74, 0.36, night], STONE = B.rock.map(v => v * 1.15 + 0.06);
    const F = n % 2 ? hx : hz, wide = n % 2 ? hz : hx, at = (px, py, pz, ...q) => mul(trs(x, y, z, n * Math.PI / 2), trs(px, py, pz, ...q)), box = (px, py, pz, w, H0, d, col, e = 0, mesh = 'soft') => add(mesh, at(px, py, pz, 0, 0, 0, w, H0, d), ...col, e);       // +z is the street side
    box(0, h / 2 - 1, 0, wide * 2, h + 2, F * 2, c, mat, 'box'); box(0, -0.2, 0, wide * 2 + 0.25, 1.1, F * 2 + 0.25, STONE, MAT.blocks, 'box');
    if (kind !== 'adobe') for (const s of [-1, 1]) for (const k of [-1, 1]) { if (mat === MAT.brick || mat === MAT.blocks) for (let i = 0; i < h / 0.5 - 1; i++) box(s * (wide - (i % 2 ? 0.16 : 0.26)), 0.6 + i * 0.5, k * (F - (i % 2 ? 0.26 : 0.16)), i % 2 ? 0.38 : 0.58, 0.44, i % 2 ? 0.58 : 0.38, STONE.map(v => v * (1.1 + (i % 3) * 0.06)), MAT.concrete); else box(s * wide, h / 2 + 0.2, k * F, 0.2, h - 0.4, 0.2, trim, MAT.wood); }
    // A window in the wall q quarter turns round from the front
    const lamp = rnd.chance(0.75), shut = kind === 'cottage' || kind === 'cabin' || kind === 'hut' || (kind === 'adobe' && rnd.chance(0.5)), shutter = hsl(rnd(0, 1), 0.4, 0.34), flowers = !desert && W.biome !== 'arctic';
    const win = (q, u, Y, w = 1.05, H0 = 1.05) => {
      const P = mul(at(0, 0, 0, q * Math.PI / 2), trs(u, Y, q % 2 ? wide : F)), p = (px, py, pz, a, b, d, col, e = 0, pitch = 0, yaw = 0) => add('soft', mul(P, trs(px, py, pz, yaw, pitch, 0, a, b, d)), ...col, e);
      add('box', mul(P, trs(0, 0, 0.01, 0, 0, 0, w, H0, 0.06)), ...(lamp || rnd.chance(0.5) ? glass : [0.08, 0.11, 0.15, MAT.gloss]));
      for (const s of [-1, 1]) { p(s * w * 0.53, 0, 0.05, 0.11, H0 + 0.2, 0.12, trim, MAT.wood); p(0, s * H0 * 0.53, 0.05, w + 0.2, 0.11, 0.12, trim, MAT.wood); if (shut) { p(s * (w * 0.5 + 0.34), 0, 0.05, 0.5, H0 + 0.08, 0.05, shutter, MAT.wood, 0, s * 0.12); for (let i = -2; i < 3; i++) p(s * (w * 0.5 + 0.34), i * H0 * 0.18, 0.085, 0.4, 0.05, 0.03, shutter.map(v => v * 0.7), 0, 0, s * 0.12); } }
      p(0, 0, 0.045, 0.05, H0, 0.05, trim); p(0, H0 * 0.1, 0.045, w, 0.05, 0.05, trim); p(0, -H0 * 0.53 - 0.08, 0.13, w + 0.34, 0.09, 0.3, mat === MAT.plaster ? dark : trim, MAT.wood);
      if (flowers && rnd.chance(0.6)) { p(0, -H0 * 0.53 + 0.04, 0.24, w + 0.1, 0.2, 0.24, wood, MAT.wood); for (let i = 0; i < 5; i++) { add('leafy', mul(P, trs((i - 2) * w * 0.22, -H0 * 0.53 + 0.2, 0.26, i, 0, 0, 0.16, 0.13, 0.14)), ...W.leaf, MAT.leaves); add('daisy', mul(P, trs((i - 2) * w * 0.22 + 0.04, -H0 * 0.53 + 0.31, 0.3, i, 0.3, 0, 0.08, 0.12, 0.08)), ...hsl((i * 0.13 + 0.92) % 1, 0.85, 0.62)); } }
      if (kind === 'adobe' || kind === 'brick') p(0, H0 * 0.53 + 0.16, 0.04, w + 0.5, 0.2, 0.14, kind === 'brick' ? STONE : wood, kind === 'brick' ? MAT.concrete : MAT.wood);
    };
    const levels = h > 5 ? [1.55, h - 1.55] : [1.55];
    for (const Y of levels) { for (const s of [-1, 1]) { win(0, s * wide * 0.6, Y); win(2, s * wide * 0.5, Y, 0.9, 0.95); } for (const q of [1, 3]) if (rnd.chance(0.7)) win(q, rnd(-0.4, 0.4) * F, Y, 0.95, 0.95); } if (levels.length > 1) win(0, 0, levels[1]);
    // The way in
    box(0, 1.05, F + 0.02, 1.4, 2.3, 0.08, [0.06, 0.05, 0.05], 0, 'box'); for (const q of [-1, 1]) box(q * 0.78, 1.1, F + 0.07, 0.18, 2.4, 0.16, trim, MAT.wood); box(0, 2.33, F + 0.07, 1.86, 0.2, 0.18, trim, MAT.wood);
    if (kind === 'saloon' || kind === 'adobe') for (const q of [-1, 1]) { add('soft', at(q * 0.34, 1.1, F + 0.1, q * 0.3, 0, 0, 0.6, 1.1, 0.06), ...wood, MAT.wood); for (let i = -2; i < 3; i++) add('box', at(q * 0.34, 1.1 + i * 0.18, F + 0.14, q * 0.3, 0, 0, 0.44, 0.06, 0.03), ...wood.map(v => v * 1.5)); }
    else { box(0, 1.08, F + 0.06, 1.28, 2.2, 0.08, kind === 'barn' ? dark : sign, MAT.wood); for (const q of [-1, 1]) for (const Y of [0.62, 1.55]) box(q * 0.3, Y, F + 0.11, 0.44, 0.7, 0.03, (kind === 'barn' ? dark : sign).map(v => v * 0.75), MAT.wood); add('sphere', at(0.5, 1.05, F + 0.15, 0, 0, 0, 0.05), 0.9, 0.7, 0.25, MAT.metal); }
    add('cylFar', at(1.12, 2.05, F + 0.14, 0, 0, 0, 0.09, 0.05, 0.09), 0.12, 0.12, 0.14); add('sphere', at(1.12, 1.92, F + 0.16, 0, 0, 0, 0.08, 0.11, 0.08), 1, 0.82, 0.5, 0.35 + night * 0.6); box(0, 0.03, F + 0.75, 1.9, 0.16, 0.5, STONE, MAT.blocks);
    // The roof
    let top = h;
    if (gable) {
      const R0 = kind === 'hut' ? F * 0.62 : F * 0.78, out = 0.55, run = F + out, up = R0 * run / F, l = hypot(run, up), a = Math.atan2(up, run), snowy = W.biome === 'arctic', tin = kind === 'barn' || (kind === 'hut' && rnd.chance(0.5)), thatch = kind === 'hut' && !tin, rc = snowy ? [0.24, 0.22, 0.24] : tin ? rnd.pick([[0.55, 0.56, 0.58], [0.5, 0.3, 0.22], [0.36, 0.48, 0.44]]) : thatch ? [0.72, 0.58, 0.32] : rnd.pick([[0.5, 0.24, 0.17], [0.3, 0.3, 0.34], [0.42, 0.3, 0.22]]);
      top = h + R0 + 0.15; for (const s of [-1, 1]) {
        add('wedge', at(0, h + R0 / 2, s * F / 2, s > 0 ? 0 : Math.PI, 0, 0, wide * 2 - 0.02, R0, F), ...c, mat); add('box', at(0, h + R0 - up / 2 + 0.1, s * run / 2, 0, s * a, 0, wide * 2 + 0.9, thatch ? 0.34 : 0.16, l + 0.1), ...rc, tin ? MAT.tin : thatch ? MAT.knit : MAT.tiles);
        if (snowy) { add('soft', at(0, h + R0 - up / 2 + 0.26, s * run / 2, 0, s * a, 0, wide * 2 + 0.8, 0.2, l * 0.96), ...TOP); for (let i = 0; i < 7; i++) { const I = rnd(0.15, 0.45); add('coneFar', at((i - 3) * wide * 0.3, h + R0 - up - I / 2 + 0.02, s * run, 0, Math.PI, 0, 0.045, I, 0.045), 0.85, 0.94, 1, 0.12); } }
        for (const e of [-1, 1]) add('soft', at(e * (wide + 0.44), h + R0 - up / 2 + 0.06, s * run / 2, 0, s * a, 0, 0.09, 0.3, l + 0.12), ...trim, MAT.wood); if (!thatch) add('cyl', at(0, h + R0 - up - 0.02, s * (run + 0.04), 0, 0, Math.PI / 2, 0.08, wide * 2 + 0.9, 0.08), ...(tin ? rc : dark), MAT.metal);
        for (let i = 1; i < 4; i++) { const w = F * (1 - i / 4), sx = n % 2 ? w : wide, sz = n % 2 ? wide : w; if (s > 0) solid({ box: true, x, z, hx: sx, hz: sz, h: y + h + R0 * i / 4 + 0.15 }); }
      }
      add('cyl', at(0, h + R0 + 0.2, 0, 0, 0, Math.PI / 2, thatch ? 0.26 : 0.13, wide * 2 + 0.95, thatch ? 0.26 : 0.13), ...(snowy ? TOP : rc.map(v => v * 0.8)), thatch ? MAT.knit : 0);
      for (const s of [-1, 1]) { const P = mul(at(0, 0, 0, s * Math.PI / 2), trs(0, h + R0 * 0.36, wide)); add('cyl', mul(P, trs(0, 0, 0, 0, Math.PI / 2, 0, 0.38, 0.1, 0.38)), ...trim, MAT.wood); add('cyl', mul(P, trs(0, 0, 0.02, 0, Math.PI / 2, 0, 0.29, 0.1, 0.29)), ...glass); for (const [w, H0] of [[0.05, 0.6], [0.6, 0.05]]) add('box', mul(P, trs(0, 0, 0.08, 0, 0, 0, w, H0, 0.03)), ...trim); }      // round window under the ridge
      if (!thatch) { const u = rnd.pick([-1, 1]) * wide * 0.55, v = -F * 0.4; box(u, h + R0 * 0.75, v, 0.75, R0 + 1.3, 0.75, kind === 'cottage' ? STONE : [0.52, 0.3, 0.24], kind === 'cottage' ? MAT.blocks : MAT.brick, 'box'); box(u, h + R0 * 1.25 + 0.7, v, 0.95, 0.16, 0.95, STONE, MAT.blocks); add('tube', at(u, h + R0 * 1.25 + 0.95, v, 0, 0, 0, 0.18, 0.4, 0.18), 0.6, 0.34, 0.24); if (snowy) add('sphere', at(u, h + R0 * 1.25 + 0.8, v, 0, 0, 0, 0.5, 0.12, 0.5), ...TOP); }
      if (kind === 'barn') { box(0, h - 0.4, F + 0.06, 1.5, 1.3, 0.1, dark, MAT.planks); for (const s of [-1, 1]) add('soft', at(0, h - 0.4, F + 0.13, 0, 0, s * 0.72, 1.85, 0.12, 0.05), ...trim, MAT.wood); add('cyl', at(0, h + 0.75, F + 0.7, 0, Math.PI / 2, 0, 0.07, 1.5, 0.07), ...wood, MAT.wood); }
    } else {
      box(0, h, 0, wide * 2 + 0.3, 0.3, F * 2 + 0.3, dark, mat === MAT.planks ? MAT.wood : MAT.plaster); box(0, h + 0.13, 0, wide * 2 - 0.5, 0.1, F * 2 - 0.5, c.map(v => v * 0.75), MAT.plaster);
      for (const s of [-1, 1]) { box(s * (wide - 0.05), h + 0.35, 0, 0.3, 0.5, F * 2 + 0.1, c, mat); box(0, h + 0.35, s * (F - 0.05), wide * 2 + 0.1, 0.5, 0.3, c, mat); if (kind === 'adobe') for (let i = -2; i <= 2; i++) if (rnd.chance(0.7)) box(i * wide * 0.45, h + 0.72, s * (F - 0.05), wide * 0.24, 0.3, 0.3, c, MAT.plaster); }
      if (kind === 'saloon') { box(0, h + 0.85, F, wide * 2 + 0.3, 1.7, 0.25, c.map(v => v * 1.12), MAT.planks); box(0, h + 1.75, F, wide * 1.1, 0.4, 0.27, c.map(v => v * 1.12), MAT.planks); for (const [w, Y] of [[wide * 2 + 0.6, 1.62], [wide * 1.1 + 0.3, 1.98]]) box(0, h + Y, F + 0.04, w, 0.14, 0.42, trim, MAT.wood); box(0, h + 0.8, F + 0.16, wide * 1.45, 0.86, 0.08, trim, MAT.wood); box(0, h + 0.8, F + 0.19, wide * 1.35, 0.72, 0.08, sign); for (let i = 0; i < 6; i++) box((i - 2.5) * wide * 0.19, h + 0.8, F + 0.25, wide * 0.11, 0.34 - (i * 7 % 3) * 0.05, 0.03, [0.95, 0.9, 0.75]); for (let i = -4; i <= 4; i++) box(i * wide * 0.24, h - 0.2, F + 0.14, 0.1, 0.32, 0.22, trim, MAT.wood); }
      else if (kind === 'brick') for (let i = -5; i <= 5; i++) box(i * wide * 0.18, h - 0.26, F + 0.1, wide * 0.09, 0.24, 0.16, STONE, MAT.concrete); else for (let i = -2; i <= 2; i++) add('cyl', at(i * wide * 0.4, h - 0.45, F, 0, Math.PI / 2, 0, 0.11, 0.9, 0.11), ...wood, MAT.bark);
      if (rnd.chance(0.5)) { const u = rnd(-0.5, 0.5) * wide; add('cyl', at(u, h + 0.75, -F * 0.4, 0, 0, 0, 0.55, 1.1, 0.55), 0.46, 0.3, 0.18, MAT.wood); for (const k of [0.45, 1.05]) add('cyl', at(u, h + k, -F * 0.4, 0, 0, 0, 0.57, 0.07, 0.57), 0.25, 0.25, 0.28, MAT.metal); }
    }
    // Porch, if there's one: decking, posts with braces, a rail, a rocking chair
    if (kind === 'saloon' || kind === 'barn' ? rnd.chance(0.9) : kind === 'hut' || rnd.chance(0.55)) {
      const pc = kind === 'saloon' || gable ? (W.biome === 'arctic' ? [0.24, 0.22, 0.24] : dark) : sign; add('soft', at(0, 2.75, F + 0.78, 0, 0.14, 0, wide * 2, 0.1, 1.7), ...pc, gable ? MAT.tiles : MAT.planks); if (W.biome === 'arctic') add('soft', at(0, 2.86, F + 0.78, 0, 0.14, 0, wide * 1.96, 0.14, 1.6), ...TOP); box(0, 0.06, F + 0.85, wide * 2, 0.2, 1.6, wood, MAT.planks);
      for (const q of [-1, 1]) { box(q * (wide - 0.15), 1.35, F + 1.5, 0.15, 2.6, 0.15, trim, MAT.wood); add('soft', at(q * (wide - 0.42), 2.36, F + 1.5, 0, 0, q * 0.78, 0.08, 0.75, 0.08), ...trim, MAT.wood); box(q * (wide * 0.5 + 0.55), 0.95, F + 1.5, wide - 1.25, 0.08, 0.1, trim, MAT.wood); for (let i = 0; i < 5; i++) box(q * (1.2 + i * (wide - 1.45) / 4), 0.55, F + 1.5, 0.05, 0.78, 0.05, trim); }
      const u = rnd.pick([-1, 1]) * wide * 0.55; box(u, 0.55, F + 0.6, 0.55, 0.07, 0.5, wood, MAT.wood); add('soft', at(u, 0.95, F + 0.38, 0, -0.2, 0, 0.55, 0.8, 0.06), ...wood, MAT.wood); for (const q of [-1, 1]) add('soft', at(u + q * 0.25, 0.32, F + 0.6, 0, 0, 0, 0.05, 0.5, 0.5), ...wood, MAT.wood);
    }
    const back = rnd(0, 1); if (back < 0.4) { for (let i = 0; i < 12; i++) add('cyl', at((i % 4 - 1.5) * 0.3 + (Math.floor(i / 4) % 2) * 0.12 + wide * 0.35, 0.25 + Math.floor(i / 4) * 0.26, -F - 0.4, 0, Math.PI / 2, 0, 0.14, 0.7, 0.14), 0.46 + (i % 3) * 0.05, 0.33, 0.21, MAT.bark); }      // firewood
    else if (back < 0.7) { add('cyl', at(-wide * 0.7, 0.6, -F - 0.45, 0, 0, 0, 0.36, 1.1, 0.36), 0.42, 0.29, 0.18, MAT.wood); for (const k of [0.3, 0.9]) add('cyl', at(-wide * 0.7, k, -F - 0.45, 0, 0, 0, 0.375, 0.06, 0.375), 0.25, 0.25, 0.28, MAT.metal); add('cyl', at(-wide * 0.7, h / 2 + 0.6, -F - 0.12, 0, 0, 0, 0.05, h - 1.2, 0.05), 0.4, 0.42, 0.45, MAT.metal); }
    solid({ box: true, x, z, hx, hz, h: y + h + 0.15 });
    for (let i = rnd.int(0, 3); i > 0; i--) {             // barrels and crates to hide behind
      const s = rnd(0.4, 0.6), P = at(rnd(-wide, wide), 0, F + rnd(2.2, 3.4)), X = P[12], Z = P[14], Y = terrain(X, Z), n0 = scenery.length; if (!free(X, Z, 0.7)) continue;
      if (rnd.chance(0.5)) { add('cyl', trs(X, Y + s, Z, 0, 0, 0, s * 0.74, s * 2.1, s * 0.74), 0.46, 0.3, 0.18, MAT.wood); add('cyl', trs(X, Y + s, Z, 0, 0, 0, s * 0.81, s * 1.1, s * 0.81), 0.46, 0.3, 0.18, MAT.wood); for (const k of [0.2, 0.62, 1.38, 1.82]) add('cyl', trs(X, Y + s * k, Z, 0, 0, 0, s * (k > 0.5 && k < 1.5 ? 0.84 : 0.77), 0.07, s * (k > 0.5 && k < 1.5 ? 0.84 : 0.77)), 0.24, 0.24, 0.27, MAT.metal); prop('light', n0, solid({ x: X, z: Z, r: s * 0.8, h: Y + s * 2 })); }
      else { crate(X, Y, Z, s); prop('light', n0, solid({ box: true, x: X, z: Z, hx: s, hz: s, h: Y + s * 2.05 })); }
    }
    return true;
  };
};
// A whole town of them, in rough rows
function town({ rnd, inside, fill, plant, house, tower }, zone) {
  const n = Math.floor((zone.r - 6) / 14.5);
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) if (hypot(i, j) * 14.5 < zone.r && rnd.chance(0.85)) for (let t = 0; t < 4; t++) if (house(zone.x + i * 14.5 + rnd(-1.5, 1.5), zone.z + j * 14.5 + rnd(-1.5, 1.5))) break;
  fill(Math.round(zone.r * zone.r / 240), () => { const [x, z] = inside(zone.r * 1.08); return house(zone.x + x, zone.z + z); }, 700);
  fill(2, () => { const [x, z] = inside(zone.r); return tower(zone.x + x, zone.z + z); }); fill(5, () => { const [x, z] = inside(zone.r); return plant(zone.x + x, zone.z + z); });
}
