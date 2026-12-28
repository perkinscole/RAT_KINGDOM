// Chapter three, the Castle: the script. "this" in each stretch is the Story in story.js.
import { CAST } from './folk.js';
import { rand, pick } from './util.js';
import { Keep, KEEP } from './keep.js';

const { MOAT, KITCHEN, HALL, THRONE, STUDY } = KEEP;
const upright = (g) => g.players.filter((p) => !p.down), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// Cut two ropes, and the drawbridge comes down on whatever is underneath.
function* drawbridge() {
  const g = this.game, L = this.level; this.calm = false; this.gate = 5; const porter = this.person(CAST.porter, 2.6, -1.4, { yaw: -0.6, tough: true, face: this.lead() });
  if (this.once('start', () => g.hud.banner('Chapter Three', 'The Castle'))) {
    yield* this.wait(2.4); this.goal('Talk to Porter Cullis');
    this.tell('Porter Cullis', 'Knights! I am Porter Cullis. I keep the castle gate. There are rats inside, and everyone else is trapped in there with them.', porter);
    this.tell('Porter Cullis', 'I ran out and pulled the drawbridge up behind me. That kept the rats in. It also kept the King in. I feel bad about that part.', porter);
    this.tell('Porter Cullis', 'Two ropes hold it up. They are tied to the posts by the moat. Cut both, and it comes down.', porter); yield* this.talk();
  }
  this.goal('Go to the moat'); this.gate = 18.2; yield* this.reach(11); g.drop('bow', 9, 2, true); g.hud.banner('Cut the two ropes', 'Hit them until they are not ropes'); for (const r of L.ropes) r.hp = r.max = 12 + 6 * g.players.length; for (const [x, z] of [[8, 5.6], [13, -6.6]]) g.putKeg(x, z);
  const bank = [this.hole(18.9, -3), this.hole(18.9, 3), this.hole(18.9, 6.4), this.hole(18.9, 0)]; let next = 0;
  while (L.ropes.some((r) => !r.broken)) {
    const left = L.ropes.filter((r) => !r.broken), all = L.ropes.reduce((a, r) => a + Math.max(0, r.hp) / r.max, 0) / 2, near = left.sort((a, b) => dist(a, this.lead()) - dist(b, this.lead()))[0]; g.guide = { x: near.x, z: near.z, hit: near }; this.goal('Cut the ropes', `${left.length} left`, 1 - all); next -= this.dt;
    if (next < 0) { next = 6.5; if (g.rats.length < 10 + 5 * g.players.length) { this.rats(5, ['rat', 'baby', 'rat', 'spikey'], (i) => (i % 3 ? pick(bank) : this.edge(-1))); if (this.once('swim', () => g.hud.toast('They are climbing out of the moat', '#ffd98a'))) yield; } } yield;
  }
  g.guide = null; this.goal('Stand back!'); L.down = true; g.ring(19, 0, 3.2, 0.9, 0xff7a18); while (L.fall < 1) yield;
  L.narrows[0].half = 2.5; g.shake = 1; g.sound.boom(); g.gore.kick(MOAT.x0, 0, 8, 9); for (const r of [...g.rats]) if (r.x > 17.6 && r.x < 32 && Math.abs(r.z) < 3.4) g.hurtRat(r, 30, -1, 0, 9, { how: 'boom' }); g.hud.banner('The bridge is down', 'So is anything that was under it'); this.gate = 42;
  this.rats(1, ['monster'], () => ({ x: 38, z: 0, ix: 27, iz: 0 })); this.rats(5, ['rat', 'spikey', 'baby'], () => ({ x: 37, z: rand(-1.5, 1.5), ix: 26, iz: rand(-1.5, 1.5) })); this.goal('Hold the bridge'); yield* this.clear(); this.goal('Cross into the castle', this.count()); this.tell('Porter Cullis', 'After you. I will guard the outside. Somebody has to.', porter); yield* this.reach(38);
}

// Three cages of castle staff, hung up for later. Break them open before the rats get in.
function* courtyard() {
  const g = this.game, L = this.level; this.gate = HALL[0] - 1; this.calm = false; g.guide = null; const cook = this.person(CAST.cook, KITCHEN.x, -8.2, { ghost: true, tough: true, yaw: 0 });
  const held = L.cages.map((c) => [-0.4, 0.45].map((d, i) => this.person(null, c.x + d, c.z + d * 0.4, { ghost: true, tough: true, rest: i ? 'Crouch_Idle_Loop' : 'Idle_Loop', yaw: rand(-1, 1) }))); for (const c of L.cages) { c.hp = c.full = 8 + 5 * g.players.length; c.done = false; }
  g.hud.banner('Break open the cages', 'The rats were saving them for later'); g.bark(held[0][0], 'They hung us up like HAMS!'); g.sound.scream(L.cages[0].x); for (const [x, z] of [[51, 5.6], [62.5, -6], [73, 5.4]]) g.putKeg(x, z); let next = 1, cry = 5;
  while (L.cages.some((c) => !c.broken || !c.done)) {
    const left = L.cages.filter((c) => !c.broken); let worst = 0;
    for (const [i, c] of L.cages.entries()) {
      if (c.broken) continue; const by = g.rats.filter((r) => r.state !== 'enter' && dist(r, c) < 2.5 + r.r).length; if (by) { c.gnaw += this.dt * Math.min(by, 5) * 0.007; if (Math.random() < this.dt * 3) { c.mesh.rotation.z = rand(-0.06, 0.06); g.sound.play('claw', { vol: 0.2, x: c.x }); } } worst = Math.max(worst, c.gnaw);
      if (c.gnaw >= 1) { c.smash(g); for (const f of held[i]) { f.tough = false; f.inv = 0; f.hp = 1; g.hurtFolk(f, 9, 0, 1); } g.hud.banner('The rats got in', 'Do not look'); }
    }
    for (const [i, c] of L.cages.entries()) if (c.broken && !c.done) { c.done = true; held[i].forEach((f, n) => { if (f.down) return; f.anim = f.rest = 'Idle_Loop'; f.home = true; g.send(f, [{ x: c.x + 1.8, z: c.z + (n ? 1.6 : 0.6) }, { x: KITCHEN.x - 1, z: -6 }, { x: KITCHEN.x, z: -8.3 }], 5); if (!n) g.bark(f, pick(['To the kitchen! Run!', 'I can feel my legs! Both of them!', 'Never speak of the ham thing!'])); }); this.rats(3 + g.players.length, ['rat', 'baby', 'rat'], () => this.edge()); }
    const near = left.sort((a, b) => dist(a, this.lead()) - dist(b, this.lead()))[0]; if (near) g.guide = { x: near.x, z: near.z, hit: near }; this.goal('Break open the cages', worst > 0.6 ? 'The rats are nearly through the bars!' : `${left.length} of 3 still locked`, near ? 1 - Math.max(0, near.hp) / near.full : null);
    next -= this.dt; cry -= this.dt; if (cry < 0) { cry = 6; const i = L.cages.findIndex((c) => !c.broken); if (i >= 0) g.bark(held[i][0], pick(['Hello? Down here! In the CAGE!', 'One of them licked me!', 'It is sharpening a FORK!', 'I am mostly gristle! Tell them!'])); }
    if (next < 0 && left.length) { next = 7; if (g.rats.length < 11 + 5 * g.players.length) { this.rats(5, ['rat', 'baby', 'spikey', 'rat'], (i) => (i % 3 ? this.edge() : this.hole(39.5 + rand(0, 34), rand(-5, 5)))); for (const o of this.queue) if (Math.random() < 0.55) o.after = pick(left); } } yield;
  }
  g.guide = null; for (const r of g.rats) r.after = null; for (const o of this.queue) o.after = null; this.rats(1, ['monster'], () => this.edge(1)); this.goal('Finish them off'); yield* this.clear(); cook.face = this.lead(); while (g.folk.some((f) => f.home && !f.down)) yield; g.guide = { x: 73, z: -5 }; this.goal('Talk to the cook', this.count()); while (this.lead().x < 69) yield; g.guide = null; cook.face = this.lead();
  if (this.once('cook', () => {
    this.tell('Stu Pott', 'Bless you. I am Stu Pott, the cook. The crates came to my kitchen. The label said cheese. It was not cheese.', cook);
    this.tell('Stu Pott', 'The biggest one took over the throne room. We call her the Queen Mother, because she is the mother of all of them. She is in there laying eggs.', cook);
    this.tell('Stu Pott', 'Yes, I know rats do not lay eggs. You go in there and tell her that.', cook);
    this.tell('Stu Pott', 'The way is through the great hall. They put all the fires out. They like it dark.', cook);
  })) yield* this.talk();
  g.save(cook); g.sound.play('step', { rate: 0.5 }); L.doors[0].open = 1; g.shake = 0.3; this.goal('Go into the great hall', this.count()); this.gate = 92; yield* this.reach(82);
}

// The hall is dark. Take fire from one bowl to the next. Being bitten puts your torch out.
function* hall() {
  const g = this.game, L = this.level; this.gate = HALL[1] - 1; this.back = 81; this.calm = false; L.dark = 1; g.guide = null; const hurt = new Map(); g.hud.banner('Light the great hall', 'Carry fire from one bowl to the next'); let next = 1; yield* this.wait(1);
  this.once('dark', () => g.hud.toast('Touch a burning bowl to light a torch. Getting hit puts it out.', '#ffd98a'));
  while (L.bowls.some((b) => !b.lit)) {
    const cold = L.bowls.filter((b) => !b.lit); let bar = null, carried = null;
    for (const t of L.torches) t.held = false;
    for (const p of g.players) {
      const t = L.torches[p.i]; t.held = true; if (!t.off && (p.down || p.stats.hurt > (hurt.get(p) || 0))) { t.off = true; g.sound.play('miss', { rate: 0.6, x: p.x }); g.hud.toast(`${p.info.name}'s torch went out`, p.info.css); } hurt.set(p, p.stats.hurt); if (p.down) continue;
      if (t.off && p.inv <= 0 && L.bowls.some((b) => b.lit && dist(b, p) < 1.7)) { t.off = false; g.sound.ding(); }
      if (!t.off) { carried ??= p; t.x = p.x + Math.sin(p.yaw + 1.2) * 0.35; t.z = p.z + Math.cos(p.yaw + 1.2) * 0.35; }
    }
    for (const t of L.torches) if (!t.held) t.off = true;
    for (const b of cold) {
      const by = g.players.some((p) => !L.torches[p.i].off && dist(b, p) < 1.9); b.heat = Math.max(0, b.heat + (by ? this.dt / 2.2 : -this.dt)); if (by) bar = b.heat;
      if (b.heat >= 1) { b.lit = true; g.sound.boom(); g.shake = 0.5; g.flashLight.position.set(b.x, 2.5, b.z); g.flashLight.intensity = 700; for (const r of [...g.rats]) { const d = dist(r, b) || 1; if (d < 6) g.hurtRat(r, 2, (r.x - b.x) / d, (r.z - b.z) / d, 8, { how: 'heavy' }); } const n = cold.length - 1; g.hud.toast(n ? pick(['The rats did not enjoy that.', 'You can see the food now. Sorry.', 'Several eyes just closed.']) : 'The hall is lit', '#ffd98a'); L.dark = 0.35 + 0.65 * n / 4; if (n % 2) g.drop('cheese', b.x + 1.5, b.z * 0.6); }
    }
    const to = carried ? cold.filter((b) => !b.lit).sort((a, b) => a.x - b.x)[0] : L.bowls.filter((b) => b.lit).sort((a, b) => dist(a, this.lead()) - dist(b, this.lead()))[0]; g.guide = to ? { x: to.x, z: to.z, hold: true } : null; this.goal('Light the great hall', carried ? 'Take the fire to the next bowl' : 'Get fire from a burning bowl', bar ?? (4 - cold.length) / 4);
    next -= this.dt; if (next < 0) { next = 5; if (g.rats.length < 9 + 4 * g.players.length) this.rats(5, ['rat', 'baby', 'rat', 'spikey'], (i) => (i % 2 ? this.edge() : this.behind(g.view.x + rand(-9, 9)))); } yield;
  }
  L.dark = 0; for (const t of L.torches) t.off = true; g.guide = null; this.goal('Finish them off'); this.rats(1, ['monster'], () => this.edge(1)); this.rats(5, ['spikey', 'rat', 'rat'], () => this.edge()); yield* this.clear();
  if (this.once('voice', () => { this.tell('A voice behind the gate', 'Hello? If you are rats, there is nobody in here. If you are not rats, please hurry.'); })) yield* this.talk();
  g.sound.play('step', { rate: 0.5 }); L.doors[1].open = 1; g.shake = 0.3; this.goal('Go into the throne room', this.count()); this.gate = 136; yield* this.reach(127);
}

// The Queen Mother heals for as long as one of her nests is whole. Then a locked room, and somebody on the throne.
function* throne() {
  const g = this.game, L = this.level, n = g.players.length; this.gate = 174; this.calm = false; g.guide = null; this.tall = 0; this.goal('Go to the throne'); yield* this.reach(135); this.back = 127; const under = { x: THRONE.x, z: THRONE.z };
  for (const [x, z] of [[136, -6], [165.5, 5.6], [149.5, 6.4]]) g.putKeg(x, z); const boss = g.spawn('monster', 'The Queen Mother', { x: 166, z: 0, ix: 156, iz: 0 }); boss.hp = boss.max = (14 + 27 * n) * 0.8 ** this.falls; boss.look = 'queen'; boss.lull = 1.2; boss.speed *= 0.85; boss.T = { ...boss.T, dmg: 1 };
  const lay = (many) => { const free = L.nests.map((q, i) => i).filter((i) => L.nests[i].broken).sort(() => Math.random() - 0.5).slice(0, many); for (const i of free) { L.lay(i, 5 + 2 * n); g.gore.pool(L.nests[i].x, L.nests[i].z, 2.4, 0.7); } g.sound.play('gob'); };
  lay(n > 1 ? 2 : 1); g.hud.banner('The Queen Mother', 'She is expecting. She is always expecting.'); this.once('king', () => { this.tell('A voice under the throne', 'Break her nests! She heals while there are eggs in the room! I have been watching her all week!'); }); let next = 9, meals = 0, hatch = 5; boss.onCall = () => { lay(n > 1 ? 2 : 1); g.hud.banner('She has laid more eggs', 'Smash the nests or she will heal'); };
  while (boss.hp > 0) {
    const nests = L.nests.filter((q) => !q.broken); if (nests.length) boss.hp = Math.max(boss.hp, Math.min(boss.hp + this.dt * Math.min(2, nests.length) * (0.2 + 0.2 * n), boss.max * Math.min(1, (boss.next ?? 0.75) + 0.24))); const near = nests.sort((a, b) => dist(a, this.lead()) - dist(b, this.lead()))[0]; g.guide = near ? { x: near.x, z: near.z, hit: near } : null;
    this.goal('Defeat the Queen', nests.length ? `Smash the nests: ${nests.length} left. She is healing.` : 'No nests left. Get her!'); hatch -= this.dt; if (hatch < 0) { hatch = 6; if (g.rats.length < 8 + 4 * n) for (const q of nests) for (let i = 0; i < 1 + (n > 2); i++) this.queue.push({ type: 'baby', place: this.hole(q.x, q.z) }); }
    next -= this.dt; if (next < 0) { next = 13; if (++meals % 2) g.drop('cheese', 150 + rand(-7, 7), rand(-2, 5)); if (g.rats.length < 10 + 4 * n) this.rats(3, ['rat', 'spikey', 'rat'], () => this.edge()); } yield;
  }
  g.guide = null; this.queue.length = 0; for (const q of L.nests) if (!q.broken) q.hit(99, g); this.goal('Finish them off'); yield* this.clear();
  // The King, and the key.
  g.sound.music(false); for (const p of g.players) if (p.down) g.stand(p, 3); const king = this.person(CAST.king, under.x + 1.7, under.z + 0.6, { ghost: true, tough: true, rest: 'Crouch_Idle_Loop' }); king.face = this.lead(); this.goal('See who is under the throne'); while (!upright(g).some((p) => dist(p, { x: under.x, z: -4 }) < 4)) { g.guide = { x: under.x, z: -4 }; yield; } g.guide = null; this.goal(null); g.send(king, [{ x: under.x + 2.6, z: -4.6 }], 2.4); this.focus = { x: under.x + 1, z: -3.6, d: 13 }; yield* this.wait(1.6); king.rest = king.anim = 'Idle_Loop'; king.face = this.lead();
  this.tell('King Dom', 'Is she dead? Splendid. I am King Dom. I was not hiding. I was guarding the underside of the throne.', king);
  this.tell('King Dom', 'Now. See that big locked door? One of your knights used to live in there. Your elders have paid me for twenty years to keep it shut.', king); this.tell('King Dom', 'They told me never to look inside. So here is the key.', king); yield* this.talk(); g.save(king); king.barkT = 0;
  this.focus = null; L.unlocked = true; g.sound.play('step', { rate: 0.4, x: STUDY.x }); g.shake = 0.4; g.send(king, [{ x: STUDY.x - 5, z: -5.5 }, { x: STUDY.x - 1.7, z: -9 }, { x: STUDY.x - 1.5, z: STUDY.z - 0.3 }], 3.2); this.goal('Go to the locked room'); while (!upright(g).some((p) => dist(p, { x: STUDY.x, z: -6.6 }) < 3.6)) { g.guide = { x: STUDY.x, z: -6 }; yield; } g.guide = null; this.goal(null); this.focus = { x: STUDY.x, z: STUDY.z + 1.2, d: 13, a: 0.36, y: 1.5 }; while (king.path.length) yield; king.face = { x: STUDY.x, z: STUDY.z - 1.4 }; yield* this.wait(1);
  this.tell('King Dom', 'It is a journal. It belongs to somebody called Mal Practice. It says, "The elders keep old books in the cellar and forbid us to read them. I have now read them all."', king);
  this.tell('King Dom', '"Something in the books talks to me. It says it can teach me to command rats. It is very polite."', king);
  this.tell('King Dom', '"I told the elders. They threw me out, scratched my face off the painting, and told everyone I was dead."', king); yield* this.talk();
  const berry = this.person(CAST.elder, STUDY.x - 9, -5.5, { ghost: true, tough: true }), flower = this.person(CAST.flower, STUDY.x - 10.5, -5, { ghost: true, tough: true }); g.send(berry, [{ x: STUDY.x + 1.3, z: -8.6 }], 3.8); g.send(flower, [{ x: STUDY.x + 2.4, z: -8.2 }], 3.6); berry.face = flower.face = king; king.face = berry; while (berry.path.length) yield;
  this.tell('Elder Berry', 'We never said dead. We said "gone", in a sad voice.', berry); king.face = { x: STUDY.x, z: STUDY.z - 1.4 }; this.tell('King Dom', 'There is one more page, and the ink is still wet. "I am home. The crates were only the beginning."', king); yield* this.talk(); king.face = berry;
  this.tell('King Dom', 'You signed for those crates!', king); this.tell('Elder Berry', 'He said it would be a few rats. To frighten us. He said that then he would leave us alone.', berry);
  this.tell('Elder Flower', 'The rats are his. But the thing that taught him is much older than he is. We know its name. We do not say it indoors.', flower); yield* this.talk();
  g.sound.play('bossroar', { vol: 0.7, rate: 0.4 }); g.shake = 0.9; yield* this.wait(1.3); king.face = berry.face = flower.face = under; this.tell('King Dom', 'Who is that on my throne?', king); yield* this.talk();
  // Somebody tall has come in while everyone was reading.
  this.tall = 0.01; this.focus = { x: under.x, z: under.z + 1.4, d: 12, a: 0.22, y: 1.9 }; for (const p of g.players) { p.yaw = -1.6; } yield* this.wait(2.4); this.tell('Somebody very tall', 'You have killed my mother.', null, '#ff6a4a'); yield* this.talk(); this.strike = g.time; g.sound.play('bossroar', { vol: 0.9, rate: 0.6 }); g.shake = 1; yield* this.wait(1.5);
}

export const chapter3 = {
  id: 'castle', title: 'Chapter three', place: 'The Castle', make: (gore) => new Keep(gore), after: 'Next, the one on the throne.', lost: 'The castle has won this round.',
  stretches: [{ x: -4, run: drawbridge }, { x: 38, run: courtyard }, { x: 84, run: hall }, { x: 128, run: throne }],
  setup(story, k) { story.level.set({ bridge: k > 0, cages: k > 1, hall: k > 2 }); story.tall = story.strike = 0; },
};
