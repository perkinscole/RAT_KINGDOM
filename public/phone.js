// The controller page. Sends the state of the pad whenever it changes, and once a second to stay alive.
const $ = (id) => document.getElementById(id);
const key = new URLSearchParams(location.search).get('k') || '';
const here = new URLSearchParams(location.search).has('here'); if (here) document.body.classList.add('here');
if (new URLSearchParams(location.search).has('over')) document.body.classList.add('over');
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => (b % 36).toString(36)).join('');
// The id lets a phone that went to sleep come back as the same knight.
let id; try { id = localStorage.ratPhone ||= newId(); } catch { id = newId(); }

const s = { x: 0, y: 0, a: 0, h: 0, b: 0, an: 0, hn: 0, dn: 0, bn: 0, sn: 0, mn: 0, cn: 0 };
let ws, dirty = false, lastSent = 0, stopped = false, retry = 0, me = null;

const WORDS = {
  old: 'That code is from an earlier game. Scan the new one on the big screen.', bad: 'Something went wrong. Scan the code on the big screen again.', full: 'Too many phones are connected.', moved: 'This phone is playing in another tab.',
};
function message(text, again = false) { $('msg').hidden = !text; $('text').textContent = text || ''; $('again').hidden = !again; }

function connect() {
  clearTimeout(retry); stopped = false;
  if (here) { const tell = parent.padHere?.(receive); ws = { readyState: 1, asked: true, send: (m) => tell?.(JSON.parse(m)) }; return; } // the game is on this very page
  const w = ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws/phone?k=${encodeURIComponent(key)}&id=${id}`);
  w.onopen = () => { if (w === ws) dirty = true; };
  w.onmessage = (e) => { if (w === ws) receive(JSON.parse(e.data)); };
  w.onclose = () => { if (w !== ws || stopped) return; release(); message('Lost the game. Trying again.'); retry = setTimeout(connect, 1200); };
}
function receive(m) {
  if (m.t === 'bye') { stopped = true; message(WORDS[m.reason] || WORDS.bad, m.reason === 'full' || m.reason === 'moved'); return; }
  if (m.t === 'rtc') { shortcut(m); return; }
  if ((m.t === 'me' || m.t === 'wait') && isSecureContext && window.RTCPeerConnection && ws.asked !== true) { ws.asked = true; shortcut(); }
  if (m.t === 'buzz') { navigator.vibrate?.(m.ms); return; }
  if (m.t === 'nogame') { line = null; ws.asked = false; message('The game is not open. It will connect when it is.'); return; }
  if (m.t === 'wait') { me = null; $('prev').hidden = $('next').hidden = $('start').hidden = $('mode').hidden = $('pad').hidden = true; message(m.full ? 'All four knights are taken. You are next.' : 'Waiting for the lobby.'); return; }
  if (m.t !== 'me') return;
  me = m; message(''); $('pad').hidden = false; document.documentElement.style.setProperty('--c', m.color); $('name').textContent = m.name;
  $('hearts').innerHTML = Array.from({ length: m.max }, (_, i) => `<i style="--f:${Math.max(0, Math.min(1, m.hp - i)) * 100}%"></i>`).join('');
  $('hearts').hidden = m.mode === 'lobby';
  $('spin').classList.toggle('ready', m.ready); $('dodge').classList.toggle('now', m.latched && !m.down);
  const play = m.mode === 'play'; if (play !== document.body.classList.contains('play')) { document.body.classList.toggle('play', play); if (!play) release(); room(); space(); } $('note').textContent = !play ? '' : m.dead ? 'Dead for now. Well done.' : m.down ? 'You are down. Call for help!' : m.latched ? 'Dodge! Baby on board' : m.has || '';
  $('start').hidden = play; $('start').textContent = { lobby: 'Start the fight', over: m.won ? 'Carry on' : 'Try again', paused: 'Carry on' }[m.mode] || 'Start';
  $('prev').hidden = $('next').hidden = m.mode !== 'lobby' && m.mode !== 'paused';
  $('mode').hidden = m.mode !== 'lobby'; $('mode').textContent = `${m.kind}. Tap to change`;
}
// Presses go by the direct line when there is one, and by way of the server now and then as well, so losing either is harmless.
let count = 0, viaServer = 0, line = null, pc = null;
const send = () => {
  if (ws?.readyState !== 1) return; const now = performance.now(), m = JSON.stringify({ ...s, n: ++count }), quick = line?.readyState === 'open';
  if (quick) line.send(m); if (!quick || now - viaServer > 800) { ws.send(m); viaServer = now; } lastSent = now; dirty = false;
};
const STUN = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
async function shortcut(m) {
  try {
    if (!m) {
      pc?.close(); const p = pc = new RTCPeerConnection({ iceServers: STUN }); p.early = []; line = p.createDataChannel('keys', { ordered: false, maxRetransmits: 0 });
      p.onicecandidate = (e) => { if (e.candidate && p === pc && ws.readyState === 1) ws.send(JSON.stringify({ rtc: { c: e.candidate } })); };
      await p.setLocalDescription(); ws.send(JSON.stringify({ rtc: { d: p.localDescription } }));
    } else if (m.d) { await pc.setRemoteDescription(m.d); for (const c of pc.early.splice(0)) await pc.addIceCandidate(c); } else if (m.c) { if (pc.remoteDescription) await pc.addIceCandidate(m.c); else pc.early.push(m.c); }
  } catch { /* the server way still works */ }
}
(function loop() { if (dirty) send(); requestAnimationFrame(loop); })();
setInterval(() => { if (performance.now() - lastSent > 900) send(); }, 300);

// An iPhone won't let a page fill the screen by itself, so the player has to put Safari's toolbar away. Goes when it's done.
const safari = /iPhone|iPod/.test(navigator.userAgent) && !/CriOS|FxiOS|EdgiOS|GSA\//.test(navigator.userAgent) && !matchMedia('(display-mode: standalone)').matches;
let told = !safari || here || parent !== top /* in the arcade, which tells people itself */; try { told ||= !!sessionStorage.ratRoom; } catch { /* private window */ }
function room() { const wide = innerWidth > innerHeight, full = innerHeight >= (wide ? Math.min(screen.width, screen.height) - 30 : Math.max(screen.width, screen.height) - 75); $('room').hidden = told || full || document.body.classList.contains('play'); }
// Tells the page below where the picture is free, so its words don't end up under the buttons.
function space() {
  if (!document.body.classList.contains('over') || !document.body.classList.contains('play') || innerHeight > innerWidth) return; const at = (q) => document.querySelector(q).getBoundingClientRect(), block = at('#block');
  if (!block.width) { requestAnimationFrame(space); return; } // not on the screen yet
  const pad = at('#stick'); parent.thumbs?.(pad.left + pad.width * 0.3 + 70, Math.min(block.left, at('#dodge').left) - 8);
}
addEventListener('resize', space);
$('roomok').addEventListener('click', () => { told = true; try { sessionStorage.ratRoom = 1; } catch { /* private window */ } room(); }); addEventListener('resize', room); room();

// Stick: starts wherever the thumb lands.
const area = $('stick'), base = $('base'), knob = $('knob'), R = 58; let finger = null, cx = 0, cy = 0;
function drag(e) {
  let dx = (e.clientX - cx) / R, dy = (e.clientY - cy) / R; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
  knob.style.transform = `translate(${dx * R}px, ${dy * R}px)`; const live = l > 0.18; const q = (v) => (live ? Math.round(v * 50) / 50 : 0);
  if (q(dx) !== s.x || q(dy) !== s.y) { s.x = q(dx); s.y = q(dy); dirty = true; }
}
function letGo() { finger = null; s.x = s.y = 0; dirty = true; base.classList.remove('on'); base.style.left = base.style.top = knob.style.transform = ''; }
area.addEventListener('pointerdown', (e) => {
  if (finger !== null) return; finger = e.pointerId; area.setPointerCapture(finger); const r = area.getBoundingClientRect(); cx = e.clientX; cy = e.clientY;
  base.style.left = cx - r.left + 'px'; base.style.top = cy - r.top + 'px'; base.classList.add('on'); $('hint').hidden = true; drag(e);
});
area.addEventListener('pointermove', (e) => { if (e.pointerId === finger) drag(e); });
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) area.addEventListener(t, (e) => { if (e.pointerId === finger) letGo(); });

for (const b of document.querySelectorAll('[data-b]')) {
  const k = b.dataset.b, off = () => { b.classList.remove('on'); if (k in s && s[k]) { s[k] = 0; dirty = true; } };
  b.addEventListener('pointerdown', (e) => { b.setPointerCapture(e.pointerId); b.classList.add('on'); s[k + 'n']++; if (k in s) s[k] = 1; send(); navigator.vibrate?.(8); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, off);
}
$('mode').addEventListener('click', () => { s.mn++; send(); });
for (const [b, d] of [['prev', -1], ['next', 1]]) $(b).addEventListener('click', () => { s.cn += d; send(); });
$('start').addEventListener('click', () => { s.sn++; send(); });
$('again').addEventListener('click', () => { message('Connecting'); connect(); });
function release() { letGo(); s.a = s.h = s.b = 0; document.querySelectorAll('.on').forEach((b) => b.classList.remove('on')); }
document.addEventListener('visibilitychange', () => { if (document.hidden) { release(); send(); } else if (!stopped && ws.readyState > 1) connect(); });
for (const t of ['contextmenu', 'touchmove', 'gesturestart', 'dblclick']) document.addEventListener(t, (e) => e.preventDefault(), { passive: false });
if (document.documentElement.requestFullscreen) { $('full').hidden = false; $('full').addEventListener('click', () => document.documentElement.requestFullscreen().then(() => screen.orientation?.lock?.('landscape')).catch(() => {})); document.addEventListener('fullscreenchange', () => { $('full').hidden = !!document.fullscreenElement; }); }
connect();
