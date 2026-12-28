// Chapter one, the Outskirts: the script. "this" in each stretch is the Story in story.js.
import * as THREE from 'three';
import { CAST } from './folk.js';
import { rand, pick } from './util.js';
import { Outskirts, PLACES } from './outskirts.js';

const { RIVER, BARN, CHAPEL } = PLACES;
const toll = (story, vol) => { for (let i = 0; i < 3; i++) setTimeout(() => story.game.sound.bell(vol), i * 480); };

function* farm() {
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
function* crossing() {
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
function* barn() {
  const g = this.game, L = this.level; this.calm = false; this.gate = 116; this.goal('Follow the smoke', this.count()); g.drop('bow', 88, 2, true); if (this.once('toll', () => { toll(this, 0.35); g.hud.toast('A bell rings, somewhere up the road.'); })) yield; yield* this.reach(90); const inside = [-1.6, -0.6, 0.5, 1.5, 0].map((x, i) => this.person(null, BARN.x + x, BARN.z + (i % 2), { rest: 'Crouch_Idle_Loop', ghost: true })); g.bark(inside[2], 'We\'re in the barn! It\'s on fire! Hello?!'); g.sound.scream(BARN.x); g.hud.banner('Get them out of the barn', 'Hit the door until it stops being a door'); this.rats(6, ['rat', 'baby', 'rat', 'spikey'], () => this.edge()); let t = 55, next = 9;
  while (!L.barnDoor.broken && t > 0) { t -= this.dt; next -= this.dt; if (next < 0) { next = 8; this.rats(4, ['rat', 'baby', 'spikey'], () => this.edge()); g.bark(pick(inside), pick(['It is quite warm in here!', 'My eyebrows!', 'Any time you like!', 'The cow is panicking!'])); } this.goal('Break down the barn door', `The roof falls in ${Math.ceil(t)}`, 1 - L.barnDoor.hp / 10); g.guide = { x: BARN.x, z: BARN.z + 5, hit: L.barnDoor }; yield; }
  g.guide = null;
  if (!L.barnDoor.broken) { for (const f of inside) { f.hp = 1; f.inv = 0; g.hurtFolk(f, 9, 0, 1); } g.shake = 1; g.sound.boom(); L.barnDoor.hit(99, g); this.tell('A cow, probably', 'Moo.'); this.goal('Too late', 'Avenge them'); }
  else { inside.forEach((f, i) => { f.anim = f.rest = 'Crouch_Idle_Loop'; g.send(f, [{ x: BARN.x + (i - 2) * 0.35, z: BARN.z + 4 }, { x: BARN.x + (i - 2) * 1.3, z: -3.5 + (i % 2) }], 4.6); f.onArrive = () => { f.ghost = false; f.prey = true; }; if (i % 3 === 0) g.bark(f, 'flee'); }); yield* this.wait(1.2); g.hud.banner('Keep them alive', ''); this.rats(9, ['rat', 'baby', 'spikey', 'rat'], () => this.edge(), true); this.rats(1, ['monster'], () => this.edge(1), true); }
  while (this.queue.length || g.rats.length) { if (L.barnDoor.broken && inside.some((f) => !f.down)) this.watch(inside, 'Protect the farmhands'); yield; }
  this.thank(inside); yield* this.wait(2); for (const f of inside) if (!f.down) this.leave(f); this.goal('On to the chapel', this.count()); this.calm = true; this.gate = 138; yield* this.reach(124);
}
function* chapel() {
  const g = this.game; this.gate = 166; this.calm = false; this.goal('Reach the chapel', this.count()); const monk = this.person(CAST.monk, CHAPEL.x - 4.4, CHAPEL.z + 5.6, { yaw: 0, tough: true }); g.guide = null; yield* this.reach(142); this.back = 134; monk.face = this.lead();
  if (this.once('monk', () => { this.tell('Brother Ale', 'Knights! The big rat stole our chapel bell. It wears it round its neck, like a cow.', monk); this.tell('Brother Ale', 'We used to ring that bell for dinner. Now it rings, the rats come, and dinner is us. It has already had Brother Colin.', monk); })) yield* this.talk();
  for (const [x, z] of [[146, 6.2], [156, 4.8], [148.5, -5.6]]) g.putKeg(x, z);
  const boss = g.spawn('monster', 'The Dinner Bell', { x: 171, z: 1, ix: 162, iz: 1 }); g.hud.banner('The Dinner Bell', 'When the bell rings, more rats come to eat'); g.sound.bell(1); boss.hp = boss.max = (20 + 38 * g.players.length) * 0.82 ** this.falls; boss.look = 'dinnerbell'; boss.lull = 0.6; boss.speed *= 1.15; boss.T = { ...boss.T, dmg: 1 }; let meals = 0; boss.onHurt = () => g.sound.bell(0.2);
  // Every so often, and three times when badly hurt, it rings. Rats come, and anyone inside the circle is flattened by the noise.
  let blast = 0, ring = 11, told = false; const R = 5.6, dong = () => { if (blast > 0) return; toll(this, 1); g.shake = 0.6; this.tollT = 1.6; blast = 1.25; ring = 13; g.ring(boss.x, boss.z, R, blast, 0xffc94a); boss.state = 'recover'; boss.t = -0.7; boss.vx = boss.vz = 0; g.hud.banner('Dong', told ? 'Get out of the circle!' : 'Get out of the circle! More rats are coming.'); told = true; this.rats(4, ['baby', 'rat', 'spikey', 'baby'], () => this.edge()); };
  boss.onCall = dong;
  let next = 12; while (boss.hp > 0) {
    ring -= this.dt; if (ring < 0) dong(); if (blast > 0) { boss.vx = boss.vz = 0; blast -= this.dt; if (blast <= 0) { g.shake = 1; g.sound.bell(1.3); g.gore.kick(boss.x, boss.z, R, 7); for (const p of g.players) { const dx = p.x - boss.x, dz = p.z - boss.z, d = Math.hypot(dx, dz) || 1; if (!p.down && d < R) g.hurtPlayer(p, 1, dx / d, dz / d, 16); } } }
    next -= this.dt; if (next < 0) { next = 12; if (++meals % 2) g.drop('cheese', boss.x + rand(-5, 5), rand(-3, 5)); this.rats(4, ['rat', 'baby', 'spikey'], () => this.edge()); } this.goal('Silence the Dinner Bell', ''); yield; } this.props.bell.position.y = 0; this.props.bell.rotation.set(0, 0, 0.12); g.sound.bell(1.4); this.queue.length = 0; this.goal('Finish them off'); yield* this.clear();
  // What was in the crates.
  g.sound.music(false); this.goal('Look at the crates by the chapel', ''); g.send(monk, [{ x: 155, z: -5.4 }], 2.2); monk.face = this.level.crates; while (!g.players.some((p) => !p.down && Math.hypot(p.x - 157, p.z + 5) < 4)) { g.guide = { x: 157, z: -5 }; yield; } g.guide = null; this.goal(null); for (const p of g.players) if (p.down) g.stand(p, 3); this.focus = { x: 157.6, z: -5.4, d: 13 }; yield* this.wait(1.2); monk.face = this.lead();
  this.tell('Brother Ale', 'They came up the river three nights ago. Crates. Full of straw, and breathing.', monk); this.tell('Brother Ale', 'I kept the lid of one. That is your seal. The Order\'s own.', monk); yield* this.talk();
  const elder = this.person(CAST.elder, 170, 2, { tough: true }); g.send(elder, [{ x: 160.3, z: -5 }], 3.4); elder.face = this.level.crates; yield* this.wait(2.8);
  this.tell('Elder Berry', 'What seal? I see no seal. Many people have a sword on a red circle. Bakers, for instance.', elder); this.tell('Brother Ale', 'There was a man with them. Black armour. He knew the prayers, and he said them backwards.', monk); yield* this.talk(); yield* this.wait(0.9);
  this.tell('Elder Berry', '...He was told never to come back here.', elder); this.tell('Elder Berry', 'I mean: who? Come along. To the city. Do stop looking at that crate.', elder); g.send(elder, [{ x: 200, z: 1 }], 1.7); elder.ghost = true; yield* this.talk(); g.save(monk); yield* this.wait(1.6);
}

export const chapter1 = {
  id: 'outskirts', title: 'Chapter one', place: 'The Outskirts', make: (gore) => new Outskirts(gore), after: 'Next is the city, and whoever sent those crates.', lost: 'The outskirts have won this round.',
  stretches: [{ x: -4, run: farm }, { x: 42, run: crossing }, { x: 82, run: barn }, { x: 124, run: chapel }],
  props(scene) {
    const m = new THREE.MeshStandardMaterial({ color: 0xb98a32, metalness: 0.7, roughness: 0.35, flatShading: true, side: THREE.DoubleSide, emissive: 0x2a1a04 }), bell = new THREE.Group(), add = (geo, y) => { const o = new THREE.Mesh(geo, m); o.position.y = y; o.castShadow = true; bell.add(o); };
    add(new THREE.LatheGeometry([[0.07, 0.9], [0.26, 0.84], [0.33, 0.6], [0.38, 0.3], [0.55, 0.05], [0.58, 0]].map((q) => new THREE.Vector2(...q)), 14), 0); add(new THREE.TorusGeometry(0.1, 0.035, 5, 9), 0.97); add(new THREE.SphereGeometry(0.12, 8, 6), 0.02); scene.add(bell); return { bell };
  },
  setup(story, k) { story.level.set({ bridge: k > 1 ? 1 : 0, door: k <= 2 }); },
  // The boss wears the bell round its neck.
  tick(story, dt) {
    const b = story.game.boss, { bell } = story.props, t = story.game.time; if (!b) return; story.tollT = Math.max(0, (story.tollT || 0) - dt); const s = b.scale, loud = story.tollT > 0;
    bell.scale.setScalar(0.52); bell.position.set(b.x + Math.sin(b.yaw) * 0.56 * s, 0.03, b.z + Math.cos(b.yaw) * 0.56 * s); bell.rotation.set(Math.sin(t * (loud ? 13 : 7)) * (loud ? 0.9 : 0.25), b.yaw, Math.cos(t * 6) * 0.2); bell.visible = true;
  },
};
