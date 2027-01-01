// Passes button presses from phones to the game over WebSocket, and introduces friends on the internet to it.
const crypto = require('crypto');
const os = require('os');
const { Online, key: ONLINE_KEY } = require('./online');
const { Room, accept, refuse, parse, MAX_INTRO } = require('./room');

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

function attach(server, port) {
  const room = new Room();
  const info = () => ({ t: 'info', code, urls: addresses().map((a) => `http://${a}:${port}/play?k=${code}`) });
  let known = ''; setInterval(() => { const i = info(), s = JSON.stringify(i); if (room.host && s !== known) { known = s; room.tell(i); } }, 4000).unref();

  // Everything that arrives over the internet comes through here, and needs the long key from the link.
  const online = new Online((role, ws, url) => {
    if (url.searchParams.get('k') !== ONLINE_KEY) ws.close('old'); else if (role === '/ws/phone') room.phone(ws, url); else room.friend(ws, url);
  }, (state) => room.tell(state));

  server.on('upgrade', (req, sock) => {
    sock.on('error', () => {});
    const url = parse(req.url), key = req.headers['sec-websocket-key'], role = url?.pathname;
    let origin = ''; try { origin = new URL(req.headers.origin).host; } catch { /* refused below */ }
    if (!key || origin !== req.headers.host) return refuse(sock);
    if (role === '/ws/host' ? !isHostPage(req) : !['/ws/phone', '/ws/friend'].includes(role)) return refuse(sock);
    if (role === '/ws/host') {
      const i = info(); known = JSON.stringify(i);
      room.open(accept(sock, key, MAX_INTRO), [i, online.state], (m) => { if (m.t === 'online') online.start(); });
      return;
    }
    const friend = role === '/ws/friend', ws = accept(sock, key, friend ? MAX_INTRO : undefined); if (url.searchParams.get('k') !== code) ws.close('old'); else if (friend) room.friend(ws, url); else room.phone(ws, url);
  });
}

module.exports = { attach, isHostPage, addresses };
