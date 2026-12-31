/* Who belongs where. Soldiers mostly keep to towns and anything else that's built up, vehicles drive the roads between them, and the
   biggest dinosaurs stay out in the open. None of it's a rule: it only makes some places likelier than others, so there are still surprises */
'use strict';

const BARRACKS = /bunker|station|petrol|carpark|castle|airport|oilfield|dishes|wreck/;
// How built up it is, from 0 in the middle of nowhere to 1 in town
function builtUp(x, z) {
  if (inTown(x, z) || W.townAt?.(x, z)) return 1; let n = W.sites.some(s => BARRACKS.test(s.kind) && siteGap(s, x, z) < 12) ? 0.85 : 0;
  for (const p of W.pads) if (hypot(p.x - x, p.z - z) < 30) n += 0.45; return Math.min(1, n);
}
// How much it likes the open country, and how much it likes a town
function haunts(T) {
  if (T.wet || T.air) return [1, 1]; if (T.kind === 'wheels') return [1, 0.15]; if (T.body === 'raptor') return [0.8, 0.8];
  if (T.boss) return T.dino ? T.war ? [1, 0.25] : [1, 0.05] : soldierly(T) ? [0.45, 1] : T.kind === 'tank' ? [1, 0.3] : T.kind === 'train' || T.side === 'wild' ? [1, 0.15] : [1, 0.6];
  if (T.flies) return [1, 0.9]; if (T.dino) return [1, 0.35]; if (T.hides) return [1, 0.15]; if (isSniper(T.id)) return [0.7, 0.9]; if (T.kind === 'baton') return [0.08, 1]; if (soldierly(T) || T.kind === 'postie') return [0.3, 1];
  return T.side === 'wild' ? T.where?.includes('city') ? [0.35, 1] : T.shy ? [1, 0.4] : [1, 0.12] : [0.8, 0.8];
}
// In a map that's all city everybody's everywhere, bar the dinosaurs too big for it
function taste(T, x, z) { if (W.lab || W.city && !W.mix && !(T.dino && T.boss)) return 1; const [open, town] = T.haunts ||= haunts(T); return lerp(open, town, builtUp(x, z)); }
// Somewhere for one of these to turn up. Nothing on wheels comes out of a hut
function haunt(T) {
  if (!T || W.lab) return arrival(); const spots = []; let all = 0;
  for (let i = 0; i < 5; i++) { const at = arrival(); let v = taste(T, at.x, at.z) ** 1.5 + 0.04; if (T.kind === 'wheels') v *= (at.hx !== undefined ? 0.1 : 1) * (W.roads.gap(at.x, at.z) < 6 ? 2.5 : 1); spots.push([at, v]); all += v; }
  let r = Math.random() * all; return (spots.find(q => (r -= q[1]) <= 0) || spots[0])[0];
}
const countOf = id => foes.reduce((n, f) => n + (f.type === id), 0) + faraway.reduce((n, m) => n + m.men.reduce((k, q) => k + (q.type === id), 0), 0), fewOf = (T, x, z) => T.kind === 'wheels' && !W.city && builtUp(x, z) < 0.5 ? T.few * 2 : T.few;
// The next of the round to turn up here: whoever's due if they suit the place, or somebody further down the list, or else a local instead of them
function nextUp(home) {
  const Q = wave.queue, fits = id => Math.random() < taste(TYPES[id], home.x, home.z) * 1.1; if (TYPES[Q[0]].boss || fits(Q[0])) return Q.shift();
  if (Math.random() < 0.3) for (let i = 1; i < Math.min(Q.length, 12); i++) if (fits(Q[i])) return Q.splice(i, 1)[0];
  const here = W.species.filter(T => T.from <= Math.max(1, wave.n) && !isSniper(T.id) && (!W.mix || homely(T, home.x, home.z)) && !(T.few && countOf(T.id) >= fewOf(T, home.x, home.z))), odds = T => T.share * taste(T, home.x, home.z) ** 2 * (T.kind === 'wheels' ? 3 : 1) / (T.pack || 1) ** 0.5;
  let r = Math.random() * here.reduce((n, T) => n + odds(T), 0); const T = here.find(T => (r -= odds(T)) <= 0), was = Q.shift(); if (!T) return was;
  if (T.kind === 'wheels') for (let i = T.heavy ? 2 : 1; i > 0 && Q.length && !TYPES[Q[0]].boss; i--) Q.shift();        // a truck stands in for a few on foot
  return T.id;
}
// Where a herd with nothing to do goes next: soldiers walk round the town, and patrols drive on up the road
function stroll(h) {
  const T = TYPES[h.kind], far = T.kind === 'wheels'; let best = null, most = -1;
  for (let i = 0; i < 5; i++) { const a = rand(0, TAU), q = far ? rand(40, 90) : rand(20, 55), x = h.x + Math.cos(a) * q, z = h.z + Math.sin(a) * q, v = (taste(T, x, z) + 0.1) * (far && W.roads.gap(x, z) < 6 ? 2 : 1) * Math.random() * (hypot(x, z) > W.arena - 12 ? 0.2 : 1); if (v > most) { most = v; best = [x, z]; } }
  return best;
}
// A tank on its rounds, a bit the worse for wear, with outriders
function patrol() {
  if (!TYPES.tank || foes.some(f => f.type === 'tank')) return; const f = arrive('tank'); f.hp = f.max * 0.45; for (let i = 0; i < 2; i++) if (TYPES.bike && foes.length < W.most + 10) spawn('bike', { x: f.x + rand(-9, 9), z: f.z + rand(-9, 9) });
}
