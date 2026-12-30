// Makes the link for friends on the internet. If door.txt holds the address of a front door (door.js, on Render), the link
// goes through that and is always the same. If not, or if it can't be reached, a temporary Cloudflare link is made instead.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { print } = require('./door');
const { publicServer } = require('./room');
const tunnel = require('./tunnel');

const key = crypto.randomBytes(12).toString('hex');
let ice = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
if (process.env.ICE_SERVERS) try { ice = JSON.parse(process.env.ICE_SERVERS); } catch { console.log('  ICE_SERVERS is not valid JSON, so it was ignored.'); }

const read = (f) => { try { return fs.readFileSync(path.join(__dirname, f), 'utf8').trim(); } catch { return ''; } };
function doorAddress() {
  const s = process.env.DOOR || read('door.txt'); if (!s) return null;
  try { const u = new URL(s); if (u.protocol === 'https:' || u.hostname === '127.0.0.1') return u.origin; } catch { /* below */ }
  console.log('  door.txt should hold one address that starts with https://'); return null;
}
// Kept between games, so the link stays the same. Delete the file to get a new link.
function secret() {
  const s = read('.helper/door-secret'); if (/^[a-f0-9]{48}$/.test(s)) return s;
  const n = crypto.randomBytes(24).toString('hex'); fs.mkdirSync(path.join(__dirname, '.helper'), { recursive: true }); fs.writeFileSync(path.join(__dirname, '.helper/door-secret'), n, { mode: 0o600 }); return n;
}
// Free services sleep when nobody uses them, and take about a minute to wake.
async function wake(door, limit = 150000) {
  const until = Date.now() + limit;
  while (Date.now() < until) {
    try { const r = await fetch(`${door}/hello`, { signal: AbortSignal.timeout(90000) }); if (r.ok && (await r.text()) === 'rat kingdom') return true; } catch { /* still asleep */ }
    await new Promise((r) => setTimeout(r, 3000));
  }
  return false;
}

class Online {
  constructor(visit, tell) { this.visit = visit; this.tell = tell; this.state = { t: 'online', state: 'off' }; }
  set(s) { this.state = { t: 'online', ...s }; this.tell(this.state); }
  async start() {
    if (this.state.state !== 'off' && this.state.state !== 'error') return;
    this.set({ state: 'start' });
    try {
      const door = doorAddress();
      if (door) {
        this.set({ state: 'wake' }); const s = secret();
        if (await wake(door)) { this.set({ state: 'on', url: `${door}/play?k=${print(s)}`, ice, door: door.replace(/^http/, 'ws'), secret: s }); return; }
        console.log(`  ${door} did not answer, so this is a temporary link instead.`);
      }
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
    const s = publicServer(['/ws/friend', '/ws/phone'], this.visit);
    return new Promise((resolve, reject) => { s.on('error', reject); s.listen(Number(process.env.FRIEND_PORT) || 0, '127.0.0.1', () => { this.server = s; resolve(s.address().port); }); });
  }
}

module.exports = { Online, key };
