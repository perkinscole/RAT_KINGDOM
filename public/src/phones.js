// The game's end of the phone link: shows the QR code, and turns messages into controllers.
import qrcode from '/vendor/qrcode.js';
import { PhonePad } from './input.js';

export class Phones {
  constructor(input, online) {
    this.input = input; this.online = online; this.urls = []; this.pick = 0; this.boxes = [...document.querySelectorAll('.qr')];
    // More than one network: clicking the code tries the next one.
    for (const b of this.boxes) { b.addEventListener('mousedown', (e) => e.stopPropagation()); b.addEventListener('click', () => { b.blur(); this.pick++; this.drawCode(); }); }
    this.connect();
  }
  connect() {
    const ws = this.ws = new WebSocket(`ws://${location.host}/ws/host`); if (this.online) this.online.send = (m) => { if (this.ws.readyState === 1) this.ws.send(JSON.stringify(m)); };
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data), { phones } = this.input;
      if (m.t === 'info') { this.urls = m.urls; this.drawCode(); }
      if (m.t === 'online') this.online?.status(m);
      if (m.t === 'friend') this.online?.hear(m.id, m.m);
      if (m.t === 'join') { const p = phones.get(m.id); if (p) p.rejoin(); else phones.set(m.id, new PhonePad(m.id, (msg) => { if (ws.readyState === 1 || this.ws.readyState === 1) this.ws.send(JSON.stringify({ to: m.id, msg })); })); }
      if (m.t === 'left') { const p = phones.get(m.id); if (p) p.open = false; }
      if (m.t === 'in') phones.get(m.id)?.receive(m.m);
    };
    ws.onclose = () => { this.urls = []; this.drawCode(); this.online?.status({ state: 'off' }); for (const p of this.input.phones.values()) if (!p.far) p.open = false; setTimeout(() => this.connect(), 2000); };
  }
  drawCode() {
    const n = this.urls.length, url = n ? this.urls[this.pick % n] : null;
    for (const b of this.boxes) {
      b.hidden = !url; if (!url) continue;
      const q = qrcode(0, 'M'); q.addData(url); q.make(); const size = q.getModuleCount(), pad = 3, k = 8, c = b.querySelector('canvas'), g = c.getContext('2d');
      c.width = c.height = (size + pad * 2) * k; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#000';
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (q.isDark(y, x)) g.fillRect((x + pad) * k, (y + pad) * k, k, k);
      b.querySelector('span').textContent = n > 1 ? `Same Wi-Fi as this computer. Not loading? Click for another network (${(this.pick % n) + 1} of ${n}).` : 'Same Wi-Fi as this computer';
    }
  }
  // Tells each phone what to show. Only changes are sent.
  update(game, mode, paused, kind) {
    for (const [id, ph] of this.input.phones) {
      const p = game.players.find((q) => q.input === ph);
      if (!p && !ph.open) { this.input.phones.delete(id); continue; }
      if (!ph.open) continue;
      ph.show(p ? { t: 'me', name: p.info.name, color: p.info.css, hp: Math.max(0, p.hp), max: p.maxHp, down: p.down, dead: p.dead, ready: p.heavyCd <= 0, latched: p.latched > 0, kind, won: game.phase === 'won', mode: paused ? 'paused' : mode } : { t: 'wait', full: game.players.length >= 4 });
    }
  }
}
