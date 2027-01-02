/* The programs that run on the graphics card */
'use strict';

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
uniform mat4 VP; uniform vec3 eye; uniform float now; out vec3 vN, vL; out vec4 vP; flat out vec4 vC; flat out vec3 vK;        // vP: where it is, and how far it has faded in
void main() {
  vK = vec3(length(m0.xyz), length(m1.xyz), length(m2.xyz)); vL = p * vK;       // where on the part this is, in metres
  // m0.w: how far off this part can be seen, or 0 for no limit. Coming into range, big things fade up out of the haze and small ones grow from nothing
  float in1 = m0.w > 0. ? clamp((m0.w - distance(m3.xz, eye.xz)) / (m0.w * .14), 0., 1.) : 1.; bool big = m0.w > 200.;
  vec4 w = vec4((m0.xyz * p.x + m1.xyz * p.y + m2.xyz * p.z) * (big ? step(.001, in1) : in1) + m3.xyz, 1.);
#ifdef FINE
  if (c.a < -12.5 && c.a > -13.5 && vK.y < 1.3) { float up = clamp(w.y - m3.y, 0., 1.2), gust = sin(now * 1.3 + w.x * .22 + w.z * .17) * .6 + sin(now * 3.1 + w.x * .9 - w.z * .7) * .25; w.xz += vec2(.8, .5) * gust * up * .16; }       // grass and small leaves move in the wind. Not trees, or the snow on them would be left behind
#endif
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
#ifndef LIGHTS
#define LIGHTS 2
#endif
#ifndef MORE
#define MORE 0.
#endif
in vec3 vN, vL; in vec4 vP; flat in vec4 vC; flat in vec3 vK; out vec4 o; uniform mat4 LP;
#define vW vP.xyz
${AIR}
uniform vec3 eye, low, high; uniform float now, mist; uniform vec4 lp[LIGHTS]; uniform vec3 lc[LIGHTS]; uniform sampler2DShadow sm; uniform mediump sampler2D grains; uniform float grain, wet; uniform vec3 rock, alt, bounce; uniform vec2 tops; uniform vec3 crags; uniform vec4 cone; uniform vec4 vent; uniform vec4 city; uniform vec3 pave; uniform sampler2D lands; uniform sampler2D roads; uniform vec2 road; uniform samplerCube around; uniform float mirror;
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
    u = mat == 4 ? vec2(g.x + g.y, g.z) : mat == 5 ? vec2(g.x + g.y * .56, g.z) : mat == 13 ? vW.xz + vW.y * .74 : vec2(atan(g.x, g.y) * .159155, g.z);
    if (mat == 6 || mat == 18) { vec3 a = abs(n); u = a.y > .6 ? q.xz : a.x > a.z ? q.zy : q.xy; }
    if (mat == 7 && vC.a < -7.2) { vec3 a = abs(n); u = (a.y > .7 ? q.xz : a.x > a.z ? q.zy : q.xy) ; if (vC.a < -7.35) { vec2 b = u * vec2(13., 17.) + vec2(big.x, big.y) * 9.; float k = smoothstep(.46, .52, noise(b) * .7 + noise(b * 2.3 + 7.) * .3), j = smoothstep(.56, .6, noise(b * 1.4 + 31.)); c *= mix(1.12, .62, k); c = mix(c, c * vec3(1.75, 1.45, 1.2), j * (1. - k)); } u *= vec2(8., 5.); seenAt *= 7.; }       // clothes: the same weave, far finer and laid flat, and blotches for camouflage
  } else { seenAt = px * .5; c *= .92 + .16 * noise(u * vec2(.7, .35)); }
#ifdef SLANT
  vec2 at = u * h.xy; vec4 m = mat > 8 && mat < 13 || mat == 15 || mat == 16 ? textureGrad(skins, vec3(at, float(mat)), dFdx(at), dFdy(at)) : textureLod(skins, vec3(at, float(mat)), log2(.55 + seenAt * h.z));       // walls and roofs stay sharp seen from the side
#else
  vec4 m = textureLod(skins, vec3(u * h.xy, float(mat)), log2(.55 + seenAt * h.z));
#endif
  if (mat == 18 && max(big.x, max(big.y, big.z)) > 4.) m = vec4(mix(.5, m.r, .4), m.g * .4, m.b, m.a * .4);       // a yard's worth of it is smoother
  gl = m.b; c = c * (m.r * 2. + h.w * n.y - vec3(0., .12, .16) * m.a) + m.g;
  n = relief(n, m.r, (mat == 4 ? .0006 : mat == 6 ? .0008 : mat == 5 ? .006 : mat == 7 ? (vC.a < -7.2 ? .0005 : .0035) : mat < 9 || mat == 17 ? .008 : mat == 12 ? .09 : mat == 9 ? .03 : .045) * exp(-dist * .045)); return c;
}
#endif
bool inTown(vec2 p) { return city.z > 0. ? length(p) < city.z : max(abs(p.x), abs(p.y)) < -city.z; }
/* The better versions, only here if they're switched on: see looks.js */
#if defined(SOFT) || defined(FARSHADE)
uniform highp sampler2D bare; uniform sampler2DShadow sm2; uniform mat4 LP2;       // bare: the same shadows as sm, but as plain depths
vec2 disk(int i, float n, float a) { float t = float(i) * 2.39996 + a; return sqrt((float(i) + .5) / n) * vec2(cos(t), sin(t)); }
float shadeNear(vec3 s, float a) {
#ifdef SOFT
  float z = s.z - .0005, sum = 0., many = 0.;          // what's in the way, and how far above: the further, the softer the edge
  for (int i = 0; i < 10; i++) { float d = textureLod(bare, s.xy + disk(i, 10., a) * .0045, 0.).r; if (d < z) { sum += d; many++; } }
  if (many < .5) return 1.;
  float r = clamp((z - sum / many) * .1, .0004, .0045), t = 0.; for (int i = 0; i < 20; i++) t += textureLod(sm, vec3(s.xy + disk(i, 20., a) * r, z - r * .22), 0.); return t / 20.;
#else
  float t = 0.; for (int i = 0; i < 8; i++) t += textureLod(sm, vec3(s.xy + disk(i, 8., a) * .0007, s.z - .0007), 0.); return t / 8.;
#endif
}
float shadeAt(vec3 p) {
  float a = fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584)))) * 6.2832, by = 1., on = 1.; vec3 s = (LP * vec4(p, 1.)).xyz * .5 + .5; vec2 q = abs(s.xy - .5); float off = smoothstep(.44, .49, max(q.x, q.y));
  if (off < 1.) by = shadeNear(s, a);
#ifdef FARSHADE
  if (off > 0.) { s = (LP2 * vec4(p, 1.)).xyz * .5 + .5; q = abs(s.xy - .5); float edge = max(q.x, q.y); if (edge < .49) { on = 0.; for (int i = 0; i < 6; i++) on += textureLod(sm2, vec3(s.xy + disk(i, 6., a) * .0006, s.z - .0012), 0.); on = mix(on / 6., 1., smoothstep(.42, .49, edge)); } }
#endif
  return mix(by, on, off);
}
#endif
#if defined(SCREEN) && defined(LAND)
// What the last picture shows in the direction of a reflection: follows it across the screen until it goes behind something
uniform sampler2D before; uniform highp sampler2D beforeFar; uniform mat4 was; uniform float had;
vec4 echo(vec3 p, vec3 q) {
  float t = .35 + .5 * fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584)))), last = 0.;
  for (int i = 0; i < 30; i++) {
    vec4 c = was * vec4(p + q * t, 1.); if (c.w < .3) break; vec2 u = c.xy / c.w * .5 + .5; if (u.x < 0. || u.y < 0. || u.x > 1. || u.y > 1.) break;
    float d = textureLod(beforeFar, u, 0.).r;
    if (d > 1.2 && c.w > d + .03 && c.w - d < max(.7, (t - last) * 1.5)) {
      float a = last, b = t; for (int k = 0; k < 5; k++) { float m = (a + b) * .5; c = was * vec4(p + q * m, 1.); if (c.w > textureLod(beforeFar, c.xy / c.w * .5 + .5, 0.).r) b = m; else a = m; }
      c = was * vec4(p + q * b, 1.); u = c.xy / c.w * .5 + .5; vec2 e = smoothstep(vec2(0.), vec2(.12), min(u, 1. - u)); return vec4(min(textureLod(before, u, 0.).rgb, vec3(6.)), e.x * e.y * had);
    }
    last = t; t = t * 1.17 + .12;
  }
  return vec4(0.);
}
#endif
#ifdef LANTERNS
uniform vec4 posts[LANTERNS]; uniform vec3 shines[LANTERNS];
// Street lamps, signs and lit shop fronts: whichever are nearest. They fade out by 24 m, so most can be passed over at once
vec3 lanternsAt(vec3 n) {
  vec3 t = vec3(0.);
  for (int i = 0; i < LANTERNS; i++) {
    vec3 d = posts[i].xyz - vW; float q = dot(d, d); if (posts[i].w <= 0. || q > 576.) continue;
    float k = 1. - q / 576., a = posts[i].w * k * k / (1. + q * .35); t += shines[i] * a / (1. + a * .45) * (max(dot(n, d) * inversesqrt(q + .01), 0.) * .92 + .08);
  }
  return t / (1. + dot(t, vec3(.12)));       // several together level off as well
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
  float px = fw.x + fw.z + .002; if (grain > 0.) base *= .8 + .4 * noise(vW.xz * .8); base = mix(rock, base, smoothstep(.42, .62, n.y)); base = mix(mix(base, crags, smoothstep(tops.x - 2.5, tops.x + 2.5, vW.y)), vec3(.9, .93, .97), smoothstep(tops.y - 1.5, tops.y + 1.5, vW.y)); base = mix(base, vec3(.12, .5, .6), step(vW.y, wet));
  #ifdef CITY
  vec2 q = abs(mod(vW.xz + city.x * .5, city.x) - city.x * .5); bool town = inTown(vW.xz); if (town && min(q.x, q.y) < city.y) base = rock;
  if (!town && city.z < 0.) base = texture(lands, vW.xz / 840. + .5).rgb * (.8 + .4 * noise(vW.xz * .8)); if (vW.y < wet) base = vec3(.12, .5, .6);
  #else
  const bool town = false;
  #endif
  if (!town && road.x > 0. && n.y > .5 && max(abs(vW.x), abs(vW.z)) < road.x * .5 - 1.) base = mix(vec3(.17, .173, .185), base, smoothstep(road.y - .02, road.y + .12 + px, textureLod(roads, vW.xz / road.x + .5, 0.).x));
 #else
  if (facade && abs(n.y) < .5) { vec2 f = abs(fract((vec2(abs(n.x) > .5 ? vW.z : vW.x, vW.y - .3)) / vec2(2.4, 3.2)) - .5); base = mix(base, vec3(.09, .12, .17), step(f.x, .3) * step(f.y, .28)); }
 #endif
#elif !defined(LAND)
  // The material comes first, called from this one place: every extra call adds seconds to how long this takes to build
  vec2 e2 = normalize(n.xz + 1e-5), wu = abs(n.y) > .7 ? vW.xz : vec2(vW.x * e2.y - vW.z * e2.x, vW.y); float wpx = fwidth(wu.x) + fwidth(wu.y) + .001;
  bool windows = facade && abs(n.y) < .5; float id = floor(fract(dot(base, vec3(37.1, 91.7, 53.3))) * 64.), kind = floor(id / 9.); vec3 wall = base;
  int stuff = windows ? (kind == 1. || kind == 2. || kind == 5. ? 9 : kind == 4. ? 15 : 10) : mat > 3 && seen > .22 ? mat : 0;
  if (stuff > 0) wall = made(stuff, base, n, dist, wu, wpx, gloss);
  // Gun bodies: how long the normal is says how dark each part is, and edges have 1 added. The finish wears off those first
  float worn = 0.; bool cutOut = vC.a < -1. && abs(fract(-vC.a * 10.) - .2) < .06 && vC.a > -7.;
  if (cutOut) { float k = length(vN) * vK.x; worn = step(1.35, k); k -= worn; worn *= mat > 4 ? .3 : .55 + .45 * noise(vL.zy * 90. + vL.x * 40.); wall *= k; wall = mix(wall, wall * 1.55 + .035, worn); }
  if (!windows) base = wall; else {                         // rows of windows, some with the lights on
      vec2 u = vec2(abs(n.x) > .5 ? vW.z : vW.x, vW.y - .3) / vec2(2.4, 3.2), f = fract(u);
#ifdef SLANT
      vec4 k = textureGrad(skins, vec3(u, 19. + kind), dFdx(u), dFdy(u));
#else
      vec4 k = textureLod(skins, vec3(u, 19. + kind), log2(.55 + wpx * 90.));
#endif
            // the whole window, its panes, its sill
      float blur = clamp(wpx * .8 - .5, 0., 1.), z = noise(floor(u) + floor(id * 3.7)); vec3 luck = fract(z * vec3(7.31, 31.7, 91.1));
      float on = mix(step(1. - city.w, z), city.w, blur), blind = step(.55, luck.x) * step(.84 - .48 * luck.y, f.y) * (1. - blur);                              // some blinds are down
      base = mix(mix(wall, wall * .45 + .1, k.r), vec3(.62, .61, .58), k.b * .8) * (1. - .12 * k.a);
      lamp = mix(vec3(1., .78, .42), vec3(.72, .86, 1.), step(.72, luck.z)) * (.65 + .35 * luck.y) * (1. - .45 * blind);
      lit = k.g * on * .92; gloss = k.g * (1. - on) * .8 * (1. - blind); base = mix(base, mix(vec3(.08, .11, .16), vec3(.55, .53, .47), blind * (1. - on)), k.g);
  }
#else
  float broad = noise(vW.xz * .3), grit = noise(vW.xz * 7.) * exp(-dist * .06), px = fw.x + fw.z + .002;
#ifdef CITY
  bool town = inTown(vW.xz); vec3 other = alt, cliff = rock; if (!town && city.z < 0.) { base = texture(lands, vW.xz / 840. + .5).rgb; other = base * vec3(.88, .8, .74); cliff = vec3(.4, .37, .33); }
  if (town) {        // streets, pavements and painted lines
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
#else
  const bool town = false; vec3 other = alt, cliff = rock;
#endif
  {                                                 // the ground: patches, texture, rock on steep slopes, water in the dips
    if (grain > 0.) base = mix(other, base, smoothstep(.32, .62, noise(vW.xz * .06) * .7 + noise(vW.xz * .23) * .3)) * (1. + grain * (noise(vW.xz * 1.6) + (dist < 90. ? noise(vW.xz * 6.) * exp(-dist * .05) : 0.) - 1.));
    base = mix(cliff, base, smoothstep(.42, .62, n.y));
    if (vW.y > tops.x - 5.) {                       // up a mountain: bare rock, then snow wherever it's not too steep to lie
      float f = vW.y + (noise(vW.xz * .13) - .5) * 7. + (noise(vW.xz * .9) - .5) * 2.4; vec3 crag = crags * (.62 + .5 * noise(vec2(vW.y * 1.3 + noise(vW.xz * .2) * 3., (vW.x + vW.z) * .12)) + .3 * noise(vW.xz * 2.3));
      base = mix(base, crag, smoothstep(tops.x - 1.2, tops.x + 1.2, f)); base = mix(base, vec3(.9, .93, .97) * (.92 + .1 * noise(vW.xz * 1.7)), smoothstep(tops.y - .8, tops.y + .8, f + (n.y - .93) * 22.));
    }
    float deep = wet - vW.y; if (deep > -.06) deep += (noise(vW.xz * .5) - .5) * .1;
    if (deep > 0.) { gloss = 1.; base = mix(vec3(.38, .78, .7), vec3(.03, .46, .58), min(1., deep * 3.)); n = normalize(vec3((noise(vW.xz * 2.2) - .5) * .09, 1., (noise(vW.zx * 2.2 + 9.) - .5) * .09));
#ifdef FINE
      vec2 w = vW.xz; float k = .1 / (1. + dist * .05);          // waves that move, and foam where it meets the shore
#define WAVE(P) (noise((P) * vec2(.7, 1.5) + now * vec2(.45, .3)) + .55 * noise(mat2(.8, .6, -.6, .8) * (P) * vec2(1.5, 3.1) - now * vec2(.5, .75)) + .22 * noise(mat2(.28, .96, -.96, .28) * (P) * vec2(3.7, 6.1) + now * vec2(1.1, -.8)))
      float h = WAVE(w); n = normalize(vec3((WAVE(w - vec2(.16, 0.)) - WAVE(w + vec2(.16, 0.))) * k / .32, 1., (WAVE(w - vec2(0., .16)) - WAVE(w + vec2(0., .16))) * k / .32));
      base = mix(base, vec3(.02, .3, .42), min(.6, deep * .5)); base = mix(base, vec3(.9, .95, .95), .75 * smoothstep(.13, .02, deep + (h - .9) * .07)); gloss = smoothstep(.0, .06, deep);
#endif
    }
  }
  if (!town && road.x > 0. && n.y > .5 && max(abs(vW.x), abs(vW.z)) < road.x * .5 - 1.) {        // tarmac
    vec4 q = textureLod(roads, vW.xz / road.x + .5, 0.); float H = road.y, big = broad, a = q.x + (noise(vW.xz * 1.3) - .5) * .35;
    float on = 1. - smoothstep(H - .02, H + .12 + px, a);
    if (q.x < H + 2.) {
      vec3 tar = vec3(.17, .173, .185) * (.8 + .3 * big + .35 * grit); tar = mix(tar, base, .3 * smoothstep(.62, .85, noise(vW.xz * .45 + 7.)) + .35 * smoothstep(H - 1.3, H, a));       // some of the land blows across it
      float fade = 1. / (1. + px * 5.), join = 1. - smoothstep(1.3, 1.8, abs(q.w)), line = (1. - smoothstep(.08, .08 + px, abs(q.y))) * step(q.x, 1.) * smoothstep(-.15, .15, q.z);
      line = max(line, 1. - smoothstep(.07, .07 + px, abs(q.x - H + .55))) * fade * join;
      tar = mix(tar, vec3(.82, .82, .78), line * (.6 + .35 * noise(vW.xz * 3.)));
      base = mix(base, tar, on); gloss *= 1. - on;
    }
  }
#endif
#ifdef LAND
  if (cone.w > 0.) {                                 // the volcano: ash, then lava in the lake and the streams. The same sums as streamGap in volcano.js
    vec2 c = vW.xz - cone.xy; float d = length(c);
    if (d < cone.z) {
      float t = (d - cone.w) / vent.w, f = max(t, 0.), a = atan(c.y, c.x) - vent.y - sin(f * 7.) * .18, lava = 0., big = noise(vW.xz * .8);
      float ash = 1. - smoothstep(.52, .84, d / cone.z + (noise(vW.xz * .11) - .5) * .3); base = mix(base, vec3(.115, .098, .1) * (.6 + .55 * big + .35 * noise(vW.xz * 2.9)), ash); gloss *= 1. - ash;
      if (d < cone.w) lava = 1. - smoothstep(vent.x + .45, vent.x + .95, vW.y); vec2 u = vW.xz + now * vec2(.1, .07);
      if (t > -.12 && t < 1.) {
        vec3 k = abs(mod(a - vec3(0., 2.1, 4.2) + 3.14159, 6.28318) - 3.14159) * d - cone.w / 14. * vec3(2.7, 1.6, 1.6) * (1. - .65 * f) * (1. - smoothstep(.85, 1., f)) * (t < 0. ? vec3(1., 0., 0.) : vec3(1.));
        float s = min(k.x, min(k.y, k.z)) + (big - .5) * .7, on = 1. - smoothstep(-.35, .1, s); if (on > lava) { lava = on; u = vec2(a * d * 1.3, d * .8 - now * .9); } base *= 1. - .6 * (1. - smoothstep(0., 1.4, s));
      }
      if (lava > 0.) {                                  // dark skin on top, splitting along bright seams
        float p = noise(u * .55 + 3.), w = noise(u * 1.1 + p * 2.2 + now * .04), seam = pow(1. - abs(w * 2. - 1.), 3.), heat = clamp(seam * .95 + (p - .5) * 1.1 + .1 + vent.z * .5, 0., 1.);
        lamp = mix(vec3(.2, .018, .008), vec3(1., .24, .02), smoothstep(.08, .6, heat)); lamp = mix(lamp, vec3(1.1, .72, .2), smoothstep(.62, 1., heat)); lit = lava; gloss = 0.;
      }
    }
  }
#endif
  float e = max(vC.a, 0.), sh = 1.;
  vec3 s = (LP * vec4(vW, 1.)).xyz * .5 + .5;
#if defined(SOFT) || defined(FARSHADE)
  if (dot(n, sun) > 0. || gloss > 0. || mat == 13) sh = shadeAt(vW + normalize(vN) * .035);
#else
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
#endif
#if defined(LAND) && !defined(QUICK)
  if (dist < 60. && gloss <= 0.) {       // little lumps and hollows catch the low sun
    n = relief(n, noise(vW.xz * 5.) + .5 * noise(vW.xz * 13.), .038 * exp(-dist * .07) * (.35 + min(grain, 1.)));
#ifdef FINE
    float close = exp(-dist * .16), m = noise(vW.xz * 29.) + .6 * noise(vW.xz * 71.); n = relief(n, m, .006 * close); base *= 1. + (m - .8) * .34 * close;
#endif
  }
#endif
#if defined(FINE) && !defined(LAND)
  if (stuff > 8 && dist < 26.) { float close = exp(-dist * .13), m = noise(wu * 47.) + .6 * noise(wu * 131.); n = relief(n, m, .0022 * close); base *= 1. + (m - .8) * .2 * close; }        // roughness you can see close up
#endif
  vec3 light = mix(low, high, n.y * .5 + .5) + sunlight * max(dot(n, sun), 0.) * sh;
  light += lampAt(lp[0], lc[0], n) + lampAt(lp[1], lc[1], n);
#if LIGHTS > 2
  for (int i = 2; i < LIGHTS; i++) if (lp[i].w > 0.) light += lampAt(lp[i], lc[i], n);
#endif
#ifdef LANTERNS
  light += lanternsAt(n);
#endif
#ifdef FINE
  if (mirror > 0.) { vec3 a = textureLod(around, n, 5. + MORE).rgb; light *= mix(vec3(1.), a / (dot(a, vec3(.33)) + .04), .1); }        // light takes on the colour of what it has bounced off
  if (mat == 13) light += sunlight * sh * vec3(.5, .56, .2) * (max(-dot(n, sun), 0.) * .8 + pow(max(-dot(v, sun), 0.), 5.) * .9);        // and comes through leaves
#endif
  vec3 col = base * light + high * .85 * pow(1. - max(dot(n, v), 0.), 3.) * .35;
#if !defined(LAND) && !defined(QUICK)
  if (cutOut && !shiny) { float m = max(dot(n, normalize(v + sun)), 0.); col += sunlight * sh * pow(m, 30.) * (.1 + .5 * worn) + mix(low, high, smoothstep(-.3, .9, reflect(-v, n).y)) * (mat == 4 ? .07 : .025); }        // a sheen on the steel
#endif
#ifdef FINE
  if (!shiny && gloss < .9) { float m = max(dot(n, normalize(v + sun)), 0.); col += sunlight * sh * max(dot(n, sun), 0.) * (mat == 4 ? pow(m, 48.) * .55 : mat == 13 || mat == 8 ? pow(m, 14.) * .05 : pow(m, 26.) * .09); }        // everything shines a little
#endif
#ifndef QUICK
  if (gloss > 0.) {                                         // water, car paint and glass: reflect sky, ground and sun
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
      env = mix(env, textureLod(around, q, shiny ? 0. : 5.2 + MORE - 2. * gloss).rgb, mirror); fr = shiny ? .13 + .82 * pow(1. - max(dot(n, v), 0.), 3.5) : fr;
      if (shiny) { float m = max(dot(q, sun), 0.); env += sunlight * sh * (pow(m, 900.) * 26. + pow(m, 40.) * .35); }
    }
    if (camo > 0. && camo < 2.75) { if (camo < 2.65) { float l = dot(env, vec3(.3, .55, .15)); l = l * l * 1.6 / (1. + .8 * l * l) + l * .1 + (1.5 * smoothstep(.17, .03, abs(q.y - .4)) + .35 * smoothstep(.09, .0, abs(q.y + .3))) * min(1., .04 + dot(light, vec3(.5))) + .5 * sh * pow(max(dot(q, sun), 0.), 14.); env = mix(base * 1.25, vec3(1.), smoothstep(.9, 2.4, l) * .75) * l; fr = .93; } else { env *= mix(vec3(1.), base * 1.9, .3); fr = max(fr, .42); } }
#endif
#if defined(SCREEN) && defined(LAND)
    if (mirror > 0.) { env = mix(env, textureLod(around, q, 1.5).rgb, .7); vec4 e = echo(vW + n * .05, q); env = mix(env, e.rgb, e.a); fr = .06 + .9 * pow(1. - max(dot(n, v), 0.), 4.); }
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
#ifdef DEEP
// Clouds with some depth to them. The noise is flat, so slices of it are stacked up and blended to give it a height
float solid(vec3 p) { float i = floor(p.y), f = p.y - i; f *= f * (3. - 2. * f); return mix(noise(p.xz + i * vec2(37.3, 17.7)), noise(p.xz + (i + 1.) * vec2(37.3, 17.7)), f); }
// p.y: 0 at the bottom of the layer, 1 at the top. Flat underneath, heaped up on top
float cloudAt(vec3 p, bool fine) {
  float heap = noise(p.xz * .62 + 3.) * .6 + noise(p.xz * 1.7 + 7.) * .4, body = heap - (.73 - clouds * .30) - .34 * p.y * p.y; if (body < -.12) return 0.;
  float k = solid(p * vec3(4.2, 3.4, 4.2)) * .55 + (fine ? solid(p * vec3(10.3, 8., 10.3) + 5.) * .28 + solid(p * vec3(27., 17., 27.) + 9.) * .17 : .225);
  return clamp((body - (k - .42) * .42) * 5.5, 0., 1.) * smoothstep(0., .1, p.y) * smoothstep(1., .8, p.y);
}
// Follows the view up through the layer. a: how much of the sky behind it hides
vec4 cloudsAlong(vec3 v, float m) {
  const int N = 26; vec2 way = v.xz / (v.y + .13) * 1.5, drift = t * vec2(.011, .006); float left = 1., j = fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584))));
  float each = length(vec3(way * .5, .5)) / float(N); vec3 sum = vec3(0.), to = normalize(sun + vec3(0., .25, 0.)) * vec3(.13, .26, .13);
  float ahead = .55 + 1.5 * pow(max(m, 0.), 10.) + .35 * m * m; vec3 dim = mix(zen, fog, .5);
  for (int i = 0; i < N; i++) {
    float up = (float(i) + j) / float(N); vec3 p = vec3(way * (1. + up * .5) + drift, up).xzy; float a = cloudAt(p, true); if (a < .01) continue;
    float over = 0.; for (int k = 1; k < 5; k++) over += cloudAt(p + to * float(k) * .8, false) * .8; 
    float thin = 1. - exp(-a * each * 34.); vec3 lit = dim * (.78 + .4 * up) + sunlight * (exp(-over * 1.5) * ahead + .16 * exp(-over * .3)) * (1. - .35 * exp(-a * 5.));
    sum += lit * thin * left; left *= 1. - thin; if (left < .02) break;
  }
  return vec4(sum, 1. - left);
}
#endif
void main() {
  vec3 v = normalize(d); float y = max(v.y, 0.);
  vec3 c = airAt(v);
  float a = v.x * 3. + sin(v.z * 4. + t * .12) * .7;
  float band = exp(-pow((y - .42 - sin(a + t * .08) * .09) * 9., 2.));
  c += aurora * band * (.55 + .45 * sin(a * 9. + t * .5)) * .7;
  float m = dot(v, sun), over = 0.;
  if (y > .05) {                                         // clouds, lit through from behind near the sun
#ifdef DEEP
    vec4 q = cloudsAlong(v, m); float fade = smoothstep(.05, .22, y); over = q.a * fade; c = mix(c, q.rgb / max(q.a, .001), over);
#else
    vec2 p = v.xz / (y + .16) * 1.6 + t * vec2(.011, .006); 
#ifdef FINE
    p += (vec2(noise(p * 1.7 + 5.), noise(p * 1.7 + 11.)) - .5) * .35;
#define PUFF(P) (noise(P) * .5 + noise((P) * 2.1 + 7.) * .26 + noise((P) * 4.6 + 3.) * .13 + noise((P) * 9.7 + 1.) * .07 + noise((P) * 21. + 5.) * .04)
    float d = PUFF(p), lee = PUFF(p + normalize(sun.xz + 1e-4) * .16) + .5 * PUFF(p + normalize(sun.xz + 1e-4) * .38), thick = smoothstep(.55, 1., d), thru = exp(-max(lee * .667 - .42, 0.) * 5.);       // lit on the side towards the sun, dark on the other
    over = smoothstep(.70 - clouds * .3, .86 - clouds * .12, d) * smoothstep(.05, .24, y) * .92;
    c = mix(c, mix(zen, fog, .5) * (.95 - .35 * thick) + sunlight * thru * (.42 + .6 * pow(max(m, 0.), 8.)) * (1.1 - .45 * thick), over);
#else
    float d = noise(p) * .54 + noise(p * 2.1 + 7.) * .29 + noise(p * 4.6 + 3.) * .17;
    over = smoothstep(.72 - clouds * .3, .92 - clouds * .12, d) * smoothstep(.05, .24, y) * .8;
    c = mix(c, mix(zen, fog, .45) * (.72 + .3 * d) + sunlight * (.12 + .5 * pow(max(m, 0.), 6.)) * (1.15 - d), over);
#endif
#endif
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
  vec3 h = max(vec3(size.z * .0055), px * .5), s = (1. - smoothstep(h, h + px, e)) * clamp(.5 + .4 / px, .3, 1.); float bar = max(s.x, max(s.y, s.z)), hub = 1. - smoothstep(.55, .55 + px.x, size.z - max(e.x, max(e.y, e.z))); bar = max(bar, hub);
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
#ifndef TAPS
#define TAPS 8
#endif
vec2 U;       // the middle of a dot. u itself falls on the join between two, where rounding could pick either
float deep(vec2 p) { float d = textureLod(z, p, 0.).r * 2. - 1.; return 2. * k.z * k.w / (k.w + k.z - d * (k.w - k.z)); }
vec3 at(vec2 p) { float d = deep(p); return vec3((p * 2. - 1.) * k.xy * d, -d); }
#if TAPS == 8
// The same from the half-size picture, whose dots are every other one of the full one's. Far less to read
vec3 near(int x, int y) { ivec2 i = clamp(ivec2(gl_FragCoord.xy) + ivec2(x, y), ivec2(0), textureSize(wide, 0) - 1); float d = texelFetch(wide, i, 0).r; return vec3(((vec2(i * 2) + .5) * px * 2. - 1.) * k.xy * d, -d); }
#endif
float one(vec3 c, vec3 n, vec2 q, float r) { vec2 p = U + q; float w = textureLod(wide, p, 0.).r; vec3 v = vec3((p * 2. - 1.) * k.xy * w, -w) - c; float d = dot(v, v); return max(dot(v, n) - .012 * -c.z * .12 - .01, 0.) / (d + .02) * max(0., 1. - d / (r * r)); }
void main() {
  U = u - px * .5;
#ifdef WHOLE
  U = u;
#endif
#if TAPS > 8
  vec3 c = at(U);
#else
  vec3 c = near(0, 0);
#endif
  float far = -c.z; if (far > 50. || far < .123) { o = vec4(1., far, 0., 1.); return; }
#if TAPS > 8
  vec3 l = c - at(U - vec2(px.x, 0.)), m = at(U + vec2(px.x, 0.)) - c, b = c - at(U - vec2(0., px.y)), t = at(U + vec2(0., px.y)) - c;
#else
  vec3 l = c - near(-1, 0), m = near(1, 0) - c, b = c - near(0, -1), t = near(0, 1) - c;
#endif
  vec3 n = normalize(cross(abs(l.z) < abs(m.z) ? l : m, abs(b.z) < abs(t.z) ? b : t));
  float r = .85, a = (mod(gl_FragCoord.x, 4.) * 5. + mod(gl_FragCoord.y, 4.) * 7.) * .0982; vec2 s = min(vec2(r / far) / k.xy * .5, .16);
  vec2 e = vec2(cos(a), sin(a)), f = vec2(-e.y, e.x), g = (e + f) * .7071, h = (e - f) * .7071;
#if TAPS > 8
  float v = 0.; r = 1.3; s = min(vec2(r / far) / k.xy * .5, .2); for (int i = 0; i < TAPS; i++) { float t = float(i) * 2.39996 + a * 4.; v += one(c, n, vec2(cos(t), sin(t)) * s * (float(i) + .6) / float(TAPS), r); } v *= 9.5 / float(TAPS);
#else
  float v = one(c, n, e * s * .25, r) + one(c, n, -e * s * .55, r) + one(c, n, f * s * .4, r) + one(c, n, -f * s * .8, r) + one(c, n, g * s * .95, r) + one(c, n, -g * s * .35, r) + one(c, n, h * s * .65, r) + one(c, n, -h * s * .15, r);
#endif
  o = vec4(mix(pow(max(0., 1. - v * .24), 1.5), 1., max(smoothstep(28., 50., far), .8 * smoothstep(3., 1., far))), far, 0., 1.);
}`;
// Smoothed out, but not across edges. The pattern above repeats every four dots, so an average of 4 x 4 clears it away
const EVEN_FS = `#version 300 es
precision highp float; out vec4 o; uniform sampler2D a;
void main() {
  ivec2 i = ivec2(gl_FragCoord.xy), end = textureSize(a, 0) - 1; vec2 c = texelFetch(a, i, 0).rg; 
#ifndef AIRY
  if (c.g > 50.) { o = vec4(1., c.g, 0., 1.); return; }
#endif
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
// The same done properly: follows the light through the air in front of each dot, and adds up how much of it the sun reaches
const AIRY_FS = `#version 300 es
precision highp float; precision highp sampler2DShadow; in vec2 u; out vec4 o; uniform highp sampler2D far; uniform sampler2DShadow sm, sm2; uniform mat4 LP, LP2, cam; uniform vec3 eye, sun, k;        // k: lens across and up, and how thick the air is
void main() {
  float d = textureLod(far, u, 0.).r; vec3 v = mat3(cam) * vec3((u * 2. - 1.) * k.xy, -1.); float l = length(v), reach = min(d * l, 95.), sum = 0.; v /= l;
  float j = (mod(mod(gl_FragCoord.x, 4.) * 4. + mod(gl_FragCoord.y, 4.) * 7., 16.) + .5) / 16., each = reach / float(STEPS);
  for (int i = 0; i < STEPS; i++) {
    float t = (float(i) + j) * each; vec3 p = eye + v * t, s = (LP * vec4(p, 1.)).xyz * .5 + .5; vec2 q = abs(s.xy - .5); float on = 1.;
    if (max(q.x, q.y) < .49) on = textureLod(sm, vec3(s.xy, s.z - .0008), 0.);
#ifdef FARSHADE
    else { s = (LP2 * vec4(p, 1.)).xyz * .5 + .5; q = abs(s.xy - .5); if (max(q.x, q.y) < .49) on = textureLod(sm2, vec3(s.xy, s.z - .0012), 0.); }
#endif
    sum += on * exp(-t * .012 - max(p.y - eye.y, 0.) * .03);
  }
  float m = max(dot(v, sun), 0.); o = vec4(sum * each * k.z * (.08 + .2 * pow(m, 4.) + .34 * pow(m, 24.)), d, 0., 1.);
}`;
// Blurs whatever isn't at the distance being aimed at. The gun in your hands stays sharp
const FOCUS_FS = `#version 300 es
precision highp float; in vec2 u; out vec4 o; uniform sampler2D a; uniform highp sampler2D far; uniform vec4 k;       // k: the distance, how much, and one dot across and up
float off(vec2 p) { float d = textureLod(far, p, 0.).r; return d < 1.3 ? 0. : clamp(abs(1. / d - 1. / k.x) * k.x * .8 - .3, 0., 1.) * k.y; }
void main() {
  float r = off(u); vec4 t = vec4(textureLod(a, u, 0.).rgb, 1.); if (r < .4) { o = t; return; }
  float w = fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584)))) * 6.2832;
  for (int i = 0; i < 28; i++) { float q = sqrt((float(i) + .5) / 28.), n = float(i) * 2.39996 + w; vec2 p = u + vec2(cos(n), sin(n)) * q * r * k.zw; float s = smoothstep(q * r - 1.5, q * r, off(p)); t += vec4(min(textureLod(a, p, 0.).rgb, vec3(8.)), 1.) * s; }
  o = vec4(t.rgb / t.a, 1.);
}`;
// Smears the picture along the way the view has turned since the last one
const BLUR_FS = `#version 300 es
precision highp float; in vec2 u; out vec4 o; uniform sampler2D a; uniform highp sampler2D far; uniform mat4 cam, was; uniform vec3 eye, k;       // k: lens across and up, how much
void main() {
  float d = textureLod(far, u, 0.).r; vec3 c = textureLod(a, u, 0.).rgb; if (d < 1.3) { o = vec4(c, 1.); return; }
  vec4 p = was * vec4(eye + mat3(cam) * vec3((u * 2. - 1.) * k.xy, -1.) * d, 1.); vec2 v = p.w < .1 ? vec2(0.) : (u - (p.xy / p.w * .5 + .5)) * k.z; float l = length(v); if (l > .05) v *= .05 / l; if (l < .0006) { o = vec4(c, 1.); return; }
  float j = fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584)))), n = 1.; for (int i = 0; i < 12; i++) { vec2 q = u + v * ((float(i) + j) / 12. - .5); float w = textureLod(far, q, 0.).r < 1.3 ? 0. : 1.; c += textureLod(a, q, 0.).rgb * w; n += w; } o = vec4(c / n, 1.);
}`;
const LAST_FS = `#version 300 es
precision highp float; in vec2 u; out vec4 o; uniform sampler2D a, b, rays; uniform float glare; uniform vec3 beam; uniform vec3 px; uniform vec3 taste; uniform float film;       // px.z: sharpening. taste: darker corners, grain, and the time
// The picture is often made smaller than the screen and stretched by the browser, so it's sharpened a touch first. Never brighter or darker than what's around, so no halos
vec3 crisp() {
  vec2 i = 1. / px.xy; vec3 k = textureLod(a, u, 0.).rgb, A = textureLod(a, u + vec2(i.x, 0.), 0.).rgb, B = textureLod(a, u - vec2(i.x, 0.), 0.).rgb, C = textureLod(a, u + vec2(0., i.y), 0.).rgb, D = textureLod(a, u - vec2(0., i.y), 0.).rgb;
  return clamp(k + (k * 4. - A - B - C - D) * px.z, min(k, min(min(A, B), min(C, D))), max(k, max(max(A, B), max(C, D))));
}
void main() {
  vec3 c = (px.z > 0. ? crisp() : textureLod(a, u, 0.).rgb) + textureLod(b, u, 0.).rgb * glare; c = c * 1.05 + beam * textureLod(rays, u, 0.).r;
  if (film > 0.) {                                    // by the brightest of the three, so bright colours keep their hue, and only the very brightest go white
    float m = max(c.r, max(c.g, c.b)), k = m > .6 ? .6 + .4 * (1. - exp(-(m - .6) * 1.7)) : m; c *= k / max(m, .001); c = mix(c, vec3(k), .7 * smoothstep(1.1, 4., m));
  } else c = mix(c, .72 + .28 * (1. - exp(-(c - .72) * 2.6)), step(.72, c));                 // highlights roll off instead of clipping
  c = clamp(c, 0., 1.); c = mix(c, c * c * (3. - 2. * c), .4); c = max(mix(vec3(dot(c, vec3(.3, .59, .11))), c, 1.2), 0.);
  vec2 q = u - .5; c *= 1. - dot(q, q) * taste.x;
  if (taste.y > 0.) c += (fract(sin(dot(floor(u * px.xy), vec2(12.99, 78.23)) + taste.z) * 43758.55) - .5) * taste.y;
  o = vec4(c + (fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584)))) - .5) / 255., 1.);
}`;
const MOTE_VS = `#version 300 es
layout(location=0) in vec3 p; uniform mat4 VP; uniform vec3 eye; uniform float t, size, wind, fall; out float a;
void main() {
  vec3 w = p * 36. + vec3(t * wind + sin(t * .7 + p.y * 40.) * .4, -t * fall * (1.6 + p.x * 1.4), t * .5);
  w = eye + mod(w - eye, 36.) - 18.; float d = distance(w, eye);
  gl_Position = VP * vec4(w, 1.); gl_PointSize = clamp(size * (.6 + p.z) / d, 1., 14.); a = smoothstep(18., 9., d) * smoothstep(.4, 1.5, d);
}`;
const MOTE_FS = `#version 300 es
precision mediump float; in float a; out vec4 o; uniform vec3 color;
void main() { float r = length(gl_PointCoord - .5); if (r > .5) discard; o = vec4(color, a * .85); }`;
const SIGN_VS = `#version 300 es
layout(location=0) in vec3 p; uniform mat4 VP; uniform vec4 rect; uniform float z; out vec2 u; out vec3 dz; uniform vec3 eye;
void main() { vec3 w = vec3(rect.x + p.x * rect.z, rect.y + p.y * rect.w, z); u = vec2(p.x + .5, .5 - p.y); dz = w - eye; gl_Position = VP * vec4(w, 1.); }`;
const SIGN_FS = `#version 300 es
precision mediump float; in vec2 u; in vec3 dz; out vec4 o; uniform sampler2D tx; ${AIR}
void main() { vec4 c = texture(tx, u); if (c.a < .02) discard; float d = length(dz); o = vec4((mix(airAt(dz / d), c.rgb / c.a, clear(d))), c.a); }`;
