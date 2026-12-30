// The only part of this computer that friends on the internet can reach: a page that shows the game, and the phone
// controller. It is a separate server from the game's own, so the game files and the art folder are never on offer.
const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const path = require('path');
const tunnel = require('./tunnel');

const PUBLIC = path.join(__dirname, 'public');
const HTML = 'text/html; charset=utf-8', JS = 'text/javascript', CSS = 'text/css';
const PAGES = {
  '/play': ['friend.html', HTML], '/friend.js': ['friend.js', JS], '/friend.css': ['friend.css', CSS], '/style.css': ['style.css', CSS], '/vendor/qrcode.js': ['vendor/qrcode.js', JS],
  '/phone': ['phone.html', HTML], '/phone.js': ['phone.js', JS], '/phone.css': ['phone.css', CSS],
};
const key = crypto.randomBytes(12).toString('hex');
let ice = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
if (process.env.ICE_SERVERS) try { ice = JSON.parse(process.env.ICE_SERVERS); } catch { console.log('  ICE_SERVERS is not valid JSON, so it was ignored.'); }

class Online {
  constructor(upgrade, tell) { this.upgrade = upgrade; this.tell = tell; this.state = { t: 'online', state: 'off' }; }
  set(s) { this.state = { t: 'online', ...s }; this.tell(this.state); }
  async start() {
    if (this.state.state !== 'off' && this.state.state !== 'error') return;
    this.set({ state: 'start' });
    try {
      let gone = false;
      const port = await this.listen(), url = await tunnel.open(port, (state) => this.set({ state }), () => { gone = true; this.set({ state: 'error', why: 'The online link stopped. Click for a new one.' }); });
      this.set({ state: 'warm' }); const ok = await tunnel.live(new URL(url).hostname, () => gone, this.dns);
      if (gone) return;
      if (ok === false) { tunnel.stop(); return; } // ended() above says so on the screen
      this.set({ state: 'on', url: `${url}/play?k=${key}`, ice, unsure: ok === null });
    } catch (e) { this.set({ state: 'error', why: e.message }); }
  }
  listen() {
    if (this.server) return this.server.address().port;
    const s = http.createServer((req, res) => {
      const page = Object.hasOwn(PAGES, req.url.split('?')[0]) && PAGES[req.url.split('?')[0]];
      if (!page) { res.writeHead(404); res.end('Not found'); return; }
      fs.readFile(path.join(PUBLIC, page[0]), (err, data) => { res.writeHead(err ? 404 : 200, { 'Content-Type': page[1], 'Cache-Control': 'no-cache', 'Referrer-Policy': 'no-referrer' }); res.end(data); });
    });
    s.on('upgrade', this.upgrade);
    return new Promise((resolve, reject) => { s.on('error', reject); s.listen(Number(process.env.FRIEND_PORT) || 0, '127.0.0.1', () => { this.server = s; resolve(s.address().port); }); });
  }
}

module.exports = { Online, key };
