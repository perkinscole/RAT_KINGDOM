// Power-ups. The old three (ale, the big sword, the crossbow) live in game.js; these are the rest. Mixed into Game.
import * as THREE from 'three';
import { rand, pick, wrap } from './util.js';
import { Fires, Smoke } from './look.js';

// How often each turns up, next to the others. The last two help everybody.
const LOOT = { ale: 3, sword: 3, bow: 3, armour: 3, pepper: 2.6, garlic: 2.4, ice: 1.6, cat: 1.5 };
export const loot = () => { let x = Math.random() * Object.values(LOOT).reduce((a, b) => a + b); for (const k in LOOT) if ((x -= LOOT[k]) < 0) return k; return 'ale'; };
// Kills in a row, by everyone together, that earn a present.
const GIFTS = [15, 40, 75, 120, 180, 250];
export const nextGift = (n) => GIFTS.find((g) => g > n) ?? Math.floor(n / 100 + 1) * 100;

export function makeModels(group, std) {
  const S = (r, a = 10, b = 8) => new THREE.SphereGeometry(r, a, b), C = (a, b, h, n = 9) => new THREE.CylinderGeometry(a, b, h, n), garlic = std(0xf3ead6, { emissive: 0x3a3426 }), steel = std(0xe0b040, { metalness: 0.6, roughness: 0.3, emissive: 0x4a3000 }), red = std(0xe01c10, { emissive: 0x6a0800, roughness: 0.3 }), ice = std(0x9fdcff, { emissive: 0x2a6a9a, roughness: 0.1 }), fur = std(0xe58a34, { emissive: 0x3a1c04 }), pink = std(0xf2a0a0, { emissive: 0x4a1c1c });
  const made = {
    pepper: group([new THREE.ConeGeometry(0.13, 0.55, 9), red, 0, 0.3, 0, Math.PI, 0.35], [C(0.07, 0.13, 0.08), std(0x3f8f2c, { emissive: 0x0c2a06 }), -0.1, 0.58, 0, 0, 0.35], [C(0.02, 0.025, 0.16, 5), std(0x3f8f2c), -0.16, 0.68, 0, 0, 0.6]),
    garlic: group([S(0.2), garlic, 0, 0.2, 0], ...[0, 1, 2, 3, 4].map((i) => [S(0.12), garlic, Math.cos(i * 1.257) * 0.12, 0.17, Math.sin(i * 1.257) * 0.12]), [new THREE.ConeGeometry(0.07, 0.28, 7), garlic, 0, 0.46, 0]),
    armour: group([C(0.27, 0.2, 0.42, 10), steel, 0, 0.3, 0], [S(0.13), steel, 0.27, 0.46, 0], [S(0.13), steel, -0.27, 0.46, 0], [C(0.1, 0.13, 0.08), steel, 0, 0.54, 0], [C(0.21, 0.24, 0.07, 10), std(0x4a2f1c), 0, 0.07, 0]),
    ice: group([new THREE.OctahedronGeometry(0.2).scale(0.8, 1.7, 0.8), ice, 0, 0.36, 0], [new THREE.OctahedronGeometry(0.13).scale(0.8, 1.6, 0.8), ice, 0.2, 0.22, 0.05, 0, -0.5], [new THREE.OctahedronGeometry(0.13).scale(0.8, 1.6, 0.8), ice, -0.19, 0.24, 0, 0, 0.5]),
    cat: group([S(0.2), fur, 0, 0.26, 0], [new THREE.ConeGeometry(0.08, 0.17, 4), fur, 0.12, 0.48, 0, 0, -0.25], [new THREE.ConeGeometry(0.08, 0.17, 4), fur, -0.12, 0.48, 0, 0, 0.25], [S(0.03, 6, 5), pink, 0, 0.25, 0.2], [S(0.035, 6, 5), std(0x9fff5a, { emissive: 0x3a7a10 }), 0.08, 0.32, 0.17], [S(0.035, 6, 5), std(0x9fff5a, { emissive: 0x3a7a10 }), -0.08, 0.32, 0.17]),
  };
  for (const g of Object.values(made)) g.scale.setScalar(1.4); return made;
}
// The cat is too big to see all of. This is the end that matters.
function paw() {
  const g = new THREE.Group(), mat = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 }), fur = mat(0xe58a34), dark = mat(0xb35c1a), white = mat(0xf6ead6), claw = mat(0xe9dfc6);
  const add = (geo, m, x, y, z, s) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); if (s) o.scale.set(...s); o.castShadow = true; g.add(o); };
  add(new THREE.CylinderGeometry(1.25, 0.95, 14, 18), fur, 0, 8, -0.5); for (let i = 0; i < 6; i++) add(new THREE.CylinderGeometry(1.03 + i * 0.045, 1 + i * 0.045, 0.45, 18), dark, 0, 2.6 + i * 1.7, -0.5); add(new THREE.SphereGeometry(1.45, 18, 12), white, 0, 0.9, 0, [1, 0.62, 1.05]);
  for (const [x, z] of [[-1, 0.95], [-0.36, 1.35], [0.36, 1.35], [1, 0.95]]) { add(new THREE.SphereGeometry(0.52, 12, 9), white, x, 0.55, z, [1, 0.95, 1.2]); const c = new THREE.ConeGeometry(0.09, 0.42, 6).rotateX(2.1); add(c, claw, x, 0.3, z + 0.6); } return g;
}

export const Powers = {
  // Returns true if this was one of ours.
  relish(p, kind) {
    const say = (t) => this.hud.toast(`${p.info.name} ${t}`, p.info.css);
    if (kind === 'armour') { p.armour = 3; this.sound.clang(p.x, true); say('found a gold breastplate. Three free hits.'); }
    else if (kind === 'pepper') { p.fire = 12; this.sound.munch(); this.sound.whoosh?.(p.x); say('ate a whole dragon pepper. Swing to breathe fire.'); }
    else if (kind === 'garlic') { p.reek = 12; this.sound.munch(); say('ate all of the garlic. Rats keep back.'); }
    else if (kind === 'ice') this.freeze(p);
    else if (kind === 'cat') { this.cat = { n: 6, t: 0.4, mesh: this.paw ??= paw(), p }; this.scene.add(this.paw); this.paw.position.y = 30; this.sound.meow?.(); this.hud.banner('The cat is home', 'Mind your heads'); }
    else return false; return true;
  },
  freeze(p) { this.sound.freeze?.(p.x); this.shock(p.x, p.z, 17, '#9fe0ff', 0.7); this.hud.toast('A very cold wind. Frozen rats shatter.', '#9fdcff'); for (const r of this.rats) if (Math.hypot(r.x - p.x, r.z - p.z) < 18 && !r.away && r.state !== 'spawn') { if (r.state === 'latched') { r.host.latched--; r.y = 0; } r.ball = null; r.ice = r.boss ? 2.2 : 5.5; r.state = 'chase'; r.t = 0; r.y = 0; r.vx = r.vz = r.vy = 0; } },
  gifts(n) { const g = nextGift(n); return g - n <= 12 ? `. Power-up at ${g}` : ''; },
  gift(at) { const k = loot(); this.drop(k, at.x + rand(-1, 1), at.z + rand(-1, 1)); this.sound.ding(); this.hud.pop?.(`${this.combo} in a row`, at.x, 2.6, at.z, this.camera, '#ffd98a'); },
  // For smashed crates, from the scenery. Says whether anything was inside.
  crateLoot(x, z) { const n = Math.random(); if (n > 0.22) return false; this.drop(n < 0.1 ? 'cheese' : loot(), x, z); return true; },

  // Fire, frost and smell. Returns true if this rat can do nothing else for now.
  afflict(r, dt) {
    if (r.ice > 0) { r.ice -= dt; r.kx = r.kz = 0; return r.ice > 0; }
    r.sore = (r.sore ?? 0) - dt; const smell = this.players.find((p) => p.reek > 0 && !p.down && Math.hypot(p.x - r.x, p.z - r.z) < 3.2);
    if (smell && r.state === 'latched') this.unlatch(smell, true);
    if (r.burn > 0) { r.burn -= dt; if (r.sore <= 0) for (const q of this.rats) if (!(q.burn > 0) && !q.boss && Math.hypot(q.x - r.x, q.z - r.z) < 1.1 && Math.random() < 0.3) this.ignite(q, 2, r.lit); }
    if (r.sore <= 0 && (r.burn > 0 || smell)) { r.sore = 0.45; this.singe(r, r.burn > 0 ? 1 : 0.5, r.burn > 0 ? r.lit : smell); } return r.hp <= 0;
  },
  ignite(r, t, p) { if (r.away || r.state === 'spawn') return; r.burn = Math.max(r.burn || 0, r.boss ? t * 0.6 : t); r.lit = p; if (r.type === 'powder' && r.state !== 'windup' && !r.ball) this.windup(r, 0.7); },
  // Damage with no blow behind it, so it neither staggers nor finishes a boss.
  singe(r, dmg, p) { if (r.away) return; r.hp -= dmg; r.flash = Math.max(r.flash, 0.3); if (r.hp > 0) return; if (r.boss) { r.hp = 1; return; } if (r.burn > 0) r.hue = [0.25, 0.2, 0.18]; this.killRat(r, rand(-1, 1), rand(-1, 1), 3, p, 'launch', 1); },
  // A knight full of pepper has swung at something.
  breathe(p, yaw) { this.sound.whoosh?.(p.x); for (const r of this.rats) { const dx = r.x - p.x, dz = r.z - p.z, d = Math.hypot(dx, dz); if (d < 5.2 && (d < 1 || Math.abs(wrap(Math.atan2(dx, dz) - yaw)) < 0.6)) this.ignite(r, 3, p); } for (let i = 0; i < 14; i++) { const a = yaw + rand(-0.45, 0.45), v = rand(5, 13); this.embers.push({ x: p.x + Math.sin(yaw) * 0.5, y: 1, z: p.z + Math.cos(yaw) * 0.5, vx: Math.sin(a) * v, vz: Math.cos(a) * v, t: 0, life: rand(0.25, 0.5), s: rand(0.6, 1.3) }); } },
  puff(x, y, z, n, R) { for (let i = 0; i < n; i++) { const a = rand(6.283), d = rand(R); this.puffs.push({ x: x + Math.cos(a) * d, y: y + rand(0.5), z: z + Math.sin(a) * d, t: 0, life: rand(0.5, 1.1), s: rand(0.4, 0.9) }); } },

  updatePowers(dt) {
    this.fire ??= new Fires(this.scene, 64); this.fumes ??= (() => { const s = new Smoke(110, 0x86a82a); this.scene.add(s); return s; })();
    const C = this.cat; if (C) this.prowl(C, dt);
    for (const p of this.players) if (p.reek > 0 && !p.down && Math.random() < dt * 16) this.puff(p.x, 0.2, p.z, 1, 2.9);
    this.embers = this.embers.filter((e) => { e.t += dt; e.x += e.vx * dt; e.z += e.vz * dt; e.vx *= 1 - dt * 3; e.vz *= 1 - dt * 3; return e.t < e.life; });
    const hot = this.embers.map((e) => ({ x: e.x, y: e.y - 0.5 + e.t, z: e.z, s: e.s * (1 - e.t / e.life) + 0.05 })); for (const p of this.players) if (p.fire > 0 && !p.down) hot.push({ x: p.x, y: 1.95, z: p.z, s: 0.5 });
    for (const r of this.rats) if (r.burn > 0) hot.push({ x: r.x, y: r.y + r.T.mid * r.scale * 0.5, z: r.z, s: 0.75 * r.T.size ** 0.6 }); else if (r.type === 'powder' && r.state === 'windup') hot.push({ x: r.x, y: r.y + 1, z: r.z, s: 0.5 });
    this.fire.flames.visible = this.fire.sparks.visible = hot.length > 0; this.fire.update(dt, hot);
    this.puffs = this.puffs.filter((f) => (f.t += dt) < f.life).slice(-110); this.puffs.forEach((f, i) => this.fumes.set(i, f.x, f.y + f.t * 0.7, f.z, f.s * (0.6 + f.t), 0.5 * Math.sin(f.t / f.life * Math.PI))); this.fumes.done(this.puffs.length);
  },
  // The paw picks the thickest crowd, casts a shadow over it, and comes down.
  prowl(C, dt) {
    const m = C.mesh; C.t -= dt;
    if (!C.at) { m.position.y = Math.min(30, m.position.y + dt * 38); if (C.t > 0) return; if (!C.n) { m.removeFromParent(); this.cat = null; return; } const near = this.rats.filter((r) => !r.away && r.state !== 'latched' && r.hp > 0 && Math.abs(r.x - this.view.x) < this.view.d * 0.6); if (!near.length) { C.t = 0.4; C.idle = (C.idle || 0) + 1; if (C.idle > 25) C.n = 0; return; }
      let b = near[0], bs = -1; for (let i = 0; i < 12; i++) { const r = pick(near), s = near.reduce((a, q) => a + (Math.hypot(q.x - r.x, q.z - r.z) < 2.6 ? q.T.cost : 0), 0); if (s > bs) { bs = s; b = r; } } C.at = { x: b.x, z: b.z }; C.t = 0.5; C.n--; m.position.set(b.x, 30, b.z); this.ring(b.x, b.z, 2.7, 0.5, 0x000000); return; }
    m.position.y = Math.max(0, 30 * Math.max(0, C.t - 0.02) / 0.5); if (C.t > 0) return; const { x, z } = C.at; C.at = null; C.t = 0.75;
    for (const r of [...this.rats]) { const dx = r.x - x, dz = r.z - z, d = Math.hypot(dx, dz) || 1; if (d < 2.7 + r.r) this.hurtRat(r, r.boss ? 7 : 16, dx / d, dz / d, 9, { p: C.p, how: 'power' }); } this.shock(x, z, 4, '#ffcf9a', 0.3); this.gore.kick(x, z, 5, 9); this.sound.boom(); if (C.n % 3 === 1) this.sound.meow?.(); this.shake = 1; this.stop = Math.max(this.stop, 0.06);
  },
  clearMayhem() {
    for (const w of this.waves || []) { w.m.material.dispose(); w.m.removeFromParent(); } for (const b of this.blobs || []) b.mesh.removeFromParent(); this.vortex?.g.removeFromParent(); this.cat?.mesh.removeFromParent(); this.waves = []; this.blobs = []; this.hazards = []; this.embers = []; this.puffs = []; this.vortex = this.cat = null;
    if (this.fire) { this.fire.flames.visible = this.fire.sparks.visible = false; this.fumes.done(0); }
  },
};
