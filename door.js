// The public home of the game, for a host such as Render. Anybody can open it and play: the game runs in the browser of
// whoever hosts. Friends join by link or code and are introduced here, then video goes straight between the two computers.
// It serves only /public and remembers nothing. A game on somebody's own computer can also use it for its link (online.js).
const crypto = require('crypto');
const { Room, publicServer, ice } = require('./room');

const MAX_GAMES = 200, MAX_WAITING = 200;
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const rooms = new Map(), codes = new Map(); // room name to room, and code to room name
// A game proves which room is its own with a secret. Friends' links hold only a fingerprint of it.
const print = (secret) => crypto.createHash('sha256').update(secret).digest('hex').slice(0, 24);
function find(name, game) {
  let r = rooms.get(name); if (r?.host) return r; const n = [...rooms.values()].filter((q) => !!q.host === game).length; // people waiting for games that never open can't crowd out real ones
  if (n >= (game ? MAX_GAMES : MAX_WAITING) && (game || !r)) return null; if (!r) rooms.set(name, r = new Room()); return r;
}
const tidy = (name) => { const r = rooms.get(name); if (r?.empty) { rooms.delete(name); codes.delete(r.code); } };
// A short code to read out. A game that lost its connection asks for its old one back.
function code(room, name, wish) {
  if (room.code) return room.code; let c = /^[A-Z2-9]{5}$/.test(wish) && !codes.has(wish) ? wish : '';
  while (!c || (codes.has(c) && codes.get(c) !== name)) c = Array.from({ length: 5 }, () => LETTERS[crypto.randomInt(LETTERS.length)]).join('');
  codes.set(c, name); return (room.code = c);
}

// Turns a code into a link. Wrong guesses are counted, so nobody can fish for games.
const misses = new Map(); setInterval(() => misses.clear(), 10 * 60000).unref();
function join(req, res) {
  const who = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',')[0].trim(), n = misses.get(who) || 0;
  const name = n < 30 && codes.get(String(new URL(req.url, 'http://x').searchParams.get('c')).toUpperCase().replace(/[^A-Z0-9]/g, '')), ok = name && rooms.get(name)?.host;
  if (!ok) misses.set(who, n + 1);
  res.writeHead(302, { Location: ok ? `/play?k=${name}` : `/?no=${n < 30 ? 'code' : 'wait'}`, 'Cache-Control': 'no-store' }); res.end();
}

function serve() {
  const site = require('./site');
  return publicServer(['/ws/host', '/ws/friend', '/ws/phone'], (role, ws, url) => {
    if (role === '/ws/host') {
      const late = setTimeout(() => ws.close('bad'), 10000); ws.onclose = () => clearTimeout(late);
      ws.onmessage = (m) => {
        clearTimeout(late); if (m.t !== 'host' || !/^[a-f0-9]{48}$/.test(m.secret)) { ws.close('bad'); return; }
        const name = print(m.secret), room = find(name, true); if (!room) { ws.close('full'); return; }
        room.open(ws, [{ t: 'open', code: code(room, name, m.code), ice }], undefined, () => tidy(name));
      };
      return;
    }
    const name = url.searchParams.get('k') || ''; if (!/^[a-f0-9]{24}$/.test(name)) { ws.close('bad'); return; }
    const room = find(name, false); if (!room) { ws.close('full'); return; }
    room[role === '/ws/phone' ? 'phone' : 'friend'](ws, url, () => tidy(name)); if (!ws.open) tidy(name);
  }, (req, res) => { if (/^\/join(\?|$)/.test(req.url)) { join(req, res); return true; } return site(req, res); });
}
if (require.main === module) serve().listen(Number(process.env.PORT) || 10000, '0.0.0.0', () => console.log('Rat Kingdom is open'));

module.exports = { print };
