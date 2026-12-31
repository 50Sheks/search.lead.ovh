/* Co-op matches, seen from the main thread. The match itself runs on a thread of its own (horde.js), and this passes messages between it
   and the players. It answers to the same names as match.js, so a lobby can hold either */
'use strict';
const { Worker } = require('worker_threads'), path = require('path');

const MEMORY = 256, STUCK = 40e3;                        // megabytes one may use, and milliseconds of silence before it's given up on
const all = new Set();
class Coop {
  constructor(lobby) {
    this.lobby = lobby; this.over = false; this.here = new Map(); this.heardAt = Date.now(); this.seed = lobby.seed; all.add(this);
    const w = this.worker = new Worker(path.join(__dirname, 'horde.js'), { env: {}, workerData: { seed: this.seed, friendly: lobby.friendly, difficulty: lobby.difficulty }, resourceLimits: { maxOldGenerationSizeMb: MEMORY, maxYoungGenerationSizeMb: 32 } });
    w.on('message', ([id, data, why]) => {
      this.heardAt = Date.now(); if (this.stopped) return;
      if (id) { const p = this.here.get(id); if (p) typeof data === 'string' ? p.socket.shout(data) : p.socket.send(Buffer.from(data.buffer, data.byteOffset, data.byteLength)); }
      else if (data === 'over') { this.over = true; setTimeout(() => { if (!this.stopped) lobby.halt(), lobby.news(); }, 200); } else if (data === null) this.fail(why);
    });
    w.on('error', e => { console.error('co-op match stopped:', e.message); this.fail('That map didn\u2019t work out. Try another search'); }); w.on('exit', () => { all.delete(this); this.fail('The match stopped. Try again'); });
    this.watch = setInterval(() => { if (Date.now() - this.heardAt > STUCK) this.fail('That map didn\u2019t work out. Try another search'); }, 5e3);
  }
  fail(why) { if (this.stopped) return; this.lobby.halt(); this.lobby.tellAll({ t: 'end' }); this.lobby.tellAll({ t: 'busy', why }); this.lobby.news(); }
  post(...m) { if (!this.stopped) this.worker.postMessage(m); }
  join(p) { p.in = true; this.here.set(p.id, p); this.post('join', p.id, p.name); p.socket.tell({ t: 'play', coop: this.seed, friendly: this.lobby.friendly, difficulty: this.lobby.difficulty }); }
  leave(p) { p.in = false; if (this.here.delete(p.id)) this.post('leave', p.id); }
  heard(p, b) { if (b.length < 480) this.post('b', p.id, new Uint8Array(b)); }
  hear(p, o) { this.post('o', p.id, o); }
  now() { return Date.now(); }
  stop() { if (this.stopped) return; this.stopped = true; clearInterval(this.watch); this.worker.terminate(); all.delete(this); }
}
module.exports = { Coop, running: all };
