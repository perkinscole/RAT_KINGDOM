// Gives friends elsewhere a web address for this computer, using a free Cloudflare "quick tunnel": no account, and a
// new address every time. The helper program is downloaded once, from Cloudflare's own releases, and checked first.
const crypto = require('crypto');
const dns = require('dns').promises;
const fs = require('fs');
const path = require('path');
const { spawn, spawnSync } = require('child_process');

const VERSION = '2026.10.4';
// Checksums of the files as downloaded. Cloudflare's release notes give the Mac ones for the program inside instead.
const FILES = {
  'darwin-arm64': ['cloudflared-darwin-arm64.tgz', '68b6bc4080ac1330234db2a9002d07f98b000537a1bd531a687b660d4160fa7f'],
  'darwin-x64': ['cloudflared-darwin-amd64.tgz', 'f11fbef4207d715892331917dafd437f032cf4b7137ed64dea3008338c1c613d'],
  'linux-x64': ['cloudflared-linux-amd64', 'ae5e8add7884b0531d66bbca4570d1de491ff6da51e4ebe7eb160cdf241d9e42'],
  'win32-x64': ['cloudflared-windows-amd64.exe', '411b16d40c8d872243efeb52c550053d00af0a8a97fbb32e730fb8aba429eaa8'],
};
const DIR = path.join(__dirname, '.helper');
const works = (cmd) => spawnSync(cmd, ['--version'], { stdio: 'ignore', timeout: 20000 }).status === 0;

async function helper(say) {
  if (process.env.CLOUDFLARED) return process.env.CLOUDFLARED;
  if (works('cloudflared')) return 'cloudflared';
  const bin = path.join(DIR, `cloudflared-${VERSION}${process.platform === 'win32' ? '.exe' : ''}`);
  if (fs.existsSync(bin)) return bin;
  const [name, sum] = FILES[`${process.platform}-${process.arch}`] || [];
  if (!name) throw new Error('Install cloudflared from Cloudflare first, then try again.');
  say('download');
  let data;
  try {
    const r = await fetch(`https://github.com/cloudflare/cloudflared/releases/download/${VERSION}/${name}`, { signal: AbortSignal.timeout(180000) });
    if (!r.ok) throw new Error(`status ${r.status}`);
    data = Buffer.from(await r.arrayBuffer());
  } catch (e) { console.log(`  Could not download ${name}: ${e.message}`); throw new Error('Could not download the helper. Check the internet connection.'); }
  if (crypto.createHash('sha256').update(data).digest('hex') !== sum) throw new Error('The helper download did not match its checksum, so it was not used.');
  fs.mkdirSync(DIR, { recursive: true });
  const part = path.join(DIR, 'part-' + name); fs.writeFileSync(part, data);
  if (name.endsWith('.tgz')) {
    if (spawnSync('tar', ['-xzf', part, '-C', DIR, 'cloudflared']).status !== 0) throw new Error('Could not unpack the helper.');
    fs.unlinkSync(part); fs.renameSync(path.join(DIR, 'cloudflared'), bin);
  } else fs.renameSync(part, bin);
  fs.chmodSync(bin, 0o755);
  return bin;
}

let child = null;
const stop = () => { child?.kill(); child = null; };
process.on('exit', stop);
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => process.exit(0));

// Opens a tunnel to a port on this computer. Resolves with the address. ended() is called if it stops later.
async function open(port, say, ended) {
  const cmd = await helper(say); say('start');
  fs.mkdirSync(DIR, { recursive: true });
  const blank = path.join(DIR, 'blank.yml'); fs.writeFileSync(blank, ''); // so somebody's own cloudflared settings are left out of it
  return new Promise((resolve, reject) => {
    const c = child = spawn(cmd, ['tunnel', '--config', blank, '--no-autoupdate', '--url', `http://127.0.0.1:${port}`], { stdio: ['ignore', 'ignore', 'pipe'] });
    let log = '', url = '', done = false;
    const fail = (why) => { if (done) return; done = true; clearTimeout(timer); c.kill(); console.log('  Online link failed:\n' + log.slice(-1500)); reject(new Error(why)); };
    const timer = setTimeout(() => fail('Getting a link took too long. Try again in a minute.'), 45000);
    c.stderr.on('data', (d) => {
      if (done) return; log = (log + d).slice(-20000);
      url ||= /https:\/\/(?!api\.)[a-z0-9-]+\.trycloudflare\.com/.exec(log)?.[0] || '';
      if (url && /Registered tunnel connection/.test(log)) { done = true; clearTimeout(timer); resolve(url); }
    });
    c.on('error', () => fail('The helper would not start.'));
    c.on('exit', () => { if (child === c) child = null; if (done) ended(); else fail('Cloudflare did not give out a link. Try again in a minute.'); });
  });
}

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
// Waits until the address exists. A new one can take minutes, sometimes
// more than 20 (github.com/cloudflare/cloudflared/issues/1835). This asks Cloudflare's own name servers, because asking the
// usual way too early makes the internet provider remember "no such place" for a while. stopped() ends the wait.
// Resolves with true once it exists, false if it never turned up, or null if this network won't let us ask.
async function live(host, stopped, { servers, every = 4000, limit = 40 * 60000 } = {}) {
  const until = Date.now() + limit, usual = new dns.Resolver({ timeout: 3000, tries: 1 }); let deaf = 0;
  while (!stopped() && Date.now() < until) {
    try {
      servers ??= (await Promise.all((await usual.resolveNs('trycloudflare.com')).slice(0, 2).map((n) => usual.resolve4(n)))).flat();
      const r = new dns.Resolver({ timeout: 3000, tries: 1 }); r.setServers(servers); if ((await r.resolve4(host)).length) return true;
    } catch (e) { if (servers && (e.code === 'ENOTFOUND' || e.code === 'ENODATA')) deaf = 0; else if (++deaf >= 5) return null; }
    await pause(every);
  }
  return false;
}

module.exports = { open, stop, live };
