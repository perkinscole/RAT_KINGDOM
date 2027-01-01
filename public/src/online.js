// Friends elsewhere. Each gets the game as live video, straight from this computer to theirs, and sends back button
// presses. The relay only introduces them. Nothing from the art folder leaves this computer except as picture and sound.
import * as THREE from 'three';
import { PhonePad } from './input.js';
import { Mirror } from './mirror.js';
import { hosted, touch, page } from './util.js';

const WIDE = 1280, TALL = 720;
const clean = (s) => String(s || '').replace(/[^\p{L}\p{N} '.-]/gu, '').trim().slice(0, 14);

// A keyboard or controller at a friend's house. Works like a phone, but can also aim.
class FarPad extends PhonePad {
  constructor(id, name, send, ground) { super(id, send); this.far = true; this.label = name || 'Online'; this.ground = ground; }
  receive(m) { super.receive(m); this.open = true; const n = (v) => Number.isFinite(v); this.point = n(m.px) && n(m.py) ? { x: m.px, y: m.py } : null; this.face = n(m.f) ? m.f : null; }
  poll(dt, game, p) {
    const o = super.poll(); if (o.gone) return o; o.aim = this.face;
    if (this.point && p) { const g = this.ground(this.point); if (g) o.aim = Math.atan2(g.x - p.x, g.z - p.z); }
    return o;
  }
}

class Friend {
  constructor(id, name, on, line, small) {
    this.small = small; this.line = line; this.id = id; this.name = name; this.on = on; this.seq = -1; this.pads = new Map(); this.queue = []; this.up = false; this.born = performance.now();
    const pc = this.pc = new RTCPeerConnection({ iceServers: on.ice });
    const v = pc.addTransceiver(on.picture(), { direction: 'sendonly', sendEncodings: [{ maxBitrate: 5e6, maxFramerate: 60 }] }); this.video = v.sender;
    this.audio = pc.addTransceiver(on.sound.tap(), { direction: 'sendonly' }).sender;
    // Macs have a chip for H.264, which leaves the processor free for the game.
    const codecs = RTCRtpSender.getCapabilities?.('video')?.codecs; if (codecs && v.setCodecPreferences) { const h = (c) => (/h264/i.test(c.mimeType) ? 0 : 1); try { v.setCodecPreferences([...codecs].sort((a, b) => h(a) - h(b))); } catch { /* the browser's own choice will do */ } }
    this.ui = pc.createDataChannel('ui'); this.ui.onopen = () => { this.stale = true; };
    const keys = pc.createDataChannel('keys', { ordered: false, maxRetransmits: 0 }); keys.onmessage = (e) => { try { this.keys(JSON.parse(e.data)); } catch { /* not ours */ } };
    pc.onicecandidate = (e) => { if (e.candidate) this.say({ t: 'ice', c: e.candidate }); };
    pc.onconnectionstatechange = () => { const s = pc.connectionState; if (s === 'connected') { this.up = true; on.count(); } if (s === 'failed' || s === 'closed') on.drop(this); };
    this.ready = pc.setLocalDescription().then(() => this.say({ t: 'offer', d: pc.localDescription, ice: on.ice })).catch((e) => { console.warn('Offer failed', e); on.drop(this); });
  }
  say(m) { this.line.send({ friend: this.id, msg: { ...m, n: this.turn } }); }
  async hear(m) {
    try {
      if (m.t === 'answer') { await this.pc.setRemoteDescription(m.d); for (const c of this.queue.splice(0)) await this.pc.addIceCandidate(c); }
      if (m.t === 'ice') { if (this.pc.remoteDescription) await this.pc.addIceCandidate(m.c); else this.queue.push(m.c); }
    } catch (e) { console.warn('Friend link', e); }
  }
  tell(m) { if (this.ui.readyState === 'open') this.ui.send(typeof m === 'string' ? m : JSON.stringify(m)); }
  // These can arrive late or out of order, so anything older than the newest is ignored.
  keys(m) {
    if (!(m.n > this.seq) || typeof m.p !== 'object') return; this.seq = m.n; const { phones } = this.on.input;
    for (const [src, s] of Object.entries(m.p || {})) {
      if (!/^(k|g[0-3])$/.test(src) || !s) continue; const id = `far${this.id}${src}`; let pad = phones.get(id);
      if (!pad) phones.set(id, pad = new FarPad(id, this.name, null, this.on.ground));
      if (this.pads.get(src) !== pad) { pad.send = (msg) => this.tell({ ...msg, src }); pad.rejoin(); this.pads.set(src, pad); }
      pad.receive(s);
    }
  }
  close() { this.shut = true; this.pc.close(); for (const p of this.pads.values()) if (p.open) p.open = false; }
}

export class Online {
  constructor({ input, sound, camera, canvas, lens }) {
    Object.assign(this, { input, sound, canvas, lens, friends: new Map(), ice: [], state: { state: 'off' } }); this.last = 0; sound.onFeed = (track) => { for (const f of this.friends.values()) f.audio.replaceTrack(track).catch(() => {}); };
    const v = new THREE.Vector3(); this.ground = (m) => { v.set(m.x, m.y, 0.5).unproject(camera).sub(camera.position); if (v.y >= 0) return null; const t = -camera.position.y / v.y; return { x: camera.position.x + v.x * t, z: camera.position.z + v.z * t }; };
    this.mirror = new Mirror(document.body);
    this.boxes = [...document.querySelectorAll('.online')]; for (const b of this.boxes) { b.addEventListener('mousedown', (e) => e.stopPropagation()); b.addEventListener('click', () => { b.blur(); this.click(); }); } this.draw();
    document.addEventListener('visibilitychange', () => this.all({ t: 'away', on: document.hidden }));
  }
  all(m) { const s = JSON.stringify(m); for (const f of this.friends.values()) f.tell(s); }
  click() {
    if (this.state.state === 'off' || this.state.state === 'error') this.near.send({ t: 'online' });
    else if (this.shown === 'on' && touch && navigator.share) navigator.share({ title: 'Rat Kingdom', text: 'Come and kill some rats.', url: this.state.url }).catch(() => {});
    else if (this.shown === 'on') navigator.clipboard.writeText(this.state.url).then(() => { this.copied = true; this.draw(); }).catch(() => prompt('Copy this link', this.state.url));
  }
  // On the website, every game is open to friends from the start. The secret makes this browser's link the same every time. A
  // second game in the same browser gets a link of its own.
  async host() {
    const fresh = () => Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => b.toString(16).padStart(2, '0')).join('');
    const main = await new Promise((r) => { if (!navigator.locks) r(true); else navigator.locks.request('rat-host', { ifAvailable: true }, (l) => { r(!!l); return l && new Promise(() => {}); }).catch(() => r(true)); });
    let secret = fresh(); try { const s = main ? localStorage : sessionStorage; secret = s.ratHost ||= secret; } catch { /* private window */ }
    const room = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret)))].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 24);
    this.status({ state: 'on', door: location.origin.replace(/^http/, 'ws'), secret, url: `${location.origin}/play?k=${room}` }); return this.state.url;
  }
  status(m) {
    if (this.door && !m.door) return; // the front door stays open even if this computer's own server restarts
    if (m.state === 'on' && this.state.state === 'warm') this.onReady?.(); if (m.state !== this.state.state) this.copied = false; this.state = m; if (m.ice) this.ice = m.ice;
    if (m.door && !this.door) { let told = false; this.door = this.openDoor(m.door, () => ({ t: 'host', secret: m.secret, code: this.code }), (up, o) => { this.through = up; if (up) { this.code = o.code; if (o.ice) this.ice = o.ice; } if (up && !told) { told = true; if (!hosted) this.onReady?.(); } this.draw(); }); }
    this.draw();
  }
  get shown() { return this.door && !this.through ? 'lost' : this.state.state; }
  count() { this.draw(); const n = this.up.length; for (const f of this.up) { const p = f.video.getParameters(); if (p.encodings?.[0]) { p.encodings[0].maxBitrate = f.small || touch ? 2.5e6 : n > 1 ? 3.5e6 : 5e6; p.encodings[0].maxFramerate = n > 1 || touch ? 30 : 60; p.degradationPreference = 'maintain-framerate'; f.video.setParameters(p).catch(() => {}); } } }
  // Somebody is watching the picture on a phone.
  get small() { for (const f of this.friends.values()) if (f.up && f.small) return true; return false; }
  get up() { return [...this.friends.values()].filter((f) => f.up); }
  draw() {
    const n = this.up.length, who = n ? `${n} ${n === 1 ? 'screen' : 'screens'} connected. ` : '', s = this.state;
    const [a, b] = { off: ['Play with friends online', 'Click for a link that works from anywhere'], download: ['Getting ready', 'Downloading a small helper. Only happens once.'], start: ['Getting a link', 'This takes a few seconds'], warm: ['Link warming up', 'Often 5 to 20 minutes. Play on, and you will be told when it is ready.'], wake: ['Opening the front door', 'Can take a minute if it has been asleep. Play on.'], lost: ['Connecting', 'Reaching the front door'], on: [this.copied ? 'Link copied' : this.code ? `Invite friends: ${this.code}` : 'Copy the online link', who + (this.code ? `They enter that code at ${new URL(s.url).host}. ${touch ? 'Or tap to send a link.' : this.copied ? 'Or send them the link you copied.' : 'Or click to copy a link.'}` : this.copied ? 'Send it to your friends. Click to copy it again.' : s.unsure ? 'It may need 20 minutes before it opens.' : 'Click, then send it to your friends.')], error: ['No online link', s.why] }[this.shown] || ['', ''];
    for (const x of this.boxes) { x.children[0].textContent = a; x.children[1].textContent = b; }
  }
  hear(id, m, line) {
    if (m.t === 'ready') { const old = this.friends.get(id); if (old) this.drop(old, true); const f = new Friend(id, clean(m.name), this, line, m.small === true); f.turn = m.n; this.friends.set(id, f); return; }
    const f = this.friends.get(id); if (f && m.n === f.turn) f.hear(m);
  }
  drop(f, quiet = false) { if (f.shut) return; f.close(); if (this.friends.get(f.id) === f) this.friends.delete(f.id); if (!this.friends.size) { this.mirror.stop(); this.track?.stop(); this.track = null; } if (!quiet) this.count(); }
  // One picture for everybody: the game, with the blood on the lens over it.
  picture() {
    this.pic ??= document.createElement('canvas'); this.pen ??= this.pic.getContext('2d', { alpha: false }); this.fit();
    if (!this.track) { this.track = this.pic.captureStream().getVideoTracks()[0]; this.track.contentHint = 'motion'; } return this.track;
  }
  fit() { const { width: w, height: h } = this.canvas, k = Math.min(1, WIDE / w, TALL / h), W = Math.max(2, Math.round((w * k) / 2) * 2), H = Math.max(2, Math.round((h * k) / 2) * 2); if (this.pic.width !== W || this.pic.height !== H) { this.pic.width = W; this.pic.height = H; } }
  // Called right after the game draws.
  frame(now) {
    if (!this.friends.size) return;
    for (const f of [...this.friends.values()]) if (!f.up && now - f.born > 40000) this.drop(f);
    const up = this.up; if (!up.length || now - this.last < (up.length > 1 || touch ? 31 : 14)) return; this.last = now;
    this.fit(); this.pen.drawImage(this.canvas, 0, 0, this.pic.width, this.pic.height); if (this.lens.width) this.pen.drawImage(this.lens, 0, 0, this.pic.width, this.pic.height);
    if (now - (this.told || 0) < 40) return; this.told = now;
    const size = `${page.w}x${page.h}`; if (size !== this.size) { this.size = size; this.all({ t: 'size', w: page.w, h: page.h }); }
    if (up.some((f) => f.stale && f.ui.readyState === 'open')) { const words = JSON.stringify(this.mirror.whole()); for (const f of up) { f.stale = false; f.tell({ t: 'size', w: page.w, h: page.h }); f.tell(words); } return; }
    const d = this.mirror.changes(); if (!d) return; const s = JSON.stringify(d); for (const f of up) { if (f.ui.bufferedAmount > 400000) f.behind = true; else if (f.behind) { if (!f.ui.bufferedAmount) { f.behind = false; f.stale = true; } } else f.tell(s); }
  }
}
