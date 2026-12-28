// Cole's own sounds and the creature pack when they are there, plus squelches made on the spot.
import { rand, clamp } from './util.js';

const O = '/original/', C = '/art/Monsters_Creatures_FREE_Sampler/OGG/';
// Safari on older Macs cannot decode ogg, so the pack's wav copies are the fallback.
const FILES = {
  miss: O + 'slash_miss.wav', hit: O + 'slash_hit.wav', hurt: O + 'hit.wav', over: O + 'game_over.wav', music: O + 'bgm.mp3',
  squeak: C + '11_Critters/rat_squeak_01.ogg', flesh: C + '12_Combat_Common/flesh_hit_01.ogg', bite: C + '12_Combat_Common/bite_01.ogg', fall: C + '12_Combat_Common/body_fall_heavy_01.ogg', claw: C + '12_Combat_Common/claw_swipe_01.ogg',
  roar: C + '02_Orc_Brute/orc_roar_01.ogg', bossroar: C + '08_Demon/demon_roar_01.ogg', step: C + '12_Combat_Common/monster_footstep_heavy_01.ogg', gob: C + '07_Slime/slime_death_01.ogg', scuttle: C + '06_Spider_Insect/spider_skitter_01.ogg',
};
const GAP = { squeak: 0.07, flesh: 0.05, hit: 0.06, miss: 0.05, gob: 0.08, bite: 0.08, claw: 0.12, hurt: 0.1, scuttle: 1.5 };

export class Sound {
  constructor() { this.buf = {}; this.last = {}; this.muted = false; }
  // Browsers only allow sound after a click or key press.
  unlock() {
    if (this.ctx) { this.ctx.resume(); return; }
    const ctx = this.ctx = new AudioContext(); this.out = ctx.createGain(); const comp = ctx.createDynamicsCompressor(); this.out.connect(comp).connect(ctx.destination); this.out.gain.value = 0.9;
    this.musicGain = ctx.createGain(); this.musicGain.gain.value = 0.4; this.musicGain.connect(this.out);
    const n = ctx.sampleRate, b = this.noise = ctx.createBuffer(1, n, n), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const load = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error('missing'); return ctx.decodeAudioData(await r.arrayBuffer()); };
    for (const [k, u] of Object.entries(FILES)) load(u).catch(() => load(u.replace('/OGG/', '/WAV/').replace('.ogg', '.wav'))).then((x) => { this.buf[k] = x; if (k === 'music' && this.wantMusic) this.music(true); }).catch(() => {});
  }
  toggle() { this.muted = !this.muted; if (this.out) this.out.gain.value = this.muted ? 0 : 0.9; return this.muted; }
  play(name, { vol = 1, rate = 1, x = 0 } = {}) {
    const { ctx } = this; if (!ctx || ctx.state !== 'running') return;
    if (ctx.currentTime - (this.last[name] ?? -9) < (GAP[name] ?? 0.03)) return; this.last[name] = ctx.currentTime;
    const b = this.buf[name]; if (!b) { this.synth(name, vol, rate, x); return; }
    const s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner(); s.buffer = b; s.playbackRate.value = rate * rand(0.92, 1.08); g.gain.value = vol; p.pan.value = clamp(x / 20, -0.8, 0.8); s.connect(g).connect(p).connect(this.out); s.start();
  }
  hiss(f0, f1, len, vol, q = 1, type = 'lowpass', delay = 0) { const { ctx } = this, t = ctx.currentTime + delay, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = this.noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); s.connect(f).connect(g).connect(this.out); s.start(t, rand(0.8)); s.stop(t + len); }
  tone(f0, f1, len, vol, type = 'sine', delay = 0) { const { ctx } = this, t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); o.connect(g).connect(this.out); o.start(t); o.stop(t + len); }
  squelch(size = 1) {
    const { ctx } = this; if (!ctx || ctx.state !== 'running' || ctx.currentTime - (this.last.sq ?? -9) < 0.06) return; this.last.sq = ctx.currentTime;
    for (let i = 0; i < 3; i++) this.hiss(rand(500, 1500), rand(90, 260), rand(0.07, 0.16) * (0.8 + size * 0.3), 0.32, 6, 'bandpass', i * rand(0.02, 0.05)); this.tone(rand(120, 180) / Math.sqrt(size), 45, 0.12, 0.3);
  }
  synth(name, v, r, x) {
    if (name === 'miss' || name === 'claw') this.hiss(900 * r, 3200 * r, 0.13, 0.16 * v, 1.5, 'bandpass');
    else if (name === 'squeak') this.tone(rand(1700, 2400) * r, rand(900, 1500) * r, 0.12, 0.05 * v, 'sawtooth');
    else if (name === 'hit' || name === 'flesh' || name === 'gob' || name === 'bite') this.squelch(1);
    else if (name === 'hurt' || name === 'fall' || name === 'step') this.tone(150 * r, 45, 0.22, 0.5 * v, 'triangle');
    else if (name === 'roar' || name === 'bossroar') { this.tone(110 * r, 50, 0.9, 0.4 * v, 'sawtooth'); this.hiss(500, 120, 0.9, 0.3 * v); }
    else if (name === 'over') [392, 330, 262, 196].forEach((f, i) => this.tone(f, f * 0.97, 0.5, 0.25, 'triangle', i * 0.32));
  }
  boom() { if (this.ctx?.state !== 'running') return; this.tone(120, 28, 0.7, 0.9); this.hiss(2600, 80, 0.8, 0.8); }
  ding(up = true) { if (this.ctx?.state !== 'running') return; const f = up ? [523, 659, 784] : [440, 349]; f.forEach((q, i) => this.tone(q, q, 0.22, 0.14, 'triangle', i * 0.07)); }
  horn() { if (this.ctx?.state !== 'running') return; for (const f of [147, 220]) { this.tone(f, f * 1.01, 0.35, 0.13, 'sawtooth'); this.tone(f * 1.33, f * 1.33, 0.8, 0.13, 'sawtooth', 0.35); } }
  munch() { if (this.ctx?.state !== 'running') return; for (let i = 0; i < 3; i++) this.hiss(1800, 500, 0.07, 0.3, 2, 'bandpass', i * 0.12); }
  music(on) {
    this.wantMusic = on; if (!this.ctx) return;
    if (this.song) { try { this.song.stop(); } catch { /* already stopped */ } this.song = null; }
    if (on && this.buf.music) { const s = this.song = this.ctx.createBufferSource(); s.buffer = this.buf.music; s.loop = true; s.connect(this.musicGain); s.start(); }
  }
}
