// Story level three: the castle. A moat and drawbridge, a courtyard, a great hall in the dark, and the throne room.
import * as THREE from 'three';
import { Kit, barrel, crate, brazier, cobbles } from './world.js';
import { seal } from './outskirts.js';
import { seeded, rand, clamp, damp } from './util.js';

const WEST = -18, EAST = 184, MOAT = { x0: 20, x1: 30 }, ROPES = [{ x: 16.4, z: -5 }, { x: 16.4, z: 5 }], CAGES = [{ x: 46, z: -3.8 }, { x: 57, z: 4 }, { x: 68, z: -3.8 }], KITCHEN = { x: 74, z: -9 };
const HALL = [80, 124], BOWLS = [{ x: 85, z: -5.6 }, { x: 94, z: 5 }, { x: 102, z: -5.4 }, { x: 110.5, z: 5 }, { x: 118.5, z: -5.4 }], NESTS = [{ x: 140, z: 4.4 }, { x: 157.5, z: 4.8 }, { x: 143, z: -4.8 }, { x: 160, z: -4.6 }], THRONE = { x: 151, z: -7.6 }, STUDY = { x: 168, z: -13.4 };
export const KEEP = { MOAT, ROPES, CAGES, KITCHEN, HALL, BOWLS, NESTS, THRONE, STUDY };
const std = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 }), lit = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }), slime = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.18, emissive: 0x3a2a08 });
const STONE = '#5b5960', DARK = '#403e46', ROOF = '#27222b';

export class Keep {
  constructor(gore) {
    const scene = this.group = new THREE.Group(), R = seeded(61);
    Object.assign(this, {
      name: 'The Castle', field: { x: (WEST + EAST) / 2, z: 0, w: EAST - WEST, h: 24 }, bounds: { x0: WEST + 2, x1: EAST - 8, z0: -7.6, z1: 7.6 }, view: { x0: -4, x1: EAST - 20, z0: -3, z1: 1.2, tilt: 0.76 }, start: { x: -4, z: 1.5 },
      obstacles: [], alleys: [], sewers: [], kegs: [], fires: [], breakables: [], narrows: [{ ...MOAT, z: 0, half: 0 }],
      sky: { back: 0x15131f, near: 36, far: 115, top: 0x9c9fd0, low: 0x332c34, fill: 1.55, sun: 0xb4bcff, power: 2.2 }, dark: 0, shade: 1,
    });
    // Ground on both banks, with blood on all of it.
    const [map, bump] = cobbles(), gm = new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 2.2, roughness: 0.88 }), rug = new THREE.MeshStandardMaterial({ color: 0x6b1018, roughness: 0.95 }), gold = new THREE.MeshStandardMaterial({ color: 0x8a6420, roughness: 0.9 }); for (const m of [gm, rug, gold]) gore.ground.apply(m);
    const floor = (x0, x1, z0, z1, y, m) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 110, p.getZ(i) / 110); const o = new THREE.Mesh(g, m); o.receiveShadow = true; scene.add(o); };
    floor(WEST - 40, MOAT.x0, -62, 14, 0, gm); floor(MOAT.x1, EAST + 40, -62, 14, 0, gm); for (const [a, b] of [[82, 122], [126, 180]]) { floor(a, b, -1.9, 1.9, 0.012, gold); floor(a, b, -1.6, 1.6, 0.02, rug); } floor(THRONE.x - 1.6, THRONE.x + 1.6, -6, -1.5, 0.02, rug);
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(10, 76, 6, 60).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1d2b26, roughness: 0.1, metalness: 0.25, flatShading: true })); this.water.position.set(25, -0.5, -24); scene.add(this.water);

    const parts = Array.from({ length: 6 }, () => ({ k: new Kit(), glow: new Kit() })), near = (x) => parts[clamp(Math.floor((x - WEST) / 34), 0, 5)];
    const put = (x, z, ry, fn) => { const { k, glow } = near(x); k.at(x, 0, z, ry, () => glow.at(x, 0, z, ry, () => fn(k, glow))); }, solid = (x, z, r) => { const o = { x, z, r }; this.obstacles.push(o); return o; };
    const tower = (x, z, r, h, roof = true) => put(x, z, 0, (k, glow) => { k.cyl(r, r * 1.12, h, 10, STONE, 0, h / 2, 0); k.cyl(r * 1.15, r, 0.9, 10, DARK, 0, h + 0.3, 0); if (roof) k.add(new THREE.ConeGeometry(r * 1.3, r * 1.9, 10), ROOF, 0, h + 0.7 + r * 0.95, 0); for (let i = 0; i < 2; i++) glow.box(0.45, 1.1, 0.1, '#ff5a2a', (i - 0.5) * r * 0.7, h * (0.6 + i * 0.18), r * 0.98); });
    // Blocks of a wall, from x0 to x1, with battlements on top.
    const wall = (x0, x1, z, h, battle = true) => { for (let x = x0; x < x1 - 0.1; x += 3) { const w = Math.min(3, x1 - x), c = x + w / 2, k = near(c).k; k.box(w, h, 1.2, R() < 0.5 ? STONE : '#55535a', c, h / 2, z); for (let y = 0.7; y < h; y += 1.4) if (R() < 0.6) k.box(0.7 + R() * 0.7, 0.4, 0.06, R() < 0.5 ? '#67656c' : '#4a4850', c + (R() - 0.5) * (w - 1.4), y, z + 0.62); if (battle) k.box(1.5, 0.9, 1.25, STONE, c, h + 0.45, z); } };

    // --- outside: the road, the moat, and everyone who tried to leave ---
    for (const x of [MOAT.x0 - 0.25, MOAT.x1 + 0.25]) for (let z = -60; z < 14; z += 2) near(x).k.box(0.6, 1.3, 1.95, R() < 0.5 ? '#4f4c4a' : '#5a5754', x, -0.62 + R() * 0.06, z);
    for (const [x, z, s] of [[-12, -11, 1], [-3, -14, 1.3], [5, -11.5, 0.9], [12, -15, 1.2], [-15, 10.5, 0.6]]) put(x, z, R() * 6, (k) => { k.cyl(0.14 * s, 0.32 * s, 4.4 * s, 6, '#2b221d', 0, 2.2 * s, 0); for (let i = 0; i < 6; i++) { const a = i * 1.1; k.cyl(0.03, 0.1 * s, 2 * s, 5, '#2b221d', Math.cos(a) * 0.75 * s, (3 + i * 0.35) * s, Math.sin(a) * 0.75 * s, Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9); } });
    for (const x of [-9, 1.5, 9.5]) put(x, -8.6, 0.1, (k) => { k.cyl(0.05, 0.06, 2.6, 5, '#4a3522', 0, 1.3, 0); k.add(new THREE.IcosahedronGeometry(0.2, 1), '#cbbd94', 0, 2.65, 0); for (const s of [-1, 1]) k.add(new THREE.IcosahedronGeometry(0.055, 0), '#100808', s * 0.08, 2.68, 0.17); k.cyl(0.24, 0.24, 0.04, 9, '#3f5a73', 0, 2.8, 0); });
    put(5.5, -7.2, 0.35, (k) => { k.box(2.8, 0.2, 1.5, '#5b1a22', 0, 0.8, 0); k.box(1.7, 1.2, 1.4, '#6e2029', 0, 1.5, 0); k.box(1.9, 0.12, 1.6, '#a07a2c', 0, 2.15, 0); for (const s of [-1, 1]) for (const x of [-1, 1]) k.cyl(0.5, 0.5, 0.1, 12, '#3b2817', x, 0.5, s * 0.85, Math.PI / 2, 0, 0); k.box(0.6, 0.7, 0.05, '#120d10', 0, 1.6, 0.72); k.box(0.5, 0.4, 0.35, '#7a5530', 1.9, 0.2, 0.8, 0, 0.6, 0); k.box(0.4, 0.3, 0.3, '#8b7a4c', 2.4, 0.15, 0.3); }); solid(5.5, -7.2, 1.7);
    for (let x = WEST; x < MOAT.x0 - 1; x += 1.25) { const h = 0.3 + R() * 0.25; near(x).k.box(1.2, h, 0.6, R() < 0.5 ? '#514f4b' : '#5d5a55', x, h / 2, 9.5, 0, (R() - 0.5) * 0.12, 0); }
    this.ropes = ROPES.map(({ x, z }) => {
      put(x, z, 0, (k) => { k.cyl(0.24, 0.3, 1.5, 8, '#4a3522', 0, 0.75, 0); k.box(0.7, 0.18, 0.18, '#3a291a', 0, 1.3, 0); }); solid(x, z, 0.35); const k = new Kit(), a = new THREE.Vector3(x, 1.2, z), b = new THREE.Vector3(MOAT.x1 - 0.4, 9.6, Math.sign(z) * 2.3), d = b.clone().sub(a), m = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
      const len = d.length(), e = new THREE.Euler().setFromRotationMatrix(m), c = a.clone().add(b).multiplyScalar(0.5); k.cyl(0.07, 0.07, len, 6, '#b29a64', c.x, c.y, c.z, e.x, e.y, e.z); for (let i = 0; i < 5; i++) k.add(new THREE.TorusGeometry(0.3, 0.07, 5, 10), '#b29a64', x, 0.75 + i * 0.11, z, Math.PI / 2); const mesh = k.mesh(std); scene.add(mesh);
      const o = { x, z, r: 0.5, mesh, broken: false, max: 10, hit: (dmg, g) => { o.hp -= dmg; mesh.position.y = rand(-0.05, 0.05); g.sound.play('claw', { vol: 0.35, x }); if (o.hp <= 0) { o.broken = true; mesh.visible = false; g.sound.play('miss', { rate: 0.5, x }); g.shake = 0.4; } } }; this.breakables.push(o); return o;
    });
    const bk = new Kit(); for (let i = 0; i < 10; i++) bk.box(1.02, 0.2, 5.2, i % 2 ? '#6b4d2e' : '#5c4126', -0.55 - i * 1.05, 0, 0); for (const z of [-2.2, 2.2]) bk.box(10.6, 0.1, 0.2, '#2b2b2e', -5.3, 0.13, z); this.bridge = bk.mesh(std); this.bridge.position.set(MOAT.x1 + 0.3, 0, 0); scene.add(this.bridge);

    // --- the wall and the courtyard ---
    tower(33, -10.5, 3.2, 12); put(33, 10.2, 0, (k) => { k.cyl(2.6, 2.9, 1.1, 10, STONE, 0, 0.55, 0); for (let i = 0; i < 6; i++) k.box(0.8, 0.6, 0.7, DARK, (R() - 0.5) * 4, 0.3, -0.6 + R() * 2, R(), R() * 3, R()); });
    put(33, -10.5, 0, (k) => { k.box(2.2, 1.4, 4.5, STONE, 0, 8, 4.8); k.box(2.2, 0.9, 1.4, DARK, 0, 7.2, 7, 0.25); for (let i = 0; i < 5; i++) k.box(0.12, 1.1, 0.12, '#26272b', 0, 6.8, 3.6 + i * 0.6); });
    wall(36, 80, -9.9, 6.5); for (let x = 36; x < EAST; x += 1.25) { const h = 0.35 + R() * 0.2; near(x).k.box(1.2, h, 0.6, R() < 0.5 ? DARK : STONE, x, h / 2, 9.5, 0, (R() - 0.5) * 0.06, 0); }
    for (const [x, z, r, h] of [[45, -19, 4, 17], [60, -23, 5.5, 24], [74, -18, 3.4, 16], [92, -20, 4.5, 19], [112, -22, 5, 22], [134, -20, 4.5, 20], [151, -24, 6.5, 28], [181, -17, 4, 17]]) tower(x, z, r, h);
    put(39.5, -7.6, 0, (k) => { k.cyl(1, 1.05, 0.8, 11, '#676561', 0, 0.4, 0); k.cyl(0.75, 0.75, 0.05, 11, '#050608', 0, 0.82, 0); for (const s of [-1, 1]) k.box(0.14, 1.8, 0.14, '#3f2a18', s * 0.9, 0.9, 0); k.cyl(0.09, 0.09, 2, 7, '#5e4126', 0, 1.7, 0, 0, 0, Math.PI / 2); }); solid(39.5, -7.6, 1.1);
    for (const [x, z, l] of [[52, -8.4, 0], [53, -8.7, 0], [62.4, -8.5, 0], [78, 6.9, 0], [50.5, 7.2, 1]]) barrel(near(x).k, x, z, l); for (const [x, z] of [[42.5, 7], [64, 7.2]]) put(x, z, 0.2, (k) => { k.box(1.9, 0.9, 1.1, '#a98e46', 0, 0.45, 0); k.box(0.08, 0.94, 1.14, '#6b4a2a', -0.4, 0.46, 0); k.box(0.08, 0.94, 1.14, '#6b4a2a', 0.4, 0.46, 0); });
    put(KITCHEN.x, -9.25, 0, (k, glow) => { k.box(2.6, 3, 0.2, '#38261a', 0, 1.5, 0); glow.box(1.7, 2.4, 0.06, '#c2642a', 0, 1.2, 0.12); k.box(0.7, 1.6, 0.08, '#1a1210', -0.1, 0.8, 0.17); k.box(3.2, 0.2, 1, '#4a3522', 0, 3.1, 0.4, 0.25); for (let i = 0; i < 3; i++) k.cyl(0.07, 0.11, 0.5, 6, '#9a5b3a', -0.9 + i * 0.9, 2.7, 0.75); });
    // Cages, hung up like hams.
    this.cages = CAGES.map(({ x, z }) => {
      put(x, z, 0, (k) => { k.box(0.26, 5, 0.26, '#38261a', 0, 2.5, -1.6); k.box(0.22, 0.22, 2.2, '#38261a', 0, 4.9, -0.7); k.box(0.14, 0.14, 1.5, '#38261a', 0, 4.3, -1.1, 0.8); }); solid(x, z - 1.6, 0.3);
      const k = new Kit(), iron = '#2c2d33'; for (const y of [0.12, 1.2, 2.25]) k.add(new THREE.TorusGeometry(1.05, 0.05, 5, 14), iron, 0, y, 0, Math.PI / 2); k.cyl(1.05, 1.05, 0.08, 14, '#3a291a', 0, 0.08, 0); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; k.cyl(0.035, 0.035, 2.2, 5, iron, Math.cos(a) * 1.05, 1.15, Math.sin(a) * 1.05); if (i % 2) k.cyl(0.035, 0.035, 1.25, 5, iron, Math.cos(a) * 0.53, 2.6, Math.sin(a) * 0.53, -Math.sin(a) * 0.98, 0, Math.cos(a) * 0.98); } k.cyl(0.05, 0.05, 1.9, 5, iron, 0, 3.9, 0); k.box(0.3, 0.36, 0.16, '#a07a2c', 0, 1.2, 1.1);
      const mesh = k.mesh(std); mesh.position.set(x, 0, z); scene.add(mesh); const stop = solid(x, z, 1.1), c = { x, z, r: 1.15, mesh, stop, isFolk: true, down: false, broken: false, gnaw: 0, hit: (dmg, g) => { c.hp -= dmg; mesh.rotation.z = rand(-0.08, 0.08); g.sound.play('step', { vol: 0.7, rate: 2, x }); g.shake = Math.min(1, g.shake + 0.1); if (c.hp <= 0) c.smash(g); }, smash: (g) => { c.broken = c.down = stop.off = true; mesh.visible = false; g.sound.boom(); g.gore.kick(x, z, 3, 5); } }; this.breakables.push(c); return c;
    });
    // Portcullises between the parts of the castle.
    this.doors = [HALL[0], HALL[1]].map((x) => {
      for (const z of [-9, 9.2]) put(x, z, 0, (k) => { const h = z < 0 ? 7 : 1.6; k.cyl(0.8, 0.95, h, 8, DARK, 0, h / 2, 0); k.cyl(1.05, 0.8, 0.5, 8, STONE, 0, h, 0); if (z < 0) seal(k, 0, 4.6, 0.85, 2.4); }); near(x).k.box(1.3, 0.05, 17, DARK, x, 0.02, 0);
      const k = new Kit(); for (let z = -7.6; z < 8; z += 0.8) { k.box(0.13, 2.5, 0.13, '#26272b', 0, 1.25, z); k.add(new THREE.ConeGeometry(0.1, 0.25, 4), '#26272b', 0, 2.6, z); } for (const y of [0.6, 1.7]) k.box(0.1, 0.12, 15.6, '#33353b', 0, y, 0); const mesh = k.mesh(std); mesh.position.x = x; scene.add(mesh); return { x, mesh, open: 0, up: 0 };
    });

    // --- the great hall ---
    wall(81, 123, -9.9, 7, false); const window_ = (x) => put(x, -9.25, 0, (k, glow) => { k.box(1.7, 4, 0.12, DARK, 0, 4.2, 0); glow.box(1.2, 3.3, 0.06, '#3b4a86', 0, 4.1, 0.07); k.box(0.1, 3.3, 0.1, DARK, 0, 4.1, 0.1); for (const y of [3.2, 4.4]) k.box(1.2, 0.1, 0.1, DARK, 0, y, 0.1); });
    for (const x of [90, 98, 106.5, 114.5, 131, 139.5]) window_(x); for (const x of [94, 110.5, 135.2, 144.6, 157.5, 176]) put(x, -9.2, 0, (k) => { k.box(1.8, 4.6, 0.06, '#7a0d14', 0, 4, 0); k.box(1.8, 0.2, 0.1, '#a07a2c', 0, 6.3, 0); k.box(0.7, 1, 0.05, '#c99a36', 0, 4.4, 0.04); k.add(new THREE.ConeGeometry(0.35, 0.4, 3), '#c99a36', 0, 5.1, 0.05); });
    for (const x of [87.6, 96, 104.4, 113, 121]) put(x, -8.7, 0, (k) => { k.box(0.6, 0.3, 0.6, DARK, 0, 0.15, 0); const s = '#7d828c'; for (const q of [-1, 1]) { k.cyl(0.09, 0.11, 0.8, 6, s, q * 0.13, 0.7, 0); k.cyl(0.08, 0.09, 0.7, 6, s, q * 0.34, 1.35, 0.05, 0.2); } k.cyl(0.26, 0.18, 0.7, 8, s, 0, 1.4, 0); k.cyl(0.13, 0.15, 0.32, 8, s, 0, 1.95, 0); k.box(0.2, 0.04, 0.05, '#0a0a0c', 0, 1.98, 0.14); k.cyl(0.03, 0.03, 2.4, 5, '#4a3522', 0.42, 1.4, 0.2); });
    const table = (x, z) => { put(x, z, 0, (k) => { k.box(4.6, 0.14, 1.3, '#4f341f', 0, 0.9, 0); for (const s of [-1, 1]) { k.box(0.2, 0.9, 1, '#38261a', s * 1.9, 0.45, 0); } for (let i = 0; i < 6; i++) { const u = -2 + i * 0.8; k.cyl(0.2, 0.14, 0.05, 9, '#8a8172', u, 1, (i % 2) * 0.5 - 0.25); if (i % 3 === 0) k.add(new THREE.IcosahedronGeometry(0.16, 1).scale(1.4, 0.8, 1), '#8a4a22', u, 1.12, (i % 2) * 0.5 - 0.25); else if (i % 3 === 1) k.cyl(0.08, 0.06, 0.22, 7, '#a07a2c', u, 1.08, 0.2); } }); for (const s of [-1.6, 0, 1.6]) solid(x + s, z, 0.85); };
    table(98, -1.9); table(106.4, 2.6); table(114.4, -1.7);
    for (const [x, z, s] of [[89.5, 6.7, 1.1], [90.8, 7, 1], [121, 6.8, 1.2]]) put(x, z, R(), (k) => { crate(k, 0, 0, 0, s, 0); seal(k, 0, s * 0.55, s * 0.53, 1.1); for (let i = 0; i < 9; i++) k.box(0.5, 0.03, 0.05, '#b79a4c', (R() - 0.5) * 2.4, 0.03, 0.8 + R() * 0.5, 0, R() * 3, 0); });
    // Eyes in the dark, watching.
    for (let i = 0; i < 26; i++) { const x = 84 + R() * 38, y = R() < 0.5 ? 0.35 + R() * 0.6 : 6.9 + R() * 0.2; for (const s of [-1, 1]) near(x).glow.box(0.07, 0.06, 0.05, '#ffcf4a', x + s * 0.09, y, y > 3 ? -9.2 : -8.9); }
    this.bowls = BOWLS.map((b) => { const m = brazier(b.x, b.z); scene.add(m); solid(b.x, b.z, 0.45); const f = { x: b.x, z: b.z, y: 1.25, s: 1.35, off: true }; this.fires.push(f); return { ...b, fire: f, lit: false, heat: 0 }; }); this.torches = Array.from({ length: 8 }, () => { const f = { x: 0, z: 0, y: 1.9, s: 0.6, lz: 0.4, off: true }; this.fires.push(f); return f; });

    // --- the throne room ---
    wall(125, STUDY.x - 3.2, -9.9, 8); wall(STUDY.x + 3.2, 182, -9.9, 8); near(168).k.box(6.6, 3, 1.2, STONE, STUDY.x, 6.5, -9.9);
    put(THRONE.x, THRONE.z, 0, (k, glow) => { k.box(7, 0.25, 3.4, '#4d4b54', 0, 0.12, 0); k.box(5, 0.25, 2.6, '#5c5a63', 0, 0.37, -0.2); const g = '#b0832c'; k.box(2, 0.2, 1.1, g, 0, 1.15, -0.5); k.box(1.7, 0.14, 1, '#7a0d14', 0, 1.3, -0.45); k.box(2, 4.2, 0.25, g, 0, 2.6, -1.1); k.box(1.4, 3, 0.1, '#7a0d14', 0, 2.7, -0.95); for (const s of [-1, 1]) { k.box(0.25, 1.1, 1.1, g, s * 0.95, 1.2, -0.5); k.add(new THREE.ConeGeometry(0.22, 1, 5), g, s * 0.95, 5.1, -1.1); k.box(0.2, 0.75, 0.2, g, s * 0.85, 0.8, -0.05); } k.add(new THREE.ConeGeometry(0.3, 1.5, 5), g, 0, 5.4, -1.1); glow.add(new THREE.OctahedronGeometry(0.2), '#ff3b2a', 0, 4.4, -0.93); for (const s of [-1, 1]) { k.box(1.6, 7.5, 0.08, '#5a0a30', s * 2.6, 4.2, -1.45); k.box(0.5, 7.5, 0.16, '#46082a', s * 2.2, 4.2, -1.4); } });
    for (const x of [THRONE.x - 2.2, THRONE.x, THRONE.x + 2.2]) solid(x, THRONE.z - 0.2, 1.7);
    this.nests = NESTS.map(({ x, z }) => {
      const k = new Kit(), e = new Kit(); for (let i = 0; i < 34; i++) { const a = R() * 6.283, r = 0.95 + R() * 0.35; k.box(0.9 + R() * 0.5, 0.07, 0.09, R() < 0.3 ? '#cdbb8c' : R() < 0.5 ? '#6b5430' : '#8a713c', Math.cos(a) * r, 0.08 + R() * 0.35, Math.sin(a) * r, R() * 0.5, -a + 1.57 + (R() - 0.5), (R() - 0.5) * 0.5); } for (const a of [0.4, 2.3, 4.4]) { k.add(new THREE.IcosahedronGeometry(0.17, 1), '#cbbd94', Math.cos(a) * 1.15, 0.35, Math.sin(a) * 1.15); }
      for (let i = 0; i < 9; i++) { const a = i * 2.4, r = i ? 0.28 + (i % 3) * 0.2 : 0, s = 0.26 + R() * 0.1; e.add(new THREE.SphereGeometry(s, 12, 9).scale(1, 1.35, 1), i % 3 ? '#c9b06a' : '#c48a6a', Math.cos(a) * r, 0.36 + (i < 3 ? 0.25 : 0), Math.sin(a) * r, (R() - 0.5) * 0.7, 0, (R() - 0.5) * 0.7); e.add(new THREE.SphereGeometry(s * 0.5, 7, 6), '#5a1a1c', Math.cos(a) * r * 1.12, 0.5 + (i < 3 ? 0.27 : 0), Math.sin(a) * r * 1.12 + s * 0.55); }
      const mesh = new THREE.Group(), eggs = e.mesh(slime); mesh.add(k.mesh(std), eggs); mesh.position.set(x, 0, z); scene.add(mesh);
      const n = { x, z, r: 1.1, mesh, eggs, broken: true, grow: 0, hit: (dmg, g) => { n.hp -= dmg; g.sound.squelch(1); g.gore.spray(x, 0.6, z, rand(-1, 1), rand(-1, 1), 14, 4); eggs.rotation.z = rand(-0.15, 0.15); if (n.hp <= 0) { n.broken = true; mesh.visible = false; g.gore.explode(x, 0.6, z, 1.5, 0, 0, 3); g.sound.play('gob', { x }); g.shake = 0.5; g.stop = Math.max(g.stop, 0.08); } } }; this.breakables.push(n); return n;
    });
    // The locked study: a desk, a journal, and twenty years of dust.
    put(STUDY.x, STUDY.z, 0, (k, glow) => {
      k.box(6.4, 0.1, 7, '#3f2c1c', 0, 0.05, 0); k.box(6.4, 5, 0.4, '#46414a', 0, 2.5, -3.3); for (const s of [-1, 1]) k.box(0.4, 5, 7, '#46414a', s * 3.2, 2.5, 0);
      for (const x of [-2, 2]) { k.box(1.9, 3.6, 0.5, '#38261a', x, 1.8, -2.9); for (let r = 0; r < 4; r++) for (let i = 0; i < 6; i++) if (R() < 0.85) k.box(0.2, 0.5 + R() * 0.2, 0.3, ['#5a1a1c', '#2c3a30', '#3a2c50', '#6b5430', '#17141a'][(R() * 5) | 0], x - 0.75 + i * 0.29, 0.55 + r * 0.85, -2.7, 0, 0, R() < 0.2 ? 0.25 : 0); }
      k.box(2.4, 0.12, 1.1, '#5e4126', 0, 0.95, -1.4); for (const s of [-1, 1]) k.box(0.14, 0.95, 0.9, '#3f2a18', s * 1, 0.47, -1.4); k.box(0.75, 0.1, 0.5, '#17121a', 0, 1.06, -1.3); for (const s of [-1, 1]) k.box(0.33, 0.05, 0.44, '#d8c99a', s * 0.17, 1.13, -1.3, 0, 0, s * -0.08); k.cyl(0.06, 0.08, 0.14, 7, '#1a1a22', 0.75, 1.08, -1.5); k.add(new THREE.IcosahedronGeometry(0.17, 1), '#cbbd94', -0.85, 1.17, -1.5); glow.box(0.07, 0.16, 0.07, '#ffcf6a', -0.85, 1.42, -1.5);
      for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + 0.31, b = a + 2.513; const x0 = Math.cos(a), z0 = Math.sin(a), x1 = Math.cos(b), z1 = Math.sin(b); glow.box(Math.hypot(x1 - x0, z1 - z0) * 1.1, 0.02, 0.05, '#7a1f9c', (x0 + x1) * 0.55, 0.115, (z0 + z1) * 0.55 + 1.3, 0, -Math.atan2(z1 - z0, x1 - x0), 0); }
      for (let i = 0; i < 16; i++) k.box(0.3, 0.02, 0.22, '#b9ab80', (R() - 0.5) * 5, 0.12 + R() * 0.02, (R() - 0.5) * 5, 0, R() * 3, 0); k.box(1.3, 1.5, 0.06, '#101014', 0, 3.3, -3.05); k.box(1.5, 0.12, 0.1, '#a07a2c', 0, 4.1, -3.05); k.box(1.5, 0.12, 0.1, '#a07a2c', 0, 2.5, -3.05); k.add(new THREE.SphereGeometry(0.3, 9, 7).scale(0.85, 1.1, 0.12), '#b99c84', 0, 3.5, -3); k.box(0.9, 0.5, 0.05, '#26262c', 0, 2.85, -3);
    });
    const dk = new Kit(); dk.box(6.2, 5, 0.3, '#33231a', 0, 2.5, 0); for (const y of [0.8, 2.5, 4.2]) dk.box(6.3, 0.3, 0.1, '#26272b', 0, y, 0.18); for (const s of [-1, 1]) dk.box(0.35, 5.6, 0.08, '#3c3e45', 0, 2.5, 0.24, 0, 0, s * 0.85); dk.box(0.8, 1, 0.2, '#a07a2c', 0, 2.4, 0.3); this.study = dk.mesh(std); this.study.position.set(STUDY.x, 0, -9.9); scene.add(this.study);

    for (const [x, z] of [[-8, -8], [10.5, -8], [35.6, -7.4], [51, -8.2], [64.5, -8.2], [77.5, -8], [128, -8], [146, -8], [156.5, -8], [163.5, -8], [175, -8]]) { scene.add(brazier(x, z)); this.fires.push({ x, z, y: 1.25 }); } this.fires.push(this.candle = { x: STUDY.x - 0.85, y: 1.5, z: STUDY.z - 1.4, s: 0.45, lz: 1.6, off: true });
    for (const q of parts) { if (q.k.list.length) scene.add(q.k.mesh(std)); if (q.glow.list.length) { const m = q.glow.mesh(lit); m.castShadow = m.receiveShadow = false; scene.add(m); } }
    this.moon = new THREE.Mesh(new THREE.CircleGeometry(6, 32), new THREE.MeshBasicMaterial({ color: 0xd9b6a0, fog: false })); this.moon.position.set(0, 36, -85); scene.add(this.moon); this.t = 0; this.set();
  }
  // How things stand at the start of a stretch.
  set({ bridge = false, cages = false, hall = false } = {}) {
    for (const r of this.ropes) { r.hp = r.max; r.broken = bridge; r.mesh.visible = !bridge; } this.down = bridge; this.fall = bridge ? 1 : 0; this.speed = 0; this.narrows[0].half = bridge ? 2.5 : 0;
    for (const c of this.cages) { c.hp = 10; c.gnaw = 0; c.broken = c.down = c.stop.off = cages; c.mesh.visible = !cages; }
    this.doors[0].open = this.doors[0].up = cages ? 1 : 0; this.doors[1].open = this.doors[1].up = hall ? 1 : 0; this.bowls.forEach((b, i) => { b.lit = hall || i === 0; b.heat = 0; }); for (const t of this.torches) t.off = true; this.dark = 0;
    for (const n of this.nests) { n.broken = true; n.mesh.visible = false; } this.unlocked = false; this.study.position.y = 0;
  }
  lay(i, hp) { const n = this.nests[i]; Object.assign(n, { hp, broken: false, grow: 0 }); n.mesh.visible = true; return n; }
  update(dt, game) {
    this.t += dt; this.moon.position.x = game.view.x + 22;
    const p = this.water.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, Math.sin(p.getX(i) * 0.9 + this.t * 1.1) * 0.05 + Math.sin(p.getZ(i) * 0.7 - this.t * 0.8) * 0.06); p.needsUpdate = true;
    if (this.down && this.fall < 1) { this.speed += dt * 3.2; this.fall = Math.min(1, this.fall + this.speed * dt); } this.bridge.rotation.z = -(1 - this.fall) * (Math.PI / 2 - 0.06);
    for (const d of this.doors) { d.up = clamp(d.up + (d.open ? dt * 0.8 : 0), 0, 1); d.mesh.position.y = -d.up * 2.9; d.mesh.visible = d.up < 1; }
    for (const c of this.cages) c.mesh.rotation.z = damp(c.mesh.rotation.z, Math.sin(this.t * 1.5 + c.x) * 0.02, 6, dt);
    for (const b of this.bowls) b.fire.off = !b.lit; for (const n of this.nests) if (!n.broken) { n.grow = Math.min(1, n.grow + dt * 1.6); const s = n.grow * (1 + Math.sin(this.t * 5 + n.x) * 0.03); n.mesh.scale.setScalar(Math.max(0.01, s)); n.eggs.rotation.z *= 0.9; }
    this.candle.off = !this.unlocked; if (this.unlocked) this.study.position.y = Math.max(-5.4, this.study.position.y - dt * 2.4);
    const st = game.story; if (st?.tall) { const hit = st.strike ? (game.time - st.strike) * 0.7 : 1, k = 1.7; game.hordes.ratking.push(new THREE.Matrix4().makeScale(k, k, k).setPosition(THRONE.x, 0.5, THRONE.z + 0.75), hit < 1 ? 'attack' : 'idle', hit < 1 ? hit : game.time * 0.35, {}); } // somebody is on the throne
    this.shade = damp(this.shade, 1 - 0.86 * this.dark, 2.5, dt);
  }
}
