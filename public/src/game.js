// The rules: knights, rats, townspeople, waves, pickups, and who hits whom.
import * as THREE from 'three';
import { rand, pick, clamp, damp, turn, wrap } from './util.js';
import { Knight, ROSTER } from './knight.js';
import { place } from './lobby.js';
import { Folk, nextName } from './folk.js';
import { Moves } from './moves.js';
import { Ranks, Gear } from './ranks.js';
import { Cats } from './cats.js';
import { Powers, loot, makeModels, nextGift } from './powers.js';

// hp and damage are in hearts and light sword hits.
export const RATS = {
  baby: { hp: 1, speed: 4.7, r: 0.26, range: 2.1, wind: 0.28, dmg: 0.5, size: 0.5, mid: 0.2, cost: 0.5, turn: 9 },
  rat: { hp: 2, speed: 3.9, r: 0.42, range: 2.3, wind: 0.42, dmg: 1, size: 1, mid: 0.4, cost: 1, turn: 7 },
  spikey: { hp: 4, speed: 3.3, r: 0.46, range: 3.4, wind: 0.5, dmg: 1.5, size: 1.15, mid: 0.4, cost: 2, turn: 6 },
  monster: { hp: 14, speed: 2.3, r: 0.75, range: 2.7, wind: 0.85, dmg: 1.5, size: 2, mid: 0.6, cost: 6, turn: 3.5 },
  // Rats with a job (ranks.js). look: the kind of rat they are drawn as.
  powder: { hp: 2, speed: 4.4, r: 0.42, range: 2.4, wind: 0.95, dmg: 1, size: 1, mid: 0.4, cost: 2, turn: 8, look: 'rat', scale: 1.1, wears: 'keg', hue: [1.25, 0.85, 0.6], bomb: true },
  spitter: { hp: 3, speed: 3, r: 0.44, range: 9, wind: 0.85, dmg: 1, size: 1.1, mid: 0.4, cost: 2, turn: 6, look: 'rat', scale: 1.12, wears: 'sac', hue: [1.25, 1.2, 0.5], spit: true },
  captain: { hp: 9, speed: 3.3, r: 0.46, range: 2.8, wind: 0.5, dmg: 1.5, size: 1.4, mid: 0.4, cost: 4, turn: 6, look: 'spikey', scale: 1.35, wears: 'flag', hue: [1.3, 0.7, 0.7] },
};
const BOSSES = ['Fat Morris', 'The Duchess of Drains', 'Gristle', 'Big Cheese', 'Old Nibbles, Eater of Priests'];
const JOKES = ['Mind the bits.', 'The mop budget has been exceeded.', 'Someone fetch a bigger shovel.', 'The butcher called. He is impressed.', 'That was somebody\'s mother. A rat\'s, but still.', 'Your armour will need soaking.', 'The crows send their thanks.', 'Local cat resigns in shame.', 'Tonight\'s special: stew.', 'Please do not lick the fountain.'];
// Kills needed, what to say, and how many knights it takes.
const TIPS = [[4, 'Hold attack, then let go, for a power attack.'], [12, 'Hold block to stop a bite. Block at the last moment to stun the biter.'], [22, 'Dodge, then attack: a Skewer goes through the lot of them.'], [36, 'Attack, attack, spin: Punt. Aim for other rats.'], [52, 'Attack three times, then spin: Meat Grinder.'], [70, 'Block, then attack: Bonk. Good for helmets.'], [90, 'Two knights spin side by side: Rat Smoothie.', 2], [115, 'Hit a rat your friend has punted: Rat Tennis.', 2], [140, 'Two full power attacks at once: Thunderclap.', 2]];
const MAX_HP = 6, MAX_ALIVE = 110;
const FULL = 0.8, RED = new THREE.Color(0xff2a12); // seconds to a full power attack
const ARC = { A: 1.1, B: 1.1, C: 1.35 };
const PLAIN = [1, 1, 1], FROZEN = [2.2, 4.4, 7.5], BURNING = [1.5, 0.6, 0.3];

export class Game {
  constructor(ctx) {
    Object.assign(this, ctx); // scene, hordes, gore, sound, hud, camera
    this.players = []; this.rats = []; this.corpses = []; this.pickups = []; this.kegs = []; this.queue = []; this.booms = []; this.bolts = []; this.folk = []; this.crowd = []; this.saved = this.lost = 0; this.kills = 0; this.heat = 0; this.view = { x: 0, d: 25 };
    this.shake = 0; this.stop = 0; this.wave = 0; this.phase = 'idle'; this.timer = 0; this.combo = 0; this.comboT = 0; this.best = 0;
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.v = new THREE.Vector3(); this.s = new THREE.Vector3(); this.e = new THREE.Euler(0, 0, 0, 'YXZ');
    this.makeMeshes(); this.gear = new Gear(this.scene, this.gore); this.clearMayhem();
  }
  makeMeshes() {
    const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: 0.8, ...o });
    const group = (...parts) => { const g = new THREE.Group(); for (const [geo, mat, x, y, z, rx = 0, rz = 0] of parts) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); m.castShadow = true; g.add(m); } return g; };
    const wedge = new THREE.CylinderGeometry(0.42, 0.42, 0.3, 8, 1, false, 0, 1.3), yellow = std(0xf2b51d, { emissive: 0x4a3000 });
    this.models = {
      keg: group([new THREE.CylinderGeometry(0.36, 0.36, 0.95, 10), std(0x6b2418), 0, 0.48, 0], [new THREE.CylinderGeometry(0.385, 0.385, 0.08, 10), std(0x222226), 0, 0.2, 0], [new THREE.CylinderGeometry(0.385, 0.385, 0.08, 10), std(0x222226), 0, 0.76, 0], [new THREE.BoxGeometry(0.3, 0.3, 0.05), std(0xe8dcb5), 0, 0.48, 0.35], [new THREE.CylinderGeometry(0.02, 0.02, 0.25, 5), std(0xd8c9a0, { emissive: 0xff5500 }), 0, 1.05, 0, 0, 0.3]),
      cheese: group([wedge, yellow, 0, 0.15, -0.2], [new THREE.SphereGeometry(0.06, 7, 6), std(0xb07a08), 0.12, 0.31, 0], [new THREE.SphereGeometry(0.05, 7, 6), std(0xb07a08), 0.22, 0.31, -0.02]),
      leg: group([new THREE.SphereGeometry(0.17, 8, 6), std(0x9a5a24, { emissive: 0x241000 }), 0, 0.32, 0], [new THREE.CylinderGeometry(0.035, 0.045, 0.3, 6), std(0xe8dcc0), 0, 0.12, 0], [new THREE.SphereGeometry(0.06, 6, 5), std(0xe8dcc0), 0, 0, 0]),
      ale: group([new THREE.CylinderGeometry(0.17, 0.2, 0.4, 9), std(0x7a5530, { emissive: 0x201000 }), 0, 0.2, 0], [new THREE.IcosahedronGeometry(0.17, 0), std(0xfff4d8, { emissive: 0x443c28 }), 0, 0.43, 0], [new THREE.TorusGeometry(0.12, 0.03, 5, 9), std(0x3b2817), 0.22, 0.22, 0]),
      bow: group([new THREE.BoxGeometry(0.1, 0.1, 0.85), std(0x6b4a2a, { emissive: 0x1a0e04 }), 0, 0.3, 0], [new THREE.BoxGeometry(0.42, 0.06, 0.08), std(0x8b9099, { metalness: 0.5, emissive: 0x1a222c }), 0.2, 0.34, 0.3, 0, 0], [new THREE.BoxGeometry(0.42, 0.06, 0.08), std(0x8b9099, { metalness: 0.5, emissive: 0x1a222c }), -0.2, 0.34, 0.3, 0, 0], [new THREE.CylinderGeometry(0.02, 0.02, 0.8, 5), std(0xe8dcc0, { emissive: 0x443c28 }), 0, 0.38, 0.08, Math.PI / 2]),
      bolt: group([new THREE.CylinderGeometry(0.025, 0.025, 0.8, 5), std(0xc9a56a, { emissive: 0x3a2a10 }), 0, 0, 0, Math.PI / 2], [new THREE.ConeGeometry(0.06, 0.2, 5), std(0xdfe4ea, { emissive: 0x445566 }), 0, 0, 0.48, Math.PI / 2], [new THREE.BoxGeometry(0.16, 0.01, 0.18), std(0xb01818, { emissive: 0x400606 }), 0, 0, -0.34], [new THREE.BoxGeometry(0.01, 0.16, 0.18), std(0xb01818, { emissive: 0x400606 }), 0, 0, -0.34]),
      sword: group([new THREE.BoxGeometry(0.16, 1, 0.05), std(0xcfd6e0, { metalness: 0.6, roughness: 0.3, emissive: 0x223344 }), 0, 0.75, 0, 0, 0.3], [new THREE.BoxGeometry(0.5, 0.08, 0.1), std(0xc79a3a), 0.15, 0.25, 0, 0, 0.3]),
      ...makeModels(group, std),
    };
    this.arcGeo = [ARC.A, ARC.B, ARC.C, Math.PI].map((a) => new THREE.RingGeometry(0.75, 1, 28, 3, Math.PI / 2 - a, a * 2).rotateX(-Math.PI / 2).rotateY(Math.PI));
    this.slashes = []; this.rings = [];
    this.ringGeo = new THREE.RingGeometry(0.88, 1, 40).rotateX(-Math.PI / 2); this.discGeo = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2);
    this.flashLight = new THREE.PointLight(0xffa040, 0, 26, 1.5); this.flashLight.position.y = 2.5; this.scene.add(this.flashLight);
  }

  // ---------- players ----------
  addPlayer(input, want) {
    const i = [want, ...ROSTER.keys()].find((n) => n >= 0 && n < ROSTER.length && !this.players.some((p) => p.i === n)); if (i === undefined) return null;
    const knight = new Knight(i, this.scene), ring = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color: knight.info.css, transparent: true, opacity: 0.75, depthWrite: false })); ring.position.y = 0.03; ring.renderOrder = 2; this.scene.add(ring);
    const p = { i, n: this.joined = (this.joined || 0) + 1, input, knight, ring, info: knight.info, ...this.spot(i), vx: 0, vz: 0, yaw: 0, kbx: 0, kbz: 0, stats: { saved: 0, kills: 0, hurt: 0, revives: 0, downs: 0, cheese: 0, latched: 0, moves: 0 } };
    this.freshen(p); this.players.push(p); this.players.sort((a, b) => a.i - b.i); this.hud.roster(this.players); return p;
  }
  // The next knight along that no person is using. Bots give theirs up. If people hold them all, two of them trade.
  choose(p, step) {
    const by = (n) => this.players.find((q) => q.i === n), N = ROSTER.length, ring = Array.from({ length: N - 1 }, (_, k) => (((p.i + step * (k + 1)) % N) + N) % N), i = ring.find((n) => !by(n) || by(n).input.kind === 'bot') ?? ring[0], other = by(i), was = p.i;
    this.become(p, i); if (other) this.become(other, was); this.players.sort((a, b) => a.i - b.i); this.hud.roster(this.players); return other;
  }
  become(p, i) {
    const old = p.knight, k = p.knight = new Knight(i, this.scene); p.i = i; p.info = k.info; p.ring.material.color.set(k.info.css); k.blood.value = old.blood.value; old.remove(); if (p.down) k.play('Death01', { once: true, fade: 0 }); this.poseKnight(p, 0);
  }
  // Where knight i stands: in line at the start, or beside a friend if the fight is on.
  spot(i) { const q = this.phase !== 'idle' && this.players.find((p) => !p.dead); if (q) return { x: q.x + rand(-1, 1), z: q.z + rand(0.5, 1) }; const s = this.level.start; return { x: s.x + place(i), z: s.z }; }
  setLevel(level) { this.clearField(); this.level = level; }
  removePlayer(p) { this.unlatch(p); p.knight.remove(); p.ring.removeFromParent(); for (const o of Object.values(p.aura || {})) { o.material.dispose(); o.removeFromParent(); } this.players = this.players.filter((q) => q !== p); this.hud.roster(this.players); if (this.phase !== 'idle') this.checkOver(); }
  freshen(p) { Object.assign(p, { hp: MAX_HP, maxHp: MAX_HP, down: false, dead: false, bleed: 0, revive: 0, act: null, combo: 0, comboT: 0, heavyCd: 0, dodgeCd: 0, guard: 1, block: false, blockT: 0, spent: false, charge: 0, queue: 0, inv: 1.5, latched: 0, fast: 0, big: 0, bow: 0, feet: 0, step: 0, stag: 0, hq: 0, shoved: 0, lowered: 0, rolled: 0, fire: 0, reek: 0, armour: 0, landed: false, spunAt: undefined, clapAt: undefined }); p.knight.play('Sword_Idle'); p.knight.blood.value = 0; }

  reset() { this.clearField(); this.gore.reset(); this.wave = this.heat = 0; this.combo = this.best = this.kills = this.saved = this.lost = 0; for (const p of this.players) for (const k in p.stats) p.stats[k] = 0; }
  start() {
    this.reset(); this.story = null; this.prepareCrowd(4); this.lineUp(this.level.start, Math.PI);
    this.phase = 'rest'; this.timer = 2.5; this.hud.banner('The Square', 'Hold it. Hose it down later.');
  }
  lineUp({ x, z }, yaw) { this.players.forEach((p, n) => { p.x = x + (n - (this.players.length - 1) / 2) * 2; p.z = z; p.yaw = yaw; p.vx = p.vz = p.kbx = p.kbz = 0; this.freshen(p); }); }
  clearField() { this.clearMayhem(); for (const f of [...this.folk]) this.dismiss(f); this.guide = null; for (const o of [...this.pickups, ...this.kegs]) o.mesh.removeFromParent(); for (const l of [this.slashes, this.rings, this.bolts]) { l.forEach((o) => o.mesh.removeFromParent()); l.length = 0; } this.rats.length = this.corpses.length = this.pickups.length = this.kegs.length = this.queue.length = this.booms.length = 0; this.boss = null; this.hud.boss(null); }

  updatePlayer(p, dt, rdt) {
    const inp = p.input.poll(dt, this, p); p.out = inp;
    if (inp.gone) { p.lost = (p.lost || 0) + dt; if (p.lost > (p.input.patience || 6)) { this.removePlayer(p); return; } } else p.lost = 0;
    for (const k of ['heavyCd', 'dodgeCd', 'inv', 'fast', 'big', 'stag', 'comboT', 'feet', 'queue', 'hq', 'shoved', 'lowered', 'rolled', 'fire', 'reek']) p[k] = Math.max(0, p[k] - dt);
    const K = p.knight;
    if (p.down) { this.updateDown(p, dt); this.poseKnight(p, dt); return; }
    // Movement is in screen directions: the camera never turns.
    let mx = inp.mx, mz = inp.mz; const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; }
    if (p.input.kind === 'bot' && (mx || mz)) [mx, mz] = this.steer(p, mx, mz, 0.4, p.i % 4 - 1.5);
    if (p.fast > 0) { const w = Math.sin(this.time * 5) * 0.25; [mx, mz] = [mx - mz * w, mz + mx * w]; } // it is strong ale
    if (inp.mouseAim) { const a = this.mouseGround(); if (a) inp.aim = Math.atan2(a.x - p.x, a.z - p.z); }
    // A press swings at once. Keep holding and the next blow is charged, and lands when you let go.
    const mash = p.input.kind === 'bot' && !inp.charge; if (inp.attack && (mash || !p.held)) p.queue = 0.35; p.held = inp.attack; if (inp.heavy && !p.hHeld) p.hq = 0.5; p.hHeld = inp.heavy; const free = !p.act && p.stag <= 0, was = p.charge;
    const block = !!inp.block && free && !p.spent; if (block && !p.block) p.queue = 0; else if (p.block && !block) p.lowered = 0.3; p.blockT = block && p.block ? p.blockT + dt : 0; p.block = block; if (!block) p.guard = Math.min(1, p.guard + dt * 0.4); if (p.spent && p.guard > 0.5) p.spent = false;
    if (inp.dodge && p.dodgeCd <= 0 && (!p.act || p.act.t > 0.12)) this.dodge(p, mx, mz);
    else if (this.finisher(p, inp)) { /* a combination: see moves.js */ }
    else if ((inp.heavy || p.hq > 0) && p.heavyCd <= 0 && free) { p.hq = 0; this.swing(p, 'H', inp); }
    else if (block) p.charge = 0;
    else if (free && p.charge > 0 && !inp.attack) { if (p.charge > 0.3) this.swing(p, 'P', inp); p.charge = 0; }
    else if (free && p.queue > 0 && !p.charge) { p.queue = 0; if (!(p.comboT > 0)) { p.combo = 0; p.landed = false; } this.swing(p, 'ABC'[p.combo % 3], inp); }
    else if (free && inp.attack && !mash) { p.charge = Math.min(FULL, p.charge + dt); if (p.charge === FULL && was < FULL) { this.sound.tone(520, 1040, 0.16, 0.12, 'triangle'); p.input.rumble(0.5, 90); } }
    if (p.act) { p.charge = 0; p.block = false; }
    let speed = 5.4 * (p.fast > 0 ? 1.45 : 1) * Math.max(0.45, 1 - p.latched * 0.14) * (p.block ? 0.42 : p.charge > 0.12 ? 0.5 : 1), k = 14;
    const a = p.act;
    if (a) {
      a.t += dt;
      if (a.kind === 'dodge') { p.vx = a.dx * 10.5 * (1 - a.t / a.dur * 0.55); p.vz = a.dz * 10.5 * (1 - a.t / a.dur * 0.55); }
      else { speed *= a.pace ?? (a.kind === 'H' ? 0.75 : 0.42); if (a.run) a.run(dt); else if (!a.done && a.t >= a.hit) { a.done = true; this.strike(p, a); } }
      if (a.t >= a.dur && p.act === a) { p.act = null; if (a.kind === 'dodge') p.rolled = 0.25; if ('ABC'.includes(a.kind)) { p.combo++; p.comboT = 0.45; } }
    }
    if (!a || (a.kind !== 'dodge' && !a.dash)) { const s = p.stag > 0 ? 0.2 : 1; p.vx = damp(p.vx, mx * speed * s, k, dt); p.vz = damp(p.vz, mz * speed * s, k, dt); }
    p.kbx = damp(p.kbx, 0, 7, dt); p.kbz = damp(p.kbz, 0, 7, dt);
    p.x += (p.vx + p.kbx) * dt; p.z += (p.vz + p.kbz) * dt; this.collide(p, 0.38, true, true); this.leash(p);
    for (const q of this.players) if (q !== p && !q.down) { const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz); if (d < 0.75 && d > 0.001) { p.x += dx / d * (0.75 - d) * 0.5; p.z += dz / d * (0.75 - d) * 0.5; } }
    const moving = Math.hypot(p.vx, p.vz);
    if (a && a.kind !== 'dodge') p.yaw = turn(p.yaw, a.yaw, 30, dt); else if (p.block) p.yaw = turn(p.yaw, inp.aim ?? this.threat(p) ?? (moving > 0.6 ? Math.atan2(p.vx, p.vz) : p.yaw), 26, dt); else if (p.charge > 0.12 && inp.aim != null) p.yaw = turn(p.yaw, inp.aim, 20, dt); else if (moving > 0.6) p.yaw = turn(p.yaw, Math.atan2(p.vx, p.vz), 16, dt);
    if (!a) { if (p.stag > 0) K.play('Hit_Chest', { once: true, speed: 1 }); else if (p.block) K.stance('block', moving > 0.5); else if (p.charge > 0.12) K.stance('charge', moving > 0.5); else if (moving > 1) K.play(p.fast > 0 ? 'Sprint_Loop' : 'Jog_Fwd_Loop', { speed: clamp(moving / 4.4, 0.6, 1.6) }); else K.play('Sword_Idle', { fade: 0.18 }); }
    // Bloody footprints.
    if (this.gore.ground.wet(p.x, p.z) > 0.7) p.feet = 3;
    p.step += moving * dt; if (p.step > 0.75) { p.step = 0; p.side = -(p.side || 1); if (p.feet > 0 && !(a?.kind === 'dodge')) this.gore.foot(p.x + Math.cos(p.yaw) * 0.12 * p.side, p.z - Math.sin(p.yaw) * 0.12 * p.side, p.yaw, p.feet * 0.25); }
    for (const c of this.pickups) if (Math.hypot(c.x - p.x, c.z - p.z) < 1) this.take(p, c);
    this.poseKnight(p, dt); void rdt;
  }
  // One screen for everyone: nobody may walk so far that a friend would fall off the edge.
  leash(p) { const xs = this.players.filter((q) => q !== p && !q.dead).map((q) => q.x); if (xs.length) p.x = clamp(p.x, Math.max(...xs) - 23, Math.max(Math.max(...xs) - 23, Math.min(...xs) + 23)); }
  poseKnight(p, dt) {
    const K = p.knight; K.root.position.set(p.x, 0, p.z); let yaw = p.yaw; const a = p.act;
    if (a?.kind === 'H') yaw += clamp((a.t - 0.1) / 0.5, 0, 1) * Math.PI * 4; if (a?.whirl) yaw += clamp(a.t / a.dur, 0, 1) * Math.PI * 2 * a.whirl;
    K.root.rotation.y = yaw; const s = p.big > 0 ? 1.95 : 1; K.sword.scale.setScalar(damp(K.sword.scale.x, s, 8, dt)); K.wield(p.bow > 0 && !p.down && a?.kind !== 'H' && !a?.run); K.cape.rotation.x += (clamp(Math.hypot(p.vx, p.vz) * 0.1, 0, 0.7) + Math.sin(this.time * 9 + p.i) * 0.05 - (p.capeX || 0)) * 0.2; p.capeX = damp(p.capeX || 0, clamp(Math.hypot(p.vx, p.vz) * 0.1, 0, 0.7), 8, dt);
    K.who.value = this.phase === 'idle' ? 1 : -8; K.root.visible = true; K.pale.value = p.inv > 0 && !p.down && !a && Math.sin(this.time * 38) > 0.3 ? 1 : 0; if (!p.down) K.blood.value = damp(K.blood.value, 0, 0.17, dt); K.update(dt); // blood runs off in a few seconds
    this.aura(p); p.ring.position.set(p.x, 0.035, p.z); const r = p.down ? 1.9 : 0.62; p.ring.scale.setScalar(damp(p.ring.scale.x, r, 10, dt)); p.ring.material.opacity = p.down ? 0.45 + Math.sin(this.time * 8) * 0.3 : 0.75; p.ring.visible = !p.dead;
  }
  // What a friend across the room needs to see: how much block is left, and whether the big one is ready.
  aura(p) {
    const add = (geo) => { const o = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); this.scene.add(o); return o; }, A = p.aura ??= { arc: add(this.arcGeo[0]), glow: add(this.discGeo) }, up = !p.down && p.block, k = p.down ? 0 : p.charge / FULL;
    A.arc.visible = up; if (up) { A.arc.position.set(p.x, 0.8, p.z); A.arc.rotation.y = p.yaw; A.arc.scale.setScalar(1.15 + (p.clash = Math.max(0, (p.clash || 0) - 0.06)) * 0.5); A.arc.material.color.set(p.info.css).lerp(RED, 1 - p.guard); A.arc.material.opacity = 0.35 + p.clash * 0.6; }
    A.glow.visible = k > 0.15; if (A.glow.visible) { A.glow.position.set(p.x, 0.05, p.z); A.glow.material.color.set(k >= 1 ? '#fff2c0' : p.info.css); A.glow.scale.setScalar(k >= 1 ? 1.15 + Math.sin(this.time * 22) * 0.1 : 1.9 - k * 0.9); A.glow.material.opacity = k >= 1 ? 0.75 : k * 0.4; }
  }
  // Which way to hold the shield: at whatever is about to bite, or else the nearest rat.
  threat(p) { let b = null, bs = 6; for (const r of this.rats) { if (r.away || r.state === 'latched') continue; const s = Math.hypot(r.x - p.x, r.z - p.z) - ((r.state === 'windup' || r.state === 'lunge') && r.tgt === p ? 3 : 0); if (s < bs) { bs = s; b = r; } } return b && Math.atan2(b.x - p.x, b.z - p.z); }
  // dx, dz is the way the blow pushes. Returns 'parry' if the block went up just in time, 'block' if it only held, or null.
  fend(p, dmg, dx, dz, force) {
    if (!p.block || Math.abs(wrap(Math.atan2(-dx, -dz) - p.yaw)) > 1.9) return null;
    const parry = p.blockT < 0.22; p.clash = 1; if (!parry) p.guard -= dmg * 0.2 + (force > 10 ? 0.12 : 0); p.kbx += dx * force * (parry ? 0.1 : 0.45); p.kbz += dz * force * (parry ? 0.1 : 0.45);
    this.sound.clang(p.x, parry); this.shake = Math.min(1, this.shake + (parry ? 0.25 : 0.12)); p.input.rumble(parry ? 0.9 : 0.45, parry ? 140 : 80); if (parry) { this.stop = Math.max(this.stop, 0.09); this.ring(p.x + Math.sin(p.yaw) * 0.8, p.z + Math.cos(p.yaw) * 0.8, 1.3, 0.16, 0xffffff); }
    if (p.guard <= 0) { p.guard = 0; p.spent = true; p.block = false; p.stag = 0.8; p.knight.play('Hit_Chest', { once: true, restart: true, fade: 0.04 }); this.hud.toast(`${p.info.name} cannot hold it any longer!`, p.info.css); }
    return parry ? 'parry' : 'block';
  }
  // A rat that has just bitten a shield.
  bounce(r, p, how) {
    const dx = r.x - p.x, dz = r.z - p.z, d = Math.hypot(dx, dz) || 1, big = r.type === 'monster'; r.did = true; r.vx = r.vz = r.vy = 0; r.t = 0; r.y = 0;
    if (big) { r.state = 'recover'; r.t = how === 'parry' ? -1.4 : -0.3; return; } r.state = 'stagger'; r.at = 0; r.stagT = how === 'parry' ? 1.5 : 0.6; r.kx = dx / d * 8; r.kz = dz / d * 8;
  }
  dodge(p, mx, mz) {
    const l = Math.hypot(mx, mz); const dx = l > 0.2 ? mx / l : Math.sin(p.yaw), dz = l > 0.2 ? mz / l : Math.cos(p.yaw);
    p.act = { kind: 'dodge', t: 0, dur: 0.52, dx, dz }; p.dodgeCd = 0.95; p.queue = p.rolled = 0; p.inv = Math.max(p.inv, 0.42); p.yaw = Math.atan2(dx, dz); p.knight.play('Roll', { once: true, speed: 2.5, fade: 0.05, restart: true }); this.sound.play('miss', { vol: 0.35, rate: 0.7, x: p.x });
    if (p.latched) { this.unlatch(p, true); this.sound.play('squeak', { x: p.x }); }
  }
  unlatch(p, fling) { for (const r of this.rats) if (r.state === 'latched' && r.host === p) { r.state = 'thrown'; r.t = 0; const a = rand(6.283), f = fling ? 8 : 3; r.kx = Math.cos(a) * f; r.kz = Math.sin(a) * f; r.y = 1; r.vy = 4; } p.latched = 0; }
  swing(p, kind, inp) {
    let yaw = inp.aim ?? (Math.hypot(inp.mx, inp.mz) > 0.25 ? Math.atan2(inp.mx, inp.mz) : p.yaw);
    const power = kind === 'P' ? clamp((p.charge - 0.3) / (FULL - 0.3), 0, 1) : 0;
    if (kind !== 'H' && p.bow > 0) { this.aimBow(p, inp, yaw, kind === 'P' ? 0.4 + power * 0.6 : 0); return; }
    // Gentle aim help: lean towards the nearest rat already roughly in front.
    if (kind !== 'H') { let b = null, bs = 1e9; for (const r of this.rats) { const d = Math.hypot(r.x - p.x, r.z - p.z), da = Math.abs(wrap(Math.atan2(r.x - p.x, r.z - p.z) - yaw)); if (d < 3.4 && da < (inp.aim == null ? 1.2 : 0.5) && d + da * 1.5 < bs) { bs = d + da * 1.5; b = r; } } if (b) yaw = Math.atan2(b.x - p.x, b.z - p.z); }
    const S = { A: ['Sword_Regular_A', 1.35, 0.32, 0.11], B: ['Sword_Regular_B', 1.5, 0.35, 0.13], C: ['Sword_Regular_C', 2.3, 0.56, 0.27], H: ['Sword_Regular_B', 0.9, 0.72, 0.2], P: ['Sword_Regular_C', 2.1, 0.5, 0.1] }[kind];
    p.act = { kind, yaw, power, t: 0, dur: S[2], hit: S[3] }; p.knight.swing(kind, S[0], S[1], p.act);
    if (kind === 'H') { p.heavyCd = 3; this.spun(p); } const push = kind === 'H' ? 0 : kind === 'P' ? 5 + power * 6 : 2.4; p.kbx += Math.sin(yaw) * push; p.kbz += Math.cos(yaw) * push;
  }
  // A crossbow bolt goes through up to three rats. Heavy attack is still the blade.
  aimBow(p, inp, yaw, power) {
    const loose = inp.aim == null ? 0.7 : 0.16; let b = null, bs = 1e9; const see = (o) => { const d = Math.hypot(o.x - p.x, o.z - p.z), da = Math.abs(wrap(Math.atan2(o.x - p.x, o.z - p.z) - yaw)), s = d * 0.12 + da * 5; if (d < 17 && (da < loose || d < 2) && s < bs) { bs = s; b = o; } };
    for (const r of this.rats) if (!r.away && r.state !== 'spawn') see(r); for (const o of this.level.breakables || []) if (!o.broken && !o.prop) see(o); if (b) yaw = Math.atan2(b.x - p.x, b.z - p.z);
    p.act = { kind: 'X', yaw, power, t: 0, dur: 0.36, hit: 0.07 }; p.knight.shoot();
  }
  shoot(p, a) {
    p.bow = Math.max(0, p.bow - (a.power ? 2 : 1)); const dx = Math.sin(a.yaw), dz = Math.cos(a.yaw), mesh = p.knight.ammo === 'spells' ? new THREE.Mesh(this.sparkGeo ??= new THREE.OctahedronGeometry(0.2).scale(0.8, 0.8, 2), this.sparkMat ??= new THREE.MeshBasicMaterial({ color: 0xc79bff })) : this.models.bolt.clone(); mesh.rotation.y = a.yaw; if (a.power) mesh.scale.multiplyScalar(1 + a.power); this.scene.add(mesh); this.bolts.push({ power: a.power, x: p.x + dx * 0.3, z: p.z + dz * 0.3, dx, dz, t: 0, mesh, p, hits: new Set() });
    p.kbx -= dx * 2; p.kbz -= dz * 2; this.shake = Math.min(1, this.shake + 0.12); this.sound.twang(p.x); p.input.rumble(0.5, 80); if (p.bow <= 0) this.hud.toast(`${p.info.name} is out of ${p.knight.ammo}`, p.info.css);
  }
  updateBolts(dt) {
    for (const b of this.bolts) {
      const step = 27 * dt, x0 = b.x, z0 = b.z; b.t += dt; b.x += b.dx * step; b.z += b.dz * step;
      const near = (o, r) => { const u = clamp((o.x - x0) * b.dx + (o.z - z0) * b.dz, 0, step); return Math.hypot(o.x - x0 - b.dx * u, o.z - z0 - b.dz * u) < r; };
      for (const r of [...this.rats]) if (!b.gone && !b.hits.has(r) && r.hp > 0 && !r.away && r.state !== 'spawn' && near(r, r.r + 0.3)) { b.hits.add(r); this.sound.play('flesh', { x: r.x }); this.hurtRat(r, (r.boss ? 3 : 4) * (1 + b.power * 1.5), b.dx, b.dz, 9 + b.power * 5, { p: b.p, how: b.power >= 1 ? 'power' : 'launch' }); if (b.p.fire > 0 && r.hp > 0) this.ignite(r, 3, b.p); if (b.hits.size >= (b.power ? 14 : 3) || r.boss) b.gone = true; }
      for (const k of this.kegs) if (!b.gone && near(k, 0.6)) { this.light(k, 0.1); b.gone = true; }
      for (const o of this.level.breakables || []) if (!b.gone && !o.broken && near(o, o.r)) { o.hit(2, this); b.gone = true; }
      for (const o of this.level.obstacles) if (!b.gone && !o.off && !o.isFolk && b.t > 0.05 && near(o, o.r * 0.8)) b.gone = true;
      b.mesh.position.set(b.x, 0.85, b.z); if (b.t > 0.8) b.gone = true; if (b.gone) b.mesh.removeFromParent();
    }
    this.bolts = this.bolts.filter((b) => !b.gone);
  }
  strike(p, a) {
    if (a.kind === 'X') { this.shoot(p, a); return; }
    const heavy = a.kind === 'H', P = a.kind === 'P', w = a.power, big = p.big > 0, reach = (P ? 2.6 + w * 0.9 : heavy ? 3 : a.kind === 'C' ? 2.7 : 2.35) * (big ? 1.55 : 1), arc = heavy ? Math.PI : ARC[a.kind], dmg = (P ? 3 + w * 4 : heavy ? 4 : a.kind === 'C' ? 2 : 1) * (big ? (P ? 2 : 3) : 1), force = P ? 8 + w * 6 : heavy ? 9 : a.kind === 'C' ? 8 : 4;
    this.slashFx(p, a, reach, heavy); let n = 0;
    for (const r of [...this.rats]) {
      if (r.hp <= 0 || r.away || r.state === 'spawn') continue;
      const dx = r.x - p.x, dz = r.z - p.z, d = Math.hypot(dx, dz) || 0.01; if (d > reach + r.r) continue;
      if (d > 0.7 && Math.abs(wrap(Math.atan2(dx, dz) - a.yaw)) > arc) continue;
      n++; this.hurtRat(r, dmg, dx / d, dz / d, force, { p, how: P && w >= 1 ? 'power' : heavy ? 'heavy' : P || a.kind === 'C' ? 'launch' : 'cut' });
    }
    for (const k of this.kegs) if (Math.hypot(k.x - p.x, k.z - p.z) < reach + 0.4 && Math.abs(wrap(Math.atan2(k.x - p.x, k.z - p.z) - a.yaw)) < arc) this.light(k);
    for (const b of this.level.breakables || []) if (!b.broken && Math.hypot(b.x - p.x, b.z - p.z) < reach + b.r && Math.abs(wrap(Math.atan2(b.x - p.x, b.z - p.z) - a.yaw)) < arc + 0.4) { n++; b.hit(dmg, this); }
    if (n) p.landed = true; if (p.fire > 0) this.breathe(p, a.yaw); if (P && w >= 1) this.clapped(p);
    if (P && w > 0.5) { const x = p.x + Math.sin(a.yaw) * 1.6, z = p.z + Math.cos(a.yaw) * 1.6; this.gore.kick(x, z, 2.6, 7); this.ring(x, z, 1.7, 0.18, 0xffe2a0); this.sound.play('step', { vol: 0.8, x }); this.shake = Math.min(1, this.shake + 0.15 + w * 0.2); if (n) this.stop = Math.max(this.stop, 0.05 + w * 0.04); }
    if (n) { this.sound.play('hit', { vol: 0.55, x: p.x }); this.shake = Math.min(1, this.shake + 0.08 + n * 0.02 + (heavy ? 0.2 : 0)); p.input.rumble(heavy ? 0.8 : 0.35, heavy ? 180 : 70); } else this.sound.play('miss', { vol: 0.4, rate: heavy ? 0.75 : 1, x: p.x });
  }
  slashFx(p, a, reach, heavy) {
    const g = this.arcGeo[heavy ? 3 : { A: 0, B: 1, C: 2, P: 2 }[a.kind]], mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: p.info.css, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    mesh.rotation.y = a.yaw; mesh.position.set(p.x, heavy ? 0.9 : 0.75 + rand(0.4), p.z); mesh.rotation.z = heavy ? 0 : rand(-0.25, 0.25); this.scene.add(mesh); this.slashes.push({ mesh, t: 0, reach, p });
  }
  hurtPlayer(p, dmg, dx, dz, force = 5) {
    if (p.down || p.inv > 0) return false; const held = this.fend(p, dmg, dx, dz, force); if (held) return held; p.charge = 0; p.block = false;
    if (p.armour > 0) { p.armour--; p.inv = 0.75; p.kbx += dx * force; p.kbz += dz * force; this.sound.clang(p.x, true); p.input.rumble(0.5, 90); if (!p.armour) this.hud.toast(`${p.info.name} has run out of breastplate`, p.info.css); return true; }
    p.hp -= dmg; p.stats.hurt += dmg; p.inv = 0.75; p.stag = 0.18; p.act = null; p.kbx += dx * force; p.kbz += dz * force; p.knight.flash.value = 1; p.knight.play('Hit_Chest', { once: true, restart: true, fade: 0.04 });
    this.gore.spray(p.x, 1.1, p.z, dx, dz, 12, 4); this.shake = Math.min(1, this.shake + 0.35); this.sound.play('hurt', { vol: 0.6, rate: 1 + (p.i % 4 - 1.5) * 0.08, x: p.x }); this.hud.hit(p); p.input.rumble(0.7, 160); this.combo = 0;
    if (p.hp <= 0) this.downPlayer(p); return true;
  }
  downPlayer(p) {
    this.unlatch(p); p.hp = 0; p.down = true; p.bleed = 22; p.revive = 0; p.act = null; p.stats.downs++; p.vx = p.vz = 0; p.knight.play('Death01', { once: true, speed: 1.6, restart: true }); this.gore.burst(p.x, 1, p.z, 40, 4); this.gore.pool(p.x, p.z, 2, 0.8); this.sound.play('fall', { x: p.x });
    if (this.players.length > 1) this.hud.toast(`${p.info.name} is down! Stand over them.`, p.info.css); this.checkOver();
  }
  updateDown(p, dt) {
    if (p.dead) return; p.bleed -= dt; if (Math.random() < dt * 2) this.gore.pool(p.x + rand(-0.5, 0.5), p.z + rand(-0.5, 0.5), rand(0.6, 1.4), 0.4);
    const helpers = this.players.filter((q) => !q.down && Math.hypot(q.x - p.x, q.z - p.z) < 1.9);
    p.revive = clamp(p.revive + (helpers.length ? dt * helpers.length / 2.4 : -dt * 0.4), 0, 1);
    if (p.revive >= 1) { this.stand(p, 3); helpers[0].stats.revives++; this.sound.ding(); this.hud.toast(`${p.info.name} is back. Smells worse.`, p.info.css); } else if (p.bleed <= 0) { p.dead = true; this.hud.toast(`${p.info.name} is dead. ${this.story ? 'Until the next checkpoint.' : 'Until the next wave.'}`, p.info.css); this.checkOver(); }
  }
  stand(p, hp) { p.down = p.dead = false; p.hp = hp; p.inv = 2; p.bleed = p.revive = 0; p.knight.play('LayToIdle', { once: true, speed: 2.2, restart: true }); p.act = { kind: 'up', yaw: p.yaw, t: 0, dur: 0.6, hit: 99 }; }
  checkOver() { if (['fight', 'rest', 'story'].includes(this.phase) && this.players.every((p) => p.down)) { if (this.story?.secondWind()) return; this.phase = 'over'; this.timer = 0; this.sound.music(false); this.sound.play('over', { vol: 0.7 }); this.onOver(); } }

  // ---------- rats ----------
  // place: { x, z } to climb out of a hole, or also { ix, iz } to run in from x, z. Left out, the level picks.
  spawn(type, boss, place) {
    const L = this.level, T = RATS[type]; place ??= !boss && type !== 'monster' && Math.random() < 0.35 ? pick(L.sewers) : pick(L.alleys);
    const r = { type, look: T.look || type, T, hue: T.hue, wears: T.wears, rank: 0, boss: !!boss, name: boss, scale: boss ? 1.85 : rand(0.92, 1.1) * (T.scale || 1), yaw: 0, y: 0, vy: 0, kx: 0, kz: 0, vx: 0, vz: 0, t: 0, anim: 'run', at: rand(), flash: 0, gore: 0, cd: rand(0.3, 1.2), id: Math.random(), tint: rand(0.8, 1.15) };
    r.r = T.r * r.scale; r.hp = r.max = boss ? 45 + 28 * this.players.length + this.heat * 3 : T.hp; r.speed = T.speed * rand(0.88, 1.12) * (1 + Math.min(this.heat, 20) * 0.012);
    if (place.ix === undefined) { const s = place; r.x = s.x + rand(-0.2, 0.2); r.z = s.z + rand(-0.2, 0.2); r.state = 'spawn'; r.y = -0.6; r.vy = rand(6, 8); r.yaw = rand(6.28); this.sound.play('scuttle', { vol: 0.3, x: r.x }); }
    else { const a = place; r.x = a.x + rand(-1, 1); r.z = a.z + rand(-1, 1); r.state = 'enter'; r.goal = { x: a.ix + rand(-1, 1), z: a.iz + rand(-1, 1) }; r.yaw = Math.atan2(r.goal.x - r.x, r.goal.z - r.z); }
    this.rats.push(r); if (boss) { this.boss = r; this.hud.boss(r); this.sound.play('bossroar', { vol: 0.8 }); } return r;
  }
  target(r) {
    if (r.after && !this.players.some((p) => !p.down && Math.hypot(p.x - r.x, p.z - r.z) < 3)) return r.after;
    let b = null, bd = 1e9; const see = (p, bonus) => { const d = Math.hypot(p.x - r.x, p.z - r.z) + (p === r.tgt ? -2 : 0) - bonus; if (d < bd) { bd = d; b = p; } };
    for (const p of this.players) if (!p.down) see(p, 0); for (const f of this.folk) if (f.prey && !f.down) see(f, r.hungry ? 4 : 1); return b; // townspeople are slower and taste of turnip
  }
  updateRats(dt) {
    this.morale();
    // Neighbour grid, so a horde of a hundred stays cheap.
    const grid = this.grid ??= new Map(); grid.clear(); const key = (x, z) => ((x + 40) | 0) * 100 + ((z + 40) | 0);
    for (const r of this.rats) { const k = key(r.x, r.z); let c = grid.get(k); if (!c) grid.set(k, c = []); c.push(r); }
    const attackers = new Map(); for (const r of this.rats) if (r.state === 'windup') attackers.set(r.tgt, (attackers.get(r.tgt) || 0) + 1);
    for (const r of this.rats) {
      const T = r.T; r.t += dt; r.flash = Math.max(0, r.flash - dt * 7); r.cd -= dt; r.kx = damp(r.kx, 0, 6, dt); r.kz = damp(r.kz, 0, 6, dt);
      if (!r.tgt || r.tgt.down || (r.tgt.isFolk && !r.tgt.prey) || Math.random() < dt * 1.5) r.tgt = this.target(r);
      const p = r.tgt, dx = p ? p.x - r.x : 0, dz = p ? p.z - r.z : 0, d = Math.hypot(dx, dz) || 1;
      let wx = 0, wz = 0;
      if (r.away) continue; if (r.ball) { this.fly(r, dt); continue; } if (this.afflict(r, dt)) continue;
      if (r.state === 'latched') { this.ride(r, dt); continue; }
      if (r.state === 'spawn' || r.state === 'thrown') { r.vy -= 20 * dt; r.y += r.vy * dt; if (r.y <= 0 && r.vy < 0) { r.y = 0; r.vy = 0; r.state = 'chase'; r.t = 0; } if (r.state === 'spawn') { r.vx = Math.sin(r.yaw) * 3; r.vz = Math.cos(r.yaw) * 3; r.x += r.vx * dt; r.z += r.vz * dt; } }
      else if (r.state === 'stagger') { r.anim = 'hit'; r.at += dt * 3.4; if (r.t > r.stagT) { r.state = 'chase'; r.t = 0; } }
      else if (r.state === 'windup') {
        r.anim = 'attack'; r.at = Math.min(0.42, r.t / r.wind * 0.42); r.yaw = turn(r.yaw, Math.atan2(dx, dz), 4, dt);
        if (r.t > r.wind && T.bomb) { this.blow(r); continue; } if (r.t > r.wind && T.spit) { this.spit(r); r.state = 'recover'; r.t = 0; r.cd = rand(2.2, 3.6); } else if (r.t > r.wind) { r.state = 'lunge'; r.t = 0; r.did = false; const big = r.type === 'monster', s = r.charge ? 12 : big ? 4 : r.type === 'spikey' ? 11 : 9; r.vx = Math.sin(r.yaw) * s; r.vz = Math.cos(r.yaw) * s; r.vy = big ? 0 : 3.4; this.sound.play('claw', { vol: 0.3, x: r.x }); }
      } else if (r.state === 'lunge') this.lunge(r, dt);
      else if (r.state === 'recover') { r.anim = 'idle'; r.at += dt; if (r.t > (r.type === 'monster' ? 0.9 : 0.4)) { r.state = 'chase'; r.t = 0; } }
      else {
        const g = r.state === 'enter' ? r.goal : null, gx = g ? g.x - r.x : dx, gz = g ? g.z - r.z : dz, gd = Math.hypot(gx, gz) || 1;
        if (g && gd < 1) { r.state = 'chase'; r.t = 0; }
        if (p || g) { const sway = Math.sin(this.time * 2 + r.id * 40) * 0.35 * Math.min(1, gd / 5); wx = gx / gd - gz / gd * sway; wz = gz / gd + gx / gd * sway; }
        if (wx || wz) [wx, wz] = this.steer(r, wx, wz, r.r, r.id - 0.5);
        const range = T.range * (r.boss ? 1.5 : 1);
        if (r.state === 'chase' && p && r.cd <= 0) {
          if (r.boss && d > 5 && d < 13 && Math.random() < dt * 0.7) this.windup(r, 1.1, true);
          else if (d < range && (attackers.get(p) || 0) < 3) { attackers.set(p, (attackers.get(p) || 0) + 1); this.windup(r, T.wind); }
        }
        if (d < range * 0.6 && !g) { wx *= 0.15; wz *= 0.15; }
        r.anim = Math.hypot(r.vx, r.vz) > 0.5 ? 'run' : 'idle'; r.at += dt * (r.anim === 'run' ? Math.hypot(r.vx, r.vz) * 0.62 / (T.size > 1.5 ? r.scale * 1.3 : 1) : 0.4);
        if (Math.hypot(wx, wz) > 0.1) r.yaw = turn(r.yaw, Math.atan2(r.vx, r.vz), T.turn, dt);
      }
      if (r.state !== 'lunge' && r.state !== 'spawn') {
        const wl = Math.hypot(wx, wz), sp = r.speed * r.pace * Math.min(1, wl); r.vx = damp(r.vx, wl ? wx / wl * sp : 0, 8, dt); r.vz = damp(r.vz, wl ? wz / wl * sp : 0, 8, dt);
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const c = grid.get(key(r.x + i, r.z + j)); if (c) for (const q of c) { if (q === r || q.state === 'latched') continue; const ex = r.x - q.x, ez = r.z - q.z, ed = Math.hypot(ex, ez), m = (r.r + q.r) * 0.95; if (ed < m && ed > 0.001) { const push = (m - ed) * (q.r / (r.r + q.r)); r.x += ex / ed * push * Math.min(1, dt * 14); r.z += ez / ed * push * Math.min(1, dt * 14); } } }
        r.x += (r.vx + r.kx) * dt; r.z += (r.vz + r.kz) * dt;
      }
      this.collide(r, r.r, r.state !== 'enter' && r.state !== 'spawn'); if (Math.abs(r.x - this.view.x) > 45) r.hp = 0; // left behind
      if (r.boss) this.bossThink(r, dt);
      if (Math.random() < dt * 0.02) this.sound.play('squeak', { vol: 0.22, rate: r.type === 'monster' ? 0.55 : r.type === 'baby' ? 1.5 : 1, x: r.x });
    }
    this.rats = this.rats.filter((r) => r.hp > 0);
  }
  windup(r, wind, charge = false) { r.state = 'windup'; r.t = 0; r.wind = wind; r.at = 0; r.charge = charge; r.cd = rand(1, 2.2) + (r.lull || 0); r.flash = 0.35; if (r.T.bomb) { this.ring(r.x, r.z, 3.15, wind, 0xff7a18); this.sound.fizz?.(wind); } if (r.type === 'monster') { this.sound.play('roar', { vol: 0.35, rate: r.boss ? 0.7 : 1, x: r.x }); if (!charge) this.ring(r.x + Math.sin(r.yaw) * 1.3 * r.scale, r.z + Math.cos(r.yaw) * 1.3 * r.scale, 2 * r.scale, wind, 0xff3018); } }
  lunge(r, dt) {
    const big = r.type === 'monster', len = r.charge ? 1 : big ? 0.3 : 0.36; r.anim = r.charge ? 'run' : 'attack'; r.at = r.charge ? r.at + dt * 4 : 0.42 + r.t / len * 0.58; r.x += r.vx * dt; r.z += r.vz * dt; if (r.vy) { r.vy -= 19 * dt; r.y = Math.max(0, r.y + r.vy * dt); }
    if (!big || r.charge) for (const f of this.folk) if (!r.did && f.prey && !f.down && Math.hypot(f.x - r.x, f.z - r.z) < r.r + 0.6) { const l = Math.hypot(r.vx, r.vz) || 1; r.did = this.hurtFolk(f, r.T.dmg, r.vx / l, r.vz / l); }
    if (!big || r.charge) for (const p of this.players) {
      if (r.did || p.down || Math.hypot(p.x - r.x, p.z - r.z) > r.r + 0.55) continue;
      if (r.type === 'baby') { if (p.inv > 0 || p.act?.kind === 'dodge' || p.latched >= 4) continue; const l = Math.hypot(r.vx, r.vz) || 1, held = this.fend(p, 0.4, r.vx / l, r.vz / l, 3); if (held) { this.bounce(r, p, held); return; } r.state = 'latched'; r.host = p; r.slot = p.latched++; r.bite = 0.5; p.stats.latched++; this.sound.play('squeak', { rate: 1.6, x: r.x }); if (!this.toldLatch) { this.toldLatch = true; this.hud.toast('Something is on you! Dodge to shake it off.', p.info.css); } return; }
      const l = Math.hypot(r.vx, r.vz) || 1; r.did = this.hurtPlayer(p, r.T.dmg, r.vx / l, r.vz / l, r.charge ? 14 : 6); if (r.did === 'block' || r.did === 'parry') { this.bounce(r, p, r.did); return; } if (r.did) this.sound.play('bite', { x: r.x });
    }
    if (r.t >= len) {
      let stun = 0; if (big && !r.charge) { const cx = r.x + Math.sin(r.yaw) * 1.1 * r.scale, cz = r.z + Math.cos(r.yaw) * 1.1 * r.scale, R = 2 * r.scale; this.shake = Math.min(1, this.shake + 0.35); this.sound.play('step', { x: r.x }); this.gore.kick(cx, cz, R + 1, 5); for (const p of this.players) { const dx = p.x - r.x, dz = p.z - r.z, d = Math.hypot(dx, dz) || 1; if (Math.hypot(p.x - cx, p.z - cz) < R + 0.3 && this.hurtPlayer(p, r.T.dmg, dx / d, dz / d, 11) === 'parry') stun = 1.4; } for (const f of this.folk) if (f.prey && !f.down && Math.hypot(f.x - cx, f.z - cz) < R) this.hurtFolk(f, r.T.dmg, 0, 1); }
      r.state = 'recover'; r.t = -stun; r.y = 0; r.vy = 0; r.vx = r.vz = 0;
    }
  }
  ride(r, dt) {
    const p = r.host, a = r.slot * 1.9 + 0.5 + p.yaw; r.x = p.x + Math.sin(a) * 0.3; r.z = p.z + Math.cos(a) * 0.3; r.y = 0.7 + (r.slot % 2) * 0.45; r.yaw = a + Math.PI; r.anim = 'attack'; r.at = 0.4 + Math.sin(this.time * 22 + r.slot) * 0.15; r.bite -= dt;
    if (r.bite <= 0 && !p.down) { r.bite = 1.3; if (p.inv <= 0) { p.hp -= r.T.dmg; p.stats.hurt += r.T.dmg; p.knight.flash.value = 0.8; this.hud.hit(p); this.gore.spray(r.x, r.y, r.z, Math.sin(a), Math.cos(a), 7, 2.5); this.sound.play('bite', { vol: 0.6, rate: 1.4, x: r.x }); if (p.hp <= 0) this.downPlayer(p); } }
  }
  bossThink(r) { const f = r.hp / r.max; r.next ??= 0.75; if (f < r.next) { r.next -= 0.25; this.sound.play('bossroar', { vol: 0.7, rate: 1.2 }); if (r.onCall) r.onCall(); else this.hud.toast(pick(['It calls its children.', 'Oh good, there are more.', 'The babies are upset.'])); for (let i = 0; i < 5 + this.players.length * 2; i++) this.queue.push('baby'); this.shake = 0.6; } }
  hurtRat(r, dmg, dx, dz, force, { p = null, how = 'cut', pierce = false } = {}) {
    if (r.hp <= 0 || r.away) return; if (r.ball && p && p !== r.ball.p) { this.volley(r, p); return; }
    if (r.ice > 0) { dmg *= r.boss ? 1.3 : 2.5; if (!r.boss) { r.armor = 0; how = 'power'; this.sound.freeze?.(r.x, true); } } else if (r.armor > 0 && !this.dent(r, dmg, how, dx, dz, p, pierce)) return;
    r.hp -= dmg; r.flash = 0.8; r.gore = Math.min(0.55, r.gore + 0.16); const T = r.T;
    if (r.hp <= 0 && r.onBeat) { r.hp = 1; r.onBeat(); return; }
    if (r.hp <= 0) { this.killRat(r, dx, dz, force, p, how, dmg); return; }
    if (r.boss) r.onHurt?.(r); this.gore.spray(r.x, T.mid * r.scale + r.y, r.z, dx, dz, 9, 3.5 + force * 0.25); this.sound.squelch(0.7); const heft = r.type === 'monster' ? (r.boss ? 0.08 : 0.25) : 1; r.kx += dx * force * 1.6 * heft; r.kz += dz * force * 1.6 * heft;
    if (r.state === 'latched') { r.host.latched--; r.state = 'thrown'; r.vy = 3; return; }
    if (heft === 1 || (how === 'power' && !r.boss) || (how === 'heavy' && !r.boss && r.state !== 'windup')) { r.state = 'stagger'; r.t = 0; r.at = 0; r.stagT = how === 'power' ? 0.9 : 0.3; r.y = 0; }
  }
  killRat(r, dx, dz, force, p, how, dmg) {
    const T = r.T, size = T.size * r.scale, y = T.mid * r.scale + r.y; if (r.state === 'latched') r.host.latched--; this.kills++; if (p) p.stats.kills++; this.combo++; this.comboT = 3; this.best = Math.max(this.best, this.combo); if (nextGift(this.combo - 1) === this.combo) this.gift(r); if (!r.boss) this.lastRites(r, how);
    this.sound.squelch(size); this.sound.play('flesh', { vol: 0.5, x: r.x }); if (Math.random() < 0.5) this.sound.play('squeak', { vol: 0.5, rate: r.type === 'monster' ? 0.6 : 1.1, x: r.x });
    if (p) { p.knight.blood.value = Math.min(0.7, p.knight.blood.value + 0.035 * size); }
    if (Math.random() < 0.1 + size * 0.05) this.gore.lens.add(r.boss ? 14 : 1 + (size > 1.5 ? 3 : 0), size > 1.5 ? 1.5 : 1);
    this.stop = Math.max(this.stop, r.boss ? 0.35 : size > 1.5 ? 0.09 : how === 'heavy' ? 0.05 : 0.025);
    const eaten = how === 'eaten', pop = eaten ? false : r.boss || how === 'boom' || how === 'power' || (how === 'heavy' && Math.random() < 0.55) || dmg > r.T.hp * 2.5 || (r.type === 'baby' && Math.random() < 0.5);
    if (pop) { this.gore.explode(r.x, y, r.z, size * (r.boss ? 2.4 : 1), dx, dz, force * 0.75 + 1); this.sound.play('gob', { vol: 0.5, x: r.x }); }
    else if (eaten && T.size < 1.6) this.gore.burst(r.x, y, r.z, 6, 2.5); // the cat has the rest (cats.js)
    else if (how === 'launch') { this.corpse(r, null, dx * force * 1.4, 5.5, dz * force * 1.4, 9); this.gore.spray(r.x, y, r.z, dx, dz, 22, 7); this.gore.pool(r.x, r.z, 1.2 * size + 0.4); }
    else this.slice(r, dx, dz, force);
    if (r.boss) { this.boss = null; this.hud.boss(null); this.shake = 1; this.hud.banner(`${r.name} is soup`, pick(this.story ? JOKES.slice(0, 9) : JOKES)); for (let i = 0; i < 4; i++) this.drop(i > 1 ? loot() : 'cheese', r.x + rand(-2, 2), r.z + rand(-2, 2)); }
    else if (r.type === 'monster') this.shake = Math.min(1, this.shake + 0.4);
    if (!r.boss && Math.random() < (r.type === 'monster' ? 0.6 : r.type === 'captain' ? 1 : 0.045 + r.rank * 0.02)) this.drop(Math.random() < (r.type === 'captain' ? 0.2 : 0.5) ? 'cheese' : loot(), r.x, r.z);
  }
  // Two copies of the rat, each missing the other's half.
  slice(r, dx, dz, force) {
    const k = { baby: 0.42, monster: 1.29 }[r.type] || 1, head = Math.random() < 0.4, n = new THREE.Vector3(rand(-0.35, 0.35), rand(-0.5, 0.5), 1).normalize(), z0 = (head ? 0.3 : rand(-0.12, 0.12)) * k, w = -(n.z * z0 + n.y * 0.35 * k), a = r.yaw, f = force * 0.45;
    const fx = Math.sin(a), fz = Math.cos(a), size = r.T.size * r.scale;
    const front = this.corpse(r, new THREE.Vector4(n.x, n.y, n.z, w), dx * f + fx * rand(1.5, 3), rand(3, head ? 7 : 4.5), dz * f + fz * rand(1.5, 3), rand(4, head ? 15 : 9)), back = this.corpse(r, new THREE.Vector4(-n.x, -n.y, -n.z, -w), dx * f * 0.6 - fx * rand(0.5, 1.6), rand(1, 2.5), dz * f * 0.6 - fz * rand(0.5, 1.6), rand(1, 4));
    this.gore.jet(back, fx, fz, rand(0.8, 1.6)); if (Math.random() < 0.5) this.gore.jet(front, -fx, -fz, 0.8); const y = r.T.mid * r.scale + r.y;
    this.gore.spray(r.x, y, r.z, dx, dz, Math.ceil(20 * size), 5 + force * 0.3); this.gore.burst(r.x, y, r.z, Math.ceil(9 * size), 3); this.gore.pool(r.x, r.z, 1 + size * 0.7, 0.8);
    for (let i = 0; i < 1 + size * 1.2; i++) this.gore.gib(pick(['meat', 'meat', 'gut', 'rib', 'fat']), r.x, y, r.z, dx * f + rand(-2, 2), rand(2, 5), dz * f + rand(-2, 2), 0.5 + size * 0.35);
  }
  corpse(r, cut, vx, vy, vz, spin) { const c = { type: r.type, look: r.look, hue: r.hue, scale: r.scale, x: r.x, y: r.y, z: r.z, vx, vy, vz, yaw: r.yaw, roll: 0, spin: spin * pick([-1, 1]), pitch: 0, cut, clip: cut ? r.anim : 'dead', at: cut ? r.at : 0, t: 0, gore: 0.5, tint: r.tint, life: rand(16, 26), acc: 0 }; this.corpses.push(c); if (this.corpses.length > 130) this.corpses.shift(); return c; }
  updateCorpses(dt) {
    for (const c of this.corpses) {
      c.t += dt; if (c.clip === 'dead') c.at = Math.min(1, c.at + dt * 4); if (c.rest) { if (c.t > c.life) c.y -= dt * 0.25; continue; }
      c.vy -= 18 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; if (c.cut) c.roll += c.spin * dt; else if (c.y > 0.05) c.pitch += c.spin * dt * 0.7;
      const o = { x: c.x, z: c.z }; this.collide(o, 0.3, false); if (o.x !== c.x || o.z !== c.z) { c.vx *= -0.3; c.vz *= -0.3; c.x = o.x; c.z = o.z; }
      if (c.y <= 0) { c.y = 0; const v = Math.hypot(c.vx, c.vz); if (c.vy < -3) { this.gore.pool(c.x, c.z, 0.9 * RATS[c.type].size + 0.4, 0.6); this.gore.burst(c.x, 0.1, c.z, 5, 2); } c.vy *= -0.28; c.vx *= 0.6; c.vz *= 0.6; c.spin *= 0.45; c.acc += v * dt; if (v > 0.6) this.gore.smear(c.x, c.z, Math.atan2(c.vz, c.vx), 0.7); if (v < 0.35 && Math.abs(c.vy) < 1) { c.rest = true; c.y = 0; if (c.cut) c.roll = Math.round(c.roll / (Math.PI / 2)) * (Math.PI / 2) + rand(-0.15, 0.15); else c.pitch = 0; const lift = c.cut ? Math.abs(Math.sin(c.roll)) * 0.16 + (Math.cos(c.roll) < -0.5 ? 0.55 : 0) : 0; c.y = lift * RATS[c.type].size * c.scale * 0.9; } }
    }
    this.corpses = this.corpses.filter((c) => c.y > -1 || !c.rest);
  }

  // ---------- field ----------
  // Bends a direction around anything solid in the way. bias breaks the tie when it is dead ahead.
  steer(o, wx, wz, r, bias) {
    // Wedged between a wall and something against it, like a market stall: step away from the wall for a moment.
    const B = this.level.bounds; if (o.z - B.z0 < 1.8 || B.z1 - o.z < 1.8) { if (!(this.time - o.jamT < 1.2)) { if (this.time - o.jamT < 2 && Math.hypot(o.x - o.jamX, o.z - o.jamZ) < 0.4) o.freeT = this.time + 1; o.jamT = this.time; o.jamX = o.x; o.jamZ = o.z; } }
    if (o.freeT > this.time) return [wx * 0.25, o.z - B.z0 < B.z1 - o.z ? 1 : -1];
    for (const n of this.level.narrows || []) if (!o.T && (wx > 0 ? n.x0 - o.x > -0.5 && n.x0 - o.x < 5 : o.x - n.x1 > -0.5 && o.x - n.x1 < 5) && Math.abs(o.z - n.z) > n.half - 0.6) { wz = Math.sign(n.z - o.z) * Math.max(Math.abs(wx), 0.7); wx *= 0.15; }
    for (const b of this.level.obstacles) {
      if (b.off) continue; const ox = b.x - o.x, oz = b.z - o.z, d = Math.hypot(ox, oz), into = (ox * wx + oz * wz) / d; if (d > b.r + r + 1.3 || into <= 0) continue;
      const along = (ox * wz - oz * wx) / d, side = Math.abs(along) < 0.15 ? Math.sign(bias) || 1 : Math.sign(along), k = Math.min(1, (b.r + r + 1.3 - d) / 0.9);
      wx += (-ox / d * into - oz / d * side * 0.9) * k; wz += (-oz / d * into + ox / d * side * 0.9) * k;
    }
    return [wx, wz];
  }
  // walker: a person, who must use the bridges and stay inside the current stretch of road. Rats swim.
  collide(o, r, bound, walker) {
    const B = this.level.bounds; for (const b of this.level.obstacles) { if (b.off) continue; const dx = o.x - b.x, dz = o.z - b.z, d = Math.hypot(dx, dz), m = b.r + r; if (d < m) { o.x = b.x + (dx / (d || 1)) * m; o.z = b.z + (dz / (d || 1)) * m; } }
    if (walker) for (const n of this.level.narrows || []) if (o.x > n.x0 - r && o.x < n.x1 + r) { if (n.half > r && Math.abs(o.z - n.z) < n.half + 0.25) o.z = clamp(o.z, n.z - n.half + r, n.z + n.half - r); else o.x = o.x < (n.x0 + n.x1) / 2 ? n.x0 - r : n.x1 + r; }
    if (bound) { o.x = clamp(o.x, Math.max(B.x0, walker && this.story ? this.story.back : -1e9) + r, Math.min(B.x1, walker && this.story ? this.story.gate : 1e9) - r); o.z = clamp(o.z, B.z0 + r, B.z1 - r); }
  }
  ring(x, z, r, life, color) { const mesh = new THREE.Mesh(this.discGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false })); mesh.position.set(x, 0.04, z); mesh.scale.setScalar(r); mesh.renderOrder = 1; this.scene.add(mesh); this.rings.push({ mesh, t: 0, life }); }
  // stay: it waits to be found, and does not fade away.
  drop(kind, x, z, stay = false) { const mesh = this.models[kind].clone(); const o = { x, z }; this.collide(o, 0.5, true, true); mesh.position.set(o.x, 0.3, o.z); this.scene.add(mesh); this.pickups.push({ kind, x: o.x, z: o.z, mesh, t: 0, stay }); }
  take(p, c) {
    this.relish(p, c.kind);
    if (c.kind === 'cheese') { if (p.hp >= p.maxHp) return; p.hp = Math.min(p.maxHp, p.hp + 2); p.stats.cheese++; this.sound.munch(); this.hud.toast(pick(['Found cheese on the floor. Ate it.', 'Five second rule.', 'Tastes like victory. And rat.']), p.info.css); }
    if (c.kind === 'leg') { if (p.hp >= p.maxHp) return; p.hp = Math.min(p.maxHp, p.hp + 1); this.sound.munch(); this.hud.toast('Fresh chicken. Extremely fresh.', p.info.css); }
    if (c.kind === 'ale') { p.fast = 10; this.sound.munch(); this.hud.toast(`${p.info.name} drank the questionable ale`, p.info.css); }
    if (c.kind === 'bow') { p.bow = 14; p.big = 0; this.sound.ding(); this.hud.toast(`${p.info.name} found ${{ arrows: 'arrows', spells: 'a spell' }[p.knight.ammo] || 'a crossbow'}. Attack to shoot.`, p.info.css); }
    if (c.kind === 'sword') { p.big = 10; p.bow = 0; this.sound.ding(); this.hud.toast(`${p.info.name} is compensating for something`, p.info.css); }
    c.gone = true; c.mesh.removeFromParent(); this.pickups = this.pickups.filter((q) => !q.gone);
  }
  addKegs() { const spots = this.level.kegs.filter(([x, z]) => !this.kegs.some((k) => Math.hypot(k.x - x, k.z - z) < 1)); while (this.kegs.length < 4 && spots.length) this.putKeg(...spots.splice((Math.random() * spots.length) | 0, 1)[0]); }
  putKeg(x, z) { const mesh = this.models.keg.clone(); mesh.position.set(x, 0, z); this.scene.add(mesh); this.kegs.push({ x, z, mesh, fuse: null }); }
  light(k, t = 0.75) { if (k.fuse === null) { k.fuse = t; this.ring(k.x, k.z, 4.2, t, 0xff7a18); } }
  boom(k) {
    const R = 4.2; k.mesh.removeFromParent(); this.sound.boom(); this.shake = 1; this.stop = Math.max(this.stop, 0.06); this.flashLight.position.set(k.x, 2.5, k.z); this.flashLight.intensity = 900;
    const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshBasicMaterial({ color: 0xffb84a, transparent: true })); ball.position.set(k.x, 0.6, k.z); this.scene.add(ball); this.booms.push({ mesh: ball, t: 0 }); this.gore.kick(k.x, k.z, 6, 12);
    for (const c of this.corpses) { const d = Math.hypot(c.x - k.x, c.z - k.z); if (d < 5) { c.rest = false; c.vx = (c.x - k.x) / (d || 1) * 7; c.vz = (c.z - k.z) / (d || 1) * 7; c.vy = rand(4, 9); c.spin = rand(-10, 10); } }
    for (const r of [...this.rats]) { const dx = r.x - k.x, dz = r.z - k.z, d = Math.hypot(dx, dz) || 1; if (d < R + r.r) this.hurtRat(r, 12, dx / d, dz / d, 11, { how: 'boom' }); }
    for (const p of this.players) { const dx = p.x - k.x, dz = p.z - k.z, d = Math.hypot(dx, dz) || 1; if (d < R * 0.75) this.hurtPlayer(p, 1, dx / d, dz / d, 15); }
    for (const o of this.kegs) if (o !== k && Math.hypot(o.x - k.x, o.z - k.z) < R + 1) this.light(o, 0.18);
  }
  updateField(dt) {
    for (const c of this.pickups) { c.t += dt; c.mesh.rotation.y += dt * 2; c.mesh.position.y = 0.35 + Math.sin(c.t * 3) * 0.1; c.mesh.visible = c.stay || c.t < 14 || Math.sin(c.t * 20) > 0; if (c.t > 18 && !c.stay) { c.gone = true; c.mesh.removeFromParent(); } } this.pickups = this.pickups.filter((c) => !c.gone);
    const blown = []; for (const k of this.kegs) if (k.fuse !== null) { k.fuse -= dt; k.mesh.scale.setScalar(1 + Math.sin(k.fuse * 50) * 0.07); if (k.fuse <= 0) blown.push(k); } if (blown.length) { this.kegs = this.kegs.filter((k) => !blown.includes(k)); blown.forEach((k) => this.boom(k)); }
    for (const s of this.slashes) { s.t += dt; const f = s.t / 0.16; s.mesh.scale.setScalar(s.reach * (0.75 + f * 0.25)); s.mesh.material.opacity = 0.6 * (1 - f); if (f >= 1) { s.mesh.material.dispose(); s.mesh.removeFromParent(); } } this.slashes = this.slashes.filter((s) => s.t < 0.16);
    for (const r of this.rings) { r.t += dt; r.mesh.material.opacity = 0.12 + 0.3 * r.t / r.life; if (r.t >= r.life) { r.mesh.material.dispose(); r.mesh.removeFromParent(); } } this.rings = this.rings.filter((r) => r.t < r.life);
    for (const b of this.booms) { b.t += dt; const f = b.t / 0.35; b.mesh.scale.setScalar(1 + f * 3.4); b.mesh.material.opacity = 0.9 * (1 - f); b.mesh.material.color.setHSL(0.1 - f * 0.09, 1, 0.65 - f * 0.35); if (f >= 1) { b.mesh.geometry.dispose(); b.mesh.material.dispose(); b.mesh.removeFromParent(); } } this.booms = this.booms.filter((b) => b.t < 0.35);
    this.flashLight.intensity = damp(this.flashLight.intensity, 0, 9, dt);
  }

  // ---------- townspeople ----------
  // look: a CAST entry, or nothing for a stranger. Strangers' bodies are reused, because dressing one takes a few milliseconds.
  addFolk(look, x, z, yaw = 0) {
    let body = look ? this.crowd.find((b) => b.free && b.look === look) : pick(this.crowd.filter((b) => b.free && !b.cast)); if (!body) { body = new Folk(this.scene, look || {}); body.cast = !!look; if (look) body.look = look; this.crowd.push(body); }
    body.free = false; body.root.visible = true; body.blood.value = 0; if (!look) body.name = nextName();
    const f = { isFolk: true, body, name: body.name, x, z, yaw, vx: 0, vz: 0, hp: 5, max: 5, inv: 1, t: 0, path: [], anim: 'Idle_Loop', prey: false, down: false, r: 0.35 }; body.play('Idle_Loop', { restart: true }); this.folk.push(f); return f;
  }
  prepareCrowd(n) { while (this.crowd.length < n) { const b = new Folk(this.scene); b.free = true; b.root.visible = false; this.crowd.push(b); } }
  dismiss(f) { f.gone = true; f.body.free = true; f.body.root.visible = false; this.folk = this.folk.filter((q) => q !== f); }
  send(f, path, speed = 4.3) { f.path = [...path]; f.speed = speed * rand(0.93, 1.07); }
  save(f) {
    if (f.down || f.counted) return; f.counted = true; f.prey = false; this.saved++; const near = this.players.filter((p) => !p.down).sort((a, b) => Math.hypot(a.x - f.x, a.z - f.z) - Math.hypot(b.x - f.x, b.z - f.z))[0]; if (near) near.stats.saved++;
    this.sound.ding(); this.hud.toast(`${f.name} is safe`, '#8fd68a');
  }
  hurtFolk(f, dmg, dx, dz) {
    if (f.down || f.inv > 0 || f.tough) return false; f.hp -= dmg; f.inv = 1.9 - this.players.length * 0.15; f.body.flash.value = 1; f.body.blood.value = Math.min(1, f.body.blood.value + 0.3); this.gore.spray(f.x, 1, f.z, dx, dz, 14, 4); this.sound.play('bite', { x: f.x });
    if (f.hp > 0) { f.vx += dx * 3; f.vz += dz * 3; return true; }
    f.down = true; f.prey = false; f.t = 0; this.lost++; this.sound.scream(f.x, 1.4); this.gore.burst(f.x, 1, f.z, 50, 4.5); this.gore.pool(f.x, f.z, 2.6, 0.9); for (let i = 0; i < 5; i++) this.gore.gib(pick(['meat', 'gut', 'bone', 'fat']), f.x, 0.9, f.z, rand(-3, 3), rand(2, 5), rand(-3, 3), 0.8); f.body.blood.value = 1;
    this.hud.toast(pick([`${f.name} has been eaten`, `${f.name} is mostly in the rat now`, `Rats 1, ${f.name} 0`]), '#ff8a72'); return true;
  }
  updateFolk(dt) {
    for (const f of [...this.folk]) {
      f.t += dt; f.inv -= dt; const B = f.body;
      if (f.down) { B.play('Death01', { once: true, speed: 1.6 }); if (f.t > 9) B.root.position.y -= dt * 0.3; if (f.t > 12) { B.root.position.y = 0; this.dismiss(f); continue; } if (f.t < 0.1) B.root.position.set(f.x, 0, f.z); B.update(dt); continue; }
      let wx = 0, wz = 0; const g = f.path[0];
      if (g) {
        wx = g.x - f.x; wz = g.z - f.z; const d = Math.hypot(wx, wz) || 1; wx /= d; wz /= d;
        if (d < 0.7) { f.path.shift(); if (!f.path.length) { if (f.home) { this.save(f); if (Math.random() < 0.7) this.drop(Math.random() < 0.4 ? 'cheese' : loot(), clamp(f.x, this.level.bounds.x0 + 2, this.level.bounds.x1 - 2), f.z); this.dismiss(f); continue; } f.onArrive?.(f); f.onArrive = null; if (f.gone) continue; } }
        // Give rats a wide berth.
        if (f.prey) for (const r of this.rats) { const dx = f.x - r.x, dz = f.z - r.z, q = Math.hypot(dx, dz) || 1; if (q < 3) { const k = (3 - q) * 0.45; wx += dx / q * k; wz += dz / q * k; } }
        [wx, wz] = this.steer(f, wx, wz, 0.4, f.speed - 4); const l = Math.hypot(wx, wz); if (l > 1) { wx /= l; wz /= l; }
      }
      const sp = f.speed || 0; f.vx = damp(f.vx, wx * sp, 9, dt); f.vz = damp(f.vz, wz * sp, 9, dt); f.x += f.vx * dt; f.z += f.vz * dt; if (!f.ghost) this.collide(f, 0.35, false, true);
      const v = Math.hypot(f.vx, f.vz); if (v > 0.5) f.yaw = turn(f.yaw, Math.atan2(f.vx, f.vz), 10, dt); else if (f.face) f.yaw = turn(f.yaw, Math.atan2(f.face.x - f.x, f.face.z - f.z), 6, dt);
      if (v > 3.2) B.play('Sprint_Loop', { speed: v / 5 }); else if (v > 0.5) B.play('Walk_Loop', { speed: v / 1.5 }); else B.play(this.story?.line?.folk === f && f.anim === 'Idle_Loop' ? 'Idle_Talking_Loop' : f.anim, { fade: 0.25 });
      B.root.position.set(f.x, 0, f.z); B.root.rotation.y = f.yaw; B.root.visible = Math.abs(f.x - this.view.x) < 26; if (B.root.visible) B.update(dt);
      if (f.leaving && Math.abs(f.x - this.view.x) > 24) { if (f.prey) this.save(f); this.dismiss(f); }
    }
  }

  // ---------- waves ----------
  nextWave() {
    const w = this.heat = ++this.wave, crowd = 0.55 + 0.45 * this.players.length; for (const p of this.players) if (p.down) this.stand(p, 3); this.addKegs(); this.queue.length = 0; if (w % 3 === 2) this.drop('bow', rand(-9, 9), rand(3, 8), true); if (w > 1 && w % 2 === 0) this.drop(loot(), rand(-7, 7), rand(2, 8), true);
    let budget = (5 + w * 3.2) * crowd; const kinds = ['rat', 'rat', 'baby', 'baby']; if (w >= 3) kinds.push('spikey'); if (w >= 6) kinds.push('spikey', 'rat'); if (w >= 4) kinds.push('monster');
    if (w % 5 === 0) { budget *= 0.6; this.spawn('monster', BOSSES[(w / 5 - 1) % BOSSES.length]); this.hud.banner(this.boss.name, `Wave ${w}. It has been eating well.`); } else this.hud.banner(`Wave ${w}`, w === 1 ? 'Here they come.' : pick(JOKES));
    let big = 0; while (budget > 0) { let k = pick(kinds); if (k === 'monster' && ++big > 1 + w / 4) k = 'rat'; budget -= RATS[k].cost; this.queue.push(k); }
    this.sound.horn(); this.spawnT = 0.5; this.phase = 'fight'; this.fleeT = rand(3, 7); this.fleeN = w < 2 ? 1 : 1 + (Math.random() * 2 | 0) + (this.players.length > 2);
  }
  updateWaves(dt) {
    if (this.phase === 'rest') { this.timer -= dt; if (this.timer <= 0) this.nextWave(); return; }
    if (this.phase !== 'fight') return;
    // Someone always picks the worst moment to leave the house.
    this.fleeT -= dt; if (this.fleeN && this.fleeT <= 0 && this.rats.length) { this.fleeN--; this.fleeT = rand(5, 11); const d = pick(this.level.doors), a = pick(this.level.alleys.filter((q) => Math.hypot(q.ix - d.x, q.iz - d.z) > 14)), f = this.addFolk(null, d.x, d.z); f.prey = true; this.send(f, [{ x: a.ix, z: a.iz }, { x: a.x, z: a.z }]); f.home = true; this.sound.scream(f.x); }
    this.spawnT -= dt; if (this.queue.length && this.spawnT <= 0 && this.rats.length < MAX_ALIVE) { const n = Math.min(this.queue.length, 1 + (Math.random() * (1 + this.wave / 3)) | 0 || 1); for (let i = 0; i < n; i++) this.muster(this.queue.pop()); this.spawnT = rand(0.25, 1.1) * Math.max(0.3, 1 - this.wave * 0.05); }
    if (!this.queue.length && !this.rats.length) { this.phase = 'rest'; this.timer = 4.5; this.sound.ding(); this.drop('cheese', rand(-4, 4), rand(4, 8)); for (const p of this.players) if (!p.down) p.hp = Math.min(p.maxHp, p.hp + 1); this.hud.toast('Quiet. Too quiet.'); }
  }
  mouseGround() { const m = this.input.mouse, v = this.v.set(m.x, m.y, 0.5).unproject(this.camera).sub(this.camera.position); if (v.y >= 0) return null; const t = -this.camera.position.y / v.y; return { x: this.camera.position.x + v.x * t, z: this.camera.position.z + v.z * t }; }

  // One step. Hits briefly slow time, which is what makes them feel heavy.
  update(rdt) {
    this.stop = Math.max(0, this.stop - rdt); const dt = this.stop > 0 ? rdt * 0.08 : rdt; this.time = (this.time || 0) + dt; this.shake = Math.max(0, this.shake - rdt * 1.6); this.comboT -= dt; if (this.comboT <= 0) this.combo = 0;
    for (const p of [...this.players]) this.updatePlayer(p, dt, rdt);
    const tip = TIPS[this.tips || 0]; if (tip && this.kills >= tip[0] && this.rats.length) { this.tips = (this.tips || 0) + 1; if (this.players.length >= (tip[2] || 1)) this.hud.toast(tip[1], undefined, 6000); }
    this.updateFolk(dt); this.updateRats(dt); this.updateCorpses(dt); this.updateBolts(dt); this.updateField(dt); this.updateVortex(dt); this.updateHazards(dt); this.updatePowers(dt); this.updateCats(dt); this.updateFlourish(dt); if (this.story) this.story.update(dt); else this.updateWaves(dt); this.gore.update(dt); this.draw(); this.hud.update(this);
  }
  dip(o) { for (const n of this.level.narrows || []) if (o.x > n.x0 && o.x < n.x1 && Math.abs(o.z - n.z) > n.half) return 0.45; return 0; } // swimming
  draw() {
    const { m, q, v, s, e, hordes, gear } = this; gear.begin();
    for (const r of this.rats) { if (r.away) continue; q.setFromEuler(e.set(r.ball ? -r.ball.t * 13 : r.y > 0.1 && r.state !== 'latched' ? -r.vy * 0.06 : 0, r.yaw, 0)); const sq = r.state === 'windup' ? 1 - Math.sin(Math.min(1, r.t / r.wind) * Math.PI) * 0.15 : 1; m.compose(v.set(r.x, r.y - this.dip(r), r.z), q, s.set(r.scale, r.scale * sq, r.scale)); const hot = r.state === 'windup' && !(r.ice > 0) ? 0.5 : 0, h = r.ice > 0 ? FROZEN : r.burn > 0 ? BURNING : r.hue || PLAIN; hordes[r.look].push(m, r.anim, r.at, { live: true, gore: r.gore, flash: r.flash * (r.type === 'monster' ? 0.22 : 0.6), r: r.tint * h[0] + hot, g: r.tint * h[1] * (1 - hot * 0.5), b: r.tint * h[2] * (1 - hot * 0.5) }); if (r.wears) gear.put(r.wears, m, hordes[r.look], r.anim, r.at); }
    for (const c of this.corpses) { const h = c.hue || PLAIN; q.setFromEuler(e.set(c.pitch, c.yaw, c.roll)); m.compose(v.set(c.x, c.y - this.dip(c), c.z), q, s.setScalar(c.scale)); hordes[c.look].push(m, c.clip, c.at, { gore: c.gore, cut: c.cut, r: c.tint * h[0], g: c.tint * 0.9 * h[1], b: c.tint * 0.9 * h[2] }); }
    gear.end(); this.drawCats();
    for (const k in hordes) hordes[k].flush?.();
  }
}
Object.assign(Game.prototype, Moves, Ranks, Powers, Cats);
