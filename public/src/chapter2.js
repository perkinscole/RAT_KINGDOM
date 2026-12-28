// Chapter two, the City: the script. "this" in each stretch is the Story in story.js.
import * as THREE from 'three';
import { CAST } from './folk.js';
import { rand, pick } from './util.js';
import { City, CITY } from './city.js';

const { BLOCK, HALL, PLAZA } = CITY;
const alive = (story) => story.party.filter((f) => !f.down && !f.gone).length;
const upright = (g) => g.players.filter((p) => !p.down);

// Knock on doors, and take the families along.
function* streets() {
  const g = this.game, L = this.level; this.calm = false; this.gate = 5; const watch = this.person(CAST.constable, 2.5, -1.4, { yaw: -0.6, tough: true, face: this.lead() });
  if (this.once('start', () => g.hud.banner('Chapter Two', 'The City'))) {
    yield* this.wait(2.4); this.goal('Talk to Constance Worry');
    this.tell('Constance Worry', 'You are the knights from the chapel? Good. I run the city watch. As of this morning I am the city watch.', watch);
    this.tell('Constance Worry', 'Rats are coming up through the drains. Families are stuck in their houses, behind the doors with red crosses.', watch);
    this.tell('Constance Worry', 'Fetch them, and walk them to your Order\'s hall at the end of this street. It has the thickest walls in town.', watch); yield* this.talk();
  }
  this.gate = 46; yield* this.reach(6); this.leave(watch, -1);
  const says = [['Mind the step!', 'Is it safe? It does not LOOK safe.', 'I brought the good spoons.'], ['Finally! We ate the last candle.', 'Are you the ratcatchers?', 'Please walk between me and them.']];
  for (const [i, h] of L.homes.entries()) {
    g.hud.banner(i ? 'One more house' : 'Fetch the families', i ? 'Bring everyone with you' : 'Stand by a door with a red cross'); let knock = 0, next = i ? 0 : 3; const holes = [this.behind(h.x - 5), this.behind(h.x + 4.6)];
    while (knock < 1) {
      const at = upright(g).some((p) => Math.hypot(p.x - h.x, p.z - h.z) < 2.3); knock = Math.max(0, knock + (at ? this.dt / 1.6 : -this.dt)); if (at && Math.random() < this.dt * 4) g.sound.play('step', { vol: 0.5, rate: 2, x: h.x }); g.guide = { x: h.x, z: h.z, hold: true };
      this.goal(i ? 'Knock on the next red door' : 'Knock on the red door', at ? 'Knocking' : this.party.length ? `${alive(this)} people with you` : 'Stand next to it', at ? knock : null); next -= this.dt; if (next < 0) { next = 9; this.rats(4, ['rat', 'baby', 'rat'], (n) => (n % 2 ? this.edge() : pick(holes))); } yield;
    }
    h.opening = true; g.sound.play('claw', { x: h.x }); for (let n = 0; n < 3; n++) { const f = this.person(null, h.x + (n - 1) * 0.4, -10.4 - n * 0.5, { ghost: true }); g.send(f, [{ x: h.x, z: -7 }], 4); f.onArrive = () => { f.ghost = false; this.recruit(f); }; if (n < 2) g.bark(f, says[i][n]); }
    g.guide = null; this.rats(7 + i * 2, ['rat', 'baby', i ? 'spikey' : 'rat', 'rat'], (n) => (n % 3 ? this.edge() : pick(holes))); while (this.queue.length || g.rats.length) { this.goal('Protect the families', `${alive(this)} people with you`); yield; }
  }
  this.goal('Bring them along the street', `${alive(this)} people with you`); this.gate = 60; yield* this.reach(46);
}

// Three open drains. Rats keep coming until a knight stands on each lid long enough to shut it.
function* drains() {
  const g = this.game, L = this.level; this.gate = 86; this.calm = false;
  if (this.once('drains', () => this.tell('A voice from a drain', 'Squeak.'))) yield* this.wait(0.5);
  g.hud.banner('Shut the drains', 'Stand on a drain to push the lid across'); for (const [x, z] of [[58, 5.5], [70, 5], [48, 4.6]]) g.putKeg(x, z); let next = 1.5; const open = () => L.grates.filter((d) => d.shut < 1);
  while (open().length) {
    const left = open(); let bar = 0; for (const d of left) { const n = upright(g).filter((p) => Math.hypot(p.x - d.x, p.z - d.z) < 1.5).length; d.shake = n > 0; d.shut = Math.min(1, Math.max(0, d.shut + (n ? this.dt * Math.min(n, 2) / 7 : -this.dt * 0.05))); bar = Math.max(bar, d.shut); if (d.shut >= 1) { d.shake = false; g.sound.boom(); g.shake = 0.4; g.hud.toast(pick(['Clang. Stay down there.', 'One less hole in the world.', 'Something down there is very cross.']), '#8fd68a'); } }
    const to = left[0]; g.guide = { x: to.x, z: to.z, hold: true }; this.goal('Shut the drains', `${left.length} of 3 still open`, bar || null); next -= this.dt;
    if (next < 0 && open().length) { next = 5; const most = 10 + g.players.length * 5; if (g.rats.length < most) this.rats(1.4 * left.length + 1, ['rat', 'baby', 'rat', 'spikey'], () => { const d = pick(left); return this.hole(d.x, d.z); }); } yield;
  }
  g.guide = null; this.goal('Finish them off', `${alive(this)} people with you`); yield* this.clear();
  if (this.once('crates', () => { this.tell('Someone behind you', 'Look, by the wall. More of those crates, with the red seal. Isn\'t that the badge on your shields?', this.party.find((f) => !f.down)); this.tell('Someone behind you', 'These ones are empty. They were opened from the inside.', this.party.find((f) => !f.down)); })) { this.gate = 90; g.guide = { x: 82, z: 3 }; yield* this.talk(); }
  this.goal('Carry on down the street', `${alive(this)} people with you`); this.gate = 100; yield* this.reach(86);
}

// Push the cheese cart to the barricade. It moves when a knight is beside it.
function* cheese() {
  const g = this.game, L = this.level, cart = L.cartAt; this.gate = BLOCK - 1.6; this.calm = false; const gord = this.person(CAST.gord, cart.x + 0.4, -3.2, { yaw: 0.5, tough: true, face: this.lead() }); g.guide = null;
  if (this.once('gord', () => {
    this.tell('Gord Zola', 'The street ahead is blocked. People piled up their furniture to keep the rats out. It did not work, and now nobody can get past.', gord);
    this.tell('Gord Zola', 'My cart has a barrel of gunpowder on it. Push it up to the barricade and I will light it. Rats will come for the cheese, so be quick.', gord);
    this.tell('Gord Zola', 'Yes, I keep gunpowder with the cheese. That is why it is called Extra Strong.', gord);
  })) yield* this.talk();
  g.hud.banner('Push the cheese cart', 'Walk beside it. It stops if rats climb on.'); const from = cart.x, end = BLOCK - 3.2; let next = 0;
  while (cart.x < end) {
    const by = upright(g).some((p) => Math.hypot(p.x - cart.x, p.z - cart.z) < 3.2), stuck = g.rats.filter((r) => r.state !== 'enter' && Math.hypot(r.x - cart.x, r.z - cart.z) < 2.3).length; if (by && !stuck) { cart.x += this.dt * 1.35; for (const p of g.players) if (Math.abs(p.z - cart.z) < 1.4 && p.x > cart.x && p.x - cart.x < 1.8) p.x += this.dt * 1.35; if (Math.random() < this.dt * 3) g.sound.play('step', { vol: 0.25, rate: 1.7, x: cart.x }); }
    gord.x += ((cart.x - 2.6) - gord.x) * Math.min(1, this.dt * 1.5); gord.z += (-3 - gord.z) * Math.min(1, this.dt); gord.anim = gord.rest = by && !stuck ? 'Walk_Loop' : 'Idle_Loop'; gord.face = { x: cart.x + 20, z: -3 };
    g.guide = { x: cart.x - 2.2, z: cart.z, hold: true }; this.goal('Push the cheese cart', stuck ? 'Rats are on the cheese' : by ? 'Keep walking' : 'Stand next to it', (cart.x - from) / (end - from)); next -= this.dt;
    if (next < 0) { next = 7.5; const n = g.rats.length; if (n < 12 + g.players.length * 5) { this.rats(5, ['rat', 'baby', 'rat', 'spikey'], (i) => (i % 3 ? this.edge() : this.behind(cart.x + rand(-6, 6)))); for (const o of this.queue) o.after = Math.random() < 0.4 ? cart : null; } } yield;
  }
  g.guide = null; this.tell('Gord Zola', 'Fire in the hole! Goodbye, my darlings!', gord); this.goal('Get back from the cart!'); g.ring(cart.x, cart.z, 6.5, 3.2, 0xff7a18); yield* this.wait(3.2);
  g.boom({ x: cart.x, z: cart.z, mesh: new THREE.Group() }); for (let i = 0; i < 26; i++) g.drop('cheese', cart.x + rand(-9, 5), rand(-6, 6)); L.set({ homes: true, shut: true, blown: true }); g.hud.banner('Cheese for everyone', 'The road is open'); for (const f of g.folk) if (!f.tough && Math.random() < 0.6) g.bark(f, pick(['It is raining cheddar!', 'I got some in my ear!', 'Best day of my life!'])); this.gate = BLOCK + 14;
  this.goal('Finish them off'); yield* this.clear(); g.save(gord); this.goal('Go on to the hall', `${alive(this)} people with you`); this.leave(gord); yield* this.reach(BLOCK + 6);
}

// The hall, the Lord Mayor, and a painting somebody has attacked.
function* hall() {
  const g = this.game, L = this.level; this.gate = 173; this.calm = false; g.guide = null; this.goal('Get everyone into the hall', `${alive(this)} people with you`); const watch = this.person(CAST.constable, HALL.x - 5, -7.9, { ghost: true, tough: true, yaw: 0 }); yield* this.reach(146); this.back = 132;
  let n = 0; for (const f of this.party) { if (f.down) continue; f.follow = false; f.ghost = true; f.prey = false; g.send(f, [{ x: HALL.x + (n % 2 ? 3 : -3), z: -7 }, { x: HALL.x - 9 + (n % 9) * 2.2, z: HALL.z + 1.2 + (n % 2) * 0.8 }], 4.8); f.onArrive = () => { f.face = { x: f.x, z: 5 }; f.rest = f.anim = 'Crouch_Idle_Loop'; }; n++; }
  yield* this.wait(2.5); const count = this.party.filter((f) => !f.down); for (const f of count) g.save(f); if (count.length) g.hud.banner(count.length === 1 ? 'One made it' : `${count.length} made it to the hall`, 'They are already complaining about the chairs');
  yield* this.wait(1.6); watch.face = this.lead();
  if (this.once('mayor', () => { this.tell('Constance Worry', 'Wait! There is one more, and it is huge. It lives in the drains under this square.', watch); this.tell('Constance Worry', 'Last night it ate the Lord Mayor. Now it wears his hat and chain. It has already raised taxes.', watch); this.tell('Constance Worry', 'When it goes down a drain, watch the ground. It comes up right under your feet.', watch); })) yield* this.talk();
  for (const [x, z] of [[147, 6], [163, 5.6], [170, -5]]) g.putKeg(x, z); g.sound.play('bossroar', { vol: 0.7, rate: 0.8 }); g.shake = 0.7; const first = L.plaza[2];
  const boss = g.spawn('monster', 'The Lord Mayor', { x: first.x, z: first.z }); boss.hp = boss.max = (20 + 28 * g.players.length) * 0.8 ** this.falls; boss.lull = 1.1; boss.T = { ...boss.T, dmg: 1 }; g.hud.banner('The Lord Mayor', 'It would like a word about your unpaid rats');
  // At three points in the fight it dives, prowls under the street, and bursts out beneath somebody.
  boss.onCall = () => { boss.dive = 1; }; let next = 11, meals = 0;
  while (boss.hp > 0) {
    this.goal('Defeat the Lord Mayor'); next -= this.dt; if (next < 0) { next = 13; if (++meals % 2) g.drop('cheese', 156 + rand(-6, 6), rand(-3, 5)); this.rats(4, ['rat', 'baby', 'spikey'], () => { const d = pick(L.plaza); return this.hole(d.x, d.z); }); }
    if (boss.dive) {
      boss.dive = 0; boss.away = true; g.sound.play('gob', { x: boss.x }); g.gore.kick(boss.x, boss.z, 3, 6); g.hud.toast('It has gone under the street. Keep moving!', '#ffd98a'); for (const d of L.plaza) d.shake = true; this.rats(3, ['baby', 'rat', 'baby'], () => { const d = pick(L.plaza); return this.hole(d.x, d.z); });
      for (let leaps = 0; leaps < 2 && boss.hp > 0; leaps++) {
        yield* this.wait(1.3); const p = pick(upright(g).length ? upright(g) : g.players), at = { x: p.x, z: p.z }; g.ring(at.x, at.z, 2.9, 1.15, 0xff3018); g.shake = 0.35; yield* this.wait(1.15); boss.x = at.x; boss.z = at.z; g.shake = 0.9; g.sound.boom(); g.gore.kick(at.x, at.z, 4, 8);
        for (const q of upright(g)) { const dx = q.x - at.x, dz = q.z - at.z, d = Math.hypot(dx, dz) || 1; if (d < 3.1) g.hurtPlayer(q, 1.5, dx / d, dz / d, 13); } if (!leaps) { boss.away = false; boss.y = 0; boss.state = 'recover'; boss.t = -0.6; boss.vx = boss.vz = 0; yield* this.wait(1.5); if (boss.hp <= 0) break; boss.away = true; }
      }
      boss.away = false; boss.y = 0; boss.state = 'recover'; boss.t = -1.4; boss.cd = 1.5; for (const d of L.plaza) d.shake = false;
    } yield;
  }
  this.queue.length = 0; for (const d of L.plaza) d.shut = 1; this.goal('Finish them off'); yield* this.clear();
  // The portrait.
  g.sound.music(false); this.goal('Go to the hall'); while (!g.players.some((p) => !p.down && Math.hypot(p.x - HALL.x, p.z + 6.5) < 4)) { g.guide = { x: HALL.x, z: -6 }; yield; } g.guide = null; this.goal(null); for (const p of g.players) if (p.down) g.stand(p, 3);
  const berry = this.person(CAST.elder, HALL.x - 4.2, HALL.z + 1.4, { ghost: true, tough: true }), flower = this.person(CAST.flower, HALL.x + 4.4, HALL.z + 1.4, { ghost: true, tough: true }); for (const f of [berry, flower]) f.face = this.lead(); g.send(watch, [{ x: HALL.x - 1.4, z: HALL.z + 1.6 }], 2.6); watch.onArrive = () => { watch.face = { x: HALL.x, z: HALL.z - 4 }; }; this.focus = { x: HALL.x, z: HALL.z - 1, d: 13, a: 0.2, y: 2 }; yield* this.wait(2.2);
  this.tell('Constance Worry', 'These are the five knights who started your Order. Why has somebody scratched the middle one\'s face off?', watch);
  this.tell('Elder Berry', 'Cleaning accident.', berry); this.tell('Constance Worry', 'That was done with a knife. Forty or fifty times.', watch); this.tell('Elder Flower', 'It was a very stubborn stain.', flower); yield* this.talk();
  this.tell('Constance Worry', 'The rats came in crates with your seal on them. Who sent those crates?', watch); this.tell('Elder Flower', 'Bakers. It is always bakers.', flower); this.tell('Constance Worry', 'The bakers have been eaten.', watch); this.tell('Elder Berry', 'Then they are hiding something.', berry); yield* this.talk(); yield* this.wait(0.8); watch.face = this.lead();
  this.tell('Constance Worry', 'I took this delivery note off a crate. The rest of them went up to the castle. And one of these two signed for them.', watch); yield* this.talk(); g.sound.play('bossroar', { vol: 0.35, rate: 0.45 }); g.shake = 0.5; yield* this.wait(1.6); this.tell('Elder Berry', '...He promised he would only send a few.', berry); yield* this.talk(); yield* this.wait(1.4);
}

export const chapter2 = {
  id: 'city', title: 'Chapter two', place: 'The City', make: (gore) => new City(gore), after: 'Next is the castle, where the rest of the crates went.', lost: 'The city has won this round.',
  stretches: [{ x: -4, run: streets }, { x: 46, run: drains }, { x: 86, run: cheese }, { x: BLOCK + 6, run: hall }],
  props(scene) {
    const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: 0.8, ...o }), hat = new THREE.Group(), chain = new THREE.Group(), add = (g, geo, m, x, y, z, rx = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.x = rx; o.castShadow = true; g.add(o); }, red = mat('#7a1220'), gold = mat('#d1a23a', { metalness: 0.6, roughness: 0.35 });
    add(hat, new THREE.CylinderGeometry(0.42, 0.46, 0.08, 12), red, 0, 0, 0); add(hat, new THREE.SphereGeometry(0.34, 10, 6).scale(1, 0.65, 1), red, 0, 0.12, 0); add(hat, new THREE.TorusGeometry(0.33, 0.04, 5, 12), gold, 0, 0.07, 0, Math.PI / 2); add(hat, new THREE.ConeGeometry(0.07, 0.7, 5), mat('#efe6d0'), 0.24, 0.38, -0.1, -0.5);
    for (let i = 0; i < 9; i++) { const a = -1.3 + i * 0.325; add(chain, new THREE.TorusGeometry(0.09, 0.03, 4, 8), gold, Math.sin(a) * 0.5, 0.25 - Math.cos(a) * 0.42, Math.cos(a) * 0.12, i % 2); } add(chain, new THREE.CylinderGeometry(0.17, 0.17, 0.05, 10), gold, 0, -0.32, 0.14, Math.PI / 2); scene.add(hat, chain); return { hat, chain };
  },
  setup(story, k) { story.level.set({ homes: k > 0, shut: k > 1, blown: k > 2 }); },
  tick(story) {
    const b = story.game.boss, { hat, chain } = story.props; if (!b) return; hat.visible = chain.visible = !b.away; const s = b.scale, fx = Math.sin(b.yaw), fz = Math.cos(b.yaw), bob = Math.sin(story.game.time * 9) * 0.03;
    hat.position.set(b.x + fx * 0.44 * s, b.y + (0.62 + bob) * s, b.z + fz * 0.44 * s); hat.rotation.set(0.15, b.yaw, bob * 2, 'YXZ'); hat.scale.setScalar(s * 0.62); chain.position.set(b.x + fx * 0.42 * s, b.y + 0.38 * s, b.z + fz * 0.42 * s); chain.rotation.set(0.2, b.yaw, 0, 'YXZ'); chain.scale.setScalar(s * 0.75);
  },
};
