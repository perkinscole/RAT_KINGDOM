// One game and everybody connected to it: the game itself, phones, and friends' screens. Used on the computer that runs the
// game (relay.js) and by the small service on the internet (door.js). WebSocket is written out by hand so there is nothing to install.
const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const path = require('path');

const MAX_MESSAGE = 2048;
const MAX_INTRO = 60000; // the messages that set up a video link are long
const MAX_PHONES = 8;
const MAX_FRIENDS = 4;

const parse = (u) => { try { return new URL(u, 'http://x'); } catch { return null; } }; // null for nonsense from a stranger

class Socket {
  constructor(sock, max = MAX_MESSAGE) {
    this.sock = sock; this.max = max; this.parts = []; this.buf = Buffer.alloc(0); this.open = true; sock.setNoDelay(true); sock.setTimeout(0);
    sock.on('data', (d) => this.read(d)); sock.on('close', () => this.end()); sock.on('error', () => this.end());
  }
  end() { if (!this.open) return; this.open = false; this.sock.destroy(); this.onclose?.(); }
  frame(op, data) {
    if (!this.open) return;
    const n = data.length, head = n < 126 ? Buffer.from([0x80 | op, n]) : Buffer.from([0x80 | op, 126, n >> 8, n & 255]);
    this.sock.write(Buffer.concat([head, data]));
  }
  send(obj) { this.frame(1, Buffer.from(JSON.stringify(obj))); }
  close(reason) { if (reason) this.send({ t: 'bye', reason }); this.frame(8, Buffer.alloc(0)); setTimeout(() => this.end(), 200); }
  read(d) {
    this.buf = Buffer.concat([this.buf, d]);
    while (this.open && this.buf.length >= 2) {
      const b = this.buf, fin = b[0] & 0x80, op = b[0] & 15; let n = b[1] & 127, at = 2;
      if (n === 126) { if (b.length < 4) return; n = b.readUInt16BE(2); at = 4; }
      if (n === 127 || n > this.max || !(b[1] & 0x80)) { this.end(); return; } // our own pages never send these
      if (b.length < at + 4 + n) return;
      const mask = b.subarray(at, at + 4), data = Buffer.from(b.subarray(at + 4, at + 4 + n)); for (let i = 0; i < n; i++) data[i] ^= mask[i & 3];
      this.buf = b.subarray(at + 4 + n);
      if (op === 8) { this.end(); return; }
      if (op === 9) this.frame(10, data);
      if (op > 1) continue;
      // A tunnel may split one message into several.
      this.parts.push(data); if (this.parts.reduce((a, q) => a + q.length, 0) > this.max || this.parts.length > 64) { this.end(); return; }
      if (fin) { const all = Buffer.concat(this.parts); this.parts = []; let m = null; try { m = JSON.parse(all); } catch { /* ignored */ } if (m && typeof m === 'object') this.onmessage?.(m); }
    }
  }
}

const refuse = (sock) => sock.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
function accept(sock, key, max = MAX_MESSAGE) {
  sock.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')}\r\n\r\n`);
  return new Socket(sock, max);
}

class Room {
  constructor() { this.host = null; this.phones = new Map(); this.friends = new Map(); }
  get empty() { return !this.host && !this.phones.size && !this.friends.size; }
  tell(m) { this.host?.send(m); }
  // The game. extra() gets any message that isn't for a phone or a friend.
  open(ws, hello = [], extra = () => {}, left = () => {}) {
    this.host?.close(); this.host = ws; for (const m of hello) ws.send(m);
    for (const id of this.phones.keys()) ws.send({ t: 'join', id }); for (const f of this.friends.values()) f.send({ t: 'again' });
    ws.onmessage = (m) => { if (m.friend) this.friends.get(m.friend)?.send(m.msg); else if (m.to) this.phones.get(m.to)?.send(m.msg); else extra(m); };
    ws.onclose = () => { if (this.host === ws) { this.host = null; for (const p of this.phones.values()) p.send({ t: 'nogame' }); } left(); };
  }
  // One line per visitor. A visitor who comes back takes over from their old line.
  seat(all, limit, ws, url, joined, left) {
    const id = url.searchParams.get('id') || '';
    if (!/^[a-z0-9]{8,32}$/.test(id)) { ws.close('bad'); return null; }
    if (!all.has(id) && all.size >= limit) { ws.close('full'); return null; }
    all.get(id)?.close('moved'); all.set(id, ws); if (this.host) joined(id); else ws.send({ t: 'nogame' });
    ws.onclose = () => { if (all.get(id) === ws) { all.delete(id); left(id); } };
    return id;
  }
  phone(ws, url, left = () => {}) {
    const id = this.seat(this.phones, MAX_PHONES, ws, url, (i) => this.tell({ t: 'join', id: i }), (i) => { this.tell({ t: 'left', id: i }); left(); });
    if (id) ws.onmessage = (m) => this.tell({ t: 'in', id, m });
  }
  friend(ws, url, left = () => {}) {
    const id = this.seat(this.friends, MAX_FRIENDS, ws, url, () => {}, left);
    if (id) ws.onmessage = (m) => { if (this.host) this.tell({ t: 'friend', id, m }); else if (m.t !== 'hi') ws.send({ t: 'nogame' }); };
  }
}

// A server for people on the internet. visit(role, socket, url) gets the connections. On its own it offers these few pages
// and nothing else. With `site`, a function that may answer a request itself, it can offer more.
const HTML = 'text/html; charset=utf-8', JS = 'text/javascript', CSS = 'text/css';
const PAGES = {
  '/play': ['friend.html', HTML], '/friend.js': ['friend.js', JS], '/friend.css': ['friend.css', CSS], '/style.css': ['style.css', CSS], '/vendor/qrcode.js': ['vendor/qrcode.js', JS],
  '/phone': ['phone.html', HTML], '/phone.js': ['phone.js', JS], '/phone.css': ['phone.css', CSS],
};
function publicServer(roles, visit, site = () => false) {
  const s = http.createServer((req, res) => {
    const p = req.url.split('?')[0], head = { 'Cache-Control': 'no-cache', 'Referrer-Policy': 'no-referrer' };
    if (p === '/hello') { res.writeHead(200, { ...head, 'Content-Type': 'text/plain' }); res.end('rat kingdom'); return; }
    if (site(req, res)) return;
    if (!Object.hasOwn(PAGES, p)) { res.writeHead(404); res.end('Not found'); return; }
    fs.readFile(path.join(__dirname, 'public', PAGES[p][0]), (err, data) => { res.writeHead(err ? 404 : 200, { ...head, 'Content-Type': PAGES[p][1] }); res.end(data); });
  });
  s.on('upgrade', (req, sock) => {
    sock.on('error', () => {});
    const url = parse(req.url), key = req.headers['sec-websocket-key'], role = url?.pathname;
    if (!key || !roles.includes(role)) { refuse(sock); return; }
    visit(role, accept(sock, key, role === '/ws/phone' ? MAX_MESSAGE : MAX_INTRO), url);
  });
  return s;
}

// Helpers that tell two computers how to reach each other directly. ICE_SERVERS can add a TURN server for strict networks.
let ice = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
if (process.env.ICE_SERVERS) try { ice = JSON.parse(process.env.ICE_SERVERS); } catch { console.log('  ICE_SERVERS is not valid JSON, so it was ignored.'); }

module.exports = { Room, publicServer, accept, refuse, parse, MAX_INTRO, ice };
