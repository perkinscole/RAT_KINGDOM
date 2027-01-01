// Tiny server with no dependencies: the game from /public, and Cole's art folder from /art and /original.
// Phones on the same Wi-Fi can open the controller page and nothing else.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const relay = require('./relay');

const PORT = Number(process.env.PORT) || 8666;
const PUBLIC = path.join(__dirname, 'public');
const PHONE_FILES = new Set(['/phone.html', '/phone.css', '/phone.js', '/friend.html', '/friend.css', '/friend.js', '/style.css', '/vendor/qrcode.js']);
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.mp4': 'video/mp4',
};

// The art folder is the one that holds "Characters". By default the game sits inside it.
const artDir = [process.env.ART_DIR, path.join(__dirname, 'art'), path.join(__dirname, '..')]
  .filter(Boolean).find((d) => fs.existsSync(path.join(d, 'Characters')));
const originalName = artDir && fs.readdirSync(artDir).find((n) => /^rat plague/i.test(n));
const originalDir = originalName && path.join(artDir, originalName);

function resolve(req) {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/phone') p = '/phone.html'; if (p === '/play') p = '/friend.html';
  if (!PHONE_FILES.has(p) && !relay.isHostPage(req)) return null;
  let root = PUBLIC;
  let rel = p === '/' ? '/index.html' : p;
  if (p.startsWith('/art/')) { root = artDir; rel = p.slice(4); }
  else if (p.startsWith('/original/')) { root = originalDir; rel = p.slice(9); }
  if (!root) return null;
  const file = path.join(root, rel);
  return file.startsWith(root + path.sep) ? file : null;
}

const server = http.createServer((req, res) => {
  let file = null;
  try { file = resolve(req); } catch { /* malformed URL: 404 below */ }
  fs.stat(file || '', (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); res.end('Not found'); return; }
    const head = { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-cache' };
    const m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
    if (m && Number(m[1]) < st.size) { // Safari will not play video without range support
      const start = Number(m[1]);
      const end = Math.min(m[2] ? Number(m[2]) : st.size - 1, st.size - 1);
      res.writeHead(206, { ...head, 'Content-Range': `bytes ${start}-${end}/${st.size}`, 'Content-Length': end - start + 1 });
      fs.createReadStream(file, { start, end }).pipe(res);
    } else {
      res.writeHead(200, { ...head, 'Content-Length': st.size });
      fs.createReadStream(file).pipe(res);
    }
  });
});

function openBrowser(url) {
  if (!process.argv.includes('--open')) return;
  const cmd = process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'explorer' : 'xdg-open';
  spawn(cmd, [url], { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
}

const url = `http://localhost:${PORT}`;
server.on('error', (e) => {
  if (e.code !== 'EADDRINUSE') throw e;
  console.log(`The game is already running at ${url}. Opening it.\nIf you just updated it, close the other Terminal window and start again.`);
  openBrowser(url);
});
relay.attach(server, PORT);
server.listen(PORT, () => {
  console.log(`\n  RAT KINGDOM is running at ${url}\n  Art folder: ${artDir || 'not found, using stand-in rats and sounds'}\n  Phones join by scanning the code in the lobby (same Wi-Fi)
  Close this window to stop.\n`);
  openBrowser(url);
});
