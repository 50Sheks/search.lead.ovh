/* Finding guns on large maps: chests, guns sold on walls, and whatever people drop when they die */
'use strict';
const { rules } = require('./world');
const { navOf } = require('./bots');
const { FIND, TIERS, STORE, ARMS, THROWN, STOREY } = rules;

const near = (p, o, r = FIND.reach) => p.alive && !p.car && Math.hypot(p.x - o.x, p.z - o.z) < r && Math.abs(p.y - o.y) < 2.4;
const pick = list => list[Math.floor(Math.random() * list.length)];
// The nearest clear spot to where the map wants each chest, on the same floor
function shelve(w, id) {
  const nav = navOf(id), reached = (x, y, z) => { const n = nav.near(x, y, z); return n >= 0 && Math.hypot(nav.x[n] - x, nav.z[n] - z) < 1.6 && Math.abs(nav.y[n] - y) < 0.6; };
  return w.chests ||= w.W.loot.map(o => {
    let high; const y = (x, z) => o.pad ? o.pad.y + o.level * STOREY : w.terrain(x, z);
    for (let i = 0; i < 160; i++) {
      const l = 0.62 * Math.sqrt(i), x = o.x + Math.cos(i * 2.4) * l, z = o.z + Math.sin(i * 2.4) * l; if (o.pad && (Math.abs(x - o.pad.x) > o.pad.ex - 1.2 || Math.abs(z - o.pad.z) > o.pad.ez - 1.2 || w.floorAt(x, z, y() + 0.1) < y() - 0.3)) continue;
      if (Math.hypot(x, z) < w.W.arena - 4 && [[0, 0], [0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8]].every(([a, b]) => !w.blocked(x + a, y(x, z) + 0.5, z + b) && !w.blocked(x + a, y(x, z) + 1.6, z + b)) && ((high = o.pad && !o.pad.storeys) || reached(x, y(x, z), z))) return { high, x, y: y(x, z), z, golden: !!o.golden };
    }
  }).filter(Boolean);
}
class Goods {
  constructor(m) { this.m = m; this.chests = shelve(m.world, m.map).map((c, n) => ({ ...c, n, state: 'shut', at: 0 })); this.walls = m.world.W.racks.map((r, n) => ({ n, id: r.id, x: r.x + Math.sin(r.yaw), y: r.y, z: r.z + Math.cos(r.yaw) })); this.lying = new Map(); this.n = 0; }
  all() { return { t: 'goods', chests: this.chests.map(c => [+c.x.toFixed(2), +c.y.toFixed(2), +c.z.toFixed(2), c.golden ? 1 : 0, c.state === 'shut' ? 0 : 1]), lying: [...this.lying.values()].map(o => this.about(o)) }; }
  about(o) { return { k: o.k, id: o.id, x: +o.x.toFixed(2), y: +o.y.toFixed(2), z: +o.z.toFixed(2), ammo: o.ammo, spare: o.spare, chest: o.chest, by: o.by?.id }; }
  lay(o, secs) { o.k = ++this.n; o.until = this.m.now() + secs * 1000; this.lying.set(o.k, o); if (this.lying.size > 60) this.gone(this.lying.values().next().value); this.m.tell({ t: 'lie', ...this.about(o) }); return o; }
  gone(o) { if (this.lying.delete(o.k)) this.m.tell({ t: 'gone', k: o.k }); }

  // A tier by its odds, then something from it that isn't in their hands already. No power-ups or wonder weapons
  roll(p, golden) {
    const tiers = TIERS.map(t => ({ w: golden ? t.golden : t.odds, arms: t.arms.filter(id => STORE[id] && id !== 'sidearm') })).filter(t => t.w && t.arms.length); let n = Math.random() * tiers.reduce((s, t) => s + t.w, 0);
    const t = tiers.find(t => (n -= t.w) < 0) || tiers[0], fresh = t.arms.filter(id => p.thrown !== id && !Object.values(p.arms).some(A => A.id === id)); return pick(fresh.length ? fresh : t.arms);
  }
  open(p, n) {
    const c = Number.isInteger(n) && this.chests[n]; if (!c || c.state !== 'shut' || !near(p, c)) return; const cost = c.golden ? FIND.golden : FIND.chest; if (p.cash < cost) return;
    this.m.pay(p, -cost); Object.assign(c, { state: 'rolling', at: this.m.now() + FIND.roll * 1000, by: p, prize: this.roll(p, c.golden) }); this.m.tell({ t: 'chest', n: c.n, state: 'rolling', prize: c.prize });
  }
  buy(p, n) {
    const w = Number.isInteger(n) && this.walls[n]; if (!w || !near(p, w)) return; const S = ARMS[w.id], mine = p.arms[S.cls]?.id === w.id, price = mine ? rules.refillOf(this.m.mode, w.id) : rules.priceOf(this.m.mode, w.id); if (p.cash < price || mine && this.full(p, w.id)) return;
    p.cash -= price; this.give(p, { id: w.id });
  }
  full(p, id) { const A = p.arms[ARMS[id].cls], S = ARMS[id]; return A.ammo >= S.mag && A.spare >= (S.spare ?? S.mag * 8); }
  // Into their hands. What it takes the place of goes on the floor, unless it's more of the same
  give(p, o) {
    const m = this.m, T = THROWN[o.id]; if (T) { if (p.thrown !== 'saber') this.lay({ id: p.thrown, x: o.x ?? p.x, y: o.y ?? p.y, z: o.z ?? p.z }, FIND.lie); p.thrown = o.id; }
    else { const S = ARMS[o.id], old = p.arms[S.cls]; if (old && old.id === o.id && o.ammo !== undefined) { old.spare = Math.min(S.spare ?? S.mag * 8, old.spare + o.ammo + o.spare); p.socket?.tell({ t: 'ammo', id: o.id, ammo: old.ammo, spare: old.spare, got: true }); return; }
      if (old && old.id !== o.id && old.id !== 'sidearm') this.lay({ ...old, x: o.x ?? p.x, y: o.y ?? p.y, z: o.z ?? p.z }, FIND.lie); m.arm(p, o.id); if (o.ammo !== undefined) Object.assign(p.arms[S.cls], { ammo: o.ammo, spare: o.spare }); }
    if (p.bot && !T) { p.gun = rules.GUN_IDS.indexOf(o.id); p.drawn = m.now() + 300; } p.socket?.tell({ t: 'kit', bought: o.id, ...m.kit(p) });
  }
  take(p, k) {
    const o = Number.isInteger(k) && this.lying.get(k); if (!o || !near(p, o) || (o.by && o.by !== p) || (THROWN[o.id] && (p.thrown === o.id || this.m.blades.some(b => b.by === p)))) return;
    if (!THROWN[o.id] && o.ammo !== undefined && p.arms[ARMS[o.id].cls]?.id === o.id && p.arms[ARMS[o.id].cls].spare >= (ARMS[o.id].spare ?? ARMS[o.id].mag * 8)) return; this.gone(o); this.give(p, o);
  }
  // Whatever they were holding stays where they fell
  dead(v) { const A = this.m.inHand(v) || Object.values(v.arms || {})[0]; if (A && A.id !== 'sidearm' && A.ammo + A.spare > 0) this.lay({ id: A.id, ammo: A.ammo, spare: A.spare, x: v.x, y: this.m.world.floorAt(v.x, v.z, v.y + 0.3), z: v.z }, FIND.lie); }
  tick(now) {
    for (const c of this.chests) {
      if (c.state === 'rolling' && now >= c.at) { c.state = 'spent'; c.at = now + FIND.shut * 1000; const p = c.by, o = this.lay({ id: c.prize, x: c.x, y: c.y + 0.3, z: c.z, chest: c.n, by: p }, 12); if (p.bot && p.alive) { this.gone(o); if (near(p, c, 8)) this.give(p, { id: c.prize }); } }
      else if (c.state === 'spent' && now >= c.at) { c.state = 'shut'; c.by = null; this.m.tell({ t: 'chest', n: c.n, state: 'shut' }); }
    }
    for (const o of this.lying.values()) if (now >= o.until) this.gone(o);
  }
}
module.exports = { Goods };
