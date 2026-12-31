// Music for when Cole's own track isn't there: a small, grim tavern band. A drone, a lute, a fiddle and a drum in D minor,
// six beats to the bar. The tune is written out below; which instruments play changes from verse to verse.
const N = (n) => 440 * 2 ** ((n - 69) / 12);
const BEAT = 0.205, BAR = 6 * BEAT;
const CHORDS = [[50, 57, 62, 65], [50, 57, 62, 65], [48, 55, 60, 64], [50, 57, 62, 65], [53, 57, 60, 65], [48, 55, 60, 64], [46, 58, 62, 65], [45, 57, 61, 64]]; // Dm Dm C Dm F C Bb A
const PICK = [0, 2, 3, 1, 3, 2];
// [note, beats] for each pair of bars. 0 is a rest.
const TUNES = [
  [[74, 3], [72, 1], [70, 1], [69, 1], [70, 2], [69, 1], [65, 3], [67, 2], [69, 1], [67, 1], [65, 1], [64, 1], [62, 6], [77, 3], [76, 1], [74, 1], [72, 1], [76, 2], [74, 1], [72, 3], [74, 2], [70, 1], [69, 1], [70, 1], [67, 1], [69, 6]],
  [[62, 1], [65, 1], [69, 1], [74, 3], [69, 1], [65, 1], [69, 1], [62, 3], [64, 1], [67, 1], [72, 1], [76, 3], [74, 2], [69, 1], [65, 3], [77, 1], [76, 1], [77, 1], [81, 3], [79, 1], [76, 1], [72, 1], [67, 3], [70, 2], [74, 1], [77, 2], [74, 1], [73, 3], [69, 3]],
];
const VERSES = [{ lute: 1, drum: 0 }, { lute: 1, drum: 1, tune: 0 }, { lute: 1, drum: 1, tune: 1 }, { drum: 2, tune: 0, low: 1 }, { lute: 1, drum: 2, tune: 1, low: 1 }, { lute: 1, drum: 0, tune: 0 }];

export class Band {
  constructor(ctx, out) { this.ctx = ctx; this.out = out; }
  play() {
    const { ctx } = this, bus = ctx.createGain(); bus.gain.value = 0.9; bus.connect(this.out); this.bus = bus; let bar = 0, at = ctx.currentTime + 0.15;
    const ahead = () => { if (ctx.state !== 'running') return; if (at < ctx.currentTime) at = ctx.currentTime + 0.1; while (at < ctx.currentTime + 2.2) { this.bar(bar++, at); at += BAR; } }; // well ahead, because hidden pages wake only once a second
    ahead(); const timer = setInterval(ahead, 300); return { stop: () => { clearInterval(timer); bus.gain.setTargetAtTime(0, ctx.currentTime, 0.15); setTimeout(() => bus.disconnect(), 900); } };
  }
  bar(n, t) {
    const v = VERSES[Math.floor(n / 8) % VERSES.length], b = n % 8, chord = CHORDS[b];
    if (b % 2 === 0) for (const [k, g] of [[38, 0.1], [45, 0.07], [50.06, 0.04]]) this.voice('sawtooth', N(k), t, BAR * 2 + 0.5, g, { cut: 420, soft: 0.5 });
    if (v.lute) for (let i = 0; i < 6; i++) this.pluck(N(chord[PICK[i]]), t + i * BEAT + Math.random() * 0.008, i ? 0.13 : 0.2);
    if (v.drum) { this.drum(t, 0.55, 82); this.drum(t + 3 * BEAT, 0.34, 96); if (v.drum > 1 || b === 7) { this.drum(t + 2 * BEAT, 0.16, 130); this.drum(t + 5 * BEAT, 0.22, 130); } for (const i of [2, 4, 5]) this.shake(t + i * BEAT, 0.05); }
    if (v.tune !== undefined) { let at = 0; for (const [note, len] of TUNES[v.tune]) { if (note && at >= b * 6 && at < b * 6 + 6) this.voice('sawtooth', N(note - (v.low ? 12 : 0)), t + (at - b * 6) * BEAT, len * BEAT * 0.96, 0.085, { cut: 2100, soft: 0.05, sway: 1 }); at += len; } }
  }
  voice(type, f, t, len, vol, { cut, soft, sway }) {
    const { ctx } = this, o = ctx.createOscillator(), l = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = type; o.frequency.value = f; l.type = 'lowpass'; l.frequency.value = cut; l.Q.value = 1.5;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + soft); g.gain.setValueAtTime(vol, t + Math.max(soft, len - 0.12)); g.gain.linearRampToValueAtTime(0, t + len + 0.05);
    if (sway) { const w = ctx.createOscillator(), wg = ctx.createGain(); w.frequency.value = 5.4; wg.gain.setValueAtTime(0, t); wg.gain.linearRampToValueAtTime(f * 0.007, t + Math.min(len, 0.4)); w.connect(wg).connect(o.frequency); w.start(t); w.stop(t + len + 0.1); }
    o.connect(l).connect(g).connect(this.bus); o.start(t); o.stop(t + len + 0.1);
  }
  pluck(f, t, vol) { const { ctx } = this, g = ctx.createGain(), l = ctx.createBiquadFilter(); l.type = 'lowpass'; l.frequency.setValueAtTime(3800, t); l.frequency.exponentialRampToValueAtTime(500, t + 0.35); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.001, t + 0.9); l.connect(g).connect(this.bus); for (const [type, k] of [['triangle', 1], ['sawtooth', 1.003]]) { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f * k; o.connect(l); o.start(t); o.stop(t + 0.95); } }
  drum(t, vol, f) { const { ctx } = this, o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(f * 1.7, t); o.frequency.exponentialRampToValueAtTime(f * 0.7, t + 0.12); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.38); o.connect(g).connect(this.bus); o.start(t); o.stop(t + 0.4); this.shake(t, vol * 0.12, 1600); }
  shake(t, vol, hz = 6500) {
    const { ctx } = this; if (!this.noise) { const n = ctx.sampleRate >> 2, d = (this.noise = ctx.createBuffer(1, n, ctx.sampleRate)).getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; }
    const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = this.noise; b.type = 'bandpass'; b.frequency.value = hz; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.06); s.connect(b).connect(g).connect(this.bus); s.start(t); s.stop(t + 0.08);
  }
}
