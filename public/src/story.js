// Story mode. Each stretch of road is a script: a generator that says what happens next and
// yields once per frame while it waits. Losing puts everyone back at the start of the current stretch.
import * as THREE from 'three';
import { CAST } from './folk.js';
import { rand, pick, clamp } from './util.js';
import { PLACES } from './outskirts.js';

const { RIVER, BARN, CHAPEL } = PLACES;

export class Story {
  constructor(game, onWin) {
    this.game = game; this.onWin = onWin; this.level = game.level; this.at = 0; this.told = new Set(); this.heard = [];
    this.stretches = [{ x: -4, run: this.farm }, { x: 42, run: this.crossing }, { x: 82, run: this.barn }, { x: 124, run: this.chapel }];
  }
  begin(k = this.at) {
    if (k === this.at && this.mark) this.falls = (this.falls || 0) + 1; else this.falls = 0; // every failed try makes the boss a little weaker
    const g = this.game, S = this.stretches[k]; if (k !== this.at || !this.mark) this.mark = { saved: g.saved, lost: g.lost }; this.at = k; Object.assign(g, this.mark);
    this.wind = true; this.rise = 0; g.clearField(); g.phase = 'story'; g.heat = k * 1.5; this.spawnT = 0; this.queue = []; this.lines = []; this.line = null; this.task = null; this.back = S.x - 12; this.gate = S.x + 14; this.focus = null; this.bell && (this.bell.visible = false); g.prepareCrowd(9);
    g.lineUp({ x: S.x, z: 1.5 }, Math.PI / 2); this.level.set({ bridge: k > 1 ? 1 : 0, door: k <= 2 }); g.hud.say(null); this.run = S.run.call(this); this.scenery();
  }
  // Once per stretch, everyone falling is not the end.
  secondWind() { if (this.rise > 0) return true; if (!this.wind || !this.game.players.length) return false; this.wind = false; this.rise = 1.8; this.game.hud.banner('Get up', 'You are embarrassing the Order'); return true; }
  // Moves the restart point here without interrupting the fight, and gets fallen knights up.
  checkpoint(k) { const g = this.game; this.at = k; this.mark = { saved: g.saved, lost: g.lost }; g.heat = k * 1.5; this.falls = 0; this.wind = true; this.back = Math.max(this.back, this.stretches[k].x - 30); for (const p of g.players) { if (p.down) { if (p.dead) { const q = g.players.find((o) => !o.down) || p; p.x = q.x + 1; p.z = q.z; } g.stand(p, 4); } else p.hp = Math.min(p.maxHp, p.hp + 2); p.knight.blood.value *= 0.4; } g.drop('cheese', this.lead().x + 3, 2); }
  update(dt) {
    const g = this.game; this.dt = dt; if (g.phase !== 'story') return;
    if (this.rise > 0) { this.rise -= dt; if (this.rise <= 0) { for (const p of g.players) if (p.down) { g.stand(p, 4); g.ring(p.x, p.z, 4, 0.3, 0xffe0a0); for (const r of g.rats) { const dx = r.x - p.x, dz = r.z - p.z, d = Math.hypot(dx, dz) || 1; if (d < 5) { r.kx += dx / d * 14; r.kz += dz / d * 14; if (!r.boss) { r.state = 'stagger'; r.t = 0; r.at = 0; r.stagT = 0.8; r.y = 0; } } } } g.sound.horn(); } }
    const step = this.run.next(); if (step.done) { if (this.at + 1 < this.stretches.length) { this.checkpoint(this.at + 1); this.run = this.stretches[this.at].run.call(this); } else { g.phase = 'won'; this.onWin(); } }
    // Rats: the script's own, plus any a boss has called.
    while (g.queue.length) this.queue.push({ type: g.queue.pop() }); this.spawnT -= dt;
    if (this.queue.length && this.spawnT <= 0 && g.rats.length < 90) { const o = this.queue.shift(); g.spawn(o.type, null, o.place || this.edge()); if (o.hungry) g.rats.at(-1).hungry = true; this.spawnT = rand(0.12, 0.5); }
    // Speech, one line at a time.
    if (this.line) { this.lineT -= dt; if (this.lineT <= 0 || (this.lineT < this.lineLen - 0.4 && g.input.hit('Enter'))) { if (this.line.folk) this.line.folk.barkT = 0; this.line = null; g.hud.say(null); } }
    else if (this.lines.length) { const l = this.line = this.lines.shift(); this.lineT = this.lineLen = 1.4 + l.text.length * 0.052; g.hud.say(l.name, l.text, l.color); if (l.folk) l.folk.barkT = 0.01; }
    if (this.line?.folk && !this.line.folk.gone) this.line.folk.anim = 'Idle_Talking_Loop'; for (const f of g.folk) if (f.anim === 'Idle_Talking_Loop' && this.line?.folk !== f) f.anim = f.rest || 'Idle_Loop';
    const b = g.boss; if (b && this.bell) { const s = b.scale; this.bell.position.set(b.x + Math.sin(b.yaw) * 1.05 * s, 0.32 * s, b.z + Math.cos(b.yaw) * 1.05 * s); this.tollT = Math.max(0, (this.tollT || 0) - dt); const sw = this.tollT > 0 ? 0.9 : 0.25; this.bell.rotation.set(Math.sin(g.time * (this.tollT > 0 ? 13 : 7)) * sw, b.yaw, Math.cos(g.time * 6) * 0.2); this.bell.visible = true; }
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
  tell(name, text, folk = null, color = '#ffd98a') { this.lines.push({ name, text, folk, color }); }
  // Lines that are not repeated when a stretch is replayed.
  once(key, fn) { if (this.told.has(key)) return false; this.told.add(key); fn(); return true; }
  *talk() { while (this.line || this.lines.length) yield; }
  *wait(t) { while (t > 0) { t -= this.dt; yield; } }
  *reach(x) { const g = this.game; while (this.lead().x < x) { g.guide = { x: x + 3, z: 0.6 }; yield; } g.guide = null; }
  *clear() { const g = this.game; while (this.queue.length || g.rats.length || g.queue.length) yield; }
  goal(title, detail = '', bar = null) { this.task = { title, detail, bar }; }
  person(look, x, z, o = {}) { const f = this.game.addFolk(look, x, z, o.yaw || 0); Object.assign(f, o); if (o.rest) f.anim = o.rest; return f; }
  toll(vol) { for (let i = 0; i < 3; i++) setTimeout(() => this.game.sound.bell(vol), i * 480); }
  leave(f, dir = -1) { f.anim = f.rest = 'Idle_Loop'; f.leaving = true; const x = f.x + dir * 60; this.game.send(f, [{ x: f.x + dir * 3, z: 3 }, { x, z: rand(1, 4) }], 4.4); }
  // People running past with rats behind them. Everyone who gets off the screen alive counts.
  strays(dt) {
    const g = this.game; if (!this.calm) return; this.strayT = (this.strayT ?? 1.5) - dt; if (this.strayT > 0 || g.folk.length > 6) return; this.strayT = rand(3.5, 6.5);
    const e = this.edge(1); if (e.x > this.gate + 26) return; const f = this.person(null, e.x, rand(-3, 5), { prey: true, leaving: true }); g.send(f, [{ x: g.view.x - 60, z: rand(-2, 5) }], 4.4); g.bark(f, 'flee'); g.sound.scream(f.x); if (Math.random() < 0.7) for (let i = 0; i < 1 + (Math.random() * 2 | 0); i++) this.queue.push({ type: pick(['rat', 'baby', 'rat']), place: { x: e.x + 3 + i, z: f.z, ix: e.x - 4, iz: f.z }, hungry: true });
  }
  scenery() {
    if (this.bell) return; const m = new THREE.MeshStandardMaterial({ color: 0xb98a32, metalness: 0.7, roughness: 0.35, flatShading: true, side: THREE.DoubleSide, emissive: 0x2a1a04 }), g = this.bell = new THREE.Group(), add = (geo, y) => { const o = new THREE.Mesh(geo, m); o.position.y = y; o.castShadow = true; g.add(o); };
    add(new THREE.LatheGeometry([[0.07, 0.9], [0.26, 0.84], [0.33, 0.6], [0.38, 0.3], [0.55, 0.05], [0.58, 0]].map((q) => new THREE.Vector2(...q)), 14), 0); add(new THREE.TorusGeometry(0.1, 0.035, 5, 9), 0.97); add(new THREE.SphereGeometry(0.12, 8, 6), 0.02); g.visible = false; this.game.scene.add(g);
  }
  end() { this.bell?.removeFromParent(); this.game.hud.say(null); this.game.hud.goal(null); this.game.guide = null; }

  // ---------- chapter one ----------
  *farm() {
    const g = this.game, elder = this.person(CAST.elder, 2.5, -1.6, { yaw: -0.6, tough: true, face: this.lead() }); this.calm = false; this.gate = 5;
    if (this.once('start', () => { g.hud.banner('Chapter One', 'Something in the Turnips'); })) {
      yield* this.wait(2.4); this.goal('Talk to Elder Berry');
      this.tell('Elder Berry', 'Knights! Good, you came. Giant rats are attacking the farms, and people are being eaten.', elder);
      this.tell('Elder Berry', 'Follow this road to the chapel. Save everyone you can on the way. I will be right behind you. Quite far behind you.', elder);
      const run = this.person(null, 20, 1, { prey: true, leaving: true }); g.send(run, [{ x: -60, z: 3 }], 4.6); g.bark(run, 'THEY\'RE THE SIZE OF DOGS!'); g.sound.scream(4);
      this.tell('Elder Berry', 'Where did the rats come from? No idea. Nobody knows. Please do not look into it.', elder); yield* this.talk();
    }
    this.goal('Head down the road', 'Protect anyone you meet'); this.gate = 36; this.calm = true; yield* this.reach(9); this.leave(elder);
    // Mission: the farmers.
    this.calm = false; const farmers = [[19.5, -5.4], [21.5, -6.2], [23, -5]].map(([x, z], i) => this.person(null, x, z, { rest: 'Crouch_Idle_Loop', yaw: rand(-1, 1), hp: 6, max: 6, prey: true, i })); this.game.bark(farmers[0], 'Help! They\'re in the turnips!'); g.sound.scream(20);
    g.hud.banner('Save the turnip farmers', 'And, if convenient, the turnips'); const holes = [this.hole(17, -4), this.hole(24.5, -2.6), this.hole(21, -2.4), this.behind(22)];
    for (const wave of [[5, ['rat', 'baby']], [7, ['rat', 'baby', 'baby', 'rat']], [8, ['rat', 'spikey', 'baby']]]) { this.rats(wave[0], wave[1], (i) => (i % 3 === 2 ? this.edge() : pick(holes)), true); while (this.queue.length || g.rats.length > 1) { this.watch(farmers, 'Save the turnip farmers'); yield; } }
    while (g.rats.length) { this.watch(farmers, 'Save the turnip farmers'); yield; } this.thank(farmers); yield* this.wait(2.5); for (const f of farmers) if (!f.down) this.leave(f); this.goal('Head for the bridge', this.count()); this.calm = true; this.gate = 58; yield* this.reach(42);
  }
  *crossing() {
    const g = this.game, L = this.level; this.gate = RIVER.x0 + 20; this.calm = false; const barry = this.person(CAST.barry, RIVER.x0 - 1.6, 0.6, { yaw: Math.PI / 2, rest: 'Fixing_Kneeling', tough: true }); this.goal('Head for the bridge', this.count()); yield* this.reach(50);
    if (this.once('barry', () => { this.tell('Barry Cade', 'Bridge is out. Something chewed it. I can mend it, but I will NOT be nibbled while I work.', barry); this.tell('Barry Cade', 'If they get near me I am going to stop hammering and scream. That is a promise.', barry); this.tell('Barry Cade', 'And if you hear a bell, that is not church. A big rat stole the chapel bell. When it rings, the others come running.', barry); })) yield* this.talk();
    g.hud.banner('Guard the carpenter', 'He stops work when rats get close'); for (const [x, z] of [[53, 5.5], [55, -5.8]]) g.putKeg(x, z); let done = 0, next = 0, tap = 0; const spots = [this.behind(51), this.behind(56), this.hole(56, 4.8), this.hole(53, -3.6)];
    while (done < 1) {
      const near = g.rats.some((r) => Math.hypot(r.x - barry.x, r.z - barry.z) < 2.6); if (!near) { done += this.dt / 38; tap -= this.dt; if (tap < 0) { tap = 0.9; g.sound.play('step', { vol: 0.35, rate: 2.2, x: barry.x }); } if (barry.rest !== 'Fixing_Kneeling') { barry.rest = barry.anim = 'Fixing_Kneeling'; } } else if (barry.rest !== 'Crouch_Idle_Loop') { barry.rest = barry.anim = 'Crouch_Idle_Loop'; g.bark(barry, pick(['RAT! RAT! RAT!', 'I am not paid for this!', 'It is looking at my hammer!'])); g.sound.scream(barry.x); }
      L.mend(Math.min(0.99, done)); this.goal('Guard Barry Cade', near ? 'He won\'t work with rats around' : 'Mending the bridge', done); next -= this.dt;
      if (next <= 0 && done < 0.93) { next = 8; this.rats(4 + done * 4, done > 0.45 ? ['rat', 'spikey', 'baby', 'rat'] : ['rat', 'baby', 'rat'], (i) => (i % 3 ? this.edge(i % 2 ? 1 : -1) : pick(spots)), false); g.rats.forEach((r, i) => { if (i % 3 === 0) r.after = barry; }); } yield;
    }
    L.mend(1); g.sound.horn(); barry.rest = barry.anim = 'Idle_Loop'; this.tell('Barry Cade', 'There. Good as new. Do not jump on it.', barry); this.goal('Finish them off'); yield* this.clear(); g.save(barry); this.goal('Cross the bridge', this.count()); this.calm = true; this.gate = 92; yield* this.reach(70); this.leave(barry); yield* this.reach(82);
  }
  *barn() {
    const g = this.game, L = this.level; this.calm = false; this.gate = 116; this.goal('Follow the smoke', this.count()); if (this.once('toll', () => { this.toll(0.35); g.hud.toast('A bell rings, somewhere up the road.'); })) yield; yield* this.reach(90); const inside = [-1.6, -0.6, 0.5, 1.5, 0].map((x, i) => this.person(null, BARN.x + x, BARN.z + (i % 2), { rest: 'Crouch_Idle_Loop', ghost: true })); g.bark(inside[2], 'We\'re in the barn! It\'s on fire! Hello?!'); g.sound.scream(BARN.x); g.hud.banner('Get them out of the barn', 'Hit the door until it stops being a door'); this.rats(6, ['rat', 'baby', 'rat', 'spikey'], () => this.edge()); let t = 55, next = 9;
    while (!L.barnDoor.broken && t > 0) { t -= this.dt; next -= this.dt; if (next < 0) { next = 8; this.rats(4, ['rat', 'baby', 'spikey'], () => this.edge()); g.bark(pick(inside), pick(['It is quite warm in here!', 'My eyebrows!', 'Any time you like!', 'The cow is panicking!'])); } this.goal('Break down the barn door', `The roof falls in ${Math.ceil(t)}`, 1 - L.barnDoor.hp / 10); g.guide = { x: BARN.x, z: BARN.z + 5, hit: L.barnDoor }; yield; }
    g.guide = null;
    if (!L.barnDoor.broken) { for (const f of inside) { f.hp = 1; f.inv = 0; g.hurtFolk(f, 9, 0, 1); } g.shake = 1; g.sound.boom(); L.barnDoor.hit(99, g); this.tell('A cow, probably', 'Moo.'); this.goal('Too late', 'Avenge them'); }
    else { inside.forEach((f, i) => { f.anim = f.rest = 'Crouch_Idle_Loop'; g.send(f, [{ x: BARN.x + (i - 2) * 0.35, z: BARN.z + 4 }, { x: BARN.x + (i - 2) * 1.3, z: -3.5 + (i % 2) }], 4.6); f.onArrive = () => { f.ghost = false; f.prey = true; }; if (i % 3 === 0) g.bark(f, 'flee'); }); yield* this.wait(1.2); g.hud.banner('Keep them alive', ''); this.rats(9, ['rat', 'baby', 'spikey', 'rat'], () => this.edge(), true); this.rats(1, ['monster'], () => this.edge(1), true); }
    while (this.queue.length || g.rats.length) { if (L.barnDoor.broken && inside.some((f) => !f.down)) this.watch(inside, 'Protect the farmhands'); yield; }
    this.thank(inside); yield* this.wait(2); for (const f of inside) if (!f.down) this.leave(f); this.goal('On to the chapel', this.count()); this.calm = true; this.gate = 138; yield* this.reach(124);
  }
  *chapel() {
    const g = this.game; this.gate = 166; this.calm = false; this.goal('Reach the chapel', this.count()); const monk = this.person(CAST.monk, CHAPEL.x - 4.4, CHAPEL.z + 5.6, { yaw: 0, tough: true }); g.guide = null; yield* this.reach(142); this.back = 134; monk.face = this.lead();
    if (this.once('monk', () => { this.tell('Brother Ale', 'Knights! The big rat stole our chapel bell. It wears it round its neck, like a cow.', monk); this.tell('Brother Ale', 'We used to ring that bell for dinner. Now it rings, the rats come, and dinner is us. It has already had Brother Colin.', monk); })) yield* this.talk();
    for (const [x, z] of [[146, 6.2], [156, 4.8], [148.5, -5.6]]) g.putKeg(x, z);
    const boss = g.spawn('monster', 'The Dinner Bell', { x: 171, z: 1, ix: 162, iz: 1 }); g.hud.banner('The Dinner Bell', 'When the bell rings, more rats come to eat'); g.sound.bell(1); boss.hp = boss.max = (20 + 28 * g.players.length) * 0.8 ** this.falls; boss.lull = 1.1; boss.T = { ...boss.T, dmg: 1 }; let meals = 0; boss.onHurt = () => g.sound.bell(0.2);
    // Three times in the fight it stops to ring for help.
    boss.onCall = () => { this.toll(1); g.shake = 0.6; this.tollT = 1.6; g.ring(boss.x, boss.z, 7, 0.9, 0xffc94a); g.hud.banner('Dong', 'The bell is ringing. More rats are coming.'); this.rats(3, ['baby', 'rat', 'baby'], () => this.edge()); };
    let next = 12; while (boss.hp > 0) { next -= this.dt; if (next < 0) { next = 13; if (++meals % 2) g.drop('cheese', boss.x + rand(-5, 5), rand(-3, 5)); this.rats(4, ['rat', 'baby', 'spikey'], () => this.edge()); } this.goal('Silence the Dinner Bell', ''); yield; } this.bell.position.y = 0; this.bell.rotation.set(0, 0, 0.12); g.sound.bell(1.4); this.queue.length = 0; this.goal('Finish them off'); yield* this.clear();
    // What was in the crates.
    g.sound.music(false); this.goal('Look at the crates by the chapel', ''); g.send(monk, [{ x: 155, z: -5.4 }], 2.2); monk.face = this.level.crates; while (!g.players.some((p) => !p.down && Math.hypot(p.x - 157, p.z + 5) < 4)) { g.guide = { x: 157, z: -5 }; yield; } g.guide = null; this.goal(null); for (const p of g.players) if (p.down) g.stand(p, 3); this.focus = { x: 157.6, z: -5.4, d: 13 }; yield* this.wait(1.2); monk.face = this.lead();
    this.tell('Brother Ale', 'They came up the river three nights ago. Crates. Full of straw, and breathing.', monk); this.tell('Brother Ale', 'I kept the lid of one. That is your seal. The Order\'s own.', monk); yield* this.talk();
    const elder = this.person(CAST.elder, 170, 2, { tough: true }); g.send(elder, [{ x: 160.3, z: -5 }], 3.4); elder.face = this.level.crates; yield* this.wait(2.8);
    this.tell('Elder Berry', 'What seal? I see no seal. Many people have a sword on a red circle. Bakers, for instance.', elder); this.tell('Brother Ale', 'There was a man with them. Black armour. He knew the prayers, and he said them backwards.', monk); yield* this.talk(); yield* this.wait(0.9);
    this.tell('Elder Berry', '...He was told never to come back here.', elder); this.tell('Elder Berry', 'I mean: who? Come along. To the city. Do stop looking at that crate.', elder); g.send(elder, [{ x: 200, z: 1 }], 1.7); elder.ghost = true; yield* this.talk(); g.save(monk); yield* this.wait(1.6);
  }
  count() { const g = this.game; return `${g.saved} saved` + (g.lost ? `, ${g.lost} eaten` : ''); }
  watch(list, title) { const up = list.filter((f) => !f.down).length; this.goal(title, up ? `${up} of ${list.length} still in one piece` : 'None left. Make it hurt.'); }
  thank(list) { const up = list.filter((f) => !f.down); for (const f of up) { this.game.save(f); f.anim = f.rest = 'Dance_Loop'; } this.game.hud.banner(up.length === list.length ? 'Everyone lives' : up.length ? `${up.length} of ${list.length} saved` : 'Nobody lives', up.length ? pick(['They will tell their grandchildren, wrongly.', 'They smell of fear and turnips.', 'You are getting quite good at this.']) : 'The rats leave a five star review.'); if (up.length) this.game.drop(up.length === list.length ? 'sword' : 'cheese', this.lead().x + 2, 1.5); }
}
