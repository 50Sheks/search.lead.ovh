/* Multiplayer server. nginx passes /play on to it (see server/README.md).

   node server/server.js            the real thing: only reachable from this machine, and only for pages from ORIGIN
   node server/server.js --local    for trying out: also serves the game itself, at http://localhost:8420 */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { shake, CLOSE } = require('./socket');

const LOCAL = process.argv.includes('--local'), PORT = +process.env.PORT || 8420, ORIGIN = process.env.ORIGIN || '';
if (!LOCAL && !/^https:\/\/[^/]+$/.test(ORIGIN)) { console.error('Set ORIGIN to the address of the site, such as https://example.com'); process.exit(1); }
const { hello, make, join, watch, unwatch, ready } = require('./lobbies'), { prepare } = require('./maps');
const { rules } = require('./world');
const origins = LOCAL ? [`http://localhost:${PORT}`, `http://127.0.0.1:${PORT}`] : [ORIGIN];
// each: from one address, enough for a full lobby in one house. new: those who aren't in a lobby. wait: to say who they are, and look: to choose a lobby. asks: everything but moving and shooting
const LIMIT = { sockets: 400, each: 80, new: 20, wait: 15e3, look: 20 * 60e3, joins: 20, rate: 90, burst: 160, asks: 25, askBurst: 80 };
// A house with IPv6 has billions of addresses, which all start the same way, so they count as one
function home(ip) {
  const v4 = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip); if (v4) return v4[1]; if (!ip.includes(':')) return ip;
  const [a, b] = ip.toLowerCase().split('::'), l = a ? a.split(':') : [], r = b ? b.split(':') : [], all = b === undefined ? l : [...l, ...Array(Math.max(0, 8 - l.length - r.length)).fill('0'), ...r]; return all.slice(0, 4).map(p => p.replace(/^0+(?=.)/, '')).join(':');
}

const KINDS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
const server = http.createServer({ maxHeaderSize: 8192, headersTimeout: 10e3, requestTimeout: 10e3 }, (req, res) => {
  const url = req.url === '/' ? '/index.html' : req.url;
  if (!LOCAL || req.method !== 'GET' || !/^\/(index\.html|(css|js)\/[a-z/]+\.(css|js))$/.test(url)) { res.writeHead(404); res.end(); return; }
  fs.readFile(path.join(__dirname, '..', url), (e, d) => { if (e) { res.writeHead(404); res.end(); } else { res.writeHead(200, { 'Content-Type': KINDS[path.extname(url)], 'Cache-Control': 'no-store' }); res.end(d); } });
});

const sockets = new Set(), from = new Map(), waiting = new Map();
const count = (m, k, n) => { const v = (m.get(k) || 0) + n; if (v > 0) m.set(k, v); else m.delete(k); };
server.on('upgrade', (req, raw, head) => {
  raw.on('error', () => raw.destroy());
  const refuse = code => raw.end(`HTTP/1.1 ${code} ${http.STATUS_CODES[code]}\r\nConnection: close\r\n\r\n`);
  // nginx says who it's really from. Nothing else can reach this port
  const ip = home(String(!LOCAL && req.headers['x-real-ip'] || raw.remoteAddress));
  if (req.url !== '/play') return refuse(404);
  if (!origins.includes(req.headers.origin)) return refuse(403);
  if (sockets.size >= LIMIT.sockets || (from.get(ip) || 0) >= LIMIT.each || (waiting.get(ip) || 0) >= LIMIT.new) return refuse(503);
  const s = shake(req, raw, head, ip); if (!s) return refuse(400);
  sockets.add(s); count(from, ip, 1); count(waiting, ip, 1);
  let seat = null, name = null, joining = false, joins = 0, left = LIMIT.burst, asks = LIMIT.askBurst, at = Date.now();
  s.since = at;
  s.allow = () => { const now = Date.now(), dt = (now - at) / 1000; at = now; left = Math.min(LIMIT.burst, left + dt * LIMIT.rate); asks = Math.min(LIMIT.askBurst, asks + dt * LIMIT.asks); return --left >= 0; };
  s.onclose = () => { sockets.delete(s); unwatch(s); count(from, ip, -1); if (!s.seated) count(waiting, ip, -1); if (seat) seat.lobby.drop(seat.player); seat = null; };
  s.onmessage = (d, binary) => {
    if (binary) { if (seat?.player.in) seat.lobby.match?.heard(seat.player, d); return; }
    if (--asks < 0) { asks = 0; return; }                // more than anyone could need, so they're ignored
    let o; try { o = JSON.parse(d); } catch { return s.close(CLOSE.policy); }
    if (!o || typeof o !== 'object') return s.close(CLOSE.policy);
    if (!seat) {
      if (name === null) { if (o.t === 'join') s.tell({ t: 'no', why: 'The game has been updated. Refresh the page' }); else if (o.t === 'hello') { name = hello(s, o); s.named = name !== null; } return; }
      if (o.t !== 'join' && o.t !== 'make' || joining) return; if (++joins > LIMIT.joins) return s.close(CLOSE.policy);
      joining = true; (o.t === 'make' ? make : join)(s, name, o).then(r => { joining = false; if (r) { if (s.open) { seat = r; s.seated = true; joins = 0; unwatch(s); count(waiting, ip, -1); } else r.lobby.drop(r.player); } }).catch(e => { joining = false; console.error('joining failed:', e.message); s.close(CLOSE.policy); });
      return;
    }
    const { lobby, player } = seat;
    if (o.t === 'leave') { seat = null; s.seated = false; s.since = Date.now(); count(waiting, ip, 1); lobby.drop(player); s.tell({ t: 'left' }); watch(s); return; }
    if (o.t === 'set') lobby.set(player, o); else if (o.t === 'start') lobby.start(player); else if (o.t === 'side') lobby.swap(player); else if (o.t === 'enter') lobby.enter(player);
    else if (o.t === 'out') lobby.out(player); else if (o.t === 'end') lobby.end(player); else if (player.in) lobby.match?.hear(player, o);
  };
});
setInterval(() => { const now = Date.now(); for (const s of sockets) { if (now - s.heard > 30e3 || (!s.seated && now - s.since > (s.named ? LIMIT.look : LIMIT.wait))) s.close(CLOSE.policy); else s.ping(); } }, 10e3);
// The door opens once every small map is done. The large ones carry on being made behind it
const small = new Set(rules.readyArenas('small')), all = [...small, ...(process.env.MAPS === 'small' ? [] : rules.readyArenas('large'))];
prepare(all, id => {
  if (!small.delete(id)) ready.add(id); else if (!small.size) server.listen(PORT, '127.0.0.1', () => console.log(LOCAL ? `Open http://localhost:${PORT}` : `Ready on port ${PORT} for ${ORIGIN}`));
}).then(() => console.log('All maps ready'));
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => process.exit(0));
