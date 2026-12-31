// Levels of rat. Any kind of rat can hold a rank, and the further you get, the higher the ranks that turn up. There are also
// three rats with a job: one carries gunpowder, one spits, one leads. Rules are mixed into Game; Gear draws what they wear.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rand, clamp } from './util.js';

// hp and speed multiply what the kind of rat has. brute: the same for the biggest rats, who have plenty already.
export const RANKS = [
  { name: 'Street rat', hp: 1, brute: 1, speed: 1, scale: 1, hurt: 0 },
  { name: 'Scarred', hp: 1.6, brute: 1.3, speed: 1.1, scale: 1.08, hurt: 0, hue: [1.35, 0.72, 0.66], wears: 'band', say: 'Scarred rats, in the red headbands: faster, and harder to kill.' },
  { name: 'Ironclad', hp: 1.6, brute: 1.3, speed: 0.98, scale: 1.14, hurt: 0.5, armor: 2.5, hue: [0.8, 0.86, 1], wears: 'helm', say: 'Ironclads: quick hits bounce off the helmet. Finish the combo, block then attack, or use a power attack.' },
  { name: 'Plagued', hp: 2.5, brute: 1.7, speed: 1.12, scale: 1.2, hurt: 0.5, hue: [0.62, 1.15, 0.5], wears: 'boils', say: 'Plagued rats burst when they die. Step out of the green circle.' },
];
export const JOBS = {
  powder: 'Powder rats explode. Shoot them, or punt them back where they came from.',
  spitter: 'Spitters hang back and spit. Block at the last moment to send it home.',
  captain: 'Rat Captains make the others braver. Kill the one with the flag.',
};
const CHAPTERS = ['outskirts', 'city', 'castle', 'ratking'];

export const Ranks = {
  // How deep into trouble everyone is: the wave number, or about three for each chapter of the story.
  danger() { return this.story ? Math.max(0, CHAPTERS.indexOf(this.story.chapter.id)) * 3 + this.story.at * 0.6 : this.wave; },
  rankAt(D) { const x = Math.random(), top = clamp((D - 8) * 0.045, 0, 0.36), iron = top + clamp((D - 4.5) * 0.06, 0, 0.36); return x < top ? 3 : x < iron ? 2 : x < iron + clamp((D - 1.5) * 0.1, 0, 0.45) ? 1 : 0; },
  // An ordinary rat reports for duty: gives it a rank, and now and then a job.
  muster(type, place) {
    const D = this.danger(), count = (t) => this.rats.reduce((n, r) => n + (r.type === t), 0);
    if (type === 'rat' || type === 'spikey') { const x = Math.random(); if (D >= 3 && x < 0.07 && count('powder') < 4) type = 'powder'; else if (D >= 4 && x > 0.94 && count('spitter') < 4) type = 'spitter'; else if (D >= 5 && x > 0.9 && x < 0.93 && count('captain') < 2) type = 'captain'; }
    const r = this.spawn(type, null, place); this.promote(r, JOBS[type] ? 0 : this.rankAt(D)); this.meet(type in JOBS ? type : r.rank); return r;
  },
  promote(r, rank) {
    const R = RANKS[rank], big = r.type === 'monster'; r.rank = rank; if (!rank) return r; r.scale *= R.scale; r.r = r.T.r * r.scale; r.hp = r.max = Math.max(r.T.hp + 1, Math.round(r.T.hp * (big ? R.brute : R.hp))); r.speed *= R.speed; r.hue = R.hue; r.wears = R.wears;
    if (R.hurt) r.T = { ...r.T, dmg: r.T.dmg + R.hurt * (r.type === 'baby' ? 0.5 : 1) }; if (R.armor) r.armor = R.armor * (big ? 3 : 1); return r;
  },
  // Explains each sort once, the first time one turns up.
  meet(what) { const say = JOBS[what] || RANKS[what]?.say; this.met ??= new Set(); if (!say || this.met.has(what)) return; this.met.add(what); this.hud.toast(say, '#ffd98a', 7000); },

  // A blow lands on a helmet. Returns whether it gets through.
  dent(r, dmg, how, dx, dz, p, pierce) {
    if (how !== 'cut' || pierce || p?.big > 0) { this.unhelm(r, p, dx, dz); return true; }
    r.armor -= dmg; r.flash = 0.5; r.kx += dx * 4; r.kz += dz * 4; this.sound.clang(r.x); if (r.armor <= 0) this.unhelm(r, p, dx, dz); return false;
  },
  unhelm(r, p, dx = 0, dz = 0) { if (!(r.armor > 0) && r.wears !== 'helm') return; r.armor = 0; r.wears = null; this.sound.clang(r.x, true); this.gore.gib('helm', r.x, r.T.mid * r.scale + 0.4, r.z, dx * 4 + rand(-1, 1), rand(6, 9), dz * 4 + rand(-1, 1), r.T.size > 1.5 ? 2 : r.type === 'baby' ? 0.5 : 1); },
  // Called as anything but a boss dies.
  lastRites(r, how) {
    if (r.wears === 'helm') this.unhelm(r);
    if (r.type === 'powder' && how !== 'blown') { this.putKeg(r.x, r.z); this.light(this.kegs.at(-1), how === 'boom' ? 0.2 : 0.95); }
    if (r.rank === 3) { const R = 1.3 + r.T.size * 0.45; this.ring(r.x, r.z, R, 0.85, 0x7dff3a); this.hazards.push({ x: r.x, z: r.z, R, t: 0.85, hurt: 0.5, bite: 3 }); }
    if (r.type === 'captain') { this.cry('The flag is down', r); for (const q of this.rats) if (q !== r && !q.boss && q.type !== 'monster' && Math.hypot(q.x - r.x, q.z - r.z) < 7 && !q.ball && q.state !== 'latched' && q.state !== 'spawn') { q.state = 'stagger'; q.t = q.at = 0; q.stagT = rand(1.2, 1.9); q.y = 0; } }
  },
  cry(text, o) { this.hud.pop?.(text, o.x, 2, o.z, this.camera, '#ffd98a'); },
  // Before the rats think: who is being led, and who is slowed.
  morale() { const lead = this.rats.filter((r) => r.type === 'captain'), reek = this.players.filter((p) => p.reek > 0 && !p.down); for (const r of this.rats) { r.led = lead.some((c) => c !== r && Math.hypot(c.x - r.x, c.z - r.z) < 6); r.pace = (r.led ? 1.28 : 1) * (reek.some((p) => Math.hypot(p.x - r.x, p.z - r.z) < 3.4) ? (r.boss ? 0.8 : 0.45) : 1); if (r.led && r.cd > 0.9) r.cd = 0.9; } },

  // A powder rat's fuse runs out.
  blow(r) { if (r.hp <= 0) return; const { x, z } = r; r.hp = 0; this.killRat(r, 0, 1, 6, r.ball?.p || null, 'blown', 99); this.boom({ x, z, mesh: new THREE.Group() }); },
  spit(r) {
    const p = r.tgt; if (!p) return; const lead = 0.35, x1 = p.x + (p.vx || 0) * lead, z1 = p.z + (p.vz || 0) * lead; this.lob(r, x1, z1, 0.95); this.sound.play('gob', { vol: 0.5, rate: 1.3, x: r.x });
  },
  // from: the rat that spat it, or the knight who sent it back.
  lob(from, x1, z1, life, home = false) {
    const mesh = new THREE.Mesh(this.blobGeo ??= new THREE.IcosahedronGeometry(0.2, 1), this.blobMat ??= new THREE.MeshStandardMaterial({ color: 0xd8c820, emissive: 0x6a6000, roughness: 0.15 })); this.scene.add(mesh); this.blobs.push({ x0: from.x, z0: from.z, x1, z1, t: 0, life, mesh, home, from }); this.ring(x1, z1, 1.35, life, home ? 0xffffff : 0xe8d820);
  },
  updateHazards(dt) {
    const air = this.blobs; this.blobs = []; // one that is sent back joins the new list
    this.blobs.push(...air.filter((b) => {
      b.t += dt; const f = Math.min(1, b.t / b.life); b.mesh.position.set(b.x0 + (b.x1 - b.x0) * f, 0.6 + Math.sin(f * Math.PI) * 3.2 - f * 0.5, b.z0 + (b.z1 - b.z0) * f); b.mesh.scale.setScalar(1 + Math.sin(b.t * 30) * 0.15); if (f < 1) return true;
      b.mesh.removeFromParent(); this.sound.play('gob', { vol: 0.5, x: b.x1 }); this.puff(b.x1, 0.3, b.z1, 6, 1.3);
      if (b.home) { this.blast(b.x1, b.z1, 1.8, 6, b.from); this.shout(b.from, 'Return to sender', '#ffd98a'); return false; }
      const l = Math.hypot(b.x1 - b.x0, b.z1 - b.z0) || 1, dx = (b.x1 - b.x0) / l, dz = (b.z1 - b.z0) / l;
      for (const p of this.players) if (Math.hypot(p.x - b.x1, p.z - b.z1) < 1.5 && this.hurtPlayer(p, 1, dx, dz, 5) === 'parry' && b.from.hp > 0) this.lob(p, b.from.x, b.from.z, 0.55, true);
      for (const f of this.folk) if (f.prey && !f.down && Math.hypot(f.x - b.x1, f.z - b.z1) < 1.3) this.hurtFolk(f, 0.5, dx, dz); return false;
    }));
    const burst = []; this.hazards = this.hazards.filter((h) => { h.t -= dt; if (h.t > 0) return true; burst.push(h); return false; });
    for (const h of burst) { this.puff(h.x, 0.4, h.z, 14, h.R); this.sound.play('gob', { vol: 0.7, rate: 0.7, x: h.x }); for (const p of this.players) { const dx = p.x - h.x, dz = p.z - h.z, d = Math.hypot(dx, dz) || 1; if (d < h.R + 0.2) this.hurtPlayer(p, h.hurt, dx / d, dz / d, 5); } for (const r of [...this.rats]) { const dx = r.x - h.x, dz = r.z - h.z, d = Math.hypot(dx, dz) || 1; if (d < h.R + r.r && r.state !== 'spawn') this.hurtRat(r, h.bite, dx / d, dz / d, 5, { how: 'heavy' }); } }
  },
};

const part = (geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const g = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1))); };
const cyl = (a, b, h, n = 12, open = false) => new THREE.CylinderGeometry(a, b, h, n, 1, open), ball = (r, n = 12) => new THREE.SphereGeometry(r, n, 8), box = (...a) => new THREE.BoxGeometry(...a);
// Sizes are in heads for things worn on the head (1 is half as wide as the rat's skull), and metres on a common rat for things on its back.
const SHAPES = {
  helm: ['head', () => [part(new THREE.SphereGeometry(1.25, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0xa9b2be, 0, -0.55, 0), part(cyl(1.55, 1.6, 0.16, 16), 0x7c848f, 0, -0.55, 0), part(box(0.24, 0.9, 0.16), 0x7c848f, 0, -0.75, 1.42, -0.25), part(new THREE.ConeGeometry(0.22, 0.75, 7), 0xd2a645, 0, 0.98, 0)]],
  band: ['head', () => [part(new THREE.SphereGeometry(1.12, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.62, 1.1), 0xd11a16, 0, -0.5, -0.1, 0.1), part(cyl(1.14, 1.16, 0.26, 14).scale(1, 1, 1.1), 0x8f0e0c, 0, -0.5, -0.1, 0.1), part(box(0.24, 0.12, 1.3), 0xd11a16, 0.35, -0.3, -1.7, 0.35, -0.35), part(box(0.24, 0.12, 1.1), 0xb01210, -0.3, -0.35, -1.6, 0.6, 0.3)]],
  keg: ['back', () => [part(cyl(0.17, 0.17, 0.46, 12), 0x8a2f1c, 0, 0.15, 0, Math.PI / 2), ...[-0.15, 0.15].map((z) => part(cyl(0.18, 0.18, 0.04, 12), 0x26262a, 0, 0.15, z, Math.PI / 2)), part(cyl(0.012, 0.012, 0.16, 5), 0xe8dcb5, 0, 0.36, -0.1, -0.4), part(cyl(0.195, 0.195, 0.05, 12, true), 0x5a3c22, 0, 0.08, 0.05, 0.15)]],
  sac: ['back', () => [part(ball(0.2), 0xd8c820, 0, 0.04, -0.02), part(ball(0.12), 0xe9dc52, 0.15, 0.07, 0.12), part(ball(0.13), 0xc2ae14, -0.14, 0.09, -0.12), part(ball(0.08), 0xf2ea86, 0.03, 0.27, 0.07)]],
  boils: ['back', () => [[0.1, -0.05, 0.12, 0.09], [-0.13, -0.07, 0.03, 0.11], [0.04, -0.03, -0.15, 0.1], [-0.04, -0.02, 0.24, 0.07], [0.19, -0.14, -0.06, 0.09], [-0.19, -0.15, -0.2, 0.08], [0.02, -0.01, 0.05, 0.05], [0.15, -0.08, -0.26, 0.06]].map(([x, y, z, r]) => part(ball(r, 9), 0x86c832, x, y, z))],
  flag: ['back', () => [part(cyl(0.022, 0.026, 1.5, 7), 0x6b4a2a, 0, 0.7, -0.08), part(ball(0.05, 7), 0xe0b040, 0, 1.46, -0.08), part(box(0.62, 0.03, 0.03), 0x6b4a2a, 0, 1.36, -0.08), part(box(0.56, 0.62, 0.015), 0xb3161a, 0, 1.04, -0.08), part(ball(0.12, 10), 0xe9dfc6, 0, 1.08, -0.05), part(ball(0.075, 8), 0xe9dfc6, 0.12, 1.2, -0.06), part(ball(0.075, 8), 0xe9dfc6, -0.12, 1.2, -0.06), part(box(0.05, 0.08, 0.03), 0x1a0a0a, 0.05, 1.09, 0.06), part(box(0.05, 0.08, 0.03), 0x1a0a0a, -0.05, 1.09, 0.06)]],
};
const GLOW = { sac: 0x4a4200, boils: 0x2c5a0c }, MOST = 160;

export class Gear {
  constructor(scene, gore) {
    this.m = new THREE.Matrix4(); this.p = new THREE.Matrix4(); this.sets = {};
    for (const [k, [pin, make]] of Object.entries(SHAPES)) { const mesh = new THREE.InstancedMesh(mergeGeometries(make()), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: k === 'helm' ? 0.35 : 0.6, metalness: k === 'helm' ? 0.5 : 0, emissive: GLOW[k] || (k === 'helm' ? 0x14181f : 0x000000) }), MOST); mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = true; scene.add(mesh); this.sets[k] = { pin, mesh }; }
    if (!gore.kinds.helm) { const mesh = new THREE.InstancedMesh(this.sets.helm.mesh.geometry.clone().scale(0.13, 0.13, 0.13), this.sets.helm.mesh.material, 24); mesh.frustumCulled = false; mesh.castShadow = true; mesh.count = 0; scene.add(mesh); gore.kinds.helm = { mesh, cap: 24, r: 0.12, list: [] }; }
  }
  // at: where the rat was drawn.
  put(wears, at, horde, clip, t) { const s = this.sets[wears]; if (!s || s.mesh.count >= MOST) return; const pin = horde.pin?.(s.pin, clip, t, this.p); if (!pin) return; this.m.multiplyMatrices(at, this.p); s.mesh.setMatrixAt(s.mesh.count++, this.m); }
  begin() { for (const s of Object.values(this.sets)) s.mesh.count = 0; }
  end() { for (const s of Object.values(this.sets)) { s.mesh.visible = s.mesh.count > 0; s.mesh.instanceMatrix.needsUpdate = true; } }
}
