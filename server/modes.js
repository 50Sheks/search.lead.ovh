/* What each game mode adds: mark (how far someone on their own has got), begin, step (every update), kill, canSpawn, side, and show (what players are told) */
'use strict';
const { rules } = require('./world'), { PAY, RULES, LADDER, STORE } = rules;
const near = (p, o, r) => Math.hypot(p.x - o.x, p.z - o.z) < r && Math.abs(p.y - o.y) < 2.6;
const spot = (m, [x, z, y = m.world.terrain(x, z)]) => ({ x, z, y: m.world.floorAt(x, z, y + 0.3) });
const inside = (m, o, r) => { const n = [0, 0]; for (const p of m.live) if (near(p, o, r)) n[p.team]++; return n; };

const MODE = {
  // As dom, but everyone comes back at a flag their team has, near where the fighting is. p.wants: the one they asked for
  conq: {
    begin(m) { MODE.dom.begin(m); }, kill(m, by) { by.score += 100; }, step(m, dt, now) { MODE.dom.step(m, dt, now); }, show: m => MODE.dom.show(m), goal: (m, p) => MODE.dom.goal(m, p), wait: 7,
    fronts(m, p) {
      const F = m.o.flags, safe = F.map((f, i) => i).filter(i => F[i].own === p.team && !m.live.some(q => m.foes(p, q) && near(q, F[i], 16))); if (!safe.length) return m.world.bases[p.team]; if (safe.includes(p.wants)) return m.world.fronts[p.wants];
      const far = i => Math.min(...F.map((f, j) => f.own === p.team ? 1e9 : Math.hypot(f.x - F[i].x, f.z - F[i].z))); safe.sort((a, b) => far(a) - far(b)); return m.world.fronts[safe[Math.random() < 0.65 ? 0 : Math.floor(Math.random() * safe.length)]];
    }
  },
  tdm: { kill(m, by) { m.score(by, 100, 1); } },
  ffa: { mark: p => p.kills, kill(m, by) { m.score(by, 100); } },

  // k: how far each flag has been pulled, from -1 (Grimsby's) to 1 (Cleethorpes'). It stays with whoever has it until it's pulled past the middle
  dom: {
    begin(m) { m.o.flags = m.arena.flags.map(f => ({ ...spot(m, f), own: -1, k: 0, way: m.arena.flags.indexOf(f) })); m.o.next = 0; },
    step(m, dt, now) {
      for (const f of m.o.flags) {
        const n = inside(m, f, RULES.flag), d = Math.sign(n[1] - n[0]); if (d && n[0] && n[1]) continue;       // both there: nothing moves
        if (d) f.k = Math.max(-1, Math.min(1, f.k + d * dt / 4 * (1 + Math.min(2, Math.abs(n[1] - n[0]) - 1) * 0.35))); else if (f.own < 0) f.k *= 1 - dt * 0.3; else f.k += Math.sign((f.own ? 1 : -1) - f.k) * Math.min(dt / 6, Math.abs((f.own ? 1 : -1) - f.k));
        const was = f.own; if (f.own >= 0 && (f.own ? f.k < 0 : f.k > 0)) f.own = -1; if (Math.abs(f.k) === 1) f.own = f.k > 0 ? 1 : 0;
        if (f.own !== was) { m.stale = true; if (f.own >= 0) { m.tell({ t: 'say', what: 'flag', team: f.own, n: m.o.flags.indexOf(f) }); for (const p of m.live) if (p.team === f.own && near(p, f, RULES.flag)) { p.score += 100; m.pay(p, PAY.capture); } } }
      }
      if (now >= m.o.next) { m.o.next = now + 2000; for (const f of m.o.flags) if (f.own >= 0) m.score(null, 0, 1, f.own); }
    },
    show: m => ({ flags: m.o.flags.map(f => [f.own, +f.k.toFixed(2)]) }),
    goal(m, p) { const f = m.o.flags, want = f.filter(q => q.own !== p.team || (p.team ? q.k < 0.9 : q.k > -0.9)); return (want.length ? want : f).map(q => [q, Math.hypot(q.x - p.x, q.z - p.z) + p.whim * (m.big ? 45 : 20) * ((f.indexOf(q) + p.id) % 3)]).sort((a, b) => a[1] - b[1])[0][0]; }, wait: 6
  },

  kc: {
    begin(m) { m.o.tags = []; m.o.n = 0; },
    kill(m, by, v) { m.o.tags.push({ n: ++m.o.n, x: v.x, z: v.z, y: m.world.floorAt(v.x, v.z, v.y + 0.3), team: v.team, until: m.now() + 25e3 }); m.stale = true; if (m.o.tags.length > 40) m.o.tags.shift(); },
    step(m, dt, now) {
      for (const g of m.o.tags) for (const p of m.live) if (!g.gone && near(p, g, 1.5)) { g.gone = true; m.stale = true; m.tell({ t: 'say', what: p.team === g.team ? 'denied' : 'confirmed', who: p.id, n: g.n }); m.pay(p, PAY.tag); if (p.team !== g.team) m.score(p, 100, 1); }
      if (m.o.tags.some(g => g.gone || g.until < now)) { m.o.tags = m.o.tags.filter(g => !g.gone && g.until >= now); m.stale = true; }
    },
    show: m => ({ tags: m.o.tags.map(g => [g.n, +g.x.toFixed(1), +g.y.toFixed(1), +g.z.toFixed(1), g.team]) }),
    goal(m, p) { let best = null, d = 28; for (const g of m.o.tags) { const l = Math.hypot(g.x - p.x, g.z - p.z); if (l < d) { d = l; best = g; } } return best; }, wait: 0
  },

  hard: {
    begin(m) { m.o.i = 0; m.o.at = spot(m, m.arena.hills[0]); m.o.until = m.now() + RULES.move * 1000 + 8000; m.o.next = 0; m.o.own = -1; },
    step(m, dt, now) {
      if (now >= m.o.until) { m.o.i = (m.o.i + 1) % m.arena.hills.length; m.o.at = spot(m, m.arena.hills[m.o.i]); m.o.until = now + RULES.move * 1000; m.o.own = -1; m.stale = true; m.tell({ t: 'say', what: 'moved' }); }
      const n = inside(m, m.o.at, RULES.hill), own = n[0] && n[1] ? 2 : n[0] ? 0 : n[1] ? 1 : -1; if (own !== m.o.own) { m.o.own = own; m.stale = true; }
      if (now >= m.o.next) { m.o.next = now + 1000; if (own === 0 || own === 1) { for (const p of m.live) if (p.team === own && near(p, m.o.at, RULES.hill)) { p.score += 10; m.pay(p, 5); } m.score(null, 0, 1, own); } }
    },
    show: (m, now) => ({ hill: m.o.i, own: m.o.own, moves: Math.max(0, Math.round((m.o.until - now) / 1000)) }),
    goal: m => ({ ...m.o.at, way: m.big ? m.o.i : undefined }), wait: 5
  },

  gun: {
    mark: p => p.level,
    kill(m, by, v, how) {
      if (STORE[how.gun] && ['saber', 'axe', 'bat', 'katana'].includes(how.gun) && v.level > 0) { v.level--; v.score -= 100; }        // caught by a blade: back one
      by.level++; m.score(by, 100); if (m.over || !by.alive) return; m.arm(by, LADDER[by.level], true); by.gun = rules.GUN_IDS.indexOf(by.best); by.drawn = m.now() + 160; by.socket?.tell({ t: 'kit', level: by.level, ...m.kit(by) });
    },
    lost(m, v) { if (v.level > 0) { v.level--; v.score -= 100; } }, show: () => ({ of: LADDER.length })
  },

  // Rounds. o.att: the team attacking, who start on the -x side. o.phase: ready (buying), live, planted, done
  snd: {
    begin(m) { m.o.round = 0; m.o.begun = m.now(); m.o.att = 0; m.o.sites = m.arena.sites.map(s => spot(m, s)); MODE.snd.round(m, m.now() + 1500); },
    round(m, now) { m.o.round++; if (m.o.round > 1 && m.o.round % 2) m.o.att = 1 - m.o.att; Object.assign(m.o, { phase: 'ready', starts: now + RULES.getReady * 1000, ends: now + (RULES.getReady + m.M.time) * 1000, bomb: null, busy: null, spawning: true, site: Math.random() < 0.5 ? 0 : 1 }); m.shells = []; m.blades = []; m.streaks.clear(); for (const p of m.all) { p.alive = false; p.backAt = now; p.fresh = true; } m.stale = true; m.tell({ t: 'say', what: 'round', n: m.o.round, team: m.o.att, secs: RULES.getReady }); },
    canSpawn: m => m.o.spawning, side: (m, p) => p.team === m.o.att ? 0 : 1,
    end(m, team, why, now) { m.o.phase = 'done'; m.o.nextAt = now + 4500; m.o.busy = null; m.tell({ t: 'say', what: 'won', team, why }); for (const p of m.all) if (p.in) m.pay(p, p.team === team ? PAY.round : PAY.lost); m.score(null, 0, 1, team); },
    step(m, dt, now) {
      const o = m.o; if (o.phase === 'done') { if (now >= o.nextAt) MODE.snd.round(m, now); return; }
      // The first round waits a while for anyone still loading the map
      if (o.phase === 'ready' && o.round === 1 && now - o.begun < 20e3 && m.all.some(p => p.in && !p.bot && !p.ready)) { o.starts = Math.max(o.starts, now + RULES.getReady * 1000); o.ends = o.starts + m.M.time * 1000; }
      if (o.phase === 'ready') { if (now >= o.starts) { o.phase = 'live'; o.spawning = false; m.stale = true; } return; }
      const up = [0, 1].map(t => m.live.filter(p => p.team === t).length), def = 1 - o.att;
      // Planting and defusing: whoever is holding the button, standing still by it
      const job = o.phase === 'live' ? 'plant' : 'defuse', team = o.phase === 'live' ? o.att : def, places = o.phase === 'live' ? o.sites : [o.bomb], can = p => p && p.alive && p.held && p.team === team && places.some(s => near(p, s, job === 'plant' ? RULES.site : 1.9));
      if (o.busy && !can(o.busy.by)) { o.busy = null; m.stale = true; } if (!o.busy) { const p = m.live.find(can); if (p) { o.busy = { by: p, t: 0, x: p.x, z: p.z }; m.stale = true; } }
      if (o.busy) {
        if (Math.hypot(o.busy.by.x - o.busy.x, o.busy.by.z - o.busy.z) > 0.8) { o.busy.t = 0; o.busy.x = o.busy.by.x; o.busy.z = o.busy.by.z; } const p = o.busy.by; if ((o.busy.t += dt) >= RULES[job]) {
          o.busy = null; p.score += 200; m.pay(p, PAY.capture * 2); if (job === 'defuse') { MODE.snd.end(m, def, 'defused', now); return; }
          o.phase = 'planted'; o.bomb = { x: p.x, y: p.y, z: p.z }; o.ends = now + RULES.fuse * 1000; m.stale = true; m.tell({ t: 'say', what: 'planted', secs: RULES.fuse });
        }
      }
      if (now >= o.ends) { if (o.phase === 'planted') { m.tell({ t: 'boom', key: '', id: 'bomb', ...o.bomb }); MODE.snd.end(m, o.att, 'exploded', now); } else MODE.snd.end(m, def, 'time', now); return; }
      if (!m.all.some(p => p.in && p.ready)) return;
      if (!up[def] && up[o.att]) MODE.snd.end(m, o.att, 'killed', now); else if (!up[o.att] && o.phase === 'live') MODE.snd.end(m, def, 'killed', now);
    },
    left: (m, now) => (m.o.phase === 'ready' ? m.o.starts : m.o.ends) - now,
    show: (m, now) => ({ phase: m.o.phase, att: m.o.att, round: m.o.round, starts: m.o.phase === 'ready' ? Math.max(0, m.o.starts - now) : 0, bomb: m.o.bomb && [m.o.bomb.x, m.o.bomb.y, m.o.bomb.z].map(v => +v.toFixed(1)), busy: m.o.busy ? [m.o.busy.by.id, +m.o.busy.t.toFixed(1)] : null }),
    goal(m, p) { const o = m.o; if (o.bomb) return o.bomb; return p.team === o.att ? o.sites[o.site] : o.sites[p.id % 2]; }, wait: 9
  }
};
module.exports = { MODE, near };
