// The front door: a small service for a host such as Render, so online play has one address that never changes.
// It hands friends the viewing page and introduces them to the game, which still runs on its owner's computer.
// Video goes straight between the two. No game files, art or passwords are kept here.
const crypto = require('crypto');
const { Room, publicServer } = require('./room');

const MAX_ROOMS = 50;
const rooms = new Map();
// A game proves which room is its own with a secret. Friends' links hold only a fingerprint of it.
const print = (secret) => crypto.createHash('sha256').update(secret).digest('hex').slice(0, 24);
function find(name) { let r = rooms.get(name); if (!r && rooms.size < MAX_ROOMS) rooms.set(name, r = new Room()); return r; }
const tidy = (name) => { if (rooms.get(name)?.empty) rooms.delete(name); };

const server = publicServer(['/ws/host', '/ws/friend', '/ws/phone'], (role, ws, url) => {
  if (role === '/ws/host') {
    const late = setTimeout(() => ws.close('bad'), 10000); ws.onclose = () => clearTimeout(late);
    ws.onmessage = (m) => {
      clearTimeout(late); if (m.t !== 'host' || !/^[a-f0-9]{48}$/.test(m.secret)) { ws.close('bad'); return; }
      const name = print(m.secret), room = find(name); if (room) room.open(ws, [{ t: 'open' }], undefined, () => tidy(name)); else ws.close('full');
    };
    return;
  }
  const name = url.searchParams.get('k') || ''; if (!/^[a-f0-9]{24}$/.test(name)) { ws.close('bad'); return; }
  const room = find(name); if (!room) { ws.close('full'); return; }
  room[role === '/ws/phone' ? 'phone' : 'friend'](ws, url, () => tidy(name)); if (!ws.open) tidy(name);
});
if (require.main === module) server.listen(Number(process.env.PORT) || 10000, '0.0.0.0', () => console.log('The front door is open'));

module.exports = { print };
