// Story mode. Each stretch of road is a script: a generator that says what happens next and
// yields once per frame while it waits. Losing puts everyone back at the start of the current stretch.
import * as THREE from 'three';
import { rand, pick, clamp } from './util.js';

export class Story {
  // chapter: { stretches: [{ x, run }], setup(story, k), tick(story, dt), props(story) }, from chapter1.js and so on.
  constructor(game, chapter, onWin) {
    this.game = game; this.chapter = chapter; this.props = chapter.props?.(game.scene) || {}; this.party = []; this.onWin = onWin; this.level = game.level; this.at = 0; this.told = new Set(); this.heard = [];
    this.stretches = chapter.stretches;
  }
  begin(k = this.at) {
    this.game.sound.hush();
    if (k === this.at && this.mark) this.falls = (this.falls || 0) + 1; else this.falls = 0; // every failed try makes the boss a little weaker
    const g = this.game, S = this.stretches[k]; if (k !== this.at || !this.mark) this.mark = { saved: g.saved, lost: g.lost, party: 0 }; this.at = k; g.saved = this.mark.saved; g.lost = this.mark.lost;
    this.wind = true; this.rise = 0; g.clearField(); g.phase = 'story'; g.heat = k * 1.5; this.spawnT = 0; this.queue = []; this.lines = []; this.line = null; this.task = null; this.back = S.x - 12; this.gate = S.x + 14; this.focus = null; for (const o of Object.values(this.props)) o.visible = false; g.prepareCrowd(9);
    g.lineUp({ x: S.x, z: 1.5 }, Math.PI / 2); this.chapter.setup(this, k); this.party = []; for (let i = 0; i < this.mark.party; i++) this.recruit(this.person(null, S.x - 2 - i * 0.7, 3 - (i % 3) * 1.4)); g.hud.say(null); this.run = S.run.call(this);
  }
  // Once per stretch, everyone falling is not the end.
  secondWind() { if (this.rise > 0) return true; if (!this.wind || !this.game.players.length) return false; this.wind = false; this.rise = 1.8; this.game.hud.banner('Get up', 'You are embarrassing the Order'); return true; }
  // Moves the restart point here without interrupting the fight, and gets fallen knights up.
  checkpoint(k) { const g = this.game; this.at = k; this.party = this.party.filter((f) => !f.down && !f.gone); this.mark = { saved: g.saved, lost: g.lost, party: this.party.length }; g.heat = k * 1.5; this.falls = 0; this.wind = true; this.back = Math.max(this.back, this.stretches[k].x - 30); for (const p of g.players) { if (p.down) { if (p.dead) { const q = g.players.find((o) => !o.down) || p; p.x = q.x + 1; p.z = q.z; } g.stand(p, 4); } else p.hp = Math.min(p.maxHp, p.hp + 2); p.knight.blood.value *= 0.4; } g.drop('cheese', this.lead().x + 3, 2); }
  update(dt) {
    const g = this.game; this.dt = dt; if (g.phase !== 'story') return;
    if (this.rise > 0) { this.rise -= dt; if (this.rise <= 0) { for (const p of g.players) if (p.down) { g.stand(p, 4); g.ring(p.x, p.z, 4, 0.3, 0xffe0a0); for (const r of g.rats) { const dx = r.x - p.x, dz = r.z - p.z, d = Math.hypot(dx, dz) || 1; if (d < 5) { r.kx += dx / d * 14; r.kz += dz / d * 14; if (!r.boss) { r.state = 'stagger'; r.t = 0; r.at = 0; r.stagT = 0.8; r.y = 0; } } } } g.sound.horn(); } }
    const step = this.run.next(); if (step.done) { if (this.at + 1 < this.stretches.length) { this.checkpoint(this.at + 1); this.run = this.stretches[this.at].run.call(this); } else { g.phase = 'won'; this.onWin(); } }
    // Rats: the script's own, plus any a boss has called.
    while (g.queue.length) this.queue.push({ type: g.queue.pop() }); this.spawnT -= dt;
    if (this.queue.length && this.spawnT <= 0 && g.rats.length < 90) { const o = this.queue.shift(); g.spawn(o.type, null, o.place || this.edge()); if (o.hungry) g.rats.at(-1).hungry = true; if (o.after) g.rats.at(-1).after = o.after; this.spawnT = rand(0.12, 0.5); }
    // Speech, one line at a time.
    for (const f of g.folk) f.body.talk = this.line?.name === f.name && this.lineT > 0.5 ? 1 : 0;
    if (this.line) { this.lineT -= dt; if (this.lineT <= 0 || (this.lineT < this.lineLen - 0.4 && g.input.hit('Enter'))) { this.line = null; g.hud.say(null); g.sound.hush(); } }
    else if (this.lines.length) { const l = this.line = this.lines.shift(); const spoken = g.sound.say(l.name, l.text); this.lineT = this.lineLen = spoken ? spoken + 0.55 : 1.4 + l.text.length * 0.052; g.hud.say(l.name, l.text, l.color); }
    if (this.line?.folk && !this.line.folk.gone) this.line.folk.anim = 'Idle_Talking_Loop'; for (const f of g.folk) if (f.anim === 'Idle_Talking_Loop' && this.line?.folk !== f) f.anim = f.rest || 'Idle_Loop';
    this.herd(); this.chapter.tick?.(this, dt);
    this.strays(dt); g.hud.goal(this.task, g);
  }

  // ---------- words the scripts are written in ----------
  lead() { const g = this.game, live = g.players.filter((p) => !p.down); return (live.length ? live : g.players).reduce((a, b) => (b.x > a.x ? b : a)); }
  // Just off either side of the screen, on the road.
  edge(side = Math.random() < 0.65 ? 1 : -1) { const v = this.game.view, w = v.d * 0.56 + 3, x = clamp(v.x + side * w, this.level.bounds.x0, this.level.bounds.x1 + 3), z = rand(-5, 5.5); return { x, z, ix: x - side * 5, iz: z }; }
  // Out from between the houses at the back.
  behind(x) { return { x, z: -13, ix: x + rand(-1, 1), iz: -6 }; }
  hole(x, z) { return { x, z }; }
  rats(n, kinds, places, hungry = false) { const many = Math.round(n * (0.55 + 0.45 * this.game.players.length)); for (let i = 0; i < many; i++) { const p = typeof places === 'function' ? places(i) : places?.[i % places.length]; this.queue.push({ type: kinds[i % kinds.length], place: p, hungry }); } }
  tell(name, text, folk = null, color = '#ffd98a') { this.lines.push({ name, text, folk, color }); this.game.sound.ready(name, text); }
  // Lines that are not repeated when a stretch is replayed.
  once(key, fn) { if (this.told.has(key)) return false; this.told.add(key); fn(); return true; }
  *talk() { while (this.line || this.lines.length) yield; }
  *wait(t) { while (t > 0) { t -= this.dt; yield; } }
  *reach(x) { const g = this.game; while (this.lead().x < x) { g.guide = { x: x + 3, z: 0.6 }; yield; } g.guide = null; }
  *clear() { const g = this.game; while (this.queue.length || g.rats.length || g.queue.length) yield; }
  goal(title, detail = '', bar = null) { this.task = { title, detail, bar }; }
  person(look, x, z, o = {}) { const f = this.game.addFolk(look, x, z, o.yaw || 0); Object.assign(f, o); if (o.rest) f.anim = o.rest; return f; }
  leave(f, dir = -1) { f.anim = f.rest = 'Idle_Loop'; f.leaving = true; const x = f.x + dir * 60; this.game.send(f, [{ x: f.x + dir * 3, z: 3 }, { x, z: rand(1, 4) }], 4.4); }
  // People running past with rats behind them. Everyone who gets off the screen alive counts.
  strays(dt) {
    const g = this.game; if (!this.calm) return; this.strayT = (this.strayT ?? 1.5) - dt; if (this.strayT > 0 || g.folk.length > 6) return; this.strayT = rand(3.5, 6.5);
    const e = this.edge(1); if (e.x > this.gate + 26) return; const f = this.person(null, e.x, rand(-3, 5), { prey: true, leaving: true }); g.send(f, [{ x: g.view.x - 60, z: rand(-2, 5) }], 4.4); g.sound.scream(f.x); if (Math.random() < 0.7) for (let i = 0; i < 1 + (Math.random() * 2 | 0); i++) this.queue.push({ type: pick(['rat', 'baby', 'rat']), place: { x: e.x + 3 + i, z: f.z, ix: e.x - 4, iz: f.z }, hungry: true });
  }
  // Followers: they trail the knights, and rats would like a word with them.
  recruit(f) { Object.assign(f, { prey: true, hp: 7, max: 7, follow: true, rest: 'Idle_Loop', anim: 'Idle_Loop' }); this.party.push(f); }
  herd() {
    const live = this.game.players.filter((p) => !p.down); if (!this.party.length || !live.length) return; const cx = live.reduce((a, p) => a + p.x, 0) / live.length, cz = live.reduce((a, p) => a + p.z, 0) / live.length;
    this.party.forEach((f, i) => { if (f.down || !f.follow) return; const x = clamp(cx - 1.6 - (i % 3) * 1.1, this.back + 1, this.gate - 1), z = clamp(cz * 0.6 + ((i * 1.7) % 4.6) - 2.3, -6.5, 6.5), d = Math.hypot(x - f.x, z - f.z); if (d > (f.path.length ? 0.9 : 2.2)) { f.path = [{ x, z }]; f.speed = 4.9; } else f.path = []; });
  }
  end() { for (const o of Object.values(this.props)) o.removeFromParent(); this.game.hud.say(null); this.game.sound.hush(); this.game.hud.goal(null); this.game.guide = null; }

  count() { const g = this.game; return `${g.saved} saved` + (g.lost ? `, ${g.lost} eaten` : ''); }
  watch(list, title) { const up = list.filter((f) => !f.down).length; this.goal(title, up ? `${up} of ${list.length} still in one piece` : 'None left. Make it hurt.'); }
  thank(list) { const up = list.filter((f) => !f.down); for (const f of up) { this.game.save(f); f.anim = f.rest = 'Dance_Loop'; } this.game.hud.banner(up.length === list.length ? 'Everyone lives' : up.length ? `${up.length} of ${list.length} saved` : 'Nobody lives', up.length ? pick(['They will tell their grandchildren, wrongly.', 'They smell of fear and turnips.', 'You are getting quite good at this.']) : 'The rats leave a five star review.'); if (up.length) this.game.drop(up.length === list.length ? 'sword' : 'cheese', this.lead().x + 2, 1.5); }
}
