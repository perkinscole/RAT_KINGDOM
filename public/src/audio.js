// Cole's own sounds and the creature pack when they are there, plus squelches made on the spot.
import { rand, clamp, hosted } from './util.js';
import { Band } from './band.js';
import { keepSound } from './keepsound.js';

const O = '/original/', C = '/art/Monsters_Creatures_FREE_Sampler/OGG/';
// Safari on older Macs cannot decode ogg, so the pack's wav copies are the fallback.
const FILES = {
  miss: O + 'slash_miss.wav', hit: O + 'slash_hit.wav', hurt: O + 'hit.wav', over: O + 'game_over.wav', music: O + 'bgm.mp3',
  squeak: C + '11_Critters/rat_squeak_01.ogg', flesh: C + '12_Combat_Common/flesh_hit_01.ogg', bite: C + '12_Combat_Common/bite_01.ogg', fall: C + '12_Combat_Common/body_fall_heavy_01.ogg', claw: C + '12_Combat_Common/claw_swipe_01.ogg',
  roar: C + '02_Orc_Brute/orc_roar_01.ogg', bossroar: C + '08_Demon/demon_roar_01.ogg', step: C + '12_Combat_Common/monster_footstep_heavy_01.ogg', gob: C + '07_Slime/slime_death_01.ogg', scuttle: C + '06_Spider_Insect/spider_skitter_01.ogg',
};
const GAP = { squeak: 0.07, flesh: 0.05, hit: 0.06, miss: 0.05, gob: 0.08, bite: 0.08, claw: 0.12, hurt: 0.1, scuttle: 1.5 };

// Cole's own, in the repository. The creature sounds are from a pack that may not be passed on.
const OURS = Object.fromEntries(['miss', 'hit', 'hurt', 'over', 'music'].map((k) => [k, `/assets/sound/${k}.m4a`]));
// Which lines have a recording, how long it is, and where it sits in voices.bin. Made by tools/voices.py.
const VOICES = '/assets/voices/', code = (name, text) => { let h = 2166136261; for (const b of new TextEncoder().encode(`${name}|${text}`)) h = Math.imul(h ^ b, 16777619); return (h >>> 0).toString(16).padStart(8, '0'); };

export class Sound {
  constructor() { this.buf = {}; this.last = {}; this.muted = false; this.cx = 0; this.lines = {}; this.told = {}; fetch(VOICES + 'voices.json').then((r) => r.json()).then((j) => { this.lines = j; }).catch(() => {}); this.touched = keepSound(() => this.ctx ?? null, () => this.renew()); }
  // Browsers only allow sound after a click or key press.
  unlock() {
    if (this.ctx) { this.ctx.resume(); return; }
    this.build();
    const load = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error('missing'); return this.ctx.decodeAudioData(await r.arrayBuffer()); };
    // On the website: Cole's own music and sounds, and every creature is made up on the spot. If the music can't be had, the band plays.
    const alone = () => { this.band = new Band(this.ctx, this.musicGain); if (this.wantMusic) this.music(true); }; 
    const files = hosted ? OURS : FILES;
    for (const [k, u] of Object.entries(files)) load(u).catch(() => load(u.replace('/OGG/', '/WAV/').replace('.ogg', '.wav'))).then((x) => { this.buf[k] = x; if (k === 'music' && this.wantMusic) this.music(true); }).catch(() => { if (k === 'music') alone(); });
  }
  build() {
    const ctx = this.ctx = new AudioContext(); this.out = ctx.createGain(); const comp = ctx.createDynamicsCompressor(); this.speakers = ctx.createGain(); this.speakers.gain.value = this.muted ? 0 : 1; this.mix = comp; this.out.connect(comp).connect(this.speakers).connect(ctx.destination); this.out.gain.value = 0.9;
    this.musicGain = ctx.createGain(); this.musicGain.gain.value = 0.4; this.musicGain.connect(this.out);
    const n = ctx.sampleRate, b = this.noise = ctx.createBuffer(1, n, n), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  }
  // The phone took the sound away for good: everything again on a new one. Friends elsewhere get the new mix.
  renew() {
    const { feed } = this; this.build(); this.last = {}; this.speech = null; this.turn = (this.turn || 0) + 1; if (this.band) this.band = new Band(this.ctx, this.musicGain);
    if (feed) { this.feed = null; this.onFeed?.(this.tap()); } this.song = null; if (this.wantMusic) this.music(true);
  }
  // Spoken lines. ready() fetches one early, say() plays it and gives its length in seconds, or 0 if nobody has recorded it.
  ready(name, text) { const k = code(name, text); if (!this.ctx || !this.lines[k]) return null; return (this.told[k] ??= (this.pack ??= fetch(VOICES + 'voices.bin').then((r) => r.arrayBuffer())).then((b) => this.ctx.decodeAudioData(b.slice(this.lines[k][1], this.lines[k][1] + this.lines[k][2]))).catch(() => null)); }
  say(name, text) {
    const len = this.lines[code(name, text)]?.[0] || 0, get = this.ready(name, text); this.hush(); if (!get) return len; const turn = this.turn;
    get.then((b) => {
      const { ctx } = this; if (!b || ctx.state !== 'running' || turn !== this.turn) return; const s = this.speech = ctx.createBufferSource(); s.buffer = b; s.connect(this.out); s.start();
      this.musicGain.gain.setTargetAtTime(0.16, ctx.currentTime, 0.15); s.onended = () => { if (this.speech === s) this.hush(); };
    }); return len;
  }
  hush() { this.turn = (this.turn || 0) + 1; const s = this.speech; this.speech = null; if (s) { s.onended = null; try { s.stop(); } catch { /* already over */ } } this.musicGain?.gain.setTargetAtTime(0.4, this.ctx.currentTime, 0.4); }
  toggle() { this.muted = !this.muted; if (this.speakers) this.speakers.gain.value = this.muted ? 0 : 1; return this.muted; }
  // The same mix, for friends elsewhere. Muting this computer doesn't mute theirs.
  tap() { this.unlock(); if (!this.feed) { this.feed = this.ctx.createMediaStreamDestination(); this.mix.connect(this.feed); } return this.feed.stream.getAudioTracks()[0]; }
  play(name, { vol = 1, rate = 1, x = 0 } = {}) {
    const { ctx } = this; if (!ctx || ctx.state !== 'running') return;
    if (ctx.currentTime - (this.last[name] ?? -9) < (GAP[name] ?? 0.03)) return; this.last[name] = ctx.currentTime;
    const b = this.buf[name]; if (!b) { this.synth(name, vol, rate, x); return; }
    const s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner(); s.buffer = b; s.playbackRate.value = rate * rand(0.92, 1.08); g.gain.value = vol; p.pan.value = clamp((x - this.cx) / 20, -0.8, 0.8); s.connect(g).connect(p).connect(this.out); s.start();
  }
  hiss(f0, f1, len, vol, q = 1, type = 'lowpass', delay = 0) { if (this.ctx?.state !== 'running') return; const { ctx } = this, t = ctx.currentTime + delay, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = this.noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); s.connect(f).connect(g).connect(this.out); s.start(t, rand(0.8)); s.stop(t + len); }
  tone(f0, f1, len, vol, type = 'sine', delay = 0) { if (this.ctx?.state !== 'running') return; const { ctx } = this, t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); o.connect(g).connect(this.out); o.start(t); o.stop(t + len); }
  squelch(size = 1) {
    const { ctx } = this; if (!ctx || ctx.state !== 'running' || ctx.currentTime - (this.last.sq ?? -9) < 0.06) return; this.last.sq = ctx.currentTime;
    for (let i = 0; i < 3; i++) this.hiss(rand(500, 1500), rand(90, 260), rand(0.07, 0.16) * (0.8 + size * 0.3), 0.32, 6, 'bandpass', i * rand(0.02, 0.05)); this.tone(rand(120, 180) / Math.sqrt(size), 45, 0.12, 0.3);
  }
  synth(name, v, r, x) {
    if (name === 'miss' || name === 'claw') this.hiss(900 * r, 3200 * r, 0.13, 0.16 * v, 1.5, 'bandpass');
    else if (name === 'squeak') { const f = rand(1500, 2300) * r, n = 1 + (Math.random() * 2.6 | 0); for (let i = 0; i < n; i++) this.cry(f * rand(0.9, 1.15), f * rand(0.55, 1.35), rand(0.05, 0.12), 0.07 * v, { x, wobble: 38, delay: i * 0.085, q: 3 }); }
    else if (name === 'scuttle') for (let i = 0; i < 7; i++) this.hiss(rand(2500, 5200), 1500, 0.018, 0.07 * v, 4, 'bandpass', i * rand(0.03, 0.055));
    else if (name === 'hit' || name === 'flesh' || name === 'gob') this.squelch(1);
    else if (name === 'bite') { this.hiss(3200, 900, 0.03, 0.4 * v, 3, 'bandpass'); this.hiss(1300, 200, 0.09, 0.4 * v, 5, 'bandpass', 0.025); this.tone(140 * r, 60, 0.08, 0.25 * v); }
    else if (name === 'hurt' || name === 'fall' || name === 'step') this.tone(150 * r, 45, 0.22, 0.5 * v, 'triangle');
    else if (name === 'roar' || name === 'bossroar') { const big = name === 'bossroar', len = big ? 1.7 : 0.95, f = (big ? 62 : 95) * r; for (const k of [1, 1.013, 1.51]) this.cry(f * k * 1.25, f * k * 0.62, len, 0.3 * v, { x, wobble: big ? 23 : 31, deep: 0.16, q: 1.3, form: big ? [330, 740] : [520, 1150] }); this.hiss(900, 140, len, 0.32 * v, 2, 'bandpass'); }
    else if (name === 'over') [392, 330, 262, 196].forEach((f, i) => this.tone(f, f * 0.97, 0.5, 0.25, 'triangle', i * 0.32));
  }
  // An animal voice: a rough tone that wobbles, pushed through a throat.
  cry(f0, f1, len, vol, { x = 0, wobble = 30, deep = 0.08, delay = 0, q = 2, form = [f0 * 1.6, f0 * 3.1] } = {}) {
    const { ctx } = this; if (ctx?.state !== 'running') return; const t = ctx.currentTime + delay, o = ctx.createOscillator(), w = ctx.createOscillator(), wg = ctx.createGain(), g = ctx.createGain(), p = ctx.createStereoPanner(); o.type = 'sawtooth'; p.pan.value = clamp((x - this.cx) / 20, -0.8, 0.8);
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); w.frequency.value = wobble * rand(0.85, 1.15); wg.gain.value = f0 * deep; w.connect(wg).connect(o.frequency); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + len * 0.15); g.gain.setValueAtTime(vol, t + len * 0.45); g.gain.exponentialRampToValueAtTime(0.001, t + len);
    for (const [i, hz] of form.entries()) { const b = ctx.createBiquadFilter(), k = ctx.createGain(); b.type = 'bandpass'; b.frequency.value = Math.min(hz, 9000); b.Q.value = q; k.gain.value = i ? 0.7 : 1.4; o.connect(b).connect(k).connect(g); } g.connect(p).connect(this.out); o.start(t); w.start(t); o.stop(t + len); w.stop(t + len);
  }
  twang(x = 0) { if (this.ctx?.state !== 'running') return; this.tone(190, 70, 0.16, 0.45, 'triangle'); this.hiss(2600, 700, 0.12, 0.3, 2, 'bandpass'); void x; }
  // Steel on teeth. A perfectly timed block rings longer.
  clang(x = 0, perfect = false) { if (this.ctx?.state !== 'running') return; for (const [f, v] of [[1240, 0.16], [1870, 0.1], [2790, 0.06]]) this.tone(f, f * 0.985, perfect ? 0.7 : 0.16, v, 'triangle'); this.hiss(5200, 1500, 0.07, 0.35, 1, 'bandpass'); void x; }
  // Fire breath, frost, a fuse, a boot, and cats.
  whoosh() { this.hiss(500, 2400, 0.3, 0.4, 0.8, 'bandpass'); this.hiss(300, 90, 0.4, 0.5); }
  freeze(x = 0, small = false) { void x; if (small && this.ctx && this.ctx.currentTime - (this.last.ice ?? -9) < 0.07) return; if (this.ctx) this.last.ice = this.ctx.currentTime; for (let i = 0; i < (small ? 3 : 9); i++) { const f = rand(1800, 4200); this.tone(f, f * 0.96, rand(0.1, 0.35), small ? 0.05 : 0.07, 'triangle', i * (small ? 0.02 : 0.05)); } if (!small) this.hiss(5000, 700, 0.9, 0.2, 1, 'bandpass'); }
  fizz(len = 0.9) { this.hiss(6000, 7500, len, 0.09, 1, 'highpass'); }
  boot() { this.tone(170, 50, 0.13, 0.6); this.hiss(1100, 200, 0.08, 0.4); }
  // k: how small the cat is.
  meow(k = 1) { if (this.ctx?.state !== 'running') return; this.cry(430 * k, 640 * k, 0.16, 0.24, { wobble: 7, deep: 0.02, q: 2, form: [900, 1900] }); this.cry(640 * k, 330 * k, 0.45, 0.28, { wobble: 6, deep: 0.03, q: 2, form: [1150, 1700], delay: 0.14 }); }
  boom() { if (this.ctx?.state !== 'running') return; this.tone(120, 28, 0.7, 0.9); this.hiss(2600, 80, 0.8, 0.8); }
  ding(up = true) { if (this.ctx?.state !== 'running') return; const f = up ? [523, 659, 784] : [440, 349]; f.forEach((q, i) => this.tone(q, q, 0.22, 0.14, 'triangle', i * 0.07)); }
  horn() { if (this.ctx?.state !== 'running') return; for (const f of [147, 220]) { this.tone(f, f * 1.01, 0.35, 0.13, 'sawtooth'); this.tone(f * 1.33, f * 1.33, 0.8, 0.13, 'sawtooth', 0.35); } }
  // A person in trouble: a wobbling voice through two vowel-shaped filters.
  scream(x = 0, len = 0.8) {
    const { ctx } = this; if (ctx?.state !== 'running' || ctx.currentTime - (this.last.scream ?? -9) < 0.5) return; const t = this.last.scream = ctx.currentTime, o = ctx.createOscillator(), w = ctx.createOscillator(), wg = ctx.createGain(), g = ctx.createGain(), p = ctx.createStereoPanner(), f = rand(330, 620); o.type = 'sawtooth'; p.pan.value = clamp((x - this.cx) / 20, -0.8, 0.8);
    o.frequency.setValueAtTime(f * 0.7, t); o.frequency.linearRampToValueAtTime(f, t + 0.12); o.frequency.exponentialRampToValueAtTime(f * 0.6, t + len); w.frequency.value = rand(6, 9); wg.gain.value = f * 0.05; w.connect(wg).connect(o.frequency); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.16, t + 0.06); g.gain.exponentialRampToValueAtTime(0.001, t + len);
    for (const [hz, v] of [[850, 1], [1300, 0.6]]) { const b = ctx.createBiquadFilter(), k = ctx.createGain(); b.type = 'bandpass'; b.frequency.value = hz; b.Q.value = 5; k.gain.value = v; o.connect(b).connect(k).connect(g); } g.connect(p).connect(this.out); o.start(t); w.start(t); o.stop(t + len); w.stop(t + len);
  }
  bell(vol = 0.5) { if (this.ctx?.state !== 'running' || this.ctx.currentTime - (this.last.bell ?? -9) < 0.12) return; this.last.bell = this.ctx.currentTime; for (const [k, v, l] of [[0.5, 0.5, 2.2], [1, 0.6, 1.8], [1.19, 0.4, 1.3], [1.5, 0.25, 0.9], [2, 0.3, 0.7], [2.74, 0.2, 0.4]]) this.tone(294 * k, 293 * k, l, v * vol * 0.5); }
  // Somebody a long way off, playing a pipe.
  tune(vol = 0.5) {
    const { ctx } = this; if (ctx?.state !== 'running') return; let t = ctx.currentTime + 0.1; const far = ctx.createDelay(1), back = ctx.createGain(), out = ctx.createGain(); far.delayTime.value = 0.42; back.gain.value = 0.42; out.gain.value = vol; out.connect(this.out); out.connect(far); far.connect(back).connect(far); far.connect(this.out);
    for (const [f, l] of [[587, 0.45], [622, 0.3], [587, 0.3], [440, 0.75], [466, 0.45], [554, 0.3], [587, 0.3], [349, 0.6], [330, 1.6]]) { const o = ctx.createOscillator(), v = ctx.createOscillator(), vg = ctx.createGain(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.value = f * 1.5; v.frequency.value = 5.2; vg.gain.value = f * 0.012; v.connect(vg).connect(o.frequency); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.22, t + 0.07); g.gain.setValueAtTime(0.2, t + l * 0.75); g.gain.linearRampToValueAtTime(0.0001, t + l); o.connect(g).connect(out); o.start(t); v.start(t); o.stop(t + l); v.stop(t + l); t += l * 1.02; }
  }
  munch() { if (this.ctx?.state !== 'running') return; for (let i = 0; i < 3; i++) this.hiss(1800, 500, 0.07, 0.3, 2, 'bandpass', i * 0.12); }
  music(on) {
    this.wantMusic = on; if (!this.ctx) return;
    if (this.song) { try { this.song.stop(); } catch { /* already stopped */ } this.song = null; }
    if (on && this.buf.music) { const s = this.song = this.ctx.createBufferSource(); s.buffer = this.buf.music; s.loop = true; s.connect(this.musicGain); s.start(); } else if (on && this.band) this.song = this.band.play();
  }
}
