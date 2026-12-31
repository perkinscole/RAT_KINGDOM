// Hands out everything in /public: the whole game, for anybody. Text and models are squeezed once and kept, because free
// hosting allows only so much traffic a month. Browsers keep their own copies and just ask whether anything changed.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const PUBLIC = path.join(__dirname, 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary', '.bin': 'application/octet-stream', '.jpg': 'image/jpeg', '.png': 'image/png', '.mp4': 'video/mp4', '.m4a': 'audio/mp4' };
const NAMES = { '/': '/home.html', '/game': '/index.html', '/play': '/friend.html', '/phone': '/phone.html' };
const SQUEEZE = new Set(['.html', '.js', '.css', '.json', '.glb', '.bin']);

const files = new Map(); // read from disk once: a new version of the game means a new start of this service
function walk(dir) { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const f = path.join(dir, e.name); if (e.isDirectory()) walk(f); else if (TYPES[path.extname(f)]) { const st = fs.statSync(f); files.set('/' + path.relative(PUBLIC, f).split(path.sep).join('/'), { f, size: st.size, tag: `"${st.size.toString(36)}-${Math.round(st.mtimeMs).toString(36)}"` }); } } }
walk(PUBLIC);

const squeezed = (file) => (file.gz ??= new Promise((resolve) => fs.readFile(file.f, (e, data) => (e ? resolve(null) : zlib.gzip(data, { level: 8 }, (err, z) => resolve(err || z.length > data.length * 0.95 ? null : z))))));

const pour = (f, res, part) => { const s = fs.createReadStream(f, part).on('error', () => res.destroy()); res.on('close', () => s.destroy()); s.pipe(res); }; // stops reading when somebody skips a film

async function send(req, res, file, name) {
  const ext = path.extname(name), head = { 'Content-Type': TYPES[ext], 'Cache-Control': name.startsWith('/assets/') ? 'public, max-age=86400' : 'no-cache', ETag: file.tag, 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff' };
  if (SQUEEZE.has(ext)) head.Vary = 'Accept-Encoding';
  if (req.headers['if-none-match']?.includes(file.tag)) { res.writeHead(304, head); res.end(); return; }
  // Safari only plays films that it can ask for in pieces.
  const film = ext === '.mp4', m = film && /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || ''); if (film) head['Accept-Ranges'] = 'bytes';
  if (m) {
    const start = Number(m[1]), end = Math.min(m[2] ? Number(m[2]) : Infinity, file.size - 1); if (start > end) { res.writeHead(416, { 'Content-Range': `bytes */${file.size}` }); res.end(); return; }
    res.writeHead(206, { ...head, 'Content-Range': `bytes ${start}-${end}/${file.size}`, 'Content-Length': end - start + 1 }); if (req.method === 'HEAD') res.end(); else pour(file.f, res, { start, end }); return;
  }
  const z = SQUEEZE.has(ext) && /\bgzip\b/.test(req.headers['accept-encoding'] || '') && await squeezed(file);
  res.writeHead(200, { ...head, 'Content-Length': z ? z.length : file.size, ...(z ? { 'Content-Encoding': 'gzip' } : {}) });
  if (req.method === 'HEAD') res.end(); else if (z) res.end(z); else pour(file.f, res);
}

// Answers if there is such a file, and says whether it did.
module.exports = (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); res.end(); return true; }
  let p = req.url.split('?')[0]; p = Object.hasOwn(NAMES, p) ? NAMES[p] : p; const file = files.get(p);
  if (file) send(req, res, file, p); return !!file;
};
