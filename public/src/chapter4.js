// Chapter four, the Rat King: the script. "this" in each stretch is the Story in story.js.
import { CAST } from './folk.js';
import { rand, pick } from './util.js';
import { Tower, TOWER } from './tower.js';

const { KNOT, DOOR, TOP, HILL } = TOWER;
const upright = (g) => g.players.filter((p) => !p.down), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const over = (x) => ({ x, z: -10.4, ix: x + rand(-2, 2), iz: -5.5 }), under = (x) => ({ x, z: 10.6, ix: x + rand(-2, 2), iz: 5.5 });

// Rats climb the wall. The cook has made soup.
function* wall() {
  const g = this.game, L = this.level; this.calm = false; this.gate = 8; const cook = this.person(CAST.cook, 3, -2.2, { yaw: -0.6, tough: true, face: this.lead() });
  if (this.once('start', () => g.hud.banner('Chapter Four', 'The Rat King'))) {
    L.king = { x: 10, z: -0.5, yaw: -1.4, clip: 'idle' }; this.focus = { x: 3, z: 0, d: 17, a: 0.3, y: 2.2 }; yield* this.wait(2.4);
    this.tell('King Gnawbert', 'I am King Gnawbert the Last, king of the rats. You killed my mother.', null, '#ff6a4a');
    this.tell('King Gnawbert', 'I am going up to the top of my new tower, to watch your city burn. Do not follow me. I mean it. There are a lot of stairs.', null, '#ff6a4a'); yield* this.talk();
    L.king.clip = 'run'; L.king.to = { x: 34, z: -1 }; g.sound.play('bossroar', { vol: 0.6, rate: 0.7 }); yield* this.wait(2); this.focus = null;
    this.tell('Stu Pott', 'Knights, wait! More rats are climbing up the wall. I have made soup.', cook);
    this.tell('Stu Pott', 'Not to eat. It is boiling. Hit a pot when rats are close, and it tips all over them. It refills by itself. Do not ask how.', cook); yield* this.talk();
  }
  L.king = null; this.gate = 54; this.leave(cook, -1); g.hud.banner('Hold the wall', 'Hit a soup pot when rats are near it'); g.drop('bow', 6, 2.5, true); let t = 0, next = 0, big = 20; const need = 62;
  while (t < need) {
    t += this.dt; next -= this.dt; big -= this.dt; this.goal('Hold the wall', 'Help is on its way up', t / need); const at = this.lead().x;
    const pot = L.pots.filter((o) => !o.broken && g.rats.filter((r) => dist(r, o) < 5).length > 2)[0]; g.guide = pot ? { x: pot.x, z: pot.z, hit: pot } : null;
    if (next < 0) { next = 5; if (g.rats.length < 14 + 6 * g.players.length) this.rats(6 + t / 16, ['rat', 'baby', 'rat', 'spikey', 'rat'], (i) => { const o = pick(L.pots).x + rand(-4, 4), x = Math.abs(o - at) < 22 ? o : at + rand(-9, 9); return i % 3 ? over(x) : under(x); }); }
    if (big < 0) { big = 24; this.rats(0.8, ['monster'], () => over(at + rand(-4, 6))); } yield;
  }
  g.guide = null; g.sound.horn(); g.hud.banner('Here comes the town', 'Better late than eaten'); const help = [[CAST.constable, 0], [CAST.barry, 1.6], [CAST.gord, -1.6], [null, 3], [null, -3]].map(([c, z], i) => { const f = this.person(c, g.view.x - 22 - i, z, { tough: true, ghost: true }); g.send(f, [{ x: 50 + i, z: z - 2 }], 5.4); return f; }); g.bark(help[1], 'I brought my hammer!'); g.bark(help[3], 'GET OFF OUR WALL!');
  // They throw whatever they have.
  let throws = 0; this.goal('Finish them off'); while (this.queue.length || g.rats.length) { throws -= this.dt; if (throws < 0 && g.rats.length) { throws = 0.7; const r = pick(g.rats), f = pick(help); if (dist(r, f) < 16) { g.hurtRat(r, 2, 1, 0, 5, { how: 'launch' }); g.sound.play('hit', { x: r.x }); } } yield; }
  const watch = help[0]; this.gate = 66; this.goal('Go to the tower'); yield* this.reach(46); while (watch.path.length) yield; watch.face = this.lead();
  if (this.once('help', () => {
    this.tell('Constance Worry', 'The whole town has come. Everyone you saved. Even the ones who complained about the chairs.', watch);
    this.tell('Constance Worry', 'The tower door is just ahead, but something is guarding it. It is three big rats with their tails tied together.', watch);
    this.tell('Barry Cade', 'That is called a rat king, that is.', help[1]); this.tell('Constance Worry', 'No, the other one is the Rat King. Barry, please.', watch);
  })) yield* this.talk(); for (const f of help) this.leave(f, -1); yield* this.reach(58);
}

// Three brutes with their tails knotted. They cannot leave each other, however much they would like to.
function* knot() {
  const g = this.game, L = this.level, n = g.players.length; this.gate = DOOR - 1; this.back = 56; this.calm = false; g.guide = null; this.goal('Go to the tower door'); yield* this.reach(63); for (const [x, z] of [[66, 6], [86, -6]]) g.putKeg(x, z);
  const c = L.knot.position; c.set(KNOT.x, 0, KNOT.z); const three = [0, 1, 2].map((i) => { const a = i * 2.094, r = g.spawn('monster', null, { x: KNOT.x + Math.sin(a) * 3, z: KNOT.z + Math.cos(a) * 3 }); r.scale = 1.35; r.r = r.T.r * 1.35; r.hp = r.max = (12 + 12 * n) * 0.85 ** this.falls; r.yaw = a; r.lull = 1; r.look = ['monster', 'dinnerbell', 'monster'][i]; return r; });
  g.sound.play('bossroar', { vol: 0.8 }); g.hud.banner('The Knot', 'Three rats. One tail, more or less.'); let next = 10, gift = 9, left = 3;
  while (three.some((r) => r.hp > 0)) {
    const live = three.filter((r) => r.hp > 0); if (live.length < left) { left = live.length; g.shake = 0.6; for (const r of live) { r.speed *= 1.3; r.lull = 0.4; } if (left) g.hud.toast(left === 1 ? 'It has the whole tail to itself now. It is furious.' : 'The other two look relieved, then angry.', '#ffd98a'); }
    // The knot goes where they drag it, and nobody gets further than a tail's length away.
    const mx = live.reduce((a, r) => a + r.x, 0) / live.length, mz = live.reduce((a, r) => a + r.z, 0) / live.length, k = Math.min(1, this.dt * 2.5); if (live.length) { c.x += (mx - c.x) * k; c.z += (mz - c.z) * k; } for (const r of live) { const dx = r.x - c.x, dz = r.z - c.z, d = Math.hypot(dx, dz) || 1, far = 4.4; if (d > far) { r.x = c.x + dx / d * far; r.z = c.z + dz / d * far; } }
    L.tie(three.map((r) => (r.hp > 0 ? r : null))); this.goal('Untie the Knot, the hard way', `${live.length} of 3 left`, 1 - three.reduce((a, r) => a + Math.max(0, r.hp) / r.max, 0) / 3);
    next -= this.dt; if (next < 0) { next = 11; if (g.rats.length < 8 + 4 * n) this.rats(3, ['rat', 'baby', 'rat', 'spikey'], (i) => (i % 2 ? over : under)(g.view.x + rand(-9, 9))); } gift -= this.dt; if (gift < 0) { gift = 15; g.drop(pick(['cheese', 'cheese', 'bow', 'ale']), KNOT.x + rand(-8, 8), rand(-4, 5)); g.hud.toast(pick(['Someone below has thrown you a snack.', 'The town is throwing things. Helpful things, mostly.']), '#8fd68a'); } yield;
  }
  L.tie(null); g.gore.explode(c.x, 0.5, c.z, 2, 0, 0, 4); this.goal('Finish them off'); yield* this.clear(); L.open = true; g.sound.play('step', { rate: 0.5 }); g.shake = 0.3; this.goal('Climb the tower'); this.gate = 106; yield* this.reach(98);
}

// King Gnawbert the Last. Then what he was for.
function* top() {
  const g = this.game, L = this.level, n = g.players.length; this.gate = 137; this.back = 95; this.calm = false; g.guide = null; L.king = { x: TOP.x + 4, z: -2, yaw: -1.2, clip: 'idle' }; this.goal('Face the Rat King'); yield* this.reach(107); this.back = 101;
  if (this.once('king', () => { this.tell('King Gnawbert', 'You climbed ALL the stairs? Nobody climbs all the stairs.', null, '#ff6a4a'); this.tell('King Gnawbert', 'Very well. I shall wear your helmets as thimbles.', null, '#ff6a4a'); })) yield* this.talk(); for (const [x, z] of [[104, 6], [135, 6], [134, -5.5]]) g.putKeg(x, z); g.drop('bow', 105, -4, true);
  const boss = g.spawn('monster', 'King Gnawbert the Last', { x: L.king.x, z: L.king.z }); boss.look = 'ratking'; boss.y = 0; boss.state = 'chase'; boss.scale = 1.85; boss.r = 1; boss.yaw = -1.2; boss.hp = boss.max = (n > 1 ? 34 + 44 * n : 52) * 0.82 ** this.falls; boss.lull = 0.5; boss.speed = 3.3; boss.T = { ...boss.T, dmg: 1, turn: 6 }; L.king = null; let beaten = false, stage = 0, turn = 0, rain = 6, next = 10, meals = 0; const marks = [];
  boss.onBeat = () => { beaten = true; }; boss.onCall = () => { turn = ++stage; };
  // Skulls, thrown from a height. The circles show where they land.
  const skulls = (many, gap = 0.28) => { for (let i = 0; i < many; i++) marks.push({ wait: i * gap }); }, land = () => {
    for (const m of [...marks]) { m.wait -= this.dt; if (!m.at && m.wait <= 0) { const p = pick(upright(g).length ? upright(g) : g.players); m.at = { x: p.x + p.vx * 0.5 + rand(-1.2, 1.2), z: p.z + p.vz * 0.5 + rand(-1.2, 1.2) }; m.fall = 1.05; g.ring(m.at.x, m.at.z, 1.9, 1.05, 0xff3018); } else if (m.at) { m.fall -= this.dt; if (m.fall <= 0) { marks.splice(marks.indexOf(m), 1); g.gore.gib('bone', m.at.x, 0.5, m.at.z, rand(-2, 2), 5, rand(-2, 2), 1.3); g.gore.kick(m.at.x, m.at.z, 2, 5); g.sound.play('step', { x: m.at.x, rate: 1.3 }); g.shake = Math.min(1, g.shake + 0.2); for (const p of upright(g)) { const d = dist(p, m.at) || 1; if (d < 1.9) g.hurtPlayer(p, 1, (p.x - m.at.x) / d, (p.z - m.at.z) / d, 8); } } } } };
  while (!beaten) {
    this.goal('Defeat the Rat King'); land(); rain -= this.dt; if (rain < 0) { rain = stage > 2 ? 6 : 9; skulls(2 + n + stage); }
    next -= this.dt; if (next < 0) { next = 12; if (++meals % 2) g.drop('cheese', TOP.x + rand(-9, 9), rand(-3, 5)); if (g.rats.length < 8 + 4 * n) this.rats(3, ['rat', 'spikey', 'baby', 'rat'], (i) => (i % 2 ? over : under)(g.view.x + rand(-9, 9))); }
    if (turn === 1) { turn = 0; g.hud.banner('He calls his guard', 'They are not very good'); this.rats(3, ['spikey', 'rat', 'spikey'], () => over(TOP.x + rand(-9, 9))); }
    if (turn === 2) { // Up onto the cheese, out of reach, while his subjects do the work.
      turn = 0; g.hud.banner('He is having a rest', 'His subjects are not'); g.rats.forEach((r) => { if (r === boss) { r.away = true; r.state = 'recover'; r.t = 0; } }); L.king = { x: TOP.x, z: -8.2, y: 1.4, yaw: 0, clip: 'idle' }; this.rats(7, ['rat', 'baby', 'spikey', 'rat'], (i) => (i % 2 ? over : under)(TOP.x + rand(-11, 11)));
      for (let t = 0, s = 0; t < 11; t += this.dt) { s -= this.dt; if (s < 0) { s = 2.6; skulls(1 + n, 0.35); L.king.clip = 'attack'; L.king.t = 0; } land(); this.goal('Survive the skulls', 'He will have to come down', t / 11); yield; }
      const p = pick(upright(g).length ? upright(g) : g.players), at = { x: p.x, z: p.z }; g.ring(at.x, at.z, 3.4, 1.2, 0xff3018); yield* this.wait(1.2); L.king = null; Object.assign(boss, { ...at, away: false, y: 0, state: 'recover', t: -1.2, vx: 0, vz: 0 }); g.shake = 1; g.sound.boom(); g.gore.kick(at.x, at.z, 4, 9); for (const q of upright(g)) { const d = dist(q, at) || 1; if (d < 3.4) g.hurtPlayer(q, 1.5, (q.x - at.x) / d, (q.z - at.z) / d, 14); }
    }
    if (turn === 3) { turn = 0; g.hud.banner('He has stopped laughing', 'Mind the sceptre'); boss.speed *= 1.3; boss.lull = 0; g.sound.play('bossroar', { vol: 0.9, rate: 1.1 }); skulls(4 + n); } yield;
  }
  // Down he goes.
  marks.length = 0; const fell = { x: boss.x, z: Math.max(-4, Math.min(4, boss.z)) }; L.king = { ...fell, yaw: boss.yaw, clip: 'dead', gore: 0.5 }; boss.hp = 0; boss.away = true; g.boss = null; g.hud.boss(null); g.shake = 1; g.stop = 0.35; g.sound.play('fall', { x: fell.x }); g.gore.burst(fell.x, 1.4, fell.z, 90, 6); g.gore.pool(fell.x, fell.z, 3.4, 1); g.hud.banner('The Rat King has fallen', 'Long live nobody in particular');
  this.queue.length = 0; for (const r of [...g.rats]) if (r !== boss) g.hurtRat(r, 50, rand(-1, 1), rand(-1, 1), 6, { how: 'boom' }); g.sound.music(false); this.goal(null); for (const p of g.players) if (p.down) g.stand(p, 3); yield* this.wait(3);
  const spot = (dx, dz) => ({ x: fell.x + dx, z: fell.z + dz }), come = (who, dx, dz) => { const f = this.person(who, Math.min(fell.x - 15, 104) - Math.abs(dx), fell.z + dz, { ghost: true, tough: true }); g.send(f, [spot(dx, dz)], 5); f.face = fell; return f; }; const watch = come(CAST.constable, -2.6, -1.4), berry = come(CAST.elder, -3.8, 0.6), flower = come(CAST.flower, -4.6, -0.8); come(CAST.barry, 2.8, -2.4); come(CAST.gord, 1.2, -3); this.focus = { x: fell.x - 1, z: fell.z + 0.4, d: 13, a: 0.42, y: 1.4 }; while (watch.path.length || berry.path.length) yield; yield* this.wait(0.6);
  const say = (t) => this.tell('King Gnawbert', t, null, '#ff6a4a'); say('Ha. Ha ha. You think you have won.'); this.tell('Constance Worry', 'You are lying on the floor.', watch); say('I was only sent ahead. To see if you were tasty.'); this.tell('Constance Worry', 'Sent by who?', watch); say('Ask your elders. They know the tune.'); yield* this.talk(); L.king.gore = 0.6; g.gore.pool(fell.x, fell.z, 3.8, 1); yield* this.wait(1.4);
  g.sound.tune(); yield* this.wait(5.2); for (const f of g.folk) f.face = { x: f.x, z: -60 }; for (const p of g.players) p.yaw = Math.PI; yield* this.wait(1.2);
  this.tell('Constance Worry', 'Who is playing that?', watch); berry.face = watch; this.tell('Elder Berry', 'The Piper.', berry); flower.face = berry; this.tell('Elder Flower', 'We agreed never to say it!', flower); this.tell('Elder Berry', 'We agreed never to say it indoors.', berry); yield* this.talk(); yield* this.wait(0.9);
  // Far away, on a hill.
  g.hud.fade(); for (const f of [...g.folk]) g.dismiss(f); L.king = null; L.camp.off = false; const mal = this.person(CAST.mal, HILL.x - 1.9, 1.2, { ghost: true, tough: true, yaw: 2.3, rest: 'Crouch_Idle_Loop' }); mal.face = { x: HILL.x + 2.4, z: -2.6 }; this.focus = { x: HILL.x + 0.6, z: 0, d: 21, a: 0.1, y: 3.1, cut: true }; yield* this.wait(2.6);
  this.tell('Mal Practice', 'The Rat King is dead, my lord. The knights have killed him.', mal, '#b8a0ff'); this.tell('The Piper', 'That is all right. I have more.', null, '#ffc23a'); yield* this.talk(); this.tell('Mal Practice', 'How many more?', mal, '#b8a0ff'); yield* this.talk(); L.horde = 1; g.sound.play('squeak', { rate: 0.7 }); this.focus.d = 26; this.focus.y = 3.6; yield* this.wait(2.6);
  this.tell('The Piper', 'All of them.', null, '#ffc23a'); yield* this.talk(); g.sound.tune(0.8); yield* this.wait(3.4); g.hud.black(true); yield* this.wait(1.6);
}

export const chapter4 = {
  id: 'ratking', title: 'Chapter four', place: 'The Rat King', make: (gore) => new Tower(gore), after: 'The Piper is coming.', lost: 'The Rat King has won this round.', wonTitle: 'The end, for now',
  stretches: [{ x: -4, run: wall }, { x: 58, run: knot }, { x: 98, run: top }],
  setup(story, k) { story.level.set({ door: k > 1 }); },
};
