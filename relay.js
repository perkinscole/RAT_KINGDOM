// Passes button presses from phones to the game over WebSocket. Written out by hand so there is nothing to install.
const crypto = require('crypto');
const os = require('os');

const MAX_MESSAGE = 2048;
const MAX_PHONES = 8;
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const code = Array.from({ length: 6 }, () => LETTERS[crypto.randomInt(LETTERS.length)]).join('');

const isLocal = (req) => /^(127\.|::1$|::ffff:127\.)/.test(req.socket.remoteAddress || '');
// Also checks the name in the address bar, so no website can reach the game through a disguised address.
const isHostPage = (req) => isLocal(req) && /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.headers.host || '');

// Home network addresses, likeliest first. Tunnels and virtual machines are no use to a phone.
function addresses() {
  const out = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    for (const a of list) if (a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.')) out.push({ name, address: a.address });
  }
  const score = ({ name, address }) => (/^(utun|tun|tap|bridge|vmnet|vbox|docker|veth|wg|tailscale)/i.test(name) ? 10 : 0) + (/^(en|eth|wl)/i.test(name) ? 0 : 2) + (/^(192\.168|10|172\.(1[6-9]|2\d|3[01]))\./.test(address) ? 0 : 3);
  return out.sort((a, b) => score(a) - score(b)).map((a) => a.address);
}

class Socket {
  constructor(sock) {
    this.sock = sock; this.buf = Buffer.alloc(0); this.open = true; sock.setNoDelay(true); sock.setTimeout(0);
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
      if (n > MAX_MESSAGE || !fin || !(b[1] & 0x80)) { this.end(); return; } // our own pages never send these
      if (b.length < at + 4 + n) return;
      const mask = b.subarray(at, at + 4), data = Buffer.from(b.subarray(at + 4, at + 4 + n)); for (let i = 0; i < n; i++) data[i] ^= mask[i & 3];
      this.buf = b.subarray(at + 4 + n);
      if (op === 8) { this.end(); return; }
      if (op === 9) this.frame(10, data);
      if (op === 1) { let m = null; try { m = JSON.parse(data); } catch { /* ignored */ } if (m && typeof m === 'object') this.onmessage?.(m); }
    }
  }
}

function attach(server, port) {
  let host = null; const phones = new Map();
  const info = () => ({ t: 'info', code, urls: addresses().map((a) => `http://${a}:${port}/phone?k=${code}`) });
  let known = ''; setInterval(() => { const i = info(), s = JSON.stringify(i); if (host && s !== known) { known = s; host.send(i); } }, 4000).unref();

  server.on('upgrade', (req, sock) => {
    sock.on('error', () => {});
    const refuse = () => sock.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
    const url = new URL(req.url, 'http://x'), key = req.headers['sec-websocket-key'], role = url.pathname;
    let origin = ''; try { origin = new URL(req.headers.origin).host; } catch { /* refused below */ }
    if (!key || origin !== req.headers.host) return refuse();
    if (role === '/ws/host' ? !isHostPage(req) : role !== '/ws/phone') return refuse();
    sock.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')}\r\n\r\n`);
    const ws = new Socket(sock);

    if (role === '/ws/host') {
      host?.close(); host = ws; const i = info(); known = JSON.stringify(i); ws.send(i); for (const id of phones.keys()) ws.send({ t: 'join', id });
      ws.onmessage = (m) => { if (m.to) phones.get(m.to)?.send(m.msg); };
      ws.onclose = () => { if (host === ws) { host = null; for (const p of phones.values()) p.send({ t: 'nogame' }); } };
      return;
    }
    const id = url.searchParams.get('id') || '';
    if (url.searchParams.get('k') !== code) { ws.close('old'); return; }
    if (!/^[a-z0-9]{8,32}$/.test(id)) { ws.close('bad'); return; }
    if (!phones.has(id) && phones.size >= MAX_PHONES) { ws.close('full'); return; }
    phones.get(id)?.close('moved'); phones.set(id, ws); host ? host.send({ t: 'join', id }) : ws.send({ t: 'nogame' });
    ws.onmessage = (m) => host?.send({ t: 'in', id, m });
    ws.onclose = () => { if (phones.get(id) === ws) { phones.delete(id); host?.send({ t: 'left', id }); } };
  });
}

module.exports = { attach, isHostPage, addresses };
