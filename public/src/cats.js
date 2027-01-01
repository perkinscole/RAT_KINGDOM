// The cat power-up: a gang of cats runs in, eats rats for a while, and leaves. Rules are mixed into Game; Gang draws them.
// However many cats there are, they cost five draw calls (and four more for shadows), so phones can manage.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rand, pick, clamp, damp, turn } from './util.js';

const COATS = [0xe8863a, 0x2c2a30, 0x8d9199, 0xf0e6d6, 0xa8743e, 0xe8c48c, 0x5b5f6a], STAY = 8, MOST = 16;

// Every part is built around the joint it turns on. Dark patches are stripes: they darken whatever coat the cat has.
const part = (geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = null) => { const g = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), s ? new THREE.Vector3(...s) : new THREE.Vector3(1, 1, 1))); };
const ball = (r, a = 12, b = 9) => new THREE.SphereGeometry(r, a, b), H = Math.PI / 2, FUR = 0xffffff, DARK = 0x9a9a9a;
const PARTS = {
  body: () => [part(new THREE.CapsuleGeometry(0.19, 0.52, 3, 10), FUR, 0, 0, 0, H), part(ball(0.215, 10, 7), FUR, 0, -0.01, -0.24), ...[-0.3, -0.14, 0.02, 0.17].map((z) => part(new THREE.TorusGeometry(z < -0.2 ? 0.195 : 0.172, 0.028, 3, 8, 2.3), DARK, 0, 0.004, z, 0, 0, H - 1.15))],
  head: () => [part(ball(0.2, 14, 10), FUR, 0, 0.06, 0.1, 0, 0, 0, [1.08, 0.95, 0.95]), ...[-1, 1].map((s) => part(new THREE.ConeGeometry(0.085, 0.19, 4), FUR, s * 0.125, 0.26, 0.07, 0, 0, -s * 0.28)), ...[-0.06, 0, 0.06].map((x) => part(new THREE.BoxGeometry(0.022, 0.03, 0.12), DARK, x, 0.235, 0.13, 0.5))],
  face: () => [part(ball(0.085, 7, 5), 0xfff4e4, 0.045, 0.0, 0.255), part(ball(0.085, 7, 5), 0xfff4e4, -0.045, 0.0, 0.255), part(ball(0.028, 5, 4), 0xe07a80, 0, 0.05, 0.325), ...[-1, 1].flatMap((s) => [part(ball(0.055, 7, 5), 0xb8ff4a, s * 0.095, 0.105, 0.245), part(ball(0.03, 5, 4), 0x0a0a0a, s * 0.1, 0.108, 0.283, 0, 0, 0, [0.6, 1.5, 0.6]), part(new THREE.ConeGeometry(0.045, 0.11, 3), 0xe59a9a, s * 0.125, 0.25, 0.108, 0, 0, -s * 0.28)]), part(new THREE.TorusGeometry(0.15, 0.025, 4, 12), 0xc4161c, 0, -0.03, -0.01, 0.5), part(ball(0.035, 6, 4), 0xf0c040, 0, -0.16, 0.1)],
  leg: () => [part(new THREE.CapsuleGeometry(0.062, 0.3, 2, 6), FUR, 0, -0.19, 0), part(ball(0.075, 7, 5), FUR, 0, -0.38, 0.035, 0, 0, 0, [1, 0.7, 1.35])],
  tail: () => [part(new THREE.CapsuleGeometry(0.05, 0.2, 2, 6), FUR, 0, 0, -0.11, H)],
};
const LEGS = [[0.11, 0.26, 0], [-0.11, 0.26, 0.5], [0.12, -0.3, 2.6], [-0.12, -0.3, 3.1]];

class Gang {
  constructor(scene) {
    this.sets = {}; for (const k in PARTS) { const m = new THREE.InstancedMesh(mergeGeometries(PARTS[k]()), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, emissive: k === 'face' ? 0x2a2620 : 0x0c0c0c }), MOST * (k === 'leg' ? 4 : k === 'tail' ? 3 : 1)); m.frustumCulled = false; m.castShadow = k !== 'face'; m.count = 0; scene.add(m); this.sets[k] = m; }
    this.root = new THREE.Matrix4(); this.at = new THREE.Matrix4(); this.b = new THREE.Matrix4(); this.e = new THREE.Euler(0, 0, 0, 'YXZ'); this.q = new THREE.Quaternion(); this.v = new THREE.Vector3(); this.s = new THREE.Vector3(1, 1, 1); this.c = new THREE.Color(); this.mouth = new THREE.Matrix4();
  }
  local(x, y, z, rx, ry = 0, rz = 0) { return this.b.compose(this.v.set(x, y, z), this.q.setFromEuler(this.e.set(rx, ry, rz)), this.s.setScalar(1)); }
  set(k, m, coat) { const o = this.sets[k], i = o.count++; o.setMatrixAt(i, m); if (k !== 'face') o.setColorAt(i, this.c.set(coat)); }
  begin() { for (const k in this.sets) this.sets[k].count = 0; }
  // Leaves this.mouth where the cat's mouth is.
  put(c, time) {
    const run = c.y > 0.05 ? 0 : clamp(c.v / 5, 0, 1), air = c.y > 0.05 ? 1 : 0, sit = c.sit, w = c.step * 2.4, chew = c.meal ? Math.sin(time * 26 + c.id) : 0, { root, at } = this;
    root.compose(this.v.set(c.x, c.y + (0.42 + Math.abs(Math.sin(w * 0.5)) * 0.1 * run - sit * 0.06) * c.s, c.z), this.q.setFromEuler(this.e.set(air * c.pitch + Math.sin(w) * 0.14 * run - sit * 0.75, c.yaw, 0)), this.s.setScalar(c.s));
    this.set('body', root, c.coat);
    LEGS.forEach(([x, z, ph], i) => { const front = i < 2, swing = Math.sin(w + ph) * 0.95 * run + air * (front ? -1.25 : 1.25) + sit * (front ? 0.75 : -0.7); at.multiplyMatrices(root, this.local(x, -0.03, z, swing)); this.set('leg', at, c.coat); });
    at.multiplyMatrices(root, this.local(0, 0.15, 0.4, sit * 0.75 + (c.meal ? 0.25 + chew * 0.12 : Math.sin(w + 1) * -0.1 * run), chew * 0.32, sit ? Math.sin(time * 1.3 + c.id) * 0.2 : 0)); this.set('head', at, c.coat); this.set('face', at);
    this.mouth.multiplyMatrices(at, this.local(0, -0.05, 0.36, 0));
    at.multiplyMatrices(root, this.local(0, 0.08, -0.42, 0.85 - air * 0.6, Math.sin(time * 4 + c.id) * 0.25)); for (let i = 0; i < 3; i++) { this.set('tail', at, c.coat); at.multiply(this.local(0, 0, -0.21, i ? -0.5 : 0.35, Math.sin(time * 4 + c.id - i) * 0.35)); }
  }
  end() { for (const k in this.sets) { const o = this.sets[k]; o.visible = o.count > 0; o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; } }
}

export const Cats = {
  // p: the knight who let them in, and gets the credit.
  callCats(p) {
    this.gang ??= new Gang(this.scene); this.cats ??= []; const B = this.level.bounds, n = Math.min(MOST, this.cats.length + 9 + this.players.length) - this.cats.length;
    for (const c of this.cats) if (c.state !== 'leap') { c.left = STAY; if (c.state === 'leave') c.state = 'hunt'; }
    for (let i = 0; i < n; i++) { const side = i % 2 ? 1 : -1, x = this.view.x + side * (this.view.d * 0.6 + 1 + rand(3)), x0 = clamp(x, B.x0 - 2, B.x1 + 2), x1 = clamp(x0 - side * rand(4, 7), B.x0 + 1, B.x1 - 1), z = rand(Math.max(B.z0 + 1, -6), Math.min(B.z1 - 1, 7)); this.cats.push({ id: rand(99), coat: COATS[i % COATS.length], s: i === 0 ? 2.1 : rand(1.3, 1.6), x: x0, z, y: 0, yaw: side > 0 ? -H : H, vx: 0, vz: 0, v: 0, step: rand(6), sit: 0, pitch: 0, state: 'wait', t: -i * 0.07, left: STAY + rand(1.5), hop: { x0, z0: z, x1, z1: z + rand(-1, 1), y0: 2.6, dur: 0.55 }, p, T: true }); } // T: steer() lets anything with one swim, like the rats
    this.sound.meow?.(1); this.hud.banner('Here come the cats', 'They skipped breakfast');
  },
  updateCats(dt) {
    if (!this.cats?.length) return; const claimed = new Set(this.cats.map((c) => c.prey).filter(Boolean));
    for (const c of this.cats) {
      c.t += dt; c.left -= dt; let wx = 0, wz = 0, speed = 0, sit = 0;
      if (c.state === 'wait') { if (c.t > 0) { c.state = 'leap'; c.t = 0; } else continue; }
      if (c.state === 'leap') {
        const h = c.hop, f = Math.min(1, c.t / h.dur), r = c.prey; if (r) { if (r.hp <= 0 || r.away || r.ball) c.prey = null; else { h.x1 = r.x; h.z1 = r.z; } }
        c.x = h.x0 + (h.x1 - h.x0) * f; c.z = h.z0 + (h.z1 - h.z0) * f; c.y = h.y0 * (1 - f) + Math.sin(f * Math.PI) * 1.15; c.pitch = (f - 0.5) * 1.1; c.yaw = turn(c.yaw, Math.atan2(h.x1 - h.x0, h.z1 - h.z0), 20, dt); if (f < 1) continue;
        c.y = 0; c.t = 0; c.state = 'hunt'; if (c.prey) this.pounce(c); continue;
      }
      if (c.state === 'eat') {
        if (c.meal && Math.random() < dt * 9) this.gore.burst(c.x + Math.sin(c.yaw) * 0.7 * c.s, 0.6 * c.s, c.z + Math.cos(c.yaw) * 0.7 * c.s, 2, 2.2);
        if (c.t > c.chew) { if (c.meal && Math.random() < 0.3) this.gore.gib(pick(['bone', 'rib', 'tail']), c.x, 0.7, c.z, rand(-2, 2), rand(3, 5), rand(-2, 2), 0.7); c.meal = null; c.state = 'hunt'; c.t = 0; }
      } else if (c.state === 'hunt') {
        if (c.left <= 0) { c.state = 'leave'; c.t = 0; c.prey = null; c.way = c.x > this.view.x ? 1 : -1; }
        else {
          const ok = (r) => r.hp > 0 && !r.away && !r.ball && r.state !== 'spawn' && r.state !== 'latched' && Math.abs(r.x - this.view.x) < this.view.d * 0.65;
          if (!c.prey || !ok(c.prey)) { let b = null, bs = 1e9; for (const r of this.rats) { if (!ok(r)) continue; const s = Math.hypot(r.x - c.x, r.z - c.z) + (claimed.has(r) ? (r.T.size > 1.5 ? 2 : 12) : 0); if (s < bs) { bs = s; b = r; } } c.prey = b; if (b) claimed.add(b); }
          const r = c.prey; if (r) { const dx = r.x - c.x, dz = r.z - c.z, d = Math.hypot(dx, dz) || 1; wx = dx / d; wz = dz / d; speed = 10.5; if (d < 3 + r.r) { c.state = 'leap'; c.t = 0; c.hop = { x0: c.x, z0: c.z, x1: r.x, z1: r.z, y0: 0, dur: 0.2 + d * 0.05 }; } }
          else { const q = c.p, d = Math.hypot(q.x - c.x, q.z - c.z); if (d > 3.5) { wx = (q.x - c.x) / d; wz = (q.z - c.z) / d; speed = 5; } else sit = 1; } // nothing to eat: sit and look smug
        }
      } else if (c.state === 'leave') { wx = c.way; speed = 11; if (Math.abs(c.x - this.view.x) > this.view.d * 0.6 + 4 || c.t > 4) { c.gone = true; continue; } }
      if (speed) { [wx, wz] = this.steer(c, wx, wz, 0.35, c.id % 2 - 0.5); const l = Math.hypot(wx, wz) || 1; wx /= l; wz /= l; }
      c.vx = damp(c.vx, wx * speed, 9, dt); c.vz = damp(c.vz, wz * speed, 9, dt); c.x += c.vx * dt; c.z += c.vz * dt; c.v = Math.hypot(c.vx, c.vz); c.step += c.v * dt; c.sit = damp(c.sit, sit, 8, dt); this.collide(c, 0.35, c.state !== 'leave');
      if (c.v > 0.8) c.yaw = turn(c.yaw, Math.atan2(c.vx, c.vz), 14, dt);
      for (const o of this.cats) if (o !== c && o.y < 0.1) { const dx = c.x - o.x, dz = c.z - o.z, d = Math.hypot(dx, dz); if (d < 0.9 && d > 0.01) { c.x += dx / d * (0.9 - d) * 0.3; c.z += dz / d * (0.9 - d) * 0.3; } }
      for (const q of this.players) { const dx = c.x - q.x, dz = c.z - q.z, d = Math.hypot(dx, dz); if (d < 1.7 && d > 0.01) { const k = (1.7 - d) * 6 * dt; c.x += dx / d * k; c.z += dz / d * k; } } // don't stand on the knights, they're hard enough to see
    }
    this.cats = this.cats.filter((c) => !c.gone);
    for (const r of this.rats) if (!r.boss && r.cd < 0.5 && this.cats.some((c) => Math.abs(c.x - r.x) < 3 && Math.abs(c.z - r.z) < 3)) r.cd = 0.5; // too worried to bite anybody
  },
  // A cat lands on its rat. Anything of a sensible size is dinner; the big ones take a few cats.
  pounce(c) {
    const r = c.prey, d = Math.hypot(Math.sin(c.yaw), Math.cos(c.yaw)) || 1, ice = r.ice > 0; c.prey = null; this.hurtRat(r, r.boss ? 0.35 : 6, Math.sin(c.yaw) / d, Math.cos(c.yaw) / d, r.T.size > 1.5 ? 3 : 1, { p: c.p, how: 'eaten' }); this.sound.play('bite', { vol: 0.6, x: c.x });
    c.state = 'eat'; c.t = 0; if (r.hp <= 0 && !ice && r.T.size < 1.6) { c.meal = { look: r.look, scale: r.scale, hue: r.hue, tint: r.tint }; c.chew = rand(0.8, 1.2); this.sound.munch(); if (Math.random() < 0.25) this.sound.meow?.(rand(1, 1.5)); } else c.chew = 0.35;
  },
  drawCats() {
    const G = this.gang; if (!G) return; G.begin();
    for (const c of this.cats || []) { if (c.state === 'wait') continue; G.put(c, this.time); const o = c.meal; if (!o) continue; const k = o.scale * clamp(1.25 - c.t / c.chew, 0.15, 1) / c.s, h = o.hue || [1, 1, 1]; this.hordes[o.look].push(G.mouth.multiply(G.b.compose(G.v.set(0, -0.28 * k, 0), G.q.setFromEuler(G.e.set(0, H, 0)), G.s.setScalar(k))), 'hit', 0.5, { gore: 0.4, r: o.tint * h[0], g: o.tint * h[1], b: o.tint * h[2] }); } // dangling crossways, and getting smaller
    G.end();
  },
};
