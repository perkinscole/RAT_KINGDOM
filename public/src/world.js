// Light and sky shared by every level, building parts, and the town square level.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { seeded, touch } from './util.js';
import { statue } from './folk.js';
import { KIND, WET, bevelled, TIDE, ground, lay, surface, water, shining } from './surface.js';
import { dressSquare } from './layouts.js';
import { Fires, Sky, moonface, reflections } from './look.js';


// Where rats come from: alleys (they run in) and sewers (they jump out).
const ALLEYS = [
  { x: -9.5, z: -17, ix: -9.5, iz: -10.5 }, { x: 9.5, z: -17, ix: 9.5, iz: -10.5 },
  { x: -25, z: 1, ix: -15, iz: 1 }, { x: 25, z: 1, ix: 15, iz: 1 },
];
const SEWERS = [{ x: -12, z: -6.5 }, { x: 12.5, z: 7 }, { x: -11, z: 8 }, { x: 12, z: -7 }];
const OBSTACLES = [
  { x: 0, z: -1, r: 2.35 }, { x: -5.3, z: -10.2, r: 1.5 }, { x: 5.3, z: -10.2, r: 1.5 }, { x: 8.2, z: 5.6, r: 1.3 }, { x: -7.2, z: 5.2, r: 1 },
];

// Rocks, bushes, fruit and skulls are asked for as rough balls. This gives them a real shape.
function natural(geo, c, R) {
  if (geo.type !== 'IcosahedronGeometry') return geo; const { radius: r, detail } = geo.parameters, leafy = c.g > c.r * 0.95 && c.g > c.b * 1.3 && r > 0.3, rocky = !detail && r > 0.2; geo.computeBoundingBox(); const b = geo.boundingBox.getSize(new THREE.Vector3());
  const plain = new THREE.IcosahedronGeometry(r, detail); plain.computeBoundingBox(); const a = plain.boundingBox.getSize(new THREE.Vector3()), s = b.divide(a); let g = new THREE.IcosahedronGeometry(r, leafy ? 6 : rocky ? 4 : 2); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, r * 0.001);
  if (leafy || rocky) { const p = g.attributes.position, v = new THREE.Vector3(), q = Array.from({ length: 14 }, () => [new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).normalize(), 0.45 + R() * 0.4]), f = [R() * 9, R() * 9, R() * 9];
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); let k = 1; if (leafy) { k = 0.9 + 0.14 * Math.sin(v.x * 7 + f[0]) * Math.sin(v.y * 8 + f[1]) * Math.sin(v.z * 7 + f[2]) + ((Math.sin(v.x * 91 + v.y * 57 + v.z * 73 + f[0]) * 9973) % 1) * 0.13; } else for (const [n, d] of q) { const t = v.dot(n); if (t * k > d + 0.25) k = (d + 0.25) / t; } p.setXYZ(i, v.x * k * r, v.y * k * r, v.z * k * r); } }
  g.computeVertexNormals(); g.scale(s.x, s.y, s.z); g.userData = { kind: leafy ? KIND.thatch : rocky ? KIND.rough : KIND.plain, ...geo.userData }; return g;
}

// Collects coloured shapes and merges them into one mesh.
export class Kit {
  constructor() { this.list = []; this.stack = [new THREE.Matrix4()]; }
  at(x, y, z, ry, fn) { const m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z); this.stack.push(this.stack.at(-1).clone().multiply(m)); fn(); this.stack.pop(); }
  add(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const c = new THREE.Color(color), R = seeded(this.list.length * 7919 + 13); geo = natural(geo, c, R); const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.userData = geo.userData; Object.defineProperty(g, 'type', { value: geo.type }); for (const n in g.attributes) if (n !== 'position' && n !== 'normal') g.deleteAttribute(n);
    const made = lay(g, c, R); g.applyMatrix4(this.stack.at(-1).clone().multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z)));
    const n = g.attributes.position.count, a = new Float32Array(n * 3), k = 0.86 + R() * 0.28; for (let i = 0; i < n; i++) a.set([c.r * k, c.g * k, c.b * k], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.setAttribute('aMade', made); this.list.push(g);
  }
  box(w, h, d, color, x, y, z, rx, ry, rz) { this.add(this.plain ? new THREE.BoxGeometry(w, h, d) : bevelled(w, h, d), color, x, y, z, rx, ry, rz); }
  cyl(r1, r2, h, n, color, x, y, z, rx, ry, rz) { this.add(new THREE.CylinderGeometry(r1, r2, h, n < 7 ? n * 2 : Math.max(16, n)), color, x, y, z, rx, ry, rz); }
  mesh(mat) { const m = new THREE.Mesh(mergeGeometries(this.list), mat); m.castShadow = m.receiveShadow = true; return m; }
}

export function gable(w, h, d) { // triangular prism, ridge along x
  const p = [-w / 2, 0, d / 2, w / 2, 0, d / 2, w / 2, h, 0, -w / 2, 0, d / 2, w / 2, h, 0, -w / 2, h, 0, w / 2, 0, -d / 2, -w / 2, 0, -d / 2, -w / 2, h, 0, w / 2, 0, -d / 2, -w / 2, h, 0, w / 2, h, 0,
    -w / 2, 0, -d / 2, -w / 2, 0, d / 2, -w / 2, h, 0, w / 2, 0, d / 2, w / 2, 0, -d / 2, w / 2, h, 0];
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); g.userData = { is: 'Gable' }; return g;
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
let IRON, COAL, basket, coals;
// An iron fire basket on three legs, full of coals.
export function brazier(x, z) {
  if (!basket) {
    const k = new Kit(), c = new Kit(), iron = '#1b1c1f'; k.add(new THREE.LatheGeometry([[0.05, 0.72], [0.2, 0.76], [0.31, 0.88], [0.36, 1.02]].map((q) => new THREE.Vector2(...q)), 20), iron); k.add(new THREE.LatheGeometry([[0.33, 1.02], [0.28, 0.9], [0.05, 0.84]].map((q) => new THREE.Vector2(...q)), 20), iron);
    k.add(new THREE.TorusGeometry(0.37, 0.028, 8, 28), iron, 0, 1.03, 0, Math.PI / 2); k.add(new THREE.TorusGeometry(0.41, 0.022, 8, 28), iron, 0, 1.24, 0, Math.PI / 2); k.add(new THREE.TorusGeometry(0.2, 0.018, 8, 20), iron, 0, 0.36, 0, Math.PI / 2);
    for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; k.at(0, 0, 0, a, () => { k.cyl(0.013, 0.016, 0.34, 8, iron, 0.4, 1.16, 0, 0, 0, -0.16); k.add(new THREE.ConeGeometry(0.024, 0.09, 8), iron, 0.43, 1.37, 0, 0, 0, -0.16); }); }
    for (let i = 0; i < 3; i++) k.at(0, 0, 0, i / 3 * 6.283 + 0.5, () => { k.cyl(0.022, 0.028, 0.84, 8, iron, 0.23, 0.38, 0, 0, 0, 0.32); k.add(new THREE.SphereGeometry(0.045, 10, 8), iron, 0.37, 0.03, 0); });
    const R = seeded(5); for (let i = 0; i < 26; i++) { const a = R() * 6.283, r = Math.sqrt(R()) * 0.29; c.add(new THREE.IcosahedronGeometry(0.07 + R() * 0.04, 0), R() < 0.5 ? '#ff5a14' : '#7a1c06', Math.cos(a) * r, 1.05 + (0.3 - r) * 0.35, Math.sin(a) * r, R() * 3, R() * 3); }
    IRON = surface({ roughness: 0.8 }); COAL = shining(); basket = k.mesh(IRON).geometry; coals = c.mesh(COAL).geometry;
  }
  const o = new THREE.Group(), b = new THREE.Mesh(basket, IRON), h = new THREE.Mesh(coals, COAL); b.castShadow = b.receiveShadow = true; o.add(b, h); o.position.set(x, 0, z); o.rotation.y = x * 3.1 + z; return o;
}

// Holds the lights and the current level. Four fire lights are shared and follow the camera,
// because every extra light makes every surface slower to draw.
export class World {
  constructor(scene, gore, renderer) {
    this.scene = scene; this.gore = gore; this.renderer = renderer; this.skies = {}; this.t = 0; this.levels = {};
    scene.fog = new THREE.Fog(0, 38, 130); scene.background = new THREE.Color();
    scene.add(this.hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1));
    const sun = this.sun = new THREE.DirectionalLight(0xffffff, 2); sun.castShadow = true; sun.shadow.mapSize.setScalar(touch ? 1024 : 2048);
    Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 20, bottom: -20, near: 5, far: 70 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; scene.add(sun, sun.target); sun.shadow.radius = 3;
    this.fill = new THREE.DirectionalLight(0xffe2c4, 0.8); scene.add(this.fill, this.fill.target); // from behind the camera, so faces are never lost
    this.lights = Array.from({ length: 4 }, () => { const l = new THREE.PointLight(0xff8a3c, 60, 17, 1.7); scene.add(l); return l; });
    this.fires = new Fires(scene); scene.add(this.sky = new Sky());
  }
  use(name, make) {
    if (this.name === name) return this.level; const lv = this.levels[name] ??= make(this.gore); this.name = name;
    this.level?.group.removeFromParent(); this.level = lv; this.scene.add(lv.group); this.gore.setField(lv.field); this.mood(lv.sky); this.x = this.z = undefined; return lv;
  }
  mood(k) { WET.value = k.wet ?? 0.6; this.scene.fog.color.set(k.back); this.scene.fog.near = k.near; this.scene.fog.far = k.far; this.scene.background.set(k.back); this.hemi.color.set(k.top); this.hemi.groundColor.set(k.low); this.sun.color.set(k.sun); this.scene.environment = this.skies[k.back + '-' + k.top] ??= reflections(this.renderer, k); this.lit(k, 1); this.sky.set(k); this.sky.visible = this.name !== 'movie'; }
  // How bright the moon, the sky and the fill are.
  lit(k, s) { this.hemi.intensity = k.fill * 0.75 * s; this.sun.intensity = k.power * 1.5 * s; this.fill.intensity = (k.front ?? 1.2) * s; this.scene.environmentIntensity = 0.75 * s; }
  update(dt, game, x, z) {
    this.t += dt; TIDE.value = this.t; const lv = this.level; if (lv.shade !== undefined) this.lit(lv.sky, lv.shade); const sx = Math.round(x), sz = Math.round(z);
    if (sx !== this.x || sz !== this.z) { this.x = sx; this.z = sz; this.sun.position.set(sx - 17, 26, sz - 7); this.sun.target.position.set(sx, 0, sz); this.fill.position.set(sx + 5, 9, sz + 16); this.fill.target.position.set(sx, 0, sz); } // whole metres, so shadows do not crawl
    const near = lv.fires.filter((f) => !f.off).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x));
    // Lights fade out as a nearer fire takes their place, instead of blinking off.
    const next = near[this.lights.length], reach = next ? Math.abs(next.x - x) : 1e9, edge = (f) => Math.min(1, Math.max(0, (reach - Math.abs(f.x - x)) / 2.5));
    this.lights.forEach((l, i) => { const f = near[i]; if (!f) { l.intensity = 0; return; } const s = f.s || 1, n = Math.sin(this.t * 11 + f.x) * 0.5 + Math.sin(this.t * 17.3 + f.z * 2) * 0.5; l.position.set(f.x + (f.lx || 0), f.y + 1.1 * s, f.z + (f.lz ?? 0.6)); l.intensity = (60 + n * 13) * Math.min(3, s) * edge(f); l.distance = 15 + s * 3; });
    this.sky.position.set(x, 0, z); this.sky.material.uniforms.uTime.value = this.t; this.fires.update(dt, lv.pyres ? [...near, ...lv.pyres.filter((f) => Math.abs(f.x - x) < 70)] : near);
    lv.update(dt, game);
  }
}

export class Square {
  constructor(gore) {
    const scene = this.group = new THREE.Group(), R = seeded(21); this.t = 0;
    Object.assign(this, { name: 'The Square', field: { x: 0, z: 0, w: 52, h: 52 }, bounds: { x0: -16.5, x1: 16.5, z0: -11.5, z1: 11.5 }, view: { x0: -9, x1: 9, z0: -5, z1: 5 }, start: { x: 0, z: 3.6 }, obstacles: [...OBSTACLES], breakables: [], alleys: ALLEYS, sewers: SEWERS,
      kegs: [[-13, 0.5], [13, 1.5], [-3.6, 8.4], [4, 8.6], [-3.6, -7.6], [3.9, -7.8], [-12.6, 5], [13.2, -3.6]], doors: [{ x: -15, z: -12.6 }, { x: -4.2, z: -12.8 }, { x: 3.8, z: -12.8 }, { x: 15, z: -12.6 }],
      fires: [[-15.8, -8.2], [15.6, -8.4], [-16.2, 10.6], [16.2, 9.6]].map(([x, z]) => ({ x, z, y: 1.25 })),
      sky: { back: 0x10151d, near: 38, far: 130, top: 0x8fa6cc, low: 0x2f2a28, fill: 1.25, sun: 0xb9ccff, power: 2.1 } });
    const gm = ground('cobble', 110, { deep: 0.62, color: 0xc4bfb8 }); gore.ground.apply(gm);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(110, 110).rotateX(-Math.PI / 2), gm); floor.receiveShadow = true; scene.add(floor);

    const k = new Kit(), glow = new Kit();
    // Houses: back row with two alleys, then the sides with one alley each.
    for (const [x, w, f] of [[-15.6, 8, 2], [-4.2, 7, 3], [3.8, 7, 2], [15.4, 8, 3]]) k.at(x, 0, -16.2, 0, () => glow.at(x, 0, -16.2, 0, () => house(k, glow, R, w, 6, f)));
    for (const s of [-1, 1]) for (const [z, w, f] of [[-7.3, 7.5, 2], [8.2, 8, 2]]) k.at(s * 22.8, 0, z, -s * Math.PI / 2, () => glow.at(s * 22.8, 0, z, -s * Math.PI / 2, () => house(k, glow, R, w, 5.5, f)));
    for (const x of [-24, -9.5, 9.5, 24]) k.at(x, 0, -27, 0, () => glow.at(x, 0, -27, 0, () => house(k, glow, R, 8, 5, 3)));
    // The keep on the hill: where this is all heading.
    k.at(3, -4, -58, 0, () => { k.cyl(20, 40, 24, 9, '#1d222b', 0, -5, 0); for (const [x, h, r] of [[-7, 20, 2.6], [7, 22, 2.6], [0, 28, 4]]) { k.cyl(r, r * 1.1, h, 8, '#262c37', x, h / 2 + 6, 0); k.add(new THREE.ConeGeometry(r * 1.3, r * 2, 8), '#1c1f28', x, h + 6 + r, 0); } k.box(16, 12, 5, '#262c37', 0, 13, 0); });
    glow.at(3, -4, -58, 0, () => { for (const [x, y] of [[0, 27], [-7, 21], [7, 22]]) glow.box(1.1, 2.2, 0.3, '#ff3b1f', x, y, 4.05 - Math.abs(x) * 0.18); });

    // Fountain with a statue of the king. Someone has taken his head.
    k.cyl(2.3, 2.45, 0.6, 14, '#6a6864', 0, 0.3, -1); { const rim = new THREE.LatheGeometry([[2.38, 0.55], [2.5, 0.8], [2.5, 0.93], [2.47, 0.96], [2.11, 0.96], [2.08, 0.93], [2.08, 0.55]].map((q) => new THREE.Vector2(...q)), 40).toNonIndexed(); rim.computeVertexNormals(); k.add(rim, '#7d7a74', 0, 0, -1); } k.cyl(0.7, 0.85, 1.7, 8, '#6a6864', 0, 0.85, -1); k.cyl(0.95, 0.75, 0.2, 8, '#7d7a74', 0, 1.75, -1);
    { const g = statue('king', 'Idle_Loop', 0.4); g.userData = { kind: KIND.plain }; g.scale(1.25, 1.25, 1.25); k.add(g, '#8a8780', 0, 1.85, -1); k.cyl(0.1, 0.12, 0.05, 12, '#5d1a18', 0, 3.72, -1); }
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
    this.dress = dressSquare(this, gore, (x, z, ry, fn) => k.at(x, 0, z, ry, () => glow.at(x, 0, z, ry, () => fn(k, glow))));
    const std = surface(); scene.add(k.mesh(std));
    const gmesh = glow.mesh(shining()); gmesh.castShadow = false; scene.add(gmesh);
    this.water = new THREE.Mesh(new THREE.CircleGeometry(2.2, 20).rotateX(-Math.PI / 2), water(0x1c3440)); this.water.position.set(0, 0.8, -1); scene.add(this.water);

    const disc = new THREE.Mesh(new THREE.CircleGeometry(5, 32), moonface(0xe8e6d2)); disc.position.set(-24, 34, -80); scene.add(disc);
    for (const f of this.fires) scene.add(brazier(f.x, f.z));
  }
  update(dt, game) {
    // The fountain runs redder every wave.
    // Every new wave, somebody nervously puts a few things back.
    if (game.wave !== this.wave) { if (game.wave > this.wave) this.dress.restock(6); else this.dress.reset(); this.wave = game.wave; } this.dress.update(dt, game);
    this.t += dt; this.water.material.color.lerpColors(CLEAN, FOUL, Math.min(1, Math.max(0, game.wave - 1) / 6)); this.water.position.y = 0.8 + Math.sin(this.t * 1.4) * 0.015;
  }
}
