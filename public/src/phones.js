// The game's end of the phone link: shows the QR code, and turns messages into controllers.
import qrcode from '/vendor/qrcode.js';
import { PhonePad } from './input.js';
import { hosted } from './util.js';

// Opened from Cole's Arcade, for a party: it hears where the game is, so that the host's friends can follow.
// The code lets anybody in, so no other site hears it. If the arcade moves, change its address here. A copy on your own computer tells whatever opened it.
const ARCADE = ['localhost', '127.0.0.1'].includes(location.hostname) ? '*' : 'https://arcade-production-ccd8a968.up.railway.app';
function tellArcade(url) { if (parent !== window && new URLSearchParams(location.search).has('arcade')) parent.postMessage({ from: 'coles-arcade-game', say: 'room', code: new URL(url).searchParams.get('k') }, ARCADE); }

// A connection that comes back by itself.
class Line {
  constructor(url, hello, hear, lost) { Object.assign(this, { url, hello, hear, lost }); this.connect(); setInterval(() => { if (hello) this.send({ t: 'hi' }); }, 25000); } // a free service falls asleep if it hears nothing
  connect() {
    const ws = this.ws = new WebSocket(this.url); ws.onopen = () => { if (this.hello) this.send(typeof this.hello === 'function' ? this.hello() : this.hello); }; ws.onmessage = (e) => this.hear(JSON.parse(e.data));
    ws.onclose = () => { this.lost(); setTimeout(() => this.connect(), 2000); };
  }
  send(m) { if (this.ws.readyState === 1) this.ws.send(JSON.stringify(m)); }
}

export class Phones {
  constructor(input, online) {
    this.input = input; this.online = online; this.urls = []; this.pick = 0; this.boxes = [...document.querySelectorAll('.qr')];
    // More than one network: clicking the code tries the next one.
    for (const b of this.boxes) { b.addEventListener('mousedown', (e) => e.stopPropagation()); b.addEventListener('click', () => { b.blur(); this.pick++; this.drawCode(); }); }
    this.connect();
  }
  connect() {
    if (this.online) this.online.openDoor = (url, hello, up) => { const far = new Line(`${url}/ws/host`, hello, (m) => { if (m.t === 'open') up(true, m); else this.hear(m, far); }, () => { up(false); this.lost(far); }); return far; };
    if (hosted) { this.online.host().then((url) => { this.urls = [url]; this.drawCode(); tellArcade(url); }); return; }
    const near = new Line(`ws://${location.host}/ws/host`, null, (m) => {
      if (m.t === 'info') { this.urls = m.urls; this.drawCode(); }
      else if (m.t === 'online') this.online?.status(m);
      else this.hear(m, near);
    }, () => { this.urls = []; this.drawCode(); this.online?.status({ state: 'off' }); this.lost(near); });
    if (this.online) this.online.near = near;
  }
  // Phones and friends come in either from this computer's own server or through the front door.
  hear(m, line) {
    const { phones } = this.input, p = phones.get(m.id);
    if (m.t === 'friend') this.online?.hear(m.id, m.m, line);
    if (m.t === 'join') { if (p) { p.line = line; p.rejoin(); } else { const n = new PhonePad(m.id, (msg) => n.line.send({ to: m.id, msg })); n.line = line; phones.set(m.id, n); } }
    if (m.t === 'left' && p?.line === line) p.open = false;
    if (m.t === 'in' && p) { if (m.m.rtc) this.shortcut(p, m.m.rtc); else p.receive(m.m); }
  }
  // A phone that joined through the website offers a direct line, so presses don't travel by way of the server. If it can't be
  // made, they keep arriving the long way.
  async shortcut(p, m) {
    try {
      if (m.d) {
        p.pc?.close(); const pc = p.pc = new RTCPeerConnection({ iceServers: this.online?.ice || [] }), say = (rtc) => p.line.send({ to: p.id.slice(5), msg: { t: 'rtc', ...rtc } }); p.early = [];
        pc.onicecandidate = (e) => { if (e.candidate) say({ c: e.candidate }); }; pc.ondatachannel = (e) => { e.channel.onmessage = (q) => { try { if (p.pc === pc) p.receive(JSON.parse(q.data)); } catch { /* not ours */ } }; };
        await pc.setRemoteDescription(m.d); await pc.setLocalDescription(); say({ d: pc.localDescription }); for (const c of p.early.splice(0)) await pc.addIceCandidate(c);
      } else if (m.c) { if (p.pc?.localDescription) await p.pc.addIceCandidate(m.c); else p.early?.push(m.c); }
    } catch (e) { console.info('No direct line to a phone', e.message); }
  }
  lost(line) { for (const p of this.input.phones.values()) if (p.line === line) p.open = false; }
  drawCode() {
    const n = this.urls.length, url = n ? this.urls[this.pick % n] : null;
    for (const b of this.boxes) {
      b.hidden = !url; if (!url) continue;
      const q = qrcode(0, 'M'); q.addData(url); q.make(); const size = q.getModuleCount(), pad = 3, k = 8, c = b.querySelector('canvas'), g = c.getContext('2d');
      c.width = c.height = (size + pad * 2) * k; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#000';
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (q.isDark(y, x)) g.fillRect((x + pad) * k, (y + pad) * k, k, k);
      b.querySelector('span').textContent = hosted ? 'Play on your phone. You can watch there too' : n > 1 ? `Same Wi-Fi as this computer. Not loading? Click for another network (${(this.pick % n) + 1} of ${n}).` : 'Same Wi-Fi as this computer';
    }
  }
  // Tells each phone what to show. Only changes are sent.
  update(game, mode, paused, kind) {
    for (const [id, ph] of this.input.phones) {
      const p = game.players.find((q) => q.input === ph);
      if (!p && !ph.open) { ph.pc?.close(); this.input.phones.delete(id); continue; }
      if (!ph.open) continue;
      ph.show(p ? { t: 'me', name: p.info.name, color: p.info.css, hp: Math.max(0, p.hp), max: p.maxHp, down: p.down, dead: p.dead, ready: p.heavyCd <= 0, latched: p.latched > 0, has: [p.bow > 0 && { arrows: 'Arrows', spells: 'Spells' }[p.knight.ammo] || p.bow > 0 && 'Crossbow', p.big > 0 && 'Big sword', p.armour > 0 && 'Armour', p.fire > 0 && 'Fire breath', p.reek > 0 && 'Garlic', p.fast > 0 && 'Ale'].filter(Boolean).join(', '), kind, won: game.phase === 'won', mode: paused ? 'paused' : mode } : { t: 'wait', full: game.players.length >= 4 });
    }
  }
}
