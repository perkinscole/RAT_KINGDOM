// Story level two: the high street, at night, from the gate to the hall of the Order.
import * as THREE from 'three';
import { Kit, house, barrel, crate, brazier, cobbles } from './world.js';
import { seal } from './outskirts.js';
import { scurry } from './critters.js';
import { seeded, rand, clamp } from './util.js';

const WEST = -18, EAST = 178, BLOCK = 125, HALL = { x: 157, z: -13.5 };
const HOMES = [14, 31], GRATES = [{ x: 53, z: -3.2 }, { x: 63, z: 4 }, { x: 74, z: -2.4 }], PLAZA = [{ x: 143, z: 3.5 }, { x: 156, z: 5 }, { x: 167, z: 0.5 }, { x: 150, z: -3.5 }];
export const CITY = { BLOCK, HALL, HOMES, GRATES, PLAZA };

export class City {
  constructor(gore) {
    const scene = this.group = new THREE.Group(), R = seeded(43);
    Object.assign(this, {
      name: 'The City', field: { x: (WEST + EAST) / 2, z: 0, w: EAST - WEST, h: 24 }, bounds: { x0: WEST + 2, x1: EAST - 5, z0: -7.6, z1: 7.6 }, view: { x0: -4, x1: EAST - 20, z0: -3, z1: 1.2, tilt: 0.76 }, start: { x: -4, z: 1.5 },
      obstacles: [], alleys: [], sewers: [], kegs: [], fires: [], breakables: [], cats: [],
      sky: { back: 0x141a26, near: 36, far: 120, top: 0x9fb2dc, low: 0x3a3430, fill: 1.6, sun: 0xb9ccff, power: 2.3 },
    });
    const [map, bump] = cobbles(), gm = new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 2.2, roughness: 0.88 }); gore.ground.apply(gm);
    const geo = new THREE.PlaneGeometry(EAST - WEST + 80, 74).rotateX(-Math.PI / 2).translate((WEST + EAST) / 2, 0, -25), p = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 110, p.getZ(i) / 110);
    const ground = new THREE.Mesh(geo, gm); ground.receiveShadow = true; scene.add(ground);

    const parts = Array.from({ length: 6 }, () => ({ k: new Kit(), glow: new Kit() })), near = (x) => parts[clamp(Math.floor((x - WEST) / 34), 0, 5)];
    const put = (x, z, ry, fn) => { const { k, glow } = near(x); k.at(x, 0, z, ry, () => glow.at(x, 0, z, ry, () => fn(k, glow))); }, solid = (x, z, r) => { const o = { x, z, r }; this.obstacles.push(o); return o; };
    // The street: tall houses shoulder to shoulder, with alleys that rats like.
    for (const [x, w, f] of [[-1, 7.5, 2], [6.8, 6, 3], [14, 7, 2], [23, 7.5, 3], [31, 7, 2], [39.5, 7, 3], [48.5, 8, 2], [58, 7, 3], [66, 7, 2], [75.5, 7.5, 3], [84, 7, 2], [92.5, 7, 3], [100.5, 7, 2], [110, 7.5, 3], [118.5, 7, 2], [128, 7, 3], [136.5, 7, 2], [175, 7, 3]]) put(x, -12.6, 0, (k, glow) => house(k, glow, R, w, 6, f, false));
    for (let i = 0; i < 13; i++) put(-10 + i * 15 + R() * 4, -23, 0, (k, glow) => house(k, glow, R, 8, 5, 3, false));
    for (let x = WEST; x < EAST; x += 1.25) { const h = 0.35 + R() * 0.25; near(x).k.box(1.2, h, 0.6, R() < 0.5 ? '#514f4b' : '#5d5a55', x, h / 2, 9.5, 0, (R() - 0.5) * 0.12, 0); }
    // The gate you came in by.
    put(-13, 0, 0, (k) => { for (const z of [-11, 10.5]) { k.cyl(2.6, 2.9, 12, 9, '#47454a', 0, 6, z); k.add(new THREE.ConeGeometry(3.2, 4, 9), '#2b262c', 0, 14, z); } k.box(2, 2.4, 20, '#47454a', -0.5, 8.6, 0); });
    // Market stalls, a cart of the dead, and bits of town.
    const stall = (x, z, c) => { put(x, z, 0, (k) => { k.box(2.4, 0.12, 1.2, '#5e4126', 0, 0.95, 0); for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(0.12, b > 0 ? 2.1 : 2.6, 0.12, '#3f2a18', a * 1.15, b > 0 ? 1.05 : 1.3, b * 0.7); for (let i = 0; i < 6; i++) k.box(0.45, 0.05, 1.9, i % 2 ? '#a89a7c' : c, -1.12 + i * 0.45, 2.4, 0, 0.33); for (let i = 0; i < 7; i++) k.add(new THREE.IcosahedronGeometry(0.13, 0), ['#7f9a3a', '#a5472b', '#c2a24a'][i % 3], -0.9 + i * 0.3, 1.12, (i % 2) * 0.3 - 0.1); }); solid(x, z, 1.35); };
    stall(45.5, -6.6, '#7c1f1f'); stall(58, -6.6, '#27406b'); stall(68.5, -6.7, '#3b6b27'); stall(80, -6.6, '#6b5a27');
    for (const [x, z, l] of [[3, -8.6, 0], [19.4, -8.7, 0], [26.6, -8.8, 0], [35.4, 7.2, 0], [62.4, -8.6, 0], [71, -8.6, 0], [88.4, -8.7, 1], [105.4, -8.5, 0], [114.4, -8.8, 0]]) barrel(near(x).k, x, z, l);
    // More of the crates, waiting to be unpacked. Or unpacked already, from the inside.
    put(83.4, 5.8, 0.4, (k) => { crate(k, 0, 0, 0, 1.2, 0.1); crate(k, 1.4, 0, 0.3, 1.1, -0.2); k.box(1.1, 0.1, 1.1, '#6b4a2a', -1.2, 0.3, 0.4, 0.5, 0.4, 0.2); seal(k, 0, 0.65, 0.64, 1.2); seal(k, 1.4, 0.6, 0.9, 1.1); for (let i = 0; i < 16; i++) k.box(0.5 + R() * 0.5, 0.03, 0.05, '#b79a4c', (R() - 0.5) * 4, 0.03, 0.9 + R(), 0, R() * 3, 0); }); solid(83.8, 5.8, 1.4);

    // Drains: a dark hole, and a lid that slides over it.
    const std = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 }), lit = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
    const drain = (s) => { near(s.x).k.cyl(1.15, 1.25, 0.07, 14, '#4a4844', s.x, 0.035, s.z); near(s.x).k.cyl(0.95, 0.95, 0.04, 14, '#020203', s.x, 0.06, s.z); const lk = new Kit(); lk.cyl(0.98, 0.98, 0.09, 14, '#33353a', 0, 0, 0); for (let i = -2; i <= 2; i++) lk.box(0.1, 0.05, 1.7 - Math.abs(i) * 0.35, '#1c1d20', i * 0.34, 0.06, 0); const lid = lk.mesh(std); scene.add(lid); return { ...s, lid, shut: 0 }; };
    this.grates = GRATES.map(drain); this.plaza = PLAZA.map(drain);
    // Doors with families behind them.
    this.homes = HOMES.map((x) => { const f = new Kit(); f.box(2.2, 2.7, 0.2, '#3b2618', x, 1.35, -9.45); f.box(1.5, 2.3, 0.08, '#0b0806', x, 1.15, -9.36); near(x).k.list.push(...f.list); const d = new Kit(); d.box(1.5, 2.3, 0.12, '#6b4a2a', 0.75, 1.15, 0); for (const y of [0.5, 1.8]) d.box(1.5, 0.14, 0.05, '#2b2b2e', 0.75, y, 0.08); d.box(0.16, 1.5, 0.04, '#a81616', 0.75, 1.15, 0.09, 0, 0, 0.7); d.box(0.16, 1.5, 0.04, '#a81616', 0.75, 1.15, 0.09, 0, 0, -0.7); const door = d.mesh(std); door.position.set(x - 0.75, 0, -9.26); scene.add(door); return { x, z: -7, door, open: 0 }; });
    // The cheese cart.
    const ck = new Kit(); ck.box(2.6, 0.16, 1.5, '#543a22', 0, 0.75, 0); for (const s of [-1, 1]) { ck.box(2.6, 0.4, 0.08, '#6b4a2a', 0, 1, s * 0.72); for (const x of [-0.8, 0.8]) ck.cyl(0.5, 0.5, 0.1, 12, '#3b2817', x, 0.5, s * 0.85, Math.PI / 2); } for (let i = 0; i < 5; i++) ck.add(new THREE.CylinderGeometry(0.42, 0.42, 0.34, 11), i % 2 ? '#f2b51d' : '#d9931a', -0.85 + (i % 3) * 0.85, 1.05 + (i > 2 ? 0.36 : 0), (i % 2) * 0.4 - 0.2); ck.box(1.7, 0.08, 0.08, '#543a22', -1.9, 0.95, 0.4); ck.box(1.7, 0.08, 0.08, '#543a22', -1.9, 0.95, -0.4); ck.box(0.4, 0.5, 0.4, '#6b2418', 1, 1.1, 0);
    this.cart = ck.mesh(std); scene.add(this.cart); this.cartAt = { isFolk: true, x: 90, z: 1, r: 1.1, down: false, off: true }; this.obstacles.push(this.cartAt);
    // The barricade, made of everybody's furniture.
    const bk = new Kit(); for (let z = -8; z < 9; z += 1.15) { const s = R(); if (s < 0.4) crate(bk, 0, 0, z, 1.1, R()); else if (s < 0.7) barrel(bk, 0, z, 0); else { bk.box(1.3, 0.1, 1, '#6b4a2a', 0, 0.8, z, 0.5, R(), 0.2); bk.box(0.1, 1.1, 0.1, '#4a3522', 0.3, 0.5, z, 0.2, 0, 0.2); } bk.box(0.14, 1.9, 0.14, '#4a3522', (R() - 0.5) * 0.8, 0.9, z + 0.4, 0.4, 0, R() - 0.5); bk.box(1, 0.7, 0.8, ['#6a4666', '#5e4126', '#3f5a73'][(R() * 3) | 0], 0.4, 1.2, z, R(), R(), 0.3); }
    this.wall = bk.mesh(std); this.wall.position.x = BLOCK; scene.add(this.wall);

    // The hall of the Order, with its front standing open and its founders on the wall.
    put(HALL.x, HALL.z, 0, (k, glow) => {
      const st = '#6d6a68', dk = '#4c4a4d', w = 25; k.box(w, 0.12, 8, '#4a3a2c', 0, 0.06, 0); k.box(w, 7, 0.6, st, 0, 3.5, -3.8); for (const s of [-1, 1]) { k.box(0.8, 7, 8, st, s * w / 2, 3.5, 0); k.cyl(1.3, 1.5, 8.5, 8, dk, s * w / 2, 4.2, 4.2); k.add(new THREE.ConeGeometry(1.8, 2.6, 8), '#2b262c', s * w / 2, 9.7, 4.2); }
      for (const x of [-7.6, 7.6]) { k.cyl(0.35, 0.42, 3, 8, st, x, 1.5, 3.9); k.box(1, 0.3, 1, dk, x, 3.1, 3.9); } k.box(w, 0.5, 0.7, dk, 0, 7.1, -3.7);
      for (const x of [-10.4, 10.4]) { k.box(1.6, 4.4, 0.06, '#8d0b0b', x, 3.6, -3.45); seal(k, x, 3.9, -3.4, 2.4); }
      // Five founders. One of them has been dealt with.
      [-6.4, -3.2, 0, 3.2, 6.4].forEach((x, i) => { const y = 2.9; k.box(2.3, 2.9, 0.16, '#b8892f', x, y, -3.42); k.box(1.9, 2.5, 0.06, ['#2c3a30', '#33303f', '#17141a', '#3a2c28', '#2b3440'][i], x, y, -3.32); const cloth = ['#7a2a22', '#54264a', '#101014', '#2a4f7a', '#4f5e38'][i]; k.box(1.3, 0.8, 0.05, cloth, x, y - 0.78, -3.27); k.add(new THREE.SphereGeometry(0.4, 9, 7).scale(0.85, 1.1, 0.12), i === 2 ? '#b99c84' : ['#d9a883', '#e2b794', '#d9a883', '#c58e68', '#a8714c'][i], x, y + 0.12, -3.26); if (i !== 2) { k.box(0.75, 0.2, 0.05, ['#8d8a84', '#d8d4c8', '', '#3a2417', '#1f1a17'][i], x, y + 0.5, -3.2); for (const s of [-1, 1]) k.box(0.07, 0.07, 0.04, '#0b0908', x + s * 0.13, y + 0.16, -3.17); if (i % 2 === 0) k.box(0.45, 0.35, 0.05, '#8d8a84', x, y - 0.25, -3.18); } else for (let j = 0; j < 9; j++) k.box(0.06, 1 + R() * 0.7, 0.03, j % 3 ? '#e4d8bd' : '#0a0809', x + (R() - 0.5) * 0.45, y + 0.12 + (R() - 0.5) * 0.3, -3.15 + j * 0.004, 0, 0, (R() - 0.5) * 2.6); k.box(1, 0.24, 0.05, '#b8892f', x, y - 1.7, -3.42); if (i === 2) k.box(0.8, 0.05, 0.03, '#1a1208', x, y - 1.7, -3.38, 0, 0, 0.12); glow.box(0.12, 0.26, 0.12, '#ffcf6a', x + 1.6, 1.8, -3.3); });
      k.box(7, 0.14, 1.4, '#5e4126', 0, 0.9, -0.4); for (const s of [-1, 1]) k.box(0.2, 0.9, 1.1, '#3f2a18', s * 3, 0.45, -0.4); for (let i = 0; i < 4; i++) k.cyl(0.14, 0.11, 0.26, 7, '#8a8172', -2.2 + i * 1.4, 1.1, -0.3 + (i % 2) * 0.4);
    });
    for (const [x, z] of [[-8, -8], [9.7, -8.3], [27, -7.8], [43.6, -8], [53.2, -8.4], [71, -8], [88, -7.8], [105.3, -8], [123, -8], [141, -8], [173, -8]]) { scene.add(brazier(x, z)); this.fires.push({ x, z, y: 1.25 }); }
    for (const x of [-4.8, 1.6, 8]) this.fires.push({ x: HALL.x + x, y: 1.9, z: HALL.z - 3.2, s: 0.5, lz: 1.5 });
    this.fires.push(this.blaze = { x: BLOCK, y: 0.6, z: -4, s: 1.6, off: true }, this.blaze2 = { x: BLOCK, y: 0.5, z: 5.5, s: 1.3, off: true });

    for (const q of parts) { if (q.k.list.length) scene.add(q.k.mesh(std)); if (q.glow.list.length) { const m = q.glow.mesh(lit); m.castShadow = m.receiveShadow = false; scene.add(m); } }
    const moon = new THREE.Mesh(new THREE.CircleGeometry(5, 32), new THREE.MeshBasicMaterial({ color: 0xe8e6d2, fog: false })); this.moon = moon; moon.position.set(0, 34, -80); scene.add(moon);
    for (const [x, z, c] of [[5, 5, '#2a2622'], [22, 6, '#a3622a'], [38, -6, '#8d8a84'], [70, 6, '#2a2622'], [97, -6.5, '#d8cdb2'], [113, 6, '#a3622a']]) { const k = new Kit(); k.add(new THREE.IcosahedronGeometry(0.17, 1).scale(0.8, 0.85, 1.7), c, 0, 0.26, 0); k.add(new THREE.IcosahedronGeometry(0.12, 1), c, 0, 0.42, 0.3); for (const s of [-1, 1]) { k.add(new THREE.ConeGeometry(0.045, 0.1, 4), c, s * 0.06, 0.55, 0.3); for (const f of [-1, 1]) k.box(0.05, 0.2, 0.05, c, s * 0.08, 0.1, f * 0.16); } k.cyl(0.02, 0.03, 0.42, 5, c, 0, 0.48, -0.32, -0.5); const mesh = k.mesh(std); scene.add(mesh); this.cats.push({ x, z, home: [x, z], mesh, yaw: 0, t: 1, vx: 0, vz: 0, peck: 0.15 }); }
    this.set();
  }
  set({ homes = false, shut = false, cart = 90, blown = false } = {}) {
    for (const h of this.homes) { h.open = homes ? 1 : 0; h.opening = homes; } for (const g of this.grates) g.shut = shut ? 1 : 0; for (const g of this.plaza) g.shut = 0; this.cartAt.x = cart; this.cartAt.off = blown; this.cart.visible = !blown; this.wall.visible = !blown; this.blaze.off = this.blaze2.off = !blown;
    for (const c of this.cats) [c.x, c.z] = c.home;
  }
  update(dt, game) {
    this.moon.position.x = game.view.x - 24;
    for (const h of this.homes) { if (h.opening) h.open = Math.min(1, h.open + dt * 2); h.door.rotation.y = -h.open * 1.9; }
    for (const g of [...this.grates, ...this.plaza]) { const s = 1 - g.shut; g.lid.position.set(g.x + s * 1.35, 0.1 + s * 0.02, g.z + s * 0.5 + (g.shake ? rand(-0.05, 0.05) : 0)); g.lid.rotation.z = s * 0.06; }
    this.cart.position.set(this.cartAt.x, 0, this.cartAt.z); for (const c of this.cats) scurry(c, game, dt, 6);
  }
}
