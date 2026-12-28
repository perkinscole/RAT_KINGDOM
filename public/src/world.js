// Light and sky shared by every level, building parts, and the town square level.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { seeded } from './util.js';


// Where rats come from: alleys (they run in) and sewers (they jump out).
const ALLEYS = [
  { x: -9.5, z: -17, ix: -9.5, iz: -10.5 }, { x: 9.5, z: -17, ix: 9.5, iz: -10.5 },
  { x: -25, z: 1, ix: -15, iz: 1 }, { x: 25, z: 1, ix: 15, iz: 1 },
];
const SEWERS = [{ x: -12, z: -6.5 }, { x: 12.5, z: 7 }, { x: -11, z: 8 }, { x: 12, z: -7 }];
const OBSTACLES = [
  { x: 0, z: -1, r: 2.35 }, { x: -5.3, z: -10.2, r: 1.5 }, { x: 5.3, z: -10.2, r: 1.5 }, { x: 8.2, z: 5.6, r: 1.3 }, { x: -7.2, z: 5.2, r: 1 },
];

export function cobbles() {
  const R = seeded(7), S = 1024, make = () => { const c = document.createElement('canvas'); c.width = c.height = S; return [c, c.getContext('2d')]; };
  const [c, g] = make(), [b, h] = make();
  g.fillStyle = '#23221f'; g.fillRect(0, 0, S, S); h.fillStyle = '#000'; h.fillRect(0, 0, S, S);
  const rows = 20, H = S / rows;
  for (let r = 0; r < rows; r++) {
    let x = R() * -40; const start = x;
    while (x < S + start) {
      const w = Math.min(38 + R() * 40, S + start - x), sh = 78 + R() * 42, warm = R() * 12, y = r * H, rad = 11 + R() * 6;
      for (const ox of [0, S]) {
        const args = [x + ox + 2.5, y + 2.5 + R() * 2, w - 5, H - 6, rad];
        g.fillStyle = `rgb(${sh + warm},${sh + warm * 0.4},${sh - warm * 0.4})`; g.beginPath(); g.roundRect(...args); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.05)'; g.beginPath(); g.roundRect(args[0] + 3, args[1] + 2, Math.max(2, args[2] - 10), 8, 5); g.fill();
        const gr = h.createRadialGradient(args[0] + args[2] / 2, y + H / 2, 2, args[0] + args[2] / 2, y + H / 2, Math.max(args[2], H) * 0.62); gr.addColorStop(0, '#fff'); gr.addColorStop(0.65, '#bbb'); gr.addColorStop(1, '#333');
        h.fillStyle = gr; h.beginPath(); h.roundRect(...args); h.fill();
      }
      x += w;
    }
  }
  for (let i = 0; i < 2600; i++) { g.fillStyle = R() < 0.5 ? 'rgba(0,0,0,0.13)' : 'rgba(150,140,110,0.07)'; g.fillRect(R() * S, R() * S, 1 + R() * 4, 1 + R() * 4); }
  return [c, b].map((k, i) => { const t = new THREE.CanvasTexture(k); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(9, 9); t.anisotropy = 8; if (!i) t.colorSpace = THREE.SRGBColorSpace; return t; });
}

// Collects coloured shapes and merges them into one mesh.
export class Kit {
  constructor() { this.list = []; this.stack = [new THREE.Matrix4()]; }
  at(x, y, z, ry, fn) { const m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z); this.stack.push(this.stack.at(-1).clone().multiply(m)); fn(); this.stack.pop(); }
  add(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const g = (geo.index ? geo.toNonIndexed() : geo).clone(); g.deleteAttribute('uv');
    g.applyMatrix4(this.stack.at(-1).clone().multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z)));
    const n = g.attributes.position.count, c = new THREE.Color(color), a = new Float32Array(n * 3);
    for (let i = 0; i < n; i += 3) { const k = 0.93 + ((i * 7919) % 13) / 90; for (let j = 0; j < 3; j++) a.set([c.r * k, c.g * k, c.b * k], (i + j) * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); this.list.push(g);
  }
  box(w, h, d, color, x, y, z, rx, ry, rz) { this.add(new THREE.BoxGeometry(w, h, d), color, x, y, z, rx, ry, rz); }
  cyl(r1, r2, h, n, color, x, y, z, rx, ry, rz) { this.add(new THREE.CylinderGeometry(r1, r2, h, n), color, x, y, z, rx, ry, rz); }
  mesh(mat) { const m = new THREE.Mesh(mergeGeometries(this.list), mat); m.castShadow = m.receiveShadow = true; return m; }
}

export function gable(w, h, d) { // triangular prism, ridge along x
  const p = [-w / 2, 0, d / 2, w / 2, 0, d / 2, w / 2, h, 0, -w / 2, 0, d / 2, w / 2, h, 0, -w / 2, h, 0, w / 2, 0, -d / 2, -w / 2, 0, -d / 2, -w / 2, h, 0, w / 2, 0, -d / 2, -w / 2, h, 0, w / 2, h, 0,
    -w / 2, 0, -d / 2, -w / 2, 0, d / 2, -w / 2, h, 0, w / 2, 0, d / 2, w / 2, 0, -d / 2, w / 2, h, 0];
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
}

// crosses: some doors are marked for plague.
export function house(k, glow, R, w, d, floors, crosses = true) {
  const wood = '#3b2618', plaster = ['#b5a688', '#a8977a', '#9c9179', '#ab8f72'][(R() * 4) | 0], roof = ['#5a2c22', '#3f3a40', '#4a3326'][(R() * 3) | 0];
  k.box(w, 0.9, d, '#5b5a57', 0, 0.45, 0);
  let y = 0.9, ww = w, dd = d;
  for (let f = 0; f < floors; f++) {
    const h = 2.5; if (f) { ww += 0.5; dd += 0.6; }
    k.box(ww - 0.1, h, dd - 0.1, plaster, 0, y + h / 2, 0);
    k.box(ww + 0.12, 0.22, dd + 0.12, wood, 0, y + 0.1, 0); k.box(ww + 0.08, 0.18, dd + 0.08, wood, 0, y + h - 0.05, 0);
    const n = Math.max(2, Math.round(ww / 1.7));
    for (let i = 0; i <= n; i++) {
      const x = -ww / 2 + 0.08 + (ww - 0.16) * i / n; k.box(0.17, h, 0.16, wood, x, y + h / 2, dd / 2);
      if (i < n) {
        const cx = x + ww / n / 2; const kind = R();
        if (f === 0 && i === (n >> 1)) { k.box(1, 1.9, 0.16, '#2c1a10', cx, y + 0.65, dd / 2); if (crosses && R() < 0.6) { k.box(0.14, 1.2, 0.05, '#8d0b0b', cx, y + 0.8, dd / 2 + 0.1, 0, 0, 0.7); k.box(0.14, 1.2, 0.05, '#8d0b0b', cx, y + 0.8, dd / 2 + 0.1, 0, 0, -0.7); } }
        else if (kind < 0.6) { const lit = R() < 0.55; (lit ? glow : k).box(0.7, 0.95, 0.08, lit ? '#ffb347' : '#15181d', cx, y + 1.35, dd / 2); k.box(0.06, 0.95, 0.12, wood, cx, y + 1.35, dd / 2 + 0.02); k.box(0.7, 0.06, 0.12, wood, cx, y + 1.35, dd / 2 + 0.02); k.box(0.95, 0.1, 0.25, wood, cx, y + 0.82, dd / 2 + 0.05); if (R() < 0.5) for (const s of [-1, 1]) k.box(0.32, 0.95, 0.06, '#4d3b2a', cx + s * 0.55, y + 1.35, dd / 2 + 0.06, 0, s * 0.3, 0); }
        else k.box(0.13, h * 1.08, 0.12, wood, cx, y + h / 2, dd / 2, 0, 0, (R() < 0.5 ? 1 : -1) * 0.55);
      }
    }
    y += h;
  }
  const rh = 2.2 + R() * 1.4; k.add(gable(ww + 0.7, rh, dd + 1), roof, 0, y, 0); k.box(ww + 0.8, 0.14, 0.2, wood, 0, y + rh, 0);
  for (let i = 0; i < 5; i++) { const t = (i + 0.5) / 5; k.box(ww + 0.76, 0.07, 0.1, new THREE.Color(roof).multiplyScalar(0.7), 0, y + rh * t + 0.03, (dd / 2 + 0.5) * (1 - t)); }
  k.box(0.75, 2.2, 0.75, '#55504b', ww * (R() < 0.5 ? 0.28 : -0.28), y + rh * 0.75, -0.5);
}

export const barrel = (k, x, z, lying) => { const a = lying ? Math.PI / 2 : 0, y = lying ? 0.42 : 0.5; k.cyl(0.4, 0.4, 1, 10, '#5d3d22', x, y, z, a, 0, 0); if (!lying) for (const h of [0.2, 0.8]) k.cyl(0.425, 0.425, 0.07, 10, '#2b2b2e', x, h, z); };
export const crate = (k, x, y, z, s, ry) => { k.box(s, s, s, '#6b4a2a', x, y + s / 2, z, 0, ry, 0); k.box(s * 1.04, s * 0.12, s * 1.04, '#472f19', x, y + s * 0.94, z, 0, ry, 0); k.box(s * 1.04, s * 0.12, s * 1.04, '#472f19', x, y + s * 0.06, z, 0, ry, 0); };

const CLEAN = new THREE.Color(0x1c3440), FOUL = new THREE.Color(0x6a0306);
const IRON = new THREE.MeshStandardMaterial({ color: 0x25262a, roughness: 0.6, flatShading: true });
export function brazier(x, z) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.12, 1.3, 7), IRON); post.position.set(x, 0.65, z); post.castShadow = true; return post; }

// Holds the lights and the current level. Four fire lights are shared and follow the camera,
// because every extra light makes every surface slower to draw.
export class World {
  constructor(scene, gore) {
    this.scene = scene; this.gore = gore; this.t = 0; this.levels = {};
    scene.fog = new THREE.Fog(0, 38, 130); scene.background = new THREE.Color();
    scene.add(this.hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1));
    const sun = this.sun = new THREE.DirectionalLight(0xffffff, 2); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 20, bottom: -20, near: 5, far: 70 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; scene.add(sun, sun.target);
    this.lights = Array.from({ length: 4 }, () => { const l = new THREE.PointLight(0xff8a3c, 60, 17, 1.7); scene.add(l); return l; });
    const cone = new THREE.ConeGeometry(0.24, 0.8, 6).translate(0, 0.35, 0);
    this.flames = [0xff5a14, 0xffc04a].map((c) => { const m = new THREE.InstancedMesh(cone, new THREE.MeshBasicMaterial({ color: c, fog: false }), 64); m.frustumCulled = false; m.count = 0; scene.add(m); return m; });
    this.m = new THREE.Matrix4();
  }
  use(name, make) {
    if (this.name === name) return this.level; const lv = this.levels[name] ??= make(this.gore); this.name = name;
    this.level?.group.removeFromParent(); this.level = lv; this.scene.add(lv.group); this.gore.setField(lv.field); this.mood(lv.sky); this.x = this.z = undefined; return lv;
  }
  mood(k) { this.scene.fog.color.set(k.back); this.scene.fog.near = k.near; this.scene.fog.far = k.far; this.scene.background.set(k.back); this.hemi.color.set(k.top); this.hemi.groundColor.set(k.low); this.hemi.intensity = k.fill; this.sun.color.set(k.sun); this.sun.intensity = k.power; }
  update(dt, game, x, z) {
    this.t += dt; const lv = this.level; if (lv.shade !== undefined) { this.hemi.intensity = lv.sky.fill * lv.shade; this.sun.intensity = lv.sky.power * lv.shade; } const sx = Math.round(x), sz = Math.round(z);
    if (sx !== this.x || sz !== this.z) { this.x = sx; this.z = sz; this.sun.position.set(sx - 14, 26, sz + 12); this.sun.target.position.set(sx, 0, sz); } // whole metres, so shadows do not crawl
    const near = lv.fires.filter((f) => !f.off).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x));
    this.lights.forEach((l, i) => { const f = near[i]; if (!f) { l.intensity = 0; return; } const s = f.s || 1, n = Math.sin(this.t * 11 + f.x) * 0.5 + Math.sin(this.t * 17.3 + f.z * 2) * 0.5; l.position.set(f.x + (f.lx || 0), f.y + 1.1 * s, f.z + (f.lz ?? 0.6)); l.intensity = (60 + n * 13) * Math.min(3, s); l.distance = 15 + s * 3; });
    let c = 0; for (const f of near) { if (c >= 64) break; const s = f.s || 1, n = Math.sin(this.t * 11 + f.x * 3) * 0.5 + Math.sin(this.t * 17.3 + f.z * 2 + f.x) * 0.5; this.flames.forEach((m, i) => { const k = s * (i ? 0.55 : 1); m.setMatrixAt(c, this.m.makeScale(k * (1 + n * 0.1), k * (1.1 + n * 0.25), k * (1 - n * 0.1)).setPosition(f.x, f.y, f.z + i * 0.02)); }); c++; }
    for (const m of this.flames) { m.count = c; m.instanceMatrix.needsUpdate = true; }
    lv.update(dt, game);
  }
}

export class Square {
  constructor(gore) {
    const scene = this.group = new THREE.Group(), R = seeded(21); this.t = 0;
    Object.assign(this, { name: 'The Square', field: { x: 0, z: 0, w: 52, h: 52 }, bounds: { x0: -16.5, x1: 16.5, z0: -11.5, z1: 11.5 }, view: { x0: -9, x1: 9, z0: -5, z1: 5 }, start: { x: 0, z: 3.6 }, obstacles: OBSTACLES, alleys: ALLEYS, sewers: SEWERS,
      kegs: [[-13, 0.5], [13, 1.5], [-3.6, 8.4], [4, 8.6], [-3.6, -7.6], [3.9, -7.8], [-12.6, 5], [13.2, -3.6]], doors: [{ x: -15, z: -12.6 }, { x: -4.2, z: -12.8 }, { x: 3.8, z: -12.8 }, { x: 15, z: -12.6 }],
      fires: [[-15.8, -8.2], [15.6, -8.4], [-16.2, 10.6], [16.2, 9.6]].map(([x, z]) => ({ x, z, y: 1.25 })),
      sky: { back: 0x10151d, near: 38, far: 130, top: 0x8fa6cc, low: 0x2f2a28, fill: 1.25, sun: 0xb9ccff, power: 2.1 } });
    const [map, bump] = cobbles();
    const gm = new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 2.2, roughness: 0.88 }); gore.ground.apply(gm);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(110, 110).rotateX(-Math.PI / 2), gm); ground.receiveShadow = true; scene.add(ground);

    const k = new Kit(), glow = new Kit();
    // Houses: back row with two alleys, then the sides with one alley each.
    for (const [x, w, f] of [[-15.6, 8, 2], [-4.2, 7, 3], [3.8, 7, 2], [15.4, 8, 3]]) k.at(x, 0, -16.2, 0, () => glow.at(x, 0, -16.2, 0, () => house(k, glow, R, w, 6, f)));
    for (const s of [-1, 1]) for (const [z, w, f] of [[-7.3, 7.5, 2], [8.2, 8, 2]]) k.at(s * 22.8, 0, z, -s * Math.PI / 2, () => glow.at(s * 22.8, 0, z, -s * Math.PI / 2, () => house(k, glow, R, w, 5.5, f)));
    for (const x of [-24, -9.5, 9.5, 24]) k.at(x, 0, -27, 0, () => glow.at(x, 0, -27, 0, () => house(k, glow, R, 8, 5, 3)));
    // The keep on the hill: where this is all heading.
    k.at(3, -4, -58, 0, () => { k.cyl(20, 40, 24, 9, '#1d222b', 0, -5, 0); for (const [x, h, r] of [[-7, 20, 2.6], [7, 22, 2.6], [0, 28, 4]]) { k.cyl(r, r * 1.1, h, 8, '#262c37', x, h / 2 + 6, 0); k.add(new THREE.ConeGeometry(r * 1.3, r * 2, 8), '#1c1f28', x, h + 6 + r, 0); } k.box(16, 12, 5, '#262c37', 0, 13, 0); });
    glow.at(3, -4, -58, 0, () => { for (const [x, y] of [[0, 27], [-7, 21], [7, 22]]) glow.box(1.1, 2.2, 0.3, '#ff3b1f', x, y, 4.05 - Math.abs(x) * 0.18); });

    // Fountain with a statue of the king. Someone has taken his head.
    k.cyl(2.3, 2.45, 0.6, 14, '#6a6864', 0, 0.3, -1); k.add(new THREE.LatheGeometry([[2.08, 0.55], [2.08, 0.95], [2.5, 0.95], [2.5, 0.8], [2.38, 0.55]].map((q) => new THREE.Vector2(...q)), 14), '#7d7a74', 0, 0, -1); k.cyl(0.7, 0.85, 1.7, 8, '#6a6864', 0, 0.85, -1); k.cyl(0.95, 0.75, 0.2, 8, '#7d7a74', 0, 1.75, -1);
    k.cyl(0.32, 0.6, 1.5, 7, '#77756f', 0, 2.6, -1); k.cyl(0.42, 0.34, 0.5, 7, '#77756f', 0, 3.45, -1); k.cyl(0.1, 0.13, 0.7, 6, '#77756f', 0.45, 3.45, -0.8, -0.9, 0, 0.3); k.box(0.08, 1.7, 0.16, '#6f6d68', 0.62, 3.7, -0.4, 0, 0, 0); k.cyl(0.13, 0.16, 0.14, 6, '#5d1a18', 0, 3.75, -1);
    // Stalls, cart, well.
    const stall = (x, z, c) => { k.box(2.4, 0.12, 1.2, '#5e4126', x, 0.95, z); for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(0.12, b > 0 ? 2.1 : 2.6, 0.12, '#3f2a18', x + a * 1.15, b > 0 ? 1.05 : 1.3, z + b * 0.7); for (let i = 0; i < 6; i++) k.box(0.45, 0.05, 1.9, i % 2 ? '#a89a7c' : c, x - 1.12 + i * 0.45, 2.4, z, 0.33, 0, 0); for (let i = 0; i < 7; i++) k.add(new THREE.IcosahedronGeometry(0.13, 0), ['#7f9a3a', '#a5472b', '#c2a24a'][i % 3], x - 0.9 + i * 0.3, 1.12, z + (i % 2) * 0.3 - 0.1); };
    stall(-5.3, -10.2, '#7c1f1f'); stall(5.3, -10.2, '#27406b');
    k.at(8.2, 0, 5.6, 0.5, () => { k.box(2.4, 0.15, 1.3, '#543a22', 0, 0.75, 0); for (const s of [-1, 1]) { k.box(2.4, 0.4, 0.08, '#6b4a2a', 0, 1, s * 0.62); k.cyl(0.55, 0.55, 0.1, 12, '#3b2817', 0.1, 0.55, s * 0.76, Math.PI / 2, 0, 0); k.box(1.5, 0.08, 0.08, '#543a22', 1.8, 0.6, s * 0.4, 0, 0, -0.25); }
      for (let i = 0; i < 4; i++) k.add(new THREE.CapsuleGeometry(0.2, 1.1, 2, 6), '#a79c84', -0.3 + (i % 2) * 0.3, 1 + (i > 1 ? 0.33 : 0), -0.3 + (i % 2) * 0.55, 0.1 * i, 0.3 * i, Math.PI / 2); });
    k.cyl(0.95, 1, 0.8, 11, '#676561', -7.2, 0.4, 5.2); k.cyl(0.72, 0.72, 0.05, 11, '#050608', -7.2, 0.8, 5.2); for (const s of [-1, 1]) k.box(0.14, 1.7, 0.14, '#3f2a18', -7.2 + s * 0.85, 0.85, 5.2); k.cyl(0.09, 0.09, 1.9, 7, '#5e4126', -7.2, 1.6, 5.2, 0, 0, Math.PI / 2); k.cyl(0.16, 0.13, 0.25, 8, '#5e4126', -7.2, 1.15, 5.2);
    // Clutter around the edge, low at the front so it never blocks the view.
    for (const [x, z, l] of [[-16.6, -9.6, 0], [-15.8, -10.6, 0], [-16.7, -11.2, 0], [16.4, -10.2, 0], [5.8, -12, 0], [6.7, -12.2, 0], [-17.6, 5, 1], [17.6, 12.4, 0], [16.9, 11.9, 0]]) barrel(k, x, z, l);
    for (const [x, z, s, r] of [[-6, -12.2, 1, 0.2], [-5.1, -12.3, 0.7, 0.7], [0.3, -12.4, 0.9, 0.1], [-17.6, 11.6, 1.1, 0.4], [17.8, -4, 0.9, 0.9]]) crate(k, x, 0, z, s, r); crate(k, -6, 1, -12.2, 0.7, 0.8);
    for (let x = -19; x <= 19; x += 1.27) { const h = 0.55 + R() * 0.3; k.box(1.2, h, 0.7, R() < 0.5 ? '#514f4b' : '#5d5a55', x, h / 2, 13.2, 0, (R() - 0.5) * 0.12, 0); }
    // Gallows, with its last customer.
    k.at(-14, 0, -12.6, 0.2, () => { k.box(0.22, 4.4, 0.22, '#38261a', 0, 2.2, 0); k.box(2, 0.2, 0.2, '#38261a', 0.9, 4.3, 0); k.box(0.12, 1.2, 0.12, '#38261a', 0.4, 3.95, 0, 0, 0, -0.8); k.box(0.04, 1, 0.04, '#b5a688', 1.6, 3.8, 0); const b = '#cfc3a4'; k.add(new THREE.IcosahedronGeometry(0.17, 1), b, 1.6, 3.2, 0); k.box(0.34, 0.5, 0.18, b, 1.6, 2.75, 0); for (const s of [-1, 1]) { k.box(0.06, 0.6, 0.06, b, 1.6 + s * 0.22, 2.65, 0, 0, 0, s * 0.1); k.box(0.07, 0.75, 0.07, b, 1.6 + s * 0.09, 2.1, 0); } });
    // Sewer grates.
    for (const s of SEWERS) { k.cyl(0.95, 1.02, 0.07, 14, '#4a4844', s.x, 0.035, s.z); k.cyl(0.78, 0.78, 0.04, 14, '#030405', s.x, 0.06, s.z); for (let i = -1; i <= 1; i++) k.box(0.07, 0.05, 1.4 - Math.abs(i) * 0.3, '#2c2d30', s.x + i * 0.36, 0.09, s.z); }
    const std = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 }); scene.add(k.mesh(std));
    const gmesh = glow.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })); gmesh.castShadow = false; scene.add(gmesh);
    this.water = new THREE.Mesh(new THREE.CircleGeometry(2.2, 20).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1c3440, roughness: 0.08, metalness: 0.2 })); this.water.position.set(0, 0.8, -1); scene.add(this.water);

    const disc = new THREE.Mesh(new THREE.CircleGeometry(5, 32), new THREE.MeshBasicMaterial({ color: 0xe8e6d2, fog: false })); disc.position.set(-24, 34, -80); scene.add(disc);
    for (const f of this.fires) scene.add(brazier(f.x, f.z));
  }
  update(dt, game) {
    // The fountain runs redder every wave.
    this.t += dt; this.water.material.color.lerpColors(CLEAN, FOUL, Math.min(1, Math.max(0, game.wave - 1) / 6)); this.water.position.y = 0.8 + Math.sin(this.t * 1.4) * 0.015;
  }
}
