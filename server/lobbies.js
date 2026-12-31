/* Lobbies: who is in them, who is in charge, and passing everyone's movements round. Nothing here is ever written to disk */
'use strict';
const crypto = require('crypto');
const { rules } = require('./world'), { Match } = require('./match'), { Coop, running } = require('./coop'), { NAMES } = require('./bots');

const { SIZES, MODES, mostOf, readyArenas, limitOf, modesFor, DIFFICULTY } = rules, lobbies = new Map();
const LIMIT = { lobbies: 60, own: 3, tries: 8, guesses: 80, tryTime: 60e3, making: 5, makeTime: 600e3, joins: 80, starts: 6, startTime: 20e3, large: 5, coop: 4 };        // wrong passwords, and new lobbies, per address
const ready = new Set();                                 // large maps that are built. They take a while after a restart
const BOTS = 100;                                        // the first number given to a bot. People are numbered from 1

/* ---------- Slowing down anyone who guesses ---------- */
const counts = new Map();
function used(kind, who, most, time, add = 1) {          // true once they have had their share
  const id = kind + ' ' + who, now = Date.now(); let c = counts.get(id); if (!c || c.until < now) { if (add <= 0) return false; counts.set(id, c = { n: 0, until: now + time }); }
  c.n += add; return c.n > most;
}
setInterval(() => { const now = Date.now(); for (const [k, c] of counts) if (c.until < now) counts.delete(k); }, 30e3).unref();

/* ---------- Passwords: only ever kept scrambled, and only while the lobby exists ---------- */
// It's slow on purpose, so only a few are done at once and the rest wait their turn: a second or so if everyone arrives together
let busy = 0; const line = [];
const scramble = (pass, salt) => new Promise((yes, no) => { if (line.length >= 400) { no(new Error('busy')); return; } line.push([pass, salt, yes, no]); serve(); });
function serve() {
  if (busy >= 3 || !line.length) return; const [pass, salt, yes, no] = line.shift();
  busy++; crypto.scrypt(pass, salt, 32, { N: 16384, r: 8, p: 1 }, (e, key) => { busy--; serve(); e ? no(e) : yes(key); });
}

// A made-up word, for anyone who starts a co-op match without searching for anything
const MATES = 4, word = () => { const one = l => l[crypto.randomInt(l.length)]; return Array.from({ length: 3 }, () => one('bdfghjklmnprstvwz') + one('aeiou')).join(''); };
const tidy = (v, most) => typeof v === 'string' ? [...v.normalize('NFKC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, most).join('') : '';
const whole = (v, a, b, or) => Number.isInteger(v) ? Math.max(a, Math.min(b, v)) : or;

class Lobby {
  constructor(key, name, salt, hash) {
    Object.assign(this, { key, name, salt, hash, players: new Map(), bots: new Map(), host: 0, size: 'small', most: SIZES.small.most, map: readyArenas('small')[0], mode: 'tdm', limit: MODES.tdm.limit, fill: true, streaks: true, seed: '', friendly: false, difficulty: 'normal', match: null, born: Date.now() });
  }
  get coop() { return this.size === 'coop'; }                // together against the game's own enemies, on a map made from a search
  get playing() { return !!this.match; }
  everyone() { return [...this.players.values(), ...this.bots.values()]; }
  tellAll(o) { for (const p of this.players.values()) p.socket.tell(o); }
  // Who's here and what's been picked. Straight away, unless there have been a lot of these lately, when several go as one
  news() {
    if (this.later) return; const now = Date.now(); this.newsAt = (this.newsAt || []).filter(t => now - t < 1000);
    if (this.newsAt.length >= 6) { this.later = setTimeout(() => { this.later = null; if (this.players.size) this.sendNews(); }, 250); return; }
    this.newsAt.push(now); this.sendNews();
  }
  sendNews() { this.tellAll({ t: 'lobby', name: this.name, host: this.host, size: this.size, most: this.most, map: this.map, mode: this.mode, limit: this.limit, bots: this.fill, streaks: this.streaks, seed: this.seed, friendly: this.friendly, difficulty: this.difficulty, playing: this.playing, players: this.everyone().map(p => ({ id: p.id, name: p.name, team: p.team, in: p.in, bot: p.bot || undefined })) }); }
  // The team that needs somebody
  short(list = this.everyone()) { const n = [0, 0]; for (const p of list) n[p.team]++; return n[1] < n[0] ? 1 : 0; }
  add(socket, name) {
    let id = 1; while (this.players.has(id)) id++;
    const names = new Set([...this.players.values()].map(p => p.name.toLowerCase())); let as = name; for (let n = 2; names.has(as.toLowerCase()); n++) as = `${[...name].slice(0, 13).join('')} ${n}`;
    const p = { id, name: as, socket, team: this.short([...this.players.values()]), in: false, ready: false, alive: false, epoch: 0, x: 0, y: 0, z: 0 };
    this.players.set(id, p); if (!this.host) this.host = id;
    socket.tell({ t: 'in', id }); this.news(); return p;
  }
  drop(p) {
    if (!this.players.delete(p.id)) return; if (p.in) this.match?.leave(p);
    if (!this.players.size) { this.halt(); lobbies.delete(this.key); return; }
    if (this.host === p.id) this.host = this.players.keys().next().value;        // whoever has been here longest takes over
    this.staff(); this.news();
  }
  set(p, o) {
    if (p.id !== this.host || this.playing) return; if (typeof o.difficulty === 'string' && Object.hasOwn(DIFFICULTY, o.difficulty)) this.difficulty = o.difficulty;
    if (o.size === 'coop' && !this.coop && this.players.size <= MATES) { this.size = 'coop'; this.most = MATES; }
    if (this.coop && !Object.hasOwn(SIZES, String(o.size))) {
      if (typeof o.seed === 'string') this.seed = tidy(o.seed, 60); if (typeof o.friendly === 'boolean') this.friendly = o.friendly; this.most = Math.max(this.players.size, whole(o.most, 1, MATES, this.most)); this.news(); return;
    }
    if (typeof o.size === 'string' && Object.hasOwn(SIZES, o.size) && readyArenas(o.size).length && o.size !== this.size) { this.size = o.size; this.most = SIZES[o.size].most; this.map = readyArenas(o.size)[0]; if (!limitOf(this.mode, o.size)) this.mode = modesFor(o.size)[0]; this.limit = limitOf(this.mode, o.size); }
    if (typeof o.mode === 'string' && Object.hasOwn(MODES, o.mode) && limitOf(o.mode, this.size) && o.mode !== this.mode) { this.mode = o.mode; this.limit = limitOf(o.mode, this.size); }
    const maps = readyArenas(this.size, this.mode); if (typeof o.map === 'string' && maps.includes(o.map)) this.map = o.map; if (!maps.includes(this.map)) this.map = maps[0];        // some are too small for Search and Destroy
    if (typeof o.bots === 'boolean') this.fill = o.bots; if (typeof o.streaks === 'boolean') this.streaks = o.streaks;
    if (!MODES[this.mode].fixed) this.limit = whole(o.limit, 1, mostOf(this.mode, this.size), this.limit);
    this.most = Math.max(this.players.size, whole(o.most, 2, SIZES[this.size].most, Math.min(this.most, SIZES[this.size].most)));
    this.news();
  }
  swap(p) { if (this.playing || this.coop) return; p.team = 1 - p.team; this.news(); }
  start(p) {
    if (p.id !== this.host || this.playing) return; let n = 0; for (const l of lobbies.values()) if (l.playing && l.size === 'large') n++;
    if (this.coop && running.size >= LIMIT.coop) { p.socket.tell({ t: 'busy', why: 'Too many co-op matches are on. Try again in a few minutes' }); return; }
    if (this.size === 'large' && n >= LIMIT.large) { p.socket.tell({ t: 'busy', why: 'Too many large matches are on. Try a small one, or wait' }); return; }
    if (this.size === 'large' && !ready.has(this.map)) { p.socket.tell({ t: 'busy', why: 'The large maps are still being built. Try again in half a minute' }); return; }
    if (used('start', this.key, LIMIT.starts, LIMIT.startTime)) { p.socket.tell({ t: 'busy', why: 'Too many matches started. Wait a few seconds' }); return; } this.begin();
  }
  begin() { if (this.coop && !this.seed) this.seed = word(); this.match = new (this.coop ? Coop : Match)(this); for (const p of this.players.values()) this.match.join(p); this.staff(); this.news(); }
  enter(p) {
    if (!this.match || p.in) return;
    if (this.coop) { this.match.join(p); this.news(); return; }
    if (this.fill) { const n = [0, 0]; for (const q of this.players.values()) if (q.in) n[q.team]++; if (n[0] !== n[1]) p.team = n[1] < n[0] ? 1 : 0; } else p.team = this.short(this.everyone().filter(q => q.in && q !== p));
    this.match.join(p); this.staff(); this.news();
  }
  out(p) { if (!p.in) return; this.match?.leave(p); this.staff(); this.news(); }
  // Enough bots to fill the empty places, on whichever team is short
  staff() {
    const M = this.match; if (!M || M.over || this.coop) return; const want = this.fill ? Math.max(0, this.most - this.players.size) : 0;
    while (this.bots.size > want) { const n = [0, 0], here = this.everyone().filter(p => p.in); for (const p of here) n[p.team]++; const list = [...this.bots.values()].reverse(), b = list.find(q => n[q.team] >= n[1 - q.team]) || list[0]; M.leave(b); this.bots.delete(b.id); }
    while (this.bots.size < want) {
      let id = BOTS; while (this.bots.has(id)) id++; const used = new Set(this.everyone().map(p => p.name)), free = NAMES.filter(n => !used.has(n)); const b = { id, bot: true, name: free[Math.floor(Math.random() * free.length)] || `Bot ${id}`, team: this.short(this.everyone().filter(p => p.in)), in: false, epoch: 0, x: 0, y: 0, z: 0, gun: 0 };
      this.bots.set(id, b); M.join(b);
    }
    // Somebody left: move a bot over if that has made it lopsided
    for (;;) { const n = [0, 0]; for (const p of this.everyone()) if (p.in) n[p.team]++; if (Math.abs(n[0] - n[1]) < 2) break; const big = n[0] > n[1] ? 0 : 1, b = [...this.bots.values()].find(q => q.team === big); if (!b) break; b.alive = false; b.team = 1 - big; b.arms = null; b.backAt = M.now() + 500; }
  }
  halt() { this.match?.stop(); this.match = null; this.bots.clear(); for (const p of this.players.values()) p.in = p.alive = false; }
  end(p) { if (p.id !== this.host || !this.playing) return; this.halt(); this.tellAll({ t: 'end' }); this.news(); }
  // Straight into whatever won the vote, with whoever stayed
  goOn(o) {
    const here = [...this.players.values()].filter(p => p.in); this.match.stop(); this.match = null; this.bots.clear(); this.map = o.map; if (this.mode !== o.mode) { this.mode = o.mode; this.limit = limitOf(o.mode, this.size); }
    for (const p of this.players.values()) p.in = p.alive = false; if (!here.length) { this.tellAll({ t: 'end' }); this.news(); return; }
    this.match = new Match(this); for (const p of here) this.match.join(p); this.staff(); this.news();
  }
}

// Tries from one address are checked one after another. A burst of guesses can't slip through together, and a house full of friends isn't mistaken for one
const turns = new Map();
async function inTurn(who, f) {
  const last = turns.get(who); let done; const mine = new Promise(d => { done = d; }); turns.set(who, mine); await last;
  try { return await f(); } finally { done(); if (turns.get(who) === mine) turns.delete(who); }
}

// The first person to use a name makes the lobby, and sets its password. Everyone after that has to match it
async function join(socket, o) {
  const name = tidy(o.name, 16), title = tidy(o.lobby, 24), key = title.toLowerCase(), pass = typeof o.pass === 'string' ? o.pass.normalize('NFKC') : '', no = why => { socket.tell({ t: 'no', why }); return null; };
  if (!name || !title) return no('Enter your name and a lobby name');
  if (pass.length < 4 || pass.length > 64) return no('The password needs to be 4 to 64 characters');
  if (used('try', socket.ip, LIMIT.tries, LIMIT.tryTime, 0) || used('lobby', key, LIMIT.guesses, LIMIT.tryTime, 0)) return no('Too many tries. Wait a minute');
  if (used('join', socket.ip, LIMIT.joins, LIMIT.tryTime)) return no('Too many tries. Wait a minute');
  let lobby = lobbies.get(key);
  try {
    if (!lobby) {
      if (lobbies.size >= LIMIT.lobbies) return no('The server is full. Try again later');
      let own = 0; for (const l of lobbies.values()) if (l.by === socket.ip) own++; if (own >= LIMIT.own) return no('You already have a few lobbies open. Join one of those');
      if (used('make', socket.ip, LIMIT.making, LIMIT.makeTime)) return no('Too many new lobbies. Wait a few minutes');
      const salt = crypto.randomBytes(16), hash = await scramble(pass, salt); if (!socket.open) return null;
      lobby = lobbies.get(key);                          // somebody may have got there first in the meantime
      if (!lobby) { if (lobbies.size >= LIMIT.lobbies) return no('The server is full. Try again later'); lobby = new Lobby(key, title, salt, hash); lobby.by = socket.ip; lobbies.set(key, lobby); return { lobby, player: lobby.add(socket, name) }; }
    }
    const refused = await inTurn(socket.ip, async () => {
      if (!socket.open) return ''; if (used('try', socket.ip, LIMIT.tries, LIMIT.tryTime) || used('lobby', key, LIMIT.guesses, LIMIT.tryTime)) return 'Too many tries. Wait a minute';
      if (!crypto.timingSafeEqual(await scramble(pass, lobby.salt), lobby.hash)) return 'Wrong password for that lobby';
      used('try', socket.ip, LIMIT.tries, LIMIT.tryTime, -1); used('lobby', key, LIMIT.guesses, LIMIT.tryTime, -1); return null;
    });
    if (!socket.open) return null; if (refused !== null) return no(refused);
  } catch { return no('The server is busy. Try again'); }
  if (lobbies.get(key) !== lobby) return no('That lobby has just closed. Try again');
  if (lobby.players.size >= lobby.most) return no('That lobby is full');
  return { lobby, player: lobby.add(socket, name) };
}
module.exports = { join, lobbies, ready };
