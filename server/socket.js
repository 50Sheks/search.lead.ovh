/* A WebSocket server in one file, so there is nothing to install or keep patched. It is strict on purpose: browsers send small,
   masked, whole messages, so anything else is hung up on */
'use strict';
const crypto = require('crypto');

const MOST = 512;                                        // bytes in one message from a player
const BEHIND = 512 * 1024;                               // bytes waiting for someone who isn't reading them, before giving up on them
const CLOSE = { normal: 1000, protocol: 1002, policy: 1008, size: 1009 };

class Socket {
  constructor(raw, ip) {
    this.raw = raw; this.ip = ip; this.open = true; this.heard = Date.now(); this.wait = Buffer.alloc(0);
    this.onmessage = this.onclose = () => {}; this.allow = () => true;
    raw.setNoDelay(true); raw.setTimeout(0);
    raw.on('data', d => this.take(d));
    raw.on('close', () => this.gone()); raw.on('error', () => this.gone()); raw.on('end', () => this.gone());
  }
  gone() { if (!this.open) return; this.open = false; this.raw.destroy(); this.onclose(); }
  // Whatever goes wrong with a message only ever costs whoever sent it their connection
  take(d) { try { this.read(d); } catch (e) { console.error('message failed:', e.message); this.close(CLOSE.policy); } }
  read(d) {
    if (!this.open) return;
    this.wait = this.wait.length ? Buffer.concat([this.wait, d]) : d;
    while (this.open && this.wait.length >= 2) {
      const b = this.wait, kind = b[0] & 15; let size = b[1] & 127, at = 2;
      if (!(b[0] & 128) || b[0] & 112 || !(b[1] & 128) || ![1, 2, 8, 9, 10].includes(kind)) return this.close(CLOSE.protocol);      // in pieces, extended, unmasked or unknown
      if (size === 127 || (kind > 7 && size > 125)) return this.close(CLOSE.size);
      if (size === 126) { if (b.length < 4) return; size = b.readUInt16BE(2); at = 4; }
      if (size > MOST) return this.close(CLOSE.size);
      if (b.length < at + 4 + size) return;
      const mask = b.subarray(at, at + 4), body = Buffer.allocUnsafe(size); for (let i = 0; i < size; i++) body[i] = b[at + 4 + i] ^ mask[i & 3];
      this.wait = b.subarray(at + 4 + size); this.heard = Date.now();
      if (!this.allow()) return this.close(CLOSE.policy);        // too many, of any kind
      if (kind === 8) return this.close(CLOSE.normal);
      if (kind === 9) this.frame(10, body); else if (kind < 3) this.onmessage(kind === 2 ? body : body.toString('utf8'), kind === 2);
    }
  }
  frame(kind, body) {
    if (!this.open) return; if (this.raw.writableLength > BEHIND) { this.gone(); return; }
    const n = body.length, head = Buffer.alloc(n < 126 ? 2 : 4); head[0] = 128 | kind; if (n < 126) head[1] = n; else { head[1] = 126; head.writeUInt16BE(n, 2); }
    this.raw.write(Buffer.concat([head, body]));
  }
  tell(o) { this.shout(JSON.stringify(o)); }
  shout(text) { this.frame(1, Buffer.from(text)); }
  // Positions are only worth having fresh, so someone whose connection has backed up misses some
  send(buffer) { if (this.raw.writableLength < 32768) this.frame(2, buffer); }
  ping() { this.frame(9, Buffer.alloc(0)); }
  close(code = CLOSE.normal) {
    if (!this.open) return;
    const b = Buffer.alloc(2); b.writeUInt16BE(code); this.frame(8, b); this.raw.end(); setTimeout(() => this.raw.destroy(), 1000).unref(); this.open = false; this.onclose();
  }
}
// Turns a web request into a socket, or null if it isn't a proper one
function shake(req, raw, head, ip) {
  const key = req.headers['sec-websocket-key'];
  if (req.method !== 'GET' || (req.headers.upgrade || '').toLowerCase() !== 'websocket' || req.headers['sec-websocket-version'] !== '13' || !/^[A-Za-z0-9+/]{22}==$/.test(key || '')) return null;
  const answer = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  raw.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${answer}\r\n\r\n`);
  const s = new Socket(raw, ip); if (head.length) setImmediate(() => s.take(head)); return s;
}
module.exports = { shake, CLOSE };
