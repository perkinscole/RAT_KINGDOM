// A friend's end of the game: shows the live picture, and sends back a keyboard or controllers. Phones use phone.js.
import qrcode from '/vendor/qrcode.js';

const $ = (id) => document.getElementById(id);
const key = new URLSearchParams(location.search).get('k') || '', wss = location.protocol === 'https:' ? 'wss' : 'ws';
const touch = matchMedia('(hover: none) and (pointer: coarse)').matches;
// Kept for this tab, so reloading the page brings back the same knight.
let id = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => (b % 36).toString(36)).join('');
try { id = sessionStorage.ratFriend ||= id; } catch { /* private window */ }
const padUrl = `${location.origin}/phone?k=${key}`, phoneUrl = `${location.origin}/play?k=${key}`; // a phone that scans the code can show the game too, or be just a controller
const WORDS = { old: 'That link is from an earlier game. Ask for the new one.', bad: 'Something went wrong. Open the link again.', full: 'Too many screens are watching already.', moved: 'This game is open in another tab.' };
let ws, pc, keysCh, turn = 0, over = false, up = false, wait = [], timer = 0, tries = 0, away = false;
const video = $('game'), feed = new MediaStream();

try { $('name').value = localStorage.ratName || ''; } catch { /* private window */ }
if (touch) { $('how').textContent = 'The game and your controls will both be on this phone. Turn it sideways for a bigger picture.'; $('padonly').hidden = false; $('padonly').addEventListener('click', () => location.assign(padUrl)); }
function say(text) { $('gate').hidden = !text; $('text').textContent = text || ''; }
function note(text) { $('note').hidden = !text; $('note').textContent = text || ''; }
const post = (m) => { if (ws?.readyState === 1) ws.send(JSON.stringify({ ...m, n: turn })); };

function connect() {
  const w = ws = new WebSocket(`${wss}://${location.host}/ws/friend?k=${encodeURIComponent(key)}&id=${id}`);
  w.onopen = () => { if (!up) ready(); };
  w.onmessage = (e) => { const m = JSON.parse(e.data); if (m.t === 'bye') { over = true; if (!up) { say(WORDS[m.reason] || WORDS.bad); if (m.reason === 'full') $('padonly').hidden = !touch; } } else if (m.t === 'again') ready(); else if (m.t === 'nogame') { if (!up) say('The game is not open yet. You will join when it is.'); } else signal(m); };
  w.onclose = () => { if (w !== ws || over) return; if (!up) say('Lost the game. Trying again.'); setTimeout(connect, 2000); };
}
setInterval(() => post({ t: 'hi' }), 25000); // keeps the line open
// Asks the game for a fresh picture.
function ready() {
  turn = Date.now(); up = false; wait = []; pc?.close(); pc = null; clearTimeout(timer); post({ t: 'ready', name: $('name').value, small: touch });
  timer = setTimeout(() => {
    if (up || over) return;
    if (++tries < 3) { say('Still trying to connect'); ready(); } else { say('Your network is blocking the video. Try a different connection, such as mobile data instead of Wi-Fi, then reload this page.'); $('padonly').hidden = !touch; }
  }, 20000);
}
async function signal(m) {
  if (m.n !== turn) return;
  if (m.t === 'ice') { if (pc?.remoteDescription) pc.addIceCandidate(m.c).catch(() => {}); else wait.push(m.c); return; }
  if (m.t !== 'offer') return;
  say('Found it. Connecting'); const p = pc = new RTCPeerConnection({ iceServers: m.ice });
  p.onicecandidate = (e) => { if (e.candidate && p === pc) post({ t: 'ice', c: e.candidate }); };
  p.ontrack = (e) => {
    for (const t of feed.getTracks()) if (t.kind === e.track.kind) feed.removeTrack(t); feed.addTrack(e.track);
    // No smoothing buffer: a rat bite is no good half a second late.
    try { e.receiver.jitterBufferTarget = 0; } catch { /* not here */ } if ('playoutDelayHint' in e.receiver) e.receiver.playoutDelayHint = 0;
    play();
  };
  p.ondatachannel = ({ channel: c }) => { if (c.label === 'keys') keysCh = c; else c.onmessage = (e) => { if (p === pc) show(JSON.parse(e.data)); }; };
  p.onconnectionstatechange = () => {
    if (p !== pc) return; const s = p.connectionState;
    if (s === 'connected') { up = true; tries = 0; clearTimeout(timer); note(''); say(''); begin(); }
    if (s === 'disconnected') note('The connection is shaky. Hold on.');
    if (s === 'failed') { up = false; note(''); say('Lost the picture. Trying again.'); if (ws.readyState === 1) ready(); }
  };
  try {
    await p.setRemoteDescription(m.d); for (const c of wait.splice(0)) p.addIceCandidate(c).catch(() => {});
    const a = await p.createAnswer(); a.sdp = a.sdp.replace(/useinbandfec=1/g, 'useinbandfec=1;stereo=1'); await p.setLocalDescription(a); post({ t: 'answer', d: { type: 'answer', sdp: a.sdp } });
  } catch (e) { console.warn(e); if (p === pc) say('This browser could not open the video. Try Chrome, Edge or Safari.'); }
}
function play() { video.play().catch((e) => { if (e.name !== 'NotAllowedError') return; video.muted = true; video.play().catch(() => {}); note('Tap for sound'); const loud = () => { video.muted = false; video.play().then(() => { note(''); for (const w of [window, $('touch').contentWindow]) w?.removeEventListener('pointerup', loud); }).catch(() => { video.muted = true; video.play().catch(() => {}); }); }; for (const w of [window, $('touch').contentWindow]) w?.addEventListener('pointerup', loud); }); }

// Words and meters, copied from the game's page. They live in a frame the size of the game's own window, scaled to fit.
const frame = $('words'), loaded = new Promise((r) => { frame.onload = r; });
frame.srcdoc = '<!doctype html><html><head><link rel="stylesheet" href="/style.css"><style>html,body{background:none!important}.qr span{word-break:normal!important}' + (touch ? '.qr,table,.tip,.dim,#go{display:none!important}' : '') + '</style></head><body></body></html>';
await loaded; const doc = frame.contentDocument;
let nodes = new Map(), W = 1280, H = 720, scale = 1, left = 0, top_ = 0;
function make(d) {
  if (d.x !== undefined) { const t = doc.createTextNode(d.x); nodes.set(d.i, t); t.rk = d.i; return t; }
  const e = d.s ? doc.createElementNS('http://www.w3.org/2000/svg', d.g) : doc.createElement(d.g); nodes.set(d.i, e); e.rk = d.i;
  for (const [k, v] of Object.entries(d.a)) attr(e, k, v); if (e.classList.contains('qr')) code(e); else for (const c of d.k) e.append(make(c)); return e;
}
function attr(e, k, v) { if (/^on/i.test(k) || (k === 'hidden' && e.classList.contains('qr'))) return; if (v === null) e.removeAttribute(k); else e.setAttribute(k, v); }
function code(e) { e.append(doc.importNode($('code').children[0]), ...['b', 'span'].map((t) => { const x = doc.createElement(t); x.textContent = $('code').querySelector(t).textContent; return x; })); draw(e.firstChild); }
function forget(n) { if (n.rk) nodes.delete(n.rk); for (const c of n.childNodes) forget(c); }
function children(e, list) {
  const want = list.map((d) => (typeof d === 'number' ? nodes.get(d) : make(d))).filter(Boolean), keep = new Set(want);
  for (const c of [...e.childNodes]) if (!keep.has(c)) { forget(c); c.remove(); }
  want.forEach((c, i) => { if (e.childNodes[i] !== c) e.insertBefore(c, e.childNodes[i] || null); });
}
const mine = new Map(); // what the game says about each keyboard or controller here
function show(m) {
  if (m.t === 'size') { W = m.w; H = m.h; fit(); }
  if (m.t === 'away') { away = m.on; note(away ? 'The host has switched away from the game, so it is paused.' : ''); }
  if (m.t === 'buzz') { const g = m.src[0] === 'g' && navigator.getGamepads()[+m.src[1]]; g?.vibrationActuator?.playEffect?.('dual-rumble', { duration: m.ms, strongMagnitude: 0.6, weakMagnitude: 0.6 })?.catch?.(() => {}); }
  if (m.t === 'me' || m.t === 'wait') { mine.set(m.src, m); tip(); }
  if (m.t === 'page') { nodes = new Map(); doc.body.replaceChildren(); nodes.set(m.body.i, doc.body); for (const a of [...doc.body.attributes]) doc.body.removeAttribute(a.name); for (const [k, v] of Object.entries(m.body.a)) attr(doc.body, k, v); for (const c of m.body.k) doc.body.append(make(c)); }
  if (m.t === 'diff') for (const [op, i, a, b] of m.d) {
    const e = nodes.get(i); if (!e) continue;
    if (op === 'k') children(e, a); else if (op === 'x') e.data = a; else if (op === 'a') attr(e, a, b); else if (op === 'r') { const c = e.getAttribute('class'); e.setAttribute('class', ''); void e.getBoundingClientRect(); e.setAttribute('class', c); }
  }
}
// The controller says where its buttons leave room, from left to right.
let free = null; window.thumbs = (l, r) => { free = [l, r]; fit(); };
// On an upright phone the picture goes to the top, and the buttons below it.
function fit() {
  scale = Math.min(innerWidth / W, innerHeight / H); left = (innerWidth - W * scale) / 2; top_ = (innerHeight - H * scale) / 2;
  if (touch && innerHeight > innerWidth) { const safe = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe')) || 0; top_ = Math.min(top_, 54 + safe); $('touch').contentDocument?.documentElement.style.setProperty('--below', `${top_ + H * scale}px`); }
  const css = doc.documentElement, wide = touch && innerWidth > innerHeight, box = $('touch').getBoundingClientRect(); css.classList.toggle('foot', wide); css.style.setProperty('--foot', `${74 / scale}px`);
  css.classList.toggle('thumbs', wide && !!free); if (free) { css.style.setProperty('--l', `${Math.max(0, (box.left + free[0] - left) / scale)}px`); css.style.setProperty('--r', `${Math.max(0, W - (box.left + free[1] - left) / scale)}px`); }
  Object.assign($('stage').style, { width: W + 'px', height: H + 'px', transform: `translate(${left}px, ${top_}px) scale(${scale})` });
}
addEventListener('resize', () => { fit(); setTimeout(fit, 600); }); fit(); // again later: while an iPhone turns, Safari gives the controller its old size for a moment

function draw(c) {
  const q = qrcode(0, 'M'); q.addData(phoneUrl); q.make(); const n = q.getModuleCount(), k = 6, g = c.getContext('2d'); c.width = c.height = (n + 6) * k;
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#000'; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) g.fillRect((x + 3) * k, (y + 3) * k, k, k);
}
draw($('code').children[0]);

let begun = false, quiet = 0;
function begin() {
  if (begun) return; begun = true;
  if (touch) { $('touch').onload = fit; $('touch').src = `/phone?k=${key}&over=1`; $('touch').hidden = false; return; }
  $('tools').hidden = false; $('full').hidden = !document.documentElement.requestFullscreen; tip(); wake();
}
function tip() { const all = [...mine.values()]; $('tip').textContent = all.some((m) => m.t === 'me') ? 'W A S D, left click attacks, right click spins, Shift blocks, Space dodges' : all.length ? 'All four knights are taken. You are next.' : 'Press Space or a controller button to play here, or use your phone'; }
function wake() { $('tools').classList.remove('quiet'); clearTimeout(quiet); quiet = setTimeout(() => { if ([...mine.values()].some((m) => m.t === 'me' && m.mode === 'play') || document.fullscreenElement) $('tools').classList.add('quiet'); }, 3500); }
addEventListener('mousemove', wake);
$('codebtn').addEventListener('click', (e) => { e.target.blur(); $('code').hidden = !$('code').hidden; });
$('full').addEventListener('click', (e) => { e.target.blur(); if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); });

// Keyboard and controllers. The numbers ending in n count presses, so a press is never lost if a message is.
const blank = () => ({ x: 0, y: 0, a: 0, h: 0, b: 0, an: 0, hn: 0, dn: 0, sn: 0, mn: 0, cn: 0 });
const pads = {}, held = new Set(), was = {}; let mouse = { x: 0, y: 0 }, pointing = 0, seq = 0, sent = 0, lastSent = '';
const KEYS = { KeyJ: 'a', Comma: 'a', KeyK: 'h', Period: 'h', Space: 'd', Slash: 'd', ShiftLeft: 'b', ShiftRight: 'b', KeyL: 'b', Quote: 'b' };
const mode = (src) => mine.get(src)?.mode;
const menu = (src) => ['lobby', 'paused'].includes(mode(src));
function press(src, b) { const s = pads[src]; s[b + 'n']++; if (b in s) s[b] = 1; }
function side(src, d) { if (menu(src)) pads[src].cn += d; }
function pick(src, d) { if (mode(src) === 'lobby') pads[src].mn += d; }
addEventListener('keydown', (e) => {
  if (!begun || e.metaKey || e.ctrlKey) return; if (/^(Arrow|Space|Slash|Quote|Tab)/.test(e.code)) e.preventDefault(); if (e.repeat) return;
  held.add(e.code); const b = KEYS[e.code];
  if (!pads.k) { if (e.code === 'Space' || e.code === 'KeyJ') pads.k = blank(); return; }
  if (b) press('k', b);
  if (e.code === 'KeyA' || e.code === 'ArrowLeft') side('k', -1); if (e.code === 'KeyD' || e.code === 'ArrowRight') side('k', 1);
  if (e.code === 'KeyW' || e.code === 'ArrowUp') pick('k', -1); if (e.code === 'KeyS' || e.code === 'ArrowDown') pick('k', 1);
  if (e.code === 'Enter' && mode('k') !== 'play') pads.k.sn++; if (e.code === 'Escape' && ['play', 'paused'].includes(mode('k'))) pads.k.sn++;
  pump(true);
});
addEventListener('keyup', (e) => held.delete(e.code));
let ml = false, mr = false; addEventListener('blur', () => { held.clear(); ml = mr = false; });
addEventListener('mousemove', (e) => { mouse = { x: ((e.clientX - left) / (W * scale)) * 2 - 1, y: 1 - ((e.clientY - top_) / (H * scale)) * 2 }; });
addEventListener('mousedown', (e) => { if (!pads.k || e.target.closest('button, #code')) return; if (e.button === 0) { ml = true; press('k', 'a'); } if (e.button === 2) { mr = true; press('k', 'h'); } pointing = performance.now(); pump(true); });
addEventListener('mouseup', (e) => { if (e.button === 0) ml = false; if (e.button === 2) mr = false; });
addEventListener('contextmenu', (e) => e.preventDefault());

function gather(now) {
  const on = (...c) => (c.some((x) => held.has(x)) ? 1 : 0), k = pads.k;
  if (k) { k.x = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft'); k.y = on('KeyS', 'ArrowDown') - on('KeyW', 'ArrowUp'); k.a = on('KeyJ', 'Comma') || +ml; k.h = on('KeyK', 'Period') || +mr; k.b = on('ShiftLeft', 'ShiftRight', 'KeyL', 'Quote'); if (ml || mr) pointing = now; const m = now - pointing < 200 && pointing; k.px = m ? +mouse.x.toFixed(3) : null; k.py = m ? +mouse.y.toFixed(3) : null; }
  for (const g of navigator.getGamepads?.() || []) {
    if (!g || g.index > 3) continue; const src = 'g' + g.index, b = (i) => !!g.buttons[i]?.pressed, now_ = { a: b(2) || b(7), h: b(3) || b(5), d: b(0) || b(1), b: b(4) || b(6), s: b(9) }, o = was[src] || {};
    if (!pads[src]) { if (Object.values(now_).some(Boolean)) pads[src] = blank(); was[src] = now_; continue; }
    const s = pads[src]; let x = g.axes[0] || 0, y = g.axes[1] || 0; if (Math.hypot(x, y) < 0.22) { x = +b(15) - +b(14); y = +b(13) - +b(12); }
    s.x = +x.toFixed(2); s.y = +y.toFixed(2); for (const q of ['a', 'h', 'd']) if (now_[q] && !o[q]) s[q + 'n']++; if (now_.s && !o.s) s.sn++; s.a = +now_.a; s.h = +now_.h; s.b = +now_.b;
    const ax = g.axes[2] || 0, ay = g.axes[3] || 0; s.f = Math.hypot(ax, ay) > 0.4 ? +Math.atan2(ax, ay).toFixed(2) : null;
    now_.x = Math.abs(x) > 0.6 && Math.abs(x) > Math.abs(y) ? Math.sign(x) : 0; now_.y = !now_.x && Math.abs(y) > 0.6 ? Math.sign(y) : 0; if (now_.x && !o.x) side(src, now_.x); if (now_.y && !o.y) pick(src, now_.y); was[src] = now_;
  }
}
// Sends changes at once, and repeats itself often enough that a lost message doesn't matter.
function pump() {
  const now = performance.now(); gather(now); if (keysCh?.readyState !== 'open' || !Object.keys(pads).length) return;
  const p = JSON.stringify(pads); if (p === lastSent && now - sent < 60) return; lastSent = p; sent = now; keysCh.send(`{"n":${++seq},"p":${p}}`);
}
setInterval(pump, 8);

$('form').addEventListener('submit', (e) => {
  e.preventDefault(); try { localStorage.ratName = $('name').value; } catch { /* private window */ }
  $('form').hidden = $('how').hidden = $('padonly').hidden = true; video.srcObject = feed; video.play().catch(() => {}); say('Looking for the game'); connect();
});
$('go').disabled = false;
// Opened from Cole's Arcade, which has asked for the name already.
{ const q = new URLSearchParams(location.search), name = (q.get('name') || '').slice(0, 14); if (q.has('arcade') && name) { $('name').value = name; $('form').requestSubmit(); } }
