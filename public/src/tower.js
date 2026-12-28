// Story level four: along the top of the castle wall to the tower, with the city burning below, and one hill far away.
import * as THREE from 'three';
import { Kit, barrel, brazier, cobbles, gable } from './world.js';
import { seeded, rand, clamp, damp } from './util.js';

const WEST = -18, EAST = 150, POTS = [{ x: 14, z: -1.5 }, { x: 27, z: 2 }, { x: 40, z: -1.5 }], KNOT = { x: 76, z: 0 }, DOOR = 94, TOP = { x: 120, z: 0 }, HILL = { x: 260, z: 0 };
export const TOWER = { POTS, KNOT, DOOR, TOP, HILL };
const std = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 }), lit = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
const STONE = '#5b5960', DARK = '#403e46', ROOF = '#27222b';

export class Tower {
  constructor(gore) {
    const scene = this.group = new THREE.Group(), R = seeded(83);
    Object.assign(this, {
      name: 'The Tower', field: { x: (WEST + EAST) / 2, z: 0, w: EAST - WEST, h: 24 }, bounds: { x0: WEST + 2, x1: EAST - 12, z0: -7.6, z1: 7.6 }, view: { x0: -4, x1: 124, z0: -3, z1: 1.2, tilt: 0.76 }, start: { x: -4, z: 1.5 },
      obstacles: [], alleys: [], sewers: [], kegs: [], fires: [], breakables: [],
      sky: { back: 0x24121a, near: 40, far: 140, top: 0xc09ab8, low: 0x40241c, fill: 1.5, sun: 0xffb9a0, power: 2.1 },
    });
    const [map, bump] = cobbles(), gm = new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 2.2, roughness: 0.88 }); gore.ground.apply(gm);
    const g = new THREE.PlaneGeometry(EAST - WEST + 40, 20).rotateX(-Math.PI / 2).translate((WEST + EAST) / 2, 0, 0), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 110, p.getZ(i) / 110); const floor = new THREE.Mesh(g, gm); floor.receiveShadow = true; scene.add(floor);
    const parts = Array.from({ length: 6 }, () => ({ k: new Kit(), glow: new Kit() })), near = (x) => parts[clamp(Math.floor((x - WEST) / 28), 0, 5)];
    const put = (x, y, z, ry, fn) => { const { k, glow } = near(x); k.at(x, y, z, ry, () => glow.at(x, y, z, ry, () => fn(k, glow))); }, solid = (x, z, r) => { const o = { x, z, r }; this.obstacles.push(o); return o; };
    // Battlements: tall teeth at the back, low ones in front so they never hide the fight.
    for (let x = WEST - 20; x < EAST + 20; x += 2.4) { const k = near(x).k; k.box(2.4, 0.7, 0.9, R() < 0.5 ? STONE : '#55535a', x, 0.35, -9.6); k.box(1.3, 0.9, 0.9, STONE, x, 1.1, -9.6); k.box(2.4, 0.3, 0.8, R() < 0.5 ? DARK : STONE, x, 0.15, 9.7); k.box(2.4, 14, 0.5, DARK, x, -7, -10.1); }
    for (const x of [50, 58]) put(x, 0, -11.5, 0, (k, glow) => { k.cyl(2.6, 2.9, 9, 9, STONE, 0, 2, 0); k.add(new THREE.ConeGeometry(3.4, 5, 9), ROOF, 0, 9, 0); glow.box(0.5, 1.2, 0.1, '#ff7a2a', 0, 4, 2.65); });
    // The city below, some of it on fire.
    for (let i = 0; i < 120; i++) { const x = WEST - 30 + R() * 230, z = -26 - R() * 70, w = 4 + R() * 4, h = 4 + R() * 5, d = 4 + R() * 3; put(x, -17, z, (R() - 0.5) * 0.5, (k, glow) => { k.box(w, h, d, ['#4b3f3a', '#54483f', '#3f3a40'][i % 3], 0, h / 2, 0); k.add(gable(w + 0.6, 3, d + 0.8), ['#3a2026', '#2c2730', '#33241f'][i % 3], 0, h, 0); for (let j = 0; j < 3; j++) if (R() < 0.6) glow.box(0.6, 0.9, 0.1, R() < 0.7 ? '#ff9a3a' : '#ffcf6a', (j - 1) * w * 0.3, h * 0.6, d / 2 + 0.05); if (R() < 0.22) for (let j = 0; j < 4; j++) glow.add(new THREE.ConeGeometry(0.5 + R() * 0.8, 2.5 + R() * 3, 5), j % 2 ? '#ff5a14' : '#ffb03a', (R() - 0.5) * w, h + 2 + R() * 1.5, d / 2 + 0.4); }); }
    for (const [x, z, l] of [[4, -8, 0], [21, 7.4, 0], [33.5, -8.2, 0], [48, 7.2, 1], [66, -8, 0], [67, -8.4, 0], [88, 7.2, 0]]) barrel(near(x).k, x, z, l);
    // Pots of the cook's soup.
    this.pots = POTS.map(({ x, z }) => {
      const k = new Kit(), s = new Kit(); k.add(new THREE.SphereGeometry(1, 12, 8, 0, 6.3, 0.9, 2.3), '#26272b', 0, 1.15, 0); k.add(new THREE.TorusGeometry(0.8, 0.09, 5, 14), '#3a3c42', 0, 1.75, 0, Math.PI / 2); s.cyl(0.76, 0.76, 0.05, 12, '#7f9a2a', 0, 1.68, 0); for (let i = 0; i < 5; i++) s.add(new THREE.IcosahedronGeometry(0.12, 0), i % 2 ? '#c2622a' : '#d8cdb2', Math.cos(i * 1.4) * 0.45, 1.72, Math.sin(i * 1.4) * 0.45);
      for (let i = 0; i < 5; i++) { const a = i * 1.26; near(x).k.cyl(0.07, 0.09, 1.3, 5, '#3f2a18', x + Math.cos(a) * 0.5, 0.12, z + Math.sin(a) * 0.5, Math.PI / 2, a, 0); }
      const mesh = new THREE.Group(), soup = s.mesh(std); mesh.add(k.mesh(std), soup); mesh.position.set(x, 0, z); scene.add(mesh); solid(x, z, 1); this.fires.push({ x, z: z + 0.2, y: 0.1, s: 0.8 });
      const o = { x, z, r: 1.1, mesh, soup, broken: false, wait: 0, hit: (_, game) => {
        o.broken = true; o.wait = 9; o.tip = 1; game.sound.play('gob', { x }); game.sound.hiss(3000, 500, 1.4, 0.35); game.shake = 0.5; const R2 = 6.2; game.ring(x, z, R2, 0.5, 0x9ac43a); game.gore.kick(x, z, R2, 6);
        for (const r of [...game.rats]) { const dx = r.x - x, dz = r.z - z, d = Math.hypot(dx, dz) || 1; if (d < R2 + r.r) game.hurtRat(r, 5, dx / d, dz / d, 9, { how: 'heavy' }); } if (Math.random() < 0.4) game.hud.toast(['Soup is served.', 'Needs salt.', 'It is mostly turnip. And now rat.'][(Math.random() * 3) | 0], '#c8e07a');
      } }; this.breakables.push(o); return o;
    });
    // The tower door.
    for (const z of [-9, 9.4]) put(DOOR, 0, z, 0, (k) => { const h = z < 0 ? 6 : 1.4; k.cyl(0.9, 1.05, h, 8, DARK, 0, h / 2, 0); k.cyl(1.15, 0.9, 0.5, 8, STONE, 0, h, 0); }); near(DOOR).k.box(1.3, 0.05, 18, DARK, DOOR, 0.02, 0);
    const dk = new Kit(); for (let z = -7.6; z < 8; z += 0.8) dk.box(0.2, 2.4, 0.78, Math.round(z) % 2 ? '#4a3220' : '#3f2a1a', 0, 1.2, z); for (const y of [0.5, 1.9]) dk.box(0.28, 0.16, 15.8, '#26272b', 0, y, 0); this.door = dk.mesh(std); this.door.position.x = DOOR; scene.add(this.door);
    // The top: a broken circle of pillars and old banners, and a great deal of cheese he has been saving.
    for (const [x, h] of [[103, 5.5], [109, 3], [131, 4.6], [137, 6]]) put(x, 0, -8.4, 0, (k) => { k.cyl(0.7, 0.85, h, 8, STONE, 0, h / 2, 0); k.box(1.9, 0.4, 1.9, DARK, 0, 0.2, 0); if (h > 4) { k.box(1.2, 2.8, 0.06, '#6a2684', 0, h - 1.8, 0.88); k.box(0.5, 0.5, 0.05, '#d6a02c', 0, h - 1.5, 0.93, 0, 0, 0.785); } });
    put(120, 0, -8.4, 0, (k) => { for (let i = 0; i < 26; i++) { const r = R(), a = R() * 3.14; k.add(new THREE.CylinderGeometry(0.5, 0.5, 0.36, 10), i % 3 ? '#f2b51d' : '#d9931a', Math.cos(a) * r * 3.6, 0.2 + (1 - r) * 1.5 * R(), -0.4 + Math.sin(a) * r * 0.8, R() * 0.5, R() * 3, R() * 0.5); } for (let i = 0; i < 14; i++) k.add(new THREE.IcosahedronGeometry(0.17, 1), '#cbbd94', (R() - 0.5) * 7, 0.16, 0.5 + R() * 0.5); }); for (const x of [118, 120, 122]) solid(x, -8.6, 1.3);
    for (const [x, z] of [[-10, -8], [8, -8], [46, -8], [62, -8], [90, -7.6], [98.5, -8], [113, -8], [127, -8], [135, -8]]) { scene.add(brazier(x, z)); this.fires.push({ x, z, y: 1.25 }); }
    // Three tails and the knot in the middle.
    const rope = new THREE.CylinderGeometry(0.1, 0.17, 1, 7).rotateX(Math.PI / 2).translate(0, 0, 0.5), flesh = new THREE.MeshStandardMaterial({ color: 0xa8685f, roughness: 0.4, flatShading: true }); this.tails = [0, 1, 2].map(() => { const m = new THREE.Mesh(rope, flesh); m.castShadow = true; m.visible = false; scene.add(m); return m; });
    const kk = new Kit(); for (let i = 0; i < 9; i++) kk.add(new THREE.TorusGeometry(0.34 + R() * 0.18, 0.12, 6, 11), i % 2 ? '#a8685f' : '#7d3a36', (R() - 0.5) * 0.3, 0.4 + (R() - 0.5) * 0.3, (R() - 0.5) * 0.3, R() * 3, R() * 3, R() * 3); this.knot = kk.mesh(std); this.knot.visible = false; scene.add(this.knot);

    this.makeHill(scene, R);
    for (const q of parts) { if (q.k.list.length) scene.add(q.k.mesh(std)); if (q.glow.list.length) { const m = q.glow.mesh(lit); m.castShadow = m.receiveShadow = false; scene.add(m); } }
    this.moon = new THREE.Mesh(new THREE.CircleGeometry(6, 32), new THREE.MeshBasicMaterial({ color: 0xe8a080, fog: false })); this.moon.position.set(0, 30, -95); scene.add(this.moon); this.t = 0; this.set();
  }
  // Nobody can walk here. It is where the story looks at the very end.
  makeHill(scene, R) {
    const X = HILL.x, land = new Kit(); land.add(new THREE.SphereGeometry(60, 40, 14, 0, 6.3, 0, 0.5).scale(1, 0.55, 1), '#1d1a22', X, -33, 0); land.add(new THREE.SphereGeometry(90, 40, 12, 0, 6.3, 0, 0.6).scale(1.6, 0.4, 0.8), '#17141d', X - 30, -36, -62); land.add(new THREE.SphereGeometry(80, 40, 12, 0, 6.3, 0, 0.6).scale(1.5, 0.5, 0.8), '#131019', X + 70, -37, -70);
    for (const [x, z, s] of [[-9, -5, 1.2], [11, -7, 1.5], [15, 1, 0.9]]) land.at(X + x, -1.6, z, R() * 6, () => { land.cyl(0.14 * s, 0.34 * s, 5 * s, 6, '#0e0b10', 0, 2.5 * s, 0); for (let i = 0; i < 7; i++) { const a = i * 1.1; land.cyl(0.03, 0.1 * s, 2.4 * s, 5, '#0e0b10', Math.cos(a) * 0.9 * s, (3 + i * 0.4) * s, Math.sin(a) * 0.9 * s, Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9); } }); scene.add(land.mesh(std));
    const big = new THREE.Mesh(new THREE.CircleGeometry(15, 48), new THREE.MeshBasicMaterial({ color: 0xe0a070, fog: false })); big.position.set(X + 2.6, 9, -88); scene.add(big);
    // The Piper: seven metres of patchwork coat, and no face to speak of.
    const k = new Kit(), rag = (i) => ['#6e1a22', '#8a6a1c', '#4a1218', '#6b5218'][i % 4]; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, r = 1.5 + R() * 0.3; k.add(new THREE.CylinderGeometry(0.2, 0.42, 4.6, 5, 1).translate(0, 2.2, 0), rag(i), Math.cos(a) * r * 0.62, -0.1, Math.sin(a) * r * 0.5, Math.sin(a) * -0.2, 0, Math.cos(a) * 0.2); k.add(new THREE.ConeGeometry(0.28, 1 + R(), 4), rag(i + 1), Math.cos(a) * r, 0.1, Math.sin(a) * r * 0.85, Math.PI); }
    k.cyl(0.55, 1.05, 2, 9, '#5a161e', 0, 4.4, 0); k.cyl(0.95, 0.6, 0.5, 9, '#7a5c18', 0, 5.45, 0); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; k.add(new THREE.ConeGeometry(0.2, 0.8, 4), rag(i), Math.cos(a) * 0.95, 5.2, Math.sin(a) * 0.8, Math.PI); }
    k.cyl(0.16, 0.22, 0.7, 7, '#b9ad96', 0, 5.9, 0.12, 0.25); k.add(new THREE.SphereGeometry(0.42, 11, 9).scale(0.8, 1.35, 0.85), '#cfc4ac', 0, 6.5, 0.28); for (const s of [-1, 1]) k.add(new THREE.SphereGeometry(0.11, 7, 6).scale(1, 1.6, 0.6), '#050304', s * 0.14, 6.6, 0.58); k.box(0.5, 0.05, 0.06, '#1a0608', 0, 6.22, 0.6);
    k.cyl(0.95, 0.98, 0.08, 12, '#4a1218', 0, 6.95, 0.15, 0.12); k.add(new THREE.ConeGeometry(0.52, 2.4, 8), '#5a161e', 0.1, 8.1, 0, -0.12, 0, -0.12); k.cyl(0.54, 0.56, 0.2, 10, '#a07a2c', 0, 7.05, 0.12, 0.12); k.add(new THREE.ConeGeometry(0.16, 2.2, 4).scale(1, 1, 0.3), '#c9bea0', 0.75, 7.9, -0.1, -0.5, 0, -0.7);
    // arms with one elbow too many, and the pipe
    const bone = (a, b, r, c) => { const v = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.clone().normalize())), m = new THREE.Vector3(...a).addScaledVector(v, 0.5); k.add(new THREE.CylinderGeometry(r * 0.8, r, v.length(), 6), c, m.x, m.y, m.z, e.x, e.y, e.z); };
    for (const s of [-1, 1]) { const P = [[s * 0.8, 5.35, 0], [s * 1.9, 4.5, 0.3], [s * 1.5, 5.3, 1.3], [s * 0.3 - 0.35, 5.75 + s * 0.12, 1.5]]; bone(P[0], P[1], 0.26, '#5a161e'); bone(P[1], P[2], 0.2, '#7a5c18'); bone(P[2], P[3], 0.1, '#b9ad96'); for (let i = 0; i < 4; i++) bone(P[3], [P[3][0] + 0.1 + i * 0.09, P[3][1] - 0.4, P[3][2] + 0.12], 0.035, '#b9ad96'); } bone([0.02, 6.25, 0.62], [-0.75, 5.35, 2.5], 0.09, '#d8cdb2');
    this.piper = k.mesh(std); this.piper.position.set(X + 2.4, 0, -2.6); this.piper.rotation.y = -0.45; scene.add(this.piper);
    // Eyes. There are a lot of them.
    const n = 1500, m = new THREE.Matrix4(), e = this.eyes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.07, 0.05), new THREE.MeshBasicMaterial({ color: 0xffc23a, fog: false }), n * 2); for (let i = 0; i < n; i++) { const far = i / n, z = 1 - far * 34 - R() * 3, x = X + (R() - 0.5) * (26 + far * 70), y = -0.1 - Math.max(0, -z - 6) * 0.12 + far * 3.5 * R() - Math.abs(x - X) * 0.025 + 0.35, s = 1 + far * 1.6; for (const q of [0, 1]) e.setMatrixAt(i * 2 + q, m.makeScale(s, s, s).setPosition(x + (q ? 0.13 : -0.13) * s, y, z)); } e.frustumCulled = false; e.count = 0; scene.add(e); this.fires.push(this.camp = { x: X - 3.2, z: 0.4, y: 0, s: 0.7, off: true });
  }
  set({ door = false } = {}) { this.open = door; this.up = door ? 1 : 0; for (const o of this.pots) { o.broken = false; o.wait = o.tip = 0; } this.king = null; this.horde = 0; this.eyes.count = 0; this.camp.off = true; this.tie(null); }
  // Ties the three tails to the middle.
  tie(rats) { this.tails.forEach((m, i) => { const r = rats?.[i]; m.visible = !!r; if (r) { const bx = r.x - Math.sin(r.yaw) * 1.1 * r.scale, bz = r.z - Math.cos(r.yaw) * 1.1 * r.scale, c = this.knot.position; m.position.set(c.x, 0.45, c.z); m.lookAt(bx, 0.7, bz); m.scale.set(1, 1, Math.max(0.1, Math.hypot(bx - c.x, bz - c.z))); } }); this.knot.visible = !!rats; }
  update(dt, game) {
    this.t += dt; this.moon.position.x = game.view.x - 26; this.moon.visible = game.view.x < 200; if (this.open) this.up = Math.min(1, this.up + dt); this.door.position.y = -this.up * 2.7; this.door.visible = this.up < 1;
    for (const o of this.pots) { if (o.broken) { o.wait -= dt; if (o.wait <= 0) o.broken = false; } o.tip = Math.max(0, o.tip - dt * 1.1); o.mesh.rotation.z = Math.sin(o.tip * Math.PI) * 0.9; o.soup.visible = !o.broken; o.soup.position.y = Math.sin(this.t * 7 + o.x) * 0.015; }
    // King Gnawbert, whenever the script and not the fight is moving him.
    const q = this.king; if (q) { q.t = (q.t || 0) + dt * (q.clip === 'run' ? 1.1 : q.clip === 'dead' ? 1.4 : q.clip === 'attack' ? 0.8 : 0.35); if (q.to) { const dx = q.to.x - q.x, dz = q.to.z - q.z, d = Math.hypot(dx, dz); if (d < 0.2) { q.to = null; q.clip = 'idle'; } else { q.x += dx / d * 7 * dt; q.z += dz / d * 7 * dt; q.yaw = Math.atan2(dx, dz); } } const s = 1.85, once = q.clip === 'dead' || q.clip === 'attack'; game.hordes.ratking.push(new THREE.Matrix4().makeRotationY(q.yaw || 0).scale(new THREE.Vector3(s, s, s)).setPosition(q.x, q.y || 0, q.z), q.clip, once ? Math.min(1, q.t) : q.t, { gore: q.gore || 0 }); if (q.clip === 'attack' && q.t > 1) { q.clip = 'idle'; } }
    if (this.horde) { this.eyes.count = Math.min(this.eyes.instanceMatrix.count, Math.floor(damp(this.eyes.count, this.eyes.instanceMatrix.count, 0.9, dt)) + 2); this.piper.rotation.z = Math.sin(this.t * 0.9) * 0.025; for (let i = 0; i < 14; i++) { const a = i * 0.45 + this.t * (0.5 + (i % 3) * 0.12), r = 2.2 + (i % 4) * 0.5; game.hordes[i % 4 ? 'rat' : 'baby'].push(new THREE.Matrix4().makeRotationY(-a).setPosition(HILL.x + 2.4 + Math.cos(a) * r, 0, -2.6 + Math.sin(a) * r * 0.8), 'run', this.t * 2 + i * 0.3, {}); } }
  }
}
