// Story level one: the road through the farms outside the walls, at dusk. Everything here is built from code.
import * as THREE from 'three';
import { Kit, gable, barrel, crate, brazier } from './world.js';
import { seeded, rand, clamp } from './util.js';

const WEST = -18, EAST = 172, RIVER = { x0: 60, x1: 64.5 }, BARN = { x: 101, z: -11.5 }, CHAPEL = { x: 151, z: -13 };
const road = (x) => 0.6 + Math.sin(x * 0.07) * 1.6 * Math.min(1, Math.abs(x - 62) / 14); // straightens up for the bridge

function dirt() {
  const R = seeded(11), S = 512, [c, b] = [0, 1].map(() => { const k = document.createElement('canvas'); k.width = k.height = S; return k; }), g = c.getContext('2d'), h = b.getContext('2d');
  g.fillStyle = '#c4c4c4'; g.fillRect(0, 0, S, S); h.fillStyle = '#777'; h.fillRect(0, 0, S, S);
  const dab = (n, r0, r1, col) => { for (let i = 0; i < n; i++) { const x = R() * S, y = R() * S, r = r0 + R() * r1, v = R(), a = R() * 3; for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { if (x + ox < -r || x + ox > S + r || y + oy < -r || y + oy > S + r) continue; for (const [k, s] of [[g, col(v)], [h, v > 0.5 ? 'rgba(255,255,255,.25)' : 'rgba(0,0,0,.25)']]) { k.fillStyle = s; k.beginPath(); k.ellipse(x + ox, y + oy, r, r * 0.6, a, 0, 7); k.fill(); } } } };
  dab(160, 14, 40, (v) => (v > 0.5 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.09)')); dab(1500, 1, 4, (v) => (v > 0.6 ? 'rgba(255,250,235,.3)' : 'rgba(20,16,12,.28)'));
  return [c, b].map((k, i) => { const t = new THREE.CanvasTexture(k); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (!i) t.colorSpace = THREE.SRGBColorSpace; return t; });
}

function cottage(k, glow, R, w, { burning = false, door = true } = {}) {
  const wall = ['#b3a07c', '#a08c6b', '#8f8370'][(R() * 3) | 0], wood = '#3b2618', thatch = burning ? '#1f1813' : ['#8a7242', '#7a6238', '#93804f'][(R() * 3) | 0], d = 4.4, h = 2.3;
  k.box(w, 0.4, d, '#55524d', 0, 0.2, 0); k.box(w - 0.1, h, d - 0.1, burning ? '#5a4c3c' : wall, 0, 0.4 + h / 2, 0);
  for (const x of [-w / 2, -w / 6, w / 6, w / 2]) k.box(0.16, h, 0.14, wood, x, 0.4 + h / 2, d / 2); for (const y of [0.5, h + 0.35]) k.box(w + 0.1, 0.16, 0.18, wood, 0, y, d / 2);
  if (door) k.box(0.95, 1.8, 0.14, '#2c1a10', 0, 1.2, d / 2 + 0.02);
  for (const s of [-1, 1]) { const lit = burning || R() < 0.6; (lit ? glow : k).box(0.6, 0.6, 0.08, burning ? '#ff7a1c' : lit ? '#ffb347' : '#14161a', s * w / 3, 1.7, d / 2 + 0.02); k.box(0.06, 0.6, 0.12, wood, s * w / 3, 1.7, d / 2 + 0.03); k.box(0.8, 0.09, 0.2, wood, s * w / 3, 1.36, d / 2 + 0.06); }
  const rh = 2 + R() * 0.5; k.add(gable(w + 0.9, rh, d + 1.3), thatch, 0, h + 0.35, 0); k.add(gable(w + 1, 0.35, 0.9), new THREE.Color(thatch).multiplyScalar(0.75), 0, h + 0.2 + rh, 0); k.box(0.7, 1.9, 0.7, '#55504b', w * 0.32, h + rh * 0.8, -0.7);
}
const tree = (k, R, x, z, s = 1, dead = false) => k.at(x, 0, z, R() * 6, () => {
  k.cyl(0.12 * s, 0.26 * s, 2.6 * s, 6, '#33251a', 0, 1.3 * s, 0); if (dead) { for (let i = 0; i < 5; i++) { const a = i * 1.3; k.cyl(0.03 * s, 0.08 * s, 1.5 * s, 5, '#33251a', Math.cos(a) * 0.5 * s, (2.2 + i * 0.22) * s, Math.sin(a) * 0.5 * s, Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9); } return; }
  for (let i = 0; i < 4; i++) k.add(new THREE.IcosahedronGeometry((0.8 + R() * 0.6) * s, 0), ['#39452a', '#46502c', '#59502a', '#6b4d25'][(R() * 4) | 0], (R() - 0.5) * 1.5 * s, (2.7 + R() * 1.2) * s, (R() - 0.5) * 1.5 * s, R() * 3, R() * 3, 0);
});
function fence(k, R, x0, x1, z) { for (let x = x0; x < x1; x += 1.7) { if (R() < 0.12) continue; k.box(0.13, 1, 0.13, '#4a3522', x, 0.5, z, 0, 0, (R() - 0.5) * 0.2); for (const y of [0.4, 0.8]) k.box(1.8, 0.09, 0.06, '#5b432c', x + 0.85, y + (R() - 0.5) * 0.08, z, 0, 0, (R() - 0.5) * 0.09); } }
const hay = (k, x, z, r = 0.75) => { k.cyl(r, r, 1.2, 12, '#a88c45', x, r, z, Math.PI / 2, 0.3, 0); k.cyl(r * 0.6, r * 0.6, 1.24, 10, '#8a7034', x, r, z, Math.PI / 2, 0.3, 0); };
// The order's crest, on the crates nobody was meant to look at.
const seal = (k, x, y, z, s = 1) => { k.cyl(0.24 * s, 0.24 * s, 0.05, 12, '#8d0b0b', x, y, z, Math.PI / 2, 0, 0); k.box(0.07 * s, 0.3 * s, 0.03, '#e9c46a', x, y, z + 0.035); k.box(0.24 * s, 0.06 * s, 0.03, '#e9c46a', x, y + 0.05 * s, z + 0.035); };

export class Outskirts {
  constructor(gore) {
    const scene = this.group = new THREE.Group(), R = seeded(77); this.t = 0;
    Object.assign(this, {
      name: 'The Outskirts', field: { x: (WEST + EAST) / 2, z: 0, w: EAST - WEST, h: 24 }, bounds: { x0: WEST + 2, x1: EAST - 6, z0: -7.6, z1: 7.6 }, view: { x0: -4, x1: EAST - 20, z0: -3, z1: 1.2, tilt: 0.76 }, start: { x: -4, z: 1.5 },
      obstacles: [], alleys: [], sewers: [], kegs: [], fires: [], breakables: [], narrows: [{ ...RIVER, z: 0.6, half: 0 }], chickens: [],
      sky: { back: 0x4a3c4a, near: 34, far: 120, top: 0xb9bfe0, low: 0x4a4234, fill: 1.9, sun: 0xffd0a0, power: 2.5 },
    });
    this.ground(scene, gore);
    // Geometry is split into stretches of road, so only what is near the camera is drawn.
    const parts = Array.from({ length: 6 }, () => ({ k: new Kit(), glow: new Kit() })), near = (x) => parts[clamp(Math.floor((x - WEST) / 34), 0, 5)];
    const put = (x, z, ry, fn) => { const { k, glow } = near(x); k.at(x, 0, z, ry, () => glow.at(x, 0, z, ry, () => fn(k, glow))); };
    const solid = (x, z, r) => { const o = { x, z, r }; this.obstacles.push(o); return o; };
    const fire = (x, y, z, s = 1, o = {}) => { const f = { x, y, z, s, lz: s, ...o }; this.fires.push(f); return f; };

    // Cottages along the back of the road, with gaps for rats and washing lines.
    for (const [x, w, ry, b] of [[-11, 6, 0.1, 0], [3, 5.5, 0, 0], [16, 6.5, -0.06, 0], [27, 5.5, 0.05, 1], [37, 6, 0, 0], [49, 5.5, 0.1, 0], [73, 6, -0.05, 0], [83, 5.5, 0.08, 1], [118, 6, 0, 0], [130, 5.5, -0.1, 0]]) { put(x, -11.6, ry, (k, glow) => cottage(k, glow, R, w, { burning: !!b })); if (b) { fire(x - 1.2, 4.6, -11, 1.7); fire(x + 1.4, 4.2, -10.6, 1.3); } }
    for (const [x, z] of [[9.5, -15], [22, -17], [43, -14], [55.5, -11], [68, -13], [90, -15], [111, -13], [124, -16], [139, -12.5], [-17, -9]]) put(x, z, 0, (k) => tree(k, R, 0, 0, 1 + R() * 0.5));
    for (let i = 0; i < 40; i++) { const x = WEST + i * 4.9 + R() * 3; put(x, -24 - R() * 16, 0, (k) => tree(k, R, 0, 0, 1.3 + R() * 0.9, R() < 0.25)); }
    for (const [a, b] of [[-15, -7], [7, 12], [20, 23], [31, 33.5], [41, 46], [52, 58], [66, 69.5], [77, 79.5], [109, 114], [122, 126.5]]) fence(near(a).k, R, a, b, -9);
    // Front edge: low, so it never hides the fight.
    for (let x = WEST; x < EAST; x += 1) { if (x > RIVER.x0 - 1 && x < RIVER.x1 + 1) continue; const { k } = near(x), h = 0.3 + R() * 0.45; if (x > 134) k.box(1, 0.5 + R() * 0.15, 0.5, '#5a5750', x, 0.28, 9.4, 0, (R() - 0.5) * 0.2, 0); else k.add(new THREE.IcosahedronGeometry(0.45 + h * 0.5, 0), ['#38432a', '#414a29', '#4c4527'][(R() * 3) | 0], x + R(), h * 0.4, 9.4 + R() * 0.6, R() * 3, R() * 3, 0); }

    // The turnip farm.
    for (let r = 0; r < 4; r++) for (let i = 0; i < 13; i++) put(13 + i * 1.5 + R() * 0.3, -6.9 + r * 0.95, 0, (k) => { if (r > 1 && i > 4 && i < 9) return; k.add(new THREE.SphereGeometry(0.16, 6, 5), '#b9a3b5', 0, 0.08, 0); for (let j = 0; j < 3; j++) k.box(0.05, 0.3, 0.1, '#5d7a33', (j - 1) * 0.08, 0.3, 0, 0, j, (j - 1) * 0.5); });
    put(25.5, -4.6, 0.3, (k) => { k.cyl(0.07, 0.09, 2.3, 6, '#4a3522', 0, 1.15, 0); k.box(1.7, 0.09, 0.09, '#4a3522', 0, 1.6, 0); k.add(new THREE.IcosahedronGeometry(0.26, 1), '#c9b27a', 0, 2.2, 0); k.box(0.7, 0.75, 0.3, '#6a3a30', 0, 1.45, 0); k.cyl(0.4, 0.42, 0.04, 10, '#7a6238', 0, 2.38, 0); k.cyl(0.18, 0.24, 0.24, 8, '#7a6238', 0, 2.5, 0); }); solid(25.5, -4.6, 0.35);
    for (const [x, z] of [[11, -5.2], [34, 5.4], [35.8, 5.9], [71, -5.5], [88, 5.6], [116.5, -5.6]]) { hay(near(x).k, x, z); solid(x, z, 0.95); }
    // An overturned cart: somebody left in a hurry.
    put(41, 4.2, 0.6, (k) => { k.box(2.6, 1.3, 0.12, '#5e4126', 0, 0.75, 0, -0.35, 0, 0); for (const s of [-1, 1]) k.cyl(0.6, 0.6, 0.1, 12, '#3b2817', s * 1, 0.95, -0.45, 1.2, 0, 0); for (let i = 0; i < 7; i++) k.add(new THREE.SphereGeometry(0.16, 6, 5), i % 2 ? '#b9a3b5' : '#a5472b', -1 + i * 0.4, 0.13, 0.9 + (i % 3) * 0.4); }); solid(41, 4.2, 1.3);
    put(80, 4.8, 0, (k) => { k.cyl(0.95, 1, 0.8, 11, '#676561', 0, 0.4, 0); k.cyl(0.72, 0.72, 0.05, 11, '#050608', 0, 0.8, 0); for (const s of [-1, 1]) k.box(0.14, 1.7, 0.14, '#3f2a18', s * 0.85, 0.85, 0); k.cyl(0.09, 0.09, 1.9, 7, '#5e4126', 0, 1.6, 0, 0, 0, Math.PI / 2); }); solid(80, 4.8, 1.05);
    for (const [x, z, l] of [[-9, -8.4, 0], [30, -8.5, 0], [54, 6.5, 0], [54.9, 6.9, 0], [75, -8.4, 0], [96, -7.6, 1], [128, -8.4, 0]]) barrel(near(x).k, x, z, l);
    // Signpost.
    put(6.5, -6.2, 0.1, (k) => { k.box(0.16, 2.4, 0.16, '#4a3522', 0, 1.2, 0); k.box(1.7, 0.4, 0.08, '#8a6b42', 0.5, 2, 0.1); k.box(0.3, 0.3, 0.08, '#8a6b42', 1.38, 2, 0.1, 0, 0, Math.PI / 4); k.box(1.3, 0.34, 0.08, '#7a5c36', -0.3, 1.5, 0.1); });
    // Windmill, with sails that turn.
    put(48, -19, 0, (k, glow) => { k.cyl(1.7, 2.8, 8, 8, '#8f8370', 0, 4, 0); k.add(new THREE.ConeGeometry(2.1, 2, 8), '#4a3326', 0, 9, 0); glow.box(0.7, 0.9, 0.1, '#ffb347', 0, 3.4, 2.45); k.box(1, 1.8, 0.2, '#2c1a10', 0, 0.9, 2.75); });
    const sk = new Kit(); sk.cyl(0.25, 0.25, 0.6, 8, '#3b2817', 0, 0, 0, Math.PI / 2); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, c = Math.cos(a), s = Math.sin(a); sk.box(0.16, 4.6, 0.1, '#3b2817', -s * 2.3, c * 2.3, 0.2, 0, 0, a); for (let j = 0; j < 7; j++) sk.box(0.9, 0.42, 0.04, j % 3 ? '#b0a283' : '#94866a', -s * (1.2 + j * 0.48) + c * 0.5, c * (1.2 + j * 0.48) + s * 0.5, 0.2, 0, 0, a); }
    const std = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.92 }), lit = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
    this.sails = sk.mesh(std); this.sails.position.set(48, 8, -16.4); scene.add(this.sails);

    // The barn. Its door comes off in your hands, eventually.
    put(BARN.x, BARN.z, 0, (k, glow) => {
      const c = '#6a2c20', w = 10, d = 6; for (const s of [-1, 1]) { k.box((w - 3) / 2, 3.4, 0.2, c, s * (3 + w) / 4, 1.7, d / 2); k.box(0.2, 3.4, d, c, s * w / 2, 1.7, 0); k.box(0.22, 3.4, 0.24, '#c9bb98', s * 1.55, 1.7, d / 2 + 0.05); k.box(0.2, 3.4, 0.26, '#c9bb98', s * w / 2, 1.7, d / 2 + 0.05); }
      k.box(w, 3.4, 0.2, '#4a1f17', 0, 1.7, -d / 2); k.box(w, 0.7, 0.2, c, 0, 3.4, d / 2); k.box(3.3, 0.22, 0.26, '#c9bb98', 0, 3.05, d / 2 + 0.06); glow.box(w - 0.4, 3.2, 0.1, '#b3400f', 0, 1.6, -d / 2 + 0.2);
      k.add(gable(w + 0.8, 3, d + 1), '#241a16', 0, 3.7, 0); glow.box(1, 1, 0.1, '#ff8a2a', -3.2, 2.2, d / 2 + 0.08); glow.box(1, 1, 0.1, '#ff8a2a', 3.2, 2.2, d / 2 + 0.08);
    });
    this.barnFires = [[-3.4, 5.4, 1.6, 2.6], [0.4, 6.8, 0.2, 3], [3.6, 5.2, 1.6, 2.4], [-4.8, 3.4, 3, 1.4], [4.7, 3.6, 3, 1.3], [-3.2, 1.9, 3.1, 0.9], [3.2, 1.9, 3.1, 0.9], [-1.8, 3.8, 3.5, 1.2], [2, 3.9, 3.5, 1.4]].map(([x, y, z, s]) => fire(BARN.x + x, y, BARN.z + z, s, { ly: 0 }));
    const dk = new Kit(); dk.box(3, 2.9, 0.18, '#7a4a2c', 0, 1.45, 0); for (const s of [-1, 1]) { dk.box(0.14, 3.2, 0.1, '#c9bb98', 0, 1.45, 0.12, 0, 0, s * 0.8); dk.box(0.16, 2.9, 0.1, '#c9bb98', s * 1.4, 1.45, 0.12); } dk.box(3.2, 0.24, 0.16, '#3b2817', 0, 1.2, 0.22);
    const door = this.door = dk.mesh(std); door.position.set(BARN.x, 0, BARN.z + 3.1); scene.add(door);
    this.barnDoor = { x: BARN.x, z: BARN.z + 3.2, r: 1.6, hp: 10, broken: false, hit: (dmg, game) => {
      const b = this.barnDoor; b.hp -= dmg; door.rotation.z = rand(-0.05, 0.05); game.sound.play('step', { vol: 0.7, rate: 1.4, x: b.x }); game.shake = Math.min(1, game.shake + 0.12); if (b.hp <= 0) { b.broken = true; game.sound.boom(); game.shake = 0.7; this.fallen = 0.001; }
    } }; this.breakables.push(this.barnDoor);

    // The chapel, with a hole where the bell was.
    put(CHAPEL.x, CHAPEL.z, 0, (k, glow) => {
      const st = '#77736a', dk2 = '#5a5750'; k.box(11, 4.6, 7, st, 0, 2.3, 0); k.add(gable(11.6, 3.4, 8), '#3f3a40', 0, 4.6, 0); for (let i = 0; i < 4; i++) { const x = 0.4 + i * 1.6; glow.box(0.6, 1.7, 0.1, ['#c23b2a', '#3a62b8', '#c99a2a'][i % 3], x, 2.6, 3.55); k.box(0.8, 0.14, 0.3, dk2, x, 1.7, 3.6); k.box(0.3, 4.2, 0.5, dk2, x - 0.8, 2.1, 3.6); }
      k.box(3.6, 9, 3.6, st, -4.4, 4.5, 2.5); k.box(4, 0.3, 4, dk2, -4.4, 9.1, 2.5); for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(0.5, 2.4, 0.5, st, -4.4 + a * 1.4, 10.3, 2.5 + b * 1.4); k.add(new THREE.ConeGeometry(3, 3, 4).rotateY(Math.PI / 4), '#3f3a40', -4.4, 13, 2.5);
      k.box(1.7, 2.6, 0.2, '#2c1a10', -4.4, 1.3, 4.35); k.add(new THREE.TorusGeometry(0.95, 0.16, 5, 10, Math.PI), dk2, -4.4, 2.6, 4.35); k.box(0.05, 1.2, 0.05, '#b5a688', -4.2, 10.7, 2.5, 0, 0, 0.3); k.box(1.4, 1.1, 0.12, '#0c0a0c', -4.0, 6, 4.34, 0, 0, 0.3);
    });
    for (const [x, z] of [[137, -5.4], [140.5, -6.3], [143, -4.6], [139, 5.3], [143.2, 6], [151.5, -6], [164, -4.6], [159, 5.6], [163, 6.2]]) { put(x, z, (R() - 0.5) * 0.5, (k) => { if (R() < 0.6) { k.box(0.75, 0.9, 0.2, '#6f6d66', 0, 0.45, 0, (R() - 0.5) * 0.3); k.cyl(0.375, 0.375, 0.2, 10, '#6f6d66', 0, 0.9, 0, Math.PI / 2); } else { k.box(0.16, 1.4, 0.16, '#6f6d66', 0, 0.7, 0, 0, 0, 0.1); k.box(0.7, 0.16, 0.16, '#6f6d66', 0, 1.05, 0, 0, 0, 0.1); } k.add(new THREE.SphereGeometry(0.7, 8, 5).scale(0.8, 0.3, 1.3), '#3b2f22', 0, 0, 1); }); solid(x, z, 0.5); }
    put(161, -9.5, 0, (k) => tree(k, R, 0, 0, 1.5, true)); put(134, -8.8, 0, (k) => tree(k, R, 0, 0, 1.3, true));
    // The crates. Straw, droppings, and a seal somebody should have scraped off.
    this.crates = { x: 158, z: -7.2 }; put(158, -8.3, 0, (k) => { crate(k, 0, 0, 0, 1.3, 0.06); crate(k, 1.5, 0, 0.2, 1.2, -0.1); crate(k, 0.7, 1.3, 0, 1.1, 0.12); crate(k, -1.5, 0, 0.1, 1.1, 0.2); seal(k, 0, 0.7, 0.7, 1.3); seal(k, 0.7, 1.85, 0.6, 1.2); seal(k, 1.5, 0.65, 0.85, 1.1); for (let i = 0; i < 18; i++) k.box(0.5 + R() * 0.5, 0.03, 0.05, '#b79a4c', (R() - 0.5) * 4.6, 0.03, 0.7 + R() * 1.2, 0, R() * 3, 0); }); solid(157.7, -8.2, 1.4); solid(159.4, -8.2, 1);
    // The walls of the city, where the road goes next.
    { const { k, glow } = parts[5]; k.at(EAST + 12, 0, -6, 0, () => glow.at(EAST + 12, 0, -6, 0, () => { k.box(4, 11, 70, '#3a3539', 0, 5.5, -8); for (let i = -20; i < 16; i++) k.box(4.4, 1.2, 1, '#3a3539', 0, 11.6, i * 1.9 - 8); for (const z of [-3, 13]) { k.cyl(3, 3.3, 15, 9, '#453f43', -1, 7.5, z); k.add(new THREE.ConeGeometry(3.7, 4.5, 9), '#2b262c', -1, 17.2, z); glow.box(0.12, 1.3, 0.7, '#ffb347', -4.1, 9, z); } k.box(0.6, 7, 6, '#241a13', -2.1, 3.5, 5); })); }
    for (const p of parts) { scene.add(p.k.mesh(std)); if (p.glow.list.length) { const m = p.glow.mesh(lit); m.castShadow = m.receiveShadow = false; scene.add(m); } }
    // Far hills and the keep, which slides past slowly because it is a long way off.
    const far = this.far = new THREE.Group(), fk = new Kit(); for (let i = 0; i < 16; i++) fk.add(new THREE.SphereGeometry(1, 9, 5).scale(20 + R() * 16, 5 + R() * 6, 8), ['#2c2529', '#30282b'][i % 2], -80 + i * 17, -2, -58 - R() * 14); fk.at(66, 2, -70, 0, () => { for (const [x, h, r] of [[-7, 17, 2.4], [7, 19, 2.4], [0, 25, 3.6]]) { fk.cyl(r, r * 1.1, h, 8, '#231e25', x, h / 2, 0); fk.add(new THREE.ConeGeometry(r * 1.3, r * 2, 8), '#1b171d', x, h + r, 0); } fk.box(16, 9, 5, '#231e25', 0, 5, 0); });
    const fm = fk.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })); fm.castShadow = false; far.add(fm); scene.add(far);
    for (const [x, z] of [[134.5, -7], [143, -8.2], [165, -7]]) { scene.add(brazier(x, z)); fire(x, 1.25, z); }
    this.bridge(scene, std); this.smoke(scene); this.livestock(scene, R);
  }

  ground(scene, gore) {
    const [map, bump] = dirt(), mat = new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 1.6, vertexColors: true, roughness: 0.95 }); gore.ground.apply(mat);
    const R = seeded(5), grass = new THREE.Color('#5f7142'), dry = new THREE.Color('#80784a'), mud = new THREE.Color('#7d7565'), c = new THREE.Color(), blotch = Array.from({ length: 60 }, () => [WEST + R() * (EAST - WEST), -24 + R() * 34, 3 + R() * 6]);
    for (const [x0, x1] of [[WEST - 40, RIVER.x0], [RIVER.x1, EAST + 40]]) {
      const w = x1 - x0, g = new THREE.PlaneGeometry(w, 74, Math.round(w), 74).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, -25), p = g.attributes.position, uv = g.attributes.uv, col = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), z = p.getZ(i); uv.setXY(i, x / 6, z / 6); let k = 0; for (const [bx, bz, r] of blotch) k = Math.max(k, 1 - Math.hypot(x - bx, z - bz) / r); c.copy(grass).lerp(dry, clamp(k, 0, 1));
        let m = clamp(1.9 - Math.abs(z - road(x)) / 2.3, 0, 1); if (x > 11 && x < 33 && z < -2.8 && z > -8) m = Math.max(m, 0.9); if (Math.abs(x - 101) < 8 && z < 2 && z > -9) m = Math.max(m, 0.8); if (x > 146 && x < 163 && Math.abs(z) < 6) m = Math.max(m, 0.45); m = clamp(m + Math.sin(x * 1.3) * Math.sin(z * 1.7) * 0.16, 0, 1); c.lerp(mud, m).toArray(col, i * 3);
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3)); const mesh = new THREE.Mesh(g, mat); mesh.receiveShadow = true; scene.add(mesh);
    }
    const W = RIVER.x1 - RIVER.x0, cx = (RIVER.x0 + RIVER.x1) / 2; this.water = new THREE.Mesh(new THREE.PlaneGeometry(W, 74, 6, 60).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x27333a, roughness: 0.12, metalness: 0.25, flatShading: true })); this.water.position.set(cx, -0.42, -25); scene.add(this.water);
    const k = new Kit(); for (let z = -40; z < 12; z += 1.1) for (const [x, s] of [[RIVER.x0, 1], [RIVER.x1, -1]]) k.add(new THREE.IcosahedronGeometry(0.5 + R() * 0.35, 0), ['#5a5348', '#4b463d', '#4d4a30'][(R() * 3) | 0], x + s * 0.1, -0.38, z + R() * 0.5, R() * 3, R() * 3, 0); scene.add(k.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 })));
  }
  bridge(scene, std) {
    this.planks = []; const W = RIVER.x1 - RIVER.x0, n = 9, z = this.narrows[0].z;
    for (let i = 0; i < n; i++) { const k = new Kit(), x = RIVER.x0 + (i + 0.5) * W / n; k.box(W / n - 0.05, 0.14, 4.6, i % 2 ? '#7a5a38' : '#6b4d2e', 0, 0, 0); const m = k.mesh(std); m.position.set(x, -0.03, z); m.rotation.set((i % 3 - 1) * 0.015, (i % 2 - 0.5) * 0.04, 0); scene.add(m); this.planks.push(m); }
    const k = new Kit(); for (const s of [-1, 1]) for (const x of [RIVER.x0 - 0.3, RIVER.x1 + 0.3]) { k.box(0.24, 1.5, 0.24, '#4a3522', x, 0.6, z + s * 2.35); k.add(new THREE.SphereGeometry(0.17, 6, 5), '#4a3522', x, 1.4, z + s * 2.35); } scene.add(k.mesh(std));
    const r = new Kit(); for (const s of [-1, 1]) for (const y of [0.7, 1.15]) r.box(W + 0.5, 0.1, 0.1, '#5b432c', (RIVER.x0 + RIVER.x1) / 2, y, z + s * 2.35); this.rails = r.mesh(std); scene.add(this.rails);
  }
  smoke(scene) { this.puffs = Array.from({ length: 60 }, (_, i) => ({ i, t: i / 60, a: rand(6) })); this.puffMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0x2a2523, flatShading: true, roughness: 1, transparent: true, opacity: 0.55, depthWrite: false }), 60); this.puffMesh.frustumCulled = false; scene.add(this.puffMesh); this.mm = new THREE.Matrix4(); }
  livestock(scene, R) {
    const std = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 });
    for (const [x, z] of [[8, -3], [9, -4], [15, 3], [17, 4.4], [30, 4], [47, -4], [49, -5], [76, 3.2], [78, -4.4], [113, 3], [114, -3.4]]) {
      const k = new Kit(), c = R() < 0.6 ? '#e4dcc6' : '#8a4b26'; k.add(new THREE.IcosahedronGeometry(0.2, 1).scale(0.85, 0.9, 1.25), c, 0, 0.3, 0); k.box(0.12, 0.2, 0.12, c, 0, 0.5, 0.18); k.add(new THREE.ConeGeometry(0.04, 0.1, 4), '#e0a030', 0, 0.54, 0.29, Math.PI / 2); k.box(0.03, 0.09, 0.12, '#b3201c', 0, 0.65, 0.18); k.box(0.14, 0.2, 0.06, c, 0, 0.45, -0.24, -0.5); for (const s of [-1, 1]) k.box(0.025, 0.16, 0.025, '#e0a030', s * 0.07, 0.08, 0);
      const mesh = k.mesh(std); mesh.position.set(x, 0, z); scene.add(mesh); const b = { x, z, r: 0.3, home: [x, z], mesh, yaw: R() * 6, t: R() * 3, vx: 0, vz: 0, broken: false };
      b.hit = (_, game) => { b.broken = true; mesh.visible = false; game.gore.explode(b.x, 0.4, b.z, 0.35, 0, 0, 4); game.sound.play('squeak', { rate: 1.9, x: b.x }); game.drop('leg', b.x, b.z); }; this.chickens.push(b); this.breakables.push(b);
    }
  }
  // Puts the scenery in the state it should be in for a given stretch of the story.
  set({ bridge = 0, door = true } = {}) {
    this.mend(bridge); Object.assign(this.barnDoor, { hp: 10, broken: !door }); this.fallen = door ? 0 : 2; this.door.rotation.set(door ? 0 : Math.PI / 2 - 0.03, 0, 0); this.door.position.set(BARN.x, door ? 0 : 0.1, BARN.z + 3.1);
    for (const b of this.chickens) { b.broken = false; b.mesh.visible = true; [b.x, b.z] = b.home; b.vx = b.vz = 0; }
  }
  mend(f) { this.mended = f; this.planks.forEach((p, i) => { p.visible = i < Math.round(f * this.planks.length); }); this.rails.visible = f >= 1; this.narrows[0].half = f >= 1 ? 2.2 : 0; }
  update(dt, game) {
    this.t += dt; this.sails.rotation.z += dt * 0.35; this.water.position.y = -0.42 + Math.sin(this.t * 1.2) * 0.03; const vx = game.view.x; this.far.position.x = vx * 0.86;
    if (this.fallen && this.fallen < 2) { this.fallen = Math.min(2, this.fallen + dt * 2.4); this.door.rotation.x = Math.min(Math.PI / 2 - 0.03, this.fallen * this.fallen * 0.8); this.door.position.y = Math.min(0.1, this.fallen * 0.1); }
    const near = this.fires.filter((f) => f.s > 1.2 && Math.abs(f.x - vx) < 34); let n = 0;
    if (near.length) for (const p of this.puffs) { p.t += dt * 0.22; if (p.t > 1) { p.t -= 1; p.a = rand(6); } const f = near[p.i % near.length], s = f.s * (0.25 + p.t * 0.75) * Math.min(1, (1 - p.t) * 4); this.puffMesh.setMatrixAt(n++, this.mm.makeScale(s, s, s).setPosition(f.x + p.t * 5 + Math.sin(p.a + p.t * 5) * 0.5, f.y + f.s * 0.9 + p.t * 9, f.z - p.t * 2 + Math.cos(p.a) * 0.4)); } this.puffMesh.count = n; this.puffMesh.instanceMatrix.needsUpdate = true;
    for (const b of this.chickens) {
      if (b.broken || Math.abs(b.x - vx) > 26) continue; b.t -= dt; let scare = null, sd = 2.6; for (const o of [...game.players, ...game.rats]) { const d = Math.hypot(o.x - b.x, o.z - b.z); if (d < sd) { sd = d; scare = o; } }
      if (scare) { const a = Math.atan2(b.x - scare.x, b.z - scare.z) + Math.sin(this.t * 9 + b.home[0]) * 0.8; b.vx = Math.sin(a) * 4.6; b.vz = Math.cos(a) * 4.6; b.t = 0.5; } else if (b.t < 0) { b.t = rand(0.6, 2.5); const a = rand(6.28), v = Math.random() < 0.5 ? 0 : 1; b.vx = Math.sin(a) * v; b.vz = Math.cos(a) * v; }
      b.x += b.vx * dt; b.z += b.vz * dt; const o = { x: b.x, z: b.z }; game.collide(o, 0.25, false, true); b.x = o.x; b.z = clamp(o.z, -7.4, 7.4); const v = Math.hypot(b.vx, b.vz); if (v > 0.1) b.yaw = Math.atan2(b.vx, b.vz); b.mesh.position.set(b.x, v > 2 ? Math.abs(Math.sin(this.t * 18)) * 0.18 : 0, b.z); b.mesh.rotation.set(v < 0.1 ? Math.max(0, Math.sin(this.t * 5 + b.home[1])) * 0.6 : 0, b.yaw, 0);
    }
  }
}
export const PLACES = { RIVER, BARN, CHAPEL };
