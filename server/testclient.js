/* For the tests: a server of its own to be rude to, and browsers with no manners */
'use strict';
// Loaded into the server it's testing (node -r), this reports how it's coping
if (!require.main) {
  const { monitorEventLoopDelay } = require('perf_hooks'), late = monitorEventLoopDelay({ resolution: 5 }); late.enable(); let cpu = process.cpuUsage();
  setInterval(() => { const c = process.cpuUsage(cpu); cpu = process.cpuUsage(); process.send?.({ mb: Math.round(process.memoryUsage().rss / 1e6), cpu: Math.round((c.user + c.system) / 5000), stuck: Math.round(late.max / 1e6) }); late.reset(); }, 500).unref();
}

const { fork } = require('child_process'), net = require('net'), path = require('path'), crypto = require('crypto');
const wait = ms => new Promise(d => setTimeout(d, ms)), ORIGIN = 'https://game.test';

// A browser with no manners. ip: who nginx would say it is
class Client {
  constructor(port, ip) {
    this.said = []; this.gaps = []; this.states = 0; this.bytes = 0; this.open = false; this.closed = false; let buf = Buffer.alloc(0), hello = false;
    this.raw = net.connect(port, '127.0.0.1', () => this.raw.write(`GET /play HTTP/1.1\r\nHost: game.test\r\nOrigin: ${ORIGIN}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: ${crypto.randomBytes(16).toString('base64')}\r\nX-Real-IP: ${ip}\r\n\r\n`));
    this.raw.setNoDelay(true); this.raw.on('error', () => {}); this.ready = new Promise(d => { this.raw.on('close', () => { this.closed = true; this.open = false; d(false); }); this.yes = d; });
    this.raw.on('data', d => {
      this.bytes += d.length; buf = buf.length ? Buffer.concat([buf, d]) : d;
      if (!hello) { const i = buf.indexOf('\r\n\r\n'); if (i < 0) return; hello = true; this.open = buf.toString('latin1', 9, 12) === '101'; buf = buf.subarray(i + 4); this.yes(this.open); if (!this.open) return; }
      while (buf.length >= 2) { let n = buf[1] & 127, at = 2; if (n === 126) { if (buf.length < 4) return; n = buf.readUInt16BE(2); at = 4; } if (buf.length < at + n) return; this.got(buf[0] & 15, buf.subarray(at, at + n)); buf = buf.subarray(at + n); }
    });
  }
  got(kind, b) {
    if (kind === 2) { const t = performance.now(); if (this.last) this.gaps.push(t - this.last); this.last = t; this.states++; }
    else if (kind === 9) this.send(10, b); else if (kind === 1) { const o = JSON.parse(b); if (this.said.length < 4000) this.said.push(o); if (o.t === 'spawn' || o.t === 'fix') Object.assign(this, { x: o.x, y: o.y, z: o.z, epoch: o.epoch }); if (o.t === 'play') { this.last = 0; this.tell({ t: 'ready' }); } this.on?.(o); }
  }
  frame(kind, body = Buffer.alloc(0)) { const n = body.length, h = Buffer.alloc(n < 126 ? 6 : 8); h[0] = 128 | kind; if (n < 126) h[1] = 128 | n; else { h[1] = 254; h.writeUInt16BE(n, 2); } return Buffer.concat([h, body]); }       // a mask of noughts
  send(kind, body) { if (!this.closed) this.raw.write(this.frame(kind, body)); }
  tell(o) { this.send(1, Buffer.from(JSON.stringify(o))); }
  async until(f, ms = 8000) { const e = Date.now() + ms; while (Date.now() < e) { const o = this.said.find(f); if (o) return o; if (this.closed) return null; await wait(10); } return null; }
  // Into the lobby of that name, making it if there isn't one
  async join(name, lobby, pass = 'let-me-in') {
    if (!await this.ready) return null; this.tell({ t: 'hello', name }); if (!await this.until(o => o.t === 'lobbies')) return null;
    for (let i = 0; ; i++) { const l = (seen => seen && seen.list.find(l => l.name.toLowerCase() === lobby.toLowerCase()))(this.said.filter(o => o.t === 'lobbies').at(-1)); const n = this.said.length; this.tell(l ? { t: 'join', id: l.id, pass } : { t: 'make', lobby, pass }); const r = await this.until(o => (o.t === 'in' || o.t === 'no') && this.said.indexOf(o) >= n); if (i > 3 || !/already a lobby/.test(r?.why)) return r; await wait(1100); }
  }
  move() { const b = Buffer.alloc(13); b[0] = 1; b[1] = this.epoch; [this.x, this.y, this.z].forEach((v, i) => b.writeInt16LE(Math.round(v * 64), 2 + i * 2)); this.send(2, b); }
}
const serve = async (port, maps = 'small') => {
  const child = fork(path.join(__dirname, 'server.js'), [], { execArgv: ['-r', __filename], env: { ...process.env, PORT: port, ORIGIN, MAPS: maps }, stdio: ['ignore', 'pipe', 'pipe', 'ipc'] }), S = { port, child, log: [], errors: '' }; child.on('message', m => S.log.push(m)); child.stderr.on('data', d => { S.errors += d; }); child.on('exit', c => { S.dead = true; });
  await new Promise((y, n) => { let out = ''; child.stdout.on('data', d => { out += d; if (out.includes(maps === 'small' ? 'Ready' : 'All maps')) y(); }); child.on('exit', n); }); return S;
};
module.exports = { Client, serve, wait };
